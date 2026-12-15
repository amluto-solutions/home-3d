// A 3D printer from a pack (#11, #425): a progress ring while it prints, its chamber light, its camera on a tap, found
// on the printer's Home Assistant device whatever integration made it; the floating card's data (#426).

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  easeLook,
  isPrinter,
  lookFaces,
  lookSettled,
  printerCardInfo,
  printerCardOn,
  printerEntities,
  printerFaces,
  printerFound,
  printerLook,
  printerState,
  printPhase,
  printerStatusText,
  printerDetails,
  durationSeconds,
  durationShort,
  filamentColor,
  progressShare,
  type PrinterLook,
} from "./printer-live.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";
import { LOOK_ROLES, type PrinterEntities } from "./printer.ts";

/** The entities of a printer's look (the card's own are tested on their own). */
const look = (e: PrinterEntities) => Object.fromEntries(LOOK_ROLES.map((r) => [r, e[r]]));
import type { PackItem } from "./packs.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));
const MAKERS = `${BUNDLED}/amluto.makers`;

test("amluto.makers has a 3D printer that links to a device and has a chamber light", () => {
  const item = JSON.parse(readFileSync(`${MAKERS}/tech/3d_printer.json`, "utf8")) as PackItem;
  assert.equal(item.name.en, "3D printer");
  assert.ok(item.electric, "links to the printer's entities");
  assert.ok(item.parts.some((p) => p.glow), "a chamber light part");
  assert.ok(isPrinter("pack:amluto.makers:3d_printer"));
});

test("printers in the makers pack get the live state too, not only the first one (#109)", () => {
  const files = readdirSync(MAKERS, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".json") && f !== "pack.json");
  const printers = files.map((f) => JSON.parse(readFileSync(`${MAKERS}/${f}`, "utf8")) as PackItem).filter((i) => i.id.includes("3d_printer"));
  assert.ok(printers.length >= 1, "the makers pack has a printer");
  // enclosed FDM, open bed-slinger and resin printers are all there (#425)
  for (const id of ["bambu_x1_carbon_3d_printer", "bambu_a1_3d_printer", "prusa_mk4_3d_printer", "elegoo_mars_5_3d_printer", "formlabs_form_4_3d_printer"]) assert.ok(printers.some((p) => p.id === id), id);
  for (const item of printers) {
    const type = `pack:amluto.makers:${item.id}`;
    assert.ok(isPrinter(type), type);
    assert.ok(item.electric, `${item.id} links to the printer's entities`);
    // the open-frame mini has no chamber to light
    if (!item.id.endsWith("_mini")) assert.ok(item.parts.some((p) => p.glow), `${item.id} has a chamber light part`);
    // linked to a Bambu-style device, the item's type shows the ring and the chamber light
    const faces = printerFaces(printerState(bambu("running", "42", "on"), "sensor.workshop_printer_print_status"));
    assert.deepEqual(faces.map((f) => f.part).sort(), ["chamber", "progress"]);
  }
});

test("a printer is told by its item id, in any pack", () => {
  assert.ok(isPrinter("pack:someone.tools:3d_printer_enclosed"));
  assert.ok(isPrinter("pack:someone.tools:resin_3d_printer"));
  assert.equal(isPrinter("pack:someone.tools:printer"), false);
  assert.equal(isPrinter("3d_printer"), false, "no built-in type");
});

type Ent = [id: string, state: string, attributes?: Record<string, unknown>];

const stateOf = (id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity =>
  ({ entity_id: id, state, attributes, last_changed: "", last_updated: "", context: { id: "", user_id: null, parent_id: null } }) as unknown as HassEntity;

/** A Home Assistant with devices: each device's entities [entity id, state, attributes]. */
function hassOfDevices(devices: Record<string, Ent[]>): HomeAssistant {
  const states: Record<string, unknown> = {};
  const registry: Record<string, unknown> = {};
  for (const [device, entities] of Object.entries(devices))
    for (const [id, state, attributes] of entities) {
      states[id] = stateOf(id, state, attributes);
      registry[id] = { entity_id: id, device_id: device };
    }
  return { language: "en", states, entities: registry, devices: Object.fromEntries(Object.keys(devices).map((d) => [d, { id: d }])), areas: {} } as unknown as HomeAssistant;
}

const hassOf = (entities: Ent[], device = "dev1") => hassOfDevices({ [device]: entities });

// a printer as the Bambu Lab integration (ha-bambulab) reports it
const bambuEntities = (status: string, progress: string, light = "on", p = "workshop_printer"): Ent[] => [
  [`sensor.${p}_print_status`, status, { device_class: "enum", friendly_name: "Workshop printer Print status" }],
  [`sensor.${p}_current_stage`, status === "running" ? "printing" : "idle", { device_class: "enum" }],
  [`sensor.${p}_print_progress`, progress, { unit_of_measurement: "%" }],
  [`sensor.${p}_nozzle_temperature`, "220", { unit_of_measurement: "°C", device_class: "temperature" }],
  [`sensor.${p}_aux_fan`, "60", { unit_of_measurement: "%" }],
  [`sensor.${p}_ams_1_humidity_index`, "35", { unit_of_measurement: "%", device_class: "humidity" }],
  [`light.${p}_chamber_light`, light, { brightness: 255, color_mode: "onoff" }],
  [`camera.${p}_camera`, "idle", { entity_picture: `/api/camera_proxy/camera.${p}_camera?token=abc` }],
  [`image.${p}_cover_image`, "2026-12-10T10:00:00", { entity_picture: `/api/image_proxy/image.${p}_cover_image?token=def` }],
  [`binary_sensor.${p}_hms_errors`, "off", { device_class: "problem" }],
];
const bambu = (status: string, progress: string, light = "on") => hassOf(bambuEntities(status, progress, light));

// OctoPrint (core integration): printing as a binary sensor, the state as text, the job in per cent
const octoEntities: Ent[] = [
  ["binary_sensor.octoprint_printing", "on", {}],
  ["binary_sensor.octoprint_printing_error", "off", { device_class: "problem" }],
  ["sensor.octoprint_job_percentage", "63.5", { unit_of_measurement: "%" }],
  ["sensor.octoprint_current_state", "Printing", {}],
  ["sensor.octoprint_actual_tool0_temp", "210", { unit_of_measurement: "°C", device_class: "temperature" }],
  ["camera.octoprint_camera", "idle", { entity_picture: "/api/camera_proxy/camera.octoprint_camera?token=x" }],
];

// Moonraker (Klipper): the Klipper state says "ready" while the print's own state says "printing"; the job's
// thumbnail is a camera entity, the webcam another one
const moonEntities = (state = "printing", progress = "37"): Ent[] => [
  ["sensor.voron_printer_state", "ready", {}],
  ["sensor.voron_current_print_state", state, {}],
  ["sensor.voron_progress", progress, { unit_of_measurement: "%" }],
  ["sensor.voron_bed_temperature", "60", { unit_of_measurement: "°C", device_class: "temperature" }],
  ["sensor.voron_fan_speed", "80", { unit_of_measurement: "%" }],
  ["camera.voron_thumbnail", "idle", { entity_picture: "/api/camera_proxy/camera.voron_thumbnail?token=t" }],
  ["camera.voron_webcam", "idle", { entity_picture: "/api/camera_proxy/camera.voron_webcam?token=w" }],
  ["switch.voron_caselight", "on", { friendly_name: "Voron Case light" }],
  ["switch.voron_firmware_restart", "off", {}],
];

// PrusaLink: the printer's state is the device's main sensor (no "status" in its id); its "preview" camera is the
// job's picture, not a live camera
const prusaEntities: Ent[] = [
  ["sensor.mk4", "printing", { device_class: "enum", friendly_name: "MK4" }],
  ["sensor.mk4_progress", "7", { unit_of_measurement: "%" }],
  ["sensor.mk4_filename", "benchy.bgcode", {}],
  ["sensor.mk4_print_finish", "2026-12-10T12:00:00+00:00", { device_class: "timestamp" }],
  ["camera.mk4_preview", "idle", { entity_picture: "/api/camera_proxy/camera.mk4_preview?token=p" }],
];

// Creality (ha_creality_ws): print state and progress, a light, a camera and an image of the current print
const crealityEntities: Ent[] = [
  ["sensor.k1_max_print_state", "printing", {}],
  ["sensor.k1_max_print_progress", "81", { unit_of_measurement: "%" }],
  ["sensor.k1_max_model_fan_speed", "100", { unit_of_measurement: "%" }],
  ["light.k1_max_light", "on", { brightness: 128, color_mode: "brightness" }],
  ["camera.k1_max_camera", "idle", { entity_picture: "/api/camera_proxy/camera.k1_max_camera?token=c" }],
  ["image.k1_max_current_print_preview", "2026-12-10T10:00:00", { entity_picture: "/api/image_proxy/image.k1_max_current_print_preview?token=i" }],
];

test("entities are found on the device whatever the integration calls them (#425)", () => {
  assert.deepEqual(look(printerFound(bambu("running", "42"), "sensor.workshop_printer_print_status")), {
    status: "sensor.workshop_printer_print_status",
    progress: "sensor.workshop_printer_print_progress",
    light: "light.workshop_printer_chamber_light",
    camera: "camera.workshop_printer_camera",
    picture: "image.workshop_printer_cover_image",
  });
  assert.deepEqual(look(printerFound(hassOf(octoEntities), "binary_sensor.octoprint_printing")), {
    status: "sensor.octoprint_current_state",
    progress: "sensor.octoprint_job_percentage",
    light: null,
    camera: "camera.octoprint_camera",
    picture: null,
  });
  assert.deepEqual(look(printerFound(hassOf(moonEntities()), "sensor.voron_printer_state")), {
    status: "sensor.voron_current_print_state",
    progress: "sensor.voron_progress",
    light: "switch.voron_caselight",
    camera: "camera.voron_webcam",
    picture: "camera.voron_thumbnail",
  });
  assert.deepEqual(look(printerFound(hassOf(prusaEntities), "sensor.mk4")), { status: "sensor.mk4", progress: "sensor.mk4_progress", light: null, camera: null, picture: "camera.mk4_preview" });
  assert.deepEqual(look(printerFound(hassOf(crealityEntities), "sensor.k1_max_print_progress")), {
    status: "sensor.k1_max_print_state",
    progress: "sensor.k1_max_print_progress",
    light: "light.k1_max_light",
    camera: "camera.k1_max_camera",
    picture: "image.k1_max_current_print_preview",
  });
});

test("linked through any of its entities, the printer is the same", () => {
  const octo = hassOf(octoEntities);
  for (const linked of ["binary_sensor.octoprint_printing", "sensor.octoprint_job_percentage", "camera.octoprint_camera", "sensor.octoprint_current_state"]) {
    const s = printerState(octo, linked);
    assert.equal(s.printing, true, linked);
    assert.equal(s.progress, 0.635, linked);
  }
  // a temperature sensor linked by mistake is not taken for the status
  assert.equal(printerFound(bambu("running", "1"), "sensor.workshop_printer_nozzle_temperature").status, "sensor.workshop_printer_print_status");
});

test("an entity without a device is the printer's status alone", () => {
  const hass = hassOf([["sensor.garage_printer_status", "printing", {}]]);
  delete (hass.entities as Record<string, unknown>)["sensor.garage_printer_status"];
  assert.deepEqual(look(printerFound(hass, "sensor.garage_printer_status")), { status: "sensor.garage_printer_status", progress: null, light: null, camera: null, picture: null });
  assert.equal(printerState(hass, "sensor.garage_printer_status").printing, true);
});

test("each entity can be set by hand, or to none (#425)", () => {
  const hass = hassOf(moonEntities());
  const binds = { print_light: "none", print_camera: "camera.voron_thumbnail", print_picture: "none" };
  const e = printerEntities(hass, "sensor.voron_progress", binds);
  assert.equal(e.light, null);
  assert.equal(e.camera, "camera.voron_thumbnail");
  assert.equal(e.picture, null);
  assert.equal(e.status, "sensor.voron_current_print_state", "the others are still found");
  // a hand-set entity that is gone breaks nothing: no ring, no light, no camera
  const gone = printerState(hass, "sensor.voron_progress", { print_status: "sensor.removed", print_light: "light.removed", print_camera: "camera.removed" });
  assert.deepEqual([gone.phase, gone.printing, gone.light, gone.camera], ["offline", false, null, null]);
});

test("printing, paused and the other phases, in each integration's words", () => {
  const p = (state: string, id = "sensor.p_print_status") => printPhase(stateOf(id, state));
  for (const s of ["running", "printing", "Printing", "PRINTING", "prepare", "heatbed_preheating", "auto_bed_leveling", "Printing from SD", "busy"]) assert.equal(p(s), "printing", s);
  for (const s of ["pause", "paused", "PAUSED", "Pausing"]) assert.equal(p(s), "paused", s);
  for (const s of ["finish", "finished", "complete", "Completed", "FINISHED"]) assert.equal(p(s), "finished", s);
  for (const s of ["failed", "error", "Error", "shutdown"]) assert.equal(p(s), "error", s);
  for (const s of ["idle", "IDLE", "standby", "ready", "Operational", "cancelled", "not_printing"]) assert.equal(p(s), "idle", s);
  for (const s of ["unavailable", "unknown", "offline", "Offline"]) assert.equal(p(s), "offline", s);
  assert.equal(printPhase(undefined), "offline");
  assert.equal(p("on", "binary_sensor.octoprint_printing"), "printing");
  assert.equal(p("off", "binary_sensor.octoprint_printing"), "idle");
});

test("while it prints, the progress fills a ring, kept within 0 … 100 %", () => {
  const s = printerState(bambu("running", "42"), "sensor.workshop_printer_print_status");
  assert.equal(s.printing, true);
  assert.equal(s.progress, 0.42);
  assert.equal(printerState(bambu("running", "135"), "sensor.workshop_printer_print_status").progress, 1);
  assert.equal(printerState(bambu("running", "-3"), "sensor.workshop_printer_print_status").progress, 0);
  // a share without a unit (0 … 1) and per cents without one
  assert.equal(progressShare(stateOf("number.p_progress", "0.25")), 0.25);
  assert.equal(progressShare(stateOf("number.p_progress", "25")), 0.25);
  assert.equal(progressShare(stateOf("sensor.p_progress", "")), null);
  assert.equal(progressShare(stateOf("sensor.p_progress", "n/a")), null);
});

test("an idle, finished, failed or unavailable printer shows no ring, whatever its last progress", () => {
  for (const status of ["idle", "finish", "failed", "unavailable", "unknown"]) {
    const s = printerState(bambu(status, "100"), "sensor.workshop_printer_print_status");
    assert.equal(s.printing, false, status);
    assert.equal(s.progress, null, status);
    assert.equal(printerFaces(s).some((f) => f.part === "progress"), false, status);
  }
  // the progress before it reports (unavailable): a ring that is empty, not a made-up value
  const early = printerState(bambu("running", "unavailable"), "sensor.workshop_printer_print_status");
  assert.equal(early.progress, null);
  assert.equal(printerFaces(early).find((f) => f.part === "progress")!.fill, 0);
  // a printer with no progress entity at all still prints
  const noProgress = hassOf([["sensor.mini_print_status", "printing", { device_class: "enum" }]]);
  assert.deepEqual([printerState(noProgress, "sensor.mini_print_status").printing, printerState(noProgress, "sensor.mini_print_status").progress], [true, null]);
});

test("a paused print keeps its ring, turned amber; nothing linked shows nothing", () => {
  const paused = printerState(bambu("pause", "30"), "sensor.workshop_printer_print_status");
  assert.deepEqual([paused.printing, paused.paused, paused.progress], [true, true, 0.3]);
  const ring = printerFaces(paused).find((f) => f.part === "progress")!;
  const running = printerFaces(printerState(bambu("running", "30"), "sensor.workshop_printer_print_status")).find((f) => f.part === "progress")!;
  assert.ok(ring.color[0] > running.color[0] && ring.color[1] < running.color[1], "amber, not green");
  assert.equal(ring.fill, 0.3);
  assert.deepEqual(printerState(bambu("running", "30"), null), { phase: "offline", printing: false, paused: false, progress: null, light: null, camera: null, picture: null });
});

test("the chamber light follows the printer's light entity, its colour and brightness", () => {
  const on = printerState(bambu("idle", "0", "on"), "sensor.workshop_printer_print_status");
  assert.deepEqual(on.light, { color: [1, 0.71, 0.28], level: 1 });
  assert.equal(printerState(bambu("idle", "0", "off"), "sensor.workshop_printer_print_status").light, null);
  assert.equal(printerState(bambu("idle", "0", "unavailable"), "sensor.workshop_printer_print_status").light, null);
  const coloured = hassOf([
    ["sensor.p_print_status", "idle", { device_class: "enum" }],
    ["light.p_chamber_light", "on", { brightness: 64, color_mode: "rgb", rgb_color: [0, 128, 255] }],
  ]);
  const l = printerState(coloured, "sensor.p_print_status").light!;
  assert.deepEqual(l.color, [0, 128 / 255, 1]);
  assert.ok(l.level > 0.2 && l.level < 1, "dimmed");
  // a Klipper case light behind a switch lights the chamber too
  assert.ok(printerState(hassOf(moonEntities()), "sensor.voron_progress").light);
});

test("the camera opens on a tap when there is one; without one, or unavailable, the printer still works", () => {
  assert.equal(printerState(bambu("running", "5"), "sensor.workshop_printer_print_status").camera, "camera.workshop_printer_camera");
  const prusa = printerState(hassOf(prusaEntities), "sensor.mk4");
  assert.deepEqual([prusa.camera, prusa.light, prusa.progress], [null, null, 0.07]);
  const off = hassOf(bambuEntities("running", "5").map(([id, st, a]) => [id, id.startsWith("camera.") ? "unavailable" : st, a] as Ent));
  assert.equal(printerState(off, "sensor.workshop_printer_print_status").camera, null);
});

test("several printers each show their own device's state (#425)", () => {
  const hass = hassOfDevices({ a: bambuEntities("running", "20", "on", "left"), b: bambuEntities("pause", "80", "off", "right"), c: moonEntities("complete", "100") });
  const left = printerState(hass, "sensor.left_print_status");
  const right = printerState(hass, "sensor.right_print_status");
  const voron = printerState(hass, "sensor.voron_progress");
  assert.deepEqual([left.phase, left.progress, !!left.light, left.camera], ["printing", 0.2, true, "camera.left_camera"]);
  assert.deepEqual([right.phase, right.progress, !!right.light, right.camera], ["paused", 0.8, false, "camera.right_camera"]);
  assert.deepEqual([voron.phase, voron.progress, voron.camera], ["finished", null, "camera.voron_webcam"]);
});

test("in 3D: a ring filled to the progress while it prints, the chamber glowing while its light is on", () => {
  const faces = printerFaces(printerState(bambu("running", "42", "on"), "sensor.workshop_printer_print_status"));
  assert.deepEqual(faces.map((f) => f.part).sort(), ["chamber", "progress"]);
  assert.equal(faces.find((f) => f.part === "progress")!.fill, 0.42);
  assert.deepEqual(printerFaces(printerState(bambu("idle", "100", "off"), "sensor.workshop_printer_print_status")), []);
});

/** The look after `seconds` of frames of 1/60 s (as the 3D view steps it). */
function run(from: PrinterLook, to: PrinterLook, seconds: number, each?: (l: PrinterLook) => void): PrinterLook {
  let l = from;
  for (let t = 0; t < seconds; t += 1 / 60) {
    l = easeLook(l, to, 1 / 60);
    each?.(l);
  }
  return l;
}

test("the ring fills and the light fades eased: never a jump, never past the target, and it settles (#425)", () => {
  const idle = printerLook(printerState(bambu("idle", "0", "off"), "sensor.workshop_printer_print_status"));
  const busy = printerLook(printerState(bambu("running", "60", "on"), "sensor.workshop_printer_print_status"));
  let prev = idle;
  let biggest = 0;
  const end = run(idle, busy, 3, (l) => {
    assert.ok(l.fill >= prev.fill && l.fill <= busy.fill, "the fill only grows, up to the progress");
    assert.ok(l.light >= prev.light && l.light <= 1);
    biggest = Math.max(biggest, l.fill - prev.fill, l.light - prev.light, l.ring - prev.ring);
    prev = l;
  });
  assert.ok(biggest < 0.12, `no frame jumps (largest step ${biggest.toFixed(3)})`);
  assert.ok(lookSettled(end, busy), "arrived within 3 s");
  // a little way in the ring is narrower and shorter than at the end, in its full colour (it covers the printer's top:
  // a colour faded towards black would show as a dark ring)
  const mid = run(idle, busy, 0.15);
  const midRing = lookFaces(mid).find((f) => f.part === "progress")!;
  const fullRing = lookFaces(busy).find((f) => f.part === "progress")!;
  assert.ok(midRing.width! < fullRing.width! && fullRing.width === 1 && midRing.fill! < busy.fill);
  assert.deepEqual(midRing.color, fullRing.color);
  // a print that ends: the ring fades with its fill kept, then goes
  const fading = easeLook(busy, idle, 1 / 60);
  assert.equal(fading.fill, busy.fill);
  assert.ok(fading.ring < 1 && fading.ring > 0.9);
  assert.ok(lookSettled(run(busy, idle, 3), idle));
  assert.deepEqual(lookFaces(run(busy, idle, 3)), []);
});

test("the printer card's data: status, progress, light, the camera and the job's picture kept apart (#426)", () => {
  const hass = bambu("running", "42", "on");
  const e = printerEntities(hass, "sensor.workshop_printer_print_status");
  const info = printerCardInfo(hass, "p1", e, (k: string) => k.toUpperCase());
  assert.deepEqual(info, {
    entities: e,
    linked: null,
    binds: null,
    ams: [],
    unit: false,
    id: "p1",
    phase: "printing",
    status: "PRINTER_PRINTING",
    progress: 42,
    light: "on",
    camera: "camera.workshop_printer_camera",
    cameraPicture: "/api/camera_proxy/camera.workshop_printer_camera?token=abc",
    picture: "image.workshop_printer_cover_image",
    pictureUrl: "/api/image_proxy/image.workshop_printer_cover_image?token=def",
  });
  // OctoPrint gives no picture of the job: the camera is never taken for one
  const octo = hassOf(octoEntities);
  const o = printerCardInfo(octo, "p2", printerEntities(octo, "binary_sensor.octoprint_printing"), (k: string) => k);
  assert.deepEqual([o.camera, o.picture, o.pictureUrl, o.light], ["camera.octoprint_camera", null, null, null]);
  // a job picture that is unavailable (no job) and a missing status leave those parts out
  const none = hassOf([
    ["sensor.q_print_progress", "10", { unit_of_measurement: "%" }],
    ["image.q_cover_image", "unavailable", { entity_picture: "/api/image_proxy/image.q_cover_image?token=z" }],
  ]);
  const n = printerCardInfo(none, "p3", printerEntities(none, "sensor.q_print_progress"), (k: string) => k);
  assert.deepEqual([n.phase, n.status, n.progress, n.picture, n.pictureUrl], ["offline", "", null, null, null]);
});

test("the status reads the same for every integration: the phase in the user's words, else the state capitalised (#425)", () => {
  const EN: Record<string, string> = { printer_printing: "Printing", printer_paused: "Paused", printer_idle: "Idle", printer_finished: "Finished", printer_error: "Error", printer_offline: "Offline" };
  const t = (k: string) => EN[k] ?? k;
  const text = (id: string, state: string) => printerStatusText(stateOf(id, state), t);
  assert.equal(text("sensor.x1c_print_status", "running"), "Printing");
  assert.equal(text("sensor.octoprint_current_state", "Paused"), "Paused");
  assert.equal(text("sensor.octoprint_current_state", "Operational"), "Idle");
  assert.equal(text("sensor.voron_current_print_state", "standby"), "Idle");
  assert.equal(text("sensor.x1c_print_status", "finish"), "Finished");
  assert.equal(text("sensor.x1c_print_status", "failed"), "Error");
  assert.equal(text("sensor.x1c_print_status", "unavailable"), "Offline");
  assert.equal(text("binary_sensor.octoprint_printing", "on"), "Printing");
  assert.equal(text("binary_sensor.octoprint_printing", "off"), "Idle");
  // a word no phase knows: as the integration wrote it, capitalised (it counts as idle)
  assert.equal(text("sensor.x1c_print_status", "changing_filament"), "Changing filament");
  assert.equal(printPhase(stateOf("sensor.x1c_print_status", "changing_filament")), "idle");
  assert.equal(printerStatusText(undefined, t), "");
});

test("the printer card is on unless switched off for that printer; the old \"on\" still means on (#426)", () => {
  assert.equal(printerCardOn(undefined), true);
  assert.equal(printerCardOn(null), true);
  assert.equal(printerCardOn({ print_camera: "camera.x" }), true);
  assert.equal(printerCardOn({ print_card: "on" }), true);
  assert.equal(printerCardOn({ print_card: "off" }), false);
});

// what the card shows beyond the look (#426), as each integration names it
const NOW = Date.parse("2026-12-10T12:00:00Z");
const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const card = {
  bambu: [
    ["sensor.workshop_printer_remaining_time", "65", { unit_of_measurement: "min", device_class: "duration" }],
    ["sensor.workshop_printer_end_time", iso(65), { device_class: "timestamp" }],
    ["sensor.workshop_printer_start_time", iso(-30), { device_class: "timestamp" }],
    ["sensor.workshop_printer_current_layer", "120", {}],
    ["sensor.workshop_printer_total_layer_count", "300", {}],
    ["sensor.workshop_printer_task_name", "Benchy", {}],
    ["sensor.workshop_printer_gcode_filename", "/data/Metadata/plate_1.gcode", {}],
    ["sensor.workshop_printer_target_nozzle_temperature", "220", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.workshop_printer_bed_temperature", "55.4", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.workshop_printer_target_bed_temperature", "55", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.workshop_printer_chamber_temperature", "31", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.workshop_printer_active_tray", "Bambu PLA Basic", { color: "#FF6A13FF", type: "PLA" }],
    ["sensor.workshop_printer_ams_1_tray_1", "Bambu PETG", { color: "#000000FF" }],
    ["sensor.workshop_printer_print_weight", "12", { unit_of_measurement: "g" }],
  ] as Ent[],
  octo: [
    ["sensor.octoprint_estimated_finish_time", iso(20), { device_class: "timestamp" }],
    ["sensor.octoprint_start_time", iso(-90), { device_class: "timestamp" }],
    ["sensor.octoprint_target_tool0_temp", "215", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.octoprint_actual_bed_temp", "60", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.octoprint_target_bed_temp", "60", { unit_of_measurement: "°C", device_class: "temperature" }],
  ] as Ent[],
  moon: [
    ["sensor.voron_print_time_left", "1.5", { unit_of_measurement: "h", device_class: "duration" }],
    ["sensor.voron_print_eta", iso(90), { device_class: "timestamp" }],
    ["sensor.voron_print_duration", "0.75", { unit_of_measurement: "h", device_class: "duration" }],
    ["sensor.voron_print_projected_total_duration", "2.25", { unit_of_measurement: "h", device_class: "duration" }],
    ["sensor.voron_current_layer", "40", {}],
    ["sensor.voron_total_layer", "200", {}],
    ["sensor.voron_filename", "parts/fan_duct_v3.gcode", {}],
    ["sensor.voron_extruder_temperature", "240", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.voron_extruder_target", "240", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.voron_chamber_temperature", "45", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.voron_mcu_temperature", "40", { unit_of_measurement: "°C", device_class: "temperature" }],
  ] as Ent[],
  prusa: [
    ["sensor.mk4_print_start", iso(-10), { device_class: "timestamp" }],
    ["sensor.mk4_nozzle_temperature", "215", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.mk4_heatbed_temperature", "60", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.mk4_material", "PETG", {}],
  ] as Ent[],
  creality: [
    ["sensor.k1_max_print_time_left", "3600", { unit_of_measurement: "s", device_class: "duration" }],
    ["sensor.k1_max_print_job_time", "1800", { unit_of_measurement: "s", device_class: "duration" }],
    ["sensor.k1_max_working_layer", "12", {}],
    ["sensor.k1_max_total_layers", "100", {}],
    ["sensor.k1_max_print_filename", "cube.gcode", {}],
    ["sensor.k1_max_nozzle_temperature", "210", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.k1_max_bed_temperature", "60", { unit_of_measurement: "°C", device_class: "temperature" }],
    ["sensor.k1_max_box_temperature", "35", { unit_of_measurement: "°C", device_class: "temperature" }],
  ] as Ent[],
};

test("the card's values are found on the printer's device in five integrations (#426)", () => {
  const found = (ents: Ent[], linked: string) => {
    const e = printerFound(hassOf(ents), linked);
    return { remaining: e.remaining, finish: e.finish, elapsed: e.elapsed, layer: e.layer, layers: e.layers, job: e.job, nozzle: e.nozzle, bed: e.bed, chamber_temp: e.chamber_temp, filament: e.filament };
  };
  assert.deepEqual(found([...bambuEntities("running", "40"), ...card.bambu], "sensor.workshop_printer_print_status"), {
    remaining: "sensor.workshop_printer_remaining_time",
    finish: "sensor.workshop_printer_end_time",
    elapsed: "sensor.workshop_printer_start_time",
    layer: "sensor.workshop_printer_current_layer",
    layers: "sensor.workshop_printer_total_layer_count",
    job: "sensor.workshop_printer_task_name",
    nozzle: "sensor.workshop_printer_nozzle_temperature",
    bed: "sensor.workshop_printer_bed_temperature",
    chamber_temp: "sensor.workshop_printer_chamber_temperature",
    filament: "sensor.workshop_printer_active_tray",
  });
  assert.deepEqual(found([...octoEntities, ...card.octo], "binary_sensor.octoprint_printing"), {
    remaining: null,
    finish: "sensor.octoprint_estimated_finish_time",
    elapsed: "sensor.octoprint_start_time",
    layer: null,
    layers: null,
    job: null,
    nozzle: "sensor.octoprint_actual_tool0_temp",
    bed: "sensor.octoprint_actual_bed_temp",
    chamber_temp: null,
    filament: null,
  });
  assert.deepEqual(found([...moonEntities(), ...card.moon], "sensor.voron_printer_state"), {
    remaining: "sensor.voron_print_time_left",
    finish: "sensor.voron_print_eta",
    elapsed: "sensor.voron_print_duration",
    layer: "sensor.voron_current_layer",
    layers: "sensor.voron_total_layer",
    job: "sensor.voron_filename",
    nozzle: "sensor.voron_extruder_temperature",
    bed: "sensor.voron_bed_temperature",
    chamber_temp: "sensor.voron_chamber_temperature",
    filament: null,
  });
  assert.deepEqual(found([...prusaEntities, ...card.prusa], "sensor.mk4"), {
    remaining: null,
    finish: "sensor.mk4_print_finish",
    elapsed: "sensor.mk4_print_start",
    layer: null,
    layers: null,
    job: "sensor.mk4_filename",
    nozzle: "sensor.mk4_nozzle_temperature",
    bed: "sensor.mk4_heatbed_temperature",
    chamber_temp: null,
    filament: "sensor.mk4_material",
  });
  assert.deepEqual(found([...crealityEntities, ...card.creality], "sensor.k1_max_print_progress"), {
    remaining: "sensor.k1_max_print_time_left",
    finish: null,
    elapsed: "sensor.k1_max_print_job_time",
    layer: "sensor.k1_max_working_layer",
    layers: "sensor.k1_max_total_layers",
    job: "sensor.k1_max_print_filename",
    nozzle: "sensor.k1_max_nozzle_temperature",
    bed: "sensor.k1_max_bed_temperature",
    chamber_temp: "sensor.k1_max_box_temperature",
    filament: null,
  });
});

test("the card's rows: times in minutes, seconds, hours or as timestamps; names, layers, temperatures, filament (#426)", () => {
  const details = (ents: Ent[], linked: string, phase: Parameters<typeof printerDetails>[2] = "printing") => {
    const hass = hassOf(ents);
    return printerDetails(hass, printerEntities(hass, linked), phase, NOW);
  };
  const b = details([...bambuEntities("running", "40"), ...card.bambu], "sensor.workshop_printer_print_status");
  assert.equal(b.remaining, 65 * 60);
  assert.equal(b.finishAt, NOW + 65 * 60_000);
  assert.equal(b.elapsed, 30 * 60, "now less the start");
  assert.deepEqual([b.layer, b.layers, b.job], [120, 300, "Benchy"]);
  assert.deepEqual([b.nozzle, b.bed, b.chamber], [{ value: 220, unit: "°C" }, { value: 55.4, unit: "°C" }, { value: 31, unit: "°C" }]);
  assert.deepEqual(b.filament, { name: "PLA", color: "#ff6a13" });
  // OctoPrint: only the finish's timestamp: the time left comes from it
  const o = details([...octoEntities, ...card.octo], "binary_sensor.octoprint_printing");
  assert.deepEqual([o.remaining, o.finishAt, o.elapsed], [20 * 60, NOW + 20 * 60_000, 90 * 60]);
  // Moonraker in hours, the file without its folders and ".gcode"
  const m = details([...moonEntities(), ...card.moon], "sensor.voron_printer_state");
  assert.deepEqual([m.remaining, m.elapsed, m.job], [5400, 2700, "fan_duct_v3"]);
  // PrusaLink: ".bgcode" goes too; the material as the filament, without a colour
  const pr = details([...prusaEntities, ...card.prusa], "sensor.mk4");
  assert.deepEqual([pr.job, pr.filament], ["benchy", { name: "PETG", color: null }]);
  // Creality in seconds; no finish entity: it is now plus the time left
  const c = details([...crealityEntities, ...card.creality], "sensor.k1_max_print_progress");
  assert.deepEqual([c.remaining, c.finishAt, c.elapsed, c.layer, c.layers], [3600, NOW + 3600_000, 1800, 12, 100]);
  // not printing: the times and layers go (their last values are stale), the temperatures stay
  const idle = details([...bambuEntities("idle", "0"), ...card.bambu], "sensor.workshop_printer_print_status", "idle");
  assert.deepEqual([idle.remaining, idle.finishAt, idle.elapsed, idle.layer, idle.job], [null, null, null, null, null]);
  assert.ok(idle.nozzle && idle.bed);
  // durations: a clock "1:02:03", a bare number as minutes, unavailable as none
  assert.equal(durationSeconds(stateOf("sensor.t", "1:02:03")), 3723);
  assert.equal(durationSeconds(stateOf("sensor.t", "12")), 720);
  assert.equal(durationSeconds(stateOf("sensor.t", "500", { unit_of_measurement: "ms" })), 0.5);
  assert.equal(durationSeconds(stateOf("sensor.t", "unavailable")), null);
  assert.equal(durationShort(3900), "1 h 5 min");
  assert.equal(durationShort(42), "42 s");
  assert.equal(filamentColor(stateOf("sensor.f", "#00ae42")), "#00ae42");
  assert.equal(filamentColor(stateOf("sensor.f", "PLA", { colour: [255, 0, 0] })), "#ff0000");
});

test("a row whose entity is missing or unavailable is left out (#426)", () => {
  const ents: Ent[] = [...bambuEntities("running", "40"), ...card.bambu].map(([id, state, a]): Ent => (/nozzle|remaining|end_time|active_tray/.test(id) ? [id, "unavailable", a] : [id, state, a]));
  const hass = hassOf(ents);
  const d = printerDetails(hass, printerEntities(hass, "sensor.workshop_printer_print_status"), "printing", NOW);
  assert.deepEqual([d.nozzle, d.remaining, d.finishAt, d.filament], [null, null, null, null]);
  assert.ok(d.bed && d.layer === 120);
  // none at all: a printer with only a status shows no rows
  const bare = hassOf([["sensor.p_print_status", "running", { device_class: "enum" }]]);
  const e = printerEntities(bare, "sensor.p_print_status");
  assert.deepEqual(Object.values(printerDetails(bare, e, "printing", NOW)).filter((v) => v !== null), []);
  // set by hand to none: left out although found
  const h2 = hassOf([...bambuEntities("running", "40"), ...card.bambu]);
  assert.equal(printerDetails(h2, printerEntities(h2, "sensor.workshop_printer_print_status", { print_bed: "none" }), "printing", NOW).bed, null);
});
