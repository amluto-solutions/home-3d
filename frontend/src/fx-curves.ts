// The curves the small live effects (#622) move by: a puddle spreading and its ripple, a warning lock's pulse, an event's
// burst of rings, an Assist satellite's ring, and the specs' signature. Pure functions and numbers only. Split from
// live-fx.ts (run 26 speed): only the effects' lazy chunk (viewer/fx-view.ts) needs them, so the always-loaded wall
// tablet path does not carry them.

import type { AssistStage, FxSpec } from "./live-fx.ts";

/** A puddle starts this wide (radius, m) … */
export const PUDDLE_MIN = 0.12;
/** … and spreads to at most this (m) … */
export const PUDDLE_MAX = 0.55;
/** … with this time constant (s): two thirds of the way in two minutes, near its full size after ten. */
export const PUDDLE_SPREAD = 120;

/** A ripple runs out from the middle to the edge in this long (s), then the next drop falls. */
export const RIPPLE_PERIOD = 2.6;

/** A wet leak sensor's puddle radius (m), `age` seconds after it turned wet: fast at first, ever slower. */
export function puddleRadius(age: number): number {
  const t = Math.max(0, Number.isFinite(age) ? age : 0);
  return PUDDLE_MIN + (PUDDLE_MAX - PUDDLE_MIN) * (1 - Math.exp(-t / PUDDLE_SPREAD));
}

/**
 * A ripple at `t` seconds: its radius as a share of the puddle (0.15 to 0.95, slowing as it spreads, as a ring on water
 * does) and how much it shows (fading as it goes, gone by the end, so the next one starts unseen).
 */
export function rippleAt(t: number): { r: number; alpha: number } {
  const k = (((t % RIPPLE_PERIOD) + RIPPLE_PERIOD) % RIPPLE_PERIOD) / RIPPLE_PERIOD;
  const out = 1 - (1 - k) * (1 - k);
  return { r: 0.15 + 0.8 * out, alpha: Math.min(1, k * 8) * (1 - k) * (1 - k) };
}

/** A pulse of a warning lock at `t` seconds: a ring going out once a second and a bit, and the badge's glow beat. */
export const LOCK_PULSE = 1.1;
export function lockPulse(t: number): { r: number; alpha: number; beat: number } {
  const k = (((t % LOCK_PULSE) + LOCK_PULSE) % LOCK_PULSE) / LOCK_PULSE;
  const out = 1 - Math.pow(1 - k, 3);
  return { r: 0.35 + 0.65 * out, alpha: (1 - k) * (1 - k), beat: 0.55 + 0.45 * Math.cos(k * Math.PI * 2) };
}

/** A new event counts as just now for this long (ms); a state coming back after a restart is older and no event. */
export const EVENT_FRESH = 30_000;

/** A burst lasts this long (s) … */
export const BURST_TIME = 1.4;
/** … with its rings this far apart (s) … */
export const BURST_GAP = 0.28;
/** … and this many rings, each from a small ring at the pin out to BURST_REACH metres. */
export const BURST_RINGS = 2;
export const BURST_REACH = 0.75;

/**
 * Whether an event entity fired between two looks: its time stamp moved on to a recent one. The first look
 * (`prev` NaN or undefined) never fires, so opening the view or a restart shows no burst for an old event.
 */
export function eventFired(prev: number | undefined, at: number, now: number): boolean {
  if (prev === undefined || !Number.isFinite(prev) || !Number.isFinite(at)) return false;
  return at > prev && now - at < EVENT_FRESH;
}

/**
 * Ring `i` of a burst `t` seconds after it began: its radius (m) and how much it shows. A ring leaves fast and slows
 * (cubic ease out), fading as it spreads; null before it starts and after it ends.
 */
export function burstRing(t: number, i: number): { r: number; alpha: number } | null {
  const life = BURST_TIME - BURST_GAP * (BURST_RINGS - 1);
  const k = (t - i * BURST_GAP) / life;
  if (k < 0 || k >= 1) return null;
  const out = 1 - Math.pow(1 - k, 3);
  return { r: 0.06 + (BURST_REACH - 0.06) * out, alpha: Math.pow(1 - k, 1.5) };
}

/** The ring's colour per step: blue while it listens, violet while it thinks, green while it answers. */
export const ASSIST_COLOURS: Record<AssistStage, number> = { listening: 0x3d9bff, processing: 0xb06bff, responding: 0x3dff8a };

/**
 * The satellite's ring at `t` seconds into a step: listening breathes (it swells and settles, 1.6 s a breath),
 * processing is a short arc going round (a turn in 1.2 s, its `turn` in radians), responding sends rings out like a
 * voice (0.9 s apart, `r` from 0.6 to 1.4 of its size, fading). Still (`still`): one steady ring.
 */
export function assistRing(stage: AssistStage, t: number, still = false): { r: number; alpha: number; turn: number } {
  if (still) return { r: 1, alpha: 0.85, turn: 0 };
  if (stage === "listening") {
    const b = 0.5 - 0.5 * Math.cos((t / 1.6) * Math.PI * 2);
    return { r: 0.9 + 0.2 * b, alpha: 0.55 + 0.4 * b, turn: 0 };
  }
  if (stage === "processing") return { r: 1, alpha: 0.9, turn: -((t / 1.2) % 1) * Math.PI * 2 };
  const k = (t % 0.9) / 0.9;
  return { r: 0.6 + 0.8 * (1 - (1 - k) * (1 - k)), alpha: (1 - k) * Math.min(1, k * 6), turn: 0 };
}

/** A short signature of the specs: the viewer rebuilds nothing while it stays the same. */
export function fxSig(specs: readonly FxSpec[]): string {
  return specs
    .map((s) => {
      const where = `${s.floorId}@${s.x.toFixed(2)},${s.z.toFixed(2)}`;
      if (s.kind === "leak") return `L${s.id}${where}:${s.since}`;
      if (s.kind === "event") return `E${s.id}${where}:${s.at}`;
      if (s.kind === "assist") return `A${s.id}${where}:${s.stage}`;
      return `K${s.id}${where}:${s.look}`;
    })
    .sort()
    .join("|");
}
