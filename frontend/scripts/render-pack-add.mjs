// Visual review of adding several packs with one preview (#724) and of the install link (#725): the panel of the built
// bundles with a fake Home Assistant, used as a person does. A link is opened by an editor, a pack fails and is tried
// again; a link for some items of a pack (#777); the same link for someone who may not edit; strange links; a set in the Library. On a phone and a computer,
// dark and light.
//
//   npm run build
//   HOME3D_BROWSER=".../chrome.exe" node scripts/render-pack-add.mjs <out-dir>
//
// Writes <out-dir>/add-*.png. Exit code 1 on a page error or a step that did not come out right.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const front = fileURLToPath(new URL("..", import.meta.url));
const puppeteer = createRequire(join(front, "package.json"))("puppeteer-core");
const bundles = resolve(front, "../custom_components/home_3d/frontend");
const here = resolve(front, "scripts/browser-check");
const [outDir] = process.argv.slice(2);
if (!outDir) throw new Error("usage: render-pack-add.mjs <out-dir>");
mkdirSync(outDir, { recursive: true });

const plan = readFileSync(resolve(front, "../custom_components/home_3d/sample/sample-home.json"), "utf8");
const TYPES = { ".js": "text/javascript", ".json": "application/json" };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;background:#101418}fake-ha-panel-custom,home-3d-panel{display:block;height:100vh}</style></head><body><script type="module" src="/check/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const send = (s, b, t = "text/plain") => (res.writeHead(s, { "content-type": t, "cache-control": "no-store" }), res.end(b));
  if (path === "/") return send(200, PAGE, "text/html");
  if (path === "/plan.json") return send(200, plan, "application/json");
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

/** What Home Assistant answers about packs: runs in the page. */
function answers({ editor }) {
  const SHA = "3f9c1e7a".repeat(5);
  const PACKS = {
    "amluto.outdoor-plants": { name: "Garden plants", items: 64, names: ["Olive tree", "Lavender", "Box hedge", "Birch"] },
    "amluto.outdoor-hardscape": { name: "Garden hardscape", items: 38, names: ["Pergola", "Fire pit", "Raised bed"] },
    chairs: { name: "Reading chairs", items: 6, names: ["Wing chair", "Footstool"], owner: "acme", publisher: "Acme" },
    lamps: { name: "Amluto lamps", items: 4, names: ["Arc lamp"], owner: "arnluto-solutions", publisher: "Lamps", warnings: ["foreign_commit", "looks_like_ours"] },
    "amluto.unifi": { name: "UniFi", items: 41, names: [], here: true },
  };
  const tries = {};
  window.asked = [];
  window.__harnessAnswers = (msg) => {
    if (!msg.type.startsWith("home_3d/packs/")) return undefined;
    window.asked.push(msg);
    if (msg.type === "home_3d/packs/index") {
      const entry = (id) => ({ id, name: PACKS[id].name, description: "", publisher: "Amluto Solutions", licence: "MIT", release: 3, url: `https://github.com/amluto-solutions/home-3d-packs/tree/${SHA}/${id}`, commit: SHA, source: "official", kind: "furniture", items: PACKS[id].items, categories: { outdoor: 9 }, previews: [] });
      return { url: "x", fetched_at: Date.now() / 1000, version: 2, packs: ["amluto.outdoor-plants", "amluto.outdoor-hardscape", "amluto.unifi"].map(entry), sets: [{ id: "garden", name: { en: "Garden" }, packs: ["amluto.outdoor-plants", "amluto.outdoor-hardscape"] }, { id: "unifi", name: { en: "UniFi" }, packs: ["amluto.unifi"] }] };
    }
    if (msg.type === "home_3d/packs/preview_url") {
      const id = msg.url.split("/").at(-1);
      const p = PACKS[id];
      if (!p) throw { code: "not_found", message: `${id}: not found on GitHub (or the repository is private)` };
      const owner = p.owner ?? "amluto-solutions";
      const wait = new Promise((r) => setTimeout(r, 250));
      return wait.then(() => ({
        pack: { id: id.includes(".") ? id : `acme.${id}`, name: p.name, publisher: p.publisher ?? "Amluto Solutions", licence: "MIT", release: 3, items: p.items },
        origin: { url: msg.url, owner, repo: p.owner ? "packs" : "home-3d-packs", ref: SHA, folder: id, commit: SHA, default_branch: false },
        installed: p.here ? { release: 3, publisher: "Amluto Solutions", bundled: true, pinned: false, commit: null, items: [], whole: true } : null,
        changes: { added: p.names.map((en) => ({ id: en.toLowerCase().replaceAll(" ", "_"), name: { en } })), changed: [], removed: [], unchanged: p.here ? p.items : 0 },
        warnings: p.warnings ?? [],
        official: !p.owner,
        listed: !p.owner,
      }));
    }
    if (msg.type === "home_3d/packs/install_many") {
      const results = msg.packs.map((p) => {
        tries[p.pack_id] = (tries[p.pack_id] ?? 0) + 1;
        if (p.pack_id === "amluto.outdoor-hardscape" && tries[p.pack_id] === 1) return { pack_id: p.pack_id, ok: false, error: { code: "fetch_failed", message: "the connection was lost" } };
        return { pack_id: p.pack_id, ok: true, pack: { id: p.pack_id, name: p.pack_id, items: 1 } };
      });
      return new Promise((r) => setTimeout(() => r({ results }), 300));
    }
    return undefined;
  };
  if (!editor) {
    const packs = window.__harnessAnswers;
    window.__harnessAnswers = (msg) => {
      if (msg.type !== "home_3d/building/get") return packs(msg);
      return fetch("/plan.json").then((r) => r.json()).then((building) => ({ building, revision: 1, protocol: 9, can_edit: false, home_id: "harness", home_name: "Harness home" }));
    };
  }
}

const SHA = "3f9c1e7a".repeat(5);
const add = (...packs) => `&${packs.map((p) => `add=${p}`).join("&")}`;
const OURS = `amluto-solutions/home-3d-packs/${SHA}`;
const FIVE = add(`${OURS}/amluto.outdoor-plants`, `${OURS}/amluto.outdoor-hardscape`, `acme/packs/${SHA}/chairs`, `arnluto-solutions/packs/${SHA}/lamps`, `${OURS}/amluto.unifi`, `acme/packs/${SHA}/gone`);

async function open(link, { phone = false, light = false, editor = true } = {}) {
  const page = await browser.newPage();
  await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 860, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => ((failed = true), console.log("pageerror", e.message)));
  page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
  await page.evaluateOnNewDocument(answers, { editor });
  if (light) await page.evaluateOnNewDocument(() => localStorage.setItem("home3d.theme", "day"));
  else await page.evaluateOnNewDocument(() => localStorage.setItem("home3d.theme", "dark"));
  await page.goto(`http://127.0.0.1:${server.address().port}/?copies=one${link}`);
  await page.waitForFunction(() => !!window.check, { timeout: 60000 });
  await page.evaluate(() => void window.check.start().catch(() => null));
  await page.waitForFunction(() => !!document.querySelector("fake-ha-panel-custom home-3d-panel")?.shadowRoot?.querySelector(".fp3d-app"), { timeout: 60000 });
  const shot = async (name) => {
    await sleep(400);
    await page.screenshot({ path: join(outDir, `add-${name}.png`) });
  };
  const panel = () => page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel"));
  /** The adder, on the Extensions page or in the Library. */
  const adder = async () => {
    const found = await page.waitForFunction(
      () => {
        const deep = (root) => {
          for (const el of root.querySelectorAll("*")) {
            if (el.localName === "fp3d-pack-adder" && el.shadowRoot?.querySelector("h3")) return el;
            const inside = el.shadowRoot && deep(el.shadowRoot);
            if (inside) return inside;
          }
          return null;
        };
        return deep(document);
      },
      { timeout: 60000 },
    );
    return found;
  };
  const state = (el) => el.evaluate((a) => ({ rows: a._rows.map((r) => `${r.state}${r.ticked ? "*" : ""}`).join(" "), button: a.shadowRoot.querySelector(".fp3d-primary")?.textContent.trim() ?? null, off: a.shadowRoot.querySelector(".fp3d-primary")?.disabled, focus: a.shadowRoot.activeElement?.localName ?? null, text: a.shadowRoot.querySelector(".pa").innerText }));
  const press = (el, label) => el.evaluate((a, label) => { const b = [...a.shadowRoot.querySelectorAll("button")].find((x) => x.textContent.trim().startsWith(label)); b?.click(); return !!b; }, label);
  const asked = (type) => page.evaluate((t) => window.asked.filter((m) => m.type === t), type);
  return { page, shot, panel, adder, state, press, asked, search: () => page.evaluate(() => location.search + location.hash) };
}

for (const [name, how] of [["desktop-dark", {}], ["phone-dark", { phone: true }], ["phone-light", { phone: true, light: true }], ["desktop-light", { light: true }]]) {
  const a = await open(FIVE, how);
  const el = await a.adder();
  await a.page.waitForFunction((x) => x._armed, { timeout: 30000 }, el);
  const s = await a.state(el);
  check(s.rows === "ready* ready* ready* ready ready failed", `${name}: ${s.rows}`);
  check(s.button === "Add 3 packs" && !s.off, `${name}: "${s.button}"`);
  check(s.focus === "h3", `${name}: the title has the focus`);
  check((await a.search()) === "?copies=one#extensions", `${name}: the link left the address: ${await a.search()}`);
  check((await a.asked("home_3d/packs/install_many")).length === 0, `${name}: nothing installed by the link`);
  const wide = await el.evaluate((x) => x.scrollWidth > x.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth);
  check(!wide, `${name}: nothing wider than the screen`);
  await a.shot(`${name}-1-preview`);
  if (name === "phone-dark" || name === "desktop-dark") {
    // the rest of the list, with the focus ring of the keyboard
    if (!how.phone) {
      await a.page.keyboard.press("Tab");
      await a.page.keyboard.press("Tab");
      await a.shot(`${name}-2-focus`);
    }
    await el.evaluate((x) => x.shadowRoot.querySelector(".pa-actions").scrollIntoView({ block: "end" }));
    await a.shot(`${name}-3-end`);
  }
  await a.press(el, "Add 3 packs");
  await a.page.waitForFunction((x) => x._done && x._armed, { timeout: 30000 }, el);
  const after = await a.state(el);
  check(after.rows === "added failed added ready ready failed", `${name}: ${after.rows}`);
  check(/2 packs were added\. 2 packs were not added\./.test(after.text), `${name}: the result is told`);
  await el.evaluate((x) => x.scrollIntoView({ block: "start" }));
  await a.shot(`${name}-4-result`);
  await el.evaluate((x) => x.shadowRoot.querySelector(".pa-again").click());
  await a.page.waitForFunction((x) => x._rows[1].state === "added", { timeout: 30000 }, el);
  check((await a.asked("home_3d/packs/install_many")).map((m) => m.packs.length).join() === "3,1", `${name}: the failed pack was tried again alone`);
  check(await a.press(el, "Close"), `${name}: "Close" after the result`);
  await sleep(300);
  check(await a.page.evaluate(() => !document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-extensions").shadowRoot.querySelector("fp3d-pack-adder")), `${name}: closed`);
  await a.page.close();
}

{
  const a = await open(FIVE, { phone: true, editor: false });
  await a.page.waitForFunction(() => /Only people who may edit/.test(document.body.innerText) || [...document.querySelectorAll("*")].some((e) => /Only people who may edit/.test(e.shadowRoot?.textContent ?? "")), { timeout: 60000 }).catch(() => check(false, "a viewer is told"));
  await a.shot("viewer-phone");
  check((await a.asked("home_3d/packs/preview_url")).length === 0 && (await a.search()) === "?copies=one", `a viewer's link asks for nothing: ${await a.search()}`);
  await a.page.close();
}

for (const [name, link] of [["bad", add(`${OURS}/amluto.games`, `evil/packs/main/x`)], ["many", add(...Array.from({ length: 1000 }, (_, i) => `a/b/${SHA}/p${i}`)).slice(0, 14000)]]) {
  const a = await open(link, { phone: true });
  const el = await a.adder();
  const s = await a.state(el);
  check(/Nothing was added/.test(s.text) && s.button === null, `link "${name}": ${s.text.split("\n").filter(Boolean)[1]}`);
  check((await a.asked("home_3d/packs/preview_url")).length === 0, `link "${name}": nothing is asked`);
  await a.shot(`link-${name}`);
  await a.page.close();
}

for (const [name, how] of [["desktop-dark", {}], ["phone-light", { phone: true, light: true }]]) {
  // a link for some items of a pack (#777), one of which the pack does not have
  const a = await open(`${add(`${OURS}/amluto.outdoor-plants`)}&only=amluto.outdoor-plants:lavender,rose`, how);
  const el = await a.adder();
  await a.page.waitForFunction((x) => x._armed, { timeout: 30000 }, el);
  const s = await a.state(el);
  check(s.button === "Add 1 item" && /Not in this pack: rose/.test(s.text), `${name}: "${s.button}", and the item that is not there is named`);
  check((await a.search()) === "?copies=one#extensions", `${name}: the items left the address too`);
  const ticks = await a.page.waitForFunction((x) => x.shadowRoot.querySelector("fp3d-item-ticks")?.shadowRoot?.querySelector("summary") && x.shadowRoot.querySelector("fp3d-item-ticks"), { timeout: 20000 }, el);
  await ticks.evaluate((x) => x.shadowRoot.querySelector("summary").click());
  await sleep(300);
  await ticks.evaluate((x) => x.shadowRoot.querySelectorAll("li input")[0].click());
  await sleep(100);
  check((await a.state(el)).button === "Add 2 items", `${name}: one more ticked`);
  await a.shot(`${name}-7-items`);
  await a.press(el, "Add 2 items");
  await a.page.waitForFunction((x) => x._done, { timeout: 30000 }, el);
  check((await a.asked("home_3d/packs/install_many"))[0].packs[0].items.sort().join() === "lavender,olive_tree", `${name}: the ticked items were asked for`);
  await a.page.close();
}

{
  // twenty places: the previews come in steps (#750)
  const a = await open(add(...Array.from({ length: 20 }, (_, i) => `acme${i}/packs/${SHA}/chairs`)), { phone: true });
  const el = await a.adder();
  await a.page.waitForFunction((x) => x._armed, { timeout: 30000 }, el);
  check((await a.asked("home_3d/packs/preview_url")).length === 5, "a link of twenty places: five previews first");
  await el.evaluate((x) => x.shadowRoot.querySelector(".pa-actions").scrollIntoView({ block: "end" }));
  await a.shot("link-steps-phone");
  check(await a.press(el, "Show 5 more"), "the button for the next five");
  await a.page.waitForFunction((x) => x._armed, { timeout: 30000 }, el);
  check((await a.asked("home_3d/packs/preview_url")).length === 10, "ten after it");
  await a.page.close();
}

{
  // a wall tablet: the link goes away and the view stays
  const a = await open(`&tablet=1${FIVE}`, {});
  await sleep(1500);
  check((await a.asked("home_3d/packs/preview_url")).length === 0, `a tablet leaves the link alone: ${await a.search()}`);
  await a.page.close();
}

for (const [name, how] of [["desktop-dark", {}], ["phone-light", { phone: true, light: true }]]) {
  // the Library's Browse tab, with unsaved edits in the editor
  const a = await open("", how);
  await a.page.evaluate(() => window.check.editor());
  const ed = await a.page.evaluateHandle(() => document.querySelector("fake-ha-panel-custom home-3d-panel").shadowRoot.querySelector("fp3d-editor"));
  await ed.evaluate(async (e) => { e._tool = "furniture"; e._libBrowse = true; if (innerWidth < 600) e._sheet = "full"; await e.updateComplete; });
  const browse = await a.page.waitForFunction((e) => [...e.shadowRoot.querySelectorAll("fp3d-pack-browser")].find((b) => b.shadowRoot?.querySelector("[data-set]")), { timeout: 20000 }, ed).catch(() => null);
  check(!!browse, `${name}: the sets are in the Library`);
  if (browse) {
    await a.shot(`${name}-5-sets`);
    await browse.evaluate((b) => b.shadowRoot.querySelector("[data-set=garden]").click());
    const el = await a.adder();
    await a.page.waitForFunction((x) => x._armed, { timeout: 30000 }, el);
    check((await a.state(el)).button === "Add 2 packs", `${name}: "Add 2 packs"`);
    await a.shot(`${name}-6-set`);
  }
  await a.page.close();
}

{
  // a link that arrives while the editor is open with a change
  const a = await open("", {});
  await a.page.evaluate(() => window.check.editor());
  const before = await a.page.evaluate(() => {
    const p = document.querySelector("fake-ha-panel-custom home-3d-panel");
    const ed = p.shadowRoot.querySelector("fp3d-editor");
    ed.updateFloor({ name: "Renamed floor" });
    return p.data.building.floors.map((f) => f.name).join();
  });
  await a.page.evaluate((q) => { history.pushState(null, "", `${location.pathname}?copies=one${q}${location.hash}`); window.dispatchEvent(new Event("location-changed")); }, FIVE);
  const el = await a.adder();
  await a.page.waitForFunction((x) => x._armed, { timeout: 30000 }, el);
  const names = await a.page.evaluate(() => document.querySelector("fake-ha-panel-custom home-3d-panel").data.building.floors.map((f) => f.name).join());
  check(/Renamed floor/.test(names), `an edit survives the link: ${before} -> ${names}`);
  await a.page.close();
}

await browser.close();
server.close();
process.exit(failed ? 1 : 0);
