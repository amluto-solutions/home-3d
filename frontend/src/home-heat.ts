// The floor colours of a screen that never chose any (#839): the temperature, in a home where two rooms or more can say
// theirs. One coloured room alone compares with nothing, and a home without room sensors keeps its plain floors. "Off"
// and every other choice made on this device are kept as "home3d.heat" and win.

import { roomClimateValue } from "./devices.ts";
import type { HeatMode } from "./heat-modes.ts";
import type { Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** The last home that had them, so that a render does not ask again: its plan and entity registry stay the same objects while nothing changed there. */
let known: { b: Building; entities: unknown } | null = null;

export function homeHeat(hass: HomeAssistant | undefined, b: Building | null | undefined): HeatMode {
  if (!hass || !b) return "none";
  if (known?.b === b && known.entities === hass.entities) return "temperature";
  let rooms = 0;
  for (const floor of b.floors) {
    for (const room of floor.rooms) {
      if (roomClimateValue(hass, floor, room, "temperature") === null || ++rooms < 2) continue;
      known = { b, entities: hass.entities };
      return "temperature";
    }
  }
  return "none";
}
