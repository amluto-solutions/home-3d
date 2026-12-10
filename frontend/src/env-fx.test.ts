// Room effects (#627): smoke and CO haze, valves, humidifier mist, water heaters, water and gas flow. The state
// mappings, the eased levels, the pipe routes, the drawing (with three.js, no canvas) and that it is a lazy chunk.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AdditiveBlending, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from "three";
import {
  consumerOf,
  dashSpeed,
  ease2,
  EnvFx,
  flowOf,
  flowRoute,
  FLOW_MIN,
  HAZE_DELAY,
  hazeLook,
  heaterLook,
  mistOn,
  modeColour,
  targetShare,
  valveColour,
  valveShare,
  type Spring,
} from "./env-fx.ts";
import { envKind } from "./live-fx.ts";
import { newFloor, type Building, type Floor } from "./model.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";
import type { FxExtra, FxFloor } from "./viewer/fx-view.ts";
import type { DeviceMarker } from "./viewer/viewer3d.ts";

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: "2026-12-10T10:00:00Z" }) as unknown as HassEntity;

test("which devices have a room effect (all a wall tablet carries)", () => {
  assert.equal(envKind(st("binary_sensor.hall_smoke", "off", { device_class: "smoke" })), "haze");
  assert.equal(envKind(st("binary_sensor.co", "on", { device_class: "carbon_monoxide" })), "haze");
  assert.equal(envKind(st("binary_sensor.gas_leak", "off", { device_class: "gas" })), "haze");
  assert.equal(envKind(st("binary_sensor.door", "on", { device_class: "door" })), null);
  assert.equal(envKind(st("valve.main", "open")), "valve");
  assert.equal(envKind(st("humidifier.nursery", "on")), "mist");
  assert.equal(envKind(st("water_heater.cylinder", "eco")), "heater");
  assert.equal(envKind(st("sensor.water_flow", "4", { device_class: "volume_flow_rate", unit_of_measurement: "L/min" })), "flow");
  assert.equal(envKind(st("sensor.gas_rate", "1.2", { device_class: "gas", unit_of_measurement: "m³/h" })), "flow", "gas with a rate");
  assert.equal(envKind(st("sensor.gas_total", "1234", { device_class: "gas", unit_of_measurement: "m³" })), null, "a gas meter's total is no flow");
  assert.equal(envKind(st("sensor.water_total", "88", { device_class: "water", unit_of_measurement: "L" })), null);
  assert.equal(envKind(undefined), null);
});

test("haze, valves, mist and water heaters from their states", () => {
  assert.equal(hazeLook(st("binary_sensor.s", "on", { device_class: "smoke" })), "smoke");
  assert.equal(hazeLook(st("binary_sensor.c", "on", { device_class: "carbon_monoxide" })), "co");
  assert.equal(hazeLook(st("binary_sensor.g", "on", { device_class: "gas" })), "co", "gas is amber too");
  assert.equal(hazeLook(st("binary_sensor.s", "off", { device_class: "smoke" })), null);

  assert.equal(valveShare(st("valve.v", "open")), 1);
  assert.equal(valveShare(st("valve.v", "closed")), 0);
  assert.equal(valveShare(st("valve.v", "closing")), 0, "on its way shut: the lever heads there");
  assert.equal(valveShare(st("valve.v", "open", { current_position: 40 })), 0.4);
  assert.equal(valveShare(st("valve.v", "unavailable")), null);
  assert.equal(valveColour(0), 0xff3b4f, "shut: red");
  assert.equal(valveColour(1), 0x3dff8a, "open: green");
  assert.equal(valveColour(0.5), 0xffb02e);

  assert.equal(mistOn(st("humidifier.h", "on")), true);
  assert.equal(mistOn(st("humidifier.h", "on", { action: "idle" })), false, "at its target: no mist");
  assert.equal(mistOn(st("humidifier.h", "on", { device_class: "dehumidifier" })), false, "a dehumidifier makes none");
  assert.equal(mistOn(st("humidifier.h", "off")), false);

  assert.deepEqual(heaterLook(st("water_heater.w", "eco", { temperature: 55, current_temperature: 40 })), { on: true, heating: true, mode: "eco", target: 55 });
  assert.equal(heaterLook(st("water_heater.w", "eco", { temperature: 55, current_temperature: 55 }))!.heating, false, "at its target");
  assert.equal(heaterLook(st("water_heater.w", "off", { temperature: 55, current_temperature: 20 }))!.heating, false);
  assert.equal(heaterLook(st("water_heater.w", "heat_pump", { action: "heating" }))!.heating, true);
  assert.equal(Math.round(heaterLook(st("water_heater.w", "eco", { temperature: 131, max_temp: 140 }))!.target!), 55, "°F read as °C");
  assert.equal(heaterLook(st("water_heater.w", "unavailable")), null);
  assert.equal(modeColour("eco"), 0x3dff8a);
  assert.equal(modeColour("electric"), 0xff7a3d);
  assert.equal(targetShare(30), 0);
  assert.equal(targetShare(70), 1);
  assert.equal(targetShare(50), 0.5);
});

test("flow rates, their speed and the devices that draw water or gas", () => {
  assert.deepEqual(flowOf(st("sensor.water_flow", "6", { device_class: "volume_flow_rate", unit_of_measurement: "L/min" })), { medium: "water", lpm: 6 });
  assert.deepEqual(flowOf(st("sensor.water_flow", "0.36", { device_class: "volume_flow_rate", unit_of_measurement: "m³/h" })), { medium: "water", lpm: 6 });
  assert.equal(flowOf(st("sensor.gas_rate", "1.2", { device_class: "gas", unit_of_measurement: "m³/h" }))!.medium, "gas");
  assert.equal(flowOf(st("sensor.gas_meter_flow", "1", { device_class: "volume_flow_rate", unit_of_measurement: "m³/h" }))!.medium, "gas", "a gas meter's flow by its name");
  assert.equal(flowOf(st("sensor.water_flow", "unknown", { device_class: "volume_flow_rate" })), null);
  assert.equal(dashSpeed(0), 0);
  assert.equal(dashSpeed(FLOW_MIN / 2), 0, "a drip is no flow");
  assert.ok(dashSpeed(2) < dashSpeed(10) && dashSpeed(10) < dashSpeed(30), "faster with more flow");
  assert.ok(dashSpeed(10) / dashSpeed(1) < 3, "a bath is not ten times a tap");
  assert.ok(dashSpeed(1e6) <= 1.4);
  assert.equal(consumerOf(st("water_heater.w", "eco")), "water");
  assert.equal(consumerOf(st("sensor.dishwasher_water", "12", { device_class: "water" })), "water");
  assert.equal(consumerOf(st("sensor.boiler_gas", "3", { device_class: "gas", unit_of_measurement: "m³" })), "gas");
  assert.equal(consumerOf(st("sensor.gas_rate", "1", { device_class: "gas", unit_of_measurement: "m³/h" })), null, "a meter's own rate draws nothing");
});

test("pipes run the shortest way from the meter, up through the ceiling to another floor", () => {
  const floors = new Map([
    ["g", { elevation: 0, height: 2.5 }],
    ["u", { elevation: 2.7, height: 2.4 }],
  ]);
  assert.deepEqual(flowRoute({ floorId: "g", x: 0, z: 0 }, { floorId: "g", x: 3, z: 4 }, floors), [{ floorId: "g", pts: [[0, 0.05, 0], [3, 0.05, 4]] }]);
  const up = flowRoute({ floorId: "g", x: 0, z: 0 }, { floorId: "u", x: 2, z: 1 }, floors);
  assert.deepEqual(up[0], { floorId: "g", pts: [[0, 0.05, 0], [2, 0.05, 1], [2, 2.5, 1]] });
  assert.deepEqual(up[1], { floorId: "u", pts: [[2, 0, 1], [2, 0.4, 1]] });
  const down = flowRoute({ floorId: "u", x: 0, z: 0 }, { floorId: "g", x: 2, z: 1 }, floors);
  assert.deepEqual(down[1].pts[0], [2, 2.5, 1], "from the ceiling below");
});

test("levels ease: they leave gently, never overshoot and settle", () => {
  const s: Spring = { x: 0, v: 0 };
  const xs: number[] = [];
  for (let i = 0; i < 200 && ease2(s, 1, 1 / 30, 0.5); i++) xs.push(s.x);
  assert.ok(xs[0] < 0.01, "the first frame barely moves (no jump)");
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] >= xs[i - 1] && xs[i] <= 1, "steady, no overshoot");
  assert.equal(s.x, 1, "it comes to rest at its target");
  // the steps grow and then shrink: an S, eased in and out
  const steps = xs.slice(1).map((x, i) => x - xs[i]);
  const peak = steps.indexOf(Math.max(...steps));
  assert.ok(peak > 2 && peak < steps.length - 5);
});

test("the effects are a chunk of their own: the 3D view loads it only for a plan with such a device", () => {
  const view = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
  assert.ok(!/^import [^\n]*from "\.\.\/env-fx\.ts"/m.test(view.replace(/^import type [^\n]*$/gm, "")), "no static import of the chunk");
  assert.match(view, /guardImport\(import\("\.\.\/env-fx\.ts"\)\)/);
  assert.match(view, /placed\.some\(\(m\) => envKind\(hass\.states\[m\.id\]\)\)/, "only with a matching device");
  // the viewer and the always-loaded effects know only the hook, not the chunk
  for (const file of ["./viewer/viewer3d.ts", "./viewer/fx-view.ts", "./live-fx.ts"]) assert.ok(!/(from |import\()"[^"]*env-fx\.ts"/.test(readFileSync(new URL(file, import.meta.url), "utf8")), file);
  // three.js is lent, never bundled into the chunk
  assert.ok(!/^import \{[^}]*\} from "three"/m.test(readFileSync(new URL("./env-fx.ts", import.meta.url), "utf8")));
});

// ---------------------------------------------------------------- drawing

const lib = { Group, Mesh, MeshBasicMaterial, CanvasTexture, PlaneGeometry, BufferGeometry, Float32BufferAttribute, DoubleSide, AdditiveBlending, RepeatWrapping };

function scene() {
  const ground: Floor = {
    ...newFloor("g", "Ground", 0),
    rooms: [{ id: "hall", name: "Hall", area_id: null, points: [[0, 0], [4, 0], [4, 3], [0, 3]], floor_material: "wood" } as Floor["rooms"][number]],
  };
  const upper: Floor = { ...newFloor("u", "Upper", 2.7) };
  const b = { floors: [ground, upper] } as unknown as Building;
  const floors = new Map<string, FxFloor>([
    ["g", { floor: ground, group: new Group(), o: 1 }],
    ["u", { floor: upper, group: new Group(), o: 1 }],
  ]);
  let extra: FxExtra | null = null;
  const viewer = { setFxExtra: (x: FxExtra | null) => (extra = x), invalidate: () => {} };
  const marker = (id: string, floorId: string, x: number, z: number, y = 1): DeviceMarker => ({ id, floorId, roomId: null, x, z, y, icon: "", name: id, text: "", active: false, unavailable: false, glow: null });
  return { b, floors, viewer, marker, extra: () => extra };
}

const hassOf = (states: HassEntity[]) => ({ states: Object.fromEntries(states.map((s) => [s.entity_id, s])), entities: {} }) as unknown as HomeAssistant;

test("smoke banks down from the ceiling a layer at a time and drifts; reduced motion shows a still tint", () => {
  const { b, floors, viewer, marker, extra } = scene();
  const fx = new EnvFx(lib, viewer);
  assert.equal(extra(), fx, "it rides on the viewer's effect frames");
  const smoke = (on: boolean) => hassOf([st("binary_sensor.hall_smoke", on ? "on" : "off", { device_class: "smoke" })]);
  const placed = [marker("binary_sensor.hall_smoke", "g", 2, 1.5, 2.45)];
  fx.set(smoke(false), b, placed);
  let now = 1000;
  fx.step(now, floors, false, false);
  const g = floors.get("g")!.group;
  assert.equal(g.children.length, 1);
  const layers = (g.children[0] as Group).children as Mesh[];
  assert.ok(layers.slice(0, 3).every((m) => !m.visible), "no alarm: no haze");
  fx.set(smoke(true), b, placed);
  const op = (i: number) => (layers[i].material as MeshBasicMaterial).opacity;
  for (let i = 0; i < 30; i++) fx.step((now += 50), floors, false, false);
  assert.ok(op(0) > 0 && op(2) === 0, "the top layer fills first");
  assert.ok(layers[0].position.y > layers[2].position.y, "the top layer is the highest");
  assert.ok(layers[0].position.y <= 2.5 && layers[0].position.y > 2.2, "under the ceiling");
  for (let i = 0; i < 400; i++) fx.step((now += 50), floors, false, false);
  assert.ok(op(2) > 0.1, `the lowest layer after ${2 * HAZE_DELAY} s and more (${op(2)})`);
  const before = op(0);
  fx.step((now += 50), floors, true, false);
  assert.ok(layers[0].position.y < 1.15, "cut walls: the haze stays under the cut");
  assert.ok(Math.abs(op(0) - before) < 0.01);
  // reduced motion: the haze stands at once, nothing moves on
  const { b: b2, floors: f2, viewer: v2 } = scene();
  const still = new EnvFx(lib, v2);
  still.set(smoke(true), b2, placed);
  assert.equal(still.step(5000, f2, false, true), false);
  const sl = ((f2.get("g")!.group.children[0] as Group).children as Mesh[]).map((m) => (m.material as MeshBasicMaterial).opacity);
  assert.ok(sl[0] > 0.3 && sl[2] > 0.1, "a static tint at once");
  still.dispose();
  assert.equal(f2.get("g")!.group.children.length, 0);
});

test("a valve's lever turns a quarter turn eased; a pin's valve is red when shut", () => {
  const { b, floors, viewer, marker } = scene();
  const fx = new EnvFx(lib, viewer);
  const placed = [marker("valve.main", "g", 1, 1, 0.5)];
  fx.set(hassOf([st("valve.main", "open")]), b, placed);
  let now = 0;
  for (let i = 0; i < 60; i++) fx.step((now += 33), floors, false, false);
  const parts = (floors.get("g")!.group.children[0] as Group).children as Mesh[];
  const lever = parts[2];
  assert.ok(Math.abs(lever.rotation.y) < 1e-3, "open: along the pipe");
  assert.equal((parts[0].material as MeshBasicMaterial).color.getHex(), 0x3dff8a);
  fx.set(hassOf([st("valve.main", "closed")]), b, placed);
  const angles: number[] = [];
  for (let i = 0; i < 90; i++) {
    fx.step((now += 33), floors, false, false);
    angles.push(lever.rotation.y);
  }
  assert.ok(angles[0] < 0.1, "no jump");
  for (let i = 1; i < angles.length; i++) assert.ok(angles[i] >= angles[i - 1] - 1e-9 && angles[i] <= Math.PI / 2 + 1e-9, "one way, never past");
  assert.ok(Math.abs(angles[angles.length - 1] - Math.PI / 2) < 1e-3, "shut: across the pipe");
  assert.equal((parts[0].material as MeshBasicMaterial).color.getHex(), 0xff3b4f);
});

test("mist rises from a humidifier that is on; flow runs dashes from the meter to the devices of its medium", () => {
  const { b, floors, viewer, marker } = scene();
  const fx = new EnvFx(lib, viewer);
  const states = [
    st("humidifier.nursery", "on"),
    st("sensor.water_flow", "8", { device_class: "volume_flow_rate", unit_of_measurement: "L/min" }),
    st("sensor.water_total", "1234", { device_class: "water" }),
    st("water_heater.cylinder", "eco", { temperature: 55, current_temperature: 45 }),
    st("sensor.boiler_gas", "3", { device_class: "gas", unit_of_measurement: "m³" }),
  ];
  const placed = [marker("humidifier.nursery", "u", 1, 1), marker("sensor.water_flow", "g", 0.2, 0.2, 0.3), marker("sensor.water_total", "g", 0.3, 0.2, 0.3), marker("water_heater.cylinder", "u", 3, 2), marker("sensor.boiler_gas", "g", 3, 2)];
  fx.set(hassOf(states), b, placed);
  assert.equal(fx.size, 3, "mist, heater, one meter");
  let now = 0;
  let moving = false;
  for (let i = 0; i < 90; i++) moving = fx.step((now += 33), floors, false, false);
  assert.ok(moving, "mist, glow and flow keep the frames coming");
  // the meter's pipe: on its floor to under the cylinder and up, on the floor above out of the floor to it; not to the
  // gas total, not to the meter's own total beside it
  const ground = floors.get("g")!.group.children as Group[];
  const upper = floors.get("u")!.group.children as Group[];
  assert.equal(ground.length, 2, "the meter's pulse and its pipe on the ground floor");
  assert.equal(upper.length, 3, "mist, cylinder, the riser upstairs");
  const plume = upper.find((g) => g.children.length === 12)!.children as Mesh[];
  const ys = plume.map((m) => m.position.y);
  assert.ok(Math.max(...ys) > 0.3 && Math.min(...ys) >= 0, "puffs spread up the plume");
  // no flow: the pipes fade out
  fx.set(hassOf([...states.slice(0, 1), st("sensor.water_flow", "0", { device_class: "volume_flow_rate", unit_of_measurement: "L/min" }), ...states.slice(2)]), b, placed);
  for (let i = 0; i < 240; i++) fx.step((now += 33), floors, false, false);
  const pipe = ground[1].children[0] as Mesh;
  assert.equal(pipe.visible, false);
  // gone from the plan: gone from the view
  fx.set(hassOf(states), b, []);
  assert.equal(fx.size, 0);
  assert.equal(floors.get("g")!.group.children.length, 0);
});

test("a pack valve's own lever turns eased with the valve (the item's open part, no jump)", async () => {
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const { setPacks } = await import("./packs.ts");
  const { liveValues } = await import("./live-values.ts");
  const { LiveParts } = await import("./viewer/live-view.ts");
  const dir = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));
  const item = JSON.parse(readFileSync(join(dir, "amluto.devices/heating/smart_water_valve.json"), "utf8"));
  setPacks([{ id: "t", name: "T", publisher: "T", items: [item] } as never]);
  try {
    const fur = { id: "v", type: `pack:t:${item.id}`, x: 0, z: 0, rotation: 0, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, entity: "valve.main", power: null, binds: { valve: "valve.main" } } as unknown as Floor["furniture"][number];
    const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [fur] };
    const fv = { floor, group: new Group(), materials: { wall: new MeshBasicMaterial(), lines: new MeshBasicMaterial() } };
    const live = new LiveParts();
    const floors = new Map([["f", fv]]);
    live.setValues(liveValues([floor], { "valve.main": st("valve.main", "closed") }, () => "valve.main"));
    live.sync([fv], "dark");
    let t = 1000;
    live.step(t, floors, false, new Set());
    live.setValues(liveValues([floor], { "valve.main": st("valve.main", "open") }, () => "valve.main"));
    const turns: number[] = [];
    for (let i = 0; i < 80; i++) {
      live.step((t += 33), floors, false, new Set());
      let a = 0;
      fv.group.traverse((o) => (a = Math.max(a, Math.abs(o.rotation.y))));
      turns.push(a);
    }
    const steps = turns.slice(1).map((x, i) => x - turns[i]);
    assert.ok(steps[0] < steps[10], "it sets off gently");
    assert.ok(Math.abs(turns[turns.length - 1] - Math.PI / 2) < 1e-6, `a quarter turn (${turns[turns.length - 1]})`);
    for (let i = 1; i < turns.length; i++) assert.ok(turns[i] >= turns[i - 1] - 1e-9 && turns[i] <= Math.PI / 2 + 1e-9);
    assert.ok(steps[steps.length - 1] < 1e-6, "and stops gently");
  } finally {
    setPacks([]);
  }
});
