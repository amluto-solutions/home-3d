import assert from "node:assert/strict";
import { test } from "node:test";
import "./i18n.ts";
import { stillUrl, wallCameras } from "./camera-wall.ts";
import { emptyBuilding, newFloor, type Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** A made-up house: a study and a den in the plan, cameras by [entity, name, device, area, x]. */
function house(rows: [string, string, string, string, number, string?][], extra: Record<string, string> = {}): { hass: HomeAssistant; b: Building } {
  const b = emptyBuilding();
  const f = newFloor("f", "Ground floor", 0);
  b.floors = [f];
  const room = (id: string, name: string, x: number, area: string) => ({ id, name, area_id: area, points: [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]] }) as unknown as (typeof f.rooms)[number];
  f.rooms = [room("r1", "Study", 0, "study"), room("r2", "Den", 4, "den")];
  f.placements = rows.map(([entity_id, , , , x]) => ({ entity_id, x, z: 2, y: null }) as (typeof f.placements)[number]);
  const states: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  const devices: Record<string, unknown> = {};
  for (const [id, name, device, area, , state] of rows) {
    states[id] = { entity_id: id, state: state ?? "recording", attributes: { friendly_name: name, entity_picture: `/api/camera_proxy/${id}?token=t` } };
    entities[id] = { entity_id: id, device_id: device };
    devices[device] = { id: device, name: name.replace(/ (High|Low).*$/, ""), area_id: area };
  }
  for (const [id, device] of Object.entries(extra)) entities[id] = { entity_id: id, device_id: device };
  const areas = Object.fromEntries(["study", "den", "garden"].map((a) => [a, { area_id: a, name: a[0]!.toUpperCase() + a.slice(1) }]));
  return { hass: { language: "en", states, entities, devices, areas } as unknown as HomeAssistant, b };
}

test("one tile per camera: its streams are one, the light one for the tile and the fine one large", () => {
  const { hass, b } = house([
    ["camera.x_gate_high", "X_Gate High resolution channel", "d1", "garden", 20],
    ["camera.x_gate_low", "X_Gate Low resolution channel", "d1", "garden", 20],
    ["camera.study", "Y_Study High resolution channel", "d2", "study", 2],
  ]);
  const cams = wallCameras(hass, b);
  assert.deepEqual(cams.map((c) => c.name), ["Gate", "Study"]);
  assert.equal(cams[0]!.id, "camera.x_gate_low");
  assert.equal(cams[0]!.big, "camera.x_gate_high");
});

test("the front door first, then outside, then the rooms, offline last", () => {
  const { hass, b } = house([
    ["camera.study", "Study", "d1", "study", 2],
    ["camera.den", "Den", "d2", "den", 6, "unavailable"],
    ["camera.lawn", "Lawn", "d3", "garden", 6],
    ["camera.bell", "Doorbell", "d4", "", 30],
  ]);
  assert.deepEqual(
    wallCameras(hass, b).map((c) => [c.name, c.group, c.offline]),
    [["Front door", "door", false], ["Lawn", "outside", false], ["Study", "room", false], ["Den", "room", true]],
  );
});

test("a robot's map and a printer's picture are no cameras; two of a room say which one", () => {
  const { hass, b } = house(
    [
      ["camera.robo_map", "Robo Current Map", "d1", "study", 2],
      ["camera.maker_camera", "Maker Camera", "d2", "study", 2],
      ["camera.den_left", "Den Left", "d3", "den", 6],
      ["camera.den_right", "Den Right", "d4", "den", 6],
    ],
    { "sensor.maker_nozzle_temperature": "d2" },
  );
  assert.deepEqual(wallCameras(hass, b).map((c) => c.name), ["Den left", "Den right"]);
});

test("a tile asks Home Assistant for a small picture; an offline camera has none", () => {
  const { hass } = house([["camera.study", "Study", "d1", "study", 2], ["camera.den", "Den", "d2", "den", 6, "unavailable"]]);
  assert.equal(stillUrl(hass, "camera.study", 3, 320), "/api/camera_proxy/camera.study?token=t&fp3d=3&width=320&height=180");
  assert.equal(stillUrl(hass, "camera.den", 3, 320), null);
});

test("a doorbell from the library shows its camera, once also where the camera is placed too", () => {
  const { hass, b } = house([["camera.study", "Study", "d1", "study", 2]]);
  hass.states["camera.bell"] = { entity_id: "camera.bell", state: "idle", attributes: { friendly_name: "Front doorbell" } } as never;
  const item = (id: string, entity: string | null, x: number) => ({ id, type: "x", entity, x, z: 5 }) as unknown as Building["floors"][number]["furniture"][number];
  b.floors[0]!.furniture = [item("a", "camera.bell", 2), item("b", "camera.study", 2), item("c", null, 2)];
  assert.deepEqual(wallCameras(hass, b).map((c) => [c.id, c.group]), [["camera.bell", "door"], ["camera.study", "room"]]);
});
