// Visual review of own 3D models (#633): each model file is imported through the item editor as an admin does it (the
// file input, the upload, the size from the file, links to named parts, Save), then the saved items are placed in the
// sample home's lounge with their links on (a door open, a lamp lit, a fan turning) and shot in 3D in the neon and the
// realistic look, at the Tablet quality (the stand-in boxes) and in the 2D plan. The harness server stands in for Home
// Assistant: it checks an upload with the same reader the 3D view uses and keeps it in memory.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-models.mjs <models-dir> <out-dir>
//
//   options: --bundles <dir>  another build's bundles (before and after)  --looks neon,cozy,realistic,tablet
//            --zoom <style>   the zoom style, blended in on the close pictures
//            --night          the sun is down
//            --measure <n>    no pictures: places <n> models (the files in turn, each copy read on its own) and prints
//                             how long the first draw takes, a frame's time, the draw calls and the triangles at the
//                             Tablet and the normal quality, with --throttle <times> CPU throttling (4)
//
// Any .glb or .gltf in <models-dir> is imported; the files named in SETUP get their links. Real files used on 10 Dec
// 2026: Khronos glTF sample models (SheenChair, GlamVelvetSofa, ChairDamaskPurplegold, Lantern; CC0 / CC-BY 4.0).
//
// Writes <out-dir>/editor-<file>.png (and -own.png), models-<look>.png, models-tablet.png, models-2d.png.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(join(front, "package.json"));
const puppeteer = require("puppeteer-core");
const { parseModel } = await import(pathToFileURL(resolve(front, "src/models/gltf.ts")).href);
const opt = (name, fallback) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : fallback);
const bundles = resolve(opt("bundles", resolve(front, "../custom_components/home_3d/frontend")));
const copies = Number(opt("measure", "0"));
const looks = opt("looks", "neon,cozy,realistic,tablet").split(",");
const zoom = opt("zoom", "");
const night = process.argv.includes("--night");
const here = resolve(front, "scripts/browser-check");

const [modelsDir, outDir] = process.argv.slice(2);
if (!modelsDir || !outDir) throw new Error("usage: render-models.mjs <models-dir> <out-dir>");
mkdirSync(outDir, { recursive: true });
const files = readdirSync(modelsDir).filter((n) => /\.(glb|gltf)$/i.test(n)).sort();

/** What the review does with each file in the editor: units, up axis, links ([node, kind, bind]). */
const SETUP = {
  "oak_cabinet.glb": { links: [["Door", "open", {}]] },
  "floor_lamp.glb": { links: [["Shade", "glow", {}]] },
  "desk_fan.gltf": { links: [["Blades", "spin", { axis: "z" }]] },
  "side_table_zup_cm.glb": { up: "z", units: "cm" },
  "sofa.glb": {},
  // the file is 25.7 m tall (it comes in at 10 m, in proportion): an admin types the height, the rest follows
  "Lantern.glb": { height: 2.4 },
  "Lantern-draco.glb": { height: 2.4 },
  // a toy of 7 cm, shown as large as furniture
  "ToyCar.glb": { height: 0.6 },
};

const plan = JSON.parse(readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8"));
const stored = new Map();
const TYPES = { ".js": "text/javascript", ".json": "application/json" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/plan.json") return send(200, JSON.stringify(plan), "application/json");
  if (path === "/api/home_3d/models" && req.method === "POST") {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    if (body.length > 10 * 1024 * 1024) return send(413, JSON.stringify({ code: "too_large" }), "application/json");
    try {
      const m = parseModel(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
      const file = `${createHash("sha256").update(body).digest("hex").slice(0, 32)}.${body.subarray(0, 4).toString("latin1") === "glTF" ? "glb" : "gltf"}`;
      stored.set(file, body);
      return send(200, JSON.stringify({ file, bytes: body.length, triangles: m.triangles, heavy: m.triangles > 150000 }), "application/json");
    } catch (err) {
      return send(400, JSON.stringify({ code: err.code ?? "not_gltf", message: String(err.message) }), "application/json");
    }
  }
  if (path.startsWith("/api/home_3d/models/")) {
    const body = stored.get(path.slice(20));
    return body ? send(200, body, "model/gltf-binary") : send(404, "nf");
  }
  if (path === "/vendor/scoped-custom-element-registry.js") return send(200, readFileSync(resolve(front, "node_modules/@webcomponents/scoped-custom-element-registry/scoped-custom-element-registry.min.js")), "text/javascript");
  const [root, rest] = path.startsWith("/static/") ? [bundles, path.slice(8)] : path.startsWith("/old/") ? [bundles, path.slice(5)] : path.startsWith("/check/") ? [here, path.slice(7)] : [null, ""];
  const file = root && resolve(root, rest);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true, args: ["--window-size=1280,860", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", `--user-data-dir=${resolve(outDir, ".profile")}`] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

async function openPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => (errors.push(e.message), console.log("pageerror", e.message)));
  page.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 300)));
  page.on("response", (r) => r.status() >= 400 && console.log("http", r.status(), r.url().slice(0, 200)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one`);
  await page.waitForFunction(() => !!window.check, { timeout: 30000 });
  await page.evaluate(() => window.check.start());
  // the saved own items, as the backend would keep and list them
  await page.evaluate(() => {
    const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
    window.ownItems = [];
    const pack = () => ({ id: "household.custom", name: "Your own items", publisher: "household", custom: true, items: window.ownItems });
    const base = panel.hass.callWS;
    const callWS = async (msg) => {
      if (msg.type === "home_3d/items/save") {
        window.ownItems = [...window.ownItems.filter((i) => i.id !== msg.item.id), msg.item];
        return { item: msg.item };
      }
      if (msg.type === "home_3d/packs/list") return { packs: [pack()] };
      if (msg.type === "home_3d/packs/items" && msg.pack_id === "household.custom") return { pack_id: msg.pack_id, hash: "review", release: 1, items: window.ownItems };
      return base(msg);
    };
    panel.hass = { ...panel.hass, callWS };
  });
  return page;
}

// ------------------------------------------------------------------ 1: the item editor, as an admin uses it
const page = await openPage();
await page.evaluate(async () => {
  await window.check.tab(2);
  await new Promise((r) => setTimeout(r, 1500));
});
const deep = (sel) => `(() => { const walk = (root) => { const hit = root.querySelector(${JSON.stringify(sel)}); if (hit) return hit; for (const el of root.querySelectorAll("*")) if (el.shadowRoot) { const f = walk(el.shadowRoot); if (f) return f; } return null; }; return walk(document); })()`;
await page.waitForFunction(`!!${deep(".fp3d-pack-import")}`, { timeout: 150000 }).catch(() => undefined);
// the "Your own items" card may be folded: open it, then the editor
await page.evaluate(`(${deep(".fp3d-pack-import")})?.click()`);
await page.waitForFunction(() => document.querySelector("fp3d-item-editor")?.shadowRoot, { timeout: 150000 });
const editor = () => document.querySelector("fp3d-item-editor");

for (const name of files) {
  const setup = SETUP[name] ?? {};
  const input = await page.evaluateHandle(() => document.querySelector("fp3d-item-editor").shadowRoot.querySelector('input[type=file][accept*=".glb"]'));
  await input.asElement().uploadFile(resolve(modelsDir, name));
  await page.waitForFunction((n) => {
    const ed = document.querySelector("fp3d-item-editor");
    return ed._draft?.model?.name === n || /Could not use/.test(ed._note?.text ?? "");
  }, { timeout: 150000 }, name);
  const note = await page.evaluate(() => document.querySelector("fp3d-item-editor")._note?.text);
  if (note) {
    console.log(name, "refused:", note);
    continue;
  }
  await page.waitForFunction(() => !!document.querySelector("fp3d-item-editor")._model?.facts, { timeout: 150000 });
  // the editor's own controls: units, up axis, links
  await page.evaluate(
    async ({ setup }) => {
      const ed = document.querySelector("fp3d-item-editor");
      const root = ed.shadowRoot;
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const pick = async (label, value, scope = root) => {
        const field = [...scope.querySelectorAll("label.fp3d-field")].find((l) => l.textContent.trim().startsWith(label));
        const sel = field.querySelector("select");
        sel.value = value;
        sel.dispatchEvent(new Event("change"));
        await ed.updateComplete;
        await sleep(50);
      };
      if (setup.units) await pick("File units", setup.units);
      if (setup.up) await pick("Up axis", setup.up);
      if (setup.units || setup.up) {
        [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === "Use the file's size").click();
        await ed.updateComplete;
      }
      for (const [node, kind, bind] of setup.links ?? []) {
        [...root.querySelectorAll("button")].find((b) => b.textContent.includes("Add a live part")).click();
        await ed.updateComplete;
        const sets = root.querySelectorAll("fieldset.ie-link");
        const set = sets[sets.length - 1];
        await pick("Part of the model", node, set);
        const now = root.querySelectorAll("fieldset.ie-link");
        await pick("What it does", kind, now[now.length - 1]);
        if (bind.axis) await pick("Axis", bind.axis, root.querySelectorAll("fieldset.ie-link")[now.length - 1]);
      }
      if (setup.height) {
        console.log("imported size", JSON.stringify(ed._draft.size));
        const h = root.querySelectorAll(".ie-row3 input")[2];
        h.value = String(setup.height);
        h.dispatchEvent(new Event("change"));
        await ed.updateComplete;
      }
    },
    { setup },
  );
  const shoot = async (suffix) => {
    await sleep(600);
    await page.waitForFunction(() => {
      const ed = document.querySelector("fp3d-item-editor");
      return !ed.drawing && !!ed._picture;
    }, { timeout: 150000 });
    await sleep(300);
    await page.screenshot({ path: join(outDir, `editor-${name.replace(/\.\w+$/, "")}${suffix}.png`) });
  };
  await page.evaluate(() => (document.querySelector("fp3d-item-editor")._ownLook = false));
  if (!copies) {
    await shoot("");
    await page.evaluate(() => (document.querySelector("fp3d-item-editor")._ownLook = true));
    await shoot("-own");
  }
  await page.evaluate(() => [...document.querySelector("fp3d-item-editor").shadowRoot.querySelectorAll(".ie-actions button")].find((b) => b.textContent.trim() === "Save").click());
  await page.waitForFunction(() => !document.querySelector("fp3d-item-editor")._dirty, { timeout: 10000 });
  const saved = await page.evaluate(() => {
    const d = document.querySelector("fp3d-item-editor")._draft;
    return { id: d.id, size: d.size, model: d.model, links: d.parts.filter((p) => p.node).map((p) => [p.node, p.bind.kind, p.bind.slot]), slots: d.slots };
  });
  console.log(name, JSON.stringify(saved));
}
let items = await page.evaluate(() => window.ownItems);
await page.close();
if (copies) {
  // the files in turn, each copy under a name of its own, so each is fetched, read and kept on its own
  const twin = (file, i) => {
    const name = `${i.toString(16).padStart(2, "0")}${file.slice(2)}`;
    stored.set(name, stored.get(file));
    return name;
  };
  items = Array.from({ length: copies }, (_, i) => {
    const it = structuredClone(items[i % items.length]);
    it.id = `${it.id}_${i}`;
    const k = 0.7 / Math.max(...it.size);
    it.size = it.size.map((v) => +(v * k).toFixed(3));
    it.model.file = twin(it.model.file, i);
    if (it.model.light) it.model.light.file = twin(it.model.light.file, i);
    return it;
  });
}

// ------------------------------------------------------------------ 2: placed in the sample home's lounge
const ground = plan.floors[0];
const lounge = ground.rooms.find((r) => r.name === "Lounge");
const xs = lounge.points.map((p) => p[0]);
const zs = lounge.points.map((p) => p[1]);
const box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
const inside = (f) => f.x > box.x0 && f.x < box.x1 && f.z > box.z0 && f.z < box.z1;
ground.furniture = ground.furniture.filter((f) => !inside(f));
plan.floors = [ground];
plan.recipes = { ...(plan.recipes ?? {}) };
const states = {};
let x = box.x0 + 0.3;
// rows across the room, 40 cm apart, each as deep as its deepest item and 50 cm behind the last
let rowZ = box.z0 + 0.4;
let rowDepth = 0;
items.forEach((item, i) => {
  const [w, d, h] = item.size;
  if (x + w > box.x1 - 0.3 && x > box.x0 + 0.3) {
    rowZ += rowDepth + 0.5;
    rowDepth = 0;
    x = box.x0 + 0.3;
  }
  rowDepth = Math.max(rowDepth, d);
  const z = rowZ + d / 2;
  const type = `pack:household.custom:${item.id}`;
  plan.recipes[type] = { pack: "household.custom", item: item.id, release: 1, hash: "sha256:review", recipe: item };
  const binds = {};
  for (const s of item.slots ?? []) {
    const id = s.kind === "glow" ? `light.review_${s.id}` : s.kind === "fan" ? `fan.review_${s.id}` : `binary_sensor.review_${s.id}`;
    binds[s.id] = id;
    states[id] = s.kind === "glow" ? { state: "on", attributes: { brightness: 255, color_mode: "color_temp", color_temp_kelvin: 2700 } } : s.kind === "fan" ? { state: "on", attributes: { percentage: 100 } } : { state: "on", attributes: { device_class: "door" } };
  }
  ground.furniture.push({ id: `furniture_own${i}`, type, x: +(x + w / 2).toFixed(3), z: +z.toFixed(3), rotation: 0, w, d, h, variant: null, entity: null, power: null, name: null, show_name: true, ...(Object.keys(binds).length ? { binds } : {}) });
  x += w + 0.4;
});
const focus = { x: (box.x0 + box.x1) / 2, z: (box.z0 + box.z1) / 2 };
if (copies) {
  for (const quality of ["low", "medium"]) await measure(quality);
  await browser.close();
  server.close();
  process.exit(0);
}
const view = await openPage();
await view.evaluate(
  async ({ items }) => {
    window.ownItems = items;
  },
  { items },
);
// walls cut low, so the items show from above
await view.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  const v3 = panel.shadowRoot.querySelector("fp3d-view3d");
  v3.viewer.setWallMode?.("cut");
});
for (const look of looks) {
  await view.evaluate(
    async ({ look, states, focus, zoom, night }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const at = new Date().toISOString();
      const extra = { "sun.sun": { entity_id: "sun.sun", state: night ? "below_horizon" : "above_horizon", attributes: { elevation: night ? -20 : 35, azimuth: 160 }, last_changed: at, last_updated: at } };
      for (const [id, s] of Object.entries(states)) extra[id] = { entity_id: id, state: s.state, attributes: { friendly_name: id, ...s.attributes }, last_changed: at, last_updated: at };
      panel.hass = { ...panel.hass, states: { ...panel.hass.states, ...extra } };
      panel._theme = look === "tablet" ? "neon" : look;
      await panel.updateComplete;
      const v3 = panel.shadowRoot.querySelector("fp3d-view3d");
      v3.hass = panel.hass;
      if (look === "tablet") v3.quality = "low";
      if (zoom) v3.zoomStyle = zoom;
      await v3.updateComplete;
      await sleep(4000);
      const v = v3.viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(focus.x, 0.4, focus.z), radius: 7.5, theta: 0.1, phi: 0.62 }, 0);
      await sleep(1800);
      v.invalidate?.();
      await sleep(400);
    },
    { look, states, focus, zoom, night },
  );
  await view.screenshot({ path: join(outDir, `models-${look}.png`) });
  // each item close, from the front and a little above
  for (const f of ground.furniture.filter((f) => f.id.startsWith("furniture_own"))) {
    await view.evaluate(async (f) => {
      const v = document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-view3d").viewer;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(f.x, f.h / 2, f.z), radius: Math.max(f.w, f.h) * 1.6 + 0.8, theta: 0.45, phi: 1.1 }, 0);
      v.invalidate?.();
      await new Promise((r) => setTimeout(r, 900));
    }, f);
    await view.screenshot({ path: join(outDir, `models-${look}-${f.type.split(":").pop()}.png`) });
  }
  console.log("shot", look);
}
await view.evaluate(async () => {
  const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
  panel.setPlan2d(true);
  await panel.updateComplete;
});
await sleep(3500);
await view.screenshot({ path: join(outDir, "models-2d.png") });
console.log(errors.length ? `${errors.length} page errors` : "no page errors");
await browser.close();
server.close();

/** Opens the plan at a quality with the CPU throttled: the first draw with every model, then frames while the camera turns. */
async function measure(quality) {
  const p = await openPage();
  await (await p.createCDPSession()).send("Emulation.setCPUThrottlingRate", { rate: Number(opt("throttle", "4")) });
  const out = await p.evaluate(
    async ({ items, quality, focus }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const panel = document.querySelector("fake-ha-panel-custom home-3d-panel");
      const v3 = panel.shadowRoot.querySelector("fp3d-view3d");
      const v = v3.viewer;
      const long = [];
      new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push(e.duration))).observe({ entryTypes: ["longtask"] });
      const t0 = performance.now();
      window.ownItems = items;
      v3.quality = quality;
      await v3.updateComplete;
      const own = () => {
        let meshes = 0;
        v.scene.traverse((o) => (o.isMesh && o.userData.ownModel ? meshes++ : 0));
        return new Set([...(v.models.layer?.placed?.values() ?? [])].filter((x) => !x.standIn)).size || meshes;
      };
      // before #651 the Tablet quality only has boxes: nothing to wait for
      const want = quality === "low" && !items[0].model.light ? 0 : items.length;
      while (performance.now() - t0 < 60000 && own() < want) await sleep(20);
      const ready = performance.now() - t0;
      const T = v.controls.view.target.constructor;
      v.controls.flyTo({ target: new T(focus.x, 0.4, focus.z), radius: 7.5, theta: 0.1, phi: 0.62 }, 0);
      await sleep(1500);
      const r = v.renderer;
      const render = r.render;
      let calls = 0;
      let tris = 0;
      let ms = 0;
      r.render = function (...a) {
        const t = performance.now();
        render.apply(this, a);
        ms += performance.now() - t;
        calls += r.info.render.calls;
        tris += r.info.render.triangles;
      };
      const frames = [];
      let last = performance.now();
      for (let i = 0; i < 90; i++) {
        v.controls.flyTo({ target: new T(focus.x, 0.4, focus.z), radius: 7.5, theta: 0.1 + i * 0.01, phi: 0.62 }, 0);
        v.invalidate?.();
        await new Promise((ok) => requestAnimationFrame(ok));
        const now = performance.now();
        frames.push(now - last);
        last = now;
      }
      delete r.render;
      frames.sort((a, b) => a - b);
      return { quality, models: own(), ready_ms: Math.round(ready), longest_task_ms: Math.round(Math.max(0, ...long)), frame_ms_median: +frames[45].toFixed(1), frame_ms_p95: +frames[85].toFixed(1), render_ms: +(ms / 90).toFixed(2), calls: Math.round(calls / 90), triangles: Math.round(tris / 90) };
    },
    { items, quality, focus },
  );
  console.log(JSON.stringify(out));
  await p.close();
}
