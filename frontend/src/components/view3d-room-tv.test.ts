// The TV of an opened room (#774) and one icon for all its players (#775): what the 3D view gives the viewer.

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Furniture } from "../model.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = ((...a: Parameters<typeof setTimeout>) => realTimeout(...a).unref()) as typeof setTimeout;
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };

type Row = [name: string, platform: string, state: string, x: number, z: number, attributes?: Record<string, unknown>, marker?: string];
const M = (n: string) => `media_player.${n}`;
const square = (x: number): [number, number][] => [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]];

const TV: Row = ["screen", "samsungtv_smart", "on", 3.6, 2, { device_class: "tv", source: "TV/HDMI" }];
const QUEUE: Row = ["queue", "music_assistant", "idle", 3.6, 2.15, { device_class: "speaker", source: "Music Assistant Queue" }, "never"];
const FRAME: Row = ["frame", "music_assistant", "unavailable", 3.6, 1.85, { device_class: "speaker" }];
const STICK: Row = ["old_stick", "cast", "unavailable", 3.65, 2.2, {}, "never"];

/** Two rooms side by side; a flat TV without an entity on the wall of the first. */
function home(rows: Row[], { cardsOff = false, closed = [] as string[], items = [] as Partial<Furniture>[] } = {}) {
  const el = new Fp3dView3d();
  el.watchSolarDay = () => undefined;
  const b = emptyBuilding();
  const floor = newFloor("up", "Upstairs", 0);
  floor.rooms = ["bed", "study"].map((id, i) => ({ id, name: id, area_id: id, points: square(i * 4), floor_material: "wood" }) as never);
  floor.furniture = [{ id: "tv", type: "tv_wall", name: "Bedroom TV", x: 3.95, z: 2, rotation: 270, w: 1, d: 0.03, h: 0.6, mount_y: 1, entity: "none", variant: null }, ...items] as Furniture[];
  floor.placements = rows.map(([n, , , x, z, , marker]) => ({ entity_id: M(n), x, z, y: 1.2, ...(marker ? { marker } : {}) }) as never);
  b.floors = [floor];
  el.building = b;
  el.showEnergy = true;
  const out: Record<string, any> = {};
  const noop: any = new Proxy(() => undefined, { get: (_t, k) => (k === "then" ? undefined : k === "setDevices" ? (d: unknown) => (out.devices = d) : k === "setPickTargets" ? (t: unknown) => (out.targets = t) : k === "setAnchors" ? (a: unknown) => (out.anchors = a) : noop), apply: () => undefined });
  el.viewer = noop;
  el.hass = {
    language: "en",
    locale: { language: "en", number_format: "language" },
    config: { unit_system: {} },
    devices: {},
    areas: {},
    entities: Object.fromEntries(rows.map(([n, platform]) => [M(n), { entity_id: M(n), platform, device_id: `d_${n}` }])),
    states: Object.fromEntries(rows.map(([n, , state, , , attributes = {}]) => [M(n), { entity_id: M(n), state, attributes: { friendly_name: n, ...attributes }, last_changed: new Date().toISOString() }])),
  };
  if (cardsOff) el.setHolos(false);
  if (closed.length) el.setCards(closed, false);
  el.syncDevices(true);
  const pins = () => (out.devices as any[]).filter((d) => d.pin).map((d) => `${d.name}: ${d.text}${d.unavailable ? " (gone)" : ""}`);
  const cards = () => el._holos.filter((c: any) => c.media).map((c: any) => `${c.name}: ${c.media.title}${c.media.rests ? `(${c.media.state}, rests)` : ""}`);
  return { el, out, pins, cards, rows: () => el.roomTvs(el.hass, "bed") };
}
const with_ = (r: Row, state: string, attributes: Record<string, unknown> = {}): Row => [r[0], r[1], state, r[3], r[4], { ...r[5], ...attributes }, r[6]];

test("the TV of a room, its music players and an old cast device: one card in that room, over the TV", () => {
  const h = home([QUEUE, TV, FRAME, STICK]);
  assert.deepEqual(h.cards(), ["Bedroom TV: TV/HDMI"]);
  const anchor = h.el.holoSpots?.[0];
  assert.ok(anchor);
  assert.deepEqual([anchor.x, anchor.z], [3.95, 2]);
  assert.equal(h.out.anchors.at(-1).room, "bed", "the viewer shows it while that room is open, and no other");
  assert.deepEqual(h.pins(), [], "the card says it; no icon behind it");
});

test("playing, off, nothing answers", () => {
  assert.deepEqual(home([with_(TV, "playing", { media_title: "Sample Film" }), QUEUE]).cards(), ["Bedroom TV: Sample Film"]);
  assert.deepEqual(home([with_(TV, "off"), QUEUE, FRAME]).cards(), ["Bedroom TV: (off, rests)"], "a queue that waits is not the TV");
  assert.deepEqual(home([with_(TV, "on", { source: "" })]).cards(), ["Bedroom TV: (on, rests)"], "on, and nothing to say about it");
  const gone = home([with_(TV, "unavailable"), FRAME, STICK]);
  assert.deepEqual([gone.cards(), gone.pins()], [[], ["Bedroom TV: Unavailable (gone)"]]);
});

test("one icon for the TV where its card does not show: closed by hand, or all cards off", () => {
  for (const o of [{ cardsOff: true }, { closed: [M("screen")] }]) assert.deepEqual(home([QUEUE, TV, FRAME, STICK], o).pins(), ["Bedroom TV: Bedroom TV"]);
  assert.deepEqual(home([QUEUE, with_(TV, "off"), FRAME], { cardsOff: true }).pins(), ["Bedroom TV: Off"]);
  // only the queue answers: the TV is not known to be on
  assert.deepEqual(home([QUEUE, with_(TV, "unavailable"), FRAME], { cardsOff: true }).pins(), ["Bedroom TV: Off"]);
});

test("a TV's card closed by hand stays closed when another of its players takes over, and comes back once", () => {
  const h = home([with_(TV, "off"), with_(QUEUE, "playing", { media_title: "Song" })], { closed: [M("queue")] });
  assert.deepEqual(h.cards(), []);
  h.el.hass = { ...h.el.hass, states: { ...h.el.hass.states, [M("queue")]: { ...h.el.hass.states[M("queue")], state: "idle", attributes: {} } } };
  h.el.syncDevices(true);
  assert.deepEqual(h.cards(), []);
  h.el.onCardWhen({ key: h.el._cardList[0].key, when: null });
  assert.equal(h.cards().length, 1);
});

test('an icon set to "always" by hand keeps its own', () => {
  const always: Row = [...FRAME.slice(0, 6), "always"] as unknown as Row;
  assert.deepEqual(home([QUEUE, TV, always], { cardsOff: true }).pins(), ["Bedroom TV: Bedroom TV", "frame: Unavailable (gone)"]);
  assert.deepEqual(home([QUEUE, [...TV, "always"] as unknown as Row, FRAME], { cardsOff: true }).pins(), ["screen: TV/HDMI"]);
});

/** "Choose what shows" of the first room: its rows, and a choice in it as the list sends it. */
function chooser(rows: Row[]) {
  const h = home(rows, { cardsOff: true });
  let saved = 0;
  h.el.changePlan = (c: (b: any) => void) => {
    const b = structuredClone(h.el.building);
    c(b);
    saved++;
    h.el.building = b;
    h.el.syncDevices(true);
  };
  h.el.roomId = "bed";
  h.el._choose = true;
  const values = () => h.el.renderChoose().values as any[];
  const list = () => values().find((v) => Array.isArray(v)) as any[];
  return {
    ...h,
    list: () => list().map((r) => `${r.name}: ${r.show ?? "auto"}`),
    pick: (show: string | null, at = 0) => values().filter((v) => typeof v === "function").at(-1)({ detail: { id: list()[at].id, show } }),
    saved: () => saved,
  };
}

test("a TV keeps its one row in the list of icons whatever is chosen, and the choice is for the whole TV (#858)", () => {
  const second: Row = ["second", "webostv", "on", 3.6, 2.1, { device_class: "tv" }];
  // the TV's own player and one more; only ways to it; the ways and a queue
  for (const rows of [[QUEUE, TV, second, STICK], [FRAME, ["stick", "cast", "off", 3.6, 2.1, { device_class: "tv" }] as Row], [TV]]) {
    const h = chooser(rows);
    assert.deepEqual(h.list(), ["Bedroom TV: auto"]);
    let n = 0;
    for (const [show, icons] of [["always", 1], ["never", 0], [null, 1], ["never", 0], ["always", 1], [null, 1]] as const) {
      h.pick(show);
      assert.deepEqual(h.list(), [`Bedroom TV: ${show ?? "auto"}`]);
      assert.equal(h.pins().length, icons, `${rows.length} players, ${show}`);
      assert.equal(h.saved(), ++n, "one change, so one Undo");
    }
  }
});

test("two TVs and a speaker of a room are three rows; a choice for one leaves the others (#858)", () => {
  const h = chooser([TV, FRAME, ["other", "webostv", "off", 0.3, 2, { device_class: "tv" }], ["shelf", "sonos", "idle", 2, 0.5, {}]]);
  assert.deepEqual(h.list(), ["Bedroom TV: auto", "other: auto", "shelf: auto"].map((x) => x.replace(/^[a-z]/, (c) => c.toUpperCase())));
  h.pick("never", 1);
  assert.deepEqual(h.list().map((x) => x.split(": ")[1]), ["auto", "never", "auto"]);
});

test("a TV and a soundbar are two; two TVs in a room are two", () => {
  const bar: Row = ["bar", "sonos", "idle", 3.9, 2, { device_class: "speaker", friendly_name: "Beam" }];
  assert.deepEqual(home([TV, FRAME, bar], { cardsOff: true }).pins(), ["Bedroom TV: Bedroom TV", "Beam: Idle"]);
  const two = home([TV, FRAME, ["other", "webostv", "off", 0.3, 2, { device_class: "tv" }]], { cardsOff: true });
  assert.deepEqual(two.pins(), ["Bedroom TV: Bedroom TV", "other: Off"]);
  assert.deepEqual(two.rows().map((r: any) => r.name), ["Bedroom TV", "other"]);
});

test("the room panel's row, from the panel's own states; another room has none", () => {
  const h = home([QUEUE, with_(TV, "playing", { media_title: "Sample Film", app_name: "Films" }), FRAME, STICK]);
  assert.deepEqual(h.rows(), [{ id: M("screen"), players: ["screen", "queue", "frame", "old_stick"].map(M), name: "Bedroom TV", text: "Sample Film", on: true }]);
  assert.deepEqual(h.el.roomTvs(h.el.hass, "study"), []);
  const off = home([with_(TV, "off"), QUEUE]).rows()[0];
  assert.deepEqual([off.text, off.on], ["Off", false]);
});

test("a click on the TV item itself opens its view, though the item has no entity", async () => {
  const h = home([QUEUE, TV]);
  assert.equal(h.out.targets.get("tv"), M("screen"));
  h.el.onDeviceTap(h.out.targets.get("tv"));
  await new Promise((r) => realTimeout(r, 50));
  assert.equal(h.el._zoom, `tv|${M("screen")}`);
});

test("a speaker that plays in the room has its card in that room", () => {
  const h = home([["shelf", "sonos", "playing", 5, 2, { media_title: "Song" }]]);
  assert.equal(h.out.anchors.at(-1).room, "study");
});

/** One Android TV as several integrations tell it while a film plays in an app: nobody says "playing" or a title (#800). */
const ANDROID: Row[] = [
  ["lounge_queue", "music_assistant", "idle", 3.6, 1.8, { device_class: "speaker", app_id: "music_assistant", source: "Music Assistant Queue" }, "never"],
  ["lounge_adb", "androidtv", "idle", 3.6, 2.3, { device_class: "tv", app_id: "org.litefin.app", app_name: "org.litefin.app", source: "org.litefin.app" }, "never"],
  ["lounge_remote", "androidtv_remote", "on", 3.6, 2.1, { device_class: "tv", app_id: "org.litefin.app", app_name: "org.litefin.app" }, "never"],
  ["lounge_cast", "cast", "on", 3.6, 2, { device_class: "tv", app_id: "org.litefin.app.MainActivity-org.litefin.app", app_name: "Litefin", media_title: "Litefin", volume_level: 0.3 }],
];

test("an Android TV with an app: its card shows the TV and the app by name, its icon the TV's name; never an app id (#800)", () => {
  const h = home(ANDROID);
  assert.deepEqual([h.cards(), h.pins()], [["Bedroom TV: Litefin"], []]);
  assert.deepEqual(h.rows().map((r: any) => [r.text, r.on]), [["Litefin", true]]);
  // without the player that knows the app's name, and with an app nobody knows
  assert.deepEqual(home(ANDROID.slice(0, 3)).cards(), ["Bedroom TV: Litefin"]);
  const strange = ANDROID.slice(1, 3).map((r) => with_(r, r[2], { app_id: "com.example.thing", app_name: "com.example.thing", source: "com.example.thing" }));
  assert.ok(!/example/.test(home(strange).cards()[0]!));
  // closed on this device: the icon says whose TV it is
  const closed = home(ANDROID, { closed: [M("lounge_cast")] });
  assert.deepEqual([closed.cards(), closed.pins()], [[], ["Bedroom TV: Bedroom TV"]]);
});

test("a TV item without a name of its own is called like its device, on the card, the icon and in the room (#800)", () => {
  const tv = { id: "tv", type: "tv_wall", name: null, x: 3.95, z: 2, rotation: 270, w: 1, d: 0.03, h: 0.6, mount_y: 1, entity: M("screen"), variant: null } as unknown as Furniture;
  const named = (row: Row, o = {}) => {
    const h = home([row, QUEUE], o);
    h.el.building = { ...h.el.building, floors: h.el.building.floors.map((f: any) => ({ ...f, furniture: [tv], placements: f.placements.slice(1) })) };
    h.el.willUpdate?.(new Map([["building", null]]));
    h.el.syncDevices(true);
    return h;
  };
  for (const row of [TV, with_(TV, "playing", { media_title: "Sample Film" }), with_(TV, "off")]) {
    const lounge = with_(row, row[2], { friendly_name: "Lounge TV" });
    const h = named(lounge);
    assert.match(h.cards()[0], /^Lounge TV: /);
    assert.equal(h.rows()[0].name, "Lounge TV");
    assert.equal(named(lounge, { cardsOff: true }).out.devices.find((d: any) => d.id === M("screen")).name, "Lounge TV");
  }
});

// --- the card that a tap brings (#833), a pair of speakers (#830) ---

const PAIR: Row[] = [
  ["desk_left", "sonos", "playing", 4.6, 1, { friendly_name: "Desk left", source: "AUX", volume_level: 0.4 }],
  ["desk_right", "sonos", "playing", 6.6, 1, { friendly_name: "Desk right", source: "AUX", volume_level: 0.4 }],
];
const { speakerPairs } = await import("../speaker-pairs.ts");
/** The 3D view with the part of the cards that finds the pairs. */
function paired(rows: Row[]) {
  const h = home(rows);
  h.el.cards = { pairs: speakerPairs, updated: () => undefined, willUpdate: () => undefined };
  let sound: any[] = [];
  const old = h.el.viewer;
  h.el.viewer = new Proxy(() => undefined, { get: (_t, k) => (k === "setSound" ? (l: any[]) => (sound = l) : old[k]), apply: () => undefined });
  h.el.syncDevices(true);
  return { ...h, sound: () => sound };
}

test("a left and a right speaker that play the same: one card and one set of rings between them (#830)", () => {
  const h = paired(PAIR);
  assert.deepEqual(h.cards(), ["Desk: AUX"]);
  assert.deepEqual(h.el._holos.find((c: any) => c.media).media.ids, [M("desk_left"), M("desk_right")]);
  assert.deepEqual(h.sound().map((s: any) => [Math.round(s.x * 10) / 10, s.z, s.playing, s.members]), [[5.6, 1, true, []]]);
  const two = paired([with_(PAIR[0], "playing", { media_title: "One" }), with_(PAIR[1], "playing", { media_title: "Two" })]);
  assert.equal(two.cards().length, 2);
  assert.equal(two.sound().length, 2);
});

test("paused, idle and off have no card by themselves; a tap shows it in any state (#830, #833)", () => {
  for (const state of ["paused", "idle", "off"]) {
    const h = home([with_(PAIR[0], state)]);
    assert.deepEqual(h.cards(), [], state);
    h.el._asked = M("desk_left");
    h.el.syncDevices(true);
    const m = h.el._holos.find((c: any) => c.media)?.media;
    assert.deepEqual([m?.asked, m?.state], [true, state]);
    // also while all cards are off, and it switches nothing
    h.el.setHolos(false);
    h.el.syncDevices(true);
    assert.equal(h.el._holos.filter((c: any) => c.media?.asked).length, 1);
  }
  assert.deepEqual(home([with_(TV, "paused", { media_title: "Sample Film" })]).cards(), ["Bedroom TV: Sample Film(paused, rests)"]);
});

test("a speaker that is paused has no card a moment later either; one between two songs keeps it (#830)", () => {
  for (const [state, n] of [["paused", 0], ["off", 0], ["idle", 1]] as const) {
    const h = home([PAIR[0]]);
    const id = M("desk_left");
    h.el.hass = { ...h.el.hass, states: { [id]: { ...h.el.hass.states[id], state } } };
    h.el.syncDevices(true);
    assert.equal(h.cards().length, n, state);
  }
});

test("a card put away while it plays stays away until the next time (#833)", () => {
  const h = home([PAIR[0]]);
  const id = M("desk_left");
  const say = (state: string) => {
    h.el.hass = { ...h.el.hass, states: { [id]: { ...h.el.hass.states[id], state } } };
    h.el.syncDevices(true);
    return h.cards().length;
  };
  h.el.mediaQuiet.add(id);
  assert.equal(say("playing"), 0);
  assert.equal(say("paused"), 0);
  assert.equal(say("playing"), 1);
});

test("a paused film beside a player that only says on: one truth for the card, the row and the icon; its power button too", async () => {
  const { ViewCards } = await import("./view-cards.ts");
  const film: Row = ["film", "plex", "paused", 3.6, 2, { media_title: "Sample Film", supported_features: 16385 }];
  const android: Row = ["android", "androidtv_remote", "on", 3.6, 2.1, { device_class: "tv", app_id: "com.plexapp.android", supported_features: 384 }];
  const h = home([android, film]);
  const hands = Object.create(ViewCards.prototype) as Record<string, any>;
  h.el.cards = Object.assign(hands, { view: h.el, pairs: () => new Map(), updated: () => undefined, willUpdate: () => undefined });
  h.el.syncDevices(true);
  assert.deepEqual(h.cards(), ["Bedroom TV: Sample Film(paused, rests)"], "paused: no card by itself");
  assert.deepEqual(h.rows().map((r: any) => [r.text, r.on, r.turning]), [["Paused · Sample Film", true, undefined]]);
  assert.deepEqual(h.pins(), ["Bedroom TV: Paused · Sample Film"]);
  const undo = hands.told(h.el.hass, h.el.tvOf.get(M("android"))).pressed();
  assert.deepEqual(h.rows().map((r: any) => [r.text, r.on, r.turning]), [["Turning off …", true, "off"]]);
  undo();
  assert.equal(h.rows()[0].text, "Paused · Sample Film");
});

test("the main button of the card takes a finger, though the small buttons of other cards do not (#833)", () => {
  const css = [(Fp3dView3d as unknown as { styles: unknown }).styles].flat(9).map(String).join("\n");
  const rule = css.match(/\.fp3d-with-bar \.fp3d-holo:not[^{]*:not\(([^)]*)\) \{\s*pointer-events: none/);
  assert.ok(rule?.[1]?.includes(".fp3d-mc-main") && rule[1].includes(".fp3d-holo-close"));
});
