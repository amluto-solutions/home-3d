// Opens the panel at many sizes, in every state that puts something over the picture, and looks that no two parts stand on
// each other, that nothing stands outside the window or under the system's own bars, and that a foldable which opens or
// closes meanwhile keeps what was open and leaves nothing at its old place (#820). On the built bundles, with the demo home.
//   node scripts/layout-check.mjs [--only=750x832,…] [--states=house,room,…] [--shots=folder] [--rtl] [--text=200%] [--look=day]
import { mkdirSync } from "node:fs";
import { DEVICES, done, open, sleep } from "./demo-page.mjs";

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const shots = arg("shots");
if (shots) mkdirSync(shots, { recursive: true });
const SIZES = ["360x740", "370x900", "412x900", "600x900", "700x900", "750x832", "820x1180", "844x390", "1000x700", "1280x800", "1440x900"];
const sizes = arg("only")?.split(",") ?? SIZES;
const states = arg("states")?.split(",") ?? ["house", "floor", "room", "panel", "menupanel", "menu", "maps", "undo", "past", "pastpanel", "settings"];
/** The bars of the system that lie over the page: a phone's and a foldable's (Android's three buttons). */
const safeOf = (w, h) => (Math.min(w, h) < 800 && w < 900 ? { top: h < 500 ? 0 : 38, bottom: h < 500 ? 24 : 48 } : { top: 0, bottom: 0 });
let bad = 0;
const check = (name, wrong) => (console.log(`${wrong.length ? "BAD " : "ok  "} ${name}${wrong.length ? `: ${wrong.join("; ")}` : ""}`), (bad += wrong.length ? 1 : 0));

/** In the page: what stands over the picture, each part with its boxes. */
const PARTS = `(() => {
  const all = (root, path) => { let at = [root]; for (const sel of path) at = at.flatMap((e) => [...(e.shadowRoot ?? e).querySelectorAll(sel)]); return at; };
  const p = document.querySelector("home-3d-panel") ?? document.querySelector("fake-ha-panel-custom home-3d-panel");
  const view = ["fp3d-view3d"], bar = ["fp3d-view-bar"], past = ["fp3d-time-bar"];
  const parts = {
    "the bar": [[...bar, ".line, .tabs"]],
    "the first row": [[...bar, ".head > *"]],
    "the tiles": [[...bar, ".thumb"]],
    "the floors of the bar": [[...bar, ".lift"]],
    "the list of floors": [[...view, ".fp3d-thumbs"]],
    "the rooms at the side": [[...bar, "fp3d-room-column"]],
    "the room's row": [[...view, "fp3d-room-strip", ".row > *"]],
    "the clock and the weather": [[...view, ".fp3d-clockrow, .fp3d-clock"]],
    "the scale": [[...view, "fp3d-heat-scale", ".plate"]],
    "own values": [[...view, ".fp3d-corner > :not(fp3d-heat-scale, .fp3d-clock, .fp3d-clockrow)"]],
    "a warning": [[...view, "fp3d-alert-row", "button"]],
    "the map of the mesh": [[...view, "fp3d-mesh-panel", ".chip"]],
    "the health": [[...view, "fp3d-health-panel", ".chip"]],
    "the zoom": [[...view, "fp3d-view-nav"]],
    "the room's menu": [["fp3d-room-panel"]],
    "the time": [[...past, ".clock"]],
    "the bar of the past": [[...past, ".bar"]],
    menu: [[...bar, "fp3d-view-more, .sheet"]],
  };
  const out = [];
  for (const [name, paths] of Object.entries(parts))
    for (const e of paths.flatMap((path) => all(p, path))) {
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      out.push({ name, l: r.left, t: r.top, r: r.right, b: r.bottom });
    }
  const m = document.querySelector(".fp3d-undo")?.shadowRoot.querySelector("div")?.getBoundingClientRect();
  if (m) out.push({ name: "the message", l: m.left, t: m.top, r: m.right, b: m.bottom });
  // names in the row of rooms and in the list of floors that do not show whole
  const cut = [...all(p, [...bar, "fp3d-chip-row"]).flatMap((row) => { const q = row.shadowRoot.querySelector(".row"), a = q.getBoundingClientRect(); const chips = [...q.querySelectorAll(".chip")].map((c) => c.getBoundingClientRect()); if (row.hasAttribute("none")) return []; const part = chips.filter((c) => c.right > a.left + 1.5 && c.left < a.right - 1.5 && (c.left < a.left - 1.5 || c.right > a.right + 1.5)); const whole = chips.filter((c) => c.left >= a.left - 1.5 && c.right <= a.right + 1.5); return [...(part.length ? ["a room's name is cut"] : []), ...(whole.length < Math.min(2, chips.length) ? ["fewer than two rooms in the row"] : [])]; })];
  for (const row of all(p, [...view, "fp3d-room-strip", ".row"])) if (row.checkVisibility({ visibilityProperty: true }) && row.clientWidth < 160) cut.push("the room's row has no place");
  const lists = out.filter((x) => /floors|rooms at the side/.test(x.name)).length;
  return { out, cut, lists, w: innerWidth, h: innerHeight, open: { floor: p._floorId, room: p._roomId, panel: !!all(p, ["fp3d-room-panel"]).length, menu: !!all(p, [...bar])[0]?.sheet, past: !!p.tt?.active } };
})()`;

/** What is wrong with it. In front of the picture lie the menu, the room's menu and the message: only what they hold counts there. */
function wrong(seen, safe, state) {
  const said = new Set(seen.cut);
  const { out, w, h } = seen;
  if (state === "settings") {
    // the page covers everything else: the message stands at its foot, not above what lies under it
    const m = out.find((x) => x.name === "the message");
    if (!m) said.add("no message over the settings");
    else if (m.b > h - safe.bottom + 1) said.add("the message is under the system's bars");
    else if (m.b < h - safe.bottom - 40) said.add(`the message stands ${Math.round(h - safe.bottom - m.b)} px above the foot of the settings`);
    return [...said];
  }
  for (const [i, a] of out.entries()) {
    if (a.l < -1 || a.r > w + 1 || a.t < -1 || a.b > h + 1) said.add(`${a.name} is outside the window`);
    if (a.t < safe.top - 1 || (a.b > h - safe.bottom + 1 && !/^(the bar|menu|the room's menu|the bar of the past)$/.test(a.name))) said.add(`${a.name} is under the system's bars`);
    for (const b of out.slice(i + 1)) {
      if (a.name === b.name) continue;
      // a phone's menu is a page over everything
      if ((a.name === "menu" || b.name === "menu") && w <= 600) continue;
      if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) said.add(`${a.name} and ${b.name}`);
    }
  }
  if (/^menu/.test(state) && out.some((x) => x.name === "the clock and the weather")) said.add("the clock shows beside the open menu");
  if (!/^menu/.test(state) && seen.lists > 1) said.add("two lists of floors");
  if (/^past/.test(state) && out.some((x) => x.name === "a warning")) said.add("a warning of now in the past");
  return [...said];
}

const run = (page, code) => page.evaluate(`(() => { const p = document.querySelector("home-3d-panel") ?? document.querySelector("fake-ha-panel-custom home-3d-panel"); const bar = p.shadowRoot.querySelector("fp3d-view-bar"); const view = p.shadowRoot.querySelector("fp3d-view3d"); const b = p.data.building; const f = b.floors.find((x) => x.rooms.length > 2) ?? b.floors[0]; const r = f.rooms.find((x) => x.name === "Living room") ?? f.rooms[0]; ${code} })()`);
const STATES = {
  house: `bar.open(null); if (p.tt?.active) bar.do("tt"); p._mesh = false; p._health = false; bar.do("floor", null);`,
  floor: `bar.do("floor", f.id);`,
  room: `bar.do("room", f.id + "|" + r.id);`,
  panel: `p._menuRoom = p._roomId;`,
  menupanel: `p._menuRoom = p._roomId; bar.open("more");`,
  menu: `p._menuRoom = null; bar.open("more");`,
  maps: `bar.open(null); p._mesh = true; p._health = true;`,
  undo: `view.dispatchEvent(new CustomEvent("heat-off")); const m = document.querySelector(".fp3d-undo"); if (m) m.shadowRoot.querySelector("span").textContent = "Reading lamp by the window turned off for now";`,
  past: `p._mesh = false; p._health = false; p._heat = "temperature"; bar.do("tt");`,
  pastpanel: `p._menuRoom = p._roomId;`,
  settings: `p._menuRoom = null; if (p.tt?.active) bar.do("tt"); p._heat = "temperature"; p.openSettings(); const wait = setInterval(() => { if (!p.shadowRoot.querySelector("fp3d-settings-page")?.shadowRoot?.childElementCount) return; clearInterval(wait); view.dispatchEvent(new CustomEvent("heat-off")); }, 100);`,
};
async function size(page, w, h) {
  const safe = safeOf(w, h);
  const cdp = (page.cdp ??= await page.createCDPSession());
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 1300 });
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: safe.top, topMax: safe.top, bottom: safe.bottom, bottomMax: safe.bottom } }).catch(() => undefined);
  return safe;
}
const prefs = { heat: "temperature", clock: "br", ...(arg("look") ? { theme: arg("look") } : {}) };
async function start(w, h) {
  DEVICES.at = { width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 1300 };
  const page = await open("at", { variant: process.env.VIEW_BASE ? "base" : "new", prefs, home: "wide", rtl: process.argv.includes("--rtl") });
  const safe = await size(page, w, h);
  if (arg("text")) await page.evaluate((t) => (document.documentElement.style.fontSize = t), arg("text"));
  return { page, safe };
}
const look = async (page, name, safe, state) => {
  const seen = await page.evaluate(PARTS);
  check(name, wrong(seen, safe, state));
  if (shots) await page.screenshot({ path: `${shots}/${name.replace(/[^\w-]+/g, "_")}.png` });
  return seen;
};

for (const s of sizes) {
  const [w, h] = s.split("x").map(Number);
  const { page, safe } = await start(w, h);
  for (const state of states) {
    await run(page, STATES[state]);
    // the message stays for six seconds
    if (state === "settings") await page.waitForFunction(() => document.querySelector(".fp3d-undo"), { timeout: 20000 }).catch(() => undefined);
    await sleep(state === "undo" ? 900 : state === "settings" ? 1500 : state === "past" ? 5000 : 2200);
    await look(page, `${s} ${state}`, safe, state);
  }
  await page.close();
}

// a foldable: closed, open, closed again, with nothing, a room, a room's menu, a menu, the past
if (!arg("only") || process.argv.includes("--fold")) {
  for (const state of ["house", "room", "panel", "menu", "past"]) {
    const { page } = await start(412, 900);
    if (state === "panel") await run(page, STATES.room), await sleep(1800);
    await run(page, STATES[state]);
    await sleep(state === "past" ? 5000 : 2200);
    const was = (await page.evaluate(PARTS)).open;
    for (const [w, h] of [[750, 832], [412, 900], [750, 832]]) {
      const safe = await size(page, w, h);
      await sleep(1500);
      const now = await look(page, `fold ${state} to ${w}x${h}`, safe, state);
      check(`fold ${state} to ${w}x${h}: what was open is open`, Object.keys(was).filter((k) => was[k] !== now.open[k]));
    }
    await page.close();
  }
}
await done();
console.log(bad ? `${bad} wrong` : "all right");
process.exit(bad ? 1 : 0);
