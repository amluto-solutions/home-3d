// The device icons of a floor with many devices (#756): what is on, open, unlocked or in alarm has its icon, the rest of
// a room is one number at its name. A room seen from close by, and the room one opens, has all its icons. No icon covers
// another: where two would, the less urgent one joins the number until zooming in makes room.
// quietView is pure: boxes in, answers out. QuietLayer puts that on the page; the viewer's label pass calls it when the
// view changes. A chunk of its own: only a home with such a floor loads it.

import type { Room } from "../model.ts";
import { BODY_FONT, roomRank, textWidth, type LabelBox } from "./label-clear.ts";

/** From how many pixels per metre on a room counts as seen from close by. */
export const CLOSE_PX = 105;
const GAP = 3;

export interface QuietPin extends LabelBox {
  /** The room it stands in; null: outside every room, where no number speaks for it. */
  room: string | null;
  /** On, open, unlocked, in alarm, or chosen to show always. */
  busy: boolean;
}

export interface QuietRoom {
  id: string;
  /** Places in it (px), the one of its name first: a number never leaves the room it speaks for. */
  spots: [number, number][];
  close: boolean;
  /** Its name's size while names show. */
  name: { w: number; h: number } | null;
  rank: number;
}

export interface QuietView {
  /** Per icon: shows. */
  pins: boolean[];
  /** Per room: where its name goes (null: no space) and the number of the icons left out, with its place. */
  rooms: { name: [number, number] | null; more: number; at: [number, number] | null }[];
}

const hits = (a: LabelBox, b: LabelBox) => Math.abs(a.x - b.x) * 2 < a.w + b.w + GAP * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + GAP * 2;

/** A box of this size at the first of the places that is free; null: none is. */
function spot(w: number, h: number, taken: readonly LabelBox[], places: readonly (readonly [number, number])[]): LabelBox | null {
  for (const [x, y] of places) {
    const box = { x, y, w, h, rank: 0 };
    if (!taken.some((t) => hits(t, box))) return box;
  }
  return null;
}

/** `open`: the open room, whose icons all show and those of the others not. `more`: the size of a number. */
export function quietView(pins: readonly QuietPin[], rooms: readonly QuietRoom[], open: string | null, more: { w: number; h: number }): QuietView {
  const close = new Set(rooms.filter((r) => r.close).map((r) => r.id));
  const taken: LabelBox[] = [];
  const show = pins.map(() => false);
  for (const i of pins.map((_, i) => i).sort((a, b) => +pins[b]!.busy - +pins[a]!.busy || pins[b]!.rank - pins[a]!.rank || a - b)) {
    const p = pins[i]!;
    if (open !== null ? p.room !== open : !p.busy && p.room !== null && !close.has(p.room)) continue;
    if (taken.some((t) => hits(t, p))) continue;
    show[i] = true;
    taken.push(p);
  }
  const left = new Map<string, number>();
  pins.forEach((p, i) => !show[i] && p.room !== null && left.set(p.room, (left.get(p.room) ?? 0) + 1));
  const out: QuietView["rooms"] = rooms.map((r) => ({ name: null, more: open !== null ? 0 : (left.get(r.id) ?? 0), at: null }));
  if (open === null)
    for (const i of rooms.map((_, i) => i).sort((a, b) => rooms[b]!.rank - rooms[a]!.rank)) {
      const r = rooms[i]!;
      const o = out[i]!;
      const name = r.name && spot(r.name.w, r.name.h, taken, r.spots);
      if (name) {
        taken.push(name);
        o.name = [name.x, name.y];
      }
      if (!o.more) continue;
      // beside the name, else where the room has space; without any it waits until one comes closer
      const at = spot(more.w, more.h, taken, name ? [[name.x + (name.w + more.w) / 2 + GAP + 1, name.y], ...r.spots] : r.spots);
      if (at) taken.push(at);
      o.at = at && [at.x, at.y];
    }
  return { pins: show, rooms: out };
}

/** An icon as the viewer has it: its element, where it goes (px), the text it shows, how urgent it is (0: not). */
export interface QuietEl {
  el: HTMLElement;
  x: number;
  y: number;
  text: string;
  busy: number;
  room: string | null;
}

/** The viewer's side of a pass. */
export interface QuietHost {
  open: string | null;
  /** Room names show. */
  names: boolean;
  /** A place on the floor (m) on the screen (px). */
  at(x: number, z: number): { x: number; y: number; off: boolean };
  place(el: HTMLElement, transform: string | null): void;
  add(el: HTMLElement): void;
  tap(room: string): void;
}

const to = ([x, y]: readonly [number, number]) => `translate(${x}px, ${y}px) translate(-50%, -50%)`;

export class QuietLayer {
  /** The numbers "+9", by room. */
  private more = new Map<string, HTMLButtonElement>();
  /** An icon's size (px), measured on one that shows: it goes by the finger or mouse and the size chosen. */
  private px = 38;

  private readonly label: (room: string, n: number) => string;

  constructor(label: (room: string, n: number) => string) {
    this.label = label;
  }

  /** Places `pins` and the numbers of `rooms`; the room names it placed leave `names`. */
  pass(pins: QuietEl[], names: { pin: HTMLElement; box: LabelBox }[], rooms: readonly { pin: HTMLElement; room: Room; cx: number; cz: number }[], host: QuietHost): void {
    const used = new Set<string>();
    const seen = rooms.flatMap(({ pin, room, cx, cz }) => {
      const p = host.at(cx, cz);
      if (p.off) return [];
      const px = Math.max(...[host.at(cx + 1, cz), host.at(cx, cz + 1)].map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
      const inside = [0.5, 0.75].flatMap((k) => room.points.map(([x, z]) => host.at(cx + (x - cx) * k, cz + (z - cz) * k)));
      const box = host.names ? names.find((n) => n.pin === pin)?.box : undefined;
      return [{ pin, room, id: room.id, spots: [p, ...inside].map((q): [number, number] => [q.x, q.y]), close: px >= CLOSE_PX, name: box ? { w: box.w, h: box.h } : null, rank: roomRank(room) }];
    });
    const k = this.px / 34;
    const boxes = pins.map((p) => ({ x: p.x, y: p.y, w: this.px + (p.text ? textWidth(p.text, `600 12px ${BODY_FONT}`) * k + 12 : 0), h: this.px, rank: p.busy, busy: p.busy > 0, room: p.room }));
    const view = quietView(boxes, seen, host.open, { w: this.px * 0.95, h: this.px * 0.68 });
    pins.forEach((p, i) => host.place(p.el, view.pins[i] ? to([p.x, p.y]) : null));
    const shown = pins.findIndex((_, i) => view.pins[i]);
    if (shown >= 0) this.px = pins[shown]!.el.offsetHeight || this.px;
    seen.forEach((r, i) => {
      const o = view.rooms[i]!;
      if (r.name) {
        names.splice(names.findIndex((n) => n.pin === r.pin), 1);
        host.place(r.pin, o.name && to(o.name));
      }
      if (!o.at) return;
      used.add(r.id);
      let el = this.more.get(r.id);
      // its floor was built anew and took it away
      if (!el?.isConnected) {
        el = document.createElement("button");
        el.className = "fp3d-more";
        el.addEventListener("click", () => host.tap(r.id));
        host.add(el);
        this.more.set(r.id, el);
      }
      const text = `+${o.more}`;
      if (el.textContent !== text) {
        el.textContent = text;
        el.title = this.label(r.room.name, o.more);
        el.setAttribute("aria-label", el.title);
      }
      host.place(el, to(o.at));
    });
    for (const [id, el] of this.more) if (!used.has(id)) host.place(el, null);
  }
}
