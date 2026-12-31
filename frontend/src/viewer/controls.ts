// Orbit camera with inertia, pinch zoom, two-finger pan, taps and smooth flights.
// The owner calls update() each frame; it returns true while something still moves.

import { PerspectiveCamera, Vector3 } from "three";

export interface OrbitView {
  target: Vector3;
  radius: number;
  /** azimuth around +y, radians */
  theta: number;
  /** polar angle from +y, radians */
  phi: number;
}

/** The push of a SpaceMouse (#766, spacemouse.ts) at this moment, per second: radians, picture heights, an exponent. */
export interface Push {
  turn: number;
  tilt: number;
  x: number;
  y: number;
  zoom: number;
}

export interface ControlEvents {
  change(): void;
  tap(x: number, y: number): void;
  doubleTap(x: number, y: number): void;
  /** Press without moving for HOLD_MS; the following release is no tap. */
  hold(x: number, y: number): void;
  /** Pointer down: return true to take the pointer (drag an object instead of turning the view). */
  grab?(x: number, y: number, type: string): boolean;
  /** `free`: Alt is held (move without snapping, #143). */
  drag?(x: number, y: number, free?: boolean, shift?: boolean): void;
  drop?(): void;
  /** A second finger comes down during a drag: true gives the drag up, and both fingers move the view (#907). */
  yield?(): boolean;
  /**
   * A one-finger drag starts at (x, y) moving by (dx, dy): return true to take it as a swipe on an
   * object (dimming a lamp, moving a blind) instead of turning the view. Moves then report the
   * vertical distance from the start (pixels, down positive).
   */
  swipeStart?(x: number, y: number, dx: number, dy: number): boolean;
  swipeMove?(dy: number): void;
  swipeEnd?(): void;
  /** True: the wheel zooms to the pointer, not to the middle of the picture (the editor, #917). */
  aims?(): boolean;
  /** May the arrow and plus/minus keys steer the view now? (not while furnishing: there the arrows nudge the selection, #195) */
  keys?(): boolean;
  /** A mouse moving over the view with no button pressed, and the mouse leaving it. */
  hover?(x: number, y: number): void;
  leave?(): void;
}

const HOLD_MS = 500;
/** How far apart (px) the two taps of a double tap may be. */
const DOUBLE_TAP_PX = 40;
/** How far a finger on a label, a pin or a glass card travels before it turns the house instead (px, #1248). */
const GUEST_DRAG = 8;
/** A drag move waits for a frame at most this long; then it goes at once (frames stalled, see Viewer3D.invalidate). */
const DRAG_WAIT_MS = 100;
/**
 * A move or wheel event this old when it is handled waited out a freeze (building the house just after
 * opening, a slow tablet): it is dropped, not replayed – replayed, the view caught up seconds later and landed
 * somewhere else in the house (#712). A second, so a slow wall tablet (a frame of half a second) still turns.
 */
const STALE_MS = 1000;

/** The event waited longer than STALE_MS to be handled (timestamps on the performance clock, as all browsers now). */
export function stale(e: { timeStamp: number }, now: number): boolean {
  const age = now - e.timeStamp;
  return age > STALE_MS && age < 60_000;
}

const MIN_PHI = 0.12;
const MAX_PHI = 1.35;

/** One keyboard step of the view (#195): radians for turning, a factor for zooming, a share of the distance for moving. */
const KEY_TURN = Math.PI / 16;
const KEY_ZOOM = 0.85;
const KEY_MOVE = 0.1;
/** The 3D view's vertical field of view (degrees). */
export const BASE_FOV = 38;

/**
 * The vertical field of view (degrees) for looking through a camera whose horizontal field is `fov` degrees
 * (null: a wall camera 90, a dome 100; a 360 lens counts as unset). Clamped to 50..110 across, 38..85 up and down.
 */
export function lookFov(fov: number | null | undefined, ceiling: boolean, aspect: number): number {
  const across = Math.min(110, Math.max(50, fov && fov < 360 ? fov : ceiling ? 100 : 90)) * (Math.PI / 180);
  return Math.min(85, Math.max(BASE_FOV, (2 * Math.atan(Math.tan(across / 2) / aspect)) / (Math.PI / 180)));
}

/** One press of the on-screen turn buttons (#307): 15 degrees. */
export const NAV_TURN = Math.PI / 12;

/**
 * Where a key takes the view from `from`: arrows turn it (Shift: move it across the ground), plus and minus zoom;
 * null for any other key. Pure, for tests; `radius` stays inside min/max.
 */
export function keyView(key: string, shift: boolean, from: OrbitView, minRadius = 2, maxRadius = 80): Partial<OrbitView> | null {
  const arrow = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(key);
  if (arrow >= 0) {
    const dx = arrow === 1 ? 1 : arrow === 0 ? -1 : 0;
    const dy = arrow === 3 ? 1 : arrow === 2 ? -1 : 0;
    if (shift) {
      // across the ground: right/left along the view's right, up/down along its forward
      const step = from.radius * KEY_MOVE;
      const target = from.target.clone();
      target.x += (Math.cos(from.theta) * dx + Math.sin(from.theta) * dy) * step;
      target.z += (-Math.sin(from.theta) * dx + Math.cos(from.theta) * dy) * step;
      return { target };
    }
    return { theta: from.theta - dx * KEY_TURN, phi: clamp(from.phi + dy * KEY_TURN * 0.6, MIN_PHI, MAX_PHI) };
  }
  if (key === "+" || key === "=") return { radius: clamp(from.radius * KEY_ZOOM, minRadius, maxRadius) };
  if (key === "-" || key === "_") return { radius: clamp(from.radius / KEY_ZOOM, minRadius, maxRadius) };
  return null;
}

/** The pace of every flight of the view: slow, quick, slow. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class OrbitControls {
  view: OrbitView = { target: new Vector3(), radius: 16, theta: -0.6, phi: 0.85 };
  minRadius = 2;
  maxRadius = 80;
  /**
   * A drag with the left mouse button turns the view (default). Off (the editor's wall view): the left button is
   * kept for furniture, the middle and right buttons turn the view instead of panning it; fingers are unchanged.
   */
  leftDragTurns = true;
  /** 3D lock (idea from dlavrantonis' fork): the angle stays put – a drag moves the view, zooming still works. */
  angleLock = false;

  /** Null while the cap rests. */
  push: Push | null = null;
  private pushAt = 0;

  private pointers = new Map<number, { x: number; y: number; button: number; type: string }>();
  private velocity = { theta: 0, phi: 0 };
  private flight: { from: OrbitView; to: OrbitView; start: number; duration: number } | null = null;
  private down: { x: number; y: number; time: number; moved: boolean } | null = null;
  private lastTap = 0;
  /** Where the last tap was: a second one far from it is a tap of its own. */
  private lastAt = { x: 0, y: 0 };
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private held = false;
  /** An object is being dragged: moves go to events.drag instead of the camera. */
  private grabbing = false;
  /** The pointer that started the furniture drag; every other pointer is ignored until it lifts (#174). */
  private grabId: number | null = null;
  /**
   * The newest drag move not yet passed on: pointer moves come faster than frames (a 1000 Hz mouse), so one
   * per frame goes to events.drag. A move waiting longer than DRAG_WAIT_MS goes at once (a page whose frames stall).
   */
  private pendingDrag: [number, number, boolean, boolean] | null = null;
  private dragFrame = 0;
  private dragAskedAt = 0;
  /** A swipe on an object: vertical moves go to events.swipeMove. */
  private swiping: { startY: number } | null = null;
  private pinch: { dist: number; mid: [number, number] } | null = null;
  /**
   * The wheel's zoom still to come (#388), as a log of the distance: each notch adds to it and every frame takes the
   * share of it that 75 ms of an exponential ease-out takes (by the time since the last frame, so 30 and 60 frames a
   * second feel the same): most of a notch in about a sixth of a second, a run of notches adds up.
   */
  private zr = 0;
  /** When the wheel zoom last took a step. */
  private zt = 0;
  private readonly el: HTMLElement;
  private readonly camera: PerspectiveCamera;
  private readonly events: ControlEvents;
  private readonly listeners: [string, EventListener][] = [];
  private readonly guestListeners: [EventTarget, string, EventListener][] = [];
  /** Fingers down on an element over the picture (see watchGuests), and when one of them last zoomed. */
  private guests = new Map<number, { x: number; y: number; x0: number; y0: number; type: string; button: number; hit: EventTarget | undefined }>();
  private guestPinchAt = -1e9;

  constructor(el: HTMLElement, camera: PerspectiveCamera, events: ControlEvents) {
    this.el = el;
    this.camera = camera;
    this.events = events;
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.listeners.push([type, fn as EventListener]);
    };
    on("pointerdown", (e) => this.onDown(e));
    on("pointermove", (e) => {
      if (e.pointerType === "mouse" && !e.buttons && !this.pointers.size && this.events.hover) this.events.hover(...this.local(e));
      this.onMove(e);
    });
    on("pointerleave", (e) => {
      if (e.pointerType === "mouse") this.events.leave?.();
    });
    on("pointerup", (e) => this.onUp(e));
    on("pointercancel", (e) => this.onUp(e));
    // capture taken away (an alert, a window switch) without a pointerup: a furniture drag ends there, never stuck
    on("lostpointercapture", (e) => {
      if (this.grabbing && e.pointerId === this.grabId) this.onUp(e);
    });
    on("wheel", (e) => this.onWheel(e), { passive: false });
    on("contextmenu", (e) => e.preventDefault());
    on("keydown", (e) => this.onKey(e));
    this.watchGuests();
  }

  /**
   * Fingers on what lies over the picture (a floor's label, a pin, a glass card) count for a pinch as well. They never
   * reached the canvas, so with the house full of labels and pins two fingers rarely both met free picture and the
   * house could be turned but not zoomed. Such a finger is a guest: alone it does what its element does; with a second
   * finger down, both zoom and pan, and the element's own click is left out. (Ported from NeonPlan 3D 3.5.2.)
   */
  private watchGuests(): void {
    const host = this.el.parentElement;
    if (!host || typeof window === "undefined") return;
    const add = (target: EventTarget, type: string, fn: (e: PointerEvent) => void) => {
      target.addEventListener(type, fn as EventListener, true);
      this.guestListeners.push([target, type, fn as EventListener]);
    };
    // what is used with a pointer of its own: a field, a slider, a list that scrolls. The composed path, not the
    // target: inside a pop-up's shadow root (quick menu, device pop-up, room panel, zoom view) the target is the
    // pop-up itself, so a blind's slider counted as a finger on the picture and the house turned with it (#550).
    const first = (e: Event): EventTarget | undefined => (typeof e.composedPath === "function" ? e.composedPath()[0] : (e.target ?? undefined));
    const ownUse = (e: Event): boolean => {
      const path = typeof e.composedPath === "function" ? e.composedPath() : [];
      const nodes: EventTarget[] = path.length ? path : [];
      if (!path.length) for (let n = e.target as HTMLElement | null; n; n = n.parentElement) nodes.push(n);
      for (const t of nodes) {
        if (t === host || t === this.el) break;
        const n = t as HTMLElement;
        if (typeof n.tagName !== "string") continue; // a shadow root
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) || n.getAttribute?.("role") === "slider" || n.hasAttribute?.("data-own-pointer")) return true;
        if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
        // a row that scrolls sideways (the card's floor tabs, #548)
        if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
      }
      return false;
    };
    // the house has its own run-out. The browser's (after a hard swipe, for a second or more) took the next tap, wherever
    // it was, only to stop itself: no click, so the floors opened at the second tap (#933)
    const still = ((e: Event) => {
      if (this.pointers.size && e.cancelable) e.preventDefault();
    }) as EventListener;
    host.addEventListener("touchmove", still, { capture: true, passive: false });
    this.guestListeners.push([host, "touchmove", still]);
    add(host, "pointerdown", (e) => {
      if ((e.pointerType !== "touch" && e.pointerType !== "mouse") || e.target === this.el || this.grabbing || this.swiping) return;
      if (ownUse(e)) return;
      this.guests.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, type: e.pointerType, button: e.button, hit: first(e) });
      this.joinGuests();
    });
    // the wheel over a pin, a name or a glass card zooms the house: it never reached the picture, so zooming stopped
    // wherever the pointer happened to rest (#1271)
    add(host, "wheel", ((e: WheelEvent) => {
      if (e.target === this.el || this.grabbing || this.swiping || ownUse(e)) return;
      this.onWheel(e);
    }) as unknown as (e: PointerEvent) => void);
    add(window as unknown as EventTarget, "pointermove", (e) => {
      const g = this.guests.get(e.pointerId);
      if (!g) return;
      // an element that took the pointer for itself (a time bar's handle, a panel's title bar, the walk stick) drags
      // its own thing: the finger is no guest of the house (#550). A finger is always held by the element it first
      // touched (implicit capture), so for touch only another element's capture counts.
      const now = first(e) as Element | undefined;
      if (now && now !== this.el && !this.pointers.has(e.pointerId) && now.hasPointerCapture?.(e.pointerId) && (g.type === "mouse" || now !== g.hit)) {
        this.guests.delete(e.pointerId);
        return;
      }
      g.x = e.clientX;
      g.y = e.clientY;
      if (this.pointers.has(e.pointerId)) this.onMove(e);
      else this.dragGuest(e, g);
    });
    const up = (e: PointerEvent) => {
      if (!this.guests.delete(e.pointerId) || !this.pointers.delete(e.pointerId)) return;
      if (this.pointers.size < 2) this.pinch = null;
      this.guestPinchAt = performance.now();
      this.events.change();
    };
    add(window as unknown as EventTarget, "pointerup", up);
    add(window as unknown as EventTarget, "pointercancel", up);
    // the element under a finger that zoomed is not tapped
    add(host, "click", ((e: Event) => {
      if (performance.now() - this.guestPinchAt > 500) return;
      e.stopPropagation();
      e.preventDefault();
    }) as unknown as (e: PointerEvent) => void);
  }

  /**
   * One finger that began on a label, a pin or a glass card and then travels: it turns the house, like a finger on
   * free picture. Such a drag belonged to nobody before, and on a phone the browser took it for its own "back" swipe
   * – a small sideways move over a pin and the dashboard was back instead of the house turning (#1248). The
   * element's own click is left out once the finger has travelled.
   */
  private dragGuest(e: PointerEvent, g: { x0: number; y0: number; type: string; button: number }): void {
    if (this.grabbing || this.swiping || this.pointers.size || this.guests.size !== 1) return;
    // the mouse only drags while a button is held; a finger is always down
    if (g.type === "mouse" && e.buttons === 0) return;
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < GUEST_DRAG) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: g.button, type: g.type });
    this.flight = null;
    this.velocity = { theta: 0, phi: 0 };
    clearTimeout(this.holdTimer);
    this.held = false;
    this.down = null;
    this.guestPinchAt = performance.now();
    this.events.change();
  }

  /** Two fingers down, at least one of them a guest: the guests join the pinch. */
  private joinGuests(): void {
    if (!this.guests.size || this.grabbing || this.swiping) return;
    const waiting = [...this.guests].filter(([id]) => !this.pointers.has(id));
    if (!waiting.length || this.pointers.size + waiting.length < 2) return;
    for (const [id, g] of waiting) this.pointers.set(id, { x: g.x, y: g.y, button: 0, type: "touch" });
    this.flight = null;
    this.velocity = { theta: 0, phi: 0 };
    clearTimeout(this.holdTimer);
    this.held = false;
    this.down = null;
    this.pinch = this.pinchState();
    this.guestPinchAt = performance.now();
  }

  /** A zoom or pan button (#297): the same moves as the keys, plain arrows moving the view across the ground. */
  nudge(act: "in" | "out" | "left" | "right" | "up" | "down" | "turnLeft" | "turnRight"): void {
    if (act === "turnLeft" || act === "turnRight") {
      // round the point the view looks at, from where the last flight is headed so presses add up (#307)
      this.flyTo({ theta: this.goal.theta + (act === "turnLeft" ? NAV_TURN : -NAV_TURN) }, 220);
      return;
    }
    const key = act === "in" ? "+" : act === "out" ? "-" : act === "left" ? "ArrowLeft" : act === "right" ? "ArrowRight" : act === "up" ? "ArrowUp" : "ArrowDown";
    const to = keyView(key, act !== "in" && act !== "out", this.goal, this.minRadius, this.maxRadius);
    if (to) this.flyTo(to, 160);
  }

  /** Arrow keys turn the view, Shift+arrows move it, plus and minus zoom (#195): the canvas takes the focus for it. */
  private onKey(e: KeyboardEvent): void {
    if (e.target !== this.el || e.ctrlKey || e.metaKey || e.altKey || this.grabbing) return;
    if (this.events.keys && !this.events.keys()) return;
    const to = keyView(e.key, e.shiftKey, this.goal, this.minRadius, this.maxRadius);
    if (!to) return;
    e.preventDefault();
    // a flight from where the last one is headed, so a held key keeps on turning
    this.flyTo(to, 160);
  }

  dispose(): void {
    clearTimeout(this.holdTimer);
    this.cancelDragFrame();
    this.pendingDrag = null;
    for (const [type, fn] of this.listeners) this.el.removeEventListener(type, fn);
    for (const [target, type, fn] of this.guestListeners) target.removeEventListener(type, fn, true);
  }

  /** A finger or the mouse holds the view, or a flight runs (an automatic orbit waits meanwhile). */
  get active(): boolean {
    return this.busy || !!this.push;
  }

  /** The house goes where the cap is pushed (#766), within the limits of a drag; a finger on the view goes first. */
  private pushed(now: number): boolean {
    const p = this.pointers.size ? null : this.push;
    const s = p && this.pushAt ? Math.min(100, now - this.pushAt) / 1000 : 1 / 60;
    this.pushAt = p ? now : 0;
    if (!p) return false;
    this.flight = null;
    this.velocity = { theta: 0, phi: 0 };
    this.zr = 0;
    if (!this.angleLock) {
      this.view.theta += p.turn * s;
      this.view.phi = clamp(this.view.phi + p.tilt * s, MIN_PHI, MAX_PHI);
    }
    const h = (this.el.clientHeight || 1) * s;
    this.pan(-p.x * h, p.y * h);
    this.zoom(Math.exp(p.zoom * s));
    return true;
  }

  /** Apply the view to the camera. Returns true while inertia or a flight is running. */
  update(now: number): boolean {
    let active = this.pushed(now);
    if (this.flight) {
      const { from, to, start, duration } = this.flight;
      const t = Math.min(1, (now - start) / duration);
      const k = ease(t);
      this.view.target.lerpVectors(from.target, to.target, k);
      this.view.radius = from.radius + (to.radius - from.radius) * k;
      this.view.theta = from.theta + (to.theta - from.theta) * k;
      this.view.phi = from.phi + (to.phi - from.phi) * k;
      if (t >= 1) this.flight = null;
      active = true;
    } else if (this.pointers.size === 0 && (Math.abs(this.velocity.theta) > 1e-4 || Math.abs(this.velocity.phi) > 1e-4)) {
      this.view.theta += this.velocity.theta;
      this.view.phi = clamp(this.view.phi + this.velocity.phi, MIN_PHI, MAX_PHI);
      this.velocity.theta *= 0.9;
      this.velocity.phi *= 0.9;
      active = true;
    }
    if (this.zr) {
      const step = Math.abs(this.zr) < 1e-4 ? this.zr : this.zr * (1 - Math.exp(-Math.min(100, now - this.zt) / 75));
      this.zt = now;
      const was = this.view.radius;
      const at = this.aim && this.groundAt(...this.aim);
      this.zoom(Math.exp(step));
      // what the pointer is on stays under it
      if (at) this.view.target.lerp(at, 1 - this.view.radius / was);
      this.zr -= step;
      active = true;
    }
    const { target, radius, theta, phi } = this.view;
    this.camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    this.camera.lookAt(target);
    return active;
  }

  /** `saved`: a start view saved for the house, a floor or a room – its angle applies even under the 3D lock (#645). */
  flyTo(to: Partial<OrbitView>, duration = 700, saved = false): void {
    const from = { ...this.view, target: this.view.target.clone() };
    // take the short way round
    let theta = to.theta ?? from.theta;
    while (theta - from.theta > Math.PI) theta -= 2 * Math.PI;
    while (theta - from.theta < -Math.PI) theta += 2 * Math.PI;
    // locked: the flight moves and zooms, the angle stays
    const target = this.angleLock && !saved
      ? { target: (to.target ?? from.target).clone(), radius: to.radius ?? from.radius, theta: from.theta, phi: from.phi }
      : { target: (to.target ?? from.target).clone(), radius: to.radius ?? from.radius, theta, phi: to.phi ?? from.phi };
    this.velocity = { theta: 0, phi: 0 };
    this.zr = 0;
    if (duration <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.view = target;
      this.flight = null;
    } else {
      this.flight = { from, to: target, start: performance.now(), duration };
    }
    this.events.change();
  }

  /** The view stood still for a moment (an opened floor's programs, #918): the flight begins now, not halfway. */
  restartFlight(): void {
    if (this.flight) this.flight.start = performance.now();
  }

  /** Where the view is headed: the end of a running flight, else where it stands. */
  get goal(): OrbitView {
    const v = this.flight?.to ?? this.view;
    // a wheel zoom on its way ends where its steps add up to
    return { ...v, radius: v.radius * Math.exp(this.zr), target: v.target.clone() };
  }

  /** The press of this tap came while the camera flew. */
  cutFlight = false;
  /** When the finger came down; a busy device handles it later. */
  pressedAt = 0;

  get busy(): boolean {
    return this.flight !== null || this.pointers.size > 0;
  }

  /** Nothing moves the view: no finger, no flight, no glide or zoom that runs out. */
  get still(): boolean {
    return !this.active && !this.zr && Math.abs(this.velocity.theta) < 1e-4 && Math.abs(this.velocity.phi) < 1e-4;
  }

  private local(e: MouseEvent): [number, number] {
    const rect = this.el.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  /** A pointer that went down on an element over the picture is used as if it went down on the picture: a device's pin
   *  is dragged (#643; the pins are no children of the canvas, so its own listener never sees them). */
  take(e: PointerEvent): void {
    this.guests.delete(e.pointerId);
    this.onDown(e);
  }

  private onDown(e: PointerEvent): void {
    // a second finger must not take over (or end) a furniture drag, unless its owner gives it up for a zoom
    if (this.grabbing) {
      if (e.pointerType !== "touch" || !this.events.yield?.()) return;
      this.letGo();
    }
    this.el.setPointerCapture(e.pointerId);
    if (this.pointers.size === 0 && e.button === 0 && this.events.grab && this.events.grab(...this.local(e), e.pointerType)) {
      this.grabbing = true;
      this.grabId = e.pointerId;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, type: e.pointerType });
      this.flight = null;
      this.velocity = { theta: 0, phi: 0 };
      return;
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, type: e.pointerType });
    // a press stops the camera; a tap still knows that it was on its way (#803)
    this.cutFlight = this.flight !== null;
    this.pressedAt = e.timeStamp;
    this.flight = null;
    this.velocity = { theta: 0, phi: 0 };
    clearTimeout(this.holdTimer);
    this.held = false;
    if (this.pointers.size === 1) {
      this.down = { x: e.clientX, y: e.clientY, time: performance.now(), moved: false };
      const rect = this.el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.holdTimer = setTimeout(() => {
        if (!this.down || this.down.moved || this.pointers.size !== 1) return;
        this.held = true;
        this.events.hold(x, y);
      }, HOLD_MS);
    } else {
      this.down = null;
      this.pinch = this.pinchState();
    }
    // a finger already resting on a label or a pin makes this a pinch
    this.joinGuests();
  }

  private onMove(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (this.grabbing) {
      if (e.pointerId !== this.grabId) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.events.drag) this.queueDrag(...this.local(e), e.altKey, e.shiftKey);
      return;
    }
    if (stale(e, performance.now()) && !this.swiping) {
      // only the position is taken: the next fresh move continues from here
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.pointers.size > 1) this.pinch = this.pinchState();
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (this.swiping) {
      this.events.swipeMove?.(e.clientY - this.swiping.startY);
      return;
    }
    if (this.down && !this.down.moved && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) {
      this.down.moved = true;
      clearTimeout(this.holdTimer);
      const rect = this.el.getBoundingClientRect();
      if (
        this.pointers.size === 1 &&
        p.button === 0 &&
        !e.shiftKey &&
        this.events.swipeStart?.(this.down.x - rect.left, this.down.y - rect.top, e.clientX - this.down.x, e.clientY - this.down.y)
      ) {
        this.swiping = { startY: this.down.y };
        this.velocity = { theta: 0, phi: 0 };
        this.events.swipeMove?.(e.clientY - this.down.y);
        return;
      }
    }
    if (this.pointers.size === 1) {
      if (this.down && !this.down.moved) {
        p.x = e.clientX;
        p.y = e.clientY;
        return;
      }
      const mouse = p.type === "mouse";
      if (mouse && !this.leftDragTurns && p.button === 0) {
        p.x = e.clientX;
        p.y = e.clientY;
        return;
      }
      const pan = this.angleLock || ((p.button === 1 || p.button === 2 || e.shiftKey) && (this.leftDragTurns || !mouse));
      if (pan) this.pan(dx, dy);
      else {
        const h = this.el.clientHeight || 1;
        const dTheta = (-dx / h) * 3.2;
        const dPhi = (-dy / h) * 2.4;
        this.view.theta += dTheta;
        this.view.phi = clamp(this.view.phi + dPhi, MIN_PHI, MAX_PHI);
        this.velocity = { theta: dTheta, phi: dPhi };
      }
      p.x = e.clientX;
      p.y = e.clientY;
    } else {
      p.x = e.clientX;
      p.y = e.clientY;
      const now = this.pinchState();
      if (this.pinch && now) {
        this.zoom(this.pinch.dist / Math.max(1, now.dist));
        this.pan(now.mid[0] - this.pinch.mid[0], now.mid[1] - this.pinch.mid[1]);
      }
      this.pinch = now;
    }
    this.events.change();
  }

  /** A drag move, passed on with the next frame (only the newest of the moves before it). */
  private queueDrag(x: number, y: number, free: boolean, shift: boolean): void {
    this.pendingDrag = [x, y, free, shift];
    const raf = globalThis.requestAnimationFrame;
    // no frames to wait for (tests, a worker), or frames stalled: at once
    if (!raf || (this.dragFrame && performance.now() - this.dragAskedAt > DRAG_WAIT_MS)) return this.flushDrag();
    if (this.dragFrame) return;
    this.dragAskedAt = performance.now();
    this.dragFrame = raf(() => {
      this.dragFrame = 0;
      this.flushDrag();
    });
  }

  /** The drag is over without a drop; its pointer moves the view from here on. */
  private letGo(): void {
    this.cancelDragFrame();
    this.pendingDrag = null;
    this.grabbing = false;
    this.grabId = null;
  }

  /** The drag was taken back (Escape): what the pointer still does until it lifts means nothing. */
  cancelGrab(): void {
    if (!this.grabbing) return;
    if (this.grabId !== null) this.pointers.delete(this.grabId);
    this.letGo();
  }

  private flushDrag(): void {
    this.cancelDragFrame();
    const p = this.pendingDrag;
    this.pendingDrag = null;
    if (p && this.grabbing && this.events.drag) this.events.drag(...p);
  }

  private cancelDragFrame(): void {
    if (this.dragFrame) globalThis.cancelAnimationFrame?.(this.dragFrame);
    this.dragFrame = 0;
  }

  private onUp(e: PointerEvent): void {
    if (!this.pointers.has(e.pointerId)) return;
    if (this.grabbing) {
      if (e.pointerId !== this.grabId) return;
      // the last move counts: it goes before the drop
      this.flushDrag();
      this.grabbing = false;
      this.grabId = null;
      this.pointers.delete(e.pointerId);
      this.events.drop?.();
      return;
    }
    const released = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (this.swiping) {
      this.swiping = null;
      this.down = null;
      this.events.swipeEnd?.();
      return;
    }
    if (this.pointers.size < 2) this.pinch = null;
    clearTimeout(this.holdTimer);
    if (this.held) {
      this.held = false;
      this.down = null;
    } else if (this.down && !this.down.moved && e.type === "pointerup" && performance.now() - this.down.time < 400) {
      const rect = this.el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const now = performance.now();
      if (released?.button === 2 && released.type === "mouse") {
        // a right click that did not drag acts like a long press (#272): a light's card, a device's details
        this.lastTap = 0;
        this.events.hold(x, y);
      } else if (now - this.lastTap < 320 && Math.hypot(x - this.lastAt.x, y - this.lastAt.y) < DOUBLE_TAP_PX) {
        this.lastTap = 0;
        this.events.doubleTap(x, y);
      } else {
        this.lastTap = now;
        this.lastAt = { x, y };
        this.events.tap(x, y);
      }
    }
    if (this.pointers.size === 0) this.down = null;
    this.events.change();
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    if (stale(e, performance.now())) return;
    this.flight = null;
    if (!this.zr) this.zt = performance.now();
    this.zr += e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015);
    this.aim = this.events.aims?.() ? this.local(e) : null;
    this.events.change();
  }

  /** The point of the wheel's zoom (px); null: the middle of the picture. */
  private aim: [number, number] | null = null;

  /** Where a point of the picture is at the height the camera looks at; not so far away that a turn of the wheel leaves the house. */
  private groundAt(x: number, y: number): Vector3 | null {
    const { target, radius } = this.view;
    const eye = this.camera.position;
    const d = new Vector3((x / (this.el.clientWidth || 1)) * 2 - 1, 1 - (y / (this.el.clientHeight || 1)) * 2, 0.5).unproject(this.camera).sub(eye);
    const t = d.y < -1e-4 ? (target.y - eye.y) / d.y : -1;
    if (t <= 0) return null;
    const to = d.multiplyScalar(t).add(eye).sub(target);
    return to.clampLength(0, radius * 1.5).add(target);
  }

  private zoom(factor: number): void {
    this.view.radius = clamp(this.view.radius * factor, this.minRadius, this.maxRadius);
  }

  private pan(dx: number, dy: number): void {
    const h = this.el.clientHeight || 1;
    const perPixel = (2 * this.view.radius * Math.tan((this.camera.fov * Math.PI) / 360)) / h;
    const right = new Vector3(Math.cos(this.view.theta), 0, -Math.sin(this.view.theta));
    const forward = new Vector3(-Math.sin(this.view.theta), 0, -Math.cos(this.view.theta));
    this.view.target.addScaledVector(right, -dx * perPixel);
    this.view.target.addScaledVector(forward, (dy * perPixel) / Math.max(0.35, Math.cos(this.view.phi)));
  }

  private pinchState(): { dist: number; mid: [number, number] } | null {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return null;
    const [a, b] = pts;
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] };
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
