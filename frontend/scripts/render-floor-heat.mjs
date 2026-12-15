// Visual review of underfloor heating (#664) and the cards' "show where it is" button (#665): the sample home's ground
// floor with a heated lounge and kitchen and a cooled office, from above and close up in 3D, and in the 2D plan.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-floor-heat.mjs <out-dir> [--looks=neon,day,...]
//
// Writes <out-dir>/floor-<look>-<shot>.png.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-floor-heat.mjs <out-dir>");
const LOOKS = opt("looks", "neon").split(",");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
// --calm: no holiday effects and no snow, for pictures in the docs
if (args.includes("--calm")) plan.settings = { ...plan.settings, season_effect: "none", seasons: { ...plan.settings.seasons, advent: false, christmas: false } };
const at = "2026-12-15T10:00:00Z";
const HEATED = { Lounge: "heating", "Kitchen-diner": "heating", "Home office": "cooling", Hallway: "idle" };
const STATES = [];
for (const r of ground.rooms) {
  const action = HEATED[r.name];
  if (!action) continue;
  r.floor_heating = `climate.${r.id}`;
  STATES.push({ entity_id: r.floor_heating, state: "heat", attributes: { friendly_name: r.name, hvac_action: action, temperature: 21, current_temperature: 20 }, last_changed: at, last_updated: at });
}

const TYPES = { ".js": "text/javascript", ".json": "application/json" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/plan.json") return send(200, JSON.stringify(plan), "application/json");
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/old/") ? [bundles, path.slice(5)] : path.startsWith("/check/") ? [here, path.slice(7)] : [null, ""];
  const file = root && resolve(root, rest);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--ignore-gpu-blocklist", `--user-data-dir=${resolve(outDir, ".profile")}`] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: Number(opt("scale", "1")) });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const look of LOOKS) {
  await page.evaluate(
    async ({ states, look, floorId }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
      for (const st of states) s[st.entity_id] = st;
      panel.hass = { ...panel.hass, states: s };
      panel._theme = look;
      panel._floorId = floorId;
      panel.setPlan2d(false);
      await panel.updateComplete;
    },
    { states: STATES, look, floorId: ground.id },
  );
  await sleep(5000);
  // --bare: without the floating cards
  if (args.includes("--bare")) await page.evaluate(() => {
    const root = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot;
    const css = document.createElement("style");
    css.textContent = '[class*="fp3d-holo"] { display: none !important }';
    root.append(css);
  });
  for (const [shot, target, radius, phi, theta] of [["above", [6, 0, 4], 12.5, 0.45, 0], ["close", [10, 0, 2.2], 6.5, 0.55, 0], ["far", [6, 0, 4], 30, 0.8, -0.6]]) {
    await page.evaluate(
      ({ target, radius, phi, theta }) => {
        const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
        const T = v.controls.view.target.constructor;
        v.controls.flyTo({ target: new T(...target), radius, theta, phi }, 0);
      },
      { target, radius, phi, theta },
    );
    await sleep(2500);
    await page.screenshot({ path: join(outDir, `floor-${look}-${shot}.png`) });
  }
}
await page.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel.setPlan2d(true);
  await panel.updateComplete;
});
await sleep(3000);
await page.screenshot({ path: join(outDir, "floor-2d.png") });
await browser.close();
server.close();
