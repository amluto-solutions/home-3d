// Visual review of mmWave radar targets and zones (#624): the sample home's ground floor with an LD2450-like radar on the
// lounge's front wall, facing into the room. Two targets (x/y in mm), zone 1 read from the device (its occupancy sensor
// on: lit) and a plan-only zone by the window (no target inside: dim). Shot in 3D and on the 2D plan once the dots have
// settled, and again a moment after both targets moved (the dots on their way, eased).
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-radar.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/radar-3d.png, radar-3d-moving.png, radar-2d.png and radar-2d-moving.png, and prints where the dots
// are in plan metres.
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
if (!outDir) throw new Error("usage: render-radar.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = plan.floors.slice(0, 1);
const [ground] = plan.floors;
plan.settings = { ...plan.settings, demo: false };
const RADAR = "binary_sensor.lounge_radar_presence";
// on the lounge's front wall (x 8-12, z 0-4.5), 1.6 m up, facing +z into the room
ground.placements = [
  {
    entity_id: RADAR,
    x: 10,
    z: 0.15,
    y: 1.6,
    rotation: 0,
    fov: 120,
    reach: 5,
    radar: {
      zones: [
        // zone 1 of the sensor: x -1500..-300 mm (its right: plan x 10.3-11.5), y 1500..2800 mm
        { id: "zone_1", name: "Sofa", points: [[11.5, 1.65], [10.3, 1.65], [10.3, 2.95], [11.5, 2.95]], occupancy: "binary_sensor.lounge_radar_zone_1_occupancy", device_zone: 1 },
        // drawn on the plan only: lit while a target is inside
        { id: "desk", name: "Window seat", points: [[8.3, 3.2], [9.2, 3.2], [9.4, 4.3], [8.3, 4.3]] },
      ],
    },
  },
];

const now = Date.now();
const ago = (min) => new Date(now - min * 60_000).toISOString();
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: ago(5), last_updated: ago(5) });
const mm = { unit_of_measurement: "mm", device_class: "distance" };
const targets = (t1, t2) => [
  S("sensor.lounge_radar_target_1_x", String(t1[0]), mm),
  S("sensor.lounge_radar_target_1_y", String(t1[1]), mm),
  S("sensor.lounge_radar_target_2_x", String(t2[0]), mm),
  S("sensor.lounge_radar_target_2_y", String(t2[1]), mm),
  S("sensor.lounge_radar_target_3_x", "0", mm),
  S("sensor.lounge_radar_target_3_y", "0", mm),
];
const STATES = [
  S(RADAR, "on", { friendly_name: "Lounge radar", device_class: "occupancy" }),
  S("binary_sensor.lounge_radar_zone_1_occupancy", "on", { friendly_name: "Lounge radar zone 1", device_class: "occupancy" }),
  S("number.lounge_radar_zone_1_begin_x", "-1500", { unit_of_measurement: "mm", min: -4000, max: 4000 }),
  S("number.lounge_radar_zone_1_begin_y", "1500", { unit_of_measurement: "mm", min: 0, max: 6000 }),
  S("number.lounge_radar_zone_1_end_x", "-300", { unit_of_measurement: "mm", min: -4000, max: 4000 }),
  S("number.lounge_radar_zone_1_end_y", "2800", { unit_of_measurement: "mm", min: 0, max: 6000 }),
  // target 1 on the sofa (in zone 1), target 2 walking across the room
  ...targets([-800, 2100], [700, 3000]),
];
const ENTITIES = Object.fromEntries(STATES.map((s) => [s.entity_id, { entity_id: s.entity_id, platform: "esphome", name: null, device_id: "d_radar", area_id: null }]));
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

const dots = () =>
  page.evaluate(() => {
    const view = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d");
    const out = [];
    view.viewer?.scene?.traverse?.((o) => {
      if (o.name === "fp3d-radar" && o.isMesh && o.renderOrder === 6 && o.visible) out.push([+o.position.x.toFixed(2), +o.position.z.toFixed(2)]);
    });
    for (const c of view.shadowRoot.querySelectorAll(".fp3d-p2d-radar circle[stroke]")) if (Number(c.getAttribute("opacity")) > 0) out.push([+c.cx.baseVal.value.toFixed(2), +c.cy.baseVal.value.toFixed(2)]);
    return out;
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
      v.controls.flyTo({ target: new T(10, 0.4, 2.4), radius: 9, theta: 0.15, phi: 0.5 }, 0);
    });
  } else {
    // closer on the lounge
    await page.evaluate(() => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      for (let i = 0; i < 5; i++) v.navigate("in");
    });
    await sleep(400);
    await page.evaluate(() => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      v.focus(v.overlay().floorId, 10, 2.4, 0, null);
    });
  }
  await sleep(2500);
  const tag = flat ? "2d" : "3d";
  console.log(`${tag} settled:`, JSON.stringify(await dots()));
  await page.screenshot({ path: join(outDir, `radar-${tag}.png`) });
  // both walk on: the dots glide (eased) towards the new readings
  await push(targets([-1300, 2500], [1400, 2200]));
  await sleep(220);
  console.log(`${tag} moving:`, JSON.stringify(await dots()));
  await page.screenshot({ path: join(outDir, `radar-${tag}-moving.png`) });
  await sleep(2000);
  console.log(`${tag} arrived:`, JSON.stringify(await dots()));
  // back for the next view
  await push(targets([-800, 2100], [700, 3000]));
  await sleep(1500);
}
await browser.close();
server.close();
