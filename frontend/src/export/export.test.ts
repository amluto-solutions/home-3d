// #634 Export: the plan sheet (its dimension maths and SVG), the PDF writer, the GLB and STL of the house.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Floor, type Furniture, type Opening, type Room } from "../model.ts";
import { generateWalls } from "../geometry/walls.ts";
import { Color } from "three";
import { buildFloorGeometry } from "../viewer/build.ts";
import { setWallTints } from "../viewer/palette.ts";
import { readGltf, readStl } from "../import/mesh.ts";
import { chainLengths, chainStops, chooseScale, facades, floorBox, paperSize, planSheet, rectSides, type PlanSheetOptions } from "./plan-sheet.ts";
import { sheetsToSvg } from "./svg.ts";
import { pdfString, sheetsToPdf } from "./pdf.ts";
import { arcCurves, textWidth } from "./sheet.ts";
import { houseParts, triangleCount, type ViewerParts } from "./house-mesh.ts";
import { writeGlb } from "./glb.ts";
import { writeStl } from "./stl.ts";
import { pictureSize } from "./png.ts";
import { fileStem } from "./files.ts";
import { lateEnglish } from "../i18n-late.ts";
import { readFileSync } from "node:fs";

const rect = (id: string, name: string, x0: number, z0: number, x1: number, z1: number): Room => ({ id, name, area_id: null, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], floor_material: "wood" });
const opening = (id: string, type: "door" | "window", room_id: string, edge: number, offset: number, width: number): Opening =>
  ({ id, room_id, edge, offset, width, type, sill: type === "door" ? 0 : 0.9, height: type === "door" ? 2.05 : 1.3, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null }) as Opening;
const sofa: Furniture = { id: "sofa", type: "sofa", x: 2, z: 2, rotation: 0, w: 2, d: 0.9, h: 0.8, variant: null } as Furniture;

/** Two rooms side by side (4 × 3 m and 3 × 3 m) along one facade; a door and a window in the front wall. */
function home(): Building {
  const b = emptyBuilding();
  const f: Floor = {
    ...newFloor("g", "Ground floor", 0),
    rooms: [rect("liv", "Living", 0, 0, 4, 3), rect("kit", "Kitchen", 4, 0, 7, 3)],
    openings: [opening("d1", "door", "liv", 0, 1, 0.9), opening("w1", "window", "liv", 0, 3, 1.2), opening("w2", "window", "kit", 2, 1.5, 1)],
    furniture: [sofa],
  };
  b.floors = [f];
  return b;
}

const OPT: PlanSheetOptions = { paper: "a4", orientation: "landscape", scale: "auto", furniture: true, home: "Holly Cottage", date: "10 December 2026", unit: "metric", num: (v, d) => v.toFixed(d), scaleText: (s, p) => `Scale ${s} on ${p}`, unitsText: "Dimensions in metres" };
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("the outer faces of a facade two rooms share are one run, corner to corner", () => {
  const b = home();
  const walls = generateWalls(b.floors[0].rooms, { exterior: b.settings.wall_exterior, interior: b.settings.wall_interior }).walls;
  const runs = facades(walls);
  // a rectangle of two rooms: four outer faces
  assert.equal(runs.length, 4);
  const out = walls.find((w) => w.exterior)!.right;
  const lengths = runs.map((r) => r.s1 - r.s0).sort((x, y) => x - y);
  near(lengths[0], 3 + 2 * out, 1e-6);
  near(lengths[1], 3 + 2 * out, 1e-6);
  near(lengths[2], 7 + 2 * out, 1e-6);
  near(lengths[3], 7 + 2 * out, 1e-6);
});

test("a dimension chain stops at both sides of every opening and adds up to the whole wall", () => {
  const b = home();
  const floor = b.floors[0];
  const walls = generateWalls(floor.rooms, { exterior: b.settings.wall_exterior, interior: b.settings.wall_interior }).walls;
  const out = walls.find((w) => w.exterior)!.right;
  // the front (z = 0): the door (0.55-1.45 m) and the window (2.4-3.6 m) of the living room
  const front = facades(walls).find((f) => Math.abs(f.o[1] + out) < 1e-6 && Math.abs(f.u[1]) < 1e-9)!;
  assert.ok(front, "front facade");
  const ops = [
    { ends: [[0.55, 0], [1.45, 0]] as [[number, number], [number, number]], mid: [1, -0.1] as [number, number] },
    { ends: [[2.4, 0], [3.6, 0]] as [[number, number], [number, number]], mid: [3, -0.1] as [number, number] },
    // the kitchen's back window is in another facade: not on this chain
    { ends: [[5, 3], [6, 3]] as [[number, number], [number, number]], mid: [5.5, 3.1] as [number, number] },
  ];
  const stops = chainStops(front, ops);
  const pieces = chainLengths(stops);
  assert.equal(pieces.length, 5);
  near(pieces.reduce((s, x) => s + x, 0), 7 + 2 * out);
  // whichever way the face runs, the openings are 0.9 and 1.2 m wide and 0.95 m apart
  const sorted = [...pieces].sort((x, y) => x - y);
  assert.ok(pieces.some((p) => Math.abs(p - 0.9) < 1e-6));
  assert.ok(pieces.some((p) => Math.abs(p - 1.2) < 1e-6));
  assert.ok(pieces.some((p) => Math.abs(p - 0.95) < 1e-6));
  near(sorted[sorted.length - 1], 3.4 + out);
});

test("the scale: the largest drawing that fits the paper, and a warning when a chosen one does not", () => {
  const a4 = paperSize("a4", "landscape");
  assert.deepEqual(a4, { w: 297, h: 210 });
  assert.deepEqual(paperSize("a3", "portrait"), { w: 297, h: 420 });
  assert.deepEqual(chooseScale({ x0: 0, z0: 0, x1: 7.5, z1: 3.5 }, "auto", a4), { scale: 50, fits: true });
  assert.deepEqual(chooseScale({ x0: 0, z0: 0, x1: 14, z1: 9 }, "auto", a4), { scale: 100, fits: true });
  assert.deepEqual(chooseScale({ x0: 0, z0: 0, x1: 14, z1: 9 }, 50, a4), { scale: 50, fits: false });
  assert.equal(chooseScale({ x0: 0, z0: 0, x1: 14, z1: 9 }, 50, paperSize("a3", "landscape")).fits, true);
  assert.equal(chooseScale({ x0: 0, z0: 0, x1: 14, z1: 11 }, 50, paperSize("a3", "landscape")).fits, false);
  assert.equal(chooseScale(null, "auto", a4).scale, 100);
});

test("room sizes are written for rectangles only", () => {
  assert.deepEqual(rectSides([[0, 0], [4, 0], [4, 3], [0, 3]]), [4, 3]);
  assert.equal(rectSides([[0, 0], [4, 0], [4, 3], [1, 3]]), null);
  assert.equal(rectSides([[0, 0], [4, 0], [4, 3]]), null);
});

test("the plan as SVG: millimetres to scale, walls, the door's swing, room names, areas, sizes and the dimension chains", () => {
  const b = home();
  const ps = planSheet(b, b.floors[0], OPT);
  assert.equal(ps.scale, 50);
  assert.equal(ps.fits, true);
  const svg = sheetsToSvg([ps.sheet]);
  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(svg, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="297mm" height="210mm" viewBox="0 0 297 210"/);
  // balanced and well formed enough for a parser: every text closes, every path is self-closing
  assert.equal((svg.match(/<text /g) ?? []).length, (svg.match(/<\/text>/g) ?? []).length);
  for (const d of svg.match(/ d="[^"]*"/g) ?? []) assert.match(d, /^ d="M[-\d.]/);
  for (const s of ["Living", "Kitchen", "12.0 m²", "9.0 m²", "4.00 × 3.00", "3.00 × 3.00", "Holly Cottage", "Ground floor", "Scale 1:50 on A4", "Dimensions in metres", ">N<"]) assert.ok(svg.includes(s), s);
  // the chain along the front: 0.90 (door), 1.20 (window) and the whole facade
  const out = generateWalls(b.floors[0].rooms, { exterior: b.settings.wall_exterior, interior: b.settings.wall_interior }).walls.find((w) => w.exterior)!.right;
  for (const s of ["0.90", "1.20", "0.95", (7 + 2 * out).toFixed(2), (3 + 2 * out).toFixed(2)]) assert.ok(svg.includes(`>${s}</text>`), s);
  // the door's swing is a curve; the walls are filled
  assert.ok(/C[-\d.]+ [-\d.]+ /.test(svg));
  assert.ok(svg.includes('fill="#2b2d31"'));
  // to scale: the 7 m facade (plus the walls) is 140 mm and more on paper at 1:50
  const box = floorBox(b.floors[0], generateWalls(b.floors[0].rooms, { exterior: 0.24, interior: 0.12 }).walls)!;
  near((box.x1 - box.x0) * (1000 / 50), (7 + 2 * out) * 20, 1e-6);
  // all floors: sheets one under the other in one file
  const two = sheetsToSvg([ps.sheet, ps.sheet]);
  assert.match(two, /height="430mm"/);
  // furniture outlines only when asked for
  const without = sheetsToSvg([planSheet(b, b.floors[0], { ...OPT, furniture: false }).sheet]);
  assert.ok((svg.match(/stroke="#7a7f88"/g) ?? []).length === 1 && !without.includes('stroke="#7a7f88"'));
});

test("feet and inches when the plan says imperial", () => {
  const b = home();
  const svg = sheetsToSvg([planSheet(b, b.floors[0], { ...OPT, unit: "imperial", unitsText: "Dimensions in feet and inches" }).sheet]);
  assert.ok(svg.includes(`>2' 11&quot;</text>`), "0.90 m door");
  assert.ok(svg.includes("ft²"));
});

test("arcs are cubic curves that stay on the circle", () => {
  const d = arcCurves(0, 0, 10, 0, Math.PI / 2);
  assert.equal(d.length, 1);
  const c = d[0] as ["C", number, number, number, number, number, number];
  near(c[5], 0, 1e-9);
  near(c[6], 10, 1e-9);
  // the curve's middle (t = 0.5) lies within 0.03 % of the radius
  const mx = (0 + 3 * c[1] + 3 * c[3] + c[5]) / 8 + 10 / 8;
  const my = (0 + 3 * c[2] + 3 * c[4] + c[6]) / 8;
  assert.ok(Math.abs(Math.hypot(mx, my) - 10) < 0.003);
  assert.equal(arcCurves(0, 0, 1, 0, -Math.PI * 2).length, 4);
});

test("Helvetica widths: 95 characters, and a text's width grows with its size", () => {
  near(textWidth("0", 10), 5.56);
  near(textWidth("Living", 3, true), (611 + 278 + 556 + 278 + 611 + 611) * 0.003);
  assert.ok(textWidth("WWW", 2) > textWidth("iii", 2));
});

test("the PDF: a header, one page per sheet, objects where the cross-reference says, Helvetica text", () => {
  const b = home();
  const sheet = planSheet(b, b.floors[0], OPT).sheet;
  const bytes = sheetsToPdf([sheet, sheet], new Date(Date.UTC(2026, 11, 10, 9, 30, 0)));
  const text = Array.from(bytes, (c) => String.fromCharCode(c)).join("");
  assert.ok(text.startsWith("%PDF-1.4\n%"));
  assert.ok(text.endsWith("%%EOF\n"));
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)![1]);
  assert.equal(text.slice(start, start + 4), "xref");
  const [, first, count] = /xref\n(\d+) (\d+)\n/.exec(text.slice(start))!;
  assert.equal(first, "0");
  const rows = text.slice(start).split("\n").slice(2, 2 + Number(count));
  rows.slice(1).forEach((row, i) => {
    const at = Number(row.slice(0, 10));
    assert.equal(text.slice(at, at + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`);
  });
  assert.match(text, /\/Type \/Pages \/Kids \[\d+ 0 R \d+ 0 R\] \/Count 2/);
  assert.equal((text.match(/\/Type \/Page /g) ?? []).length, 2);
  assert.match(text, /\/MediaBox \[0 0 841\.89 595\.276\]/);
  assert.ok(text.includes("/BaseFont /Helvetica-Bold"));
  assert.ok(text.includes("(Living) Tj"));
  assert.ok(text.includes("(12.0 m\\262) Tj"));
  assert.ok(text.includes("/CreationDate (D:20261210093000Z)"));
  // each content stream is as long as its /Length says
  for (const m of text.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
    const from = m.index! + m[0].length;
    assert.equal(text.slice(from + Number(m[1]), from + Number(m[1]) + 10), "\nendstream");
  }
});

test("PDF strings: brackets escaped, Latin letters and a few signs in WinAnsi, the rest a question mark", () => {
  assert.equal(pdfString("a(b)\\"), "(a\\(b\\)\\\\)");
  assert.equal(pdfString("4 × 3 m²"), "(4 \\327 3 m\\262)");
  assert.equal(pdfString("Küche – 1"), "(K\\374che \\226 1)");
  assert.equal(pdfString("厨房"), "(??)");
});

/** The 3D view's parts for a floor, built as the view builds them. */
function viewerOf(b: Building): ViewerParts {
  return {
    floors: b.floors.map((floor) => {
      const geo = buildFloorGeometry(floor, b.settings.wall_exterior, b.settings.wall_interior);
      return { floor, geo };
    }),
    roofGeos: [],
  };
}

test("the house as GLB: a valid glTF 2.0 binary that reads back with every triangle", () => {
  const b = home();
  b.floors[0].elevation = 0.5;
  const parts = houseParts(viewerOf(b), { floors: null, furniture: true, roof: true, roofName: "Roof" });
  assert.deepEqual(
    parts.map((p) => p.kind),
    ["floors", "walls", "furniture"],
  );
  const glb = writeGlb(parts);
  const dv = new DataView(glb.buffer);
  assert.equal(dv.getUint32(0, true), 0x46546c67);
  assert.equal(dv.getUint32(4, true), 2);
  assert.equal(dv.getUint32(8, true), glb.length);
  const jsonLen = dv.getUint32(12, true);
  assert.equal(dv.getUint32(16, true), 0x4e4f534a);
  assert.equal(jsonLen % 4, 0);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen)));
  assert.equal(json.asset.version, "2.0");
  assert.equal(dv.getUint32(24 + jsonLen, true), 0x004e4942);
  assert.equal(dv.getUint32(20 + jsonLen, true), json.buffers[0].byteLength);
  assert.deepEqual(json.scenes[0].nodes.map((i: number) => json.nodes[i].name), ["Ground floor"]);
  for (const a of json.accessors) {
    const view = json.bufferViews[a.bufferView];
    assert.equal(view.byteLength, a.count * 12);
    assert.ok(view.byteOffset + view.byteLength <= json.buffers[0].byteLength);
  }
  const pos = json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
  // the floor stands at its elevation
  assert.ok(pos.min[1] >= 0.5 - 0.25 && pos.max[1] <= 0.6);
  const tris = readGltf(glb);
  assert.equal(tris.length / 9, triangleCount(parts));
  assert.ok(triangleCount(parts) > 100);
  // without furniture: fewer triangles; the walls' cut edges and caps are never in it
  const bare = houseParts(viewerOf(b), { floors: null, furniture: false, roof: false, roofName: "Roof" });
  assert.ok(triangleCount(bare) < triangleCount(parts));
  assert.deepEqual(
    bare.map((p) => p.kind),
    ["floors", "walls"],
  );
  // one floor only: another id gives nothing
  assert.equal(houseParts(viewerOf(b), { floors: ["other"], furniture: true, roof: true, roofName: "Roof" }).length, 0);
});

test("walls keep their full height in the model: the cut view's edges and caps are left out", () => {
  const b = home();
  const geo = buildFloorGeometry(b.floors[0], 0.24, 0.12);
  const fold = geo.walls.getAttribute("fold");
  let cutParts = 0;
  for (let i = 0; i < fold.count; i += 3) {
    const f = fold.getX(i);
    if ((f >= 16 && f < 32) || (f >= 48 && f < 64)) cutParts++;
  }
  assert.ok(cutParts > 0, "the view's geometry has cut parts");
  const walls = houseParts(viewerOf(b), { floors: null, furniture: false, roof: false, roofName: "Roof" }).find((p) => p.kind === "walls")!;
  let top = 0;
  for (let i = 1; i < walls.positions.length; i += 3) top = Math.max(top, walls.positions[i]);
  near(top, b.floors[0].height, 1e-4);
});

test("the house as STL: 50 bytes a triangle, the glass left out, mm at the print scale, standing on z = 0", () => {
  const b = home();
  const parts = houseParts(viewerOf(b), { floors: null, furniture: false, roof: false, roofName: "Roof" });
  const glass = { group: "Ground floor", kind: "glass" as const, positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), colors: new Float32Array(9) };
  const stl = writeStl([...parts, glass], 100, "Holly Cottage");
  const n = triangleCount(parts);
  assert.equal(stl.length, 84 + n * 50);
  assert.equal(new DataView(stl.buffer).getUint32(80, true), n);
  assert.ok(!new TextDecoder().decode(stl.subarray(0, 5)).toLowerCase().startsWith("solid"));
  const v = readStl(stl);
  assert.equal(v.length, n * 9);
  const xs = v.filter((_, i) => i % 3 === 0);
  const zs = v.filter((_, i) => i % 3 === 2);
  // the slab under the floor stands on the bed; the walls rise the floor's height above the floor
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of parts) for (let i = 1; i < p.positions.length; i += 3) [lo, hi] = [Math.min(lo, p.positions[i]), Math.max(hi, p.positions[i])];
  near(hi, b.floors[0].height, 1e-4);
  near(Math.min(...zs), 0, 1e-3);
  near(Math.max(...zs), (hi - lo) * 10, 1e-3);
  // the 7 m house with its outer walls is about 75 mm long at 1:100, centred on the bed
  const out = generateWalls(b.floors[0].rooms, { exterior: 0.24, interior: 0.12 }).walls.find((w) => w.exterior)!.right;
  near(Math.max(...xs) - Math.min(...xs), (7 + 2 * out) * 10, 1e-3);
  near(Math.max(...xs) + Math.min(...xs), 0, 1e-3);
  // 1:50: twice as large
  const big = readStl(writeStl(parts, 50));
  near(Math.max(...big.filter((_, i) => i % 3 === 2)), (hi - lo) * 20, 1e-3);
});

test("the picture's size: 1, 2 or 4 times the view, never beyond what the GPU draws", () => {
  assert.deepEqual(pictureSize(800, 600, 2, 8192), { w: 1600, h: 1200, ratio: 2 });
  assert.deepEqual(pictureSize(3000, 1500, 4, 8192), { w: 8192, h: 4096, ratio: 8192 / 3000 });
});

test("file names and the dialog's texts", () => {
  assert.equal(fileStem("Holly Cottage – Ground floor"), "holly-cottage-ground-floor");
  assert.equal(fileStem("Küche"), "kuche");
  assert.equal(fileStem("厨房"), "home");
  const src = readFileSync(new URL("./export-dialog.ts", import.meta.url), "utf8") + readFileSync(new URL("../components/editor/plan-import-part.ts", import.meta.url), "utf8");
  const keys = [...src.matchAll(/t\("(export_[a-z0-9_]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 20);
  for (const k of keys) assert.ok(k in lateEnglish, k);
});

test("own wall and floor colours export as they are, without the mark the 3D view stores them with (#644)", () => {
  const b = home();
  Object.assign(b.floors[0].rooms[0], { floor_color: "#27303f", wall_color: "#c0392b" });
  setWallTints(true);
  try {
    const geo = buildFloorGeometry(b.floors[0], b.settings.wall_exterior, b.settings.wall_interior);
    const parts = houseParts({ floors: [{ floor: b.floors[0], geo }] } as unknown as ViewerParts, { floors: null, furniture: false, roof: false, roofName: "Roof" });
    const has = (kind: string, ok: (r: number, g: number, b: number) => boolean) => {
      const c = parts.find((p) => p.kind === kind)!.colors;
      for (let i = 0; i < c.length; i += 3) if (ok(c[i], c[i + 1], c[i + 2])) return true;
      return false;
    };
    const want = new Color(0x27303f);
    assert.ok(has("floors", (r, g, bl) => Math.hypot(r - want.r, g - want.g, bl - want.b) < 1e-4));
    assert.ok(has("walls", (r, g, bl) => r > 0.2 && g < r / 3 && bl < r / 3));
    for (const kind of ["floors", "walls"]) assert.ok(!has(kind, (r, g, bl) => r === 1 && g === 1 && bl === 1), `${kind}: nothing turns white`);
  } finally {
    setWallTints(false);
  }
});
