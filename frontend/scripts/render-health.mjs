// Visual review of the device health layer (#619): the sample home's ground floor with placed devices of which some have
// a low battery (a battery sensor of the same device, and a binary "battery low" one), some are unavailable and some have
// an update waiting or installing. Shot with the layer on: the whole house, then the floor with the list open.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-health.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/health-house.png, health-list.png and health-off.png; prints the badges the view drew.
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
if (!outDir) throw new Error("usage: render-health.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
// live states only: a demo plan fills unavailable devices with demo states (#100)
plan.settings = { ...plan.settings, demo: false };
const AREA = { "Utility room": "utility", Garage: "garage", "Kitchen-diner": "kitchen", Lounge: "lounge", Hallway: "hallway", "Home office": "office" };
for (const r of ground.rooms) r.area_id = AREA[r.name] ?? null;
const pin = (entity_id, x, z) => ({ entity_id, x, z, y: null, mount: null });
ground.placements = [
  pin("binary_sensor.hall_motion", 4.2, 5.6),
  pin("binary_sensor.front_door", 5.4, 7.6),
  pin("binary_sensor.utility_leak", 1.2, 1.2),
  pin("switch.kettle", 4.6, 1.2),
  pin("light.lounge_lamp", 9.6, 3.2),
  pin("climate.office_trv", 10.6, 6.4),
  pin("switch.garage_plug", 1.0, 5.2),
  pin("sensor.office_temperature", 9.2, 6.8),
  pin("media_player.lounge_speaker", 11.0, 1.4),
];

const now = Date.now();
const ago = (min) => new Date(now - min * 60_000).toISOString();
const S = (entity_id, state, attributes = {}, min = 90) => ({ entity_id, state, attributes, last_changed: ago(min), last_updated: ago(min) });
const STATES = [
  S("binary_sensor.hall_motion", "off", { friendly_name: "Hall motion", device_class: "motion" }),
  S("sensor.hall_motion_battery", "8", { friendly_name: "Hall motion battery", device_class: "battery", unit_of_measurement: "%" }),
  S("binary_sensor.front_door", "off", { friendly_name: "Front door", device_class: "door" }),
  S("sensor.front_door_battery", "86", { friendly_name: "Front door battery", device_class: "battery", unit_of_measurement: "%" }),
  S("binary_sensor.utility_leak", "off", { friendly_name: "Leak sensor", device_class: "moisture" }),
  S("binary_sensor.utility_leak_battery", "on", { friendly_name: "Leak sensor battery", device_class: "battery" }),
  S("switch.kettle", "unavailable", { friendly_name: "Kettle plug" }, 47),
  S("light.lounge_lamp", "on", { friendly_name: "Lounge lamp", brightness: 180 }),
  S("update.lounge_lamp_firmware", "on", { friendly_name: "Lounge lamp firmware", installed_version: "1.3.0", latest_version: "1.4.2", in_progress: false }),
  S("climate.office_trv", "heat", { friendly_name: "Office radiator", current_temperature: 19.5, temperature: 20 }),
  S("sensor.office_trv_battery", "17", { friendly_name: "Office radiator battery", device_class: "battery", unit_of_measurement: "%" }),
  S("update.office_trv_firmware", "on", { friendly_name: "Office radiator firmware", latest_version: "2.0.1", in_progress: 35 }),
  // down for two minutes only: a short drop, not shown
  S("switch.garage_plug", "unavailable", { friendly_name: "Garage plug" }, 2),
  S("sensor.office_temperature", "20.1", { friendly_name: "Office temperature", device_class: "temperature", unit_of_measurement: "°C" }),
  S("media_player.lounge_speaker", "unknown", { friendly_name: "Lounge speaker" }, 300),
];
const DEVICE = {
  hall_motion: "d_motion", hall_motion_battery: "d_motion",
  front_door: "d_door", front_door_battery: "d_door",
  utility_leak: "d_leak", utility_leak_battery: "d_leak",
  kettle: "d_kettle",
  lounge_lamp: "d_lamp", lounge_lamp_firmware: "d_lamp",
  office_trv: "d_trv", office_trv_battery: "d_trv", office_trv_firmware: "d_trv",
  garage_plug: "d_garage", office_temperature: "d_temp", lounge_speaker: "d_speaker",
};
const AREA_OF = { d_motion: "hallway", d_door: "hallway", d_leak: "utility", d_kettle: "kitchen", d_lamp: "lounge", d_trv: "office", d_garage: "garage", d_temp: "office", d_speaker: "lounge" };
const AREAS = Object.fromEntries(Object.entries(AREA).map(([name, id]) => [id, { area_id: id, name }]));
const ENTITIES = Object.fromEntries(STATES.map((s) => [s.entity_id, { entity_id: s.entity_id, platform: "review", name: null, device_id: DEVICE[s.entity_id.split(".")[1]] ?? null, area_id: null }]));
const DEVICES = Object.fromEntries(Object.entries(AREA_OF).map(([id, area_id]) => [id, { id, area_id, name: id }]));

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

const setup = async (health) =>
  page.evaluate(
    async ({ states, entities, devices, areas, look, health }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
      for (const st of states) s[st.entity_id] = st;
      const hass = { ...panel.hass, states: s, entities: { ...panel.hass.entities, ...entities }, devices: { ...(panel.hass.devices ?? {}), ...devices }, areas: { ...(panel.hass.areas ?? {}), ...areas } };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      panel._health = health;
      panel._floorId = null;
      await panel.updateComplete;
      view.hass = hass;
      await view.updateComplete;
      await new Promise((r) => setTimeout(r, 1500));
    },
    { states: STATES, entities: ENTITIES, devices: DEVICES, areas: AREAS, look: LOOK, health },
  );

const badges = () =>
  page.evaluate(() => {
    const view = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d");
    return [...view.shadowRoot.querySelectorAll('[class*="fp3d-dev-h-"]')].map((el) => `${el.dataset.entity}=${[...el.classList].find((c) => c.startsWith("fp3d-dev-h-")).slice(11)}`);
  });

// the layer off: no badges, no button
await setup(false);
await sleep(1500);
console.log("off:", (await badges()).join(" ") || "(no badges)");
await page.screenshot({ path: join(outDir, "health-off.png") });

// on: the whole house with its badges and the button with the counts
await setup(true);
await sleep(2500);
console.log("on:", (await badges()).join(" "));
await page.screenshot({ path: join(outDir, "health-house.png") });

// the floor, the list open
await page.evaluate(async (floorId) => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel._floorId = floorId;
  await panel.updateComplete;
  const view = panel.shadowRoot.querySelector("fp3d-view3d");
  await new Promise((r) => setTimeout(r, 1800));
  const v = view.viewer;
  const T = v.controls.view.target.constructor;
  v.controls.flyTo({ target: new T(6, 0, 4), radius: 13.5, theta: 0, phi: 0.6 }, 0);
  view.shadowRoot.querySelector("fp3d-health-panel")?.shadowRoot.querySelector(".chip")?.click();
}, ground.id);
await sleep(2500);
const lines = await page.evaluate(() => {
  const el = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot.querySelector("fp3d-health-panel");
  return [...(el?.shadowRoot.querySelectorAll(".line") ?? [])].map((l) => l.textContent.replace(/\s+/g, " ").trim());
});
console.log("list:", lines.join(" | "));
await page.screenshot({ path: join(outDir, "health-list.png") });
await browser.close();
server.close();
