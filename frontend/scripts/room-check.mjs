// An open room, tried in a real browser (#774 #775 #776): the card and the row of its TV, one icon per TV, and on a phone
// the sheet with the room's devices: how many rows show, that the last one can be reached, and that the space under the
// tab bar is there once. The app of Home Assistant takes the safe areas off the panel's height; a browser does not.
//   node scripts/room-check.mjs [tiny phone large tablet desktop] [--only=sheet|tv] [--shots=folder] [--base]
// --base: another build (VIEW_BASE, its frontend folder), to see what was wrong before.
import { mkdirSync } from "node:fs";
import { DEVICES, HELP, done, open, sleep } from "./demo-page.mjs";

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7);
const shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
const variant = args.includes("--base") ? "base" : "new";
const which = args.filter((a) => !a.startsWith("--"));
if (shots) mkdirSync(shots, { recursive: true });
let bad = 0;
let good = 0;

const PAGE = `
globalThis.R = {
  view: () => H.all("fp3d-view3d")[0],
  panel: () => H.all("fp3d-room-panel")[0],
  open(id) { const p = H.panel(); const f = p.data.building.floors.find((f) => f.rooms.some((r) => r.id === id)); p._floorId = f?.id ?? null; p._roomId = id; },
  box(el) { const r = el?.getBoundingClientRect(); return r && r.width ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null; },
  set: (id, state, attributes = {}) => window.home3dDemo.fake.patch({ [id]: { state, attributes } }),
  cards: () => R.view()._holos.map((c, i) => [c, R.view().renderRoot.querySelector('.fp3d-holo[data-holo="' + i + '"]')]).filter(([, e]) => e && !e.hidden).map(([c, e]) => ({ name: c.name, id: c.media?.id ?? c.kind, text: e.textContent.replace(/\\s+/g, " ").trim(), box: R.box(e) })),
  pins: () => [...R.view().renderRoot.querySelectorAll(".fp3d-dev")].filter((e) => !e.hidden && e.getBoundingClientRect().width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => ({ name: H.name(e), text: e.textContent.replace(/\\s+/g, " ").trim(), box: R.box(e), dim: e.classList.contains("fp3d-dev-dim") })),
  /** The sheet: what of its list is on screen and on top. */
  sheet() {
    const p = R.panel(), s = p.shadowRoot, body = s.querySelector(".fp3d-rp-body"), rows = [...s.querySelectorAll(".fp3d-rp-body .fp3d-rp-row, .fp3d-rp-body .fp3d-rp-tv")];
    const bar = H.all("fp3d-view-bar")[0]?.shadowRoot, foot = R.box(bar?.querySelector(".foot")), dock = R.box(bar?.querySelector(".dock")), first = R.box(bar?.querySelector(".rows"));
    return { open: !p.compact, body: R.box(body), sheet: R.box(s.querySelector(".fp3d-rp")), foot, dock, slots: Math.max(0, ...[...(bar?.querySelectorAll(".dock .slot") ?? [])].map((e) => R.box(e)?.y1 ?? 0)), rows: rows.filter((r) => H.seen(r.querySelector(".fp3d-rp-name") ?? r)).length, of: rows.length, host: R.box(H.panel()), h: innerHeight, saved: p.parentElement.style.getPropertyValue("--fp3d-sheet-h"), clip: body.scrollHeight - body.clientHeight, view: R.box(R.view()) };
  },
};`;

const TV_ID = "media_player.bedroom_screen";
const BED = "room_eb8e91vy";
const LOUNGE = "room_qny9ewzk";
const LOOKS = { dark: {}, contrast: { theme: "blueprint" } };
const check = (name, ok, more = "") => {
  ok ? good++ : bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${JSON.stringify(more)}`}`);
};
const meet = (a, b) => !!a && !!b && a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
const start = async (device, prefs) => {
  const page = await open(device, { variant, home: "tv", prefs });
  await page.evaluate(HELP);
  await page.evaluate(PAGE);
  return page;
};
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${variant === "base" ? "before" : "after"}-${name}.png` });

/** The phone's sheet: `inset` px under the page, by the browser alone or taken off by Home Assistant's app as well. */
async function sheet(device, look) {
  const page = await start(device, LOOKS[look]);
  const cdp = await page.createCDPSession();
  // Home Assistant's app: its variable, and the panel's own height as in Home Assistant
  await page.evaluate(() => {
    const css = document.createElement("style");
    css.id = "app";
    css.textContent = ":root { --safe-area-inset-bottom: env(safe-area-inset-bottom, 0px) } home-3d-panel { height: calc(100dvh - var(--safe-area-inset-bottom)) !important }";
    document.head.append(css);
  });
  await page.evaluate((r) => R.open(r), BED);
  await sleep(2500);
  for (const [inset, app] of [[0, false], [34, false], [34, true]]) {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: inset, bottomMax: inset } });
    await page.evaluate((on) => (document.getElementById("app").disabled = !on), app);
    const at = `${device} ${look} inset ${inset}${app ? " in the app" : ""}`;
    for (const low of [false, true]) {
      // the height a pull on the folded sheet saved before
      await page.evaluate((l) => { const p = R.panel(); p.sheetSizer.frac = l ? 0.2 : null; p.sheetSizer.apply(); p.compact = false; }, low);
      await sleep(400);
      const s = await page.evaluate(() => R.sheet());
      check(`${at}${low ? ", saved low" : ""}: at least three rows show`, s.rows >= 3, s);
      check(`${at}${low ? ", saved low" : ""}: the sheet stands on the rows of rooms and leaves the clock free`, Math.abs(s.sheet.y1 - s.foot.y0) <= 3 && s.sheet.y0 >= 75, s);
      if (low) check(`${at}: the list scrolls to its last row`, await page.evaluate(() => { const b = R.panel().shadowRoot.querySelector(".fp3d-rp-body"); b.scrollTop = 1e6; const rows = b.querySelectorAll(".fp3d-rp-row"); const r = H.seen(rows[rows.length - 1].querySelector(".fp3d-rp-name")); b.scrollTop = 0; return r; }));
      else {
        check(`${at}: the space at the foot is there once`, Math.abs(s.h - s.slots - inset) <= 1, s.h - s.slots);
        if (app || !inset) await shot(page, `${device}-${look}${app ? "-app" : ""}-list-open`);
      }
    }
    await page.evaluate(() => (R.panel().compact = true));
    await sleep(400);
    const s = await page.evaluate(() => R.sheet());
    const text = await page.evaluate(() => R.panel().shadowRoot.querySelector(".fp3d-rp-fold").textContent);
    check(`${at}: folded it says "Show devices" and is at most 120 px high`, /Show devices/.test(text) && s.sheet.y1 - s.sheet.y0 <= 120, s.sheet);
    if (app || !inset) await shot(page, `${device}-${look}${app ? "-app" : ""}-list-folded`);
  }
  await page.close();
}

/** The TV of the open room: its card, its one icon, its row. */
async function tv(device, look) {
  const phone = device === "phone";
  const page = await start(device, { ...LOOKS[look], ...(phone ? { room_fold: "1" } : {}) });
  const at = `${device} ${look}`;
  const now = () => page.evaluate(() => ({ cards: R.cards(), pins: R.pins().filter((p) => !p.dim), row: [...R.panel().shadowRoot.querySelectorAll(".fp3d-rp-tv")].map((e) => e.textContent.replace(/\s+/g, " ").trim()), panel: R.box(R.panel().shadowRoot.querySelector(".fp3d-rp")), clock: R.box(H.all(".fp3d-clock")[0]), foot: R.box(H.all("fp3d-view-bar")[0]?.shadowRoot.querySelector(".foot")) }));
  await shot(page, `${device}-${look}-house`);
  await page.evaluate((r) => R.open(r), BED);
  await sleep(3000);
  const states = { on: ["on", { source: "TV/HDMI" }], playing: ["playing", { media_title: "Sample Film", app_name: "Films" }], off: ["off", { source: null, media_title: null, app_name: null }], unavailable: ["unavailable", {}] };
  for (const [name, [state, more]] of Object.entries(states)) {
    await page.evaluate((id, s, a) => R.set(id, s, a), TV_ID, state, more);
    // gone only when none of its players answers
    await page.evaluate((s) => R.set("media_player.bedroom_queue", s), name === "unavailable" ? name : "idle");
    await sleep(1600);
    const n = await now();
    const says = { on: "TV/HDMI", playing: "Sample Film", off: "Off", unavailable: "Unavailable" }[name];
    if (name === "unavailable") check(`${at}, ${name}: no card, one icon that says so`, n.cards.length === 0 && n.pins.filter((p) => /Bedroom TV/.test(p.name)).length === 1 && n.pins.every((p) => !/Idle|frame/i.test(p.name)) && /Unavailable/.test(n.pins[0]?.text), n);
    else {
      const c = n.cards.find((c) => c.name === "Bedroom TV");
      check(`${at}, ${name}: the TV's card shows and says ${says}; no icon behind it`, n.cards.length === 1 && c?.text.includes(says) && !n.pins.some((p) => /TV|frame|queue|stick/i.test(p.name)), n);
      check(`${at}, ${name}: the card is clear of the panel, the clock and the rows`, !!c && ![n.panel, n.clock, n.foot].some((b) => meet(c.box, b)), n);
    }
    check(`${at}, ${name}: one row in the panel`, phone || (n.row.length === 1 && n.row[0].startsWith("Bedroom TV") && n.row[0].includes(says)), n.row);
    await shot(page, `${device}-${look}-room-tv-${name}`);
  }
  await page.evaluate((id) => R.set(id, "on", { source: "TV/HDMI" }), TV_ID);
  // closed by hand: the icon takes its place, once
  await page.evaluate(() => R.view().setCards(["media_player.bedroom_screen"], false));
  await sleep(1200);
  let n = await now();
  check(`${at}: closed by hand no card, one icon`, n.cards.length === 0 && n.pins.filter((p) => /TV|frame|queue|stick/i.test(p.name)).length === 1, n);
  await shot(page, `${device}-${look}-room-card-closed`);
  await page.evaluate(() => R.view().setCards(["media_player.bedroom_screen"], true));
  await page.evaluate(() => R.view().flipCards(false));
  await sleep(1200);
  n = await now();
  check(`${at}: the Cards button off: no card, one icon`, n.cards.length === 0 && n.pins.filter((p) => /TV|frame|queue|stick/i.test(p.name)).length === 1, n);
  await page.evaluate(() => R.view().flipCards(true));
  // its row opens the TV view, over the sheet too
  await page.evaluate(() => { const p = R.panel(); p.compact = false; });
  await sleep(500);
  await page.evaluate(() => R.panel().shadowRoot.querySelector(".fp3d-rp-tv")?.click());
  await sleep(1500);
  check(`${at}: the row opens the TV view, on top of the panel`, await page.evaluate(() => { const v = H.all("fp3d-tv-view")[0]; const b = v && H.button("Close", v); return !!b && H.seen(b); }));
  await shot(page, `${device}-${look}-tv-view`);
  await page.evaluate(() => R.view().zoomTo(null));
  await page.evaluate((r) => { R.panel().compact = !!R.panel().collapsible; R.open(r); }, LOUNGE);
  await sleep(3000);
  n = await now();
  check(`${at}: another room shows its own cards alone`, n.cards.length > 0 && !n.cards.some((c) => c.name === "Bedroom TV"), n.cards);
  await page.evaluate(() => R.view().flipCards(false));
  await sleep(1200);
  n = await now();
  const [bar, screen] = [n.pins.find((p) => /soundbar/i.test(p.name)), n.pins.find((p) => /tv/i.test(p.name))];
  check(`${at}: a TV and its soundbar: two icons, clear of each other`, !!bar && !!screen && !meet(bar.box, screen.box), n.pins);
  await shot(page, `${device}-${look}-lounge-soundbar`);
  await page.close();
}

const all = which.length ? which : ["tiny", "phone", "large", "tablet", "desktop"];
for (const device of all)
  for (const look of Object.keys(LOOKS)) {
    if (only !== "tv" && DEVICES[device].width < 600) await sheet(device, look);
    if (only !== "sheet" && device !== "tiny" && device !== "large") await tv(device, look);
  }
console.log(`${good} ok, ${bad} failed`);
await done();
process.exitCode = bad ? 1 : 0;
