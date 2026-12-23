// The TV of an opened room (#774) and one icon for all its players (#775): what the 3D view gives the viewer.

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Furniture } from "../model.ts";
import { stackIcons } from "../viewer/label-clear.ts";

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
  const cards = () => el._holos.filter((c: any) => c.media).map((c: any) => `${c.name}: ${c.media.title}${c.media.off ? " (off)" : ""}`);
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
  assert.deepEqual(home([with_(TV, "off"), QUEUE, FRAME]).cards(), ["Bedroom TV: Off (off)"], "a queue that waits is not the TV");
  assert.deepEqual(home([with_(TV, "on", { source: "" })]).cards(), ["Bedroom TV: On"]);
  const gone = home([with_(TV, "unavailable"), FRAME, STICK]);
  assert.deepEqual([gone.cards(), gone.pins()], [[], ["Bedroom TV: Unavailable (gone)"]]);
});

test("one icon for the TV where its card does not show: closed by hand, or all cards off", () => {
  for (const o of [{ cardsOff: true }, { closed: [M("screen")] }]) assert.deepEqual(home([QUEUE, TV, FRAME, STICK], o).pins(), ["Bedroom TV: TV/HDMI"]);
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
  h.el.onCardToggle(h.el._cardList[0].key, true);
  assert.equal(h.cards().length, 1);
});

test('an icon set to "always" by hand keeps its own', () => {
  const always: Row = [...FRAME.slice(0, 6), "always"] as unknown as Row;
  assert.deepEqual(home([QUEUE, TV, always], { cardsOff: true }).pins(), ["Bedroom TV: TV/HDMI", "frame: Unavailable (gone)"]);
  assert.deepEqual(home([QUEUE, [...TV, "always"] as unknown as Row, FRAME], { cardsOff: true }).pins(), ["screen: TV/HDMI"]);
});

test("a TV and a soundbar are two; two TVs in a room are two", () => {
  const bar: Row = ["bar", "sonos", "idle", 3.9, 2, { device_class: "speaker", friendly_name: "Beam" }];
  assert.deepEqual(home([TV, FRAME, bar], { cardsOff: true }).pins(), ["Bedroom TV: TV/HDMI", "Beam: Idle"]);
  const two = home([TV, FRAME, ["other", "webostv", "off", 0.3, 2, { device_class: "tv" }]], { cardsOff: true });
  assert.deepEqual(two.pins(), ["Bedroom TV: TV/HDMI", "other: Off"]);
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

test("icons of an open room stand clear of each other; one with no place near stays", () => {
  const at = (x: number, y: number, w = 100) => ({ x, y, w, h: 38 });
  const two = [at(50, 100), at(60, 96), at(400, 100)];
  stackIcons(two);
  assert.deepEqual(two.map((b) => b.x), [50, 60, 400]);
  assert.ok(Math.abs(two[0]!.y - two[1]!.y) >= 38 + 6 && two[2]!.y === 100 && two[1]!.y === 96);
  const many = Array.from({ length: 8 }, () => at(50, 100));
  stackIcons(many);
  assert.ok(many.every((b) => b.y - 100 <= 130));
});
