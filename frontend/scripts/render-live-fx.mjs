// Visual review of the small live effects (#622): the sample home's ground floor with a wet leak sensor by the sink,
// Assist satellites listening, thinking and answering, doorbell event bursts, door locks (locked, unlocked, jammed and
// locked with the door open), a ceiling fan in reverse and an oscillating pedestal fan, shot close in 3D.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-live-fx.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/fx-*.png and prints what the viewer drew.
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
if (!outDir) throw new Error("usage: render-live-fx.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
const pin = (entity_id, x, z, y = null) => ({ entity_id, x, z, y, mount: null });
ground.placements = [
  pin("binary_sensor.sink_leak", 6.6, 1.25, 0.05),
  pin("assist_satellite.kitchen", 4.0, 1.4, 0.95),
  pin("assist_satellite.lounge", 10.3, 2.25, 0.9),
  pin("assist_satellite.office", 10.6, 6.6, 0.9),
  pin("event.doorbell", 4.2, 7.7, 1.3),
  pin("event.hall_button", 5.6, 5.4, 1.1),
];
const door = (id) => ground.openings.find((o) => o.id === id);
// front door: jammed; hallway to the garage: locked while open; kitchen: locked; lounge: unlocked
Object.assign(door("opening_9cg48td1"), { lock: "lock.front" });
Object.assign(door("opening_hw8fkeap"), { lock: "lock.side", contact: "binary_sensor.side_door" });
Object.assign(door("opening_v8uu9bmz"), { lock: "lock.kitchen", contact: "binary_sensor.kitchen_door" });
Object.assign(door("opening_nzbstl70"), { lock: "lock.lounge" });
const base = ground.furniture.find((f) => f.type === "lamp_ceiling");
ground.furniture.push(
  { ...base, id: "fx_ceiling_fan", type: "lamp_fan", x: 9.2, z: 1.3, w: 1.3, d: 1.3, h: 0.45, entity: "light.lounge_fan", fan: "fan.lounge_fan" },
  { ...base, id: "fx_pedestal", type: "pack:amluto.devices:pedestal_fan_18", x: 9.0, z: 6.2, rotation: 0, w: 0.52, d: 0.52, h: 1.38, entity: "fan.office_fan", mount_y: null },
  { ...base, id: "fx_tower", type: "pack:amluto.devices:tower_fan_1000", x: 11.4, z: 5.0, rotation: -90, w: 0.25, d: 0.27, h: 1.02, entity: "fan.office_tower", mount_y: null },
);

// the pack fans' recipes ride in the plan, as a saved plan carries them (the harness serves no packs)
const packDir = resolve(PACKS_DIR, "amluto.devices/heating");
plan.recipes = { ...(plan.recipes ?? {}) };
for (const id of ["pedestal_fan_18", "tower_fan_1000"]) {
  const item = JSON.parse(readFileSync(join(packDir, `${id}.json`), "utf8"));
  plan.recipes[`pack:amluto.devices:${id}`] = { pack: "amluto.devices", item: id, release: 1, hash: "sha256:review", recipe: item };
}

const now = Date.now();
const iso = (t) => new Date(t).toISOString();
const S = (entity_id, state, attributes = {}, changed = now - 60_000) => ({ entity_id, state, attributes, last_changed: iso(changed), last_updated: iso(changed) });
const STATES = [
  S("binary_sensor.sink_leak", "on", { friendly_name: "Sink leak", device_class: "moisture" }, now - 4 * 60_000),
  S("assist_satellite.kitchen", "listening", { friendly_name: "Kitchen voice" }),
  S("assist_satellite.lounge", "processing", { friendly_name: "Lounge voice" }),
  S("assist_satellite.office", "responding", { friendly_name: "Office voice" }),
  S("event.doorbell", iso(now - 10 * 60_000), { friendly_name: "Doorbell", event_type: "ring", device_class: "doorbell" }),
  S("event.hall_button", iso(now - 12 * 60_000), { friendly_name: "Hall button", event_type: "single_press", device_class: "button" }),
  S("lock.front", "jammed", { friendly_name: "Front door lock" }),
  S("lock.side", "locked", { friendly_name: "Side door lock" }),
  S("binary_sensor.side_door", "on", { friendly_name: "Side door", device_class: "door" }),
  S("lock.kitchen", "locked", { friendly_name: "Kitchen door lock" }),
  S("binary_sensor.kitchen_door", "off", { friendly_name: "Kitchen door", device_class: "door" }),
  S("lock.lounge", "unlocked", { friendly_name: "Lounge door lock" }),
  S("light.lounge_fan", "off", { friendly_name: "Lounge fan light" }),
  S("fan.lounge_fan", "on", { friendly_name: "Lounge fan", percentage: 60, direction: "reverse" }),
  S("fan.office_fan", "on", { friendly_name: "Office fan", percentage: 70, oscillating: true }),
  S("fan.office_tower", "on", { friendly_name: "Tower fan", percentage: 50, oscillating: true }),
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
  await page.screenshot({ path: join(outDir, `fx-${name}.png`) });
  console.log("wrote", `fx-${name}.png`);
};

const drawn = await page.evaluate(() => {
  const v = window.fxView.viewer;
  return { fx: v.fx?.size, live: v.live?.size, fans: v.fans?.size };
});
console.log("viewer:", JSON.stringify(drawn));

// where the warning locks' pulses sit, against their doors' middles
const where = await page.evaluate(() => {
  const view = window.fxView;
  const out = [];
  for (const [id, f] of view.viewer.fx.fx) {
    if (!id.startsWith("lock:")) continue;
    const o = id.slice(5);
    const mid = view.openingSpot(view.building, o);
    const lock = view.openingSpot(view.building, o, true);
    out.push({ id, at: [f.spec.x, f.spec.z].map((v) => +v.toFixed(2)), mid: [mid.x, mid.z].map((v) => +v.toFixed(2)), lock: [lock.x, lock.z].map((v) => +v.toFixed(2)), theta: +lock.theta.toFixed(2) });
  }
  return out;
});
console.log("lock pulses:", JSON.stringify(where));
// the whole floor
await look(6, 0, 4, 13.5, 0, 0.55);
await shot("overview");
// the leak by the sink: the puddle with its ripple
await look(6.4, 0, 1.4, 3.2, 0.2, 0.75);
await shot("leak");
await sleep(1300);
await shot("leak-ripple-later");
// the kitchen satellite listening, then the lounge one thinking and the office one answering
await look(4.0, 0.9, 1.4, 2.4, 0.3, 0.8);
await shot("assist-listening");
await look(10.3, 0.9, 2.25, 2.4, 0.3, 0.8);
await shot("assist-processing");
await look(10.6, 0.9, 6.6, 2.4, 0.3, 0.8);
await shot("assist-responding");
// each door with a lock, seen from inside its room at the lock (the view's own spot for it): the front door jammed (red
// frame and pulse), the side door locked while open (amber), the kitchen door locked (green), the lounge door unlocked
for (const [id, name] of [
  ["opening_9cg48td1", "lock-front-jammed"],
  ["opening_hw8fkeap", "lock-side-open-locked"],
  ["opening_v8uu9bmz", "lock-kitchen-locked"],
  ["opening_nzbstl70", "lock-lounge-unlocked"],
]) {
  const spot = await page.evaluate((id) => window.fxView.openingSpot(window.fxView.building, id, true), id);
  await look(spot.x - Math.sin(spot.theta) * 0.2, 1.15, spot.z - Math.cos(spot.theta) * 0.2, 2.2, spot.theta + 0.35, 1.25);
  await shot(name);
}
// the doorbell rings: a burst at its pin, caught at 0.25 s and 0.7 s
await look(4.4, 1.2, 7.0, 3.6, 0.4, 0.85);
await setStates([["event.doorbell", new Date().toISOString(), { event_type: "ring" }]]);
await sleep(250);
await shot("event-burst-early");
await sleep(450);
await shot("event-burst-late");
await sleep(1500);
await shot("event-after");
// the pedestal fan's head sweeping, at three moments
await look(9.3, 0.9, 6.2, 2.6, 0, 0.6);
for (const n of [1, 2, 3]) {
  await shot(`fan-sweep-${n}`);
  await sleep(2600);
}
const yaw = await page.evaluate(() => [...window.fxView.viewer.live.parts.values()].filter((p) => p.swing).map((p) => ({ item: p.furnitureId, yaw: +((p.yaw * 180) / Math.PI).toFixed(1), rate: +p.swing.rate.toFixed(3) })));
console.log("fan heads:", JSON.stringify(yaw));
// the ceiling fan in reverse: its blade speed (negative) after it spun up
const ceiling = await page.evaluate(() => [...window.fxView.viewer.fans.values()].map((f) => ({ speed: f.speed, v: +f.v.toFixed(3) })));
console.log("ceiling fans:", JSON.stringify(ceiling));
// what the house check list says
const feed = await page.evaluate(() => {
  const input = window.fxView.nowInput();
  return input ? { events: input.events, alerts: input.alerts.map((a) => a.text) } : null;
});
console.log("feed:", JSON.stringify(feed));
await browser.close();
server.close();
