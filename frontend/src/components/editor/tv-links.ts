// The TV view's settings (#764) in the panel of a TV item or of a placed TV: its remote, the camera that sees it and what
// its power button does. All three are found or left out by themselves; a pick is kept in the item's `binds` (tv-remote.ts).

import { html, nothing } from "lit";
import { entityName } from "../../devices.ts";
import type { Furniture, Placement } from "../../model.ts";
import { remoteKeys, TV_CAMERA_BIND, TV_POWER_BIND, TV_REMOTE_BIND, tvPlace, tvRemote } from "../../tv-remote.ts";
import type { Fp3dEditor } from "../editor.ts";
import { withBind } from "./printer-links.ts";

/** What can stand behind a power button, a script first. */
const POWER_DOMAINS = ["script", "button", "input_button", "scene", "switch", "input_boolean", "media_player"];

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
  const found = ed.keptForPlan(`tv-remote|${id}`, () => tvRemote(hass, { ...tvPlace(hass, ed._doc, f && new Map([[f.id, { entity: id }]]), id), binds: {} }));
  const own = binds[TV_REMOTE_BIND];
  const shown = own ?? found;
  const count = [TV_REMOTE_BIND, TV_CAMERA_BIND, TV_POWER_BIND].filter((k) => binds[k]).length;
  // only remotes whose commands are known: another one's buttons would do nothing
  const remotes = ed.entityOptions((e: string) => !!remoteKeys(hass, e), "tv-remote");
  const domains = (list: readonly string[]) => ed.entityOptions((e: string) => list.includes(e.slice(0, e.indexOf("."))), list.join(","));
  return ed.sideFold("tv-view", f?.id ?? id, false, ed.t("tv_view"), shown && shown !== "none" ? entityName(hass, shown) : ed.t("entity_none"), count, () => html`<div class="fp3d-form fp3d-links">
      ${ed.entitySelect(ed.t("tv_remote"), own ?? null, found, remotes, (v) => set(TV_REMOTE_BIND, v), ["remote", "media_player"])}
      ${ed.entitySelect(ed.t("tv_view_camera"), binds[TV_CAMERA_BIND] ?? null, undefined, domains(["camera"]), (v) => set(TV_CAMERA_BIND, v === "none" ? null : v), ["camera"])}
      ${ed.entitySelect(ed.t("tv_view_power"), binds[TV_POWER_BIND] ?? null, id, domains(POWER_DOMAINS), (v) => set(TV_POWER_BIND, v), ["script"])}
      <p class="fp3d-sub fp3d-wide">${ed.t("tv_view_hint")}</p>
    </div>`);
}
