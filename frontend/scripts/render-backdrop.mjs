// Visual review of the picture to trace (#711): the editor of the built bundles with a fake Home Assistant, used as a
// person does. A photo of a plan taken at an angle is dropped on the plan, its four corners are tapped and it is pulled
// straight; a plan squeezed in height is pasted over it, measured twice and corrected.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-backdrop.mjs <out-dir>
//
// Writes <out-dir>/backdrop-*.png. Exit code 1 on a page error or a picture that did not come out right.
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
const [outDir] = args.filter((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-backdrop.mjs <out-dir>");
const empty = true;
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
if (empty) {
  plan.floors = [{ id: "floor_empty", name: "Ground floor", elevation: 0, height: 2.5, cut_height: 1.15, rooms: [], openings: [], furniture: [], placements: [], background: null, outdoor: [], walls: [], ha_floor: null }];
  plan.settings.roof = { ...plan.settings.roof, type: "none", sections: [], solar: [] };
}

const TYPES = { ".js": "text/javascript", ".json": "application/json" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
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
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
let failed = false;
page.on("pageerror", (e) => ((failed = true), console.log("pageerror", e.message)));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
page.on("response", (r) => r.status() === 404 && console.log("404", r.url()));
await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
const editor = () => page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-editor"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(250);
  await page.screenshot({ path: join(outDir, `${name}.png`) });
  console.log("wrote", join(outDir, `${name}.png`));
};

// an empty home opens on the editor, so the harness's wait for the 3D view runs out: the editor is there anyway
await page.evaluate((empty) => window.check.start().catch((e) => (empty ? null : Promise.reject(e))), empty);
await page.evaluate(() => window.check.editor());


// The pictures, drawn here: a plan of 10 x 7.5 m on a sheet, as a photo at an angle on a desk and squeezed to 85 %.
await page.evaluate(() => {
  const sheet = document.createElement("canvas");
  sheet.width = 1000;
  sheet.height = 750;
  const g = sheet.getContext("2d");
  g.fillStyle = "#fbfaf6";
  g.fillRect(0, 0, 1000, 750);
  g.strokeStyle = g.fillStyle = "#1d2430";
  g.lineWidth = 12;
  for (const [x, y, w, h, name] of [[100, 75, 480, 360, "Living room"], [580, 75, 320, 360, "Kitchen"], [100, 435, 320, 240, "Bedroom"], [420, 435, 160, 240, "Hall"], [580, 435, 320, 240, "Bathroom"]]) {
    g.strokeRect(x, y, w, h);
    g.font = "28px Arial";
    g.textAlign = "center";
    g.fillText(name, x + w / 2, y + h / 2);
  }
  const src = g.getImageData(0, 0, 1000, 750);
  // where the sheet's corners are in the photo (1200 x 900)
  const q = (window.quad = [[290, 130], [960, 210], [1090, 790], [120, 700]]);
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const [dx1, dx2, sx, dy1, dy2, sy] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3, y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const den = dx1 * dy2 - dx2 * dy1;
  const [k, h] = [(sx * dy2 - dx2 * sy) / den, (dx1 * sy - sx * dy1) / den];
  const [a, b, d, e] = [x1 - x0 + k * x1, x3 - x0 + h * x3, y1 - y0 + k * y1, y3 - y0 + h * y3];
  const photo = document.createElement("canvas");
  photo.width = 1200;
  photo.height = 900;
  const p = photo.getContext("2d");
  p.fillStyle = "#7a5b41";
  p.fillRect(0, 0, 1200, 900);
  const out = p.getImageData(0, 0, 1200, 900);
  for (let y = 0; y < 900; y++)
    for (let x = 0; x < 1200; x++) {
      // the sheet's point under this pixel (the map from the square, turned round)
      const [A, B, C, D] = [a - k * x, b - h * x, d - k * y, e - h * y];
      const n = A * D - B * C;
      const s = ((x - x0) * D - B * (y - y0)) / n;
      const t = (A * (y - y0) - (x - x0) * C) / n;
      if (s < 0 || t < 0 || s >= 1 || t >= 1) continue;
      const from = (Math.floor(t * 750) * 1000 + Math.floor(s * 1000)) * 4;
      for (let c = 0; c < 3; c++) out.data[(y * 1200 + x) * 4 + c] = src.data[from + c] * (0.8 + 0.2 * s);
    }
  p.putImageData(out, 0, 0);
  const squeezed = document.createElement("canvas");
  squeezed.width = 1000;
  squeezed.height = 638;
  squeezed.getContext("2d").drawImage(sheet, 0, 0, 1000, 638);
  window.fileOf = (which) => new Promise((ok) => ({ photo, squeezed })[which].toBlob((blob) => ok(new File([blob], `${which}.png`, { type: "image/png" })), "image/png"));
});
const ed = await editor();
// the start cards of the empty home are not what these pictures are about
await ed.evaluate((ed) => ed.shadowRoot.append(Object.assign(document.createElement("style"), { textContent: ".fp3d-start, fp3d-map-start { display: none !important; }" })));
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failed = true;
};
const press = async (label) => {
  const found = await ed.evaluate(async (ed, label) => {
    const b = [...ed.shadowRoot.querySelectorAll("button")].find((x) => x.textContent.includes(label));
    b?.scrollIntoView({ block: "center" });
    b?.click();
    await ed.updateComplete;
    return !!b;
  }, label);
  check(found, `button "${label}"`);
  await sleep(150);
};
const background = () => ed.evaluate((ed) => ({ ...ed.floor.background, aspect: ed._images[ed.floor.background?.image_id]?.aspect }));
/** Taps a point of the picture (0..1 along its width and height) with the mouse. */
const tap = async (s, t) => {
  const [x, y] = await ed.evaluate((ed, s, t) => {
    const bg = ed.floor.background;
    const svg = ed.shadowRoot.querySelector("svg.fp3d-plan").getBoundingClientRect();
    const p = ed.toScreen([bg.x + s * bg.width, bg.z + t * bg.width * ed._images[bg.image_id].aspect]);
    return [svg.left + p[0], svg.top + p[1]];
  }, s, t);
  await page.mouse.click(x, y);
  await sleep(80);
};

await ed.evaluate(async (ed) => {
  const dt = new DataTransfer();
  dt.items.add(await window.fileOf("photo"));
  ed.shadowRoot.querySelector("svg.fp3d-plan").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, composed: true, cancelable: true }));
});
await sleep(1200);
let bg = await background();
check(bg.image_id && Math.abs(bg.aspect - 0.75) < 0.01, "a dropped photo is the floor's picture");
await ed.evaluate((ed) => (ed.updateFloor({ background: { ...ed.floor.background, opacity: 0.9 } }), ed.updateComplete));
await shot("backdrop-1-dropped");
await press("Straighten a photo");
for (const [x, y] of [[1090, 790], [290, 130], [120, 700], [960, 210]]) await tap(x / 1200, y / 900);
await shot("backdrop-2-corners");
await press("Straighten the photo");
await sleep(1500);
const flat = await background();
check(flat.image_id !== bg.image_id && Math.abs(flat.aspect - 0.75) < 0.1, `the sheet is pulled straight (${flat.aspect?.toFixed(3)}, the sheet 0.750)`);
await shot("backdrop-3-straight");

// a second picture, pasted: asked first, as there is one already
await ed.evaluate(async (ed) => {
  const dt = new DataTransfer();
  dt.items.add(await window.fileOf("squeezed"));
  document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, composed: true, cancelable: true }));
});
await sleep(400);
await shot("backdrop-4-asked");
check((await background()).image_id === flat.image_id, "nothing is replaced before the answer");
await page.keyboard.press("Tab");
const answered = await page.evaluate(() => {
  const all = (root) => [...root.querySelectorAll("*")].flatMap((x) => [x, ...(x.shadowRoot ? all(x.shadowRoot) : [])]);
  const b = all(document).find((x) => x.tagName === "BUTTON" && x.textContent.trim() === "Replace");
  b?.click();
  return !!b;
});
check(answered, "the question has Replace");
await sleep(1200);
bg = await background();
check(Math.abs(bg.aspect - 0.638) < 0.01, "the pasted picture is there");
await ed.evaluate((ed) => (ed.updateFloor({ background: { ...ed.floor.background, opacity: 0.9 } }), ed.updateComplete));
const measure = async (from, to, metres, button) => {
  await press(button);
  await tap(...from);
  await tap(...to);
  await ed.evaluate((ed, m) => ed.applyBgRuler(m), metres);
  await sleep(200);
};
await measure([0.1, 0.1], [0.9, 0.1], 8, "Scale with a ruler");
await shot("backdrop-5-second-stretch");
await measure([0.1, 0.1], [0.1, 0.9], 6, "Measure a second stretch");
await shot("backdrop-6-stretched");
await press("Correct the picture");
await sleep(1200);
const right = await background();
check(Math.abs(right.aspect - 0.75) < 0.01 && Math.abs(right.width - 10) < 0.1, `corrected: ${right.width} m wide, ${right.aspect?.toFixed(3)} (10 m, 0.750)`);
await shot("backdrop-7-corrected");
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await shot("backdrop-8-phone");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
