// Visual review of every kind of door, window and garage door: a wall of them, shut and open, from both sides, plus the
// editor's Type cards, its form and the plan.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-openings.mjs <out-dir> [--look=neon|day|realistic] [--only=name]
//
// Writes <out-dir>/op-<look>-*.png.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const puppeteer = createRequire(join(front, "package.json"))("puppeteer-core");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-openings.mjs <out-dir>");
const LOOK = opt("look", "neon");
const ONLY = opt("only", "");
const bundles = resolve(opt("frontend", resolve(front, "../custom_components/home_3d/frontend")));
const here = resolve(front, "scripts/browser-check");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const ground = plan.floors[0];
const door0 = ground.openings[0];
const open = (id, edge, offset, type, width, sill, height, more = {}) => ({ ...door0, id, room_id: "low", edge, offset, wall: null, type, style: null, leaves: 1, hinge: "left", swing: "in", width, sill, height, contact: type === "garage" ? null : "binary_sensor.win", contact2: null, tilt: null, sensor: "contact", cover: type === "garage" ? "cover.garage" : "none", lock: null, sill_board: "auto", ...more });
/** Rows of openings side by side along the long walls of three rooms in a line. */
const ROWS = {
  glass: [
    ["slide2", "window", 2.4, 0, 2.1, { action: "slide" }],
    ["slide4", "window", 3.6, 0, 2.1, { action: "slide", leaves: 2 }],
    ["fold3", "window", 3.0, 0, 2.1, { action: "fold", swing: "out" }],
    ["fold4", "window", 3.0, 0, 2.1, { action: "fold", leaves: 2, hinge: "right" }],
  ],
  doors: [
    ["pocket", "door", 0.9, 0, 2.05, { action: "pocket" }],
    ["barn", "door", 0.95, 0, 2.05, { action: "barn", leaf_finish: "wood" }],
    ["fold", "door", 0.9, 0, 2.05, { action: "fold" }],
    ["stable", "door", 0.9, 0, 2.05, { action: "stable" }],
    ["arch", "door", 0.95, 0, 2.3, { shape: "arch" }],
    ["parch", "door", 1.4, 0, 2.3, { shape: "arch", style: "passage" }],
    ["dglass", "door", 1.5, 0, 2.05, { style: "glass", leaves: 2, contact2: "binary_sensor.win" }],
  ],
  windows: [
    ["sash", "window", 1.0, 0.8, 1.5, { action: "sash", panes: [2, 2] }],
    ["wslide", "window", 1.5, 0.9, 1.2, { action: "slide" }],
    ["awning", "window", 1.1, 0.9, 1.1, { action: "awning" }],
    ["fixed", "window", 1.2, 0.7, 1.5, { action: "fixed", panes: [2, 3] }],
    ["louvre", "window", 1.2, 0.9, 1.2, { action: "louvre" }],
    ["wfold", "window", 2.0, 0.95, 1.2, { action: "fold", swing: "out" }],
    ["warch", "window", 1.2, 0.8, 1.6, { shape: "arch" }],
  ],
  garage: [
    ["ghinged", "garage", 2.5, 0, 2.1, { action: "side_hinged", leaf_finish: "wood" }],
    ["gslide", "garage", 2.5, 0, 2.1, { action: "side_slide" }],
    ["gpocket2", "door", 1.6, 0, 2.05, { action: "pocket", leaves: 2, style: "glass" }],
    ["gbarn2", "door", 1.6, 0, 2.05, { action: "barn", leaves: 2, leaf_finish: "wood" }],
  ],
};
ROWS.round = [
  ["round", "window", 0.8, 1.1, 0.8, { shape: "round" }],
  ["roundbars", "window", 1.2, 0.8, 1.2, { shape: "round", style: "bars", hinge: "right" }],
  ["oval", "window", 1.4, 1.0, 0.8, { shape: "round", contact: "none" }],
  ["arch2", "door", 1.6, 0, 2.3, { shape: "arch", leaves: 2, contact2: "binary_sensor.win" }],
  ["arch2g", "door", 1.6, 0, 2.3, { shape: "arch", leaves: 2, style: "glass", hinge: "right" }],
  ["archg", "door", 0.95, 0, 2.3, { shape: "arch", style: "glass", hinge: "right" }],
];
// doors without a sensor, each as far open as its own setting says (2.14.1)
const free = { contact: "none", contact2: null };
ROWS.rest = [
  ["r30", "door", 0.9, 0, 2.05, { ...free, open_rest: 30 }],
  ["r0", "door", 0.9, 0, 2.05, { ...free, shut: true }],
  ["r50", "door", 0.9, 0, 2.05, free],
  ["r100", "door", 0.9, 0, 2.05, { ...free, open_rest: 100 }],
  ["r100a", "door", 0.9, 0, 2.05, { ...free, open_rest: 100, open_angle: 45 }],
];
ROWS.rest2 = [
  ["s40", "window", 2.4, 0, 2.1, { ...free, action: "slide", open_rest: 40 }],
  ["p70", "door", 0.9, 0, 2.05, { ...free, action: "pocket", open_rest: 70 }],
  ["st", "door", 0.9, 0, 2.05, { ...free, action: "stable", open_rest: 100 }],
  ["a2", "door", 1.6, 0, 2.3, { ...free, shape: "arch", leaves: 2, open_rest: 60 }],
  ["f60", "window", 3.0, 0, 2.1, { ...free, action: "fold", swing: "out", open_rest: 60 }],
  ["g40", "garage", 2.5, 0, 2.1, { ...free, cover: "none", open_rest: 40 }],
];
// the picture of the guide: one garden wall
ROWS.guide = [
  ["gslide3", "window", 3.0, 0, 2.15, { action: "slide", leaf_count: 3, contact: "binary_sensor.win" }],
  ["garch", "window", 1.1, 0.7, 1.6, { shape: "arch", contact: "none" }],
  ["gfold", "window", 3.0, 0, 2.15, { action: "fold", swing: "out", contact: "binary_sensor.win" }],
  ["gdoor", "door", 1.0, 0, 2.3, { shape: "arch", style: "glass", contact: "none", shut: true }],
  ["gsash", "window", 1.0, 0.8, 1.5, { action: "sash", contact: "none" }],
];
const L = opt("only") === "guide" ? 12.5 : 17;
Object.assign(ground, { rooms: [{ ...ground.rooms[0], id: "low", name: "Openings", area_id: null, points: [[0, 0], [L, 0], [L, 5], [0, 5]], wall_heights: undefined, wall_slopes: undefined, wall_splits: undefined }], furniture: [], placements: [], walls: [], outdoor: [], openings: [], ceiling_height: 2.6, height: 2.6 });
plan.floors = [ground];
plan.settings = { ...plan.settings, season_effect: "none", seasons: { ...plan.settings.seasons, advent: false, christmas: false }, roof: { ...plan.settings.roof, solar: [], sections: [], type: "none", enabled: false } };
if (opt("colours")) plan.settings.frame_color = "#3a3f45";
const fill = (name) => {
  const row = ROWS[name];
  const used = row.reduce((a, r) => a + r[2], 0);
  const gap = (L - used) / (row.length + 1);
  let x = gap;
  return row.map(([id, type, w, sill, h, more]) => {
    const o = open(id, 0, Math.round((x + w / 2) * 1000) / 1000, type, w, sill, h, more);
    x += w + gap;
    return o;
  });
};

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/favicon.ico") return send(204, "");
  const row = /^\/plan(?:-(\w+))?\.json$/.exec(path);
  if (row) return send(200, JSON.stringify(plan), "application/json");
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/old/") ? [bundles, path.slice(5)] : path.startsWith("/check/") ? [here, path.slice(7)] : [null, ""];
  const file = root && resolve(root, rest);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1600,760", "--ignore-gpu-blocklist"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const one = async (name) => {
  ground.openings = fill(name);
  // --inner: a room behind the wall, so its openings are those of an inner wall
  ground.rooms = opt("inner") ? [ground.rooms[0], { ...ground.rooms[0], id: "next", name: "Next", points: [[0, -3], [L, -3], [L, 0], [0, 0]] }] : [ground.rooms[0]];
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 760 });
  page.on("pageerror", (e) => console.log("pageerror", name, e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console", name, m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
  await page.waitForFunction(() => !!window.check, { timeout: 30000 });
  await page.evaluate(() => window.check.start());
  const setUp = (walls, on, position, sun) =>
    page.evaluate(
      async ({ look, walls, on, position, sun, floorId }) => {
        const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
        const view = panel.shadowRoot.querySelector("h3d-view3d");
        const t = new Date().toISOString();
        const s = { ...panel.hass.states };
        const put = (entity_id, state, attributes = {}) => (s[entity_id] = { entity_id, state, attributes, last_changed: t, last_updated: t });
        put("sun.sun", "above_horizon", sun);
        put("binary_sensor.win", on ? "on" : "off", { device_class: "window" });
        put("cover.garage", position ? "open" : "closed", { current_position: position, device_class: "garage" });
        panel.hass = { ...panel.hass, states: s };
        if (panel._theme !== look) {
          panel._theme = look;
          await panel.updateComplete;
          await new Promise((r) => setTimeout(r, 1500));
        }
        panel._floorId = floorId;
        await panel.updateComplete;
        view.hass = panel.hass;
        view.wallMode = walls;
        view.explode = false;
        await view.updateComplete;
        view.viewer.setWallMode(walls);
        window.winView = view;
      },
      { look: LOOK, walls, on, position, sun: { elevation: 40, azimuth: 170 }, floorId: ground.id },
    );
  const look = (c) =>
    page.evaluate(([x, y, z, radius, theta, phi]) => {
      const v = window.winView.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(x, y, z), radius, theta, phi }, 0);
    }, c);
  const shot = async (label) => {
    await page.screenshot({ path: join(outDir, `op-${LOOK}-${name}-${label}.png`) });
    console.log("wrote", `${name}-${label}`);
  };
  const OUT = Math.PI;
  for (const [label, walls, on, pos, cameras] of [
    ["shut", "tall", false, 0, { in: [L / 2, 1.1, 0, 12.5, 0.12, 1.3] }],
    ["half", "tall", true, 50, { in: [L / 2, 1.1, 0, name === "guide" ? 10.5 : 12.5, name === "guide" ? 0.08 : 0.25, 1.15], out: [L / 2, 1.1, 0, 12.5, OUT + 0.25, 1.15] }],
    ["open", "cut", true, 100, { in: [L / 2, 0.8, 0, 12, 0.2, 0.7] }],
  ]) {
    await setUp(walls, on, pos);
    await sleep(2600);
    for (const [side, c] of Object.entries(cameras)) {
      await look(c);
      await sleep(900);
      await shot(`${label}-${side}`);
    }
  }
  if (name === "guide") return void (await page.close());
  // the editor: the plan with the first one chosen, and the Type cards
  await page.evaluate(
    `(async () => { const ed = await window.check.editor(); ed._floorId = ${JSON.stringify(ground.id)}; await ed.updateComplete; ed.selectItem("opening", ${JSON.stringify(ground.openings[0].id)}); await ed.updateComplete; await new Promise((r) => setTimeout(r, 900)); })()`,
  );
  await shot("editor");
  await page.evaluate(`(async () => { const ed = await window.check.editor(); [...ed.shadowRoot.querySelectorAll("button")].find((b) => b.textContent.trim() === "Plan").click(); await ed.updateComplete; await new Promise((r) => setTimeout(r, 900)); })()`);
  await shot("plan");
  if (name === "doors") {
    await page.evaluate(`(async () => { const ed = await window.check.editor(); ed.shadowRoot.querySelector(".fp3d-type-row").click(); await ed.updateComplete; await new Promise((r) => setTimeout(r, 300)); const s = ed.shadowRoot.querySelector(".fp3d-side"); s.style.height = s.style.maxHeight = "1900px"; })()`);
    await page.setViewport({ width: 1600, height: 1900 });
    await sleep(700);
    await shot("cards");
  }
  await page.close();
};
for (const name of Object.keys(ROWS)) if (!ONLY || ONLY.split(",").includes(name)) await one(name);
await browser.close();
server.close();
