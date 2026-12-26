// What the whole house and an open floor show (#807): lit rooms glow, and a mark stands only where something is wrong or
// truly going on: open, unlocked, a leak, motion while the alarm is armed, a machine that has finished. All the rest
// waits in the room one opens. An owner's own wish comes first: "Always" and "Never", or an icon rule. The setting
// "All devices" still shows everything.

import { isFinishedState } from "./household.ts";
import { matters } from "./room-show.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export interface CalmThing {
  st: HassEntity | undefined;
  show?: "always" | "no_power" | "never";
  /** Its icon rule's answer now; null: it has none. */
  rule?: boolean | null;
}

/** Whether an alarm system watches the house now (nobody should move in there). */
export function alarmArmed(states: HomeAssistant["states"], ids: readonly string[]): boolean {
  return ids.some((id) => /^(armed_away|armed_vacation|pending|triggered)$/.test(states[id]?.state ?? ""));
}

/** How much a device wants to be seen from afar: 0 not at all, else as in a room (room-show.ts): 1 going on, 2 open, 3 a warning. */
export function calmMark(t: CalmThing, armed: boolean): 0 | 1 | 2 | 3 {
  if (t.show === "never" || t.rule === false) return 0;
  const now = matters(t.st, null);
  if (now >= 2) return now;
  if (armed && t.st?.state === "on" && /^(motion|occupancy|presence)$/.test(String(t.st.attributes.device_class ?? ""))) return 3;
  if (isFinishedState(t.st)) return 1;
  return t.show === "always" || t.rule === true ? 1 : 0;
}
