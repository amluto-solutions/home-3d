import assert from "node:assert/strict";
import { Color } from "three";
import { markOf, setWallTints, WALL_TINT } from "./palette.ts";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Room, type RoofSection } from "../model.ts";
import { DEG } from "./geo.ts";
import { proposeDormer } from "../roof-sections.ts";
import { roofFaces } from "../solar.ts";
import { roofSnowPositions, snowHoles } from "./snow.ts";
import { buildRoof, dormerOpenings, outsideRects, roofFloor } from "./roof.ts";

const rect = (id: string, x1: number, z1: number): Room => ({ id, name: id, area_id: null, points: [[0, 0], [x1, 0], [x1, z1], [0, z1]], floor_material: "wood" });

function house(type: "none" | "flat" | "gable") {
  const b = emptyBuilding();
  b.floors = [
    { ...newFloor("ground", "Ground", 0), rooms: [rect("a", 10, 8)] },
    { ...newFloor("upper", "Upper", 2.75), rooms: [rect("b", 10, 8)] },
    { ...newFloor("attic", "Attic", 5.5) },
  ];
  b.settings.roof = { type, pitch: 45, overhang: 0.5 };
  return b;
}

test("the roof sits on the highest floor with rooms", () => {
  assert.equal(roofFloor(house("gable"))?.id, "upper");
  assert.equal(buildRoof(house("none")).length, 0);
});

test("a gable roof rises to half the house depth times the slope", () => {
  const roof = buildRoof(house("gable"))[0];
  const p = roof.solid.p;
  let top = -Infinity;
  for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
  // 8 m deep + 2 × (0.24 wall + 0.5 overhang) = 9.48 m; half of it at 45° rises as much
  assert.ok(Math.abs(top - 9.48 / 2) < 1e-6, `ridge at ${top}`);
  assert.ok(buildRoof(house("flat"))[0].solid.count > 0);
});

test("a gable ridge can run along the short side", () => {
  // highest points of the roof: they lie on the ridge, so their spread shows its direction
  const ridge = (dir?: "long" | "short") => {
    const b = house("gable");
    b.settings.roof.ridge = dir;
    const p = buildRoof(b)[0].solid.p;
    let top = -Infinity;
    for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
    let x = [Infinity, -Infinity];
    let z = [Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
      if (Math.abs(p[i + 1] - top) > 1e-6) continue;
      x = [Math.min(x[0], p[i]), Math.max(x[1], p[i])];
      z = [Math.min(z[0], p[i + 2]), Math.max(z[1], p[i + 2])];
    }
    return { top, dx: x[1] - x[0], dz: z[1] - z[0] };
  };
  // the house is 10 m along x and 8 m along z
  const long = ridge();
  assert.ok(long.dx > 10 && long.dz < 1e-6, JSON.stringify(long));
  const short = ridge("short");
  assert.ok(short.dz > 8 && short.dx < 1e-6, JSON.stringify(short));
  // across the 10 m side: 10 + 2 × (0.24 + 0.5) = 11.48 m, half of it rises at 45°
  assert.ok(Math.abs(short.top - 11.48 / 2) < 1e-6, `ridge at ${short.top}`);
});

test("a floating roof window over a room of a lower floor belongs to that floor (#482)", () => {
  // the top floor has no room in the middle: the slope there lies over the ground floor's room
  const side = (id: string, x0: number, x1: number): Room => ({ id, name: id, area_id: null, points: [[x0, 0], [x1, 0], [x1, 8], [x0, 8]], floor_material: "wood" });
  const b = emptyBuilding();
  b.floors = [
    { ...newFloor("ground", "Ground", 0), rooms: [rect("a", 10, 8)] },
    { ...newFloor("upper", "Upper", 2.75), rooms: [side("b1", 0, 4), side("b2", 6, 10)] },
  ];
  b.settings.roof = { type: "gable", pitch: 45, overhang: 0.5 };
  const face = roofFaces(b)[0].key;
  b.settings.roof.windows = [
    { id: "over_og", face, u: 1, v: 1, float: true },
    { id: "over_eg", face, u: 5, v: 1, float: true },
  ];
  const [part] = buildRoof(b);
  assert.ok(part.win?.solid.count, "the window over the top floor's room rides with the roof's part");
  const below = part.winBelow?.get("ground");
  assert.ok(below?.solid.count, "the window over the ground floor's room goes with the ground floor");
  // in the ground floor's own heights: above its ceiling (2.75 m), below the ridge
  const ys = below!.solid.p.filter((_, i) => i % 3 === 1);
  assert.ok(Math.min(...ys) > 2.75 && Math.max(...ys) < 2.75 + 6, `${Math.min(...ys)} … ${Math.max(...ys)}`);
  // not floating: only in the roof
  b.settings.roof.windows = [{ id: "w", face, u: 5, v: 1 }];
  const [plain] = buildRoof(b);
  assert.ok(!plain.winBelow && plain.winRoof?.solid.count);
});

test("a cross gable a top floor reaches into leaves its walls to that floor, like the main roof's attic", () => {
  // a 10 × 8 m house with a 4 m wing at the front, two storeys, a cross gable over the wing on the first floor's
  // walls; the top floor (inside the main roof) runs on into the cross gable or stops at the main body
  const gableEnd = (intoWing: boolean) => {
    const b = emptyBuilding();
    const wing = (id: string): Room => ({ id, name: id, area_id: null, points: [[3, 8], [7, 8], [7, 11], [3, 11]], floor_material: "wood" });
    b.floors = [
      { ...newFloor("ground", "Ground", 0), rooms: [rect("a", 10, 8), wing("w0")] },
      { ...newFloor("upper", "Upper", 2.75), height: 2.5, rooms: [rect("b", 10, 8), wing("w1")] },
      { ...newFloor("attic", "Attic", 5.5), height: 2.4, rooms: intoWing ? [rect("c", 10, 8), wing("w2")] : [rect("c", 10, 8)] },
    ];
    b.settings.roof = {
      type: "custom",
      pitch: 35,
      overhang: 0.3,
      sections: [
        { id: "main", x0: -0.24, z0: -0.24, x1: 10.24, z1: 8.24, shape: "gable", axis: "x", eave_a: 5.58, eave_b: 5.58, pitch_a: 35, pitch_b: 35, base: 5.58 },
        { id: "front", x0: 2.76, z0: 6, x1: 7.24, z1: 11.24, shape: "gable", axis: "z", eave_a: 5.25, eave_b: 5.25, pitch_a: 40, pitch_b: 40, base: 5.25, dormer: true },
      ],
    };
    // the roof's own gable end: points in the wall's plane at the front, short of the verge's overhang
    let n = 0;
    for (const part of buildRoof(b)) {
      // the gable end of a cross gable is a wall of its room: it sits with the roof's floating parts (#470)
      for (const p of [part.solid.p, part.cheeks?.p ?? []]) for (let i = 0; i < p.length; i += 3) if (p[i + 2] > 11 && p[i + 2] < 11.3 && p[i] > 3.2 && p[i] < 6.8) n++;
    }
    return n;
  };
  // without the top floor in it, the cross gable draws its gable end; with it, that floor's walls stand there
  assert.ok(gableEnd(false) > 0);
  assert.equal(gableEnd(true), 0);
});

test("a dormer's cheeks and front gable stay with the room when the roof fades over it (#470)", () => {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("ground", "Ground", 0), rooms: [rect("a", 10, 8)] }];
  const main = { id: "main", x0: -0.24, z0: -0.24, x1: 10.24, z1: 8.24, shape: "gable" as const, axis: "x" as const, eave_a: 2.6, eave_b: 2.6, pitch_a: 35, pitch_b: 35, base: 2.6 };
  b.settings.roof = { type: "custom", pitch: 35, overhang: 0.3, sections: [main] };
  const [plain] = buildRoof(b);
  assert.ok(!plain.win?.solid.count && !plain.cheeks?.count, "a roof alone has nothing apart from itself");
  b.settings.roof = { type: "custom", pitch: 35, overhang: 0.3, sections: [main, { id: "d", x0: 3, z0: -0.2, x1: 5, z1: 2, shape: "gable", axis: "z", eave_a: 3.6, eave_b: 3.6, pitch_a: 35, pitch_b: 35, base: 2.6, dormer: true }] };
  const [part] = buildRoof(b);
  assert.ok(part.cheeks?.count, "the dormer's cheeks and gable stand apart from the roof, in the floor view");
  assert.ok(!part.win?.solid.count, "apart from the roof windows too: the house view lifts them with the roof (#480)");
  assert.ok(part.solid.count > 0, "its slopes stay with the roof");
});

test("two sections in one plane show no joint where they meet; a step between them keeps its edge (#1184)", () => {
  // a lean-to roof over an 8 × 6 m room, from two pent sections: the front one (z 3 … 6) runs up to z = 3,
  // the back one (z 0 … 3) goes on from there at the same pitch – one plane, no overhang at the joint
  // (our sections have one overhang for all their sides: these get none, so their outer edges lie on the room's)
  const pent = (id: string, z0: number, z1: number, eave: number, x1 = 8): RoofSection => ({
    id,
    x0: 0,
    z0,
    x1,
    z1,
    shape: "pent",
    axis: "x",
    flip: true,
    eave_a: eave,
    eave_b: eave,
    pitch_a: 20,
    pitch_b: 20,
    base: 2.5,
    overhang: 0,
  });
  const rise = 3 * Math.tan(20 * DEG);
  const roofOf = (back: RoofSection) => {
    const b = emptyBuilding();
    b.floors = [{ ...newFloor("ground", "Ground", 0), rooms: [rect("a", 8, 6)] }];
    b.settings.roof = { type: "custom", pitch: 20, overhang: 0.4, sections: [pent("front", 3, 6, 2.5), back] };
    return buildRoof(b)[0];
  };
  // what lies at the joint (z = 3): lines along it, triangles in it (the rim's thickness, a knee wall), within x
  const atJoint = (part: ReturnType<typeof roofOf>, x0 = -1, x1 = 9) => {
    const on = (p: number[], i: number) => Math.abs(p[i + 2] - 3) < 0.005 && p[i] > x0 - 1e-6 && p[i] < x1 + 1e-6;
    let lines = 0;
    for (let i = 0; i < part.lines.p.length; i += 6) if (on(part.lines.p, i) && on(part.lines.p, i + 3) && Math.abs(part.lines.p[i] - part.lines.p[i + 3]) > 1e-3) lines++;
    let tris = 0;
    for (let i = 0; i < part.solid.p.length; i += 9) if (on(part.solid.p, i) && on(part.solid.p, i + 3) && on(part.solid.p, i + 6)) tris++;
    return { lines, tris };
  };
  const flush = roofOf(pent("back", 0, 3, 2.5 + rise));
  assert.deepEqual(atJoint(flush), { lines: 0, tris: 0 });
  // the roof's outer edges stay: the eave at the front, the high edge at the back
  const along = (part: ReturnType<typeof roofOf>, z: number) => {
    let n = 0;
    for (let i = 0; i < part.lines.p.length; i += 6) if (Math.abs(part.lines.p[i + 2] - z) < 0.005 && Math.abs(part.lines.p[i + 5] - z) < 0.005) n++;
    return n;
  };
  assert.ok(along(flush, 6) > 0 && along(flush, 0) > 0);
  // a few millimetres off still count as one plane
  assert.deepEqual(atJoint(roofOf(pent("back", 0, 3.004, 2.5 + rise + 0.003))), { lines: 0, tris: 0 });
  // a step of 20 cm is a real roof end: its edge and the wall under it stay
  const step = atJoint(roofOf(pent("back", 0, 3, 2.7 + rise)));
  assert.ok(step.lines > 0 && step.tris > 0, JSON.stringify(step));
  // a back section only half as wide: the joint goes over x 0 … 4, beyond it the front's high edge is a roof end
  const half = roofOf(pent("back", 0, 3, 2.5 + rise, 4));
  assert.deepEqual(atJoint(half, 0.01, 3.99), { lines: 0, tris: 0 });
  const rest = atJoint(half, 3.999, 9);
  assert.ok(rest.lines > 0 && rest.tris > 0, JSON.stringify(rest));
});

test("a dormer's front over a floor wall in its plane leaves that wall's height to it: its window shows (#1185)", () => {
  // an attic floor (walls up to 2.75 + 2.5 = 5.25 m) under a gable roof from 3.7 m; the dormer's front lies in the
  // outer face of the room's eave wall (z = -0.24), its walls start at 3.7 m, its ridge is at about 5.8 m
  const section: RoofSection = { id: "s", x0: -0.24, z0: -0.24, x1: 8.24, z1: 6.24, shape: "gable", axis: "x", eave_a: 3.7, eave_b: 3.7, pitch_a: 40, pitch_b: 40, base: 3.7 };
  const front = (dz: number, height = 2.5) => {
    const d = proposeDormer(section, "a", "d", 4);
    const b = emptyBuilding();
    b.settings.wall_exterior = 0.24;
    b.floors = [{ ...newFloor("upper", "Upper", 2.75), height, rooms: [{ ...rect("a", 8, 6) }] }];
    b.settings.roof = { type: "custom", pitch: 40, overhang: 0.4, sections: [section, { ...d, z0: d.z0 + dz, z1: d.z1 + dz }] };
    const cheeks = buildRoof(b).find((p) => p.cheeks)?.cheeks;
    assert.ok(cheeks);
    // the front gable's triangles: all three corners in the dormer's front plane; their lowest point, absolute
    const z = -0.24 + dz;
    let n = 0;
    let low = Infinity;
    for (let i = 0; i < cheeks.p.length; i += 9) {
      if (![0, 3, 6].every((k) => Math.abs(cheeks.p[i + k + 2] - z) < 1e-6)) continue;
      n++;
      low = Math.min(low, 2.75 + cheeks.p[i + 1], 2.75 + cheeks.p[i + 4], 2.75 + cheeks.p[i + 7]);
    }
    return { n, low };
  };
  // the floor wall builds the front up to 5.25 m, with its window; the dormer adds only its gable above it
  const flush = front(0);
  assert.ok(flush.n > 0 && Math.abs(flush.low - 5.25) < 1e-6, JSON.stringify(flush));
  // set back 50 cm from the wall: no floor wall there, the dormer's front stays closed from its foot (3.7 − 0.14 m)
  const back = front(0.5);
  assert.ok(back.n > 0 && Math.abs(back.low - 3.56) < 1e-6, JSON.stringify(back));
  // a floor wall that ends below the dormer's front changes nothing (it rises to it, #1156)
  const low = front(0, 0.7);
  assert.ok(low.n > 0 && Math.abs(low.low - 3.56) < 1e-6, JSON.stringify(low));
});

test("a dormer's cheeks stand on the slope: nothing of them hangs in the room below (#570)", () => {
  const section: RoofSection = { id: "s", x0: -0.24, z0: -0.24, x1: 8.24, z1: 6.24, shape: "gable", axis: "x", eave_a: 3.7, eave_b: 3.7, pitch_a: 40, pitch_b: 40, base: 3.7 };
  const d = proposeDormer(section, "a", "d", 4);
  const b = emptyBuilding();
  b.settings.wall_exterior = 0.24;
  b.floors = [{ ...newFloor("og", "OG", 2.75), rooms: [{ ...rect("a", 8, 6) }] }];
  b.settings.roof = { type: "custom", pitch: 40, overhang: 0.4, sections: [section, d] };
  const cheeks = buildRoof(b).find((p) => p.cheeks)?.cheeks;
  assert.ok(cheeks);
  const slope = (z: number) => 3.7 + (z + 0.24) * Math.tan((40 * Math.PI) / 180);
  let n = 0;
  for (const x of [d.x0, d.x1]) {
    for (let i = 0; i < cheeks.p.length; i += 9) {
      if (![0, 3, 6].every((k) => Math.abs(cheeks.p[i + k] - x) < 1e-6)) continue;
      n++;
      for (const k of [0, 3, 6]) {
        const y: number = 2.75 + cheeks.p[i + k + 1];
        const z: number = cheeks.p[i + k + 2];
        assert.ok(y >= slope(z) - 0.14 - 1e-6, `cheek at z ${z} reaches down to ${y}, the slope is at ${slope(z)}`);
      }
    }
  }
  assert.ok(n > 0);
});

test("a dormer and the slope it sits on each keep only what shows above the other, and meet in two valleys (#570)", () => {
  // a gable roof from 3.7 m at 40° over an attic floor; a wide dormer with low eaves (4.6 m, 30°) and a wide overhang,
  // drawn deeper than its ridge needs: its ridge (5.52 m) meets the slope at z = 1.93, its eaves already at z = 0.83
  const section: RoofSection = { id: "s", x0: -0.24, z0: -0.24, x1: 8.24, z1: 6.24, shape: "gable", axis: "x", eave_a: 3.7, eave_b: 3.7, pitch_a: 40, pitch_b: 40, base: 3.7 };
  const d: RoofSection = { id: "d", x0: 2.4, z0: -0.24, x1: 5.6, z1: 4, shape: "gable", axis: "z", eave_a: 4.6, eave_b: 4.6, pitch_a: 30, pitch_b: 30, base: 3.7, overhang: 0.4, dormer: true };
  const b = emptyBuilding();
  b.settings.wall_exterior = 0.24;
  b.floors = [{ ...newFloor("og", "OG", 2.75), rooms: [{ ...rect("a", 8, 6) }] }];
  b.settings.roof = { type: "custom", pitch: 40, overhang: 0.4, sections: [section, d] };
  const part = buildRoof(b).find((p) => p.sections?.includes("d"));
  assert.ok(part);
  const T = 0.14;
  const main = (z: number) => 3.7 + (z + 0.24) * Math.tan(40 * DEG);
  const dormer = (x: number) => 4.6 + Math.min(x - 2.4, 5.6 - x) * Math.tan(30 * DEG);
  const on = (y: number, plane: number) => Math.abs(y - plane) < 1e-7 || Math.abs(y - (plane - T)) < 1e-7;
  let ofDormer = 0;
  let ofMain = 0;
  let behind = 0;
  const p = part.solid.p;
  for (let i = 0; i < p.length; i += 9) {
    // points well inside the triangle
    for (const [wa, wb, wc] of [[1 / 3, 1 / 3, 1 / 3], [0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]]) {
      const x = wa * p[i] + wb * p[i + 3] + wc * p[i + 6];
      const y = 2.75 + wa * p[i + 1] + wb * p[i + 4] + wc * p[i + 7];
      const z = wa * p[i + 2] + wb * p[i + 5] + wc * p[i + 8];
      // the side of the main roof the dormer sits on, within the dormer's outline with its overhang
      if (z > 3 || x < 2 || x > 6) continue;
      const [M, D] = [main(z), dormer(x)];
      if (Math.abs(M - D) < 0.02) continue;
      if (on(y, D) && z < 4.4) {
        ofDormer++;
        assert.ok(D >= M - 0.011, `the dormer's roof at ${x.toFixed(2)}, ${z.toFixed(2)} lies ${(M - D).toFixed(2)} m under the slope`);
      } else if (on(y, M) && x > 2.41 && x < 5.59 && z > -0.23) {
        ofMain++;
        if (z > 2) behind++;
        assert.ok(M >= D - 0.011, `the slope at ${x.toFixed(2)}, ${z.toFixed(2)} lies ${(D - M).toFixed(2)} m under the dormer's roof`);
      }
    }
  }
  assert.ok(ofDormer > 0 && ofMain > 0 && behind > 0, JSON.stringify({ ofDormer, ofMain, behind }));
  // the valleys: a line on both planes on either side of the dormer's ridge, from its eave up to where the ridge meets the slope
  const l = part.lines.p;
  const valleys: number[] = [];
  for (let i = 0; i < l.length; i += 6) {
    const ends = [0, 3].map((k) => ({ x: l[i + k], y: 2.75 + l[i + k + 1] - 0.004, z: l[i + k + 2] }));
    if (!ends.every((e) => e.x > 2 && e.x < 6 && Math.abs(e.y - main(e.z)) < 1e-3 && Math.abs(e.y - dormer(e.x)) < 1e-3)) continue;
    if (Math.hypot(ends[1].x - ends[0].x, ends[1].z - ends[0].z) > 0.5) valleys.push((ends[0].x + ends[1].x) / 2);
  }
  assert.equal(valleys.length, 2, JSON.stringify(valleys));
  assert.ok(Math.min(...valleys) < 4 && Math.max(...valleys) > 4);
});

test("a roof drawn under another one shows nothing of its overhang where the edge it hangs off is hidden (#570)", () => {
  // a gable (eaves 2.75 m) over the house and a part of the garage; the garage's hip roof (eaves 2.4 m) lies under it
  // from x = 0 on, front walls flush at z = 0, and looks out beside it (x < 0)
  const b = emptyBuilding();
  b.settings.wall_exterior = 0.24;
  const room = (id: string, x0: number, x1: number, z1: number): Room => ({ ...rect(id, 1, 1), points: [[x0, 0], [x1, 0], [x1, z1], [x0, z1]] });
  b.floors = [{ ...newFloor("eg", "EG", 0), height: 2.75, rooms: [room("living", 4, 9, 7.5), room("garage", -3, 4, 7)] }];
  const gable: RoofSection = { id: "gable", x0: 0, z0: 0, x1: 9, z1: 7.5, shape: "gable", axis: "x", eave_a: 2.75, eave_b: 2.75, pitch_a: 40, pitch_b: 40, base: 2.75 };
  const hip: RoofSection = { id: "hip", x0: -3, z0: 0, x1: 4, z1: 7, shape: "hip", axis: "x", eave_a: 2.4, eave_b: 2.4, pitch_a: 25, pitch_b: 25, base: 2.4 };
  b.settings.roof = { type: "custom", pitch: 40, overhang: 0.45, sections: [gable, hip] };
  const [part] = buildRoof(b);
  // the hip's eave overhang in front of the wall (z < 0): its top face and its eave line at z = −0.45
  const front = (z: number) => 2.4 + z * Math.tan(25 * DEG);
  const p = part.solid.p;
  const xs: number[] = [];
  for (let i = 0; i < p.length; i += 9) {
    const c = [0, 1, 2].map((k) => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3);
    if (c[2] < -0.01 && c[2] > -0.45 && Math.abs(c[1] - front(c[2])) < 1e-6) xs.push(c[0]);
  }
  assert.ok(xs.some((x) => x < -0.5), "the eave beside the gable stays");
  assert.deepEqual(xs.filter((x) => x > 0.2), [], "no eave left under the gable");
  const l = part.lines.p;
  let beside = 0;
  for (let i = 0; i < l.length; i += 6) {
    if (![0, 3].every((k) => Math.abs(l[i + k + 2] + 0.45) < 1e-6 && Math.abs(l[i + k + 1] - front(-0.45)) < 1e-6)) continue;
    assert.ok(Math.max(l[i], l[i + 3]) < 0.2, `an eave line under the gable up to x = ${Math.max(l[i], l[i + 3])}`);
    beside++;
  }
  assert.ok(beside > 0);
});

test("gables and knee walls take the facade colour where wall colours are built in, on the whole roof and on sections (#644)", () => {
  const section: RoofSection = { id: "s", x0: 0, z0: 0, x1: 10, z1: 8, shape: "gable", axis: "x", eave_a: 7, eave_b: 7, pitch_a: 35, pitch_b: 35, base: 6 };
  for (const sections of [null, [section], [{ ...section, shape: "flat" as const }]]) {
    const b = house("gable");
    if (sections) b.settings.roof = { type: "custom", pitch: 35, overhang: 0.3, sections };
    const marked = (): Color[] => {
      const c = buildRoof(b)[0].solid.c;
      const out: Color[] = [];
      for (let i = 0; i < c.length; i += 3) if (markOf(c[i])) out.push(new Color(c[i] - WALL_TINT, c[i + 1] - WALL_TINT, c[i + 2] - WALL_TINT));
      return out;
    };
    setWallTints(false, "#2e7d32");
    assert.equal(marked().length, 0, "Neon keeps its gables");
    setWallTints(true, null);
    assert.equal(marked().length, 0, "no facade colour: as before");
    setWallTints(true, "#2e7d32");
    try {
      const own = marked();
      assert.ok(own.length > 0);
      const green = new Color(0x2e7d32);
      // the facade's hue, lit by the side's direction like the outer walls (0.8 ... 1.08)
      for (const c of own) {
        const k = c.g / green.g;
        assert.ok(k > 0.79 && k < 1.09, `light ${k}`);
        assert.ok(Math.abs(c.r / green.r - k) < 1e-3 && Math.abs(c.b / green.b - k) < 1e-3);
      }
    } finally {
      setWallTints(false);
    }
  }
});

test("a dormer's front and cheeks carry the direction they face, so they turn into glass like outer walls (#645)", () => {
  const section: RoofSection = { id: "s", x0: -0.24, z0: -0.24, x1: 8.24, z1: 6.24, shape: "gable", axis: "x", eave_a: 3.7, eave_b: 3.7, pitch_a: 40, pitch_b: 40, base: 3.7 };
  // the dormer set 10 cm in front of the room's wall: no floor wall in its plane, its front is the roof's own
  const d = proposeDormer(section, "a", "d", 4);
  const b = emptyBuilding();
  b.settings.wall_exterior = 0.24;
  b.floors = [{ ...newFloor("og", "OG", 2.75), rooms: [rect("a", 8, 6)] }];
  b.settings.roof = { type: "custom", pitch: 40, overhang: 0.4, sections: [section, { ...d, z0: d.z0 - 0.1 }] };
  const { cheeks, cheekDirs } = buildRoof(b).find((p) => p.cheeks)!;
  assert.ok(cheeks && cheekDirs);
  const seen = new Set<string>();
  for (let i = 0; i < cheeks.p.length; i += 9) {
    const xs: number[] = [cheeks.p[i], cheeks.p[i + 3], cheeks.p[i + 6]];
    const zs: number[] = [cheeks.p[i + 2], cheeks.p[i + 5], cheeks.p[i + 8]];
    const fold: number = cheeks.f[i / 3];
    // kind 2 (a wall's lower part): the cut view's own pieces are none of these, and the export keeps them
    assert.ok(fold >= 32 && fold < 48, `fold ${fold}`);
    const dir: number[] = cheekDirs[fold - 32].map((v) => Math.round(v) + 0);
    const flat = (v: number[]) => Math.max(...v) - Math.min(...v) < 1e-6;
    const side = flat(zs) ? "front" : xs[0] < 4 ? "left" : "right";
    assert.ok(flat(zs) || flat(xs));
    assert.deepEqual(dir, { front: [0, -1], left: [-1, 0], right: [1, 0] }[side]);
    seen.add(side);
  }
  assert.deepEqual([...seen].sort(), ["front", "left", "right"]);
  // a roof without dormers: nothing changes, and no wall of the roof itself folds
  b.settings.roof.sections = [section];
  assert.ok(buildRoof(b).every((p) => !p.cheeks && !p.cheekDirs && p.solid.f.every((f) => f < 0)));
});

test("a flat-roofed bay jutting out over the eave interrupts the main roof's gutter and its edge strip (#645)", () => {
  const section: RoofSection = { id: "s", x0: 0, z0: 0, x1: 12, z1: 10, shape: "gable", axis: "x", eave_a: 4, eave_b: 4, pitch_a: 35, pitch_b: 35, base: 4 };
  const bay: RoofSection = { id: "e", x0: 4, z0: -0.8, x1: 8, z1: 3, shape: "flat", axis: "x", eave_a: 5.6, eave_b: 5.6, pitch_a: 6, pitch_b: 6, base: 5.2 };
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("og", "OG", 4), rooms: [rect("a", 12, 10)] }];
  const run = (sections: RoofSection[]) => {
    b.settings.roof = { type: "custom", pitch: 35, overhang: 0.4, sections };
    const parts = buildRoof(b);
    // what lies wholly in the main roof's front edge (z = -0.4), `n` corners at a time, as spans in x: the eave line and the strip
    const spans = (p: number[], n: number): [number, number][] => {
      const out: [number, number][] = [];
      for (let i = 0; i < p.length; i += n * 3) {
        const at = Array.from({ length: n }, (_, k) => [p[i + k * 3], p[i + k * 3 + 2]]);
        if (at.every((q) => Math.abs(q[1] + 0.4) < 1e-6)) out.push([Math.min(...at.map((q) => q[0])), Math.max(...at.map((q) => q[0]))]);
      }
      return out;
    };
    return [parts.flatMap((p) => spans(p.lines.p, 2)), parts.flatMap((p) => spans(p.solid.p, 3))];
  };
  for (const list of run([section, bay])) {
    for (const [x0, x1] of list) assert.ok(x1 <= 4 + 1e-6 || x0 >= 8 - 1e-6, `${x0.toFixed(2)} … ${x1.toFixed(2)} runs through the bay`);
    // on both sides of the bay it is still there
    assert.ok(list.some(([x0, x1]) => x0 < 1 && x1 > 3.9));
    assert.ok(list.some(([x0, x1]) => x0 < 8.1 && x1 > 11));
  }
  // without the bay it runs through as before
  for (const list of run([section])) assert.ok(list.some(([x0, x1]) => x0 < 1 && x1 > 11));
});

test("a line outside rectangles: cut in the middle, at an end, along an edge, missed (#645)", () => {
  const r = { u0: 2, u1: 4, v0: -1, v1: 1 };
  const cut = (a: [number, number, number], c: [number, number, number], ...rects: (typeof r)[]) => outsideRects(a, c, rects).map((s) => s.map((q) => q.map((x) => Math.round(x * 1000) / 1000)));
  assert.deepEqual(cut([0, 0, 0], [10, 0, 5], r), [[[0, 0, 0], [2, 0, 1]], [[4, 0, 2], [10, 0, 5]]]);
  assert.deepEqual(cut([3, 0, 0], [10, 0, 7], r), [[[4, 0, 1], [10, 0, 7]]]);
  assert.deepEqual(cut([0, 1, 0], [10, 1, 0], r).length, 2);
  assert.deepEqual(cut([0, 2, 0], [10, 2, 0], r), [[[0, 2, 0], [10, 2, 0]]]);
  assert.deepEqual(cut([2.5, 0, 0], [3.5, 0, 0], r), []);
  assert.equal(cut([0, 0, 0], [10, 0, 0], r, { ...r, u0: 6, u1: 7 }).length, 3);
});

test("the snow keeps off the slope's openings under dormers and bays: none in the room behind the glass front (#645)", () => {
  const main: RoofSection = { id: "s", x0: 0, z0: 0, x1: 12, z1: 10, shape: "gable", axis: "x", eave_a: 4, eave_b: 4, pitch_a: 35, pitch_b: 35, base: 4 };
  for (const on of [
    { ...main, id: "e", x0: 4, z0: -0.8, x1: 8, z1: 3, shape: "flat" as const, eave_a: 5.6, eave_b: 5.6, base: 5.2 },
    { ...proposeDormer(main, "a", "d", 6) },
    { ...proposeDormer(main, "b", "d", 6) },
  ]) {
    const b = emptyBuilding();
    b.floors = [{ ...newFloor("og", "OG", 4), rooms: [rect("a", 12, 10)] }];
    b.settings.roof = { type: "custom", pitch: 35, overhang: 0.4, sections: [main, on] };
    const faces = roofFaces(b).filter((f) => f.section === "s" && !f.wall);
    // a point a metre behind the dormer's front, in its middle: is there snow of the main roof over it?
    const front = on.z0 < 5 ? Math.max(on.z0, 0) : Math.min(on.z1, 10);
    const at = [(on.x0 + on.x1) / 2 + 0.01, front + (on.z0 < 5 ? 0.6 : -0.6)];
    const snowAt = (x: number, z: number, holes: ReturnType<typeof snowHoles>) => {
      const p = roofSnowPositions(faces, 0, holes)!;
      for (let i = 0; i < p.length; i += 9) {
        const s = [0, 1, 2].map((k) => {
          const [a, c] = [i + k * 3, i + ((k + 1) % 3) * 3];
          return Math.sign((p[c] - p[a]) * (z - p[a + 2]) - (p[c + 2] - p[a + 2]) * (x - p[a]));
        });
        if (Math.abs(s[0] + s[1] + s[2]) === 3) return true;
      }
      return false;
    };
    const holes = snowHoles(faces, [], [], dormerOpenings(b));
    assert.ok(snowAt(at[0], at[1], new Map()), "without the openings it lay there");
    assert.ok(!snowAt(at[0], at[1], holes), `${on.id} open`);
    // beside the dormer and on the other slope it stays
    assert.ok(snowAt(1.01, at[1], holes) && snowAt(at[0], 10 - at[1], holes));
  }
});
