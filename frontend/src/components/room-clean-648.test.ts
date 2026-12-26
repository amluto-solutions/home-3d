// "Clean this room" in the room panel (#648): only a robot that cleans by Home Assistant area and has this room's area in
// its own mapping; no plan field, no guess, never in time travel or on a card that only looks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { areaRobots, cleanRoomCall, pickRobot, robotsCleaningArea, roomCleaner } from "../room-cleaning.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined };
const { Fp3dRoomPanel } = (await import("./room-panel.ts")) as unknown as { Fp3dRoomPanel: new () => Record<string, any> };

const CLEAN_AREA = 16384;
const vac = (id: string, features: number | undefined, state = "docked") => ({ entity_id: id, state, attributes: { friendly_name: id, ...(features === undefined ? {} : { supported_features: features }) } });

/** A Home Assistant with robots; `maps` is each robot's area mapping in its registry entry (null: the registry says no). */
function ha(robots: Record<string, ReturnType<typeof vac>>, maps: Record<string, Record<string, unknown> | null>, over: Record<string, unknown> = {}) {
  const asked: string[] = [];
  const sent: string[] = [];
  const hass = {
    language: "en",
    areas: { lounge: { name: "Lounge", floor_id: "ground" }, bed: { name: "Bedroom", floor_id: "up" } },
    entities: {},
    devices: {},
    states: { "light.a": { entity_id: "light.a", state: "on", attributes: {} }, ...robots },
    callWS: async (msg: { type: string; entity_id: string }) => {
      asked.push(`${msg.type} ${msg.entity_id}`);
      const m = maps[msg.entity_id];
      if (m === null || m === undefined) throw new Error("unauthorized");
      return { options: { vacuum: { area_mapping: m } } };
    },
    callService: async (d: string, s: string, data: Record<string, unknown>) => void sent.push(`${d}.${s} ${JSON.stringify(data)}`),
    ...over,
  };
  return { hass: hass as never, asked, sent };
}

test("only robots that clean by area and can be sent are candidates (#648)", () => {
  const { hass } = ha({ "vacuum.b": vac("vacuum.b", CLEAN_AREA | 1), "vacuum.a": vac("vacuum.a", CLEAN_AREA), "vacuum.old": vac("vacuum.old", 4084), "vacuum.nof": vac("vacuum.nof", undefined), "vacuum.off": vac("vacuum.off", CLEAN_AREA, "unavailable") }, {});
  assert.deepEqual(areaRobots(hass), ["vacuum.a", "vacuum.b"]);
});

test("a robot covers a room when its own mapping lists the room's area (#648)", async () => {
  const { hass } = ha({ "vacuum.a": vac("vacuum.a", CLEAN_AREA), "vacuum.b": vac("vacuum.b", CLEAN_AREA) }, { "vacuum.a": { lounge: [3], bed: [] }, "vacuum.b": { bed: [5] } });
  assert.deepEqual(await robotsCleaningArea(hass, "lounge"), ["vacuum.a"]);
  // an area with no rooms of the robot mapped to it is not covered
  assert.deepEqual(await robotsCleaningArea(hass, "bed"), ["vacuum.b"]);
  assert.deepEqual(await robotsCleaningArea(hass, "kitchen"), []);
});

test("unknown means no button: no area, a mapping that cannot be read, no robot that cleans by area (#648)", async () => {
  const one = ha({ "vacuum.a": vac("vacuum.a", CLEAN_AREA) }, { "vacuum.a": null });
  // not an admin: the registry says no
  assert.equal(await roomCleaner(one.hass, "lounge", false), null);
  assert.equal(await roomCleaner(one.hass, null, false), null);
  assert.equal(await roomCleaner(one.hass, "", false), null);
  const none = ha({ "vacuum.a": vac("vacuum.a", 4084) }, { "vacuum.a": { lounge: [1] } });
  assert.equal(await roomCleaner(none.hass, "lounge", false), null);
  assert.equal(none.asked.length, 0);
  const empty = ha({}, {});
  assert.equal(await roomCleaner(empty.hass, "lounge", false), null);
});

test("in time travel and on a card that only looks nothing is asked and nothing is offered (#648)", async () => {
  const { hass, asked } = ha({ "vacuum.a": vac("vacuum.a", CLEAN_AREA) }, { "vacuum.a": { lounge: [1] } });
  assert.equal(await roomCleaner(hass, "lounge", true), null);
  assert.equal(asked.length, 0);
  assert.equal(await roomCleaner(hass, "lounge", false), "vacuum.a");
});

test("with several robots the one on the area's floor is offered, else the first (#648)", () => {
  const { hass } = ha({}, {}, { entities: { "vacuum.a": { entity_id: "vacuum.a", area_id: "lounge" }, "vacuum.b": { entity_id: "vacuum.b", area_id: "bed" } } });
  assert.equal(pickRobot(hass, "lounge", ["vacuum.a", "vacuum.b"]), "vacuum.a");
  assert.equal(pickRobot(hass, "bed", ["vacuum.a", "vacuum.b"]), "vacuum.b");
  assert.equal(pickRobot(hass, "kitchen", ["vacuum.a", "vacuum.b"]), "vacuum.a");
  assert.equal(pickRobot(hass, "lounge", []), null);
});

test("the call is the one the robot's device popup sends (#648)", () => {
  assert.deepEqual(cleanRoomCall("vacuum.a", "lounge"), { domain: "vacuum", service: "clean_area", data: { entity_id: "vacuum.a", cleaning_area_id: ["lounge"] } });
});

function panel(hass: unknown, over: Record<string, unknown> = {}) {
  const el = new Fp3dRoomPanel();
  el.hass = hass;
  el.room = { id: "r1", name: "Lounge", area_id: "lounge", points: [[0, 0], [4, 0], [4, 4], [0, 4]] };
  el.floor = { id: "f1", rooms: [el.room], furniture: [], openings: [], placements: [{ entity_id: "light.a", x: 1, z: 1 }] };
  el.readOnly = false;
  Object.assign(el, over);
  return el;
}
const text = (v: unknown): string => {
  if (v == null || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(text).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  return typeof v === "object" ? (t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? text(t.values![i]) : "")).join("") : "") : String(v);
};
const settle = () => new Promise((r) => setTimeout(r, 0));

test("the room panel offers one button for a covered room and sends the robot to the area (#648)", async () => {
  const { hass, sent } = ha({ "vacuum.a": vac("vacuum.a", CLEAN_AREA) }, { "vacuum.a": { lounge: [1] } });
  const el = panel(hass);
  assert.doesNotMatch(text(el.render()), /fp3d-rp-clean/, "nothing before the answer is known");
  el.willUpdate(new Map());
  await settle();
  const html = text(el.render());
  assert.equal(html.match(/fp3d-rp-clean/g)?.length, 1);
  assert.match(html, /Clean this room/);
  // the button's click is the service call
  const fn = (el.robotButton(el.hass.states["vacuum.a"], "Robot") as { values: unknown[] }).values.find((v) => typeof v === "function") as (() => void) | undefined;
  assert.ok(fn, "the button has a click");
  fn();
  await settle();
  assert.deepEqual(sent, ['vacuum.clean_area {"entity_id":"vacuum.a","cleaning_area_id":["lounge"]}']);
});

test("the room panel shows no button without an area, in time travel, on a card that only looks, or for an uncovered room (#648)", async () => {
  const mk = () => ha({ "vacuum.a": vac("vacuum.a", CLEAN_AREA) }, { "vacuum.a": { lounge: [1] } }).hass;
  for (const [name, over] of [["no area", { room: { id: "r1", name: "Lounge", area_id: null, points: [] } }], ["time travel", { readOnly: true }], ["view only", { readOnly: true, viewOnly: true }]] as const) {
    const el = panel(mk(), over as Record<string, unknown>);
    el.willUpdate(new Map());
    await settle();
    assert.doesNotMatch(text(el.render()), /fp3d-rp-clean/, name);
  }
  const el = panel(mk(), { room: { id: "r2", name: "Bedroom", area_id: "bed", points: [] } });
  el.willUpdate(new Map());
  await settle();
  assert.doesNotMatch(text(el.render()), /fp3d-rp-clean/, "uncovered room");
});

test("the button goes away when the panel turns read only (#648)", async () => {
  const el = panel(ha({ "vacuum.a": vac("vacuum.a", CLEAN_AREA) }, { "vacuum.a": { lounge: [1] } }).hass);
  el.willUpdate(new Map());
  await settle();
  assert.match(text(el.render()), /fp3d-rp-clean/);
  el.readOnly = true;
  el.willUpdate(new Map());
  assert.doesNotMatch(text(el.render()), /fp3d-rp-clean/);
});

test("the panel draws again when the robot is found: the field is a reactive state (#648)", () => {
  const props = (Fp3dRoomPanel as unknown as { properties: Record<string, { state?: boolean }> }).properties;
  assert.equal(props._cleaner?.state, true);
});
