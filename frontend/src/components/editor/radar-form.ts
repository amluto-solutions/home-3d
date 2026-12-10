// mmWave radar (#624): a placed device as a radar (its targets as live dots, its field of view and its zones), set in
// the device's panel; and on the editor's plan, the selected radar's field of view and zones.

import { html, nothing, svg } from "lit";
import type { Floor, Placement, RadarSettings, RadarTarget, RadarZone, Vec2 } from "../../model.ts";
import { findRadar, frameOf, importZones, MAX_RADAR_TARGETS, MAX_RADAR_ZONES, RADAR_FOV, RADAR_REACH, rectToPlan, wedge, zoneWrites, type FoundRadar } from "../../radar.ts";
import { callServiceSafe } from "../../failure.ts";
import type { HomeAssistant } from "../../types.ts";
import type { Fp3dEditor } from "../editor.ts";

/** What the device of an entity offers, kept per entity registry (it searches every entity). */
const foundCache = new WeakMap<object, Map<string, FoundRadar>>();
export function foundOn(hass: HomeAssistant, entityId: string): FoundRadar {
  const reg = hass.entities ?? {};
  let byId = foundCache.get(reg);
  if (!byId) foundCache.set(reg, (byId = new Map()));
  let f = byId.get(entityId);
  if (!f) byId.set(entityId, (f = findRadar(hass, entityId)));
  return f;
}

/** Offered for a device with target or zone sensors, or whose name says radar, or one that is a radar already. */
export const radarOffered = (hass: HomeAssistant, pl: Placement): boolean => {
  if (pl.radar) return true;
  const f = foundOn(hass, pl.entity_id);
  return f.targets.length > 0 || f.zones.length > 0 || /mmwave|radar|ld24\d\d|ld2410|everything_presence|presence_lite|fp2|msr.?2|r_?pro/i.test(pl.entity_id);
};

/** Corners as typed: "x z; x z; …" (m); null where it does not read as at least three corners. */
export function parsePoints(text: string): Vec2[] | null {
  const pts = text
    .split(/[;\n]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.split(/[\s,]+/).map((v) => Number(v)));
  if (pts.length < 3 || pts.length > 64 || pts.some((p) => p.length !== 2 || !p.every(Number.isFinite))) return null;
  return pts.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
}

export const pointsText = (pts: readonly Vec2[]): string => pts.map((p) => `${p[0]} ${p[1]}`).join("; ");

const sensorFilter = (id: string) => id.startsWith("sensor.");
const occupancyFilter = (id: string) => id.startsWith("binary_sensor.");

/** A zone id not used yet. */
const freeId = (zones: readonly RadarZone[], n = zones.length + 1): string => {
  let i = n;
  while (zones.some((z) => z.id === `zone_${i}`)) i++;
  return `zone_${i}`;
};

/** RadarPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class RadarPart {
  setRadar(this: Fp3dEditor, patch: Partial<RadarSettings> | null): void {
    const pl = this.device;
    if (!pl) return;
    this.updateDevice({ radar: patch === null ? null : { ...(pl.radar ?? {}), ...patch } });
  }

  renderRadarForm(this: Fp3dEditor, pl: Placement) {
    const hass = this.hass;
    if (!hass || !radarOffered(hass, pl)) return nothing;
    const admin = this.isEditor;
    const radar = pl.radar ?? null;
    const found = foundOn(hass, pl.entity_id);
    const on = html`<label class="fp3d-check fp3d-wide" title=${this.t("radar_on_hint")}
      ><input
        type="checkbox"
        .checked=${!!radar}
        ?disabled=${!admin}
        @change=${(ev: Event) => {
          const yes = (ev.target as HTMLInputElement).checked;
          // the zones the sensor has come along at once
          this.setRadar(yes ? { zones: importZones(hass.states, frameOf(pl), found.zones) } : null);
        }}
      />
      ${this.t("radar_on")}</label
    >`;
    if (!radar) return html`<h4 class="fp3d-wide">${this.t("radar_title")}</h4>${on}`;
    const own = radar.targets ?? null;
    const zones = radar.zones ?? [];
    const setTargets = (list: RadarTarget[] | null) => this.setRadar({ targets: list });
    const setZones = (list: RadarZone[]) => this.setRadar({ zones: list });
    const setZone = (i: number, patch: Partial<RadarZone>) => setZones(zones.map((z, k) => (k === i ? { ...z, ...patch } : z)));
    const roomId = this.roomAt([pl.x, pl.z]);
    const room = roomId ? this.floor?.rooms.find((r) => r.id === roomId) : undefined;
    const readable = importZones(hass.states, frameOf(pl), found.zones);
    const sensors = this.entityOptions(sensorFilter);
    return html`<h4 class="fp3d-wide">${this.t("radar_title")}</h4>
      ${on}
      <p class="fp3d-sub fp3d-wide">${found.targets.length ? this.t("radar_found", { n: found.targets.length }) : this.t("radar_found_none")}</p>
      <label class="fp3d-check fp3d-wide"
        ><input type="checkbox" .checked=${own !== null} ?disabled=${!admin} @change=${(ev: Event) => setTargets((ev.target as HTMLInputElement).checked ? (found.targets.length ? found.targets : [{ x: "", y: "" }]) : null)} />
        ${this.t("radar_choose")}</label
      >
      ${own !== null
        ? html`${own.map(
              (t, i) => html`${this.entitySelect(this.t(t.polar ? "radar_target_distance" : "radar_target_x", { n: i + 1 }), t.x || null, undefined, sensors, (v) => setTargets(own.map((o, k) => (k === i ? { ...o, x: v && v !== "none" ? v : "" } : o))))}
                ${this.entitySelect(this.t(t.polar ? "radar_target_angle" : "radar_target_y", { n: i + 1 }), t.y || null, undefined, sensors, (v) => setTargets(own.map((o, k) => (k === i ? { ...o, y: v && v !== "none" ? v : "" } : o))))}
                <label class="fp3d-check fp3d-wide fp3d-indent"
                  ><input type="checkbox" .checked=${!!t.polar} ?disabled=${!admin} @change=${(ev: Event) => setTargets(own.map((o, k) => (k === i ? { ...o, polar: (ev.target as HTMLInputElement).checked || undefined } : o)))} />
                  ${this.t("radar_polar")}</label
                >
                <button class="fp3d-btn fp3d-wide-btn" ?disabled=${!admin} @click=${() => setTargets(own.filter((_, k) => k !== i))}>${this.t("radar_target_remove", { n: i + 1 })}</button>`,
            )}
            ${own.length < MAX_RADAR_TARGETS ? html`<button class="fp3d-btn fp3d-wide-btn" ?disabled=${!admin} @click=${() => setTargets([...own, { x: "", y: "" }])}>${this.t("radar_target_add")}</button>` : nothing}`
        : nothing}
      ${this.num(this.t("radar_fov"), pl.fov ?? RADAR_FOV, (v) => this.updateDevice({ fov: Math.min(360, Math.max(10, v)) }), 5, 10)}
      ${this.len(this.t("radar_reach"), pl.reach ?? RADAR_REACH, (v) => this.updateDevice({ reach: Math.min(50, Math.max(0.5, v)) }), 0.5, 0.5)}
      <label class="fp3d-check fp3d-wide" title=${this.t("radar_mirror_hint")}
        ><input type="checkbox" .checked=${!!radar.mirror} ?disabled=${!admin} @change=${(ev: Event) => this.setRadar({ mirror: (ev.target as HTMLInputElement).checked || undefined })} />
        ${this.t("radar_mirror")}</label
      >
      <h4 class="fp3d-wide">${this.t("radar_zones")}</h4>
      ${zones.map((z, i) => {
        const dz = z.device_zone != null ? found.zones.find((d) => d.n === z.device_zone) : undefined;
        const writes = dz ? zoneWrites(hass.states, frameOf(pl), z, dz) : null;
        return html`<label class="fp3d-field fp3d-wide"
            >${this.t("radar_zone_name")}
            <input type="text" maxlength="60" .value=${z.name ?? ""} placeholder=${this.t("radar_zone_default", { n: z.device_zone ?? i + 1 })} ?disabled=${!admin} @change=${(e: Event) => setZone(i, { name: (e.target as HTMLInputElement).value.trim() || null })}
          /></label>
          ${this.entitySelect(this.t("radar_zone_occupancy"), z.occupancy ?? null, undefined, this.entityOptions(occupancyFilter), (v) => setZone(i, { occupancy: v && v !== "none" ? v : null }))}
          <label class="fp3d-field fp3d-wide" title=${this.t("radar_zone_points_hint")}
            >${this.t("radar_zone_points")}
            <input
              type="text"
              .value=${pointsText(z.points)}
              ?disabled=${!admin}
              @change=${(e: Event) => {
                const input = e.target as HTMLInputElement;
                const pts = parsePoints(input.value);
                if (pts) setZone(i, { points: pts });
                else input.value = pointsText(z.points);
              }}
          /></label>
          ${writes && admin
            ? html`<button
                class="fp3d-btn fp3d-wide-btn"
                title=${this.t("radar_zone_write_hint")}
                @click=${() => {
                  for (const w of writes) callServiceSafe(hass, "number", "set_value", { entity_id: w.entity, value: w.value }, (error) => this.t("service_failed", { error }));
                }}
              >
                ${this.t("radar_zone_write", { n: z.device_zone ?? 0 })}
              </button>`
            : nothing}
          <button class="fp3d-btn fp3d-wide-btn" ?disabled=${!admin} @click=${() => setZones(zones.filter((_, k) => k !== i))}>${this.t("radar_zone_remove")}</button>`;
      })}
      ${readable.length
        ? html`<button
            class="fp3d-btn fp3d-wide-btn"
            title=${this.t("radar_zone_import_hint")}
            ?disabled=${!admin}
            @click=${() => {
              // the sensor's zones replace those read from it before; the plan's own stay
              const kept = zones.filter((z) => z.device_zone == null || !readable.some((r) => r.device_zone === z.device_zone));
              setZones([...kept, ...readable].slice(0, MAX_RADAR_ZONES));
            }}
          >
            ${this.t("radar_zone_import", { n: readable.length })}
          </button>`
        : nothing}
      ${room && zones.length < MAX_RADAR_ZONES
        ? html`<button
            class="fp3d-btn fp3d-wide-btn"
            ?disabled=${!admin}
            @click=${() => setZones([...zones, { id: freeId(zones), name: room.name.slice(0, 60) || null, points: room.points.map((p) => [p[0], p[1]] as Vec2).slice(0, 64), occupancy: null }])}
          >
            ${this.t("radar_zone_room")}
          </button>`
        : nothing}
      ${zones.length < MAX_RADAR_ZONES
        ? html`<button
            class="fp3d-btn fp3d-wide-btn"
            title=${this.t("radar_zone_add_hint")}
            ?disabled=${!admin}
            @click=${() => {
              // a 1 m square straight out from the sensor, 1 m away: moved by typing its corners
              setZones([...zones, { id: freeId(zones), name: null, points: rectToPlan(frameOf(pl), -0.5, 1, 0.5, 2), occupancy: null }]);
            }}
          >
            ${this.t("radar_zone_add")}
          </button>`
        : nothing}`;
  }

  /** The selected radar's field of view and zones on the editor's plan (#624). */
  renderRadarPlan(this: Fp3dEditor, floor: Floor) {
    const pl = this._deviceId ? floor.placements.find((p) => p.entity_id === this._deviceId) : undefined;
    if (!pl?.radar) return nothing;
    const f = frameOf(pl);
    const pts = (list: readonly Vec2[]) => list.map((p) => this.toScreen(p).join(",")).join(" ");
    return svg`<g class="fp3d-radar-plan" pointer-events="none">
      <polygon points=${pts(wedge(f, pl.fov ?? RADAR_FOV, pl.reach ?? RADAR_REACH))} style="fill:rgba(90,205,255,0.08);stroke:rgba(90,205,255,0.55);stroke-width:1;stroke-dasharray:4 4" />
      ${(pl.radar.zones ?? []).map((z) => svg`<polygon points=${pts(z.points)} style="fill:rgba(255,184,64,0.12);stroke:rgba(255,184,64,0.85);stroke-width:1.5" />`)}
    </g>`;
  }
}

