// Small live effects (#622): what a fan's direction and oscillation, a leak sensor, a door's smart lock, an event entity
// and an Assist satellite show in 3D, and how each moves over time. Pure functions and numbers only (no three.js, no
// DOM, no Home Assistant calls): the view reads the states into specs (view3d.ts), the viewer draws them
// (viewer/fx-view.ts) and moves them with these curves (fx-curves.ts: only the effects' lazy chunk needs those, run 26 speed). Every curve is eased: blades speed up and coast down, a fan's
// head sweeps like a pendulum and slows to a stop where it is, a puddle spreads fast at first and then ever slower.

import type { HassEntity } from "./types.ts";

// ---------------------------------------------------------------- fans: direction and oscillation

/**
 * How fast and which way a fan's blades turn (-1 to 1): its speed (0–1, a middle speed when it reports none) while it
 * is on, negative while Home Assistant says its `direction` is "reverse" (a ceiling fan's winter mode).
 */
export function fanTurn(st: HassEntity | undefined): number {
  if (!st || st.state !== "on") return 0;
  const pct = st.attributes.percentage;
  const speed = typeof pct === "number" && Number.isFinite(pct) ? Math.max(0, Math.min(1, pct / 100)) : 0.6;
  return st.attributes.direction === "reverse" ? -speed : speed;
}

/** Whether a fan that is on sweeps its head from side to side (`oscillating`). */
export function fanSweeps(st: HassEntity | undefined): boolean {
  return !!st && st.state === "on" && st.attributes.oscillating === true;
}

/** Blades get up to speed in about this long (s, the time constant: about 2.5 s to full) … */
export const SPIN_UP = 0.8;
/** … and coast down more slowly (a fan has no brake). */
export const SPIN_DOWN = 1.6;
/** Below this speed (share of full) the blades count as standing. */
export const SPIN_REST = 0.004;

/**
 * One step of `dt` seconds of a fan's blades from the speed `v` (signed, as fanTurn) towards `target`: up to speed
 * with SPIN_UP, slowing with SPIN_DOWN. Reversing runs down through standing and up the other way, never a flip.
 */
export function spinEase(v: number, target: number, dt: number): number {
  if (dt <= 0) return v;
  // speeding up only while it turns the way it should and slower than it should
  const faster = (v === 0 || Math.sign(v) === Math.sign(target)) && Math.abs(target) > Math.abs(v);
  const next = target + (v - target) * Math.exp(-dt / (faster ? SPIN_UP : SPIN_DOWN));
  return Math.abs(next) < SPIN_REST && Math.abs(target) < SPIN_REST ? 0 : next;
}

/** A fan's head sweeps this far to either side (degrees) … */
export const SWEEP_DEG = 40;
/** … taking this long (s) for a sweep there and back, about five a minute like a real desk fan. */
export const SWEEP_PERIOD = 12;
/** The time constant (s) of the sweep's own motor starting and stopping. */
export const SWEEP_EASE = 0.7;

/** A sweeping head: where it is in its swing (radians of the period) and how fast the swing goes (radians a second). */
export interface SweepState {
  phase: number;
  rate: number;
}

/**
 * One step of a fan head's sweep: its swing rate eases towards its full pace while `on`, towards standing when not,
 * and the head turns as a pendulum does (a sine of the phase: it slows at either end). Turned off, it stops where it
 * is, as a real fan's head does. Returns the head's turn (radians, + to the left). Changes `s` in place.
 */
export function sweepStep(s: SweepState, on: boolean, dt: number): number {
  const full = (Math.PI * 2) / SWEEP_PERIOD;
  if (dt > 0) {
    s.rate = (on ? full : 0) + (s.rate - (on ? full : 0)) * Math.exp(-dt / SWEEP_EASE);
    if (!on && s.rate < full * 0.01) s.rate = 0;
    s.phase = (s.phase + s.rate * dt) % (Math.PI * 2);
  }
  return sweepAngle(s.phase);
}

/** The head's turn (radians) at a phase of its swing. */
export function sweepAngle(phase: number): number {
  return SWEEP_DEG * (Math.PI / 180) * Math.sin(phase);
}

// ---------------------------------------------------------------- leaks: a puddle at the sensor

/** A binary sensor that reports a leak (moisture) and is wet now. */
export function leakWet(st: HassEntity | undefined): boolean {
  return !!st && st.entity_id.startsWith("binary_sensor.") && st.attributes.device_class === "moisture" && st.state === "on";
}

// ---------------------------------------------------------------- locks at doors

/** How a door's smart lock shows: locked, unlocked, jammed, or locked while its door stands open (a warning). */
export type LockLook = "locked" | "unlocked" | "jammed" | "open_locked";

/**
 * A door's lock as shown on the door: jammed above all, locked (a warning while the door's contact says it is open:
 * the bolt is out and the door will not shut), unlocked while unlocked, unlatched or on its way; null when unknown.
 */
export function lockLook(state: string | undefined, doorOpen: boolean): LockLook | null {
  if (state === "jammed") return "jammed";
  if (state === "locked") return doorOpen ? "open_locked" : "locked";
  if (state === "unlocked" || state === "unlocking" || state === "open" || state === "opening" || state === "locking") return "unlocked";
  return null;
}

/** The colours of a lock badge and its pulse: green locked, amber unlocked, red jammed, amber pulsing when open while locked. */
export const LOCK_COLOURS: Record<LockLook, number> = { locked: 0x3dff8a, unlocked: 0xffb02e, jammed: 0xff3b4f, open_locked: 0xffb02e };

/** A warning a lock gives at its door: jammed, or locked while the door is open; these pulse. */
export function lockWarns(look: LockLook | null | undefined): boolean {
  return look === "jammed" || look === "open_locked";
}

// ---------------------------------------------------------------- event entities

/** When an event entity's last event was (ms), from its state (a time stamp); NaN when it never fired. */
export function eventAt(st: HassEntity | undefined): number {
  return st && st.entity_id.startsWith("event.") ? Date.parse(st.state) : NaN;
}

/** Events within this long (ms) show in the "What's going on?" list. */
export const EVENT_RECENT = 15 * 60_000;

/** A burst's colour by the event's kind: a doorbell amber, a button or anything else the accent. */
export function eventColour(st: HassEntity | undefined): number {
  return st?.attributes.device_class === "doorbell" ? 0xffb02e : st?.attributes.device_class === "motion" ? 0xff7a3d : 0x37e0ff;
}

// ---------------------------------------------------------------- Assist satellites

/** The steps of a voice satellite worth a ring: it listens, thinks, answers. Idle (and anything else) shows none. */
export type AssistStage = "listening" | "processing" | "responding";

/** A satellite's step from its state (assist_satellite), null while idle, unknown or unavailable. */
export function assistStage(st: HassEntity | undefined): AssistStage | null {
  const s = st?.state;
  return s === "listening" || s === "processing" || s === "responding" ? s : null;
}

// ---------------------------------------------------------------- room effects (#627, drawn by the env-fx.ts chunk)

/** What a device adds to its room: smoke or CO haze, a valve's lever, a humidifier's mist, a water heater's glow, a flow. */
export type EnvKind = "haze" | "valve" | "mist" | "heater" | "flow";

/**
 * A device's room effect by its domain and class, null for none. The 3D view loads the effects' chunk only for a plan
 * with such a device; this is all of it that every wall tablet carries.
 */
export function envKind(st: HassEntity | undefined): EnvKind | null {
  if (!st) return null;
  const d = st.entity_id.split(".")[0];
  const c = st.attributes.device_class;
  if (d === "valve") return "valve";
  if (d === "humidifier") return "mist";
  if (d === "water_heater") return "heater";
  if (d === "binary_sensor" && (c === "smoke" || c === "carbon_monoxide" || c === "gas")) return "haze";
  return d === "sensor" && (c === "volume_flow_rate" || (c === "gas" && /\/(h|min|s)$/.test(String(st.attributes.unit_of_measurement)))) ? "flow" : null;
}

// ---------------------------------------------------------------- what the viewer draws

/** One effect for the viewer, at a spot of a floor (plan metres; y above the floor). */
export type FxSpec =
  | { kind: "leak"; id: string; floorId: string; x: number; z: number; since: number }
  | { kind: "event"; id: string; floorId: string; x: number; y: number; z: number; at: number; colour: number }
  | { kind: "assist"; id: string; floorId: string; x: number; y: number; z: number; stage: AssistStage }
  /** A warning lock (jammed, or locked with its door open): a pulse on the door frame, facing the room along `theta`. */
  | { kind: "lock"; id: string; floorId: string; x: number; y: number; z: number; theta: number; look: LockLook };
