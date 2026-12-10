// The bathroom kit (#614): a proposal per room shape, the clearances it keeps, rows that fit their walls, corners,
// tiles, stored rows, and the pieces within the kit limits.

import { test } from "node:test";
import assert from "node:assert/strict";
import "../all.ts";
import { getKit, type KitContext } from "../kit.ts";
import { kitContext, kitItem, pieceBase, pieceId } from "../kit-items.ts";
import type { Floor, Opening, Room, Vec2 } from "../../model.ts";
import { buildBathroom } from "./build.ts";
import { depthOf, fitType, readRow, rowText, rowWidth } from "./fittings.ts";
import { bathroomDefaults, readBathroomParams, setWallTiles, wallTiles, type BathroomParams } from "./params.ts";
import { allPlaced, fitStretch, placed } from "./plan.ts";
import { footprint, ring, overlap } from "./space.ts";
import { tileRects, tilingOf } from "./tiles.ts";
import { elevation } from "./workspace.ts";

const op = (id: string, edge: number, offset: number, width: number, type: "window" | "door", sill: number, height: number, swing: "in" | "out" = "in"): Opening =>
  ({ id, room_id: "b", edge, offset, width, type, sill, height, hinge: "left", leaves: 1, swing }) as Opening;

function floorWith(name: string, points: Vec2[], openings: Opening[]): Floor {
  const room = { id: "b", name, area_id: null, points, floor_material: "tiles" } as unknown as Room;
  return { id: "f", name: "First", elevation: 2.7, height: 2.4, cut_height: 1.2, rooms: [room], openings, furniture: [], placements: [], background: null, outdoor: [], ha_floor: null } as unknown as Floor;
}

const rect = (w: number, d: number): Vec2[] => [[0, 0], [w, 0], [w, d], [0, d]];

/** The rooms the tests fit: a family bathroom, an en-suite, a cloakroom (door opening out) and an L-shaped bathroom. */
const ROOMS: Record<string, Floor> = {
  family: floorWith("Bathroom", rect(2.7, 2.2), [op("w", 0, 1.35, 0.9, "window", 1.1, 0.9), op("d", 2, 2.2, 0.76, "door", 0, 2.0)]),
  ensuite: floorWith("En-suite", rect(2.1, 1.7), [op("w", 1, 0.85, 0.6, "window", 1.2, 0.8), op("d", 2, 1.6, 0.7, "door", 0, 2.0)]),
  cloak: floorWith("Cloakroom", rect(1.8, 1.1), [op("d", 3, 0.55, 0.7, "door", 0, 2.0, "out")]),
  lshape: floorWith("Bathroom", [[0, 0], [3.2, 0], [3.2, 1.8], [1.8, 1.8], [1.8, 2.8], [0, 2.8]], [op("w", 0, 1.6, 1.0, "window", 1.0, 1.0), op("d", 4, 0.5, 0.76, "door", 0, 2.0)]),
};

const ctxOf = (floor: Floor): KitContext => kitContext({ floors: [floor], settings: { wall_interior: 0.12 } as never }, "f");
const params = (ctx: KitContext, patch: Partial<BathroomParams> = {}): BathroomParams => ({ ...bathroomDefaults(ctx), ...patch }) as BathroomParams;
const warns = (b: { hints?: { level: string; key: string }[] }) => (b.hints ?? []).filter((h) => h.level === "warn").map((h) => h.key);
const kinds = (b: ReturnType<typeof buildBathroom>) => allPlaced(b.plan, "floor").map((f) => fitType(f.type)?.kind);

test("the proposal per room: a bath, a shower or neither by its name and size, with a WC and a basin", () => {
  const want = { family: "bath", ensuite: "shower", cloak: "none", lshape: "both" } as const;
  for (const [name, floor] of Object.entries(ROOMS)) {
    const ctx = ctxOf(floor);
    const b = buildBathroom(params(ctx), ctx);
    assert.equal(b.plan.wash, want[name as keyof typeof want], `${name}: wash`);
    const k = kinds(b);
    assert.ok(k.includes("wc"), `${name}: a WC`);
    assert.ok(k.includes("basin"), `${name}: a basin`);
    assert.equal(k.includes("bath"), want[name as keyof typeof want] === "bath" || want[name as keyof typeof want] === "both", `${name}: bath`);
    assert.equal(k.includes("shower"), want[name as keyof typeof want] === "shower" || want[name as keyof typeof want] === "both", `${name}: shower`);
  }
});

test("clearances: 700 mm in front of the WC and basin, 1100 × 700 beside the bath, the door swing clear", () => {
  for (const [name, floor] of Object.entries(ROOMS)) {
    const ctx = ctxOf(floor);
    // a bath and a shower both only where there is space for both (the L-shaped room proposes both itself)
    // (and a WC-and-vanity unit, about a metre wide, only where it fits with its spaces: the en-suite's is below)
    const big = name === "lshape" || name === "family";
    const both = name === "lshape" ? [{ wash: "both" as const }] : [];
    for (const patch of [{}, ...both, ...(big ? [{ basin: "combo" as const }] : []), { wc: "hung" as const, basin: "ped" as const }]) {
      const b = buildBathroom(params(ctx, patch), ctx);
      const w = warns(b);
      for (const k of ["wc_tight", "basin_tight", "bath_tight", "shower_tight", "door_blocked", "wc_side_tight", "wall_window", "too_long", "corner_needed"]) assert.ok(!w.includes(k), `${name} ${JSON.stringify(patch)}: ${k} (${w})`);
      const ok = (b.hints ?? []).filter((h) => h.level === "ok").map((h) => h.key);
      assert.ok(ok.includes("wc_space") && ok.includes("basin_space"), `${name}: the spaces are checked`);
      if (b.plan.room.swings.length) assert.ok(ok.includes("door_clear"), `${name}: door clear`);
      // no two fittings overlap
      const rings = allPlaced(b.plan, "floor").map((f) => ring(b.plan.room.walls[f.wall], footprint(f, f)));
      rings.forEach((r, i) => rings.slice(i + 1).forEach((q) => assert.ok(!overlap(r, q), `${name}: fittings overlap`)));
    }
  }
  // too much for the room (a WC-and-vanity unit and a walk-in shower in a 2.1 × 1.7 m en-suite): still placed, and the
  // rules say which space is short
  const ctx = ctxOf(ROOMS.ensuite);
  const tight = buildBathroom(params(ctx, { basin: "combo" }), ctx);
  assert.ok(kinds(tight).includes("wc"));
  assert.ok(warns(tight).some((k) => k.endsWith("_tight")), "a short space is a warning");
});

test("the rows fill their walls: every stretch exactly as long as its span, corners taken by a bath or a shower", () => {
  for (const [name, floor] of Object.entries(ROOMS)) {
    const ctx = ctxOf(floor);
    for (const bath of ["straight", "p", "free", "corner"] as const) {
      for (const shower of ["quad", "square", "rect", "walkin"] as const) {
        const b = buildBathroom(params(ctx, { wash: "both", bath, shower }), ctx);
        for (const wp of b.plan.walls) {
          for (const st of wp.stretches) {
            assert.equal(rowWidth(st.floor), Math.round((st.f1 - st.f0) * 1000), `${name} ${bath} ${shower}: floor row fills`);
            assert.equal(rowWidth(st.wall), Math.round((st.s1 - st.s0) * 1000), `${name}: wall row fills`);
          }
          // a corner a fitting of the next wall takes is as deep as that fitting
          for (const blk of [wp.block.left, wp.block.right]) if (blk) assert.ok(blk.depth >= 0.1, `${name}: corner block`);
        }
        // corner fittings stand in corners
        for (const f of allPlaced(b.plan, "floor")) if (fitType(f.type)?.corner) assert.ok(f.corner, `${name} ${f.type}: in a corner`);
      }
    }
  }
});

test("a fitting in a corner: the next wall's row starts after it and keeps its fittings where they were", () => {
  const ctx = ctxOf(ROOMS.family);
  const b = buildBathroom(params(ctx), ctx);
  const blocked = b.plan.walls.find((wp) => wp.block.left || wp.block.right);
  assert.ok(blocked, "the bath takes a corner of the next wall");
  // stored as the page writes it (over the whole stretch), the plan is the same
  const fitted = fitStretch([{ type: "space", w: 1000 }, { type: "rail", w: 500, s: 1200 }], 800, { start: 700, end: 0 }, "space");
  assert.deepEqual(fitted.row.map((f) => [f.type, f.w]), [["space", 300], ["rail", 500]]);
  assert.equal(fitted.over, 0);
  const long = fitStretch([{ type: "wc_cc", w: 380 }, { type: "basin_ped", w: 600 }], 700, { start: 0, end: 0 }, "space");
  assert.equal(rowWidth(long.row), 700);
  assert.ok(long.over > 0, "a row too long says so");
});

test("rows by hand are kept; texts read back; parameters stay within the item's limit", () => {
  const ctx = ctxOf(ROOMS.family);
  const p = params(ctx);
  const b0 = buildBathroom(p, ctx);
  const wp = b0.plan.walls.find((w) => placed(w, "floor").some((f) => f.type === "wc_btw"))!;
  const i = wp.wall.index;
  const row = readRow(p[`f${i}`] || rowText(wp.stretches.map((s) => s.floor)), "floor");
  const swapped = row.map((r) => [...r].reverse());
  const all: Record<string, string> = {};
  for (const w of b0.plan.walls) {
    all[`f${w.wall.index}`] = rowText(w.stretches.map((s) => s.floor));
    all[`w${w.wall.index}`] = rowText(w.stretches.map((s) => s.wall));
  }
  all[`f${i}`] = rowText(swapped);
  const b1 = buildBathroom(readBathroomParams({ ...p, ...all }, ctx), ctx);
  const back = b1.plan.walls[i].stretches.map((s) => s.floor.map((f) => f.type));
  assert.deepEqual(back, swapped.map((r) => r.map((f) => f.type)));
  assert.ok(b1.plan.walls.every((w) => !w.auto));
  assert.deepEqual(readRow("bath:1700:750:112233:shower,space:200,nonsense:5|wc_cc:380", "floor"), [[{ type: "bath", w: 1700, s: 750, colour: "#112233", taps: "shower" }, { type: "space", w: 200 }], [{ type: "wc_cc", w: 380 }]]);
  // long rows with their own colours stay within 3900 characters
  const one = Array.from({ length: 12 }, () => "unit:300::a1b2c3").join(",");
  const big: Record<string, string> = {};
  for (let k = 0; k < 8; k++) big[`f${k}`] = big[`w${k}`] = `${one}|${one}`;
  assert.ok(JSON.stringify(readBathroomParams({ ...p, ...big }, ctx)).length <= 3900);
});

test("tiles: full beside a shower, half beside a bath, splashback behind a basin; each wall its own", () => {
  const ctx = ctxOf(ROOMS.lshape);
  const b = buildBathroom(params(ctx), ctx);
  for (const wp of b.plan.walls) {
    const k = placed(wp, "floor").map((f) => fitType(f.type)?.kind);
    const level = tilingOf(wp);
    if (k.includes("shower")) assert.equal(level, "full");
    else if (k.includes("bath")) assert.ok(level === "half" || level === "full");
    for (const r of tileRects(b.plan, wp)) {
      assert.ok(r.x1 > r.x0 && r.y1 > r.y0 && r.y1 <= b.plan.room.ceiling + 1e-6);
      // never over a door or a window
      for (const o of wp.wall.openings) assert.ok(!(r.x0 < o.s1 - 0.01 && r.x1 > o.s0 + 0.01 && r.y0 < o.y1 - 0.01 && r.y1 > o.y0 + 0.01), "tiles round the openings");
    }
  }
  // a cloakroom's splashback starts under the basin's rim, not at the floor
  const cctx = ctxOf(ROOMS.cloak);
  const cb = buildBathroom(params(cctx), cctx);
  const basinWall = cb.plan.walls.find((w) => placed(w, "floor").some((f) => fitType(f.type)?.kind === "basin"))!;
  assert.equal(tilingOf(basinWall), "splash");
  const splash = tileRects(cb.plan, basinWall);
  assert.ok(splash.length && splash.every((r) => r.y0 >= 0.7 && r.y1 <= 1.2), JSON.stringify(splash));
  const tiles = setWallTiles(setWallTiles("", 2, "full", "#ffffff"), 0, "none", null);
  assert.equal(tiles, "none,,full:ffffff");
  assert.deepEqual(wallTiles({ tiles, tiling: "auto" }, 2), { level: "full", colour: "#ffffff", own: true });
  assert.deepEqual(wallTiles({ tiles, tiling: "half" }, 1), { level: "half", colour: null, own: false });
});

test("every piece is a valid recipe within the kit limits, its slots bound, placed in the room", () => {
  const kit = getKit("bathroom")!;
  for (const [name, floor] of Object.entries(ROOMS)) {
    const ctx = ctxOf(floor);
    for (const patch of [{}, { wash: "both" as const, bath: "p" as const, shower: "quad" as const, basin: "double" as const, mirror: "cabinet" as const, storage: true }, { bath: "free" as const, basin: "counter" as const, wc: "hung" as const }]) {
      const p = params(ctx, { ...patch, live: true, leds: true, fan: true, ufh: true, leak: true });
      const b = kit.generate(p as never, ctx);
      assert.ok(b.pieces?.length, `${name}: pieces`);
      const slotsAll = new Set<string>();
      for (const piece of b.pieces!) {
        assert.ok(piece.parts.length >= 1 && piece.parts.length <= 400, `${name} ${piece.key}: ${piece.parts.length} parts`);
        assert.equal(piece.clipped, undefined, `${name} ${piece.key}: nothing clipped`);
        const slots = piece.item?.slots ?? [];
        assert.ok(slots.length <= 8);
        for (const s of slots) {
          slotsAll.add(s.id);
          assert.ok(piece.parts.some((x) => x.bind?.slot === s.id), `${piece.key}: slot ${s.id} has a part`);
        }
        for (const x of piece.parts) {
          assert.ok(Math.abs(x.x) <= 0.5001 && Math.abs(x.z) <= 0.5001 && x.y >= -0.0001 && x.y + x.h <= 1.0001, `${name} ${piece.key}: part inside`);
          if (x.bind) assert.ok(slots.some((s) => s.id === x.bind!.slot));
        }
        assert.ok(piece.place && floor.rooms[0].points.some(() => true));
        const item = kitItem(kit, { ...p, piece: piece.key } as never, piece, { id: pieceId("bathroom", piece.key), name: "Bathroom" });
        assert.ok(JSON.stringify(item.kit!.params).length <= 4000);
        assert.equal(pieceBase(item), "bathroom");
      }
      for (const s of ["fan", "ufh", "leak"]) assert.ok(slotsAll.has(s), `${name}: ${s} linked`);
    }
  }
});

test("the elevation view: a wall's fittings, spaces and the corner of the next wall's fitting, by millimetre", () => {
  const ctx = ctxOf(ROOMS.family);
  const b = buildBathroom(params(ctx), ctx);
  const kt = (k: string) => k;
  for (const wp of b.plan.walls) {
    const e = elevation({ kt }, b.plan, wp);
    assert.equal(e.length, Math.round(wp.wall.length * 1000));
    for (const box of e.boxes) assert.ok(box.x0 >= -1 && box.x1 <= e.length + 1 && box.y1 <= e.height + 1, `wall ${wp.wall.index}: ${box.key} inside`);
    if (wp.block.left || wp.block.right) assert.ok(e.boxes.some((x) => x.key.startsWith("x:")));
  }
  // no plan room: an assumed bathroom, said so
  const none = buildBathroom(params({ floorToFloor: 2.6 }), { floorToFloor: 2.6 });
  assert.ok(none.plan.room.assumed);
  assert.ok((none.hints ?? []).some((h) => h.key === "room_assumed"));
  assert.ok(depthOf({ type: "bath_free", w: 1700 }) > 0.8);
});

test("bowls: the look's body colour for white sanitaryware, a shade of an own colour (a pale blue suite, #614)", () => {
  const kit = getKit("bathroom")!;
  const ctx = ctxOf(ROOMS.family);
  const colours = (patch: Partial<BathroomParams>) => new Set(kit.generate(params(ctx, patch) as never, ctx).pieces!.flatMap((pc) => pc.parts.map((x) => x.color)));
  const white = colours({ bath: "straight" });
  assert.ok(white.has("body"));
  const blue = colours({ bath: "straight", sanitaryColour: "#cfe2f3" });
  assert.ok(!blue.has("body"), "no body-coloured bowls in a pale blue suite");
  assert.ok(blue.has("#b2c2d1"), "bowls a shade of the pale blue");
});
