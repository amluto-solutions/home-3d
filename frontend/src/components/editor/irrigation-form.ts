// Irrigation zones (#636): the Settings form (Household > Garden). Each zone covers a lawn or bed of the plan (or an
// outline of its own) and is linked to the valve or switch that waters it, with an optional moisture sensor, "next run"
// sensor, run time and moisture thresholds. Only a Home Assistant admin may change it.

import { html, nothing } from "lit";
import { entityName } from "../../devices.ts";
import { DRY_DEFAULT, MAX_RUN_MINUTES, outlineText, parseOutline, runsTimed, valveCandidates, wateredAreas, WET_DEFAULT } from "../../irrigation.ts";
import { uid, type IrrigationSettings, type IrrigationZone } from "../../model.ts";
import type { Fp3dEditor } from "../editor.ts";
import { iso } from "../../text-direction.ts";

/** The most zones a plan keeps (as the server's schema). */
export const MAX_ZONES = 48;

const valveFilter = (id: string) => /^(valve|switch|input_boolean|binary_sensor)\./.test(id);
const moistureFilter = (id: string) => /^(sensor|binary_sensor)\./.test(id);
const nextFilter = (id: string) => /^(sensor|switch|valve|calendar)\./.test(id);

/** A number typed into a field: in range and rounded, or null for an empty field. */
const numberOr = (text: string, min: number, max: number): number | null | undefined => {
  if (!text.trim()) return null;
  const v = Number(text);
  return Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : undefined;
};

/** IrrigationPart: methods of `Fp3dEditor`, put on its prototype when the chunk loads (topic-parts.ts). */
export class IrrigationPart {
  setIrrigation(this: Fp3dEditor, change: (s: IrrigationSettings) => IrrigationSettings): void {
    const next = change(structuredClone(this._doc.settings.irrigation ?? { zones: [] }));
    // no zones and no own thresholds: nothing stays in the plan
    const empty = !next.zones.length && next.dry == null && next.wet == null;
    this.setSettings({ irrigation: empty ? null : next });
  }

  renderIrrigation(this: Fp3dEditor) {
    const hass = this.hass;
    if (!hass) return nothing;
    const admin = hass.user?.is_admin === true;
    const s = this._doc.settings.irrigation ?? { zones: [] };
    const floors = this._doc.floors;
    const areas = floors.flatMap((f) => wateredAreas(f).map((a) => ({ f, a })));
    const areaLabel = (fId: string, aId: string) => {
      const hit = areas.find((x) => x.f.id === fId && x.a.id === aId);
      if (!hit) return "";
      const n = hit.a.name?.trim() || this.t(hit.a.type === "bed" ? "irr_area_bed" : hit.a.type === "wild" ? "irr_area_wild" : "irr_area_lawn");
      return floors.length > 1 ? `${iso(n)} (${iso(hit.f.name)})` : n;
    };
    const setZone = (id: string, patch: Partial<IrrigationZone>) => this.setIrrigation((d) => ({ ...d, zones: d.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) }));
    const valves = this.entityOptions(valveFilter);
    const moistures = this.entityOptions(moistureFilter);
    const nexts = this.entityOptions(nextFilter);
    const add = () => {
      // the first lawn or bed without a zone, else an outline of 3 m by 3 m on the first floor
      const used = new Set(s.zones.map((z) => `${z.floor_id}/${z.area ?? ""}`));
      const free = areas.find((x) => !used.has(`${x.f.id}/${x.a.id}`));
      const entity = valveCandidates(hass).find((id) => !s.zones.some((z) => z.entity === id)) ?? valveCandidates(hass)[0] ?? valves[0]?.id;
      if (!entity) return;
      const zone: IrrigationZone = free
        ? { id: uid("irr"), entity, floor_id: free.f.id, area: free.a.id }
        : {
            id: uid("irr"),
            entity,
            floor_id: floors[0]?.id ?? "",
            points: [
              [0, 0],
              [3, 0],
              [3, 3],
              [0, 3],
            ],
          };
      this.setIrrigation((d) => ({ ...d, zones: [...d.zones, zone] }));
    };
    const field = (label: string, value: string, placeholder: string, set: (text: string, input: HTMLInputElement) => void, wide = false) =>
      html`<label class=${`fp3d-field${wide ? " fp3d-wide" : ""}`}
        >${label}
        <input type="text" .value=${value} placeholder=${placeholder} ?disabled=${!admin} @change=${(e: Event) => set((e.target as HTMLInputElement).value, e.target as HTMLInputElement)}
      /></label>`;
    const percent = (label: string, value: number | null | undefined, fallback: number, set: (v: number | null) => void) =>
      field(label, value == null ? "" : String(value), String(fallback), (text, input) => {
        const v = numberOr(text, 0, 100);
        if (v === undefined) input.value = value == null ? "" : String(value);
        else set(v);
      });
    return html`<div class="fp3d-form">
      <p class="fp3d-sub fp3d-wide">${this.t("irr_form_hint")}</p>
      ${admin ? nothing : html`<p class="fp3d-sub fp3d-wide">${this.t("dots_admin_only")}</p>`}
      ${percent(this.t("irr_dry_below"), s.dry, DRY_DEFAULT, (v) => this.setIrrigation((d) => ({ ...d, dry: v })))}
      ${percent(this.t("irr_wet_above"), s.wet, WET_DEFAULT, (v) => this.setIrrigation((d) => ({ ...d, wet: v })))}
      ${s.zones.map((z, i) => {
        const timed = z.entity ? runsTimed(hass, z) : false;
        return html`<h4 class="fp3d-wide">${z.name?.trim() || areaLabel(z.floor_id, z.area ?? "") || (z.entity ? entityName(hass, z.entity) : this.t("irr_zone_n", { n: i + 1 }))}</h4>
          ${field(this.t("irr_zone_name"), z.name ?? "", areaLabel(z.floor_id, z.area ?? ""), (text) => setZone(z.id, { name: text.trim().slice(0, 100) || null }), true)}
          ${this.entitySelect(this.t("irr_valve"), z.entity || null, undefined, valves, (v) => v && v !== "none" && setZone(z.id, { entity: v }), ["valve", "switch"])}
          <label class="fp3d-field fp3d-wide"
            >${this.t("irr_area")}
            <select
              ?disabled=${!admin}
              @change=${(e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                // an own outline starts as the area's (a zone always keeps an outline)
                const was = areas.find((x) => x.f.id === z.floor_id && x.a.id === z.area)?.a.points;
                const square: IrrigationZone["points"] = [
                  [0, 0],
                  [3, 0],
                  [3, 3],
                  [0, 3],
                ];
                if (v === "") return setZone(z.id, { area: null, points: z.points?.length ? z.points : was ? structuredClone(was) : square });
                const [floor_id, area] = v.split("/");
                setZone(z.id, { floor_id, area });
              }}
            >
              <option value="" ?selected=${!z.area}>${this.t("irr_area_own")}</option>
              ${areas.map((x) => html`<option value=${`${x.f.id}/${x.a.id}`} ?selected=${z.floor_id === x.f.id && z.area === x.a.id}>${areaLabel(x.f.id, x.a.id)}</option>`)}
            </select></label
          >
          ${floors.length > 1 && !z.area
            ? html`<label class="fp3d-field fp3d-wide"
                >${this.t("irr_floor")}
                <select ?disabled=${!admin} @change=${(e: Event) => setZone(z.id, { floor_id: (e.target as HTMLSelectElement).value })}>
                  ${floors.map((f) => html`<option value=${f.id} ?selected=${z.floor_id === f.id}>${f.name}</option>`)}
                </select></label
              >`
            : nothing}
          ${field(
            this.t("irr_outline"),
            outlineText(z.points),
            z.area ? this.t("irr_outline_area") : "0 0; 3 0; 3 3; 0 3",
            (text, input) => {
              if (!text.trim()) return z.area ? setZone(z.id, { points: null }) : void (input.value = outlineText(z.points));
              const p = parseOutline(text);
              if (p) setZone(z.id, { points: p });
              else input.value = outlineText(z.points);
            },
            true,
          )}
          ${this.entitySelect(this.t("irr_moisture_sensor"), z.moisture ?? null, undefined, moistures, (v) => setZone(z.id, { moisture: v && v !== "none" ? v : null }), ["sensor", "binary_sensor"])}
          ${this.entitySelect(this.t("irr_next_sensor"), z.next_run ?? null, undefined, nexts, (v) => setZone(z.id, { next_run: v && v !== "none" ? v : null }), ["sensor"])}
          ${percent(this.t("irr_zone_dry"), z.dry, s.dry ?? DRY_DEFAULT, (v) => setZone(z.id, { dry: v }))}
          ${percent(this.t("irr_zone_wet"), z.wet, s.wet ?? WET_DEFAULT, (v) => setZone(z.id, { wet: v }))}
          ${timed
            ? field(this.t("irr_duration"), z.duration == null ? "" : String(z.duration), "10", (text, input) => {
                const v = numberOr(text, 1, MAX_RUN_MINUTES);
                if (v === undefined) input.value = z.duration == null ? "" : String(z.duration);
                else setZone(z.id, { duration: v });
              })
            : html`<p class="fp3d-sub fp3d-wide">${this.t("irr_untimed")}</p>`}
          <button class="fp3d-btn fp3d-wide-btn" ?disabled=${!admin} @click=${() => this.setIrrigation((d) => ({ ...d, zones: d.zones.filter((o) => o.id !== z.id) }))}>${this.t("irr_zone_remove")}</button>`;
      })}
      ${!valves.length ? html`<p class="fp3d-sub fp3d-wide">${this.t("irr_no_valves")}</p>` : nothing}
      ${s.zones.length < MAX_ZONES ? html`<button class="fp3d-btn fp3d-wide-btn" ?disabled=${!admin || !valves.length} @click=${add}>${this.t("irr_zone_add")}</button>` : nothing}
    </div>`;
  }
}
