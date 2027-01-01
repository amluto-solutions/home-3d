// Live parts of pack items (#466): a part tied to a slot of its item moves or lights with the slot's entity – a door
// opens with its contact, a drawer slides out, a drum turns, a tank fills with its level, a status light shows ok, off
// or a fault, a part glows while on. Parts marked `spin` (fan blades) turn while the item's fan runs. The placed item
// links each slot to an entity (`Furniture.binds`); an item with one slot takes the item's own entity when none is set
// and that entity is of a kind the slot takes (an oven's power switch does not open its door). Pure logic, no DOM and no
// Home Assistant: which parts, which groups, which entity (live-values.ts reads the states; the viewer moves the parts).
// The pack format is in docs/packs.md ("Live parts"); custom_components/home_3d/packs.py checks the same lists.
// Ported from NeonPlan 3D 3.4.0 (MIT, Mastershort); slot kinds and the spin group are Home 3D's own.

import type { ClockHand } from "./clock-hands.ts";

/**
 * What a live part does: turn open about an edge, slide out, turn, fill, show a status light, glow, tilt (#609, a
 * louvre), or travel along a straight line or a path by its entity's share (1.11.0, #607: a stairlift's carriage on
 * its rail, a through-floor lift's car; #613: round the turn of an L or U stair).
 */
export type BindKind = "open" | "slide" | "spin" | "level" | "blink" | "glow" | "tilt" | "travel" | "sweep" | "reel" | "hand" | "digit";
/** The kinds a pack writes in a part's `bind`; "sweep" (#622) is a fan head's, marked with `"sweep": true` instead. */
export const BIND_KINDS: readonly BindKind[] = ["open", "slide", "spin", "level", "blink", "glow", "tilt", "travel"];

/**
 * What a slot is, so a pack item need not list names and domains: the item panel names the picker after it and offers
 * the entities of its domains first. `packs.py` has the same list.
 */
export type SlotKind = "contact" | "drawer" | "fan" | "level" | "progress" | "status" | "power" | "glow";
export const SLOT_KINDS: readonly SlotKind[] = ["contact", "drawer", "fan", "level", "progress", "status", "power", "glow"];

/** The entity domains a slot of a kind takes (an item's own entity fills its only slot only when its domain is here). */
export const SLOT_DOMAINS: Record<SlotKind, readonly string[]> = {
  contact: ["binary_sensor", "cover", "input_boolean", "lock"],
  drawer: ["binary_sensor", "cover", "input_boolean"],
  fan: ["fan", "switch", "input_boolean", "binary_sensor", "sensor"],
  level: ["sensor", "number", "input_number", "cover", "valve"],
  progress: ["sensor", "number", "input_number"],
  status: ["binary_sensor", "sensor", "switch", "device_tracker", "input_boolean", "update", "vacuum", "lawn_mower"],
  power: ["switch", "sensor", "binary_sensor", "input_boolean", "media_player", "climate", "water_heater"],
  glow: ["light", "switch", "binary_sensor", "input_boolean", "media_player"],
};

/**
 * What a linked light that is on lends a glowing part (#616): its colour (0–1 channels; null when the light reports
 * none, so the part keeps its own) and its level (0–1, devices.ts lightGlow's brightness curve).
 */
export interface GlowTint {
  color: readonly [number, number, number] | null;
  level: number;
}

/** A part's tie to its item's slot: what it does and how far. */
export interface PartBind {
  slot: string;
  kind: BindKind;
  /**
   * "open": the edge it turns about (default left, seen from the front); "back": a lid hinged along its back edge.
   * "travel" with `fold`: the side it folds up about (at the top of that edge), "back" (default), "left" or "right".
   */
  hinge?: "left" | "right" | "top" | "bottom" | "back";
  /** "slide": the way it slides, "left" or "right" seen from the front (a sliding door); without it, out to the front. */
  to?: "left" | "right";
  /** "spin": the axis it turns about (default upright, y); "tilt": the axis it tilts about, "x" (default) or "z". */
  axis?: "x" | "y" | "z";
  /**
   * "open": degrees (default 95); "slide": a share of the item's depth, or of its width when it slides `to` a side
   * (default 0.45); "spin": turns a minute at full (default 60); "tilt": degrees at full (default 90).
   */
  amount?: number;
  /**
   * Parts with the same bind and the same piece move as one model; another piece is a model of its own (#609): each
   * louvre of a louvred roof tilts about its own middle.
   */
  piece?: number;
  /** "glow" (#608): flickers like a flame while on (a bonfire, a candle, a torch); the dim "off" stays steady. */
  flicker?: boolean;
  /** "travel": where the part is at 100 %, as shares of the item's width, height and depth from where it is drawn (at 0 %). */
  run?: [number, number, number];
  /**
   * "travel" along a path instead of a straight `run` (#613: a stairlift round the turn of an L or U stair): points
   * `[x, y, z, heading]`, x, y and z placed as a part is (shares of the item's width, height and depth, x and z from
   * its middle, y from its floor), the heading in degrees about the upright (counter-clockwise seen from above). The
   * first point is a point of the part as it is drawn (at 0 %); the part goes along the points by distance, that point
   * on the path, and turns about it by the change in heading, eased over about 0.4 m so it never jumps.
   */
  path?: PathPoint[];
  /** "travel": degrees it is folded up about its `hinge` edge while parked at either end (a stairlift's seat); it unfolds as it sets off. */
  fold?: number;
}

/** A point of a travelling part's path: x, y, z (shares of the item, as a part is placed) and its heading in degrees. */
export type PathPoint = [number, number, number, number];

/** "travel": the most points a path may have (packs.py checks the same). */
export const MAX_PATH_POINTS = 64;

/** "travel" along a path: the half length (m) over which a change of heading is eased. */
export const PATH_EASE = 0.2;

/** A path in metres, in the item's own coordinates (x already turned round for a mirrored item), headings in radians. */
export interface PathTrack {
  pts: [number, number, number, number][];
  /** The distance along the path to each point (m), from 0 to `length`. */
  at: number[];
  length: number;
}

/** A path of shares made a track in metres for an item of width W, height H and depth D (mirrored: x and headings turn round). */
export function pathTrack(path: readonly (readonly number[])[], W: number, H: number, D: number, mirrored = false): PathTrack {
  const mx = mirrored ? -1 : 1;
  const pts = path.map((q) => [mx * q[0] * W, q[1] * H, q[2] * D, mx * (q[3] ?? 0) * (Math.PI / 180)] as [number, number, number, number]);
  const at = [0];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, at, length: at[at.length - 1] ?? 0 };
}

/** The point of a track at a distance `s` along it (m) and its heading there as written, not eased. */
function trackPoint(tr: PathTrack, s: number): [number, number, number, number] {
  const { pts, at } = tr;
  if (pts.length === 0) return [0, 0, 0, 0];
  if (s <= 0 || pts.length === 1) return pts[0];
  if (s >= tr.length) return pts[pts.length - 1];
  let lo = 0;
  let hi = at.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at[mid] <= s) lo = mid;
    else hi = mid;
  }
  const span = at[hi] - at[lo];
  const k = span > 1e-9 ? (s - at[lo]) / span : 0;
  const [a, b] = [pts[lo], pts[hi]];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}

/**
 * Where a part travelling a path is at a share `t` (0 to 1) of its length: the point and the heading (radians). The
 * heading is the mean of the written headings over the `PATH_EASE` either side (less near the ends, so it is exactly
 * the first point's at 0 and the last one's at 1): a corner of the path turns the part over a stretch, not at once,
 * and at most by its turn over twice `PATH_EASE` a metre.
 */
export function pathAt(tr: PathTrack, t: number): [number, number, number, number] {
  const s = Math.max(0, Math.min(1, t)) * tr.length;
  const p = trackPoint(tr, s);
  const w = Math.min(PATH_EASE, s, tr.length - s);
  if (w > 1e-6) p[3] = headingArea(tr, s - w, s + w) / (2 * w);
  return p;
}

/** The written heading summed over the distance from `a` to `b` along a track (exact: it is straight between points). */
function headingArea(tr: PathTrack, a: number, b: number): number {
  const { pts, at } = tr;
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    const [s0, s1] = [at[i - 1], at[i]];
    const lo = Math.max(a, s0);
    const hi = Math.min(b, s1);
    if (hi - lo <= 1e-12) continue;
    const h = (s: number) => pts[i - 1][3] + ((pts[i][3] - pts[i - 1][3]) * (s - s0)) / (s1 - s0);
    sum += ((h(lo) + h(hi)) / 2) * (hi - lo);
  }
  return sum;
}

/** "travel": about this fast at most (m a second, a stairlift shown a little quicker than life) … */
export const TRAVEL_MPS = 0.6;
/** … and never quicker than this from one end to the other (seconds). */
export const TRAVEL_MIN_TIME = 4;
/** "travel": the time it takes to get up to speed and to slow down to a stop (seconds). */
export const TRAVEL_EASE = 0.8;

/** "travel": its top speed in shares of the way a second, for a way `length` metres long. */
export function travelTop(length: number): number {
  return Math.min(1 / TRAVEL_MIN_TIME, TRAVEL_MPS / Math.max(1e-3, length));
}

/**
 * "travel": one step of `dt` seconds from `value` (moving at `speed`, shares a second, signed) towards `target`, up to
 * `top` a second: it speeds up and slows down evenly over `TRAVEL_EASE`, stops at its target and turns back smoothly.
 */
export function travelStep(value: number, speed: number, target: number, dt: number, top: number): [number, number] {
  const d = target - value;
  if (Math.abs(d) < 1e-5 && Math.abs(speed) < 1e-3) return [target, 0];
  const acc = top / TRAVEL_EASE;
  // the speed it may have to stop at its target braking evenly, step by step (at most the top speed)
  const h = (acc * dt) / 2;
  const want = Math.sign(d) * Math.min(top, Math.sqrt(h * h + 2 * acc * Math.abs(d)) - h);
  const v = speed + Math.max(-acc * dt, Math.min(acc * dt, want - speed));
  const next = value + v * dt;
  if ((target - next) * d <= 0 && Math.sign(v) === Math.sign(d)) return [target, 0];
  return [next, v];
}

/** "travel": how far from either end (a share of the run) a part with `fold` is unfolded. */
export const FOLD_SPAN = 0.08;

/** "travel": how far a part with `fold` is folded at a value (1 at either end, 0 once it is under way). */
export function foldShare(v: number): number {
  const off = Math.min(Math.max(0, v), Math.max(0, 1 - v));
  return Math.max(0, Math.min(1, 1 - off / FOLD_SPAN));
}

/** A slot of a pack item: what the item panel asks an entity for. */
export interface PackSlot {
  id: string;
  kind?: SlotKind;
  /** Its name by language; without one the panel names it after its kind. */
  name?: Record<string, string>;
  /** The entity domains it takes; without them its kind's. */
  domains?: string[];
}

/** What marks a part as live: a bind, fan blades (`spin`), a fan's head that sweeps (`sweep`, #622) or a filament reel (`reel`, #658). */
type LiveMarks = { hand?: ClockHand; digit?: number; bind?: PartBind; spin?: "y" | "z"; sweep?: number; reel?: number; rim?: boolean; axis?: "x" | "y" | "z" };

/** The parts the house model leaves out for the viewer to draw on their own (live, turning and sweeping parts). */
export function isLivePart(p: LiveMarks): boolean {
  return !!p.bind || p.spin === "y" || p.spin === "z" || typeof p.sweep === "number" || !!p.reel || !!p.hand || !!p.digit;
}

/** The tie a turning part (fan blades, #1084) counts as: the item's fan, about its axis. */
export const FAN_SLOT = "~fan";
/** The tie a filament reel counts as: the slot of the printer's AMS with the number in `piece` (#658). */
export const AMS_SLOT = "~ams";
/** The tie a clock's hand or digit counts as: the time. */
export const TIME_SLOT = "~time";

/**
 * The tie a part stands for: its own bind, the item's fan for a `spin` part, the fan's oscillation for a `sweep` part
 * (#622: the head of a desk or pedestal fan, the body of a tower fan); null for a part that does not move.
 */
export function partBind(p: LiveMarks): PartBind | null {
  if (p.bind) return p.bind;
  if (p.spin === "y" || p.spin === "z") return { slot: FAN_SLOT, kind: "spin", axis: p.spin };
  // its pivot's depth share rides in `amount`: the parts of one head share it
  if (typeof p.sweep === "number") return { slot: FAN_SLOT, kind: "sweep", amount: p.sweep };
  // `amount` 0: a spool's side or core, which does not get thinner
  if (p.reel) return { slot: AMS_SLOT, kind: "reel", axis: p.axis ?? "y", piece: p.reel, ...(p.rim ? { amount: 0 } : {}) };
  // `piece` tells the hands apart (1 the hour, 2 the minutes), `amount` is the angle it is drawn at
  if (p.hand) return { slot: TIME_SLOT, kind: "hand", piece: p.hand.of === "hour" ? 1 : 2, amount: p.hand.at };
  if (p.digit) return { slot: TIME_SLOT, kind: "digit", piece: p.digit };
  return null;
}

/** The parts of an item that live, by group (one moving model each): same slot, kind, edge, axis and amount. */
export function liveGroups<P extends LiveMarks>(parts: readonly P[]): Map<string, { bind: PartBind; parts: P[] }> {
  const out = new Map<string, { bind: PartBind; parts: P[] }>();
  for (const p of parts) {
    const bind = partBind(p);
    if (!bind) continue;
    const key = liveKey(bind);
    const g = out.get(key);
    if (g) g.parts.push(p);
    else out.set(key, { bind, parts: [p] });
  }
  return out;
}

export function liveKey(b: PartBind): string {
  const key = `${b.slot}|${b.kind}|${b.hinge ?? ""}|${b.axis ?? ""}|${b.amount ?? ""}|${b.to ?? ""}${b.flicker ? "|f" : ""}${b.piece ? `|${b.piece}` : ""}`;
  // a travelling part's run and fold only when it has them, so the keys of the other kinds stay as they were; a path
  // by its points, so two carriages on different paths are two models
  const travel = b.run || b.fold !== undefined ? `${key}|${b.run?.join(",") ?? ""}|${b.fold ?? ""}` : key;
  return b.path ? `${travel}|p${pathSig(b.path)}` : travel;
}

/** A short, stable signature of a path (its length in points and a hash of its numbers). */
function pathSig(path: readonly (readonly number[])[]): string {
  let h = 2166136261;
  for (const c of path.map((q) => q.join(",")).join(";")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return `${path.length}.${(h >>> 0).toString(36)}`;
}

/** An item with parts that move or light with Home Assistant (bound parts, fan blades, a sweeping head). */
export function hasLiveParts(item: { parts?: readonly LiveMarks[] } | null | undefined): boolean {
  return !!item?.parts?.some(isLivePart);
}

/**
 * An item the library marks ✨ Live: one with slots (the library's index carries no parts, and a bound part always
 * names a slot of its item) or, once its recipe is here, one with live parts.
 */
export function isLiveItem(item: { slots?: readonly unknown[]; parts?: readonly LiveMarks[] } | null | undefined): boolean {
  return !!item && (!!item.slots?.length || hasLiveParts(item));
}

/** The axis an item's fan blades turn about, null without such parts. */
export function packSpinAxis(item: { parts?: readonly { spin?: "y" | "z" }[] } | null | undefined): "y" | "z" | null {
  const p = item?.parts?.find((x) => x.spin === "y" || x.spin === "z");
  return p ? (p.spin as "y" | "z") : null;
}

/** Whether an item has a head (or body) that sweeps with its fan's oscillation (#622). */
export function packSweeps(item: { parts?: readonly { sweep?: number }[] } | null | undefined): boolean {
  return !!item?.parts?.some((p) => typeof p.sweep === "number");
}

/** The domains a slot takes: its own, else its kind's; empty means any. */
export function slotDomains(slot: PackSlot | undefined): readonly string[] {
  if (slot?.domains?.length) return slot.domains;
  return slot?.kind ? SLOT_DOMAINS[slot.kind] : [];
}

/**
 * The entity a slot of a placed item shows: its own link, else the item's entity when the item has one slot only and
 * that entity is of a kind the slot takes (an oven's power switch does not open its door).
 */
export function slotEntity(binds: Record<string, string> | null | undefined, slot: string, slots: number, own: string | null, domains?: readonly string[]): string | null {
  const e = binds?.[slot];
  // "none": linked to nothing on purpose, so not even the item's own entity
  if (e === "none") return null;
  if (e) return e;
  if (slots > 1 || !own || own === "none") return null;
  return !domains?.length || domains.includes(own.split(".")[0]) ? own : null;
}

/** The slots the item panel asks an entity for: the item's, else one per slot its parts name (an older recipe). */
export function itemSlots(item: { slots?: PackSlot[]; parts?: readonly { bind?: PartBind }[] } | null | undefined): PackSlot[] {
  if (!item) return [];
  if (item.slots?.length) return item.slots;
  return [...new Set((item.parts ?? []).flatMap((p) => (p.bind ? [p.bind.slot] : [])))].map((id) => ({ id }));
}
