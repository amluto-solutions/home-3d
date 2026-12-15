// "3D in its own window" (#643): the editor's side of the pairing. The window shows the draft the 3D pane would show
// (`_doc3d`, so it keeps the pane's pacing), and what is tapped or dragged there goes through the pane's own handlers
// (pane3d.ts): one undo step, the same snapping, the same group moves.
// Ported from NeonPlan 3D 4.2.0 (MIT, Mastershort).

import { isFixed, type Building } from "../../model.ts";
import { hasWallColours } from "../../viewer/palette.ts";
import { mirrorUrl, newMirrorId } from "../../mirror-link.ts";
import { isFromMirror, mirrorChannel, mirrorSupported, sameView, type FromMirror, type MirrorView, type ToMirror } from "../../mirror.ts";
import type { Fp3dEditor } from "../editor.ts";

/** One pairing with a 3D window. */
export interface MirrorPair {
  ch: BroadcastChannel;
  win: Window | null;
  /** What went to the window last: the plan only goes again when it is another one. */
  sent: { doc: Building | null; view: MirrorView | null };
  /** The 3D pane beside the plan as it was before the window took over; null: nothing to give back. */
  split: boolean | null;
  bye: () => void;
  watch: ReturnType<typeof setInterval> | undefined;
}

/** How often the editor looks whether the window is still open (a window that crashed says no goodbye). */
const WATCH_MS = 1000;

/** MirrorPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class MirrorPart {
  /** Whether the button shows: not on a phone or a narrow page, which has no second screen to put a window on. */
  mirrorOffered(this: Fp3dEditor): boolean {
    return !this.narrow && !this._phone && mirrorSupported();
  }

  /** Opens a second window with the 3D view, or brings the open one to the front. */
  openMirror(this: Fp3dEditor): void {
    const open = this.mirrorPair?.win;
    if (this._mirror && open && !open.closed) {
      open.focus();
      return;
    }
    this.closeMirror();
    const id = newMirrorId();
    const ch = mirrorChannel(id);
    if (!ch) return;
    const pair: MirrorPair = { ch, win: null, sent: { doc: null, view: null }, split: null, bye: () => this.closeMirror(), watch: undefined };
    this.mirrorPair = pair;
    ch.onmessage = (e: MessageEvent) => this.onMirrorMessage(e.data);
    window.addEventListener("pagehide", pair.bye);
    // the same window name: a 3D window still open from before is used again (and paired anew)
    pair.win = window.open(mirrorUrl(location.pathname, id), "home-3d-mirror", "popup,width=1280,height=820");
    if (!pair.win) {
      this.closeMirror();
      void this.tell(this.t("mirror_blocked"));
    }
  }

  /** The pairing ends: the window keeps its last picture, the 3D pane beside the plan comes back as it was. */
  closeMirror(this: Fp3dEditor): void {
    const pair = this.mirrorPair;
    if (!pair) return;
    this.mirrorLeft();
    this.mirrorPair = null;
    window.removeEventListener("pagehide", pair.bye);
    try {
      pair.ch.postMessage({ type: "bye" } satisfies ToMirror);
    } catch {
      // closed already
    }
    pair.ch.close();
  }

  /** The window is gone: the 3D pane comes back. The channel stays, a window that was only reloaded says hello again. */
  mirrorLeft(this: Fp3dEditor): void {
    const pair = this.mirrorPair;
    if (!pair || !this._mirror) return;
    clearInterval(pair.watch);
    this._mirror = false;
    // switched by hand meanwhile (`split` is null then): it stays as chosen; a roof or energy tool needs the house in 3D
    if (pair.split !== null) this._split = pair.split || (this.houseTool && !this.narrow && !this._phone);
    pair.split = null;
  }

  onMirrorMessage(this: Fp3dEditor, m: unknown): void {
    const pair = this.mirrorPair;
    if (!pair || !isFromMirror(m)) return;
    switch (m.type) {
      case "hello":
        pair.sent = { doc: null, view: null };
        if (!this._mirror) {
          // the plan gets the whole width; the 3D view is over there now
          pair.split = this._split;
          this._split = false;
          this._mirror = true;
          pair.watch = setInterval(() => pair.win?.closed && this.mirrorLeft(), WATCH_MS);
        }
        this.requestUpdate();
        return;
      case "bye":
        this.mirrorLeft();
        return;
      case "select":
        if (m.kind === "furniture") this.onFurnitureSelected3d({ detail: { id: m.id } });
        else this.onDeviceSelected3d({ detail: { id: m.id } });
        return;
      case "floor":
        this.onFloorTap3d({ detail: { floorId: m.floorId } });
        return;
      case "room":
        this.onRoomTap3d({ detail: { floorId: m.floorId, roomId: m.roomId } });
        return;
      case "walls":
        this.setWall3d(m.mode);
        return;
      case "move":
        this.moveFromMirror(m);
    }
  }

  /** An item or device dropped in the window. The window may be a moment behind: rights and locks are checked here. */
  moveFromMirror(this: Fp3dEditor, m: Extract<FromMirror, { type: "move" }>): void {
    const locked = this._doc.floors.some((fl) => isFixed(this.fixItem(fl, m.kind, m.id), false, this._doc.settings));
    const before = this._doc;
    if (this.isEditor && !locked) {
      const e = { detail: { id: m.id, x: m.x, z: m.z, free: m.free } };
      if (m.kind === "furniture") this.onFurnitureMoved3d(e);
      else this.onDeviceMoved3d(e);
    }
    if (this._doc !== before || !this.mirrorPair) return;
    // refused: the window gets the plan again, so what was dragged there goes back to its place
    this.mirrorPair.sent.doc = null;
    this.requestUpdate();
  }

  /** The editor's 3D view as the window should show it. */
  mirrorView(this: Fp3dEditor): MirrorView {
    return {
      home: this.home ?? null,
      floorId: this._floorId,
      tool: this._tool,
      wallMode: this._wall3d === "cut" ? "cut" : "auto",
      theme: hasWallColours(this._doc3d) ? "cozy" : "neon",
      names: this._names3d,
      furnish: this.isEditor,
      furniture: this._furnitureId,
      set: this._furnitureId ? [...this.selection()] : [],
      device: this._deviceId,
      packs: this.packLists,
    };
  }

  /** After each render: whatever changed goes to the window (the plan only when it is another one). */
  syncMirror(this: Fp3dEditor): void {
    const pair = this.mirrorPair;
    if (!pair || !this._mirror || !this._doc3d) return;
    const view = this.mirrorView();
    const doc = this._doc3d;
    const newDoc = doc !== pair.sent.doc;
    if (!newDoc && sameView(pair.sent.view, view)) return;
    try {
      pair.ch.postMessage((newDoc ? { type: "state", view, building: doc } : { type: "state", view }) satisfies ToMirror);
      pair.sent = { doc, view };
    } catch (err) {
      // the plan could not be copied (should not happen): the window keeps what it had
      console.error("Home 3D: the 3D window did not get the plan", err);
    }
  }
}
