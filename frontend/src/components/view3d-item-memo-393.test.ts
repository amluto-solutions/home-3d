// #393: a sync works out again only the items whose states changed (the per-item path); the rest are taken from their
// last pass. The 3D view must show exactly what a full sync of the same states shows: pins, glows and screens,
// consumers (energy cables) and tap targets.

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Furniture } from "../model.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
// (syncDevices sets timers for the next minute: they must not keep the test process alive)
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = ((...a: Parameters<typeof setTimeout>) => realTimeout(...a).unref()) as typeof setTimeout;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };

const item = (id: string, type: string, x: number, more: Partial<Furniture> = {}): Furniture => ({ id, type, x, z: 1, rotation: 0, w: 0.6, d: 0.6, h: 1, variant: null, ...more });

/** Two rooms; lamps, a fan lamp, a plug-metered kettle, a TV, an item with a sensor at its symbol, a copy on one light. */
function plan(): Building {
  const b = emptyBuilding();
  const floor = newFloor("g", "Ground", 0);
  floor.rooms = [
    { id: "r1", name: "Lounge", area_id: null, points: [[0, 0], [5, 0], [5, 4], [0, 4]], floor_material: "wood" },
    { id: "r2", name: "Kitchen", area_id: null, points: [[5, 0], [9, 0], [9, 4], [5, 4]], floor_material: "tiles" },
  ] as never;
  floor.furniture = [
    item("l1", "lamp_floor", 1, { entity: "light.reading" }),
    item("l2", "lamp_ceiling", 2, { entity: "light.lounge", glow_scale: 0.8 }),
    item("l3", "lamp_fan", 3, { entity: "light.fan_light", fan: "fan.lounge" }),
    item("l4", "lamp_floor", 4, { entity: "light.reading" }),
    item("k1", "kettle", 6, { entity: "switch.kettle", power: "sensor.kettle_power", run_w: 50 }),
    item("t1", "tv", 7, { entity: "media_player.tv" }),
    item("s1", "box", 8, { extra: "sensor.boiler_temp" }),
    item("p1", "box", 8.5, { power: "sensor.plug_power" }),
  ];
  b.floors = [floor];
  return b;
}

type States = Record<string, [string, Record<string, unknown>?]>;
const at = new Date(Date.now() - 60_000).toISOString();

function view(b: Building) {
  const el = new Fp3dView3d();
  el.building = b;
  const got: Record<string, unknown[]> = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const noop: any = new Proxy(() => undefined, {
    get: (_t, k) => (k === "then" ? undefined : typeof k === "string" && k.startsWith("set") ? (...a: unknown[]) => (got[k] = a) : noop),
    apply: () => undefined,
  });
  el.viewer = noop;
  // the same state object for the same value, as Home Assistant keeps the objects of entities that did not change
  const kept = new Map<string, unknown>();
  const hass = (s: States) => ({
    language: "en",
    locale: LOCALE,
    config: CONFIG,
    entities: ENTITIES,
    states: Object.fromEntries(
      Object.entries(s).map(([id, [state, attributes = {}]]) => {
        const key = JSON.stringify([id, state, attributes]);
        if (!kept.has(key)) kept.set(key, { entity_id: id, state, attributes, last_changed: at, last_updated: at });
        return [id, kept.get(key)];
      }),
    ),
  });
  const sync = (s: States, force = false) => {
    el.hass = hass(s);
    // (no pacing in the test: every sync goes through at once)
    el.lastSync = -Infinity;
    el.syncDevices(force);
    return JSON.parse(JSON.stringify({ devices: got.setDevices, screens: [...((got.setScreens?.[0] as Map<string, unknown>) ?? new Map())], targets: [...((got.setPickTargets?.[0] as Map<string, unknown>) ?? new Map())], consumers: el.lastConsumers }));
  };
  return { el, sync };
}
// (kept objects, as Home Assistant keeps them from one state change to the next)
const ENTITIES = {};
const LOCALE = { language: "en", number_format: "language" };
const CONFIG = { unit_system: { temperature: "°C" } };

const base: States = {
  "light.reading": ["on", { brightness: 200, rgb_color: [255, 180, 120] }],
  "light.lounge": ["off"],
  "light.fan_light": ["on", { brightness: 90 }],
  "fan.lounge": ["on", { percentage: 50 }],
  "switch.kettle": ["on"],
  "sensor.kettle_power": ["1800", { unit_of_measurement: "W", device_class: "power" }],
  "media_player.tv": ["playing", { device_class: "tv", app_name: "Netflix" }],
  "sensor.boiler_temp": ["55.5", { unit_of_measurement: "°C", device_class: "temperature" }],
  "sensor.plug_power": ["12", { unit_of_measurement: "W", device_class: "power" }],
};

/** The states after each step: one lamp, then sensors, then a switch and the TV, then a light that came and went. */
const steps: ((s: States) => States)[] = [
  (s) => ({ ...s, "light.lounge": ["on", { brightness: 120 }] }),
  (s) => ({ ...s, "sensor.kettle_power": ["3", { unit_of_measurement: "W", device_class: "power" }], "sensor.plug_power": ["240", { unit_of_measurement: "W", device_class: "power" }] }),
  (s) => ({ ...s, "switch.kettle": ["off"], "media_player.tv": ["off", { device_class: "tv" }], "sensor.boiler_temp": ["61", { unit_of_measurement: "°C", device_class: "temperature" }] }),
  (s) => {
    const { ["light.reading"]: _gone, ...rest } = s;
    return { ...rest, "fan.lounge": ["off"] };
  },
  (s) => ({ ...s, "light.reading": ["off"], "light.fan_light": ["unavailable"] }),
];

test("a sync that works out only the items whose states changed shows what a full sync shows (#393)", () => {
  const b = plan();
  const live = view(b);
  let s = base;
  live.sync(s, true);
  for (const [i, step] of steps.entries()) {
    s = step(s);
    const shown = live.sync(s);
    const full = view(b).sync(s, true);
    assert.deepEqual(shown, full, `step ${i + 1}: the same as a full sync`);
  }
});

test("only the items whose states changed are worked out again; an unchanged sync takes every item as it was (#393)", () => {
  const b = plan();
  const live = view(b);
  live.sync(base, true);
  const passes: string[] = [];
  const pass = live.el.itemPass;
  live.el.itemPass = function (this: unknown, ...a: unknown[]) {
    passes.push((a[3] as Furniture).id);
    return pass.apply(this, a);
  };
  live.sync({ ...base, "light.lounge": ["on", { brightness: 120 }] });
  assert.deepEqual(passes, ["l2"], "the one lamp whose light changed");
  passes.length = 0;
  live.sync({ ...base, "light.lounge": ["on", { brightness: 120 }], "sensor.plug_power": ["240", { unit_of_measurement: "W", device_class: "power" }] });
  assert.deepEqual(passes, ["p1"], "the one item whose power sensor changed");
  passes.length = 0;
  live.sync({ ...base, "light.lounge": ["on", { brightness: 120 }], "sensor.plug_power": ["240", { unit_of_measurement: "W", device_class: "power" }], "light.reading": ["off"] });
  assert.deepEqual(passes.sort(), ["l1", "l4"], "both lamps on the one light");
});

test("an item changed in place or a new plan is worked out again (#393)", () => {
  const b = plan();
  const live = view(b);
  const before = live.sync(base, true);
  const lamp = b.floors[0].furniture[0];
  lamp.x = 8.8;
  const moved = live.sync({ ...base, "sensor.plug_power": ["13", { unit_of_measurement: "W", device_class: "power" }] });
  const pin = (r: typeof before) => (r.devices[0] as { id: string; furnitureId?: string; x: number; roomId: string | null }[]).find((m) => m.furnitureId === "l1")!;
  assert.equal(pin(before).roomId, "r1");
  assert.equal(pin(moved).x, 8.8, "the pin follows the item");
  assert.equal(pin(moved).roomId, "r2", "and its room");
});
