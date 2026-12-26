// The device health layer (#619): linking battery sensors and update entities to placed devices through the registry,
// the battery threshold, the minutes before an unavailable device counts, the order of the list, the settings rows,
// the "What's going on?" line, and that the layer is a chunk of its own.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { compareIssues, healthBadges, healthOf, healthReport, isDown, linkedHealthEntities, type HealthIssue } from "./health.ts";
import { HEALTH_BATTERY_DEFAULT, HEALTH_MINUTES_DEFAULT, healthBattery, healthMinutes } from "./health-pref.ts";
import { nowItems, type NowInput, type NowWords } from "./now.ts";
import { viewSections, viewSetting } from "./settings/view-settings.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const NOW = Date.parse("2026-12-09T12:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const limits = { battery: 20, minutes: 5 };

function st(entity_id: string, state: string, attributes: Record<string, unknown> = {}, changedMin = 60): HassEntity {
  return { entity_id, state, attributes, last_changed: ago(changedMin) };
}

/** A small house: a motion sensor with a low battery, a door sensor fine, a lamp with an update, a plug down. */
function hass(extra: HassEntity[] = []): HomeAssistant {
  const states = [
    st("binary_sensor.hall_motion", "off", { device_class: "motion" }),
    st("sensor.hall_motion_battery", "12", { device_class: "battery", unit_of_measurement: "%" }),
    st("binary_sensor.front_door", "off", { device_class: "door" }),
    st("sensor.front_door_battery", "85", { device_class: "battery", unit_of_measurement: "%" }),
    st("light.lounge", "on"),
    st("update.lounge_firmware", "on", { latest_version: "2.4.1", in_progress: false }),
    st("switch.kettle", "unavailable", {}, 30),
    st("binary_sensor.window_battery_low", "on", { device_class: "battery" }),
    st("binary_sensor.window", "off", { device_class: "window" }),
    st("sensor.unlinked_battery", "3", { device_class: "battery", unit_of_measurement: "%" }),
    ...extra,
  ];
  const dev: Record<string, string> = {
    "binary_sensor.hall_motion": "d_motion",
    "sensor.hall_motion_battery": "d_motion",
    "binary_sensor.front_door": "d_door",
    "sensor.front_door_battery": "d_door",
    "light.lounge": "d_lamp",
    "update.lounge_firmware": "d_lamp",
    "switch.kettle": "d_kettle",
    "binary_sensor.window": "d_window",
    "binary_sensor.window_battery_low": "d_window",
  };
  return {
    language: "en",
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    entities: Object.fromEntries(states.map((s) => [s.entity_id, { entity_id: s.entity_id, device_id: dev[s.entity_id] ?? null }])),
    devices: {},
    connection: {} as HomeAssistant["connection"],
    callWS: async () => undefined as never,
    callService: async () => undefined,
  };
}

test("battery sensors and update entities are linked to the placed entity through its device", () => {
  const h = hass();
  assert.deepEqual(linkedHealthEntities(h, "binary_sensor.hall_motion"), { device: "d_motion", batteries: ["sensor.hall_motion_battery"], updates: [] });
  assert.deepEqual(linkedHealthEntities(h, "light.lounge"), { device: "d_lamp", batteries: [], updates: ["update.lounge_firmware"] });
  // a battery sensor of another device (or of none) is never linked
  assert.deepEqual(linkedHealthEntities(h, "switch.kettle").batteries, []);
  // a placed battery sensor speaks for itself
  assert.deepEqual(linkedHealthEntities(h, "sensor.unlinked_battery").batteries, ["sensor.unlinked_battery"]);
});

test("a battery is low below the threshold; a binary battery sensor that is on is low", () => {
  const h = hass();
  assert.deepEqual(healthOf(h, "binary_sensor.hall_motion", limits, NOW).map((i) => [i.kind, i.level, i.source]), [["battery", 12, "sensor.hall_motion_battery"]]);
  assert.deepEqual(healthOf(h, "binary_sensor.front_door", limits, NOW), [], "85 % is fine");
  assert.deepEqual(healthOf(h, "binary_sensor.front_door", { ...limits, battery: 90 }, NOW).map((i) => i.level), [85], "the threshold is a setting");
  assert.deepEqual(healthOf(h, "binary_sensor.hall_motion", { ...limits, battery: 12 }, NOW), [], "at the threshold is not below it");
  assert.deepEqual(healthOf(h, "binary_sensor.window", limits, NOW).map((i) => [i.kind, i.level]), [["battery", null]]);
  // a battery sensor that is itself unavailable says nothing about the charge
  const off = hass([st("sensor.hall_motion_battery", "unavailable", { device_class: "battery", unit_of_measurement: "%" })]);
  assert.deepEqual(healthOf(off, "binary_sensor.hall_motion", limits, NOW), []);
  // a battery in volts is no percentage
  const volts = hass([st("sensor.hall_motion_battery", "3.0", { device_class: "battery", unit_of_measurement: "V" })]);
  assert.deepEqual(healthOf(volts, "binary_sensor.hall_motion", limits, NOW), []);
});

test("an update waits while its entity is on; installing is told apart", () => {
  const h = hass();
  assert.deepEqual(healthOf(h, "light.lounge", limits, NOW).map((i) => [i.kind, i.installing, i.version]), [["update", false, "2.4.1"]]);
  const busy = hass([st("update.lounge_firmware", "on", { latest_version: "2.4.1", in_progress: 40 })]);
  assert.equal(healthOf(busy, "light.lounge", limits, NOW)[0]?.installing, true);
  assert.equal(healthBadges(healthReport(busy, ["light.lounge"], limits, NOW)).get("light.lounge"), "updating");
  const none = hass([st("update.lounge_firmware", "off")]);
  assert.deepEqual(healthOf(none, "light.lounge", limits, NOW), []);
});

test("unavailable or unknown counts only after the set minutes, and the view is told when to look again", () => {
  const h = hass([st("switch.kettle", "unavailable", {}, 2)]);
  const next = { at: null as number | null };
  assert.deepEqual(healthOf(h, "switch.kettle", limits, NOW, next), [], "2 minutes is a short drop");
  assert.equal(next.at, NOW + 3 * 60_000, "it counts 3 minutes from now");
  assert.equal(healthReport(h, ["switch.kettle"], limits, NOW).next, NOW + 3 * 60_000);
  assert.deepEqual(healthOf(h, "switch.kettle", { ...limits, minutes: 1 }, NOW).map((i) => i.kind), ["unavailable"], "the minutes are a setting");
  const long = healthOf(hass(), "switch.kettle", limits, NOW);
  assert.deepEqual(long.map((i) => [i.kind, i.since]), [["unavailable", NOW - 30 * 60_000]]);
  assert.equal(isDown(st("sensor.temp", "unknown")), true);
  // a button never pressed is "unknown" by nature
  assert.equal(isDown(st("button.restart", "unknown")), false);
  assert.equal(isDown(st("event.doorbell", "unknown")), false);
});

test("the list is sorted by severity: unavailable, then the emptiest battery, then updates (installing last)", () => {
  const issue = (kind: HealthIssue["kind"], entity: string, more: Partial<HealthIssue> = {}): HealthIssue => ({ kind, entity, device: null, source: entity, level: null, since: null, installing: false, version: null, ...more });
  const list = [
    issue("update", "a.installing", { installing: true }),
    issue("battery", "b.forty", { level: 40 }),
    issue("update", "c.waiting"),
    issue("battery", "d.binary"),
    issue("unavailable", "e.new", { since: NOW - 10 * 60_000 }),
    issue("battery", "f.five", { level: 5 }),
    issue("unavailable", "g.old", { since: NOW - 100 * 60_000 }),
  ].sort(compareIssues);
  assert.deepEqual(list.map((i) => i.entity), ["g.old", "e.new", "d.binary", "f.five", "b.forty", "c.waiting", "a.installing"]);
});

test("the report: one line per device and kind, counts, badges and the entities to watch", () => {
  const h = hass([st("light.lounge_2", "on")]);
  h.entities!["light.lounge_2"] = { entity_id: "light.lounge_2", device_id: "d_lamp" };
  const placed = ["binary_sensor.hall_motion", "binary_sensor.front_door", "light.lounge", "light.lounge_2", "switch.kettle", "binary_sensor.window", "lock:front"];
  const r = healthReport(h, placed, limits, NOW);
  assert.deepEqual(r.list.map((i) => [i.kind, i.entity]), [
    ["unavailable", "switch.kettle"],
    ["battery", "binary_sensor.window"],
    ["battery", "binary_sensor.hall_motion"],
    ["update", "light.lounge"],
  ]);
  assert.deepEqual(r.counts, { unavailable: 1, battery: 2, update: 1 });
  const badges = healthBadges(r);
  assert.equal(badges.get("light.lounge_2"), "update", "every pin of the device gets the badge");
  assert.equal(badges.get("binary_sensor.front_door"), undefined);
  assert.equal(badges.get("switch.kettle"), "unavailable");
  assert.ok(r.watched.includes("sensor.front_door_battery") && r.watched.includes("update.lounge_firmware"));
  assert.ok(!r.watched.includes("binary_sensor.hall_motion"), "the placed entities are watched already");
  // an unavailable device with a low battery shows the worse first
  const both = hass([st("binary_sensor.hall_motion", "unavailable", {}, 60)]);
  assert.deepEqual(healthOf(both, "binary_sensor.hall_motion", limits, NOW).map((i) => i.kind), ["unavailable", "battery"]);
});

test("the limits are device settings with defaults, offered in the View panel", () => {
  assert.equal(healthBattery(null), HEALTH_BATTERY_DEFAULT);
  assert.equal(healthBattery("35"), 35);
  assert.equal(healthBattery("500"), 99);
  assert.equal(healthBattery("abc"), HEALTH_BATTERY_DEFAULT);
  assert.equal(healthMinutes(null), HEALTH_MINUTES_DEFAULT);
  assert.equal(healthMinutes("0"), 0);
  const store = new Map<string, string>();
  const env = { building: null, hass: undefined, prefs: { get: (k: string) => store.get(k) ?? null, set: (k: string, v: string | null) => void (v === null ? store.delete(k) : store.set(k, v)) } };
  const battery = viewSetting("health_battery")!;
  assert.equal(battery.read(env), 20);
  void battery.write?.(env, 30 as never);
  assert.equal(store.get("health_battery"), "30");
  assert.equal(battery.read(env), 30);
  assert.equal(viewSetting("health")!.read(env), false, "off by default");
  const extra = viewSections({ floors: 1, floorOpen: false, roof: false, plan2d: false, kiosk: false }).find((s) => s.id === "extra")!;
  assert.ok(extra.rows.some((r) => r.id === "health"));
});

test("\"What's going on?\" gets one quiet line for the devices that need a look", () => {
  const input: NowInput = { alerts: [], openings: [], unlocked: [], people: [], household: [], lights: [], energy: null, cars: [], away: false, health: [
    { name: "Kettle", text: "Unavailable", entity: "switch.kettle" },
    { name: "Hall motion", text: "Battery 12 %", entity: "binary_sensor.hall_motion" },
  ] };
  const words = { open: String, tilted: "", unlocked: String, home: "", away: "", nobodyHome: "", lights: String, energyUse: "", energySolar: "", energyGrid: "", energyFeed: "", battery: "", charging: "", carAway: "", calm: "All well", calmDetail: "", watts: String, health: (n: number) => `${n} devices` } as NowWords;
  const items = nowItems(input, words);
  const line = items.find((i) => i.kind === "health")!;
  assert.equal(line.title, "2 devices");
  assert.equal(line.level, 0, "never a warning");
  assert.deepEqual(line.targets.map((t) => t.entity), ["switch.kettle", "binary_sensor.hall_motion"]);
  assert.equal(items[0].kind, "calm", "all is still well");
});

test("the layer is a chunk of its own: the 3D view loads it only while the layer is on", () => {
  const view = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
  assert.ok(!/^import [^\n]*from "(\.\/health-panel|\.\.\/health)\.ts"/m.test(view.replace(/^import type [^\n]*$/gm, "")), "no static import of the layer's code");
  assert.match(view, /guardImport\(import\("\.\/health-panel\.ts"\)\)/);
  const panel = readFileSync(new URL("./panel.ts", import.meta.url), "utf8");
  assert.ok(!/from "\.\/health\.ts"/.test(panel));
});
