// A tap beside what is open closes that, and nothing else (#836): the room, the floor, the device or the page below never
// hears of it. One list for the whole page, whoever opened: the newest one closes first (a list to choose from, then the
// menu it is in, then a floating card).
//
//   const release = tapOutside(() => this.renderRoot.querySelector(".box"), () => this.close());
//   release()          when it closes by any other way too (twice does no harm)
//
// The first argument is the element that is "inside" (a function when it is drawn again or not there yet). A press on the
// house may turn it: only the tap is taken away. Anything else that is below gets nothing at all of the press, so no slider
// jumps and no button is pressed. A question of ours, the message with Undo and Home Assistant's own dialogs lie above: a
// press there neither closes nor is taken away. Home Assistant's side bar closes it and works, and so does what only
// leads somewhere: a button of our bar or a floor with data-goes. The list lives on
// globalThis: bundles carry copies of this module.

type Inside = Element | null | undefined | (() => Element | readonly (Element | null | undefined)[] | null | undefined);
interface Entry {
  inside: Inside;
  close: () => void;
}
interface Shared {
  open: Entry[];
  /** The press that closed something, until its click is over. */
  press: { id: number; x: number; y: number; house: boolean; moved: boolean; within: boolean } | null;
  /** Clicks are taken away until then (ms, performance.now): a finger that was quick taps on nothing. */
  until: number;
  listening: boolean;
}

/** From here a finger turns the house: what it does is no tap. */
const TRAVEL = 10;
/** So long after the press, nothing that comes up under the finger is pressed. */
const QUIET_MS = 350;
/** So soon after the finger lifts its click comes. */
const CLICK_MS = 60;
/** What lies above, unless what is open is in it: a press there closes nothing. */
const ABOVE = "fp3d-ask-dialog,.fp3d-undo,[aria-modal=true],dialog,ha-dialog,ha-more-info-dialog";
/** What only leads somewhere (a room, a menu) closes what is open and works at once; it never switches a device. */
const GOES = "[data-goes]";
/** Our own pages in Home Assistant: beside them its side bar goes on working. */
const OURS = /^HOME-3D/;
const TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel", "mousedown", "mouseup", "touchstart", "touchend", "click", "contextmenu"] as const;

const shared = (): Shared => ((globalThis as Record<string, unknown>).__fp3dOutside ??= { open: [], press: null, until: 0, listening: false }) as Shared;

function insideOf(entry: Entry): Element[] {
  const at = typeof entry.inside === "function" ? entry.inside() : entry.inside;
  return (Array.isArray(at) ? at : [at]).filter((el): el is Element => !!el);
}
/** The elements around one, through every shadow root, the outermost last. */
function around(el: Node | undefined): Node[] {
  const out: Node[] = [];
  for (let n: Node | null | undefined = el; n; n = n.parentNode ?? (n as ShadowRoot).host) out.push(n);
  return out;
}
const matches = (n: EventTarget, sel: string): boolean => typeof (n as Element).matches === "function" && (n as Element).matches(sel);
const stop = (e: Event): void => e.stopImmediatePropagation();
const now = (): number => performance.now();

/** What happens to one event; exported for its test. */
export function onPress(e: Event): void {
  const s = shared();
  const path = e.composedPath();
  const type = e.type;
  if (type === "pointerdown") {
    s.press = null;
    const top = s.open[s.open.length - 1];
    const quick = now() < s.until;
    if (!top && !quick) return;
    const inside = top ? insideOf(top) : [];
    const within = inside.some((el) => path.includes(el));
    // inside, a second quick tap falls on nothing of the page that has just come up there
    if (within && !quick) return;
    if (top && !within) {
      const ways = inside.map((el) => around(el));
      const nodes = ways.flat();
      if (path.some((n) => matches(n, ABOVE) && !nodes.includes(n as Node))) return;
      // a list lies on the page's own body, its field in our page: then there is no "beside our page"
      const page = ways[0]?.find((n) => OURS.test((n as Element).tagName ?? "") && ways.every((w) => w.includes(n)));
      if (page && !path.includes(page)) return top.close();
      if (!quick && path.some((n) => matches(n, GOES))) {
        s.until = 0;
        return top.close();
      }
    }
    const p = e as PointerEvent;
    const house = (path[0] as Element | undefined)?.tagName === "CANVAS";
    s.press = { id: p.pointerId, x: p.clientX, y: p.clientY, house, moved: false, within };
    // inside, the pause is not made longer: who taps fast through the pages gets on
    if (!within) s.until = now() + QUIET_MS;
    if (!house) stop(e);
    if (!within) top?.close();
    return;
  }
  const press = s.press;
  if (type === "pointermove") {
    const p = e as PointerEvent;
    if (press && p.pointerId === press.id && !press.moved && Math.hypot(p.clientX - press.x, p.clientY - press.y) > TRAVEL) press.moved = true;
    return;
  }
  if (type === "click" || type === "contextmenu") {
    if (!press && now() > s.until) return;
    // a click the code makes, or a key, is no finger
    if (!press && (!e.isTrusted || (e as MouseEvent).detail === 0)) return;
    stop(e);
    e.preventDefault();
    if (type === "click") s.press = null;
    return;
  }
  if (!press) return;
  if (type === "pointerup" || type === "pointercancel") {
    const p = e as PointerEvent;
    if (p.pointerId !== press.id) return;
    s.until = Math.max(s.until, now() + (press.within ? CLICK_MS : QUIET_MS));
    setTimeout(() => s.press === press && (s.press = null), 0);
    if (press.house && !press.moved && type === "pointerup") {
      // the house lets go of the finger without a tap
      stop(e);
      path[0]?.dispatchEvent(new PointerEvent("pointercancel", { pointerId: p.pointerId, pointerType: p.pointerType, clientX: p.clientX, clientY: p.clientY, bubbles: true, composed: true }));
    } else if (!press.house) stop(e);
    return;
  }
  // mouse and touch events of the same press: a slider moves by them, a field takes the focus
  if (press.house) return;
  stop(e);
  if (type === "mousedown" || (type === "touchstart" && matches(path[0]!, "input,select,textarea,[role=slider]"))) e.preventDefault();
}

function listen(s: Shared): void {
  if (!s.listening && typeof window !== "undefined" && typeof window.addEventListener === "function") {
    s.listening = true;
    for (const type of TYPES) window.addEventListener(type, onPress, { capture: true, passive: false });
  }
}

/** Closes with a press beside `inside`, which does nothing else. Returns the release. */
export function tapOutside(inside: Inside, close: () => void): () => void {
  const s = shared();
  listen(s);
  const entry: Entry = { inside, close };
  s.open.push(entry);
  return () => {
    const i = s.open.indexOf(entry);
    if (i >= 0) s.open.splice(i, 1);
  };
}

/** The small windows of one part, by name: kept in step on every render, as BackLayers does for Back. */
export class OutsideTaps {
  private readonly off = new Map<string, () => void>();
  sync(name: string, open: boolean, root: ParentNode, sel: string, close: () => void): void {
    if (open === this.off.has(name)) return;
    this.off.get(name)?.();
    this.off.delete(name);
    if (open) this.off.set(name, tapOutside(() => [...root.querySelectorAll(sel)], close));
  }
  closeAll(): void {
    for (const off of this.off.values()) off();
    this.off.clear();
  }
}

/** Whatever comes up at this place in the next moment is not pressed by a finger that taps twice (the eye, #825). */
export function quietTaps(ms = QUIET_MS): void {
  const s = shared();
  listen(s);
  s.until = now() + ms;
}
(globalThis as Record<string, unknown>).__fp3dQuiet = quietTaps;
