// Visual review of the roof, facade and floor materials (#635): four one-room houses side by side, each with its own
// roof covering (tile, slate, metal, green), facade finish (brick, render, timber, stone) and floor (herringbone, large
// tiles, vinyl, carpet), rendered by the shipped panel in headless Chrome in several looks and on the Tablet level.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-materials.mjs <out-dir> [--looks=cozy,realistic,neon,tablet]
//
// Writes <out-dir>/<look>/<house>-{house,facade,near,floor}.png and street.png (all four houses).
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
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d).split(",").filter(Boolean);
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-materials.mjs <out-dir>");
const LOOKS = opt("looks", "cozy,realistic,neon,tablet");

const HOUSES = [
  { id: "tile_brick_herringbone", roof: "tile", facade: "brick", floor: "herringbone" },
  { id: "slate_render_large_tiles", roof: "slate", facade: "render", floor: "large_tiles" },
  { id: "metal_timber_vinyl", roof: "metal", facade: "timber", floor: "vinyl" },
  { id: "green_stone_carpet", roof: "green", facade: "stone", floor: "carpet" },
];
const W = 7;
const D = 5.5;
const GAP = 12;
const H = 2.6;
const rooms = [];
const sections = [];
const openings = [];
HOUSES.forEach((h, i) => {
  const x0 = i * GAP;
  rooms.push({ id: `room_${h.id}`, name: h.id, area_id: null, points: [[x0, 0], [x0 + W, 0], [x0 + W, D], [x0, D]], floor_material: h.floor, facades: [h.facade, h.facade, h.facade, h.facade], climate: null, live: null, start_view: null, panel: [], hidden: [], no_state: [] });
  // the front (edge 2, z = D) with a door and two windows
  openings.push({ id: `door_${i}`, type: "door", room_id: `room_${h.id}`, edge: 2, offset: 3.5, width: 0.9, height: 2.05, sill: 0, hinge: "left", swing: "in" });
  for (const [k, off] of [[0, 1.5], [1, 5.5]]) openings.push({ id: `win_${i}_${k}`, type: "window", room_id: `room_${h.id}`, edge: 2, offset: off, width: 1.2, height: 1.2, sill: 0.9, hinge: "left", swing: "in" });
  sections.push({ id: `roof_${i}`, x0, z0: 0, x1: x0 + W, z1: D, shape: i === 3 ? "flat" : "gable", axis: "x", eave_a: H, eave_b: H, pitch_a: i === 2 ? 25 : 38, pitch_b: i === 2 ? 25 : 38, base: H, overhang: 0.35, flip: false, material: h.roof });
});
const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const floor = { ...plan.floors[0], id: "floor_ground", name: "Ground", elevation: 0, height: H, cut_height: 1.15, rooms, openings: [], furniture: [], placements: [], background: null, outdoor: [], walls: [], ha_floor: null, start_view: null };
// openings as the plan format has them (taken from the sample's first one, with our values)
const sampleOpening = plan.floors.flatMap((f) => f.openings)[0] ?? {};
floor.openings = openings.map((o) => ({ ...sampleOpening, ...o }));
plan.floors = [floor];
plan.settings.roof = { ...plan.settings.roof, type: "custom", sections, solar: [], windows: [] };
plan.energy = {};
mkdirSync(outDir, { recursive: true });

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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1000,720", "--ignore-gpu-blocklist", `--user-data-dir=${resolve(outDir, ".chrome")}`] });
const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 720, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());

for (const look of LOOKS) {
  const dir = join(outDir, look);
  mkdirSync(dir, { recursive: true });
  const theme = look === "tablet" ? "cozy" : look;
  const quality = look === "tablet" ? "low" : "high";
  await page.evaluate(async ({ theme, quality }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    for (const root of [panel.shadowRoot, view.shadowRoot]) {
      if (root.querySelector("style[data-review]")) continue;
      const st = document.createElement("style");
      st.dataset.review = "1";
      st.textContent = "*{visibility:hidden!important}canvas{visibility:visible!important}";
      root.append(st);
    }
    localStorage.setItem("home3d.quality", quality);
    panel.readPrefs();
    const at = new Date().toISOString();
    panel.hass = { ...panel.hass, states: { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 40, azimuth: 160 }, last_changed: at, last_updated: at } } };
    if (panel._theme !== theme) panel._theme = theme;
    await panel.updateComplete;
    await new Promise((r) => setTimeout(r, 7000));
  }, { theme, quality });
  const state = await page.evaluate(() => {
    const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
    return { low: v.low, fx: !!v.surfaceFx };
  });
  console.log(look, JSON.stringify(state));
  // kind: "house" as the view shows it (roof kept, the walls towards the camera see-through), "solid" with every wall
  // standing (as a walk past the house shows them: the facades), "floor" with the roof faded
  const shots = [["street", "house", 1.5 * GAP + W / 2, 1.3, D / 2, 0.5, 1.05, 30]];
  HOUSES.forEach((h, i) => {
    const cx = i * GAP + W / 2;
    shots.push([`${h.id}-house`, "house", cx, 1.6, D / 2, 0.6, 1.05, 14]);
    // the front facade at normal distance and close up (scale), the floor from inside (the roof fades when close)
    shots.push([`${h.id}-facade`, "solid", cx, 1.8, D, 0.45, 1.25, 11]);
    shots.push([`${h.id}-near`, "solid", cx - 1.6, 1.2, D, 0.2, 1.45, 2.4]);
    shots.push([`${h.id}-floor`, "floor", cx, 0, D / 2, 0.3, 0.55, 4.5]);
  });
  for (const [name, kind, tx, ty, tz, theta, phi, radius] of shots) {
    await page.evaluate(
      async ({ kind, tx, ty, tz, theta, phi, radius }) => {
        const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
        v.keepRoof = kind !== "floor";
        v.__walls ??= v.updateWalls;
        v.updateWalls = kind === "solid" ? function () { for (const fv of this.floors) { fv.mask.standing.value = 0xffff; fv.mask.glass.value = 0; } } : v.__walls;
        const T = v.controls.view.target.constructor;
        v.controls.flyTo({ target: new T(tx, ty, tz), radius, theta, phi }, 0);
        v.invalidate?.();
        await new Promise((r) => setTimeout(r, 1200));
        v.invalidate?.();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 300))));
      },
      { kind, tx, ty, tz, theta, phi, radius },
    );
    const canvas = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot.querySelector("canvas"));
    await canvas.asElement().screenshot({ path: join(dir, `${name}.png`) });
  }
  console.log(`${look}: ${shots.length} shots`);
}
await browser.close();
server.close();
