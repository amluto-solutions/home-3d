// The sheet of a device (#809): one control and one main button for every kind, words that say what happens, nothing a
// device cannot do.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { emptyBuilding, newFloor, type Building } from "../model.ts";
import { heatOf, heatStep, hoursOf, HOURS_MS, planOf, printerButtons, sheetKind, shownSwatch, swatches } from "../device-sheet-model.ts";
import { shareAt, valueAt } from "./big-bar.ts";
import { sheetPlace } from "../sheet-frame.ts";
import { tapSwitches } from "../tap-switches.ts";
import { maySwitch } from "../may-switch.ts";
import { setAskHost, type AskRequest } from "../ask.ts";

const { Fp3dDeviceSheet } = (await import("./device-sheet.ts")) as unknown as { Fp3dDeviceSheet: new () => Record<string, any> };

type State = { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string };
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): State => ({ entity_id, state, attributes });

/** Everything a template holds, as one text. */
function flat(v: unknown): string {
  if (v == null || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object") {
    const t = v as { strings?: readonly string[]; values?: unknown[] };
    return t.strings && t.values ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  }
  return String(v);
}
/** The words of the buttons, top to bottom. */
const buttons = (text: string) => [...text.matchAll(/<button[^>]*?class="?(main|more|chip|round)[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[2].replace(/<[^>]*>/g, "").trim());

function sheet(state: State, more: Record<string, unknown> = {}, others: State[] = []) {
  const calls: string[] = [];
  const el = new Fp3dDeviceSheet();
  el.hass = {
    language: "en",
    config: { unit_system: {} },
    areas: {},
    entities: {},
    devices: {},
    states: Object.fromEntries([state, ...others].map((s) => [s.entity_id, s])),
    callService: async (d: string, s: string, data: Record<string, unknown>) => void calls.push(`${d}.${s} ${JSON.stringify({ ...data, entity_id: undefined })}`),
  };
  el.args = { entity: state.entity_id, building: emptyBuilding(), at: null, ...more };
  return { el, calls, text: () => flat(el.render()), main: () => buttons(flat(el.render())) };
}

test("only a lamp switches on a tap; every other device opens its sheet", () => {
  for (const id of ["light.a", "light.group"]) assert.equal(tapSwitches(id), true, id);
  for (const id of ["switch.a", "input_boolean.a", "fan.a", "cover.a", "button.a", "climate.a", "lock.a", "media_player.a", "siren.a", "vacuum.a", "sensor.a"]) assert.equal(tapSwitches(id), false, id);
});

test("a plug that must stay on is only switched in its sheet; a marked lamp asks; a lamp's name protects nothing", () => {
  const hass = { states: Object.fromEntries([st("switch.a", "on", { friendly_name: "Freezer" }), st("switch.b", "on", { friendly_name: "Desk" }), st("light.c", "on", { friendly_name: "Server room" })].map((s) => [s.entity_id, s])) } as never;
  assert.equal(maySwitch(hass, "switch.a"), "sheet");
  assert.equal(maySwitch(hass, "switch.b"), "free");
  assert.equal(maySwitch(hass, "switch.b", null, "DO NOT TURN OFF"), "sheet");
  assert.equal(maySwitch(hass, "switch.b", null, "Always on: plug"), "sheet");
  assert.equal(maySwitch(hass, "switch.b", new Set(["switch.b"])), "sheet");
  assert.equal(maySwitch(hass, "light.c"), "free");
  assert.equal(maySwitch(hass, "light.c", new Set(["light.c"])), "ask");
  assert.equal(maySwitch(hass, "cover.d", new Set(["cover.d"])), "ask");
});

test("every kind of device has a sheet with its name, a way out and Home Assistant's settings", () => {
  const all = [
    st("light.a", "on", { brightness: 128, supported_color_modes: ["brightness"] }), st("switch.a", "on"), st("climate.a", "heat", { temperature: 20, hvac_modes: ["heat", "off"] }), st("cover.a", "open", { supported_features: 15, current_position: 40 }),
    st("media_player.a", "playing", { supported_features: 4 | 16 | 32, volume_level: 0.4, media_title: "Song" }), st("vacuum.a", "docked", { supported_features: 8192 | 4 | 16 | 512 }), st("lock.a", "locked"), st("camera.a", "idle"), st("fan.a", "on", { supported_features: 1, percentage: 60 }),
    st("humidifier.a", "on", { humidity: 45 }), st("sensor.a", "21.44", { unit_of_measurement: "°C" }), st("binary_sensor.a", "off"), st("button.a", "unknown"), st("scene.a", "unknown"), st("select.a", "one", { options: ["one", "two"] }), st("number.a", "5", { min: 0, max: 10 }),
    st("water_heater.a", "eco", { temperature: 50 }), st("lawn_mower.a", "docked"), st("valve.a", "closed"), st("siren.a", "off"), st("alarm_control_panel.a", "disarmed"), st("todo.a", "3"), st("weather.a", "sunny"), st("person.a", "home"),
  ];
  for (const s of all) {
    s.attributes.friendly_name = "Sample thing";
    const { text } = sheet(s);
    const got = text();
    assert.match(got, /<h2>Sample thing<\/h2>/, s.entity_id);
    assert.match(got, /All settings/, s.entity_id);
    assert.match(got, /aria-label=Close/, s.entity_id);
    assert.doesNotMatch(got, /undefined|NaN|\[object/, s.entity_id);
    // gone: it says so and offers nothing to switch
    const gone = sheet({ ...s, state: "unavailable" });
    assert.doesNotMatch(gone.text(), /undefined|NaN/, s.entity_id);
  }
});

test("a lamp: brightness, colours when it has them, and one button for off and on", () => {
  const colour = sheet(st("light.a", "on", { supported_color_modes: ["hs", "color_temp"], min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500, brightness: 199 }));
  assert.match(colour.text(), /h3d-big-bar/);
  assert.equal(colour.text().match(/class="colour[" ]/g)!.length, 6);
  assert.ok(colour.main().includes("Turn off"));
  assert.equal(sheet(st("light.a", "on", { supported_color_modes: ["brightness"] })).text().match(/class="colour"/g), null);
  assert.doesNotMatch(sheet(st("light.a", "off", { supported_color_modes: ["onoff"] })).text(), /h3d-big-bar/);
  assert.ok(sheet(st("light.a", "off")).main().includes("Turn on"));
});

test("a lamp's colours stay inside what it can do; the one it shows is marked", () => {
  const lamp = st("light.a", "on", { supported_color_modes: ["color_temp"], min_color_temp_kelvin: 2700, max_color_temp_kelvin: 5000, color_mode: "color_temp", color_temp_kelvin: 4100 });
  const list = swatches(lamp as never);
  assert.deepEqual(list.map((s) => s.data.color_temp_kelvin), [2700, 4000, 5000]);
  assert.equal(shownSwatch(lamp as never, list)?.data.color_temp_kelvin, 4000);
  assert.equal(shownSwatch({ ...lamp, state: "off" } as never, list), null);
});

test("heating: three temperatures, or the programmes Home Assistant names; a device's own time tables stay away", () => {
  const h = (a: Record<string, unknown>) => heatOf(st("climate.a", "heat", { temperature: 20, min_temp: 5, max_temp: 30, hvac_modes: ["off", "heat"], ...a }) as never, "°C");
  assert.deepEqual(h({}).fixed.map((f) => f.value), [17, 20, 22]);
  assert.deepEqual(h({ preset_modes: ["none", "eco", "comfort", "away", "boost"], preset_mode: "boost" }).presets, ["eco", "comfort", "boost"]);
  const own = h({ preset_modes: ["none", "Kitchen", "Kitchen 1"], preset_mode: "Kitchen" });
  assert.deepEqual([own.presets, own.fixed.length, own.preset], [[], 3, null]);
  assert.equal(heatStep(20, 1, { min: 5, max: 30, step: 0.5 }), 20.5);
  assert.equal(heatStep(30, 1, { min: 5, max: 30, step: 0.5 }), 30);
  assert.equal(heatStep(20.1, 1, { min: 5, max: 30, step: 0.1 }), 20.2);
});

test("a blind: only what it can do", () => {
  const OPEN = 1, CLOSE = 2, POS = 4, STOP = 8, TPOS = 128;
  const b = (f: number, a: Record<string, unknown> = {}, state = "open") => sheet(st("cover.a", state, { supported_features: f, ...a }));
  assert.deepEqual(b(OPEN | CLOSE | POS, { current_position: 40 }).main().slice(0, 2), ["Open", "Close"]);
  assert.match(b(OPEN | CLOSE | POS, { current_position: 40 }).text(), /h3d-big-bar/);
  assert.doesNotMatch(b(OPEN | CLOSE).text(), /h3d-big-bar/);
  assert.ok(b(OPEN | CLOSE | STOP, {}, "opening").main().includes("Stop"));
  assert.deepEqual(b(0).main().filter((x) => /Open|Close/.test(x)), []);
  // slats that are fitted the other way round are shown and sent turned
  const slats = b(TPOS, { current_tilt_position: 10 });
  const building = emptyBuilding();
  building.floors = [{ ...newFloor("ground", "Ground", 0), openings: [{ id: "w", type: "window", cover: "cover.a", slats_invert: true } as never] }];
  assert.equal(slats.text().includes("h3d-big-bar"), true);
});

test("a robot: the rooms it knows, else all of it; it goes home when it is out", () => {
  const F = 8192 | 4 | 16 | 512 | 16384;
  const { el, calls, main } = sheet(st("vacuum.a", "docked", { supported_features: F }));
  assert.deepEqual(main().slice(0, 2), ["Clean everywhere", "Find it"]);
  el._rooms = [["kitchen", "Kitchen"], ["hall", "Hall"]];
  el._picked = new Set(["kitchen"]);
  assert.ok(main().includes("Clean Kitchen"));
  el._picked = new Set(["kitchen", "hall"]);
  assert.ok(main().includes("Clean 2 rooms"));
  assert.ok(sheet(st("vacuum.a", "cleaning", { supported_features: F })).main().includes("Pause"));
  assert.deepEqual(calls, []);
});

test("a locked door has a slider, no button; an open one is locked with a tap", () => {
  const locked = sheet(st("lock.a", "locked"));
  assert.match(locked.text(), /h3d-slide-act/);
  assert.ok(!locked.main().some((b) => /lock/i.test(b)));
  assert.ok(sheet(st("lock.a", "unlocked")).main().includes("Lock"));
});

test("a plug that asks first asks with what will happen; a no switches nothing", async () => {
  const asked: AskRequest[] = [];
  setAskHost({ ask: async (r) => (asked.push(r), { ok: false, value: "" }) });
  const { el, calls } = sheet(st("switch.a", "on", { friendly_name: "Network rack" }), { ask: true });
  flat(el.render());
  el.power(false);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(asked[0].text, "Turn off Network rack?");
  assert.deepEqual(calls, []);
});

test("a garage door's pulse starts with one press, never on and off", async () => {
  const { main, text } = sheet(st("switch.a", "off"), { pulse: true });
  assert.deepEqual(main().slice(0, 1), ["Open or close"]);
  assert.doesNotMatch(text(), /Turn o/);
});

test("where one only looks nothing can be switched", () => {
  for (const s of [st("light.a", "on"), st("lock.a", "locked"), st("cover.a", "open", { supported_features: 15 }), st("vacuum.a", "docked", { supported_features: 8192 | 512 })]) {
    const { text } = sheet(s, { viewOnly: true });
    assert.doesNotMatch(text(), /class="main|h3d-slide-act|h3d-big-bar|Find it/, s.entity_id);
  }
});

test("the owner's name and the room of the plan stand on the sheet", () => {
  const b: Building = emptyBuilding();
  const room = { id: "r", name: "Lounge", area_id: null, points: [[0, 0], [4, 0], [4, 4], [0, 4]] as [number, number][] };
  b.floors = [{ ...newFloor("ground", "Ground", 0), rooms: [room as never], placements: [{ entity_id: "light.a", name: "Reading lamp", x: 1, z: 1 } as never] }];
  assert.deepEqual([planOf(b, "light.a", { floorId: "ground", roomId: "r" }).own, planOf(b, "light.a", { floorId: "ground", roomId: "r" }).room], ["Reading lamp", "Lounge"]);
  const { text } = sheet(st("light.a", "on", { friendly_name: "light a 0x01" }), { building: b, at: { floorId: "ground", roomId: "r" } });
  assert.match(text(), /<h2>Reading lamp<\/h2>[\s\S]*Lounge · on/);
});

test("which sheet a device gets", () => {
  assert.equal(sheetKind("light.a", {} as never), "light");
  assert.equal(sheetKind("sensor.a", { car: "spot" } as never), "car");
  assert.equal(sheetKind("sensor.a", { printer: {} } as never), "printer");
  assert.equal(sheetKind("input_number.a", {} as never), "number");
});

test("a printer's buttons work before anybody pressed them; one that is gone is left out", () => {
  const entities = Object.fromEntries(["sensor.maker_status", "button.maker_pause", "button.maker_resume", "button.maker_stop"].map((id) => [id, { entity_id: id, device_id: "maker" }]));
  const states = { "button.maker_pause": st("button.maker_pause", "unknown"), "button.maker_resume": st("button.maker_resume", "2026-01-01T10:00:00+00:00"), "button.maker_stop": st("button.maker_stop", "unavailable") };
  assert.deepEqual(printerButtons({ entities, states } as never, "sensor.maker_status"), { pause: "button.maker_pause", resume: "button.maker_resume", stop: null });
});

test("the last 24 hours: a curve for a number, spans for on and off, nothing for nothing", () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const at = (h: number) => (now - h * 3600_000) / 1000;
  const line = hoursOf("sensor.a", [{ s: "10", lu: at(24) }, { s: "20", lu: at(12) }], now)!;
  assert.equal(line.type, "line");
  assert.deepEqual([(line as { low: number }).low, (line as { high: number }).high], [10, 20]);
  const spans = hoursOf("switch.a", [{ s: "off", lu: at(24) }, { s: "on", lu: at(6) }, { s: "off", lu: at(3) }], now) as { spans: [number, number][]; ms: number };
  assert.deepEqual(spans.spans, [[0.75, 0.875]]);
  assert.equal(spans.ms, HOURS_MS / 8);
  assert.equal(hoursOf("sensor.a", [], now), null);
  assert.equal(hoursOf("sensor.a", [{ s: "unavailable", lu: at(2) }], now), null);
});

test("the bar: a finger's place is a value on its steps, there and back", () => {
  assert.equal(valueAt(0.5, 0, 100, 1), 50);
  assert.equal(valueAt(-1, 0, 100, 5), 0);
  assert.equal(valueAt(2, 0, 100, 5), 100);
  assert.equal(valueAt(0.51, 0, 100, 5), 50);
  assert.equal(shareAt(30, 10, 40), 0.5);
  assert.equal(shareAt(20, 10, 40, true), 0.75);
});

test("where it stands: over the bar on a phone, at the side on a wide window, on the room's panel when one is open", () => {
  const r = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;
  const phone = sheetPlace(412, 839, true, [r(0, 784, 412, 55)], null, r(0, 0, 412, 839));
  assert.deepEqual([phone.side, phone.bottom], [false, 55]);
  const wide = sheetPlace(1440, 900, false, [], null, r(0, 0, 1440, 900));
  assert.equal(wide.side, true);
  const beside = sheetPlace(1440, 900, false, [], r(1040, 80, 380, 760), r(0, 0, 1440, 900));
  assert.deepEqual([beside.side, beside.width, beside.right], [true, 380, 20]);
});

test("a chosen temperature stays on show until the heating says it itself", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const heating = (temperature: number) => st("climate.a", "heat", { temperature, target_temp_step: 0.5, min_temp: 5, max_temp: 30, hvac_modes: ["heat", "off"] });
    const s = sheet(heating(20));
    const shows = () => /<output[^>]*>([^<]*)</.exec(s.text())![1];
    const told = (t: number) => (s.el.hass = { ...s.el.hass, states: { "climate.a": heating(t) } });
    s.el.chooseHeat(20.5, true);
    assert.equal(shows(), "20.5°");
    mock.timers.tick(700);
    assert.equal(s.calls.length, 1);
    assert.equal(shows(), "20.5°", "sent, the heat pump has not answered yet");
    s.el.chooseHeat(21, true);
    mock.timers.tick(700);
    told(20.5);
    assert.equal(shows(), "21°", "the answer to the press before");
    told(21);
    assert.equal(shows(), "21°");
    told(19);
    assert.equal(shows(), "19°", "somebody else changed it");
    s.el.chooseHeat(18, false);
    assert.equal(shows(), "18°");
    mock.timers.tick(15_000);
    assert.equal(shows(), "19°", "it never answered");
  } finally {
    mock.timers.reset();
  }
});

test("a car that tells neither charge nor range shows what it is linked to, with its switch; unavailable only when it is (#871)", () => {
  const b = emptyBuilding();
  const g = newFloor("g", "Ground", 0);
  b.floors = [g];
  const f = { id: "car", type: "car", x: 1, z: 1, rotation: 0, w: 1.8, d: 4.5, h: 1.5, variant: null, entity: "input_boolean.full" } as never as Building["floors"][number]["furniture"][number];
  g.furniture.push(f);
  const at = (state: string, more: State[] = []) => sheet(st("input_boolean.full", state, { friendly_name: "Charge to full" }), { building: b, car: "car" }, more);
  assert.match(at("on").text(), /<b>On<\/b>/);
  assert.deepEqual(at("on").main().slice(0, 1), ["Turn off"]);
  assert.deepEqual(at("off").main().slice(0, 1), ["Turn on"]);
  assert.doesNotMatch(at("off").text(), /navailable/);
  assert.match(at("unavailable").text(), /Unavailable/);
  assert.ok(!at("unavailable").main().includes("Turn on"));
  // a car that tells its charge speaks for itself
  f.car = { soc: "sensor.car", charging: "input_boolean.charging" };
  const told = at("off", [st("sensor.car", "78", { unit_of_measurement: "%" }), st("input_boolean.charging", "off")]);
  assert.match(told.text(), /Start charging/);
  assert.doesNotMatch(told.text(), /navailable|<b>Off/);
  // its charge is silent and the car is there: what it is linked to
  assert.match(at("on", [st("sensor.car", "unavailable")]).text(), /<b>On<\/b>/);
});

test("a car charger says first what it does, and the energy of this charge under it", () => {
  const kwh = st("sensor.box_session", "12.4", { unit_of_measurement: "kWh", device_class: "energy" });
  const { text } = sheet(kwh, { charger: { text: "Charging · 6.4 kW", on: true, from: ["sensor.box_status", "sensor.box_power"] } });
  assert.match(text(), /class="tile on"><b>Charging · 6\.4 kW<\/b><span>12\.4 kWh<\/span>/);
  // its power sensor is in the words already
  const power = st("sensor.box_power", "6400", { unit_of_measurement: "W", device_class: "power" });
  assert.match(sheet(power, { charger: { text: "Charging · 6.4 kW", on: true, from: ["sensor.box_power"] } }).text(), /<b>Charging · 6\.4 kW<\/b><\/div>/);
  // nothing known of what it does: its figure, as before
  assert.match(sheet(kwh, { charger: { text: "", on: false, from: [] } }).text(), /<b>12\.4 kWh<\/b>/);
});
