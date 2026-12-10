// The later living and access items (#607) in amluto.household: every new item loads through the pack loader, draws
// whole and mirrored, stays inside its size, and its slots match its live parts. The stairlift's carriage travels its
// rail (bind kind "travel", 1.11.0) and folds its seat while parked; the stair kit can add the same stairlift.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Group, MeshBasicMaterial, type Mesh } from "three";
import { foldShare, liveGroups, liveKey } from "./live-parts.ts";
import { bindValue } from "./live-values.ts";
import { newFloor, type Floor, type Furniture } from "./model.ts";
import { packItem, setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity } from "./types.ts";
import { pushFurniture, pushPackLive } from "./viewer/furniture.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";
import { LiveParts, type LiveFloor } from "./viewer/live-view.ts";
import { buildStairs } from "./kits/stairs/build.ts";
import { stairDefaults } from "./kits/stairs/params.ts";

const FOLDER = join(fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url)), "amluto.household");

const NEW = [
  "stairlift_straight", "through_floor_lift", "grab_rail_300", "grab_rail_450", "grab_rail_600", "grab_rail_angled",
  "grab_rail_fold_down", "toilet_frame", "raised_toilet_seat", "shower_seat_fold", "walk_in_bath", "perching_stool",
  "riser_recliner", "profiling_bed", "over_bed_table", "wheelchair_manual", "wheelchair_powered", "rollator",
  "walking_frame", "ceiling_track_hoist", "ramp_threshold", "ramp_modular",
];

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

const meta = JSON.parse(readFileSync(join(FOLDER, "pack.json"), "utf8"));
const files = filesIn(FOLDER).filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"));
const all: PackItem[] = files.map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
const items = NEW.map((id) => all.find((i) => i.id === id)!);
const pack = { ...meta, bundled: true, items: all } as unknown as FurniturePack;
const item = (id: string) => items.find((i) => i.id === id)!;

const placed = (it: PackItem, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = it.size;
  return { id: it.id, type: `pack:${meta.id}:${it.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, ...extra } as unknown as Furniture;
};

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes, last_changed: "", last_updated: "" }) as unknown as HassEntity;

test("the access items are in amluto.household, MIT, in library-section folders, with unique ids", () => {
  assert.equal(meta.id, "amluto.household");
  assert.equal(meta.licence, "MIT");
  assert.ok(meta.release >= 7);
  for (const [i, id] of NEW.entries()) assert.ok(items[i], id);
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
  for (const id of NEW) {
    const file = files.find((p) => p.endsWith(`${id}.json`))!;
    assert.equal(file.split(/[\\/]/).at(-2), item(id).group, `${id} sits in the folder of its section`);
  }
  // true sizes: a UK walk-in bath 1210 x 660, a standard self-propelled wheelchair about 640 wide, a 1:12 ramp
  assert.deepEqual(item("walk_in_bath").size.slice(0, 2), [1.21, 0.66]);
  assert.ok(item("wheelchair_manual").size[0] >= 0.6 && item("wheelchair_manual").size[0] <= 0.7);
  assert.ok(item("ramp_modular").size[1] >= 3.0);
});

test("every access item loads through the pack loader, draws whole and mirrored and stays inside its size", () => {
  setPacks([pack]);
  try {
    for (const it of items) {
      assert.ok(packItem(`pack:${meta.id}:${it.id}`), it.id);
      assert.ok(it.parts.length >= 1 && it.parts.length <= 60, it.id);
      for (const p of it.parts) {
        const e = 1e-3;
        assert.ok(Math.abs(p.x) + p.w / 2 <= 0.5 + e && Math.abs(p.z) + p.d / 2 <= 0.5 + e && p.y + p.h <= 1 + e, `${it.id}: a ${p.shape} sticks out`);
        if (p.shape === "loft") assert.ok(Math.abs(p.tx ?? p.x) + (p.tw ?? p.w) / 2 <= 0.5 + e && Math.abs(p.tz ?? p.z) + (p.td ?? p.d) / 2 <= 0.5 + e, `${it.id}: a loft's top sticks out`);
      }
      for (const mirror of [false, true]) {
        for (const still of [true, false]) {
          const buf = new GeoBuffer();
          pushFurniture(buf, new LineBuffer(), new GeoBuffer(), placed(it, { mirror }), 0, still);
          assert.ok(buf.p.length >= 27, `${it.id}: nothing drawn`);
          assert.ok(buf.p.every((v) => Number.isFinite(v)), `${it.id}: a corner is not a number`);
        }
      }
    }
  } finally {
    setPacks([]);
  }
});

test("the slots match the live parts, and every live group builds its own model", () => {
  setPacks([pack]);
  try {
    for (const it of items) {
      const slots = (it.slots ?? []).map((s) => s.id);
      const bound = new Set(it.parts.flatMap((p) => (p.bind ? [p.bind.slot] : [])));
      assert.deepEqual([...bound].sort(), [...slots].sort(), it.id);
      for (const mirror of [false, true]) {
        for (const key of liveGroups(it.parts).keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), it, placed(it, { mirror }), key, 0), `${it.id}: ${key}`);
      }
    }
    const kinds = (id: string) => new Set(item(id).parts.flatMap((p) => (p.bind ? [p.bind.kind] : [])));
    assert.deepEqual([...kinds("stairlift_straight")], ["travel"]);
    assert.deepEqual([...kinds("through_floor_lift")], ["travel"]);
    assert.deepEqual([...kinds("riser_recliner")], ["open"]);
    assert.deepEqual([...kinds("profiling_bed")], ["open"]);
    assert.deepEqual([...kinds("walk_in_bath")], ["open"]);
    // the stairlift: carriage, seat, arms and footrest are four models; the lift's car one
    assert.equal(liveGroups(item("stairlift_straight").parts).size, 4);
    assert.equal(liveGroups(item("through_floor_lift").parts).size, 1);
    // a position % or a binary (on: at the top) both drive the stairlift
    for (const d of ["sensor", "number", "input_number", "cover", "binary_sensor"]) assert.ok(item("stairlift_straight").slots![0].domains!.includes(d), d);
    // the lift cuts its aperture into the floor above, like a stair
    assert.equal(item("through_floor_lift").hole, true);
    assert.equal(item("through_floor_lift").opening!.length, 1);
  } finally {
    setPacks([]);
  }
});

test("a travelling part goes to its entity's share: a position %, a cover's position, on at the top and off at the bottom", () => {
  assert.equal(bindValue("travel", st("input_number.lift", "50", { unit_of_measurement: "%" })), 0.5);
  assert.equal(bindValue("travel", st("number.lift", "100")), 1);
  assert.equal(bindValue("travel", st("sensor.lift", "0", { unit_of_measurement: "%" })), 0);
  assert.equal(bindValue("travel", st("cover.lift", "open", { current_position: 30 })), 0.3);
  assert.equal(bindValue("travel", st("binary_sensor.lift_top", "on")), 1);
  assert.equal(bindValue("travel", st("binary_sensor.lift_top", "off")), 0);
  // folded at either end, unfolded once under way
  assert.equal(foldShare(0), 1);
  assert.equal(foldShare(1), 1);
  assert.equal(foldShare(0.5), 0);
  assert.ok(foldShare(0.04) > 0 && foldShare(0.04) < 1);
  // a travelling part's key keeps its run and fold; the keys of the other kinds stay as they were
  assert.equal(liveKey({ slot: "door", kind: "open", hinge: "left", amount: 100 }), "door|open|left||100|");
  assert.notEqual(liveKey({ slot: "p", kind: "travel", run: [1, 1, 0] }), liveKey({ slot: "p", kind: "travel", run: [1, 1, 0], fold: 85, hinge: "back" }));
});

/** The stairlift placed and moved by the viewer to a value; its four models' meshes by their key. */
function stairliftAt(value: number, mirror = false): Map<string, Mesh> {
  const it = item("stairlift_straight");
  const f = placed(it, { mirror });
  const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [f] };
  const fv: LiveFloor = { floor, group: new Group(), materials: { wall: new MeshBasicMaterial(), lines: new MeshBasicMaterial() } };
  const live = new LiveParts();
  live.sync([fv], "dark");
  const keys = [...liveGroups(it.parts).keys()];
  live.setValues(new Map(keys.map((k) => [`${f.id}|${k}`, value])));
  const floors = new Map([["f", fv]]);
  let t = 1000;
  // linked: from rest to the value at its pace (at least four seconds end to end, easing in and out)
  for (let i = 0; i < 120; i++) live.step((t += 100), floors, false, new Set());
  const out = new Map<string, Mesh>();
  fv.group.children.forEach((g, i) => out.set(keys[i], g.children[0].children[0] as Mesh));
  live.dispose();
  return out;
}

test("the stairlift's carriage travels up its rail and folds its seat at either end, mirrored too", () => {
  setPacks([pack]);
  try {
    const it = item("stairlift_straight");
    const [W, , H] = it.size;
    const run = it.parts.find((p) => p.bind?.kind === "travel")!.bind!.run!;
    for (const mirror of [false, true]) {
      const side = mirror ? -1 : 1;
      const bottom = stairliftAt(0, mirror);
      const mid = stairliftAt(0.5, mirror);
      const top = stairliftAt(1, mirror);
      for (const [key, m] of bottom) {
        assert.ok(Math.abs(m.position.x) < 1e-9 && Math.abs(m.position.y) < 1e-9, `${key}: at the bottom it is where it was drawn`);
        const t = top.get(key)!;
        assert.ok(Math.abs(t.position.x - run[0] * W * side) < 1e-6, `${key}: at the top it has gone the run across`);
        assert.ok(Math.abs(t.position.y - run[1] * H) < 1e-6, `${key}: and up`);
        assert.ok(Math.abs(mid.get(key)!.position.y - (run[1] * H) / 2) < 1e-6, `${key}: half way at 50 %`);
        const folds = key.endsWith("|85") || key.endsWith("|88") || key.endsWith("|80");
        // the seat folds up about its back edge (the front rises: a negative turn about x), never sideways
        for (const m2 of [m, t]) {
          assert.ok(Math.abs(m2.rotation.y) < 1e-12 && Math.abs(m2.rotation.z) < 1e-12, key);
          if (folds) assert.ok(m2.rotation.x < -1.3 && m2.rotation.x > -1.6, `${key}: folded while parked (${m2.rotation.x})`);
          else assert.ok(Math.abs(m2.rotation.x) < 1e-12, key);
        }
        assert.ok(Math.abs(mid.get(key)!.rotation.x) < 1e-12, `${key}: unfolded on the way`);
      }
      // the folding parts turn about the top of their back edge, so the seat folds in front of the backrest
      const seatKey = [...bottom.keys()].find((k) => k.endsWith("|85"))!;
      const model = pushPackLive(new GeoBuffer(), new LineBuffer(), it, placed(it, { mirror }), seatKey, 0)!;
      const seat = it.parts.filter((p) => p.bind && liveKey(p.bind) === seatKey);
      const z0 = Math.min(...seat.map((p) => (p.z - p.d / 2) * it.size[1]));
      const y1 = Math.max(...seat.map((p) => (p.y + p.h) * H));
      assert.ok(Math.abs(model.pivot[2] - z0) < 1e-6 && Math.abs(model.pivot[1] - y1) < 1e-6);
    }
  } finally {
    setPacks([]);
  }
});

test("the stair kit's stairlift: a straight stair can carry one on either side, with the same travelling carriage", () => {
  const ctx = { floorToFloor: 2.6, ceiling: 2.4, floorName: "Ground" };
  const plain = buildStairs({ ...stairDefaults(ctx), railing: "none" }, ctx);
  assert.ok(!plain.parts.some((p) => p.bind));
  assert.equal(plain.item?.slots, undefined);
  for (const side of ["left", "right"] as const) {
    const b = buildStairs({ ...stairDefaults(ctx), railing: "none", stairlift: side }, ctx);
    assert.equal(b.clipped, undefined, side);
    assert.deepEqual(b.item?.slots?.map((s) => s.id), ["position"]);
    const groups = liveGroups(b.parts);
    assert.equal(groups.size, 4, side);
    for (const g of groups.values()) {
      const run = g.bind.run!;
      // up the flight: along the item's depth towards the back, rising by the stair's pitch
      assert.ok(Math.abs(run[0]) < 1e-6 && run[2] < -0.5 && run[1] > 0.5, `${side}: ${run}`);
      if (g.bind.fold) assert.equal(g.bind.hinge, side, `${side}: folds about the rail side`);
    }
    // the kit's recipe draws and its live groups build, mirrored too
    const it = { id: "kit", name: { en: "Stairs" }, size: b.size, parts: b.parts, slots: b.item!.slots } as unknown as PackItem;
    for (const mirror of [false, true]) for (const key of groups.keys()) assert.ok(pushPackLive(new GeoBuffer(), new LineBuffer(), it, placed(it, { mirror }), key, 0));
  }
  // an L stair takes one too (#613), along a path round its turn; a spiral leaves it out
  const l = buildStairs({ ...stairDefaults(ctx), shape: "l", stairlift: "left" }, ctx);
  assert.ok(l.parts.some((p) => p.bind?.path));
  const spiral = buildStairs({ ...stairDefaults(ctx), shape: "spiral", stairlift: "left" }, ctx);
  assert.ok(!spiral.parts.some((p) => p.bind));
});
