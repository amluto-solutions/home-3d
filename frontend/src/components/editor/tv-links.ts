// The TV view's settings (#764) in the panel of a TV item or of a placed TV: its remote, the camera that sees it, what its
// power button does, and what else knows whether it is on and what plays (#850). All are found or left out by themselves; a pick is kept in the item's `binds` (tv-remote.ts).

import { html, nothing } from "lit";
import { entityName } from "../../devices.ts";
import type { Furniture, Placement } from "../../model.ts";
import { saysOn, TV_STATE_BIND } from "../../media-groups.ts";
import { remoteKeys, TV_CAMERA_BIND, TV_PLAYS_BIND, TV_POWER_BIND, TV_REMOTE_BIND, serversOf, tvPlace, tvRemote } from "../../tv-remote.ts";
import type { Fp3dEditor } from "../editor.ts";
import { withBind } from "./printer-links.ts";

/** What can stand behind a power button, a script first. */
const POWER_DOMAINS = ["script", "button", "input_button", "scene", "switch", "input_boolean", "media_player"];

/** What can say that a TV is on: its socket, a ping, a sensor with words, one of its players. */
const STATE_DOMAINS = /^(binary_sensor|sensor|switch|input_boolean|device_tracker|media_player|remote)\./;

/** The section; nothing for a TV without a media player. */
export function renderTvLinks(ed: Fp3dEditor, tv: Furniture | Placement) {
  const hass = ed.hass;
  const f = "id" in tv ? tv : null;
  const id = f ? (f.entity === "none" ? null : (f.entity ?? ed.autoFurnitureLink(f, "entity"))) : (tv as Placement).entity_id;
  if (!hass || !id?.startsWith("media_player.")) return nothing;
  const binds = tv.binds ?? {};
  const set = (key: string, v: string | null) => {
    const next = { binds: withBind(tv.binds, key, v) };
    if (f) ed.updateFurniture(next);
    else ed.updateDevice(next);
  };
  const place = ed.keptForPlan(`tv-place|${id}`, () => ({ ...tvPlace(hass, ed._doc, f && new Map([[f.id, { entity: id }]]), id), binds: {} }));
  const found = ed.keptForPlan(`tv-remote|${id}`, () => tvRemote(hass, place));
  // of several film players in the room the one that plays is taken: no name can stand here
  const films = ed.keptForPlan(`tv-films|${id}`, () => serversOf(hass, place));
  const own = binds[TV_REMOTE_BIND];
  const shown = own ?? found;
  const count = [TV_REMOTE_BIND, TV_CAMERA_BIND, TV_POWER_BIND, TV_STATE_BIND, TV_PLAYS_BIND].filter((k) => binds[k]).length;
  // only remotes whose commands are known: another one's buttons would do nothing
  const remotes = ed.entityOptions((e: string) => !!remoteKeys(hass, e), "tv-remote");
  const domains = (list: readonly string[]) => ed.entityOptions((e: string) => list.includes(e.slice(0, e.indexOf("."))), list.join(","));
  // whatever says on or off now, and the one chosen when it does not answer
  const state = binds[TV_STATE_BIND];
  const tellers = ed.entityOptions((e: string) => e === state || (STATE_DOMAINS.test(e) && (!e.startsWith("sensor.") || saysOn(hass.states[e]) !== null)), `tv-state|${state ?? ""}`);
  return ed.sideFold("tv-view", f?.id ?? id, false, ed.t("tv_view"), shown && shown !== "none" ? entityName(hass, shown) : ed.t("entity_none"), count, () => html`<div class="fp3d-form fp3d-links">
      ${ed.entitySelect(ed.t("tv_remote"), own ?? null, found, remotes, (v) => set(TV_REMOTE_BIND, v), ["remote", "media_player"])}
      ${ed.entitySelect(ed.t("tv_view_camera"), binds[TV_CAMERA_BIND] ?? null, undefined, domains(["camera"]), (v) => set(TV_CAMERA_BIND, v === "none" ? null : v), ["camera"])}
      ${ed.entitySelect(ed.t("tv_view_power"), binds[TV_POWER_BIND] ?? null, id, domains(POWER_DOMAINS), (v) => set(TV_POWER_BIND, v), ["script"])}
      ${ed.entitySelect(ed.t("tv_state_from"), state ?? null, undefined, tellers, (v) => set(TV_STATE_BIND, v === "none" ? null : v), ["binary_sensor", "sensor", "switch"])}
      ${ed.entitySelect(ed.t("tv_plays_from"), binds[TV_PLAYS_BIND] ?? null, films.length === 1 ? films[0] : null, domains(["media_player"]), (v) => set(TV_PLAYS_BIND, v), ["media_player"])}
      <p class="fp3d-sub fp3d-wide">${ed.t("tv_view_hint")} ${ed.t("tv_from_hint")}</p>
    </div>`);
}
