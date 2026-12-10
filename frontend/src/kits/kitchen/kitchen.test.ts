// The kitchen kit (#597): its runs in a room, the proposal's rules, rows that fill their runs, the pieces within the
// kit limits, and the shared elevation view's row editing.

import { test } from "node:test";
import assert from "node:assert/strict";
import "../all.ts";
import { getKit, type KitContext } from "../kit.ts";
import { kitContext, kitItem, pieceBase, pieceId } from "../kit-items.ts";
import { duplicateItem, insertItem, moveItem, removeItem, replaceItem, roomFor, type RowRules } from "../elevation.ts";
import { buildKitchen } from "./build.ts";
import { kitchenDefaults, readKitchenParams, type KitchenParams } from "./params.ts";
import { isTall, placeRow } from "./plan.ts";
import { rowText, rowWidth, unitType, type Unit } from "./units.ts";
import type { Floor, Opening, Room } from "../../model.ts";

const opening = (id: string, edge: number, offset: number, width: number, type: "window" | "door", sill: number, height: number): Opening =>
  ({ id, room_id: "k", edge, offset, width, type, sill, height, hinge: "left", leaves: 1, swing: "in" }) as Opening;

/** A 4.6 × 3.8 m kitchen: a window in its back wall (edge 0), a door in the wall opposite. */
function kitchenFloor(extra: Opening[] = []): Floor {
  const room = { id: "k", name: "Kitchen", area_id: null, points: [[0, 0], [4.6, 0], [4.6, 3.8], [0, 3.8]], floor_material: "tiles" } as unknown as Room;
  return {
    id: "f",
    name: "Ground",
    elevation: 0,
    height: 2.5,
    cut_height: 1.2,
    rooms: [room],
    openings: [opening("w1", 0, 1.9, 1.2, "window", 1.0, 1.1), opening("d1", 2, 3.6, 0.85, "door", 0, 2.05), ...extra],
    furniture: [],
    placements: [],
    background: null,
    outdoor: [],
    ha_floor: null,
  };
}

const ctxFor = (floor = kitchenFloor()): KitContext => kitContext({ floors: [floor], settings: { wall_interior: 0.12 } as never }, "f");

const params = (ctx: KitContext, patch: Partial<KitchenParams> = {}): KitchenParams => ({ ...kitchenDefaults(ctx), ...patch });

const flexRules: RowRules<Unit> = { isFlex: (u) => !!unitType(u.type)?.flex, flex: (w) => ({ type: "filler", w }) };

const LAYOUT_RUNS = { single: 1, galley: 2, l: 2, u: 3 } as const;

test("the proposal for each layout: its runs, a sink, a hob, a dishwasher, rows that fill the runs", () => {
  const ctx = ctxFor();
  for (const layout of ["single", "galley", "l", "u"] as const) {
    for (const extra of ["none", "island"] as const) {
      const b = buildKitchen(params(ctx, { layout, extra }), ctx);
      const runs = b.plan.runs;
      const want = LAYOUT_RUNS[layout] + (extra === "island" && layout !== "galley" ? 1 : 0);
      assert.equal(runs.length, want, `${layout} ${extra}: runs`);
      const all = runs.flatMap((r) => b.plan.rows[r.key]!.base);
      assert.ok(all.some((u) => u.type === "sink" || u.type === "sink15"), `${layout}: a sink`);
      assert.ok(all.some((u) => u.type === "hob" || u.type === "hob_oven"), `${layout}: a hob`);
      assert.ok(all.some((u) => u.type === "dishwasher"), `${layout}: a dishwasher`);
      for (const r of runs) {
        const rows = b.plan.rows[r.key]!;
        assert.equal(rowWidth(rows.base), Math.round((r.base1 - r.base0) * 1000), `${layout} ${r.key}: base row fills its run`);
        if (r.wall0 !== null && r.wall1 !== null) assert.equal(rowWidth(rows.wall), Math.round((r.wall1 - r.wall0) * 1000), `${layout} ${r.key}: wall row fills`);
        assert.equal(rows.over, 0);
      }
      // the warnings a proposal must not give
      const warns = (b.hints ?? []).filter((h) => h.level === "warn").map((h) => h.key);
      for (const k of ["hob_tight", "hob_window", "wall_window", "dishwasher_far", "corner_missing", "tall_middle", "no_sink", "no_hob"]) assert.ok(!warns.includes(k), `${layout} ${extra}: ${k}`);
    }
  }
});

test("the sink goes under the window, the dishwasher beside it, the wall units leave the window clear", () => {
  const ctx = ctxFor();
  for (const layout of ["single", "l", "u"] as const) {
    const b = buildKitchen(params(ctx, { layout }), ctx);
    const a = b.plan.runs.find((r) => r.key === "a")!;
    assert.equal(a.wall, 0, "the window wall is the main wall");
    const win = a.windows[0];
    const row = placeRow(b.plan.rows.a!.base, a.base0);
    const i = row.findIndex((u) => u.type === "sink" || u.type === "sink15");
    const mid = (row[i].x0 + row[i].x1) / 2;
    assert.ok(mid > win.s0 && mid < win.s1, `${layout}: sink under the window`);
    assert.ok([row[i - 1]?.type, row[i + 1]?.type].includes("dishwasher"), `${layout}: dishwasher beside the sink`);
    for (const w of placeRow(b.plan.rows.a!.wall, a.wall0!)) {
      if (w.type === "gap") continue;
      assert.ok(w.x1 <= win.s0 + 0.001 || w.x0 >= win.s1 - 0.001, `${layout}: ${w.type} clear of the window`);
    }
    assert.ok((b.hints ?? []).some((h) => h.key === "sink_window" && h.level === "ok"));
  }
});

test("corners: an L or a U has corner units where runs meet; the hob keeps 300 mm from corners and tall units", () => {
  const ctx = ctxFor();
  for (const layout of ["l", "u"] as const) {
    const b = buildKitchen(params(ctx, { layout }), ctx);
    for (const r of b.plan.runs) {
      const row = b.plan.rows[r.key]!.base;
      if (r.start === "own") assert.match(row[0].type, /^corner_/, `${layout} ${r.key}: corner at its start`);
      if (r.end === "own") assert.match(row[row.length - 1].type, /^corner_/, `${layout} ${r.key}: corner at its end`);
      // tall units stand at the ends of their runs
      row.forEach((u, i) => {
        if (!isTall(row, i) || u.type === "filler") return;
        const before = row.slice(0, i).every((o, k) => isTall(row, k) || o.type === "end_panel" || o.type === "filler");
        const after = row.slice(i + 1).every((o, k) => isTall(row, i + 1 + k) || o.type === "end_panel" || o.type === "filler");
        assert.ok(before || after, `${layout} ${r.key}: ${u.type} at an end`);
      });
    }
    const hob = (b.hints ?? []).find((h) => h.key === "hob_space");
    assert.ok(hob && Number(hob.vars?.mm) >= 300, `${layout}: hob clearance`);
    assert.ok((b.hints ?? []).some((h) => h.key === "hood" && h.level === "ok"), `${layout}: a hood over the hob`);
  }
});

test("a hand-made row is kept; a row too long for its run gives way and says so", () => {
  const ctx = ctxFor();
  const p = params(ctx, { layout: "single" });
  const b0 = buildKitchen(p, ctx);
  const row = b0.plan.rows.a!.base;
  const moved = moveItem(row, 1, 1);
  const b1 = buildKitchen(readKitchenParams({ ...p, ab: rowText(moved) }, ctx), ctx);
  assert.deepEqual(b1.plan.rows.a!.base.map((u) => u.type), moved.map((u) => u.type));
  const long = rowText([...row, { type: "base", w: 1000 }, { type: "base", w: 1000 }]);
  const b2 = buildKitchen(readKitchenParams({ ...p, ab: long }, ctx), ctx);
  assert.equal(rowWidth(b2.plan.rows.a!.base), Math.round((b2.plan.runs[0].base1 - b2.plan.runs[0].base0) * 1000));
});

test("every piece is a valid recipe within the kit limits, its slots bound, placed inside the room", () => {
  const kit = getKit("kitchen")!;
  const ctx = ctxFor();
  for (const layout of ["single", "galley", "l", "u"] as const) {
    for (const extra of ["none", "island", "peninsula"] as const) {
      const p = params(ctx, { layout, extra, live: true, leds: true, washer: true });
      const b = kit.generate(p as never, ctx);
      assert.ok(b.pieces?.length, `${layout} ${extra}: pieces`);
      for (const piece of b.pieces!) {
        assert.ok(piece.parts.length > 10 && piece.parts.length <= 400, `${layout} ${extra} ${piece.key}: ${piece.parts.length} parts`);
        assert.equal(piece.clipped, undefined, `${layout} ${extra} ${piece.key}: nothing clipped`);
        const slots = piece.item?.slots ?? [];
        assert.ok(slots.length <= 8);
        for (const s of slots) assert.ok(piece.parts.some((x) => x.bind?.slot === s.id), `${piece.key}: slot ${s.id} has a part`);
        for (const x of piece.parts) {
          assert.ok(Math.abs(x.x) <= 0.5001 && Math.abs(x.z) <= 0.5001 && x.y >= -0.0001 && x.y + x.h <= 1.0001, `${piece.key}: part inside`);
          if (x.bind) assert.ok(slots.some((s) => s.id === x.bind!.slot));
        }
        assert.ok(piece.place, `${piece.key}: placed`);
        const { x, z } = piece.place!;
        assert.ok(x > 0 && x < 4.6 && z > 0 && z < 3.8, `${layout} ${extra} ${piece.key}: inside the room (${x}, ${z})`);
        // saved as an item of its own, its parameters within the item's limit
        const item = kitItem(kit, { ...p, piece: piece.key } as never, piece, { id: pieceId("kitchen", piece.key), name: "Kitchen" });
        assert.ok(JSON.stringify(item.kit!.params).length <= 4000);
        assert.equal(pieceBase(item), "kitchen");
      }
    }
  }
});

test("long rows with their own colours stay within the item's 4000 characters", () => {
  const ctx = ctxFor();
  const row = Array.from({ length: 24 }, () => "base:300:glass:123456:jpull").join(",");
  const p = readKitchenParams({ ...kitchenDefaults(ctx), ab: row, aw: row.replace(/base/g, "wall"), bb: row, bw: row.replace(/base/g, "wall"), cb: row, cw: row.replace(/base/g, "wall"), ib: row }, ctx);
  assert.ok(JSON.stringify(p).length <= 3900);
});

test("a room from the plan: picked by its name, its main wall the window's", () => {
  const floor = kitchenFloor();
  floor.rooms.unshift({ ...floor.rooms[0], id: "big", name: "Living room", points: [[10, 0], [20, 0], [20, 8], [10, 8]] } as Room);
  const ctx = ctxFor(floor);
  const b = buildKitchen(params(ctx), ctx);
  assert.equal(b.plan.room.id, "k");
  assert.equal(b.plan.room.assumed, false);
  assert.equal(b.plan.wall, 0);
  // no floor: an assumed room, said so
  const none = buildKitchen(params({ floorToFloor: 2.6 }), { floorToFloor: 2.6 });
  assert.ok(none.plan.room.assumed);
  assert.ok((none.hints ?? []).some((h) => h.key === "room_assumed"));
});

test("the elevation's row editing: move, insert, duplicate, replace and remove keep the row's width", () => {
  const row: Unit[] = [{ type: "base", w: 600 }, { type: "filler", w: 700 }, { type: "sink", w: 600 }];
  const width = rowWidth(row);
  assert.deepEqual(moveItem(row, 0, 1).map((u) => u.type), ["filler", "base", "sink"]);
  const ins = insertItem(row, 0, { type: "drawers3", w: 500 }, flexRules)!;
  assert.equal(rowWidth(ins.row), width);
  assert.equal(ins.row[ins.index].type, "drawers3");
  assert.equal(insertItem(row, 0, { type: "base", w: 800 }, flexRules), null, "no room for 800 mm");
  const dup = duplicateItem(row, 2, flexRules)!;
  assert.equal(rowWidth(dup.row), width);
  assert.equal(dup.row.filter((u) => u.type === "sink").length, 2);
  const wider = replaceItem(row, 0, { type: "base", w: 1000 }, flexRules)!;
  assert.equal(rowWidth(wider), width);
  const narrower = replaceItem(row, 0, { type: "base", w: 400 }, flexRules)!;
  assert.equal(rowWidth(narrower), width);
  assert.equal(narrower.filter((u) => u.type === "filler").length, 1, "the left-over joins the filler");
  const gone = removeItem(row, 2, flexRules);
  assert.equal(rowWidth(gone), width);
  assert.deepEqual(gone.map((u) => u.type), ["base", "filler"]);
  assert.equal(roomFor(row, 0, flexRules), 1300);
});

test("a hob on the island gets a hood from the ceiling: its own piece over the hob, live like the wall hood", () => {
  const ctx = ctxFor();
  for (const islandHood of ["chimney", "ceiling"] as const) {
    const p = params(ctx, { layout: "l", extra: "island", islandHob: true, islandHood, live: true });
    const b = buildKitchen(p, ctx);
    const island = b.plan.runs.find((r) => r.key === "island")!;
    const row = placeRow(b.plan.rows.island!.base, island.base0);
    const hob = row.find((u) => u.type === "hob" || u.type === "hob_oven");
    assert.ok(hob, `${islandHood}: the hob is on the island`);
    const hood = b.pieces!.find((x) => x.key === "hood");
    assert.ok(hood, `${islandHood}: a hood piece`);
    // over the hob's middle, hanging to the ceiling, its lamps bound to the hood's slot
    const at = island.origin;
    const mid = [at[0] + island.ex[0] * (hob.x0 + hob.x1) / 2 + island.n[0] * (island.back + 0.31), at[1] + island.ex[1] * (hob.x0 + hob.x1) / 2 + island.n[1] * (island.back + 0.31)];
    assert.ok(Math.hypot(hood.place!.x - mid[0], hood.place!.z - mid[1]) < 0.02, `${islandHood}: over the hob`);
    assert.ok(Math.abs(hood.size[2] - b.plan.room.ceiling) < 0.01, `${islandHood}: up to the ceiling`);
    assert.deepEqual(hood.item?.slots?.map((s) => s.id), ["hood"]);
    assert.ok(hood.parts.some((x) => x.bind?.slot === "hood"));
    const lowest = Math.min(...hood.parts.map((x) => x.y)) * hood.size[2];
    assert.ok(islandHood === "chimney" ? lowest > 1.5 && lowest < 1.75 : lowest > b.plan.room.ceiling - 0.1, `${islandHood}: hangs at ${lowest}`);
    assert.ok((b.hints ?? []).some((h) => h.key === "hood_island" && h.level === "ok"));
    assert.ok(!(b.hints ?? []).some((h) => h.key === "no_hood" || h.key === "no_island_hood"));
  }
  // no hood over it: no piece, and the rules say so
  const none = buildKitchen(params(ctx, { layout: "l", extra: "island", islandHob: true, islandHood: "none" }), ctx);
  assert.ok(!none.pieces!.some((x) => x.key === "hood"));
  assert.ok((none.hints ?? []).some((h) => h.key === "no_island_hood" && h.level === "warn"));
  // the wall hood's lamps take the same slot
  const wall = buildKitchen(params(ctx, { layout: "l", live: true }), ctx);
  assert.ok(wall.pieces!.some((x) => x.item?.slots?.some((s) => s.id === "hood") && x.parts.some((q) => q.bind?.slot === "hood")));
});
