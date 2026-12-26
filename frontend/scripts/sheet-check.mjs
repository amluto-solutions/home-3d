// Pulls every panel that comes up from the bottom of a phone with a real finger (touch events through the browser's
// own gesture handling, so scrolling competes as on a phone), on the built bundles.
//   node scripts/sheet-check.mjs [--only=room,view,…] [--shots=folder]
import { mkdirSync } from "node:fs";
import { browser, open, sleep } from "./demo-page.mjs";

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const only = arg("only")?.split(",");
const shots = arg("shots");
if (shots) mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (name, ok, more = "") => (console.log(`${ok ? "ok  " : "BAD "} ${name}${more ? ` (${more})` : ""}`), ok || bad++);

/** In the page: the first visible element of a selector, through every open shadow root. */
const DEEP = `(sel) => { const walk = (r) => { for (const e of r.querySelectorAll("*")) { if (e.matches(sel) && e.getClientRects().length) return e; if (e.shadowRoot) { const f = walk(e.shadowRoot); if (f) return f; } } return null; }; return walk(document); }`;
const box = (page, sel) => page.evaluate(`(() => { const e = (${DEEP})(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, top: e.scrollTop }; })()`);
const run = (page, sel, code) => page.evaluate(`(() => { const e = (${DEEP})(${JSON.stringify(sel)}); return e && ((e) => { ${code} })(e); })()`);

/** One finger from a point, `dy` down in `ms`; `hold` ms still before it lets go; `mid`: called while it holds. */
async function finger(page, x, y, dy, ms, { hold = 0, mid } = {}) {
  const c = (page.cdp ??= await page.createCDPSession());
  const at = (type, py) => c.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: py }] });
  await at("touchStart", y);
  const n = Math.max(4, Math.round(ms / 16));
  // not waited for: a finger does not wait for the page either
  const from = Date.now();
  for (let i = 1; i <= n; i++) {
    void at("touchMove", y + (dy * i) / n);
    await sleep(Math.max(0, from + (ms * i) / n - Date.now()));
  }
  if (hold) await sleep(hold);
  const seen = await mid?.();
  await at("touchEnd");
  return seen;
}

/** Pull by `from` (a selector); `inside`: the point in it as shares. */
async function pull(page, from, dy, ms, o = {}) {
  const b = await box(page, from);
  if (!b) throw new Error(`nothing to pull: ${from}`);
  const [sx, sy] = o.at ?? [0.5, 0.5];
  return finger(page, b.x + b.w * sx, b.y + b.h * sy, dy, ms, o);
}

/** The panel moved with the finger, less the first pixels, which the browser and the tap keep. */
const follows = (moved, dy) => moved > dy - 34 && moved <= dy + 1;

const jobs = {
  async room() {
    const page = await open("phone");
    const PANEL = ".fp3d-rp";
    const show = async () => {
      await page.evaluate(`(() => { const p = document.querySelector("home-3d-panel") ?? (${DEEP})("home-3d-panel"); const f = p.data.building.floors; const r = f.flatMap((x) => x.rooms.map((y) => [x.id, y])).filter(([, y]) => y.area_id).sort((a, b) => (b[1].name === "Living room") - (a[1].name === "Living room"))[0]; p._shutRoom = null; p._floorId = r[0]; p._roomId = r[1].id; })()`);
      await sleep(1500);
    };
    await show();
    const full = await box(page, PANEL);
    check("room: the panel is open", !!full, JSON.stringify(full));
    if (!full) return page;
    if (shots) await page.screenshot({ path: `${shots}/room-0.png` });
    const mid = await pull(page, ".fp3d-rp-grab", 90, 500, { hold: 200, mid: async () => (shots && (await page.screenshot({ path: `${shots}/room-1-pull.png` })), box(page, PANEL)) });
    check("room: follows the finger", follows(mid.y - full.y, 90), `${Math.round(mid.y - full.y)} of 90 px`);
    await sleep(500);
    const lower = await box(page, PANEL);
    check("room: a phone keeps room for a few rows: it springs back", lower && Math.abs(lower.y - full.y) < 3, `${lower?.y}`);
    await pull(page, ".fp3d-rp-grab", -160, 400, { hold: 200 });
    await sleep(400);
    const tall = await box(page, PANEL);
    check("room: pulled up it is taller", tall && tall.h > full.h + 30, `${full.h} -> ${tall?.h}`);
    await pull(page, ".fp3d-rp-grab", 70, 500, { hold: 250 });
    await sleep(500);
    const less = await box(page, PANEL);
    check("room: held still lower, it stays there", less.y > tall.y + 30 && less.y < tall.y + 72, `${tall.y} -> ${less.y}`);
    await pull(page, ".fp3d-rp-body", -120, 200);
    await sleep(600);
    const scrolled = await box(page, ".fp3d-rp-body");
    check("room: the list still scrolls", scrolled.top > 20, `${scrolled.top}`);
    await pull(page, ".fp3d-rp-body", 60, 250, { hold: 200 });
    await sleep(500);
    check("room: a list that is scrolled scrolls back, the panel stays", Math.abs((await box(page, PANEL)).y - less.y) < 3);
    await run(page, ".fp3d-rp-body", "e.scrollTop = 0");
    await pull(page, ".fp3d-rp-body", 420, 500, { at: [0.3, 0.1] });
    await sleep(500);
    check("room: pulled from the top of the list it shuts", !(await box(page, PANEL)));
    await show();
    check("room: opens again", !!(await box(page, PANEL)));
    await pull(page, ".fp3d-rp-head h2", 110, 110);
    await sleep(500);
    check("room: a flick on the name shuts it", !(await box(page, PANEL)));
    await show();
    const fold = await box(page, ".fp3d-rp-fold");
    if (fold) {
      await run(page, ".fp3d-rp-fold", "e.click()");
      await sleep(400);
      const low = await box(page, PANEL);
      check("room: folded it is low", low.h < 220, `${low.h}`);
      await pull(page, ".fp3d-rp-fold", -120, 250);
      await sleep(500);
      check("room: folded, a pull up opens the list", (await box(page, PANEL)).h > low.h + 40);
      await run(page, ".fp3d-rp-fold", "e.click()");
      await sleep(400);
      await pull(page, ".fp3d-rp-grab", 80, 90);
      await sleep(500);
      check("room: folded, a flick down shuts it", !(await box(page, PANEL)));
    }
    return page;
  },
  async more() {
    const page = await open("phone");
    for (const sheet of ["more", "find", "covers", "now"]) {
      const show = async () => {
        await run(page, "fp3d-view-bar", `e.open(${JSON.stringify(sheet)})`);
        await sleep(1200);
      };
      const PANEL = "fp3d-view-more .panel, .panel[role=dialog]";
      await show();
      const was = await box(page, PANEL);
      check(`${sheet}: open`, !!was);
      if (!was) continue;
      if (shots) await page.screenshot({ path: `${shots}/more-${sheet}.png` });
      // less than half of it, also of a short list
      const some = Math.round(Math.min(70, was.h * 0.4 + 15));
      const mid = await pull(page, ".pull", some, 400, { hold: 200, mid: async () => (shots && (await page.screenshot({ path: `${shots}/more-${sheet}-pull.png` })), box(page, PANEL)) });
      check(`${sheet}: follows the finger`, follows(mid.y - was.y, some), `${Math.round(mid.y - was.y)}`);
      await sleep(500);
      const back = await box(page, PANEL);
      check(`${sheet}: a short pull springs back`, back && Math.abs(back.y - was.y) < 2);
      await pull(page, ".pull", 130, 130);
      await sleep(500);
      check(`${sheet}: a flick shuts it`, !(await box(page, PANEL)));
    }
    return page;
  },
  async view() {
    const page = await open("phone");
    const panel = () => run(page, "home-3d-panel", "return Object.keys(e).filter((k) => /view/i.test(k)).join()");
    await run(page, "fp3d-view-bar", `e.dispatchEvent(new CustomEvent("bar-do", { detail: { what: "view-settings", value: null }, bubbles: true, composed: true }))`);
    await sleep(1500);
    const was = await box(page, ".vp");
    check("view: open", !!was, was ? "" : await panel());
    if (!was) return page;
    if (shots) await page.screenshot({ path: `${shots}/view.png` });
    const mid = await pull(page, ".vp-head h2", 120, 500, { hold: 200, mid: async () => (shots && (await page.screenshot({ path: `${shots}/view-pull.png` })), box(page, ".vp")) });
    check("view: follows the finger", follows(mid.y - was.y, 120), `${Math.round(mid.y - was.y)}`);
    await sleep(500);
    check("view: springs back", Math.abs((await box(page, ".vp"))?.y - was.y) < 2);
    await pull(page, ".vp-body", 200, 180, { at: [0.5, 0.2] });
    await sleep(500);
    check("view: a flick from the top of the list shuts it", !(await box(page, ".vp")));
    return page;
  },
  async editor() {
    const page = await open("phone");
    await page.evaluate(`(() => { (${DEEP})("home-3d-panel").setMode("editor"); })()`);
    await sleep(5000);
    const SHEET = ".fp3d-sheet[data-sheet]";
    const at = () => run(page, SHEET, "return e.dataset.sheet");
    const show = async (h) => {
      await run(page, "fp3d-editor", `e.showSheet(${JSON.stringify(h)})`);
      await sleep(700);
    };
    await show("half");
    check("editor: half open", (await at()) === "half", String(await at()));
    if (shots) await page.screenshot({ path: `${shots}/editor-half.png` });
    const was = await box(page, SHEET);
    await pull(page, ".fp3d-sheet-grab", -280, 500, { hold: 150 });
    await sleep(500);
    check("editor: pulled up to full", (await at()) === "full", `${await at()} ${(await box(page, SHEET))?.h}`);
    const tall = await box(page, SHEET);
    await pull(page, ".fp3d-sheet-grab", Math.round(tall.h - was.h), 600, { hold: 150 });
    await sleep(500);
    check("editor: pulled down to half", (await at()) === "half", String(await at()));
    check("editor: the stylesheet has the height again", Math.abs((await box(page, SHEET)).h - was.h) < 2 && !(await run(page, SHEET, "return e.style.height")));
    const head = (await box(page, ".fp3d-sheet-head")).h;
    await pull(page, ".fp3d-sheet-grab", Math.round(was.h - head), 600, { hold: 150 });
    await sleep(500);
    check("editor: pulled down to its title", (await at()) === "peek", String(await at()));
    await pull(page, ".fp3d-sheet-grab", -200, 400, { hold: 150 });
    await sleep(500);
    check("editor: from the title up to half", (await at()) === "half", String(await at()));
    await pull(page, ".fp3d-sheet-grab", 330, 200);
    await sleep(500);
    check("editor: a long flick shuts it", !(await box(page, SHEET)));
    await run(page, "fp3d-editor", `e.openToolMenu("build")`);
    await sleep(2500);
    const TOOLS = "fp3d-tool-panel";
    check("tools: open", !!(await box(page, TOOLS)));
    if (shots) await page.screenshot({ path: `${shots}/tools.png` });
    if (await box(page, TOOLS)) {
      await pull(page, `.top`, 180, 160, { at: [0.5, 0.15] });
      await sleep(500);
      check("tools: a flick shuts them", !(await box(page, TOOLS)));
    }
    return page;
  },
};
const names = Object.keys(jobs).filter((n) => !only || only.includes(n));
// one after the other: a second house drawn beside it makes the finger late
for (const n of names) {
  try {
    await (await jobs[n]()).close();
  } catch (e) {
    check(`${n}: ran`, false, e.stack?.slice(0, 400));
  }
}
await browser.close();
console.log(bad ? `${bad} BAD` : "all good");
process.exit(bad ? 1 : 0);
