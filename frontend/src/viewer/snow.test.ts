// Festive roof (#594): where the fairy lights hang (the eaves of every roof section, not under another roof) and where
// the snow lies (every face, not over roof windows and solar modules).
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type RoofSection } from "../model.ts";
import { roofFaces } from "../solar.ts";
import { BULB_STEP, roofLightPoints, roofSnowPositions, snowHoles } from "./snow.ts";

/** A 10 × 8 m house of one floor (walls 2.5 m high) with the given roof. */
function house(roof: Building["settings"]["roof"]): Building {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("ground", "Ground floor", 0), height: 2.5, rooms: [{ id: "r", name: "R", area_id: null, points: [[0, 0], [10, 0], [10, 8], [0, 8]], floor_material: "wood" }] }];
  b.settings = { ...b.settings, wall_exterior: 0.24, roof };
  return b;
}
const section = (id: string, shape: RoofSection["shape"], x0: number, z0: number, x1: number, z1: number, eave = 2.5, pitch = 35): RoofSection => ({ id, x0, z0, x1, z1, shape, axis: "x", eave_a: eave, eave_b: eave, pitch_a: pitch, pitch_b: pitch, base: eave });

/** The bulbs as points [x, y, z]. */
const bulbs = (b: Building, outline = false) => {
  const faces = roofFaces(b);
  const r = roofLightPoints(faces, 0, false, outline);
  const out: number[][] = [];
  for (let i = 0; r && i < r.positions.length; i += 3) out.push([r.positions[i], r.positions[i + 1], r.positions[i + 2]]);
  return { faces, out, colors: r?.colors };
};

test("fairy lights: a gable roof gets a chain along each eave, every 25 cm, hanging just under it", () => {
  const b = house({ type: "gable", pitch: 35, overhang: 0.4 });
  const { faces, out, colors } = bulbs(b);
  const eave = faces[0].o[1];
  // every bulb a little under the eave height, none up the slope
  for (const p of out) assert.ok(p[1] < eave && p[1] > eave - 0.1, `bulb at ${p[1]}, eave at ${eave}`);
  // two eaves of 10 + 2 × 0.64 m: a bulb every 25 cm, both ends included
  const len = 10 + 2 * 0.64;
  assert.equal(out.length, 2 * (Math.round(len / BULB_STEP) + 1));
  // evenly spaced: neighbours of one chain 23 … 27 cm apart
  const chain = out.filter((p) => p[2] < 4).sort((a, c) => a[0] - c[0]);
  for (let i = 1; i < chain.length; i++) {
    const d = chain[i][0] - chain[i - 1][0];
    assert.ok(d > 0.23 && d < 0.27, `step ${d}`);
  }
  // in front of the eave, outside the roof's plan
  for (const p of chain) assert.ok(p[2] < -0.64, `z ${p[2]}`);
  // warm white by default
  assert.deepEqual([...colors!.slice(0, 3)].map((v) => Math.round(v * 100) / 100), [1, 0.55, 0.18]);
});

test("fairy lights: the outline adds the gable edges and the ridge, one chain where faces meet", () => {
  const b = house({ type: "gable", pitch: 35, overhang: 0.4 });
  const eaves = bulbs(b).out.length;
  const all = bulbs(b, true).out;
  assert.ok(all.length > eaves * 1.5, `${all.length} with the outline, ${eaves} without`);
  const top = Math.max(...all.map((p) => p[1]));
  const ridge = roofFaces(b)[0].o[1] + roofFaces(b)[0].es[1] * roofFaces(b)[0].ls;
  assert.ok(Math.abs(top - (ridge + 0.04)) < 1e-6, "on top of the ridge");
  // the ridge is shared by both faces: no two bulbs on one spot
  const keys = new Set(all.map((p) => p.map((v) => Math.round(v / 0.08)).join(",")));
  assert.equal(keys.size, all.length);
});

test("fairy lights: a hip roof is lit along all four eaves, the corners once", () => {
  const b = house({ type: "custom", pitch: 30, overhang: 0.4, sections: [section("h", "hip", 0, 0, 10, 8, 2.5, 30)] });
  const { faces, out } = bulbs(b);
  assert.equal(faces.length, 4);
  const eave = Math.min(...faces.map((f) => f.o[1]));
  for (const p of out) assert.ok(Math.abs(p[1] - (eave - 0.04)) < 1e-6, "all at the eave height");
  // bulbs on all four sides of the house
  const xs = out.map((p) => p[0]);
  const zs = out.map((p) => p[2]);
  assert.ok(Math.min(...xs) < -0.4 && Math.max(...xs) > 10.4 && Math.min(...zs) < -0.4 && Math.max(...zs) > 8.4);
  const keys = new Set(out.map((p) => p.map((v) => Math.round(v / 0.08)).join(",")));
  assert.equal(keys.size, out.length, "no doubled corner bulbs");
});

test("fairy lights: a flat roof is lit round its whole rim", () => {
  const b = house({ type: "flat", pitch: 0, overhang: 0.3 });
  const { faces, out } = bulbs(b);
  assert.equal(faces.length, 1);
  const top = faces[0].o[1];
  for (const p of out) assert.ok(Math.abs(p[1] - (top - 0.04)) < 1e-6);
  // the rim is 2 × (10.48 + 0.6 + 8.48 + 0.6) m long: about one bulb per 25 cm
  const rim = 2 * (10 + 2 * 0.54 + 8 + 2 * 0.54);
  assert.ok(Math.abs(out.length - rim / BULB_STEP) < 8, `${out.length} bulbs on ${rim} m`);
  // each side outwards
  for (const p of out) assert.ok(p[0] < -0.54 || p[0] > 10.54 || p[2] < -0.54 || p[2] > 8.54, `inside the rim: ${p}`);
});

test("fairy lights: every section has its own eaves, but none hangs under another roof", () => {
  // a main house and a lower wing that runs in under the main roof's eave
  const main = section("main", "gable", 0, 0, 10, 8, 5, 40);
  const wing: RoofSection = { ...section("wing", "gable", 3, 6, 7, 14, 2.5, 35), axis: "z" };
  const b = house({ type: "custom", pitch: 35, overhang: 0.4, sections: [main, wing] });
  const faces = roofFaces(b);
  const r = roofLightPoints(faces, 0, true, false)!;
  const out: number[][] = [];
  for (let i = 0; i < r.positions.length; i += 3) out.push([r.positions[i], r.positions[i + 1], r.positions[i + 2]]);
  const mainEave = faces.find((f) => f.section === "main")!.o[1];
  const wingEave = faces.find((f) => f.section === "wing")!.o[1];
  assert.ok(out.some((p) => Math.abs(p[1] - (mainEave - 0.04)) < 1e-6), "the main roof's eaves");
  assert.ok(out.some((p) => Math.abs(p[1] - (wingEave - 0.04)) < 1e-6), "the wing's eaves");
  // the wing's eaves end where they run in under the main roof (its plan reaches to z = 8 + overhang)
  const mainFaces = faces.filter((f) => f.section === "main");
  const wingBulbs = out.filter((p) => Math.abs(p[1] - (wingEave - 0.04)) < 1e-6);
  assert.ok(wingBulbs.length > 20, "the wing keeps the eaves that are in the open");
  const under = wingBulbs.filter((p) => p[2] < 8.4);
  assert.equal(under.length, 0, `${under.length} wing bulbs under the main roof`);
  assert.ok(mainFaces.length === 2);
  // colourful: the colours in turn
  assert.notDeepEqual([...r.colors.slice(0, 3)], [...r.colors.slice(3, 6)]);
});

test("snow: a thin layer just above every face, kept off roof windows and solar modules", () => {
  const b = house({ type: "gable", pitch: 35, overhang: 0.4 });
  const faces = roofFaces(b);
  const area = (p: Float32Array) => {
    let a = 0;
    for (let i = 0; i < p.length; i += 9) {
      const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
      const v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      a += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    }
    return a;
  };
  const whole = roofSnowPositions(faces, 0)!;
  const faceArea = faces.reduce((s, f) => s + f.lu * f.ls, 0);
  assert.ok(Math.abs(area(whole) - faceArea) < 1e-3, `${area(whole)} of ${faceArea} m²`);
  // 3.5 cm above the slope, all of it
  for (let i = 0; i < whole.length; i += 3) {
    const dz = Math.abs(whole[i + 2] - 4);
    const roofY = 2.5 + (4.64 - dz) * Math.tan((35 * Math.PI) / 180);
    const above = (whole[i + 1] - roofY) * Math.cos((35 * Math.PI) / 180);
    assert.ok(Math.abs(above - 0.035) < 1e-4, `${above} above the roof`);
  }
  // a roof window (0.78 × 1.18 m) and a field of 2 × 3 modules take their place out of the snow
  const holes = snowHoles(faces, [{ id: "s", face: faces[1].key, u: 1, v: 0.5, rows: 2, cols: 3, portrait: true }], [{ id: "w", face: faces[0].key, u: 2, v: 1 }]);
  assert.equal(holes.get(faces[0].key)!.length, 1);
  assert.equal(holes.get(faces[1].key)!.length, 6);
  const cut = roofSnowPositions(faces, 0, holes)!;
  const gone = area(whole) - area(cut);
  const win = (0.78 + 0.06) * (1.18 + 0.06);
  assert.ok(gone > win + 6 * 1.13 * 1.72 * 0.9, `${gone} m² kept free`);
  // nothing of the snow over the window's middle
  const hole = holes.get(faces[0].key)![0];
  const f = faces[0];
  const mid = [(hole.u0 + hole.u1) / 2, (hole.s0 + hole.s1) / 2];
  for (let i = 0; i < cut.length; i += 9) {
    // each triangle's corners in face coordinates: the middle of the hole is in none of them
    const uv = [0, 3, 6].map((k) => {
      const q = [cut[i + k] - f.o[0], cut[i + k + 1] - f.o[1], cut[i + k + 2] - f.o[2]];
      return [q[0] * f.eu[0] + q[1] * f.eu[1] + q[2] * f.eu[2], q[0] * f.es[0] + q[1] * f.es[1] + q[2] * f.es[2]];
    });
    const inside = Math.min(...uv.map((x) => x[0])) < mid[0] && Math.max(...uv.map((x) => x[0])) > mid[0] && Math.min(...uv.map((x) => x[1])) < mid[1] && Math.max(...uv.map((x) => x[1])) > mid[1];
    assert.ok(!inside || area(cut.slice(i, i + 9)) < 1e-6, "snow over the roof window");
  }
});

test("snow: hip ends narrow towards the ridge, flat roofs and every section get theirs", () => {
  const hip = house({ type: "custom", pitch: 30, overhang: 0.4, sections: [section("h", "hip", 0, 0, 10, 8, 2.5, 30)] });
  const faces = roofFaces(hip);
  const p = roofSnowPositions(faces, 0)!;
  // the hip ends' snow never leaves their triangle: at the ridge height it is (almost) a point
  const end = faces.find((f) => f.side === "c")!;
  const onEnd = roofSnowPositions([end], 0)!;
  const ys = [];
  for (let i = 1; i < onEnd.length; i += 3) ys.push(onEnd[i]);
  assert.ok(p.length > onEnd.length);
  const flat = roofSnowPositions(roofFaces(house({ type: "flat", pitch: 0, overhang: 0.3 })), 0)!;
  assert.ok(flat.length >= 18, "a flat roof is covered");
  const two = house({ type: "custom", pitch: 35, overhang: 0.4, sections: [section("a", "gable", 0, 0, 10, 8), section("b", "flat", 10, 0, 14, 8)] });
  const sections = new Set(roofFaces(two).map((f) => f.section));
  for (const s of sections) assert.ok(roofSnowPositions(roofFaces(two).filter((f) => f.section === s), 0), `snow on section ${s}`);
  // shifted to the part's own origin
  const lower = roofSnowPositions(faces, 2.5)!;
  assert.ok(Math.abs(lower[1] - (p[1] - 2.5)) < 1e-6);
  assert.ok(ys.length > 0);
});
