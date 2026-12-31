// HTML held at a point of the 3D house (#907): a room's name, a size, a bar of buttons. The layer lies over the picture
// inside the editor, so the editor's own classes style it; `css` of a tool (types.ts) adds what is new. Those with a
// `rank` share the picture: lay-out.ts gives each its place.

import { labelAt } from "../../viewer/label-box.ts";
import type { House } from "./house.ts";
import { layOut, meet, offMarks, type Ask, type Box, type Side, type Spot } from "./lay-out.ts";
import type { P3 } from "./marks.ts";

export interface Label {
  /** Metres: x and z of the plan, y above the floor. */
  at: readonly [number, number, number];
  /** Where it sits at its point: over it (default), under it or on it. */
  side?: Side;
  /** Px between the point and the label (over, under). */
  gap?: number;
  /** Takes taps (a bar); a name lets them through to the house. */
  live?: boolean;
  /** Stays whole inside the picture instead of leaving it with its point. */
  keep?: boolean;
  /** It keeps off the other labels with a rank and off the fixed buttons; the lowest has the first right (0: the knob). */
  rank?: number;
}

/** A room's name this near (px) to what is in hand fades. */
const NAME = { x: 44, y: 24 };
/** A name keeps so far from the picture's edge (px). */
const EDGE = 4;
/** The fixed buttons are looked for again this often at most (ms). */
const LOOK_MS = 250;

/** Where a box of `w` x `h` goes for a point on a picture of `W` x `H`; null: out of the picture. Pure. */
export function placeBox(p: { x: number; y: number }, box: { w: number; h: number }, pic: { w: number; h: number }, label: Pick<Label, "side" | "gap" | "keep">): { x: number; y: number } | null {
  const gap = label.gap ?? 8;
  const side = label.side ?? "over";
  if (!label.keep && (p.x < -20 || p.y < -20 || p.x > pic.w + 20 || p.y > pic.h + 20)) return null;
  let x = p.x - box.w / 2;
  let y = side === "on" || side === "right" ? p.y - box.h / 2 : side === "under" ? p.y + gap : p.y - gap - box.h;
  if (label.keep) {
    if (side === "over" && y < 8) y = p.y + gap;
    x = Math.min(Math.max(8, x), Math.max(8, pic.w - box.w - 8));
    y = Math.min(Math.max(8, y), Math.max(8, pic.h - box.h - 8));
  }
  return { x: Math.round(x), y: Math.round(y) };
}

export class Labels {
  private readonly shown = new Map<string, { el: HTMLElement; label: Label; size: { w: number; h: number } | null; last?: Spot | null }>();
  private readonly h: House;
  /** The corners of what is in hand: the labels keep off it, and the names of rooms near it fade. */
  about: readonly P3[] | null = null;
  /** The fixed buttons over the picture (px in the layer). */
  taken: readonly Box[] = [];
  private looked = -Infinity;
  private again: ReturnType<typeof setTimeout> | undefined;
  private faded = new Map<HTMLElement, string>();
  /** The icons of devices over the picture, those that show their icon alone, and the names that stand aside. */
  private pins: HTMLElement[] = [];
  private bare = new Set<HTMLElement>();
  private aside = new Map<HTMLElement, string>();
  /** Icons that lie under a fixed button: gone until they come out. */
  private under = new Set<HTMLElement>();
  private nameSizes = new WeakMap<HTMLElement, { text: string; w: number; h: number }>();

  constructor(h: House) {
    this.h = h;
  }

  /**
   * The element of label `key`, at its place from the next frame on: put your content into it (Lit's render, or text).
   * Call it again after its content changed. Null takes it away.
   */
  set(key: string, label: Label): HTMLElement;
  set(key: string, label: null): null;
  set(key: string, label: Label | null): HTMLElement | null {
    let s = this.shown.get(key);
    if (!label) {
      s?.el.remove();
      this.shown.delete(key);
      return null;
    }
    if (!s) {
      const el = document.createElement("div");
      el.className = "fp3d-house-label";
      el.dataset.label = key;
      el.style.visibility = "hidden";
      this.h.layer.append(el);
      s = { el, label, size: null };
      this.shown.set(key, s);
    }
    s.label = label;
    s.size = null;
    s.el.toggleAttribute("data-live", !!label.live);
    this.h.viewer.invalidate();
    return s.el;
  }

  /** A short text in a chip. */
  text(key: string, label: Label | null, text = ""): void {
    if (!label) return void this.set(key, null);
    const had = this.shown.get(key);
    const el = this.set(key, label);
    el.classList.add("fp3d-house-chip");
    if (had && el.textContent === text) return;
    el.textContent = text;
  }

  clear(prefix = ""): void {
    for (const key of [...this.shown.keys()]) if (key.startsWith(prefix)) this.set(key, null);
  }

  /** The editor was drawn: a sheet may have come, a button gone. It is looked at now and once it has slid in. */
  look(): void {
    if (typeof requestAnimationFrame !== "function") return;
    this.looked = -Infinity;
    clearTimeout(this.again);
    this.again = setTimeout(() => {
      this.looked = -Infinity;
      if (this.shown.size) this.h.viewer.invalidate();
    }, 350);
  }

  /** The fixed buttons as they stand now. */
  fixed(): readonly Box[] {
    this.looked = -Infinity;
    this.measure({ w: this.h.layer.clientWidth, h: this.h.layer.clientHeight });
    return this.taken;
  }

  /** What stands fixed over the picture: the view's own buttons, the wall switch, "Colours", a hint, a phone's sheet. */
  private measure(pic: { w: number; h: number }): void {
    const now = performance.now();
    if (now - this.looked < LOOK_MS) return;
    this.looked = now;
    const { layer, viewer, ed } = this.h;
    const at = layer.getBoundingClientRect();
    const all = new Set<Element>([...layer.children, ...viewer.host.children, ...ed.renderRoot.querySelectorAll(".fp3d-toolbar > *, .fp3d-toolbar .fp3d-menu")]);
    // what lies beside the picture in the editor, and beside that: some of it reaches over it
    const own = new Set<Element>();
    for (let el: Element | null = layer; el; el = el.parentElement) {
      own.add(el);
      for (const o of el.parentElement?.children ?? []) if (!o.classList.contains("fp3d-toolbar")) all.add(o);
    }
    const out: Box[] = [];
    for (const el of all) {
      if (own.has(el) || el.classList.contains("fp3d-house-label") || el.classList.contains("fp3d-pivot")) continue;
      const r = el.getBoundingClientRect();
      const [x, y] = [Math.max(0, r.left - at.left), Math.max(0, r.top - at.top)];
      const [w, h] = [Math.min(pic.w, r.right - at.left) - x, Math.min(pic.h, r.bottom - at.top) - y];
      // (what covers the picture is a layer of it)
      if (w < 4 || h < 4 || (w > pic.w * 0.95 && h > pic.h * 0.95)) continue;
      const css = getComputedStyle(el);
      if (css.visibility !== "hidden" && css.opacity !== "0") out.push({ x, y, w, h });
    }
    this.taken = out;
    this.pins = [...viewer.host.querySelectorAll<HTMLElement>(".fp3d-dev")];
  }

  /** After a frame: each at its point, seen from where the picture was drawn. */
  drawn(): void {
    const pic = { w: this.h.layer.clientWidth, h: this.h.layer.clientHeight };
    // measured first, moved after: no layout in between
    this.measure(pic);
    if (!this.shown.size) return this.fade([]);
    const off = this.h.offset();
    const all = [...this.shown.values()];
    for (const s of all) s.size ??= { w: s.el.offsetWidth, h: s.el.offsetHeight };
    const point = (at: P3): Spot | null => {
      const p = this.h.screen(at);
      return p && { x: p.x + off.x, y: p.y + off.y };
    };
    const put = (el: HTMLElement, at: Spot | null) => {
      el.style.visibility = at ? "" : "hidden";
      if (at) el.style.transform = `translate(${at.x}px, ${at.y}px)`;
    };
    const about = this.about && boxRound(this.about.map(point));
    const ranked: { s: (typeof all)[number]; ask: Ask }[] = [];
    for (const s of all) {
      const { label, size } = s;
      const p = point(label.at);
      const gone = !p || (!label.keep && !placeBox(p, size!, pic, label));
      if (label.rank === undefined || gone) put(s.el, p && placeBox(p, size!, pic, label));
      else ranked.push({ s, ask: { p, ...size!, side: label.side ?? "over", gap: label.gap ?? 8, fixed: label.rank === 0, last: s.last } });
    }
    ranked.sort((a, b) => a.s.label.rank! - b.s.label.rank!);
    const spots = layOut(ranked.map((r) => r.ask), this.taken, about, pic);
    ranked.forEach(({ s, ask }, i) => {
      s.last = { x: spots[i].x - ask.p.x, y: spots[i].y - ask.p.y };
      put(s.el, spots[i]);
    });
    this.fade(about ? [about, ...ranked.map(({ ask }, i) => ({ ...spots[i], w: ask.w, h: ask.h }))] : []);
  }

  /** The names of rooms near what is in hand step back, and let a press through; one under a fixed button goes. */
  private fade(near: readonly Box[]): void {
    const now = new Map<HTMLElement, string>();
    const names: { pin: HTMLElement; own: Box; dx: number }[] = [];
    const { w: wide, h: high } = this.h.viewer.size;
    for (const { pin, cx, cz } of this.h.floorDrawn?.roomPins ?? []) {
      const p = pin.hidden ? null : this.h.screen([cx, 0.05, cz]);
      if (!p) continue;
      const { w, h } = this.nameSize(pin);
      const { x, dx } = whole(p.x, w, wide);
      const own = { x, y: p.y - h / 2, w, h };
      names.push({ pin, own, dx });
      if (p.x < 0 || p.y < 0 || p.x > wide || p.y > high || this.taken.some((b) => meet(own, b))) now.set(pin, "0");
      else if (near.some((b) => p.x > b.x - NAME.x && p.x < b.x + b.w + NAME.x && p.y > b.y - NAME.y && p.y < b.y + b.h + NAME.y)) now.set(pin, "0.15");
    }
    for (const el of this.faded.keys()) if (!now.has(el)) el.style.opacity = el.style.pointerEvents = "";
    for (const [el, to] of now) if (this.faded.get(el) !== to) [el.style.opacity, el.style.pointerEvents] = [to, "none"];
    this.faded = now;
    this.part(names, now);
  }

  /** Nothing lies on a device (#917): one whose words lie on another, or over the edge, shows its icon alone, one under a fixed button goes; a name goes a little up or down, and stays whole at the edge. */
  private part(names: readonly { pin: HTMLElement; own: Box; dx: number }[], faded: ReadonlyMap<HTMLElement, string>): void {
    const width = this.h.viewer.size.w;
    const all = this.pins.flatMap((el) => {
      const at = el.hidden ? null : labelAt(el);
      if (!at) return [];
      const { w, h } = this.nameSize(el);
      return [{ el, box: { x: at.x - w / 2, y: at.y - h / 2, w, h } }];
    });
    const marks = all.map(({ el, box }) => {
      const wide = box.w > box.h * 1.4;
      const bare = wide && (box.x < 0 || box.x + box.w > width || all.some((o) => o.el !== el && meet(o.box, box)));
      if (bare !== this.bare.has(el)) this.strip(el, bare);
      return bare ? { ...box, x: box.x + (box.w - box.h) / 2, w: box.h } : box;
    });
    const under = new Set(all.filter((_, i) => this.taken.some((b) => meet(marks[i], b))).map((d) => d.el));
    for (const el of this.under) if (!under.has(el)) el.style.visibility = "";
    for (const el of under) if (!this.under.has(el)) el.style.visibility = "hidden";
    this.under = under;
    const boxes = names.map((n) => n.own);
    const seen = marks.filter((_, i) => !under.has(all[i].el));
    const now = new Map<HTMLElement, string>();
    names.forEach(({ pin, own, dx }, i) => {
      if (faded.get(pin) === "0") return;
      const dy = offMarks(own, [...seen, ...boxes.filter((_, k) => k !== i)], Number(this.aside.get(pin)?.split("px ")[1]?.slice(0, -2) ?? 0));
      if (!dy && !dx) return;
      now.set(pin, `${Math.round(dx)}px ${Math.round(dy)}px`);
      boxes[i] = { ...own, y: own.y + dy };
    });
    for (const el of this.aside.keys()) if (!now.has(el)) el.style.translate = "";
    for (const [el, to] of now) if (this.aside.get(el) !== to) el.style.translate = to;
    this.aside = now;
  }

  private strip(el: HTMLElement, bare: boolean): void {
    for (const s of el.querySelectorAll<HTMLElement>(".fp3d-dev-text, .fp3d-dev-watt")) s.style.display = bare ? "none" : "";
    if (bare) this.bare.add(el);
    else this.bare.delete(el);
  }

  /** A name's or an icon's size in the picture, measured once per text. */
  private nameSize(pin: HTMLElement): { w: number; h: number } {
    const text = pin.textContent ?? "";
    let s = this.nameSizes.get(pin);
    if (s?.text !== text || !s.w) {
      if (this.bare.has(pin)) this.strip(pin, false);
      this.nameSizes.set(pin, (s = { text, w: pin.offsetWidth, h: pin.offsetHeight }));
    }
    return s;
  }
}

/** Where a name `w` wide over the point `at` starts to stand whole in a picture `wide` px wide, and how far that moves it. Pure. */
export function whole(at: number, w: number, wide: number): { x: number; dx: number } {
  const x = Math.max(EDGE, Math.min(at - w / 2, wide - w - EDGE));
  return { x, dx: x - (at - w / 2) };
}

/** The box round points of the picture; null when one lies behind the camera. */
function boxRound(points: readonly (Spot | null)[]): Box | null {
  if (!points.length || points.some((p) => !p)) return null;
  const [xs, ys] = [points.map((p) => p!.x), points.map((p) => p!.y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
