// What hangs at a window: it takes the window's place and size, goes with it, and is let go; and things for a wall on the
// outside of the house (geometry/cover-fit.ts).

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { coverOf, coverSpot, fitTo, outerSpot } from "../geometry/cover-fit.ts";
import { poseOf } from "./editor3d/on-wall.ts";
import { loadCoverKit } from "./editor/lazy.ts";
import { newFloor, type Floor, type Furniture, type Opening } from "../model.ts";
import { setPacks, type FurniturePack } from "../packs.ts";
import { buildFloorGeometry } from "../viewer/build.ts";
import { buildOpeningParts } from "../viewer/openings.ts";
import { makeEditor, planEl, square, type TestEditor } from "./editor-harness.ts";

const PACKS = new URL("../../../packs/", import.meta.url);
const itemsOf = (pack: string) =>
  readdirSync(new URL(`${pack}/`, PACKS), { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(".json") && e.name !== "pack.json")
    .map((e) => JSON.parse(readFileSync(`${e.parentPath}/${e.name}`, "utf8")))
    .filter((i) => i.id && i.parts);
const windows = itemsOf("amluto.windows");
const lamp = { id: "wall_lantern", name: { en: "Lantern" }, size: [0.2, 0.2, 0.3], mount: "wall", wall_y: 1.8, group: "deco", parts: [] };
setPacks([
  { id: "amluto.windows", name: "Windows", publisher: "t", items: windows },
  { id: "amluto.decor", name: "Decor", publisher: "t", items: itemsOf("amluto.decor") },
  { id: "test.wall", name: "Wall", publisher: "t", items: [lamp] },
] as unknown as FurniturePack[]);

const W = (id: string) => `pack:amluto.windows:${id}`;
const WALLS = { wall_interior: 0.12, wall_exterior: 0.3 };
const win = (id: string, more: Partial<Opening> = {}): Opening =>
  ({ id, room_id: "r", edge: 0, offset: 3, width: 1.2, type: "window", sill: 0.9, height: 1.3, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null, ...more }) as Opening;
const thing = (type: string, x = 1, z = 2, more: Partial<Furniture> = {}): Furniture => {
  const [ns, id] = type.split(":").slice(1);
  const size = ns === "test.wall" ? lamp.size : (ns === "amluto.windows" ? windows : itemsOf(ns)).find((i) => i.id === id).size;
  return { id: "c", type, x, z, rotation: 0, w: size[0], d: size[1], h: size[2], variant: null, ...more };
};
// the room is 6 by 4 m; its edge 0 is the wall at z = 0, outside is z < -0.3
const floorOf = (openings: Opening[], furniture: Furniture[] = [], rooms = [square("r", 0, 0, 6, 4)]): Floor => ({ ...newFloor("f", "F", 0), rooms, openings, furniture, height: 2.5 });
const blindD = thing(W("roman_plain_roll_motor")).d;
const near = (a: number | null | undefined, b: number, by = 0.0021) => assert.ok(a != null && Math.abs(a - b) < by, `${a} is not ${b}`);

test("each item of the packs is known for what it is", () => {
  const kinds = new Map(windows.map((i) => [i.id, coverOf(W(i.id))]));
  const left = [...kinds].filter(([, c]) => !c).map(([id]) => id).sort();
  assert.deepEqual(left, [
    "arched_sunburst_blind", "awning_balcony_clamp", "bay_window_curtains", "bed_canopy_net", "blind_chain_motor", "ceiling_curtain_track", "curtain_pole_bare", "curtain_robot_rod",
    "pergola_screen_vertical_roll_motor", "pull_cord_motor", "roof_window_conservatory_awning_blind", "roof_window_rails_blind", "room_divider_curtain_motor", "shutter_bay_window_set",
    "shutter_dogs_hinges_set", "shutter_round_top_window", "shutter_strap_winder", "wind_sun_sensor",
  ]);
  const out = [...kinds].filter(([, c]) => c?.out).map(([id]) => id);
  for (const id of out) assert.match(id, /^(shutters?_|roller_shutter|external_|awning_|security_grille|shop_front)/);
  for (const id of ["shutters_french_louvred", "roller_shutter_box_roll_motor", "awning_folding_arm_300", "external_zip_screen_roll_motor"]) assert.equal(kinds.get(id)!.out, true, id);
  for (const id of ["plantation_shutter_full", "shutter_solid_panels", "roman_plain_roll_motor", "vertical_patio_curtain_motor"]) assert.equal(kinds.get(id)!.out, false, id);
  assert.equal(coverOf(W("vertical_patio_curtain_motor"))!.kind, "blind");
  for (const t of ["curtain_motor", "curtains_pole_117x137", "roller_blind_120"]) assert.ok(coverOf(`pack:amluto.decor:${t}`), t);
  assert.ok(coverOf("pack:amluto.ikea-uk:vilborg_curtains_145x250"));
  for (const t of ["sofa", "curtain", "pack:amluto.kitchen-bath:shower_curtain_rail_170", "pack:amluto.electrical:switch_blind_up_down", "pack:amluto.festive:curtain_lights_window_warm", "pack:amluto.kitchen-bath:blind_corner_unit_left"]) assert.equal(coverOf(t), null, t);
});

test("a blind near a window goes to its middle, over the glass and the frame", () => {
  const f = floorOf([win("w")]);
  const p = coverSpot(f, WALLS, thing(W("roman_plain_roll_motor")), 2.7, 0.35)!;
  assert.equal(p.opening, "w");
  near(p.x, 3);
  near(p.z, blindD / 2);
  assert.equal(p.rotation, 0);
  assert.ok(p.w > 1.2 && p.w < 1.35);
  assert.ok(p.mount_y! <= 0.9 && p.mount_y! + p.h >= 2.2 && p.h < 1.45);
  assert.equal(coverSpot(f, WALLS, thing(W("roman_plain_roll_motor")), 2.7, 1.5), null, "in the room it is free");
  assert.equal(coverSpot(f, WALLS, thing(W("roman_plain_roll_motor")), 4.4, 0.1), null, "beside the window too");
});

test("sizes by kind", () => {
  const f = floorOf([win("w")]);
  const at = (id: string, o = win("w"), g = f) => fitTo(g, WALLS, thing(W(id)), o)!;
  const long = at("pinch_pleat_long_curtain_motor");
  assert.ok(long.w > 1.5 && long.mount_y! < 0.03 && long.mount_y! + long.h > 2.3, JSON.stringify(long));
  const short = at("pencil_pleat_curtain_motor");
  near(short.mount_y, 0.9);
  const cafe = at("cafe_curtain_rod");
  assert.ok(cafe.h < 0.75 && cafe.mount_y! < 0.95);
  const swag = at("swag_tail_valance");
  near(swag.h, thing(W("swag_tail_valance")).h);
  near(at("wave_ceiling_curtain_motor").mount_y! + at("wave_ceiling_curtain_motor").h, 2.49);
  // a film is as large as the pane and lies on it, in the wall
  const film = at("frosted_window_film");
  near(film.w, 0.97);
  near(film.mount_y, 1.015);
  near(film.z, -0.15 + 0.068 + thing(W("frosted_window_film")).d / 2);
  // folds are not pulled out without end, a blind is
  const broad = floorOf([win("w", { width: 5 })]);
  near(at("pinch_pleat_long_curtain_motor", broad.openings[0], broad).w, 2 * thing(W("pinch_pleat_long_curtain_motor")).w);
  near(at("roman_plain_roll_motor", broad.openings[0], broad).w, 5.06);
  // nothing inside cuts the window board; a long curtain hangs before it
  near(at("plantation_shutter_full").mount_y, 0.9);
  assert.ok(long.z - thing(W("pinch_pleat_long_curtain_motor")).d / 2 > 0.03);
  // the box of a roller shutter goes above the window
  const box = at("roller_shutter_box_roll_motor");
  assert.ok(box.mount_y! + box.h > 2.35 && box.mount_y! > 0.8);
  const awning = at("awning_drop_arm_window");
  near(awning.h, thing(W("awning_drop_arm_window")).h);
  // a curtain does not go through the corner of the room
  const corner = at("pinch_pleat_long_curtain_motor", win("w", { offset: 0.7 }));
  assert.ok(corner.w <= 1.4001);
  // never past what an item may measure
  const wide = win("w", { width: 11, offset: 6 });
  assert.equal(at("pinch_pleat_long_curtain_motor", wide, floorOf([wide], [], [square("r", 0, 0, 12, 4)])).w, 2 * thing(W("pinch_pleat_long_curtain_motor")).w);
  assert.equal(at("roman_plain_roll_motor", wide, floorOf([wide], [], [square("r", 0, 0, 12, 4)])).w, 10);
});

test("shutters and awnings go on the outer face and look away from the house", () => {
  const f = floorOf([win("w")]);
  for (const id of ["shutters_french_louvred", "roller_shutter_box_roll_motor", "awning_folding_arm_300"]) {
    const item = thing(W(id));
    const p = coverSpot(f, WALLS, item, 3.1, -0.4)!;
    near(p.z, -0.3 - item.d / 2);
    assert.equal(p.rotation, 180, id);
  }
  // any turn of the wall: the right one of the room (edge 1)
  const g = floorOf([win("w", { edge: 1, offset: 2 })]);
  const p = coverSpot(g, WALLS, thing(W("shutters_french_louvred")), 6.4, 2.1)!;
  near(p.x, 6.3 + thing(W("shutters_french_louvred")).d / 2);
  assert.equal(p.rotation, 270);
  // in a wall between two rooms there is no outside; a blind hangs in either room
  const two = floorOf([win("w")], [], [square("r", 0, 0, 6, 4), square("s", 0, -4, 6, 0)]);
  assert.equal(coverSpot(two, WALLS, thing(W("shutters_french_louvred")), 3, 0), null);
  near(coverSpot(two, WALLS, thing(W("roman_plain_roll_motor")), 3, 0.2)!.z, 0.06 + blindD / 2);
  const other = coverSpot(two, WALLS, thing(W("roman_plain_roll_motor")), 3, -0.2)!;
  near(other.z, -0.06 - blindD / 2);
  assert.equal(other.rotation, 180);
});

test("sloped windows, garage doors and solid doors are left alone; glazed doors are not", () => {
  const blind = thing(W("roman_plain_roll_motor"));
  const at = (o: Opening, item = blind) => fitTo(floorOf([o]), WALLS, item, o);
  assert.equal(at(win("w", { shape: "peak" })), null);
  assert.equal(at(win("w", { type: "garage", sill: 0 })), null);
  assert.equal(at(win("w", { type: "door", sill: 0, height: 2.1 })), null);
  const glass = win("w", { type: "door", style: "sliding", sill: 0, height: 2.1 });
  assert.equal(at(glass)!.mount_y, 0);
  near(at(glass, thing(W("pencil_pleat_curtain_motor")))!.mount_y, 0.015);
  assert.ok(at(win("w", { type: "door", sill: 0, height: 2.1 }), thing(W("magnetic_fly_curtain"))));
});

test("a window in a wall of its own (no room edge): on the side the thing is on", () => {
  const o = win("w", { wall: "fw", offset: 1 });
  const f = { ...floorOf([o]), walls: [{ id: "fw", a: [2, 2], b: [4, 2], thickness: 0.1 }] } as unknown as Floor;
  const blind = thing(W("roman_plain_roll_motor"));
  near(coverSpot(f, WALLS, blind, 3, 2.2)!.z, 2.05 + blind.d / 2);
  near(coverSpot(f, WALLS, blind, 3, 1.8)!.z, 1.95 - blind.d / 2);
});

test("an item for a wall outside the rooms hangs on the outer face", () => {
  const f = floorOf([]);
  const light = thing("pack:test.wall:wall_lantern");
  const p = outerSpot(f, WALLS, light, 2, -0.6)!;
  near(p.z, -0.4);
  assert.equal(p.rotation, 180);
  near(outerSpot(f, WALLS, light, 2, -0.2)!.z, -0.4);
  assert.equal(outerSpot(f, WALLS, light, 2, -1.5), null, "far from the house it is free");
  assert.equal(outerSpot(f, WALLS, { ...light, x: 2, z: 1 }, 2, 0.3), null, "in the room its own rule holds");
  assert.equal(outerSpot(f, WALLS, thing(W("roman_plain_roll_motor"), 0, 0, { type: "sofa" }), 2, -0.6), null);
  assert.ok(outerSpot(f, WALLS, { ...light, type: "lamp_wall" }, 2, -0.6) && outerSpot(f, WALLS, { ...light, type: "wall_socket" }, 2, -0.6));
});

// ------------------------------------------------------------------ in the editor

const item = (ed: TestEditor, id = "c"): Furniture => ed._doc.floors[0].furniture.find((m: Furniture) => m.id === id);
async function editor(openings: Opening[], furniture: Furniture[], rooms = [square("r", 0, 0, 6, 4)]) {
  await loadCoverKit();
  const ed = await makeEditor(rooms, furniture);
  Object.assign(ed._doc.floors[0], { openings, height: 2.5 });
  Object.assign(ed._doc.settings, WALLS);
  ed._view = { scale: 100, ox: 100, oy: 200 };
  return ed;
}
/** A real pointer drag on the plan, from an item's middle to a point (m). */
function drag(ed: TestEditor, to: [number, number], o = {}, id = "c", what = "data-furniture") {
  const f = what === "data-furniture" ? item(ed, id) : { x: 3, z: 0 };
  const px = (x: number, z: number): [number, number] => [100 + x * 100, 200 + z * 100];
  ed.press(...px(f.x, f.z), { target: planEl({ [what]: id }) });
  ed.move(...px((f.x + to[0]) / 2, (f.z + to[1]) / 2), o);
  ed.move(...px(...to), o);
  ed.release(...px(...to), o);
}

test("a drag puts a blind at the window with its cover; moved and widened it follows; undo", async () => {
  const ed = await editor([win("w", { cover: "cover.left" })], [thing(W("roman_plain_roll_motor"))]);
  const before = structuredClone(item(ed));
  drag(ed, [2.8, 0.2]);
  assert.equal(item(ed).opening, "w");
  assert.equal(item(ed).entity, "cover.left");
  near(item(ed).x, 3);
  const put = structuredClone(item(ed));
  ed.undo();
  assert.deepEqual(item(ed), before);
  ed.redo();
  assert.deepEqual(item(ed), put);
  ed.change((_: unknown, f: Floor) => Object.assign(f.openings[0], { width: 2, offset: 3.5, sill: 0.5 }));
  near(item(ed).x, 3.5);
  assert.ok(item(ed).w > 2 && item(ed).mount_y! < 0.51);
  // the window dragged along its wall
  ed.selectItem("opening", "w");
  drag(ed, [4.2, 0], {}, "w", "data-opening");
  near(item(ed).x, ed._doc.floors[0].openings[0].offset);
  assert.notEqual(item(ed).x, 3.5);
});

test("a step that copies only what it moves leaves the plan it came from as it was", async () => {
  const ed = await editor([win("w")], [thing(W("roman_plain_roll_motor"))]);
  drag(ed, [2.8, 0.2]);
  const base = ed._doc;
  const was = structuredClone(base);
  const next = ed.floorChanged((f: Floor) => void (f.openings = f.openings.map((o) => ({ ...o, offset: 2 }))), base, []);
  assert.deepEqual(base, was);
  near(next.floors[0].furniture[0].x, 2);
});

test("pulled away it is on its own, gives the cover back and keeps its size; a new size stays and turns the fit off", async () => {
  const ed = await editor([win("w", { cover: "cover.left" })], [thing(W("roman_plain_roll_motor"))]);
  drag(ed, [2.8, 0.2]);
  const w = item(ed).w;
  ed.selectItem("furniture", "c");
  ed.updateFurniture({ w: 1.7 });
  assert.equal(item(ed).opening_fit, false);
  assert.equal(item(ed).opening, "w");
  assert.equal(item(ed).entity, "cover.left");
  ed.change((_: unknown, f: Floor) => (f.openings[0].offset = 2.5));
  near(item(ed).x, 3);
  assert.equal(item(ed).w, 1.7);
  ed.undo();
  ed.undo();
  assert.equal(item(ed).opening_fit, undefined);
  drag(ed, [3, 2]);
  assert.equal(item(ed).opening, undefined);
  assert.ok(!item(ed).entity);
  assert.equal(item(ed).w, w);
  // Shift: no snapping
  drag(ed, [2.8, 0.2], { shiftKey: true });
  assert.equal(item(ed).opening, undefined);
});

test("the window taken away leaves the blind; a copy hangs on its own", async () => {
  const ed = await editor([win("w")], [thing(W("roman_plain_roll_motor"))]);
  drag(ed, [2.8, 0.2]);
  ed.selectItem("furniture", "c");
  ed.duplicateFurniture();
  const copy = ed._doc.floors[0].furniture[1];
  assert.equal(copy.opening, undefined);
  assert.equal(item(ed).opening, "w");
  const was = structuredClone(item(ed));
  ed.change((_: unknown, f: Floor) => (f.openings = []));
  assert.deepEqual({ ...item(ed), opening: "w" }, was);
  assert.equal("opening" in item(ed), false);
});

test("a room that moves, a thicker outer wall: what hangs there goes with the wall", async () => {
  const ed = await editor([win("w")], [thing(W("shutters_french_louvred"), 1, -2)]);
  drag(ed, [3.1, -0.5]);
  const d = item(ed).d;
  near(item(ed).z, -0.3 - d / 2);
  ed.change((doc: { settings: typeof WALLS }) => (doc.settings.wall_exterior = 0.4));
  near(item(ed).z, -0.4 - d / 2);
  ed.change((_: unknown, f: Floor) => (f.rooms[0].points = f.rooms[0].points.map(([x, z]) => [x + 7, z + 1])));
  near(item(ed).x, 10);
  near(item(ed).z, 1 - 0.4 - d / 2);
  assert.equal(item(ed).rotation, 180);
});

test("another type in its place takes the window's size too", async () => {
  const ed = await editor([win("w")], [thing(W("roman_plain_roll_motor"))]);
  drag(ed, [2.8, 0.2]);
  ed.selectItem("furniture", "c");
  ed.updateFurniture({ type: W("shutters_french_louvred"), w: 1.318, d: 0.048, h: 1.39 });
  near(item(ed).z, -0.324);
  ed.updateFurniture({ type: "sofa", w: 2, d: 0.9, h: 0.8 });
  assert.equal(item(ed).opening, undefined);
});

test("an old plan stays as it is: nothing begins to fit by itself", async () => {
  const old = thing(W("roman_plain_roll_motor"), 2.9, 0.04);
  const ed = await editor([win("w")], [old]);
  ed.change((_: unknown, f: Floor) => Object.assign(f.openings[0], { width: 2, offset: 4 }));
  assert.deepEqual(item(ed), old);
});

test("the library: a card over a window comes fitted; a wall lamp dragged outside hangs on the outer face", async () => {
  const ed = await editor([win("w")], [thing("pack:test.wall:wall_lantern")]);
  const spot = ed.spotFor(W("roman_plain_roll_motor"), [2.8, 0.3], false, 100);
  ed.placeFurniture(W("roman_plain_roll_motor"), false, spot);
  const blind = ed._doc.floors[0].furniture[1];
  assert.equal(blind.opening, "w");
  near(blind.x, 3);
  drag(ed, [4.5, -0.55]);
  near(item(ed).z, -0.4);
  assert.equal(item(ed).rotation, 180);
  // and back into the room
  drag(ed, [4.5, 0.2]);
  near(item(ed).z, 0.1);
});

test("of a place on a wall an item keeps its pose alone", () => {
  assert.deepEqual(poseOf({ roomId: "r", edge: 0, s: 1, x: 1, z: 2, rotation: 180 }), { x: 1, z: 2, rotation: 180 });
});

test("fitted things give no warning about their window or each other", async () => {
  const ed = await editor([win("w")], [thing(W("roman_plain_roll_motor")), { ...thing(W("pinch_pleat_long_curtain_motor"), 1, 3), id: "d" }]);
  drag(ed, [2.8, 0.2]);
  drag(ed, [2.8, 0.2], {}, "d");
  assert.equal(item(ed, "d").opening, "w");
  const { Places } = await import("./editor/place-rules.ts");
  const rules = new Places(ed._doc.settings, ed._doc.floors[0]);
  for (const id of ["c", "d"]) assert.deepEqual(rules.troubles(item(ed, id)), []);
});

// ------------------------------------------------------------------ in the house

test("the simple blind and the decoration are not drawn behind the one from a pack", () => {
  const o = win("w", { cover: "cover.left", blind_side: "inside" });
  const count = (o2: Opening, items: Furniture[], cover: number | null) => {
    const g = buildFloorGeometry(floorOf([o2], items), WALLS.wall_exterior, WALLS.wall_interior) as unknown as { openings: Parameters<typeof buildOpeningParts>[0] };
    const p = buildOpeningParts(g.openings, new Map([["w", { open: 0, tilt: 0, cover }]]), 99);
    return [p.blinds.getAttribute("position").count, p.frames.getAttribute("position").count];
  };
  const mine = { ...thing(W("roman_plain_roll_motor")), ...fitTo(floorOf([o]), WALLS, thing(W("roman_plain_roll_motor")), o)!, entity: "cover.left" };
  assert.ok(count(o, [], 1)[0] > 0);
  assert.equal(count(o, [mine], 1)[0], 0);
  assert.ok(count(o, [{ ...mine, entity: "cover.other" }], 1)[0] > 0, "linked to something else: the window's own blind stays");
  assert.deepEqual(count(o, [{ ...mine, opening: undefined }], 1), count(o, [], 1), "an old plan is drawn as before");
  const d = win("w", { dressing: "curtains" });
  const plain = count(win("w"), [], null)[1];
  assert.ok(count(d, [], null)[1] > plain);
  assert.equal(count(d, [mine], null)[1], plain);
});


test("a blind that is pulled past the wall still goes to its window on the inside, a shutter's rule is as it was", () => {
  const f = floorOf([win("w")]);
  const p = coverSpot(f, WALLS, thing(W("roman_plain_roll_motor")), 3.1, -0.85)!;
  assert.equal(p.opening, "w");
  near(p.z, blindD / 2);
  assert.equal(coverSpot(f, WALLS, thing(W("roman_plain_roll_motor")), 3.1, -1.4), null, "far outside it is free");
  assert.equal(coverSpot(f, WALLS, thing(W("shutters_french_louvred")), 3.1, 1.2), null, "one for outside is free in the room");
});

test("the panel of a sliding shutter lies over the window, its rail goes on beside it", () => {
  const f = floorOf([win("w")]);
  const p = coverSpot(f, WALLS, thing(W("shutter_sliding_timber_rail")), 3, -0.5)!;
  const turn = (p.rotation * Math.PI) / 180;
  near(p.x - Math.cos(turn) * 0.24 * p.w, 3);
  const again = coverSpot(f, WALLS, { ...thing(W("shutter_sliding_timber_rail")), ...p } as Furniture, p.x, p.z)!;
  near(again.x, p.x);
});
