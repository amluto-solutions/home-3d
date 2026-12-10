// Visual review of the robot mower (#605, #611): a sample garden with a lawn, a pond and a bed cut into it and a bistro
// set standing on it, the amluto.outdoor robot mower's dock at the lawn's edge linked to a lawn_mower entity. The
// mower is rendered from above while it mows and while it returns, and its real path (the viewer's own robot state)
// is checked: every point on the lawn, clear of the pond, the bed and the furniture, and back on its dock at the end.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-mower.mjs <out-dir> [--mow=60] [--look=realistic]
//
// Writes <out-dir>/mower-<phase>-<seconds>s.png, mower-path.json and prints the checks. Exit code 1 if one fails.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const packs = resolve(front, "../custom_components/home_3d/bundled_packs");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-mower.mjs <out-dir>");
const MOW = Number(opt("mow", "60"));
const LOOK = opt("look", "realistic");
mkdirSync(outDir, { recursive: true });

const item = (pack, file) => JSON.parse(readFileSync(join(packs, pack, file), "utf8"));
const mower = item("amluto.outdoor", "outdoor/robot_mower.json");
const bistro = item("amluto.outdoor", "outdoor/bistro_set_folding_acacia_square.json");
const recipe = (pack, it) => ({ pack, item: it.id, release: 1, hash: "sha256:review", recipe: it });

// a 10 x 7 m lawn; a pond and a bed cut into it; the bistro set on it; the dock at the front edge, facing in
const LAWN = [[0, 0], [10, 0], [10, 7], [0, 7]];
const POND = [[6, 2], [8.2, 2.2], [8.4, 4.4], [6.2, 4.6]];
const BED = [[1, 5], [3, 5], [3, 6.4], [1, 6.4]];
const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const furniture = (id, type, x, z, it, rotation = 0, extra = {}) => ({ id, type, x, z, rotation, w: it.size[0], d: it.size[1], h: it.size[2], variant: null, entity: null, power: null, name: null, show_name: false, ...extra });
plan.floors = [
  {
    id: "floor_garden",
    name: "Garden",
    elevation: 0,
    height: 2.5,
    cut_height: 1.15,
    rooms: [{ id: "room_shed", name: "Shed", area_id: null, points: [[-4, 0], [-1, 0], [-1, 3], [-4, 3]], floor_material: "wood", climate: null, live: null, start_view: null, panel: [], hidden: [], no_state: [] }],
    openings: [],
    furniture: [
      furniture("furniture_dock", "pack:amluto.outdoor:robot_mower", 5, 0.55, mower, 0, { entity: "lawn_mower.review_mower" }),
      furniture("furniture_bistro", "pack:amluto.outdoor:bistro_set_folding_acacia_square", 3.2, 2.6, bistro),
    ],
    placements: [],
    background: null,
    outdoor: [
      { id: "outdoor_lawn", type: "lawn", points: LAWN },
      { id: "outdoor_pond", type: "pool", points: POND, cut: true },
      { id: "outdoor_bed", type: "bed", points: BED, cut: true },
    ],
    walls: [],
    ha_floor: null,
    start_view: null,
  },
];
plan.recipes = { "pack:amluto.outdoor:robot_mower": recipe("amluto.outdoor", mower), "pack:amluto.outdoor:bistro_set_folding_acacia_square": recipe("amluto.outdoor", bistro) };
plan.settings.roof = { ...plan.settings.roof, type: "none", sections: [], solar: [] };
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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=900,700", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());

/** Give the mower a state; the look and daylight too. */
const setState = (state) =>
  page.evaluate(
    async ({ state, look }) => {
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
      const extra = {
        "lawn_mower.review_mower": { entity_id: "lawn_mower.review_mower", state, attributes: { friendly_name: "Mower" }, last_changed: at, last_updated: at },
        "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 40, azimuth: 180 }, last_changed: at, last_updated: at },
      };
      const hass = { ...panel.hass, states: { ...panel.hass.states, ...extra } };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      await panel.updateComplete;
      view.hass = hass;
      await view.updateComplete;
      const v = view.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(5, 0, 3.5), radius: 11, theta: 0, phi: 0.35 }, 0);
    },
    { state, look: LOOK },
  );

/** The mower as the viewer has it: where it is, its lane path, its lawn, the obstacles and its rest. */
const robot = () =>
  page.evaluate(() => {
    const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
    const r = v.robots.get("furniture_dock");
    if (!r) return null;
    return { pos: [...r.motion.pos], heading: r.motion.heading, path: r.motion.path.map((p) => [...p]), mode: r.info.mode, lawn: r.info.room, obstacles: r.info.obstacles, rest: r.info.rest };
  });
const shot = async (name) => {
  const canvas = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").shadowRoot.querySelector("canvas"));
  await canvas.asElement().screenshot({ path: join(outDir, `${name}.png`) });
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

const track = [];
const fails = [];
await setState("docked");
await sleep(3000);
await shot("mower-docked-0s");
await setState("mowing");
const t0 = Date.now();
for (const at of [2, 10, 25, 45, MOW]) {
  while ((Date.now() - t0) / 1000 < at) {
    const r = await robot();
    if (r) track.push({ t: (Date.now() - t0) / 1000, phase: "mowing", pos: r.pos });
    await sleep(250);
  }
  await shot(`mower-mowing-${at}s`);
}
const mowing = await robot();
await setState("returning");
const t1 = Date.now();
let home = false;
let n = 0;
while ((Date.now() - t1) / 1000 < 120) {
  const r = await robot();
  track.push({ t: (Date.now() - t1) / 1000, phase: "returning", pos: r.pos });
  if (n++ % 20 === 0) await shot(`mower-returning-${Math.round((Date.now() - t1) / 1000)}s`);
  if (Math.hypot(r.pos[0] - r.rest[0], r.pos[1] - r.rest[1]) < 0.03) {
    home = true;
    break;
  }
  await sleep(250);
}
await sleep(1500);
await shot("mower-home");
await setState("docked");

// the checks: the lane path and every tracked point on the lawn, clear of the pond, the bed and the bistro set
// the dock is an obstacle to the lanes, but the mower rests on it
const obstacles = (mowing.obstacles ?? []).filter((o) => !inside(mowing.rest, o));
if (!mowing.lawn) fails.push("the mower found no lawn");
if (mowing.path.length < 10) fails.push(`only ${mowing.path.length} lane points`);
const bad = (p) => !inside(p, LAWN) || inside(p, POND) || inside(p, BED) || obstacles.some((o) => inside(p, o));
const offPath = mowing.path.filter(bad);
if (offPath.length) fails.push(`${offPath.length} lane points off the lawn or in the pond, bed or furniture`);
for (const phase of ["mowing", "returning"]) {
  const off = track.filter((p) => p.phase === phase && bad(p.pos));
  if (off.length) fails.push(`${phase}: ${off.length} of ${track.filter((p) => p.phase === phase).length} positions off the lawn or in the pond, bed or furniture (first at ${off[0].pos.map((v) => v.toFixed(2))})`);
}
if (!home) fails.push("did not reach its dock within 120 s of returning");
writeFileSync(join(outDir, "mower-path.json"), JSON.stringify({ lawn: LAWN, pond: POND, bed: BED, obstacles, rest: mowing.rest, path: mowing.path, track }, null, 1));
console.log(`lane points ${mowing.path.length}, obstacles ${obstacles.length}, tracked ${track.length}, home ${home}`);
console.log(fails.length ? `FAIL\n- ${fails.join("\n- ")}` : "ok: stays on the lawn, avoids the pond, bed and furniture, returns to its dock");
await browser.close();
server.close();
process.exit(fails.length ? 1 : 0);
