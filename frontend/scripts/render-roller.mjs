// Visual review of the roller garage door (#632): every stair shape built by the kit (railings both sides, spindles or
// glass), placed in a two-floor sample house whose upper floor gets each stair's opening cut, and rendered by the
// shipped panel in headless Chrome: from the side (treads, winders, handrails on the pitch) and from above the upper
// floor (the opening over the flight).
//
//   npm run build
//   HOME3D_BROWSER="./../chrome.exe" node scripts/render-roller.mjs <out-dir> [--looks=realistic,neon] [--north=theta] [--south=theta]
//
// Writes <out-dir>/<look>/<variant>-{side,front,above}.png and variants.json (each variant's parameters and hints).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d).split(",").filter(Boolean);
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-stairs.mjs <out-dir>");
const LOOKS = opt("looks", "realistic,neon");
const ONLY = new Set(opt("only", ""));
const LIFT = Number(opt("lift", "0")[0]);


// Roller garage doors (#632): closed, half open and open, the box outside (north wall) and inside (south wall).
const W = 15;
const D = 6;
const room = { id: "room_r", name: "Garage", area_id: null, points: [[0, 0], [W, 0], [W, D], [0, D]], floor_material: "concrete", climate: null, live: null, start_view: null, panel: [], hidden: [], no_state: [] };
const walls = [
  { id: "wall_n", a: [0, 0], b: [W, 0] },
  { id: "wall_e", a: [W, 0], b: [W, D] },
  { id: "wall_s", a: [W, D], b: [0, D] },
  { id: "wall_w", a: [0, D], b: [0, 0] },
].map((w) => ({ ...w, thickness: 0.2, height: null, color: null }));
const POS = [0, 50, 100];
const baseOpening = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8")).floors.flatMap((f) => f.openings).find((o) => o.type === "garage");
const openings = [];
for (const [edge, side] of [[0, null], [2, "inside"]]) {
  POS.forEach((p, i) => openings.push({ ...baseOpening, id: `op_${edge}_${i}`, room_id: "room_r", edge, offset: 2.5 + i * 5, width: 3, height: 2.1, style: "roller", blind_side: side, cover: `cover.r_${p}`, contact: null }));
}
const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = [{ id: "floor_g", name: "Ground", elevation: 0, height: 2.6, cut_height: 5, rooms: [room], openings, furniture: [], placements: [], background: null, outdoor: [], walls, ha_floor: null, start_view: null }];
plan.recipes = {};
plan.settings.roof = { ...plan.settings.roof, type: "none", sections: [], solar: [] };
plan.energy = {};
mkdirSync(outDir, { recursive: true });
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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=900,700", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());

for (const look of LOOKS) {
  const dir = join(outDir, look);
  mkdirSync(dir, { recursive: true });
  await page.evaluate(async ({ look, POS }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    for (const root of [panel.shadowRoot, view.shadowRoot]) {
      if (root.querySelector("style[data-review]")) continue;
      const st = document.createElement("style");
      st.dataset.review = "1";
      st.textContent = "*{visibility:hidden!important}canvas{visibility:visible!important}";
      root.append(st);
    }
    const at = new Date().toISOString();
    const states = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 40, azimuth: 160 }, last_changed: at, last_updated: at } };
    for (const p of POS) states[`cover.r_${p}`] = { entity_id: `cover.r_${p}`, state: p ? "open" : "closed", attributes: { current_position: p, device_class: "garage" }, last_changed: at, last_updated: at };
    const hass = { ...panel.hass, states };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    await panel.updateComplete;
    view.hass = hass;
    await new Promise((r) => setTimeout(r, 6000));
    // the sun is read when the plan is rebuilt, so set it on the viewer: broad daylight
    view.viewer.setSun({ elevation: 40, azimuth: 160 });
    view.viewer.setSunPath?.(null);
    await new Promise((r) => setTimeout(r, 800));
  }, { look, POS });
  for (const [kind, cx, cz, theta, phi, radius] of [
    ["outside", W / 2, 0, Number(opt("north", "3.1416")[0]), 1.35, 15],
    ["inside", W / 2, D, Number(opt("south", "0")[0]), 1.35, 15],
    ["outside-close", 7.5, 0, Number(opt("north", "3.1416")[0]), 1.45, 6],
    ["inside-close", 7.5, D, Number(opt("south", "0")[0]), 1.45, 6],
  ]) {
    await page.evaluate(async ({ cx, cz, theta, phi, radius }) => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(cx, 1.1, cz), radius, theta, phi }, 0);
      v.invalidate?.();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 400))));
    }, { cx, cz, theta, phi, radius });
    const canvas = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot.querySelector("canvas"));
    await canvas.asElement().screenshot({ path: join(dir, `roller-${kind}.png`) });
  }
  console.log(`${look}: done`);
}
await browser.close();
server.close();
