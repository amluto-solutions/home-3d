// Visual review of the smooth heatmaps (#623): the sample home's ground floor with temperature, PM2.5, light and noise
// sensors (some placed as pins, some only in their room's area), shot from above in 3D for each kind and in the 2D plan.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-heat.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/heat-<mode>-3d.png and heat-<mode>-2d.png; prints the legend's text of each.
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
if (!outDir) throw new Error("usage: render-heat.mjs <out-dir>");
const LOOK = opt("look", "neon");
const MODES = opt("modes", "temperature,pm25,illuminance,noise").split(",");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
const AREA = { "Utility room": "utility", Garage: "garage", "Kitchen-diner": "kitchen", Lounge: "lounge", Hallway: "hallway", "Home office": "office", "Downstairs WC": "wc", Cloakroom: "cloak" };
for (const r of ground.rooms) r.area_id = AREA[r.name] ?? null;

const at = "2026-12-10T10:00:00Z";
// [id, area, device class, unit, value, pin x, pin z] (no pin: the sensor counts at the room's middle)
const SENSORS = [
  ["kitchen_oven_temp", "kitchen", "temperature", "°C", 24.5, 3.6, 0.6],
  ["kitchen_table_temp", "kitchen", "temperature", "°C", 20.2, 7.4, 3.9],
  ["lounge_temp", "lounge", "temperature", "°C", 21.8],
  ["hall_door_temp", "hallway", "temperature", "°C", 17.6, 4.2, 7.6],
  ["wc_temp", "wc", "temperature", "°C", 19.0],
  ["cloak_temp", "cloak", "temperature", "°C", 17.2],
  ["office_desk_temp", "office", "temperature", "°C", 23.2, 11.4, 7.4],
  ["office_door_temp", "office", "temperature", "°C", 21.0, 8.6, 5.0],
  ["utility_temp", "utility", "temperature", "°C", 19.5],
  ["garage_temp", "garage", "temperature", "°C", 12.0],
  ["kitchen_hob_pm25", "kitchen", "pm25", "µg/m³", 42, 3.8, 1.0],
  ["kitchen_pm25", "kitchen", "pm25", "µg/m³", 14, 7.5, 4.0],
  ["lounge_pm25", "lounge", "pm25", "µg/m³", 7],
  ["office_pm25", "office", "pm25", "µg/m³", 4],
  ["hall_pm25", "hallway", "pm25", "µg/m³", 11],
  ["lounge_window_lux", "lounge", "illuminance", "lx", 900, 10, 0.4],
  ["lounge_back_lux", "lounge", "illuminance", "lx", 140, 10, 4.1],
  ["kitchen_window_lux", "kitchen", "illuminance", "lx", 650, 5.5, 0.4],
  ["kitchen_back_lux", "kitchen", "illuminance", "lx", 160, 5, 4.1],
  ["office_lux", "office", "illuminance", "lx", 420],
  ["hall_lux", "hallway", "illuminance", "lx", 35],
  ["lounge_noise", "lounge", "sound_pressure", "dB", 58, 11.5, 2],
  ["kitchen_noise", "kitchen", "sound_pressure", "dB", 50],
  ["office_noise", "office", "sound_pressure", "dB", 33],
  ["hall_noise", "hallway", "sound_pressure", "dB", 41],
];
ground.placements = SENSORS.filter((s) => s.length > 5).map(([id, , , , , x, z]) => ({ entity_id: `sensor.${id}`, x, z, y: null, mount: null }));
const STATES = SENSORS.map(([id, , dc, unit, value]) => ({
  entity_id: `sensor.${id}`,
  state: String(value),
  attributes: { friendly_name: id.replace(/_/g, " "), device_class: dc, unit_of_measurement: unit, state_class: "measurement" },
  last_changed: at,
  last_updated: at,
}));
const AREAS = Object.fromEntries(Object.entries(AREA).map(([name, id]) => [id, { area_id: id, name }]));
const ENTITIES = Object.fromEntries(SENSORS.map(([id, area]) => [`sensor.${id}`, { entity_id: `sensor.${id}`, platform: "review", name: null, device_id: null, area_id: area }]));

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
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.evaluate(
  async ({ states, entities, areas, look, floorId }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
    for (const st of states) s[st.entity_id] = st;
    panel.hass = { ...panel.hass, states: s, entities: { ...panel.hass.entities, ...entities }, areas: { ...(panel.hass.areas ?? {}), ...areas } };
    if (panel._theme !== look) panel._theme = look;
    panel._floorId = floorId;
    await panel.updateComplete;
  },
  { states: STATES, entities: ENTITIES, areas: AREAS, look: LOOK, floorId: ground.id },
);

const view = () => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d");
for (const flat of [false, true]) {
  await page.evaluate(async (flat) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    panel.setPlan2d(flat);
    await panel.updateComplete;
  }, flat);
  await sleep(3000);
  for (const mode of MODES) {
    const legend = await page.evaluate(
      async ({ mode, flat }) => {
        const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
        panel._heat = mode;
        await panel.updateComplete;
        const view = panel.shadowRoot.querySelector("fp3d-view3d");
        view.hass = panel.hass;
        await view.updateComplete;
        const v = view.viewer;
        if (!flat) {
          const T = v.controls.view.target.constructor;
          v.controls.flyTo({ target: new T(6, 0, 4), radius: 12.5, theta: 0, phi: 0.35 }, 0);
        }
        await new Promise((r) => setTimeout(r, 2500));
        return view.shadowRoot.querySelector(".fp3d-legend")?.textContent.replace(/\s+/g, " ").trim() ?? "(no legend)";
      },
      { mode, flat },
    );
    console.log(`${mode} ${flat ? "2d" : "3d"}: ${legend}`);
    await sleep(800);
    await page.screenshot({ path: join(outDir, `heat-${mode}-${flat ? "2d" : "3d"}${LOOK === "neon" ? "" : `-${LOOK}`}.png`) });
  }
}
// off again: the layer goes away
await page.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel.setPlan2d(false);
  panel._heat = "none";
  await panel.updateComplete;
});
await sleep(3000);
const left = await page.evaluate(() => {
  const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
  return v.floors?.map((f) => !!f.heat).join(",");
});
console.log("heat meshes after off:", left);
void view;
await browser.close();
server.close();
