// Visual review of the room effects (#627): the sample home's ground floor with smoke in the kitchen and CO in the
// lounge (haze under the ceiling, a beacon on the detector), a pin valve and a pack shut-off valve (the lever turning a
// quarter turn, red shut, green open), a humidifier's mist, a hot-water cylinder heating (glow, mode band, target line),
// water flowing from the meter to the cylinder and the dishwasher, gas from its meter to the boiler.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-env-fx.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/env-*.png and prints what the viewer drew.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKS_DIR } from "../src/pack-source.ts";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-env-fx.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
const pin = (entity_id, x, z, y = null) => ({ entity_id, x, z, y, mount: null });
ground.placements = [
  pin("binary_sensor.kitchen_smoke", 5.5, 2.2, 2.45),
  pin("binary_sensor.lounge_co", 10.0, 2.0, 1.6),
  pin("valve.garden_tap", 2.0, 1.5, 0.7),
  pin("sensor.water_flow", 0.35, 2.15, 0.3),
  pin("sensor.dishwasher_water", 6.8, 0.4, 0.4),
  pin("sensor.gas_meter_flow", 0.35, 7.6, 0.6),
  pin("sensor.boiler_gas", 2.6, 0.3, 1.2),
];
const base = ground.furniture.find((f) => f.type === "lamp_ceiling");
const item = (id, type, x, z, rotation, size, entity, extra = {}) => ({ ...base, id, type: `pack:amluto.devices:${type}`, x, z, rotation, w: size[0], d: size[1], h: size[2], entity, mount_y: null, ...extra });
const packDir = resolve(PACKS_DIR, "amluto.devices/heating");
const recipe = (id) => JSON.parse(readFileSync(join(packDir, `${id}.json`), "utf8"));
const valve = recipe("smart_water_valve");
const cyl = recipe("hot_water_cylinder_unvented_210");
const hum = recipe("humidifier_nursery");
ground.furniture.push(
  item("env_valve", "smart_water_valve", 0.2, 1.4, 90, valve.size, "valve.main", { binds: { valve: "valve.main" } }),
  item("env_cylinder", "hot_water_cylinder_unvented_210", 1.0, 0.7, 0, cyl.size, "water_heater.cylinder"),
  item("env_humidifier", "humidifier_nursery", 9.4, 6.4, 0, hum.size, "humidifier.office"),
);
plan.recipes = { ...(plan.recipes ?? {}) };
for (const [id, r] of [["smart_water_valve", valve], ["hot_water_cylinder_unvented_210", cyl], ["humidifier_nursery", hum]]) plan.recipes[`pack:amluto.devices:${id}`] = { pack: "amluto.devices", item: id, release: 1, hash: "sha256:review", recipe: r };

const now = Date.now();
const iso = (t) => new Date(t).toISOString();
const S = (entity_id, state, attributes = {}, changed = now - 60_000) => ({ entity_id, state, attributes, last_changed: iso(changed), last_updated: iso(changed) });
const STATES = [
  S("binary_sensor.kitchen_smoke", "off", { friendly_name: "Kitchen smoke", device_class: "smoke" }),
  S("binary_sensor.lounge_co", "off", { friendly_name: "Lounge CO", device_class: "carbon_monoxide" }),
  S("valve.garden_tap", "open", { friendly_name: "Garden tap" }),
  S("valve.main", "open", { friendly_name: "Main water valve" }),
  S("sensor.water_flow", "8.5", { friendly_name: "Water flow", device_class: "volume_flow_rate", unit_of_measurement: "L/min" }),
  S("sensor.dishwasher_water", "1234", { friendly_name: "Dishwasher water", device_class: "water", unit_of_measurement: "L" }),
  S("sensor.gas_meter_flow", "1.6", { friendly_name: "Gas flow", device_class: "volume_flow_rate", unit_of_measurement: "m³/h" }),
  S("sensor.boiler_gas", "812", { friendly_name: "Boiler gas", device_class: "gas", unit_of_measurement: "m³" }),
  S("water_heater.cylinder", "eco", { friendly_name: "Hot water", temperature: 55, current_temperature: 41, operation_mode: "eco" }),
  S("humidifier.office", "on", { friendly_name: "Office humidifier", humidity: 50, action: "humidifying" }),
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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Our states on top of the harness's, the look, the ground floor. */
await page.evaluate(
  async ({ states, look, floorId }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
    for (const st of states) s[st.entity_id] = st;
    const hass = { ...panel.hass, states: s };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    panel._floorId = floorId;
    await panel.updateComplete;
    view.hass = hass;
    await view.updateComplete;
    window.fxView = view;
  },
  { states: STATES, look: LOOK, floorId: ground.id },
);
await sleep(2500);

/** The camera at a spot: target (x, y, z), distance, turn and tilt. */
const look = async (x, y, z, radius, theta, phi) => {
  await page.evaluate(
    ({ x, y, z, radius, theta, phi }) => {
      const v = window.fxView.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(x, y, z), radius, theta, phi }, 0);
    },
    { x, y, z, radius, theta, phi },
  );
  await sleep(900);
};
/** New states (each: [entity, state, attributes]) handed to the view as Home Assistant would. */
const setStates = async (list) =>
  page.evaluate((list) => {
    const view = window.fxView;
    const s = { ...view.hass.states };
    const t = new Date().toISOString();
    for (const [id, state, attributes] of list) s[id] = { ...s[id], entity_id: id, state, attributes: { ...(s[id]?.attributes ?? {}), ...attributes }, last_changed: t, last_updated: t };
    const hass = { ...view.hass, states: s };
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    panel.hass = hass;
    view.hass = hass;
  }, list);
const shot = async (name) => {
  await page.screenshot({ path: join(outDir, `env-${name}.png`) });
  console.log("wrote", `env-${name}.png`);
};

const drawn = await page.evaluate(() => {
  const v = window.fxView;
  return { env: v.envFx?.size ?? null, loaded: !!v.envFx };
});
console.log("viewer:", JSON.stringify(drawn));
await look(6, 0, 4, 13.5, 0, 0.55);
await shot("overview-calm");
// smoke in the kitchen, CO in the lounge: banking down from the ceiling
await setStates([["binary_sensor.kitchen_smoke", "on", {}], ["binary_sensor.lounge_co", "on", {}]]);
await look(7.5, 1.2, 2.2, 9.5, 0.15, 0.95);
await sleep(600);
await shot("haze-early");
await sleep(3500);
await shot("haze-banking");
await sleep(5000);
await shot("haze-full");
await look(5.5, 1.6, 2.2, 5.5, 0.1, 1.2);
await shot("haze-kitchen-side");
// the valves: the pin's lever and the pack valve's own lever turn shut
await look(1.5, 0.4, 1.4, 2.6, 0, 0.3);
await shot("valves-open");
await setStates([["valve.garden_tap", "closed", {}], ["valve.main", "closed", {}]]);
await sleep(450);
await shot("valves-turning");
await sleep(2500);
await shot("valves-shut");
// the cylinder heating, the flow from the meter
await look(1.0, 0.9, 0.9, 2.8, 0, 0.6);
await shot("heater");
await look(4.5, 0, 3.5, 9.5, 0, 0.35);
await shot("flow");
// the humidifier's mist
await look(9.4, 0.6, 6.4, 1.9, 0.3, 1.2);
await shot("mist-1");
await sleep(1400);
await shot("mist-2");
// reduced motion: a static tint, a still plume
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await setStates([["binary_sensor.kitchen_smoke", "on", { x: 1 }]]);
await look(7.5, 1.2, 2.2, 9.5, 0.15, 0.95);
await sleep(800);
await shot("haze-reduced-motion");
await browser.close();
server.close();
