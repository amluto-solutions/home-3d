import assert from "node:assert/strict";
import { test } from "node:test";
import { chipValue, chipViews, energyChips, energyChipsHidden, MAX_ENERGY_CHIPS, moveChip, TOP_CONTROLS_SELECTOR } from "../energy-chips.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any>; styles: unknown } };

function flat(v: unknown): string {
  if (v == null || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const t = v as { strings: readonly string[]; values: unknown[] };
    return t.strings.map((s, i) => s + (i < t.values.length ? flat(t.values[i]) : "")).join("");
  }
  return String(v);
}

const states = {
  "sensor.lounge_temp": { entity_id: "sensor.lounge_temp", state: "21.5", attributes: { friendly_name: "Lounge temperature", unit_of_measurement: "°C", icon: "mdi:thermometer" } },
  "weather.home": { entity_id: "weather.home", state: "sunny", attributes: { friendly_name: "Home" } },
};
const hass = {
  language: "en",
  locale: { language: "en", number_format: "language" },
  config: { unit_system: {} },
  states,
  formatEntityState: (s: { state: string; attributes: Record<string, string> }) => (s.attributes.unit_of_measurement ? `${s.state} ${s.attributes.unit_of_measurement}` : s.state === "sunny" ? "Sunny" : s.state),
};
const chips = [
  { id: "a", entity: "weather.home", label: "Outside" },
  { id: "b", entity: "sensor.lounge_temp" },
  { id: "c", entity: "sensor.gone", icon: "mdi:alert" },
];

test("chip config: order is the list order, entries without an entity and doubles are dropped, the count is capped", () => {
  const ids = (e: object) => energyChips(e as never).map((c) => c.id);
  assert.deepEqual(ids({ chips }), ["a", "b", "c"]);
  assert.deepEqual(ids({ chips: [{ id: "x", entity: "" }, { id: "y", entity: "sensor.a" }, { id: "y", entity: "sensor.b" }] }), ["y"]);
  assert.deepEqual(ids({}), []);
  assert.deepEqual(ids({ chips: "nope" }), []);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, entity: `sensor.s${i}` }));
  assert.equal(energyChips({ chips: many } as never).length, MAX_ENERGY_CHIPS);
  assert.equal(energyChipsHidden({ hide_energy_chips: true } as never), true);
  assert.equal(energyChipsHidden({} as never), false);
});

test("chip ordering: moving up and down swaps neighbours and stops at the ends", () => {
  assert.deepEqual(moveChip(chips, "c", -1).map((c) => c.id), ["a", "c", "b"]);
  assert.deepEqual(moveChip(chips, "a", 1).map((c) => c.id), ["b", "a", "c"]);
  assert.equal(moveChip(chips, "a", -1), chips);
  assert.equal(moveChip(chips, "c", 1), chips);
  assert.equal(moveChip(chips, "zz", 1), chips);
});

test("chip views: Home Assistant's text with the unit, own label, own or entity icon, missing entity", () => {
  const v = chipViews(hass as never, { chips } as never);
  assert.deepEqual(v.map((c) => [c.label, c.value, c.icon, c.missing]), [
    ["Outside", "Sunny", "", false],
    ["Lounge temperature", "21.5 °C", "thermometer", false],
    ["sensor.gone", "?", "alert", true],
  ]);
  // an older Home Assistant without formatEntityState: the raw state with its unit
  assert.equal(chipValue({ states } as never, states["sensor.lounge_temp"] as never), "21.5 °C");
});

test("the header bar shows own chips with a tap to more-info, after the energy chips, and in the order set", () => {
  const el = new Fp3dView3d();
  el.hass = hass;
  el.building = { energy: { chips } };
  el._energy = { consumption: 800, grid: null, solar: null, battery: null, soc: null, tariff: null };
  el.flows = false;
  el.holograms = false;
  const out = flat(el.renderEnergy());
  assert.match(out, /fp3d-energy-total/);
  assert.ok(out.indexOf("fp3d-energy-total") < out.indexOf("fp3d-energy-chip"), "energy chips first");
  assert.match(out, /@click|fp3d-energy-chip/);
  assert.equal((out.match(/class="fp3d-energy-item fp3d-energy-tile fp3d-energy-chip/g) ?? []).length, 3);
  // click opens more-info of the entity
  const seen: string[] = [];
  el.dispatchEvent = (ev: CustomEvent) => (seen.push(ev.detail.entityId), true);
  const tpl = el.renderOwnChips() as { values: unknown[] }[];
  const handler = tpl[1].values.find((x) => typeof x === "function") as () => void;
  handler();
  assert.deepEqual(seen, ["sensor.lounge_temp"]);
});

test("hide energy chips: only own chips stay; no chips and hidden: nothing; the card's energy option hides all", () => {
  const el = new Fp3dView3d();
  el.hass = hass;
  el.building = { energy: { chips, hide_energy_chips: true } };
  el._energy = { consumption: 800, grid: 100, solar: 2000, battery: null, soc: null, tariff: null };
  el.flows = false;
  el.holograms = false;
  let out = flat(el.renderEnergy());
  assert.doesNotMatch(out, /fp3d-energy-total|fp3d-energy-solar|fp3d-energy-grid/);
  assert.match(out, /fp3d-energy-chip/);
  el.building = { energy: { hide_energy_chips: true } };
  assert.equal(flat(el.renderEnergy()), "");
  // own chips show without any energy sensors at all
  el.building = { energy: { chips } };
  el._energy = null;
  assert.match(flat(el.renderEnergy()), /fp3d-energy-chip/);
  el.showEnergy = false;
  assert.equal(flat(el.renderEnergy()), "");
  el.showEnergy = true;
  el.roomId = "r1";
  assert.equal(flat(el.renderEnergy()), "");
  void out;
});

test("the seasonal greeting avoids the row and each own chip; chips wrap and never widen the row", () => {
  assert.match(TOP_CONTROLS_SELECTOR, /\.fp3d-energy-chip/);
  assert.match(TOP_CONTROLS_SELECTOR, /:scope > \.fp3d-energy(,|$)/);
  const s = Fp3dView3d.styles as { cssText?: string } | { cssText?: string }[];
  const css = (Array.isArray(s) ? s : [s]).map((x) => x.cssText ?? "").join("\n");
  assert.match(css, /\.fp3d-energy \{[^}]*flex-wrap: wrap/);
  assert.match(css, /\.fp3d-energy-chip \{[^}]*max-width: min\(100%, 220px\)/);
});

test("chip thresholds: amber and red for numbers (above or below), red for an alert state, nothing for odd states", async () => {
  const { chipLevel } = await import("../energy-chips.ts");
  const up = { id: "t", entity: "sensor.co2", warn: 800, alert: 1200 };
  assert.deepEqual(["500", "800", "1000", "1200", "1500"].map((s) => chipLevel(up, s)), ["ok", "warn", "warn", "alert", "alert"]);
  const down = { id: "t", entity: "sensor.bat", warn: 30, alert: 10, direction: "below" as const };
  assert.deepEqual(["80", "30", "20", "10", "3"].map((s) => chipLevel(down, s)), ["ok", "warn", "warn", "alert", "alert"]);
  assert.equal(chipLevel({ id: "t", entity: "sensor.x", warn: 5 }, "9"), "warn", "only warn set");
  assert.equal(chipLevel({ id: "t", entity: "binary_sensor.door", alert_state: "on" }, "On"), "alert");
  assert.equal(chipLevel({ id: "t", entity: "binary_sensor.door", alert_state: "on" }, "off"), "ok");
  for (const s of ["unavailable", "unknown", "", "abc", undefined]) assert.equal(chipLevel(up, s as string | undefined), "ok");
  assert.equal(chipLevel({ id: "t", entity: "sensor.x" }, "99"), "ok", "no thresholds, no colour");
  const v = chipViews(hass as never, { chips: [{ id: "q", entity: "sensor.lounge_temp", warn: 20, alert: 30 }] } as never);
  assert.equal(v[0].level, "warn");
  const el = new Fp3dView3d();
  el.hass = hass;
  el.building = { energy: { chips: [{ id: "q", entity: "sensor.lounge_temp", alert: 20 }] } };
  el._energy = null;
  assert.match(flat(el.renderEnergy()), /fp3d-energy-chip-alert/);
});
