// Home Assistant out of reach (#811): it hands the panel a hass that says so, with the last states in it. The values on
// screen are old then, and the state row says from when.

import type { HomeAssistant } from "./types.ts";

let since: number | null = null;

/** Since when the connection is lost (ms); null while it stands. Call it with every new hass. */
export function lostSince(hass: HomeAssistant | undefined, now = Date.now()): number | null {
  if (!hass || (hass as { connected?: boolean }).connected !== false) return (since = null);
  return (since ??= now);
}
