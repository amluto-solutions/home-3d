// What scripts/render-view.mjs and scripts/cards-check.mjs share: the demo's fake Home Assistant with the panel in it, in a
// headless browser, and the helpers the page gets (globalThis.H).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bigHome, cardsHome, hebrewHome, oneFloorHome, tvHome, wideHome } from "../src/big-home.fixture.ts";

const front = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(front, "..");
const puppeteer = createRequire(`${front}/package.json`)("puppeteer-core");
const comp = join(root, "custom_components/home_3d");

// the test home with every card has a solar forecast in its energy dashboard
const FORECAST = `case "energy/get_prefs":
        return { energy_sources: [{ type: "solar", stat_energy_from: "sensor.cards_solar_energy", config_entry_solar_forecast: ["fc"] }], device_consumption: [] };
      case "energy/solar_forecast": {
        const day = new Date().setHours(0, 0, 0, 0);
        return { fc: { wh_hours: Object.fromEntries(Array.from({ length: 48 }, (_, h) => [new Date(day + h * 36e5).toISOString(), Math.max(0, 2600 * Math.sin((((h % 24) - 7) / 10) * Math.PI))])) } };
      }
      `;
const PACK = { de: "de", ar: "ar", pl: "pl", fr: "fr" };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  let file = null;
  // the home of this page: the Sample Home, or one of the test homes on its walls
  const home = /home=(\w+)/.exec(req.headers.cookie ?? "")?.[1] ?? "sample";
  if (home !== "sample" && /^\/(plan\.json|fake-hass\.js)$/.test(path)) {
    const plan = JSON.parse(readFileSync(join(root, "demo/plan.json"), "utf8"));
    const { plan: made, states, entities = {} } = home === "big" ? bigHome(plan) : home === "cards" ? cardsHome(plan) : home === "tv" ? tvHome(plan) : home === "hebrew" ? hebrewHome(plan) : { plan: { wide: wideHome, one: oneFloorHome, empty: (p) => oneFloorHome(p, false) }[home](plan), states: {} };
    if (path === "/plan.json") return send(200, JSON.stringify(made), TYPES[".json"]);
    return send(200, readFileSync(join(root, "demo/fake-hass.js"), "utf8").replace("const initial =", `for (const [id, st] of Object.entries(${JSON.stringify(states)})) states[id] = st.state ? st : { ...states[id], attributes: { ...states[id]?.attributes, ...st.attributes } };\n  const initial =`).replace("let revision = 1;", `Object.assign(entities, ${JSON.stringify(entities)});\n  $&`).replace("get lastAnswer()", "patch,\n    $&").replace('case "recorder/statistics_during_period":', home === "cards" ? `${FORECAST}$&` : "$&"), TYPES[".js"]);
  }
  if (path === "/" || path === "/index.html") file = join(root, "demo/index.html");
  else if (path.startsWith("/static/")) file = join(req.headers.cookie?.includes("base=1") && process.env.VIEW_BASE ? process.env.VIEW_BASE : join(comp, "frontend"), path.slice(8));
  else if (/^\/i18n\/\w+\.json$/.test(path)) {
    const l = path.slice(6, -5);
    return send(200, JSON.stringify({ lang: l === "en" ? "en-GB" : l, pack: PACK[l] ?? null, loading: "", failed: "failed" }), TYPES[".json"]);
  } else if (/^\/lang\/\w+\.json$/.test(path)) file = [join(comp, "bundled_languages"), join(root, "packs")].map((dir) => join(dir, `amluto.lang-${path.slice(6, -5)}`, "strings.json")).find((f) => existsSync(f)); // four languages ship, the others are packs
  else file = join(root, "demo", path);
  if (!file || !existsSync(file) || !statSync(file).isFile()) return send(404, "nf");
  send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;

export const DEVICES = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  // the smallest and the largest usual phone
  tiny: { width: 360, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  large: { width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  // the same phone on its side
  side: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  portrait: { width: 820, height: 1180, deviceScaleFactor: 1, isMobile: false, hasTouch: true },
  tablet: { width: 1180, height: 820, deviceScaleFactor: 1, isMobile: false, hasTouch: true },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  small: { width: 1024, height: 768, deviceScaleFactor: 1 },
};
export const browser = await puppeteer.launch({
  executablePath: process.env.HOME3D_BROWSER ?? "C:/Program Files/Google/Chrome Beta/Application/chrome.exe",
  headless: true,
  protocolTimeout: 600000,
  args: ["--no-first-run", "--ignore-gpu-blocklist", "--hide-scrollbars"],
});
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A page with the panel. `prefs`: this device's home3d.* choices. */
export async function open(device, { variant = "new", prefs = {}, lang = "en", query = "", edit = true, home = "sample", rtl = false, dark = true, sidebar = false } = {}) {
  const page = await browser.newPage();
  page.setDefaultTimeout(300000);
  await page.setViewport(DEVICES[device]);
  // the picture before: the release's own bundles (VIEW_BASE), served to this page only
  await page.setCookie({ name: "base", value: variant === "base" ? "1" : "0", url: origin });
  await page.setCookie({ name: "home", value: home, url: origin });
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }]);
  page.on("pageerror", (e) => console.log("  pageerror", e.message));
  page.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && console.log("  console", m.text().slice(0, 300)));
  // pictures for the docs: another day (VIEW_DATE=2026-11-10T10:30), so that no holiday is in them
  if (process.env.VIEW_DATE)
    await page.evaluateOnNewDocument((to) => {
      const Real = Date;
      const shift = new Real(to).getTime() - Real.now();
      globalThis.Date = class extends Real {
        constructor(...a) {
          a.length ? super(...a) : super(Real.now() + shift);
        }
        static now() {
          return Real.now() + shift;
        }
      };
    }, process.env.VIEW_DATE);
  await page.evaluateOnNewDocument((p) => {
    if (sessionStorage.seen) return;
    sessionStorage.seen = "1";
    localStorage.clear();
    for (const [k, v] of Object.entries(p)) localStorage.setItem(`home3d.${k}`, v);
  }, prefs);
  const q = new URLSearchParams({ lang, ...(edit ? {} : { edit: "0" }) });
  await page.goto(`${origin}/?${q}${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
  // as in Home Assistant with its side bar open: the panel begins beside it and is not as wide as the window
  if (sidebar) await page.addStyleTag({ content: "home-3d-panel { margin-inline-start: 256px; width: calc(100% - 256px); }" });
  // the page as Home Assistant turns it in Hebrew or Arabic; our own parts say their direction themselves (#770)
  if (rtl) await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await sleep(6000);
  return page;
}

export const HELP = `
globalThis.H = {
  panel: () => document.querySelector("home-3d-panel"),
  all(sel, root) {
    const out = [], seen = new Set();
    const walk = (s) => { if (!s || seen.has(s)) return; seen.add(s); for (const el of s.querySelectorAll("*")) { if (el.matches(sel)) out.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
    const r = root ?? H.panel(); if (r.shadowRoot) walk(r.shadowRoot); walk(r); return [...new Set(out)];
  },
  /** On screen, not covered, not faded out. */
  seen(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    let hit = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) { const n = hit.shadowRoot.elementFromPoint(x, y); if (!n || n === hit) break; hit = n; }
    if (!hit) return false;
    for (let n = hit; n; n = n.assignedSlot ?? n.parentNode ?? n.host) if (n === el) return true;
    return getComputedStyle(el).pointerEvents === "none";
  },
  name: (el) => (el.getAttribute("aria-label") || el.textContent || el.title || el.getAttribute("placeholder") || el.tagName).replace(/\\s+/g, " ").trim().slice(0, 60),
  button(name, root) {
    const want = name instanceof RegExp ? (s) => name.test(s) : (s) => s.toLowerCase() === name.toLowerCase();
    const c = H.all("button,[role=button],[role=tab],[role=option],[role=menuitem],[role=switch],a,summary", root).filter((e) => want(H.name(e)) || want(e.textContent.replace(/\\s+/g, " ").trim()));
    return c.find((e) => H.seen(e)) ?? c.find((e) => e.getBoundingClientRect().width > 0) ?? null;
  },
  click(name, root) { const b = H.button(name, root); b?.click(); return !!b; },
  /** The count: controls on screen, how many looks they have, words, and how much of the house they cover. */
  count() {
    const CTL = "button,select,input:not([type=hidden]),textarea,a[href],summary,[role=button],[role=switch],[role=slider],[role=tab],[role=option],[role=menuitem],[role=checkbox]";
    let els = H.all(CTL).filter((e) => H.seen(e));
    els = els.filter((e) => !els.some((o) => o !== e && o.contains(e) && o.matches("button,label")));
    const inScene = (e) => !!e.closest(".marker, .fp3d-marker, .pin, .label, .fp3d-label");
    const scene = els.filter(inScene), ui = els.filter((e) => !inScene(e));
    const look = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return [s.backgroundColor, s.borderTopWidth === "0px" ? "0" : s.borderTopColor, s.borderTopLeftRadius, s.color, s.fontSize, s.fontWeight, Math.round(r.height / 4)].join("|"); };
    const looks = new Set(ui.map(look));
    const cv = H.all("canvas, svg.plan, .fp3d-plan2d, fp3d-viewer2d").filter((e) => H.seen(e)).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    // words: every text node on screen
    let words = 0, labels = 0; const texts = [];
    const roots = [H.panel().shadowRoot]; const seen = new Set();
    while (roots.length) { const r = roots.pop(); if (!r || seen.has(r)) continue; seen.add(r);
      for (const e of r.querySelectorAll("*")) { if (e.shadowRoot) roots.push(e.shadowRoot); if (/^(style|script|title|desc|option)$/i.test(e.tagName)) continue;
        for (const n of e.childNodes) if (n.nodeType === 3 && /[\\p{L}\\p{N}]/u.test(n.data)) { const range = document.createRange(); range.selectNodeContents(n); const b = range.getBoundingClientRect(); if (b.width > 3 && b.height > 3 && b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) { labels++; words += n.data.trim().split(/\\s+/).length; texts.push(n.data.trim()); } } } }
    // covered: a grid over the window, a point counts when what is on top is not the canvas / its own transparent layers
    let covered = 0, total = 0;
    for (let y = 4; y < innerHeight; y += 8) for (let x = 4; x < innerWidth; x += 8) { total++; let h = document.elementFromPoint(x, y); while (h?.shadowRoot) { const n = h.shadowRoot.elementFromPoint(x, y); if (!n || n === h) break; h = n; }
      if (!h) continue; let solid = false; for (let n = h; n && n !== H.panel(); n = n.parentNode ?? n.host) { if (n.nodeType !== 1) { if (n.host) { n = n; } continue; } if (n.tagName === "CANVAS" || n.tagName === "FP3D-VIEW3D") break; const s = getComputedStyle(n); const br = n.getBoundingClientRect(); if (br.width * br.height > innerWidth * innerHeight * 0.6) continue; if (s.pointerEvents !== "none" && (/rgba?\\([^)]*\\)/.test(s.backgroundColor) && !/, 0\\)$/.test(s.backgroundColor) || s.backgroundImage !== "none" || n.matches("button,a,select,input,header,nav"))) { solid = true; break; } } if (solid) covered++; }
    return { small: ui.filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 43.5; }).map(H.name), controls: ui.length, scene: scene.length, looks: looks.size, labels, words, covered: Math.round((covered / total) * 100), names: ui.map(H.name), sceneNames: scene.map(H.name).slice(0, 40) };
  },
};`;

/** Closes the browser and the server. */
export async function done() {
  await browser.close();
  server.close();
}
