// Roof, facade and floor materials (#635): the pattern maths and its real sizes, the defaults, the plan round trip, the
// flat colours the house is built with (all the Tablet level shows) and the overlays' coordinates.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Color } from "three";
import { emptyBuilding, FLOOR_MATERIALS, newFloor, normalizeBuilding, type Room } from "../model.ts";
import { FACADE_COLOURS, facadeOf, hasDressedShell, ROOF_COLOURS, ROOF_FOLD, roofColourOf, roofMaterialOf, SURFACE_CODE, usesSurfacePatterns } from "../surface-materials.ts";
import { brickCell, herringCell, jointCover, jointMean, PATTERN_GLSL, SIZES } from "./surface-pattern.ts";
import { buildFloorGeometry, FLOOR_LOOK, FLOOR_REAL } from "./build.ts";
import { buildRoof } from "./roof.ts";
import { setNaturalPalette, setWallTints, WALL_TINT } from "./palette.ts";
import { facadeTriangles, floorTriangles, roofTriangles, type SurfaceFloor } from "./surface-fx.ts";

const rect = (id: string, x1: number, z1: number, more: Partial<Room> = {}): Room => ({ id, name: id, area_id: null, points: [[0, 0], [x1, 0], [x1, z1], [0, z1]], floor_material: "wood", ...more });

test("the patterns have their real sizes", () => {
  assert.deepEqual(SIZES.brick, { length: 0.215, height: 0.065, joint: 0.01 });
  assert.equal(SIZES.tile.width, 0.265);
  assert.equal(SIZES.tile.course, 0.165);
  assert.equal(SIZES.seam.every, 0.5);
  assert.equal(SIZES.board.height, 0.12);
  // the shader is written from the same numbers
  assert.match(PATTERN_GLSL, /0\.2250/); // brick + joint
  assert.match(PATTERN_GLSL, /0\.0750/); // course + joint
  assert.match(PATTERN_GLSL, /0\.5000/);
  for (let code = 1; code <= 11; code++) assert.ok(code === 11 || PATTERN_GLSL.includes(`code < ${code}.5`), `code ${code}`);
});

test("bricks lie in stretcher bond: 75 mm courses, every other one half a brick along", () => {
  const a = brickCell(0.1, 0.03);
  assert.deepEqual([a.row, a.col], [0, 0]);
  assert.equal(brickCell(0.1, 0.08).row, 1);
  // 0.1 m along: in course 0 the first brick, in course 1 shifted by 112.5 mm, still the first plus half
  assert.ok(Math.abs(brickCell(0.1, 0.08).du - (0.1 + 0.1125)) < 1e-9);
  assert.equal(brickCell(0.23, 0.03).col, 1);
  // 3 m of wall: 40 courses
  assert.equal(brickCell(0, 3 - 1e-9).row, 39);
});

test("herringbone: every block covers n squares in a line, none is left out or covered twice", () => {
  const n = 4;
  const blocks = new Map<string, [number, number][]>();
  for (let x = -12; x < 12; x++)
    for (let y = -12; y < 12; y++) {
      const c = herringCell(x + 0.5, y + 0.5, n);
      assert.ok(c.along >= 0 && c.along < n && c.across >= 0 && c.across < 1, `${x},${y}`);
      blocks.set(c.id, [...(blocks.get(c.id) ?? []), [x, y]]);
    }
  let whole = 0;
  for (const [id, cells] of blocks) {
    const flat = id.startsWith("h");
    // one row or one column, consecutive
    const fixed = new Set(cells.map(([x, y]) => (flat ? y : x)));
    assert.equal(fixed.size, 1, id);
    const run = cells.map(([x, y]) => (flat ? x : y)).sort((a, b) => a - b);
    run.forEach((v, i) => i && assert.equal(v, run[i - 1] + 1, id));
    if (cells.length === n) whole++;
    assert.ok(cells.length <= n);
  }
  // inside the sample most blocks are whole (the cut ones lie at its edge)
  assert.ok(whole > blocks.size / 2);
  // a block's squares know where along it they lie: 0 .. n
  assert.equal(herringCell(0.5, 0.5, n).along, 0.5);
  assert.equal(herringCell(3.5, 0.5, n).along, 3.5);
});

test("joints are sharp close up and fade into their mean shade before they get finer than a pixel (no moire)", () => {
  const P = 0.075;
  const w = 0.01;
  // 1 mm pixels: the middle of the joint is covered, 2 cm off it nothing
  assert.equal(jointCover(0, w, 0.001, P), 1);
  assert.equal(jointCover(0.02, w, 0.001, P), 0);
  // a pixel as big as the period: the mean everywhere, wherever it lies
  for (const d of [0, 0.01, 0.03]) assert.ok(Math.abs(jointCover(d, w, P, P) - jointMean(w, P)) < 1e-9);
  // in between it never jumps above the near value nor below zero
  for (let fw = 0.001; fw < 0.1; fw += 0.002) {
    const v = jointCover(0, w, fw, P);
    assert.ok(v >= 0 && v <= 1, `${fw}`);
  }
});

test("materials: known words only, a section before the roof, its own colour before its covering's", () => {
  const roof = { material: "slate", color: null };
  assert.equal(roofMaterialOf(roof), "slate");
  assert.equal(roofMaterialOf(roof, { material: "green" }), "green");
  assert.equal(roofMaterialOf(roof, { material: "thatch" }), "slate"); // a newer release's word counts as none
  assert.equal(roofMaterialOf({ material: "Tile" }), null);
  assert.equal(roofColourOf({ color: "#112233" }, { color: null }), "#112233");
  assert.equal(roofColourOf({ color: "#112233" }, { color: "#445566" }), "#445566");
  assert.equal(roofColourOf({ color: "red" }), null);
  assert.equal(facadeOf({ facades: [null, "brick"] }, 1), "brick");
  assert.equal(facadeOf({ facades: ["glass"] }, 0), null);
  assert.equal(facadeOf({}, 0), null);
  // the keys: lower-case English words, one code each
  for (const k of [...Object.keys(ROOF_COLOURS), ...Object.keys(FACADE_COLOURS), "herringbone", "large_tiles", "vinyl"]) {
    assert.match(k, /^[a-z_]+$/);
    assert.ok(SURFACE_CODE[k] > 0, k);
  }
  assert.deepEqual(FLOOR_MATERIALS.slice(-3), ["herringbone", "large_tiles", "vinyl"]);
});

test("a plan uses the patterns' chunk only with a patterned material; a colour alone does not", () => {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("g", "Ground", 0), rooms: [rect("a", 4, 3)] }];
  assert.equal(usesSurfacePatterns(b), false);
  assert.equal(hasDressedShell(b), false);
  b.settings.roof = { ...b.settings.roof, color: "#334455" };
  assert.equal(usesSurfacePatterns(b), false);
  assert.equal(hasDressedShell(b), true);
  b.settings.roof = { ...b.settings.roof, color: null, sections: [{ id: "s", x0: 0, z0: 0, x1: 4, z1: 3, shape: "gable", axis: "x", eave_a: 2.5, eave_b: 2.5, pitch_a: 35, pitch_b: 35, base: 2.5, material: "metal" }] };
  assert.equal(usesSurfacePatterns(b), true);
  const c = emptyBuilding();
  c.floors = [{ ...newFloor("g", "Ground", 0), rooms: [rect("a", 4, 3, { floor_material: "vinyl" })] }];
  assert.equal(usesSurfacePatterns(c), true);
  c.floors[0].rooms[0] = rect("a", 4, 3, { facades: [null, null, "stone", null] });
  assert.equal(usesSurfacePatterns(c), true);
  assert.equal(hasDressedShell(c), true);
});

test("the plan keeps the materials through a save and a load", () => {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("g", "Ground", 0), rooms: [rect("a", 4, 3, { floor_material: "herringbone", facades: ["brick", null, "timber", null] })] }];
  b.settings.roof = { type: "gable", pitch: 35, overhang: 0.4, material: "tile", color: "#7a3b2a" };
  const back = normalizeBuilding(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(back.floors[0].rooms[0].facades, ["brick", null, "timber", null]);
  assert.equal(back.floors[0].rooms[0].floor_material, "herringbone");
  assert.equal(back.settings.roof.material, "tile");
  assert.equal(back.settings.roof.color, "#7a3b2a");
  // the server keeps them as open words: no new plan version (schema.py _SURFACE, test_schema.py)
  const schema = readFileSync(new URL("../../../custom_components/home_3d/schema.py", import.meta.url), "utf8");
  assert.match(schema, /vol\.Optional\("facades"\)/);
  assert.match(schema, /_SURFACE = vol\.Any\(None, vol\.All\(str, vol\.Length\(max=16\)\)\)/);
});

test("new floors have their own colours in every look and none of the neon atlas' lines", () => {
  for (const k of ["herringbone", "large_tiles", "vinyl"]) {
    assert.ok(FLOOR_REAL[k] !== undefined, k);
    assert.deepEqual(FLOOR_LOOK[k].tile, [0, 1]); // the atlas' empty tile
  }
  const tints = Object.values(FLOOR_LOOK).map((l) => l.color);
  assert.equal(new Set(tints).size, tints.length, "every floor has its own neon tint (Realistic maps each to its colour)");
});

/** A one-room house with a brick front (edge 0) and a herringbone floor. */
function brickHouse() {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("g", "Ground", 0), rooms: [rect("a", 4, 3, { floor_material: "herringbone", facades: ["brick", null, null, null] })] }];
  return b;
}

const tinted = (hex: number) => {
  const c = new Color(hex);
  return [c.r + WALL_TINT, c.g + WALL_TINT, c.b + WALL_TINT];
};

test("Tablet level: the house is built with the flat colours (a brick facade outside, the room's side unchanged)", () => {
  const b = brickHouse();
  setNaturalPalette(true);
  setWallTints(true);
  try {
    const geo = buildFloorGeometry(b.floors[0], 0.24, 0.12);
    const col = geo.walls.getAttribute("color");
    const pos = geo.walls.getAttribute("position");
    const brick = new Color(FACADE_COLOURS.brick);
    // the outer face of edge 0 (z = -0.24): coloured brick (shaded, marked); the room's side of it (z = 0) is not
    let outer = 0;
    let inner = 0;
    for (let i = 0; i < pos.count; i++) {
      const isTint = col.getX(i) > WALL_TINT - 0.5;
      const ratio = (col.getX(i) - WALL_TINT) / (col.getZ(i) - WALL_TINT);
      if (Math.abs(pos.getZ(i) + 0.24) < 1e-6 && isTint) {
        assert.ok(Math.abs(ratio - brick.r / brick.b) < 0.01, `in the brick's hue ${ratio} ${brick.r / brick.b}`);
        outer++;
      }
      if (Math.abs(pos.getZ(i)) < 1e-6 && pos.getY(i) > 0.1 && pos.getX(i) > -0.01 && pos.getX(i) < 4.01) {
        assert.ok(!isTint, "the room's side keeps the wall colour");
        inner++;
      }
    }
    assert.ok(outer > 0 && inner > 0, `${outer} ${inner}`);
  } finally {
    setWallTints(false);
    setNaturalPalette(false);
  }
});

test("Tablet level: a roof covering is its flat colour where wall colours are built in, the neon roof elsewhere; its code rides in the fold", () => {
  const b = brickHouse();
  b.settings.roof = { type: "gable", pitch: 40, overhang: 0.3, material: "slate" };
  const neon = buildRoof(b)[0].solid;
  const marked = neon.f.filter((f) => f === ROOF_FOLD + SURFACE_CODE.slate).length;
  assert.ok(marked > 0);
  assert.ok(neon.c.every((c) => c < WALL_TINT - 0.5), "neon: no colour of its own");
  setWallTints(true);
  try {
    const real = buildRoof(b)[0].solid;
    const want = tinted(ROOF_COLOURS.slate);
    for (let v = 0; v < real.f.length; v++) {
      if (real.f[v] < ROOF_FOLD) continue;
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(real.c[v * 3 + k] - want[k]) < 1e-6);
    }
  } finally {
    setWallTints(false);
  }
});

test("Tablet level: the patterns' chunk is never asked for, and the viewer drops what it has", () => {
  const view = readFileSync(new URL("../components/view3d.ts", import.meta.url), "utf8");
  const sync = view.slice(view.indexOf("  private syncSurfaces(): void {"), view.indexOf("  private surfacesLoading"));
  assert.match(sync, /if \(!this\.viewer\?\.surfaceFxWanted\(\)/);
  const viewer0 = readFileSync(new URL("./viewer3d.ts", import.meta.url), "utf8");
  assert.match(viewer0, /return !this\.surfaceFx && !this\.lowQuality && usesSurfacePatterns\(this\.building\);/);
  assert.match(sync, /import\("\.\.\/viewer\/surface-fx\.ts"\)/);
  const viewer = readFileSync(new URL("./viewer3d.ts", import.meta.url), "utf8");
  assert.match(viewer, /this\.surfaceFx\?\.dress\(this\.lowQuality \? null : this\.building/);
  // the 3D bundle never imports the chunk itself (type only)
  assert.match(viewer, /import type \{ SurfaceFx \} from "\.\/surface-fx\.ts";/);
});

test("overlays: a facade runs along its wall from its start and up from the ground; a floor in plan metres; a roof up its slope", () => {
  const b = brickHouse();
  b.floors[0].elevation = 2.75;
  const geo = buildFloorGeometry(b.floors[0], 0.24, 0.12);
  const fl = { floor: b.floors[0], geo } as unknown as SurfaceFloor;
  const f = facadeTriangles(fl, b.floors[0].rooms);
  assert.ok(f.pos.length > 0);
  for (let i = 0; i < f.pos.length / 3; i++) {
    // only the outer face of edge 0, at z = -0.24
    assert.ok(Math.abs(f.pos[i * 3 + 2] + 0.24) < 1e-6);
    assert.equal(f.surf[i * 3 + 2], SURFACE_CODE.brick);
    // v: height above the ground floor; u: metres along the wall
    assert.ok(Math.abs(f.surf[i * 3 + 1] - (f.pos[i * 3 + 1] + 2.75)) < 1e-6);
    assert.ok(Math.abs(Math.abs(f.surf[i * 3] - f.pos[i * 3]) - Math.abs(f.surf[3 * 0] - f.pos[0])) < 1e-6);
  }
  const fl2 = floorTriangles(fl);
  assert.ok(fl2.pos.length > 0);
  for (let i = 0; i < fl2.pos.length / 3; i++) {
    assert.equal(fl2.surf[i * 3], fl2.pos[i * 3]);
    assert.equal(fl2.surf[i * 3 + 1], fl2.pos[i * 3 + 2]);
    assert.equal(fl2.surf[i * 3 + 2], SURFACE_CODE.herringbone);
  }
  b.settings.roof = { type: "gable", pitch: 40, overhang: 0.3, material: "tile" };
  const r = roofTriangles(buildRoof(b)[0].solid.geometry());
  assert.ok(r.pos.length > 0);
  // along a slope the pattern's v grows as far as the surface does: rise / sin(pitch) between eave and ridge
  for (let t = 0; t < r.pos.length / 9; t++)
    for (const [i, j] of [[0, 1], [1, 2]]) {
      const dy = r.pos[t * 9 + j * 3 + 1] - r.pos[t * 9 + i * 3 + 1];
      const dv = r.surf[t * 9 + j * 3 + 1] - r.surf[t * 9 + i * 3 + 1];
      assert.ok(Math.abs(dv - dy / Math.sin((40 * Math.PI) / 180)) < 1e-3, `${dv} vs ${dy}`);
    }
});
