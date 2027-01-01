// A finger on the plan (#834): one finger moves the plan, two zoom it, a tap chooses, and only the chosen thing can be
// changed. What a finger means is decided when it moves, rests or lifts, never when it lands; a second finger takes back
// all the first one did. A mouse does not come here: it presses, drags and chooses at once (pointer.ts).

import type { I18nKey } from "../../i18n.ts";
import { touchOnly, touchWording } from "../../editor-hint.ts";
import { furnitureName } from "../../furniture-names.ts";
import { distToSegment, EDIT_DRAGS } from "./helpers.ts";
import { loadHeldView } from "./lazy.ts";
import { pointOf } from "./points.ts";
import { roofTap, roofTapNote } from "./attic.ts";
import type { Fp3dEditor } from "../editor.ts";

/** A finger that moves this far (px) is no tap. */
export const TAP_PX = 8;
/** A finger that rests this long (ms) lifts what is under it; a drawing tool starts earlier. */
export const LIFT_MS = 400;
const DRAW_MS = 120;
/** How near (px) to a wall of the chosen room a pull is a pull at that wall. */
export const wallReach = (pointerType: string): number => (pointerType === "touch" ? 22 : 8);
/** How long (ms) a line about a change stands on the plan. */
const NOTE_MS = 5000;
/** As far as the line at the top left goes over the 3D house (px from its corner; styles/phone.ts). */
const NOTE_BOX = [190, 190] as const;

/** What a finger did when it pressed: a tap, a pull at the chosen thing, or a rest that lifts a thing. */
export type TouchHow = "tap" | "pull" | "lift";

/** The marks of the chosen thing that are there to be pulled. */
const HANDLES = ["resize", "rotate", "vertex", "mid", "wall-end", "out-box", "out-vertex", "out-mid", "roof-vertex", "roof-mid", "roof-corner", "holo-pt", "cable-pt", "solar-turn", "pipe-pt", "pool-node"].map((x) => `[data-${x}]`).join(", ");
/** The tools in which a finger draws from where it lands. */
const DRAWS: ReadonlySet<string> = new Set(["rect", "wall", "hole", "outdoor", "polygon", "measure", "roof", "pool"]);

/** What is chosen in the plan now, to put back when a finger turns out to be the start of a zoom. */
const pickedNow = (ed: Fp3dEditor) => ({
  _roomId: ed._roomId,
  _furnitureId: ed._furnitureId,
  _openingId: ed._openingId,
  _deviceId: ed._deviceId,
  _outdoorId: ed._outdoorId,
  _wallId: ed._wallId,
  _petId: ed._petId,
  _multi: ed._multi,
  _multiMode: ed._multiMode,
  _multiOut: ed._multiOut,
  _single: ed._single,
  _vertex: ed._vertex,
  _point: ed._point,
  _sideOpen: ed._sideOpen,
  _sheet: ed._sheet,
});

/** A line on the plan with what can be done about it: a change with its Undo, a lock with Unlock. */
export interface PlanNote {
  text: string;
  acts: [label: string, run: () => void][];
}

/** TouchPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class TouchPart {
  /** A finger lands. True: it waits until it is clear what it is for. */
  touchDown(this: Fp3dEditor, e: PointerEvent): boolean {
    this.live.finger = true;
    void loadHeldView().catch(() => undefined);
    const first = this.live.held;
    if (first) {
      if (first.e.pointerId === e.pointerId) return false;
      // the second finger of a zoom: the first one never pressed
      this.dropTouch();
      this.pointers.set(first.e.pointerId, this.localPoint(first.e));
      this.pointerDown(e);
      return true;
    }
    if (this.pointers.size) return false;
    const svgEl = e.currentTarget as SVGSVGElement;
    svgEl.setPointerCapture(e.pointerId);
    // an event forgets what it was for once it has been handed out: what a press reads is kept
    const { clientX, clientY, pointerId, pointerType, button, detail, altKey, shiftKey, ctrlKey, metaKey, target } = e;
    const kept = { clientX, clientY, pointerId, pointerType, button, detail, altKey, shiftKey, ctrlKey, metaKey, target, currentTarget: svgEl } as unknown as PointerEvent;
    const lifts = this.isEditor && !this.touchPicks() && (this._tool === "select" || this._tool === "furniture" || !!pointOf(target as Element, this._roomId));
    const timer = lifts ? setTimeout(() => this.liftTouch(), LIFT_MS) : DRAWS.has(this._tool) && !this.touchPicks() ? setTimeout(() => this.touchPulls() && this.pressTouch("pull"), DRAW_MS) : undefined;
    this.live.held = { e: kept, timer };
    return true;
  }

  /** The next tap sets a place that something asked for: a finger that moves only moves the plan. */
  touchPicks(this: Fp3dEditor): boolean {
    return !!(this._placing || roofTap(this) || this._wallPick || this._kerbPick || this._vacPick || this._petPick || (this._tool === "pool" && (this._pipeMode || this._jointPlace)) || this._bgLevel || this._bgMap || (this._bgQuad && this._bgQuad.length < 4) || (this._bgRuler && this._bgRuler.length < 2));
  }

  dropTouch(this: Fp3dEditor): void {
    clearTimeout(this.live.held?.timer);
    this.live.held = null;
  }

  /** The finger presses now what it landed on. */
  pressTouch(this: Fp3dEditor, how: TouchHow): void {
    const held = this.live.held;
    if (!held) return;
    this.dropTouch();
    this.live.before = { doc: this._doc, picked: pickedNow(this) };
    this.live.how = how;
    try {
      this.pressDown(held.e);
    } finally {
      this.live.how = null;
    }
  }

  /** A finger moves. True: too little to say what it is for. */
  touchMoves(this: Fp3dEditor, e: PointerEvent): boolean {
    const held = this.live.held?.e;
    if (!held || held.pointerId !== e.pointerId) return false;
    if (Math.hypot(e.clientX - held.clientX, e.clientY - held.clientY) <= TAP_PX) return true;
    if (this.touchPulls()) this.pressTouch("pull");
    else {
      this.dropTouch();
      this.commitPan();
      if (this._ctx) this._ctx = null;
      this.fixedPan = false;
      this.live.before = null;
      const last = this.localPoint(held);
      this.pointers.set(e.pointerId, last);
      this.drag = { kind: "pan", last };
    }
    return false;
  }

  /** The finger rested: what is under it is lifted, to be moved at once or (let go) to show what can be done with it. */
  liftTouch(this: Fp3dEditor): void {
    const held = this.live.held?.e;
    if (!held) return;
    const at = this.localPoint(held);
    const target = held.target as Element;
    this.pressTouch("lift");
    const d = this.drag;
    if (d?.kind === "device") this.selectItem("device", d.entityId);
    if (d && (EDIT_DRAGS.has(d.kind) || d.kind === "marquee")) {
      this.live.lifted = { at, target };
      globalThis.navigator?.vibrate?.(15);
      this.requestUpdate();
    } else {
      this.drag = null;
      this.fixedPan = false;
      this.openContext(target, at, "touch");
    }
  }

  /** A lifted thing is let go. True: it was not moved, so its menu is open now. */
  dropLifted(this: Fp3dEditor): boolean {
    const was = this.live.lifted;
    const d = this.drag;
    this.live.lifted = null;
    if (!was || !d || !("moved" in d) || d.moved || d.kind === "pet") return false;
    this.drag = null;
    if (pointOf(was.target, this._roomId)) this.openContext(was.target, was.at, "touch");
    else {
      const it = this.selectedFix;
      if (it && !this._multi.length) this._ctx = { x: was.at[0], y: was.at[1], ...it };
    }
    this.requestUpdate();
    return true;
  }

  /** Whether a pull of the finger that waits is meant for what it landed on: the chosen thing or one of its handles, or a drawing tool. */
  touchPulls(this: Fp3dEditor): boolean {
    const e = this.live.held?.e;
    if (!e || this.touchPicks()) return false;
    if (this._find?.alone) return true;
    const el = e.target as Element;
    const local = this.localPoint(e);
    const world = this.toWorld(...local);
    const is = (name: string, id: string | null | undefined) => !!id && el.closest(`[data-${name}]`)?.getAttribute(`data-${name}`) === id;
    if (this._bgEdit && el.closest("[data-bg], [data-bg-handle], [data-bg-rotate]")) return true;
    if (el.closest(HANDLES)) return true;
    const tool = this._tool;
    if (tool === "energy") return is("solar", this._solarId) || is("cable", this._cableId) || is("energy-device", this._furnitureId) || is("furniture", this._furnitureId);
    if (tool === "roof") return is("roof", this._roofId) || is("roofwin", this._roofWinId) || !el.closest("[data-roof], [data-roofwin]");
    // a pool is large and drawn already: the finger moves the plan over it
    if (tool === "pool") return this.floor?.outdoor.find((a) => a.id === this.outdoorAt(world))?.type !== "pool";
    if (DRAWS.has(tool)) return true;
    if (is("opening", this._openingId)) return true;
    if (tool === "opening") return false;
    if (is("device", this._deviceId) || is("pet", this._petId) || is("free-wall", this._wallId) || this.labelGripAt(local)) return true;
    const chosen = this.selection();
    return this.itemHits(el, world, "touch").some((id) => chosen.includes(id)) || !!this.roomWallAt(local, "touch");
  }

  /** The wall (its index) of the room chosen alone at a screen point; null: none near enough. */
  roomWallAt(this: Fp3dEditor, local: [number, number], pointerType: string): { index: number } | null {
    if (!this.roomAlone()) return null;
    const pts = (this.room?.points ?? []).map((p) => this.toScreen(p));
    let best: { index: number; d: number } | null = null;
    pts.forEach((p, i) => {
      const d = distToSegment(local, p, pts[(i + 1) % pts.length]);
      if (d <= wallReach(pointerType) && (!best || d < best.d)) best = { index: i, d };
    });
    return best;
  }

  /** Whether a room is all that is chosen. */
  roomAlone(this: Fp3dEditor): boolean {
    return !!this._roomId && !this._furnitureId && !this._openingId && !this._deviceId && !this._outdoorId && !this._wallId && !this._multi.length;
  }

  /** Says a change in a line on the plan for a moment, with its way back: a finger has no Ctrl+Z and hides what it did. */
  sayChange(this: Fp3dEditor, key: I18nKey, more: PlanNote["acts"] = [[this.t("undo"), () => this.undo()]], params?: Record<string, string | number>): void {
    clearTimeout(this.live.noteTimer);
    this.live.note = { text: this.t(key, params), acts: more, doc: this._doc };
    this.live.noteTimer = setTimeout(() => {
      this.live.note = null;
      this.requestUpdate();
    }, NOTE_MS);
    this.requestUpdate();
  }

  /** On a phone the line stands low while what is chosen lies in the upper half, or under the line's place at the top left: the next tap there is meant for the item (its sheet up: there is no room below). */
  noteLow(this: Fp3dEditor): boolean {
    if (!this._phone || (this._sheet !== "peek" && this._sheet !== "closed")) return false;
    const id = this.sheetSelection();
    const at = this.floor?.furniture.find((f) => f.id === id) ?? this.floor?.placements.find((p) => p.entity_id === id);
    if (!at) return false;
    const house = this.planHidden() ? this.house3d : null;
    const y = house ? house.screen([at.x, ("mount_y" in at && at.mount_y) || 0, at.z])?.y : this.toScreen([at.x, at.z])[1];
    if (y !== undefined && y < (house ? house.viewer.size.h : this._size.h) / 2) return true;
    const box = house && "w" in at ? house.boxOf(this.floor!, at) : null;
    return !!box && box.x0 < NOTE_BOX[0] && box.y0 < NOTE_BOX[1];
  }

  /** The line on the plan now: what is locked, what waits for a tap, how many are chosen, or the last change; null: none. */
  planNote(this: Fp3dEditor): PlanNote | null {
    if (!this.isEditor) return null;
    const it = this.selectedFix;
    if (this._fixedHint && it && (this._tool === "select" || this._tool === "furniture" || this._tool === "opening")) {
      const items = it.kind === "furniture" ? this.selection().filter((id) => this.isFixedItem("furniture", id)) : it.kind === "device" ? [it.id] : null;
      const unlock = () => {
        if (!items) this.toggleLockPlan();
        else for (const id of items) this.toggleFixed(it.kind, id);
      };
      return { text: this.t(items ? "note_item_locked" : "note_plan_locked"), acts: [[this.t("cable_unlock"), unlock]] };
    }
    if (this._placing && (this._phone || touchOnly()))
      return { text: touchWording(true, this.shownView() !== "plan" ? "hint_place_house" : "hint_place", (k, p) => this.t(k, p), { name: furnitureName(this.hass, this._placing.type) }), acts: [[this.t("cancel"), () => this.cancelPlacing()]] };
    // on a phone the toolbar with its "Select several" and its cross is not there
    if (this._multiMode && this._phone) {
      const n = this._furnitureId || this._multiOut.length ? this.selection().length + this._multiOut.length : 0;
      return { text: n > 1 ? this.t("multi_title", { n }) : `${this.t("tool_multi")}${n ? " (1)" : ""}`, acts: [[this.t("close"), () => this.toggleMultiMode()]] };
    }
    const tap = roofTapNote(this);
    if (tap) return tap;
    const note = this.live.note;
    if (note?.doc === this._doc) return note;
    // several things under the finger: which one is chosen, and the way to the next
    const here = this.live.finger && this._tool === "select" && !this._multi.length && this._furnitureId ? (this.live.spot?.ids ?? []) : [];
    const i = here.indexOf(this._furnitureId ?? "");
    if (i < 0 || here.length < 2) return null;
    return { text: this.t("note_here", { i: i + 1, n: here.length }), acts: [[this.t("next"), () => this.selectItem("furniture", here[(i + 1) % here.length])]] };
  }
}
