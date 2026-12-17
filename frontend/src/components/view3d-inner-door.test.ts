// The phone view's list ("1 window or door open", before going out or to bed) is about the way outside: an open door
// between two rooms is no reason to look.
import assert from "node:assert/strict";
import { test } from "node:test";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };
const { openingEntities } = await import("../devices.ts");
const { emptyBuilding, newFloor } = await import("../model.ts");
const { nowStops } = await import("../now.ts");

const st = (entity_id: string, state: string, attributes = {}) => ({ entity_id, state, attributes });
const rect = (id: string, x: number) => ({ id, name: id, area_id: null, points: [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]], floor_material: "wood" });
/** A hall and a bedroom side by side; `edge` 1 of the hall is the wall they share, 0 is an outer wall. */
function stops(edge: number, type: string, entity: string, state: string, cls: string): string[] {
  const el = new Fp3dView3d();
  const cover = entity.startsWith("cover.") ? entity : "none";
  const opening = { id: "o", room_id: "hall", edge, offset: 1.5, width: 0.9, height: 2, sill: 0, type, hinge: "left", leaves: 1, swing: "in", cover, contact: cover === "none" ? entity : "none", contact2: null, tilt: null };
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("g", "Ground", 0), rooms: [rect("hall", 0), rect("bedroom", 4)], openings: [opening] } as never];
  const hass = { language: "en", locale: { language: "en", number_format: "language" }, states: { [entity]: st(entity, state, { device_class: cls }) }, entities: {}, devices: {}, areas: {}, config: { unit_system: {} } };
  el.openingLinks = openingEntities(hass as never, b.floors);
  el.hass = hass;
  el.building = b;
  const words = { open: String, unlocked: String, tilted: "", lights: String } as never;
  return nowStops(el.nowInput(), words).filter((s) => s.kind === "open").map((s) => s.target!.entity!);
}

test("an open front door and an open garage door are listed, a closed garage door is not", () => {
  assert.deepEqual(stops(0, "door", "binary_sensor.sample_front", "on", "door"), ["binary_sensor.sample_front"]);
  assert.deepEqual(stops(0, "garage", "cover.sample_garage", "open", "garage"), ["cover.sample_garage"]);
  assert.deepEqual(stops(0, "garage", "cover.sample_garage", "closed", "garage"), []);
  assert.deepEqual(stops(0, "garage", "binary_sensor.sample_garage", "off", "garage_door"), []);
});

test("an open door between two rooms is not listed", () => {
  assert.deepEqual(stops(1, "door", "binary_sensor.sample_bedroom", "on", "door"), []);
});
