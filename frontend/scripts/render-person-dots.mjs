// Visual review of people as dots at their real position (#637): the sample home's ground floor with two people opted
// in. Anna has an x/y tracker (ESPresense companion style, its frame laid onto the plan by two point pairs) and walks in
// the lounge, where an mmWave radar's target is taken for her (nearest her BLE fix): sharp, small ring. Ben is placed
// by distances to three receivers in the home office (trilateration): a wider ring. Shot in 3D and on the 2D plan once
// the dots have settled, a moment after both walked on (eased, at most 2 m/s) and after they arrived.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-person-dots.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/dots-3d.png, dots-3d-moving.png, dots-2d.png and dots-2d-moving.png, and prints where the people
// stand in plan metres.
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
if (!outDir) throw new Error("usage: render-person-dots.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = plan.floors.slice(0, 1);
const [ground] = plan.floors;
const RADAR = "binary_sensor.lounge_radar_presence";
const RX = [
  ["sensor.office_proxy_door", 8.3, 4.8],
  ["sensor.office_proxy_window", 11.7, 4.8],
  ["sensor.office_proxy_desk", 10, 7.7],
];
ground.placements = [
  { entity_id: RADAR, x: 10, z: 0.15, y: 1.6, rotation: 0, fov: 120, reach: 5, radar: {} },
  ...RX.map(([entity_id, x, z]) => ({ entity_id, x, z, y: 1.2 })),
];
plan.settings = {
  ...plan.settings,
  demo: false,
  person_dots: {
    people: [
      { person: "person.anna", on: true, xy: "device_tracker.anna_phone" },
      { person: "person.ben", on: true, distances: RX.map(([id]) => ({ sensor: `sensor.ben_phone_distance_to_${id.slice(7)}`, receiver: id })), radar: false },
      // opted out: never shown, although her tracker gives x/y
      { person: "person.cara", on: false, xy: "device_tracker.cara_phone" },
    ],
    // the tracker counts from the lounge's front left corner, its y into the room
    align: { tracker: [[0, 0], [4, 0]], plan: [[8, 0], [12, 0]] },
  },
};

const now = Date.now();
const ago = (min) => new Date(now - min * 60_000).toISOString();
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: ago(5), last_updated: ago(5) });
const mm = { unit_of_measurement: "mm", device_class: "distance" };
/** Anna: tracker x/y (lounge frame) and the radar's target (mm, sensor frame); Ben: his true point → three distances. */
const at = (anna, target, ben) => [
  S("device_tracker.anna_phone", "home", { friendly_name: "Anna's phone", x: anna[0], y: anna[1], confidence: 70 }),
  S("sensor.lounge_radar_target_1_x", String(target[0]), mm),
  S("sensor.lounge_radar_target_1_y", String(target[1]), mm),
  ...RX.map(([id, x, z]) => S(`sensor.ben_phone_distance_to_${id.slice(7)}`, (Math.hypot(ben[0] - x, ben[1] - z) * (1 + 0.06 * Math.sin(x * 3 + z))).toFixed(2), { unit_of_measurement: "m", device_class: "distance" })),
];
const STATES = [
  S("person.anna", "home", { friendly_name: "Anna Cook" }),
  S("person.ben", "home", { friendly_name: "Ben Cook" }),
  S("person.cara", "home", { friendly_name: "Cara Cook" }),
  S("device_tracker.cara_phone", "home", { x: 1, y: 1 }),
  S(RADAR, "on", { friendly_name: "Lounge radar", device_class: "occupancy" }),
  ...RX.map(([id]) => S(id, "-60", { friendly_name: id.slice(7).replace(/_/g, " ") })),
  ...at([2.6, 2.1], [-800, 2100], [9.4, 5.6]),
];
const ENTITIES = Object.fromEntries(
  ["sensor.lounge_radar_target_1_x", "sensor.lounge_radar_target_1_y", RADAR].map((id) => [id, { entity_id: id, platform: "esphome", name: null, device_id: "d_radar", area_id: null }]),
);
const DEVICES = { d_radar: { id: "d_radar", area_id: null, name: "Lounge radar" } };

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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--ignore-gpu-blocklist", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** New states into the panel (and the view, which the panel hands them to). */
const push = (states) =>
  page.evaluate(
    async ({ states, entities, devices, look }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
      for (const st of states) s[st.entity_id] = st;
      const hass = { ...panel.hass, user: { ...(panel.hass.user ?? {}), is_admin: true }, states: s, entities: { ...panel.hass.entities, ...entities }, devices: { ...(panel.hass.devices ?? {}), ...devices } };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      await panel.updateComplete;
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      view.hass = hass;
      await view.updateComplete;
    },
    { states, entities: ENTITIES, devices: DEVICES, look: LOOK },
  );

const people = () =>
  page.evaluate(() => {
    const view = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d");
    const spots = view.dotsLayer?.spots?.();
    return spots ? Object.fromEntries([...spots].map(([id, s]) => [id, [+s.x.toFixed(2), +s.z.toFixed(2), s.roomId, +s.alpha.toFixed(2)]])) : null;
  });

await push(STATES);
await page.evaluate(async (floorId) => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel._floorId = floorId;
  await panel.updateComplete;
}, ground.id);
for (const flat of [false, true]) {
  await page.evaluate(async (flat) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    panel.setPlan2d(flat);
    await panel.updateComplete;
  }, flat);
  await sleep(3500);
  await push(STATES);
  if (!flat) {
    await page.evaluate(() => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(10, 0.4, 4.2), radius: 10, theta: -0.35, phi: 0.55 }, 0);
    });
  } else {
    await page.evaluate(() => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      for (let i = 0; i < 4; i++) v.navigate("in");
    });
    await sleep(400);
    await page.evaluate(() => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      v.focus(v.overlay().floorId, 10, 4.2, 0, null);
    });
  }
  await sleep(2500);
  const tag = flat ? "2d" : "3d";
  console.log(`${tag} settled:`, JSON.stringify(await people()));
  await page.screenshot({ path: join(outDir, `dots-${tag}.png`) });
  // both walk on: Anna (radar) across the lounge, Ben (trilaterated) across the office
  await push(at([3.2, 3.4], [-1300, 3400], [10.6, 6.7]));
  await sleep(450);
  console.log(`${tag} moving:`, JSON.stringify(await people()));
  await page.screenshot({ path: join(outDir, `dots-${tag}-moving.png`) });
  await sleep(2500);
  console.log(`${tag} arrived:`, JSON.stringify(await people()));
  await push(at([2.6, 2.1], [-800, 2100], [9.4, 5.6]));
  await sleep(2500);
}
await browser.close();
server.close();
