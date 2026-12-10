// Visual review of the alarm map (#626): the sample home's two floors with door and window contacts linked to their
// openings (front door, back door, garage door, lounge and bedroom windows) and motion sensors placed in the hall, the
// lounge and on the landing, three alarm zones (perimeter, downstairs, upstairs) and a manual alarm panel with a
// number code. Shot disarmed with the bedroom window open (the card open: arm buttons with the open count), armed
// away (all closed: red outline, the armed zones' rooms), and triggered by the back door after the entry delay (red
// ring and ripple at the door, the banner naming it).
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-alarm.mjs <out-dir> [--look=neon]
//
// Writes <out-dir>/alarm-disarmed-open.png, alarm-armed-away.png and alarm-triggered.png; prints what the card and the
// banner say and how many alarm meshes are drawn.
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
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-alarm.mjs <out-dir>");
const LOOK = opt("look", "neon");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = plan.floors.slice(0, 2);
const [ground, first] = plan.floors;
const CONTACTS = {
  opening_hw8fkeap: "binary_sensor.front_door",
  opening_5kbv4cdy: "binary_sensor.back_door",
  opening_ocq24q7d: "binary_sensor.garage_door",
  opening_7cpkow2z: "binary_sensor.lounge_window",
  opening_xnpyo5bh: "binary_sensor.bedroom_window",
};
for (const f of plan.floors) for (const o of f.openings) if (CONTACTS[o.id]) o.contact = CONTACTS[o.id];
const room = (f, name) => f.rooms.find((r) => r.name === name).id;
const groundRooms = ground.rooms.map((r) => r.id);
const firstRooms = first.rooms.map((r) => r.id);
plan.settings = {
  ...plan.settings,
  demo: false,
  alarm: {
    zones: [
      { id: "perimeter", name: "Perimeter", rooms: [...groundRooms, ...firstRooms], modes: ["home", "away", "night", "vacation"], sensors: "contacts" },
      { id: "downstairs", name: "Downstairs", rooms: groundRooms.filter((id) => id !== room(ground, "Garage")), modes: ["away", "night", "vacation"] },
      { id: "upstairs", name: "Upstairs", rooms: firstRooms, modes: ["away", "vacation"] },
    ],
  },
};
const pin = (entity_id, x, z, y = null) => ({ entity_id, x, z, y, mount: null });
ground.placements = [pin("binary_sensor.hall_motion", 4.4, 6.2, 2.2), pin("binary_sensor.lounge_motion", 10.6, 1.0, 2.2), pin("alarm_control_panel.house", 4.0, 7.4, 1.4)];
first.placements = [pin("binary_sensor.landing_motion", 4.6, 6.4, 2.2)];

const now = Date.now();
const ago = (s) => new Date(now - s * 1000).toISOString();
const S = (entity_id, state, attributes = {}, sAgo = 900) => ({ entity_id, state, attributes, last_changed: ago(sAgo), last_updated: ago(sAgo) });
const contact = (id, name, on, cls = "door", sAgo = 900) => S(id, on ? "on" : "off", { friendly_name: name, device_class: cls }, sAgo);
const motion = (id, name, on, sAgo = 900) => S(id, on ? "on" : "off", { friendly_name: name, device_class: "motion" }, sAgo);
const PANEL = { friendly_name: "House alarm", code_format: "number", code_arm_required: false, supported_features: 1 | 2 | 4 | 8 | 32, changed_by: null };

const SCENES = {
  "disarmed-open": [
    S("alarm_control_panel.house", "disarmed", PANEL),
    contact("binary_sensor.front_door", "Front door", false),
    contact("binary_sensor.back_door", "Back door", false),
    contact("binary_sensor.garage_door", "Garage door", false, "garage_door"),
    contact("binary_sensor.lounge_window", "Lounge window", false, "window"),
    contact("binary_sensor.bedroom_window", "Bedroom window", true, "window", 600),
    motion("binary_sensor.hall_motion", "Hall motion", true, 20),
    motion("binary_sensor.lounge_motion", "Lounge motion", false),
    motion("binary_sensor.landing_motion", "Landing motion", false),
  ],
  "armed-away": [
    S("alarm_control_panel.house", "armed_away", PANEL, 1800),
    contact("binary_sensor.front_door", "Front door", false),
    contact("binary_sensor.back_door", "Back door", false),
    contact("binary_sensor.garage_door", "Garage door", false, "garage_door"),
    contact("binary_sensor.lounge_window", "Lounge window", false, "window"),
    contact("binary_sensor.bedroom_window", "Bedroom window", false, "window"),
    motion("binary_sensor.hall_motion", "Hall motion", false),
    motion("binary_sensor.lounge_motion", "Lounge motion", false),
    motion("binary_sensor.landing_motion", "Landing motion", false),
  ],
  triggered: [
    S("alarm_control_panel.house", "triggered", { ...PANEL, previous_state: "armed_away", next_state: "armed_away" }, 4),
    contact("binary_sensor.front_door", "Front door", false),
    contact("binary_sensor.back_door", "Back door", true, "door", 36),
    contact("binary_sensor.garage_door", "Garage door", false, "garage_door"),
    contact("binary_sensor.lounge_window", "Lounge window", false, "window"),
    contact("binary_sensor.bedroom_window", "Bedroom window", false, "window"),
    motion("binary_sensor.hall_motion", "Hall motion", false),
    motion("binary_sensor.lounge_motion", "Lounge motion", true, 2),
    motion("binary_sensor.landing_motion", "Landing motion", false),
  ],
};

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
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && !m.text().includes("404") && console.log("console", m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const calls = [];
await page.exposeFunction("recordCall", (c) => calls.push(c));
const setup = async (states) =>
  page.evaluate(
    async ({ states, look }) => {
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const view = panel.shadowRoot.querySelector("fp3d-view3d");
      const s = { ...panel.hass.states, "sun.sun": { entity_id: "sun.sun", state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } };
      for (const st of states) s[st.entity_id] = st;
      const base = panel.hass;
      const hass = { ...base, states: s, user: { ...(base.user ?? {}), is_admin: true }, callService: async (d, sv, data) => window.recordCall({ d, sv, data }) };
      panel.hass = hass;
      if (panel._theme !== look) panel._theme = look;
      panel._alarm = true;
      panel._floorId = null;
      await panel.updateComplete;
      view.hass = hass;
      await view.updateComplete;
      await new Promise((r) => setTimeout(r, 1200));
    },
    { states, look: LOOK },
  );

const viewOf = 'document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d")';
const look = () =>
  page.evaluate(`(() => {
    const view = ${viewOf};
    let n = 0;
    view.viewer?.scene?.traverse?.((o) => { if (o.name === "fp3d-alarm-map") n++; });
    const el = view.shadowRoot.querySelector("fp3d-alarm-panel");
    const q = (s) => [...(el?.shadowRoot.querySelectorAll(s) ?? [])].map((x) => x.textContent.replace(/\\s+/g, " ").trim());
    return { meshes: n, chip: el?.shadowRoot.querySelector(".chip")?.getAttribute("aria-label") ?? null, banner: q(".banner").join(""), arm: q(".mode"), lines: q(".line") };
  })()`);
const fly = (target, radius, theta, phi) =>
  page.evaluate(
    `(() => { const v = ${viewOf}.viewer; const T = v.controls.view.target.constructor; v.controls.flyTo({ target: new T(${target.join(",")}), radius: ${radius}, theta: ${theta}, phi: ${phi} }, 0); })()`,
  );
const openCard = (open) => page.evaluate(`(() => { const v = ${viewOf}; v._alarmOpen = ${open}; })()`);

// disarmed, the bedroom window open: the card with the arm buttons
await setup(SCENES["disarmed-open"]);
await sleep(1500);
await openCard(true);
await fly([6, 2.2, 4], 20, -0.55, 0.95);
await sleep(1800);
console.log("disarmed-open:", JSON.stringify(await look()));
await page.screenshot({ path: join(outDir, "alarm-disarmed-open.png") });
// a press on Away: no code is asked (code_arm_required false), the call goes to Home Assistant
await page.evaluate(`(() => { const el = ${viewOf}.shadowRoot.querySelector("fp3d-alarm-panel"); [...el.shadowRoot.querySelectorAll(".mode")].find((b) => b.textContent.includes("Away"))?.click(); })()`);
await sleep(300);
console.log("calls:", JSON.stringify(calls));

// armed away: everything closed
await setup(SCENES["armed-away"]);
await openCard(false);
await fly([6, 2.2, 4], 20, -0.55, 0.95);
await sleep(1800);
console.log("armed-away:", JSON.stringify(await look()));
await page.screenshot({ path: join(outDir, "alarm-armed-away.png") });

// triggered by the back door: the ground floor, the banner, the card open with the code pad for disarming
await setup(SCENES.triggered);
await page.evaluate(async (floorId) => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel._floorId = floorId;
  await panel.updateComplete;
}, ground.id);
await sleep(1500);
await openCard(true);
await sleep(300);
await page.evaluate(`(() => { const el = ${viewOf}.shadowRoot.querySelector("fp3d-alarm-panel"); el.shadowRoot.querySelector(".mode.disarm")?.click(); })()`);
await fly([6, 0, 4], 14, 0, 0.62);
await sleep(2000);
console.log("triggered:", JSON.stringify(await look()));
await page.screenshot({ path: join(outDir, "alarm-triggered.png") });
await browser.close();
server.close();
