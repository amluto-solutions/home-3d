// "Washing machine off · Undo" (#809): one small message over everything for 6 seconds after a switch, with the way back.
// One per page, whoever switched: a device's sheet, a room's list, the first screen, a tap on a lamp in the picture.
//
//   switchUndo(hass, ids, "off", { from: this })   switches ("on", "off", or a call of its own) and offers Undo: a lamp
//                                                  gets its brightness and colour back, a blind its position, heating its
//                                                  temperature. `text`: other words than "Lamp off" / "5 lights off"
//   offerUndo({ text, undo, from })                the message alone, for anything else that can be taken back; without
//                                                  `undo` it only says what happened
//   ms: 10000                                      it stays longer (a changed setting: changes.ts calls this for all of them)
//   quiet: true (either of them)                   nothing is drawn: a button of the caller turns into "Undo" at its place
//                                                  A page that offers its own Undo for a setting it changes needs no
//                                                  more: changes.ts sees the offer and shows none of its own
//   undoNow()                                      what such a button calls
//   UNDO_EVENT (on window)                         detail { id, open, undone, ids }: a message came (open), or went, by
//                                                  itself or by Undo (undone)
//   undoClear(() => elements)                      what stands at the bottom (the tab bar, a sheet, the clock): the
//                                                  message stays above it. Returns the release
//
// `from` is any element of the part that switched: the message takes its colours. No Undo opens a lock. The state lives
// on globalThis: bundles carry copies of this module. Without a page (tests) it switches and only sends the event.

import { announce } from "./announce.ts";
import { cleanName } from "./names.ts";
import { errorText, showFailure } from "./failure.ts";
import { translate } from "./i18n.ts";
import { markLanguage } from "./text-direction.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export const UNDO_EVENT = "home3d-undo";
export const UNDO_MS = 6000;

export interface UndoCall {
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

export interface UndoOffer {
  text: string;
  /** Missing: the message only tells. */
  undo?: () => void;
  from?: Element | null;
  /** Nothing is drawn: a button of the caller turns into "Undo" at its own place. Screen readers and UNDO_EVENT hear it as always. */
  quiet?: boolean;
  /** How long it stays (ms), when not UNDO_MS. */
  ms?: number;
  /** When it came; set by offerUndo(). */
  at?: number;
  /** The entities it is about, for UNDO_EVENT. */
  ids?: readonly string[];
}

export interface UndoDetail {
  id: number;
  open: boolean;
  undone: boolean;
  ids: readonly string[];
}

interface Shared {
  next: number;
  now: (UndoOffer & { id: number }) | null;
  timer: ReturnType<typeof setTimeout> | undefined;
  clear: Set<() => Element | Iterable<Element> | null | undefined>;
  el: HTMLElement | null;
  /** What was pressed last: the row the message is about, mostly. */
  pressed?: Element | null;
  /** Gives the page below its own foot back. */
  settle?: (() => void) | null;
}
const shared = (): Shared => ((globalThis as Record<string, unknown>).__home3dUndo ??= { next: 1, now: null, timer: undefined, clear: new Set(), el: null }) as Shared;

// --- what puts a device back ---

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** A lit lamp's own light: its brightness and its colour by the way it makes it. */
function lightData(a: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  if (num(a.brightness)) data.brightness = a.brightness;
  const mode = a.color_mode;
  if (mode === "color_temp") {
    if (num(a.color_temp_kelvin)) data.color_temp_kelvin = a.color_temp_kelvin;
  } else if (mode === "rgbw" || mode === "rgbww") {
    if (Array.isArray(a[`${mode}_color`])) data[`${mode}_color`] = a[`${mode}_color`];
  } else if (mode === "hs" || mode === "rgb" || mode === "xy") {
    const key = [`${mode}_color`, "hs_color", "rgb_color", "xy_color"].find((k) => Array.isArray(a[k]));
    if (key) data[key] = a[key];
  }
  return data;
}

/** The calls that bring one device back to the state it has now; none when it cannot be told, or must not be (a lock stays shut). */
export function restoreCalls(st: HassEntity | undefined): UndoCall[] {
  if (!st || st.state === "unavailable" || st.state === "unknown") return [];
  const id = st.entity_id;
  const domain = id.slice(0, id.indexOf("."));
  const a = st.attributes;
  const call = (service: string, data: Record<string, unknown> = {}): UndoCall => ({ domain, service, data: { entity_id: id, ...data } });
  const off = st.state === "off";
  switch (domain) {
    case "light":
      return [off ? call("turn_off") : call("turn_on", lightData(a))];
    case "fan":
      return [off ? call("turn_off") : call("turn_on", num(a.percentage) && a.percentage > 0 ? { percentage: a.percentage } : {})];
    case "cover":
      if (num(a.current_position) && ((a.supported_features as number) ?? 0) & 4) return [call("set_cover_position", { position: a.current_position })];
      return [call(st.state === "closed" || st.state === "closing" ? "close_cover" : "open_cover")];
    case "climate": {
      if (off) return [call("set_hvac_mode", { hvac_mode: "off" })];
      const calls = [call("set_hvac_mode", { hvac_mode: st.state })];
      if (typeof a.preset_mode === "string" && a.preset_mode !== "none") calls.push(call("set_preset_mode", { preset_mode: a.preset_mode }));
      if (num(a.temperature)) calls.push(call("set_temperature", { temperature: a.temperature }));
      else if (num(a.target_temp_low) && num(a.target_temp_high)) calls.push(call("set_temperature", { target_temp_low: a.target_temp_low, target_temp_high: a.target_temp_high }));
      return calls;
    }
    case "media_player":
      if (off || st.state === "standby") return [call("turn_off")];
      return [call("turn_on")];
    case "lock":
      return st.state === "locked" ? [call("lock")] : [];
    default:
      return st.state === "on" || off ? [call(off ? "turn_off" : "turn_on")] : [];
  }
}

/** A group of lamps goes back lamp by lamp: each had its own light. */
function single(hass: HomeAssistant, ids: readonly string[]): string[] {
  const out = new Set<string>();
  const add = (id: string, depth: number) => {
    const members = hass.states[id]?.attributes.entity_id;
    const domain = id.slice(0, id.indexOf(".") + 1);
    const own = Array.isArray(members) ? (members as unknown[]).filter((m): m is string => typeof m === "string" && m.startsWith(domain) && !!hass.states[m]) : [];
    if (own.length && depth < 4) for (const m of own) add(m, depth + 1);
    else out.add(id);
  };
  for (const id of ids) add(id, 0);
  return [...out];
}

/** Everything that brings these devices back to how they are now; the same call for several goes out once. */
export function restoreAll(hass: HomeAssistant, ids: readonly string[]): UndoCall[] {
  const calls = new Map<string, UndoCall>();
  for (const c of single(hass, ids).flatMap((id) => restoreCalls(hass.states[id]))) {
    const { entity_id, ...rest } = c.data;
    const key = JSON.stringify([c.domain, c.service, rest]);
    const same = calls.get(key);
    if (same) (same.data.entity_id as string[]).push(entity_id as string);
    else calls.set(key, { ...c, data: { ...rest, entity_id: [entity_id as string] } });
  }
  return [...calls.values()].map((c) => ((c.data.entity_id as string[]).length === 1 ? { ...c, data: { ...c.data, entity_id: (c.data.entity_id as string[])[0] } } : c));
}

async function send(hass: HomeAssistant, calls: readonly UndoCall[]): Promise<boolean> {
  try {
    // in order: heating takes its mode before its temperature
    for (const c of calls) await hass.callService(c.domain, c.service, c.data, undefined, false);
    return true;
  } catch (err) {
    showFailure(translate(hass, "service_failed", { error: errorText(err) }));
    return false;
  }
}

/** Switches devices and offers Undo for 6 seconds. False: Home Assistant refused it (that is said, and nothing is offered). */
export async function switchUndo(hass: HomeAssistant, ids: readonly string[], to: "on" | "off" | Omit<UndoCall, "data"> & { data?: Record<string, unknown> }, o: { text?: string; name?: string | null; from?: Element | null; quiet?: boolean } = {}): Promise<boolean> {
  if (!ids.length) return false;
  const back = restoreAll(hass, ids);
  const domains = new Set(ids.map((id) => id.slice(0, id.indexOf("."))));
  const entity_id = ids.length === 1 ? ids[0] : [...ids];
  const call = typeof to === "string" ? { domain: domains.size === 1 ? [...domains][0] : "homeassistant", service: to === "on" ? "turn_on" : "turn_off", data: { entity_id } } : { ...to, data: { ...to.data, entity_id } };
  const on = to === "on";
  const text =
    o.text ?? (ids.length === 1 ? translate(hass, on ? "undo_on" : "undo_off", { name: o.name ?? cleanName(hass, ids[0]) }) : translate(hass, on ? "undo_lights_on" : "undo_lights_off", { n: ids.length }));
  // at once: the finger is still there, and Home Assistant may take its time
  const id = offerUndo({ text, ids, from: o.from, quiet: o.quiet, undo: back.length ? () => void send(hass, back) : undefined });
  const ok = await send(hass, [call]);
  if (!ok && shared().now?.id === id) finish(false);
  return ok;
}

// --- the message ---

function tell(offer: UndoOffer & { id: number }, open: boolean, undone: boolean): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
  window.dispatchEvent(new CustomEvent<UndoDetail>(UNDO_EVENT, { detail: { id: offer.id, open, undone, ids: offer.ids ?? [] } }));
}

function finish(undone: boolean): void {
  const s = shared();
  const was = s.now;
  if (!was) return;
  clearTimeout(s.timer);
  s.now = null;
  s.el?.remove();
  s.el = null;
  s.settle?.();
  s.settle = null;
  if (undone) was.undo?.();
  tell(was, false, undone);
}

/** Takes back the last switch, while its message shows. False: there is nothing to take back. */
export function undoNow(): boolean {
  if (!shared().now?.undo) return false;
  finish(true);
  return true;
}

/** The message that shows, and when it came. */
export const offerNow = (): (UndoOffer & { id: number }) | null => shared().now;

/** Shows "text · Undo" for 6 seconds (or `ms`); a new one takes the place of the one before. Returns its number (UNDO_EVENT). */
export function offerUndo(offer: UndoOffer): number {
  const s = shared();
  finish(false);
  const now = { ...offer, id: s.next++, at: Date.now() };
  s.now = now;
  announce(now.text);
  if (!now.quiet) draw(now);
  wait();
  tell(now, true, false);
  return now.id;
}

function wait(): void {
  const s = shared();
  clearTimeout(s.timer);
  s.timer = setTimeout(() => finish(false), s.now?.ms ?? UNDO_MS);
}

/** What stands at the bottom of the page: the message stays above it while it is there. Returns the release. */
export function undoClear(at: () => Element | Iterable<Element> | null | undefined): () => void {
  const { clear } = shared();
  clear.add(at);
  return () => void clear.delete(at);
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const EDGE = 12;
/** Less than this beside a panel is no place for a message. */
const LEAST = 300;

/**
 * Where the message (`w` × `h` px) stands in the window (#820): beside a panel of the whole height, and above everything at
 * the foot that it would touch; `safe`: the strip of the system's own buttons. What leaves no room above it is no obstacle.
 */
export function undoPlace(boxes: readonly Box[], width: number, height: number, w: number, h: number, safe = 0): { left: number; right: number; bottom: number } {
  let from = 0;
  let to = width;
  const foot: Box[] = [];
  // a list at one side of the window: it takes a part of the width, not of the height
  const lists: Box[] = [];
  for (const b of boxes) {
    if (b.bottom <= b.top || b.right <= b.left) continue;
    if (b.bottom - b.top > b.right - b.left && b.right - b.left < width / 3 && (b.left < 40 || b.right > width - 40) && b.bottom < height - safe - 60) lists.push(b);
    else if (b.top > 112) foot.push(b);
    else if (b.bottom - b.top < height / 2) continue;
    else if (b.right > width - 40 && b.left - from >= LEAST) to = Math.min(to, b.left);
    else if (b.left < 40 && to - b.right >= LEAST) from = Math.max(from, b.right);
  }
  let bottom = safe + EDGE;
  for (;;) {
    const half = Math.min(w, to - from - 2 * EDGE) / 2;
    const mid = (from + to) / 2;
    const low = height - bottom;
    const on = (b: Box) => b.left < mid + half && b.right > mid - half && b.top < low + EDGE - 0.5 && b.bottom > low - h; // half a pixel: moved clear must count as clear
    const hit = foot.filter(on);
    if (hit.length) {
      bottom = height - Math.min(...hit.map((b) => b.top)) + EDGE;
      continue;
    }
    const list = lists.findIndex(on);
    if (list < 0) break;
    const [b] = lists.splice(list, 1);
    if (b.left < 40) from = Math.max(from, b.right);
    else to = Math.min(to, b.left);
  }
  return { left: from, right: width - to, bottom: Math.round(bottom) };
}

const up = (n: Node | null): Node | null => n && ((n as Element).assignedSlot ?? n.parentNode ?? (n as ShadowRoot).host ?? null);
const holds = (e: Node, inner: Node | null): boolean => {
  for (let n = inner; n; n = up(n)) if (n === e) return true;
  return false;
};

/** Is `e` to be seen at its middle? What lies under a sheet or a whole page is no obstacle for the message `own` (#835). */
export function onTop(e: Element, own: Element): boolean {
  // only a place, no element (the row of the eye, panel.ts)
  if (typeof Element === "function" && !(e instanceof Element)) return true;
  if (e.checkVisibility?.({ visibilityProperty: true }) === false) return false;
  // a finger goes through it, so the middle tells nothing
  if (getComputedStyle(e).pointerEvents === "none") return true;
  const r = e.getBoundingClientRect();
  const x = (r.left + r.right) / 2;
  const y = (r.top + r.bottom) / 2;
  // the message itself is no cover: it would go up and down for ever
  const at = (root: Document | ShadowRoot) => root.elementsFromPoint(x, y).find((n) => n !== own && root.contains(n));
  let hit = at(document);
  for (let inner = hit; inner; inner = hit.shadowRoot ? at(hit.shadowRoot) : undefined) hit = inner;
  return !hit || holds(e, hit) || holds(hit, e);
}

/** One listener for the whole page, whichever bundle comes first. */
if (typeof document !== "undefined" && typeof document.addEventListener === "function" && shared().pressed === undefined) {
  shared().pressed = null;
  document.addEventListener("click", (e) => void (shared().pressed = (e.composedPath()[0] as Element | undefined) ?? null), { capture: true, passive: true });
}

/**
 * The message `pill` lies on a page that scrolls: the page gets as much room at its foot as the message takes, and the row
 * just pressed goes above it (#835). Returns what puts the page back.
 */
export function clearRow(pressed: Element | null | undefined, pill: { left: number; right: number; top: number; bottom: number }): (() => void) | null {
  if (!pressed?.isConnected) return null;
  for (let n = up(pressed); n; n = up(n)) {
    if (!(n as Element).getBoundingClientRect || !/^(auto|scroll)$/.test(getComputedStyle(n as Element).overflowY)) continue;
    const page = n as HTMLElement;
    const r = page.getBoundingClientRect();
    if (r.bottom <= pill.top || r.top >= pill.top || r.right <= pill.left || r.left >= pill.right) return null;
    const had = page.style.paddingBottom;
    page.style.paddingBottom = `${Math.round((parseFloat(getComputedStyle(page).paddingBottom) || 0) + r.bottom - pill.top)}px`;
    // all of the row, not only the word that was pressed
    const row = (pressed.closest?.("button, label, .row") ?? pressed).getBoundingClientRect();
    const over = row.bottom + EDGE - pill.top;
    if (over > 0 && row.top < pill.bottom) page.scrollTop += over;
    return () => void (page.style.paddingBottom = had);
  }
  return null;
}

const COLOURS = ["chrome-solid", "text", "accent", "line", "shadow", "font"];

function draw(offer: UndoOffer): void {
  if (typeof document === "undefined" || !document.body) return;
  const s = shared();
  let fs: Element | null = document.fullscreenElement;
  while (fs?.shadowRoot?.fullscreenElement) fs = fs.shadowRoot.fullscreenElement;
  const el = document.createElement("div");
  el.className = "fp3d-undo";
  const look = offer.from?.isConnected ? getComputedStyle(offer.from) : null;
  for (const c of COLOURS) {
    const v = look?.getPropertyValue(`--fp3d-${c}`).trim();
    if (v) el.style.setProperty(`--fp3d-${c}`, v);
  }
  markLanguage(el);
  const root = el.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
:host{position:fixed;left:0;right:0;bottom:84px;z-index:9000;display:grid;justify-items:center;pointer-events:none;transition:bottom 160ms ease-out}
div{display:flex;align-items:center;gap:4px;box-sizing:border-box;max-width:min(480px,calc(100% - 24px));min-height:52px;padding:4px 6px 4px 20px;border-radius:999px;pointer-events:auto;
background:var(--fp3d-chrome-solid,#0f172a);color:var(--fp3d-text,#e2e8f0);box-shadow:var(--fp3d-shadow,0 8px 30px rgba(0,0,0,.5)),0 0 0 1px var(--fp3d-line,rgba(148,163,184,.2));font:500 1rem/1.25 var(--fp3d-font,"Figtree",system-ui,sans-serif);animation:in 180ms ease-out}
span{min-width:0;padding-block:8px;padding-inline-end:14px;overflow-wrap:anywhere;unicode-bidi:plaintext}
button{flex:none;min-width:72px;min-height:44px;padding:0 16px;border:0;border-radius:999px;background:none;color:var(--fp3d-accent,#48cdeb);font:inherit;font-weight:700;cursor:pointer}
button:hover{background:color-mix(in srgb,currentColor 14%,transparent)}
button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
@keyframes in{from{opacity:0;transform:translateY(16px)}}
@media (prefers-reduced-motion:reduce){:host{transition:none}div{animation:none}}
i{position:fixed;height:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px))}
</style><i></i><div><span></span></div>`;
  const box = root.querySelector("div")!;
  root.querySelector("span")!.textContent = offer.text;
  if (offer.undo) {
    const b = document.createElement("button");
    b.textContent = translate({ language: (globalThis as { __home3dShown?: string }).__home3dShown } as HomeAssistant, "undo");
    b.setAttribute("aria-label", `${b.textContent}: ${offer.text}`);
    b.setAttribute("aria-keyshortcuts", "Control+Z");
    let before = document.activeElement as HTMLElement | null;
    while (before?.shadowRoot?.activeElement) before = before.shadowRoot.activeElement as HTMLElement;
    b.onclick = () => {
      const keyboard = root.activeElement === b && b.matches(":focus-visible");
      undoNow();
      // the button goes with the message: the keyboard goes on where it was
      if (keyboard && before?.isConnected) before.focus();
    };
    // an open dialog keeps Tab to itself, so the key everybody knows works too; a field and the editor have their own
    const key = (e: KeyboardEvent) => {
      if (!el.isConnected) return void [true, false].forEach((c) => removeEventListener("keydown", key, c));
      // a dialog lets no key out to the window (the editor behind it listens there): there the key is taken on its way in
      if (e.eventPhase === 1 && !e.composedPath().some((n) => (n as Element).matches?.("[aria-modal=true],dialog"))) return;
      if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.defaultPrevented) return;
      if (e.composedPath().some((n) => (n as HTMLElement).isContentEditable || /^(textarea|select)$/.test((n as HTMLElement).localName) || ((n as HTMLElement).localName === "input" && !/^(checkbox|radio|range|button|color)$/.test((n as HTMLInputElement).type)))) return;
      e.preventDefault();
      undoNow();
    };
    for (const c of [true, false]) addEventListener("keydown", key, c);
    box.append(b);
    // no time runs while somebody is on it
    box.addEventListener("pointerenter", () => clearTimeout(s.timer));
    box.addEventListener("pointerleave", wait);
    b.addEventListener("focus", () => clearTimeout(s.timer));
    b.addEventListener("blur", wait);
  }
  s.el = el;
  const place = () => {
    if (!el.isConnected) return;
    const boxes = [...s.clear].flatMap((at) => {
      const e = at();
      return (!e ? [] : Symbol.iterator in e ? [...e] : [e]).filter((x) => onTop(x, el)).map((x) => x.getBoundingClientRect());
    });
    const at = undoPlace(boxes, innerWidth, innerHeight, box.offsetWidth, box.offsetHeight, root.querySelector("i")!.offsetHeight);
    for (const side of ["left", "right", "bottom"] as const) el.style[side] = `${at[side]}px`;
    // a sheet opens or closes meanwhile
    setTimeout(place, 150);
  };
  (fs ?? document.body).append(el);
  place();
  const { left, right, height } = box.getBoundingClientRect();
  const bottom = innerHeight - parseFloat(el.style.bottom);
  // a choice from our own list: the list is gone, its field has the focus
  let row = s.pressed;
  if (!row?.isConnected) for (row = document.activeElement; row?.shadowRoot?.activeElement; ) row = row.shadowRoot.activeElement;
  s.settle = clearRow(row, { left, right, top: bottom - height, bottom });
}
