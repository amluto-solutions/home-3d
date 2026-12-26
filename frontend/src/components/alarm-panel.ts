// The alarm map (#626): a chip on the 3D view with the alarm panel's state in its colour (and how many doors and
// windows are open), and above it a card to arm and disarm (with a code pad or field when the panel asks for a code;
// the code is sent with the call and kept nowhere), the open and blocking sensors with "Show in 3D", and the alarm
// zones (an admin groups rooms and picks the arm modes that arm them). While the alarm goes off a short banner at the
// top names the sensor that set it off. Arming goes through hass.callService: Home Assistant decides who may.
// A chunk of its own, loaded by the 3D view the first time the layer is switched on: a wall tablet without the layer
// carries none of it. It brings the working out (alarm.ts) and the drawing (alarm-draw.ts).

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { entityName, type OpeningEntities } from "../devices.ts";
import { callServiceSafe } from "../failure.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { stateText } from "../markers.ts";
import { PHONE_MEDIA } from "../phone.ts";
import { tokens } from "../styles.ts";
import type { Building } from "../model.ts";
import type { HassEntity, HomeAssistant } from "../types.ts";
import {
  alarmCallData,
  alarmColour,
  alarmPulses,
  alarmReport,
  alarmService,
  cleanZones,
  codeKind,
  codeNeeded,
  pickPanel,
  presetZone,
  supportedModes,
  zoneRooms,
  type AlarmReport,
  type AlarmSensor,
  type AlarmSettings,
  type AlarmSpot,
  type AlarmZone,
  type ArmMode,
  type RGB,
  type ZonePreset,
} from "../alarm.ts";
import { AlarmDraw, type AlarmLib, type AlarmRing, type AlarmScene } from "../alarm-draw.ts";

export { alarmReport, AlarmDraw };

/** The 3D view the layer works for (reached at run time). */
export interface AlarmHost {
  hass: HomeAssistant | undefined;
  viewer: unknown;
  plan2d: boolean;
  building: Building | null;
}

type Marker = { id: string; floorId: string; roomId?: string | null; x: number; y?: number; z: number };
type Spot = { floorId: string; x: number; y: number; z: number } | null;

/** The alarm settings of a plan (none: every key missing). */
export const alarmSettingsOf = (b: Building | null | undefined): AlarmSettings => (b?.settings as { alarm?: AlarmSettings | null } | undefined)?.alarm ?? {};

const css3 = (rgb: RGB) => `rgb(${rgb.map((c) => Math.round(c * 255)).join(",")})`;

/**
 * The layer while it is on: at every device sync it works out the report for the plan's sensors (placed ones and the
 * contacts of doors and windows), tells the view when it reads differently, and draws the map (again only when what
 * shows changed).
 */
export class AlarmLayer {
  report: AlarmReport | null = null;
  private readonly host: AlarmHost;
  private readonly load3d: () => Promise<{ funLib: AlarmLib }>;
  private readonly changed: () => void;
  private draw: AlarmDraw | null = null;
  private drawing = false;
  private sig = "";
  private scene: AlarmScene | null = null;
  private sceneSig = "";
  private gone = false;

  constructor(host: AlarmHost, load3d: () => Promise<{ funLib: AlarmLib }>, changed: () => void) {
    this.host = host;
    this.load3d = load3d;
    this.changed = changed;
  }

  /**
   * One pass: the report and the map for the placed devices and the openings' contacts. Returns the entities the view
   * should watch from now on (the panel, the zones' panels, the sensors).
   */
  pass(placed: readonly Marker[], openings: ReadonlyMap<string, OpeningEntities> | null, spotOf: (openingId: string) => Spot): string[] {
    const hass = this.host.hass;
    const b = this.host.building;
    if (!hass || !b || this.gone) return [];
    const set = alarmSettingsOf(b);
    const panel = pickPanel(
      hass,
      set.panel,
      placed.map((m) => m.id),
    );
    const spots: AlarmSpot[] = placed.filter((m) => m.id.startsWith("binary_sensor.")).map((m) => ({ entity: m.id, floorId: m.floorId, roomId: m.roomId ?? null, x: m.x, y: m.y ?? 1, z: m.z }));
    for (const floor of b.floors)
      for (const o of floor.openings) {
        const l = openings?.get(o.id);
        const ids = [l?.contact, l?.contact2].filter((id): id is string => !!id && id.startsWith("binary_sensor."));
        if (!ids.length) continue;
        const s = spotOf(o.id);
        if (s) for (const id of ids) spots.push({ entity: id, floorId: s.floorId, roomId: o.room_id, x: s.x, y: s.y, z: s.z });
      }
    const report = alarmReport(hass, panel, spots, set.zones);
    const sig = JSON.stringify([report.panel, report.state, report.mode, report.trigger, report.sensors.map((s) => [s.entity, s.status, s.counts, !!s.spot]), report.blocking, hass.states[report.panel ?? ""]?.attributes]);
    if (sig !== this.sig || !this.report) {
      this.sig = sig;
      this.report = report;
      this.changed();
    }
    this.scene = this.sceneOf(hass, report, set.zones ?? null);
    this.sceneSig = JSON.stringify([this.scene.colour, this.scene.pulse, [...this.scene.rooms], this.scene.rings]);
    this.paint();
    return report.watched;
  }

  /** What to draw: the outline, the armed zones' rooms, a ring at each open, active, unavailable or tripped sensor. */
  private sceneOf(hass: HomeAssistant, r: AlarmReport, zones: AlarmZone[] | null): AlarmScene {
    const armed = r.phase !== "disarmed";
    const rings: AlarmRing[] = [];
    for (const s of r.sensors) {
      if (!s.spot) continue;
      // doors and windows open: always; motion: only while it is armed and counts; unavailable: where it counts
      const show = s.status === "triggered" || s.status === "open" || (s.status === "active" && armed && s.counts) || (s.status === "unavailable" && s.counts);
      if (show) rings.push({ floorId: s.spot.floorId, x: s.spot.x, z: s.spot.z, tone: s.status as AlarmRing["tone"] });
    }
    return { colour: r.panel ? alarmColour(r.state) : null, pulse: alarmPulses(r.state), rooms: zoneRooms(hass, r.panel, zones), rings };
  }

  private paint(): void {
    const viewer = this.host.viewer;
    if (!viewer || this.host.plan2d || this.gone) return;
    if (this.draw) return this.draw.draw(this.scene, this.sceneSig);
    if (this.drawing) return;
    // three.js comes from the 3D bundle, which the 3D view has loaded already
    this.drawing = true;
    void this.load3d().then((m) => {
      this.drawing = false;
      if (this.draw || this.gone || !this.host.viewer || this.host.plan2d) return;
      this.draw = new AlarmDraw(m.funLib, this.host.viewer as never, matchMedia("(prefers-reduced-motion: reduce)").matches);
      this.draw.draw(this.scene, this.sceneSig);
    });
  }

  /** The panel the map shows. */
  get panel(): string | null {
    return this.report?.panel ?? null;
  }

  /** The drawing goes (the viewer goes); it comes back at the next pass. */
  drop(): void {
    this.draw?.dispose();
    this.draw = null;
  }

  dispose(): void {
    this.gone = true;
    this.drop();
  }
}

const MODE_WORD: Record<ArmMode, I18nKey> = { home: "alarm_mode_home", away: "alarm_mode_away", night: "alarm_mode_night", vacation: "alarm_mode_vacation", custom_bypass: "alarm_mode_custom" };
const STATUS_WORD: Record<AlarmSensor["status"], I18nKey> = { triggered: "alarm_status_triggered", open: "alarm_status_open", active: "alarm_status_active", unavailable: "alarm_status_unavailable", ok: "alarm_status_ok" };
const PRESETS: { preset: ZonePreset; key: I18nKey }[] = [
  { preset: "perimeter", key: "alarm_zone_perimeter" },
  { preset: "downstairs", key: "alarm_zone_downstairs" },
  { preset: "upstairs", key: "alarm_zone_upstairs" },
];
const SHIELD = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" /></svg>`;

type Action = ArmMode | "disarm";

export class Fp3dAlarmPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    layer: { attribute: false },
    building: { attribute: false },
    tick: { attribute: false },
    open: { type: Boolean, reflect: true },
    /** May change the zones and the panel (a Home Assistant admin who may edit the plan). */
    canEdit: { type: Boolean },
    /** How many layer buttons stand below this one in the corner (device health, mesh). */
    stack: { type: Number },
    _action: { state: true },
    _code: { state: true },
    _edit: { state: true },
    _editPanel: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare layer: AlarmLayer | null;
  declare building: Building | null;
  declare tick: number;
  declare open: boolean;
  declare canEdit: boolean;
  declare stack: number;
  /** The action waiting for its code. */
  private declare _action: Action | null;
  /** The code being typed: only here until it is sent or the pad closes. */
  private declare _code: string;
  /** The zones being edited (a copy; saved with Done). */
  private declare _edit: AlarmZone[] | null;
  private declare _editPanel: string | null;

  constructor() {
    super();
    this.layer = null;
    this.building = null;
    this.tick = 0;
    this.open = false;
    this.canEdit = false;
    this.stack = 0;
    this._action = null;
    this._code = "";
    this._edit = null;
    this._editPanel = null;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.forget();
  }

  protected updated(changed: Map<string, unknown>): void {
    // the card closed: a code typed into it goes
    if (changed.has("open") && !this.open) this.forget();
  }

  private forget(): void {
    this._code = "";
    this._action = null;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private name(id: string): string {
    return this.hass ? entityName(this.hass, id) : id;
  }

  private roomName(id: string | null | undefined): string {
    if (!id) return "";
    for (const f of this.building?.floors ?? []) {
      const r = f.rooms.find((x) => x.id === id);
      if (r) return r.name;
    }
    return "";
  }

  /** A press on an arm or disarm button: at once, or the code pad first. */
  private press(action: Action): void {
    const panel = this.layer?.panel;
    if (!panel || !this.hass) return;
    const st = this.hass.states[panel];
    if (codeNeeded(st, action === "disarm" ? "disarm" : "arm")) {
      this._action = action;
      this._code = "";
      return;
    }
    this.send(action, null);
  }

  /** The call to Home Assistant (it decides whether this user may, and whether the code is right; a refusal shows). */
  private send(action: Action, code: string | null): void {
    const panel = this.layer?.panel;
    const hass = this.hass;
    if (!panel || !hass) return;
    // the code leaves with the call and is not kept here
    this._code = "";
    this._action = null;
    callServiceSafe(hass, "alarm_control_panel", alarmService(action), alarmCallData(panel, code), (error) => this.t("alarm_failed", { error }));
  }

  private digit(d: string): void {
    if (this._code.length < 32) this._code += d;
  }

  private renderPad(st: HassEntity) {
    const action = this._action!;
    const kind = codeKind(st);
    const label = action === "disarm" ? this.t("alarm_disarm") : this.t("alarm_arm_as", { mode: this.t(MODE_WORD[action]) });
    const go = () => this.send(action, this._code);
    return html`<form
      class="pad"
      autocomplete="off"
      @submit=${(e: Event) => {
        e.preventDefault();
        if (this._code) go();
      }}
    >
      <label class="code-label" for="alarm-code">${this.t("alarm_code")}</label>
      ${kind === "number"
        ? html`<output id="alarm-code" class="dots" aria-live="polite" aria-label=${this.t("alarm_code_digits", { n: this._code.length })}>${this._code ? "•".repeat(this._code.length) : " "}</output>
            <div class="keys" role="group" aria-label=${this.t("alarm_code")}>
              ${["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => html`<button type="button" class="key" @click=${() => this.digit(d)}>${d}</button>`)}
              <button type="button" class="key soft" @click=${() => (this._code = "")}>${this.t("alarm_code_clear")}</button>
              <button type="button" class="key" @click=${() => this.digit("0")}>0</button>
              <button type="button" class="key soft" aria-label=${this.t("alarm_code_back")} @click=${() => (this._code = this._code.slice(0, -1))}>⌫</button>
            </div>`
        : html`<input id="alarm-code" class="text-code" type="password" autocomplete="off" .value=${this._code} @input=${(e: Event) => (this._code = (e.target as HTMLInputElement).value)} />`}
      <div class="row">
        <button type="button" class="ghost" @click=${() => this.forget()}>${this.t("cancel")}</button>
        <button type="submit" class=${`go${action === "disarm" ? " disarm" : ""}`} ?disabled=${!this._code}>${label}</button>
      </div>
    </form>`;
  }

  private renderSensor(s: AlarmSensor, r: AlarmReport) {
    const tone = s.status === "triggered" ? "red" : s.status === "unavailable" ? "grey" : "amber";
    const where = this.roomName(s.spot?.roomId);
    const blocks = Object.values(r.blocking).some((ids) => ids?.includes(s.entity));
    const note = [this.t(STATUS_WORD[s.status]), where, !s.counts ? this.t("alarm_not_watched") : blocks && r.phase === "disarmed" ? this.t("alarm_blocks") : ""].filter(Boolean).join(" · ");
    return html`<li class=${`line${s.counts ? "" : " quiet"}`}>
      <span class=${`dot ${tone}`} aria-hidden="true"></span>
      <span class="what"><b>${this.name(s.entity)}</b><small>${note}</small></span>
      ${s.spot ? html`<button type="button" class="show" aria-label=${`${this.t("health_show")}: ${this.name(s.entity)}`} @click=${() => this.fire("alarm-show", { entity: s.entity })}>${this.t("health_show")}</button>` : nothing}
    </li>`;
  }

  private renderZones(r: AlarmReport) {
    const zones = alarmSettingsOf(this.building).zones ?? [];
    return html`<h3>${this.t("alarm_zones")}</h3>
      ${zones.length
        ? html`<ul>
            ${zones.map((z) => {
              const st = this.hass?.states[z.panel || r.panel || ""];
              const mode = z.panel ? (st?.state.startsWith("armed_") ? st.state.slice(6) : null) : r.mode;
              const on = !!mode && z.modes.includes(mode as ArmMode);
              return html`<li class="line">
                <span class="dot" style=${`--c:${on ? css3(alarmColour(st?.state)) : "transparent"}`} aria-hidden="true"></span>
                <span class="what"
                  ><b>${z.name}</b><small
                    >${[z.modes.map((m) => this.t(MODE_WORD[m])).join(", "), z.sensors === "contacts" ? this.t("alarm_zone_contacts") : this.t("alarm_zone_rooms_n", { n: z.rooms.length }), on ? this.t("alarm_zone_armed") : ""]
                      .filter(Boolean)
                      .join(" · ")}</small
                  ></span
                >
              </li>`;
            })}
          </ul>`
        : html`<p class="none">${this.t("alarm_zones_none")}</p>`}
      ${this.canEdit
        ? html`<p class="foot">
            <button
              type="button"
              class="show"
              @click=${() => {
                this._edit = structuredClone(zones);
                this._editPanel = alarmSettingsOf(this.building).panel ?? null;
              }}
            >
              ${this.t("alarm_zone_edit")}
            </button>
          </p>`
        : nothing}`;
  }

  private patchZone(i: number, patch: Partial<AlarmZone>): void {
    if (!this._edit) return;
    this._edit = this._edit.map((z, k) => (k === i ? { ...z, ...patch } : z));
  }

  private addZone(preset: ZonePreset | null): void {
    const floors = this.building?.floors ?? [];
    const used = new Set((this._edit ?? []).map((z) => z.id));
    let n = (this._edit?.length ?? 0) + 1;
    while (used.has(`zone_${n}`)) n++;
    const id = `zone_${n}`;
    const zone = preset ? presetZone(preset, floors, id, this.t(PRESETS.find((p) => p.preset === preset)!.key)) : { id, name: this.t("alarm_zone_new"), rooms: [], modes: ["away" as ArmMode] };
    this._edit = [...(this._edit ?? []), zone];
  }

  private renderEditor() {
    const zones = this._edit!;
    const hass = this.hass!;
    const panels = Object.keys(hass.states).filter((id) => id.startsWith("alarm_control_panel.")).sort();
    const house = this.layer?.panel ? hass.states[this.layer.panel] : undefined;
    const modes = supportedModes(house);
    const floors = this.building?.floors ?? [];
    const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
    return html`<div class="edit">
      ${panels.length > 1
        ? html`<label class="field"
            ><span>${this.t("alarm_panel")}</span>
            <select @change=${(e: Event) => (this._editPanel = (e.target as HTMLSelectElement).value || null)}>
              <option value="" ?selected=${!this._editPanel}>${this.t("alarm_panel_auto")}</option>
              ${panels.map((id) => html`<option value=${id} ?selected=${this._editPanel === id}>${this.name(id)}</option>`)}
            </select></label
          >`
        : nothing}
      ${zones.map(
        (z, i) => html`<fieldset class="zone">
          <legend class="sr">${z.name}</legend>
          <div class="zone-head">
            <input class="zone-name" aria-label=${this.t("alarm_zone_name")} .value=${z.name} maxlength="40" @input=${(e: Event) => this.patchZone(i, { name: (e.target as HTMLInputElement).value })} />
            <button type="button" class="ghost small" @click=${() => (this._edit = zones.filter((_, k) => k !== i))}>${this.t("alarm_zone_delete")}</button>
          </div>
          <div class="chips" role="group" aria-label=${this.t("alarm_zone_modes")}>
            <span class="chips-label">${this.t("alarm_zone_modes")}</span>
            ${(modes.length ? modes : (["home", "away", "night", "vacation"] as ArmMode[])).map(
              (m) => html`<button type="button" class="pick" aria-pressed=${z.modes.includes(m) ? "true" : "false"} @click=${() => this.patchZone(i, { modes: toggle(z.modes, m) })}>${this.t(MODE_WORD[m])}</button>`,
            )}
          </div>
          <label class="check"
            ><input type="checkbox" .checked=${z.sensors === "contacts"} @change=${(e: Event) => this.patchZone(i, { sensors: (e.target as HTMLInputElement).checked ? "contacts" : "all" })} />${this.t("alarm_zone_contacts")}</label
          >
          ${floors.map(
            (f) => html`<div class="chips" role="group" aria-label=${`${this.t("alarm_zone_rooms")}: ${f.name}`}>
              <span class="chips-label">${f.name}</span>
              ${f.rooms.map((room) => html`<button type="button" class="pick" aria-pressed=${z.rooms.includes(room.id) ? "true" : "false"} @click=${() => this.patchZone(i, { rooms: toggle(z.rooms, room.id) })}>${room.name}</button>`)}
            </div>`,
          )}
          ${panels.length > 1
            ? html`<label class="field"
                ><span>${this.t("alarm_zone_panel")}</span>
                <select @change=${(e: Event) => this.patchZone(i, { panel: (e.target as HTMLSelectElement).value || null })}>
                  <option value="" ?selected=${!z.panel}>${this.t("alarm_zone_house")}</option>
                  ${panels.map((id) => html`<option value=${id} ?selected=${z.panel === id}>${this.name(id)}</option>`)}
                </select></label
              >`
            : nothing}
        </fieldset>`,
      )}
      <div class="chips add" role="group" aria-label=${this.t("alarm_zone_add")}>
        <span class="chips-label">${this.t("alarm_zone_add")}</span>
        ${PRESETS.map((p) => html`<button type="button" class="pick" @click=${() => this.addZone(p.preset)}>${this.t(p.key)}</button>`)}
        <button type="button" class="pick" @click=${() => this.addZone(null)}>${this.t("alarm_zone_new")}</button>
      </div>
      <div class="row">
        <button type="button" class="ghost" @click=${() => (this._edit = null)}>${this.t("cancel")}</button>
        <button
          type="button"
          class="go"
          @click=${() => {
            const next: AlarmSettings = { ...(this._editPanel ? { panel: this._editPanel } : {}), ...(zones.length ? { zones: cleanZones(zones) } : {}) };
            this._edit = null;
            this.fire("alarm-settings", Object.keys(next).length ? next : null);
          }}
        >
          ${this.t("done")}
        </button>
      </div>
    </div>`;
  }

  private renderCard(r: AlarmReport) {
    const hass = this.hass!;
    const st = r.panel ? hass.states[r.panel] : undefined;
    if (!r.panel || !st) return html`<div class="card" id="alarm-card" role="region" aria-label=${this.t("alarm_map")}><p class="none">${this.t("alarm_none")}</p></div>`;
    const modes = supportedModes(st);
    const disarmed = r.phase === "disarmed";
    const shown = r.sensors.filter((s) => s.status !== "ok" && (s.status !== "active" || !disarmed));
    shown.sort((a, b) => Number(b.status === "triggered") - Number(a.status === "triggered") || Number(b.counts) - Number(a.counts));
    return html`<div class="card" id="alarm-card" role="region" aria-label=${this.t("alarm_map")}>
      <div class="head" style=${`--c:${css3(alarmColour(r.state))}`}>
        <span class="big-dot" aria-hidden="true"></span>
        <span class="what"><b>${stateText(hass, st)}</b><small>${this.name(r.panel)}</small></span>
        <button type="button" class="show" @click=${() => this.fire("hass-more-info", { entityId: r.panel })}>${this.t("details")}</button>
      </div>
      ${this._action
        ? this.renderPad(st)
        : html`<div class="arm" role="group" aria-label=${this.t("alarm_map")}>
            ${disarmed
              ? modes.map((m) => {
                  const n = r.blocking[m]?.length ?? 0;
                  return html`<button type="button" class="mode" title=${n ? this.t("alarm_open_n", { n }) : ""} @click=${() => this.press(m)}>
                    <span>${this.t(MODE_WORD[m])}</span>${n ? html`<span class="warn-n">${this.t("alarm_open_n", { n })}</span>` : nothing}
                  </button>`;
                })
              : html`<button type="button" class="mode disarm" @click=${() => this.press("disarm")}>${this.t("alarm_disarm")}</button>`}
          </div>`}
      <h3>${this.t("alarm_sensors")}</h3>
      ${shown.length ? html`<ul>${shown.map((s) => this.renderSensor(s, r))}</ul>` : html`<p class="none">${this.t("alarm_all_closed")}</p>`}
      ${this._edit ? this.renderEditor() : this.renderZones(r)}
    </div>`;
  }

  /** The banner while the alarm goes off: the sensor that set it off, Show in 3D, and a way to the card. */
  private renderBanner(r: AlarmReport) {
    if (r.phase !== "triggered" && r.phase !== "pending") return nothing;
    const who = r.trigger ? this.name(r.trigger) : "";
    const what = r.phase === "triggered" ? this.t("alert_alarm") : this.t("alert_alarm_pending");
    return html`<div class=${`banner ${r.phase}`} role="alert">
      <span class="icon" aria-hidden="true">${SHIELD}</span>
      <span class="what"><b>${what}</b>${who ? html`<small>${who}</small>` : nothing}</span>
      ${r.trigger ? html`<button type="button" class="show" @click=${() => this.fire("alarm-show", { entity: r.trigger })}>${this.t("health_show")}</button>` : nothing}
      ${this.open ? nothing : html`<button type="button" class="show" @click=${() => this.fire("alarm-open", true)}>${this.t("alarm_disarm")}</button>`}
    </div>`;
  }

  protected render() {
    const r = this.layer?.report ?? null;
    if (!this.hass || !this.layer || !r) return nothing;
    const st = r.panel ? this.hass.states[r.panel] : undefined;
    const open = r.sensors.filter((s) => s.status === "open").length;
    const label = [this.t("alarm_map"), st ? stateText(this.hass, st) : this.t("alarm_none"), open ? this.t("alarm_open_n", { n: open }) : ""].filter(Boolean).join(", ");
    return html`${this.renderBanner(r)}
      <div class="dock" style=${`--stack:${this.stack}`}>
        <button
          type="button"
          class=${`chip ${r.phase}`}
          style=${`--c:${css3(alarmColour(r.state))}`}
          aria-expanded=${this.open ? "true" : "false"}
          aria-controls="alarm-card"
          aria-label=${label}
          @click=${() => this.fire("alarm-open", !this.open)}
        >
          <span class="icon" aria-hidden="true">${SHIELD}</span>
          <span class="word">${st ? stateText(this.hass, st) : this.t("alarm_short")}</span>
          ${open ? html`<span class="count">${this.t("alarm_open_n", { n: open })}</span>` : nothing}
        </button>
        ${this.open ? this.renderCard(r) : nothing}
      </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 6;
        pointer-events: none;
        font: 500 13px var(--fp3d-font);
        color: var(--fp3d-text);
      }
      .dock {
        position: absolute;
        /* over the panel's picture view-places.ts gives it a free corner */
        inset: var(--dock, auto 12px calc(12px + var(--stack, 0) * 46px + var(--fp3d-bottom-inset, 0px)) auto);
        display: flex;
        flex-direction: var(--dock-way, column-reverse);
        align-items: var(--dock-side, flex-end);
        gap: 6px;
        max-width: min(380px, calc(100% - 24px));
        /* the card ends before the picture does, wherever the button stands (#864) */
        max-height: calc(100% - var(--dock-y, calc(12px + var(--fp3d-bottom-inset, 0px))) - max(calc(12px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px))), calc(var(--vb-top, 0px) + 8px)));
      }
      .chip,
      .card,
      .banner {
        pointer-events: auto;
      }
      .chip {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 38px;
        padding: 4px 12px 4px 8px;
        border: 1px solid color-mix(in srgb, var(--c) 70%, transparent);
        border-radius: 999px;
        background: color-mix(in srgb, var(--c) 16%, var(--fp3d-chrome));
        backdrop-filter: blur(8px);
        box-shadow: var(--fp3d-shadow), 0 0 14px color-mix(in srgb, var(--c) 35%, transparent);
        color: inherit;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .chip .icon svg {
        width: 18px;
        height: 18px;
        display: block;
        color: var(--c);
      }
      .chip.arming,
      .chip.pending,
      .chip.triggered {
        animation: swell 1.4s ease-in-out infinite;
      }
      @keyframes swell {
        50% {
          box-shadow: var(--fp3d-shadow), 0 0 26px color-mix(in srgb, var(--c) 80%, transparent);
        }
      }
      .count {
        padding: 1px 8px;
        border-radius: 999px;
        font-variant-numeric: tabular-nums;
        background: color-mix(in srgb, #ffb02e 34%, transparent);
      }
      .card {
        width: 380px;
        max-width: 100%;
        flex: 0 1 auto;
        min-height: 0;
        max-height: 560px;
        overflow-y: auto;
        overscroll-behavior: contain;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-card, 14px);
        background: var(--fp3d-panel, var(--fp3d-chrome-solid));
        box-shadow: var(--fp3d-shadow);
        padding: 4px 0 6px;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px 6px;
      }
      .head b {
        font-size: 17px;
      }
      .big-dot {
        flex: none;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--c);
        box-shadow: 0 0 10px var(--c);
      }
      .arm {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 6px 12px 8px;
      }
      .mode {
        flex: 1 1 0;
        min-width: 72px;
        min-height: 48px;
        display: grid;
        place-items: center;
        gap: 1px;
        padding: 4px 8px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 10px);
        background: color-mix(in srgb, var(--fp3d-text) 6%, transparent);
        color: inherit;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .mode.disarm {
        flex-basis: 100%;
        background: color-mix(in srgb, #3dff8a 18%, transparent);
        border-color: color-mix(in srgb, #3dff8a 55%, transparent);
      }
      .mode[disabled] {
        opacity: 0.6;
        cursor: default;
      }
      .warn-n {
        font-size: 11px;
        font-weight: 500;
        color: #ffb02e;
      }
      .pad {
        display: grid;
        gap: 8px;
        padding: 4px 12px 8px;
      }
      .code-label {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .dots {
        display: block;
        min-height: 28px;
        text-align: center;
        font-size: 22px;
        letter-spacing: 0.3em;
      }
      .keys {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      .key {
        min-height: 46px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 10px);
        background: color-mix(in srgb, var(--fp3d-text) 7%, transparent);
        color: inherit;
        font: inherit;
        font-size: 18px;
        cursor: pointer;
      }
      .key.soft {
        font-size: 13px;
        color: var(--fp3d-muted);
      }
      .text-code,
      .zone-name,
      select {
        min-height: 36px;
        padding: 0 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 8px);
        background: color-mix(in srgb, var(--fp3d-text) 6%, transparent);
        color: inherit;
        font: inherit;
      }
      .row {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .go,
      .ghost {
        min-height: 38px;
        padding: 0 14px;
        border-radius: var(--fp3d-radius-control, 8px);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .go {
        border: 1px solid var(--fp3d-accent);
        background: var(--fp3d-accent);
        color: var(--fp3d-on-accent, #fff);
      }
      .go.disarm {
        background: #2fd57a;
        border-color: #2fd57a;
        color: #04140a;
      }
      .go[disabled] {
        opacity: 0.5;
        cursor: default;
      }
      .ghost {
        border: 1px solid var(--fp3d-line);
        background: none;
        color: inherit;
      }
      .ghost.small {
        min-height: 30px;
        padding: 0 10px;
        font-size: 12px;
        font-weight: 500;
      }
      h3 {
        margin: 10px 12px 2px;
        font-size: 12px;
        font-weight: 600;
        color: var(--fp3d-muted);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .line {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 12px;
      }
      .line + .line {
        border-top: 1px solid var(--fp3d-line);
      }
      .line.quiet {
        opacity: 0.65;
      }
      .dot {
        flex: none;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        border: 2px solid var(--c, #ffb02e);
      }
      .dot.amber {
        --c: #ffb02e;
      }
      .dot.red {
        --c: #ff3b4f;
        background: #ff3b4f;
      }
      .dot.grey {
        --c: #8a94a6;
      }
      .what {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .what b,
      .what small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .what small {
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      .show {
        flex: none;
        min-height: 32px;
        padding: 0 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 8px);
        background: none;
        color: var(--fp3d-accent);
        font: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      .none {
        margin: 0;
        padding: 6px 12px;
        color: var(--fp3d-muted);
      }
      .foot {
        display: flex;
        justify-content: flex-end;
        margin: 6px 12px 4px;
      }
      .edit {
        display: grid;
        gap: 10px;
        padding: 6px 12px;
      }
      .zone {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 8px 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 10px);
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .zone-head {
        display: flex;
        gap: 8px;
      }
      .zone-name {
        flex: 1;
        min-width: 0;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
      }
      .chips-label {
        width: 100%;
        font-size: 11px;
        color: var(--fp3d-muted);
      }
      .pick {
        min-height: 30px;
        padding: 0 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        background: none;
        color: inherit;
        font: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      .pick[aria-pressed="true"] {
        border-color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 22%, transparent);
      }
      .check,
      .field {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
      }
      .field select {
        flex: 1;
        min-width: 0;
      }
      .banner {
        position: absolute;
        top: 12px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: calc(100% - 24px);
        padding: 8px 10px 8px 12px;
        border-radius: 14px;
        border: 1px solid #ff3b4f;
        background: color-mix(in srgb, #ff3b4f 28%, var(--fp3d-chrome-solid, #111));
        box-shadow: 0 0 24px rgba(255, 59, 79, 0.45);
        animation: alarm-beat 1.4s ease-in-out infinite;
      }
      .banner.pending {
        border-color: #ffb02e;
        background: color-mix(in srgb, #ffb02e 24%, var(--fp3d-chrome-solid, #111));
        box-shadow: 0 0 20px rgba(255, 176, 46, 0.4);
      }
      .banner .icon svg {
        width: 22px;
        height: 22px;
        display: block;
      }
      .banner b {
        font-size: 15px;
      }
      .banner .show {
        color: inherit;
        background: color-mix(in srgb, #000 22%, transparent);
      }
      @keyframes alarm-beat {
        50% {
          box-shadow: 0 0 40px rgba(255, 59, 79, 0.8);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .chip,
        .banner {
          animation: none !important;
        }
      }
      @media (pointer: coarse) {
        .chip,
        .show,
        .pick {
          min-height: var(--fp3d-touch, 44px);
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .banner .icon {
          display: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-alarm-panel", Fp3dAlarmPanel);
