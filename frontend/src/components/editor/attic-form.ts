// The attic in the floor's settings (public issue 12): "This floor is inside the roof" with the height of its low side
// walls. Nothing is stored for it: the tick and the height are read from the roof sections over the floor (attic.ts) and
// written to them. A chunk of its own (lazy.ts, loadAttic).

import { html, nothing } from "lit";
import { atticHeight, atticSection, atticSections, kneeRange, setKnee, slopesOver, topRooms } from "../../attic.ts";
import { KNEE_MAX, KNEE_WALL } from "../../import/draft.ts";
import { uid, type Building, type Floor } from "../../model.ts";
import { keepOnRoof, roofFaces, roofWindowRoom } from "../../solar.ts";
import type { Fp3dEditor } from "../editor.ts";
import { endRoofTap, roofTap } from "./attic.ts";

/** A roof made for an attic where there was none (degrees). */
const PITCH = 35;
/** An ordinary storey's height, for a floor that is no longer inside the roof (m). */
const STOREY = 2.5;

/** The floor an attic's switch works on, in the document being changed. */
function inDoc(doc: Building, id: string): Floor {
  return doc.floors.find((f) => f.id === id)!;
}

/** The roof windows over an attic's rooms also show when the roof is not drawn; those over an ordinary storey do not. */
function floatWindows(doc: Building, floor: Floor, on: boolean): void {
  const faces = new Map(roofFaces(doc).map((f) => [f.key, f]));
  for (const w of doc.settings.roof.windows ?? []) {
    if (roofWindowRoom(doc, faces.get(w.face), w)?.floor !== floor) continue;
    if (on) w.float = true;
    else delete w.float;
  }
}

/** Puts the floor shown inside the roof, or on top of its walls again: one undo step. */
export function setAttic(ed: Fp3dEditor, on: boolean): void {
  const id = ed.floor?.id;
  if (!id || !ed.isEditor) return;
  if (!on) endRoofTap(ed);
  ed.change((doc) => {
    const floor = inDoc(doc, id);
    const roof = doc.settings.roof;
    if (!on) {
      const over = atticSections(doc, floor);
      floatWindows(doc, floor, false);
      floor.height = STOREY;
      const top = Math.round((floor.elevation + STOREY) * 1000) / 1000;
      for (const s of over) s.eave_a = s.eave_b = s.base = top;
      return;
    }
    const before = roofFaces(doc);
    let over = slopesOver(doc, floor);
    if (!over.length) {
      const single = roof.type === "gable";
      const made = atticSection(doc, floor, uid("roof"), { shape: "gable", pitch: single ? roof.pitch : PITCH, ridge: single ? roof.ridge : null, knee: KNEE_WALL });
      // sections kept from before the single roof, where this one does not lie
      roof.type = "custom";
      const old = slopesOver(doc, floor);
      roof.sections = [...(roof.sections ?? []).filter((s) => !old.includes(s)), made];
      over = [made];
    }
    setKnee(doc, floor, over, KNEE_WALL, true);
    keepOnRoof(doc, before);
    floatWindows(doc, floor, true);
  });
}

export function setKneeWall(ed: Fp3dEditor, knee: number): void {
  const id = ed.floor?.id;
  if (!id || !ed.isEditor) return;
  ed.change((doc) => {
    const floor = inDoc(doc, id);
    const over = atticSections(doc, floor);
    // a ceiling of its own, lower than the ridge, stays as high as it is
    const follow = floor.height >= atticHeight(floor, over) - 0.1;
    setKnee(doc, floor, over, knee, follow);
    // a ceiling below the low side walls is above no slope: the walls are then as high as the ceiling
    if (!follow) floor.height = Math.max(floor.height, Math.round((Math.max(0, knee) + 0.3) * 1000) / 1000);
  });
}

/** "This floor is inside the roof", under the floor's height: only the highest floor with rooms can be. */
export function atticForm(ed: Fp3dEditor, floor: Floor) {
  const doc = ed._doc;
  if (topRooms(doc)?.id !== floor.id) return nothing;
  const over = atticSections(doc, floor);
  const on = over.length > 0;
  const slopes = on ? over : slopesOver(doc, floor);
  const roof = doc.settings.roof;
  // a flat roof, or flat parts only: which way a slope would run is the home's own choice
  const flat = !slopes.length && (roof.type === "flat" || (roof.type === "custom" && (roof.sections ?? []).some((s) => !s.open && s.base >= floor.elevation + 0.5)));
  const locked = !ed.isEditor || !!doc.settings.lock_plan || slopes.some((s) => s.locked);
  const [low, high] = on ? kneeRange(doc, floor, over) : [0, 0];
  const mixed = high - low > 0.011;
  const toRoof = () => ed.setTool("roof");
  return html`<div class="fp3d-wide fp3d-attic">
    <label class="fp3d-check"
      ><input type="checkbox" .checked=${on} ?disabled=${locked || (flat && !on)} @change=${(e: Event) => setAttic(ed, (e.target as HTMLInputElement).checked)} />
      ${ed.t("attic_tick")}</label
    >
    ${flat && !on
      ? html`<p class="fp3d-sub">${ed.t("attic_needs_gable")}</p>
          <button class="fp3d-btn" @click=${toRoof}>${ed.t("attic_edit_roof")}</button>`
      : nothing}
    ${on
      ? html`${mixed
            ? html`<p class="fp3d-sub">${ed.t("attic_mixed", { from: ed.m(low, 2), to: ed.m(high, 2) })}</p>
                <button class="fp3d-btn" @click=${toRoof}>${ed.t("attic_edit_roof")}</button>`
            : html`<fieldset class="fp3d-attic-knee" ?disabled=${locked}>${ed.len(ed.t("attic_knee"), low, (v) => setKneeWall(ed, Math.min(KNEE_MAX, Math.max(0, v))), 0.05, 0)}</fieldset>`}
          <p class="fp3d-sub">${ed.t("attic_hint")}</p>
          <button class="fp3d-btn" aria-pressed=${roofTap(ed)} ?disabled=${!ed.isEditor} @click=${() => ed.toggleRoofTap()}>+ ${ed.t("roof_window")}</button>`
      : nothing}
  </div>`;
}
