// A 3D printer from a pack (#11, #425): what every bundle needs to know of one (which items are printers, where the
// item keeps its own picks). Everything that reads a printer's state, finds its entities and eases its ring and light is
// printer-live.ts, a lazy chunk the 3D view loads only for a plan with a printer (a wall tablet without one never
// fetches it). Monitoring only: nothing here starts, pauses or stops a print.

import { isPackType, packInfo } from "./packs.ts";

/** A pack item whose id names a 3D printer ("3d_printer", "3d_printer_enclosed", "resin_3d_printer"), or an own one tagged as such. */
export function isPrinter(type: string): boolean {
  return isPackType(type) && (/:(?:[a-z0-9_.-]*_)?3d_printer(?:_[a-z0-9_.-]*)?$/.test(type) || (!!packInfo(type)?.electric && !!packInfo(type)?.tags?.some((t) => t.toLowerCase() === "3d printer")));
}

/** A filament unit placed on its own (#660): "bambu_ams", "bambu_ams_2_pro", "bambu_ams_ht", "bambu_ams_lite". */
export function isAms(type: string): boolean {
  return isPackType(type) && /:bambu_ams(?:_[a-z0-9_]*)?$/.test(type);
}

/** An item with a printer's card, pin and watch list: a 3D printer, or a filament unit on its own. */
export function isPrinterLike(type: string): boolean {
  return isPrinter(type) || isAms(type);
}

/**
 * What a printer's entities stand for. "picture": the picture of the job (the model being printed), not the camera. The
 * first five make its look in 3D and its pin; the others are only on its card (#426): the time left, the finish time
 * (a timestamp), the time printed so far (a duration or the start's timestamp), the layer and the layers in all, the
 * job's name, the nozzle's, bed's and chamber's temperatures and the filament in use.
 */
export const PRINTER_ROLES = ["status", "progress", "light", "camera", "picture", "remaining", "finish", "elapsed", "layer", "layers", "job", "nozzle", "bed", "chamber_temp", "filament"] as const;
export type PrinterRole = (typeof PRINTER_ROLES)[number];
/** The roles the 3D view watches (ring, light, pin, tap); the card reads the rest itself, as Home Assistant changes them. */
export const LOOK_ROLES = ["status", "progress", "light", "camera", "picture"] as const satisfies readonly PrinterRole[];

/** The key of a role's own entity in the item's `binds` (the plan keeps any key there, schema.py). */
export const printerBind = (role: PrinterRole): string => `print_${role}`;

/** The key in `binds` that switches the printer's card off (#426): "off"; missing (or the old "on") keeps it on. */
export const PRINTER_CARD_BIND = "print_card";

/** Whether the printer's card shows (#426): on unless the item panel switched it off. */
export function printerCardOn(binds: Record<string, string> | null | undefined): boolean {
  return binds?.[PRINTER_CARD_BIND] !== "off";
}

/** The printer's entities: the linked one's siblings on its Home Assistant device, or the ones set by hand. */
export type PrinterEntities = Record<PrinterRole, string | null>;

/**
 * The entities a printer's look depends on, for the 3D view's watch list: the ones it shows (`found`, from the printers'
 * chunk once it is there), else only the linked one and the ones set by hand. Not every entity of its device: a
 * printer's temperatures change every few seconds and would redraw the view each time.
 */
export function printerWatched(linked: string | null | undefined, binds: Record<string, string> | null | undefined, found?: (linked: string | null, binds: Record<string, string> | null | undefined) => (string | null)[]): string[] {
  const own = LOOK_ROLES.map((r) => binds?.[printerBind(r)]).filter((id): id is string => !!id && id !== "none");
  const link = linked && linked !== "none" ? linked : null;
  const shown = found ? found(link, binds) : [];
  return [...(link ? [link] : []), ...shown.filter((id): id is string => !!id), ...own];
}

/**
 * What the printer is doing: printing (heating, levelling and preparing count), paused, finished, failed, idle or
 * offline (its status unavailable, unknown or missing).
 */
export type PrintPhase = "printing" | "paused" | "finished" | "error" | "idle" | "offline";

/** What the floating printer card shows (#426): plain data, so the 3D view can tell when it changed. */
export interface PrinterCardInfo {
  /** The printer item's id. */
  id: string;
  phase: PrintPhase;
  /** The status in Home Assistant's words ("Printing", "Paused" …), empty without a status entity. */
  status: string;
  /** Whole per cents while it prints or is paused; null when not printing or unknown. */
  progress: number | null;
  /** The chamber light: on, off, or null without one (unavailable counts as none). */
  light: "on" | "off" | null;
  /** The live camera and its still (Home Assistant's signed address); null without an available one. */
  camera: string | null;
  cameraPicture: string | null;
  /** The entity with the picture of the job and that picture; null without one. */
  picture: string | null;
  pictureUrl: string | null;
  /** All its entities (#426): the card reads the times, layers, temperatures and filament from them itself. */
  entities: PrinterEntities;
  /** The item's link and own picks, from which the card reads the filament units (#659); the units' entities. */
  linked: string | null;
  binds: Record<string, string> | null;
  ams: string[];
  /** A filament unit on its own (#660), no printer. */
  unit: boolean;
}
