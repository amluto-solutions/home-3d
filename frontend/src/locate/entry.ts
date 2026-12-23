// The locating setup bundle: loaded only when an admin opens the setup.

import type { Building } from "../model.ts";
import { markLanguage } from "../text-direction.ts";
import type { HomeAssistant } from "../types.ts";
import { LocateSetup } from "./setup.ts";

export function openLocateSetup(
  hass: HomeAssistant,
  building: Building,
  hassSource?: () => HomeAssistant | undefined,
  setLook?: (look: "figure" | "pin" | "off") => void,
): void {
  document.querySelector("fp3d-locate-setup")?.remove();
  const el = document.createElement("fp3d-locate-setup") as LocateSetup;
  el.hass = hass;
  el.hassSource = hassSource ?? null;
  el.setLook = setLook ?? null;
  el.building = building;
  markLanguage(el);
  document.body.append(el);
}
