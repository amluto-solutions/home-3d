// Visual review of the filament slots (#657-#660): a P1S with an AMS on top, an AMS 2 Pro and an AMS lite on their own,
// linked to a printer with two units and an external spool. Shots of the reels in 3D, the cards with their slots, the
// details of a slot, a reel swapped and the printer going away.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-ams.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/ams-*.png and prints what the view found.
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
const assets = resolve(front, "../assets");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-ams.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
plan.floors = [ground];
const base = ground.furniture.find((f) => f.type === "lamp_ceiling");
if (process.env.HOME3D_CLEAN) ground.furniture = []; // only the printers, for clear pictures
const packDir = resolve(PACKS_DIR, "amluto.makers/tech");
plan.recipes = { ...(plan.recipes ?? {}) };
const printer = (id, item, x, z, entity, binds, name = null) => {
  const recipe = JSON.parse(readFileSync(join(packDir, `${item}.json`), "utf8"));
  plan.recipes[`pack:amluto.makers:${item}`] = { pack: "amluto.makers", item, release: 1, hash: "sha256:review", recipe };
  const [w, d, h] = recipe.size;
  ground.furniture.push({ ...base, id, type: `pack:amluto.makers:${item}`, x, z, rotation: 180, w, d, h, entity, mount_y: null, binds, name });
};
printer("p1s", "bambu_p1s_3d_printer_ams", 9.0, 7.3, "sensor.p1s_print_status", null, "P1S");
printer("two", "bambu_ams_2_pro", 9.8, 7.3, "sensor.ams2_humidity", null, "AMS 2 Pro");
printer("lite", "bambu_ams_lite", 10.5, 7.3, "sensor.ams1_tray_1", null, "AMS lite");

const now = Date.now();
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: new Date(now).toISOString(), last_updated: new Date(now).toISOString() });
const reel = (slot, color, name, type, more = {}) => ({ slot, color, cols: [color], name, type, empty: false, active: false, in_extruder: false, remain: -1, remain_enabled: true, tray_weight: "0", nozzle_temp_min: "190", nozzle_temp_max: "240", dry_temp: "0", dry_time: "0", k_value: 0.02, color_name: null, ...more });
const none = (slot) => ({ slot, color: "#00000000", cols: [], name: "Empty", type: "Empty", empty: true, active: false, in_extruder: false, remain: -1, remain_enabled: true });
const TRAYS = {
  ams1: [reel(1, "#BCBCBCFF", "Generic PLA Silk", "PLA", { active: true, in_extruder: true }), none(2), reel(3, "#FF6A13FF", "Bambu PLA Basic", "PLA", { remain: 25, tray_weight: "1000", color_name: "Orange", dry_temp: "55", dry_time: "8", filament_diameter: "1.75" }), reel(4, "#FFFFFFFF", "Generic PLA", "PLA")],
  ams2: [reel(1, "#101010FF", "Bambu PETG HF", "PETG", { remain: 80, tray_weight: "1000" }), reel(2, "#00AE42FF", "Bambu ABS", "ABS", { remain: 5, tray_weight: "1000" }), reel(3, "#F5547CFF", "PLA Silk Multi-Color", "PLA", { cols: ["#F5547CFF", "#2F62B5FF", "#F2C230FF"], remain: 60 }), none(4)],
};
// [state, device, translation key]: what ha-bambulab makes
const ENTITIES = [
  [S("sensor.p1s_print_status", "idle", { friendly_name: "P1S Print status", device_class: "enum" }), "p1s", "print_status"],
  [S("sensor.p1s_nozzle_temperature", "26", { friendly_name: "P1S Nozzle temperature", unit_of_measurement: "°C", device_class: "temperature" }), "p1s"],
  [S("sensor.p1s_active_tray", "Generic PLA Silk", { friendly_name: "P1S Active tray", color: "#BCBCBCFF" }), "p1s", "active_tray"],
  [S("sensor.spool", "Empty", { ...none(1), slot: undefined }), "spool", "external_spool"],
  ...Object.entries(TRAYS).flatMap(([d, l]) => [...l.map((a) => [S(`sensor.${d}_tray_${a.slot}`, a.name, a), d, "tray"]), [S(`sensor.${d}_humidity`, "35", { unit_of_measurement: "%", device_class: "humidity" }), d, "humidity"], [S(`sensor.${d}_temperature`, "27.6", { unit_of_measurement: "°C", device_class: "temperature" }), d, "ams_temp"]]),
];
const DEVICES = { p1s: { id: "p1s", model: "P1S" }, spool: { id: "spool", name: "P1S_ExternalSpool", model: "External Spool", via_device_id: "p1s" }, ams1: { id: "ams1", name: "P1S_AMS_1", model: "AMS", via_device_id: "p1s" }, ams2: { id: "ams2", name: "P1S_AMS_2", model: "AMS 2 Pro", via_device_id: "p1s" } };

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  // the browser asks for a page icon: none (its 404 was the one console error of the render)
  if (path === "/favicon.ico") return send(204, "");
  if (path === "/plan.json") return send(200, JSON.stringify(plan), "application/json");
  // stand-ins for Home Assistant's camera and image proxies: the camera's still and the job's picture
  if (path.startsWith("/api/camera_proxy/")) return send(200, readFileSync(join(assets, "home3d-3d-day.png")), "image/png");
  if (path.startsWith("/api/image_proxy/")) return send(200, readFileSync(join(assets, "home3d-2d-plan.png")), "image/png");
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

await page.evaluate(
  async ({ entities, devices, look, floorId }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "below_horizon", attributes: { elevation: -10, azimuth: 300 } } };
    const reg = { ...(panel.hass.entities ?? {}) };
    for (const [st, device, key] of entities) {
      s[st.entity_id] = st;
      reg[st.entity_id] = { entity_id: st.entity_id, device_id: device, translation_key: key };
    }
    const hass = { ...panel.hass, states: s, entities: reg, devices: { ...panel.hass.devices, ...devices } };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    panel._floorId = floorId;
    await panel.updateComplete;
    view.hass = hass;
    await view.updateComplete;
    window.prView = view;
  },
  { entities: ENTITIES, devices: DEVICES, look: LOOK, floorId: ground.id },
);
await sleep(3000);

const ZOOM = Number(process.env.HOME3D_ZOOM ?? 1); // > 1 backs the camera off, for tall printers (printer + AMS)
const look = async (x, y, z, radius, theta, phi) => {
  radius *= ZOOM;
  y = y * ZOOM;
  if (process.env.HOME3D_VIEW) [x, y, z, radius, theta, phi] = process.env.HOME3D_VIEW.split(",").map(Number); // a fixed camera for every shot
  await page.evaluate(
    ({ x, y, z, radius, theta, phi }) => {
      const v = window.prView.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(x, y, z), radius, theta, phi }, 0);
    },
    { x, y, z, radius, theta, phi },
  );
  await sleep(900);
};
const setStates = async (list) =>
  page.evaluate((list) => {
    const view = window.prView;
    const s = { ...view.hass.states };
    const t = new Date().toISOString();
    for (const [id, state, attributes] of list) s[id] = { ...s[id], entity_id: id, state, attributes: { ...(s[id]?.attributes ?? {}), ...attributes }, last_changed: t, last_updated: t };
    const hass = { ...view.hass, states: s };
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    panel.hass = hass;
    view.hass = hass;
  }, list);
const shot = async (name) => {
  await page.screenshot({ path: join(outDir, `ams-${name}.png`) });
  console.log("wrote", `ams-${name}.png`);
};
const reels = () => page.evaluate(() => [...window.prView.viewer.live.parts].filter(([, p]) => p.model.bind.kind === "reel" && p.model.bind.amount !== 0).map(([id, p]) => `${id.split("|")[0]} ${p.model.bind.piece}: ${p.paint} ${Number.isNaN(p.value) ? "as drawn" : p.value.toFixed(2)}${p.mesh.visible ? "" : " hidden"}`));
const cards = () => page.evaluate(() => [...window.prView.renderRoot.querySelectorAll(".fp3d-holo-printer")].map((el) => [el.hidden, el.offsetWidth, el.offsetHeight, el.textContent.replace(/\s+/g, " ").trim().slice(0, 300)]));
await page.evaluate(() => { const v = window.prView; for (const f of ["p1s", "two", "lite"]) v.hidePrinterCard(f); });
await look(9.7, 0.45, 7.3, 1.6, 0.0, 0.7);
await shot("reels");
console.log((await reels()).join("\n"));
await page.evaluate(() => { const v = window.prView; for (const f of ["p1s", "two", "lite"]) v.hidePrinterCard(f, false); });
await look(9.8, 0.6, 6.6, 3.4, 0.0, 0.85);
await sleep(1500);
await shot("cards");
console.log(JSON.stringify(await cards(), null, 1));
const open = async (card, slot) => { await page.evaluate(({ card, slot }) => window.prView.renderRoot.querySelectorAll(".fp3d-holo-printer")[card].querySelectorAll(".p-slot")[slot].click(), { card, slot }); await sleep(500); };
await open(0, 2);
await shot("details");
await page.evaluate(() => window.prView.renderRoot.querySelector(".fp3d-holo-printer .fp3d-holo-zoom").click());
await sleep(1200);
await shot("zoom");
await page.evaluate(() => window.prView.zoomTo(null));
await sleep(500);
// a reel put into the empty slot 2, the printer gone, the printer back with slot 1 taken out
const live = async (what) => { await sleep(1500); console.log(what, "\n" + (await reels()).filter((x) => x.startsWith("p1s")).join("\n")); };
await setStates([["sensor.ams1_tray_2", "Generic PETG", reel(2, "#7A2BC8FF", "Generic PETG", "PETG")]]);
await live("slot 2 filled");
await setStates([1, 2, 3, 4].map((n) => [`sensor.ams1_tray_${n}`, "unavailable", {}]));
await live("printer away");
await shot("away");
await setStates([["sensor.ams1_tray_1", "Empty", none(1)]]);
await live("slot 1 emptied");
await browser.close();
server.close();
