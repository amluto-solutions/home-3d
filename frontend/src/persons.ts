// Who counts as a person of the household: the one rule for the state of the house, the screen at rest, the dots and all
// that says "nobody is home". A wall tablet often has a user of its own, and Home Assistant makes a person of it: nothing
// tracks it and its state never says anything. That is a login, not somebody who is out. Pure code.

import { idsWhere } from "./state-index.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

/** Home Assistant knows where the person is, home or not. */
export const isKnown = (p: { state: string }): boolean => p.state !== "unknown" && p.state !== "unavailable";

/** The persons without the mere logins. One with a tracker that tells nothing now stays: "not known" (isKnown). */
export function realPersons(hass: Pick<HomeAssistant, "states">): HassEntity[] {
  const out: HassEntity[] = [];
  for (const id of idsWhere(hass as Pick<HomeAssistant, "states" | "entities">, "persons", (i) => i.startsWith("person."))) {
    const st = hass.states[id];
    if (!st) continue;
    const trackers = st.attributes?.device_trackers;
    if (isKnown(st) || (Array.isArray(trackers) ? trackers.length > 0 : !!trackers)) out.push(st);
  }
  return out;
}

/** Everybody of the household is out, and Home Assistant knows it of each of them. */
export function nobodyHome(persons: readonly { state: string }[]): boolean {
  return persons.length > 0 && persons.every((p) => isKnown(p) && p.state !== "home");
}
