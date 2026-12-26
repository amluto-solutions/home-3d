// Tests options/_shared/track-actions.js against the live demo (the real panel and the fake Home Assistant).
// A small page (served from memory) embeds the demo with mountLive, as the site does, and runs each of the eight
// tracks in order, then in a rapid random order (the newest call must win and leave nothing of the others behind).
// Passes: the compact embed at desktop width, the editor build (?edit=1), and the compact embed at phone width with
// reduced motion. Each track must resolve true, change at least MIN_CHANGE of the view's pixels, and no frame may log
// a console error or a page error. Before/after JPEGs go to demo/_track-shots/.
// Run: node tools/test-tracks.mjs [compact|editor|phone|german ...]   (no argument: all four passes; german needs the
// demo's language files, written by tools/build-site.py)
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const require = createRequire("C:/git/home-3d/frontend/package.json");
const puppeteer = require("puppeteer-core");
const root = resolve(import.meta.dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".txt": "text/plain" };
const HARNESS = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,"><link rel="stylesheet" href="live-embed.css"><style>html,body{margin:0;height:100%;background:#0A1B31}#live{height:100vh}</style></head>
<body><div id="live"></div><script type="module">
import { mountLive } from "./live-embed.js";
import { runTrack, TRACKS, trackNote } from "./track-actions.js";
const src = new URLSearchParams(location.search).get("src");
window.live = mountLive(document.querySelector("#live"), src ? { src } : {});
window.runTrack = (name, options) => runTrack(name, window.live, options);
window.TRACKS = TRACKS;
window.trackNote = trackNote;
window.probe = () => new Promise((ok) => {
  const on = (e) => { if (e.source === window.live.frame.contentWindow && e.data?.home3d === "probe" && e.data.id === "test") { removeEventListener("message", on); ok(e.data); } };
  addEventListener("message", on);
  window.live.frame.contentWindow.postMessage({ home3d: "cmd", cmd: "probe", id: "test" }, "*");
  setTimeout(() => ok(null), 2000);
});
/** Share of pixels that differ clearly between two JPEG data URLs. */
window.diff = async (a, b) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [x, y] = await Promise.all([load(a), load(b)]);
  const w = 240, h = Math.round((240 * x.height) / x.width);
  const px = (img) => { const c = new OffscreenCanvas(w, h); const g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const p = px(x), q = px(y);
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 60) n++;
  return n / (w * h);
};
</script></body></html>`;

const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/options/_shared/__tracks.html") {
    res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" });
    return res.end(HARNESS);
  }
  if (p.endsWith("/")) p += "index.html";
  const f = resolve(join(root, p));
  if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream", "cache-control": "no-store" });
  res.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const shots = resolve(root, "demo/_track-shots");
mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PASSES = {
  compact: { width: 900, height: 560, src: null, reduce: false },
  editor: { width: 1200, height: 760, src: "../../demo/index.html?edit=1", reduce: false },
  phone: { width: 390, height: 700, src: null, reduce: true, mobile: true },
  // The demo in German (#709): the track actions name the panel's controls in English; the demo finds them in German.
  german: { width: 900, height: 560, src: "../../demo/index.html?edit=0&compact=1&lang=de", reduce: false },
};
const MIN_CHANGE = 0.02;
const wanted = process.argv.slice(2).filter((a) => PASSES[a]);
const passes = wanted.length ? wanted : Object.keys(PASSES);

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome Beta/Application/chrome.exe",
  headless: true,
  args: ["--no-first-run", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--hide-scrollbars"],
});
const failures = [];
const fail = (msg) => {
  failures.push(msg);
  console.log(`FAIL ${msg}`);
};

for (const name of passes) {
  const pass = PASSES[name];
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setCacheEnabled(false);
  await page.setViewport({ width: pass.width, height: pass.height, deviceScaleFactor: 1, isMobile: !!pass.mobile, hasTouch: !!pass.mobile });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: pass.reduce ? "reduce" : "no-preference" }]);
  const errors = [];
  page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
  page.on("response", (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url()}`));
  const url = `${origin}/options/_shared/__tracks.html${pass.src ? `?src=${encodeURIComponent(pass.src)}` : ""}`;
  await page.goto(url, { waitUntil: "load" });
  // the demo shares its history with the page around it: nothing in it may take the page away, or fill its Back button
  page.on("framenavigated", (f) => f === page.mainFrame() && fail(`${name}: the page around the demo went to ${f.url()}`));
  const historyLength = await page.evaluate(() => history.length);
  // the demo is ready when it answers a probe
  let ready = null;
  for (let i = 0; i < 60 && !ready; i++) {
    await sleep(500);
    ready = await page.evaluate(() => window.probe?.());
  }
  if (!ready) {
    fail(`${name}: the demo did not start`);
    await ctx.close();
    continue;
  }
  await sleep(2500);
  const shot = async () => `data:image/jpeg;base64,${await page.screenshot({ type: "jpeg", quality: 55, encoding: "base64" })}`;
  const save = (file, dataUrl) => writeFileSync(join(shots, file), Buffer.from(dataUrl.split(",")[1], "base64"));
  const tracks = await page.evaluate(() => window.TRACKS);
  const reducedMotion = pass.reduce;

  // 1. each track in order: true, and the view changed
  console.log(`== ${name} (${pass.width}x${pass.height}${pass.reduce ? ", reduced motion" : ""}): in order`);
  let before = await shot();
  for (const track of tracks) {
    const t0 = Date.now();
    const ok = await page.evaluate((n, r) => window.runTrack(n, { reducedMotion: r }), track, reducedMotion);
    await sleep(700);
    const after = await shot();
    const change = await page.evaluate((a, b) => window.diff(a, b), before, after);
    const state = await page.evaluate(() => window.probe());
    save(`${name}-${track}-before.jpg`, before);
    save(`${name}-${track}-after.jpg`, after);
    console.log(`  ${track.padEnd(8)} ok=${ok} change=${(change * 100).toFixed(1)}% ${Date.now() - t0} ms  ${JSON.stringify({ floor: state?.floor, room: state?.room, plan2d: state?.plan2d, tt: state?.timeTravel, wall: state?.cameraWall, through: state?.through, walk: state?.walk, page: state?.page, more: state?.more, line: state?.line, editor: state?.editor, library: state?.library, flows: state?.flows, cheap: state?.cheapRate, solar: state?.solarCard, heat: state?.heat, alerts: state?.alerts?.length, lightsOn: state?.lightsOn, answer: state?.answer })}`);
    if (ok !== true) fail(`${name}/${track}: runTrack resolved ${ok}`);
    if (!(change >= MIN_CHANGE)) fail(`${name}/${track}: the view changed only ${(change * 100).toFixed(1)}%`);
    if (state?.more) fail(`${name}/${track}: "More" is open over the view`);
    // the line at the foot (the button More on a phone) stands under the house, but not in a walk, the time travel or the editor
    if (!!state?.line === !!(state?.walk || state?.timeTravel || state?.editor) && !(pass.mobile && state?.timeTravel)) fail(`${name}/${track}: the line at the foot is ${JSON.stringify(state?.line)}`);
    before = after;
  }

  // 2. a rapid random order, twice: only the newest call may resolve true, and only its own effects remain
  for (let round = 1; round <= 2; round++) {
    const order = [...tracks];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    console.log(`== ${name}: rapid round ${round}: ${order.join(", ")}`);
    // each run's result, and whether a newer call came while it was still running (then it must not resolve true)
    const runs = await page.evaluate(async (list, r) => {
      const out = list.map(() => ({ called: 0, done: 0, ok: null }));
      const all = [];
      for (let i = 0; i < list.length; i++) {
        out[i].called = performance.now();
        all.push(window.runTrack(list[i], { reducedMotion: r }).then((ok) => Object.assign(out[i], { ok, done: performance.now() })));
        await new Promise((ok) => setTimeout(ok, 120 + Math.random() * 250));
      }
      await Promise.all(all);
      return out.map((x, i) => ({ ok: x.ok, overtaken: i < out.length - 1 && out[i + 1].called < x.done }));
    }, order, reducedMotion);
    const results = runs.map((x) => x.ok);
    const last = order[order.length - 1];
    await sleep(700);
    const state = await page.evaluate(() => window.probe());
    save(`${name}-rapid${round}-${last}.jpg`, await shot());
    console.log(`  results ${JSON.stringify(results)} last=${last} ${JSON.stringify({ floor: state?.floor, tt: state?.timeTravel, wall: state?.cameraWall, through: state?.through, walk: state?.walk, plan2d: state?.plan2d, editor: state?.editor, leak: state?.leak })}`);
    if (results[results.length - 1] !== true) fail(`${name}/rapid${round}: the last track (${last}) resolved ${results[results.length - 1]}`);
    if (runs.some((x) => x.overtaken && x.ok === true)) fail(`${name}/rapid${round}: an overtaken track still resolved true`);
    // nothing of the overtaken tracks may stay: each of these belongs to one track only
    const own = { time: state?.timeTravel, draw: state?.plan2d || (pass.src && state?.editor && !state?.library), furnish: state?.walk || state?.library };
    for (const [track, on] of Object.entries(own)) if (on && track !== last) fail(`${name}/rapid${round}: ${track} is still showing after ${last}`);
    if (state?.leak === "on" && last !== "sense") fail(`${name}/rapid${round}: the leak is still wet after ${last}`);
  }

  // 3. the visitor's own steps: a floor, a room in it, then the whole house at once; and the buttons the page may press
  const click = (label, options = {}) => page.evaluate((m) => new Promise((ok) => {
    const win = window.live.frame.contentWindow;
    const on = (e) => { if (e.source === win && e.data?.home3d === "clicked" && e.data.id === "own") { removeEventListener("message", on); ok(e.data.ok); } };
    addEventListener("message", on);
    win.postMessage({ home3d: "cmd", cmd: "click", id: "own", ...m }, "*");
    setTimeout(() => ok(null), 4000);
  }), { label, ...options });
  const scenario = (scenarioName, data = {}) => page.evaluate((m) => new Promise((ok) => {
    const win = window.live.frame.contentWindow;
    const on = (e) => { if (e.source === win && e.data?.home3d === "scenario" && e.data.id === "own") { removeEventListener("message", on); ok(e.data.ok); } };
    addEventListener("message", on);
    win.postMessage({ home3d: "cmd", cmd: "scenario", id: "own", ...m }, "*");
    setTimeout(() => ok(false), 6000);
  }), { name: scenarioName, ...data });
  const until = async (test, ms = 6000) => {
    let p = null;
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (test((p = (await page.evaluate(() => window.probe())) ?? {}))) return null;
    return JSON.stringify(p);
  };
  const covered = async () => {
    const inDemo = page.frames().find((f) => f.url().includes("/demo/index.html"));
    const at = await page.evaluate(() => {
      const b = document.querySelector(".live-fs");
      const f = document.querySelector(".live-frame").getBoundingClientRect();
      const r = b.querySelector(".live-fs-face").getBoundingClientRect();
      const k = f.width / document.querySelector(".live-frame").clientWidth;
      return getComputedStyle(b).visibility === "hidden" ? null : [r.left, r.top, r.right, r.bottom].map((v, i) => (v - (i % 2 ? f.top : f.left)) / k);
    });
    return at && inDemo.evaluate(([l, t, r, b]) => {
      const deep = (root, out = []) => { for (const el of root.querySelectorAll("*")) { if (el.matches("button, input, a, select")) out.push(el); if (el.shadowRoot) deep(el.shadowRoot, out); } return out; };
      const hit = deep(document).find((el) => {
        const q = el.getBoundingClientRect();
        return q.width && q.left < r && q.right > l && q.top < b && q.bottom > t && !el.closest(".fp3d-marker, .fp3d-holo, .fp3d-sr-rooms:not(:focus-within), [hidden]") && el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true });
      });
      return hit ? (hit.getAttribute("aria-label") || hit.textContent).trim().slice(0, 60) : null;
    }, at);
  };
  if (!pass.src?.includes("edit=1")) {
    const STEPS = [
      ["Whole house", (p) => p.floor === "Whole house"],
      ["Ground floor", (p) => p.floor === "Ground floor"],
      ["Lounge", (p) => p.room === "lounge"],
      ["Whole house", (p) => p.floor === "Whole house" && !p.room],
      ["2D", (p) => p.plan2d],
      ["3D", (p) => !p.plan2d],
      ["Time travel", (p) => p.timeTravel],
      ["Time travel", (p) => !p.timeTravel],
      ["Cameras", (p) => p.cameraWall],
      ["Cameras", (p) => !p.cameraWall],
      ["Walk", (p) => p.walk],
      ["✕ Exit walk", (p) => !p.walk],
    ];
    console.log(`== ${name}: the panel's own steps`);
    await scenario("reset");
    for (const [label, test] of STEPS) {
      const pressed = await click(label);
      const left = pressed ? await until(test) : "not pressed";
      if (left) fail(`${name}/step ${label}: ${left}`);
      // the Fullscreen button never lies on a control of the panel
      await sleep(400);
      const over = await covered();
      if (over) fail(`${name}/step ${label}: the Fullscreen button covers "${over}"`);
      // an open room has its close button in that corner: the button moves, it does not go away
      if (label === "Lounge" && (await page.evaluate(() => getComputedStyle(document.querySelector(".live-fs")).visibility === "hidden"))) fail(`${name}/step ${label}: no Fullscreen button beside the open room`);
      await sleep(400);
    }
    // what a visitor opens from More and its two pages, Views and Change the house, with a finger or the mouse: the next
    // track (a reset) must find its way back
    const inDemo = page.frames().find((f) => f.url().includes("/demo/index.html"));
    const press = (selector) => inDemo.evaluate(async (sel) => {
      const deep = (root, out = []) => { for (const el of root.querySelectorAll("*")) { if (el.matches(sel) && el.getBoundingClientRect().width) out.push(el); if (el.shadowRoot) deep(el.shadowRoot, out); } return out; };
      for (let i = 0; i < 60; i++) {
        const el = deep(document)[0];
        if (el) return el.click(), true;
        await new Promise((ok) => setTimeout(ok, 100));
      }
      return false;
    }, selector);
    /** The rows of the page of More that shows; with `n` also presses that one. */
    const rows = (n = -1) => inDemo.evaluate((at) => {
      const more = (function find(root) { for (const el of root.querySelectorAll("*")) { if (el.localName === "fp3d-view-more") return el; const hit = el.shadowRoot && find(el.shadowRoot); if (hit) return hit; } })(document);
      const all = [...(more?.shadowRoot.querySelectorAll("button.row") ?? [])];
      const names = all.map((el) => el.querySelector("span").textContent.trim());
      all[at]?.click();
      return names;
    }, n);
    /** More, or one of the pages behind it (the number of its row), is open. */
    const openMore = async (under = -1) => {
      if (!(await press(".line .more, .tab[data-id=more]"))) return false;
      await until((p) => p.more);
      await sleep(500);
      if (under >= 0) {
        await rows(under);
        await sleep(500);
      }
      return true;
    };
    if (!(await openMore())) fail(`${name}: More did not open`);
    const first = await rows();
    save(`${name}-more.jpg`, await shot());
    if (!(await scenario("reset")) || (await until((p) => !p.more))) fail(`${name}: a reset left More open`);
    // its page Views (3D or 2D, the walk, time travel, what shows) is the row with the layers: the second or third
    const views = first.findIndex((n) => n === (pass.src?.includes("lang=de") ? "Ansichten" : "Views"));
    if (views < 0) fail(`${name}: no Views in More: ${first.join(", ")}`);
    await openMore(views);
    const second = await rows();
    await scenario("reset");
    console.log(`  in More: ${first.join(", ")}; in Views: ${second.join(", ")}`);
    if (second.length < 3) fail(`${name}: the page Views has ${second.length} rows`);
    for (const [under, list] of [[-1, first], [views, second]]) for (let i = 0; i < list.length; i++) {
      await openMore(under);
      const now = await rows(i);
      if (now[i] !== list[i]) { fail(`${name}: "${list[i]}" is not in More`); continue; }
      await sleep(2000);
      save(`${name}-more-${under < 0 ? "" : "views-"}${i}.jpg`, await shot());
      await scenario("reset");
      const left = await until((p) => p.page === "view" && p.line && !p.more && !p.timeTravel && !p.cameraWall && !p.walk && !p.covered && !p.plan2d && !p.room, 8000);
      if (left) fail(`${name}: after "${list[i]}" a reset did not bring the plain view back: ${left}`);
    }
  }

  // 4. back to the plain view: a reset leaves the whole house in 3D
  const plain = await scenario("reset", { lights: true });
  const end = await page.evaluate(() => window.probe());
  if (!plain || end?.floor !== "Whole house" || end?.timeTravel || end?.cameraWall || end?.plan2d || end?.room || end?.walk || end?.more) fail(`${name}: reset did not return to the whole house (${JSON.stringify(end)})`);

  const grown = (await page.evaluate(() => history.length)) - historyLength;
  if (grown) fail(`${name}: the demo added ${grown} entries to the page's history`);

  // the page must not scroll sideways at this width
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (sideways) fail(`${name}: the page scrolls sideways`);
  const real = errors.filter((e) => !/GL Driver Message|KHR_parallel_shader_compile/.test(e));
  for (const e of real) fail(`${name}: ${e}`);
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll track tests passed.");
process.exit(failures.length ? 1 : 0);
