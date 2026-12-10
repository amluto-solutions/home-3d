// Visual review of boards (#628): a picture frame showing a calendar, a TV showing a to-do list and a frame showing an
// image entity, on one wall, rendered by the shipped panel in headless Chrome. The calendar and the list come from
// mocked replies (REST `calendars/<id>` and WS `todo/item/list`); the image is drawn in the page.
//
//   npm run build   (the panel is loaded from the built bundles)
//   HOME3D_BROWSER="C:/Program Files/Google/Chrome Beta/Application/chrome.exe" \
//     node scripts/render-boards.mjs <out-dir> [--looks=neon,realistic]
//
// Writes <out-dir>/boards-<look>.png (the wall) and boards-<look>-<item>.png (each board close up); prints what was read.
// Generic data only: no real home, no real entity ids.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const packsDir = resolve(front, "../custom_components/home_3d/bundled_packs");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const outDir = args.find((a) => !a.startsWith("--"));
const LOOKS = (args.find((a) => a.startsWith("--looks="))?.slice(8) ?? "neon,realistic").split(",").filter(Boolean);
if (!outDir) throw new Error("usage: render-boards.mjs <out-dir>");
mkdirSync(outDir, { recursive: true });

function filesIn(dir) {
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? filesIn(join(dir, n)) : [join(dir, n)]));
}
function packItem(pack, id) {
  const file = filesIn(join(packsDir, pack)).find((f) => f.endsWith(`${id}.json`));
  return JSON.parse(readFileSync(file, "utf8"));
}

const BOARDS = [
  { key: "calendar", pack: "amluto.decor", id: "picture_frame_50x70", entity: "calendar.family", x: 1.2 },
  { key: "todo", pack: "amluto.living", id: "frame_tv_55", entity: "todo.shopping", x: 3.0 },
  { key: "image", pack: "amluto.ikea-uk", id: "fiskbo_frame_50x70", entity: "image.garden_camera_snapshot", x: 4.8 },
];

const recipes = {};
const furniture = [];
const shots = [];
for (const [i, b] of BOARDS.entries()) {
  const item = packItem(b.pack, b.id);
  const type = `pack:${b.pack}:${item.id}`;
  recipes[type] = { pack: b.pack, item: item.id, release: 1, hash: "sha256:review", recipe: item };
  const [w, d, h] = item.size;
  const y = item.mount === "wall" ? (item.wall_y ?? 1.2) : 0;
  furniture.push({ id: `furniture_b${i}`, type, x: b.x, z: 0.07 + d / 2, rotation: 0, w, d, h, variant: null, entity: b.entity, power: null, name: null, show_name: false, mount_y: b.key === "todo" ? 1.0 : null });
  shots.push({ key: b.key, cx: b.x, cy: (b.key === "todo" ? 1.0 : y) + h / 2, cz: d, w, h });
}
const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = [
  {
    id: "floor_review",
    name: "Review",
    elevation: 0,
    height: 2.5,
    cut_height: 2.4,
    rooms: [{ id: "room_review", name: "Living room", area_id: null, points: [[0, 0], [6, 0], [6, 4], [0, 4]], floor_material: "wood", climate: null, live: null, start_view: null, panel: [], hidden: [], no_state: [] }],
    openings: [],
    furniture,
    placements: [],
    background: null,
    outdoor: [],
    walls: [{ id: "wall_back", a: [0, 0], b: [6, 0], thickness: 0.12, height: null, color: null }],
    ha_floor: null,
    start_view: null,
  },
];
plan.recipes = recipes;
plan.settings = { ...plan.settings, demo: false, roof: { ...plan.settings.roof, type: "none", sections: [], solar: [] } };
plan.energy = {};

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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1100,700", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 700, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 300)));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
// the panel chrome out of the way: only the 3D canvas is captured
await page.evaluate(() => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  const view = panel.shadowRoot.querySelector("fp3d-view3d");
  for (const root of [panel.shadowRoot, view.shadowRoot]) {
    const st = document.createElement("style");
    st.textContent = "*{visibility:hidden!important}canvas{visibility:visible!important}";
    root.append(st);
  }
});

for (const look of LOOKS) {
  const reads = await page.evaluate(async (look) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    const now = new Date();
    const day = (n, h, m = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, h, m).toISOString();
    const ymd = (n) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    const events = [
      { summary: "Bin day: recycling", start: { date: ymd(0) }, end: { date: ymd(1) } },
      { summary: "Dentist", start: { dateTime: day(0, 23, 30) }, end: { dateTime: day(0, 23, 55) } },
      { summary: "Swimming lessons", start: { dateTime: day(1, 17, 30) }, end: { dateTime: day(1, 18, 15) } },
      { summary: "Boiler service", start: { dateTime: day(2, 9) }, end: { dateTime: day(2, 10) } },
      { summary: "Grandma's birthday dinner at the Italian place", start: { dateTime: day(3, 19) }, end: { dateTime: day(3, 22) } },
      { summary: "School nativity play", start: { dateTime: day(5, 14) }, end: { dateTime: day(5, 15) } },
    ];
    const items = ["Milk", "Bread", "Eggs (free range)", "Wrapping paper", "Batteries AA", "Mince pies", "Dishwasher tablets", "Cat food"].map((summary, i) => ({ uid: String(i), summary, status: i === 1 ? "completed" : "needs_action" }));
    // the garden "snapshot": a sky, a lawn and a tree, drawn here
    const c = document.createElement("canvas");
    c.width = 500;
    c.height = 700;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, "#5d8fd0");
    sky.addColorStop(1, "#cfe3f5");
    g.fillStyle = sky;
    g.fillRect(0, 0, 500, 700);
    g.fillStyle = "#4f8a3c";
    g.fillRect(0, 420, 500, 280);
    g.fillStyle = "#6b4a2b";
    g.fillRect(230, 300, 40, 180);
    g.fillStyle = "#2f6b2a";
    g.beginPath();
    g.arc(250, 260, 120, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff6c8";
    g.beginPath();
    g.arc(410, 90, 40, 0, Math.PI * 2);
    g.fill();
    const picture = c.toDataURL("image/png");
    const at = now.toISOString();
    const S = (entity_id, state, attributes) => ({ entity_id, state, attributes, last_changed: at, last_updated: at });
    const states = {
      ...panel.hass.states,
      "calendar.family": S("calendar.family", "off", { friendly_name: "Family calendar", message: "Dentist" }),
      "todo.shopping": S("todo.shopping", "7", { friendly_name: "Shopping list" }),
      "image.garden_camera_snapshot": S("image.garden_camera_snapshot", at, { friendly_name: "Garden", entity_picture: picture }),
      "sun.sun": S("sun.sun", "above_horizon", { elevation: 30, azimuth: 180 }),
    };
    const log = [];
    const base = panel.hass;
    const hass = {
      ...base,
      states,
      entities: { ...base.entities, "calendar.family": { entity_id: "calendar.family", name: null }, "todo.shopping": { entity_id: "todo.shopping", name: null }, "image.garden_camera_snapshot": { entity_id: "image.garden_camera_snapshot", name: null } },
      callWS: async (msg) => {
        if (msg.type === "todo/item/list") {
          log.push(`ws todo/item/list ${msg.entity_id}`);
          return { items };
        }
        return base.callWS(msg);
      },
      callApi: async (method, path) => {
        log.push(`api ${method} ${path.split("?")[0]}`);
        if (path.startsWith("calendars/")) return events;
        return [];
      },
    };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    await panel.updateComplete;
    view.hass = hass;
    await view.updateComplete;
    await sleep(3500);
    view.viewer.invalidate?.();
    await sleep(500);
    return log;
  }, look);
  console.log(`${look}: ${reads.join(", ")}`);
  const shoot = async (name, cam) => {
    await page.evaluate(async (cam) => {
      const view = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d");
      const v = view.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(cam.x, cam.y, cam.z), radius: cam.r, theta: cam.theta ?? 0, phi: cam.phi ?? 1.45 }, 0);
      v.invalidate?.();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 400))));
    }, cam);
    const canvas = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot.querySelector("canvas"));
    await canvas.asElement().screenshot({ path: join(outDir, `${name}.png`) });
  };
  await shoot(`boards-${look}`, { x: 3, y: 1.35, z: 0, r: 4.6, theta: 0.12, phi: 1.42 });
  for (const s of shots) await shoot(`boards-${look}-${s.key}`, { x: s.cx, y: s.cy, z: s.cz, r: Math.max(s.w * 1.25, s.h * 1.6) + 0.35, theta: 0.08, phi: 1.5 });
}
await browser.close();
server.close();
