// What the live parts of the plan's pack items show now (#466): each group's value from its slot's entity, read from
// Home Assistant's states. The view hands the values to the viewer (setLiveValues), which moves the parts towards them.
// Kept out of live-parts.ts, which the 3D bundle imports, so the viewer carries no state reading.
// Ported from NeonPlan 3D 3.4.0 (MIT, Mastershort).

import { isActive, lightTint } from "./devices.ts";
import { fanSweeps, fanTurn } from "./live-fx.ts";
import type { Floor } from "./model.ts";
import type { ReelLook } from "./printer-ams.ts";
import { packItem } from "./packs.ts";
import { clockDigit, handTurn, type ClockTime } from "./clock-hands.ts";
import { AMS_SLOT, FAN_SLOT, TIME_SLOT, hasLiveParts, liveGroups, slotDomains, slotEntity, type BindKind, type GlowTint } from "./live-parts.ts";
import type { HassEntity } from "./types.ts";

const ON = /^(on|open|opening|true|home|playing|heat|cool|heat_cool|auto|dry|fan_only|cleaning|printing|running|charging|active|ok|online|connected|detected|washing|drying|rinsing|spinning)$/i;
const BAD = /^(unavailable|unknown|problem|error|fault|failed|offline|disconnected|alarm|triggered|jammed|low)$/i;
/** Binary sensors whose "on" is a fault for a status light: a problem, a leak, smoke, gas, tampering. */
const ALARM_CLASSES = new Set(["problem", "moisture", "smoke", "gas", "carbon_monoxide", "safety", "tamper"]);

/** A number of a state: its share (0–1) when it reads like a percent, else as it is (clamped to 0–1). */
function share(st: HassEntity): number | null {
  // a cover that only tilts (a louvred roof, #609) has a tilt position and no position
  const pos = st.attributes?.current_position ?? st.attributes?.current_tilt_position ?? st.attributes?.percentage ?? st.attributes?.progress;
  if (typeof pos === "number" && Number.isFinite(pos)) return Math.max(0, Math.min(1, pos / 100));
  const n = Number(st.state);
  if (!Number.isFinite(n) || st.state === "") return null;
  if (st.attributes?.unit_of_measurement === "%" || n > 1) return Math.max(0, Math.min(1, n / 100));
  return Math.max(0, Math.min(1, n));
}

/**
 * The value a part shows for its entity's state: 0–1 for moving, turning, filling and glowing parts; for a status
 * light 1 (fine, on), 0 (off), -1 (a fault, unavailable), 2 (armed away: red, steady) or 3 (armed at home, unlocked: amber). Without a state: rest (0).
 */
export function bindValue(kind: BindKind, st: HassEntity | undefined): number {
  if (!st) return 0;
  const state = String(st.state ?? "");
  if (kind === "blink") {
    if (BAD.test(state)) return -1;
    // an alarm panel (#606): disarmed 1 (green), armed away 2 (red), armed home, night, vacation, arming or pending 3 (amber);
    // triggered is a fault (above). A lock: locked 1 (green), unlocked or open 3 (amber); jammed is a fault. A siren that is on sounds: a fault.
    const domain = String(st.entity_id ?? "").split(".")[0];
    if (domain === "alarm_control_panel") return state === "disarmed" ? 1 : state === "armed_away" ? 2 : state.startsWith("armed_") || state === "arming" || state === "pending" ? 3 : 0;
    if (domain === "lock") return state === "locked" ? 1 : /^(unlocked|unlocking|open|opening|locking)$/.test(state) ? 3 : 0;
    if (domain === "siren" && state === "on") return -1;
    // a problem, leak or smoke sensor: a fault while it reports one, fine while it does not
    if (ALARM_CLASSES.has(String(st.attributes?.device_class ?? "")) && (state === "on" || state === "off")) return state === "on" ? -1 : 1;
    if (ON.test(state)) return 1;
    const n = Number(state);
    return Number.isFinite(n) && state !== "" ? (n > 0 ? 1 : 0) : 0;
  }
  // a level fills, a travelling part (a stairlift) goes to its share: a position %, a cover's position, or on (at the top) and off
  if (kind === "level" || kind === "travel") return share(st) ?? (ON.test(state) ? 1 : 0);
  const domain = st.entity_id.split(".")[0];
  const p = domain === "cover" || domain === "fan" || domain === "valve" ? share(st) : null;
  // a fan running in reverse turns its part the other way (#622)
  const way = kind === "spin" && domain === "fan" && st.attributes?.direction === "reverse" ? -1 : 1;
  if (p !== null && state !== "closed" && state !== "off") return way * Math.max(p, kind === "spin" ? 0.3 : 0);
  if (BAD.test(state)) return 0;
  if (ON.test(state)) return 1;
  const n = Number(state);
  // a power or speed reading: running while above a few watts
  if (Number.isFinite(n) && state !== "") return st.attributes?.unit_of_measurement === "%" ? Math.max(0, Math.min(1, n / 100)) : n > 5 ? 1 : 0;
  return 0;
}

/** The entity that drives an item's fan: the fan of a lamp with a fan, else the item's own entity. */
function fanSource(fan: string | null | undefined, own: string | null): string | null {
  return fan && fan !== "none" ? fan : own && own !== "none" ? own : null;
}

/**
 * How fast an item's fan blades turn (#1084, -1 to 1): the fan entity of a lamp with a fan, else the item's own entity
 * – a fan at its speed (negative in reverse, #622), anything else that is on at a middle pace; a light alone drives no
 * blades.
 */
export function spinValue(fan: string | null | undefined, own: string | null, states: Record<string, HassEntity>): number {
  const src = fanSource(fan, own);
  if (!src) return NaN;
  const st = states[src];
  const domain = src.split(".")[0];
  if (domain === "fan") return fanTurn(st);
  if (domain === "light" || !st) return 0;
  return isActive(st) ? 0.6 : bindValue("spin", st) > 0 ? 0.6 : 0;
}

/** Whether an item's fan head sweeps (#622): 1 while its fan runs and oscillates, 0 when not, NaN with no fan entity. */
export function sweepValue(fan: string | null | undefined, own: string | null, states: Record<string, HassEntity>): number {
  const src = fanSource(fan, own);
  if (!src || !src.startsWith("fan.")) return NaN;
  return fanSweeps(states[src]) ? 1 : 0;
}

/**
 * The values of the plan's live parts, by "<furniture id>|<group key>" (live-parts.ts liveKey): 0–1, -1 for a status
 * light's fault, NaN where no entity is linked (the part stands as drawn). Empty when nothing in the plan lives.
 * `tints` (#616), when given, gets the colour and level of each glowing group whose slot is a light that is on; every
 * group of the slot follows the same light. `reels` (#658): how the reels of each printer or AMS look, by item id.
 * `time`: what the clocks show.
 */
export function liveValues(floors: readonly Floor[], states: Record<string, HassEntity>, own: (furnitureId: string) => string | null, tints?: Map<string, GlowTint>, reels?: ReadonlyMap<string, readonly (ReelLook | null)[]>, time?: ClockTime): Map<string, number> {
  const out = new Map<string, number>();
  for (const floor of floors) {
    for (const f of floor.furniture) {
      if (!f.type.startsWith("pack:")) continue;
      const item = packItem(f.type);
      if (!item || !hasLiveParts(item)) continue;
      const mine = own(f.id);
      for (const [key, g] of liveGroups(item.parts)) {
        if (g.bind.slot === FAN_SLOT) {
          out.set(`${f.id}|${key}`, g.bind.kind === "sweep" ? sweepValue(f.fan, mine, states) : spinValue(f.fan, mine, states));
          continue;
        }
        if (g.bind.slot === TIME_SLOT) {
          const n = g.bind.piece ?? 1;
          out.set(`${f.id}|${key}`, !time ? NaN : g.bind.kind === "digit" ? clockDigit(n, time) : handTurn(n === 1 ? "hour" : "minute", time));
          continue;
        }
        if (g.bind.slot === AMS_SLOT) {
          const reel = reels?.get(f.id)?.[(g.bind.piece ?? 1) - 1];
          out.set(`${f.id}|${key}`, !reel ? NaN : g.bind.amount === 0 ? (reel.fill > 0 ? 1 : 0) : reel.fill);
          const c = reel?.color ? Number.parseInt(reel.color.slice(1), 16) : null;
          if (tints && c !== null && g.bind.amount !== 0) tints.set(`${f.id}|${key}`, { color: [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], level: 1 });
          continue;
        }
        const slot = item.slots?.find((s) => s.id === g.bind.slot);
        const ent = slotEntity(f.binds, g.bind.slot, item.slots?.length ?? 1, mine, slotDomains(slot));
        out.set(`${f.id}|${key}`, ent ? bindValue(g.bind.kind, states[ent]) : NaN);
        if (tints && ent && g.bind.kind === "glow") {
          const tint = lightTint(states[ent]);
          if (tint) tints.set(`${f.id}|${key}`, tint);
        }
      }
    }
  }
  return out;
}
