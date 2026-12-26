// "More packs" is a page over whatever is open (#818): every way to it, on a phone and on a PC, on the built bundles. It
// looks at what a person sees: the page has a size, nothing lies over it and it is not in a folded sheet. Then Back leads
// to the same place, and a pack that is added shows up. Home Assistant's answers are made up here from packs/.
//   node scripts/packs-check.mjs [--only=extensions,styles,…] [--at=phone,desktop] [--shots=folder]
//   node scripts/packs-check.mjs --pictures=neon:en,day:de,blueprint:en,neon:de:200 --shots=folder   only pictures (style:language:text size)
//   VIEW_BASE=<a custom_components/home_3d/frontend>: other bundles than the ones in the tree
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { DEVICES, browser, open, sleep } from "./demo-page.mjs";

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const only = arg("only")?.split(",");
const shots = arg("shots");
if (shots) mkdirSync(shots, { recursive: true });
Object.assign(DEVICES, { phone: { ...DEVICES.phone, width: 412, height: 839 }, narrow: { ...DEVICES.phone, width: 360, height: 680 }, laptop: { width: 1280, height: 800, deviceScaleFactor: 1 } });
let bad = 0;
const check = (name, ok, more = "") => (console.log(`${ok ? "ok  " : "BAD "} ${name}${more ? ` (${more})` : ""}`), ok || bad++);

const SHA = "a".repeat(40);
const dir = new URL("../../packs/", import.meta.url);
const json = (path) => JSON.parse(readFileSync(new URL(path, dir), "utf8"));
/** The packs of the tree as Home Assistant lists them (tools/build_list.py makes the real list), and as it has them once added. */
const LIST = readdirSync(dir).filter((d) => existsSync(new URL(`${d}/pack.json`, dir))).map((d) => {
  const { id, name, publisher, licence, release, description, kind = "furniture", language } = json(`${d}/pack.json`);
  const files = kind === "furniture" ? readdirSync(new URL(`${d}/`, dir), { recursive: true }).map(String).filter((f) => /[\\/].*\.json$/.test(f)) : [];
  const previews = kind === "style" ? json(`${d}/styles.json`).styles : files.slice(0, 4).map((f) => json(`${d}/${f.replaceAll("\\", "/")}`));
  return { id, name, publisher, licence, release, description, kind, language, url: `https://github.com/amluto-solutions/home-3d-packs/tree/${SHA}/packs/${d}`, commit: SHA, source: "official", items: files.length, ...(kind === "style" ? { styles: previews.length } : {}), categories: files.length ? { decor: files.length } : {}, previews, thumbnail: previews[0]?.id };
});
const SV = json("amluto.lang-sv/strings.json");

/** Home Assistant's side: the pack list, what is installed, and an install. */
const answers = (page) =>
  page.evaluate(
    (list, sv) => {
      const P = document.querySelector("home-3d-panel");
      const here = (window.HERE = new Map());
      window.ASKED = [];
      const pack = (e) => ({ format: "home3d-pack", version: 2, id: e.id, name: e.name, publisher: e.publisher, licence: e.licence, release: e.release, kind: e.kind, language: e.language, styles: e.kind === "style" ? e.previews : undefined, hash: e.id, items: e.kind === "furniture" ? e.previews : [] });
      const answer = async (m, old) => {
        window.ASKED.push(m);
        if (m.type === "home_3d/packs/index") return { url: "https://raw.githubusercontent.com/x/y/main/index.json", fetched_at: Date.now() / 1000, packs: list, sets: [] };
        if (m.type === "home_3d/packs/list") return { packs: [...here.values()] };
        if (m.type === "home_3d/languages/get" && here.has(`amluto.lang-${m.language}`)) return { language: m.language, packs: ["x"], hash: "sv", strings: sv };
        const find = (url) => list.find((e) => url.endsWith(`/${e.id}`));
        if (m.type === "home_3d/packs/preview_url") {
          const e = find(m.url);
          return { pack: { ...pack(e), items: e.items }, origin: { url: m.url, owner: "amluto-solutions", repo: "home-3d-packs", ref: "main", folder: e.id, commit: e.commit, default_branch: true }, installed: null, changes: { added: e.previews.map((x) => ({ id: x.id, name: x.name })), changed: [], removed: [], unchanged: 0 }, warnings: [] };
        }
        if (m.type === "home_3d/packs/install_many") {
          await new Promise((r) => setTimeout(r, 400));
          return { results: m.packs.map((p) => (here.set(p.pack_id, pack(list.find((e) => e.id === p.pack_id))), { pack_id: p.pack_id, ok: true, pack: { id: p.pack_id, language: here.get(p.pack_id).language } })) };
        }
        return old(m);
      };
      let proto = P;
      while (!Object.getOwnPropertyDescriptor(proto, "hass")) proto = Object.getPrototypeOf(proto);
      const own = Object.getOwnPropertyDescriptor(proto, "hass");
      const wrapped = new WeakMap();
      Object.defineProperty(P, "hass", {
        configurable: true,
        get() {
          return own.get.call(this);
        },
        set(h) {
          if (!wrapped.has(h.callWS)) wrapped.set(h.callWS, (m) => answer(m, h.callWS));
          own.set.call(this, { ...h, callWS: wrapped.get(h.callWS) });
        },
      });
      P.hass = { ...P.hass };
    },
    LIST,
    SV,
  );

const HELPERS = `
globalThis.PC = {
  P: document.querySelector("home-3d-panel"),
  all(sel, r = document, out = []) { for (const e of r.querySelectorAll("*")) { if (e.matches(sel)) out.push(e); if (e.shadowRoot) PC.all(sel, e.shadowRoot, out); } return out; },
  one: (sel) => PC.all(sel)[0] ?? null,
  /** What is on top at a point, and whether that is (in) the element. */
  on(el, x, y) { let h = document.elementFromPoint(x, y); while (h?.shadowRoot) { const n = h.shadowRoot.elementFromPoint(x, y); if (!n || n === h) break; h = n; } for (let n = h; n; n = n.assignedSlot ?? n.parentNode ?? n.host) if (n === el) return true; return false; },
  /** How much of an element a person sees: its size inside the window, and the share of it that nothing covers. */
  seen(el) {
    if (!el) return { w: 0, h: 0, free: 0 };
    const r = el.getBoundingClientRect(); const l = Math.max(0, r.left), t = Math.max(0, r.top), w = Math.min(innerWidth, r.right) - l, h = Math.min(innerHeight, r.bottom) - t;
    if (w <= 0 || h <= 0) return { w: 0, h: 0, free: 0 };
    let free = 0; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) free += PC.on(el, l + (w * i) / 10, t + (h * j) / 10) ? 1 : 0;
    return { w: Math.round(w), h: Math.round(h), free: Math.round((free / 81) * 100) };
  },
  text: (e) => e.textContent.replace(/\\s+/g, " ").trim(),
  button(text, root) { return PC.all("button", root ?? document).find((b) => PC.text(b).startsWith(text) && b.getClientRects().length) ?? null; },
  /** Pressed where a finger would: brought into sight first, and not when something lies over it. */
  async press(text, root) { const b = typeof text === "string" ? PC.button(text, root) : text; if (!b) return "no button " + text; b.scrollIntoView({ block: "center" }); await new Promise((r) => setTimeout(r, 150)); const r = b.getBoundingClientRect(); if (!PC.on(b, r.left + r.width / 2, r.top + r.height / 2)) return "covered: " + text; b.focus(); b.click(); return ""; },
};`;

const VIEW = "fp3d-packs-page .page";
const seen = (page, sel) => page.evaluate(`PC.seen((${JSON.stringify(sel)}).split(" ").reduce((root, s) => root && PC.all(s, root.shadowRoot ?? root)[0], document))`);
const press = async (page, name, text, root = "null") => {
  const why = await page.evaluate(`PC.press(${JSON.stringify(text)}, ${root} ?? undefined)`);
  if (why) check(`${name}: "${text}" can be pressed`, false, why);
};
const until = (page, code, ms = 20000) => page.waitForFunction(code, { timeout: ms }).then(() => true, () => false);

/** The page is in sight with packs of the right kind on it, or with the preview asked for. */
async function shown(page, name, { kind = null, preview = false } = {}) {
  const phone = page.viewport().width < 700;
  await until(page, preview ? `PC.one("fp3d-packs-page") && PC.one("fp3d-pack-adder")?._armed` : `PC.one("fp3d-packs-page") && PC.all("fp3d-pack-browser li[data-pack]").length + PC.all("li[data-pack]").length > 1`);
  await sleep(500);
  const at = await seen(page, VIEW);
  const [w, h] = [page.viewport().width, page.viewport().height];
  check(`${name}: the page is in sight`, at.free >= 99 && (phone ? at.w > w - 3 && at.h > h - 60 : at.w >= 700 && at.h >= 600), JSON.stringify(at));
  if (preview) {
    const p = await seen(page, "fp3d-pack-adder");
    check(`${name}: with the preview`, p.w > 250 && p.h > 100, JSON.stringify(p));
  } else {
    const rows = await page.evaluate(`(() => { const on = PC.all("li[data-pack]").filter((e) => PC.seen(e).free > 90); return { n: on.length, first: on[0]?.dataset.pack ?? "", kind: PC.all(".pb-kinds [aria-pressed=true]").map(PC.text).join(), add: on.filter((e) => { const b = PC.all(".go", e)[0]; return b && PC.seen(b).free > 90 && b.getBoundingClientRect().height >= 44; }).length }; })()`);
    check(`${name}: packs with "Add" can be seen`, rows.n >= 3 && rows.add >= 3, JSON.stringify(rows));
    if (kind) check(`${name}: they are of the kind`, rows.first.includes(kind));
  }
  const wide = await page.evaluate(`PC.all("*", PC.one("fp3d-packs-page").shadowRoot).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length`);
  check(`${name}: nothing is wider than the window`, !wide, String(wide));
  if (shots) await page.screenshot({ path: `${shots}/${name.replace(/\W+/g, "-")}.png` });
}
const place = (page) => page.evaluate(`JSON.stringify([PC.P._mode, PC.P._stylesOpen, PC.P._viewOpen, PC.P._settingsAt, PC.one("fp3d-extensions")?.scrollTop ?? null, PC.all("fp3d-extensions, fp3d-settings-page, fp3d-editor, fp3d-styles-dialog").map((e) => e.localName).join()])`);

/** Opens it, looks, and goes back in each way: Back of the browser, ✕, Escape. The place is the same each time. */
async function wayIn(page, name, ask, o = {}) {
  for (const how of o.once ? ["Back"] : ["Back", "✕", "Escape"]) {
    const from = await place(page);
    await ask();
    if (how === "Back") await shown(page, name, o);
    else await until(page, `PC.one("fp3d-packs-page")`), await sleep(600);
    check(`${name}: what was open stays under it`, (await place(page)).split(",")[0] === from.split(",")[0]);
    if (how === "Back") await page.evaluate("history.back()");
    else if (how === "✕") await page.evaluate(`PC.all(".x", PC.one("fp3d-packs-page").shadowRoot)[0].click()`);
    else await page.keyboard.press("Escape");
    await sleep(700);
    check(`${name}: ${how} closes it, at the same place`, !(await page.evaluate(`!!PC.one("fp3d-packs-page")`)) && (await place(page)) === from, `${from} -> ${await place(page)}`);
  }
}

const start = async (device, o = {}) => {
  const page = await open(device, { variant: process.env.VIEW_BASE ? "base" : "new", ...o });
  await page.evaluate(HELPERS);
  await answers(page);
  return page;
};
const mode = async (page, m, tag) => {
  await page.evaluate(`PC.P.setMode(${JSON.stringify(m)})`);
  await until(page, `PC.one(${JSON.stringify(tag)})?.shadowRoot?.childElementCount > 0`);
  await sleep(1500);
};

const jobs = {
  async extensions(d) {
    const page = await start(d);
    await mode(page, "extensions", "fp3d-extensions");
    const n = `${d} extensions`;
    const root = `PC.one("fp3d-extensions").shadowRoot`;
    for (const [text, kind] of [["Get more packs", ""], ["More styles", "style"], ["More languages", "lang"]]) await wayIn(page, `${n} ${text}`, () => press(page, n, text, root), { kind });
    // one of each kind is added and used
    const inPage = `PC.one("fp3d-packs-page").shadowRoot`;
    const row = (id) => `PC.all('li[data-pack="${id}"]', ${inPage})[0]`;
    await press(page, n, "Get more packs", root);
    await until(page, `${row("amluto.makers")}`);
    await press(page, n, "Add", row("amluto.makers"));
    check(`${n}: it says so while it comes`, await until(page, `/Being added/.test(PC.text(${row("amluto.makers")}))`, 3000));
    check(`${n}: ✓ Added`, await until(page, `/✓ Added/.test(PC.text(${row("amluto.makers")}))`, 5000));
    await press(page, n, "Styles", inPage);
    await sleep(300);
    await press(page, n, "Add", row("amluto.style-cozy"));
    check(`${n}: a new style can be used`, await until(page, `PC.button("Use it", ${row("amluto.style-cozy")})`, 5000));
    await press(page, n, "Use it", row("amluto.style-cozy"));
    await sleep(400);
    if (shots) await page.screenshot({ path: `${shots}/${d}-style-use.png` });
    await press(page, n, "Use it", inPage);
    await sleep(600);
    check(`${n}: and is in use`, await page.evaluate(`/amluto.style-cozy|cozy/.test(PC.P._theme) && /✓ In use/.test(PC.text(PC.one("fp3d-pack-browser").shadowRoot.querySelector(".pb-page")))`), await page.evaluate("PC.P._theme"));
    await page.evaluate("history.back()");
    await sleep(500);
    check(`${n}: Back goes from a pack to the list first`, (await page.evaluate(`PC.all("li[data-pack]", ${inPage}).length`)) > 1);
    await page.evaluate("history.back()");
    await sleep(900);
    const mine = await page.evaluate(`PC.all(".row .name", ${root}).filter((e) => PC.seen(e).free > 90).map(PC.text).join()`);
    check(`${n}: the added packs are in "Your packs"`, /Makers/.test(mine) && /Cozy looks/.test(mine), mine);
    if (shots) await page.screenshot({ path: `${shots}/${d}-after.png` });
    return page;
  },
  async styles(d) {
    const page = await start(d);
    await page.evaluate(`PC.P.onBarDo({ detail: { what: "styles", value: null } })`);
    await until(page, `PC.one("fp3d-styles-dialog")?.shadowRoot?.childElementCount > 0`);
    await sleep(1200);
    await wayIn(page, `${d} styles dialog`, () => press(page, d, "More styles", `PC.one("fp3d-styles-dialog").shadowRoot`), { kind: "style" });
    return page;
  },
  async settings(d) {
    const page = await start(d);
    for (const [section, kind] of [["view", "style"], ["screen", "language"]]) {
      await page.evaluate(`PC.P.openSettings(${JSON.stringify(section)})`);
      await until(page, `PC.one("fp3d-settings-page")?.shadowRoot?.childElementCount > 0`);
      await sleep(1000);
      const pick = `PC.all("select", PC.one("fp3d-settings-page").shadowRoot).find((s) => [...s.options].some((o) => o.value === "+more" && new RegExp(${JSON.stringify(kind)}, "i").test(o.textContent)))`;
      // the section it is on: looked for, whatever it is called
      for (const s of await page.evaluate(`[...new Set(["general","view","screen","look","language","device","home","plan","advanced"])]`)) {
        if (await page.evaluate(`!!${pick}`)) break;
        await page.evaluate(`PC.P.openSettings(${JSON.stringify(s)})`);
        await sleep(700);
      }
      check(`${d} settings: the list of ${kind}s is there`, await page.evaluate(`!!${pick}`));
      await wayIn(page, `${d} settings ${kind}`, () => page.evaluate(`(() => { const s = ${pick}; s.scrollIntoView({ block: "center" }); s.focus(); s.value = "+more"; s.dispatchEvent(new Event("change", { bubbles: true })); })()`), { kind: kind === "style" ? "style" : "lang" });
    }
    return page;
  },
  async message(d) {
    const page = await start(d);
    const left = () => page.evaluate(`(async () => { PC.P.data.packsLeft = { names: { "amluto.unifi": "UniFi", "amluto.makers": "Makers" }, used: ["amluto.makers", "amluto.unifi"], ships: 9 }; PC.P.requestUpdate(); await PC.P.updateComplete; await new Promise((r) => setTimeout(r, 1500)); })()`);
    await left();
    const root = "PC.P.shadowRoot";
    check(`${d} message: it is there`, await page.evaluate(`!!PC.button("See all packs", ${root})`));
    await wayIn(page, `${d} message all packs`, () => press(page, d, "See all packs", root), { once: true });
    // what the message opens for packs that need a look first
    await left();
    await wayIn(page, `${d} message preview`, () => page.evaluate(`(async () => { (await PC.P.leftNow() ?? 0); PC.P.openPacks({ ids: ["amluto.unifi", "amluto.makers"] }); })()`), { once: true, preview: true });
    return page;
  },
  async link(d) {
    const page = await start(d);
    await page.evaluate((url) => ((PC.P.addAsked = `add=${url}`), PC.P.openAddLink()), `amluto-solutions/home-3d-packs/${SHA}/amluto.makers`);
    await until(page, `PC.one("fp3d-pack-adder")?._armed`);
    await sleep(1200);
    const at = await seen(page, "fp3d-pack-adder");
    check(`${d} install link: its preview is in sight`, at.w > 250 && at.h > 150 && at.free >= 90, JSON.stringify(at));
    if (shots) await page.screenshot({ path: `${shots}/${d}-install-link.png` });
    return page;
  },
  async editor(d) {
    const page = await start(d);
    await mode(page, "editor", "fp3d-editor");
    await sleep(2500);
    const sheeted = await page.evaluate(`PC.one("fp3d-editor")._sheeted`);
    const lib = async () => {
      await page.evaluate(`(async () => { const e = PC.one("fp3d-editor"); e.setTool("furniture"); if (e._sheeted) e.showSheet("half"); else { e._sideOpen = true; e.setSideFolded(false); } await e.updateComplete; })()`);
      await sleep(1200);
    };
    await lib();
    const tab = () => press(page, d, "Browse packs", `PC.one("fp3d-editor").shadowRoot`);
    if (sheeted) {
      await wayIn(page, `${d} library`, tab);
      await wayIn(page, `${d} item's pack`, () => page.evaluate(`PC.one("fp3d-editor").showPacks(["amluto.makers"])`), { once: true, preview: true });
      await wayIn(page, `${d} library search`, () => page.evaluate(`PC.one("fp3d-editor").openPackPreview({ pack: "amluto.makers", query: "x", items: ["3d_printer"] })`), { once: true, preview: true });
    } else {
      await tab();
      await until(page, `PC.all("li[data-pack]").length > 1`);
      await sleep(500);
      const at = await seen(page, "fp3d-editor fp3d-pack-browser");
      const rows = await page.evaluate(`PC.all("li[data-pack]").filter((e) => PC.seen(e).free > 90).length`);
      check(`${d} library: its own list is in sight`, at.w > 250 && at.h > 250 && rows >= 3 && !(await page.evaluate(`!!PC.one("fp3d-packs-page")`)), JSON.stringify({ at, rows }));
      if (shots) await page.screenshot({ path: `${shots}/${d}-library.png` });
      await page.evaluate(`PC.one("fp3d-editor").showPacks(["amluto.makers"])`);
      await until(page, `PC.one("fp3d-pack-adder")?._armed`);
      const p = await seen(page, "fp3d-pack-adder");
      check(`${d} item's pack: its preview is in sight`, p.w > 250 && p.h > 100, JSON.stringify(p));
    }
    return page;
  },
};
const pictures = arg("pictures");
for (const look of pictures?.split(",") ?? [])
  for (const device of (arg("at") ?? "narrow,phone,laptop,desktop").split(",")) {
    const [theme, lang, size] = look.split(":");
    const page = await start(device, { prefs: { theme }, lang });
    if (size) await page.evaluate(`document.documentElement.style.fontSize = "${size}%"`);
    for (const [name, ask, then] of [["list", "{}"], ["style", '{ kind: "style" }'], ["pack", "{}", `PC.all("fp3d-pack-browser")[0].openPack("amluto.makers")`], ["preview", '{ ids: ["amluto.makers", "amluto.unifi"] }']]) {
      await page.evaluate(`PC.P.openPacks(${ask})`);
      await until(page, name === "preview" ? `PC.one("fp3d-pack-adder")?._armed` : `PC.all("li[data-pack]").length > 1`);
      if (then) await page.evaluate(then);
      await sleep(1500);
      const small = await page.evaluate(`PC.all("button, a.fp3d-btn, input, select, summary", PC.one("fp3d-packs-page").shadowRoot).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(PC.text).join("|")`);
      const wide = await page.evaluate(`PC.all("*", PC.one("fp3d-packs-page").shadowRoot).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length`);
      check(`${look} ${device} ${name}`, !wide, small && `low: ${small}`);
      await page.screenshot({ path: `${shots}/${look.replaceAll(":", "-")}-${device}-${name}.png` });
      await page.evaluate("PC.P.closePacks()");
      await sleep(400);
    }
    await page.close();
  }
for (const device of pictures ? [] : (arg("at") ?? "phone,desktop").split(","))
  for (const n of Object.keys(jobs).filter((x) => !only || only.includes(x))) {
    try {
      await (await jobs[n](device)).close();
    } catch (e) {
      check(`${device} ${n}: ran`, false, e.stack?.slice(0, 500));
    }
  }
await browser.close();
console.log(bad ? `${bad} BAD` : "all good");
process.exit(bad ? 1 : 0);
