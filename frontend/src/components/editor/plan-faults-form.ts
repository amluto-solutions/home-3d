// The check of the plan and the warning sensors chosen by hand (#817), as Settings shows them. Every fault says what is
// wrong and where, with its repair beside it.

import { html, nothing } from "lit";
import { HAND_KINDS } from "../../alerts.ts";
import { entityName } from "../../devices.ts";
import { furnitureName } from "../../furniture-names.ts";
import type { I18nKey } from "../../i18n.ts";
import type { AlertSensor, Building } from "../../model.ts";
import { isHole } from "../../model.ts";
import { homeReady, keepLinks, planFaults, repairLetters, repairPath, replaceEntity, unlinkOpening, type FaultPlace, type PlanFault } from "../../plan-faults.ts";
import type { Fp3dEditor } from "../editor.ts";
import { intlLocales } from "./rule-words.ts";

/** So many places of one fault are named; the rest is a number. */
const PLACES_NAMED = 3;

/** "Sofa (Ground floor)": the thing a fault is about. */
function faultPlace(ed: Fp3dEditor, p: FaultPlace): string {
  const floor = ed._doc.floors.find((f) => f.id === p.floorId);
  const on = (name: string) => (floor && ed._doc.floors.length > 1 ? `${name} (${floor.name})` : name);
  switch (p.what) {
    case "furniture": {
      const f = floor?.furniture.find((x) => x.id === p.id);
      return on(f ? f.name || furnitureName(ed.hass, f.type) : p.id);
    }
    case "opening": {
      const o = floor?.openings.find((x) => x.id === p.id);
      const room = floor?.rooms.find((r) => r.id === o?.room_id)?.name;
      const kind = ed.t(o && isHole(o) ? "ocard_hole" : o?.type === "window" ? "opening_window" : o?.type === "garage" ? "opening_garage" : "opening_door");
      return on(room ? `${kind}, ${room}` : kind);
    }
    case "room":
      return on(floor?.rooms.find((r) => r.id === p.id)?.name || p.id);
    case "outdoor":
      return on(floor?.outdoor.find((r) => r.id === p.id)?.name || ed.t("faults_garden"));
    case "placement":
      return on(ed.t("faults_icon"));
    case "button":
      return ed._doc.settings.buttons?.find((b) => b.id === p.id)?.label || ed.t("own_buttons");
    default:
      return ed.t("faults_setting");
  }
}

function faultPlaces(ed: Fp3dEditor, places: readonly FaultPlace[]): string {
  const names = [...new Set(places.map((p) => faultPlace(ed, p)))];
  const more = names.length - PLACES_NAMED;
  return new Intl.ListFormat(intlLocales(ed.hass?.language || undefined)).format(more > 0 ? [...names.slice(0, PLACES_NAMED), ed.t("faults_more", { n: more })] : names);
}

/** The plan check: each fault with its repair; "all good" when there is none. */
export function renderPlanFaults(ed: Fp3dEditor) {
  const faults = ed.keptForPlan("plan-faults", () => planFaults(ed._doc, ed.hass));
  const off = !ed.isEditor;
  const fix = (run: (d: Building) => void) => ed.change((d) => run(d));
  const by = <K extends PlanFault["kind"]>(kind: K) => faults.filter((f): f is Extract<PlanFault, { kind: K }> => f.kind === kind);
  const button = (key: I18nKey, run: () => void, main = false) => html`<button type="button" class="fp3d-btn ${main ? "fp3d-primary" : ""}" ?disabled=${off} @click=${run}>${ed.t(key)}</button>`;
  const card = (kind: string, title: string, text: string, actions: unknown) =>
    html`<div class="fp3d-hand-card fp3d-fault" data-fault=${kind}><b>${title}</b><p class="fp3d-sub">${text}</p>${actions ? html`<div class="fp3d-actions">${actions}</div>` : nothing}</div>`;
  const fresh = by("new_link");
  const letters = by("letters");
  return html`<h4>${ed.t("faults_title")}</h4>
    <p class="fp3d-sub">${ed.t("faults_hint")}</p>
    <div class="fp3d-hand">
    <p class="fp3d-sub">${faults.length ? ed.t("faults_found", { n: faults.length }) : ed.t(homeReady(ed.hass) ? "faults_none" : "faults_wait")}</p>
    ${fresh.map((f) =>
      card(f.kind, ed.t("faults_new_link", { opening: faultPlaces(ed, f.places), sensor: entityName(ed.hass, f.entity) }), f.entity, html`${button("faults_keep", () => fix((d) => keepLinks(d, [f.places[0].id])), true)}${button("faults_unlink", () => fix((d) => unlinkOpening(d, f.places[0].id, f.entity)))}`),
    )}
    ${fresh.length > 1 ? html`<div class="fp3d-actions">${button("faults_keep_all", () => fix((d) => keepLinks(d, fresh.map((f) => f.places[0].id))))}</div>` : nothing}
    ${by("robot").map((f) =>
      card(f.kind, ed.t("faults_robot", { opening: faultPlaces(ed, f.places), sensor: entityName(ed.hass, f.entity) }), f.entity, button("faults_unlink", () => fix((d) => unlinkOpening(d, f.places[0].id, f.entity)), true)),
    )}
    ${by("gone").map((f) =>
      card(
        f.kind,
        ed.t("faults_gone", { entity: f.entity }),
        faultPlaces(ed, f.places),
        html`<div class="fp3d-form fp3d-wide">${ed.entitySelect(ed.t("faults_replace"), null, undefined, ed.entityOptions((id) => id.split(".")[0] === f.entity.split(".")[0]), (v) => v && v !== "none" && fix((d) => replaceEntity(d, f.entity, v)), [], "conn_choose")}</div>
          ${f.fixed ? nothing : button("faults_remove", () => fix((d) => replaceEntity(d, f.entity, null)))}`,
      ),
    )}
    ${by("path").map((f) =>
      card(
        f.kind,
        ed.t("faults_path", { text: f.text }),
        faultPlaces(ed, f.places),
        f.fix
          ? html`<button type="button" class="fp3d-btn fp3d-primary" ?disabled=${off} @click=${() => fix((d) => repairPath(d, f, f.fix!))}>${ed.t(f.fix.action === "url" ? "faults_path_url" : "faults_path_page", { target: f.fix.target })}</button>`
          : f.places.some((p) => p.what === "button")
            ? ed.renderSettingsLink("favourites", "buttons", "own_buttons")
            : nothing,
      ),
    )}
    ${letters.map((f) => card(f.kind, f.text, `→ ${f.good}`, nothing))}
    ${letters.length ? html`<div class="fp3d-actions">${button("faults_letters", () => fix((d) => void repairLetters(d)), true)}</div>` : nothing}
    ${by("no_room").map((f) => {
      const say = (hide: boolean) => () =>
        fix((d) => {
          const room = d.floors.flatMap((fl) => fl.rooms).find((r) => r.id === f.places[0].id);
          if (room) room.hide_in_picker = hide;
        });
      return card(f.kind, ed.t("faults_no_room", { room: faultPlaces(ed, f.places) }), ed.t("faults_no_room_text"), html`${button("room_hide_in_picker", say(true), true)}${button("faults_is_room", say(false))}`);
    })}
    </div>`;
}

/** Smoke, CO, gas and leak sensors chosen by hand: Home Assistant does not say what they are. */
export function renderAlertSensors(ed: Fp3dEditor) {
  const list = ed._doc.settings.alert_sensors ?? [];
  const off = !ed.isEditor;
  const set = (next: AlertSensor[]) => ed.change((d) => (next.length ? (d.settings.alert_sensors = next) : delete d.settings.alert_sensors));
  const upd = (i: number, patch: Partial<AlertSensor>) => set(list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const options = ed.entityOptions((id) => /^(binary_sensor|sensor|input_boolean)\./.test(id));
  return html`<h4>${ed.t("alert_hand")}</h4>
    <p class="fp3d-sub">${ed.t("alert_hand_hint")}</p>
    <div class="fp3d-hand">
    ${list.map(
      (s, i) => html`<div class="fp3d-hand-card"><div class="fp3d-form">
        ${ed.entitySelect(ed.t("alert_sensor"), s.entity || null, undefined, options, (v) => (v && v !== "none" ? upd(i, { entity: v }) : set(list.filter((_, j) => j !== i))))}
        <label class="fp3d-field"
          >${ed.t("alert_sensor_kind")}
          <select ?disabled=${off} @change=${(e: Event) => upd(i, { kind: (e.target as HTMLSelectElement).value as AlertSensor["kind"] })}>
            ${HAND_KINDS.map((k) => html`<option value=${k} ?selected=${k === s.kind}>${ed.t(`alert_say_${k}` as I18nKey)}</option>`)}
          </select></label
        >
        <div class="fp3d-actions"><button type="button" class="fp3d-btn fp3d-danger" ?disabled=${off} @click=${() => set(list.filter((_, j) => j !== i))}>${ed.t("delete")}</button></div>
      </div></div>`,
    )}
    ${off || list.length >= 50 || list.some((s) => !s.entity) ? nothing : html`<div class="fp3d-actions"><button type="button" class="fp3d-btn" @click=${() => set([...list, { entity: "", kind: "smoke" }])}>+ ${ed.t("alert_sensor_add")}</button></div>`}
    </div>`;
}
