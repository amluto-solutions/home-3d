import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { Color, type BufferGeometry } from "three";
import type { Floor, FreeWall, Room } from "../model.ts";
import { newFloor } from "../model.ts";
import { buildFloorGeometry, FLOOR_LOOK, floorMark, roomTopColor, twins } from "./build.ts";
import { FLOOR_MARK, hasWallColours, hexColor, markOf, paletteKey, setNaturalPalette, setWallTints, WALL_TINT } from "./palette.ts";
import { FLOOR_MATERIALS } from "../model.ts";
import { floorTriangles, type SurfaceFloor } from "./surface-fx.ts";

afterEach(() => {
  setWallTints(false);
  setNaturalPalette(false);
});

const room = (id: string, x0: number, x1: number, extra: Partial<Room> = {}): Room => ({ id, name: id, area_id: null, points: [[x0, 0], [x1, 0], [x1, 4], [x0, 4]], floor_material: "wood", ...extra });
const floorOf = (rooms: Room[]): Floor => ({ ...newFloor("f", "Floor", 0), rooms });

/** Untinted colours of the marked vertices of the walls: [x, z, r, g, b]. */
function tinted(g: BufferGeometry): number[][] {
  const p = g.getAttribute("position");
  const c = g.getAttribute("color");
  const out: number[][] = [];
  for (let i = 0; i < c.count; i++) if (c.getX(i) > WALL_TINT - 0.5) out.push([p.getX(i), p.getZ(i), c.getX(i) - WALL_TINT, c.getY(i) - WALL_TINT, c.getZ(i) - WALL_TINT]);
  return out;
}
const build = (f: Floor) => buildFloorGeometry(f, 0.24, 0.12).walls;
const red = (v: number[]) => v[2] > 2 * v[3] && v[2] > 2 * v[4];
const blue = (v: number[]) => v[4] > 2 * v[2] && v[4] > v[3];

test("wall colours are valid hex only", () => {
  assert.equal(hexColor("#c0392b"), 0xc0392b);
  assert.equal(hexColor("c0392b"), null);
  assert.equal(hexColor("#fff"), null);
  assert.equal(hexColor(null), null);
  assert.equal(hasWallColours({ floors: [{ rooms: [room("a", 0, 4)] }] }), false);
  assert.equal(hasWallColours({ floors: [{ rooms: [room("a", 0, 4, { wall_colors: [null, "#112233"] })] }] }), true);
  assert.equal(hasWallColours({ settings: { facade_color: "#d9c7a3" }, floors: [] }), true);
});

test("nothing is coloured while the colours are not built in (Neon and the other looks)", () => {
  setWallTints(false);
  assert.equal(tinted(build(floorOf([room("a", 0, 4, { wall_color: "#c0392b" })]))).length, 0);
  assert.equal(paletteKey(), "");
});

test("a room's wall colour paints its side; a shared wall shows each room's own side (#437)", () => {
  setWallTints(true);
  const g = build(floorOf([room("a", 0, 4, { wall_color: "#c0392b" }), room("b", 4, 8, { wall_colors: ["#3b6ea5", "#3b6ea5", "#3b6ea5", "#3b6ea5"] })]));
  const v = tinted(g);
  assert.ok(v.length > 0);
  // the faces on the shared wall at x = 4: left of it red (room a), right of it blue (room b)
  const left = v.filter((q) => q[0] > 3.85 && q[0] < 3.99);
  const right = v.filter((q) => q[0] > 4.01 && q[0] < 4.15);
  assert.ok(left.length > 0 && left.every(red), "room a's side is red");
  assert.ok(right.length > 0 && right.every(blue), "room b's side is blue");
  // the outer sides have no facade colour: they keep the wall colour
  assert.ok(!v.some((q) => q[1] < -0.05 || q[1] > 4.05));
});

test("a wall's own colour beats the room's; the facade colour paints the outer sides", () => {
  setWallTints(true, "#d9a066");
  assert.match(paletteKey(), /w/);
  const g = build(floorOf([room("a", 0, 4, { wall_color: "#c0392b", wall_colors: [null, null, null, "#3b6ea5"] })]));
  const v = tinted(g);
  // edge 3 runs along x = 0: its inner side (x > 0) is blue, the others red
  const near = (x: number, y: number) => (q: number[]) => Math.abs(q[0] - x) < 0.01 && Math.abs(q[1] - y) < 0.01;
  // the west wall's inner side (edge 3) runs from (0, 4) to (0, 0): blue at its far end; the others stay red
  assert.ok(v.filter(near(0, 4)).some(blue), "edge 3's own colour");
  assert.ok(v.filter(near(4, 0)).some(red), "the room's colour on the other edges");
  assert.ok(!v.filter((q) => q[0] > 3.5).some(blue), "no blue on the east wall");
  const facade = v.filter((q) => q[0] < -0.2);
  assert.ok(facade.length > 0 && facade.every((q) => q[2] > q[3] && q[3] > q[4]), "the outer side takes the facade colour");
});

test("a wall drawn on its own has a colour on both sides, in a room and outside; a reset goes back (#460)", () => {
  setWallTints(true, "#d0c0a0");
  const walls = (color: string | null): FreeWall[] => [
    { id: "in", a: [2, 0.5], b: [2, 3.5], thickness: 0.1, height: 1.2, color },
    { id: "out", a: [10, 0], b: [12, 0], thickness: null, height: null, color },
  ];
  const run = (color: string | null) => {
    const g = build({ ...floorOf([room("a", 0, 4)]), walls: walls(color) });
    const v = tinted(g);
    const mid = (q: number[]) => (Math.abs(q[0] - 2) < 0.1 && q[1] > 0.45 && q[1] < 3.55 ? "inside" : q[0] > 9.95 && q[0] < 12.05 && Math.abs(q[1]) < 0.2 ? "outside" : "other");
    const out = { inside: 0, outside: 0 };
    for (const q of v) if (red(q)) {
      const w = mid(q);
      if (w !== "other") out[w]++;
    }
    return out;
  };
  const own = run("#c0392b");
  assert.ok(own.inside >= 4 && own.outside >= 4, JSON.stringify(own));
  // no colour of its own: the facade colour outside (not red), and the room's none inside
  assert.deepEqual(run(null), { inside: 0, outside: 0 });
  // the room's own walls keep their colour
  const rooms = tinted(build({ ...floorOf([room("a", 0, 4, { wall_color: "#3b6ea5" })]), walls: walls("#c0392b") }));
  assert.ok(rooms.some((q) => blue(q) && Math.abs(q[0] - 4) < 0.01), "the room wall stays blue");
});

test("an own wall colour counts as a wall colour of the home (#460)", () => {
  const plain = { floors: [{ rooms: [room("a", 0, 4)], walls: [{ color: null }] }] };
  assert.equal(hasWallColours(plain), false);
  assert.equal(hasWallColours({ floors: [{ rooms: [room("a", 0, 4)], walls: [{ color: "#c0392b" }] }] }), true);
  assert.equal(hasWallColours({ floors: [{ rooms: [], walls: [{ color: "red" }] }] }), false);
});

test("a room's floor colour is built in only where wall colours show, with its material's structure in the mark (#644)", () => {
  assert.equal(hasWallColours({ floors: [{ rooms: [room("a", 0, 4, { floor_color: "#27303f" })] }] }), true);
  const build = (floor_material: string, floor_color: string | null) => buildFloorGeometry(floorOf([room("a", 0, 4, { floor_material, floor_color })]), 0.24, 0.12);
  const at = (geo: ReturnType<typeof build>, name: string) => geo.floor.getAttribute(name);
  const kinds = { wood: "planks", oak: "planks", tiles: "joints", carpet: "grain", stone: "grain", concrete: "grain", herringbone: "own", large_tiles: "own", vinyl: "own" } as const;
  for (const m of FLOOR_MATERIALS) {
    // Neon and the other looks: the floor as it was
    setNaturalPalette(false);
    setWallTints(false);
    assert.deepEqual(at(build(m, "#27303f"), "color").array, at(build(m, null), "color").array, m);
    // the Homely styles and Realistic: the own colour, marked with the structure of the material
    for (const natural of [true, false]) {
      setNaturalPalette(natural);
      setWallTints(true);
      const geo = build(m, "#27303f");
      const v = geo.roomTris[0].start * 3;
      const c = at(geo, "color");
      const mark = FLOOR_MARK[kinds[m as keyof typeof kinds]];
      assert.equal(markOf(c.getX(v)), mark, m);
      const own = new Color(0x27303f);
      for (const [got, want] of [[c.getX(v), own.r], [c.getY(v), own.g], [c.getZ(v), own.b]]) assert.ok(Math.abs(got - mark * WALL_TINT - want) < 1e-5);
      // the neon atlas' pattern and the patterns' overlay do not depend on the colour
      const plain = build(m, null);
      assert.deepEqual(at(geo, "tile").array, at(plain, "tile").array);
      const overlay = (g: typeof geo) => floorTriangles({ floor: floorOf([room("a", 0, 4, { floor_material: m })]), geo: g } as unknown as SurfaceFloor).pos.length;
      assert.equal(overlay(geo), overlay(plain));
      assert.equal(overlay(geo) > 0, kinds[m as keyof typeof kinds] === "own");
    }
  }
  assert.equal(floorMark("unknown"), FLOOR_MARK.planks, "an unknown material is drawn as wood");
});

test("a mark never mixes with the colour it carries: black and white come back for every structure (#644)", () => {
  assert.equal(markOf(0), 0);
  assert.equal(markOf(1), 0);
  for (const m of Object.values(FLOOR_MARK)) for (const v of [0, 0.5, 1]) assert.equal(markOf(m * WALL_TINT + v), m);
});

test("the open room's floor keeps its colour; only the dark neon floors glow a little (#869)", () => {
  for (const natural of [true, false]) {
    const oak = { color: 0x0b1226, own: { color: 0xfeca87, mark: FLOOR_MARK.planks, natural } };
    assert.deepEqual(roomTopColor(oak, { active: true, open: true }), roomTopColor(oak), "an own colour");
    assert.notDeepEqual(roomTopColor(oak, { active: true }), roomTopColor(oak), "in the plan the chosen room is still marked");
  }
  const light = { color: 0xd8c9b0 }, dark = { color: 0x0b1226 };
  assert.deepEqual(roomTopColor(light, { active: true, open: true }), roomTopColor(light));
  assert.ok(roomTopColor(dark, { active: true, open: true }).b > roomTopColor(dark).b);
  // the heatmap reads alike in every room, open or not
  assert.deepEqual(roomTopColor(light, { tint: [1, 0, 0], active: true, open: true }), roomTopColor(light, { tint: [1, 0, 0], active: true }));
});

test("heatmap, selection and motion on a floor with a colour of its own (#644)", () => {
  const plain = { color: FLOOR_LOOK.wood.color };
  const own = (natural: boolean) => ({ ...plain, own: { color: 0xc9b458, mark: FLOOR_MARK.planks, natural } });
  // the heatmap reads alike in every room, whatever its floor colour
  for (const natural of [true, false]) for (const active of [true, false]) assert.deepEqual(roomTopColor(own(natural), { tint: [1, 0.3, 0.1], active }), roomTopColor(plain, { tint: [1, 0.3, 0.1], active }));
  // Realistic makes its highlight from the neon colours: the same in every room
  assert.deepEqual(roomTopColor(own(false), { active: true }), roomTopColor(plain, { active: true }));
  // the Homely styles darken the own colour and keep the planks
  const sel = roomTopColor(own(true), { active: true });
  assert.equal(markOf(sel.r), FLOOR_MARK.planks);
  assert.ok(sel.r < roomTopColor(own(true)).r);
  assert.equal(markOf(roomTopColor(own(true), { glow: true }).r), FLOOR_MARK.planks);
  assert.equal(markOf(roomTopColor(plain).r), 0);
});

test("the inside of an opening has the room's colour up to the frame and the facade's beyond it (#921)", () => {
  setWallTints(true, "#3b6ea5");
  const opening = (id: string, sill: number, height: number, edge = 0) => ({ id, type: "window", room_id: "a", edge, offset: 2, width: 1, height, sill, hinge: "left", swing: "in" }) as unknown as Floor["openings"][number];
  for (const [sill, height] of [[0.9, 1.2], [1.5, 0.6], [0.3, 0.6]]) for (const more of [{ wall_color: "#c0392b" }, { wall_color: "#c0392b", facades: ["brick", null, null, null] }]) {
    const g = build({ ...floorOf([room("a", 0, 4, more)]), openings: [opening("w", sill, height)] });
    const p = g.getAttribute("position");
    const c = g.getAttribute("color");
    // the wall runs along z = 0: its inner face there, its outer one at z = -0.24, the frame at -0.12
    const seen = { side: [0, 0], sill: [0, 0], head: [0, 0] };
    for (let t = 0; t < p.count; t += 3) {
      const v = [t, t + 1, t + 2];
      const all = (f: (i: number) => boolean) => v.every(f);
      if (!all((i) => p.getZ(i) < 1e-6 && p.getZ(i) > -0.2401 && p.getX(i) > 1.49 && p.getX(i) < 2.51 && p.getY(i) > sill - 1e-4 && p.getY(i) < sill + height + 1e-4)) continue;
      const kind = all((i) => Math.abs(p.getY(i) - sill) < 1e-4) ? "sill" : all((i) => Math.abs(p.getY(i) - sill - height) < 1e-4) ? "head" : all((i) => Math.abs(p.getX(i) - p.getX(t)) < 1e-6) ? "side" : null;
      if (!kind) continue;
      const z = v.reduce((s, i) => s + p.getZ(i), 0) / 3;
      const rgb = [0, 0, c.getX(t) - WALL_TINT, c.getY(t) - WALL_TINT, c.getZ(t) - WALL_TINT];
      const inner = z > -0.12;
      assert.ok(all((i) => (inner ? p.getZ(i) > -0.1201 : p.getZ(i) < -0.1199)), "no face runs on past the frame");
      const ofRoom = Math.abs(rgb[2] / rgb[4] - new Color(0xc0392b).r / new Color(0xc0392b).b) < 0.05;
      assert.equal(ofRoom, inner, `${kind} at ${z}`);
      seen[kind][inner ? 0 : 1]++;
    }
    for (const [k, n] of Object.entries(seen)) assert.ok(n[0] > 0 && n[1] > 0, `${k} of ${sill}: ${n}`);
  }
});

test("a passage between two rooms: each half of its inside goes with its own room (#921)", () => {
  setWallTints(true, "#d9a066");
  const passage = { id: "p", type: "door", style: "passage", room_id: "a", edge: 1, offset: 2, width: 1, height: 2, sill: 0, hinge: "left", swing: "in" } as unknown as Floor["openings"][number];
  const v = tinted(build({ ...floorOf([room("a", 0, 4, { wall_color: "#c0392b" }), room("b", 4, 8, { wall_color: "#3b6ea5" })]), openings: [passage] })).filter((q) => q[1] > 1.49 && q[1] < 2.51 && q[0] > 3.93 && q[0] < 4.07);
  assert.ok(v.length > 0 && v.every((q) => red(q) || blue(q)), "no facade colour in the house");
  assert.ok(v.filter((q) => q[0] < 3.99).every(red) && v.filter((q) => q[0] > 4.01).every(blue));
});

test("the wall ends just below a door that starts above the floor, so the step in front of it does not flicker", () => {
  const door = { id: "d", type: "door", room_id: "a", edge: 0, offset: 2, width: 0.8, height: 1.35, sill: 0.55, hinge: "left", swing: "in" } as unknown as Floor["openings"][number];
  const tops = (o: Floor["openings"][number]) => {
    const p = build({ ...floorOf([room("a", 0, 4)]), openings: [o] }).getAttribute("position");
    const ys = new Set<number>();
    for (let t = 0; t < p.count; t += 3) {
      const v = [t, t + 1, t + 2];
      if (v.every((i) => p.getX(i) > 1.55 && p.getX(i) < 2.45 && Math.abs(p.getY(i) - p.getY(t)) < 1e-6 && p.getY(i) > 0.4 && p.getY(i) < 0.7)) ys.add(Math.round(p.getY(t) * 1e4) / 1e4);
    }
    return [...ys];
  };
  assert.deepEqual(tops(door), [0.548]);
  assert.deepEqual(tops({ ...door, type: "window" }), [0.55]);
});

/** The widths (m) of the inner face at z = 0 by colour, as its triangles cover it at height `y`. */
function colouredAt(g: BufferGeometry, y: number): { red: number; blue: number; plain: number } {
  const p = g.getAttribute("position");
  const c = g.getAttribute("color");
  const out = { red: 0, blue: 0, plain: 0 };
  for (let i = 0; i < c.count; i += 3) {
    const t = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    if (t.some((q) => Math.abs(q[2]) > 1e-6)) continue;
    const xs: number[] = [];
    t.forEach((a, k) => {
      const b = t[(k + 1) % 3];
      if (a[1] > y !== b[1] > y) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
    });
    if (xs.length < 2) continue;
    const v = [0, 0, c.getX(i) - WALL_TINT, c.getY(i) - WALL_TINT, c.getZ(i) - WALL_TINT];
    out[c.getX(i) < WALL_TINT - 0.5 ? "plain" : red(v) ? "red" : "blue"] += Math.abs(xs[1] - xs[0]);
  }
  return out;
}

test("two wall parts in one line each keep their own colour, and under a roof up to the corner", () => {
  setWallTints(true);
  const r = (wall_colors: (string | null)[]) => floorOf([{ ...room("a", 0, 4, { wall_colors }), points: [[0, 0], [1.5, 0], [4, 0], [4, 4], [0, 4]] }]);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.02, `${a} != ${b}`);
  for (const roof of [undefined, (x: number) => 1 + 0.5 * x]) {
    const walls = (f: Floor) => buildFloorGeometry(f, 0.24, 0.12, [], [], roof).walls;
    const two = colouredAt(walls(r(["#c0392b", "#3b6ea5"])), 0.5);
    near(two.red, 1.5);
    near(two.blue, 2.5);
    near(two.plain, 0);
    const one = colouredAt(walls(r([null, "#3b6ea5"])), 0.5);
    near(one.plain, 1.5);
    near(one.blue, 2.5);
  }
});

test("equal cushions that stand into each other each get a face of their own", () => {
  const at = (x: number, o = {}) => ({ id: `${x}`, type: "amluto.decor:cushion_45", x, z: 1, rotation: 0, w: 0.4, d: 0.15, h: 0.4, ...o }) as unknown as Floor["furniture"][number];
  const row = [at(0), at(0.3), at(0.6), at(2), at(0.35, { rotation: 20 })];
  const less = twins(row);
  assert.deepEqual(row.map((f) => less.get(f) ?? 0), [0, 0.003, 0, 0, 0]);
});
