// Visual review of "Import a plan …" (#615): the editor of the built bundles with a fake Home Assistant (the browser
// check's harness), the import dialog opened from the floor menu, sample files of each format read through it, and the
// plan after each way in. Screenshots of the dialog's start, a preview of each sample, an error, and the editor after
// "New floors" and "Add to this floor".
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-import.mjs <samples-dir> <out-dir> [--empty]
//
// <samples-dir> holds the files to read (e.g. made by a script of your own; none are in the repository). --empty starts
// from a home with one empty floor instead of the sample home. Writes <out-dir>/import-*.png and prints what each
// preview found. Exit code 1 on a page error.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");

const args = process.argv.slice(2);
const [samples, outDir] = args.filter((a) => !a.startsWith("--"));
if (!samples || !outDir) throw new Error("usage: render-import.mjs <samples-dir> <out-dir> [--empty]");
const empty = args.includes("--empty");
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
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/check/") ? [here, path.slice(7)] : path.startsWith("/sample/") ? [resolve(samples), path.slice(8)] : [null, ""];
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
if (empty) await shot("import-empty-home-start");

/** Opens the dialog from the floor menu (as a person would) and waits for its chunk. */
async function openFromMenu() {
  const ed = await editor();
  await ed.evaluate(async (ed) => {
    ed.shadowRoot.querySelector(".fp3d-seg-floor button").click();
    await ed.updateComplete;
    const item = [...ed.shadowRoot.querySelectorAll(".fp3d-menu-item")].find((b) => b.textContent.includes("Import a plan"));
    item.click();
    await ed.updateComplete;
    await customElements.whenDefined("fp3d-plan-import");
    await ed.updateComplete;
  });
}

/** Reads a sample in the open dialog; answers what the preview shows. */
async function read(name) {
  const ed = await editor();
  return ed.evaluate(async (ed, name) => {
    const dlg = ed.shadowRoot.querySelector("fp3d-plan-import");
    const bytes = new Uint8Array(await (await fetch(`/sample/${name}`)).arrayBuffer());
    await dlg.load(name, bytes);
    await dlg.updateComplete;
    return {
      error: dlg._error?.key ?? null,
      kind: dlg._read?.kind ?? null,
      summary: dlg.querySelector(".fp3d-pi-sum")?.textContent.replace(/\s+/g, " ").trim() ?? null,
      size: dlg.querySelector(".fp3d-pi-size")?.textContent.replace(/\s+/g, " ").trim() ?? null,
    };
  }, name);
}

async function choose(mode) {
  const ed = await editor();
  await ed.evaluate(async (ed, mode) => {
    const dlg = ed.shadowRoot.querySelector("fp3d-plan-import");
    dlg._mode = mode;
    await dlg.updateComplete;
  }, mode);
}

async function apply() {
  const ed = await editor();
  return ed.evaluate(async (ed) => {
    const dlg = ed.shadowRoot.querySelector("fp3d-plan-import");
    dlg.querySelector(".fp3d-pi-foot .fp3d-primary").click();
    await new Promise((r) => setTimeout(r, 50));
    await ed.updateComplete;
    return { notice: ed._notice, floors: ed._doc.floors.map((f) => `${f.name}: ${f.rooms.length} rooms`), open: !!ed.shadowRoot.querySelector("fp3d-plan-import") };
  });
}

await openFromMenu();
await shot("import-1-start");
const names = readdirSync(samples).filter((n) => !/\.(mts|mjs|png|svg)$/.test(n));
for (const name of names) {
  const r = await read(name);
  console.log(name, JSON.stringify(r));
  await shot(`import-preview-${name.replace(/\W+/g, "-")}`);
}
// the editor after "New floors" (Sweet Home 3D), then Undo, then "Add to this floor" (RoomPlan)
if (names.includes("semi.sh3d")) {
  await read("semi.sh3d");
  await choose("floor");
  console.log("new floors", JSON.stringify(await apply()));
  await shot("import-result-new-floors");
  const ed = await editor();
  console.log(
    "undo",
    await ed.evaluate(async (ed) => {
      ed.undo();
      await ed.updateComplete;
      return ed._doc.floors.map((f) => f.name);
    }),
  );
}
if (names.includes("roomplan-scan.json")) {
  await openFromMenu();
  await read("roomplan-scan.json");
  await choose("here");
  await shot("import-roomplan-here-chosen");
  console.log("here", JSON.stringify(await apply()));
  await shot("import-result-added-to-floor");
}
// a phone: the dialog fills the screen
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await sleep(400);
await openFromMenu().catch(async () => {
  const ed = await editor();
  await ed.evaluate(async (ed) => {
    ed.openImport();
    await ed.updateComplete;
    await customElements.whenDefined("fp3d-plan-import");
  });
});
if (names.includes("semi.sh3d")) await read("semi.sh3d");
await shot("import-phone-preview");
await (await editor()).evaluate(async (ed) => (ed.closeImport(), await ed.updateComplete));
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
// Settings > Backup: the section's entry opens the same dialog in the page
await page.evaluate(() => window.check.tab("settings"));
await sleep(800);
const opened = await page.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel._settingsAt = { section: "backup", id: null };
  panel.requestUpdate();
  await panel.updateComplete;
  const wait = async (f) => {
    for (let i = 0; i < 100; i++) {
      const v = f();
      if (v) return v;
      await new Promise((r) => setTimeout(r, 100));
    }
    return null;
  };
  const embed = await wait(() => panel.shadowRoot.querySelector("fp3d-settings-page")?.shadowRoot?.querySelector('fp3d-editor[topic="backup"], fp3d-editor'));
  if (!embed) return "no backup embed";
  const button = await wait(() => [...embed.shadowRoot.querySelectorAll("button")].find((b) => b.textContent.includes("Import a plan")));
  if (!button) return "no import button";
  button.scrollIntoView({ block: "center" });
  button.click();
  await customElements.whenDefined("fp3d-plan-import");
  await embed.updateComplete;
  const dlg = await wait(() => embed.shadowRoot.querySelector("fp3d-plan-import"));
  const bytes = new Uint8Array(await (await fetch("/sample/floorplanner-semi.json")).arrayBuffer());
  await dlg.load("floorplanner-semi.json", bytes);
  await dlg.updateComplete;
  return "ok";
});
console.log("settings", opened);
await shot("import-settings-backup");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
