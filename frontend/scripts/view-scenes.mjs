// The screens of scripts/render-view.mjs: how to reach each one in the real panel.
// A device with more switched on: the voice button and the statistics line.
export const OWNER = { voice: "1", stats: "1" };
const PLAIN = {};
const V = `const P = H.panel(); const v = P.view3d(); const b = P.data.building;`;
const BAR = `const P = H.panel(); const b = P.renderRoot.querySelector("fp3d-view-bar");`;
const toFloor = async (a, i = 0) => (await a.js(`${V} P._roomId = null; P._floorId = [...b.floors].sort((x, y) => x.elevation - y.elevation)[${i}].id;`), await a.sleep(3000));
const toRoom = async (a) => (await a.js(`${V} const r = b.floors[0].rooms.find((r) => /lounge|living/i.test(r.name)) ?? b.floors[0].rooms[0]; if (b.floors.length > 1) P._floorId = b.floors[0].id; P._roomId = r.id;`), await a.sleep(3500));
const E = `const P = H.panel(); const e = P.renderRoot.querySelector("fp3d-editor"); const f = e.floor;`;
const page = (mode, wait = 2500) => async (a) => (await a.js(`H.panel().${mode === "settings" ? "openSettings()" : `setMode("${mode}")`}`), await a.sleep(wait));
const ed = (code, wait = 1500) => ({ open: { prefs: PLAIN }, async go(a) { await page("editor", 4000)(a); await a.js(`${E} const g = [...e._doc.floors].sort((x, y) => x.elevation - y.elevation)[0]; e.goToRoom(g.id, null);`); await a.sleep(800); await a.js(`${E} ${code}`); await a.sleep(wait); await a.shot(); } });

export const SCENES = {
  view: { open: { prefs: PLAIN }, async go(a) { await a.shot(); } },
  owner: { open: { prefs: OWNER }, async go(a) { await a.shot(); } },
  floor: { open: { prefs: PLAIN }, async go(a) { await a.js(`${V} P._floorId = b.floors[0].id;`); await a.sleep(3000); await a.shot(); } },
  room: { open: { prefs: PLAIN }, async go(a) { await a.js(`${V} const r = b.floors[0].rooms.find((r) => /lounge|living/i.test(r.name)) ?? b.floors[0].rooms[0]; P._floorId = b.floors[0].id; P._roomId = r.id;`); await a.sleep(3500); await a.shot(); } },
  plan2d: { open: { prefs: { ...PLAIN, plan2d: "1" } }, async go(a) { await a.shot(); } },
  walk: { open: { prefs: PLAIN }, async go(a) { await a.js(`${V} await v.startWalk();`); await a.sleep(3500); await a.shot(); } },
  device: { open: { prefs: PLAIN }, async go(a) { await a.js(`${V} P._floorId = b.floors[0].id;`); await a.sleep(2500); await a.js(`${V} const l = b.floors.flatMap((f) => [...f.placements.map((p) => p.entity_id), ...f.furniture.map((x) => x.entity)]).find((id) => /^light/.test(id ?? "")); v._menu = { entity: l, x: innerWidth / 2, y: innerHeight / 2 };`); await a.sleep(2000); await a.shot(); } },
  cards: { open: { prefs: PLAIN }, async go(a) { await a.js(`${V} v.toggleCardsMenu();`); await a.sleep(1500); await a.shot(); } },
  viewmenu: { open: { prefs: PLAIN }, async go(a) { await a.js(`${V} P.setViewOpen(true);`); await a.sleep(1800); await a.shot(); } },
  editor: ed(``),
  "ed-item": ed(`e.selectItem("furniture", f.furniture.find((x) => /sofa/i.test(x.type + x.name))?.id ?? f.furniture[0].id);`, 2500),
  "ed-split": ed(`e.toggleSplit();`, 6000),
  "ed-room": ed(`e.selectItem("room", f.rooms.find((r) => /lounge|living/i.test(r.name)).id);`),
  "ed-window": ed(`e.selectItem("opening", f.openings.find((o) => /window/.test(o.type))?.id ?? f.openings[0].id);`),
  library: ed(`[...H.all("button", e)].find((x) => /library|add item|furniture/i.test(H.name(x)))?.click();`, 2500),
  extensions: { open: { prefs: PLAIN }, async go(a) { await page("extensions", 3500)(a); await a.shot(); } },
  settings: { open: { prefs: PLAIN }, async go(a) { await page("settings", 3500)(a); await a.shot(); } },
  // what the view bar opens
  more: { open: { prefs: OWNER }, async go(a) { await a.js(`${BAR} b.open("more");`); await a.sleep(2000); await a.shot(); } },
  find: { open: { prefs: OWNER }, async go(a) { await a.js(`${BAR} b.open("find");`); await a.sleep(1500); await a.page.keyboard.type("li"); await a.sleep(800); await a.shot(); } },
  now: { open: { prefs: PLAIN }, async go(a) { await a.js(`${BAR} b.open("now");`); await a.sleep(1500); await a.shot(); } },
  day: { open: { prefs: { ...PLAIN, theme: "day" }, dark: false }, async go(a) { await a.shot(); await toFloor(a); await a.shot("day-floor"); await toRoom(a); await a.shot("day-room"); await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("day-more"); } },
  de: { open: { prefs: OWNER, lang: "de" }, async go(a) { await a.shot(); await toFloor(a); await a.shot("de-floor"); await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("de-more"); } },
  rtl: { open: { prefs: OWNER, rtl: true, home: "wide", lang: "de" }, async go(a) { await toFloor(a); await a.shot(); await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("rtl-more"); } },
  // Home Assistant in Hebrew (#770): the page runs from right to left, our texts are English, the names are Hebrew
  hebrew: { open: { prefs: OWNER, rtl: true, home: "hebrew", lang: "he" }, async go(a) {
    await a.shot(); await toFloor(a); await a.shot("hebrew-floor"); await a.js(`${V} P._roomId = b.floors[0].rooms[0].id;`); await a.sleep(3500); await a.shot("hebrew-room"); await a.js(`${V} P._roomId = null;`);
    await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("hebrew-more"); await a.js(`${BAR} b.open(null);`);
    await page("settings", 3500)(a); await a.shot("hebrew-settings");
  } },
  "hebrew-editor": { open: { prefs: PLAIN, rtl: true, home: "hebrew", lang: "he" }, async go(a) {
    await page("editor", 4000)(a); await a.shot();
    const menu = async (name, open, size) => {
      await a.js(`${E} e._toolMenu = null; e._floorMenu = false; ${open}`); await a.sleep(500);
      if (size) { await a.page.setViewport({ ...a.page.viewport(), width: size }); await a.sleep(900); }
      await a.shot(name);
      console.log("MENU", a.variant, a.device, name, await a.js(`${E} const m = e.renderRoot.querySelector(".fp3d-toolbar .fp3d-menu")?.getBoundingClientRect(), c = e.renderRoot.querySelector(".fp3d-editor").getBoundingClientRect(); return m ? [m.left, m.right, "in", c.left, c.right].map((x) => (x.toFixed ? x.toFixed(0) : x)).join(" ") + (m.left >= c.left - 1 && m.right <= c.right + 1 ? " ok" : " OUT") : "no menu";`));
    };
    const wide = a.page.viewport().width;
    await menu("hebrew-menu-more", `e._toolMenu = "more";`); await menu("hebrew-menu-more-small", `e._toolMenu = "more";`, 760); await a.page.setViewport({ ...a.page.viewport(), width: wide }); await a.sleep(900);
    await menu("hebrew-menu-floor", `e._toolMenu = "floor";`); await menu("hebrew-menu-floor-small", `e._toolMenu = "floor";`, 760);
    await a.page.setViewport({ ...a.page.viewport(), width: wide }); await a.sleep(900);
    await a.js(`${E} e._floorMenu = false; e.selectItem("room", f.rooms[0].id);`); await a.sleep(1500); await a.shot("hebrew-editor-room");
  } },
  // the dashboard card and its editor on that page
  "hebrew-card": { open: { prefs: PLAIN, rtl: true, home: "hebrew", lang: "he" }, async go(a) {
    await a.js(`const P = H.panel(), hass = P.hass; P.remove(); document.body.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:16px;height:auto"; const C = customElements.get("home-3d-card"); const c = new C(); c.setConfig({ type: "custom:home-3d-card" }); c.hass = hass; const ed = await C.getConfigElement(); ed.setConfig({ type: "custom:home-3d-card" }); ed.hass = hass; document.body.append(c, ed); globalThis.H.panel = () => c;`);
    await a.sleep(7000); await a.shot();
    console.log("DIR", await a.js(`return [...document.querySelectorAll("home-3d-card, home-3d-card-editor")].map((x) => x.localName + " " + x.dir + " " + x.lang).join(", ");`));
  } },
  contrast: { open: { prefs: { ...PLAIN, theme: "blueprint" } }, async go(a) { await toFloor(a); await a.shot(); await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("contrast-more"); } },
  // long lists: six floors, thirty rooms on one of them, long names
  wide: { open: { prefs: PLAIN, home: "wide", lang: "de" }, async go(a) { await a.shot(); await toFloor(a); await a.shot("wide-floor"); await a.js(`${V} P._roomId = b.floors[0].rooms[17].id;`); await a.sleep(3000); await a.shot("wide-room"); } },
  one: { open: { prefs: PLAIN, home: "one" }, async go(a) { await a.shot(); await toRoom(a); await a.shot("one-room"); } },
  // the household's card with the clock in its corner, favourites, saved views
  household: { open: { prefs: { ...PLAIN, clock: "tr" } }, async go(a) {
    const set = `const id = b.floors.flatMap((f) => f.placements.map((p) => p.entity_id)).filter((x) => /^light|^switch/.test(x)); b.settings.household = { notes: id[0] }; b.settings.favorites = id.slice(0, 3); b.settings.views = ["Morning", "Garden watch"].map((name, i) => ({ id: "v" + i, name, camera: { x: 0, y: 1, z: 0, az: 0.6, pol: 0.9, dist: 30 }, floor_id: null, room_id: null, style: null, layers: null }));`;
    await a.js(`${V} ${set} P.data.building = { ...b }; P.requestUpdate();`); await a.sleep(3000); await a.shot();
    await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("household-more"); await a.js(`${BAR} b.open(null);`);
    await a.js(`${V} v.barDo("central", null);`); await a.sleep(1000); await a.shot("household-central");
  } },
  empty: { open: { prefs: PLAIN, home: "empty" }, async go(a) { await a.shot(); } },
  guest: { open: { prefs: PLAIN, edit: false }, async go(a) { await a.shot(); await a.js(`${BAR} b.open("more");`); await a.sleep(1500); await a.shot("guest-more"); } },
  clean: { open: { prefs: { ...PLAIN, clean: "1" } }, async go(a) { await a.shot(); } },
  check: { open: { prefs: PLAIN }, async go(a) { await a.js(`${BAR} b.open("check");`); await a.sleep(3500); await a.shot(); } },
  covers: { open: { prefs: PLAIN, home: "big" }, async go(a) { await a.js(`${BAR} b.open("covers");`); await a.sleep(1500); await a.shot(); } },
  tt: { open: { prefs: PLAIN }, async go(a) { await a.js(`H.panel().toggleTimeTravel()`); await a.sleep(5000); await toFloor(a); await a.shot(); } },
  // 150 devices (#756)
  big: { open: { prefs: PLAIN, home: "big" }, async go(a) { await a.shot(); await toFloor(a); await a.shot("big-ground"); await toFloor(a, 1); await a.shot("big-first"); await toFloor(a); await toRoom(a); await a.shot("big-room"); } },
  // what the code says of the icons: overlaps between two that show, and what is left out
  pins: { open: { prefs: PLAIN, home: "big" }, async go(a) { for (const i of [0, 1]) { await toFloor(a, i); console.log("PINS", a.device, i, await a.js(`const on = H.all(".fp3d-dev, .fp3d-more").filter((e) => !e.hidden && e.offsetWidth); const r = on.map((e) => e.getBoundingClientRect()); let over = 0; r.forEach((p, i) => r.forEach((q, k) => { if (k > i && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) over++; })); return JSON.stringify({ icons: on.filter((e) => e.matches(".fp3d-dev")).length, numbers: on.filter((e) => e.matches(".fp3d-more")).map((e) => e.title), over });`)); } await a.shot(); } },
  // keys: "/" opens the search with the field focused, arrows and Enter pick, Escape closes and gives the focus back; the rows are one tab stop each
  keys: { open: { prefs: PLAIN }, async go(a) {
    const st = (what) => a.js(`${BAR} let f = P.shadowRoot.activeElement; while (f?.shadowRoot?.activeElement) f = f.shadowRoot.activeElement; return ["${what}", "sheet=" + b.sheet, "focus=" + (f ? H.name(f) : "none"), "floor=" + P._floorId, "room=" + P._roomId].join(" | ");`);
    const say = async (w) => console.log("KEYS", a.variant, a.device, await st(w));
    await a.page.mouse.click(300, 300); await a.sleep(600);
    await a.page.keyboard.press("/"); await a.sleep(900); await say("/");
    await a.page.keyboard.type("main bed"); await a.sleep(400); await a.page.keyboard.press("Enter"); await a.sleep(2500); await say("Enter");
    await a.page.keyboard.press("Escape"); await a.sleep(900); await say("Escape");
    await a.js(`${BAR} b.focusMain();`); await say("focus");
    await a.page.keyboard.press("Enter"); await a.sleep(900); await say("open");
    await a.page.keyboard.press("Escape"); await a.sleep(500); await say("Escape");
    await a.page.keyboard.down("Shift"); for (let i = 0; i < 3; i++) { await a.page.keyboard.press("Tab"); await say("Shift+Tab"); } await a.page.keyboard.up("Shift");
    await a.page.keyboard.press("ArrowRight"); await say("ArrowRight"); await a.page.keyboard.press("Enter"); await a.sleep(1500); await say("Enter");
    await a.js(`${BAR} b.open("more");`); await a.sleep(900);
    console.log("NAMELESS", a.device, await a.js(`${BAR} const l = H.all("button,input", b); return l.filter((x) => !(x.getAttribute("aria-label") || x.textContent.trim())).length + " of " + l.length + "; small: " + l.filter((x) => { const r = x.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 43.5; }).map((x) => H.name(x)).join(", ") + "; cut: " + H.all("button span, button b", b).filter((s) => s.scrollWidth > s.clientWidth + 1 && s.clientWidth).map((s) => s.textContent.trim()).join(", ");`));
  } },
};
