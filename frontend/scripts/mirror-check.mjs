// "3D in its own window" (#643) with two real pages: the built panel with the browser check's fake Home Assistant, the
// editor in one page and the window it opens in the other. Checks that a change shows in the window before a save, a
// selection is marked there without a camera move, a drag there lands in the editor as one undo step, a blocked window
// is explained, and closing either side gives the 3D pane beside the plan back. Screenshots of each step.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/mirror-check.mjs <out-dir>
//
// Writes <out-dir>/mirror-*.png, prints each check and ends with 1 when one fails.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const front = fileURLToPath(new URL("..", import.meta.url));
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const outDir = process.argv[2];
if (!outDir) throw new Error("usage: mirror-check.mjs <out-dir>");
if (!process.env.HOME3D_BROWSER) throw new Error("set HOME3D_BROWSER to a Chrome");
mkdirSync(outDir, { recursive: true });

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".html": "text/html", ".woff2": "font/woff2" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Home 3D</title>
<style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head>
<body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (status, body, type = "text/plain") => (res.writeHead(status, { "content-type": type, "cache-control": "no-store" }), res.end(body));
  if (path === "/home-3d") return send(200, PAGE, "text/html");
  if (path === "/favicon.ico") return send(204, "");
  if (path === "/plan.json") return send(200, readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json")), "application/json");
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const root = /^\/(static|old)\//.test(path) ? bundles : path.startsWith("/check/") ? join(front, "scripts/browser-check") : null;
  const file = root && resolve(root, path.split("/").slice(2).join("/"));
  if (!file || !file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return send(404, "not found");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/home-3d?copies=one`;

const browser = await puppeteer.launch({
  executablePath: process.env.HOME3D_BROWSER,
  headless: true,
  args: ["--no-first-run", "--no-default-browser-check", "--window-size=1400,900", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
});

let failed = 0;
const check = (name, ok, more = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${more === "" ? "" : ` (${typeof more === "string" ? more : JSON.stringify(more)})`}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const watch = (page, name) => {
  page.on("console", (m) => m.type() === "error" && problems.push(`${name}: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
};

/** Runs `fn(ed, ...args)` on the editor element. */
const ed = (fn, ...args) => page.evaluate(`(${fn})(document.querySelector("home-3d-panel").shadowRoot.querySelector("fp3d-editor"), ...${JSON.stringify(args)})`);
/** Runs `fn(view, page element, ...args)` on the 3D window's view. */
const inWin = (fn, ...args) =>
  win.evaluate(`(() => { const m = document.querySelector("home-3d-panel")?.shadowRoot?.querySelector("fp3d-mirror-page"); return (${fn})(m?.shadowRoot?.querySelector("fp3d-view3d"), m, ...${JSON.stringify(args)}); })()`);
const until = async (what, fn, ms = 60000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(100)) if (await fn().catch(() => false)) return true;
  check(`timed out: ${what}`, false);
  return false;
};
const shot = async (p, name) => (await p.bringToFront(), await sleep(500), await p.screenshot({ path: join(outDir, `mirror-${name}.png`) }));
const settled = () => until("the window's 3D view is built", () => inWin((v) => !!v?.viewer?.busy && !v.viewer.busy()));

/** Presses the toolbar's button; the window it opens. */
async function openWindow() {
  const popup = new Promise((r) => page.once("popup", r));
  await page.bringToFront();
  await page.locator(">>> .fp3d-mirror-btn").click();
  const p = await popup;
  watch(p, "window");
  const asked = [];
  p.on("request", (r) => asked.push(r.url()));
  await p.setViewport({ width: 1280, height: 820 });
  await p.waitForFunction(() => !!window.check);
  // mounts the panel as Home Assistant does (the harness waits for a view the 3D window's panel does not have: let it)
  await p.evaluate(() => void window.check.start().catch(() => undefined));
  return [p, asked];
}

const page = await browser.newPage();
let win;
try {
  watch(page, "editor");
  await page.setViewport({ width: 1400, height: 900 });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.check);
  await page.evaluate(() => window.check.start());
  await page.evaluate(async () => void (await window.check.editor()));
  await ed((e) => ((e._split = true), e.updateComplete.then(() => true)));
  await sleep(1500);
  await shot(page, "1-editor-before");

  // a blocked window (headless Chrome blocks none itself)
  await page.evaluate(() => ((window.realOpen = window.open), (window.open = () => null)));
  await page.locator(">>> .fp3d-mirror-btn").click();
  await sleep(400);
  const dialog = await page.evaluate(() => {
    const el = document.querySelector("fp3d-ask-dialog") ?? [...document.body.children].find((x) => /dialog/i.test(x.tagName));
    return el?.shadowRoot?.textContent.replace(/\s+/g, " ").trim() ?? "";
  });
  check("a blocked window is explained", /blocked the new window/.test(dialog));
  await shot(page, "2-blocked");
  await page.keyboard.press("Escape");
  await page.evaluate(() => (window.open = window.realOpen));
  check("blocked: the 3D pane stays", await ed((e) => e._split && !e._mirror));

  const opened = await openWindow();
  win = opened[0];
  const asked = opened[1];
  await settled();
  check("the window shows the home being edited", await inWin((v) => v.home) === "harness");
  check("the editor gave the 3D pane's width to the plan", await ed((e) => e._mirror && !e._split && !e.renderRoot.querySelector("fp3d-view3d")));
  check("the window's panel loaded no plan", await win.evaluate(() => document.querySelector("home-3d-panel").data.building === null));
  check("the window loaded no editor bundle", !asked.some((u) => /home-3d-editor/.test(u)), `${asked.filter((u) => /\.js/.test(u)).length} scripts`);
  await shot(win, "3-window");
  await shot(page, "4-editor-paired");

  // nearer to the lounge, so the pictures show the item
  await win.bringToFront();
  await win.mouse.move(724, 384);
  for (let i = 0; i < 4; i++) (await win.mouse.wheel({ deltaY: -240 }), await sleep(120));
  await sleep(800);

  // a change shows before a save: an item twice as high (its save is held back by the pause after an edit)
  const item = await ed((e) => {
    const f = e.floor.furniture.find((m) => /sofa|bed|table/.test(m.type) && !m.locked && m.w > 0.8);
    return { id: f.id, x: f.x, z: f.z, h: f.h, type: f.type };
  });
  /** How high the item is drawn (m): the highest corner of its triangles in the window's 3D scene. */
  const drawn = () =>
    inWin((v, m, id) => {
      for (const fv of v.viewer.activeFloors()) {
        const r = fv.geo.furnitureTris.find((t) => t.id === id);
        if (!r) continue;
        const { index, attributes } = fv.wallMesh.geometry;
        let top = -Infinity;
        for (let i = r.start * 3; i < r.end * 3; i++) top = Math.max(top, attributes.position.getY(index ? index.getX(i) : i));
        return +(top - fv.floor.elevation).toFixed(2);
      }
      return null;
    }, item.id);
  const low = await drawn();
  await shot(win, "4b-near");
  await ed((e, id) => {
    e.data0 = { save: 0 };
    const p = document.querySelector("home-3d-panel").data;
    p.realFlush = p.flush;
    p.flush = async () => void e.data0.save++;
    e.change((_, fl) => (fl.furniture.find((m) => m.id === id).h = 2));
  }, item.id);
  await until("the change shows", () => inWin((v, m, id) => v.building.floors.some((f) => f.furniture.some((x) => x.id === id && x.h === 2)), item.id), 5000);
  await until("the change is drawn", async () => (await drawn()) !== low, 5000);
  check("a change shows before a save", await page.evaluate(() => document.querySelector("home-3d-panel").data.pending !== null), { item: item.type, low, high: await drawn() });
  await settled();
  await shot(win, "5-change-unsaved");
  await ed((e) => (e.undo(), true));

  // a selection is marked, the camera stays
  await settled();
  await sleep(1200);
  const camera = () => inWin((v) => [...v.viewer.camera.position.toArray(), ...v.viewer.camera.quaternion.toArray()].map((n) => +n.toFixed(3)).join());
  const cam0 = await camera();
  await ed((e, id) => (e.selectItem("furniture", id), true), item.id);
  await until("the selection is marked", () => inWin((v, m, id) => v.viewer.selectedFurniture === id && !!v.viewer.ghost, item.id), 5000);
  await sleep(800);
  check("a selection is marked without a camera move", (await camera()) === cam0);
  await shot(win, "6-selection");

  // a drag in the window with the real mouse: select and move, one undo step
  await ed((e) => (e.selectItem("furniture", null), true));
  await sleep(300);
  const grab = await inWin((v, m, id) => {
    const hits = [];
    const r = v.viewer.renderer.domElement.getBoundingClientRect();
    for (let y = r.top + 80; y < r.bottom - 60; y += 8) for (let x = r.left + 60; x < r.right - 60; x += 8) if (v.viewer.furnitureAt(x, y)?.id === id) hits.push([x, y]);
    return hits[Math.floor(hits.length / 2)] ?? null;
  }, item.id);
  check("the item is under the pointer in the window", !!grab, grab);
  const steps0 = await ed((e) => e.history.undoStack?.length ?? e.history.past?.length ?? -1);
  await win.bringToFront();
  await win.mouse.move(...grab);
  await win.mouse.down();
  for (let i = 1; i <= 12; i++) (await win.mouse.move(grab[0] + i * 6, grab[1] + i * 3), await sleep(30));
  await shot(win, "7-dragging");
  await win.mouse.up();
  const at = () => ed((e, id) => ((f) => [f.x, f.z])(e._doc.floors.flatMap((f) => f.furniture).find((m) => m.id === id)), item.id);
  await until("the drag lands", async () => (await at()).join() !== `${item.x},${item.z}`, 5000);
  const moved = await at();
  check("a drag in the window lands in the editor", moved.join() !== `${item.x},${item.z}`, { from: [item.x, item.z], to: moved });
  check("the dragged item is selected in the editor", (await ed((e) => e._furnitureId)) === item.id);
  const steps1 = await ed((e) => e.history.undoStack?.length ?? e.history.past?.length ?? -1);
  if (steps0 >= 0) check("one undo step", steps1 - steps0 === 1, { steps0, steps1 });
  await until("the window follows", () => inWin((v, m, id, x) => v.building.floors.flatMap((f) => f.furniture).find((f) => f.id === id).x === x, item.id, moved[0]), 5000);
  await settled();
  await shot(win, "8-dragged");
  await shot(page, "9-editor-after-drag");
  await ed((e) => (e.undo(), true));
  check("one undo puts it back", (await at()).join() === `${item.x},${item.z}`);

  // a device's pin dragged there (the sample has none: a sensor is put in the hall), a locked item not
  const device = await page.evaluate(() => Object.keys(document.querySelector("home-3d-panel").rawHass.states).find((id) => id.startsWith("sensor.")));
  const room = await ed((e) => ((p) => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length])(e.floor.rooms.find((r) => /hall/i.test(r.name)).points));
  await ed((e, id, [x, z]) => (e.change((_, fl) => fl.placements.push({ entity_id: id, x: x + 0.5, z: z - 1.2, y: null })), e.selectItem("device", id), true), device, room);
  const pinAt = () => inWin((v, m, id) => ((r) => (r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null))(v.viewer.devicePins.get(id)?.el.getBoundingClientRect()), device);
  if (await until("the device's pin", async () => !!(await pinAt()), 8000)) {
    await sleep(500);
    const pin = await pinAt();
    check("the device's pin is under the pointer", await inWin((v, m, id, x, y) => ((el) => !!v.viewer.devicePins.get(id).el.contains(el))(v.shadowRoot.elementFromPoint(x, y)), device, ...pin), pin);
    const where = () => ed((e, id) => ((p) => [p.x, p.z])(e._doc.floors.flatMap((f) => f.placements).find((p) => p.entity_id === id)), device);
    const was = await where();
    await win.bringToFront();
    await win.mouse.move(...pin);
    await win.mouse.down();
    for (let i = 1; i <= 10; i++) (await win.mouse.move(pin[0] + i * 4, pin[1] - i * 2), await sleep(30));
    await win.mouse.up();
    await until("the device's drag lands", async () => (await where()).join() !== was.join(), 5000);
    check("a device dragged in the window moves in the editor", (await where()).join() !== was.join(), { device, was, now: await where() });
    await settled();
    await shot(win, "8b-device");
    await ed((e) => (e.undo(), true));
    check("a device: one undo step too", (await where()).join() === was.join());
  }
  await ed((e) => (e.undo(), true));
  await ed((e, id) => (e.change((_, fl) => (fl.furniture.find((m) => m.id === id).locked = true)), true), item.id);
  await sleep(800);
  await win.mouse.move(...grab);
  await win.mouse.down();
  for (let i = 1; i <= 8; i++) (await win.mouse.move(grab[0] + i * 5, grab[1] + i * 2), await sleep(30));
  await win.mouse.up();
  await sleep(500);
  check("a locked item stays", (await at()).join() === `${item.x},${item.z}`);
  await ed((e) => (e.undo(), true));

  // the walls switch: pressed there, kept by the editor
  await win.locator(">>> .fp3d-mirror-bar .fp3d-seg button:nth-child(1)").click();
  await until("tall walls", () => inWin((v) => v.wallMode === "auto"), 5000);
  check("the walls switch works on both sides", await ed((e) => e._wall3d === "auto"));
  // the roof tool: the whole house there, no pane opened here
  await ed((e) => (e.setTool("roof"), true));
  await until("the whole house", () => inWin((v) => v.floorId === null && v.keepRoof), 5000);
  await sleep(1500);
  await settled();
  check("the roof tool opens no second 3D view in the editor", await ed((e) => !e._split));
  await shot(win, "10-roof");
  await ed((e) => (e.setTool("select"), true));

  // the window reloaded (F5): it pairs again
  await win.reload({ waitUntil: "load" });
  await win.waitForFunction(() => !!window.check);
  check("a reload gives the pane back meanwhile", await ed((e) => !e._mirror && e._split));
  await win.evaluate(() => void window.check.start().catch(() => undefined));
  await until("paired again", () => ed((e) => e._mirror && !e._split), 15000);
  await settled();
  check("a reloaded window pairs again", await inWin((v, m) => !!v?.building && !m._gone));

  // the window closed: the pane is back
  await win.close();
  await until("the pane after the window closed", () => ed((e) => !e._mirror && e._split && !!e.renderRoot.querySelector("fp3d-view3d")), 5000);
  check("closing the window gives the 3D pane back", await ed((e) => e._split));
  await sleep(1500);
  await shot(page, "11-editor-after-close");

  // the editor closed (another tab of the panel): the window says so and keeps the house
  [win] = await openWindow();
  await settled();
  await page.evaluate(() => {
    const p = document.querySelector("home-3d-panel");
    p.data.flush = p.data.realFlush;
    return window.check.tab(0);
  });
  await until("the window's note", () => inWin((v, m) => m._gone), 5000);
  const gone = await inWin((v, m) => ({ text: m.shadowRoot.querySelector("[role=status]").textContent.trim(), furnish: v.furnish, house: !!v.building }));
  check("closing the editor: a note, the house stays, nothing to drag", /editor is closed/.test(gone.text) && !gone.furnish && gone.house, gone);
  await shot(win, "12-editor-closed");
  await page.evaluate(async () => void (await window.check.editor()));
  check("the editor opened again has its 3D pane as remembered", await ed((e) => !e._mirror && e._split === (localStorage.getItem("home3d.editor3d") === "1")));

  // every button has a name
  const unnamed = await inWin((v, m) => [...m.shadowRoot.querySelectorAll("button")].filter((b) => !(b.getAttribute("aria-label") || b.textContent.trim())).length);
  check("every button of the window has a name", unnamed === 0);
  check("no errors in either page", problems.length === 0, problems.slice(0, 5));
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
