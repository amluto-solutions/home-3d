// Pack glow parts follow a linked light's colour and brightness (#616): the mapping from a light's state (rgb, hs, xy,
// colour temperature in kelvin or mireds, brightness) to a tint, the tints of an item's glowing groups, and the live
// update path in the viewer (only the part's own material changes colour: nothing is rebuilt, no new material).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Color, Group, Mesh, MeshBasicMaterial } from "three";
import { hsToRgb, kelvinToRgb, lightColor, lightGlow, lightTint, xyToRgb } from "./devices.ts";
import { liveGroups, type GlowTint } from "./live-parts.ts";
import { liveValues } from "./live-values.ts";
import { newFloor, type Floor, type Furniture } from "./model.ts";
import { setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import { LiveParts, glowColour, pose, type LiveFloor } from "./viewer/live-view.ts";
import type { HassEntity } from "./types.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));
const load = (key: string): PackItem => JSON.parse(readFileSync(join(BUNDLED, `${key}.json`), "utf8")) as PackItem;
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes }) as unknown as HassEntity;
const near = (a: readonly number[], b: readonly number[], eps = 0.02) => a.every((v, i) => Math.abs(v - b[i]) < eps);

test("a light's colour: rgb, hs, xy, kelvin, mireds; none for on/off and dimmer-only lights", () => {
  assert.deepEqual(lightColor({ color_mode: "hs", rgb_color: [255, 0, 0], hs_color: [0, 100] }), [1, 0, 0]);
  assert.deepEqual(lightColor({ color_mode: "rgbw", rgb_color: [0, 0, 255] }), [0, 0, 1]);
  // hs or xy alone (a light that leaves rgb out) are converted
  assert.ok(near(lightColor({ color_mode: "hs", hs_color: [240, 100] })!, [0, 0, 1]));
  assert.ok(near(hsToRgb(120, 0.5), [0.5, 1, 0.5]));
  assert.ok(near(lightColor({ color_mode: "xy", xy_color: [0.7, 0.3] })!, [1, 0, 0], 0.15), String(lightColor({ color_mode: "xy", xy_color: [0.7, 0.3] })));
  assert.ok(near(xyToRgb(0.3127, 0.329), [1, 1, 1], 0.03), "D65 is white");
  // a warm-white bulb: its colour temperature, in kelvin or (older) mireds; a stale rgb in colour-temp mode is ignored
  assert.deepEqual(lightColor({ color_mode: "color_temp", color_temp_kelvin: 2700, rgb_color: [0, 255, 0] }), kelvinToRgb(2700));
  assert.ok(near(lightColor({ color_mode: "color_temp", color_temp: 370 })!, kelvinToRgb(2703)));
  assert.ok(lightColor({ color_mode: "color_temp", color_temp_kelvin: 6500 })![2] > lightColor({ color_mode: "color_temp", color_temp_kelvin: 2700 })![2], "cool is bluer than warm");
  assert.equal(lightColor({ color_mode: "brightness", brightness: 100 }), null);
  assert.equal(lightColor({ color_mode: "onoff" }), null);
  assert.equal(lightColor({}), null);
  // the built-in lamps keep their amber for a light without colour
  assert.deepEqual(lightGlow(st("light.a", "on", { color_mode: "onoff" }))!.color, [1, 0.71, 0.28]);
});

test("a tint only for a light that is on; brightness sets the level", () => {
  assert.equal(lightTint(st("switch.tree", "on")), null, "a switch: the part's own colour");
  assert.equal(lightTint(st("light.tree", "off", { color_mode: "hs", rgb_color: [255, 0, 0] })), null);
  assert.equal(lightTint(st("light.tree", "unavailable")), null);
  assert.equal(lightTint(undefined), null);
  const red = lightTint(st("light.tree", "on", { color_mode: "hs", rgb_color: [255, 0, 0], brightness: 255 }))!;
  assert.deepEqual(red, { color: [1, 0, 0], level: 1 });
  const dim = lightTint(st("light.tree", "on", { color_mode: "hs", rgb_color: [255, 0, 0], brightness: 51 }))!;
  assert.ok(dim.level < 0.6 && dim.level > 0.5, String(dim.level));
  assert.deepEqual(lightTint(st("light.plain", "on", { color_mode: "onoff" })), { color: null, level: 1 });
});

test("the glow colour: own colour without a tint, the light's colour and brightness with one", () => {
  const c = new Color();
  const own = new Color(0xffd98a);
  // as before: dim off, full on
  assert.ok(near(glowColour(c, 0xffd98a, 0, null).toArray(), own.clone().multiplyScalar(0.22).toArray(), 1e-6));
  assert.ok(near(glowColour(c, 0xffd98a, 1, null).toArray(), own.toArray(), 1e-6));
  // a red light at full: red, full
  const red: GlowTint = { color: [1, 0, 0], level: 1 };
  assert.ok(near(glowColour(c, 0xffd98a, 1, red).toArray(), [1, 0, 0], 1e-6));
  // off (fading out or off), the tint is moot: the part's own dim colour
  assert.ok(near(glowColour(c, 0xffd98a, 0, red).toArray(), own.clone().multiplyScalar(0.22).toArray(), 1e-6));
  // dimmer at 20 %: clearly darker than at full, still brighter than off
  const at20 = glowColour(c, 0xffd98a, 1, { color: [1, 0, 0], level: 0.2 + 0.8 * Math.sqrt(0.2) }).r;
  assert.ok(at20 < 0.7 && at20 > 0.5, String(at20));
  const lowest = glowColour(c, 0xffd98a, 1, { color: [1, 1, 1], level: 0.2 }).r;
  assert.ok(lowest > 0.22 && lowest <= 0.3 + 1e-9, String(lowest));
  // a dimmer-only light: the part's own colour at the light's level
  const plain = glowColour(c, 0xffd98a, 1, { color: null, level: 0.2 + 0.8 * Math.sqrt(0.2) });
  assert.ok(near(plain.toArray(), own.clone().multiplyScalar(0.3 + 0.7 * Math.sqrt(0.2)).toArray(), 1e-6));
});

const placed = (item: PackItem, pack: string, extra: Partial<Furniture> = {}): Furniture => ({ id: item.id, type: `pack:${pack}:${item.id}`, x: 1, z: 2, rotation: 0, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, entity: null, power: null, ...extra }) as Furniture;

test("every glowing group of a slot follows its light; a switch or an off light leaves no tint", () => {
  const item = load("amluto.festive/deco/string_lights_wall_colour");
  setPacks([{ id: "t", name: "T", publisher: "T", items: [item] } as unknown as FurniturePack]);
  try {
    const keys = [...liveGroups(item.parts).keys()];
    assert.ok(keys.length >= 4, "red, green, blue and yellow bulbs are groups of their own");
    const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [placed(item, "t", { binds: { lights: "light.string" } })] };
    const tints = new Map<string, GlowTint>();
    const values = liveValues([floor], { "light.string": st("light.string", "on", { color_mode: "color_temp", color_temp_kelvin: 2700, brightness: 128 }) }, () => null, tints);
    assert.equal(tints.size, keys.length);
    for (const k of keys) {
      assert.equal(values.get(`${item.id}|${k}`), 1);
      assert.deepEqual(tints.get(`${item.id}|${k}`)!.color, kelvinToRgb(2700));
    }
    const none = new Map<string, GlowTint>();
    liveValues([floor], { "light.string": st("light.string", "off", { color_mode: "hs", rgb_color: [255, 0, 0] }) }, () => null, none);
    assert.equal(none.size, 0);
    floor.furniture[0].binds = { lights: "switch.string" };
    liveValues([floor], { "switch.string": st("switch.string", "on") }, () => null, none);
    assert.equal(none.size, 0, "a switch: the bulbs keep their own colours");
    // without a tints map, nothing changes for the callers that do not ask
    assert.equal(liveValues([floor], { "switch.string": st("switch.string", "on") }, () => null).size, keys.length);
  } finally {
    setPacks([]);
  }
});

test("live update: a new colour or brightness only retints the parts' own materials (no rebuild, no new material)", () => {
  const item = load("amluto.festive/deco/christmas_tree_150");
  setPacks([{ id: "t", name: "T", publisher: "T", items: [item] } as unknown as FurniturePack]);
  try {
    const f = placed(item, "t", { binds: { lights: "light.tree" } });
    const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [f] };
    const fv: LiveFloor = { floor, group: new Group(), materials: { wall: new MeshBasicMaterial(), lines: new MeshBasicMaterial() } };
    const floors = new Map([["f", fv]]);
    const live = new LiveParts();
    const apply = (state: HassEntity) => {
      const tints = new Map<string, GlowTint>();
      live.setValues(liveValues([floor], { "light.tree": state }, () => null, tints), tints);
    };
    apply(st("light.tree", "off"));
    live.sync([fv], "dark");
    let t = 1000;
    const run = (n: number) => {
      for (let i = 0; i < n; i++) live.step((t += 100), floors, false, new Set());
    };
    run(2);
    const meshes = () => fv.group.children.map((g) => g.children[0].children[0] as Mesh);
    const before = meshes();
    const mats = before.map((m) => m.material as MeshBasicMaterial);
    const geos = before.map((m) => m.geometry);
    assert.ok(mats.length > 0);
    const own = (i: number) => mats[i].color.toArray();
    const offColours = mats.map((_, i) => own(i));
    // red at full
    apply(st("light.tree", "on", { color_mode: "hs", rgb_color: [255, 0, 0], brightness: 255 }));
    run(12);
    for (const m of mats) assert.ok(near(m.color.toArray(), [1, 0, 0], 1e-6), String(m.color.toArray()));
    // blue at 20 %
    apply(st("light.tree", "on", { color_mode: "hs", rgb_color: [0, 0, 255], brightness: 51 }));
    run(2);
    for (const m of mats) {
      assert.equal(m.color.r, 0);
      assert.ok(m.color.b > 0.5 && m.color.b < 0.7, String(m.color.b));
    }
    // a warm-white 2700 K bulb
    apply(st("light.tree", "on", { color_mode: "color_temp", color_temp_kelvin: 2700, brightness: 255 }));
    run(2);
    const warm = new Color().setRGB(...kelvinToRgb(2700), "srgb");
    for (const m of mats) assert.ok(near(m.color.toArray(), warm.toArray(), 1e-6));
    // the same models and materials all along: nothing rebuilt
    assert.deepEqual(meshes().map((m) => m.material), mats);
    assert.deepEqual(meshes().map((m) => m.geometry), geos);
    // off: it fades back to its own dim colours
    apply(st("light.tree", "off"));
    run(12);
    mats.forEach((m, i) => assert.ok(near(m.color.toArray(), offColours[i], 1e-6)));
    live.dispose();
  } finally {
    setPacks([]);
  }
});

test("a flame linked to a light wavers in the light's colour", () => {
  const mat = new MeshBasicMaterial();
  const p = { mesh: new Mesh(), mat, value: 1, tint: { color: [0, 0, 1], level: 1 } as GlowTint, model: { bind: { slot: "s", kind: "glow", flicker: true }, rest: 0xff8800, pivot: [0.1, 0.2, 0.3] } } as never;
  const seen = new Set<string>();
  for (let now = 0; now < 4000; now += 97) {
    pose(p, now);
    assert.equal(mat.color.r, 0);
    assert.equal(mat.color.g, 0);
    assert.ok(mat.color.b >= 0.69 && mat.color.b <= 1, String(mat.color.b));
    seen.add(mat.color.b.toFixed(3));
  }
  assert.ok(seen.size > 5, "it wavers");
});
