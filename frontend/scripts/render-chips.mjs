// Visual review of the own chips in the header bar (#621), shot at 1280 and 720 wide: HOME3D_BROWSER="./chrome.exe" node scripts/render-chips.mjs <out-dir> (after npm run build).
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
if (!outDir) throw new Error("usage: render-chips.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });


const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.energy = {
  ...plan.energy,
  chips: [
    { id: "c1", entity: "sensor.lounge_temperature", label: "Lounge", warn: 20, alert: 25 },
    { id: "c2", entity: "weather.home", icon: "mdi:weather-partly-cloudy" },
    { id: "c3", entity: "binary_sensor.front_door", label: "Front door", icon: "mdi:door", alert_state: "off" },
    { id: "c4", entity: "climate.heating", label: "Heating" },
    { id: "c5", entity: "sensor.office_co2", label: "Office air quality", warn: 500, alert: 1000 },
  ],
};
const at = "2026-12-09T10:00:00Z";
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: at, last_updated: at });
const fmt = (s) => (s.attributes.unit_of_measurement ? `${s.state} ${s.attributes.unit_of_measurement}` : ({ partlycloudy: "Partly cloudy", off: "Closed", heat: "Heat" })[s.state] ?? s.state);
const STATES = [
  S("sensor.lounge_temperature", "21.5", { friendly_name: "Lounge temperature", unit_of_measurement: "°C", device_class: "temperature" }),
  S("weather.home", "partlycloudy", { friendly_name: "Home", temperature: 7 }),
  S("binary_sensor.front_door", "off", { friendly_name: "Front door", device_class: "door" }),
  S("climate.heating", "heat", { friendly_name: "Heating", current_temperature: 20.5 }),
  S("sensor.office_co2", "612", { friendly_name: "Office CO2", unit_of_measurement: "ppm" }),
];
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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--ignore-gpu-blocklist", "--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [w, h] of [[1280, 800], [720, 900]]) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const info = await page.evaluate(
    async ({ states }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      const s = { ...panel.hass.states };
      for (const st of states) s[st.entity_id] = st;
      const hass = { ...panel.hass, states: s, formatEntityState: (st) => st.attributes.unit_of_measurement ? `${st.state} ${st.attributes.unit_of_measurement}` : ({ partlycloudy: "Partly cloudy", off: "Closed", heat: "Heat" })[st.state] ?? st.state };
      panel.hass = hass;
      await panel.updateComplete;
      view.hass = hass;
      await view.updateComplete;
      await new Promise((r) => setTimeout(r, 2500));
      return [...view.shadowRoot.querySelectorAll(".fp3d-energy-item")].map((el) => el.textContent.replace(/\s+/g, " ").trim());
    },
    { states: STATES },
  );
  console.log(w, "chips:", info.join(" | "));
  await sleep(800);
  await page.screenshot({ path: join(outDir, `chips-${w}.png`) });
}
await browser.close();
server.close();
