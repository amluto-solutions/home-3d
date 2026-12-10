// The wardrobe and shelf kit (#602): the bay split, the fit to a wall or an alcove, door counts and contacts, the
// outline and the pieces within the kit limits, the return round a corner, a sloping top, and the fitter's rules.

import { test } from "node:test";
import assert from "node:assert/strict";
import "../all.ts";
import { getKit, type KitContext } from "../kit.ts";
import { kitContext, kitItem, pieceBase, pieceId } from "../kit-items.ts";
import { buildWardrobe } from "./build.ts";
import { readRow, rowText, rowWidth, type Bay } from "./bays.ts";
import { readWardrobeParams, typeDefaults, TYPES, wardrobeChanged, wardrobeDefaults, type WardrobeParams } from "./params.ts";
import { placeBays, topAt } from "./plan.ts";
import type { Floor, Opening, Room } from "../../model.ts";

const opening = (id: string, edge: number, offset: number, width: number, type: "window" | "door", sill: number, height: number): Opening =>
  ({ id, room_id: "bed", edge, offset, width, type, sill, height, hinge: "left", leaves: 1, swing: "in" }) as Opening;

/**
 * A 4.0 × 3.5 m bedroom with a chimney breast 400 mm deep in its back wall (z = 0) between x = 1.0 and 2.0: an alcove
 * 1.0 m wide at its left, a 2.0 m wall at its right. A window in the right wall, the door in the front wall.
 */
function bedroomFloor(): Floor {
  const points = [[0, 0], [1, 0], [1, 0.4], [2, 0.4], [2, 0], [4, 0], [4, 3.5], [0, 3.5]];
  const room = { id: "bed", name: "Bedroom", area_id: null, points, floor_material: "carpet" } as unknown as Room;
  return {
    id: "f",
    name: "First",
    elevation: 2.7,
    height: 2.4,
    cut_height: 1.2,
    rooms: [room],
    openings: [opening("w1", 5, 1.2, 1.2, "window", 0.9, 1.2), opening("d1", 6, 3.1, 0.8, "door", 0, 2.0)],
    furniture: [],
    placements: [],
    background: null,
    outdoor: [],
    ha_floor: null,
  };
}

const ctxFor = (floor = bedroomFloor()): KitContext => kitContext({ floors: [floor], settings: { wall_interior: 0.12 } as never }, "f");
const params = (ctx: KitContext, patch: Partial<WardrobeParams> = {}): WardrobeParams => ({ ...wardrobeDefaults(ctx), ...patch });
const ofType = (ctx: KitContext, type: WardrobeParams["type"], patch: Partial<WardrobeParams> = {}) => params(ctx, { ...typeDefaults(type), type, ...patch });

test("the bay split: bays of 400 to 900 mm that fill the run exactly, behind sliding panels in step with them", () => {
  const ctx: KitContext = { floorToFloor: 2.65, ceiling: 2.4 };
  for (const width of [0.6, 0.9, 1.25, 1.8, 2.4, 3.0, 3.6]) {
    for (const doors of ["hinged", "sliding"] as const) {
      const b = buildWardrobe(ofType(ctx, "freestanding", { width, doors, cornice: false }), ctx);
      const run = b.plan.runs[0];
      const bays = b.plan.rows.m!.bays;
      assert.equal(rowWidth(bays), Math.round((run.x1 - run.x0) * 1000), `${width} ${doors}: fills the run`);
      for (const bay of bays) {
        assert.notEqual(bay.type, "filler", `${width} ${doors}: no filler in a proposal`);
        assert.ok(bay.w >= 300 && bay.w <= 900, `${width} ${doors}: bay ${bay.w} mm`);
      }
      if (doors === "sliding" && run.x1 - run.x0 >= 0.6) {
        const panels = b.summary!.find((h) => h.key === "panels");
        assert.ok(panels, `${width}: sliding panels counted`);
        assert.equal(bays.length % Number(panels.vars!.n), 0, `${width}: a bay or two behind each panel`);
      }
    }
  }
});

test("each type proposes what it holds: hanging in a wardrobe, shelves in shelving, a cupboard in an alcove, a TV space", () => {
  const ctx = ctxFor();
  const types = (t: WardrobeParams["type"]) => buildWardrobe(ofType(ctx, t), ctx).plan.rows.m!.bays.map((b) => b.type);
  assert.ok(types("fitted").includes("hang"));
  assert.ok(types("fitted").includes("drawers"));
  assert.ok(types("shelving").every((t) => t === "shelves"));
  assert.ok(types("alcove").every((t) => t === "cupboard"));
  assert.ok(types("tv").includes("tv"));
  const side = buildWardrobe(ofType(ctx, "sideboard"), ctx).plan.rows.m!.bays;
  assert.ok(side.some((b) => b.type === "drawers" && b.door === "none"), "a sideboard's drawers are its fronts");
});

test("fit to a wall: the longest wall clear of doors and windows, scribed to the walls at both ends", () => {
  const ctx = ctxFor();
  const b = buildWardrobe(ofType(ctx, "fitted"), ctx);
  const run = b.plan.runs[0];
  // the front wall (3.1 m to the door) and the 2.0 m wall: the left wall (edge 7, 3.5 m) is the longest clear one
  assert.equal(b.plan.room.walls[b.plan.wall].length.toFixed(2), "3.50");
  assert.equal(run.start, "wall");
  assert.equal(run.end, "wall");
  assert.ok(Math.abs(run.x0 - 0.03) < 1e-9 && Math.abs(run.length - run.x1 - 0.03) < 1e-9, "30 mm fillers at both walls");
  assert.ok(b.plan.toCeiling, "up to the ceiling");
  assert.ok((b.hints ?? []).some((h) => h.key === "ceiling" && h.level === "ok"));
  // a narrower freestanding one stands where it is told, with end panels
  const f = buildWardrobe(ofType(ctx, "freestanding", { width: 1.0, align: "left" }), ctx);
  assert.equal(f.plan.runs[0].length, 1.0);
  assert.equal(f.plan.runs[0].start, "free");
  assert.ok(Math.abs(f.plan.runs[0].x0 - 0.018) < 1e-9, "an end panel");
  // too wide for the wall: made to fit, and said so
  const wide = buildWardrobe(ofType(ctx, "freestanding", { width: 5.5 }), ctx);
  assert.ok((wide.hints ?? []).some((h) => h.key === "too_wide" && h.level === "warn"));
});

test("fit to an alcove: an alcove unit goes in the alcove beside the chimney breast, and says how it sits", () => {
  const ctx = ctxFor();
  const b = buildWardrobe(ofType(ctx, "alcove"), ctx);
  const wall = b.plan.room.walls[b.plan.wall];
  assert.equal(wall.length.toFixed(2), "1.00", "the 1.0 m alcove");
  assert.equal(b.plan.alcove?.toFixed(2), "0.40");
  const run = b.plan.runs[0];
  assert.equal(run.length.toFixed(2), "1.00");
  assert.equal(rowWidth(b.plan.rows.m!.bays), 960, "1000 mm less two 20 mm scribes");
  // 350 carcass and an 18 mm door in a 400 mm alcove: flush; a 580 one stands proud
  assert.ok((b.hints ?? []).some((h) => h.key === "alcove_flush"));
  const deep = buildWardrobe(ofType(ctx, "alcove", { depthPreset: "580" }), ctx);
  assert.ok((deep.hints ?? []).some((h) => h.key === "alcove_proud" && Number(h.vars?.mm) === 198));
  // its open shelves above the cupboard are set back to 300 mm, and the doors cover the cupboard only
  const live = buildWardrobe(ofType(ctx, "alcove", { contacts: true, lights: "none" }), ctx);
  const piece = live.pieces![0];
  const tops = piece.parts.filter((x) => x.bind?.kind === "open").map((x) => (x.y + x.h) * piece.size[2]);
  assert.ok(tops.length && Math.max(...tops) < 0.9, "doors up to the cupboard's top");
});

test("door counts: one leaf up to 600 mm, two above; a contact per door, neighbours sharing when there are more than 7", () => {
  const ctx: KitContext = { floorToFloor: 2.65, ceiling: 2.4 };
  const p = ofType(ctx, "freestanding", { width: 1.5, contacts: true, lights: "none", m: rowText([{ type: "hang", w: 900 }, { type: "shelves", w: 528 }]) });
  const b = buildWardrobe(readWardrobeParams(p as never, ctx), ctx);
  assert.equal(b.summary!.find((h) => h.key === "doors")?.vars?.n, 3);
  const piece = b.pieces![0];
  const slots = piece.item?.slots ?? [];
  assert.deepEqual(slots.map((s) => s.id), ["door1", "door2"]);
  assert.ok(slots.every((s) => s.kind === "contact"));
  // each leaf moves on its own: the 900 mm bay's two leaves hinge left and right on one contact
  const leaves = new Set(piece.parts.filter((x) => x.bind?.slot === "door1").map((x) => `${x.bind!.hinge}|${x.bind!.piece}`));
  assert.equal(leaves.size, 2);
  // eight bays of doors on a 3.5 m wall: 8 slots at most, the lights' one of them
  const many = Array.from({ length: 8 }, () => ({ type: "shelves", w: 430 }) as Bay);
  const big = buildWardrobe(readWardrobeParams(ofType(ctx, "fitted", { contacts: true, lights: "all", m: rowText(many) }) as never, ctx), ctx);
  assert.equal(big.plan.rows.m!.bays.filter((b) => b.type === "shelves").length, 8);
  assert.equal(big.pieces![0].item!.slots!.length, 8);
  assert.ok((big.hints ?? []).some((h) => h.key === "doors_shared" && h.vars?.n === 8 && h.vars?.slots === 7));
  // sliding doors: a contact per panel, sliding sideways
  const s = buildWardrobe(ofType(ctx, "freestanding", { width: 2.4, doors: "sliding", contacts: true, lights: "none", cornice: false }), ctx);
  const sp = s.pieces![0];
  assert.equal(sp.item!.slots!.length, 3);
  assert.ok(sp.parts.filter((x) => x.bind).every((x) => x.bind!.kind === "slide" && (x.bind!.to === "left" || x.bind!.to === "right")));
});

test("every type and door within the kit limits: valid parts inside the box, slots bound, placed inside the room", () => {
  const kit = getKit("wardrobe")!;
  const ctx = ctxFor();
  for (const type of TYPES) {
    for (const doors of ["hinged", "sliding", "none"] as const) {
      for (const corner of ["none", "left", "right"] as const) {
        const p = readWardrobeParams({ ...ofType(ctx, type), doors, corner, lights: "all", contacts: true }, ctx);
        const b = kit.generate(p as never, ctx);
        assert.ok(b.pieces?.length, `${type} ${doors} ${corner}: pieces`);
        for (const piece of b.pieces!) {
          const what = `${type} ${doors} ${corner} ${piece.key}`;
          assert.ok(piece.parts.length > 10 && piece.parts.length <= 400, `${what}: ${piece.parts.length} parts`);
          assert.equal(piece.clipped, undefined, `${what}: nothing clipped`);
          assert.ok(piece.symbol.length > 0 && piece.symbol.length <= 160, `${what}: an outline`);
          const slots = piece.item?.slots ?? [];
          assert.ok(slots.length <= 8, `${what}: slots`);
          for (const s of slots) assert.ok(piece.parts.some((x) => x.bind?.slot === s.id), `${what}: slot ${s.id} has a part`);
          for (const x of piece.parts) {
            assert.ok(Math.abs(x.x) <= 0.5001 && Math.abs(x.z) <= 0.5001 && x.y >= -0.0001 && x.y + x.h <= 1.0001, `${what}: part inside`);
            if (x.bind) assert.ok(slots.some((s) => s.id === x.bind!.slot), `${what}: bound to a slot`);
          }
          const { x, z } = piece.place!;
          assert.ok(x > 0 && x < 4 && z > 0 && z < 3.5, `${what}: inside the room (${x}, ${z})`);
          assert.ok(piece.size[2] <= 2.4 + 1e-6, `${what}: under the ceiling`);
          const item = kitItem(kit, { ...p, piece: piece.key } as never, piece, { id: pieceId("wardrobe", piece.key), name: "Wardrobe" });
          assert.ok(JSON.stringify(item.kit!.params).length <= 4000);
          assert.equal(pieceBase(item), "wardrobe");
        }
      }
    }
  }
});

test("the outline: the piece's size is the unit's width and depth, facing into the room", () => {
  const ctx = ctxFor();
  for (const doors of ["hinged", "sliding"] as const) {
    const b = buildWardrobe(ofType(ctx, "fitted", { doors }), ctx);
    const run = b.plan.runs[0];
    const piece = b.pieces![0];
    assert.ok(Math.abs(piece.size[0] - run.length) < 0.001, `${doors}: width`);
    // the depth to the door faces, and the handles on them
    assert.ok(piece.size[1] >= run.front - 0.001 && piece.size[1] <= run.front + 0.03, `${doors}: depth ${piece.size[1]} vs ${run.front}`);
    // the symbol's outline is the whole box
    assert.ok(piece.symbol.some((s) => s.shape === "rect" && s.w === 1 && s.d > 0.95));
    // its middle is the run's depth in front of the wall
    const wall = b.plan.room.walls[run.wall];
    const back = (piece.place!.x - wall.p0[0]) * wall.n[0] + (piece.place!.z - wall.p0[1]) * wall.n[1];
    assert.ok(Math.abs(back - piece.size[1] / 2) < 0.002, `${doors}: stands against its wall`);
  }
});

/** A plain room w × d, no doors or windows. */
function plainFloor(w: number, d: number): Floor {
  const floor = bedroomFloor();
  floor.rooms[0].points = [[0, 0], [w, 0], [w, d], [0, d]];
  floor.openings = [];
  return floor;
}

test("a return round the corner: along the next wall, from the run's front, with a blind corner behind it", () => {
  const ctx = ctxFor(plainFloor(3.6, 3.0));
  const b = buildWardrobe(ofType(ctx, "fitted", { corner: "right", wall: 0, returnLength: 1.2 }), ctx);
  assert.equal(b.plan.runs.length, 2);
  const [main, ret] = b.plan.runs;
  assert.equal(main.end, "blind");
  assert.ok(Math.abs(main.length - main.x1 - (ret.front + 0.05)) < 1e-9, "the blind corner is the return's depth and a gap");
  assert.equal(ret.end === "butt" || ret.start === "butt", true);
  // the return starts at the main run's front
  const corner = [main.origin[0] + main.ex[0] * main.length, main.origin[1] + main.ex[1] * main.length];
  const retEnd = ret.start === "butt" ? ret.origin : [ret.origin[0] + ret.ex[0] * ret.length, ret.origin[1] + ret.ex[1] * ret.length];
  assert.ok(Math.abs(Math.hypot(retEnd[0] - corner[0], retEnd[1] - corner[1]) - main.front) < 0.002);
  assert.ok(Math.abs(ret.length - 1.2) < 1e-9);
  assert.deepEqual(b.pieces!.map((x) => x.key), ["main", "return"]);
  // a unit that does not reach the corner cannot turn it
  const far = buildWardrobe(ofType(ctx, "freestanding", { width: 1.0, align: "left", corner: "right" }), ctx);
  assert.equal(far.plan.runs.length, 1);
  assert.ok((far.hints ?? []).some((h) => h.key === "corner_far"));
});

test("under the stairs: the top slopes, low bays get shelves, sliding doors become hinged ones", () => {
  const ctx = ctxFor();
  const p = ofType(ctx, "understairs", { slope: "right", lowHeight: 0.6, doors: "sliding" });
  const b = buildWardrobe(p, ctx);
  const run = b.plan.runs[0];
  assert.ok(topAt(b.plan, p, run, 0) > 2.3 && Math.abs(topAt(b.plan, p, run, run.length) - 0.6) < 1e-9);
  const bays = placeBays(b.plan.rows.m!.bays, run.x0);
  const last = bays[bays.length - 1];
  assert.equal(last.type, "shelves", "the low end holds shelves");
  assert.ok((b.hints ?? []).some((h) => h.key === "slope_sliding"));
  assert.ok(b.pieces![0].parts.some((x) => x.shape === "poly"), "slanted tops and doors");
  // the piece's height is the high end
  assert.ok(Math.abs(b.pieces![0].size[2] - topAt(b.plan, p, run, 0)) < 0.01);
});

test("the fitter's rules: door swing, leaf width, hanging depth, sliding depth, shelf span", () => {
  // a 1.8 m deep room: 1.2 m in front of a 600 mm wardrobe, room enough for its doors
  const ctx = ctxFor(plainFloor(3, 1.8));
  const keys = (patch: Partial<WardrobeParams>, c = ctx) => (buildWardrobe(ofType(c, "fitted", { wall: 0, ...patch }), c).hints ?? []).map((h) => `${h.level}:${h.key}`);
  assert.ok(keys({}).includes("ok:swing"));
  // a box room 900 mm deep: 300 mm in front of the doors
  assert.ok(keys({}, ctxFor(plainFloor(3, 0.9))).includes("warn:swing_tight"));
  assert.ok(keys({ m: rowText([{ type: "hang", w: 940, leaves: 1 }]) }).includes("warn:leaf_wide"));
  assert.ok(keys({ depthPreset: "350" }).includes("warn:hang_depth"));
  assert.ok(keys({ doors: "sliding", depthPreset: "350" }).includes("warn:slide_shallow"));
  assert.ok(keys({ doors: "sliding" }).includes("ok:slide_depth"));
  assert.ok(keys({ m: rowText([{ type: "shelves", w: 1100 }]) }).includes("warn:shelf_span"));
});

test("rows as text, and a change of type or fit lays the bays out again", () => {
  const bays: Bay[] = [{ type: "hang", w: 900, door: "mirror", leaves: 2, colour: "#aabbcc" }, { type: "drawers", w: 500, n: 4 }, { type: "filler", w: 37 }];
  assert.deepEqual(readRow(rowText(bays)), bays);
  assert.deepEqual(readRow("hang:5000,nope:600,shelves:600:99:wood"), [{ type: "shelves", w: 600 }]);
  const ctx = ctxFor();
  const p = { ...wardrobeDefaults(ctx), m: "hang:900" } as never;
  const t = wardrobeChanged(p, "type");
  assert.equal(t.m, "");
  assert.equal(wardrobeChanged({ ...(p as object), type: "shelving" } as never, "type").doors, "none", "shelving has no doors");
  assert.equal(wardrobeChanged(p, "frontColour").m, "hang:900", "a colour keeps the bays");
  // the longest rows stay well inside the item's 4000 characters
  const row = rowText(Array.from({ length: 12 }, () => ({ type: "shoes", w: 1200, n: 6, door: "mirror", leaves: 2, colour: "#123456" }) as Bay));
  assert.ok(JSON.stringify(readWardrobeParams({ ...wardrobeDefaults(ctx), m: row, r: row }, ctx)).length < 4000);
});
