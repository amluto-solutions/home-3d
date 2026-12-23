// Looking around with the mouse in a walk, without a button held (#768): the browser lends the page the mouse (pointer
// lock). Only after a press of the walk's button. Whatever comes over the walk, and Escape, gives it back; a mouse that
// the browser hands over too late goes straight back.

/** After Escape the browser refuses to lend the mouse again for a little more than a second (ms). */
const AGAIN_MS = 1300;
/** An Escape this soon after the browser took the mouse back is the one that did it (ms). */
const SAME_PRESS_MS = 250;
/** A single move further than this is a fault of the browser, not of a hand (px). */
const MOST = 200;

export interface MouseEvents {
  /** The mouse moved this far (px). */
  look(dx: number, dy: number): void;
  /** Caught (true) or free again. */
  caught(on: boolean): void;
  /** The browser said no: dragging goes on working. */
  refused(): void;
}

export class MouseLook {
  caught = false;
  private readonly surface: HTMLElement;
  private readonly root: ShadowRoot | Document;
  private readonly on: MouseEvents;
  /** One asked for the mouse and nothing has taken that back since. */
  private wanted = false;
  /** When the browser took it back without us. */
  private lostAt = -Infinity;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private off: (() => void)[] = [];

  constructor(surface: HTMLElement, view: HTMLElement, on: MouseEvents) {
    this.surface = surface;
    this.root = surface.getRootNode() as ShadowRoot | Document;
    this.on = on;
    const free = () => this.free();
    const add = (t: EventTarget, type: string, fn: (e: never) => void, capture = false) => {
      t.addEventListener(type, fn as EventListener, capture);
      this.off.push(() => t.removeEventListener(type, fn as EventListener, capture));
    };
    add(document, "pointerlockchange", () => this.changed());
    add(document, "pointerlockerror", () => this.no());
    add(surface, "mousemove", (e: MouseEvent) => {
      if (!this.caught) return;
      const part = (d: number) => (Math.abs(d) > MOST ? 0 : d);
      this.on.look(part(e.movementX), part(e.movementY));
    });
    add(surface, "contextmenu", (e: Event) => this.caught && e.preventDefault());
    // a window of ours over the walk, Home Assistant's details or a dialog of its own, anything else that takes the focus
    add(view, "window-open", free);
    add(window, "hass-more-info", free);
    add(window, "show-dialog", free);
    add(document, "focusin", (e: FocusEvent) => {
      if (!e.composedPath().includes(view)) this.free();
    });
    // the page is left, or the 3D view lost its picture
    add(window, "blur", free);
    add(document, "visibilitychange", () => document.hidden && this.free());
    add(this.root, "webglcontextlost", free, true);
  }

  /** Whether this browser can lend the mouse, and there is one (or a touchpad). */
  static able(surface: HTMLElement): boolean {
    return typeof surface.requestPointerLock === "function" && typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  /** Asks for the mouse. Right after an Escape the browser says no, so the question waits that long. */
  catch(): void {
    if (this.caught || this.wanted) return;
    this.wanted = true;
    clearTimeout(this.timer);
    const wait = this.lostAt + AGAIN_MS - performance.now();
    if (wait > 0) this.timer = setTimeout(() => this.ask(), wait);
    else this.ask();
  }

  private ask(): void {
    if (!this.wanted) return;
    try {
      // (older browsers give no promise back, only the events)
      const asked = this.surface.requestPointerLock() as unknown as Promise<void> | undefined;
      asked?.catch?.(() => this.no());
    } catch {
      this.no();
    }
  }

  private no(): void {
    if (!this.wanted || this.caught) return;
    this.wanted = false;
    this.on.refused();
  }

  /** The mouse belongs to the browser again. */
  free(): void {
    this.wanted = false;
    clearTimeout(this.timer);
    if (!this.caught) return;
    this.set(false);
    document.exitPointerLock();
  }

  private changed(): void {
    const inner = this.root.pointerLockElement;
    // (a browser that does not say it for a shadow root: the page's own answer)
    const now = inner === undefined ? !!document.pointerLockElement : inner === this.surface;
    if (now && !this.wanted) return document.exitPointerLock();
    if (now === this.caught) return;
    if (!now) {
      this.wanted = false;
      this.lostAt = performance.now();
    }
    this.set(now);
  }

  private set(on: boolean): void {
    this.caught = on;
    this.on.caught(on);
  }

  /** An Escape press that is for the mouse: it frees it, or is the one with which the browser has just freed it. */
  escape(): boolean {
    if (!this.caught) return performance.now() - this.lostAt < SAME_PRESS_MS;
    this.free();
    return true;
  }

  dispose(): void {
    this.free();
    for (const off of this.off) off();
    this.off = [];
  }
}
