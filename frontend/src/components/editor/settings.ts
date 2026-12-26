// The plan's own settings and the start views taken from the 3D pane. What only the Settings page shows: topic-forms.ts.

import type { Building, StartView } from "../../model.ts";
import { round } from "./helpers.ts";
import type { Fp3dEditor } from "../editor.ts";

/** SettingsPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class SettingsPart {
  /** The camera of the editor's 3D pane as it stands right now, rounded for the plan (null: no pane). */
  paneView(this: Fp3dEditor): StartView | null {
    const pane = this.renderRoot.querySelector("fp3d-view3d") as (HTMLElement & { currentView(): StartView | null }) | null;
    const v = pane?.currentView();
    if (!v) return null;
    const t = v.target;
    return { theta: round(v.theta), phi: round(v.phi), radius: round(v.radius), ...(t ? { target: { x: round(t.x), y: round(t.y), z: round(t.z) } } : {}) };
  }

  /** This floor opens with the camera of the editor's 3D pane as it stands right now (#182). */
  rememberFloorView(this: Fp3dEditor): void {
    const v = this.paneView();
    if (!v) {
      void this.tell(this.t("floor_start_view_need_pane"));
      return;
    }
    this.updateFloor({ start_view: v });
  }

  /** Tapping this room in 3D flies to the camera of the editor's 3D pane as it stands right now (#282). */
  rememberRoomView(this: Fp3dEditor): void {
    const v = this.paneView();
    if (!v) {
      void this.tell(this.t("room_start_view_need_pane"));
      return;
    }
    this.updateRoom({ start_view: v });
  }

  setSettings(this: Fp3dEditor, patch: Partial<Building["settings"]>): void {
    const next = structuredClone(this._doc);
    Object.assign(next.settings, patch);
    this.setDoc(next);
  }
}
