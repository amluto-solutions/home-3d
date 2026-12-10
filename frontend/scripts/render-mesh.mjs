// Visual review of the Zigbee and Thread mesh map (#625): the sample home's two floors with placed Zigbee devices (the
// coordinator in the office, a plug and a bulb as routers, end devices, one with only a weak link, one down upstairs) and
// Thread devices (a hub that is a border router, a bulb as router, a lock with a weak link), read from a mocked ZHA
// `zha/devices` answer and a mocked Matter `matter/network_topology` answer. Shot with the layer off, on for the whole
// house, and on for the ground floor with its list open.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-mesh.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/mesh-off.png, mesh-house.png and mesh-floor.png; prints what the layer counted and listed.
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
if (!outDir) throw new Error("usage: render-mesh.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = plan.floors.slice(0, 2);
const [ground, first] = plan.floors;
plan.settings = { ...plan.settings, demo: false };
const pin = (entity_id, x, z, y = null) => ({ entity_id, x, z, y, mount: null });
ground.placements = [
  pin("sensor.zigbee_coordinator", 10.8, 7.2, 1.1),
  pin("switch.kitchen_plug", 4.2, 0.6, 0.3),
  pin("light.lounge_bulb", 10, 2.2, 2.3),
  pin("binary_sensor.hall_motion", 4.4, 6.2, 2.2),
  pin("binary_sensor.garage_door", 0.6, 7.4, 1.8),
  pin("sensor.aqara_hub", 6.8, 1.0, 1.0),
  pin("light.nanoleaf_lounge", 11.4, 3.8, 2.3),
  pin("lock.front_door", 5.0, 7.8, 1.0),
];
first.placements = [
  pin("binary_sensor.landing_motion", 4.6, 6.4, 2.2),
  pin("climate.bedroom_2_trv", 10.6, 1.4, 0.5),
  pin("binary_sensor.loft_hatch", 10.2, 7.0, 2.4),
];

const now = Date.now();
const ago = (min) => new Date(now - min * 60_000).toISOString();
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: ago(90), last_updated: ago(90) });
const STATES = [
  S("sensor.zigbee_coordinator", "online", { friendly_name: "Zigbee coordinator" }),
  S("switch.kitchen_plug", "on", { friendly_name: "Kitchen plug" }),
  S("light.lounge_bulb", "on", { friendly_name: "Lounge bulb", brightness: 200 }),
  S("binary_sensor.hall_motion", "off", { friendly_name: "Hall motion", device_class: "motion" }),
  S("binary_sensor.garage_door", "off", { friendly_name: "Garage door", device_class: "door" }),
  S("sensor.aqara_hub", "online", { friendly_name: "Aqara hub" }),
  S("light.nanoleaf_lounge", "off", { friendly_name: "Nanoleaf lamp" }),
  S("lock.front_door", "locked", { friendly_name: "Front door lock" }),
  S("binary_sensor.landing_motion", "off", { friendly_name: "Landing motion", device_class: "motion" }),
  S("climate.bedroom_2_trv", "heat", { friendly_name: "Bedroom 2 radiator", current_temperature: 19.5, temperature: 20 }),
  S("binary_sensor.loft_hatch", "unavailable", { friendly_name: "Loft hatch" }),
];
const DEVICE = {
  "sensor.zigbee_coordinator": "d_coord",
  "switch.kitchen_plug": "d_plug",
  "light.lounge_bulb": "d_bulb",
  "binary_sensor.hall_motion": "d_hall",
  "binary_sensor.garage_door": "d_garage",
  "sensor.aqara_hub": "d_hub",
  "light.nanoleaf_lounge": "d_nanoleaf",
  "lock.front_door": "d_lock",
  "binary_sensor.landing_motion": "d_landing",
  "climate.bedroom_2_trv": "d_trv",
  "binary_sensor.loft_hatch": "d_loft",
};
const ENTITIES = Object.fromEntries(STATES.map((s) => [s.entity_id, { entity_id: s.entity_id, platform: "review", name: null, device_id: DEVICE[s.entity_id] ?? null, area_id: null }]));
const DEVICES = Object.fromEntries(Object.values(DEVICE).map((id) => [id, { id, area_id: null, name: null }]));

const ieee = (n) => `00:12:4b:00:00:00:00:${String(n).padStart(2, "0")}`;
const nb = (n, lqi, relationship) => ({ ieee: ieee(n), lqi: String(lqi), relationship });
const ZHA = [
  { ieee: ieee(1), name: "Zigbee coordinator", device_type: "Coordinator", available: true, device_reg_id: "d_coord", neighbors: [nb(2, 205, "Child"), nb(3, 150, "Sibling"), nb(4, 230, "Child"), nb(8, 120, "Child")] },
  { ieee: ieee(2), name: "Kitchen plug", device_type: "Router", available: true, device_reg_id: "d_plug", neighbors: [nb(1, 200, "Parent"), nb(5, 58, "Child"), nb(3, 110, "Sibling")] },
  { ieee: ieee(3), name: "Lounge bulb", device_type: "Router", available: true, device_reg_id: "d_bulb", neighbors: [nb(1, 160, "Parent"), nb(6, 190, "Child"), nb(7, 0, "Child")] },
  { ieee: ieee(4), name: "Hall motion", device_type: "EndDevice", available: true, device_reg_id: "d_hall" },
  { ieee: ieee(5), name: "Garage door", device_type: "EndDevice", available: true, device_reg_id: "d_garage" },
  { ieee: ieee(6), name: "Bedroom 2 radiator", device_type: "EndDevice", available: true, device_reg_id: "d_trv" },
  { ieee: ieee(7), name: "Loft hatch", device_type: "EndDevice", available: false, device_reg_id: "d_loft" },
  { ieee: ieee(8), name: "Landing motion", device_type: "EndDevice", available: true, device_reg_id: "d_landing" },
  { ieee: ieee(9), name: "Shed sensor", device_type: "EndDevice", available: true, device_reg_id: "d_shed" },
];
const MATTER = {
  collected_at: now / 1000,
  nodes: [
    { id: "otbr", kind: "border_router", network_type: "thread", ha_device_id: null, role: "leader", available: true, vendor_name: "Home Assistant", model_name: "OpenThread Border Router" },
    { id: "hub", kind: "border_router", network_type: "thread", ha_device_id: "d_hub", role: "router", available: true, vendor_name: "Aqara", model_name: "Hub M3" },
    { id: "node-1", kind: "matter", network_type: "thread", ha_device_id: "d_nanoleaf", role: "router", available: true, vendor_name: "Nanoleaf", model_name: "Essentials A19" },
    { id: "node-2", kind: "matter", network_type: "thread", ha_device_id: "d_lock", role: "sleepy_end_device", available: true, vendor_name: "Aqara", model_name: "U100" },
  ],
  connections: [
    { source: "otbr", target: "hub", network: "thread", strength: "strong", source_to_target: { lqi: 240, rssi: -48 } },
    { source: "hub", target: "node-1", network: "thread", strength: "medium", source_to_target: { lqi: 150, rssi: -70 } },
    { source: "hub", target: "node-2", network: "thread", strength: "weak", source_to_target: { lqi: 80, rssi: -88 } },
  ],
};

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

const setup = async (mesh) =>
  page.evaluate(
    async ({ states, entities, devices, look, mesh, zha, matter }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
      for (const st of states) s[st.entity_id] = st;
      const base = panel.hass;
      const callWS = async (msg) => (msg.type === "zha/devices" ? zha : msg.type === "matter/network_topology" ? matter : base.callWS(msg));
      const hass = { ...base, callWS, user: { ...(base.user ?? {}), is_admin: true }, states: s, entities: { ...base.entities, ...entities }, devices: { ...(base.devices ?? {}), ...devices } };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      panel._mesh = mesh;
      panel._floorId = null;
      await panel.updateComplete;
      view.hass = hass;
      await view.updateComplete;
      await new Promise((r) => setTimeout(r, 1500));
    },
    { states: STATES, entities: ENTITIES, devices: DEVICES, look: LOOK, mesh, zha: ZHA, matter: MATTER },
  );

const viewOf = () => 'document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d")';
const drawn = () =>
  page.evaluate(`(() => {
    const view = ${viewOf()};
    let n = 0;
    view.viewer?.scene?.traverse?.((o) => { if (o.name === "fp3d-mesh-map") n++; });
    const chip = view.shadowRoot.querySelector("fp3d-mesh-panel")?.shadowRoot.querySelector(".chip");
    return { meshes: n, chip: chip ? chip.getAttribute("aria-label") : null };
  })()`);

// the layer off: nothing drawn, no button
await setup(false);
await sleep(1200);
console.log("off:", JSON.stringify(await drawn()));
await page.screenshot({ path: join(outDir, "mesh-off.png") });

// on: the whole house, a link between the floors
await setup(true);
await sleep(2500);
console.log("on:", JSON.stringify(await drawn()));
await page.evaluate(`(() => {
  const v = ${viewOf()}.viewer;
  const T = v.controls.view.target.constructor;
  v.controls.flyTo({ target: new T(6, 2.2, 4), radius: 21, theta: -0.55, phi: 0.95 }, 0);
})()`);
await sleep(1800);
await page.screenshot({ path: join(outDir, "mesh-house.png") });

// the ground floor from above, the list open
await page.evaluate(async (floorId) => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel._floorId = floorId;
  await panel.updateComplete;
}, ground.id);
await sleep(2000);
await page.evaluate(`(() => {
  const view = ${viewOf()};
  const v = view.viewer;
  const T = v.controls.view.target.constructor;
  v.controls.flyTo({ target: new T(6, 0, 4), radius: 14, theta: 0, phi: 0.62 }, 0);
  view.shadowRoot.querySelector("fp3d-mesh-panel")?.shadowRoot.querySelector(".chip")?.click();
})()`);
await sleep(2200);
const list = await page.evaluate(`(() => {
  const el = ${viewOf()}.shadowRoot.querySelector("fp3d-mesh-panel");
  return [...(el?.shadowRoot.querySelectorAll(".sum span, h3, .line, .warn") ?? [])].map((l) => l.textContent.replace(/\\s+/g, " ").trim());
})()`);
console.log("list:", list.join(" | "));
await page.screenshot({ path: join(outDir, "mesh-floor.png") });
await browser.close();
server.close();
