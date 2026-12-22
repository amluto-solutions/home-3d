// Visual review of irrigation zones (#636): the sample home's ground floor with four zones. The back lawn's left part
// (two pop-up rotors, wet), its right part (an oscillating sprinkler, moist), a flower bed along the back fence (no heads:
// the soft spray, dry) and the front lawn (dry). Shots: the moisture tints with all zones off; the zones watering (rotor
// streams, the oscillating fan, mist on the bed) a moment after they open and once the pressure is up; the list of zones;
// the 2D plan; reduced motion (still arcs).
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-irrigation.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/irrigation-*.png and prints what was drawn.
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
if (!outDir) throw new Error("usage: render-irrigation.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = plan.floors.slice(0, 1);
const [ground] = plan.floors;
plan.settings = { ...plan.settings, demo: false };
const backLawn = ground.outdoor.find((a) => a.type === "lawn" && a.points.some((p) => p[1] < -1));
const frontLawn = ground.outdoor.find((a) => a.type === "lawn" && a !== backLawn);
// a flower bed along the back fence, on the lawn
ground.outdoor.push({ id: "bed_back", type: "bed", points: [[4, -7.7], [9.5, -7.7], [9.5, -6.6], [4, -6.6]], cut: true });

const packDir = resolve(PACKS_DIR, "amluto.outdoor/outdoor");
const recipe = (id) => JSON.parse(readFileSync(join(packDir, `${id}.json`), "utf8"));
const pop = recipe("sprinkler_popup");
const osc = recipe("sprinkler_oscillating");
const base = ground.furniture.find((f) => f.type === "lamp_ceiling");
const item = (id, r, x, z, rotation, water) => ({ ...base, id, type: `pack:amluto.outdoor:${r.id}`, x, z, rotation, w: r.size[0], d: r.size[1], h: r.size[2], entity: null, mount_y: null, binds: { water } });
ground.furniture.push(item("irr_pop1", pop, -2.2, -5.2, 0, "switch.back_lawn_left"), item("irr_pop2", pop, 1.6, -3.0, 0, "switch.back_lawn_left"), item("irr_osc", osc, 13.2, -4.0, 0, "valve.back_lawn_right"));
plan.recipes = { ...(plan.recipes ?? {}) };
for (const r of [pop, osc]) plan.recipes[`pack:amluto.outdoor:${r.id}`] = { pack: "amluto.outdoor", item: r.id, release: 1, hash: "sha256:review", recipe: r };

plan.settings.irrigation = {
  zones: [
    { id: "z_left", name: "Back lawn west", entity: "switch.back_lawn_left", floor_id: ground.id, area: backLawn.id, points: [[-4.1, -7.7], [3.3, -7.7], [3.3, -0.3], [-4.1, -0.3]], moisture: "sensor.back_lawn_left_moisture", next_run: "sensor.rachio_next_run" },
    { id: "z_right", name: "Back lawn east", entity: "valve.back_lawn_right", floor_id: ground.id, area: backLawn.id, points: [[9.8, -7.7], [16, -7.7], [16, -0.3], [9.8, -0.3]], moisture: "sensor.back_lawn_right_moisture" },
    { id: "z_bed", name: "Fence bed", entity: "valve.bed_drip", floor_id: ground.id, area: "bed_back", moisture: "sensor.bed_moisture" },
    { id: "z_front", name: "Front lawn", entity: "switch.front_lawn", floor_id: ground.id, area: frontLawn.id, moisture: "sensor.front_lawn_moisture" },
  ],
  dry: 25,
  wet: 60,
};

const now = Date.now();
const iso = (t) => new Date(t).toISOString();
const S = (entity_id, state, attributes = {}, changed = now - 3 * 3600_000) => ({ entity_id, state, attributes, last_changed: iso(changed), last_updated: iso(changed) });
const pct = { unit_of_measurement: "%", device_class: "moisture" };
const STATES = [
  S("switch.back_lawn_left", "off", { friendly_name: "Back lawn west" }),
  S("valve.back_lawn_right", "closed", { friendly_name: "Back lawn east" }),
  S("valve.bed_drip", "closed", { friendly_name: "Fence bed drip" }),
  S("switch.front_lawn", "off", { friendly_name: "Front lawn" }),
  S("sensor.back_lawn_left_moisture", "68", pct),
  S("sensor.back_lawn_right_moisture", "41", pct),
  S("sensor.bed_moisture", "14", pct),
  S("sensor.front_lawn_moisture", "19", pct),
  S("sensor.rachio_next_run", iso(now + 14 * 3600_000), { device_class: "timestamp" }),
];
const ENTITIES = { "switch.back_lawn_left": { entity_id: "switch.back_lawn_left", platform: "rachio", device_id: "d_rachio" } };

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

/** States (each [entity, state] or a full state) handed to the panel and the view as Home Assistant would. */
const push = (list) =>
  page.evaluate(
    async ({ list, entities, look }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
      const t = new Date().toISOString();
      for (const x of list) {
        if (Array.isArray(x)) s[x[0]] = { ...s[x[0]], entity_id: x[0], state: x[1], last_changed: t, last_updated: t };
        else s[x.entity_id] = x;
      }
      const hass = { ...panel.hass, user: { ...(panel.hass.user ?? {}), is_admin: true }, states: s, entities: { ...panel.hass.entities, ...entities } };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      await panel.updateComplete;
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      view.hass = hass;
      await view.updateComplete;
    },
    { list, entities: ENTITIES, look: LOOK },
  );
const view = () => "document.querySelector('fake-ha-panel-custom home-3d-panel').shadowRoot.querySelector('fp3d-view3d')";
const look = async (x, y, z, radius, theta, phi) => {
  await page.evaluate(
    ({ x, y, z, radius, theta, phi, v }) => {
      const viewer = eval(v).viewer;
      const T = viewer.controls.view.target.constructor;
      viewer.controls.flyTo({ target: new T(x, y, z), radius, theta, phi }, 0);
    },
    { x, y, z, radius, theta, phi, v: view() },
  );
  await sleep(900);
};
const shot = async (name) => {
  await page.screenshot({ path: join(outDir, `irrigation-${name}.png`) });
  console.log("wrote", `irrigation-${name}.png`);
};
const drawn = () =>
  page.evaluate((v) => {
    const out = { meshes: 0, water: 0, rows: 0, svg: 0 };
    const el = eval(v);
    el.viewer?.scene?.traverse?.((o) => {
      if (o.name === "fp3d-irrigation" && o.isMesh) {
        out.meshes++;
        if (o.renderOrder === 6 && o.visible) out.water++;
      }
    });
    out.rows = el.irrLayer?.rows?.map((r) => `${r.name}:${r.look}:${r.heads.length}`) ?? null;
    out.svg = el.shadowRoot.querySelectorAll(".fp3d-p2d-irrigation").length;
    return out;
  }, view());

await push(STATES);
await page.evaluate(async (floorId) => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel._floorId = floorId;
  await panel.updateComplete;
}, ground.id);
await sleep(3500);
await push(STATES);
await sleep(1200);
console.log("off:", JSON.stringify(await drawn()));
// the back garden from above the house: tints by moisture (west wet, east moist, the bed and the front lawn dry)
await look(6, 0, -3.5, 17, 0, 0.62);
await shot("moisture");
// the zones open: the pressure builds, then the water flies
await push([["switch.back_lawn_left", "on"], ["valve.back_lawn_right", "open"], ["valve.bed_drip", "open"]]);
await sleep(500);
await shot("watering-start");
await sleep(2500);
console.log("on:", JSON.stringify(await drawn()));
await shot("watering");
await look(-0.5, 0.6, -4.5, 8.5, 0.35, 1.05);
await shot("watering-rotors");
await sleep(1300);
await shot("watering-rotors-later");
await look(13, 0.6, -4, 7.5, -0.4, 1.1);
await shot("watering-oscillating");
await sleep(1700);
await shot("watering-oscillating-later");
await look(6.8, 0.3, -7.1, 5, 0, 1.0);
await shot("watering-bed-mist");
// the list of zones
await look(6, 0, -3.5, 17, 0, 0.62);
await page.evaluate((v) => {
  const p = eval(v).shadowRoot.querySelector("fp3d-irrigation-panel");
  p.shadowRoot.querySelector(".chip").click();
}, view());
await sleep(600);
await shot("list");
await page.evaluate((v) => {
  const p = eval(v).shadowRoot.querySelector("fp3d-irrigation-panel");
  p.shadowRoot.querySelector(".chip").click();
}, view());
// the 2D plan
await page.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel.setPlan2d(true);
  await panel.updateComplete;
});
await sleep(3500);
await push([]);
await sleep(1500);
console.log("2d:", JSON.stringify(await drawn()));
await shot("2d");
await page.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel.setPlan2d(false);
  await panel.updateComplete;
});
await sleep(3500);
// stopped: the jets shrink back, the tints return to the moisture
await push([["switch.back_lawn_left", "off"], ["valve.back_lawn_right", "closed"], ["valve.bed_drip", "closed"]]);
await look(6, 0, -3.5, 17, 0, 0.62);
await sleep(300);
await shot("stopping");
// reduced motion: still arcs, a still tint
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await page.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel.setPlan2d(true);
  await panel.updateComplete;
  panel.setPlan2d(false);
  await panel.updateComplete;
});
await sleep(3500);
await push([["switch.back_lawn_left", "on"], ["valve.back_lawn_right", "open"], ["valve.bed_drip", "open"]]);
await look(6, 0.5, -4, 13, 0.25, 0.95);
await sleep(800);
await shot("reduced-motion");
await browser.close();
server.close();
