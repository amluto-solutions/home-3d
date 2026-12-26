// Where the glass cards hang in the 3D view (#758 #762). The viewer says after each of its frames where every card's
// anchor (the point on its device) is on the stage; this gives each card its place. The rule, for every kind of card:
//   - A card hangs to the right of its anchor, readable, from whichever side the house is seen. It never changes sides.
//   - In an open room it hangs beside the room, at the free edge nearest to its device, so that the room is seen whole. It
//     keeps that side as long as it finds room there.
//   - The card of a TV or a speaker hangs close to its device (#830): above it, else beside or below it, where it covers no
//     sticker's device; it keeps its side as long as that is free.
//   - A line from a device to its card is short or not there.
//   - It moves only because the house moves, and by no more: pushed in by an edge or a panel it comes back as the house
//     turns, never in one jump. A value that changes, a card that grows or another card that comes leaves it
//     where it is: it grows from its upper left corner, where its name and buttons are, and moves in only as far as it
//     would leave the view.
//   - The card in use (the pointer is on it, or the keyboard) does not move at all, not even when the house does.
//   - A whole card shows: inside the stage and clear of what lies over it (the clock, the line, the floors, the rooms, the
//     room's panel). One too tall for the space is drawn smaller.
// A place taken by another card is left by a step up (or down); a card keeps its step while the house turns. The change of
// a step is eased. Sizes come from a ResizeObserver, so that no frame reads the page's layout for them.
// A part of the lazy chunk view-cards.ts.

import { outline, placeRoomPins, type RoomPin, type RoomPlaces } from "../room-pins.ts";

/** A rectangle on the stage, in its pixels. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** What the placer has to know of a card. */
export interface PlacedCard {
  key: string;
  /** A tag on a bin, a mailbox, a plant: it stands on its anchor and leaves the stage with it. */
  tag: boolean;
  /** A TV's or a speaker's: it hangs close to its device, also in an open room. */
  near?: boolean;
  /** A tag that is a round sign from afar. */
  sign: boolean;
  /** Kept away whatever the viewer says (a device's card below its least power). */
  off: boolean;
}

export interface PlacerHost {
  root(): ParentNode;
  cards(): PlacedCard[];
  /** What lies over the stage. */
  over(): Iterable<Element>;
  /** The least distance of a card from the top of the stage. */
  top(): number;
  /** What the panel's parts take from each side of the stage (px): the list of the floors, the bar. */
  free?(): { top: number; right: number; bottom: number; left: number } | null;
  /** The open room on the stage: a card hangs beside it, not over it. */
  room?(): Box | null;
  /** The corners of the open room on the stage, floor and wall tops. */
  corners?(): readonly (readonly [number, number])[] | null;
  /** The least size of a card. */
  least?(): number;
  /** Asks the viewer for a frame: a new card has no anchor yet. */
  frame(): void;
  /** The free space is another one now. */
  moved?(): void;
}

interface Anchor {
  x: number;
  y: number;
  on: boolean;
  scale: number;
}

/** A card's place: its upper left corner and scale, the step it has taken, and the anchor it was worked out for. */
interface Seat extends Anchor {
  /** The corner before the edges push it in: it goes back there bit by bit as the house moves. */
  left: number;
  upper: number;
  s: number;
  /** The height it had when it sat down: later growth goes down, not up. */
  h: number;
  /** The step past other cards (px on the screen, as what it steps past need not grow with it; below 0: up). */
  step: number;
  /** The side of an open room it hangs on. */
  side?: "l" | "r";
  /** The side of its device (NEAR). */
  way?: number;
  /** How far the house has moved since it last looked for a free place: a camera that settles by a pixel starts no step. */
  gone: number;
  /** Its corner when the house last moved: each size starts from there, so one that moved in to grow goes back. */
  rx: number;
  ry: number;
  /** Where it was drawn last. */
  at: Box;
}

const EDGE = 8;
const GAP = 5;
/** How long what lies over the stage counts as measured while the house moves. */
const FRESH_MS = 1000;
/** A longer line than this (px) is not drawn: in an open room for no card, for one that hangs close to its device nowhere. */
const LINE = 130;
/** Below this a card is not drawn smaller to fit: it would not be readable. */
const LEAST = 0.45;
/** Narrower than this on the screen (px) a card is a sign without a ✕: a finger could hit nothing else on it. */
const TINY = 104;

/**
 * The left edge of a card `w` wide beside the open room: at the side it has, or else at the one nearer to its device. null:
 * it is clear of the room anyway, or neither side has the space for it – then the side with more of it, at the very edge.
 */
export function besideRoom(own: Box, room: Box, full: Box, had?: "l" | "r", over: readonly Box[] = []): { left: number; side: "l" | "r" } | null {
  if (own.y1 < room.y0 || own.y0 > room.y1) return null;
  const w = own.x1 - own.x0;
  // a panel beside the room ends the space
  const area = { x0: full.x0, x1: full.x1 };
  for (const o of over) {
    if (o.y1 < own.y0 || o.y0 > own.y1) continue;
    if (o.x0 > (room.x0 + room.x1) / 2) area.x1 = Math.min(area.x1, o.x0 - EDGE);
    else if (o.x1 < (room.x0 + room.x1) / 2) area.x0 = Math.max(area.x0, o.x1 + EDGE);
  }
  const spare = { l: room.x0 - EDGE - w - area.x0, r: area.x1 - w - EDGE - room.x1 };
  const at = { l: room.x0 - EDGE - w, r: room.x1 + EDGE };
  if (had && spare[had] >= 0) return { left: at[had], side: had };
  const far = (s: "l" | "r") => Math.abs(at[s] - own.x0);
  const fits = (["r", "l"] as const).filter((s) => spare[s] >= 0).sort((a, b) => far(a) - far(b));
  if (fits[0]) return { left: at[fits[0]], side: fits[0] };
  const side = had ?? (spare.l > spare.r ? "l" : "r");
  return { left: side === "l" ? area.x0 : area.x1 - w, side };
}

/** The sides of a device where its card may hang, the best first: above it, beside it, at a corner, below it. */
const NEAR: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, 1]];
const NEAR_GAPS = [16, 40, 76, 120, 170];

/**
 * The place of a card `w` x `h` close to its device at `a`: whole inside `area`, over nothing of `busy`, and rather not over
 * another device (`pins`). It keeps the side it has (`had`) unless another is much nearer. null: there is no such place.
 */
export function nearDevice(a: { x: number; y: number }, w: number, h: number, area: Box, busy: readonly Box[], pins: readonly { x: number; y: number }[] = [], had?: number): { box: Box; way: number } | null {
  let best: { box: Box; way: number; cost: number } | null = null;
  NEAR.forEach(([dx, dy], way) => {
    for (const gap of NEAR_GAPS) {
      // below: past the device itself, which stands under its anchor
      const x = dx ? a.x + (dx > 0 ? gap : -gap - w) : a.x - w / 2;
      const y = dy ? a.y + (dy > 0 ? gap + 24 : -gap - h) : a.y - h / 2;
      // along the device it slides in from the edge
      const px = dx ? x : Math.max(area.x0, Math.min(area.x1 - w, x));
      const py = dy ? y : Math.max(area.y0, Math.min(area.y1 - h, y));
      const box = boxAt(px, py, w, h);
      if (px < area.x0 || px + w > area.x1 || py < area.y0 || py + h > area.y1 || busy.some((b) => hits(box, b))) continue;
      const covers = pins.filter((p) => p.x > px && p.x < px + w && p.y > py && p.y < py + h && Math.hypot(p.x - a.x, p.y - a.y) > 12).length;
      const cost = gap + way * 7 + (Math.abs(px - x) + Math.abs(py - y)) * 0.4 + covers * 45 - (way === had ? 60 : 0);
      if (!best || cost < best.cost) best = { box, way, cost };
    }
  });
  return best;
}

const hits = (a: Box, b: Box, gap = 0) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;
const boxAt = (x: number, y: number, w: number, h: number): Box => ({ x0: x, y0: y, x1: x + w, y1: y + h });

/** The box moved into `area` and off everything in `over`, each time by the shortest way that stays inside. */
export function fitIn(box: Box, area: Box, over: readonly Box[]): Box {
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  // one that is too big keeps its upper left corner, with its name and buttons, in sight
  const inX = (x: number) => Math.max(area.x0, Math.min(area.x1 - w, x));
  const inY = (y: number) => Math.max(area.y0, Math.min(area.y1 - h, y));
  let x = inX(box.x0);
  let y = inY(box.y0);
  for (let pass = 0; pass < 6; pass++) {
    const now = boxAt(x, y, w, h);
    const o = over.find((b) => hits(now, b));
    if (!o) break;
    const ways: [number, number][] = [
      [o.x0 - w - EDGE, y],
      [o.x1 + EDGE, y],
      [x, o.y0 - h - EDGE],
      [x, o.y1 + EDGE],
    ];
    const free = ways.filter(([a, b]) => a >= area.x0 - 0.5 && a + w <= area.x1 + 0.5 && b >= area.y0 - 0.5 && b + h <= area.y1 + 0.5);
    if (!free.length) break;
    const far = ([a, b]: [number, number]) => Math.abs(a - x) + Math.abs(b - y);
    // a way that is free of everything comes first
    const clear = free.filter(([a, b]) => !over.some((q) => hits(boxAt(a, b, w, h), q)));
    [x, y] = (clear.length ? clear : free).reduce((a, b) => (far(b) < far(a) ? b : a));
  }
  return boxAt(x, y, w, h);
}

/** A tag is whole while its bin is in sight, and leaves the view with it: by as much as the bin is past the edge. */
function tagIn(b: Box, area: Box, a: { x: number; y: number }): Box {
  const one = (from: number, size: number, lo: number, hi: number, at: number) => {
    const out = at - Math.max(lo, Math.min(hi, at));
    return Math.max(lo, Math.min(hi - size, from - out)) + out;
  };
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  return boxAt(one(b.x0, w, area.x0, area.x1, a.x), one(b.y0, h, area.y0, area.y1, a.y), w, h);
}

export class HoloPlacer {
  private anchors: Anchor[] = [];
  private seats = new Map<string, Seat>();
  private els: { card: HTMLElement; link: SVGElement | null }[] | null = null;
  private keys = "";
  /** The cards the anchors belong to. */
  private anchored = "";
  private sizes = new WeakMap<Element, { w: number; h: number }>();
  private watch: ResizeObserver | null = null;
  private area: Box = boxAt(0, 0, 0, 0);
  private over: Box[] = [];
  /** The open room in this frame. */
  private room: Box | null = null;
  /** The devices of the open room's icons, for the cards that hang among them. */
  private pins: readonly { x: number; y: number }[] = [];
  /** What lies over the stage, watched: a sheet that grows, a button that comes. */
  private lying = new Set<Element>();
  private areaAt = -Infinity;
  private staged: HTMLElement | null = null;
  private looking: ReturnType<typeof setTimeout> | undefined;
  /** The card in use: under the pointer, or with the keyboard on it. */
  private held: string | null = null;
  /** A window over the view (a camera, a light, a menu) that is kept inside the same free space. */
  private window: HTMLElement | null = null;

  // no parameter property: this file is read by node in the tests, which only strips types
  private readonly host: PlacerHost;

  constructor(host: PlacerHost) {
    this.host = host;
    if (typeof ResizeObserver === "function")
      this.watch = new ResizeObserver((list) => {
        let cards = false;
        for (const { target } of list) {
          const el = target as HTMLElement;
          if (el === this.window) this.fitWindow(el);
          else if (el === this.staged || this.lying.has(el)) this.look();
          else if (el.offsetWidth) {
            const had = this.sizes.get(el);
            const size = { w: el.offsetWidth, h: el.offsetHeight };
            this.sizes.set(el, size);
            if (had && (had.w !== size.w || had.h !== size.h)) cards = true;
          }
        }
        if (cards) this.run();
      });
  }

  /** The viewer's word on one anchor; with the last one (of `count`) the cards are placed. */
  anchor(i: number, count: number, x: number, y: number, on: boolean, scale: number): void {
    this.anchors[i] = { x, y, on, scale };
    if (i === count - 1) {
      this.anchors.length = count;
      this.anchored = this.list();
      this.run();
    }
  }

  /** The view has drawn: other elements may be there, and something may lie over the stage now. */
  drawn(): void {
    this.els = null;
    // a card came or went (a TV switched on): the others get their places in the new list at once; hidden until the
    // viewer's next frame they all blinked
    const keys = this.list();
    if (keys !== this.anchored) {
      this.anchors = this.host.cards().map(({ key }) => {
        const { x = 0, y = 0, scale = 1, on = false } = this.seats.get(key) ?? {};
        return { x, y, scale, on };
      });
      this.anchored = keys;
      this.run();
      this.host.frame();
    }
    const stage = this.stage();
    if (stage !== this.staged) {
      if (this.staged) this.watch?.unobserve(this.staged);
      this.staged = stage;
      if (stage) this.watch?.observe(stage);
    }
    this.look();
  }

  /** Reads the free space again once the page is laid out; while a panel still slides in, once more after it. */
  private look(wait = 0): void {
    if (this.looking) return;
    this.looking = setTimeout(() => {
      this.looking = undefined;
      if (!this.measure(true)) return;
      this.run();
      this.host.moved?.();
      if (this.window) this.fitWindow(this.window);
      this.look(300);
    }, wait);
  }

  /**
   * The card in use keeps its place. The one that was follows the house again when the house moves on: letting go of a card
   * does not move it either.
   */
  hold(key: string | null): void {
    if (key === this.held) return;
    const seat = this.held === null ? undefined : this.seats.get(this.held);
    const i = seat && this.anchored === this.list() ? this.host.cards().findIndex((c) => c.key === this.held) : -1;
    const a = this.anchors[i];
    if (seat && a) Object.assign(seat, a, { left: seat.left + a.x - seat.x, upper: seat.upper + a.y - seat.y });
    this.held = key;
  }

  /** Places the icons of an open room (#802): inside the stage, off what lies on it and off the cards. */
  icons(pins: readonly RoomPin[], had: Readonly<RoomPlaces>): RoomPlaces {
    this.pins = pins;
    this.measure();
    const over = [...this.over];
    this.seats.forEach((s) => over.push(s.at));
    return this.area.x1 > this.area.x0 ? placeRoomPins(pins, this.area, over, had, outline(this.host.corners?.() ?? [])) : new Map();
  }

  /** Where the anchor of a card is on the stage. */
  spot(i: number): { x: number; y: number } {
    return this.anchors[i] ?? { x: 0, y: 0 };
  }

  /** The window that is open now: it stays inside the free space, also when it grows (a camera's picture arrives). */
  keep(el: HTMLElement | null): void {
    if (el === this.window) return el ? this.fitWindow(el) : undefined;
    if (this.window) this.watch?.unobserve(this.window);
    this.window = el;
    if (!el) return;
    this.watch?.observe(el);
    this.fitWindow(el);
  }

  private fitWindow(el: HTMLElement): void {
    if (!el.offsetWidth) return;
    this.measure(true);
    const el0 = this.stage();
    const stage = el0?.getBoundingClientRect();
    if (!el0 || !stage?.width || !this.area.x1) return;
    const k = el0.offsetWidth / stage.width;
    // taller than the space between the clock and the line: it scrolls
    el.style.maxHeight = `${this.area.y1 - this.area.y0}px`;
    el.style.overflowY = el.scrollHeight > el.clientHeight + 1 ? "auto" : "";
    const r = el.getBoundingClientRect();
    const now = boxAt((r.left - stage.left) * k, (r.top - stage.top) * k, r.width * k, r.height * k);
    const to = fitIn(now, this.area, this.over);
    if (Math.abs(to.x0 - now.x0) < 0.5 && Math.abs(to.y0 - now.y0) < 0.5) return;
    el.style.left = `${parseFloat(el.style.left) + to.x0 - now.x0}px`;
    el.style.top = `${parseFloat(el.style.top) + to.y0 - now.y0}px`;
  }

  private stage(): HTMLElement | null {
    return this.host.root().querySelector<HTMLElement>(".fp3d-stage");
  }

  /** The stage and what lies over it, read at most once a second while the house moves. True: it is not as it was. */
  private measure(now = false): boolean {
    const t = performance.now();
    if (!now && t - this.areaAt < FRESH_MS) return false;
    this.areaAt = t;
    const stage = this.stage();
    if (!stage) return false;
    const r = stage.getBoundingClientRect();
    // the page may show the whole panel smaller than it is laid out (the website's embedded view)
    const k = r.width ? stage.offsetWidth / r.width : 1;
    const was = JSON.stringify([this.area, ...this.over]);
    const f = this.host.free?.() ?? { top: 0, right: 0, bottom: 0, left: 0 };
    this.area = { x0: EDGE + f.left, y0: Math.max(EDGE + f.top, this.host.top()), x1: r.width * k - EDGE - f.right, y1: r.height * k - EDGE - f.bottom };
    this.over = [];
    const lying = new Set(this.host.over());
    for (const el of this.lying) if (!lying.has(el)) this.watch?.unobserve(el);
    for (const el of lying) if (!this.lying.has(el)) this.watch?.observe(el);
    this.lying = lying;
    for (const el of lying) {
      const b = el.getBoundingClientRect();
      if (b.width > 1 && b.height > 1) this.over.push({ x0: (b.left - r.left) * k - 4, y0: (b.top - r.top) * k - 4, x1: (b.right - r.left) * k + 4, y1: (b.bottom - r.top) * k + 4 });
    }
    return was !== JSON.stringify([this.area, ...this.over]);
  }

  private elements(count: number): { card: HTMLElement; link: SVGElement | null }[] {
    if (this.els && this.els.length === count && this.els.every((e) => e.card.isConnected !== false)) return this.els;
    const root = this.host.root();
    const cards = new Map([...root.querySelectorAll<HTMLElement>(".fp3d-stage .fp3d-holo[data-holo]")].map((e) => [e.dataset.holo, e]));
    const links = new Map([...root.querySelectorAll<SVGElement>(".fp3d-stage .fp3d-holo-link[data-holo]")].map((e) => [e.dataset.holo, e]));
    const out: { card: HTMLElement; link: SVGElement | null }[] = [];
    for (let i = 0; i < count; i++) {
      const card = cards.get(String(i));
      if (card) out[i] = { card, link: links.get(String(i)) ?? null };
    }
    return (this.els = out);
  }

  private list(): string {
    return this.host.cards().map((c) => c.key).join();
  }

  private run(): void {
    // the cards are others than the anchors were given for: the viewer's next frame has theirs
    if (this.anchored !== this.list()) return;
    const cards = this.host.cards();
    const n = Math.min(cards.length, this.anchors.length);
    const els = this.elements(n);
    const keys = this.anchored;
    if (keys !== this.keys) {
      // the elements are given out anew: each may show another card now
      this.keys = keys;
      this.sizes = new WeakMap();
      this.seats.forEach((_, k) => cards.some((c) => c.key === k) || this.seats.delete(k));
    }
    // first what shows, then every size that is not known, and only then the writing of the places
    const shown: number[] = [];
    for (let i = 0; i < n; i++) {
      const el = els[i];
      if (!el) continue;
      const on = this.anchors[i].on && !cards[i].off;
      if (el.card.hidden === on) el.card.hidden = !on;
      if (el.link && (!on || cards[i].tag) && !el.link.hasAttribute("hidden")) el.link.toggleAttribute("hidden", true);
      if (!on) {
        this.seats.delete(cards[i].key);
        continue;
      }
      if (cards[i].tag) {
        const far = el.card.classList.contains("fp3d-holo-far");
        const s = this.anchors[i].scale * 0.8;
        // a sign or its text: a little further on before it turns back
        const to = cards[i].sign && s < (far ? 0.66 : 0.62);
        if (to !== far) {
          el.card.classList.toggle("fp3d-holo-far", to);
          this.sizes.delete(el.card);
        }
      }
      shown.push(i);
    }
    if (!shown.length) return;
    this.measure();
    for (const i of shown) {
      const el = els[i].card;
      if (this.sizes.has(el)) continue;
      this.sizes.set(el, { w: el.offsetWidth || 180, h: el.offsetHeight || 60 });
      this.watch?.observe(el);
    }
    // the card in use has its place, then those whose anchor stands still; the others go round them
    const rank = (i: number) => {
      const seat = this.seats.get(cards[i].key);
      return !seat ? 3 : cards[i].key === this.held ? 0 : moved(seat, this.anchors[i]) ? 2 : 1;
    };
    const taken: Box[] = [];
    this.room = (this.area.x1 && this.host.room?.()) || null;
    if (!this.room) this.pins = [];
    for (const [i, r] of shown.map((i) => [i, rank(i)]).sort((a, b) => a[1] - b[1] || a[0] - b[0])) this.place(cards[i], els[i], this.anchors[i], r < 2, taken);
  }

  private place(card: PlacedCard, el: { card: HTMLElement; link: SVGElement | null }, a: Anchor, stays: boolean, taken: Box[]): void {
    const size = this.sizes.get(el.card)!;
    const { area, over } = this;
    const had = this.seats.get(card.key);
    let s = card.tag ? (el.card.classList.contains("fp3d-holo-far") ? 1 : Math.max(0.6, a.scale * 0.8)) : card.near ? 1 : Math.max(this.host.least?.() ?? 0, a.scale * 0.8);
    if (stays && had) s = had.s;
    const full = s;
    // taller than the free height: smaller, as far as it can still be read
    if (!card.tag && area.y1 > area.y0) s = Math.min(s, Math.max(LEAST, (area.y1 - area.y0) / size.h));
    const w = size.w * s;
    const h = size.h * s;
    const inside = (b: Box) => (!area.x1 ? b : card.tag ? tagIn(b, area, a) : fitIn(b, area, over));
    const gap = card.tag ? 3 : GAP;
    // how far it was from its own corner: as much less now as the house has moved
    const by = stays || !had ? 0 : Math.abs(a.x - had.x) + Math.abs(a.y - had.y) + 200 * Math.abs(a.scale - had.scale);
    const off = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - by);
    const ox = had && !card.tag ? off(had.rx - had.left) : 0;
    const oy = had && !card.tag ? off(had.ry - had.upper) : 0;
    const free = (b: Box) => !taken.some((t) => hits(b, t, gap));
    let seat: Seat;
    let rests = false;
    if (card.near) return this.beside(card.key, el, a, s, w, h, stays, taken);
    if (stays && had) seat = { ...had };
    else {
      const h0 = had?.h ?? size.h;
      let left = card.tag ? a.x - w / 2 : a.x + 34 * s;
      const upper = card.tag ? a.y - h : a.y - (46 + h0) * s;
      const edge = card.tag || !this.room ? null : besideRoom(boxAt(left, upper, w, h), this.room, area, had?.side, over);
      if (edge) left = edge.left;
      const at = (step: number) => inside(boxAt(left + ox, upper + step + oy, w, h));
      let step = had?.step ?? 0;
      let gone = (had?.gone ?? 9) + by;
      if (gone > 3) {
        gone = 0;
        rests = true;
        // its own place, or past the cards in the way, up or down, whichever is nearer; with no room at all over them
        let best = 0;
        let least = free(at(0)) ? 0 : Infinity;
        for (const up of least ? [true, false] : []) {
          let to = 0;
          let box = at(0);
          for (let pass = 0; pass < 8; pass++) {
            const hit = taken.find((t) => hits(box, t, gap));
            if (!hit) break;
            to = (up ? hit.y0 - gap - 1 - h : hit.y1 + gap + 1) - upper - oy;
            box = at(to);
          }
          if (free(box) && Math.abs(to) < least) least = Math.abs((best = to));
        }
        // it keeps the step it has, unless that is taken or a place much nearer is free
        if (!free(at(step)) || least < Math.abs(step) - 24) step = best;
      }
      seat = { ...a, left, upper: upper + step, s, h: h0, step, gone, side: edge?.side, rx: left + ox, ry: upper + step + oy, at: had?.at ?? boxAt(0, 0, 0, 0) };
    }
    const at = inside(boxAt(seat.left + ox, seat.upper + oy, w, h));
    taken.push(at);
    // a step taken or left (not the house's own movement, nor an edge that holds the card) is eased
    if (had) {
      const dx = at.x0 - had.at.x0;
      const dy = at.y0 - had.at.y0;
      const jump = Math.abs(dx) + Math.abs(dy);
      const slip = Math.abs(dx - a.x + had.x) + Math.abs(dy - a.y + had.y);
      if (Math.min(jump, slip) > 12) this.ease(el.card);
    }
    if (rests) [seat.rx, seat.ry] = [at.x0, at.y0];
    seat.at = at;
    seat.s = full;
    this.seats.set(card.key, seat);
    if (!card.tag) {
      // one pixel on the screen in the card's own ones: its ✕ keeps its size for a finger (#799)
      const inv = Math.min(2, Math.max(1, 1 / s)).toFixed(1);
      if (el.card.style.getPropertyValue("--inv") !== inv) el.card.style.setProperty("--inv", inv);
      el.card.classList.toggle("fp3d-holo-tiny", w < TINY);
    }
    this.draw(el, a, at, s, card.tag || (this.room ? LINE : Infinity));
  }

  /** The card of a TV or a speaker, close to its device. */
  private beside(key: string, el: { card: HTMLElement; link: SVGElement | null }, a: Anchor, s: number, w: number, h: number, stays: boolean, taken: Box[]): void {
    const had = this.seats.get(key);
    const { area } = this;
    const busy = [...this.over, ...taken];
    const same = had && boxAt(had.at.x0, had.at.y0, w, h);
    const fits = same && same.x0 >= area.x0 && same.y0 >= area.y0 && same.x1 <= area.x1 && same.y1 <= area.y1 && !busy.some((b) => hits(same, b));
    const to = stays && fits ? { box: same, way: had.way } : nearDevice(a, w, h, area, busy, this.pins, had?.way);
    const at = to?.box ?? (area.x1 ? fitIn(boxAt(a.x - w / 2, a.y - h - 16, w, h), area, this.over) : boxAt(a.x - w / 2, a.y - h - 16, w, h));
    taken.push(at);
    // another side of its device: eased; the house's own movement is followed at once
    if (had && Math.hypot(at.x0 - had.at.x0 - a.x + had.x, at.y0 - had.at.y0 - a.y + had.y) > 12) this.ease(el.card);
    this.seats.set(key, { ...a, left: at.x0, upper: at.y0, s, h, step: 0, gone: 0, rx: at.x0, ry: at.y0, at, way: to?.way });
    this.draw(el, a, at, s, LINE);
  }

  /** Puts the card there, and the line to its device when it is no longer than `reach` (true: a tag has none). */
  private draw(el: { card: HTMLElement; link: SVGElement | null }, a: Anchor, at: Box, s: number, reach: number | true): void {
    el.card.style.transform = `translate(${at.x0.toFixed(1)}px, ${at.y0.toFixed(1)}px) scale(${s.toFixed(3)})`;
    if (!el.link || reach === true) return;
    const x2 = Math.max(at.x0, Math.min(at.x1, a.x));
    const y2 = Math.max(at.y0, Math.min(at.y1, a.y));
    const off = Math.hypot(x2 - a.x, y2 - a.y) > reach;
    if (el.link.hasAttribute("hidden") !== off) el.link.toggleAttribute("hidden", off);
    // the line goes from the device to the nearest point of the card
    const line = el.link.firstElementChild;
    const dot = el.link.lastElementChild;
    const put = (e: Element | null, to: Record<string, number>) => {
      for (const k in to) e?.setAttribute(k, to[k].toFixed(1));
    };
    put(line, { x1: a.x, y1: a.y, x2, y2 });
    put(dot, { cx: a.x, cy: a.y });
  }

  private ease(el: HTMLElement): void {
    el.classList.add("fp3d-holo-ease");
    setTimeout(() => el.classList.remove("fp3d-holo-ease"), 240);
  }

  dispose(): void {
    this.watch?.disconnect();
    clearTimeout(this.looking);
    this.window = null;
  }
}

/** Whether the anchor is no longer where the card was placed for. */
function moved(seat: Anchor, a: Anchor): boolean {
  return Math.abs(seat.x - a.x) > 0.5 || Math.abs(seat.y - a.y) > 0.5 || Math.abs(seat.scale - a.scale) > 0.002;
}
