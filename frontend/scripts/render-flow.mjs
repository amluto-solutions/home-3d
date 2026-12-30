// The power flow in pictures (#871): the real panel on the demo's fake Home Assistant and the scene of the live demo, with
// a made-up day of power readings. Not part of any test run.
//   node tools/demo-scene.mjs && node frontend/scripts/render-flow.mjs <out> <case,...> <size,...> <style,...> [step] [prefix]
// The flow is off when the page loads and is opened by a tap on the power figure, as people do it (FLOW_ON: it was left on).
// Cases: samplenoon samplemorning sampleevening (the Sample Home with its own energy); noon evening night car nometer nosensor; boardsnoon boardsevening boardsnight (a second consumer unit in the
// garage); atticnoon atticevening atticnight (the main unit in the hall's WC, the other beside the garage door, inverter
// and batteries up under the garage roof, the sun's cable laid by hand); unset (a second unit nobody has set up).
// Sizes: fold (344) phone (390) tablet (720) open (884) laptop (1280) desk (1440). Steps: see STEPS; a list of them runs on one page.
// FLOW_FRONT: another build's bundles (the picture before).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flowCase } from "./flow-cases.mjs";

const front = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(front, "..");
const bundles = process.env.FLOW_FRONT ?? join(root, "custom_components/home_3d/frontend");
const puppeteer = createRequire(`${front}/package.json`)("puppeteer-core");
const [out = "flow-out", cases = "noon", sizes = "phone", styles = "neon", steps = "view", prefix = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

export const SIZES = {
  fold: { width: 344, height: 882, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { width: 720, height: 900, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
  laptop: { width: 1280, height: 800, deviceScaleFactor: 1 },
  open: { width: 884, height: 1104, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
  desk: { width: 1440, height: 900, deviceScaleFactor: 1 },
};
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  const name = /flow=(\w+)/.exec(req.headers.cookie ?? "")?.[1] ?? "noon";
  if (path === "/scene.json") return send(200, JSON.stringify(flowCase(name, JSON.parse(readFileSync(join(root, "demo/scene.json"), "utf8")), root).plan), TYPES[".json"]);
  if (path === "/demo.js") return send(200, readFileSync(join(front, "scripts/flow-page.js"), "utf8"), TYPES[".js"]);
  if (path === "/fake-hass.js")
    // the readings of the case stand still, so every picture of it says the same
    return send(200, readFileSync(join(root, "demo/fake-hass.js"), "utf8").replace("const initial =", `for (const [id, w] of Object.entries(${JSON.stringify(flowCase(name, JSON.parse(readFileSync(join(root, "demo/scene.json"), "utf8")), root).states)})) states[id] = { ...stateFor(id, 0), ...(typeof w === "object" ? w : { state: String(w) }) };\n  const initial =`).replace("const jitter = setInterval(() => {", "const jitter = setInterval(() => { return;").replace("...sources(states, dark)", "").replace("stats: {},", "stats: Object.fromEntries((msg.statistic_ids ?? []).filter((id) => states[id]).map((id) => [id, { start: msg.start_time, step: 300, mean: Array(Math.ceil((end - start) / 300e3)).fill(+states[id].state / (/_power$/.test(id) ? 2 : 1)) }])),"), TYPES[".js"]);
  if (/^\/i18n\//.test(path)) return send(200, JSON.stringify({ ...(/^\/i18n\/(?!en)([\w-]+)/.test(path) ? { lang: path.slice(6).replace(".json", ""), pack: path.slice(6).replace(".json", "") } : { lang: "en-GB", pack: null }), loading: "", failed: "failed" }), TYPES[".json"]);
  // a language of the app: from its pack
  const lang = /^\/lang\/([\w-]+)\.json$/.exec(path)?.[1];
  const pack = lang && [`custom_components/home_3d/bundled_languages/amluto.lang-${lang}/strings.json`, `packs/amluto.lang-${lang}/strings.json`].map((f) => join(root, f)).find((f) => existsSync(f));
  if (pack) return send(200, readFileSync(pack), TYPES[".json"]);
  const file = path === "/" ? join(root, "demo/index.html") : path.startsWith("/static/") ? join(bundles, path.slice(8)) : join(root, "demo", path);
  if (!existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.HOME3D_BROWSER ?? "C:/Program Files/Google/Chrome Beta/Application/chrome.exe",
  headless: true,
  protocolTimeout: 600000,
  args: ["--no-first-run", "--ignore-gpu-blocklist", "--hide-scrollbars"],
});
const V = `const P = document.querySelector("home-3d-panel"); const v = P.view3d(); const b = P.data.building; const wait = (ms) => new Promise((r) => setTimeout(r, ms));`;
/** What is done before the picture. */
const STEPS = {
  view: ``,
  floor: `P._floorId = b.floors[0].id; await wait(2500);`,
  room: `P._floorId = b.floors[0].id; P._roomId = b.floors[0].rooms.find((r) => /kitchen/i.test(r.name)).id; await wait(3500);`,
  upstairs: `P._roomId = null; P._floorId = b.floors[1].id; await wait(2500);`,
  sheet: `v.barDo("energy", null); await wait(1500); v._energySheet = true; await wait(1500);`,
  board: `v.renderRoot.querySelector("h3d-flow-layer").renderRoot.querySelector(".end[aria-label^='Garage board'], .end[aria-label*='onsumer']")?.click(); await wait(900);`,
  off: `P._flows = false; localStorage.setItem("home3d.flows", "0"); await wait(2500);`,
  plan: `P._plan2d = true; P._floorId = b.floors[0].id; await wait(3000);`,
  // the editor's list of consumer units; `treeopen`: a circuit of it open, `treeboard`: the second unit
  tree: `P.openEditorAt("energy"); for (let i = 0; i < 60 && !P.renderRoot.querySelector("h3d-editor"); i++) await wait(500); await wait(4000); const ed = P.renderRoot.querySelector("h3d-editor"); ed._boardSel = null; await wait(300); [...ed.renderRoot.querySelectorAll("button, summary")].find((x) => /Boards and circuits/.test(x.textContent))?.click(); await wait(1200); ed.renderRoot.querySelector(".fp3d-tree")?.scrollIntoView({ block: "start" }); await wait(800);`,
  treeopen: `const ed = P.renderRoot.querySelector("h3d-editor"); const r = ed.renderRoot.querySelector('[data-row="c:c-kitchen"]'); r.click(); await wait(1200); r.scrollIntoView({ block: "start" }); await wait(800);`,
  treeboard: `const ed = P.renderRoot.querySelector("h3d-editor"); const r = ed.renderRoot.querySelector('[data-row="b:sample_garage_board"]'); r.click(); await wait(1200); r.scrollIntoView({ block: "start" }); await wait(800);`,
  feed: `const ed = P.renderRoot.querySelector("h3d-editor"); ed.layCable("feed:sample_garage_board"); ed._cableId = null; await wait(600); const row = () => [...ed.renderRoot.querySelectorAll(".fp3d-pick-row")].find((x) => /Main board .{1,8}Garage board/.test(x.textContent)); if (!row()) [...ed.renderRoot.querySelectorAll("button, summary")].find((x) => /Cables \\(/.test(x.textContent))?.click(); await wait(800); row()?.click(); await wait(1500); ed.renderRoot.querySelector("[data-cable-form]")?.scrollIntoView({ block: "center" }); await wait(800);`,
  // one more board, a new circuit, the main board taken out, as a person does it: with taps
  addboard: `const ed = P.renderRoot.querySelector("h3d-editor"); [...ed.renderRoot.querySelectorAll("button")].find((x) => /^\\s*(\\+\\s*)?Add a board/.test(x.textContent)).click(); await wait(1800);`,
  addcircuit: `const ed = P.renderRoot.querySelector("h3d-editor"); [...ed.renderRoot.querySelectorAll("button")].find((x) => /Add a circuit/.test(x.textContent)).click(); await wait(1800);`,
  delmain: `const ed = P.renderRoot.querySelector("h3d-editor"); const r = ed.renderRoot.querySelector('[data-row^="b:"]'); if (r.getAttribute("aria-expanded") !== "true") r.click(); await wait(900); await wait(6000); ed.renderRoot.querySelector(".fp3d-tree .fp3d-danger").click(); await wait(2500);`,
  // a tap on the name of the biggest user
  label: `const l = v.renderRoot.querySelector("h3d-flow-layer").renderRoot; const t = [...l.querySelectorAll("[data-tag]")].find((x) => /Oven|Hob|Car charging/.test(x.textContent)); (t.matches("button") ? t : t.querySelector("button") ?? t).click(); await wait(2500);`,
  // the time travel, two hours back: every reading was half of what it is now (see fake-hass.js above)
  past: `P.toggleTimeTravel(); for (let i = 0; i < 60 && !P.tt.session?.playback; i++) await wait(250); await wait(1500); P.tt.session.seek(P.tt.session.playback.end - 7200e3, true); await wait(3000);`,
  boardtap: `v.renderRoot.querySelector("h3d-flow-layer").renderRoot.querySelector("[data-tag^='board:sample_garage_board']")?.click(); await wait(1200);`,
  apart: `P._explode = true; await wait(2500);`,
};
for (const name of cases.split(","))
  for (const size of sizes.split(","))
    for (const style of styles.split(",")) {
      const page = await browser.newPage();
      page.setDefaultTimeout(120000);
      page.on("pageerror", (e) => console.log("  pageerror", e.message));
      page.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && console.log("  console", m.text().slice(0, 300)));
      const light = /^(day)$/.test(style);
      await page.setViewport(SIZES[size]);
      await page.setCookie({ name: "flow", value: name, url: origin });
      await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: light ? "light" : "dark" }, { name: "prefers-reduced-motion", value: process.env.FLOW_STILL ? "reduce" : "no-preference" }]);
      await page.evaluateOnNewDocument((p) => {
        for (const [k, v] of Object.entries(p)) if (localStorage.getItem(`home3d.${k}`) === null) localStorage.setItem(`home3d.${k}`, v);
      }, { theme: style, flows: process.env.FLOW_ON ? "1" : "0", heat: "temperature", weather: "0" });
      await page.goto(`${origin}/?lang=${process.env.FLOW_LANG ?? "en"}${light ? "&look=day" : ""}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
      await sleep(6000);
      if (!process.env.FLOW_OFF && !process.env.FLOW_ON) {
        // the tile "House uses" of a phone, the figures in the bar of a computer
        const at = await page.evaluate(`(() => { const deep = (r) => [...r.querySelectorAll("*")].flatMap((e) => [e, ...(e.shadowRoot ? deep(e.shadowRoot) : [])]); const all = deep(document).filter((e) => (e.localName === "button" || e.getAttribute("role") === "button") && e.offsetWidth && /House uses|\\d\\s?k?W\\b/.test(e.textContent)).sort((a, b) => a.textContent.length - b.textContent.length); const e = all.find((x) => /House uses/.test(x.textContent)) ?? deep(document).find((e) => e.matches("button.vals") && e.offsetWidth) ?? all[0]; const r = e?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2, e.className] : null; })()`);
        if (!at) await page.screenshot({ path: join(out, "nothing-to-tap.png") });
        if (!at) throw new Error(`${name} ${size}: nothing to tap`);
        await page.mouse.click(at[0], at[1]);
        await sleep(4500);
        const seen = await page.evaluate(`(() => { ${V} const on = (e) => { const r = e?.getBoundingClientRect(); const s = e && getComputedStyle(e); return !!r && r.width > 0 && r.right <= innerWidth + 1 && s.visibility !== "hidden" && s.opacity !== "0"; }; const k = v.renderRoot.querySelector("h3d-flow-key"); return { key: on(k), cross: on(k?.renderRoot.querySelector(".off")), clock: on(v.renderRoot.querySelector(".fp3d-clockrow, .fp3d-clock")), away: v.renderRoot.querySelectorAll("[data-away]").length, toast: P.renderRoot.querySelector("fp3d-undo-bar")?.renderRoot?.textContent.trim() ?? "" }; })()`);
        console.log(`  after the tap (${at[2]}):`, JSON.stringify(seen));
        if (!seen.key || !seen.cross) process.exitCode = 1;
      }
      for (const step of steps.split(",")) {
        // a pointer left on a message holds it on the screen
        await page.mouse.move(2, 2);
        await page.evaluate(`(async () => { ${V} ${STEPS[step]} })()`);
        const file = `${prefix}${name}-${style}-${size}${step === "view" ? "" : `-${step}`}.png`;
        await page.screenshot({ path: join(out, file) });
        console.log(file, process.env.FLOW_CAMERA ? await page.evaluate(`(() => { ${V} const c = v.viewer?.controls?.view; return JSON.stringify({ theta: c?.theta, phi: c?.phi, radius: c?.radius, target: c?.target, w: innerWidth, h: innerHeight, stage: [v.viewer?.size.w, v.viewer?.size.h], fov: v.viewer?.camera.fov, off: v.viewer?.camera.view }); })()`) : "");
      }
      await page.evaluate(() => localStorage.clear());
      await page.close();
    }
await browser.close();
server.close();
