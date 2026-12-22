// Visual review of the windows with a sloped top, a peak or a triangular shape (#663): plain, opened, tilted, with
// blinds, with cut walls and in a gable wall under the roof, from inside and outside.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-windows.mjs <out-dir> [--look=neon|cozy|realistic] [--only=name]
//
// Writes <out-dir>/win-<look>-*.png.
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
if (!outDir) throw new Error("usage: render-windows.mjs <out-dir>");
const LOOK = opt("look", "neon");
const ONLY = opt("only", "");
/** --rect: the same windows as rectangles, to compare. */
const RECT = args.includes("--rect");
mkdirSync(outDir, { recursive: true });

// a house of two floors: shaped windows in a straight wall below (four without and four with a blind) and in both
// gable ends under the roof above
const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const [ground, attic] = plan.floors;
const ground0 = ground.furniture.find((f) => f.type === "rug");
plan.floors = [ground, attic];
const win = (id, room_id, edge, offset, width, sill, height, shape, shape_low, more = {}) => ({ ...ground.openings[0], id, room_id, edge, offset, wall: null, type: "window", style: null, leaves: 1, hinge: "left", swing: "in", width, sill, height, ...(RECT ? {} : { shape, shape_low }), contact: "binary_sensor.win", tilt: "binary_sensor.win_tilt", sensor: "contact_tilt", cover: "none", contact2: null, lock: null, sill_board: "auto", ...more });
const room = (id, name) => ({ ...ground.rooms[0], id, name, area_id: null, points: [[0, 0], [9, 0], [9, 6], [0, 6]], wall_heights: undefined, wall_slopes: undefined, wall_splits: undefined });
for (const [f, r] of [[ground, room("low", "Below")], [attic, room("high", "Attic")]]) Object.assign(f, { rooms: [r], furniture: [], placements: [], walls: [], outdoor: [], openings: [] });
const row = (edge, more) => [
  win(`slope${edge}`, "low", edge, 1.3, 1.5, 0.8, 1.5, "slope_left", 0.6, more[0]),
  win(`tri${edge}`, "low", edge, 3.4, 1.5, 0.8, 1.5, "slope_right", 0, more[1]),
  win(`peak${edge}`, "low", edge, 5.5, 1.6, 0.8, 1.5, "peak", 0.6, more[2]),
  win(`peak0${edge}`, "low", edge, 7.7, 1.6, 0.8, 1.5, "peak", 0, more[3]),
];
ground.openings = [
  ...row(0, [{}, {}, { style: "bars" }, {}]),
  ...row(2, [{ cover: "cover.win" }, { cover: "cover.win", blind_side: "inside" }, { cover: "cover.win_slats" }, { cover: "cover.win", blind_side: "inside" }]),
];
attic.height = 3.4;
attic.openings = [
  // the peak as high as the gable lets it, beside it nothing; at the other end two slopes and a glass front between them
  win("gpeak", "high", 1, 3, 3.4, 0.4, 4, "peak", 1.2, { hinge: "right" }),
  win("gleft", "high", 3, 1.2, 1.2, 0.5, 4, "slope_left", 0.3, {}),
  win("gfront", "high", 3, 3, 1.6, 0, 4, "peak", 4, { style: "glass_wall" }),
  win("gright", "high", 3, 4.8, 1.2, 0.5, 4, "slope_right", 0.3, {}),
];
// --calm: no holiday effects and no snow, for pictures in the docs
if (args.includes("--calm")) plan.settings = { ...plan.settings, season_effect: "none", seasons: { ...plan.settings.seasons, advent: false, christmas: false } };
// --furnished: the loft as a living room, for the pictures in the docs
if (args.includes("--furnished")) {
  const put = (type, x, z, rotation, w, d, h) => ({ ...JSON.parse(JSON.stringify(ground0)), id: `loft${x}_${z}`, type, x, z, rotation, w, d, h });
  attic.furniture = [
    put("pack:amluto.living:fabric_sofa_2_seater", 2.3, 1.0, 0, 1.7, 0.92, 0.86),
    put("rug", 2.3, 2.9, 0, 2.4, 1.7, 0.01),
    put("coffee_table", 2.3, 2.8, 0, 1.1, 0.6, 0.42),
    put("pack:amluto.living:rattan_bench_2_seater", 2.3, 4.7, 180, 1.3, 0.74, 0.8),
    put("plant", 0.6, 4.45, 0, 0.45, 0.45, 1.1),
    put("pack:amluto.decor:plant_olive_tree_120", 0.6, 1.1, 0, 0.66, 0.56, 1.25),
  ];
  // --christmas: the same loft with items of the Festive & Christmas pack, their lights on
  if (args.includes("--christmas")) {
    const xmas = (item, x, z, rotation, w, d, h, lit = false) => ({ ...put(`pack:amluto.festive:${item}`, x, z, rotation, w, d, h), ...(lit ? { binds: { lights: "light.xmas" } } : {}) });
    attic.furniture = [
      ...attic.furniture.filter((f) => !/plant|coffee/.test(f.type)),
      xmas("christmas_tree_210", 0.75, 1.1, 90, 1.15, 1.15, 2.1, true),
      xmas("flocked_tree_lit_180", 0.75, 4.95, 90, 1.08, 1.088, 1.79, true),
      xmas("ring_light_tree_160", 0.6, 3.0, 90, 0.78, 0.772, 1.59, true),
      xmas("train_set", 2.3, 2.85, 0, 1.186, 0.686, 0.12),
      xmas("presents_pile", 1.65, 1.95, 70, 0.8, 0.606, 0.5),
      xmas("presents_stack", 0.95, 2.15, 60, 0.448, 0.448, 0.889),
      xmas("santa_figure_120", 1.1, 3.95, 80, 0.713, 0.46, 1.115),
      xmas("penguin_pair", 3.65, 1.2, 60, 0.794, 0.353, 0.775),
    ];
    // the plan brings the recipes of these items along, as the pack's own files have them
    const dir = resolve(PACKS_DIR, "amluto.festive");
    plan.recipes = { ...plan.recipes };
    for (const { type } of attic.furniture) {
      const id = type.split("amluto.festive:")[1];
      const file = id && ["deco", "outdoor", "plant", "cushion"].map((c) => join(dir, c, `${id}.json`)).find((f) => existsSync(f));
      if (file) plan.recipes[type] = { pack: "amluto.festive", item: id, release: 1, hash: "sha256:review", recipe: JSON.parse(readFileSync(file, "utf8")) };
    }
  }
}
const section = plan.settings.roof.sections[0];
plan.settings.roof = { ...plan.settings.roof, solar: [], sections: [{ ...section, x0: -0.24, z0: -0.24, x1: 9.24, z1: 6.24, axis: "x", eave_a: 3.7, eave_b: 3.7, base: 3.7, pitch_a: 40, pitch_b: 40 }] };

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  // the browser asks for a page icon: none (its 404 was the one console error of the render)
  if (path === "/favicon.ico") return send(204, "");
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
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: Number(opt("scale", "1")) });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const setUp = async ({ floorId, walls, sun = null, states }) => {
  await page.evaluate(
    async ({ look, floorId, walls, sun, states }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      const t = new Date().toISOString();
      const s = { ...panel.hass.states };
      const put = (entity_id, state, attributes = {}) => (s[entity_id] = { entity_id, state, attributes, last_changed: t, last_updated: t });
      put("sun.sun", sun ? "above_horizon" : "below_horizon", sun ?? { elevation: -10, azimuth: 300 });
      put("light.xmas", "on", { brightness: 255 });
      put("binary_sensor.win", states.open ? "on" : "off", { device_class: "window" });
      put("binary_sensor.win_tilt", states.tilt ? "on" : "off", { device_class: "window" });
      put("cover.win", states.position > 0 ? "open" : "closed", { current_position: states.position ?? 100, device_class: "shutter" });
      put("cover.win_slats", states.position > 0 ? "open" : "closed", { current_position: states.position ?? 100, current_tilt_position: 60, device_class: "blind" });
      const hass = { ...panel.hass, states: s };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      panel._floorId = floorId;
      await panel.updateComplete;
      view.hass = hass;
      view.wallMode = walls;
      view.explode = false;
      await view.updateComplete;
      view.viewer.setWallMode(walls);
      window.winView = view;
    },
    { look: LOOK, floorId, walls, sun, states },
  );
  await sleep(2600);
};
const look = async ([x, y, z, radius, theta, phi]) => {
  await page.evaluate(
    ({ x, y, z, radius, theta, phi }) => {
      const v = window.winView.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(x, y, z), radius, theta, phi }, 0);
    },
    { x, y, z, radius, theta, phi },
  );
  await sleep(900);
};
const A = attic.elevation;
const OUT = Math.PI;
const E = Math.PI / 2;
const SHOTS = {
  "plain-inside": [{ floorId: ground.id, walls: "tall", states: {} }, [4.5, 1.2, 0, 7, 0.15, 1.2]],
  "plain-outside": [{ floorId: ground.id, walls: "tall", states: {} }, [4.5, 1.2, 0, 7, OUT + 0.2, 1.2]],
  "open-inside": [{ floorId: ground.id, walls: "tall", states: { open: true } }, [4.5, 1.2, 0, 6.5, 0.4, 1.0]],
  "open-outside": [{ floorId: ground.id, walls: "tall", states: { open: true } }, [4.5, 1.2, 0, 6.5, OUT + 0.4, 1.2]],
  "tilt-inside": [{ floorId: ground.id, walls: "tall", states: { tilt: true } }, [4.5, 1.2, 0, 6.5, 0.5, 1.0]],
  "cut": [{ floorId: ground.id, walls: "cut", states: {} }, [4.5, 0.9, 0, 6.5, 0.3, 0.8]],
  "cut-open": [{ floorId: ground.id, walls: "cut", states: { open: true } }, [4.5, 0.9, 0, 6.5, 0.3, 0.8]],
  "blind-inside": [{ floorId: ground.id, walls: "tall", states: { position: 50 } }, [4.5, 1.2, 6, 7, OUT + 0.25, 1.2]],
  "blind-outside": [{ floorId: ground.id, walls: "tall", states: { position: 50 } }, [4.5, 1.2, 6, 7, 0.25, 1.25]],
  "blind-shut-outside": [{ floorId: ground.id, walls: "tall", states: { position: 0 } }, [4.5, 1.2, 6, 7, 0.25, 1.25]],
  "sun": [{ floorId: ground.id, walls: "cut", sun: { elevation: 38, azimuth: 200 }, states: { position: 100 } }, [4.5, 0.2, 3.6, 9, 0.3, 0.6]],
  "gable-peak-outside": [{ floorId: null, walls: "tall", states: {} }, [9, A + 1.4, 3, 7, E + 0.25, 1.35]],
  "gable-peak-inside": [{ floorId: attic.id, walls: "tall", states: {} }, [9, 1.4 + A, 3, 6.5, -E + 0.3, 1.2]],
  "gable-peak-open": [{ floorId: attic.id, walls: "tall", states: { open: true } }, [9, 1.4 + A, 3, 6.5, -E + 0.3, 1.2]],
  "gable-row-outside": [{ floorId: null, walls: "tall", states: {} }, [0, A + 1.4, 3, 7, -E - 0.25, 1.35]],
  "gable-row-inside": [{ floorId: attic.id, walls: "tall", states: {} }, [0, A + 1.4, 3, 6.5, E + 0.3, 1.2]],
  "loft-night": [{ floorId: attic.id, walls: "tall", states: {} }, [1.0, A + 0.95, 3, 6.6, E + 0.25, 1.15]],
  "loft-day": [{ floorId: attic.id, walls: "tall", sun: { elevation: 32, azimuth: 250 }, states: {} }, [1.2, A + 1.1, 3, 6.6, E + 0.35, 1.12]],
  "gable-cut": [{ floorId: attic.id, walls: "cut", states: {} }, [0, A + 0.8, 3, 7, E + 0.4, 0.9]],
};
for (const [name, [scene, camera]] of Object.entries(SHOTS)) {
  if (ONLY && !ONLY.split(",").some((o) => name.startsWith(o))) continue;
  await setUp(scene);
  await look(camera);
  await page.screenshot({ path: join(outDir, `win-${LOOK}-${name}.png`) });
  console.log("wrote", `win-${LOOK}-${name}.png`);
}
// the editor: a window's form with its shape, the Type cards, and the wall seen from the front
if (!ONLY || ONLY.includes("editor")) {
  for (const [name, run] of [
    ["editor-form", (ed) => ed.selectItem("opening", "slope0")],
    ["editor-cards", (ed) => ed.shadowRoot.querySelector(".fp3d-type-row").click()],
    ["editor-wall", (ed) => { ed._wallView = { roomId: "low", edge: 0 }; ed._wallView3d = false; }],
  ]) {
    await page.evaluate(
      `(async () => { const ed = await window.check.editor(); if (${JSON.stringify(name)} === "editor-form") { ed._floorId = ${JSON.stringify(ground.id)}; await ed.updateComplete; } (${run})(ed); await ed.updateComplete; await new Promise((r) => setTimeout(r, 900)); ed.shadowRoot.querySelector(".fp3d-ocards .fp3d-oc[aria-pressed=true], .fp3d-shape-pic")?.scrollIntoView({ block: "center" }); })()`,
    );
    await sleep(400);
    await page.screenshot({ path: join(outDir, `win-${LOOK}-${name}.png`) });
    console.log("wrote", `win-${LOOK}-${name}.png`);
  }
}
await browser.close();
server.close();
