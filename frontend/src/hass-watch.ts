// Which Home Assistant states a render read (#130). Home Assistant hands a new `hass` object for every state change,
// several a second in a big home; the editor reads only a handful of them (the selected item's links, the devices on
// the plan). A render reads the states through `wrap(hass)` between `begin()` and `end()`, and `matters(old, next)`
// then tells whether a new hass changed anything that render used: if not, the editor need not render again.
// The panel, the card and the 3D view do the same (#177): a wall tablet showing the house gets several updates a
// second of states it never shows.

import type { HomeAssistant } from "./types.ts";

type States = HomeAssistant["states"];

/**
 * The object behind each watch's proxies (#177). A parent hands its children the hass it renders with, its own proxy,
 * and a child's watch wraps that again: `matters` compares the plain objects underneath, which is much faster.
 */
const targets = new WeakMap<object, object>();
function unwrap<T extends object>(value: T): T {
  let out = value;
  for (let inner = targets.get(out); inner; inner = targets.get(out)) out = inner as T;
  return out;
}

/** How many entities a states object has and its last one, found once (the panel, the 3D view and the editor all ask per update). */
const counts = new WeakMap<object, [number, string | undefined]>();
/** How many entities a states object has, counted once per object (#392: the editor's lists ask on every render). */
export function stateCount(states: object | undefined): number {
  // (through a watch's proxy the keys would be listed one by one, and counted again for each proxy)
  return countOf(states && (unwrap(states) as States))[0];
}
function countOf(states: States | undefined): [number, string | undefined] {
  if (!states) return [0, undefined];
  let n = counts.get(states);
  if (!n) {
    const keys = Object.keys(states);
    counts.set(states, (n = [keys.length, keys[keys.length - 1]]));
  }
  return n;
}

export class HassWatch {
  private watched = new Set<string>();
  /** The render went through all states (a list of entities): any state change matters. */
  private all = true;
  private active = false;
  private paused = 0;
  private wrapped = new WeakMap<object, HomeAssistant>();
  /**
   * Whether the renders keep entity lists (the editor's link pickers, read unnoted) that an entity coming or going
   * changes. Without them (the panel, the card, the 3D view) a new hass is not checked for that: going through some
   * 5,000 states costs more than the render it would save, and what they show is in the states they read.
   */
  private readonly entityLists: boolean;

  constructor(options: { entityLists?: boolean } = {}) {
    this.entityLists = options.entityLists ?? true;
  }

  /**
   * Start recording a render's reads (forgets the last render's). `keep`: add to them instead – an update that is not
   * about a new hass runs only part of the work a new hass runs, and must not forget what the rest read.
   */
  begin(keep = false): void {
    if (!keep) {
      this.watched.clear();
      this.all = false;
    }
    this.active = true;
  }

  end(): void {
    this.active = false;
  }

  /** Run `fn` without recording what it reads (work whose result is kept until the registry changes). */
  pause<T>(fn: () => T): T {
    this.paused++;
    try {
      return fn();
    } finally {
      this.paused--;
    }
  }

  /** Between `begin()` and `end()`. */
  get rendering(): boolean {
    return this.active;
  }

  /** Reads are noted now (rendering and not paused). */
  get recording(): boolean {
    return this.active && !this.paused;
  }

  /** The hass a render reads: the same object for the same hass; it records state reads only while recording. */
  wrap(hass: HomeAssistant): HomeAssistant {
    const kept = this.wrapped.get(hass);
    if (kept) return kept;
    const states = this.watchStates(hass.states);
    const proxy = new Proxy(hass, {
      get: (target, key, receiver) => (key === "states" ? states : Reflect.get(target, key, receiver)),
    });
    this.wrapped.set(hass, proxy);
    targets.set(proxy, hass);
    return proxy;
  }

  private watchStates(states: States): States {
    if (!states) return states;
    const proxy = new Proxy(states, {
      get: (target, key, receiver) => {
        if (typeof key === "string" && this.recording) this.watched.add(key);
        return Reflect.get(target, key, receiver);
      },
      has: (target, key) => {
        if (typeof key === "string" && this.recording) this.watched.add(key);
        return Reflect.has(target, key);
      },
      ownKeys: (target) => {
        if (this.recording) this.all = true;
        return Reflect.ownKeys(target);
      },
    });
    targets.set(proxy, states);
    return proxy;
  }

  /** Whether all that changed from `old` to `next` of what the last render read (and of `more`) are measured values (sensor.*). */
  onlySensors(old: HomeAssistant, next: HomeAssistant, more: readonly string[] = []): boolean {
    if (this.all) return false;
    old = unwrap(old);
    next = unwrap(next);
    const a = old as unknown as Record<string, unknown>;
    const b = next as unknown as Record<string, unknown>;
    for (const key in b) if (key !== "states" && a[key] !== b[key] && typeof b[key] !== "function") return false;
    const was = unwrap(old.states ?? {});
    const now = unwrap(next.states ?? {});
    const other = (id: string) => was[id] !== now[id] && !id.startsWith("sensor.");
    for (const id of this.watched) if (other(id)) return false;
    return !more.some(other);
  }

  /** Whether going from `old` to `next` changes anything the last render read. */
  matters(old: HomeAssistant | undefined, next: HomeAssistant | undefined): boolean {
    if (!old || !next || this.all) return true;
    old = unwrap(old);
    next = unwrap(next);
    const a = old as unknown as Record<string, unknown>;
    const b = next as unknown as Record<string, unknown>;
    // a function (callService, callWS) draws nothing: the demo home hands a new one with every update (demo.ts)
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) if (key !== "states" && a[key] !== b[key] && !(typeof a[key] === "function" && typeof b[key] === "function")) return true;
    const was = unwrap(old.states ?? {});
    const now = unwrap(next.states ?? {});
    if (was === now) return false;
    for (const id of this.watched) if (was[id] !== now[id]) return true;
    if (!this.entityLists) return false;
    // an entity that came or went: Home Assistant copies the states object for a change, so one that came is added at
    // its end – the same number of entities with the same last one is the same list (going through some 5,000 ids on
    // every state change cost the editor more than the render it saved, #387)
    const [n0, last0] = countOf(was);
    const [n1, last1] = countOf(now);
    return n0 !== n1 || last0 !== last1;
  }
}

/**
 * The elements each component's render hands `hass` to (`.hass=`): a skipped render forwards it to them (#177).
 * hass-watch.test.ts checks these against the sources, so a new child that takes hass cannot be forgotten.
 */
export const HASS_CHILDREN = {
  "panel.ts": ["h3d-view-bar", "h3d-mic-probe", "h3d-home-switcher", "h3d-extensions", "h3d-packs-page", "h3d-settings-page", "h3d-editor", "h3d-view3d", "h3d-rest-view", "h3d-room-panel", "h3d-styles-dialog", "h3d-mirror-page"],
  "card.ts": ["h3d-view3d", "h3d-room-panel", "h3d-phone-shell"],
  "components/view3d.ts": ["h3d-device-sheet", "h3d-device-popup", "h3d-mic-probe", "h3d-find", "h3d-weather-tile", "h3d-heat-scale", "h3d-flow-key", "h3d-flow-layer", "h3d-card-zoom", "h3d-cards-menu", "h3d-health-panel", "h3d-mesh-panel", "h3d-alarm-panel", "h3d-irrigation-panel", "h3d-printer-card", "h3d-room-strip", "h3d-room-choose", "h3d-camera-wall", "h3d-alert-row", "h3d-draw-failed", "h3d-energy-sheet"],
} as const;

/**
 * A render that was skipped would have handed the new hass to the elements it draws (#177): each of `tags` straight
 * in `root` (not inside their own shadow roots) whose `hass` is one of the `from` objects gets the matching `to`, so a
 * child that shows a state the parent never reads (the room panel, the quick menu) still follows it.
 */
export function forwardHass(root: ParentNode | readonly Element[] | null | undefined, tags: readonly string[], pairs: [from: unknown, to: unknown][]): void {
  if (!root) return;
  // (a list: the elements the caller found after its last render, #393)
  for (const el of Array.isArray(root) ? root : (root as ParentNode).querySelectorAll(tags.join(","))) {
    const holder = el as Element & { hass?: unknown };
    const pair = pairs.find(([from]) => from === holder.hass);
    if (pair && pair[1] !== pair[0]) holder.hass = pair[1];
  }
}
