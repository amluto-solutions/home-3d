// The rule of the glass cards (#758-#763), tried in a real browser: a click does something one can see, nothing moves by
// itself, one window at a time, ✕ and Escape close it wherever the focus is, and nothing lies outside the view.
//   node scripts/cards-check.mjs [desktop small phone sidebar] [--only=part of a name] [--shots=folder]
// --base: another build (VIEW_BASE, its frontend folder), to see what was wrong before.
import { mkdirSync } from "node:fs";
import { DEVICES, HELP, done, open, sleep } from "./demo-page.mjs";

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7);
const shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
const which = args.filter((a) => !a.startsWith("--"));
if (shots) mkdirSync(shots, { recursive: true });
let bad = 0;
let good = 0;

const PAGE = `
globalThis.C = {
  view: () => H.all("fp3d-view3d")[0],
  root: () => C.view().renderRoot,
  el: (i) => C.root().querySelector('.fp3d-holo[data-holo="' + i + '"]'),
  box(el) { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; },
  top(x, y) { let h = document.elementFromPoint(x, y); while (h?.shadowRoot) { const n = h.shadowRoot.elementFromPoint(x, y); if (!n || n === h) break; h = n; } return h; },
  in(el, h) { for (let n = h; n; n = n.assignedSlot ?? n.parentNode ?? n.host) if (n === el) return true; return false; },
  /** A point of the card (or of a part of it) that a pointer reaches, away from its buttons. */
  spot(el, plain = true) {
    const r = el.getBoundingClientRect();
    for (const fy of [0.5, 0.7, 0.35, 0.85, 0.2, 0.95]) for (const fx of [0.5, 0.3, 0.7, 0.15, 0.85]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      const h = C.top(x, y);
      if (h && C.in(el, h) && !(plain && h.closest("button:not(.fp3d-holo-htext),input,a"))) return { x, y };
    }
    return null;
  },
  cards() {
    const v = C.view();
    return v._holos.map((c, i) => { const e = C.el(i); return { i, kind: c.kind, name: c.name, tag: !!c.bin, hidden: !e || e.hidden, ...(e ? C.box(e) : {}), at: e ? C.spot(e) : null, m: e?.style.transform, big: !!e?.querySelector(".fp3d-holo-more"), small: !!e?.classList.contains("fp3d-holo-min") }; });
  },
  /** What is open over the house. */
  windows() {
    const v = C.view();
    const p = H.panel();
    const seen = [...C.root().querySelectorAll("fp3d-card-zoom, fp3d-tv-view, fp3d-device-popup, fp3d-device-sheet, .fp3d-gang-menu, .fp3d-bin-info, .fp3d-sheet, fp3d-cards-menu, .fp3d-central, fp3d-rack-view, .fp3d-rack-view-box")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => (e.tagName + (typeof e.className === "string" && e.className ? "." + e.className.split(" ").pop() : "")).toLowerCase());
    if (p._barSheet) seen.push("sheet:" + p._barSheet);
    if (p._viewOpen) seen.push("view-panel");
    if (p._stylesOpen) seen.push("styles");
    return seen;
  },
  zoomName: () => { const z = C.root().querySelector("fp3d-card-zoom"); return z ? (z.name ?? z.shadowRoot?.textContent ?? "").trim() : null; },
  over() {
    const v = C.view();
    return [...(v.overView?.() ?? []), ...C.root().querySelectorAll(".fp3d-clock, .fp3d-corner > *, .fp3d-hh")].filter((e) => e && e.getBoundingClientRect().width > 1).map((e) => ({ name: (e.className || e.tagName).toString(), ...C.box(e) }));
  },
  stage: () => C.box(C.root().querySelector(".fp3d-stage")),
  set(changes) {
    const p = H.panel();
    const states = { ...p.hass.states };
    for (const [id, s] of Object.entries(changes)) states[id] = { ...states[id], ...(typeof s === "object" ? s : { state: String(s) }), last_updated: new Date().toISOString() };
    p.hass = { ...p.hass, states };
  },
  orbit(patch) { const v = C.view().viewer; const o = v.getView(); v.flyTo({ ...o, ...patch }, 1); return o; },
};`;

/** Before each check: nothing is open. */
let ready = null;

/** Runs one check; it throws what is wrong. */
async function check(where, name, fn) {
  if (only && !name.includes(only)) return;
  try {
    await ready?.();
    await fn();
    good++;
    console.log(`ok   ${where}: ${name}`);
  } catch (e) {
    bad++;
    console.log(`FAIL ${where}: ${name}\n       ${String(e.message ?? e).split("\n").slice(0, 6).join("\n       ")}`);
  }
}
const must = (cond, text) => {
  if (!cond) throw new Error(text);
};
/** The same card in a later list (a tag may have come or gone meanwhile). */
const same = (list, c) => list.find((q) => q.kind === c.kind && q.name === c.name) ?? { hidden: true };
const near = (a, b, d) => Math.abs(a - b) <= d;

for (const where of which.length ? which : ["desktop", "small", "phone", "sidebar"]) {
  const device = where === "sidebar" ? "desktop" : where;
  const touch = !!DEVICES[device].hasTouch;
  ready = null;
  const page = await open(device, { home: "cards", sidebar: where === "sidebar", variant: args.includes("--base") ? "base" : "new" });
  await page.evaluate(HELP);
  await page.evaluate(PAGE);
  await page.evaluate(() => addEventListener("hass-more-info", (e) => (globalThis.asked = e.detail.entityId)));
  const cards = () => page.evaluate(() => C.cards());
  const windows = () => page.evaluate(() => C.windows());
  const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const away = async () => {
    if (!touch) await page.mouse.move(DEVICES[device].width / 2, 3);
    for (let i = 0; i < 5 && (await windows()).length; i++) {
      await page.keyboard.press("Escape");
      await sleep(250);
    }
    must(!(await windows()).length, `still open: ${await windows()}`);
  };
  ready = () => away().catch(() => undefined);
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${where}-${name}.png` });
  const find = async (kind, name) => {
    const c = (await cards()).find((q) => q.kind === kind && (!name || q.name === name) && !q.hidden);
    must(c, `no ${kind} card shows`);
    must(c.at, `the ${kind} card "${c.name}" cannot be reached with a pointer (${JSON.stringify(c)})`);
    return c;
  };
  // the ground floor, where most of the devices are; the start view for the whole house
  await page.evaluate(() => (C.start = C.view().viewer.getView()));
  /** Looks at the house from `turn` further round, `r` times as far away. */
  const look = (r, turn = 0) => page.evaluate((r, turn) => C.view().viewer.flyTo({ ...C.start, radius: C.start.radius * r, theta: C.start.theta + turn }, 1), r, turn);
  const close = (r) => look(r).then(() => sleep(600)).then(() => still());

  /** Where a card's device is and the free space, for the word of a failure. */
  const seat = (i) => page.evaluate((i) => { const p = C.view().cards?.placer; if (!p) return ""; const a = p.anchors[i]; return JSON.stringify([Math.round(a.x * 10) / 10, Math.round(a.y * 10) / 10, p.over.map((b) => [b.x0, b.y0, b.x1, b.y1].map(Math.round).join(" "))]); }, i);
  /** Whether a card would still fit where it was, with the size it has now: only one that does not may move. */
  const fits = async (was, now) => {
    const { over, stage } = await page.evaluate(() => ({ over: C.over(), stage: C.stage() }));
    const b = { x: was.x, y: was.y, w: now.w, h: now.h };
    return b.x + b.w <= stage.x + stage.w - 10 && b.y + b.h <= stage.y + stage.h - 10 && !over.some((o) => b.x < o.x + o.w + 14 && b.x + b.w > o.x - 14 && b.y < o.y + o.h + 14 && b.y + b.h > o.y - 14);
  };
  /** Waits until the house stands: on a busy computer the camera flies for longer. */
  const still = async () => {
    let was = "";
    for (let k = 0; k < 20; k++) {
      const now = await page.evaluate(() => (C.view().cards?.placer.anchors ?? []).map((a) => `${Math.round(a.x)},${Math.round(a.y)}`).join());
      if (now === was) return;
      was = now;
      await sleep(400);
    }
  };

  await check(where, "every kind of card is there", async () => {
    const kinds = new Set((await cards()).map((c) => c.kind));
    for (const k of ["main", "device", "media", "car", "rack", "bin", "printer"]) must(kinds.has(k), `no card of the kind ${k}`);
    await shot("house");
  });

  await check(where, "a card is readable from every side and never changes sides (#758)", async () => {
    await close(0.7);
    const side = {};
    for (let k = 0; k <= 36; k++) {
      await look(0.7, (k * Math.PI) / 18);
      await sleep(330);
      const now = await page.evaluate(() => C.view()._holos.map((c, i) => { const e = C.el(i); const l = C.root().querySelector('.fp3d-holo-link[data-holo="' + i + '"] circle'); return { name: c.name, tag: !!c.bin, on: !e.hidden, flip: new DOMMatrix(getComputedStyle(e).transform).a, ax: Number(l?.getAttribute("cx") ?? 0), stage: C.stage(), over: C.over(), ...C.box(e) }; }));
      for (const c of now) {
        if (!c.on || c.tag) continue;
        must(c.flip > 0, `${c.name} is mirrored at step ${k}`);
        // it keeps its side of its device
        const x = c.x - c.stage.x;
        const d = x - c.ax;
        // (what lies over the view, and its edges, push it aside)
        const held = [...c.over, { x: c.stage.x, y: c.stage.y, w: c.stage.w, h: 0 }, { x: c.stage.x + c.stage.w, y: c.stage.y, w: 0, h: c.stage.h }].some((o) => c.x < o.x + o.w + 16 && c.x + c.w > o.x - 16 && c.y < o.y + o.h + 16 && c.y + c.h > o.y - 16);
        if (held) {
          delete side[c.name];
          continue;
        }
        must(!(c.name in side) || Math.abs(d - side[c.name]) < 60, `${c.name} jumps from ${Math.round(side[c.name])} to ${Math.round(d)} of its device at step ${k}`);
        side[c.name] = d;
      }
    }
  });

  const inside = async (radii) => {
    let shown = 0;
    for (const r of radii)
      for (let k = 0; k < 8; k++) {
        await look(r, (k * Math.PI) / 4);
        await sleep(450);
        const { list, over, stage } = await page.evaluate(() => ({ list: C.cards(), over: C.over(), stage: C.stage() }));
        for (const c of list) {
          if (c.hidden) continue;
          if (c.tag) {
            // a tag is whole or on its way out with its bin
            const a = await page.evaluate((i) => C.view().cards?.placer.spot(i) ?? { x: -1, y: -1 }, c.i);
            const seen = a.x > 8 && a.x < stage.w - 8 && a.y > 8 && a.y < stage.h - 8;
            must(!seen || (c.x >= stage.x - 1 && c.x + c.w <= stage.x + stage.w + 1), `the tag ${c.name} is cut off at radius ${r}, side ${k}`);
            continue;
          }
          shown++;
          must(c.x >= stage.x - 1 && c.y >= stage.y - 1 && c.x + c.w <= stage.x + stage.w + 1 && c.y + c.h <= stage.y + stage.h + 1, `${c.name} at radius ${r}, side ${k} leaves the view: ${JSON.stringify([c.x, c.y, c.w, c.h].map(Math.round))}`);
          for (const o of over) must(c.x >= o.x + o.w || c.x + c.w <= o.x || c.y >= o.y + o.h || c.y + c.h <= o.y, `${c.name} at radius ${r}, side ${k} lies under ${o.name}`);
        }
      }
    must(shown, "no card showed");
  };
  await check(where, "every card lies inside the view and clear of what is over it, from every side (#762)", () => inside([1, 0.55, 0.3]));
  await close(0.7);

  await check(where, "a click on each card does something one can see and moves no card (#760 #762)", async () => {
    for (const { kind, name } of await cards()) {
      const list = await cards();
      const c = list.find((q) => q.kind === kind && q.name === name);
      if (!c || c.hidden) continue;
      if (!c.at) {
        console.log(`     (${name} lies behind another card)`);
        continue;
      }
      const anchor = await Promise.all(list.map((q) => seat(q.i)));
      await press(c.at.x, c.at.y);
      await sleep(700);
      const open = await windows();
      if (kind === "bin" && !open.length) {
        // a plant's or a mailbox's own details are Home Assistant's
        must(await page.evaluate(() => globalThis.asked), `${name}: nothing opened`);
        continue;
      }
      if (kind === "main" && device !== "phone") {
        const now = same(await cards(), c);
        must(now.h !== c.h, "the solar card did not change its size");
        must(!open.length, `the solar card opened ${open}`);
      } else {
        must(open.length === 1, `${name}: ${open.length ? open : "nothing"} opened`);
        if (kind !== "bin") must(open[0].startsWith("fp3d-card-zoom") || open[0].startsWith("fp3d-tv"), `${name} opened ${open}`);
        await shot(`open-${kind}`);
      }
      const after = await cards();
      for (const o of list) {
        const n = same(after, o);
        if (o.hidden || n.hidden || o.tag) continue;
        if (o !== c) must(near(o.x, n.x, 1.5) && near(o.y, n.y, 1.5), `${o.name} moved by a click on ${name}: ${Math.round(n.x - o.x)}, ${Math.round(n.y - o.y)}; ${JSON.stringify([o, n].map((q) => [q.x, q.y, q.w, q.h].map(Math.round)))}, ${anchor[o.i]} -> ${await seat(n.i)}`);
      }
      await away();
      await sleep(400);
    }
  });

  await check(where, "the pointer alone changes nothing (#763)", async () => {
    if (touch) return;
    const before = await cards();
    for (const c of before) {
      if (c.hidden || !c.at || c.tag) continue;
      await page.mouse.move(c.at.x, c.at.y, { steps: 3 });
      await sleep(500);
      const now = await cards();
      for (const o of before) {
        const n = same(now, o);
        if (!n.hidden) must(near(o.x, n.x, 1.5) && near(o.y, n.y, 1.5) && o.small === n.small && o.big === n.big, `${o.name} changed with the pointer on ${c.name}: ${JSON.stringify([o, n])}`);
      }
      must(!(await windows()).length, `the pointer opened ${await windows()}`);
    }
    await page.mouse.move(DEVICES[device].width / 2, 3);
  });

  await check(where, "the solar card goes round its three sizes, keeps the last one after a reload, and grows from its corner (#763 #762)", async () => {
    if (device === "phone") return;
    const sizes = [];
    let c = await find("main");
    for (let k = 0; k < 3; k++) {
      await press(c.at.x, c.at.y);
      await sleep(900);
      const n = await find("main");
      sizes.push(n.small ? "small" : n.big ? "details" : "normal");
      const { stage, over } = await page.evaluate(() => ({ stage: C.stage(), over: C.over() }));
      must(n.x >= stage.x && n.y >= stage.y && n.x + n.w <= stage.x + stage.w && n.y + n.h <= stage.y + stage.h, `not inside: ${JSON.stringify([n.x, n.y, n.w, n.h].map(Math.round))}`);
      for (const o of over) must(n.x >= o.x + o.w || n.x + n.w <= o.x || n.y >= o.y + o.h || n.y + n.h <= o.y, `lies under ${o.name}`);
      c = n;
    }
    must(new Set(sizes).size === 3, `sizes: ${sizes}`);
    while (!(await find("main")).small) {
      c = await find("main");
      await press(c.at.x, c.at.y);
      await sleep(600);
    }
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
    await sleep(6000);
    await page.evaluate(HELP);
    await page.evaluate(PAGE);
    await page.evaluate(() => (C.start = C.view().viewer.getView()));
    must((await cards()).find((q) => q.kind === "main").small, "the small size is gone after a reload");
    await close(0.7);
    c = await find("main");
    if (!touch) {
      await page.mouse.move(c.at.x, c.at.y);
      await sleep(900);
      must((await find("main")).small, "it grew under the pointer");
    }
    await press(c.at.x, c.at.y);
    await sleep(500);
  });

  await check(where, "at each edge every size of a card lies inside the view and the click moves it no further than it must (#762)", async () => {
    for (const [dx, dz] of [[9, 0], [-9, 0], [0, 9], [0, -9], [7, 7], [-7, -7]]) {
      await page.evaluate((dx, dz) => { const target = C.start.target.clone(); target.x += dx; target.z += dz; C.view().viewer.flyTo({ ...C.start, target, radius: C.start.radius * 0.45 }, 1); }, dx, dz);
      // the roof lifts as the camera comes close
      await sleep(2000);
      await still();
      for (const card of (await cards()).filter((c) => !c.hidden && !c.tag)) {
        const home = same(await cards(), card);
        for (let size = 0; size < 3; size++) {
          const was = same(await cards(), card);
          if (was.hidden) continue;
          const from = await seat(was.i);
          await page.evaluate((i) => C.view().sizeStep(C.view()._holos[i]), was.i);
          await sleep(420);
          const now = same(await cards(), card);
          if (now.hidden) continue;
          const { over, stage } = await page.evaluate(() => ({ over: C.over(), stage: C.stage() }));
          must(now.x >= stage.x && now.y >= stage.y && now.x + now.w <= stage.x + stage.w && now.y + now.h <= stage.y + stage.h, `${now.name} leaves the view at ${dx}, ${dz}: ${JSON.stringify([now.x, now.y, now.w, now.h].map(Math.round))}`);
          for (const o of over) must(now.x >= o.x + o.w || now.x + now.w <= o.x || now.y >= o.y + o.h || now.y + now.h <= o.y, `${now.name} lies under ${o.name} at ${dx}, ${dz}`);
          // it moved only if it would not have fitted where it was
          // (one that moved in to grow goes back to where it was)
          if ((!near(was.x, now.x, 2) || !near(was.y, now.y, 2)) && !(near(home.x, now.x, 3) && near(home.y, now.y, 3))) {
            must(!(await fits(was, now)), `${now.name} moved by ${Math.round(now.x - was.x)}, ${Math.round(now.y - was.y)} without need at ${dx}, ${dz}, size ${size}: ${JSON.stringify([was, now].map((q) => [q.x, q.y, q.w, q.h].map(Math.round)))}, ${from} -> ${await seat(now.i)}`);
          }
        }
        // back to the size it had (three steps are one too many for a card with two)
        await page.evaluate((name) => { const v = C.view(); const c = v._holos.find((q) => q.name === name); v.cardSizes.set(c.kind, c.kind + "|" + (c.rule ?? ""), c.kind === "rack" ? 0 : 1); v.requestUpdate(); }, card.name);
        await sleep(420);
      }
    }
    await close(0.7);
  });

  await check(where, "Back closes the open window, also after one window took the place of another (#761)", async () => {
    await page.evaluate(() => { const v = C.view(); v._menu = { entity: "light.sample_lounge_ceiling", x: 200, y: 300 }; });
    await sleep(500);
    await page.evaluate(() => { const v = C.view(); v.zoomTo(v._holos.find((c) => c.kind === "printer")); });
    await sleep(700);
    must((await windows()).join() === "fp3d-card-zoom", `open: ${await windows()}`);
    await page.evaluate(() => history.back());
    await sleep(600);
    must(!(await windows()).length, `Back left ${await windows()}`);
    must(await page.evaluate(() => !!C.view()), "Back left the page");
  });

  await check(where, "a card in use stays where it is while values change and the house turns (#762)", async () => {
    if (touch) return;
    const c = await find("printer");
    await page.mouse.move(c.at.x, c.at.y);
    await sleep(200);
    let was = c;
    for (let k = 0; k < 8; k++) {
      await page.evaluate((k) => {
        C.set({ "sensor.cards_print_progress": 43 + k, "sensor.cards_print_job": k % 2 ? "A much longer name for a job that takes two lines on the card" : "Clip", "sensor.cards_washer_power": k % 2 ? 12345 : 3, "media_player.sample_lounge_tv": k % 2 ? "playing" : "off" });
        C.orbit({ theta: C.view().viewer.getView().theta + 0.02 });
      }, k);
      await sleep(160);
      const n = same(await cards(), c);
      if (!near(n.x, was.x, 1) || !near(n.y, was.y, 1)) must(!(await fits(was, n)), `it moved by ${Math.round(n.x - was.x)}, ${Math.round(n.y - was.y)} at step ${k}: ${JSON.stringify([was, n].map((q) => [q.x, q.y, q.w, q.h].map(Math.round)))}`);
      was = n;
    }
    await page.mouse.move(DEVICES[device].width / 2, 3);
    await sleep(400);
  });

  await check(where, "a card that comes or goes makes no other card blink or move (#762)", async () => {
    await still();
    await sleep(500);
    const lost = await page.evaluate(async () => {
      const v = C.view();
      const all = v._holos;
      const at = () => v.renderRoot.querySelectorAll(".fp3d-stage .fp3d-holo[data-holo]");
      const seen = () => Object.fromEntries([...at()].flatMap((e) => { const c = v._holos[Number(e.dataset.holo)]; const r = e.getBoundingClientRect(); return e.hidden || !c || c.kind === "bin" ? [] : [[c.kind + c.name, [Math.round(r.left), Math.round(r.top)]]]; }));
      const was = seen();
      const out = [];
      for (const list of [all.filter((c) => c.kind !== "device"), all]) {
        v._holos = list;
        await v.updateComplete;
        // before the browser paints
        const now = seen();
        for (const c of list) {
          const k = c.kind + c.name;
          if (c.kind !== "device" && was[k] && (!now[k] || Math.abs(now[k][0] - was[k][0]) + Math.abs(now[k][1] - was[k][1]) > 2)) out.push(`${c.name}: ${was[k]} -> ${now[k] ?? "hidden"}`);
        }
        await new Promise((r) => setTimeout(r, 400));
      }
      return out;
    });
    must(!lost.length, lost.join("; "));
  });

  await check(where, "values that change move no card (#762)", async () => {
    await sleep(500);
    const before = await cards();
    for (let k = 0; k < 6; k++) {
      await page.evaluate((k) => C.set({ "sensor.cards_print_job": k % 2 ? "A much longer name for a job that takes two lines on the card" : "Clip", "sensor.cards_washer_power": k % 2 ? 12345 : 3, "sensor.cards_dryer_power": k * 700, "sensor.cards_car_range": k * 100 }), k);
      await sleep(250);
      for (const n of await cards()) {
        const o = before.find((q) => q.kind === n.kind && q.name === n.name);
        if (!o || o.hidden || n.hidden || o.tag) continue;
        must(near(n.x, o.x, 1.5) && near(n.y, o.y, 1.5), `${n.name} moved by ${Math.round(n.x - o.x)}, ${Math.round(n.y - o.y)}`);
      }
    }
  });

  await check(where, "a filament slot opens the large view with that slot (#760)", async () => {
    await close(device === "phone" ? 0.5 : 0.35);
    const slots = await page.evaluate(() => { const i = C.view()._holos.findIndex((c) => c.kind === "printer"); return [...C.el(i).querySelectorAll("[data-slot]")].map((e) => ({ id: e.dataset.slot, at: C.spot(e) })); });
    must(slots.length === 4, `${slots.length} slots on the card`);
    for (const s of slots) {
      if (!s.at) continue;
      await press(s.at.x, s.at.y);
      await sleep(700);
      const chosen = await page.evaluate(() => { const z = C.root().querySelector("fp3d-card-zoom"); return z ? H.all('[aria-pressed="true"].p-slot', z).map((e) => e.getAttribute("aria-label")) : null; });
      must(chosen?.length === 1, `slot ${s.id}: ${JSON.stringify(chosen)}`);
      s.label = chosen[0];
      await away();
    }
    must(new Set(slots.filter((s) => s.label).map((s) => s.label)).size === slots.filter((s) => s.label).length, "two slots gave the same details");
    await close(0.7);
  });

  await check(where, "a click on a slot in the large view changes only the details (#762)", async () => {
    const c = await find("printer");
    await press(c.at.x, c.at.y);
    await sleep(900);
    const read = () => page.evaluate(() => { const z = C.root().querySelector("fp3d-card-zoom"); const card = H.all(".fp3d-holo", z)[0]; return { box: C.box(card), slots: H.all("button.p-slot", z).map((e) => ({ ...C.spot(e, false), box: C.box(e) })) }; });
    const a = await read();
    for (const s of a.slots) {
      await press(s.x, s.y);
      await sleep(300);
      const b = await read();
      must(near(a.box.x, b.box.x, 1) && near(a.box.y, b.box.y, 1) && near(a.box.w, b.box.w, 1) && near(a.box.h, b.box.h, 1), `the card changed: ${JSON.stringify([a.box, b.box])}`);
      b.slots.forEach((q, i) => must(near(q.box.x, a.slots[i].box.x, 1) && near(q.box.y, a.slots[i].box.y, 1), "a slot moved"));
    }
    await away();
  });

  await check(where, "one window at a time, with ✕, Escape and a click beside it, wherever the focus is (#761)", async () => {
    const c = await find("printer");
    // Escape with the focus on the page itself
    await press(c.at.x, c.at.y);
    await sleep(600);
    await page.evaluate(() => document.activeElement?.blur?.());
    await page.keyboard.press("Escape");
    await sleep(400);
    must(!(await windows()).length, "Escape with the focus on the page did not close it");
    // the ✕
    await press(c.at.x, c.at.y);
    await sleep(600);
    const x = await page.evaluate(() => { const b = H.all("button", C.root().querySelector("fp3d-card-zoom")).find((e) => /close/i.test(e.getAttribute("aria-label") ?? "")); return b && C.box(b); });
    must(x && Math.min(x.w, x.h) >= 32, `no close button of a good size: ${JSON.stringify(x)}`);
    await press(x.x + x.w / 2, x.y + x.h / 2);
    await sleep(400);
    must(!(await windows()).length, "✕ did not close it");
    // the camera's window and the card, one after the other
    for (const [first, then] of [["zoom", "camera"], ["camera", "zoom"], ["camera", "menu"], ["menu", "cards"], ["cards", "camera"], ["camera", "more"], ["more", "zoom"], ["zoom", "view"], ["tv", "camera"], ["camera", "tv"], ["tv", "zoom"], ["zoom", "tv"], ["tv", "menu"], ["cards", "tv"], ["tv", "more"], ["more", "tv"], ["tv", "view"]]) {
      for (const w of [first, then]) {
        await page.evaluate((w) => {
          const v = C.view();
          const mid = { x: v.clientWidth / 2, y: v.clientHeight / 2 };
          if (w === "zoom") v.zoomTo(v._holos.find((c) => c.kind === "printer"));
          if (w === "tv") v.onDeviceTap("media_player.sample_lounge_tv", mid.x, mid.y);
          if (w === "camera") v.openPopup("camera.cards_printer", mid.x, mid.y, false);
          if (w === "menu") v.openMenu ? v.openMenu("light.sample_lounge_ceiling", mid.x, mid.y) : (v._menu = { entity: "light.sample_lounge_ceiling", x: mid.x, y: mid.y });
          if (w === "cards") v._cardsMenu = true;
          if (w === "more") H.all("fp3d-view-bar")[0].open("more");
          if (w === "view") H.panel().setViewOpen(true);
        }, w);
        await sleep(700);
        const now = await windows();
        must(now.length === 1, `${first} then ${then}: ${now.length ? now : "nothing"} open`);
        const inside = await page.evaluate(() => { const e = C.root().querySelector("fp3d-device-popup, fp3d-device-sheet, .fp3d-gang-menu"); return e && { ...C.box(e), stage: C.stage(), x2: H.all("button", e).some((b) => b.textContent.trim() === "✕" || /close/i.test(b.getAttribute("aria-label") ?? "")) }; });
        if (inside) {
          must(inside.x2, `${w} has no ✕`);
          must(inside.x >= inside.stage.x - 1 && inside.y >= inside.stage.y - 1 && inside.x + inside.w <= inside.stage.x + inside.stage.w + 1 && inside.y + inside.h <= inside.stage.y + inside.stage.h + 1, `${w} leaves the view ${JSON.stringify(inside)}`);
        }
      }
      await page.evaluate(() => document.activeElement?.blur?.());
      await page.keyboard.press("Escape");
      await sleep(350);
      must(!(await windows()).length, `after ${then}: one Escape left ${await windows()}`);
    }
    // a click beside
    await page.evaluate(() => { const v = C.view(); v.openPopup("camera.cards_printer", v.clientWidth / 2, v.clientHeight / 2, false); });
    await sleep(600);
    const edge = await page.evaluate(() => { const s = C.stage(); return { x: s.x + 6, y: s.y + s.h * 0.45 }; });
    await press(edge.x, edge.y);
    await sleep(500);
    must(!(await windows()).length, "a click beside the camera did not close it");
  });

  await check(where, "the TV view closes with ✕, Back and a click beside it, and Escape closes one thing per press (#761 #764)", async () => {
    const tv = () => page.evaluate(() => C.view().onDeviceTap("media_player.sample_lounge_tv", 300, 300)).then(() => sleep(700));
    const only = async (what) => must((await windows()).join() === "fp3d-tv-view", `${what}: ${(await windows()).join() || "nothing"} open`);
    await tv();
    await only("a tap on the TV");
    await shot("tv");
    const x = await page.evaluate(() => { const b = H.all("button", C.root().querySelector("fp3d-tv-view")).find((e) => /close/i.test(e.getAttribute("aria-label") ?? "")); return b && C.box(b); });
    must(x && Math.min(x.w, x.h) >= 44, `no close button of a good size: ${JSON.stringify(x)}`);
    await press(x.x + x.w / 2, x.y + x.h / 2);
    await sleep(400);
    must(!(await windows()).length, "✕ did not close it");
    await tv();
    await page.evaluate(() => history.back());
    await sleep(600);
    must(!(await windows()).length, `Back left ${await windows()}`);
    must(await page.evaluate(() => !!C.view()), "Back left the page");
    if (device !== "phone") {
      await tv();
      const s = await page.evaluate(() => C.stage());
      await press(s.x + 6, s.y + s.h * 0.45);
      await sleep(500);
      must(!(await windows()).length, "a click beside it did not close it");
    }
    // camera, then the TV, with a room open below: the camera is gone for good, then Escape closes the TV, then the room
    // (the first tap on a room opens its floor, the next one the room)
    for (let k = 0; k < 2; k++) {
      await page.evaluate(() => { const f = C.view().building.floors[0]; H.panel().onRoomTap({ detail: { floorId: f.id, roomId: f.rooms.find((q) => q.name === "Lounge").id } }); });
      await sleep(2500);
    }
    must(await page.evaluate(() => !!H.panel()._roomId), "no room is open");
    await page.evaluate(() => { const v = C.view(); v.openPopup("camera.cards_printer", v.clientWidth / 2, v.clientHeight / 2, false); });
    await sleep(600);
    await tv();
    await only("the camera, then the TV");
    await page.keyboard.press("Escape");
    await sleep(400);
    must(!(await windows()).length, `the first Escape left ${await windows()}`);
    must(await page.evaluate(() => !!H.panel()._roomId), "the first Escape closed the room, too");
    await page.keyboard.press("Escape");
    await sleep(400);
    must(await page.evaluate(() => !H.panel()._roomId && !!H.panel()._floorId), "the second Escape did not close the room alone");
    await page.keyboard.press("Escape");
    await sleep(400);
    must(await page.evaluate(() => !H.panel()._floorId), "the third Escape left the floor open");
    await sleep(2500);
  });

  await check(where, "no camera preview beside the card that shows it, nor over a window (#761)", async () => {
    const seen = await page.evaluate(() => { const v = C.view(); v.onModelHover?.("camera.cards_printer", 400, 300); return true; });
    await sleep(900);
    must(seen && !(await page.evaluate(() => !!C.view()._popup)), "the preview came up");
  });

  await check(where, "fast clicks leave one window, and a double click opens the card (#760 #761)", async () => {
    const c = await find("media");
    for (let k = 0; k < 9; k++) {
      await press(c.at.x, c.at.y);
      await sleep(40);
    }
    await sleep(700);
    must((await windows()).length <= 1, `${await windows()} are open`);
    await away();
    await sleep(500);
    const d = await find("device");
    if (touch) await press(d.at.x, d.at.y);
    else await page.mouse.click(d.at.x, d.at.y, { count: 2, delay: 30 });
    await sleep(700);
    must((await windows()).length === 1, "a double click left nothing open");
    await away();
  });

  await check(where, "the house turns under an open card: it stays (#762)", async () => {
    const c = await find("car");
    await press(c.at.x, c.at.y);
    await sleep(800);
    const at = () => page.evaluate(() => C.box(H.all(".fp3d-holo", C.root().querySelector("fp3d-card-zoom"))[0]));
    const a = await at();
    for (let k = 0; k < 6; k++) {
      await page.evaluate(() => { C.orbit({ theta: C.view().viewer.getView().theta + 0.4 }); C.set({ "sensor.cards_car_range": Math.round(Math.random() * 400) }); });
      await sleep(200);
      const b = await at();
      must(near(a.x, b.x, 2) && near(a.y, b.y, 2), `it moved by ${b.x - a.x}, ${b.y - a.y}`);
    }
    await away();
    await close(0.7);
  });

  await check(where, "the keyboard: a card opens with Enter, Escape gives the focus back (#760 #761)", async () => {
    if (touch) return;
    const name = await page.evaluate(() => { const i = C.view()._holos.findIndex((c) => c.kind === "device"); const b = C.el(i).querySelector(".fp3d-holo-htext"); b.focus(); return b.tagName; });
    must(name === "BUTTON", "the card's name is no button");
    await page.keyboard.press("Enter");
    await sleep(700);
    must((await windows()).length === 1, "Enter opened nothing");
    await page.keyboard.press("Escape");
    await sleep(500);
    must(!(await windows()).length, "Escape left it open");
    must(await page.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return !!a?.closest?.(".fp3d-holo"); }), "the focus is not back on the card");
    await page.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; a?.blur?.(); });
  });

  await check(where, "the Cards button hides and shows all cards with one press (#759)", async () => {
    const at = () => page.evaluate(() => { const b = H.all("button").find((e) => e.getAttribute("aria-label") === "Cards" && H.seen(e)); return b && { ...C.box(b), on: b.getAttribute("aria-pressed") }; });
    const b = await at();
    must(b?.on === "true", `no Cards button that says it is on: ${JSON.stringify(b)}`);
    must(!touch || Math.min(b.w, b.h) >= 34, `too small for a finger: ${b.w} x ${b.h}`);
    // one card closed by hand stays closed
    await page.evaluate(() => { const v = C.view(); v.setCards([v._cardList.find((c) => c.name === "Rack").key], false); });
    await sleep(300);
    await press(b.x + b.w / 2, b.y + b.h / 2);
    await sleep(600);
    must((await cards()).filter((c) => !c.hidden && !c.tag).length === 0, "cards are left");
    must((await at()).on === "false", "the button still says on");
    // a tap on the TV opens its view all the same, and no card comes back with it (#764)
    await page.evaluate(() => C.view().onDeviceTap("media_player.sample_lounge_tv", 300, 300));
    await sleep(700);
    must((await windows()).join() === "fp3d-tv-view", `a tap on the TV with the cards off: ${(await windows()).join() || "nothing"} open`);
    await away();
    must((await cards()).filter((c) => !c.hidden && !c.tag).length === 0 && (await at()).on === "false", "the TV brought the cards back");
    await shot("cards-off");
    await press(b.x + b.w / 2, b.y + b.h / 2);
    await sleep(900);
    const back = (await cards()).map((c) => c.name);
    must(back.includes("Car") && !back.includes("Rack"), `back: ${back}`);
    await page.evaluate(() => { const v = C.view(); v.setCards([v._cardList.find((c) => c.name === "Rack").key], true); });
    await sleep(300);
  });

  const tapRoom = (name) => page.evaluate((name) => { const f = C.view().building.floors[0]; H.panel().onRoomTap({ detail: { floorId: f.id, roomId: f.rooms.find((q) => q.name === name).id } }); }, name);
  await check(where, "on a floor, too, every card lies inside the view (#762)", async () => {
    await tapRoom("Utility room");
    await sleep(2500);
    await page.evaluate(() => (C.start = C.view().viewer.getView()));
    await shot("floor");
    await inside([1, 0.5]);
    await look(1);
  });

  await check(where, "with a room's panel open the cards and what they open keep clear of it (#762)", async () => {
    await tapRoom("Utility room");
    await sleep(2500);
    must((await page.evaluate(() => C.over().map((o) => o.name))).some((n) => /room-panel/i.test(n)), "no room panel");
    await page.evaluate(() => (C.start = C.view().viewer.getView()));
    await shot("room");
    await inside(device === "phone" ? [1] : [1, 0.5]);
    await look(1);
    await sleep(500);
    const c = await find("device");
    await press(c.at.x, c.at.y);
    await sleep(700);
    must((await windows()).length === 1, "a click on a device's card in its room opened nothing");
    await shot("room-open");
    // one Escape for the card, the next for the room
    await page.keyboard.press("Escape");
    await sleep(500);
    must(!(await windows()).length, "Escape left the card open");
    must(await page.evaluate(() => !!H.panel()._roomId), "the same Escape closed the room, too");
  });
  await page.close();
}
await done();
console.log(`${good} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
