// The roof over an attic (public issue 12): closed gables, windows that stay on the slope, the mansard's two slopes, the shadow.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Room, type RoofSection } from "./model.ts";
import { ROOF_THICK, sectionGeometry, sectionHeightAt, sectionOverhang, sectionUV } from "./roof-sections.ts";
import { faceAt, fieldModules, pointOnFace, roofFaces, surfacePoint, windowCorners } from "./solar.ts";
import { placeRoofWindow, windowFit } from "./roof-window-place.ts";
import { buildRoof } from "./viewer/roof.ts";
import { roofSnowPositions } from "./viewer/snow.ts";
import { houseShadow, shadowBox } from "./viewer/sun-shadow.ts";

const rect = (id: string, x0: number, z0: number, x1: number, z1: number): Room => ({ id, name: id, area_id: null, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], floor_material: "wood" });
const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);
const WALL = 0.24;

/** A house of 12 × 8 m with an attic under one section: side walls of 1 m. */
function house(over: Partial<RoofSection> = {}, attic: { height?: number; room?: [number, number, number, number] } = {}): Building {
  const b = emptyBuilding();
  b.settings.wall_exterior = WALL;
  const top = { ...newFloor("attic", "Attic", 2.75), height: attic.height ?? 2.5, rooms: [rect("studio", ...(attic.room ?? [0, 0, 12, 8]))] };
  b.floors = [{ ...newFloor("ground", "Ground", 0), height: 2.5, rooms: [rect("living", 0, 0, 12, 8)] }, top];
  const pitch = over.pitch_a ?? 40;
  const eave = 2.75 + 1 + ROOF_THICK - WALL * tan(pitch);
  const sec: RoofSection = { id: "s", x0: -WALL, z0: -WALL, x1: 12 + WALL, z1: 8 + WALL, shape: "gable", axis: "x", eave_a: eave, eave_b: eave, pitch_a: pitch, pitch_b: pitch, base: 2.75, ...over };
  b.settings.roof = { type: "custom", pitch, overhang: 0.4, sections: [sec] };
  return b;
}

/** The vertical faces the roof draws in the plane x = at: their area (m²). */
function wallArea(b: Building, at: number, tol = 0.03): number {
  let area = 0;
  for (const part of buildRoof(b)) {
    const p = part.solid.p;
    const y0 = part.floor.elevation + part.base;
    for (let i = 0; i < p.length; i += 9) {
      if (![0, 3, 6].every((k) => Math.abs(p[i + k] - at) < tol)) continue;
      const [ay, az, by, bz, cy, cz] = [p[i + 1] + y0, p[i + 2], p[i + 4] + y0, p[i + 5], p[i + 7] + y0, p[i + 8]];
      area += Math.abs((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / 2;
    }
  }
  return area;
}

test("the gable above an attic's low ceiling is closed", () => {
  // the ceiling lies at 2.5 m, the roof's underside at the ridge 1 + 4 · tan40 = 4.36 m above the floor: a triangle 1.86 m high stays open
  const rise = 1 + 4 * tan(40) - 2.5;
  const area = wallArea(house(), -WALL);
  const hole = (rise * rise) / tan(40);
  assert.ok(area > hole * 0.9 && area < hole * 1.35, `${area} m² for a hole of ${hole}`);
  assert.ok(Math.abs(wallArea(house(), 12 + WALL) - area) < 0.05, "the other end too");
});

test("an attic as high as its roof gets no second gable", () => {
  const full = wallArea(house({}, { height: 4.6 }), -WALL);
  assert.ok(full < 0.35, `${full} m² in front of the attic's own gable`);
});

test("a smaller attic gets the gables and low walls it does not have itself", () => {
  const b = house({}, { height: 4.6, room: [3, 0, 9, 8] });
  const whole = (8 + 2 * WALL) * (1.25 - WALL * tan(40)) + (4 + WALL) ** 2 * tan(40);
  const area = wallArea(b, -WALL);
  assert.ok(area > whole * 0.85 && area < whole * 1.15, `${area} of ${whole}`);
});

test("… and they stand on the storey below, without a gap beside the slab", () => {
  // the walls of the ground floor end at 2.5 m, the attic's floor lies at 2.75 m
  const b = house({}, { height: 4.6, room: [3, 1, 9, 7] });
  for (const [axis, at] of [[0, -WALL], [2, -WALL]] as const) {
    let low = Infinity;
    for (const part of buildRoof(b)) {
      const p = [...part.solid.p, ...(part.eaves?.p ?? [])];
      for (let i = 0; i < p.length; i += 9) if ([0, 3, 6].every((k) => Math.abs(p[i + k + axis] - at) < 0.03)) low = Math.min(low, ...[1, 4, 7].map((k) => p[i + k] + part.floor.elevation + part.base));
    }
    assert.ok(Math.abs(low - 2.5) < 0.01, `${axis}: ${low}`);
  }
});

test("a roof drawn a little beside the walls still finds them", () => {
  const b = house({ x0: -WALL - 0.2, x1: 12 + WALL + 0.2 }, { height: 4.6 });
  assert.ok(wallArea(b, -WALL - 0.2) < 0.5, String(wallArea(b, -WALL - 0.2)));
});

test("two roofs over one attic: no wall where the rooms go on", () => {
  const b = house({}, { height: 4.6 });
  const s = b.settings.roof.sections![0];
  b.settings.roof.sections = [{ ...s, id: "l", x1: 6 }, { ...s, id: "r", x0: 6 }];
  assert.ok(wallArea(b, 6) < 0.05, String(wallArea(b, 6)));
});

test("a flat roof over an attic stays as it was", () => {
  assert.equal(wallArea(house({ shape: "flat", eave_a: 5, eave_b: 5, pitch_a: 0, pitch_b: 0 }), -WALL), wallArea(house({ shape: "flat", eave_a: 5, eave_b: 5, pitch_a: 0, pitch_b: 0, base: 2.75 }), -WALL));
});

/** How far a window's corners lie from the section's real surface. */
function off(b: Building, win: { face: string } & Parameters<typeof windowCorners>[1]): number {
  const s = b.settings.roof.sections![0];
  const face = roofFaces(b).find((f) => f.key === win.face)!;
  const g = sectionGeometry(s, sectionOverhang(b, s, s.overhang ?? 0.4));
  return Math.max(...windowCorners(face, win)!.map((p) => Math.abs((sectionHeightAt(g, ...sectionUV(s, p[0], p[2])) ?? 99) - p[1])));
}

for (const shape of ["gable", "hip", "halfhip", "pyramid", "pent", "mansard"] as const)
  test(`a window placed on a ${shape} roof lies on it, whole`, () => {
    const b = house(shape === "mansard" ? { shape, pitch_a: 70, pitch_b: 70, pitch_upper: 30 } : shape === "pent" ? { shape, pitch_a: 15, pitch_b: 15 } : { shape });
    let placed = 0;
    for (const at of [[2, 2], [6, 2], [10, 2], [2, 6], [6, 6], [10.5, 6.5], [6, 3.9]] as [number, number][]) {
      const hit = placeRoofWindow(b, at, { w: 1.14, h: 1.4 }, "w");
      if (!hit) continue;
      placed++;
      assert.ok(off(b, hit.window) < 0.1, `${shape} ${at}: ${off(b, hit.window)}`);
      assert.equal(hit.window.float, true, "over the attic: it shows inside too");
    }
    assert.ok(placed >= 6, `${placed} placed`);
  });

test("a window goes where it was asked for, and says how far it moved", () => {
  const b = house();
  const hit = placeRoofWindow(b, [3, 2], {}, "w")!;
  assert.ok(hit.moved < 0.02, String(hit.moved));
  const c = windowCorners(roofFaces(b).find((f) => f.key === hit.window.face)!, hit.window)!;
  assert.ok(Math.abs((c[0][0] + c[2][0]) / 2 - 3) < 0.01 && Math.abs((c[0][2] + c[2][2]) / 2 - 2) < 0.02);
  // over the ridge it slides down its own slope
  const ridge = placeRoofWindow(b, [3, 4.02], { w: 1.14, h: 1.4 }, "w")!;
  assert.ok(ridge.moved > 0.3 && off(b, ridge.window) < 0.1);
  // no roof there, wider than the roof
  assert.equal(placeRoofWindow(b, [30, 2], {}, "w"), null);
  assert.equal(placeRoofWindow(b, [3, 2], { w: 20, h: 1 }, "w"), null);
  // a turned roof
  const turned = house({ rotation: 30 });
  const t = placeRoofWindow(turned, [6, 2], {}, "w")!;
  assert.ok(off(turned, t.window) < 0.1);
});

test("windowFit keeps a window off the slanted sides of a hip at its upper edge", () => {
  const b = house({ shape: "hip" });
  const face = roofFaces(b).find((f) => f.key === "s:a")!;
  const fit = windowFit(face, { u: 0, v: 2, w: 1, h: 1.4 })!;
  assert.ok(fit.u >= face.span(3.4)[0] - 1e-6);
});

test("solar modules on a mansard lie on its two slopes and none goes missing", () => {
  const b = house({ shape: "mansard", pitch_a: 70, pitch_b: 70, pitch_upper: 30 });
  const face = roofFaces(b).find((f) => f.key === "s:a")!;
  assert.ok(face.bend);
  const s = b.settings.roof.sections![0];
  const g = sectionGeometry(s, sectionOverhang(b, s, 0.4));
  const plain = { ...face, bend: undefined };
  for (const v of [0.1, 0.6, 1.2, 1.9]) {
    const f = { id: "f", face: face.key, u: 2, v, rows: 2, cols: 3, portrait: false } as Parameters<typeof fieldModules>[1];
    const mods = fieldModules(face, f);
    assert.equal(mods.length, fieldModules(plain, f).length, `as many as before at ${v}`);
    for (const m of mods) for (const p of m.corners) assert.ok(Math.abs((sectionHeightAt(g, ...sectionUV(s, p[0], p[2])) ?? p[1]) - p[1]) * (m.on ?? face).n[1] < 0.12, `${v}: ${p}`);
  }
  // a point of the face and back
  const { p } = surfacePoint(face, 3, 1.5);
  const back = pointOnFace(face, [p[0], p[2]])!;
  assert.ok(Math.abs(back.u - 3) < 1e-6 && Math.abs(back.s - 1.5) < 1e-6);
  assert.ok(faceAt(roofFaces(b), [6, 2]));
  assert.ok(roofSnowPositions([face], 0));
});

test("a high attic throws the shadow of its roof, not of a box", () => {
  const b = house({}, { height: 4.6 });
  const tris = houseShadow(b, [], [0, 1], 45, 0);
  const box = shadowBox(tris)!;
  // the low wall at z = 0 ends 3.75 m above the ground; a box as high as the attic would reach to -7.35
  assert.ok(Math.abs(box[1] + 3.75) < 0.05, String(box[1]));
});
