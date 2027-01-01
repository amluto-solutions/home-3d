import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor } from "../model.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const { Fp3dEditor } = (await import("./editor.ts")) as unknown as { Fp3dEditor: new () => Record<string, any> };
const { setAttic, setKneeWall } = (await import("./editor/attic-form.ts")) as Record<string, any>;
const { loadAttic } = await import("./editor/lazy.ts");
await loadAttic();
const { roofTap, roofTapNote } = (await import("./editor/attic.ts")) as Record<string, any>;
const { roofFaces, windowCorners } = (await import("../solar.ts")) as Record<string, any>;

const near = (a: number, b: number, d = 0.002) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);

/** A house of two floors, 10 x 8 m, with the roof a test needs. */
function editor(roof: Record<string, unknown> = { type: "gable", pitch: 40 }) {
  const b = emptyBuilding();
  const room = (id: string) => ({ id, name: id, area_id: null, points: [[0, 0], [10, 0], [10, 8], [0, 8]], floor_material: "wood" }) as never;
  const [g, u] = [newFloor("g", "Ground", 0), newFloor("u", "Attic", 2.8)];
  g.rooms.push(room("hall"));
  u.rooms.push(room("studio"));
  b.floors.push(g, u);
  b.settings.roof = { ...b.settings.roof, sections: [], windows: [], ...roof } as never;
  const el = new Fp3dEditor();
  el._doc = b;
  el._floorId = "u";
  el.renderRoot = { activeElement: null };
  // a template as text: what stands in it, with its nested templates
  const text = (v: unknown): string => {
    if (Array.isArray(v)) return v.map(text).join("");
    const t = v as { strings?: string[]; values?: unknown[] };
    if (t?.strings) return t.strings.map((s, i) => s + (i < t.values!.length ? text(t.values![i]) : "")).join("");
    return typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : "";
  };
  return { el, roof: () => el._doc.settings.roof, floor: () => el._doc.floors[1], shown: () => text(el.renderAttic(el._doc.floors[1])), plan: () => text(el.renderAtticWindows(el._doc.floors[1])) };
}

test("into the roof: the one gable becomes a section with low side walls, its windows stay where they are seen, one undo", () => {
  const { el, roof, floor, shown } = editor({ type: "gable", pitch: 40, windows: [{ id: "w", face: "main:a", u: 4, v: 2.4, w: 0.78, h: 1.18 }] });
  const middle = () => {
    const w = roof().windows[0];
    const c = windowCorners(roofFaces(el._doc).find((f: { key: string }) => f.key === w.face), w);
    return [(c[0][0] + c[2][0]) / 2, (c[0][2] + c[2][2]) / 2];
  };
  const was = middle();
  assert.match(shown(), /This floor is inside the roof/);
  setAttic(el, true);
  assert.equal(roof().type, "custom");
  const [s] = roof().sections;
  assert.equal(roof().sections.length, 1);
  assert.equal(s.pitch_a, 40);
  // inside, against the wall, the slope starts 1 m above the floor; the attic goes up to the ridge
  near(s.eave_a + el._doc.settings.wall_exterior * Math.tan((40 * Math.PI) / 180) - 0.14, 3.8);
  assert.ok(floor().height > 4 && floor().height < 5);
  const now = middle();
  near(now[0], was[0], 0.05);
  near(now[1], was[1], 0.05);
  assert.equal(roof().windows[0].float, true);
  assert.match(shown(), /Low side walls/);
  el.undo();
  assert.equal(roof().type, "gable");
  assert.equal(floor().height, 2.5);
  assert.equal(roof().windows[0].face, "main:a");
});

test("another height for the side walls moves the eaves and the ridge with them", () => {
  const { el, roof, floor } = editor();
  setAttic(el, true);
  const [eave, height] = [roof().sections[0].eave_a, floor().height];
  setKneeWall(el, 1.4);
  near(roof().sections[0].eave_a, eave + 0.4);
  near(floor().height, height + 0.4);
  // a ceiling of its own stays
  el.updateFloor({ height: 2.4 });
  setKneeWall(el, 1.2);
  near(roof().sections[0].eave_b, eave + 0.2);
  assert.equal(floor().height, 2.4);
});

test("out of the roof again: the roof stands on the walls of an ordinary storey", () => {
  const { el, roof, floor, shown } = editor();
  setAttic(el, true);
  setAttic(el, false);
  assert.equal(floor().height, 2.5);
  for (const k of ["eave_a", "eave_b", "base"]) near(roof().sections[0][k], 5.3);
  assert.doesNotMatch(shown(), /Low side walls/);
});

test("no roof yet: a gable of 35 degrees; a flat roof asks for a gable first", () => {
  const none = editor({ type: "none" });
  setAttic(none.el, true);
  assert.equal(none.roof().sections[0].pitch_a, 35);
  const flat = editor({ type: "flat" });
  assert.match(flat.shown(), /Choose a gable roof first/);
});

test("roof sections there already: only the sloping ones over this floor change", () => {
  const sec = (id: string, x0: number, x1: number, shape: string, base: number) => ({ id, x0, z0: -0.24, x1, z1: 8.24, shape, axis: "x", eave_a: base, eave_b: base, pitch_a: 40, pitch_b: 40, base, overhang: null });
  const { el, roof } = editor({ type: "custom", sections: [sec("a", -0.24, 10.24, "hip", 5.3), sec("garage", 12, 16, "gable", 2.5)] });
  setAttic(el, true);
  assert.equal(roof().sections.length, 2);
  assert.ok(roof().sections[0].eave_a < 4);
  assert.equal(roof().sections[1].eave_a, 2.5);
});

test("different eaves are only shown, a locked part cannot be changed", () => {
  const { el, roof, shown } = editor();
  setAttic(el, true);
  el._roofId = roof().sections[0].id;
  el.updateRoofSection({ eave_b: roof().sections[0].eave_b + 0.6 });
  assert.match(shown(), /Low side walls: 1(\.00)? m to 1\.60? m/);
  assert.match(shown(), /Edit in the roof tool/);
  el.updateRoofSection({ locked: true });
  assert.match(shown(), /disabled=true/);
});

test("only the highest floor with rooms can lie inside the roof", () => {
  const { el } = editor();
  assert.equal(typeof el.renderAttic(el._doc.floors[0]), "symbol");
});

test("feet and inches: the side walls are typed like every length", () => {
  const { el, roof, shown } = editor();
  el._doc.settings.units = "imperial";
  setAttic(el, true);
  assert.match(shown(), /title=Low side walls>/);
  const typed = el.len;
  let set: (v: number) => void = () => {};
  el.len = (_: string, v: number, save: typeof set) => (near(v, 1), (set = save), "");
  shown();
  el.len = typed;
  // 4 feet
  set(1.2192);
  assert.ok(roof().sections[0].eave_a > 3.9);
});

test("roof windows by taps on the plan: whole on the slope, dashed over the rooms, Escape ends it", () => {
  const { el, roof, plan } = editor();
  setAttic(el, true);
  el.toggleRoofTap();
  assert.ok(roofTap(el) && el.touchPicks());
  assert.match(roofTapNote(el).text, /Tap the plan/);
  el.tapRoofWindow([3, 2]);
  el.tapRoofWindow([6, 6]);
  // at the ridge it moves down until it fits
  el.tapRoofWindow([8, 4]);
  assert.equal(roof().windows.length, 3);
  assert.ok(roof().windows.every((w: { float?: boolean }) => w.float));
  assert.equal(plan().match(/<polygon/g)?.length, 3);
  el.tapRoofWindow([30, 30]);
  assert.equal(roof().windows.length, 3);
  assert.match(roofTapNote(el).text, /no sloping roof/);
  el.undo();
  assert.equal(roof().windows.length, 2);
  el.escape();
  assert.equal(roofTap(el), false);
});
