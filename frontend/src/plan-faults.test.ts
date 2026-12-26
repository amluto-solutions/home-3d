import assert from "node:assert/strict";
import { test } from "node:test";
import { alertEntities, alertSources, findAlerts, handAlarm } from "./alerts.ts";
import { emptyBuilding, newFloor, type Building, type Furniture, type Opening, type Room } from "./model.ts";
import { goneLinks, keepLinks, looksLikeNoRoom, pathFix, planFaults, repairPath, replaceEntity, unlinkOpening, type PlanFault } from "./plan-faults.ts";
import { saveAutomaticOpeningLinks } from "./opening-links.ts";
import type { HomeAssistant } from "./types.ts";

const room = (extra: Partial<Room> = {}): Room => ({ id: "r", name: "Hall", area_id: "hall", points: [[0, 0], [4, 0], [4, 3], [0, 3]], floor_material: "tiles", ...extra });
const door = (id: string, extra: Partial<Opening> = {}) => ({ id, room_id: "r", edge: 0, offset: 1, width: 0.9, height: 2, sill: 0, type: "window", ...extra }) as Opening;
const item = (id: string, extra: Partial<Furniture> = {}) => ({ id, type: "sofa", x: 1, z: 1, rotation: 0, w: 1, d: 1, h: 1, variant: null, ...extra }) as Furniture;

function plan(f: { furniture?: Furniture[]; openings?: Opening[]; rooms?: Room[] } = {}): Building {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("g", "Ground", 0), rooms: f.rooms ?? [room()], furniture: f.furniture ?? [], openings: f.openings ?? [] }];
  return b;
}

/** A Home Assistant with these entities: id → [device, device class, state]. */
function home(list: Record<string, [string | null, string | null, string?]>, area = "hall"): HomeAssistant {
  return {
    language: "en",
    areas: { hall: { area_id: "hall", name: "Hall" } },
    devices: Object.fromEntries(Object.values(list).flatMap(([d]) => (d ? [[d, { id: d, area_id: area }]] : []))),
    entities: Object.fromEntries(Object.entries(list).map(([entity_id, [device_id]]) => [entity_id, { entity_id, device_id }])),
    states: Object.fromEntries(Object.entries(list).map(([entity_id, [, device_class, state]]) => [entity_id, { entity_id, state: state ?? "off", attributes: device_class ? { device_class } : {} }])),
  } as unknown as HomeAssistant;
}
const of = <K extends PlanFault["kind"]>(faults: PlanFault[], kind: K) => faults.filter((f): f is Extract<PlanFault, { kind: K }> => f.kind === kind);

test("a sensor of a robot vacuum is never linked to a window by itself; the links made are shown once for a yes", () => {
  const hass = home({ "vacuum.robot": ["robot", null], "binary_sensor.robot_lds_status": ["robot", "opening"], "binary_sensor.window": ["contact", "window"], "binary_sensor.plain": ["plain", null] });
  const b = plan({ openings: [door("w1"), door("w2", { offset: 2 })] });
  assert.equal(saveAutomaticOpeningLinks(hass, b), 1);
  assert.deepEqual(b.floors[0].openings.map((o) => o.contact ?? null), ["binary_sensor.window", null]);
  assert.deepEqual(b.opening_links_new, ["w1"]);
  assert.deepEqual(of(planFaults(b, hass), "new_link").map((f) => [f.entity, f.places[0].id]), [["binary_sensor.window", "w1"]]);
  const no = structuredClone(b);
  keepLinks(b, ["w1"]);
  assert.equal("opening_links_new" in b, false);
  assert.deepEqual([b.floors[0].openings[0].contact, planFaults(b, hass)], ["binary_sensor.window", []]);
  unlinkOpening(no, "w1", "binary_sensor.window");
  assert.deepEqual([no.floors[0].openings[0].contact, planFaults(no, hass)], [null, []]);
});

test("a window that follows a robot's sensor since long ago is found, with a way to unlink it", () => {
  const hass = home({ "vacuum.robot": ["robot", null], "binary_sensor.robot_lds_status": ["robot", "opening"] });
  const b = plan({ openings: [door("w", { contact: "binary_sensor.robot_lds_status" })] });
  const [f] = of(planFaults(b, hass), "robot");
  assert.equal(f.entity, "binary_sensor.robot_lds_status");
  unlinkOpening(b, "w", f.entity);
  assert.deepEqual(planFaults(b, hass), []);
});

test("a link Home Assistant does not know is listed with what has it, replaced everywhere or taken away", () => {
  const hass = home({ "light.new": [null, null], "sensor.asleep": [null, null] });
  // a registered entity whose integration did not load yet is not gone
  delete hass.states["sensor.asleep"];
  const make = () => {
    const b = plan({
      furniture: [
        item("lamp", { entity: "light.old", power: "sensor.asleep", binds: { glow: "light.old" } }),
        item("tv", { actions: { tap: { action: "toggle", target: "light.old" }, hold: { action: "perform_action", target: "light.turn_on", data: { entity_id: "light.old" } } } }),
      ],
    });
    b.floors[0].placements = [{ entity_id: "light.old", x: 1, z: 1, y: null }];
    b.settings.favorites = ["light.old", "light.new"];
    b.settings.buttons = [{ id: "b", label: "Go", action: "service", target: "script.turn_on" }];
    return b;
  };
  const b = make();
  const [f, ...more] = goneLinks(b, hass);
  assert.equal(more.length, 0);
  assert.equal(f.entity, "light.old");
  assert.deepEqual(f.places.map((p) => `${p.what}:${p.id}`), ["furniture:lamp", "furniture:tv", "placement:light.old", "setting:favorites"]);
  replaceEntity(b, "light.old", "light.new");
  assert.deepEqual([b.floors[0].furniture[0].entity, b.floors[0].furniture[0].binds, b.floors[0].placements[0].entity_id, b.settings.favorites], ["light.new", { glow: "light.new" }, "light.new", ["light.new"]]);
  assert.deepEqual(goneLinks(b, hass), []);
  const off = make();
  replaceEntity(off, "light.old", null);
  assert.deepEqual([off.floors[0].furniture[0].entity, off.floors[0].furniture[0].binds, off.floors[0].placements, off.settings.favorites, off.floors[0].furniture[1].actions?.tap?.target], [null, {}, [], ["light.new"], null]);
  assert.deepEqual(goneLinks(off, hass), []);
});

test("nothing counts as gone while Home Assistant starts", () => {
  const b = plan({ furniture: [item("lamp", { entity: "light.old" })] });
  const hass = home({ "light.new": [null, null] });
  assert.equal(goneLinks(b, hass).length, 1);
  assert.deepEqual(goneLinks(b, { ...hass, config: { state: "STARTING" } } as never), []);
  assert.deepEqual(planFaults(b, undefined), []);
});

test("a text that is no path becomes the address or the page it means", () => {
  assert.deepEqual(pathFix("google.com", false), { action: "url", target: "https://google.com" });
  assert.deepEqual(pathFix("lovelace/garden", false), { action: "navigate", target: "/lovelace/garden" });
  assert.deepEqual(pathFix("home-main", true), { action: "navigate", target: "/home-main" });
  assert.equal(pathFix("google.com", true), null);
  assert.equal(pathFix("garden", false), null);
  const b = plan({ furniture: [item("pc", { actions: { tap: { action: "navigate", target: "google.com" }, hold: { action: "navigate", target: "/fine" } } })] });
  const [f] = of(planFaults(b, undefined), "path");
  assert.deepEqual([f.text, f.places[0].id], ["google.com", "pc"]);
  repairPath(b, f, f.fix!);
  assert.deepEqual(b.floors[0].furniture[0].actions, { tap: { action: "url", target: "https://google.com" }, hold: { action: "navigate", target: "/fine" } });
  assert.deepEqual(planFaults(b, undefined), []);
});

test("a chimney or a tiny space is asked about once; a room with a device, or one somebody decided on, is not", () => {
  const f = newFloor("g", "Ground", 0);
  const tiny = room({ name: "Corner", area_id: null, points: [[0, 0], [0.9, 0], [0.9, 0.9], [0, 0.9]] });
  assert.ok(looksLikeNoRoom(room({ name: "Chimney", area_id: null }), f, undefined) && looksLikeNoRoom(tiny, f, undefined));
  assert.ok(!looksLikeNoRoom(room({ name: "Avoidance room", area_id: null }), f, undefined) && !looksLikeNoRoom(room(), f, undefined));
  assert.ok(!looksLikeNoRoom({ ...tiny, hide_in_picker: false }, f, undefined) && !looksLikeNoRoom({ ...tiny, hide_in_picker: true }, f, undefined));
  f.placements = [{ entity_id: "sensor.x", x: 0.4, z: 0.4, y: null }];
  assert.ok(!looksLikeNoRoom(tiny, f, undefined));
});

test("a smoke sensor without a device class warns once it is chosen by hand, in its room", () => {
  const hass = home({ "binary_sensor.nest_smoke_alarm_detected": ["nest", null, "on"], "sensor.boiler_co": [null, null, "Detected"], "binary_sensor.leak": ["leak", "moisture", "on"] });
  const b = plan();
  const alerts = () => findAlerts(hass, b, alertSources(hass, b), new Map()).map((a) => [a.kind, a.entity, a.roomId]);
  assert.deepEqual(alerts(), [["water", "binary_sensor.leak", "r"]]);
  b.settings.alert_sensors = [{ entity: "binary_sensor.nest_smoke_alarm_detected", kind: "smoke" }, { entity: "sensor.boiler_co", kind: "co" }, { entity: "", kind: "gas" }];
  assert.deepEqual(alerts(), [["water", "binary_sensor.leak", "r"], ["smoke", "binary_sensor.nest_smoke_alarm_detected", "r"], ["co", "sensor.boiler_co", null]]);
  assert.ok(alertEntities(alertSources(hass, b)).includes("sensor.boiler_co"));
  assert.ok(handAlarm(b.settings, hass.states["sensor.boiler_co"]));
  hass.states["sensor.boiler_co"].state = "clear";
  assert.ok(!handAlarm(b.settings, hass.states["sensor.boiler_co"]));
  // a leak sensor picked for the room needs no class either
  b.settings.alert_sensors = [];
  b.floors[0].rooms[0].live = { leak: "binary_sensor.nest_smoke_alarm_detected" } as never;
  assert.deepEqual(alerts(), [["water", "binary_sensor.nest_smoke_alarm_detected", "r"]]);
});
