// The TV view (#764): what its buttons and keys send, holding one down, asking first, and how the 3D view opens it from
// a TV and from its card.

import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { emptyBuilding, newFloor, type Furniture } from "../model.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = ((...a: Parameters<typeof setTimeout>) => realTimeout(...a).unref()) as typeof setTimeout;
const { clock, Fp3dTvView, renderTv, tvOwners } = await import("./tv-view.ts");
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };

const states = (state = "on", more: Record<string, unknown> = {}) => ({
  "media_player.den": { entity_id: "media_player.den", state, attributes: { friendly_name: "Den Frame", device_class: "tv", supported_features: 90045, source_list: ["TV", "HDMI"], ...more } },
  "remote.den": { entity_id: "remote.den", state, attributes: {} },
});
const calls: string[] = [];
let answer: () => Promise<unknown> = () => Promise.resolve();
const hass = (st: Record<string, unknown> = states()) =>
  ({
    language: "en",
    locale: { language: "en", number_format: "language" },
    config: { unit_system: {} },
    states: st,
    entities: { "media_player.den": { entity_id: "media_player.den", platform: "samsungtv", device_id: "d" }, "remote.den": { entity_id: "remote.den", platform: "samsungtv", device_id: "d" } },
    devices: { d: { id: "d" } },
    callService: (d: string, s: string, data: Record<string, unknown>) => (calls.push([d, s, data.entity_id, data.command ?? data.source].filter(Boolean).join(" ")), answer()),
  }) as any;

const plan = (item: Partial<Furniture> = {}) => {
  const b = emptyBuilding();
  const floor = newFloor("g", "Ground", 0);
  floor.furniture = [{ id: "tv1", type: "tv", x: 1, z: 1, rotation: 0, w: 1.2, d: 0.1, h: 0.7, variant: null, entity: "media_player.den", ...item } as Furniture];
  b.floors = [floor];
  return b;
};
const args = (h = hass(), more: object = {}) => ({ hass: h, building: plan(), links: null, asks: new Set<string>(), locked: false, past: false, now: Date.now(), ...more });

/** The view as the 3D view would fill it. */
function open(a = args()): any {
  const r = renderTv(a, "media_player.den", () => undefined) as unknown as { values: unknown[] };
  const el = new Fp3dTvView() as any;
  [el.hass, el.tv, el.locked, el.cameraState] = r.values;
  el.isConnected ??= true;
  calls.length = 0;
  return el;
}
/** Every text and attribute of a template, as one string. */
const text = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(text).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (t?.strings) return t.strings.map((s, i) => s + (i < t.values!.length ? text(t.values![i]) : "")).join("");
  return typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : "";
};
const down = { button: 0, pointerId: 1, currentTarget: {}, preventDefault: () => undefined } as any;
const key = (el: any, k: string, at: object = {}, more: object = {}) => {
  let stopped = false;
  el.onKey({ key: k, repeat: false, ctrlKey: false, metaKey: false, altKey: false, composedPath: () => [{ matches: () => false, ...at }, el], preventDefault: () => undefined, stopPropagation: () => (stopped = true), ...more });
  return stopped;
};

test("the remote of a TV that is on: every button has a name, the source list is there", () => {
  const html = text(open().render());
  for (const name of ["Up", "Down", "Left", "Right", "Back", "Home screen", "Menu", "Rewind", "Fast forward", "Play/Pause", "Volume up", "Volume down", "Mute", "Turn off", "Close"]) assert.ok(html.toLowerCase().includes(`aria-label=${name}`.toLowerCase()), name);
  assert.ok(html.includes("HDMI"));
});

test("a TV that is off: Turn on, and the same remote at rest; nothing of it sends a command (#843)", async () => {
  const el = open(args(hass(states("off", { entity_picture: "/api/media_player_proxy/old" }))));
  const html = text(el.render());
  assert.ok(html.includes("aria-label=Turn on"));
  assert.ok(html.includes("power big"));
  assert.match(html, /Works when the TV is on/);
  const keys = [...html.matchAll(/aria-label=(?:Up|Down|Left|Right|Back|Home screen|Menu|Volume up|Volume down|Mute|Play\/Pause)\b[^>]*/gi)].map((m) => m[0]);
  assert.ok(keys.length >= 10, String(keys.length));
  for (const k of keys) assert.match(k, /\?disabled=true/, k);
  assert.ok(!html.includes("HDMI"));
  assert.ok(!html.includes("/old"), "the last picture went with the power");
  await el.press("up");
  await el.press("volume_up");
  key(el, "ArrowUp");
  assert.deepEqual(calls, []);
  assert.doesNotMatch(text(open().render()), /\?disabled=true|Works when/);
});

test("a TV that does not answer has no remote to rest", () => {
  assert.doesNotMatch(text(open(args(hass(states("unavailable")))).render()), /aria-label=Up|Works when/);
});

test("only looking (a card that switches nothing, the past): no button but close", () => {
  for (const state of ["on", "off"]) {
    const html = text(open(args(hass(states(state)), { locked: true })).render());
    assert.deepEqual([...html.matchAll(/<button/g)].length, 1, state);
  }
  const el = open(args(hass(), { locked: true }));
  key(el, "ArrowUp");
  assert.deepEqual(calls, []);
});

test("the camera that sees the TV shows, but not in the past", () => {
  const st = { ...states(), "camera.den": { entity_id: "camera.den", state: "idle", attributes: { entity_picture: "/api/camera_proxy/camera.den?token=t" } } };
  const b = plan({ binds: { tv_camera: "camera.den" } });
  assert.equal(open(args(hass(st), { building: b })).tv.camera, "camera.den");
  assert.equal(open(args(hass(st), { building: b, past: true })).tv.camera, null);
});

test("the computer's keys are the remote's; Enter on a button that has the focus presses that button", () => {
  const el = open();
  for (const k of ["ArrowUp", "ArrowLeft", "Enter", "Backspace"]) assert.equal(key(el, k), true, `${k} does not reach the 3D view`);
  assert.deepEqual(calls, ["remote send_command remote.den KEY_UP", "remote send_command remote.den KEY_LEFT", "remote send_command remote.den KEY_ENTER", "remote send_command remote.den KEY_RETURN"]);
  calls.length = 0;
  key(el, "Enter", { matches: (s: string) => s === "button" });
  key(el, "ArrowDown", {}, { ctrlKey: true });
  assert.equal(key(el, "Tab"), false, "Tab still moves the focus");
  assert.deepEqual(calls, []);
});

test("Escape is the 3D view's, and a key pressed in a question on top is the question's", () => {
  const g = globalThis as Record<string, unknown>;
  g.document = { body: {}, documentElement: {} };
  const el = open();
  el.addEventListener("close", () => assert.fail("view-windows.ts closes it"));
  assert.equal(key(el, "Escape"), false);
  el.onKey({ key: "ArrowUp", composedPath: () => [{ matches: () => false }], stopPropagation: () => assert.fail("not ours"), preventDefault: () => undefined });
  assert.deepEqual(calls, []);
  delete g.document;
});

test("a held arrow goes on and stops when the finger lifts; its click does not press again", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
  try {
    const el = open();
    el.down("down", down);
    assert.equal(calls.length, 1, "at once");
    mock.timers.tick(400);
    assert.equal(calls.length, 1, "a normal press is one");
    for (let i = 0; i < 6; i++) {
      await Promise.resolve();
      await Promise.resolve();
      mock.timers.tick(180);
    }
    const n = calls.length;
    assert.ok(n >= 5, `it repeats (${n})`);
    el.letGo();
    el.clicked("down");
    mock.timers.tick(2000);
    assert.equal(calls.length, n);
    el.clicked("down");
    assert.equal(calls.length, n + 1, "a click alone (keyboard, screen reader) presses");
    el.down("up", down);
    el.letGo();
    el.down("ok", down);
    el.clicked("ok");
    assert.equal(calls.length, n + 3, "a finger that slid off an arrow (no click) does not eat the next press");
    el.down("ok", down);
    mock.timers.tick(2000);
    assert.equal(calls.length, n + 3, "OK is no repeating button: its click presses");
  } finally {
    mock.timers.reset();
  }
});

test("a held key never queues up behind a slow TV, and stops at the first refusal", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
  try {
    answer = () => new Promise(() => undefined);
    const el = open();
    el.down("volume_up", down);
    mock.timers.tick(5000);
    assert.ok(calls.length <= 2, String(calls.length));
    el.letGo();
    answer = () => Promise.reject(new Error("no"));
    const other = open();
    other.down("volume_up", down);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.equal(other.hold, null);
  } finally {
    answer = () => Promise.resolve();
    mock.timers.reset();
  }
});

test("power: one press while the TV wakes up, a double click too, and it says so; free again when the TV answers, or never did", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
  try {
    const off = args(hass(states("off")));
    const el = open(off);
    const again = (h = off.hass) => (el.tv = (renderTv(args(h), "media_player.den", () => undefined) as unknown as { values: any[] }).values[1]);
    const twice = [el.onPower(), el.onPower()];
    again();
    await Promise.all(twice);
    await el.onPower();
    assert.deepEqual(calls, ["media_player turn_on media_player.den"]);
    let html = text(el.render());
    assert.ok(html.includes("aria-label=Turning on …") && html.includes("aria-busy=true") && html.includes("turning on …"));
    again(hass(states("on")));
    html = text(el.render());
    assert.ok(html.includes("aria-label=Turn off") && html.includes("aria-busy=false"));
    mock.timers.tick(30001);
    again();
    await el.onPower();
    again();
    assert.equal(el.tv.turning, "on");
    mock.timers.tick(30001);
    again();
    assert.equal(el.tv.turning, null, "a TV that never answers can be tried again");
    // refused: at once as it was
    answer = () => Promise.reject(new Error("no"));
    await el.onPower();
    again();
    assert.equal(el.tv.turning, null);
  } finally {
    answer = () => Promise.resolve();
    mock.timers.reset();
  }
});

test("the TV's picture is large: artwork, else a screenshot that says so, else the name of what is on (#843)", () => {
  const tv = (platform: string, more: object, state = "on") => {
    const h = hass(states(state, more as Record<string, unknown>));
    h.entities["media_player.den"].platform = platform;
    return open(args(h));
  };
  const art = tv("samsungtv", { media_title: "Sample Film", entity_picture: "/api/media_player_proxy/x" }, "playing");
  assert.match(text(art.render()), /class="whole screen[^]*class="wait"[^]*Sample Film/, "its place is there before it has loaded");
  art._shown = "/api/media_player_proxy/x";
  assert.doesNotMatch(text(art.render()), /class="wait"|Screenshot/);
  const shot = tv("androidtv", { app_name: "Filmbox", entity_picture: "/api/media_player_proxy/y" });
  shot._shown = "/api/media_player_proxy/y";
  assert.match(text(shot.render()), /class="tag">Screenshot/);
  // one that does not load gives its place to the words
  shot._broken = "/api/media_player_proxy/y";
  assert.match(text(shot.render()), /screen none[^]*Filmbox/);
  const start = text(tv("androidtv", { app_id: "com.google.android.tvlauncher" }).render());
  assert.match(start, /screen none[^]*Home screen/);
  assert.doesNotMatch(start, /tvlauncher|media_player\.den/);
  const css = [(Fp3dTvView as unknown as { styles: unknown }).styles].flat(9).map(String).join("\n");
  assert.match(css, /\.screen \{[^}]*height: min\(56\.25cqi/);
});

test("a TV marked to ask first asks before its power button", () => {
  assert.equal(open(args(hass(), { building: plan({ confirm: true }) })).tv.ask, true);
  assert.equal(open(args(hass(), { asks: new Set(["media_player.den"]) })).tv.ask, true);
  assert.equal(open().tv.ask, false);
});

test("times read as on a player", () => {
  assert.deepEqual([clock(5), clock(245), clock(3729)], ["0:05", "4:05", "1:02:09"]);
});

// --- the 3D view ---

function view(item: Partial<Furniture> = {}, st = states()) {
  const el = new Fp3dView3d();
  el.watchSolarDay = () => undefined;
  el.building = plan(item);
  const noop: any = new Proxy(() => undefined, { get: (_t, k) => (k === "then" ? undefined : noop), apply: () => undefined });
  el.viewer = noop;
  el.hass = hass(st);
  el.syncDevices(true);
  return el;
}
const loaded = () => new Promise((r) => realTimeout(r, 30));

test("a click on the TV and one on its card open the same view, on or off", async () => {
  for (const st of [states(), states("off"), states("playing", { media_title: "News" })]) {
    const a = view({}, st);
    a.onDeviceTap("media_player.den", 1, 1);
    await loaded();
    assert.equal(a._zoom, "tv|media_player.den");
    const b = view({}, st);
    b.zoomTo(b._holos.find((c: any) => c.media?.tv));
    await loaded();
    assert.equal(b._zoom, "tv|media_player.den");
    b.hass = hass(states("off"));
    b.syncDevices(false);
    assert.equal(b._zoom, "tv|media_player.den", "it stays while the TV changes");
    b.zoomTo(null);
    assert.equal(b._zoom, null);
  }
});

test("a tap on a TV or a speaker brings its card, and sends nothing; the card in sight opens the controls (#833)", async () => {
  const { ViewCards } = await import("./view-cards.ts");
  for (const [state, item] of [["off", {}], ["idle", {}], ["paused", { type: "speaker" }]] as const) {
    const el = view(item as Partial<Furniture>, states(state));
    const sent: unknown[] = [];
    el.hass.callService = (...a: unknown[]) => sent.push(a);
    const hands = Object.create(ViewCards.prototype) as Record<string, any>;
    const shown: { hidden: boolean } = { hidden: true };
    Object.assign(hands, { view: el, pairs: () => new Map(), told: undefined, asks: undefined, mediaEl: () => ({ ...shown, getBoundingClientRect: () => ({ width: 200 }) }) });
    el.whereIs = () => ({});
    Object.defineProperty(el, "renderRoot", { value: { activeElement: null }, configurable: true });
    el.cards = hands;
    el.onDeviceTap("media_player.den", 1, 1);
    await loaded();
    assert.deepEqual([el._asked, el._zoom, el._menu, sent], ["media_player.den", null, null, []], state);
    el.syncDevices(true);
    el.onDeviceTap("media_player.den", 1, 1);
    await loaded();
    assert.ok(el._zoom === "tv|media_player.den" || el._menu?.entity === "media_player.den", state);
    assert.deepEqual([el._asked, sent], ["media_player.den", []], "the card is still there behind them");
  }

  // all cards off in the menu (#759): the tapped one comes, the others stay off
  const off = view();
  off.setAllCards(false);
  off.syncDevices(true);
  off.onDeviceTap("media_player.den", 1, 1);
  await loaded();
  assert.equal(off.cardsOn(), false);
});

test("an own tap action of the TV goes first, from its card too (a dashboard page)", async () => {
  for (const from of ["object", "card"]) {
    const el = view({ actions: { tap: { action: "navigate", target: "/tv-remote" } } } as Partial<Furniture>);
    const ran: unknown[] = [];
    el.runOwnAction = (a: unknown) => ran.push(a);
    if (from === "object") el.onDeviceTap("media_player.den");
    else el.zoomTo(el._holos.find((c: any) => c.media?.tv));
    await loaded();
    assert.equal(ran.length, 1, from);
    assert.equal(el._zoom, null, from);
  }
  assert.deepEqual(tvOwners(args() as any, "media_player.den").slice(0, 2), ["media_player.den", "item:tv1"]);
});
