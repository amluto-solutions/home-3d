// Run 33: view and roof faults found while checking the symptoms other people report for homes like these. Each test
// says what should happen (#682 to #690).
import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeHoles } from "./geometry/holes.ts";
import { stairKit } from "./kits/stairs/index.ts";
import { emptyBuilding, newFloor, type Building, type Furniture, type RoofSection, type Room, type Vec2 } from "./model.ts";
import { setPlanRecipes, type PlanRecipe } from "./packs.ts";
import { dormerHoles, roofUnderAt } from "./roof-sections.ts";
import { fieldModules, groundFloor, roofFaces } from "./solar.ts";
import { surroundFloorId } from "./surroundings.ts";
import { buildFloorGeometry } from "./viewer/build.ts";
import { liesUnder } from "./viewer/floor-order.ts";
import { buildRoof, dormerOpenings } from "./viewer/roof.ts";
import { roofLightPoints, roofSnowPositions, snowHoles } from "./viewer/snow.ts";

// the editor's bundle hashes are build-time constants: plain strings will do here
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const { Fp3dEditor } = (await import("./components/editor.ts")) as unknown as { Fp3dEditor: new () => Record<string, any> };

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const room = (id: string, points: Vec2[]): Room => ({ id, name: id, area_id: null, points, floor_material: "wood" });
const floor = (id: string, elevation: number, ...rooms: Vec2[][]) => ({ ...newFloor(id, id, elevation), height: 2.5, rooms: rooms.map((p, i) => room(`${id}${i}`, p)) });
const section = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, more: Partial<RoofSection> = {}): RoofSection => ({ id, x0, z0, x1, z1, shape: "gable", axis: "x", eave_a: top, eave_b: top, pitch_a: 35, pitch_b: 35, base: top, ...more });
function home(floors: Building["floors"], sections: RoofSection[]): Building {
  const b = emptyBuilding();
  b.floors = floors;
  b.settings.roof = { type: "custom", pitch: 35, overhang: 0.4, sections };
  return b;
}

/** The heights of the roof's drawn surfaces (not its upright walls) over a plan point. */
function roofOver(b: Building, x: number, z: number): number[] {
  const out: number[] = [];
  for (const part of buildRoof(b)) {
    const p = part.solid.p;
    const base = part.floor.elevation + part.base;
    for (let i = 0; i < p.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9);
      const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(d) < 1e-6) continue;
      const s = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d;
      const t = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
      if (s >= 0 && t >= 0 && s + t <= 1) out.push(base + ay + s * (by - ay) + t * (cy - ay));
    }
  }
  return out;
}

function editor(b: Building) {
  const el = new Fp3dEditor();
  el._doc = b;
  el._floorId = b.floors[0].id;
  el.canEdit = true;
  el.renderRoot = { activeElement: null };
  el.hass = { language: "en", areas: {}, states: {}, entities: {}, devices: {}, user: { is_admin: true } };
  return el;
}

test("a section drawn beside a single gable roof leaves that roof and its solar field in place", () => {
  const b = home([floor("g", 0, rect(0, 0, 8, 6), rect(8, 0, 12, 4))], []);
  b.settings.roof = { type: "gable", pitch: 35, overhang: 0.4, solar: [{ id: "pv", face: "main:a", u: 1, v: 0.5, rows: 1, cols: 2, portrait: true, tilt: 0, look: "black", entity: null }] } as Building["settings"]["roof"];
  assert.ok(roofOver(b, 4, 2).length > 0, "the house has its roof");
  const el = editor(b);
  el.addRoofSection([8.2, 0], [12, 4]);
  const now = el._doc as Building;
  assert.ok(roofOver(now, 4, 2).length > 0, "the main roof is still over the house");
  const keys = new Set(roofFaces(now).map((f) => f.key));
  assert.ok((now.settings.roof.solar ?? []).length === 1 && now.settings.roof.solar!.every((f) => keys.has(f.face)), "the solar field still has its face");
});

test("the single roof as a section looks the same, and its modules and windows stay where they were", () => {
  for (const type of ["gable", "flat"] as const)
    for (const ridge of ["long", "short"] as const) {
      const faces = type === "flat" ? ["main:top"] : ["main:a", "main:b"];
      const b = home([floor("g", 0, rect(0, 0, 8, 6), rect(8, 0, 12, 4))], []);
      const solar = faces.map((face, i) => ({ id: `pv${i}`, face, u: 1, v: 0.5, rows: 2, cols: 4, layout: [4, 2], skip: ["0:1"], portrait: true, tilt: type === "flat" ? 15 : null, look: "black", entity: null }));
      const windows = type === "flat" ? [] : [{ id: "w", face: "main:b", u: 6, v: 1 }];
      b.settings.roof = { type, ridge, pitch: 35, overhang: 0.4, solar, windows } as unknown as Building["settings"]["roof"];
      const modules = (x: Building) =>
        x.settings.roof.solar!.flatMap((f) => fieldModules(roofFaces(x).find((g) => g.key === f.face)!, f).map((m) => [0, 1, 2].map((k) => m.corners.reduce((t, c) => t + c[k], 0) / 4)));
      const el = editor(b);
      const was = { modules: modules(b), over: roofOver(b, 3, 2) };
      el.addRoofSection([8.4, 4.5], [12, 6]);
      const now = el._doc as Building;
      const near = (p: number[], q: number[]) => p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) < 0.02);
      const got = modules(now);
      assert.equal(got.length, was.modules.length);
      for (const m of was.modules) assert.ok(got.some((n) => near(m, n)), `${type} ${ridge}: a module moved from ${m.map((v) => v.toFixed(2))}`);
      assert.ok(near(roofOver(now, 3, 2), was.over), `${type} ${ridge}: the same roof`);
      for (const w of now.settings.roof.windows ?? []) assert.ok(!w.face.startsWith("main:"));
    }
});

test("a built-in stair that reached the floor above follows its new height, another stays (#684)", () => {
  const b = home([floor("g", 0, rect(0, 0, 8, 6)), floor("u", 2.65, rect(0, 0, 8, 6))], []);
  const stair = (id: string, h: number, more: Partial<Furniture> = {}): Furniture => ({ id, type: "stairs", x: 3, z: 3, rotation: 0, w: 1, d: 3, h, variant: null, ...more });
  b.floors[0].furniture.push(stair("s", 2.65), stair("u", 2.65, { type: "stairs_u", w: 2.1 }), stair("raised", 2.25, { mount_y: 0.4 }), stair("steps", 0.6));
  const el = editor(b);
  el._floorId = "u";
  el.updateFloor({ elevation: 3 });
  assert.deepEqual((el._doc as Building).floors[0].furniture.map((f) => f.h), [3, 3, 2.6, 0.6]);
  el.updateFloor({ name: "Loft" });
  assert.deepEqual((el._doc as Building).floors[0].furniture.map((f) => f.h), [3, 3, 2.6, 0.6]);
  el.undo();
  el.undo();
  assert.equal((el._doc as Building).floors[0].furniture[0].h, 2.65, "one undo brings floor and stairs back");
});

/** A stair from the kit, built for a floor height. */
function kitStair(more: Record<string, unknown>, floorToFloor = 2.75) {
  const ctx = { floorToFloor, ceiling: floorToFloor - 0.25, floorName: "g" };
  const kit = stairKit as any;
  const p = kit.normalize({ ...kit.changed({ ...kit.defaults(ctx), shape: more.shape }, "shape"), ...more }, ctx);
  return kit.generate(p, ctx);
}

test("the opening over a stair with a turn has clean edges: no steps of a few centimetres (#685)", () => {
  for (const shape of ["u", "l"])
    for (const turnWith of ["winders", "landing"])
      for (const turn of ["left", "right"])
        for (const before of [0, 2, 8]) {
          const s = kitStair({ shape, turnWith, turn, before });
          const what = `${shape} ${turnWith} ${turn} ${before}`;
          const rings = mergeHoles(s.opening.map((r: Vec2[]) => r.map(([x, z]) => [x * s.size[0], z * s.size[1]] as Vec2)));
          assert.equal(rings.length, 1, what);
          // without the points along a straight edge
          const corners = rings[0].filter((q, i, r) => {
            const [a, c] = [r[(i + r.length - 1) % r.length], r[(i + 1) % r.length]];
            return Math.abs((q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0])) > 1e-4 * Math.hypot(c[0] - a[0], c[1] - a[1]);
          });
          const short = corners.map((q, i) => Math.hypot(corners[(i + 1) % corners.length][0] - q[0], corners[(i + 1) % corners.length][1] - q[1])).filter((l) => l < 0.1);
          assert.equal(short.length, 0, `${what}: ${short.length} of ${corners.length} edges are shorter than 10 cm: ${JSON.stringify(corners)}`);
        }
});

test("a stair's balustrade on an attic floor ends under the roof's slope", () => {
  const s = kitStair({ shape: "straight", railing: "both", landingRail: true });
  const b = home([floor("g", 0, rect(0, 0, 8, 6)), floor("a", 2.75, rect(0, 0, 8, 6))], [section("m", -0.24, -0.24, 8.24, 6.24, 3.15, { pitch_a: 40, pitch_b: 40 })]);
  const item: Furniture = { id: "s", type: "pack:run33.kits:s", x: 4, z: s.size[1] / 2 + 0.1, rotation: 180, w: s.size[0], d: s.size[1], h: s.size[2], variant: null };
  b.floors[0].furniture.push(item);
  const recipe = { pack: "run33.kits", item: "s", release: 1, hash: "sha256:test", recipe: { id: "s", name: { en: "s" }, size: s.size, parts: s.parts, symbol: s.symbol, opening: s.opening, ...s.item } } as unknown as PlanRecipe;
  setPlanRecipes({ [item.type]: recipe });
  try {
    const under = (x: number, z: number) => roofUnderAt(b, x, z, 0);
    const bare = buildFloorGeometry({ ...b.floors[0], furniture: [] }, 0.24, 0.12, [], [], under);
    const geo = buildFloorGeometry(b.floors[0], 0.24, 0.12, [], [], under);
    const over = (g: typeof geo) => {
      const a = g.walls.getAttribute("position");
      let most = 0;
      for (let i = 0; i < a.count; i++) {
        const y = under(a.getX(i), a.getZ(i));
        if (y !== null) most = Math.max(most, a.getY(i) - y);
      }
      return most;
    };
    assert.ok(over(bare) < 0.01, "the walls end under it");
    assert.ok(over(geo) < 0.01, `the balustrade stands ${over(geo).toFixed(2)} m out of the roof`);
    // a chimney goes through on purpose, and a tall item below the roof or outdoors is drawn as before
    const tall = (type: string, z: number): Furniture => ({ id: type, type, x: 6, z, rotation: 0, w: 0.6, d: 0.6, h: 5.5, variant: null });
    for (const [item, cut] of [[tall("wardrobe", 1), true], [tall("pack:own.roof:chimney", 1), false], [tall("wardrobe", 8), false], [{ ...tall("wardrobe", 3), h: 2 }, false]] as const) {
      const top = (roof?: typeof under) => {
        const a = buildFloorGeometry({ ...b.floors[0], furniture: [item] }, 0.24, 0.12, [], [], undefined, undefined, roof).walls.getAttribute("position");
        return Math.max(...Array.from({ length: a.count }, (_, i) => a.getY(i)));
      };
      assert.equal(top(under) < top() - 0.1, cut, `${item.type} at ${item.z}, ${item.h} m`);
    }
  } finally {
    setPlanRecipes(undefined);
  }
});

test("a lower roof runs on to the wall under a higher roof that reaches past that wall", () => {
  // the top floor's wall ends at z 5.24, its roof was drawn a metre further; the lower roof starts at the wall
  const at = (z1: number) =>
    home(
      [floor("g", 0, rect(0, 0, 8, 8)), floor("m", 2.75, rect(0, 0, 8, 8)), floor("t", 5.5, rect(0, 0, 8, 5))],
      [section("hi", -0.24, -0.24, 8.24, z1, 8), section("lo", -0.24, 5.24, 8.24, 8.24, 5.25, { shape: "pent", pitch_a: 12, pitch_b: 12, flip: true })],
    );
  const low = (b: Building, z: number) => roofOver(b, 4.03, z).some((y) => y > 5 && y < 6.5);
  assert.ok(low(at(5.24), 5.8) && low(at(6.24), 7.2), "there with the upper roof on its walls, and beyond its edge");
  assert.ok(low(at(6.24), 5.8), "no lower roof over the metre under the upper roof's edge");
});

test("a lower roof fills the corner where the taller part's wall steps back", () => {
  const tall: Vec2[] = [[0, 0], [8, 0], [8, 3], [7, 3], [7, 6], [0, 6]];
  const low: Vec2[] = [[8, 0], [12, 0], [12, 6], [7, 6], [7, 3], [8, 3]];
  const b = home([floor("g", 0, tall, low), floor("u", 2.75, tall)], [section("hi", -0.24, -0.24, 8.24, 6.24, 5.25), section("lo", 7.24, -0.24, 12.24, 6.24, 2.5, { shape: "pent", axis: "z", pitch_a: 15, pitch_b: 15, flip: true })]);
  const lowOver = (x: number, z: number) => roofOver(b, x, z).some((y) => y > 2.3 && y < 4.2);
  assert.ok(lowOver(10, 4.53), "over the garage");
  assert.ok(lowOver(7.7, 4.53), "the corner beside the set-back wall lies open");
});

test("a lower roof keeps its overhang where the taller part beside it ends (#683)", () => {
  for (const axis of ["x", "z"] as const) {
    const b = home([floor("g", 0, rect(0, 0, 5, 4), rect(5, 0, 10, 6)), floor("u", 2.75, rect(0, 0, 5, 4))], [section("hi", -0.24, -0.24, 5.24, 4.24, 5.25), section("lo", 5.24, -0.24, 10.24, 6.24, 2.5, { axis })]);
    const low = (x: number, z: number) => roofOver(b, x, z).filter((y) => y < (axis === "x" ? 5 : 2.6)).length;
    assert.ok(low(5, 5.5) > 0, `${axis}: no overhang past the taller part`);
    assert.equal(low(5, 2), 0, `${axis}: none inside it`);
  }
});

test("fairy lights follow the outline of a free-shaped flat roof, not the box around it", () => {
  const points: Vec2[] = [[0, 0], [10, 0], [10, 4], [5, 4], [5, 8], [0, 8]];
  for (const shape of ["flat", "parapet"] as const) {
    const b = home([floor("g", 0, points)], [section("f", 0, 0, 10, 8, 2.5, { shape, points, overhang: 0.2 })]);
    const p = roofLightPoints(roofFaces(b), 0, false)!.positions;
    let stray = 0;
    for (let i = 0; i < p.length; i += 3) if (p[i] > 5.6 && p[i + 2] > 4.6) stray++;
    assert.equal(stray, 0, `${shape}: ${stray} bulbs hang in the air over the missing corner`);
    let inner = 0;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - 5) < 0.4 && p[i + 2] > 4.6) inner++;
    assert.ok(inner > 5, `${shape}: the inner edge has its bulbs`);
    // and the snow lies on the roof only, all over it
    const snow = roofSnowPositions(roofFaces(b), 0)!;
    let area = 0;
    for (let i = 0; i < snow.length; i += 9) {
      const [ax, , az, bx, , bz, cx, , cz] = snow.slice(i, i + 9);
      area += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2;
      assert.ok((ax + bx + cx) / 3 < 5.21 || (az + bz + cz) / 3 < 4.21, `${shape}: snow in the air`);
    }
    const o = shape === "flat" ? 0.2 : 0;
    assert.ok(Math.abs(area - ((10 + 2 * o) * (8 + 2 * o) - 20)) < 0.1, `${shape}: ${area.toFixed(1)} m² of snow`);
  }
});

test("fairy lights leave the eave where a dormer stands in it (#688)", () => {
  const main = section("m", -0.24, -0.24, 8.24, 6.24, 2.5);
  const bay = section("b", 2.26, 4.5, 5.74, 7.24, 2.9, { shape: "flat", base: 2.5 });
  const b = home([floor("g", 0, rect(0, 0, 8, 6), rect(2.5, 6, 5.5, 7))], [main, bay]);
  const faces = roofFaces(b);
  const eave = faces.filter((f) => f.key === "m:b");
  const holes = snowHoles(faces, [], [], dormerOpenings(b));
  const xs = (h?: typeof holes) => {
    const p = roofLightPoints(eave, 0, false, false, eave, h)!.positions;
    return Array.from({ length: p.length / 3 }, (_, i) => p[i * 3]);
  };
  assert.ok(xs().some((x) => x > 3 && x < 5), "without the openings they run through");
  assert.ok(!xs(holes).some((x) => x > 2.4 && x < 5.6), "no bulb across the bay");
  assert.ok(xs(holes).some((x) => x < 2) && xs(holes).some((x) => x > 6), "on both sides of it");
});

test("a flat-roofed bay opens the slope only where its roof lies above the slope", () => {
  // the flat roof's top (3.15 m) meets the 35° slope 0.93 m behind the eave; the bay was drawn 1.74 m deep
  const main = section("m", -0.24, -0.24, 8.24, 6.24, 2.5);
  const bay = section("b", 2.26, 4.5, 5.74, 7.24, 2.9, { shape: "flat", base: 2.5, pitch_a: 6, pitch_b: 6 });
  const b = home([floor("g", 0, rect(0, 0, 8, 6), rect(2.5, 6, 5.5, 7))], [main, bay]);
  const meets = 6.24 - (2.9 + 0.25 - 2.5) / Math.tan((35 * Math.PI) / 180);
  const deepest = Math.min(...dormerHoles(main, bay).map((h) => h.v0)) - 0.24;
  assert.ok(deepest > meets - 0.2, `the slope is open from z ${deepest.toFixed(2)}, the flat roof meets it at ${meets.toFixed(2)}`);
  assert.ok(roofOver(b, 4.03, 4.8).some((y) => y > 3.3), "the slope behind the flat roof is there");
});

test("a flat over empty floors: the ground lies at the lowest floor, as for the map", () => {
  const walls = rect(0, 0, 8, 6).map((a, i, all) => ({ id: `w${i}`, a, b: all[(i + 1) % 4], thickness: 0.24, height: null, color: null }));
  const b = home([{ ...floor("a", 0), walls }, floor("b", 2.75), floor("flat", 5.5, rect(0, 0, 8, 6))], []);
  assert.equal(surroundFloorId(b), "a");
  b.floors.push({ ...floor("cellar", -2.5) });
  assert.equal(groundFloor(b)?.id, "a", "the house's shadow and the garden's solar modules lie at the flat's floor, 5.5 m up");
});

test("a lower floor beside the open one is not its dim reference, one under it is (#687)", () => {
  // a split-level house: the half floor up (1.4 m) beside the ground floor, the upper floor over the ground floor
  const ground = floor("g", 0, rect(0, 0, 5, 6));
  const half = floor("h", 1.4, rect(5, 0, 9, 6));
  const upper = floor("u", 2.75, rect(0, 0, 5, 6));
  assert.equal(liesUnder(half, ground), false, "its walls end 1.1 m above the half floor, beside it");
  assert.equal(liesUnder(upper, half), false);
  assert.equal(liesUnder(upper, ground), true, "an ordinary storey");
  assert.equal(liesUnder({ ...upper, rooms: half.rooms }, ground), true, "also beside, when it ends below");
  const hall = { ...floor("hall", 0, rect(0, 0, 9, 6)), height: 5 };
  assert.equal(liesUnder(floor("gallery", 2.5, rect(6, 0, 9, 6)), hall), true, "a tall hall goes on under its gallery");
  assert.equal(liesUnder(floor("new", 1.4), ground), true, "a floor without rooms yet keeps its reference");
});
