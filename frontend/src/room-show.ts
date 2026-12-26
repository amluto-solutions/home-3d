// What an open room shows (#802): only what matters now has a sticker, the rest waits behind one chip in the room's
// line, and no more than a few at once: where everything is on, some lights are in that number too. A device's own
// setting comes first: "Always" and "Never" (its icon setting in the plan, the same for everybody), or its icon rule;
// without one the answer is the state of the moment, below.

import { tvInUse } from "./app-name.ts";
import { isActive, isUnavailable, kindOf } from "./devices.ts";
import type { HassEntity } from "./types.ts";

/** What a plug must draw (W) before its device counts as running. */
export const RUNNING_W = 10;

/** So many icons an open room shows by itself; those set to "Always" and warnings come on top of what is left out. */
export const ROOM_ICONS = 5;

/** Up to so many lit lamps of a room have an icon each; more of them share one, with their number. */
export const LAMPS_APART = 3;

/** 0: quiet, behind the chip. 1: on now. 2: open or unlocked. 3: a warning. The higher one gets its place first. */
export type Matter = 0 | 1 | 2 | 3;

const ALARMS = /^(smoke|gas|carbon_monoxide|moisture|heat|safety|tamper|problem)$/;
const OPENINGS = /^(door|window|opening|garage_door|garage|gate|lock)$/;

/** Whether a device matters now. `watts`: what it draws, when known; `seen`: a camera that sees something. */
export function matters(st: HassEntity | undefined, watts: number | null | undefined, seen = false): Matter {
  if (!st || isUnavailable(st)) return 0;
  const on = st.state === "on";
  const dc = String(st.attributes.device_class ?? "");
  const draws = typeof watts === "number";
  switch (st.entity_id.split(".")[0]) {
    case "binary_sensor":
      return !on ? 0 : ALARMS.test(dc) ? 3 : OPENINGS.test(dc) ? 2 : dc === "running" ? 1 : 0;
    case "alarm_control_panel":
      return /^(triggered|pending)$/.test(st.state) ? 3 : 0;
    case "siren":
      return on ? 3 : 0;
    case "lock":
      return st.state === "jammed" ? 3 : /^(unlock|open)/.test(st.state) ? 2 : 0;
    case "cover":
      return /^(opening|closing)$/.test(st.state) ? 1 : st.state === "open" && OPENINGS.test(dc) ? 2 : 0;
    case "valve":
      return st.state !== "closed" ? 1 : 0;
    case "vacuum":
    case "lawn_mower":
      return st.state === "error" ? 3 : /^(cleaning|returning|mowing)$/.test(st.state) ? 1 : 0;
    case "climate": {
      const doing = String(st.attributes.hvac_action ?? "");
      return /^(heating|cooling|drying|preheating|defrosting)$/.test(doing) ? 1 : 0;
    }
    case "media_player":
      return st.state !== "paused" && tvInUse(st) ? 1 : 0;
    case "switch":
    case "input_boolean":
      return on && (!draws || watts >= RUNNING_W) ? 1 : 0;
    case "camera":
      return seen ? 1 : 0;
    case "timer":
      return st.state === "active" ? 1 : 0;
    case "light":
    case "fan":
    case "humidifier":
      return on ? 1 : 0;
    // a number is no device that is on: the room's list has it
    case "sensor":
    case "event":
    case "button":
    case "scene":
    case "script":
    case "update":
      return 0;
    default:
      // an appliance of its own kind: by what it draws
      return draws && watts >= RUNNING_W && isActive(st) ? 1 : 0;
  }
}

/** Whether a device tells the room's temperature, best first: a sensor of its own, then a thermostat. 0: neither. */
export function tempOf(st: HassEntity | undefined): 0 | 1 | 2 {
  if (!st || isUnavailable(st)) return 0;
  if (kindOf(st.entity_id) === "climate") return typeof st.attributes.current_temperature === "number" ? 1 : 0;
  return st.entity_id.startsWith("sensor.") && st.attributes.device_class === "temperature" && Number.isFinite(Number(st.state)) ? 2 : 0;
}

/** One device of the plan as the room sees it. */
export interface RoomThing {
  st: HassEntity | undefined;
  /** The room (or garden area) it stands in. */
  room: string | null;
  show?: "always" | "no_power" | "never";
  /** Its icon rule's answer now; null: it has none. */
  rule: boolean | null;
  watts?: number | null;
  /** A camera that sees something. */
  seen?: boolean;
  /** Its floating card shows (or no device has a sticker): none beside it. */
  carded?: boolean;
  /** The device health layer has a word on it: it shows whatever else holds. */
  badge?: boolean;
}

const isLight = (t: RoomThing) => !!t.st?.entity_id.startsWith("light.");
const asked = (t: RoomThing) => t.show === "always" || t.rule === true || !!t.badge;

/**
 * The rooms where more lamps are on than have an icon each, with their places in the list: they share one icon (#802).
 * `once` leaves out a group whose own lamps are in the list, so a lamp counts one time.
 */
export function lampsTogether(things: readonly RoomThing[], once: (ids: string[]) => readonly string[] = (ids) => ids): Map<string, number[]> {
  const rooms = new Map<string, number[]>();
  things.forEach((t, i) => {
    if (t.room && isLight(t) && t.st!.state === "on" && !asked(t) && t.show !== "never" && t.rule !== false) rooms.set(t.room, [...(rooms.get(t.room) ?? []), i]);
  });
  for (const [room, list] of rooms) {
    const ids = new Set(once(list.map((i) => things[i]!.st!.entity_id)));
    const lamps = list.filter((i) => ids.has(things[i]!.st!.entity_id));
    if (lamps.length > LAMPS_APART) rooms.set(room, lamps);
    else rooms.delete(room);
  }
  return rooms;
}

/**
 * For each device: undefined = it has no place in a room's line-up (never shown, or its card stands for it), 0 = behind the
 * chip, 1 and more = it shows, the higher one first. A room shows at most ROOM_ICONS by itself, the lights last. `all`: the
 * view shows every device's symbol. `together`: the rooms whose lamps share one icon; that one leads to the others too.
 */
export function roomLineup(things: readonly RoomThing[], all = false, together: ReadonlyMap<string, unknown> = new Map()): (number | undefined)[] {
  const out = things.map((t): number | undefined => {
    if (!t.room || (together.has(t.room) && isLight(t) && !asked(t))) return undefined;
    if (t.badge) return 3;
    if (t.carded || t.show === "never" || t.rule === false) return undefined;
    // one that cannot be reached has nothing to say here: the room's list names it
    if (t.st && isUnavailable(t.st) && t.show !== "always") return undefined;
    const now = matters(t.st, t.watts, t.seen);
    return all || t.show === "always" || t.rule === true ? Math.max(1, now) : now;
  });
  if (all) return out;
  const rooms = new Map<string, number[]>();
  things.forEach((t, i) => out[i] && rooms.set(t.room!, [...(rooms.get(t.room!) ?? []), i]));
  for (const [room, list] of rooms) {
    const most = ROOM_ICONS - (together.has(room) ? 1 : 0);
    // a warning is never left out, nor what somebody asked for; then what is open, what runs, and the lights in the plan's order
    const place = (i: number) => (asked(things[i]!) || out[i] === 3 ? 0 : out[i] === 2 ? 1 : isLight(things[i]!) ? 3 : 2);
    list.sort((a, b) => place(a) - place(b) || a - b);
    list.forEach((i, n) => n >= most && place(i) && (out[i] = 0));
  }
  return out;
}

/** The device that tells each room's temperature, by room: its place in the list. */
export function roomTemps(things: readonly RoomThing[]): Map<string, number> {
  const best = new Map<string, number>();
  things.forEach((t, i) => {
    const temp = t.room ? tempOf(t.st) : 0;
    const had = best.get(t.room!);
    if (temp && (had === undefined || temp > tempOf(things[had]!.st))) best.set(t.room!, i);
  });
  return best;
}
