// Visual review of the stair kit (#596, #611): every stair shape built by the kit (railings both sides, spindles or
// glass), placed in a two-floor sample house whose upper floor gets each stair's opening cut, and rendered by the
// shipped panel in headless Chrome: from the side (treads, winders, handrails on the pitch) and from above the upper
// floor (the opening over the flight).
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-stairs.mjs <out-dir> [--looks=realistic,neon] [--only=a,b] [--lift=0..100]
//
// Writes <out-dir>/<look>/<variant>-{side,front,above}.png and variants.json (each variant's parameters and hints).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stairKit } from "../src/kits/stairs/index.ts";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d).split(",").filter(Boolean);
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-stairs.mjs <out-dir>");
const LOOKS = opt("looks", "realistic,neon");
const ONLY = new Set(opt("only", ""));
const LIFT = Number(opt("lift", "0")[0]);

const ELEV = 2.65;
const ctx = { floorToFloor: ELEV, ceiling: 2.4, floorName: "Ground" };
/** Every shape, each turn and way of turning, railings both sides; spindles, and glass on some. */
const VARIANTS = [
  ["straight_spindles", { shape: "straight" }],
  ["straight_glass", { shape: "straight", infill: "glass" }],
  ["landing", { shape: "landing" }],
  ["l_landing_left", { shape: "l", turn: "left", turnWith: "landing" }],
  ["l_landing_right", { shape: "l", turn: "right", turnWith: "landing", infill: "glass" }],
  ["l_winders_left", { shape: "l", turn: "left", turnWith: "winders" }],
  ["l_winders_right", { shape: "l", turn: "right", turnWith: "winders" }],
  ["u_landing", { shape: "u", turn: "right", turnWith: "landing" }],
  ["u_winders", { shape: "u", turn: "left", turnWith: "winders" }],
  ["foot_winders_left", { shape: "foot", turn: "left" }],
  ["foot_winders_right", { shape: "foot", turn: "right" }],
  ["spiral", { shape: "spiral" }],
  ["alternating", { shape: "alternating" }],
  ["floating", { shape: "floating", infill: "glass" }],
  // the stairlift option (#607): its carriage at --lift=<percent> of the rail
  ["straight_stairlift", { shape: "straight", stairlift: "left" }],
].filter(([id]) => !ONLY.size || ONLY.has(id));

function build(more) {
  let p = { ...stairKit.defaults(ctx), shape: more.shape };
  p = stairKit.changed(p, "shape");
  p = stairKit.normalize({ ...p, ...more, railing: "both", wallRail: false, landingRail: true }, ctx);
  return { params: p, built: stairKit.generate(p, ctx) };
}

const recipes = {};
const furniture = [];
const shots = [];
const info = [];
const CELL = 7;
VARIANTS.forEach(([id, more], i) => {
  const { params, built } = build(more);
  const item = { id, name: { en: `Stair ${id}` }, size: built.size, parts: built.parts, symbol: built.symbol, ...(built.opening ? { opening: built.opening } : {}), ...built.item, kit: { id: "stairs", params } };
  const type = `pack:review.kits:${id}`;
  recipes[type] = { pack: "review.kits", item: id, release: 1, hash: "sha256:review", recipe: item };
  const cx = 2 + (i % 5) * CELL + CELL / 2;
  const cz = 2 + Math.floor(i / 5) * CELL + CELL / 2;
  const [w, d, h] = built.size;
  const lift = built.item?.slots?.length ? { binds: { position: "cover.review_stairlift" } } : {};
  furniture.push({ id: `furniture_${id}`, type, x: cx, z: cz, rotation: 0, w, d, h, variant: null, entity: null, power: null, name: null, show_name: false, ...lift });
  shots.push({ id, cx, cz, w, d, h });
  info.push({ id, params, size: built.size, parts: built.parts.length, hints: (built.hints ?? []).filter((x) => x.level === "warn").map((x) => x.key) });
});
const W = 4 + 5 * CELL;
const D = 4 + Math.ceil(VARIANTS.length / 5) * CELL;
const room = (id, name) => ({ id, name, area_id: null, points: [[0, 0], [W, 0], [W, D], [0, D]], floor_material: "wood", climate: null, live: null, start_view: null, panel: [], hidden: [], no_state: [] });
const walls = [
  { id: "wall_n", a: [0, 0], b: [W, 0] },
  { id: "wall_e", a: [W, 0], b: [W, D] },
  { id: "wall_s", a: [W, D], b: [0, D] },
  { id: "wall_w", a: [0, D], b: [0, 0] },
].map((w) => ({ ...w, thickness: 0.2, height: null, color: null }));
const floor = (id, name, elevation, furn) => ({ id, name, elevation, height: 2.4, cut_height: 1.15, rooms: [room(`room_${id}`, name)], openings: [], furniture: furn, placements: [], background: null, outdoor: [], walls, ha_floor: null, start_view: null });
const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = [floor("floor_ground", "Ground", 0, furniture), floor("floor_upper", "Upper", ELEV, [])];
plan.recipes = recipes;
plan.settings.roof = { ...plan.settings.roof, type: "none", sections: [], solar: [] };
plan.energy = {};
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "variants.json"), JSON.stringify(info, null, 1));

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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=900,700", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());

for (const look of LOOKS) {
  const dir = join(outDir, look);
  mkdirSync(dir, { recursive: true });
  await page.evaluate(async ({ look, LIFT }) => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("fp3d-view3d");
    for (const root of [panel.shadowRoot, view.shadowRoot]) {
      if (root.querySelector("style[data-review]")) continue;
      const st = document.createElement("style");
      st.dataset.review = "1";
      st.textContent = "*{visibility:hidden!important}canvas{visibility:visible!important}";
      root.append(st);
    }
    const at = new Date().toISOString();
    const lift = { entity_id: "cover.review_stairlift", state: LIFT > 0 ? "open" : "closed", attributes: { current_position: LIFT }, last_changed: at, last_updated: at };
    const hass = { ...panel.hass, states: { ...panel.hass.states, "cover.review_stairlift": lift, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 40, azimuth: 160 }, last_changed: at, last_updated: at } } };
    panel.hass = hass;
    if (panel._theme !== look) panel._theme = look;
    await panel.updateComplete;
    view.hass = hass;
    await new Promise((r) => setTimeout(r, 6000));
  }, { look, LIFT });
  for (const s of shots) {
    // side and front: the whole house shown (both floors); above: looking down at the upper floor's opening
    for (const [kind, theta, phi, radius, ty] of [
      ["side", Math.PI / 2 - 0.25, 1.25, Math.max(s.w, s.d, 2.6) * 1.25 + 1.2, 1.3],
      ["front", 0.35, 1.2, Math.max(s.w, s.d, 2.6) * 1.25 + 1.2, 1.3],
      ["above", 0.2, 0.45, Math.max(s.w, s.d) * 1.3 + 2, ELEV],
      // straight down over the cell centre: where the opening lies over the flight
      ["top", 0, 0.02, Math.max(s.w, s.d) * 1.6 + 3, ELEV],
    ]) {
      await page.evaluate(
        async ({ s, theta, phi, radius, ty }) => {
          const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
          const T = v.controls.view.target.constructor;
          v.controls.flyTo({ target: new T(s.cx, ty, s.cz), radius, theta, phi }, 0);
          v.invalidate?.();
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 300))));
        },
        { s, theta, phi, radius, ty },
      );
      const canvas = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot.querySelector("canvas"));
      await canvas.asElement().screenshot({ path: join(dir, `${s.id}-${kind}.png`) });
    }
  }
  console.log(`${look}: ${shots.length} stairs`);
}
await browser.close();
server.close();
