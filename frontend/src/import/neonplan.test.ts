import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import type { Building } from "../model.ts";
import { readFile } from "./detect.ts";
import { isNeonPlan, matchPackItems, readNeonPlan } from "./neonplan.ts";

const box = (id: string, extra = {}) => ({ id, name: { de: "Regal", en: "Shelf" }, size: [1, 0.4, 2], parts: [{ shape: "box", x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, color: "wood" }], ...extra });
const thing = (id: string, type: string, extra = {}) => ({ id, type, x: 2, z: 2, rotation: 90, w: 1.2, d: 0.6, h: 0.8, ...extra });

/** A plan with what NeonPlan 3D names or allows and Home 3D does not. */
const plan = () => ({
  version: 1,
  floors: [
    {
      id: "eg", name: "Ground floor", elevation: 0, height: 2.5, cut_height: 1.15, ha_floor: "ground",
      background: { image_id: "bg_1", x: 0, z: 0, width: 10, opacity: 0.5 },
      rooms: [{ id: "r1", name: "Living room", area_id: "living", points: [[0, 0], [6, 0], [6, 5], [0, 5]], floor_material: "wood", wall_color: "sand", floor_color: "#aabbcc", wall_colors: ["#112233", "red", null, null], cleaning: "vacuum.robot", mods: { a: { b: 1 } } }],
      openings: [
        { id: "o1", room_id: "r1", edge: 0, offset: 2, width: 2.4, height: 2, sill: 0, type: "garage", garage_kind: "tilt", entity: "cover.garage" },
        { id: "o2", room_id: "r1", edge: 1, offset: 2, width: 1.2, height: 1.2, sill: 0.9, type: "window", style: "slide", contact: "binary_sensor.window" },
        { id: "o3", room_id: "r1", edge: 2, offset: 2, width: 1.2, height: 1.2, sill: 0.9, type: "window", top_hung: true, well_depth: 0.6 },
      ],
      furniture: [
        thing("f1", "sofa", { finish: { fabric: "#445566", wood: null }, marker: "active", mount_y: -1, glow_color: "#ffffff" }),
        thing("f2", "pack:mastershort.living:corner_sofa_x", { entity: null, binds: { lamp: "light.sofa" }, name: "Our sofa" }),
        thing("f3", "pack:plan:shelf1"),
        thing("f4", "pack:plan:meshy"),
        thing("f5", "tv_board", { show_if: { entity: "input_boolean.xmas", state: "on" } }),
        thing("f6", "plant", { frame_kind: "photo", frame_source: "https://x/y.jpg,pic_abcd1234" }),
      ],
      placements: [{ entity_id: "sensor.temperature", x: 1, z: 1, y: null, marker: "active", detect_popup: true }],
      outdoor: [{ id: "a1", type: "fence", points: [[-1, -1], [7, -1], [7, 6]], gates: [{ id: "g", edge: 0, at: 1, width: 1 }] }],
      walls: [{ id: "w1", a: [1, 1], b: [3, 1], slope: [1, 2], color: "blue" }],
    },
  ],
  settings: {
    wall_exterior: 0.3, wall_interior: 0.12, grid: 0.05, north: 20, favorites: ["scene.evening"], facade_color: "white", roof_color: "#884422",
    items: { shelf1: box("shelf1", { fixed_size: true, holes: [[[0, 0], [0.1, 0], [0.1, 0.1]]] }), meshy: box("meshy", { parts: [{ shape: "mesh", at: [0, 0, 0], size: [1, 1, 1], color: "wood", mesh: {} }] }) },
    roof: { type: "custom", pitch: 35, overhang: 0.4, sections: [{ id: "s", shape: "gable", x0: 0, x1: 6, z0: 0, z1: 5, base: 2.5, eave_a: 3, eave_b: 3, overhang_sides: [0.1, 0.2, 0.3, 0.4] }] },
    style_day: "cozy", style_night: "neon", style_morning_at: "7", styles_custom: [{ id: "x" }], winter: { firework: true, snow: true },
    surroundings: { on: true, lat: 1, lon: 2, at: 3, radius: 200, x: 0, z: 0, y: 1, buildings: [{ p: [[0, 0], [1, 1]], h: 3 }], ways: [], areas: [], trees: [] },
    sun_arc: "plot", tap_in_room: true, right_click_back: true, mods: { m: { a: 1 } },
  },
  energy: { meter: { floor_id: "eg", x: 1, z: 1 }, grid: "sensor.grid", hub_point: true },
  presence: [{ person: "person.a", sensor: "sensor.a" }],
});
const backup = () => ({
  format: "neonplan3d-backup", version: 2, building: plan(), main: { name: "Our house" }, plans: [{ id: "p2", name: "Cabin", building: plan() }],
  packs: [{ payload: { id: "mastershort.living", items: [{ id: "corner_sofa_x", name: { de: "Ecksofa", en: "Corner sofa" }, parts: [{ secret: 1 }] }] } }],
  images: { bg_1: "data:image/png;base64,AAAA", bad: 3 },
});
const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
const items = (b: Building) => Object.fromEntries(b.floors[0].furniture.map((m) => [m.id, m as unknown as Record<string, unknown>]));

test("a NeonPlan 3D backup reads with every plan, its pictures and the names of its pack items (#947)", async () => {
  const r = await readFile("backup.json", bytes(backup()));
  assert.equal(r.kind, "neonplan");
  assert.deepEqual(r.neon!.plans.map((p) => p.name), ["Our house", "Cabin"]);
  assert.deepEqual(Object.keys(r.neon!.images), ["bg_1"]);
  assert.equal(r.neon!.plans[0].names["pack:mastershort.living:corner_sofa_x"], "Corner sofa");
  assert.ok(!JSON.stringify(r).includes("secret"), "no model of a bought pack comes along");
  assert.equal((await readFile("backup.json", bytes(backup()), { plan: 1 })).building!.floors[0].name, "Ground floor");
});

test("what has another name in NeonPlan 3D becomes ours, and what cannot come is told (#947)", async () => {
  const { building, warnings, neon } = await readFile("backup.json", bytes(backup()));
  const b = building!;
  assert.equal(matchPackItems(b, neon!.plans[0].names, null), 2);
  const [f] = b.floors;
  const m = items(b);
  assert.deepEqual(f.openings.map((o) => o.style), ["up_and_over", "sliding", null]);
  assert.equal(f.background!.image_id, "bg_1");
  assert.equal(f.ha_floor, "ground");
  assert.deepEqual([f.rooms[0].area_id, f.rooms[0].floor_color, f.rooms[0].wall_colors![1]], ["living", "#aabbcc", null]);
  assert.deepEqual([m.f1.colors, m.f1.marker], [{ fabric: "#445566" }, null]);
  assert.match(String(m.f2.type), /^sofa/);
  assert.deepEqual([m.f2.x, m.f2.w, m.f2.rotation, m.f2.entity, m.f2.name], [2, 1.2, 90, "light.sofa", "Our sofa"]);
  assert.equal(m.f3.type, "pack:household.custom:shelf1");
  assert.ok(!String(m.f4.type).startsWith("pack:"), "a mesh is not drawn here: the nearest kind");
  assert.deepEqual(m.f5.show_when, { entity: "input_boolean.xmas", when: "state", state: "on" });
  assert.ok(!("frame_source" in m.f6));
  assert.equal(f.walls![0].height, 2);
  assert.deepEqual(b.settings.favorites, ["scene.evening"]);
  assert.equal(b.energy!.meter!.floor_id, "eg");
  assert.deepEqual(new Set(warnings.map((w) => w.code)), new Set(["neon_top_hung", "neon_wall_slope", "neon_gates", "neon_frames", "neon_styles"]));
  // for the check against the server's own schema
  if (process.env.NEON_OUT) writeFileSync(process.env.NEON_OUT, JSON.stringify(b));
});

test("only NeonPlan 3D's own files are taken for one (#947)", () => {
  assert.ok(!isNeonPlan({ format: "home3d", building: {} }) && !isNeonPlan(null) && !isNeonPlan({ format: "neonplan3d" }));
  assert.throws(() => readNeonPlan({ format: "neonplan3d", building: { floors: 1 } }), /not_plan/);
});
