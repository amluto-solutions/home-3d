// Visual review of the pins for every entity domain (#618): the sample home's ground floor with areas and a pin of each
// new kind (water heater, valve, humidifier, mower, siren, alarm panel, doorbell event, button, to-do list, timer, remote,
// robot vacuum, weather, air quality, update, number, picture), shot from above in 3D; then the editor's device list of
// the hallway, with placed and unplaced entities of the new kinds.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-pins.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/pins-3d.png, pins-3d-close.png and pins-device-panel.png; prints the pins the view drew.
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
if (!outDir) throw new Error("usage: render-pins.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
const AREA = { "Utility room": "utility", Garage: "garage", "Kitchen-diner": "kitchen", Lounge: "lounge", Hallway: "hallway", "Home office": "office" };
for (const r of ground.rooms) r.area_id = AREA[r.name] ?? null;
const pin = (entity_id, x, z) => ({ entity_id, x, z, y: null, mount: null });
ground.placements = [
  pin("water_heater.cylinder", 0.6, 0.6),
  pin("valve.water_main", 2.4, 0.5),
  pin("humidifier.dehumidifier", 1.5, 2.0),
  pin("lawn_mower.mower", 1.5, 6.5),
  pin("siren.garage", 0.5, 3.0),
  pin("todo.shopping", 4.0, 1.0),
  pin("timer.oven", 5.6, 0.7),
  pin("alarm_control_panel.house", 3.4, 7.5),
  pin("event.doorbell", 5.5, 7.6),
  pin("input_button.goodnight", 4.5, 5.1),
  pin("remote.tv", 10.0, 3.6),
  pin("vacuum.robot", 9.0, 1.0),
  pin("weather.home", 11.5, 0.5),
  pin("air_quality.office", 10.0, 6.0),
  pin("update.nas", 11.4, 7.4),
  pin("number.desk_height", 8.8, 5.3),
  pin("image.front_door", 8.6, 7.5),
];

const at = "2026-12-09T10:00:00Z";
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: at, last_updated: at });
const STATES = [
  S("water_heater.cylinder", "eco", { friendly_name: "Hot water cylinder", current_temperature: 52, temperature: 55 }),
  S("valve.water_main", "open", { friendly_name: "Water main", current_position: 100 }),
  S("humidifier.dehumidifier", "on", { friendly_name: "Dehumidifier", humidity: 50 }),
  S("lawn_mower.mower", "docked", { friendly_name: "Mower" }),
  S("siren.garage", "off", { friendly_name: "Garage siren" }),
  S("todo.shopping", "4", { friendly_name: "Shopping list" }),
  S("timer.oven", "active", { friendly_name: "Oven timer", finishes_at: new Date(Date.now() + 25 * 60000).toISOString() }),
  S("alarm_control_panel.house", "armed_home", { friendly_name: "House alarm" }),
  S("event.doorbell", at, { friendly_name: "Doorbell", event_type: "ring", device_class: "doorbell" }),
  S("input_button.goodnight", "unknown", { friendly_name: "Goodnight" }),
  S("remote.tv", "on", { friendly_name: "TV remote" }),
  S("vacuum.robot", "docked", { friendly_name: "Robot vacuum" }),
  S("weather.home", "partlycloudy", { friendly_name: "Home", temperature: 7, temperature_unit: "°C" }),
  S("air_quality.office", "9", { friendly_name: "Office air" }),
  S("update.nas", "on", { friendly_name: "NAS firmware", installed_version: "7.2.1", latest_version: "7.2.2" }),
  S("number.desk_height", "74", { friendly_name: "Desk height", unit_of_measurement: "cm" }),
  S("image.front_door", at, { friendly_name: "Front door snapshot" }),
  // unplaced in the hallway: offered in the device list
  S("input_select.house_mode", "Home", { friendly_name: "Hallway House mode", options: ["Home", "Away", "Night"] }),
  S("text.hall_message", "Back at six", { friendly_name: "Hallway Message board" }),
  S("button.hall_chime", "unknown", { friendly_name: "Hallway Chime" }),
  S("siren.hall", "off", { friendly_name: "Hallway Siren" }),
];
const AREAS = Object.fromEntries(Object.entries(AREA).map(([name, id]) => [id, { area_id: id, name }]));
const areaOf = { cylinder: "utility", water_main: "utility", dehumidifier: "utility", mower: "garage", garage: "garage", shopping: "kitchen", oven: "kitchen", house: "hallway", doorbell: "hallway", goodnight: "hallway", tv: "lounge", robot: "lounge", office: "office", nas: "office", desk_height: "office", front_door: "hallway", house_mode: "hallway", hall_message: "hallway", hall_chime: "hallway", hall: "hallway" };
const ENTITIES = Object.fromEntries(
  STATES.map((s) => {
    const key = s.entity_id.split(".")[1];
    return [s.entity_id, { entity_id: s.entity_id, platform: "review", name: null, device_id: null, area_id: s.entity_id.startsWith("weather.") ? null : (areaOf[key] ?? null) }];
  }),
);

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

/** Our states, entities and areas on top of the harness's; the look; the camera over the ground floor. */
const drawn = await page.evaluate(
  async ({ states, entities, areas, look, floorId }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
    for (const st of states) s[st.entity_id] = st;
    const hass = { ...panel.hass, states: s, entities: { ...panel.hass.entities, ...entities }, areas: { ...(panel.hass.areas ?? {}), ...areas } };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    panel._floorId = floorId;
    await panel.updateComplete;
    view.hass = hass;
    await view.updateComplete;
    const v = view.viewer;
    const T = v.controls.view.target.constructor;
    v.controls.flyTo({ target: new T(6, 0, 4), radius: 13.5, theta: 0, phi: 0.55 }, 0);
    await new Promise((r) => setTimeout(r, 2500));
    return [...view.shadowRoot.querySelectorAll(".fp3d-marker, [data-entity]")].map((el) => el.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
  },
  { states: STATES, entities: ENTITIES, areas: AREAS, look: LOOK, floorId: ground.id },
);
console.log("pins drawn:", drawn.length ? drawn.join(" | ") : "(none found by selector)");
await sleep(1000);
await page.screenshot({ path: join(outDir, "pins-3d.png") });
// closer, over the hallway and the utility room
await page.evaluate(async () => {
  const view = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d");
  const v = view.viewer;
  const T = v.controls.view.target.constructor;
  v.controls.flyTo({ target: new T(3, 0, 4.5), radius: 7.5, theta: 0.25, phi: 0.7 }, 0);
});
await sleep(2500);
await page.screenshot({ path: join(outDir, "pins-3d-close.png") });

// the editor: the hallway chosen, its device list open
await page.evaluate(async (roomId) => {
  const ed = await window.check.editor();
  ed.selectItem("room", roomId);
  await ed.updateComplete;
  await new Promise((r) => setTimeout(r, 300));
  // open the room's Devices fold
  const fold = [...ed.shadowRoot.querySelectorAll("button")].find((b) => /devices/i.test(b.textContent ?? "") && b.getAttribute("aria-expanded") === "false");
  fold?.click();
  await ed.updateComplete;
  await new Promise((r) => setTimeout(r, 500));
  ed.shadowRoot.querySelector(".fp3d-room-list")?.scrollIntoView({ block: "center" });
}, ground.rooms.find((r) => r.name === "Hallway").id);
await sleep(1000);
const list = await page.evaluate(() => {
  const ed = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-editor");
  return [...ed.shadowRoot.querySelectorAll(".fp3d-dev-row")].map((r) => r.textContent.replace(/\s+/g, " ").trim());
});
console.log("device list:", list.join(" | "));
await page.screenshot({ path: join(outDir, "pins-device-panel.png") });
await browser.close();
server.close();
