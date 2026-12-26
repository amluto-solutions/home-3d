// May this be switched from here (#809)? The one answer for an icon, a row, a tile, the search, "all off" and voice.
//   "free"   switch it at once (and offer Undo)
//   "ask"    ask first, then switch it: a lamp, a blind or a lock marked "ask before switching"
//   "sheet"  never from here: a plug that must stay on. Open its sheet (view3d.ts openDevice); there it asks. "All off" leaves it out
// A plug counts as one that must stay on when the owner marked it "ask before switching" or when its name says so.

import type { HomeAssistant } from "./types.ts";

export type MaySwitch = "free" | "ask" | "sheet";

/** Names of plugs that must stay on, in the languages that come with the app: "do not turn off", "always on", network, server, freezer. */
const STAYS_ON =
  /do ?n[o']t|always on|network|router|modem|\bnas\b|server|freezer|fridge|refrigerator|nicht ausschalten|immer an|immer ein|netzwerk|gefrier|k(ü|ue)hlschrank|ne pas|toujours|r(é|e)seau|serveur|cong(é|e)lateur|r(é|e)frig(é|e)rateur|no apagar|siempre|servidor|congelador|nevera|frigor(í|i)fico|niet uit|altijd aan|netwerk|vriezer|koelkast|non spegnere|sempre acces|\brete\b|congelatore|frigorifero/i;

const PLUG = /^(switch|input_boolean|valve)\./;

/** `asks`: the devices marked in the plan (devices.ts confirmEntities). `own`: the name the plan gives it. */
export function maySwitch(hass: HomeAssistant | undefined, id: string, asks?: ReadonlySet<string> | null, own?: string | null): MaySwitch {
  const marked = !!asks?.has(id);
  if (!PLUG.test(id)) return marked ? "ask" : "free";
  const name = [own, hass?.states[id]?.attributes.friendly_name].filter((x) => typeof x === "string").join(" ");
  return marked || STAYS_ON.test(name) ? "sheet" : "free";
}
