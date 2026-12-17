// The newer keys of the import format (#694, #697): materials, colours, the roof, areas outside, library items and links.
// Files without them read exactly as before; odd values are left out with a note and never throw.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { HomeAssistant } from "../types.ts";
import { buildPlan } from "./builder.ts";
import { linkChoices, tickedCount, withLinks } from "./links.ts";
import { paintItems } from "./paint.ts";
import { readSimple } from "./simple.ts";

const sq = (x0: number, z0: number, x1: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const draft = (floor: object = {}, top: object = {}) => ({
  format: "home3d-import",
  ...top,
  floors: [{ name: "Ground floor", rooms: [{ name: "Living room", points: sq(0, 0, 5, 4) }, { name: "Hall", points: sq(5, 0, 7, 4) }], ...floor }],
});
const build = (d: object, opt = {}) => buildPlan(readSimple(d), opt);

test("a room's floor and colours, a door's kind and leaves, the colour outside", () => {
  const { building: b, warnings } = build(
    draft(
      {
        rooms: [{ name: "Garage", points: sq(0, 0, 5, 4), floor_material: "Tiles", floor_color: "#ABC", wall_color: "#102030" }],
        doors: [{ at: [2.5, 4], width: 2.4, kind: "door", leaves: 2 }, { at: [2.5, 0], width: 1, kind: "garage" }, { at: [0, 2], width: 2.4 }],
        windows: [{ at: [5, 2], width: 2, leaves: 1 }],
      },
      { facade_color: "#e8e2d6" },
    ),
  );
  const f = b.floors[0];
  assert.deepEqual([f.rooms[0].floor_material, f.rooms[0].floor_color, f.rooms[0].wall_color], ["tiles", "#aabbcc", "#102030"]);
  assert.deepEqual(f.openings.map((o) => [o.type, o.leaves]), [["door", 2], ["garage", 1], ["garage", 1], ["window", 1]]);
  assert.equal(b.settings.facade_color, "#e8e2d6");
  assert.deepEqual(warnings, []);
});

test("a roof by one word, by its sections, and a hip roof over the top floor", () => {
  const gable = build(draft({}, { roof: { type: "gable", pitch: 42, ridge: "short", overhang: 0.6, material: "slate", color: "#333333" } })).building.settings.roof;
  assert.deepEqual([gable.type, gable.pitch, gable.ridge, gable.overhang, gable.material, gable.color], ["gable", 42, "short", 0.6, "slate", "#333333"]);
  const hip = build(draft({}, { roof: { type: "hip" } })).building;
  const [s] = hip.settings.roof.sections!;
  assert.deepEqual([hip.settings.roof.type, s.shape], ["custom", "hip"]);
  assert.ok(s.x0 < 0 && s.x1 > 7 && s.z0 < 0 && s.z1 > 4);
  // sections turn and shift with the plan; a ridge along x then runs along z
  const parts = draft({}, { units: "cm", roof: { sections: [{ shape: "gable", from: [0, 0], to: [5, 4], ridge: "x", eave: 300, pitch: 30 }, { shape: "dome", from: [0, 0], to: [1, 1] }] } });
  parts.floors[0].rooms = [{ name: "a", points: sq(0, 0, 500, 400) }];
  (parts as any).roof.sections[0].to = [500, 400];
  const turned = build(parts, { turn: 90 });
  const t = turned.building.settings.roof.sections!;
  assert.equal(t.length, 1);
  assert.deepEqual([t[0].axis, t[0].eave_a, t[0].pitch_a], ["z", 3, 30]);
  assert.ok(t[0].x1 - t[0].x0 < t[0].z1 - t[0].z0);
  assert.deepEqual(turned.warnings.map((w) => [w.code, w.n]), [["values_odd_house", 1]]);
});

test("areas outside keep their place beside the house", () => {
  const { building: b } = build(draft({ outdoor: [{ type: "terrace", points: sq(-3, 0, 0, 4), name: "Deck" }, { type: "hedge", points: sq(8, 0, 9, 4), height: 1.8 }, { type: "moat", points: sq(0, 5, 1, 6) }, { type: "lawn", points: [[0, 0]] }] }));
  const f = b.floors[0];
  assert.deepEqual(f.outdoor.map((a) => [a.type, a.name, a.height]), [["terrace", "Deck", undefined], ["hedge", undefined, 1.8]]);
  // the plan's corner is the house's: the terrace lies left of it
  assert.deepEqual(f.rooms[0].points[0], [0, 0]);
  assert.equal(Math.min(...f.outdoor[0].points.map((p) => p[0])), -3);
});

test("an item found in the library brings its size and its mirror twin; a size that is written wins", () => {
  const find = () => ({ type: "pack:a.b:c", size: [2, 1, 0.8] as const, mirror: true });
  const { building: b } = build(draft({ furniture: [{ find: "corner sofa", at: [1, 1] }, { find: "corner sofa", at: [3, 1], width: 2.4 }] }), { find });
  assert.deepEqual(b.floors[0].furniture.map((m) => [m.type, m.w, m.d, m.mirror]), [["pack:a.b:c", 2, 1, true], ["pack:a.b:c", 2.4, 1, true]]);
  // without a library (or a hit) the built-in kind, then the words
  const { building: c } = build(draft({ furniture: [{ find: "flugelhorn", type: "sofa", at: [1, 1] }, { item: "pack:x:y", find: "washing machine", at: [3, 1] }] }), { find: () => null });
  assert.deepEqual(c.floors[0].furniture.map((m) => m.type), ["sofa", "washer"]);
});

test("a main colour goes on the part that shows it", () => {
  const r = build(draft({ furniture: [{ type: "sofa", at: [1, 1], color: "#ff0000" }, { type: "wardrobe", at: [3, 3], color: "red" }] }));
  const [sofa, wardrobe] = paintItems(r.building, r.colours).floors[0].furniture;
  assert.deepEqual(Object.values(sofa.colors ?? {}), ["#ff0000"]);
  assert.equal(wardrobe.colors, undefined);
  assert.equal(r.building.floors[0].furniture[0].colors, undefined);
  assert.deepEqual(r.warnings.map((w) => [w.code, w.n]), [["values_odd", 1]]);
});

const hass = {
  states: { "light.sofa": { attributes: { friendly_name: "Sofa lamp" } }, "binary_sensor.door": { attributes: {} }, "lock.front": { attributes: {} } },
  areas: { living_room: { area_id: "living_room", name: "Living room" } },
} as unknown as HomeAssistant;

test("links are offered with what is wrong, and only ticked ones reach the plan (#697)", () => {
  const d = draft({
    rooms: [{ name: "Living", points: sq(0, 0, 5, 4), area: "living ROOM" }, { name: "Hall", points: sq(5, 0, 7, 4), area: "Hallway" }],
    doors: [{ at: [6, 4], contact: "binary_sensor.door", lock: "lock.front", cover: "light.sofa" }, { at: [5, 2], lock: "lock.gone" }],
    furniture: [{ type: "lamp_floor", at: [1, 1], entity: "light.sofa" }, { type: "lamp_floor", at: [2, 1], entity: "<img src=x>" }],
  });
  const r = build(d);
  const links = linkChoices(r.links, hass);
  assert.deepEqual(links.map((l) => [l.field, l.state, l.label]), [
    ["area", "ok", "Living room"],
    ["area", "unknown", "Hallway"],
    ["contact", "ok", "binary_sensor.door"],
    ["lock", "ok", "lock.front"],
    ["cover", "kind", "Sofa lamp"],
    ["lock", "unknown", "lock.gone"],
    ["entity", "ok", "Sofa lamp"],
    ["entity", "unknown", "<img src=x>"],
  ]);
  // nothing is ticked at first, so nothing is linked (#698)
  const none = withLinks(r.building, links, new Set()).floors[0];
  assert.deepEqual(none.rooms.map((x) => x.area_id), [null, null]);
  assert.deepEqual([none.openings[0].contact ?? null, none.openings[0].lock ?? null], [null, null]);
  assert.deepEqual(none.furniture.map((m) => m.entity ?? null), [null, null]);
  assert.equal(tickedCount(links, new Set()), 0);
  // a tick on a link that cannot be ticked does nothing
  const ticked = new Set(links.filter((_, i) => i !== 3).map((l) => l.key));
  assert.equal(tickedCount(links, ticked), 3);
  const f = withLinks(r.building, links, ticked).floors[0];
  assert.deepEqual(f.rooms.map((x) => x.area_id), ["living_room", null]);
  assert.deepEqual([f.openings[0].contact, f.openings[0].lock ?? null, f.openings[0].cover, f.openings[1].lock ?? null], ["binary_sensor.door", null, null, null]);
  assert.deepEqual(f.furniture.map((m) => m.entity), ["light.sofa", null]);
  // the keys name the entry of the file, so a tick survives building the plan again
  assert.deepEqual(linkChoices(build(d, { turn: 90 }).links, hass).map((l) => l.key).sort(), links.map((l) => l.key).sort());
});

test("odd values in every new key never throw", () => {
  const odd = [null, 5, "x", [], {}, [null], [{}], true, NaN];
  for (const v of odd)
    build(draft({ outdoor: v, rooms: [{ name: v, points: sq(0, 0, 5, 4), floor_material: v, floor_color: v, wall_color: v, area: v }], doors: [{ at: [2, 0], kind: v, leaves: v, contact: v, lock: v, cover: v, width: v }], furniture: [{ at: [1, 1], item: v, find: v, color: v, entity: v, type: v, name: v }] }, { facade_color: v, roof: v, unsure: v }));
  for (const v of odd) build(draft({}, { roof: { type: v, pitch: v, ridge: v, overhang: v, material: v, color: v, sections: [{ shape: "hip", from: v, to: v, eave: v, pitch: v, ridge: v }] } }));
});

test("a terrace door, a passage, the hinge's end and the way a door swings (round 2)", () => {
  for (const turn of [0, 90, 180]) {
    const r = build(
      draft({
        doors: [{ at: [5, 2], hinge: [5, 1.6], opens_into: "hall" }, { at: [2, 4], kind: "patio" }, { at: [6, 0], kind: "opening", width: 1.2, leaves: 2 }, { at: [6, 4], hinge: [6.4, 4], opens_into: "Outside" }, { at: [5, 3.5], width: 0.5, opens_into: "Nowhere", hinge: "x" }],
        windows: [{ at: [2, 0], hinge: [1.5, 0] }],
      }),
      { turn },
    );
    const f = r.building.floors[0];
    const room = (id: string) => f.rooms.find((x) => x.id === id)!.name;
    assert.deepEqual(
      f.openings.map((o) => [room(o.room_id), o.type, o.style ?? null, o.leaves, o.hinge, o.swing, o.sill, o.height, o.width]),
      [
        ["Living room", "door", null, 1, "left", "out", 0, 2.01, 0.9],
        ["Living room", "window", null, 2, "left", "in", 0, 2.1, 1.8],
        ["Hall", "door", "passage", 1, "left", "in", 0, 2.01, 1.2],
        ["Hall", "door", null, 1, "left", "out", 0, 2.01, 0.9],
        ["Living room", "door", null, 1, "left", "in", 0, 2.01, 0.5],
        ["Living room", "window", null, 1, "left", "in", 0.9, 1.3, 1.2],
      ],
      String(turn),
    );
    // the hinge at the other end turns the door round
    assert.equal(build(draft({ doors: [{ at: [5, 2], hinge: [5, 2.4] }] }), { turn }).building.floors[0].openings[0].hinge, "right");
    assert.deepEqual(r.warnings.map((w) => [w.code, w.n]), [["values_odd", 2]]);
  }
});

test("a round item is never stretched to an oval", () => {
  const find = () => ({ type: "pack:a:round_rug", size: [2, 2, 0.01] as const, round: true });
  const sizes = build(draft({ furniture: [{ find: "rug", at: [2, 2], width: 3, depth: 2 }, { find: "rug", at: [2, 2], width: 1.5 }, { find: "rug", at: [2, 2] }] }), { find }).building.floors[0].furniture.map((m) => [m.w, m.d]);
  assert.deepEqual(sizes, [[2.5, 2.5], [1.5, 1.5], [2, 2]]);
});
