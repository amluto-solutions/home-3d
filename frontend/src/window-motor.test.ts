import assert from "node:assert/strict";
import { test } from "node:test";
import { confirmEntities, openingEntities, openingState, windowMotors } from "./devices.ts";
import type { Floor, Opening } from "./model.ts";
import { openingCardOf, openingCardPatch, OPENING_CARDS } from "./opening-cards.ts";
import type { HomeAssistant } from "./types.ts";

const win = (o: object): Opening => ({ id: "w", room_id: "r", edge: 0, offset: 1, width: 1.2, type: "window", sill: 0.9, height: 1.3, hinge: "left", leaves: 1, swing: "in", contact: null, contact2: null, tilt: null, cover: null, ...o }) as unknown as Opening;
const floor = (o: Opening) => ({ id: "f", rooms: [{ id: "r", name: "", area_id: "a", points: [[0, 0], [4, 0], [4, 4], [0, 4]] }], openings: [o], furniture: [], placements: [] }) as unknown as Floor;
const hass = (states: Record<string, [string, object?]>) =>
  ({
    states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes = {}]]) => [id, { entity_id: id, state, attributes }])),
    entities: Object.fromEntries(Object.keys(states).map((id) => [id, { entity_id: id, area_id: "a" }])),
    devices: {},
  }) as unknown as HomeAssistant;
const look = (o: Opening, states: Record<string, [string, object?]>) => {
  const h = hass(states);
  const s = openingState(h, openingEntities(h, [floor(o)]).get("w")!, "window");
  return [s.open, s.tilt, s.cover];
};

test("a window motor turns the sash as far as it reports, or tilts it; the blind stays the blind", () => {
  const states: Record<string, [string, object?]> = { "cover.motor": ["open", { current_position: 40 }], "cover.blind": ["open", { current_position: 75 }] };
  assert.deepEqual(look(win({ window: "cover.motor", cover: "cover.blind" }), states), [0.4, 0, 0.25]);
  assert.deepEqual(look(win({ window: "cover.motor", window_moves: "tilt", cover: "none" }), states), [0, 0.4, null]);
});

test("the motor is never taken for the room's blind", () => {
  assert.deepEqual(look(win({ window: "cover.motor" }), { "cover.motor": ["closed", { device_class: "window", current_position: 0 }] }), [0, 0, null]);
  assert.deepEqual([...windowMotors([floor(win({ window: "cover.motor" }))], [{ window: "none" }] as never)], ["cover.motor"]);
});

test("a shut motor does not hide what the contact says: opened by hand", () => {
  assert.deepEqual(look(win({ window: "cover.motor", contact: "binary_sensor.c", cover: "none" }), { "cover.motor": ["closed", { current_position: 0 }], "binary_sensor.c": ["on"] }), [1, 0, null]);
});

test("a window that only tilts: a contact, a motor and a tilt sensor all tilt it", () => {
  const o = { tilt_only: true, cover: "none" };
  assert.deepEqual(look(win({ ...o, contact: "binary_sensor.c" }), { "binary_sensor.c": ["on"] }), [0, 1, null]);
  assert.deepEqual(look(win({ ...o, window: "cover.motor" }), { "cover.motor": ["open", { current_position: 50 }] }), [0, 0.5, null]);
  assert.deepEqual(look(win({ ...o, contact: "binary_sensor.c" }), { "binary_sensor.c": ["off"] }), [0, 0, null]);
});

test("the motor asks first when the window says so", () => {
  const h = hass({ "cover.motor": ["closed"] });
  assert.ok(confirmEntities(h, [floor(win({ window: "cover.motor", confirm: true }))]).has("cover.motor"));
});

test("the tilt-only card: small cellar windows keep their size, another card takes it away", () => {
  const tilt = OPENING_CARDS.find((c) => c.id === "window_tilt")!;
  const cellar = win({ width: 1, height: 0.5, sill: 1.75 });
  const patch = openingCardPatch(cellar, tilt, 2.5);
  assert.deepEqual([patch.tilt_only, patch.width], [true, undefined]);
  assert.equal(openingCardOf({ ...cellar, ...patch }).id, "window_tilt");
  assert.equal(openingCardPatch({ ...cellar, ...patch }, OPENING_CARDS.find((c) => c.id === "window")!, 2.5).tilt_only, null);
});
