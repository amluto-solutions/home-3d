import assert from "node:assert/strict";
import { test } from "node:test";
import { liveGroups, partBind } from "./live-parts.ts";
import { isAms, isPrinter, isPrinterLike } from "./printer.ts";
import { activeSlot, amsEntities, amsUnits, readSlot, reelFill, reelLooks } from "./printer-ams.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

// What the integration reports for a P1S with an AMS (read from a real one, without its ids).
const pla = { slot: 1, filament_diameter: null, remaining_weight_g: null, active: true, bed_temp: "0", color: "#BCBCBCFF", color_name: null, cols: ["#BCBCBCFF"], ctype: 0, dry_temp: "0", dry_time: "0", empty: false, in_extruder: true, unknown: false, state: 3, filament_id: "GFL96", k_value: 0.0199999, tray_weight: "0", name: "Generic PLA Silk", nozzle_temp_min: "190", nozzle_temp_max: "240", remain: -1, remain_enabled: true, type: "PLA" };
const none = { slot: 2, active: false, color: "#00000000", cols: [], empty: true, in_extruder: false, k_value: 0, tray_weight: 0, name: "Empty", nozzle_temp_min: 0, nozzle_temp_max: 0, remain: -1, remain_enabled: true, type: "Empty" };
const tagged = { ...pla, slot: 3, active: false, in_extruder: false, color: "#FF6A13FF", cols: ["#FF6A13FF", "#00AE42FF"], color_name: "Orange", name: "Bambu PLA Basic", remain: 50, tray_weight: "1000", dry_temp: "55", dry_time: "8", filament_diameter: "1.75" };

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes });

function house(units = 1, away = false): HomeAssistant {
  const states: Record<string, HassEntity> = { "sensor.p_print_status": st("sensor.p_print_status", "idle") };
  const entities: Record<string, unknown> = { "sensor.p_print_status": { entity_id: "sensor.p_print_status", device_id: "printer" } };
  const devices: Record<string, unknown> = { printer: { id: "printer", model: "P1S" }, spool: { id: "spool", name: "P_ExternalSpool", model: "External Spool", via_device_id: "printer" }, other: { id: "other", model: "AMS", via_device_id: "elsewhere" } };
  const add = (id: string, device: string, key: string, s: HassEntity) => {
    states[id] = away ? st(id, "unavailable") : s;
    entities[id] = { entity_id: id, device_id: device, translation_key: key };
  };
  add("sensor.renamed_spool", "spool", "external_spool", st("sensor.renamed_spool", "Empty", { ...none, slot: undefined }));
  // the second unit comes first in the registry
  for (let u = units; u >= 1; u--) {
    const d = `ams${u}`;
    devices[d] = { id: d, name: `P_AMS_${u}`, model: u === 2 ? "AMS 2 Pro" : "AMS", via_device_id: "printer" };
    [pla, none, tagged, { ...none, slot: 4 }].forEach((a, i) => add(`sensor.u${u}_tray_${i + 1}`, d, "tray", st(`sensor.u${u}_tray_${i + 1}`, a.name, u === 2 ? { ...a, active: false } : a)));
    add(`sensor.u${u}_humidity`, d, "humidity", st(`sensor.u${u}_humidity`, "35", { device_class: "humidity", unit_of_measurement: "%" }));
    add(`sensor.u${u}_temp`, d, "ams_temp", st(`sensor.u${u}_temp`, "27.6", { device_class: "temperature", unit_of_measurement: "°C" }));
  }
  add("sensor.other_tray_1", "other", "tray", st("sensor.other_tray_1", "x", pla));
  return { states, entities, devices } as unknown as HomeAssistant;
}

test("an AMS slot says its filament; a reel without a Bambu tag has no amount, not 0 % (#657)", () => {
  const s = readSlot(st("sensor.t_1", "Generic PLA Silk", pla), "sensor.t_1", 0);
  assert.deepEqual([s.state, s.colors, s.type, s.name, s.remain, s.grams, s.active, s.loaded, s.nozzle, s.dry, s.diameter], ["loaded", ["#bcbcbc"], "PLA", "Generic PLA Silk", null, null, true, true, [190, 240], null, null]);
  const t = readSlot(st("sensor.t_3", "Bambu PLA Basic", tagged), "sensor.t_3", 2);
  assert.deepEqual([t.colors, t.colorName, t.remain, t.grams, t.dry, t.diameter], [["#ff6a13", "#00ae42"], "Orange", 50, 500, { temp: 55, hours: 8 }, 1.75]);
  assert.equal(readSlot(st("sensor.t_3", "x", { ...tagged, remain: 0 }), "sensor.t_3", 2).remain, 0);
  assert.equal(readSlot(st("sensor.t_3", "x", { ...tagged, remain_enabled: false }), "sensor.t_3", 2).remain, null);
  const e = readSlot(st("sensor.t_2", "Empty", none), "sensor.t_2", 1);
  assert.deepEqual([e.state, e.colors, e.name, e.remain, e.nozzle], ["empty", [], "", null, null]);
  const gone = readSlot(st("sensor.tray_4", "unavailable"), "sensor.tray_4", 0);
  assert.deepEqual([gone.state, gone.number], ["offline", 4]);
  assert.equal(readSlot(st("sensor.tray_4", "ok", { friendly_name: "x" }), "sensor.tray_4", 0).state, "offline");
});

test("a printer's units are found by their devices, in order, the external spool last; another printer's is not (#657)", () => {
  const hass = house(2);
  const units = amsUnits(hass, "sensor.p_print_status");
  assert.deepEqual(units.map((u) => [u.number, u.external, u.model, u.slots.length]), [[1, false, "AMS", 4], [2, false, "AMS 2 Pro", 4], [0, true, "External Spool", 1]]);
  assert.equal(units[0].humidity, "sensor.u1_humidity");
  assert.equal(units[0].temperature, "sensor.u1_temp");
  assert.ok(!amsEntities(units).some((id) => id.startsWith("sensor.other")));
  assert.deepEqual([activeSlot(units)?.unit.number, activeSlot(units)?.slot.number], [1, 1]);
  // an AMS on its own links to any entity of its unit
  assert.deepEqual(amsUnits(hass, "sensor.u2_humidity").map((u) => [u.number, u.model, u.slots.length]), [[2, "AMS 2 Pro", 4]]);
  assert.deepEqual(amsUnits(hass, "sensor.p_print_status", { print_ams: "off" }), []);
  assert.deepEqual(amsUnits(hass, null), []);
});

test("the model's reels: coloured, thinner as they are used, none in an empty slot, unknown while the printer is away (#658)", () => {
  const looks = reelLooks(amsUnits(house(), "sensor.p_print_status"));
  assert.deepEqual(looks, [{ fill: 1, color: "#bcbcbc" }, { fill: 0, color: null }, { fill: reelFill(50), color: "#ff6a13" }, { fill: 0, color: null }]);
  assert.ok(reelFill(0) > 0.4 && reelFill(50) > reelFill(10) && reelFill(100) === 1);
  assert.deepEqual(reelLooks(amsUnits(house(1, true), "sensor.p_print_status")), [null, null, null, null]);
});

test("a reel part follows its slot; the spool's sides keep their size (#658)", () => {
  assert.deepEqual(partBind({ reel: 2, axis: "x" }), { slot: "~ams", kind: "reel", axis: "x", piece: 2 });
  assert.equal(partBind({ reel: 2, rim: true, axis: "z" })?.amount, 0);
  assert.equal(liveGroups([{ reel: 1 }, { reel: 2 }, { reel: 2, rim: true }, { reel: 2, rim: true }]).size, 3);
});

test("an AMS on its own is no printer but has its card (#660)", () => {
  for (const t of ["bambu_ams", "bambu_ams_2_pro", "bambu_ams_ht", "bambu_ams_lite"]) assert.deepEqual([isAms(`pack:amluto.makers:${t}`), isPrinter(`pack:amluto.makers:${t}`), isPrinterLike(`pack:amluto.makers:${t}`)], [true, false, true]);
  assert.equal(isAms("pack:amluto.makers:bambu_p1s_3d_printer_ams"), false);
});
