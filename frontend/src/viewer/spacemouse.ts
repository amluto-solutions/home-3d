// Moves the house with a SpaceMouse, the knob one pushes, turns and tilts (#766, after a proposal by Sven30000 for
// NeonPlan 3D, MIT). The browser reads it over WebHID, in Chrome and Edge on a computer. This is a chunk of its own: it is
// loaded only while this device's setting is on (spacemouse-on.ts).
//
// Only a multi-axis controller is ever opened. It moves the view that was used last, while the page is visible and has
// the focus. At rest nothing is drawn. The limits of the view (angle, distance, the 3D lock) are the controls' own.

import type { Push } from "./controls.ts";

/** The six axes as the cap gives them, -1 to 1: right, towards you and down; tilt, roll and twist round those. */
export interface Axes {
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
}

/** What WebHID gives of a device, as far as it is used here. */
export interface HidDevice extends EventTarget {
  opened: boolean;
  productName?: string;
  collections: readonly { usagePage?: number; usage?: number }[];
  open(): Promise<void>;
  close(): Promise<void>;
  forget?(): Promise<void>;
}
export interface Hid extends EventTarget {
  getDevices(): Promise<HidDevice[]>;
  requestDevice(o: { filters: { usagePage: number; usage: number }[] }): Promise<HidDevice[]>;
}
interface InputReport extends Event {
  reportId: number;
  data: DataView;
}

/** A view that can be moved: its element and what draws in it now (none yet, 3D, or the 2D plan, which has no `steer`). */
type Viewer = () => { steer?(push: Push | null): void } | null | undefined;

const REST: Axes = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0 };
/** The cap's full travel in its own counts. */
const FULL = 350;
/** Less than this share of the travel is a hand resting on the cap. */
const DEAD = 0.06;
/** The device repeats its position while the cap is held; no word for this long means it was let go or pulled out. */
const IDLE_MS = 250;
/** At full travel, per second: turn and tilt in radians, moves in heights of the picture, zoom as an exponent. */
const TURN = 1.8;
const TILT = 1;
const MOVE = 0.9;
const ZOOM = 1.4;

/** Multi-axis controller: the "Generic Desktop" page, usage 8. A mouse or a keyboard of the same maker is none. */
export const FILTER = { usagePage: 1, usage: 8 };
export const isSpaceMouse = (d: Pick<HidDevice, "collections">): boolean => d.collections.some((c) => c.usagePage === FILTER.usagePage && c.usage === FILTER.usage);

/**
 * One report: 1 is the push, on newer devices with the turn after it; 2 is the turn. Six 16 bit numbers. Null for any
 * other report (the keys, the battery) and for one that is too short.
 */
export function readReport(id: number, data: DataView): Partial<Axes> | null {
  const n = (i: number) => Math.max(-1, Math.min(1, data.getInt16(i * 2, true) / FULL));
  if (id === 1 && data.byteLength >= 12) return { tx: n(0), ty: n(1), tz: n(2), rx: n(3), ry: n(4), rz: n(5) };
  if (id === 1 && data.byteLength >= 6) return { tx: n(0), ty: n(1), tz: n(2) };
  if (id === 2 && data.byteLength >= 6) return { rx: n(0), ry: n(1), rz: n(2) };
  return null;
}

/** Nothing near the middle, then slowly more: small pushes are for small moves. */
export function curve(v: number): number {
  const a = Math.abs(v);
  return a <= DEAD ? 0 : Math.sign(v) * ((a - DEAD) / (1 - DEAD)) ** 1.5;
}

/** The axes as a push on the view, null at rest. `other`: turning and tilting go the other way. */
export function pushOf(a: Axes, other = false): Push | null {
  const way = other ? -1 : 1;
  const p: Push = { turn: way * TURN * curve(a.rz), tilt: -way * TILT * curve(a.rx), x: MOVE * curve(a.tx), y: -MOVE * curve(a.ty), zoom: -ZOOM * curve(a.tz) };
  return p.turn || p.tilt || p.x || p.y || p.zoom ? p : null;
}

interface View {
  el: HTMLElement;
  viewer: Viewer;
}

const views: View[] = [];
/** The view that was used last. */
let last: View | null = null;
/** The view that is being moved now. */
let moving: View | null = null;
let axes: Axes = { ...REST };
let other = false;
let idle: ReturnType<typeof setTimeout> | undefined;
let toldAt = -Infinity;
const open = new Set<HidDevice>();
const hid = (): Hid | undefined => (navigator as { hid?: Hid }).hid;

const shows = (v: View): boolean => v.el.checkVisibility?.() ?? v.el.isConnected;

function move(push: Push | null): void {
  const to = push ? ((last && shows(last) ? last : views.find(shows)) ?? null) : null;
  if (moving && moving !== to) moving.viewer()?.steer?.(null);
  moving = to;
  to?.viewer()?.steer?.(push);
  // a wall tablet's wait and the screensaver start again, as after a turn of the wheel
  if (to && performance.now() - toldAt > 1000) {
    toldAt = performance.now();
    to.el.dispatchEvent(new Event("wheel", { bubbles: true, composed: true }));
  }
}

/** The cap was let go, the device pulled out, or the page is not the one in use. */
const rest = (): void => {
  clearTimeout(idle);
  idle = undefined;
  axes = { ...REST };
  move(null);
};

const onReport = (e: Event): void => {
  const { reportId, data } = e as InputReport;
  const read = readReport(reportId, data);
  if (!read) return;
  if (document.hidden || !document.hasFocus()) {
    if (moving) rest();
    return;
  }
  Object.assign(axes, read);
  const push = pushOf(axes, other);
  clearTimeout(idle);
  idle = push ? setTimeout(rest, IDLE_MS) : undefined;
  if (push || moving) move(push);
};

/** The maker's driver turns pushes into turns of the wheel: those would move the house twice. */
const onWheel = (e: Event): void => {
  if (!idle || !e.isTrusted) return;
  e.preventDefault();
  e.stopPropagation();
};

async function take(d: HidDevice): Promise<void> {
  if (!isSpaceMouse(d) || open.has(d)) return;
  open.add(d);
  try {
    if (!d.opened) await d.open();
    // given up while it opened
    if (!open.has(d)) return void (await d.close());
    d.addEventListener("inputreport", onReport);
  } catch (err) {
    open.delete(d);
    console.warn("Home 3D: the SpaceMouse could not be opened", err);
  }
}

function drop(d: HidDevice): void {
  if (!open.delete(d)) return;
  d.removeEventListener("inputreport", onReport);
  rest();
  if (d.opened) void d.close().catch(() => undefined);
}

const onPlug = (e: Event): void => void take((e as Event & { device: HidDevice }).device);
const onUnplug = (e: Event): void => drop((e as Event & { device: HidDevice }).device);
const onSetting = (): void => {
  try {
    other = localStorage.getItem("home3d.spacemouse_other") === "1";
  } catch {
    // no storage: as it comes
  }
};
const onHide = (): void => void (document.hidden && rest());

function listen(on: boolean): void {
  const way = on ? "addEventListener" : "removeEventListener";
  hid()?.[way]("connect", onPlug);
  hid()?.[way]("disconnect", onUnplug);
  window[way]("blur", rest);
  window[way]("device-change", onSetting);
  window[way]("storage", onSetting);
  document[way]("visibilitychange", onHide);
}

/** The view `viewer` draws in `el` follows the SpaceMouse until the function given back is called. The last one gives the device back. */
export function steer(el: HTMLElement, viewer: Viewer): () => void {
  const view: View = { el, viewer };
  const used = () => (last = view);
  const uses = ["pointerdown", "keydown", "wheel"];
  for (const type of uses) el.addEventListener(type, used, { capture: true, passive: true });
  el.addEventListener("wheel", onWheel, { capture: true, passive: false });
  if (views.push(view) === 1) {
    onSetting();
    listen(true);
    void hid()
      ?.getDevices()
      .then((all) => views.length && all.forEach((d) => void take(d)));
  }
  return () => {
    const i = views.indexOf(view);
    if (i < 0) return;
    if (moving === view) rest();
    views.splice(i, 1);
    if (last === view) last = null;
    for (const type of uses) el.removeEventListener(type, used, { capture: true });
    el.removeEventListener("wheel", onWheel, { capture: true });
    if (views.length) return;
    listen(false);
    [...open].forEach(drop);
  };
}
