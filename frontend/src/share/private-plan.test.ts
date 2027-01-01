import assert from "node:assert/strict";
import { test } from "node:test";
import type { Building, Furniture } from "../model.ts";
import { PLAN_CONTRACT } from "../plan-contract.fixture.ts";
import { hasMap, shareLamp, shareable, sharePlan, type ShareKind, type SharePlanOptions } from "./private-plan.ts";

const plain: ShareKind = { vehicle: false, camera: false, ownModel: false };
const kinds: Record<string, Partial<ShareKind>> = { car: { vehicle: true }, cam: { camera: true }, mine: { ownModel: true } };
const opts = (o: Partial<SharePlanOptions> = {}): SharePlanOptions => ({ map: false, ownModels: false, hidden: new Set(), kind: (t) => ({ ...plain, ...kinds[t] }), now: new Date(2026, 5, 15, 12), ...o });

/** The contract plan (every field the format has, filled) with each text and number marked by where it stands. */
function marked(): { plan: Building; numbers: Map<number, string> } {
  const numbers = new Map<number, string>();
  let n = 100_000;
  const walk = (v: unknown, path: string): unknown => {
    if (typeof v === "string") return `SECRET ${path}`;
    if (typeof v === "number") {
      numbers.set(++n, path);
      return n;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, `${path}[]`));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, path ? `${path}.${k}` : k)]));
    return v;
  };
  const plan = walk(PLAN_CONTRACT, "") as Building;
  // the conditions that would leave the item out are tested on their own
  for (const fl of plan.floors) for (const f of fl.furniture) Object.assign(f, { show_when: null, look_of: null });
  return { plan, numbers };
}

/** Where the texts and numbers of a value came from. */
function traces(v: unknown, numbers: Map<number, string>, out = new Set<string>()): Set<string> {
  if (typeof v === "string") for (const m of v.matchAll(/SECRET (\S*)/g)) out.add(m[1]!);
  else if (typeof v === "number" && numbers.has(v)) out.add(numbers.get(v)!);
  else if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v)) {
      traces(k, numbers, out);
      traces(x, numbers, out);
    }
  return out;
}

const strip = (b: Building) => ({ ...b, recipes: undefined });

// Every text of a plan that may reach the shared picture's 3D view. They say what a thing is made of, never whose it is.
// Before you add one: could it hold a name, an address, a link, a picture or an entity? Then it stays out.
const TEXTS = [
  "floors[].id",
  "floors[].furniture[].bin_color", "floors[].furniture[].bin_kind", "floors[].furniture[].bin_lid", "floors[].furniture[].id",
  "floors[].furniture[].rack.slots[].face", "floors[].furniture[].rack.slots[].id", "floors[].furniture[].rack.slots[].on", "floors[].furniture[].rack.slots[].type",
  "floors[].furniture[].stair_landing", "floors[].furniture[].stair_top", "floors[].furniture[].stair_turn", "floors[].furniture[].type", "floors[].furniture[].variant",
  "floors[].openings[].hinge", "floors[].openings[].id", "floors[].openings[].room_id", "floors[].openings[].shape", "floors[].openings[].style", "floors[].openings[].swing",
  "floors[].openings[].type", "floors[].openings[].wall", "floors[].openings[].blind_side", "floors[].openings[].well",
  "floors[].outdoor[].id", "floors[].outdoor[].outline", "floors[].outdoor[].pool_shape", "floors[].outdoor[].type", "floors[].outdoor[].above",
  "floors[].rooms[].facades[]", "floors[].rooms[].floor_color", "floors[].rooms[].floor_material", "floors[].rooms[].id", "floors[].rooms[].wall_color", "floors[].rooms[].wall_colors[]",
  "floors[].rooms[].wall_tiles[].color", "floors[].rooms[].wall_tiles[].grout", "floors[].openings[].frame_color", "floors[].openings[].leaf_color", "floors[].openings[].leaf_color_out", "floors[].openings[].leaf_finish", "floors[].openings[].action", "floors[].openings[].dressing", "floors[].openings[].dressing_color", "settings.frame_color", "settings.door_color",
  "floors[].openings[].sill_board", "floors[].furniture[].valve_position", "floors[].outdoor[].slope_dir", "settings.roof.solar[].skip[]",
  "floors[].walls[].color", "floors[].walls[].id",
  "settings.facade_color", "settings.roof.color", "settings.roof.material", "settings.roof.ridge", "settings.roof.type",
  "settings.roof.sections[].axis", "settings.roof.sections[].color", "settings.roof.sections[].end_u0", "settings.roof.sections[].end_u1", "settings.roof.sections[].id",
  "settings.roof.sections[].material", "settings.roof.sections[].shape", "settings.roof.solar[].align", "settings.roof.solar[].face", "settings.roof.solar[].id",
  "settings.roof.solar[].layout", "settings.roof.solar[].look", "settings.roof.windows[].face", "settings.roof.windows[].id",
];

test("no text of the plan reaches the shared view but those on the list", () => {
  const { plan, numbers } = marked();
  const got = [...traces(strip(sharePlan(plan, opts())), numbers)].filter((p) => ![...numbers.values()].includes(p))
    .filter((p) => !/^floors\[\]\.furniture\[\]\.(colors|materials)\.[a-z]+$/.test(p)); // a colour and a material per part
  const wrong = got.filter((p) => !TEXTS.includes(p));
  assert.deepEqual(wrong, [], "a new text in the shared plan: is it private?");
  // the test would pass on an empty plan too
  assert.ok(got.includes("floors[].rooms[].wall_color") && got.includes("floors[].furniture[].type"));
});

test("names, links, pictures and everything a state hangs on stay out", () => {
  const { plan, numbers } = marked();
  const text = JSON.stringify(strip(sharePlan(plan, opts({ map: true, ownModels: true }))));
  const got = [...traces(JSON.parse(text), numbers)].join("\n");
  assert.doesNotMatch(got, /name|alias|area_id|entit|sign|picture|image|background|backdrop|pets?\b|vacuum|person|presence|energy|camera|weather|link|url|user|view|preset|favorite|lat$|lon$|\.at$|temperature|humidity|climate|live/m);
});

test("a colour behind the house stays, a picture goes", () => {
  const { plan } = marked();
  const of = (kind: string) => sharePlan({ ...plan, settings: { ...plan.settings, backdrop: { kind, color: "#112233", color2: "#445566", image: "/local/garden.jpg", dim: 0.4 } as never } }, opts()).settings.backdrop;
  assert.deepEqual(of("gradient"), { kind: "gradient", color: "#112233", color2: "#445566" });
  assert.equal(of("image"), null);
});

test("north and the map come only with the map switch, and then without coordinates", () => {
  const { plan } = marked();
  const map = { on: true, lat: 51.5, lon: -0.1, at: 1_700_000_000, radius: 100, buildings: [{ points: [[1, 1], [2, 2], [3, 1]], height: 5 }], ways: [], areas: [] };
  Object.assign(plan.settings, { north: 33, surroundings: map });
  assert.equal(hasMap(plan), true);
  const off = sharePlan(plan, opts());
  assert.equal(off.settings.surroundings, undefined);
  assert.equal(off.settings.north, 0);
  const on = sharePlan(plan, opts({ map: true }));
  assert.equal(on.settings.north, 33);
  assert.equal(on.settings.surroundings!.buildings.length, 1);
  assert.deepEqual([on.settings.surroundings!.lat, on.settings.surroundings!.lon, on.settings.surroundings!.at], [0, 0, 0]);
  assert.equal(plan.settings.surroundings!.lat, 51.5, "the plan itself is not touched");
});

const item = (type: string, more: Partial<Furniture> = {}): Furniture => ({ id: type, type, x: 0, z: 0, rotation: 0, w: 1, d: 1, h: 1, ...more }) as Furniture;

test("cars, cameras, parking spots, signs and what guards the house are left out", () => {
  const ok = (f: Furniture, o: Partial<SharePlanOptions> = {}) => shareable(f, opts(o));
  assert.equal(ok(item("sofa")), true);
  for (const t of ["car", "cam", "parking", "neon_sign", "pack:x:key_safe_outdoor", "pack:x:home_safe_small", "pack:x:alarm_siren_outdoor", "pack:x:alarm_keypad_wall", "pack:x:unifi_up_alarmhub_kit", "pack:x:careline_alarm"]) assert.equal(ok(item(t)), false, t);
  for (const t of ["pack:x:smoke_alarm", "pack:x:dekad_alarm_clock_10", "pack:x:sunrise_alarm_lamp"]) assert.equal(ok(item(t)), true, t);
  assert.equal(ok(item("sofa", { look_of: "camera.door" } as never)), false, "the look of a placed camera");
  assert.equal(ok(item("mine")), false);
  assert.equal(ok(item("mine"), { ownModels: true }), true);
  assert.equal(ok(item("sofa"), { hidden: new Set(["sofa"]) }), false, "hidden on this screen");
});

test("an item that follows an entity is out, one that follows the calendar shows by the date", () => {
  assert.equal(shareable(item("tree", { show_when: { entity: "input_boolean.away", when: "on" } } as never), opts()), false);
  const base = marked().plan;
  const tree = item("tree", { show_when: { intervals: [{ from: "12-01", to: "01-06" }] } } as never);
  const at = (now: Date) => sharePlan({ ...base, floors: [{ ...base.floors[0]!, furniture: [tree] }] }, opts({ now })).floors[0]!.furniture;
  assert.equal(at(new Date(2026, 11, 20)).length, 1);
  assert.equal("show_when" in at(new Date(2026, 11, 20))[0]!, false);
  assert.equal(at(new Date(2026, 5, 20)).length, 0);
});

test("a lamp in the picture says nothing about the real one", () => {
  const real = { id: "light.bedroom_anna", floorId: "f", roomId: "r", name: "Bedroom", ownName: "Bed", caption: "Bed", text: "80 %", active: true, effect: true, fanSpeed: 1, power: 12, powerText: "12 W", glow: { color: [1, 0, 0], level: 0.2 }, x: 1, z: 2, y: 3, lamp: "table", icon: "<svg>" };
  for (const lit of [true, false]) {
    const m = shareLamp(real, 4, lit);
    assert.doesNotMatch(JSON.stringify(m), /bedroom|bed\b|80 %|12 W|svg|anna/i);
    assert.deepEqual([m.id, m.x, m.z, m.lamp, m.active, m.fanSpeed], ["lamp:4", 1, 2, "table", lit, 0]);
    assert.equal(!!m.glow, lit);
  }
  // the picture of the screen: the light it gives and nothing else
  const m = shareLamp(real, 4, { color: [1, 0, 0], level: 0.2 });
  assert.deepEqual([m.active, m.glow], [true, { color: [1, 0, 0], level: 0.2 }]);
  assert.doesNotMatch(JSON.stringify(m), /bedroom|bed\b|80 %|12 W|svg|anna/i);
  assert.equal(shareLamp(real, 4, null).active, false);
});
