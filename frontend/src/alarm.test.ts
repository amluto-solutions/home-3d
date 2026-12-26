import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALARM_AMBER,
  ALARM_GREEN,
  ALARM_GREY,
  ALARM_RED,
  alarmCallData,
  alarmColour,
  alarmPhase,
  alarmPulses,
  alarmReport,
  alarmService,
  armedRooms,
  armModeOf,
  cleanZones,
  codeKind,
  codeNeeded,
  pickPanel,
  presetZone,
  sensorCounts,
  sensorKind,
  supportedModes,
  triggerSensor,
  zoneRooms,
  type AlarmSpot,
  type AlarmZone,
} from "./alarm.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const T0 = Date.parse("2026-12-10T20:00:00Z");
const at = (s: number) => new Date(T0 + s * 1000).toISOString();
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}, changed = 0): HassEntity => ({ entity_id, state, attributes, last_changed: at(changed), last_updated: at(changed) });
const hassOf = (states: HassEntity[], entities: HomeAssistant["entities"] = {}): HomeAssistant => ({ states: Object.fromEntries(states.map((s) => [s.entity_id, s])), entities }) as unknown as HomeAssistant;
const spot = (entity: string, roomId: string | null, floorId = "g"): AlarmSpot => ({ entity, floorId, roomId, x: 0, y: 1, z: 0 });

const door = (id: string, on: boolean, changed = 0) => st(`binary_sensor.${id}`, on ? "on" : "off", { device_class: "door" }, changed);
const win = (id: string, on: boolean, changed = 0) => st(`binary_sensor.${id}`, on ? "on" : "off", { device_class: "window" }, changed);
const pir = (id: string, on: boolean, changed = 0) => st(`binary_sensor.${id}`, on ? "on" : "off", { device_class: "motion" }, changed);
const ALL = 1 | 2 | 4 | 32;

test("state colours follow the alarm keypad: green, amber, red; red pulses only when it counts down or goes off", () => {
  assert.deepEqual(alarmColour("disarmed"), ALARM_GREEN);
  assert.deepEqual(alarmColour("armed_home"), ALARM_AMBER);
  assert.deepEqual(alarmColour("armed_night"), ALARM_AMBER);
  assert.deepEqual(alarmColour("armed_vacation"), ALARM_AMBER);
  assert.deepEqual(alarmColour("armed_custom_bypass"), ALARM_AMBER);
  assert.deepEqual(alarmColour("armed_away"), ALARM_RED);
  assert.deepEqual(alarmColour("arming"), ALARM_AMBER);
  assert.deepEqual(alarmColour("pending"), ALARM_AMBER);
  assert.deepEqual(alarmColour("triggered"), ALARM_RED);
  assert.deepEqual(alarmColour("unavailable"), ALARM_GREY);
  assert.deepEqual(alarmColour(undefined), ALARM_GREY);
  assert.equal(alarmPulses("armed_away"), false, "steady red is not the pulsing one");
  assert.equal(alarmPulses("triggered"), true);
  assert.equal(alarmPulses("arming"), true);
  assert.equal(alarmPulses("pending"), true);
  assert.equal(alarmPulses("disarmed"), false);
  assert.equal(alarmPhase("armed_night"), "armed");
  assert.equal(alarmPhase("something_new"), "unknown");
});

test("the arm mode while arming, pending or triggered comes from the panel's attributes (manual alarm and Alarmo)", () => {
  assert.equal(armModeOf(st("alarm_control_panel.a", "armed_night")), "night");
  // the manual alarm: next_state while arming, previous_state while pending and triggered
  assert.equal(armModeOf(st("alarm_control_panel.a", "arming", { next_state: "armed_away", previous_state: "disarmed" })), "away");
  assert.equal(armModeOf(st("alarm_control_panel.a", "pending", { next_state: "triggered", previous_state: "armed_home" })), "home");
  // Alarmo: arm_mode
  assert.equal(armModeOf(st("alarm_control_panel.a", "triggered", { arm_mode: "armed_vacation" })), "vacation");
  assert.equal(armModeOf(st("alarm_control_panel.a", "triggered")), null);
  assert.equal(armModeOf(undefined), null);
});

test("arm modes from supported_features; codes asked as the panel says (code_arm_required)", () => {
  assert.deepEqual(supportedModes(st("alarm_control_panel.a", "disarmed", { supported_features: 1 | 2 | 4 | 16 | 32 })), ["home", "away", "night", "vacation", "custom_bypass"]);
  assert.deepEqual(supportedModes(st("alarm_control_panel.a", "disarmed", { supported_features: 3 })), ["home", "away"]);
  assert.deepEqual(supportedModes(st("alarm_control_panel.a", "disarmed")), ["home", "away"]);
  const pad = st("alarm_control_panel.a", "disarmed", { code_format: "number" });
  assert.equal(codeKind(pad), "number");
  assert.equal(codeNeeded(pad, "arm"), true, "code_arm_required is true unless the panel says false");
  assert.equal(codeNeeded(pad, "disarm"), true);
  const free = st("alarm_control_panel.a", "disarmed", { code_format: "text", code_arm_required: false });
  assert.equal(codeKind(free), "text");
  assert.equal(codeNeeded(free, "arm"), false);
  assert.equal(codeNeeded(free, "disarm"), true);
  const none = st("alarm_control_panel.a", "disarmed", { code_format: null });
  assert.equal(codeNeeded(none, "disarm"), false);
  assert.equal(alarmService("away"), "alarm_arm_away");
  assert.equal(alarmService("disarm"), "alarm_disarm");
  assert.deepEqual(alarmCallData("alarm_control_panel.a", null), { entity_id: "alarm_control_panel.a" });
  assert.deepEqual(alarmCallData("alarm_control_panel.a", "1234"), { entity_id: "alarm_control_panel.a", code: "1234" });
});

test("the panel: the chosen one, else placed, else Alarmo's house panel, else the first", () => {
  const states = [st("alarm_control_panel.b", "disarmed"), st("alarm_control_panel.alarmo_upstairs", "disarmed"), st("alarm_control_panel.alarmo", "disarmed")];
  const ents = { "alarm_control_panel.alarmo": { entity_id: "alarm_control_panel.alarmo", platform: "alarmo" }, "alarm_control_panel.alarmo_upstairs": { entity_id: "alarm_control_panel.alarmo_upstairs", platform: "alarmo", area_id: "upstairs" } } as HomeAssistant["entities"];
  const hass = hassOf(states, ents);
  assert.equal(pickPanel(hass, "alarm_control_panel.b", []), "alarm_control_panel.b");
  assert.equal(pickPanel(hass, "alarm_control_panel.gone", ["alarm_control_panel.b"]), "alarm_control_panel.b");
  assert.equal(pickPanel(hass, null, []), "alarm_control_panel.alarmo");
  assert.equal(pickPanel(hassOf([st("alarm_control_panel.z", "disarmed"), st("alarm_control_panel.a", "disarmed")]), null, []), "alarm_control_panel.a");
  assert.equal(pickPanel(hassOf([]), null, []), null);
});

test("sensor kinds by device class", () => {
  assert.equal(sensorKind(door("d", false)), "contact");
  assert.equal(sensorKind(st("binary_sensor.g", "off", { device_class: "garage_door" })), "contact");
  assert.equal(sensorKind(pir("m", false)), "motion");
  assert.equal(sensorKind(st("binary_sensor.o", "off", { device_class: "occupancy" })), "motion");
  assert.equal(sensorKind(st("binary_sensor.s", "off", { device_class: "smoke" })), null);
  assert.equal(sensorKind(st("sensor.door", "on", { device_class: "door" })), null);
});

const ZONES: AlarmZone[] = [
  { id: "perimeter", name: "Perimeter", rooms: ["hall", "lounge", "bed"], modes: ["home", "away", "night", "vacation"], sensors: "contacts" },
  { id: "down", name: "Downstairs", rooms: ["hall", "lounge"], modes: ["away", "night", "vacation"] },
  { id: "up", name: "Upstairs", rooms: ["bed"], modes: ["away", "vacation"] },
];

test("zone and mode mapping: which sensors count in which arm mode", () => {
  // no zones: doors and windows always, motion only away
  assert.equal(sensorCounts("contact", null, "home", null), true);
  assert.equal(sensorCounts("motion", "hall", "home", []), false);
  assert.equal(sensorCounts("motion", "hall", "away", []), true);
  assert.equal(sensorCounts("motion", "hall", "night", []), false);
  // zones: the perimeter guards every door in every mode
  assert.equal(sensorCounts("contact", "bed", "home", ZONES), true);
  // armed home: no motion counts anywhere
  assert.equal(sensorCounts("motion", "lounge", "home", ZONES), false);
  // armed night: downstairs motion counts, upstairs (where people sleep) does not
  assert.equal(sensorCounts("motion", "lounge", "night", ZONES), true);
  assert.equal(sensorCounts("motion", "bed", "night", ZONES), false);
  assert.equal(sensorCounts("motion", "bed", "away", ZONES), true);
  // a room in no zone is not watched; nor a sensor without a room
  assert.equal(sensorCounts("contact", "shed", "away", ZONES), false);
  assert.equal(sensorCounts("contact", null, "away", ZONES), false);
  assert.deepEqual([...armedRooms(ZONES, "night")].sort(), ["hall", "lounge"]);
  assert.deepEqual([...armedRooms(ZONES, "away")].sort(), ["bed", "hall", "lounge"]);
  assert.deepEqual([...armedRooms(ZONES, "home")], [], "a perimeter zone colours no rooms");
  assert.deepEqual([...armedRooms(ZONES, null)], []);
});

test("blocking sensors: open doors and windows and unavailable sensors that count in the mode; active motion does not block", () => {
  const panel = st("alarm_control_panel.house", "disarmed", { supported_features: ALL, code_format: "number" });
  const hass = hassOf([panel, door("front", true), win("bed_window", true), pir("lounge_pir", true), st("binary_sensor.hall_door", "unavailable", { device_class: "door" }), win("shed_window", true), st("binary_sensor.smoke", "on", { device_class: "smoke" })]);
  const spots = [spot("binary_sensor.front", "hall"), spot("binary_sensor.bed_window", "bed", "f"), spot("binary_sensor.lounge_pir", "lounge"), spot("binary_sensor.hall_door", "hall"), spot("binary_sensor.shed_window", "shed"), spot("binary_sensor.smoke", "hall")];
  const r = alarmReport(hass, "alarm_control_panel.house", spots, ZONES);
  assert.equal(r.phase, "disarmed");
  assert.equal(r.mode, null);
  assert.deepEqual(
    r.sensors.map((s) => [s.entity, s.status, s.counts]),
    [
      ["binary_sensor.front", "open", true],
      ["binary_sensor.bed_window", "open", true],
      ["binary_sensor.lounge_pir", "active", true],
      ["binary_sensor.hall_door", "unavailable", true],
      ["binary_sensor.shed_window", "open", false],
    ],
    "the smoke sensor is not an alarm map sensor; the shed is in no zone",
  );
  assert.deepEqual(r.blocking.home, ["binary_sensor.front", "binary_sensor.bed_window", "binary_sensor.hall_door"]);
  assert.deepEqual(r.blocking.away, ["binary_sensor.front", "binary_sensor.bed_window", "binary_sensor.hall_door"]);
  assert.equal(r.trigger, null);
  assert.ok(r.watched.includes("alarm_control_panel.house") && r.watched.includes("binary_sensor.front"));
  // without zones the shed window blocks too
  assert.ok(alarmReport(hass, "alarm_control_panel.house", spots, null).blocking.home!.includes("binary_sensor.shed_window"));
});

test("a motion sensor or camera that is switched off stops nothing; a door without a state may (#864)", () => {
  const hass = hassOf([st("alarm_control_panel.house", "disarmed", { supported_features: ALL }), st("binary_sensor.printer_cam", "unavailable", { device_class: "motion" }), st("binary_sensor.hall_door", "unavailable", { device_class: "door" })]);
  const r = alarmReport(hass, "alarm_control_panel.house", [spot("binary_sensor.printer_cam", "lounge"), spot("binary_sensor.hall_door", "hall")], null);
  assert.deepEqual(r.blocking.away, ["binary_sensor.hall_door"]);
});

test("Alarmo: open_sensors block (even off the plan), bypassed sensors never do", () => {
  const panel = st("alarm_control_panel.alarmo", "disarmed", { supported_features: 3, open_sensors: { "binary_sensor.back_door": "on", "binary_sensor.garage": "on" }, bypassed_sensors: ["binary_sensor.front"] });
  const hass = hassOf([panel, door("front", true), door("back_door", true), st("binary_sensor.garage", "on", { device_class: "garage_door" })]);
  const r = alarmReport(hass, "alarm_control_panel.alarmo", [spot("binary_sensor.front", "hall"), spot("binary_sensor.back_door", "kitchen")], null);
  assert.deepEqual(r.blocking.away, ["binary_sensor.back_door", "binary_sensor.garage"]);
  const garage = r.sensors.find((s) => s.entity === "binary_sensor.garage")!;
  assert.equal(garage.spot, null, "listed although it is not on the plan");
  assert.equal(garage.status, "open");
});

test("the sensor that set it off: Alarmo's list, changed_by, else the last opened before the alarm", () => {
  const sensors = ["binary_sensor.front", "binary_sensor.back", "binary_sensor.lounge_pir"];
  const base = [door("front", true, -120), door("back", true, -31), pir("lounge_pir", true, 10)];
  // manual alarm: the back door opened 31 s before (the entry delay), the motion after the alarm went off
  const manual = st("alarm_control_panel.house", "triggered", { previous_state: "armed_away", changed_by: null }, 0);
  assert.equal(triggerSensor(hassOf([manual, ...base]), manual, sensors), "binary_sensor.back");
  // changed_by naming the sensor (id or name)
  const byId = st("alarm_control_panel.house", "triggered", { changed_by: "binary_sensor.front" });
  assert.equal(triggerSensor(hassOf([byId, ...base]), byId, sensors), "binary_sensor.front");
  const named = st("alarm_control_panel.house", "triggered", { changed_by: "Lounge motion" });
  const withName = [...base.slice(0, 2), st("binary_sensor.lounge_pir", "on", { device_class: "motion", friendly_name: "Lounge motion" }, 10)];
  assert.equal(triggerSensor(hassOf([named, ...withName]), named, sensors), "binary_sensor.lounge_pir");
  // Alarmo
  const alarmo = st("alarm_control_panel.alarmo", "triggered", { open_sensors: { "binary_sensor.front": "on" } });
  assert.equal(triggerSensor(hassOf([alarmo, ...base]), alarmo, sensors), "binary_sensor.front");
  // nothing open: a panic button
  const panic = st("alarm_control_panel.house", "triggered");
  assert.equal(triggerSensor(hassOf([panic, door("front", false)]), panic, ["binary_sensor.front"]), null);
  // only after the alarm: the first open one
  assert.equal(triggerSensor(hassOf([manual, pir("lounge_pir", true, 10)]), manual, ["binary_sensor.lounge_pir"]), "binary_sensor.lounge_pir");
  // not triggered: none
  assert.equal(triggerSensor(hassOf([...base]), st("alarm_control_panel.house", "armed_away"), sensors), null);
  // in the report the trigger is red, the rest of the open ones amber
  const r = alarmReport(hassOf([manual, ...base]), "alarm_control_panel.house", sensors.map((e) => spot(e, "hall")), null);
  assert.equal(r.trigger, "binary_sensor.back");
  assert.deepEqual(
    r.sensors.map((s) => s.status),
    ["open", "triggered", "active"],
  );
  assert.equal(r.mode, "away");
});

test("zones colour their rooms by their own panel (an Alarmo area) or the house's", () => {
  const zones: AlarmZone[] = [...ZONES, { id: "garage", name: "Garage", rooms: ["garage"], modes: ["away"], panel: "alarm_control_panel.garage" }];
  const hass = hassOf([st("alarm_control_panel.house", "armed_night"), st("alarm_control_panel.garage", "triggered", { arm_mode: "armed_away" })]);
  const rooms = zoneRooms(hass, "alarm_control_panel.house", zones);
  assert.deepEqual([...rooms.keys()].sort(), ["garage", "hall", "lounge"]);
  assert.deepEqual(rooms.get("hall"), { colour: ALARM_AMBER, pulse: false });
  assert.deepEqual(rooms.get("garage"), { colour: ALARM_RED, pulse: true });
  assert.equal(zoneRooms(hassOf([st("alarm_control_panel.house", "disarmed")]), "alarm_control_panel.house", ZONES).size, 0);
});

test("zone presets and the copy that is saved", () => {
  const floors = [
    { id: "f1", elevation: 2.7, rooms: [{ id: "bed" }, { id: "bath" }] },
    { id: "g", elevation: 0, rooms: [{ id: "hall" }, { id: "lounge" }] },
  ];
  assert.deepEqual(presetZone("perimeter", floors, "z1", "Perimeter"), { id: "z1", name: "Perimeter", rooms: ["hall", "lounge", "bed", "bath"], modes: ["home", "away", "night", "vacation"], sensors: "contacts" });
  assert.deepEqual(presetZone("downstairs", floors, "z2", "Downstairs").rooms, ["hall", "lounge"]);
  assert.deepEqual(presetZone("downstairs", floors, "z2", "Downstairs").modes, ["away", "night", "vacation"]);
  assert.deepEqual(presetZone("upstairs", floors, "z3", "Upstairs").rooms, ["bed", "bath"]);
  assert.deepEqual(cleanZones([{ id: "a", name: "  ", rooms: ["x", "x"], modes: ["night", "home", "bogus" as never], sensors: "all", panel: null }]), [{ id: "a", name: "a", rooms: ["x"], modes: ["home", "night"] }]);
});

test("the outline: the outer walls only, the ground glow on the lowest floor only; the pulse eases at both ends", async () => {
  const { pushOutline, ripple, swell, Tris } = await import("./alarm-draw.ts");
  const walls = [
    { a: [0, 0] as [number, number], b: [4, 0] as [number, number], right: 0.15, exterior: true },
    { a: [0, 2] as [number, number], b: [4, 2] as [number, number], right: 0.05, exterior: false },
    { a: [4, 0] as [number, number], b: [4, 3] as [number, number], right: 0.15, exterior: true, free: "w1" },
  ];
  const upper = new Tris();
  pushOutline(upper, walls, ALARM_RED, false);
  assert.equal(upper.count, 2, "one band: the inner wall and the free wall are left out");
  const lowest = new Tris();
  pushOutline(lowest, walls, ALARM_RED, true);
  assert.equal(lowest.count, 4, "the band and the glow on the ground");
  // the band stands outside the wall: the room is on the left of a -> b, so outside is -z here
  const zs = upper.pos.filter((_, i) => i % 3 === 2);
  assert.ok(zs.every((z) => z < -0.15), "outside the wall's outer face");
  // the pulse starts and ends at rest without a jump, and is full half way
  assert.ok(swell(0) < 1e-9 && Math.abs(swell(700) - 1) < 1e-9 && swell(1399) < 0.001);
  assert.ok(Math.abs(swell(350) - 0.5) < 1e-9);
  // the ripple grows fast then slows (ease out) and fades out
  assert.ok(ripple(0).scale < ripple(0.5).scale && ripple(0.5).scale < ripple(1).scale);
  assert.ok(ripple(0.5).scale - ripple(0).scale > ripple(1).scale - ripple(0.5).scale);
  assert.equal(ripple(1).alpha, 0);
});
