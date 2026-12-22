// Visual review of Share (#717): the panel of the built bundles with the sample home and a fake Home Assistant, the
// Share dialog opened from the bar, its preview in each shape, and the files it hands over – the pictures and the video
// – caught in the page and written to the out dir. It also checks that the 3D view behind the dialog stands where it
// stood, after a file, a cancel and an error.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-share.mjs <out-dir> [--ways] [--phone] [--quick] [--style=cozy] [--map]
//     --ways   films with MediaRecorder too (MP4, then WebM) and shows the dialog of a browser that can not film
//     --phone  the phone's dialog (390 x 844, touch), light look
//     --quick  the dialog's pictures only, no video
//     --map    the plan gets a made-up neighbourhood
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");
const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const style = args.find((a) => a.startsWith("--style="))?.slice(8);
const outDir = args.find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-share.mjs <out-dir>");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.settings = { ...plan.settings, demo: false };
if (has("map")) {
  const block = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
  const buildings = [];
  for (let i = -4; i <= 4; i++) for (const n of [-34, 34]) buildings.push({ p: block(i * 17 - 5, n - 5, 10, 9), h: 6 + (Math.abs(i) % 3) });
  plan.settings.surroundings = { on: true, lat: 51.5, lon: -0.12, at: 1, radius: 100, x: 5, z: 4, buildings, ways: [{ k: "road", w: 6, p: [[-90, -20], [90, -20]] }], areas: [], trees: [[-20, 15], [25, 18]] };
}

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };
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
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, protocolTimeout: 600_000, args: ["--window-size=1400,900", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
const size = has("phone") ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1400, height: 900, deviceScaleFactor: 1 };
await page.setViewport(size);
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => ["error", "warn", "warning"].includes(m.type()) && console.log("console", m.type(), m.text().slice(0, 300)));
page.on("response", (r) => r.status() === 404 && console.log("404", r.url()));
await page.goto(`${base}/?copies=one`);
if (style || has("phone")) {
  await page.evaluate((s) => localStorage.setItem("home3d.theme", s), style ?? "day");
  await page.reload();
}
await page.waitForFunction(() => !!window.check, { timeout: 60000 });
await page.evaluate(() => window.check.start());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2500);
const shot = async (name) => {
  await page.screenshot({ path: join(outDir, `${name}.png`) });
  console.log("wrote", join(outDir, `${name}.png`));
};
await page.evaluate(() => {
  window.__files = [];
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download || !this.href.startsWith("blob:")) return click.call(this);
    window.__files.push({ name: this.download, blob: fetch(this.href).then((r) => r.blob()) });
  };
  window.__panel = () => document.querySelector("fake-ha-panel-custom home-3d-panel");
  window.__view = () => window.__panel().shadowRoot.querySelector("fp3d-view3d");
  window.__dlg = () => document.querySelector("fp3d-share-dialog");
  window.__camera = () => {
    const v = window.__view().viewer;
    const { target: t, radius, theta, phi } = v.getView();
    return JSON.stringify([t.x, t.y, t.z, radius, theta, phi, v.renderer.getPixelRatio(), v.floorId, v.building === undefined, v.onScreen].map((n) => (typeof n === "number" ? +n.toFixed(5) : n)));
  };
});

const phase = () => page.evaluate(() => window.__dlg()?._phase);
const until = async (want, ms = 300_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const p = await phase();
    if (p === want) return;
    if (p === "failed") throw new Error(await page.evaluate(() => window.__dlg()._msg?.text));
    await sleep(100);
  }
  throw new Error(`still ${await phase()}, not ${want}`);
};
const press = async (text) => {
  const ok = await page.evaluate((t) => {
    const b = [...window.__dlg().shadowRoot.querySelectorAll("button")].find((b) => b.textContent.trim() === t && !b.disabled);
    b?.click();
    return !!b;
  }, text);
  if (!ok) throw new Error(`no button “${text}”`);
  await sleep(150);
};
const tick = async (text) => {
  await page.evaluate((t) => [...window.__dlg().shadowRoot.querySelectorAll(".sh-check")].find((l) => l.textContent.includes(t)).querySelector("input").click(), text);
  await sleep(200);
};
const open = async () => {
  const t0 = Date.now();
  await page.evaluate((phone) => {
    const r = window.__panel().shadowRoot;
    if (phone) window.__panel().openShare();
    else r.querySelector(".fp3d-share-btn").click();
  }, has("phone"));
  while (!(await page.evaluate(() => !!window.__dlg()))) await sleep(50);
  await until("ready");
  console.log("ready after", Date.now() - t0, "ms");
  await sleep(500);
};
const keep = async (name) => {
  const f = await page.evaluate(async () => {
    const f = window.__files.pop();
    const blob = await f.blob;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { name: f.name, type: blob.type, data: btoa(s) };
  });
  const file = join(outDir, `${name}${extname(f.name)}`);
  const data = Buffer.from(f.data, "base64");
  writeFileSync(file, data);
  console.log("saved", file, f.name, f.type, (data.length / 1e6).toFixed(2), "MB");
};
const film = async (name) => {
  const t0 = Date.now();
  await press("Make the video");
  await sleep(1500);
  if (name === "video") await shot("dialog-making");
  await until("done");
  console.log("made in", ((Date.now() - t0) / 1000).toFixed(1), "s");
  await press("Download");
  await keep(name);
};

await shot("panel");
const before = await page.evaluate(() => window.__camera());
const same = async (when) => {
  await sleep(400);
  const now = await page.evaluate(() => window.__camera());
  console.log(now === before ? "camera unchanged" : `CAMERA MOVED ${before} -> ${now}`, when);
};
await open();
await shot("dialog");
console.log("left in the shared view:", await page.evaluate(() => JSON.stringify([...new Set(window.__dlg().plan().floors.flatMap((f) => f.furniture.map((x) => x.type)))].filter((t) => /leaf|bell|camera|parking|siren|safe/.test(t)))));
if (has("map")) {
  await tick("Show the surroundings");
  await until("ready");
  await sleep(800);
  await shot("dialog-map");
  await press("Download");
  await keep("picture-map");
  await tick("Show the surroundings");
  await until("ready");
}
for (const [label, name] of [["Landscape", "landscape"], ["Square", "square"], ["Portrait", "portrait"]]) {
  await press(label);
  await sleep(700);
  await shot(`dialog-${name}`);
  await press("Download");
  while (!(await page.evaluate(() => window.__files.length))) await sleep(100);
  await until("ready");
  await keep(`picture-${name}`);
}
if (!has("quick")) {
  await press("Landscape");
  await press("Video");
  await sleep(1500);
  await shot("dialog-video");
  // cancel half way
  await press("Make the video");
  await sleep(1200);
  await press("Cancel");
  await until("ready");
  console.log("cancelled:", await page.evaluate(() => window.__dlg()._msg?.text ?? "no message"));
  await film("video");
  await sleep(500);
  await shot("dialog-done");
  await press("Make another");
  await press("Portrait");
  await film("video-portrait");
  // an error on the way
  await press("Make another");
  await page.evaluate(() => {
    const d = window.__dlg();
    d._ways = [{ kind: "encoder", size: [720, 1280], codec: "avc1.nonsense", bitrate: 1 }];
  });
  await press("Make the video");
  await until("ready");
  console.log("error:", await page.evaluate(() => window.__dlg()._msg?.text));
  await shot("dialog-error");
}
await page.keyboard.press("Escape");
await sleep(300);
console.log("closed:", await page.evaluate(() => !window.__dlg()));
await same("after closing");

if (has("ways")) {
  await page.evaluate(() => {
    const enc = window.VideoEncoder;
    window.__enc = enc;
    window.VideoEncoder = undefined;
  });
  for (const only of ["mp4", "webm"]) {
    await page.evaluate((only) => {
      window.__sup ??= MediaRecorder.isTypeSupported.bind(MediaRecorder);
      MediaRecorder.isTypeSupported = (m) => m.includes(only) && window.__sup(m);
    }, only);
    await open();
    await press("Video");
    console.log("ways:", await page.evaluate(() => JSON.stringify(window.__dlg()._ways)));
    await film(`recorder-${only}`);
    await page.keyboard.press("Escape");
    await sleep(300);
  }
  await page.evaluate(() => (MediaRecorder.isTypeSupported = () => false));
  await open();
  await sleep(300);
  await shot("dialog-no-video");
  await page.keyboard.press("Escape");
  await same("after the other ways");
}
await browser.close();
server.close();
