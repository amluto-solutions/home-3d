// Visual review of pack items in the real 3D view (#611): every item of a bundled pack placed alone in a sample room,
// against a wall with a door and beside a 1.8 m figure, its linked entities on (lights on, media playing, power on,
// doors open, tanks at 70 %), rendered by the shipped panel in headless Chrome. One PNG per item per look and time.
//
//   npm run build   (the panel is loaded from the built bundles)
//   HOME3D_BROWSER="C:/Program Files/Google/Chrome Beta/Application/chrome.exe" \
//     node scripts/render-items.mjs <out-dir> <pack-id> [<pack-id> …] [--looks=neon,realistic] [--times=day,night] [--only=a,b] [--cover=0..100] [--glow=on|off|none]
//
// --glow: state of lamps and glow slots: on (default), off, or none (nothing linked).
// Writes <out-dir>/<pack-id>/<look>-<time>/<item>.png (and items.json: the item list in pack order with names).
// Generic data only: no real home, no real entity ids.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKS_DIR } from "../src/pack-source.ts";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const packsDir = PACKS_DIR;
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d).split(",").filter(Boolean);
const [outDir, ...packIds] = args.filter((a) => !a.startsWith("--"));
const LOOKS = opt("looks", "neon,realistic");
const TIMES = opt("times", "day,night");
const COVER = Number(args.find((a) => a.startsWith("--cover="))?.slice(8) ?? 100);
const GLOW = args.find((a) => a.startsWith("--glow="))?.slice(7) ?? "on";
const ONLY = new Set(opt("only", ""));
if (!outDir || !packIds.length) throw new Error("usage: render-items.mjs <out-dir> <pack-id> …");

function filesIn(dir) {
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? filesIn(join(dir, n)) : [join(dir, n)]));
}

/** A 1.8 m person (front +z), for scale. */
const FIGURE = {
  id: "figure",
  name: { en: "Figure 1.8 m" },
  size: [0.5, 0.26, 1.8],
  parts: [
    { shape: "box", x: -0.13, z: 0, w: 0.22, d: 0.6, y: 0, h: 0.5, color: "#3c4a66" },
    { shape: "box", x: 0.13, z: 0, w: 0.22, d: 0.6, y: 0, h: 0.5, color: "#3c4a66" },
    { shape: "rbox", x: 0, z: 0, w: 0.62, d: 0.85, y: 0.47, h: 0.36, color: "#c05a3a", round: 0.35 },
    { shape: "rbox", x: -0.42, z: 0, w: 0.14, d: 0.4, y: 0.47, h: 0.33, color: "#c05a3a", round: 0.45 },
    { shape: "rbox", x: 0.42, z: 0, w: 0.14, d: 0.4, y: 0.47, h: 0.33, color: "#c05a3a", round: 0.45 },
    { shape: "cyl", x: 0, z: 0, w: 0.16, d: 0.3, y: 0.83, h: 0.04, color: "#e0b090" },
    { shape: "sphere", x: 0, z: 0, w: 0.4, d: 0.8, y: 0.86, h: 0.14, color: "#e0b090" },
  ],
};
/** A plain table that surface items stand on (0.75 m). */
const TABLE = (w, d) => ({
  id: `table_${Math.round(w * 100)}x${Math.round(d * 100)}`,
  name: { en: "Review table" },
  size: [w, d, 0.75],
  surface: true,
  parts: [
    { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.95, h: 0.05, color: "wood" },
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ shape: "box", x: sx * 0.46, z: sz * 0.44, w: 0.04, d: 0.06, y: 0, h: 0.95, color: "dark", fix: "wd" }))),
  ],
});

const recipeOf = (pack, item) => ({ pack, item: item.id, release: 1, hash: "sha256:review", recipe: item });
let seq = 0;
const furniture = (type, x, z, [w, d, h], extra = {}) => ({ id: `furniture_r${(seq++).toString(36)}`, type, x: +x.toFixed(3), z: +z.toFixed(3), rotation: 0, w, d, h, variant: null, entity: null, power: null, name: null, show_name: false, ...extra });

/** What to link each item to, and the states to give those entities. */
function links(item, n) {
  const states = {};
  const id = (domain, what) => `${domain}.review_${n}_${what}`;
  const on = (domain, what, state, attributes = {}) => ((states[id(domain, what)] = { state, attributes }), id(domain, what));
  const extra = {};
  const isScreen = item.parts.some((p) => p.screen);
  const hasGlow = item.parts.some((p) => p.glow);
  if (item.light) {
    if (GLOW !== "none") extra.entity = on("light", "light", GLOW, { brightness: 255, color_mode: "color_temp", color_temp_kelvin: 3000, supported_color_modes: ["color_temp", "hs"] });
  } else if (isScreen || hasGlow) extra.entity = on("media_player", "media", "playing", { app_name: "Spotify", media_title: "Review" });
  else if (item.electric) extra.entity = on("switch", "power", "on");
  if (item.slots?.length) {
    extra.binds = {};
    for (const s of item.slots) {
      const k = s.kind;
      if (k === "glow" && GLOW === "none") continue;
      extra.binds[s.id] =
        k === "glow" ? on("light", s.id, GLOW, GLOW === "on" ? { brightness: 255 } : {})
        : k === "power" ? on("switch", s.id, "on")
        : k === "contact" || k === "drawer" ? on("binary_sensor", s.id, "on", { device_class: "door" })
        : k === "level" || k === "progress" ? on("sensor", s.id, "70", { unit_of_measurement: "%" })
        : k === "status" ? on("binary_sensor", s.id, "on")
        : k === "fan" ? on("fan", s.id, "on", { percentage: 100 })
        // a cover slot (a louvred roof, #609): at --cover=<percent> (default 100)
        : s.domains?.includes("cover") ? on("cover", s.id, COVER > 0 ? "open" : "closed", { current_position: COVER })
        : on("switch", s.id, "on");
    }
  }
  return { extra, states };
}

/** A plan with every item of the pack in rows: each in a bay against a back wall with a door, a figure beside it. */
function planFor(packId) {
  const dir = join(packsDir, packId);
  const items = filesIn(dir).filter((f) => f.endsWith(".json") && !f.endsWith("pack.json")).sort().map((f) => JSON.parse(readFileSync(f, "utf8")));
  const pick = ONLY.size ? items.filter((i) => ONLY.has(i.id)) : items;
  const recipes = { "pack:review.scale:figure": recipeOf("review.scale", FIGURE) };
  const furn = [];
  const walls = [];
  const openings = [];
  const states = {};
  const shots = [];
  const PER_ROW = 8;
  const ROW = 8;
  let x = 0;
  let row = 0;
  let maxX = 0;
  const rowWalls = [];
  pick.forEach((item, i) => {
    if (i % PER_ROW === 0 && i) {
      rowWalls.push([row, x]);
      row++;
      x = 0;
    }
    const [w, d, h] = item.size;
    const bay = Math.max(4, w + 2.6);
    const cx = x + 1.2 + w / 2;
    const wallZ = row * ROW;
    const mount = item.mount ?? "floor";
    const z = wallZ + 0.07 + d / 2;
    const { extra, states: st } = links(item, i);
    Object.assign(states, st);
    let base = 0;
    if (mount === "surface") {
      const tw = Math.max(1, +(w + 0.2).toFixed(2));
      const td = Math.max(0.6, +(d + 0.15).toFixed(2));
      const t = TABLE(tw, td);
      recipes[`pack:review.scale:${t.id}`] = recipeOf("review.scale", t);
      furn.push(furniture(`pack:review.scale:${t.id}`, cx, wallZ + 0.07 + td / 2, t.size));
      furn.push(furniture(`pack:${packId}:${item.id}`, cx, wallZ + 0.07 + td / 2, item.size, extra));
      base = 0.75;
    } else {
      furn.push(furniture(`pack:${packId}:${item.id}`, cx, z, item.size, extra));
      base = mount === "wall" ? (item.wall_y ?? 1) : mount === "ceiling" ? 2.5 - h : 0;
    }
    recipes[`pack:${packId}:${item.id}`] = recipeOf(packId, item);
    // the figure to the right, a door to the left
    furn.push(furniture("pack:review.scale:figure", cx + w / 2 + 0.55, wallZ + 0.45, FIGURE.size));
    openings.push({ wallKey: row, offset: x + 0.55, width: 0.82, height: 1.98 });
    shots.push({ id: item.id, name: item.name?.en ?? item.id, cx, cy: base + h / 2, cz: wallZ + d / 2, w, h, d, top: base + h, ceilingLight: mount === "ceiling" && !!item.light });
    x += bay;
    maxX = Math.max(maxX, x);
  });
  rowWalls.push([row, x]);
  const roomPts = [[-1, -1], [maxX + 1, -1], [maxX + 1, row * ROW + ROW], [-1, row * ROW + ROW]];
  for (const [r, len] of rowWalls) walls.push({ id: `wall_r${r}`, a: [0, r * ROW], b: [Math.max(len, 4), r * ROW], thickness: 0.12, height: null, color: null });
  const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
  const floor = {
    id: "floor_review",
    name: "Review",
    elevation: 0,
    height: 2.5,
    cut_height: 1.15,
    rooms: [{ id: "room_review", name: "Review room", area_id: null, points: roomPts, floor_material: "wood", climate: null, live: null, start_view: null, panel: [], hidden: [], no_state: [] }],
    openings: openings.map((o, i) => ({ id: `opening_r${i}`, room_id: "room_review", edge: 0, offset: o.offset, wall: `wall_r${o.wallKey}`, width: o.width, type: "door", sill: 0, height: o.height, hinge: "left", leaves: 1, swing: "in", style: null })),
    furniture: furn,
    placements: [],
    background: null,
    outdoor: [],
    walls,
    ha_floor: null,
    start_view: null,
  };
  plan.floors = [floor];
  plan.recipes = recipes;
  plan.settings.roof = { ...plan.settings.roof, type: "none", sections: [], solar: [] };
  plan.energy = {};
  return { plan, states, shots, items: pick };
}

const TYPES = { ".js": "text/javascript", ".json": "application/json" };
let current = null;
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/plan.json") return send(200, JSON.stringify(current), "application/json");
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/old/") ? [bundles, path.slice(5)] : path.startsWith("/check/") ? [here, path.slice(7)] : [null, ""];
  const file = root && resolve(root, rest);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=900,700", "--ignore-gpu-blocklist"] });

for (const packId of packIds) {
  const { plan, states, shots, items } = planFor(packId);
  current = plan;
  const base = resolve(outDir, packId);
  mkdirSync(base, { recursive: true });
  // with --only, the items rendered before keep their place in the list
  const listed = join(base, "items.json");
  const before = ONLY.size && existsSync(listed) ? JSON.parse(readFileSync(listed, "utf8")) : [];
  const list = [...before, ...shots.map((s) => ({ id: s.id, name: s.name })).filter((s) => !before.some((b) => b.id === s.id))];
  writeFileSync(listed, JSON.stringify(list, null, 1));
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 300)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
  await page.waitForFunction(() => !!window.check, { timeout: 30000 });
  await page.evaluate(() => window.check.start());
  // the panel chrome out of the way: only the 3D canvas is captured
  await page.evaluate(() => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const view = panel.shadowRoot.querySelector("h3d-view3d");
    for (const root of [panel.shadowRoot, view.shadowRoot]) {
      const st = document.createElement("style");
      st.textContent = "*{visibility:hidden!important}canvas{visibility:visible!important}";
      root.append(st);
    }
  });
  for (const look of LOOKS) {
    for (const time of TIMES) {
      const dir = join(base, `${look}-${time}`);
      mkdirSync(dir, { recursive: true });
      await page.evaluate(
        async ({ look, time, states }) => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const host = document.querySelector("fake-ha-panel-custom");
          const panel = host.querySelector("home-3d-panel");
          const view = panel.shadowRoot.querySelector("h3d-view3d");
          const at = new Date().toISOString();
          const extra = {};
          for (const [id, s] of Object.entries(states)) extra[id] = { entity_id: id, state: s.state, attributes: { friendly_name: id, ...s.attributes }, last_changed: at, last_updated: at };
          const night = time === "night";
          extra["sun.sun"] = { entity_id: "sun.sun", state: night ? "below_horizon" : "above_horizon", attributes: { elevation: night ? -25 : 35, azimuth: night ? 330 : 180 }, last_changed: at, last_updated: at };
          const hass = { ...panel.hass, states: { ...panel.hass.states, ...extra } };
          panel.hass = hass;
          if (panel._theme !== look) panel._theme = look;
          await panel.updateComplete;
          await view.updateComplete;
          view.hass = hass;
          await sleep(4000);
          view.viewer.invalidate?.();
          await sleep(500);
        },
        { look, time, states },
      );
      const kinds = look === "realistic" && time === "day" ? ["close", "scale"] : ["close"];
      for (const kind of kinds)
      for (const s0 of shots) {
        const s = { ...s0, kind };
        await page.evaluate(async (s) => {
          const host = document.querySelector("fake-ha-panel-custom");
          const view = host.querySelector("home-3d-panel").shadowRoot.querySelector("h3d-view3d");
          const v = view.viewer;
          const T = v.controls.view.target.constructor;
          // close: the item fills the frame; scale: the item, the figure and the door, floor to 2 m
          // Look up at ceiling lights to see the lenses instead of the mounting plate.
          const close = { target: new T(s.cx, s.cy, s.cz), radius: Math.max(s.w * 1.3, s.h * 1.7, 0.6) + 0.5 + s.d * 0.5, theta: 0.3, phi: s.ceilingLight ? 2.05 : 1.2 };
          const top = Math.max(2.05, s.top);
          const scale = { target: new T(s.cx + 0.2, top / 2, s.cz), radius: Math.max(s.w + 1.8, top * 1.35) + 0.6, theta: 0.25, phi: 1.3 };
          v.controls.flyTo(s.kind === "scale" ? scale : close, 0);
          v.invalidate?.();
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 250))));
        }, s);
        const canvas = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("h3d-view3d").shadowRoot.querySelector("canvas"));
        const to = kind === "scale" ? join(base, "scale") : dir;
        mkdirSync(to, { recursive: true });
        await canvas.asElement().screenshot({ path: join(to, `${s.id}.png`) });
      }
      console.log(`${packId} ${look}-${time}: ${shots.length} items`);
    }
  }
  await page.close();
  void items;
}
await browser.close();
server.close();
