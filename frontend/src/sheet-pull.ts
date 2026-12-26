// One gesture for every panel that comes up from the bottom of a phone (the room panel, the search, "More", the View
// page, the editor's details, the share dialog's options …): the panel follows the finger down, a flick or a long pull
// shuts it, a short pull lets it spring back. It works from the grab bar and the header (what carries `data-pull`), and
// from the list too while the list stands at its top, as in the phone's own apps. A mouse pulls by the header.
//
// The parts of a panel keep their own fingers: a slider, a sideways row of chips, a list that still scrolls up.

/** How far a moving panel would still travel after the finger lets go, in milliseconds of its speed. */
const COAST = 250;
/** A finger moves this far (px) before it pulls: below it, it is a tap. */
const SLOP = 6;
/** The way back or out, in milliseconds. */
const GLIDE = 200;

/** The resting height (0 = shut) a panel goes to when it is let go: the nearest to where its speed (px/ms, down = plus) would carry it. */
export function restAt(rests: readonly number[], left: number, speed: number): number {
  const at = left - speed * COAST;
  return rests.reduce((best, r) => (Math.abs(r - at) < Math.abs(best - at) ? r : best));
}

/** The finger's speed (px/ms) over the last tenth of a second; one that stood still before it let go has none. */
export function speedOf(trail: readonly { y: number; t: number }[], now: number): number {
  const recent = trail.filter((p) => now - p.t <= 100);
  if (recent.length < 2) return 0;
  const a = recent[0];
  const b = recent[recent.length - 1];
  return b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0;
}

/** May this touch pull the panel? From the header both ways; from the content only down, and only when nothing under the finger can scroll up. */
export function mayPull(o: { head: boolean; dx: number; dy: number; scrolled: boolean; own: boolean }): boolean {
  if (o.own || Math.abs(o.dx) > Math.abs(o.dy)) return false;
  return o.head || (o.dy > 0 && !o.scrolled);
}

export interface PullOptions {
  /** The pull ended below half: shut the panel (it has slid out of sight already). */
  close: () => void;
  /** Only while this says so (the panel is a phone's sheet now, not a box on a computer). */
  on?: () => boolean;
  /** The finger has the panel, which stands this high (px). */
  start?: (height: number) => void;
  /** The finger goes up past where the panel stands (px): a panel that can grow. */
  grow?: (px: number) => void;
  /** Other heights the panel may rest at, below or above its own (the editor's details), and what to do there. */
  rests?: () => number[];
  /** The panel comes to rest at `height`; `held`: the finger stood still, so the panel may stay just there (`left`). True: the panel takes its own height, nothing to glide back. */
  rest?: (height: number, left: number, held: boolean) => boolean;
  /** The dimmed picture behind the panel: it clears as the panel goes. */
  veil?: () => HTMLElement | null | undefined;
}

/** The grab bar's look (a class of its own in each panel, shown while the panel is a phone's sheet). */
export const PULL_BAR = "width: 40px; height: 5px; border-radius: 3px; background: var(--fp3d-muted, #94a3b8); opacity: 0.6;";

/** Takes a panel from the height the finger left it at to where it rests; `done` gives the height back to the stylesheet. */
export function glideHeight(el: HTMLElement, from: number, to: number, done?: () => void): void {
  const s = el.style;
  const end = () => {
    s.removeProperty("height");
    s.removeProperty("transition");
    done?.();
  };
  if (still()) return end();
  s.transition = "none";
  s.height = `${from}px`;
  void el.offsetHeight;
  s.transition = `height ${GLIDE}ms ease-out`;
  s.height = `${to}px`;
  setTimeout(end, GLIDE);
}

interface Pull {
  x: number;
  y: number;
  head: boolean;
  own: boolean;
  path: HTMLElement[];
  height: number;
  moving: boolean;
  trail: { y: number; t: number }[];
}

const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class SheetPull {
  private el: HTMLElement | null = null;
  private pull: Pull | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly o: PullOptions;

  constructor(o: PullOptions) {
    this.o = o;
  }

  /** The panel as it is drawn now (null: none); call it after every render. */
  attach(el: HTMLElement | null | undefined): void {
    const next = el ?? null;
    if (next === this.el) return;
    this.listen("removeEventListener");
    this.pull = null;
    clearTimeout(this.timer);
    this.el = next;
    this.listen("addEventListener");
  }

  private listen(how: "addEventListener" | "removeEventListener"): void {
    const el = this.el;
    if (!el) return;
    el[how]?.("touchstart", this.touch as EventListener, { passive: true });
    // not passive: a pull must keep the page (and Home Assistant's own pull to refresh) from scrolling
    el[how]?.("touchmove", this.touchMove as EventListener, { passive: false } as AddEventListenerOptions);
    el[how]?.("touchend", this.letGo);
    el[how]?.("touchcancel", this.stop);
    el[how]?.("pointerdown", this.mouse as EventListener);
  }

  private begin(e: Event, x: number, y: number): void {
    const el = this.el;
    this.pull = null;
    if (!el || (this.o.on && !this.o.on())) return;
    clearTimeout(this.timer);
    const all = e.composedPath();
    const path = all.slice(0, all.indexOf(el)).filter((n): n is HTMLElement => n instanceof HTMLElement);
    const at = path.findIndex((n) => n.hasAttribute("data-pull"));
    // what takes the finger itself: a slider, and in the content what turned the page's touch off (a row dragged to sort)
    const own = path.some((n) => n.matches('input[type="range"], [role="slider"]') || (at < 0 && getComputedStyle(n).touchAction === "none"));
    this.pull = { x, y, head: at >= 0, own, path, height: el.getBoundingClientRect().height, moving: false, trail: [{ y, t: e.timeStamp }] };
  }

  /** True while the finger holds the panel. */
  private follow(x: number, y: number, t: number): boolean {
    const p = this.pull;
    if (!p) return false;
    if (!p.moving) {
      const dx = x - p.x;
      const dy = y - p.y;
      if (Math.hypot(dx, dy) < SLOP) return false;
      if (!mayPull({ head: p.head, own: p.own, dx, dy, scrolled: [...p.path, this.el!].some((n) => n.scrollTop > 0) })) {
        this.pull = null;
        return false;
      }
      p.moving = true;
      // from here, not with a jump of the first pixels
      p.y = y;
      p.trail = [];
      this.o.start?.(p.height);
    }
    p.trail.push({ y, t });
    if (p.trail.length > 12) p.trail.shift();
    const dy = y - p.y;
    this.place(Math.max(0, dy), 0);
    this.o.grow?.(Math.max(0, -dy));
    return true;
  }

  /** Moves the panel `px` down; what passes its foot is cut off, so it never covers the buttons under it. */
  private place(px: number, ms: number): void {
    const el = this.el;
    if (!el) return;
    const s = el.style;
    s.transition = ms ? `translate ${ms}ms ease-out, clip-path ${ms}ms ease-out` : "none";
    s.translate = `0 ${px}px`;
    s.clipPath = `inset(-60px -60px ${px}px -60px)`;
    const veil = this.o.veil?.();
    if (veil) {
      veil.style.transition = ms ? `opacity ${ms}ms ease-out` : "none";
      veil.style.opacity = String(Math.max(0, 1 - px / (this.pull?.height || el.offsetHeight || 1)));
    }
  }

  private clear(): void {
    for (const el of [this.el, this.o.veil?.()]) {
      if (el) for (const prop of ["transition", "translate", "clip-path", "opacity"]) el.style.removeProperty(prop);
    }
  }

  private readonly touch = (e: TouchEvent): void => {
    // a second finger: no pull any more
    if (e.touches.length > 1) return this.stop();
    this.begin(e, e.touches[0].clientX, e.touches[0].clientY);
  };

  private readonly touchMove = (e: TouchEvent): void => {
    // the page scrolls already: this finger is not ours
    if (!e.cancelable && !this.pull?.moving) this.pull = null;
    if (this.follow(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp) && e.cancelable) e.preventDefault();
  };

  private readonly mouse = (e: PointerEvent): void => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    this.begin(e, e.clientX, e.clientY);
    const p = this.pull;
    if (!p?.head || p.path.some((n) => n.matches("button:not([data-pull]), a"))) {
      this.pull = null;
      return;
    }
    const move = (m: PointerEvent) => void this.follow(m.clientX, m.clientY, m.timeStamp);
    const up = (u: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      if (u.type === "pointerup") this.letGo(u);
      else this.stop();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };

  private readonly letGo = (e: Event): void => {
    if (this.pull?.moving && e.cancelable && e.type === "touchend") e.preventDefault();
    this.finish(e.timeStamp);
  };

  /** Taken away from the finger (a second one, a call coming in): back to where it stood. */
  private readonly stop = (): void => this.finish(null);

  private finish(now: number | null): void {
    const p = this.pull;
    this.pull = null;
    if (!p?.moving || !this.el) return;
    const last = p.trail[p.trail.length - 1];
    const dy = last.y - p.y;
    const left = p.height - dy;
    const speed = now === null ? 0 : speedOf(p.trail, now);
    const to = now === null ? p.height : restAt([0, p.height, ...(this.o.rests?.() ?? [])], left, speed);
    if (to <= 0) return this.glide(p.height, this.o.close);
    this.clear();
    if (this.o.rest?.(to, left, now !== null && Math.abs(speed) < 0.15) || dy <= 0) return;
    this.place(dy, 0);
    void this.el.offsetHeight;
    this.glide(0);
  }

  private glide(px: number, then?: () => void): void {
    const ms = still() ? 0 : GLIDE;
    const done = () => {
      then?.();
      this.clear();
    };
    if (!ms) return done();
    this.place(px, ms);
    this.timer = setTimeout(done, ms);
  }
}
