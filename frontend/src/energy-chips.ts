// Own chips in the header bar (#621): an admin picks any entity to show beside Consumption, Solar and Battery, with an
// optional label and icon, in an order of their own, and can hide the energy chips. Stored in the home settings
// (building.energy.chips, building.energy.hide_energy_chips).

import type { HassEntity, HomeAssistant } from "./types.ts";
import type { Building, EnergyChip } from "./model.ts";

/** How many own chips a home can hold (the backend allows the same). */
export const MAX_ENERGY_CHIPS = 12;

/** Selector of everything at the top of the stage that other things (the seasonal greeting) keep clear of (#621). */
export const TOP_CONTROLS_SELECTOR = ":scope > .fp3d-energy, :scope > .fp3d-energy .fp3d-energy-chip, :scope > .fp3d-walk-btn, :scope > .fp3d-walk-exit";

/** The chips of a home in their order: only entries with an entity id, no entity twice, at most MAX_ENERGY_CHIPS. */
export function energyChips(energy: Building["energy"] | null | undefined): EnergyChip[] {
  const raw = Array.isArray(energy?.chips) ? energy!.chips! : [];
  const out: EnergyChip[] = [];
  for (const c of raw) {
    if (!c || typeof c.entity !== "string" || !c.entity.includes(".")) continue;
    if (out.some((x) => x.id === c.id)) continue;
    out.push(c);
    if (out.length >= MAX_ENERGY_CHIPS) break;
  }
  return out;
}

/** Whether the built-in energy chips (Consumption, Grid, Solar, Battery …) show. */
export function energyChipsHidden(energy: Building["energy"] | null | undefined): boolean {
  return energy?.hide_energy_chips === true;
}

/** A chip list with the chip `id` moved one place up (-1) or down (1); the same list when it cannot move. */
export function moveChip(chips: EnergyChip[], id: string, by: -1 | 1): EnergyChip[] {
  const i = chips.findIndex((c) => c.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= chips.length) return chips;
  const next = [...chips];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export interface ChipView {
  id: string;
  entity: string;
  label: string;
  /** The state as Home Assistant words it, with its unit ("21.5 °C", "Sunny", "Open"). */
  value: string;
  /** Material Design icon name without "mdi:" ("" = none). */
  icon: string;
  /** The entity is gone or has no state. */
  missing: boolean;
  /** Whether a threshold is crossed: the accent turns amber (warn) or red (alert). */
  level: "ok" | "warn" | "alert";
}

/** Which level a state is at for the chip's thresholds (#621). A number is compared with warn and alert; a state with alert_state. */
export function chipLevel(chip: EnergyChip, state: string | undefined): "ok" | "warn" | "alert" {
  if (state === undefined || state === "unavailable" || state === "unknown") return "ok";
  if (chip.alert_state && state.trim().toLowerCase() === chip.alert_state.trim().toLowerCase()) return "alert";
  const n = state.trim() === "" ? NaN : Number(state);
  if (!Number.isFinite(n)) return "ok";
  const below = chip.direction === "below";
  const crossed = (t: unknown) => typeof t === "number" && Number.isFinite(t) && (below ? n <= t : n >= t);
  if (crossed(chip.alert)) return "alert";
  return crossed(chip.warn) ? "warn" : "ok";
}

/** The state as Home Assistant words it, else the raw state with its unit. */
export function chipValue(hass: HomeAssistant | undefined, st: HassEntity): string {
  try {
    const own = (hass as { formatEntityState?: (s: HassEntity) => string } | undefined)?.formatEntityState?.(st);
    if (own) return own;
  } catch {
    // an older Home Assistant: the raw state below
  }
  const unit = st.attributes?.unit_of_measurement;
  return typeof unit === "string" && unit && !["unavailable", "unknown"].includes(st.state) ? `${st.state} ${unit}` : st.state;
}

/** What one chip shows now. */
export function chipView(hass: HomeAssistant | undefined, chip: EnergyChip): ChipView {
  const st = hass?.states?.[chip.entity];
  const name = (chip.label ?? "").trim() || (typeof st?.attributes?.friendly_name === "string" ? st.attributes.friendly_name : chip.entity);
  const own = (chip.icon ?? "").replace(/^mdi:/, "").replace(/[^a-z0-9-]/gi, "");
  const fromState = typeof st?.attributes?.icon === "string" && st.attributes.icon.startsWith("mdi:") ? st.attributes.icon.slice(4).replace(/[^a-z0-9-]/gi, "") : "";
  return { id: chip.id, entity: chip.entity, label: name, value: st ? chipValue(hass, st) : "?", icon: own || fromState, missing: !st, level: chipLevel(chip, st?.state) };
}

/** Every chip of a home as it shows now, in order. */
export function chipViews(hass: HomeAssistant | undefined, energy: Building["energy"] | null | undefined): ChipView[] {
  return energyChips(energy).map((c) => chipView(hass, c));
}
