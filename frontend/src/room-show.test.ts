import assert from "node:assert/strict";
import { test } from "node:test";
import { lampsPin, lampsRoom } from "./lamps-pin.ts";
import { lampsTogether, matters, roomLineup, roomTemps, type RoomThing } from "./room-show.ts";
import type { DeviceMarker } from "./viewer/viewer3d.ts";

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes }) as NonNullable<RoomThing["st"]>;
const thing = (id: string, state: string, attributes = {}, more: Partial<RoomThing> = {}): RoomThing => ({ st: st(id, state, attributes), room: "lounge", rule: null, ...more });

test("what matters now: on, playing, open, running, warnings; the rest is quiet (#802)", () => {
  const cases: [string, string, Record<string, unknown>, number][] = [
    ["light.a", "on", {}, 1],
    ["light.a", "off", {}, 0],
    ["binary_sensor.smoke", "on", { device_class: "smoke" }, 3],
    ["binary_sensor.smoke", "off", { device_class: "smoke" }, 0],
    ["binary_sensor.door", "on", { device_class: "door" }, 2],
    ["binary_sensor.motion", "on", { device_class: "motion" }, 0],
    ["lock.door", "unlocked", {}, 2],
    ["lock.door", "jammed", {}, 3],
    ["lock.door", "locked", {}, 0],
    ["cover.garage", "open", { device_class: "garage" }, 2],
    ["cover.blind", "open", { device_class: "blind" }, 0],
    ["cover.blind", "closing", { device_class: "blind" }, 1],
    ["vacuum.v", "cleaning", {}, 1],
    ["vacuum.v", "docked", {}, 0],
    ["media_player.s", "playing", { media_title: "Song" }, 1],
    ["media_player.s", "paused", { media_title: "Song" }, 0],
    ["media_player.s", "idle", {}, 0],
    ["camera.c", "recording", {}, 0],
    ["climate.t", "heat", { hvac_action: "heating" }, 1],
    ["climate.t", "heat", { hvac_action: "idle" }, 0],
    ["light.a", "unavailable", {}, 0],
  ];
  for (const [id, state, attrs, want] of cases) assert.equal(matters(st(id, state, attrs), null), want, `${id} ${state}`);
  assert.equal(matters(st("camera.c", "idle"), null, true), 1, "a camera that sees something");
  assert.equal(matters(undefined, null), 0);
});

test("a plug that is on but draws next to nothing is quiet; a socket without a meter goes by its switch", () => {
  assert.deepEqual([3, 60].map((w) => matters(st("switch.plug", "on"), w)), [0, 1]);
  assert.equal(matters(st("switch.plug", "on"), null), 1);
  assert.deepEqual(["4", "80"].map((v) => matters(st("sensor.p", v, { device_class: "power", unit_of_measurement: "W" }), null)), [0, 0], "a number is no device that is on");
});

test("a device's own setting wins; Never and one with a card are not counted", () => {
  const things = [
    thing("light.on", "on"),
    thing("light.off", "off"),
    thing("light.always", "off", {}, { show: "always" }),
    thing("light.never", "on", {}, { show: "never" }),
    thing("light.rule", "on", {}, { rule: false }),
    thing("media_player.tv", "playing", { media_title: "Film" }, { carded: true }),
    thing("light.garden", "on", {}, { room: null }),
    thing("sensor.bad", "low", {}, { badge: true, show: "never" }),
  ];
  assert.deepEqual(roomLineup(things), [1, 0, 1, undefined, undefined, undefined, undefined, 3]);
  const dead = [thing("light.gone", "unavailable"), thing("light.kept", "unavailable", {}, { show: "always" }), thing("light.low", "unavailable", {}, { badge: true })];
  assert.deepEqual(roomLineup(dead, true), [undefined, 1, 3], "one that cannot be reached has no icon and no part in the number");
  assert.deepEqual(roomLineup(things, true).slice(0, 4), [1, 1, 1, undefined], "All devices: nothing is quiet");
});

test("a room shows five icons at most: what is open and runs before the lights, warnings and Always on top", () => {
  const lights = Array.from({ length: 8 }, (_, i) => thing(`light.l${i}`, "on"));
  const shown = (list: RoomThing[]) => roomLineup(list).flatMap((v, i) => (v ? [list[i]!.st!.entity_id] : []));
  assert.deepEqual(shown(lights), ["light.l0", "light.l1", "light.l2", "light.l3", "light.l4"]);
  const busy = [...lights, thing("vacuum.v", "cleaning"), thing("binary_sensor.w", "on", { device_class: "window" })];
  assert.deepEqual(shown(busy), ["light.l0", "light.l1", "light.l2", "vacuum.v", "binary_sensor.w"]);
  const asked = [...busy, ...Array.from({ length: 6 }, (_, i) => thing(`sensor.a${i}`, "1", {}, { show: "always" }))];
  assert.equal(shown(asked).length, 6, "all that were asked for, and nothing else");
  assert.equal(roomLineup([...lights, thing("light.k", "on", {}, { room: "kitchen" })])[8], 1, "each room by itself");
});

test("the room's temperature comes from a sensor of its own, else from the thermostat", () => {
  const list = [thing("climate.wall", "heat", { current_temperature: 20 }), thing("sensor.t", "20.5", { device_class: "temperature" }), thing("climate.k", "heat", { current_temperature: 19 }, { room: "kitchen" }), thing("sensor.x", "unknown", { device_class: "temperature" }, { room: "hall" })];
  assert.deepEqual([...roomTemps(list)], [["lounge", 1], ["kitchen", 2]]);
});

test("up to three lit lamps have an icon each; more share one, and the number counts the other devices only (#802)", () => {
  const lamps = (n: number) => Array.from({ length: n }, (_, i) => thing(`light.l${i}`, "on"));
  assert.equal(lampsTogether(lamps(3)).size, 0);
  assert.deepEqual([...lampsTogether(lamps(4))], [["lounge", [0, 1, 2, 3]]]);
  const things = [...lamps(13), thing("light.off", "off"), thing("light.mine", "on", {}, { show: "always" }), thing("sensor.t", "20"), thing("media_player.tv", "playing", { media_title: "Film" }), thing("light.k", "on", {}, { room: "kitchen" })];
  const together = lampsTogether(things);
  assert.deepEqual([...together.keys()], ["lounge"]);
  assert.equal(together.get("lounge")!.length, 13);
  assert.deepEqual(roomLineup(things, false, together), [...Array(14).fill(undefined), 1, 0, 1, 1], "one set to Always keeps its own icon, the off lamp is in the lights' list");
  const busy = [...lamps(4), ...Array.from({ length: 6 }, (_, i) => thing(`vacuum.v${i}`, "cleaning"))];
  assert.equal(roomLineup(busy, false, lampsTogether(busy)).filter(Boolean).length, 4, "with the lamps' icon five in all");
  assert.equal(lampsTogether([...lamps(3), thing("light.group", "on")], (ids) => ids.filter((id) => id !== "light.group")).size, 0, "a group is no fourth lamp");
  assert.equal(lampsTogether([...lamps(3), thing("light.never", "on", {}, { show: "never" }), thing("light.rule", "on", {}, { rule: false })]).size, 0);
});

test("the icon for many lamps stands in their middle, says how many, and only in its room", () => {
  const at = (x: number, z: number) => ({ id: `light.${x}`, floorId: "f", roomId: "r", x, z, y: 2 }) as DeviceMarker;
  const pin = lampsPin("r", [at(0, 0), at(2, 0), at(4, 6), at(6, 2)], 13, "Lights", "<svg/>");
  assert.deepEqual([pin.x, pin.z, pin.y, pin.text, pin.pin, pin.zone, pin.matter, pin.glow], [3, 2, 2, "13", false, "r", 1, null]);
  assert.equal(lampsRoom(pin.id), "r");
  assert.equal(lampsRoom("light.lounge"), null);
});
