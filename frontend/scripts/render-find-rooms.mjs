// Visual review of "Find the rooms" (#716): the editor of the built bundles with a fake Home Assistant and the worker,
// used as a person does. A plan is dropped on an empty floor, its rooms are found, one is left out, the rest is added
// and undone; the page is asked every few milliseconds whether it still answers. Then a picture without a plan, a floor
// that has a room, and a phone.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-find-rooms.mjs <out-dir>
//
// Writes <out-dir>/rooms-*.png. Exit code 1 on a page error or a step that did not come out right.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { drawing, drawInPage, PLANS } from "./room-plans.mjs";

const front = fileURLToPath(new URL("..", import.meta.url));
const puppeteer = createRequire(join(front, "package.json"))("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");
const [outDir] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-find-rooms.mjs <out-dir>");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.floors = [{ id: "floor_empty", name: "Ground floor", elevation: 0, height: 2.5, cut_height: 1.15, rooms: [], openings: [], furniture: [], placements: [], background: null, outdoor: [], walls: [], ha_floor: null }];
plan.settings.roof = { ...plan.settings.roof, type: "none", sections: [], solar: [] };

const TYPES = { ".js": "text/javascript", ".json": "application/json" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/plan.json") return send(200, JSON.stringify(plan), "application/json");
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/check/") ? [here, path.slice(7)] : [null, ""];
  const file = root && resolve(root, rest);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--ignore-gpu-blocklist"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failed = true;
};

// the plans drawn before the page of the app is there
const drawer = await browser.newPage();
const pictures = {};
for (const id of ["solid", "leaning", "furniture"]) {
  const d = drawing(PLANS.find((p) => p.id === id));
  pictures[id] = await drawer.evaluate(`(async () => { const { canvas, map } = await (${drawInPage})(${JSON.stringify(d)}); return { url: canvas.toDataURL("image/png"), metres: canvas.width / map.scale }; })()`);
}
await drawer.close();

async function open(phone) {
  const page = await browser.newPage();
  await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 860, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => ((failed = true), console.log("pageerror", e.message)));
  page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
  page.on("response", (r) => r.status() === 404 && console.log("404", r.url()));
  await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
  await page.waitForFunction(() => !!window.check, { timeout: 30000 });
  // an empty home opens on the editor, so the harness's wait for the 3D view runs out: the editor is there anyway
  await page.evaluate(() => window.check.start().catch(() => null));
  await page.evaluate(() => window.check.editor());
  const ed = await page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-editor"));
  const shot = async (name) => {
    await sleep(250);
    await page.screenshot({ path: join(outDir, `rooms-${name}.png`) });
  };
  const press = async (label) => {
    const found = await ed.evaluate(async (ed, label) => {
      const b = [...ed.shadowRoot.querySelectorAll("button")].find((x) => x.textContent.trim().startsWith(label));
      b?.scrollIntoView({ block: "center" });
      b?.click();
      await ed.updateComplete;
      return !!b;
    }, label);
    check(found, `button "${label}"`);
  };
  /** Drops a picture on the plan and gives it its width. */
  const drop = async (url, metres) => {
    await ed.evaluate(async (ed, url) => {
      ed.updateFloor({ background: null });
      const blob = await (await fetch(url)).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "plan.png", { type: "image/png" }));
      ed.shadowRoot.querySelector("svg.fp3d-plan").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, composed: true, cancelable: true }));
    }, url);
    await page.waitForFunction((ed) => !!ed.floor.background, {}, ed);
    await sleep(300);
    if (metres) await ed.evaluate((ed, w) => (ed.updateFloor({ background: { ...ed.floor.background, width: w } }), ed.fit(), ed.updateComplete), metres);
  };
  const wait = (at) => page.waitForFunction((ed, at) => ed._find?.stage.at === at, { timeout: 60000 }, ed, at);
  return { page, ed, shot, press, drop, wait, rooms: () => ed.evaluate((ed) => ed.floor.rooms.length) };
}

const a = await open(false);
await a.drop(pictures.solid.url, 0);
await a.press("Find the rooms");
await sleep(500);
await a.shot("1-no-scale");
await a.drop(pictures.solid.url, pictures.solid.metres);
// how long the page is away while the worker reads
await a.page.evaluate(() => {
  let last = performance.now();
  window.away = 0;
  window.ticks = setInterval(() => {
    const now = performance.now();
    window.away = Math.max(window.away, now - last - 5);
    last = now;
  }, 5);
});
const began = Date.now();
await a.press("Find the rooms");
await a.wait("busy");
await sleep(600);
await a.shot("2-busy");
await a.wait("found");
const away = await a.page.evaluate(() => (clearInterval(window.ticks), window.away));
console.log(`found after ${Date.now() - began} ms (a picture taken in between); the page was never away for more than ${Math.round(away)} ms`);
await a.shot("3-found");
const n = await a.ed.evaluate((ed) => ed._find.result.rooms.length);
check(n === 8, `${n} rooms proposed (8)`);
check((await a.rooms()) === 0, "nothing in the plan yet");
// a tap on the third room leaves it out
const at = await a.ed.evaluate((ed) => {
  const svg = ed.shadowRoot.querySelector("svg.fp3d-plan").getBoundingClientRect();
  const r = ed._find.shown()[2];
  const c = ed.toScreen([(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2]);
  return [svg.left + c[0], svg.top + c[1]];
});
await a.page.mouse.click(...at);
await a.shot("4-one-left-out");
await a.press("Add rooms: 7");
await sleep(400);
check((await a.rooms()) === 7, "seven rooms added");
await a.shot("5-added");
// a floor with rooms: the eighth is proposed alone
await a.press("Find the rooms");
await a.wait("found");
await a.shot("6-the-missing-one");
check((await a.ed.evaluate((ed) => ed._find.result.rooms.length)) === 1, "only the missing room is proposed");
await a.press("Cancel");
await a.ed.evaluate((ed) => ed.undo());
check((await a.rooms()) === 0, "one Undo takes them all back");
// a scan that leans
await a.drop(pictures.leaning.url, pictures.leaning.metres);
await a.press("Find the rooms");
await a.wait("found");
await a.shot("7-leaning");
await a.press("Add rooms");
await sleep(300);
await a.shot("8-leaning-added");
await a.ed.evaluate((ed) => ed.undo());
// a picture with no plan in it
await a.drop(await a.page.evaluate(() => {
  const c = Object.assign(document.createElement("canvas"), { width: 800, height: 600 });
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 800, 600);
  g.fillStyle = "#345";
  g.font = "60px sans-serif";
  g.fillText("Not a plan", 200, 300);
  return c.toDataURL();
}), 9);
await a.press("Find the rooms");
await a.wait("problem");
await a.shot("9-nothing");
await a.page.close();

const b = await open(true);
await b.drop(pictures.furniture.url, pictures.furniture.metres);
await b.shot("10-phone");
const opened = await b.ed.evaluate(async (ed) => {
  ed._bgOpen = true;
  ed._sideOpen = true;
  ed.showSheet?.("half");
  await ed.updateComplete;
  return !!ed.shadowRoot.querySelector(".fp3d-sheet");
});
console.log("sheet", opened);
await b.press("Find the rooms");
await b.wait("found");
await b.shot("11-phone-found");
await b.press("Add rooms");
await sleep(400);
await b.shot("12-phone-added");
check((await b.rooms()) === 9, "nine rooms on the phone");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
