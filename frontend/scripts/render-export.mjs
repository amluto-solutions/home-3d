// Visual review of Export (#634): the editor of the built bundles with the sample home and a fake Home Assistant, the
// 3D view beside the plan open, the Export dialog opened from the floor menu, then every download it offers: the plans
// as PDF and SVG (all floors), a PNG of the 3D view at 2x (and one with a transparent background), the house as GLB and
// STL. The downloads are caught in the page and written to the out dir; screenshots of the dialog (dark and light) and
// of the SVG's first sheet in the browser.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-export.mjs <out-dir> [--shaped]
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
const outDir = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!outDir) throw new Error("usage: render-export.mjs <out-dir>");
mkdirSync(outDir, { recursive: true });

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
plan.settings = { ...plan.settings, demo: false };
// --shaped: the windows get sloped tops, triangles and peaks (#663), to check them in the exported files
if (process.argv.includes("--shaped")) {
  const shapes = [["slope_left", 0.4], ["slope_right", 0], ["peak", 0.5]];
  plan.floors.flatMap((f) => f.openings).filter((o) => o.type === "window").forEach((o, i) => Object.assign(o, { leaves: 1, shape: shapes[i % 3][0], shape_low: shapes[i % 3][1] }));
}

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/plan.json") return send(200, JSON.stringify(plan), "application/json");
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/check/") ? [here, path.slice(7)] : path.startsWith("/out/") ? [resolve(outDir), path.slice(5)] : [null, ""];
  const file = root && resolve(root, rest);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1400,900", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
page.on("response", (r) => r.status() === 404 && console.log("404", r.url()));
await page.goto(`${base}/?copies=one`);
await page.waitForFunction(() => !!window.check, { timeout: 30000 });
await page.evaluate(() => window.check.start());
await page.evaluate(() => window.check.editor());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(300);
  await page.screenshot({ path: join(outDir, `${name}.png`) });
  console.log("wrote", join(outDir, `${name}.png`));
};

// downloads are caught: each anchor click with a blob URL is kept as bytes
await page.evaluate(() => {
  window.__downloads = [];
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && this.href.startsWith("blob:")) {
      const name = this.download;
      window.__downloads.push(
        fetch(this.href)
          .then((r) => r.arrayBuffer())
          .then((b) => ({ name, bytes: Array.from(new Uint8Array(b)) })),
      );
      return;
    }
    return click.call(this);
  };
});

// the 3D view beside the plan, then Export from the floor menu
const opened = await page.evaluate(async () => {
  const ed = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-editor");
  if (!ed._split) ed.toggleSplit();
  await ed.updateComplete;
  await new Promise((r) => setTimeout(r, 5000));
  ed.shadowRoot.querySelector(".fp3d-seg-floor button").click();
  await ed.updateComplete;
  const item = ed.shadowRoot.querySelector(".fp3d-menu-export");
  if (!item) return "no menu item";
  item.click();
  await customElements.whenDefined("fp3d-export-dialog");
  await new Promise((r) => setTimeout(r, 800));
  return document.querySelector("fp3d-export-dialog") ? "ok" : "no dialog";
});
console.log("dialog:", opened);
await shot("export-dialog");

const dlg = (fn, arg) => page.evaluate(`(async () => { const d = document.querySelector("fp3d-export-dialog"); const r = d.shadowRoot; ${fn} })()`, arg);
const press = (text) => dlg(`const b = [...r.querySelectorAll("button")].find((b) => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return "no " + ${JSON.stringify(text)}; b.click(); await d.updateComplete; await new Promise((r) => setTimeout(r, 400)); return r.querySelector(".ex-msg")?.textContent ?? "";`);

// plans of all floors: PDF and SVG
await dlg(`const s = r.querySelector(".ex-plan select"); s.value = "all"; s.dispatchEvent(new Event("change")); await d.updateComplete;`);
console.log("plan status:", await dlg(`return r.querySelector(".ex-plan [role=status]")?.textContent.trim();`));
console.log("pdf:", await press("Download PDF"));
console.log("svg:", await press("Download SVG"));
// the ground floor alone on A3 portrait at 1:50, as SVG
await dlg(`const s = r.querySelector(".ex-plan select"); s.value = s.options[1].value; s.dispatchEvent(new Event("change")); await d.updateComplete;`);
await press("A3");
await press("Portrait");
await press("1:50");
console.log("a3 status:", await dlg(`return r.querySelector(".ex-plan [role=status]")?.textContent.trim();`));
await shot("export-dialog-a3");
console.log("svg a3:", await press("Download SVG"));
// the 3D view: 2x, then transparent
console.log("png size:", await dlg(`return [...r.querySelectorAll(".ex-card .fp3d-sub")].map((p) => p.textContent.trim()).find((t) => t.endsWith("px"));`));
console.log("png:", await press("Download PNG"));
await dlg(`const c = [...r.querySelectorAll(".ex-check")].find((l) => l.textContent.includes("Transparent")).querySelector("input"); c.click(); await d.updateComplete;`);
console.log("png transparent:", await press("Download PNG"));
// the model
console.log("glb:", await press("Download GLB"));
console.log("stl:", await press("Download STL"));

const files = await page.evaluate(async () => Promise.all(window.__downloads));
const names = new Map();
for (const f of files) {
  let name = f.name;
  const n = (names.get(name) ?? 0) + 1;
  names.set(name, n);
  if (n > 1) name = name.replace(/(\.\w+)$/, `-${n}$1`);
  writeFileSync(join(outDir, name), Buffer.from(f.bytes));
  console.log("saved", join(outDir, name), f.bytes.length, "bytes");
}

// the light look
await page.evaluate(() => document.querySelector("fp3d-export-dialog").setAttribute("light", ""));
await shot("export-dialog-light");

// the SVGs shown alone in the browser
for (const f of files.filter((f) => f.name.endsWith(".svg"))) {
  const name = [...names.keys()].includes(f.name) ? f.name : f.name;
  await page.goto(`${base}/out/${encodeURIComponent(name)}`);
  await page.setViewport({ width: 1123, height: 794, deviceScaleFactor: 1.5 });
  await sleep(500);
  const out = join(outDir, `${name}.png`);
  await page.screenshot({ path: out, fullPage: true });
  console.log("wrote", out);
}
await browser.close();
server.close();
