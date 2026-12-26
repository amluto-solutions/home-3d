// The plan while it moves (#828): two fingers, a pan and the wheel move the picture that is drawn already, by a transform
// the compositor does alone. The plan is drawn anew when the hand rests or lets go, or on the way when the picture shows
// its edge or has grown too coarse, and then only as often as this device can bear. Drawing a large plan on every move
// of two fingers took a phone about a second each time: the moves piled up and the app stopped answering.

import type { Building } from "../../model.ts";
import { touchOnly } from "../../editor-hint.ts";
import type { Fp3dEditor } from "../editor.ts";
import { heldView } from "./lazy.ts";
import type { PlanNote, TouchHow } from "./touch.ts";

/** At most this much of the plan is drawn beyond each edge of the screen (a part of its size), so a pan shows no edge. */
const DRAW_MARGIN = 1 / 3;
/** What the picture of the plan may take in memory (bytes, 4 for a dot): a large fine screen gets a smaller margin. */
export const PICTURE_BYTES = 48e6;

/** The margin drawn round a plan of this size (px) on a screen of `dpr` dots a px, so that its picture keeps to PICTURE_BYTES. */
export function drawMargin(size: { w: number; h: number }, dpr = globalThis.devicePixelRatio || 1): number {
  const screen = size.w * size.h * dpr * dpr * 4;
  return screen > 0 ? Math.max(0.05, Math.min(DRAW_MARGIN, (Math.sqrt(PICTURE_BYTES / screen) - 1) / 2)) : DRAW_MARGIN;
}
/** The hand rests this long before the plan is drawn anew (ms). */
const REST_MS = 180;
/** On the way the plan is drawn anew at most this often (ms), and never for more than a fifth of the time. */
const REDRAW_MS = 300;
const REDRAW_SHARE = 5;
/**
 * Where a drawing takes longer than this (ms) the hand would feel it: there the picture stays coarse until the hand rests,
 * and is drawn on the way only when a quarter of the screen is empty, after a second at the earliest.
 */
const SLOW_MS = 100;
const SLOW_GAP = 0.25;
const SLOW_REDRAW_MS = 1000;
/** The picture is drawn anew on the way once it is stretched or shrunk by more than this. */
const COARSE = 2.2;
const FINE = 0.45;

/** A chosen thing stays this far (px) inside the plan when the window gets another size. */
const EDGE_PX = 60;

export const MIN_SCALE = 8;
/** Nearer than this (px for a metre) one basket fills the screen (#834). */
export const MAX_SCALE = 300;

/** The keys of an update that only moves the plan's view: the side panel and what it reads stay as they are. */
export function movesViewOnly(changed: ReadonlyMap<PropertyKey, unknown>): boolean {
  return changed.size === 1 && changed.has("_view");
}

/**
 * Whether the drawn picture leaves more than a part `most` of the screen's width or height empty on one side, after a move
 * by `s` and a zoom by `k` about the corner.
 */
export function showsEdge(size: { w: number; h: number }, s: readonly [number, number], k: number, most = 0): boolean {
  const m = drawMargin(size);
  const gap = (len: number, at: number) => at - len * m * k > len * most || at + len * (1 + m) * k < len * (1 - most);
  return gap(size.w, s[0]) || gap(size.h, s[1]);
}

/** What the editor keeps of a move of the plan that is on its way, and of the finger that may start one. */
export class LiveMove {
  /** The zoom of the drawn picture so far (its shift is `panShift`), and when the move goes into the view. */
  zoom = 1;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** The plan is marked as moving: a layer of its own, the toolbar over it away. */
  on = false;
  /** Where the plan's box stood on the page when the move began. */
  box: [number, number] | null = null;
  /** When the plan was last drawn for a move, and how long that took here (ms). */
  drawnAt = 0;
  drawMs = Infinity;
  /** This update only moves the view, and what the side panel was last drawn for (sideFreeze). */
  viewOnly = false;
  sideKey: object | null = null;
  /** A state changed meanwhile: drawn with the end of the move, the side panel too. */
  news = false;
  /** The window's size when the plan's was last measured (keepMiddle). */
  windowSize: readonly [number, number] | null = null;
  /** The first finger on the plan until it is clear what it is for (touch.ts), and what was chosen before its press. */
  held: { e: PointerEvent; timer: ReturnType<typeof setTimeout> | undefined } | null = null;
  before: { doc: Building; picked: Partial<Fp3dEditor> } | null = null;
  /** How the finger that presses now does it (a mouse: null), and the thing a resting one has lifted. */
  how: TouchHow | null = null;
  lifted: { at: [number, number]; target: Element } | null = null;
  /** The plan with what a finger holds where it is now: drawn alone over the plan (held-view.ts), set when it lets go. */
  next: Building | null = null;
  /** The wheel events come from a touchpad (pointer.ts, onWheel). */
  pad = false;
  /** The last press was a finger's: marks too small for one are left out. */
  finger = touchOnly();
  /** The last change, said in a line on the plan while the plan is still this one. */
  note: (PlanNote & { doc: Building }) | null = null;
  noteTimer: ReturnType<typeof setTimeout> | undefined;
  /** Where and when an item was last clicked: a click there again goes on to the one below it. */
  spot: { at: [number, number]; t: number; ids: string[] } | null = null;
}

/** The things a finger moves over the plan as it stands; anything else is drawn with the plan. */
const HELD: ReadonlySet<string> = new Set(["furniture", "furnset", "resize", "rotate", "device", "edge"]);
/** What a finger holds and hides stands this far (px) above it once it has moved some way; a larger thing stays under it. */
const ABOVE_PX = 56;
const HIDDEN_PX = 90;

/** LiveViewPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class LiveViewPart {
  /** Whether a new state is drawn now: not one the drawing does not show, and none while the plan moves under the hand. */
  newsToDraw(this: Fp3dEditor, matters: boolean): boolean {
    if (matters && this.panShift) this.live.news = true;
    return matters && !this.panShift;
  }

  /** An update begins: whether it only moves the view. The side panel is not drawn again then, what it read last counts on. */
  movesOnly(this: Fp3dEditor, changed: ReadonlyMap<PropertyKey, unknown>): boolean {
    this.live.viewOnly = movesViewOnly(changed) && !this.live.news;
    this.live.news = false;
    return this.live.viewOnly;
  }

  /** The plan's box has this size now. False: it had it already. */
  sizePlan(this: Fp3dEditor, size: { w: number; h: number }): boolean {
    const was = this._size;
    if (size.w === was.w && size.h === was.h) return false;
    this.commitPan();
    this._size = size;
    // the picture ends at the margin (styles/plan.ts): far in, a large room or lawn would make it as large as itself
    this.style?.setProperty?.("--fp3d-margin", `${-100 * drawMargin(size)}%`);
    this.keepMiddle(was);
    return true;
  }

  /**
   * The editor closes, or its page goes out of sight (`away`): what the finger held goes back, no timer goes on, and the
   * plan's picture is given up until the page shows again (styles/plan.ts).
   */
  restPlan(this: Fp3dEditor, away: boolean): void {
    this.toggleAttribute?.("data-away", away);
    if (!away) return;
    this.dropTouch();
    this.dropHeld();
    this.commitPan();
    clearTimeout(this.live.noteTimer);
    this.live.note = null;
  }

  /** Moves the drawn plan by (dx, dy) px at once; the view takes it when the hand rests (#387). */
  panLive(this: Fp3dEditor, dx: number, dy: number): void {
    const s = this.liveStart();
    s[0] += dx;
    s[1] += dy;
    this.liveShow();
  }

  /** Zooms the drawn plan about a point of the screen at once (two fingers, the wheel). */
  zoomLive(this: Fp3dEditor, factor: number, sx: number, sy: number): void {
    const s = this.liveStart();
    const { scale } = this._view;
    const k = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale * this.live.zoom * factor)) / scale;
    const by = k / this.live.zoom;
    s[0] = sx - (sx - s[0]) * by;
    s[1] = sy - (sy - s[1]) * by;
    this.live.zoom = k;
    this.liveShow();
  }

  liveStart(this: Fp3dEditor): [number, number] {
    if (this.panShift) return this.panShift;
    const el = this.renderRoot.querySelector<SVGSVGElement>("svg.fp3d-plan");
    // where the plan's box stands, read once: reading it on every move would lay the page out again each time
    const box = el?.getBoundingClientRect();
    this.live.box = box ? [box.left, box.top] : null;
    this.live.zoom = 1;
    this.live.on = true;
    el?.classList?.add("fp3d-live");
    // what floats over the plan (the item's toolbar) steps aside, without a drawing
    el?.parentElement?.classList?.add("fp3d-moving");
    return (this.panShift = [0, 0]);
  }

  liveShow(this: Fp3dEditor): void {
    const s = this.panShift!;
    const k = this.live.zoom;
    const el = this.renderRoot.querySelector<SVGSVGElement>("svg.fp3d-plan");
    if (el?.style) el.style.transform = `translate(${s[0]}px,${s[1]}px)${k === 1 ? "" : ` scale(${k})`}`;
    clearTimeout(this.live.timer);
    this.live.timer = setTimeout(() => this.commitPan(), REST_MS);
    const { drawMs, drawnAt } = this.live;
    const quick = drawMs < SLOW_MS;
    const due = quick ? k > COARSE || k < FINE || showsEdge(this._size, s, k) : showsEdge(this._size, s, k, SLOW_GAP);
    if (due && performance.now() - drawnAt > Math.max(quick ? REDRAW_MS : SLOW_REDRAW_MS, REDRAW_SHARE * drawMs)) this.commitPan(true);
  }

  /**
   * The move so far goes into the view. The transform goes at once: the plan is drawn anew with the update this starts,
   * before the next frame is painted. `going`: the hand is still at it.
   */
  commitPan(this: Fp3dEditor, going = false): void {
    clearTimeout(this.live.timer);
    if (!this.panShift && !this.live.on) return;
    const el = this.renderRoot?.querySelector<SVGSVGElement>("svg.fp3d-plan");
    if (going) this.live.timer = setTimeout(() => this.commitPan(), REST_MS);
    else if (this.live.on) {
      this.live.on = false;
      el?.classList?.remove("fp3d-live");
      el?.parentElement?.classList?.remove("fp3d-moving");
    }
    const s = this.panShift;
    if (!s) return;
    const k = this.live.zoom;
    this.panShift = null;
    this.live.zoom = 1;
    this.live.box = null;
    el?.style?.removeProperty("transform");
    const { scale, ox, oy } = this._view;
    this._view = { scale: scale * k, ox: ox * k + s[0], oy: oy * k + s[1] };
    this.timeDrawing();
  }

  /** How long a drawing takes here, from the change to the painted frame: the pace of the drawings on the way. */
  timeDrawing(this: Fp3dEditor): void {
    const from = (this.live.drawnAt = performance.now());
    if (typeof requestAnimationFrame !== "function") return;
    requestAnimationFrame(() =>
      setTimeout(() => {
        this.live.drawnAt = performance.now();
        this.live.drawMs = this.live.drawnAt - from;
      }),
    );
  }

  /**
   * The window itself has another size (a foldable opened or closed, a phone turned): the plan point in the middle stays
   * in the middle. A side panel that opens or grows leaves the plan where it is, as before.
   */
  keepMiddle(this: Fp3dEditor, was: { w: number; h: number }): void {
    const now = [window.innerWidth, window.innerHeight] as const;
    const turned = this.live.windowSize && this.live.windowSize[0] !== now[0];
    this.live.windowSize = now;
    if (!turned || !(was.w > 0) || !(this._size.w > 0) || !this.fitted || this._view === this.fittedView) return;
    const { w, h } = this._size;
    let [ox, oy] = [this._view.ox + (w - was.w) / 2, this._view.oy + (h - was.h) / 2];
    // what is chosen and was in view stays in view, above the details sheet
    const p = this.selectionPoint();
    if (p) {
      const { scale } = this._view;
      const [x, y] = this.toScreen(p);
      const low = h - (this.renderRoot.querySelector<HTMLElement>(".fp3d-sheet")?.offsetHeight ?? 0);
      const into = (at: number, len: number) => Math.max(EDGE_PX, Math.min(Math.max(EDGE_PX, len - EDGE_PX), at));
      if (x >= 0 && y >= 0 && x <= was.w && y <= was.h) [ox, oy] = [into(p[0] * scale + ox, w) - p[0] * scale, into(p[1] * scale + oy, low) - p[1] * scale];
    }
    this._view = { ...this._view, ox, oy };
  }

  /** An edit of a drag: true when only the held thing is drawn for it, the plan when it is let go (#834). */
  showHeld(this: Fp3dEditor, next: Building): boolean {
    const d = this.drag;
    const view = heldView();
    // the 3D beside the plan follows every step, as before
    if (!this.live.finger || this._split || !view || !d || !HELD.has(d.kind) || (d.kind === "furnset" && d.areas)) return false;
    const before = this.live.next;
    this.live.next = next;
    if (view.draw(this)) return true;
    this.live.next = before;
    return false;
  }

  /** After a drawing: what is held stands over the new one; let go, the plan has it. */
  heldDrawn(this: Fp3dEditor): void {
    const view = heldView();
    if (this.live.next) view?.draw(this);
    else view?.clear(this);
  }

  /** The held thing goes back: nothing of the drag stays. */
  dropHeld(this: Fp3dEditor): void {
    if (!this.live.next) return;
    this.live.next = null;
    this._guides = {};
    this.requestUpdate();
  }

  /** The place on the plan a drag means: a small thing goes to a place above the finger, the further it goes the more (#834). */
  heldAt(this: Fp3dEditor, local: [number, number]): [number, number] {
    const d = this.drag;
    if (!this.live.finger || !d || (d.kind !== "furniture" && d.kind !== "device")) return local;
    const f = d.kind === "furniture" ? this.floor?.furniture.find((m) => m.id === d.id) : null;
    if (f && Math.max(f.w, f.d) * this._view.scale > HIDDEN_PX) return local;
    const far = Math.hypot(local[0] - d.startScreen[0], local[1] - d.startScreen[1]);
    return [local[0], local[1] - ABOVE_PX * Math.max(0, Math.min(1, (far - 12) / 68))];
  }

  /** The part of the plan that is drawn, in px of the screen: the screen and a margin round it. */
  drawnBox(this: Fp3dEditor): { x0: number; y0: number; x1: number; y1: number } {
    const { w, h } = this._size;
    const m = drawMargin(this._size);
    return { x0: -w * m, y0: -h * m, x1: w * (1 + m), y1: h * (1 + m) };
  }

  /** Whether something reaching `rx` and `ry` px round a point of the screen lies in the drawn part. */
  drawsAt(this: Fp3dEditor, x: number, y: number, rx: number, ry = rx): boolean {
    const b = this.drawnBox();
    return !(this._size.w > 0) || (x + rx >= b.x0 && x - rx <= b.x1 && y + ry >= b.y0 && y - ry <= b.y1);
  }

  /** Whether a shape (its points on the screen) reaches into the drawn part; `pad`: its line, its tap band. */
  drawsShape(this: Fp3dEditor, pts: readonly (readonly [number, number])[], pad = 24): boolean {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of pts) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return x1 >= x0 && this.drawsAt((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + pad, (y1 - y0) / 2 + pad);
  }
}
