// An attic with roof windows in the import format (public issue 12).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { buildPlan, type BuildOptions } from "./builder.ts";
import { scaleRaw } from "./apply.ts";
import { readSimple } from "./simple.ts";
import { withLinks } from "./links.ts";
import { kneeRange } from "../attic.ts";
import { roofFaces, roofWindowRoom, windowCorners } from "../solar.ts";
import { OPENING_ACTIONS, openingAction, type Building } from "../model.ts";

type Any = any;
const LIGHTS = [[2.3, 2.0], [7.0, 2.0], [10.7, 2.0], [1.9, 7.5], [7.0, 7.5], [10.7, 7.5]];
const rect = (x0: number, z0: number, x1: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

function example(): Any {
  return {
    format: "home3d-import",
    units: "m",
    roof: { type: "gable", pitch: 35, ridge: "long", overhang: 0.4, material: "tile" },
    floors: [
      { name: "Ground floor", elevation: 0, height: 2.5, rooms: [{ name: "Living room", points: rect(0, 0, 12.9, 10) }], doors: [{ at: [6, 10], width: 1 }], windows: [{ at: [3, 0], width: 1.8 }] },
      { name: "First floor", elevation: 2.75, height: 2.5, rooms: [{ name: "Landing", points: rect(0, 0, 12.9, 10) }], windows: [{ at: [3, 0], width: 1.2 }] },
      {
        name: "Attic",
        elevation: 5.5,
        knee_wall: 1,
        rooms: [{ name: "Studio", points: rect(0, 0, 12.9, 10) }],
        windows: [{ at: [0, 5], width: 1.2, height: 1.3, sill: 0.9 }, { at: [12.9, 5], width: 1.2, height: 1.3, sill: 0.9 }, ...LIGHTS.map((at) => ({ kind: "roof", at, width: 1.14, height: 1.4 }))],
      },
    ],
  };
}
const build = (d: Any, o: BuildOptions = {}) => buildPlan(readSimple(d), o);
const near = (a: number, b: number, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} against ${b}`);
/** A plan without its random ids. */
const bare = (b: Building) => {
  const ids = new Map<string, string>();
  return JSON.stringify(b).replace(/"((?:room|opening|roof|rwin|furn|wall|outdoor)_[a-z0-9]+)((?::[a-z]+)?)"/g, (_, id, face) => `"${ids.get(id) ?? (ids.set(id, `#${ids.size}`), ids.get(id))}${face}"`);
};
const middle = (b: Building, i: number) => {
  const w = b.settings.roof.windows![i];
  const c = windowCorners(roofFaces(b).find((f) => f.key === w.face)!, w)!;
  return [(c[0][0] + c[2][0]) / 2, (c[0][2] + c[2][2]) / 2];
};
/** What the attic's side walls measure. */
const knee = (b: Building) => kneeRange(b, b.floors[b.floors.length - 1], b.settings.roof.sections!);

test("the example: one roof, its slope on 1 m side walls, every window where it was written", () => {
  const r = build(example());
  const { roof } = r.building.settings;
  assert.deepEqual(r.warnings, []);
  assert.equal(roof.sections!.length, 1);
  near(roof.sections![0].eave_a, 5.5 + 1 + 0.14 - r.building.settings.wall_exterior * Math.tan((35 * Math.PI) / 180), 0.002);
  assert.deepEqual(knee(r.building).map((v) => Math.round(v * 100)), [100, 100]);
  assert.ok(r.building.floors[2].height > 4.4 && r.building.floors[2].height < 4.7, String(r.building.floors[2].height));
  assert.equal(roof.windows!.length, 6);
  LIGHTS.forEach((at, i) => {
    const m = middle(r.building, i);
    assert.ok(Math.hypot(m[0] - at[0], m[1] - at[1]) < 0.02, `${m} for ${at}`);
    const w = roof.windows![i];
    assert.equal(w.float, true);
    assert.equal(roofWindowRoom(r.building, roofFaces(r.building).find((f) => f.key === w.face)!, w)?.roomId, r.building.floors[2].rooms[0].id);
  });
  assert.equal(r.stats.windows, 10);
});

test("centimetres, millimetres, a corrected size", () => {
  const k = (v: Any, f: number): Any => (typeof v === "number" ? v * f : Array.isArray(v) ? v.map((x) => k(x, f)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([key, x]) => [key, key === "pitch" ? x : k(x, f)])) : v);
  const m = bare(build(example()).building);
  assert.equal(bare(build({ ...k(example(), 100), units: "cm" }).building), m);
  assert.equal(bare(build({ ...k(example(), 1000), units: "mm" }).building), m);
  const half = buildPlan(scaleRaw(readSimple(example()), 0.5)).building;
  near(half.settings.roof.windows![0].w!, 0.57);
  near(knee(half)[0], 0.5);
});

test("turned and mirrored plans keep the attic and its windows", () => {
  for (const o of [{ turn: 90 }, { turn: 180 }, { turn: 270 }, { mirror: true }] as BuildOptions[]) {
    const r = build(example(), o);
    assert.deepEqual(r.warnings, [], JSON.stringify(o));
    LIGHTS.forEach((at, i) => {
      const want = r.place(at as [number, number]);
      const m = middle(r.building, i);
      assert.ok(Math.hypot(m[0] - want[0], m[1] - want[1]) < 0.02, JSON.stringify([o, m, want]));
    });
  }
});

test("side walls of 0 and 3 m; values that are none; a lower floor", () => {
  for (const v of [0, 3, "1.2"]) {
    const d = example();
    d.floors[2].knee_wall = v;
    near(knee(build(d).building)[0], +v, 0.002);
  }
  for (const v of [-1, 300, "low"]) {
    const d = example();
    d.floors[2].knee_wall = v;
    d.floors[2].windows = [];
    const r = build(d);
    assert.deepEqual(r.warnings, [{ code: "values_odd", floor: "Attic", n: 1 }]);
    assert.equal(r.building.settings.roof.type, "gable");
    assert.equal(r.building.floors[2].height, 2.5);
  }
  const low = example();
  low.floors[1].knee_wall = 1;
  const r = build(low);
  assert.deepEqual(r.warnings, [{ code: "values_odd", floor: "First floor", n: 1 }]);
  assert.equal(r.building.floors[1].height, 2.5);
});

test("no roof, or a flat one: no attic, and a note", () => {
  for (const roof of [undefined, { type: "none" }, { type: "flat" }]) {
    const r = build({ ...example(), roof });
    assert.deepEqual(r.warnings, [{ code: "attic_no_roof", floor: "Attic" }, { code: "roof_windows_dropped", n: 6 }]);
    assert.equal(r.building.floors[2].height, 2.5);
    assert.equal(r.attic, null);
  }
});

test("other spellings give the same plan", () => {
  const m = bare(build(example()).building);
  for (const kind of ["skylight", "roof_window", "rooflight", "velux", "Roof"]) {
    const d = example();
    for (const w of d.floors[2].windows) if (w.kind) w.kind = kind;
    assert.equal(bare(build(d).building), m, kind);
  }
  for (const key of ["skylights", "windows", "roof_windows"]) {
    const d = example();
    d.roof[key] = d.floors[2].windows.filter((w: Any) => w.kind).map(({ kind: _, ...w }: Any) => w);
    d.floors[2].windows = d.floors[2].windows.filter((w: Any) => !w.kind);
    assert.equal(bare(build(d).building), m, key);
  }
  for (const key of ["knee_wall_height", "kneewall"]) {
    const d = example();
    d.floors[2][key] = 1;
    delete d.floors[2].knee_wall;
    assert.equal(bare(build(d).building), m, key);
  }
  const d = example();
  delete d.floors[2].knee_wall;
  d.floors[2].under_roof = true;
  const r = build(d);
  assert.equal(bare(r.building), m);
  assert.deepEqual(r.warnings, [{ code: "attic_guessed", floor: "Attic" }]);
  const no = example();
  no.floors[2].under_roof = false;
  assert.equal(bare(build(no).building), m, "knee_wall wins");
});

test("the eave of the roof and of a section win over the side walls", () => {
  const d = example();
  d.roof.eave = 7;
  assert.equal(build(d).building.settings.roof.sections![0].eave_a, 7);
  delete d.floors[2].knee_wall;
  assert.equal(build(d).building.settings.roof.sections![0].eave_a, 7);
  const s = example();
  s.roof = { pitch: 35, sections: [{ shape: "gable", from: [0, 0], to: [8, 10], ridge: "x", eave: 6.8 }, { shape: "gable", from: [8, 0], to: [12.9, 10], ridge: "z" }] };
  const r = build(s).building.settings.roof.sections!;
  assert.equal(r[0].eave_a, 6.8);
  near(r[1].eave_a, build(example()).building.settings.roof.sections![0].eave_a, 1e-6);
});

test("a garage beside the house keeps its own roof", () => {
  const d = example();
  d.floors[0].rooms.push({ name: "Garage", points: rect(20, 0, 26, 6) });
  d.floors[1].rooms.push({ name: "Store", points: rect(20, 0, 26, 6) });
  const r = build(d);
  assert.ok(r.building.settings.roof.sections![0].x1 < 14, "the other building is not under the attic's roof");
});

test("a smaller attic: the roof goes out to the walls of the floor below", () => {
  const d = example();
  d.floors[2].rooms[0].points = rect(3, 0, 10, 10);
  d.floors[2].windows = [];
  const s = build(d).building.settings.roof.sections![0];
  assert.ok(s.x0 < 0 && s.x1 > 12.9);
});

test("windows: moved, dropped, linked; a hip roof keeps all six", () => {
  const d = example();
  d.roof.type = "hip";
  d.floors[2].windows[2].contact = "binary_sensor.roof_window";
  const r = build(d);
  assert.equal(r.building.settings.roof.windows!.length, 6);
  assert.ok(r.warnings.every((w) => w.code === "roof_windows_moved"), JSON.stringify(r.warnings));
  const l = r.links.find((x) => x.target === "roof_window")!;
  const done = withLinks(r.building, [{ ...l, state: "ok", label: "", id_to: l.value }], new Set([l.key]));
  assert.equal(done.settings.roof.windows!.find((w) => w.id === l.id)!.contact, "binary_sensor.roof_window");
  const off = example();
  off.floors[2].windows.push({ kind: "roof", at: [40, 3] });
  assert.deepEqual(build(off).warnings, [{ code: "roof_windows_dropped", n: 1 }]);
});

test("a given height is a flat ceiling", () => {
  const d = example();
  d.floors[2].height = 2.4;
  const r = build(d);
  assert.equal(r.building.floors[2].height, 2.4);
  assert.deepEqual(r.attic, { floor: 2, height: 2.4 });
});

test("without the new keys nothing is different", () => {
  const d = example();
  delete d.floors[2].knee_wall;
  d.floors[2].windows = d.floors[2].windows.filter((w: Any) => !w.kind);
  const r = build(d);
  assert.deepEqual(r.building.settings.roof.type, "gable");
  assert.equal(r.building.settings.roof.sections, undefined);
  assert.equal(r.building.settings.roof.windows, undefined);
  assert.equal(r.building.floors[2].height, 2.5);
  assert.equal(r.attic, null);
});

test("how doors and windows move: every word of the format is drawn, comes back from an agent, and an odd one is a plain door", () => {
  const { building, draft } = JSON.parse(readFileSync(new URL("../../../tests/fixtures/agent-export/doors-and-windows.json", import.meta.url), "utf8")) as { building: Building; draft: Any };
  const keys = ["type", "width", "height", "sill", "leaves", "hinge", "swing", "style", "action", "leaf_count", "shape", "shape_low"] as const;
  const of = (b: Building) => b.floors[0].openings.map((o) => keys.map((k) => o[k] ?? null).join(" ")).sort();
  assert.deepEqual(of(build(draft).building), of(building));
  const all = building.floors[0].openings;
  for (const [type, words] of Object.entries(OPENING_ACTIONS)) for (const w of words) assert.ok(all.some((o) => o.type === type && openingAction(o) === w), `${type} ${w}`);
  const odd = structuredClone(draft);
  odd.floors[0].doors = [{ at: [5, 5], action: "sash" }, { at: [9, 5], action: "swoosh", shape: "round", style: "pub", leaf_count: 40 }, { at: [13, 5], shape: "arch", action: "fold" }, { at: [20, 10], width: 2.4, action: "side_slide" }];
  odd.floors[0].windows = [{ at: [5, 0], action: "pocket" }];
  const r = build(odd);
  assert.deepEqual(r.warnings.map((w: Any) => [w.code, w.n]), [["values_odd", 7]]);
  assert.deepEqual(r.building.floors[0].openings.map((o) => [o.type, o.action ?? null, o.shape ?? null]), [["door", null, null], ["door", null, null], ["door", null, "arch"], ["garage", "side_slide", null], ["window", null, null]]);
});

test("a hatch and a round window without a height, and a straight side in centimetres", () => {
  const box = [[0, 0], [600, 0], [600, 400], [0, 400]];
  const r = build({ format: "home3d-import", units: "cm", floors: [{ name: "G", height: 260, rooms: [{ name: "Hall", points: box }], doors: [{ at: [300, 400], kind: "opening", width: 120, sill: 100 }, { at: [0, 200], shape: "arch", shape_low: 160 }], windows: [{ at: [300, 0], width: 60, sill: 140, shape: "round" }] }] });
  const [hatch, arch, round] = r.building.floors[0].openings;
  assert.deepEqual([hatch.style, hatch.sill, hatch.height], ["passage", 1, 1]);
  assert.equal(arch.shape_low, 1.6);
  assert.deepEqual([round.width, round.height, round.sill], [0.6, 0.6, 1.4]);
});

test("a plan sent to an agent and back: the same roof, attic and windows", () => {
  // tests/test_agent_checks.py: the server makes exactly these drafts of these buildings
  const dir = new URL("../../../tests/fixtures/agent-export/", import.meta.url);
  for (const file of readdirSync(dir)) {
    const { building, draft } = JSON.parse(readFileSync(new URL(file, dir), "utf8")) as { building: Building; draft: Any };
    const r = build(draft);
    assert.deepEqual(r.warnings, [], file);
    const [a, b] = [building, r.building];
    assert.deepEqual(b.floors.map((f) => f.height), a.floors.map((f) => f.height), file);
    assert.equal(b.settings.roof.type, a.settings.roof.type, file);
    (a.settings.roof.sections ?? []).forEach((s, i) => {
      const t = b.settings.roof.sections![i];
      for (const k of ["x0", "z0", "x1", "z1", "eave_a", "eave_b", "pitch_a", "base"] as const) near(t[k], s[k], 0.002);
      assert.deepEqual([t.shape, t.axis], [s.shape, s.axis], file);
    });
    a.settings.roof.windows!.forEach((_, i) => {
      const [p, q] = [middle(a, i), middle(b, i)];
      assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.03, `${file} ${i}: ${p} ${q}`);
    });
  }
});
