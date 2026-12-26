// The walk through the house (#765, #767, #768, #769), tried in a real browser with the Sample Home: the keys on an English,
// a French and a Hebrew keyboard, devices on the way, the mouse caught, refused and lost, one Escape for one thing, and
// the floors.
//   node scripts/walk-check.mjs [desktop phone] [--only=part of a name] [--shots=folder]
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HELP, done, open, sleep } from "./demo-page.mjs";

// four languages ship, the others are packs
const PACKS = ["../../custom_components/home_3d/bundled_languages", "../../packs"].map((dir) => fileURLToPath(new URL(dir, import.meta.url)));
const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7);
const shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
const which = args.filter((a) => !a.startsWith("--"));
if (shots) mkdirSync(shots, { recursive: true });
let bad = 0;
let good = 0;

const PAGE = `
globalThis.W = {
  view: () => H.all("fp3d-view3d")[0],
  root: () => W.view().renderRoot,
  cam: () => W.view().walker?.camera,
  /** Where one stands: x, z, direction, pitch, height above the floor, floor. */
  at() { const c = W.cam(); return c && { ...c.state, lift: c.lift, floor: c.map.floor.id, y: W.view().viewer.camera.position.y }; },
  on: () => !!W.view()._walk,
  put(s) { W.cam().path = []; Object.assign(W.cam().state, s); W.view().viewer.invalidate(); },
  el: (sel) => W.root().querySelector(sel),
  state: (id) => H.panel().hass.states[id]?.state,
  /** Stands at x, z and looks at a point of the house (height above the floor); the click goes to the middle of the picture. */
  face(x, z, tx, ty, tz) {
    const eye = 1.62;
    const d = Math.hypot(tx - x, tz - z);
    W.put({ x, z, yaw: Math.atan2(tz - z, tx - x), pitch: Math.atan2(ty - eye, d) });
    const r = W.view().viewer.renderer.domElement.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  },
  text: (sel) => W.el(sel)?.textContent.replace(/\\s+/g, " ").trim() ?? null,
  /** What is open over the walk. */
  windows: () => [...W.root().querySelectorAll("fp3d-card-zoom, fp3d-tv-view, fp3d-device-popup, fp3d-device-sheet, .fp3d-gang-menu, .fp3d-bin-info, .fp3d-sheet, fp3d-rack-view, .fp3d-rack-view-box")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.tagName.toLowerCase()),
};`;

async function check(where, name, fn) {
  if (only && !only.split("|").some((o) => name.includes(o))) return;
  try {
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

for (const device of which.length ? which : ["desktop", "phone"]) {
  const touch = device !== "desktop";
  const page = await open(device);
  await page.evaluate(HELP + PAGE);
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${device}-${name}.jpg`, quality: 84, type: "jpeg" });
  const at = () => page.evaluate(() => W.at());
  let hint = null;
  const put = (s) => page.evaluate((s) => W.put(s), s);
  const start = async () => {
    if (await page.evaluate(() => W.on())) return;
    await page.evaluate(() => W.view().barDo("walk", null));
    await page.waitForFunction(() => W.cam());
    await sleep(400);
  };
  const press = async (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  /** A key by its place and its letter, as this keyboard sends it, held for a while. */
  const cdp = await page.createCDPSession();
  const hold = async (code, key, ms = 350) => {
    await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", code, key });
    await sleep(ms);
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", code, key });
    await sleep(300);
  };

  await check(device, "the walk's parts load with the walk, not before (#765)", async () => {
    const loaded = () => page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /walk-view/.test(n)).length);
    must((await loaded()) === 0, "loaded before the walk");
    await start();
    must((await loaded()) === 1, "not loaded with the walk");
    hint = await page.evaluate(() => W.text(".fp3d-walk-hint"));
    await shot("walk");
  });

  await check(device, "it looks as before: the line, the hint, the way out, the stick for a finger (#765)", async () => {
    await start();
    const seen = await page.evaluate(() => Object.fromEntries([".fp3d-walk-room", ".fp3d-walk-exit", ".fp3d-walk-hint", ".fp3d-walk-stick"].map((s) => [s, !!W.el(s) && getComputedStyle(W.el(s)).display !== "none" && W.el(s).getBoundingClientRect().width > 0])));
    must(seen[".fp3d-walk-room"] && seen[".fp3d-walk-exit"] && seen[".fp3d-walk-stick"] === touch, JSON.stringify(seen));
  });

  const wide = touch ? 360 : 1280;
  await check(device, `the help names what works here, in ${touch ? "two rows" : "one row"} at ${wide} px in every language (#765)`, async () => {
    await start();
    const size = page.viewport();
    await page.setViewport({ ...size, width: wide });
    await sleep(500);
    const key = touch ? "walk_hint_touch" : "walk_hint";
    // the hint goes after a while: the measure uses one of its own
    const rows = await page.evaluate((texts) => {
      const box = document.createElement("div");
      box.className = "fp3d-walk-hint";
      W.el(".fp3d-walk-surface").after(box);
      const out = Object.entries(texts).map(([lang, text]) => {
        box.textContent = text;
        const range = document.createRange();
        range.selectNodeContents(box);
        return [lang, new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size];
      });
      box.remove();
      return out;
    }, Object.fromEntries(PACKS.flatMap((dir) => readdirSync(dir).filter((d) => d.startsWith("amluto.lang-")).map((d) => [d.slice(12), JSON.parse(readFileSync(`${dir}/${d}/strings.json`, "utf8"))[key]]))));
    await page.setViewport(size);
    await sleep(500);
    const long = rows.filter(([, n]) => n > (touch ? 2 : 1));
    must(rows.length >= 18 && !long.length, `rows: ${JSON.stringify(long)}`);
    must(!hint || (touch ? !/Esc|W A S D/.test(hint) : /Esc/.test(hint)), `on this device: ${hint}`);
  });

  await check(device, "no seasonal flakes in a room, but outside (#765)", async () => {
    await start();
    // on a day without a holiday: a stand-in for the layer
    const sky = () => page.evaluate(() => { let c = W.el(".fp3d-season > canvas"); if (!c) { const d = Object.assign(document.createElement("div"), { className: "fp3d-season" }); c = d.appendChild(document.createElement("canvas")); W.el(".fp3d-walk-surface").parentElement.append(d); } return getComputedStyle(c).visibility; });
    must((await sky()) === "hidden", "flakes indoors");
    const from = await at();
    await page.evaluate(() => { const b = W.cam().map.rooms.flatMap((r) => r.points); W.put({ x: Math.max(...b.map((p) => p[0])) + 2, z: Math.max(...b.map((p) => p[1])) + 2 }); W.cam().reportRoom(); });
    await sleep(1900);
    must((await sky()) === "visible", "no flakes outside");
    await page.evaluate((s) => { W.put({ x: s.x, z: s.z }); W.cam().reportRoom(); }, from);
    await sleep(200);
    must((await sky()) === "hidden", "flakes indoors again");
  });

  if (!touch)
    for (const [board, letters] of [["English", "wasd"], ["French", "zqsd"], ["Hebrew", "'שדג"]])
      await check(device, `the keys go by their place on a ${board} keyboard (#765)`, async () => {
        await start();
        for (const [i, code, right, ahead] of [[0, "KeyW", 0, 1], [2, "KeyS", 0, -1], [1, "KeyA", -1, 0], [3, "KeyD", 1, 0]]) {
          await put({ x: 5.5, z: 2.3, yaw: 0, pitch: 0 });
          const a = await at();
          await hold(code, letters[i], 200);
          const b = await at();
          must(Math.sign(Math.round((b.x - a.x) * 20)) === ahead && Math.sign(Math.round((b.z - a.z) * 20)) === right, `${code} "${letters[i]}": ${JSON.stringify([a, b])}`);
        }
      });

  const face = async (...a) => {
    const p = await page.evaluate((a) => W.face(...a), a);
    await sleep(250);
    return p;
  };
  const state = (id) => page.evaluate((id) => W.state(id), id);
  const windows = () => page.evaluate(() => W.windows());
  const LAMP = "light.sample_lounge_floor_lamp";
  // the lounge's floor lamp at 11.5, 4.0 from inside the lounge, and through the wall from the kitchen
  const lamp = () => face(9.5, 3.4, 11.5, 1.5, 4.0);

  await check(device, "a click on a lamp switches it, and one stays (#767)", async () => {
    await start();
    const p = await lamp();
    const [was, a] = [await state(LAMP), await at()];
    await shot("lamp-before");
    await press(p.x, p.y);
    await sleep(700);
    must((await state(LAMP)) !== was, `still ${was}`);
    const b = await at();
    must(a.x === b.x && a.z === b.z, "one walked");
    await shot("lamp");
    await press(p.x, p.y);
    await sleep(700);
    must((await state(LAMP)) === was, "not back");
  });

  await check(device, "a lamp behind a wall is not hit, and a click on the floor walks there (#767)", async () => {
    await start();
    const p = await face(6.5, 2.0, 11.5, 1.2, 4.0);
    const was = await state(LAMP);
    await press(p.x, p.y);
    await sleep(500);
    must((await state(LAMP)) === was, "switched through the wall");
    const f = await face(5.5, 1.5, 5.6, 0, 3.6);
    const a = await at();
    await press(f.x, f.y);
    await sleep(2200);
    const b = await at();
    must(Math.hypot(b.x - 5.6, b.z - 3.6) < 0.4 && Math.hypot(a.x - b.x, a.z - b.z) > 1, `did not walk: ${JSON.stringify([a, b])}`);
  });

  await check(device, "a TV opens its view; its arrow keys stay its own, one Escape closes it, the walk goes on (#767)", async () => {
    await start();
    const p = await face(10, 3.0, 10, 1.4, 0.2);
    await press(p.x, p.y);
    await sleep(1500);
    must((await windows()).join() === "fp3d-tv-view", `open: ${(await windows()).join() || "nothing"}`);
    const a = await at();
    await shot("tv");
    await hold("ArrowUp", "ArrowUp");
    await hold("KeyW", "w");
    const b = await at();
    must(a.x === b.x && a.z === b.z, "the keys moved one behind the TV view");
    await page.keyboard.press("Escape");
    await sleep(500);
    must(!(await windows()).length && (await page.evaluate(() => W.on())), "Escape: the TV view closes, the walk goes on");
  });

  await check(device, "a question before switching, and view only, hold in the walk (#767)", async () => {
    await start();
    const was = await state(LAMP);
    let p = await lamp();
    await page.evaluate((id) => { const v = W.view(); v.confirmSet = new Set([...v.confirmSet, id]); }, LAMP);
    await press(p.x, p.y);
    await sleep(900);
    await shot("question"); must(await page.evaluate(() => !!document.querySelector("fp3d-ask-dialog")?.shadowRoot?.querySelector("button")), "no question: " + (await page.evaluate(() => JSON.stringify([...document.body.children].map((e) => e.tagName)))));
    must((await state(LAMP)) === was, "switched before the answer");
    await shot("question");
    await hold("KeyW", "w");
    await page.keyboard.press("Escape");
    await sleep(500);
    must((await state(LAMP)) === was && (await page.evaluate(() => W.on())), "Escape: no switch, the walk goes on");
    await page.evaluate((id) => { const v = W.view(); v.confirmSet = new Set([...v.confirmSet].filter((e) => e !== id)); v.viewOnly = true; }, LAMP);
    p = await lamp();
    await press(p.x, p.y);
    await sleep(700);
    must((await state(LAMP)) === was, "a view that only looks switched");
    await page.evaluate(() => (W.view().viewOnly = false));
    await page.keyboard.press("Escape");
    await sleep(300);
  });

  await check(device, "floor up and down: a button where there is a floor, eased, in a free place of a room (#769)", async () => {
    await start();
    const buttons = () => page.evaluate(() => [...W.root().querySelectorAll(".fp3d-walk-act.floor")].map((b) => { const r = b.getBoundingClientRect(); return { key: b.getAttribute("aria-keyshortcuts"), text: b.title, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, hit: W.root().elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(".floor") === b }; }));
    await face(5.5, 2.3, 7, 1.4, 2.3);
    const below = await at();
    const [up, ...rest] = await buttons();
    must(up?.key === "PageUp" && !rest.length && up.hit, `on the ground floor: ${JSON.stringify([up, ...rest])}`);
    must(!touch || (up.w >= 44 && up.h >= 44), "too small for a finger");
    await press(up.x, up.y);
    const ys = await page.evaluate(async () => { const out = []; for (let t = performance.now(); performance.now() - t < 1400; ) { await new Promise((ok) => requestAnimationFrame(ok)); out.push(W.at().y); } return out; });
    must(Math.max(...ys) - below.y > 2.7 && ys.filter((y) => y > below.y + 0.3 && y < below.y + 2.4).length > 3, "it jumps");
    const above = await at();
    must(above.floor !== below.floor && above.lift === 0 && Math.hypot(above.x - below.x, above.z - below.z) < 2.5 && (await page.evaluate(() => !!W.view()._walk.room)), JSON.stringify(above));
    await sleep(700);
    await shot("upstairs");
    must((await buttons()).map((b) => b.key).join() === "PageDown", "the buttons upstairs");
    if (touch) await press(...Object.values((({ x, y }) => ({ x, y }))((await buttons())[0])));
    else await page.keyboard.press("PageDown");
    await sleep(1700);
    must((await at()).floor === below.floor, "not back down");
  });

  await check(device, "less motion: the other floor at once (#769)", async () => {
    await start();
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    const heights = await page.evaluate(async () => { const out = [W.at().y]; W.view().walker.changeFloor(1); for (let i = 0; i < 5; i++) { await new Promise((ok) => requestAnimationFrame(ok)); out.push(W.at().y); } W.view().walker.changeFloor(-1); return out; });
    await page.emulateMediaFeatures([]);
    must(new Set(heights.map((y) => Math.round(y * 10))).size === 2, `on the way: ${heights}`);
  });

  if (touch) await check(device, "no button for a mouse where there is none (#768)", async () => {
    await start();
    must(!(await page.evaluate(() => W.el(".fp3d-walk-act.mouse"))), "a button for the mouse");
  });
  else {
    const mouse = () => page.evaluate(() => ({ ui: W.view()._walk.mouse, held: W.root().pointerLockElement === W.el(".fp3d-walk-surface"), aim: W.text(".fp3d-walk-aim span"), on: !!W.el(".fp3d-walk-aim[data-on]"), text: W.text(".fp3d-walk-top") }));
    const grab = async () => {
      await start();
      await page.bringToFront();
      const b = await page.evaluate(() => { const r = W.el(".fp3d-walk-act.mouse").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await page.mouse.click(b.x, b.y);
      await page.waitForFunction(() => W.view()._walk.mouse === "caught", { timeout: 5000 });
      await sleep(200);
    };
    await check(device, "the mouse is caught by the button only; it looks, names and uses what is in the middle (#768)", async () => {
      await start();
      await page.mouse.click(700, 700);
      must((await mouse()).ui === "free", "a click caught the mouse");
      await grab();
      must((await mouse()).held, "the browser did not lend it");
      const a = await at();
      await page.mouse.move(900, 400);
      await page.mouse.move(960, 400);
      const b = await at();
      must(Math.abs(b.yaw - a.yaw) > 0.05, `the mouse does not look: ${a.yaw} ${b.yaw}`);
      await lamp();
      await page.evaluate(() => (W.view().walker.asked = false));
      await sleep(1200);
      const m = await mouse();
      must(m.on && /lamp/i.test(m.aim), `the middle names nothing: ${JSON.stringify(m)}`);
      await shot("mouse");
      const was = await state(LAMP);
      await page.mouse.click(300, 300);
      await sleep(600);
      must((await state(LAMP)) !== was, "the click did not use the lamp");
      must((await mouse()).held, "the mouse is gone after a lamp");
      await page.mouse.click(300, 300);
    });
    await check(device, "one Escape does one thing: the window, the mouse, the walk (#768)", async () => {
      if ((await page.evaluate(() => W.view()._walk.mouse)) !== "caught") await grab();
      await face(10, 3.0, 10, 1.4, 0.2);
      await page.mouse.click(300, 300);
      await sleep(1400);
      must((await windows()).join() === "fp3d-tv-view" && !(await mouse()).held, `the TV view needs the mouse: ${await windows()} ${JSON.stringify(await mouse())}`);
      await page.keyboard.press("Escape");
      await sleep(400);
      must(!(await windows()).length && (await page.evaluate(() => W.on())), "Escape 1: the window only");
      await grab();
      await page.keyboard.press("Escape");
      await sleep(300);
      must((await page.evaluate(() => W.on())) && !(await mouse()).held, "Escape 2: the mouse only");
      await page.keyboard.press("Escape");
      await sleep(300);
      must(!(await page.evaluate(() => W.on())), "Escape 3: the walk");
    });
    await check(device, "the mouse is free when the browser takes it, on a dialog, and after the end (#768)", async () => {
      for (const [name, take] of [["the browser", () => document.exitPointerLock()], ["Home Assistant's details", () => window.dispatchEvent(new Event("hass-more-info"))], ["Back", () => history.back()]]) {
        await grab();
        await page.evaluate(take);
        await sleep(500);
        must(!(await page.evaluate(() => document.pointerLockElement)), `${name}: still caught`);
        must((await page.evaluate(() => W.on())) === (name !== "Back"), `${name}: the walk`);
      }
    });
    await check(device, "a browser that refuses: one plain line, and dragging looks as before (#768)", async () => {
      await start();
      await page.evaluate(() => (Element.prototype.requestPointerLock = () => Promise.reject(new Error("no"))));
      await page.evaluate(() => W.el(".fp3d-walk-act.mouse").click());
      await sleep(300);
      const text = await page.evaluate(() => W.text(".fp3d-walk-hint"));
      must(/did not allow/.test(text ?? ""), `the line: ${text}`);
      await shot("mouse-refused");
      const a = await at();
      await page.mouse.move(700, 500);
      await page.mouse.down();
      await page.mouse.move(820, 500, { steps: 6 });
      await page.mouse.up();
      must(Math.abs((await at()).yaw - a.yaw) > 0.05, "dragging does not look");
    });
  }

  await check(device, "Escape and Back end the walk (#765)", async () => {
    await start();
    for (let i = 0; i < 2 && (await windows()).length; i++) await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await sleep(300);
    must(!(await page.evaluate(() => W.on())), "Escape did not end it");
    await start();
    await page.evaluate(() => history.back());
    await sleep(600);
    must(!(await page.evaluate(() => W.on())), "Back did not end it");
  });
  await check(device, "a walk from an open room puts the room's panel away, and its end brings the room back", async () => {
    const id = await page.evaluate(() => { const p = H.panel(), f = p.data.building.floors.find((f) => f.rooms.length > 1); p._floorId = f.id; p._roomId = f.rooms[1].id; return p._roomId; });
    await page.waitForFunction(() => H.all("fp3d-room-panel").length === 1);
    await sleep(900);
    const target = () => page.evaluate(() => { const t = W.view().viewer.controls.view.target; return [t.x, t.z]; });
    const before = await target();
    await start();
    must((await page.evaluate(() => H.all("fp3d-room-panel").length)) === 0, "the room's panel lies over the walk");
    must(await page.evaluate(() => H.seen(W.el(".fp3d-walk-exit"))), "Exit walk is covered");
    await shot("from-a-room");
    await page.evaluate(() => W.el(".fp3d-walk-exit").click());
    await sleep(1500);
    must((await page.evaluate(() => H.panel()._roomId)) === id && (await page.evaluate(() => H.all("fp3d-room-panel").length)) === 1, "the room is not open after the walk");
    const after = await target();
    must(Math.hypot(after[0] - before[0], after[1] - before[1]) < 0.3, `the camera does not look at the room: ${before} -> ${after}`);
  });
  await page.close();
}
await done();
console.log(`${good} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
