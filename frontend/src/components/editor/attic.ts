// Roof windows on the plan of a floor inside the roof (public issue 12): placed with a tap, and drawn dashed over the rooms.
// The switch "This floor is inside the roof" and its fields are a chunk of their own (attic-form.ts), loaded when the
// floor's details open.

import { nothing, svg } from "lit";
import { uid, type Floor, type Vec2 } from "../../model.ts";
import { roofFaces, roofWindowRoom, windowCorners } from "../../solar.ts";
import { placeRoofWindow } from "../../roof-window-place.ts";
import { atticChunk, loadAttic } from "./lazy.ts";
import type { Fp3dEditor } from "../editor.ts";
import type { PlanNote } from "./touch.ts";

/** The floor whose next taps on the plan place roof windows; `off`: the last tap found no slope. */
const tapping = new WeakMap<Fp3dEditor, { floor: string; off: boolean }>();

/** Whether taps on the plan place roof windows now. */
export function roofTap(ed: Fp3dEditor): boolean {
  return tapping.get(ed)?.floor === ed._floorId && ed.isEditor;
}

export function endRoofTap(ed: Fp3dEditor): boolean {
  const was = roofTap(ed);
  if (tapping.delete(ed)) ed.requestUpdate();
  return was;
}

/** The line on the plan while roof windows are placed. */
export function roofTapNote(ed: Fp3dEditor): PlanNote | null {
  return roofTap(ed) ? { text: ed.t(tapping.get(ed)!.off ? "attic_no_slope" : "attic_tap"), acts: [[ed.t("done"), () => endRoofTap(ed)]] } : null;
}

/** AtticPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class AtticPart {
  /** "This floor is inside the roof", under the floor's height. */
  renderAttic(this: Fp3dEditor, floor: Floor) {
    const form = atticChunk();
    if (!form) void loadAttic().then(() => this.requestUpdate(), () => undefined);
    return form?.atticForm(this, floor) ?? nothing;
  }

  /** Roof windows by taps on the plan: on, or done. */
  toggleRoofTap(this: Fp3dEditor): void {
    if (endRoofTap(this) || !this._floorId) return;
    if (this._tool !== "select") this.setTool("select");
    tapping.set(this, { floor: this._floorId, off: false });
    // on a phone the panel lies over the plan
    this._sheet = "closed";
    this.requestUpdate();
  }

  /** A tap on the plan while roof windows are placed: one there, kept whole on its slope. */
  tapRoofWindow(this: Fp3dEditor, at: Vec2): void {
    const state = tapping.get(this);
    const floor = this.floor;
    if (!state || !floor || !this.isEditor) return;
    const made = floor.rooms.length ? placeRoofWindow(this._doc, at, {}, uid("rwin")) : null;
    state.off = !made;
    if (made) this.change((doc) => (doc.settings.roof.windows = [...(doc.settings.roof.windows ?? []), made.window]));
    this.requestUpdate();
  }

  /** The roof windows over the rooms of the floor shown, dashed: they are above its rooms. Their own tool (roof) edits them. */
  renderAtticWindows(this: Fp3dEditor, floor: Floor | undefined) {
    const windows = this._doc.settings.roof.windows ?? [];
    if (!floor || !windows.length) return nothing;
    const faces = new Map(roofFaces(this._doc).map((f) => [f.key, f]));
    return svg`<g class="fp3d-roofwin-over">${windows.map((w) => {
      const face = faces.get(w.face);
      if (!face || roofWindowRoom(this._doc, face, w)?.floor.id !== floor.id) return nothing;
      return svg`<polygon points=${windowCorners(face, w)!.map((p) => this.toScreen([p[0], p[2]]).join(",")).join(" ")} />`;
    })}</g>`;
  }
}
