// The item panel's printer section (#425, #426): under a 3D printer's main link, one picker per part of the printer
// that the 3D view follows (status, progress, chamber light, camera, print preview) and the card shows (times, layers,
// job, temperatures, filament). Each is found on the linked entity's device by default ("automatic" names what was
// found); a pick or "none" overrides it and is kept in the item's `binds` (printer.ts printerBind). Below them the
// switch for the printer's card (#426), on by default ("off" in `binds` turns it off).

import { html, nothing } from "lit";
import type { I18nKey } from "../../i18n.ts";
import type { Furniture } from "../../model.ts";
import { PRINTER_CARD_BIND, PRINTER_ROLES, printerBind, printerCardOn, isAms, isPrinterLike, type PrinterRole } from "../../printer.ts";
import { amsUnits, PRINTER_AMS_BIND } from "../../printer-ams.ts";
import { printerFound } from "../../printer-live.ts";
import type { Fp3dEditor } from "../editor.ts";

/** The entity domains each part of a printer takes, best first. */
export const PRINTER_DOMAINS: Record<PrinterRole, readonly string[]> = {
  status: ["sensor", "binary_sensor"],
  progress: ["sensor", "number", "input_number"],
  light: ["light", "switch", "input_boolean"],
  camera: ["camera"],
  picture: ["image", "camera", "sensor"],
  remaining: ["sensor"],
  finish: ["sensor"],
  elapsed: ["sensor"],
  layer: ["sensor", "number"],
  layers: ["sensor", "number"],
  job: ["sensor"],
  nozzle: ["sensor"],
  bed: ["sensor"],
  chamber_temp: ["sensor"],
  filament: ["sensor", "select"],
};

const LABELS: Record<PrinterRole, I18nKey> = {
  status: "printer_status_pick",
  progress: "printer_progress",
  light: "printer_light",
  camera: "printer_camera",
  picture: "printer_picture",
  remaining: "printer_remaining",
  finish: "printer_finish",
  elapsed: "printer_elapsed",
  layer: "printer_layer",
  layers: "printer_layers",
  job: "printer_job",
  nozzle: "printer_nozzle",
  bed: "printer_bed",
  chamber_temp: "printer_chamber_temp",
  filament: "printer_filament",
};

/** The item's binds with one key set (a value) or cleared (null); null when none is left. */
export function withBind(binds: Record<string, string> | null | undefined, key: string, value: string | null): Record<string, string> | null {
  const next = { ...(binds ?? {}) };
  if (value) next[key] = value;
  else delete next[key];
  return Object.keys(next).length ? next : null;
}

/** The section; nothing for an item that is no 3D printer or filament unit (which has no parts to pick, #660). */
export function renderPrinterLinks(ed: Fp3dEditor, f: Furniture) {
  const hass = ed.hass;
  if (!hass || !isPrinterLike(f.type)) return nothing;
  const linked = f.entity === "none" ? null : (f.entity ?? ed.autoFurnitureLink(f, "entity"));
  const found = printerFound(hass, linked);
  const unit = isAms(f.type);
  // found even when switched off, so the panel can say what there is to show
  const units = amsUnits(hass, linked).map((u) => (u.external ? ed.t("ams_external") : `${ed.t("ams_unit", { n: u.number })}${/^ams$/i.test(u.model) || !u.model ? "" : ` (${u.model})`}`));
  return html`<section class="fp3d-link-block fp3d-printer-links" aria-labelledby="fp3d-printer-h">
    <div class="fp3d-h3row"><h3 id="fp3d-printer-h"><span aria-hidden="true">🖨</span> ${ed.t("printer_title")}</h3></div>
    <div class="fp3d-form fp3d-links">
      ${(unit ? [] : PRINTER_ROLES).map((role) => {
        const domains = PRINTER_DOMAINS[role];
        const options = ed.entityOptions((id: string) => domains.includes(id.slice(0, id.indexOf("."))), domains.join(","));
        // automatic: what was found on the device (or none); a pick or "none" is the item's own
        return ed.entitySelect(ed.t(LABELS[role]), f.binds?.[printerBind(role)] ?? null, found[role], options, (v) => ed.updateFurniture({ binds: withBind(f.binds, printerBind(role), v) }), domains);
      })}
      ${unit ? nothing : html`<p class="fp3d-sub fp3d-wide">${ed.t("printer_hint")}</p>`}
      ${linked && (unit || units.length)
        ? html`${ed.withInfo(
              html`<label class="fp3d-check fp3d-wide"
                ><input
                  type="checkbox"
                  .checked=${f.binds?.[PRINTER_AMS_BIND] !== "off"}
                  ?disabled=${!ed.isEditor}
                  @change=${(ev: Event) => ed.updateFurniture({ binds: withBind(f.binds, PRINTER_AMS_BIND, (ev.target as HTMLInputElement).checked ? null : "off") })}
                />
                ${ed.t("ams_show")}</label
              >`,
              "ams_show_hint",
              ed.t("ams_show"),
            )}
            <p class="fp3d-sub fp3d-wide">${units.length ? ed.t("ams_found", { list: units.join(", ") }) : ed.t("ams_none")}</p>`
        : nothing}
      ${ed.withInfo(
        html`<label class="fp3d-check fp3d-wide"
          ><input
            type="checkbox"
            .checked=${printerCardOn(f.binds)}
            ?disabled=${!ed.isEditor}
            @change=${(ev: Event) => ed.updateFurniture({ binds: withBind(f.binds, PRINTER_CARD_BIND, (ev.target as HTMLInputElement).checked ? null : "off") })}
          />
          ${ed.t("printer_card")}</label
        >`,
        "printer_card_hint",
        ed.t("printer_card"),
      )}
    </div>
  </section>`;
}
