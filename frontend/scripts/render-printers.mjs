// Visual review of the 3D printers (#425, #426): three printers in the sample home's office, an enclosed Bambu-style
// printer printing (ring and chamber light), an open bed-slinger paused (amber ring, OctoPrint-style entities) and a
// resin printer idle. Shots of the ring filling eased after a print starts, the chamber light fading, and the printer
// cards (#426, on by default) beside a TV's card, with the job, times, layers, temperatures, filament, a print preview
// and a camera still (pictures served by this script); folded, hidden with ✕ and brought back with a tap, zoomed.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-printers.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/printer-*.png and prints what the view found.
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
if (!outDir) throw new Error("usage: render-printers.mjs <out-dir>");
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
// HOME3D_ITEMS="itemA,itemB,itemC" swaps the three printers for other pack items (the X1C-style entities drive the first)
const PRINTER_ITEMS = (process.env.HOME3D_ITEMS ?? "bambu_x1_carbon_3d_printer,bambu_a1_3d_printer,elegoo_mars_5_3d_printer").split(",");
printer("pr_x1", PRINTER_ITEMS[0], 9.0, 7.3, "sensor.x1c_print_status", null);
printer("pr_a1", PRINTER_ITEMS[1], 10.0, 7.3, "binary_sensor.octoprint_printing", null);
// a short name of its own (the others keep their long model names)
printer("pr_mars", PRINTER_ITEMS[2], 10.9, 7.3, "sensor.mars_print_status", null, "Mars");

const now = Date.now();
const iso = (t) => new Date(t).toISOString();
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: iso(now - 60_000), last_updated: iso(now - 60_000) });
// [state, device]: the printers' entities as their integrations name them (Bambu Lab, OctoPrint, a resin printer)
const ENTITIES = [
  [S("sensor.x1c_print_status", "idle", { friendly_name: "X1C Print status", device_class: "enum" }), "x1c"],
  [S("sensor.x1c_print_progress", "0", { friendly_name: "X1C Print progress", unit_of_measurement: "%" }), "x1c"],
  [S("sensor.x1c_nozzle_temperature", "26", { friendly_name: "X1C Nozzle temperature", unit_of_measurement: "°C", device_class: "temperature" }), "x1c"],
  [S("light.x1c_chamber_light", "off", { friendly_name: "X1C Chamber light", color_mode: "onoff" }), "x1c"],
  [S("camera.x1c_camera", "idle", { friendly_name: "X1C Camera", entity_picture: "/api/camera_proxy/camera.x1c_camera?token=review" }), "x1c"],
  [S("image.x1c_cover_image", iso(now), { friendly_name: "X1C Cover image", entity_picture: "/api/image_proxy/image.x1c_cover_image?token=review" }), "x1c"],
  [S("binary_sensor.octoprint_printing", "on", { friendly_name: "OctoPrint Printing" }), "octo"],
  [S("sensor.octoprint_current_state", "Paused", { friendly_name: "OctoPrint Current State" }), "octo"],
  [S("sensor.octoprint_job_percentage", "70", { friendly_name: "OctoPrint Job Percentage", unit_of_measurement: "%" }), "octo"],
  [S("camera.octoprint_camera", "idle", { friendly_name: "OctoPrint Camera", entity_picture: "/api/camera_proxy/camera.octoprint_camera?token=review" }), "octo"],
  [S("sensor.mars_print_status", "idle", { friendly_name: "Mars Print status", device_class: "enum" }), "mars"],
  // what the X1C's card shows beyond its look (ha-bambulab names)
  [S("sensor.x1c_remaining_time", "48", { friendly_name: "X1C Remaining time", unit_of_measurement: "min", device_class: "duration" }), "x1c"],
  [S("sensor.x1c_end_time", iso(now + 48 * 60_000), { friendly_name: "X1C End time", device_class: "timestamp" }), "x1c"],
  [S("sensor.x1c_start_time", iso(now - 85 * 60_000), { friendly_name: "X1C Start time", device_class: "timestamp" }), "x1c"],
  [S("sensor.x1c_current_layer", "182", { friendly_name: "X1C Current layer" }), "x1c"],
  [S("sensor.x1c_total_layer_count", "284", { friendly_name: "X1C Total layer count" }), "x1c"],
  [S("sensor.x1c_task_name", "Planetary gearbox housing", { friendly_name: "X1C Task name" }), "x1c"],
  [S("sensor.x1c_bed_temperature", "55", { friendly_name: "X1C Bed temperature", unit_of_measurement: "°C", device_class: "temperature" }), "x1c"],
  [S("sensor.x1c_target_bed_temperature", "55", { friendly_name: "X1C Target bed temperature", unit_of_measurement: "°C", device_class: "temperature" }), "x1c"],
  [S("sensor.x1c_chamber_temperature", "34", { friendly_name: "X1C Chamber temperature", unit_of_measurement: "°C", device_class: "temperature" }), "x1c"],
  [S("sensor.x1c_active_tray", "Bambu PLA Basic", { friendly_name: "X1C Active tray", color: "#FF6A13FF", type: "PLA" }), "x1c"],
  [S("sensor.octoprint_actual_tool0_temp", "205", { friendly_name: "OctoPrint actual tool0 temp", unit_of_measurement: "°C", device_class: "temperature" }), "octo"],
  [S("sensor.octoprint_actual_bed_temp", "60", { friendly_name: "OctoPrint actual bed temp", unit_of_measurement: "°C", device_class: "temperature" }), "octo"],
  [S("sensor.octoprint_estimated_finish_time", iso(now + 25 * 60_000), { friendly_name: "OctoPrint Estimated finish time", device_class: "timestamp" }), "octo"],
  // a TV in the same room: its card beside the printers' (they should look like one product)
  [S("media_player.office_tv", "playing", { friendly_name: "Office TV", device_class: "tv", media_title: "Gardeners' World", app_name: "BBC iPlayer", volume_level: 0.3 }), "tv"],
];
ground.placements = [...(ground.placements ?? []), { entity_id: "media_player.office_tv", x: 11.6, z: 5.2, y: 1.1, mount: null }];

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
  async ({ entities, look, floorId }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "below_horizon", attributes: { elevation: -10, azimuth: 300 } } };
    const reg = { ...(panel.hass.entities ?? {}) };
    for (const [st, device] of entities) {
      s[st.entity_id] = st;
      reg[st.entity_id] = { entity_id: st.entity_id, device_id: device };
    }
    const hass = { ...panel.hass, states: s, entities: reg };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    panel._floorId = floorId;
    await panel.updateComplete;
    view.hass = hass;
    await view.updateComplete;
    window.prView = view;
  },
  { entities: ENTITIES, look: LOOK, floorId: ground.id },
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
  await page.screenshot({ path: join(outDir, `printer-${name}.png`) });
  console.log("wrote", `printer-${name}.png`);
};
const ring = () =>
  page.evaluate(() => {
    const s = window.prView.viewer.screens.get("pr_x1");
    const f = s?.faces ?? [];
    return f.map((x) => `${x.part}:${(x.fill ?? x.level).toFixed?.(3)}:${x.color.map((c) => c.toFixed(2)).join("/")}`).join(" ");
  });

console.log("printers loaded:", await page.evaluate(() => !!window.prView.printers));
await look(10.0, 0.3, 7.3, 2.6, 0.0, 0.95);
await shot("idle");
// the X1C starts: status printing at 64 %, chamber light on; caught at 0.12 s, 0.4 s and settled
await setStates([
  ["sensor.x1c_print_status", "running", {}],
  ["sensor.x1c_print_progress", "64", {}],
  ["light.x1c_chamber_light", "on", { brightness: 255 }],
]);
await sleep(120);
console.log("0.12 s:", await ring());
await shot("start-early");
await sleep(280);
console.log("0.4 s:", await ring());
await shot("start-mid");
await sleep(1600);
console.log("settled:", await ring());
await shot("printing");
// closer, from above: the ring on the X1C's top, the amber ring on the paused A1
await look(9.5, 0.4, 7.3, 1.5, 0.0, 0.6);
await shot("rings-close");
// the pins say status and per cent
const pins = await page.evaluate(() =>
  [...window.prView.renderRoot.querySelectorAll(".fp3d-pin, .fp3d-marker")].map((p) => p.textContent.replace(/\s+/g, " ").trim()).filter((t) => /%|Paused|running|Idle|idle/i.test(t)),
);
console.log("pins:", JSON.stringify(pins));
// the cards are there by themselves (on by default), the TV's beside them
await look(10.2, 0.6, 6.6, 3.4, 0.0, 0.85);
await sleep(1500);
await shot("card");
const cards = await page.evaluate(() =>
  [...window.prView.renderRoot.querySelectorAll(".fp3d-holo-printer, .fp3d-holo-media")].map((el) => ({
    cls: el.className.replace(/\s+/g, " ").trim(),
    hidden: el.hidden,
    w: el.offsetWidth,
    text: el.textContent.replace(/\s+/g, " ").trim().slice(0, 240),
    imgs: [...el.querySelectorAll("img")].map((i) => i.naturalWidth),
  })),
);
console.log("cards:", JSON.stringify(cards, null, 1));
// the heads: one line for the name (cut with "…"), the live text beside it or below, the buttons inside the head
const heads = await page.evaluate(() =>
  [...window.prView.renderRoot.querySelectorAll(".fp3d-holo:not([hidden]) .fp3d-holo-head")].map((h) => {
    const name = h.querySelector(".fp3d-holo-htext > :first-child");
    const live = h.querySelector(".fp3d-holo-htext > .fp3d-holo-live");
    const box = h.getBoundingClientRect();
    const btns = [...h.querySelectorAll(":scope > button")].map((b) => b.getBoundingClientRect());
    const text = h.querySelector(".fp3d-holo-htext")?.getBoundingClientRect();
    return {
      name: name?.textContent.trim(),
      cut: name ? name.scrollWidth > name.clientWidth : null,
      nameLines: name ? Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight || "14")) : null,
      liveBelow: live && name ? live.getBoundingClientRect().top > name.getBoundingClientRect().bottom - 2 : null,
      overlap: !!text && btns.some((b) => b.left < text.right - 0.5),
      inside: btns.every((b) => b.right <= box.right + 1),
    };
  }),
);
console.log("heads:", JSON.stringify(heads));
// the printers' pins step aside while their cards show (as a playing TV's does)
const pinTexts = await page.evaluate(() =>
  [...window.prView.renderRoot.querySelectorAll("*")].filter((el) => el.children.length === 0 && /Paused · 70|Printing · 64/.test(el.textContent) && el.offsetParent).map((el) => el.textContent.trim()),
);
console.log("printer pins shown with the cards:", JSON.stringify(pinTexts));
// folded with its head, unfolded again
await page.evaluate(() => window.prView.renderRoot.querySelector(".fp3d-holo-printer .fp3d-holo-head").click());
await sleep(600);
await shot("card-folded");
await page.evaluate(() => window.prView.renderRoot.querySelector(".fp3d-holo-printer .fp3d-holo-head").click());
await sleep(400);
// ✕ hides it on this device; a tap on the printer brings it back
const count = () => page.evaluate(() => window.prView.renderRoot.querySelectorAll(".fp3d-holo-printer").length);
const before = await count();
await page.evaluate(() => window.prView.renderRoot.querySelector(".fp3d-holo-printer .fp3d-holo-hide:not(.fp3d-holo-zoom)").click());
await sleep(800);
const hidden = await count();
await page.evaluate(() => window.prView.onDeviceTap("sensor.x1c_print_status", 400, 400));
await sleep(800);
console.log("cards before / after ✕ / after a tap:", before, hidden, await count());
// the zoom view with the print preview larger
await page.evaluate(() => window.prView.renderRoot.querySelector(".fp3d-holo-printer .fp3d-holo-zoom")?.click());
await sleep(1200);
await shot("card-zoom");
await page.evaluate(() => window.prView.zoomTo(null));
await sleep(500);
// the print ends: ring and light fade out
await setStates([
  ["sensor.x1c_print_status", "finish", {}],
  ["light.x1c_chamber_light", "off", {}],
]);
await sleep(150);
console.log("ending 0.15 s:", await ring());
await sleep(1800);
console.log("ended:", await ring());
await shot("finished");
await browser.close();
server.close();
