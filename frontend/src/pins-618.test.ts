// Every entity domain worth a pin on a home plan (#618): its kind, icon, panel group, short state text, glow and what a
// tap does. Helpers and settings are placed one by one, never by "Place all"; people and trackers stay presence's.

import assert from "node:assert/strict";
import { test } from "node:test";
import { areaEntities, autoPlaceable, defaultHeight, isActive, isPlaceable, kindOf, KIND_ORDER, tapAction, unassignedEntities, type DeviceKind } from "./devices.ts";
import { iconPath } from "./icons.ts";
import { stateText } from "./markers.ts";
import { panelGroup } from "./panel-layout.ts";
import { formatTime, timeStyleOf } from "./time-text.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes });

function hassWith(states: HassEntity[] = [], extra: Partial<HomeAssistant> = {}): HomeAssistant {
  return {
    language: "en",
    connection: {} as HomeAssistant["connection"],
    callWS: async () => undefined as never,
    callService: async () => undefined,
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    ...extra,
  } as HomeAssistant;
}

/** Domain → [kind, tap action, placed by "Place all"]. */
const DOMAINS: Record<string, [DeviceKind, "toggle" | "press" | "more_info", boolean]> = {
  humidifier: ["humidifier", "toggle", true],
  valve: ["valve", "toggle", true],
  water_heater: ["water_heater", "more_info", true],
  vacuum: ["vacuum", "more_info", true],
  lawn_mower: ["mower", "more_info", true],
  alarm_control_panel: ["alarm", "more_info", true],
  siren: ["siren", "more_info", true],
  remote: ["remote", "toggle", true],
  button: ["button", "press", false],
  input_button: ["button", "press", false],
  number: ["number", "more_info", false],
  input_number: ["number", "more_info", false],
  select: ["select", "more_info", false],
  input_select: ["select", "more_info", false],
  text: ["text", "more_info", false],
  input_text: ["text", "more_info", false],
  update: ["update", "more_info", false],
  event: ["event", "more_info", false],
  todo: ["todo", "more_info", false],
  timer: ["timer", "more_info", false],
  weather: ["weather", "more_info", true],
  air_quality: ["air", "more_info", true],
  image: ["image", "more_info", false],
};

test("every new domain has a kind, an icon, a panel group, a sort place and a tap action (#618)", () => {
  for (const [domain, [kind, action, auto]] of Object.entries(DOMAINS)) {
    const id = `${domain}.sample`;
    assert.equal(kindOf(id), kind, domain);
    assert.ok(isPlaceable(kind), `${domain} is placeable`);
    assert.equal(autoPlaceable(kind), auto, `${domain} by "Place all"`);
    assert.equal(tapAction(id), action, `${domain} tap`);
    assert.match(iconPath(kind), /^M[\d.]/, `${domain} icon`);
    assert.ok(panelGroup(kind), `${domain} panel group`);
    assert.ok(KIND_ORDER.includes(kind), `${domain} sort place`);
    assert.ok(Number.isFinite(defaultHeight(kind, 2.5)), `${domain} height`);
  }
  // the first kinds keep what they did
  assert.equal(tapAction("light.a"), "toggle");
  assert.equal(tapAction("cover.a"), "more_info");
  assert.ok(autoPlaceable("light"));
  assert.ok(!autoPlaceable("scene"));
  assert.ok(!autoPlaceable(null));
  // robots sit low, a siren high on the wall
  assert.ok(defaultHeight("vacuum", 2.5) < 0.5);
  assert.ok(defaultHeight("siren", 2.5) > 2);
});

test("people and trackers stay presence avatars, not pins (#618)", () => {
  assert.equal(kindOf("person.anna"), null);
  assert.equal(kindOf("device_tracker.phone"), null);
  assert.equal(kindOf("automation.x"), null);
});

test("short state texts of the new kinds (#618)", () => {
  const hass = hassWith([], { config: { unit_system: { temperature: "°C" } } } as never);
  // humidifier: its target humidity while on
  assert.equal(stateText(hass, st("humidifier.h", "on", { humidity: 45 })), "45 %");
  assert.equal(stateText(hass, st("humidifier.h", "on")), "On");
  assert.equal(stateText(hass, st("humidifier.h", "off", { humidity: 45 })), "Off");
  // valve: its position, else its state
  assert.equal(stateText(hass, st("valve.v", "open", { current_position: 40 })), "40 %");
  assert.equal(stateText(hass, st("valve.v", "closing", { current_position: 40 })), "Closing");
  assert.equal(stateText(hass, st("valve.v", "closed")), "Closed");
  // water heater: its water temperature (else the target), in Home Assistant's unit
  assert.equal(stateText(hass, st("water_heater.w", "eco", { current_temperature: 52, temperature: 55 })), "52 °C");
  assert.equal(stateText(hass, st("water_heater.w", "electric", { temperature: 55 })), "55 °C");
  assert.equal(stateText(hass, st("water_heater.w", "off", { current_temperature: 30 })), "30 °C · Off");
  // states without a text of ours are made readable
  assert.equal(stateText(hass, st("alarm_control_panel.a", "armed_away")), "Armed away");
  assert.equal(stateText(hass, st("vacuum.r", "docked")), "Docked");
  assert.equal(stateText(hass, st("lawn_mower.m", "mowing")), "Mowing");
  assert.equal(stateText(hass, st("select.mode", "Night")), "Night");
  assert.equal(stateText(hass, st("siren.s", "on")), "On");
  assert.equal(stateText(hass, st("remote.tv", "off")), "Off");
  // number: the value with its unit
  assert.equal(stateText(hass, st("number.n", "21.5", { unit_of_measurement: "°C" })), "21.5 °C");
  assert.equal(stateText(hass, st("input_number.n", "3")), "3");
  // text: cut to fit a pin
  assert.equal(stateText(hass, st("input_text.t", "Hello")), "Hello");
  assert.equal(stateText(hass, st("text.t", "x".repeat(40))).length, 24);
  // update: the version waiting, else the one installed
  assert.equal(stateText(hass, st("update.fw", "on", { installed_version: "1.0", latest_version: "1.2" })), "↑ 1.2");
  assert.equal(stateText(hass, st("update.fw", "off", { installed_version: "1.2", latest_version: "1.2" })), "1.2");
  // event: what happened last
  assert.equal(stateText(hass, st("event.doorbell", "2026-12-09T10:00:00Z", { event_type: "ring" })), "Ring");
  assert.equal(stateText(hass, st("event.doorbell", "unknown")), "", "never fired: no text, not \"unavailable\"");
  assert.equal(stateText(hass, st("event.doorbell", "unavailable")), "Unavailable");
  // to-do list: how many are open
  assert.equal(stateText(hass, st("todo.shopping", "3")), "3 to do");
  // timer: until when, not a countdown (no redraw every second)
  const end = "2026-12-09T14:05:00Z";
  assert.equal(stateText(hass, st("timer.oven", "active", { finishes_at: end })), `until ${formatTime(Date.parse(end), timeStyleOf(hass))}`);
  assert.equal(stateText(hass, st("timer.oven", "idle")), "Idle");
  assert.equal(stateText(hass, st("timer.oven", "paused")), "Paused");
  // weather: the temperature and the condition
  assert.equal(stateText(hass, st("weather.home", "partlycloudy", { temperature: 7.4, temperature_unit: "°C" })), "7 °C · Partlycloudy");
  // air quality: PM2.5
  assert.equal(stateText(hass, st("air_quality.a", "12")), "12 µg/m³");
  // buttons and pictures carry no text
  assert.equal(stateText(hass, st("button.b", "2026-12-09T10:00:00Z")), "");
  assert.equal(stateText(hass, st("image.i", "2026-12-09T10:00:00Z")), "");
});

test("Home Assistant's own words win where it has them (#618)", () => {
  const hass = hassWith([], {
    formatEntityState: (s: HassEntity) => (s.state === "armed_night" ? "Armed night" : s.state === "partlycloudy" ? "Partly cloudy" : `HA ${s.state}`),
    formatEntityAttributeValue: (_s: HassEntity, attr: string) => (attr === "event_type" ? "Doorbell rang" : ""),
  } as never);
  assert.equal(stateText(hass, st("alarm_control_panel.a", "armed_night")), "Armed night");
  assert.equal(stateText(hass, st("weather.home", "partlycloudy", { temperature: 7 })), "7 °C · Partly cloudy");
  assert.equal(stateText(hass, st("event.doorbell", "2026-12-09T10:00:00Z", { event_type: "ring" })), "Doorbell rang");
  // a formatter that throws (an older Home Assistant) falls back to our text
  const broken = hassWith([], { formatEntityState: () => { throw new Error("old"); } } as never);
  assert.equal(stateText(broken, st("vacuum.r", "returning")), "Returning");
});

test("the glow of the new kinds (#618)", () => {
  assert.ok(isActive(st("humidifier.h", "on")));
  assert.ok(!isActive(st("humidifier.h", "off")));
  assert.ok(isActive(st("valve.v", "open")));
  assert.ok(isActive(st("valve.v", "opening")));
  assert.ok(!isActive(st("valve.v", "closed")));
  assert.ok(isActive(st("water_heater.w", "eco")));
  assert.ok(!isActive(st("water_heater.w", "off")));
  assert.ok(isActive(st("alarm_control_panel.a", "armed_home")));
  assert.ok(isActive(st("alarm_control_panel.a", "triggered")));
  assert.ok(!isActive(st("alarm_control_panel.a", "disarmed")));
  assert.ok(!isActive(st("alarm_control_panel.a", "unavailable")));
  assert.ok(isActive(st("siren.s", "on")));
  assert.ok(isActive(st("remote.tv", "on")));
  assert.ok(isActive(st("update.fw", "on")));
  assert.ok(!isActive(st("update.fw", "off")));
  assert.ok(isActive(st("timer.t", "active")));
  assert.ok(!isActive(st("timer.t", "paused")));
  assert.ok(!isActive(st("weather.home", "sunny")));
  assert.ok(isActive(st("vacuum.r", "cleaning")));
});

test("the new kinds reach the device panel, the unplaced list and the area's list (#618)", () => {
  const entity = (entity_id: string, extra: Record<string, unknown> = {}) => ({ entity_id, area_id: "hall", ...extra });
  const hass = hassWith(
    [
      st("alarm_control_panel.house", "disarmed"),
      st("valve.water_main", "open"),
      st("button.restart", "unknown"),
      st("vacuum.robot", "docked"),
      st("weather.home", "sunny", { temperature: 5 }),
      st("todo.shopping", "2"),
      st("person.anna", "home"),
    ],
    {
      areas: { hall: { area_id: "hall", name: "Hall" } },
      entities: {
        "alarm_control_panel.house": entity("alarm_control_panel.house"),
        "valve.water_main": entity("valve.water_main"),
        // a device's restart button is a config entity: never listed
        "button.restart": entity("button.restart", { entity_category: "config" }),
        "vacuum.robot": entity("vacuum.robot"),
        "weather.home": { entity_id: "weather.home" },
        "todo.shopping": { entity_id: "todo.shopping" },
        "person.anna": { entity_id: "person.anna" },
      },
    } as never,
  );
  assert.deepEqual(areaEntities(hass, "hall"), ["valve.water_main", "vacuum.robot", "alarm_control_panel.house"]);
  // without an area: the weather and the shopping list can be placed by hand; a person never
  assert.deepEqual(unassignedEntities(hass), ["weather.home", "todo.shopping"]);
});
