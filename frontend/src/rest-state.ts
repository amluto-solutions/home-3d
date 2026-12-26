// The rest state of a wall tablet (#815): after a quiet time the bars, chips and cards fade away and the screen becomes a
// picture: the house, a large clock, the date, the temperature outside and at most two sentences that matter now. It
// dims at night, moves by a few pixels every minute, and the first touch only wakes it.
//   restPrefs(get, tablet)     this device's choices ("home3d.rest*"); by itself only a tablet rests
//   isTablet(screen)           a touch screen of a tablet's size and shape, no phone and no PC
//   RestMode                   the panel's part: when it begins, what wakes it, the touch that switches nothing
// The picture's own pace is viewer/rest-pace.ts, what is drawn over it components/rest-view.ts, its words rest-words.ts.

import type { HouseholdItem } from "./household.ts";
import { IdleClock } from "./kiosk.ts";

// ---------------------------------------------------------------------------------------------------- this device's choices

export const REST_KEY = "rest";
export const REST_AFTER_KEY = "rest_after";
export const REST_NIGHT_KEY = "rest_night";
export const REST_DARK_KEY = "rest_dark";
export const REST_WORDS_KEY = "rest_words";
export const REST_DRIFT_KEY = "rest_drift";
/** The quiet time in minutes. */
export const REST_AFTER = ["1", "2", "5", "10"] as const;
export const REST_AFTER_DEFAULT = "5";
/** The brightness deep at night, in percent (100: no dimming). */
export const REST_NIGHT_DEFAULT = 30;
export const REST_NIGHT_MIN = 5;

export interface RestPrefs {
  on: boolean;
  /** Quiet time (seconds). */
  after: number;
  /** Brightness deep at night, 0.05 … 1. */
  night: number;
  /** Late at night, with no light on, the clock alone. */
  dark: boolean;
  words: boolean;
  drift: boolean;
}

export function restNight(raw: string | null): number {
  const v = raw === null || raw === "" ? NaN : Number(raw);
  return Number.isFinite(v) ? Math.min(100, Math.max(REST_NIGHT_MIN, v)) : REST_NIGHT_DEFAULT;
}

/** This device's choices; `asked`: "?rest=" of the address, for a locked tablet: seconds, or 0 to switch it off. */
export function restPrefs(get: (key: string) => string | null, tablet: boolean, asked: string | null = null): RestPrefs {
  const own = get(REST_KEY);
  const after = get(REST_AFTER_KEY) ?? "";
  const seconds = asked !== null && asked.trim() !== "" ? Number(asked) : NaN;
  return {
    on: Number.isFinite(seconds) ? seconds > 0 : own === null ? tablet : own === "1",
    after: seconds > 0 ? seconds : 60 * Number((REST_AFTER as readonly string[]).includes(after) ? after : REST_AFTER_DEFAULT),
    night: restNight(get(REST_NIGHT_KEY)) / 100,
    dark: get(REST_DARK_KEY) !== "0",
    words: get(REST_WORDS_KEY) !== "0",
    drift: get(REST_DRIFT_KEY) !== "0",
  };
}

export interface ScreenFacts {
  /** Fingers only: no mouse that can point without pressing. */
  touchOnly: boolean;
  width: number;
  height: number;
  ua: string;
}

/**
 * Whether a screen is a tablet's: used by fingers alone, at least 600 px on its short side and clearly longer than wide.
 * A phone says so in its name, and an unfolded phone is nearly square.
 */
export function isTablet(s: ScreenFacts): boolean {
  const short = Math.min(s.width, s.height);
  const long = Math.max(s.width, s.height);
  return s.touchOnly && short >= 600 && long / short >= 1.25 && !/iPhone|Android.*\bMobile\b/.test(s.ua);
}

export function thisTablet(): boolean {
  if (typeof matchMedia !== "function" || typeof navigator === "undefined") return false;
  return isTablet({ touchOnly: matchMedia("(hover: none) and (pointer: coarse)").matches, width: innerWidth, height: innerHeight, ua: navigator.userAgent ?? "" });
}

/** What the 3D view knows of the house (view3d.ts restFacts). */
export interface RestFacts {
  items: readonly HouseholdItem[];
  bins: readonly { name: string; days: number; out?: boolean; icon?: string }[];
  /** The warnings that are about life and property (smoke, water, the alarm): they keep the screen awake. */
  urgent: readonly string[];
}

// ---------------------------------------------------------------------------------------------------- the panel's part

/** `rest`: the picture; `waking`: it fades away, and the gesture that woke it is still kept from the house. */
export type RestPhase = "awake" | "rest" | "waking";

export interface RestHost {
  /** Draws the panel again. */
  requestUpdate(): void;
  /** What is drawn over the picture is here. */
  load(): Promise<unknown>;
  /** The 3D view fills the screen and nobody is in the middle of something. */
  canRest(): boolean;
  /** The whole house again, everything that is open shut; returns the way back: to the place left after a touch; `touched` false: the house shows a place of its own. */
  toRest(): (touched: boolean) => void;
  /** The warnings about life and property of now: they keep the screen awake. */
  urgent(): readonly string[];
}

/** What counts as use of the screen. */
const USES = ["pointerdown", "pointermove", "keydown", "wheel"] as const;
/** What the 3D view says when it shows something by itself (a doorbell, a warning, an answer): the screen wakes for it. */
export const REST_WAKERS = ["rest-wake", "room-tap", "floor-tap", "window-open", "camera-wall-open"] as const;
/** The fade back; so long after the last finger the screen still takes no tap (a double tap's second one). */
export const WAKE_FADE_MS = 450;
const WAKE_HELD_MS = 5000;

export class RestMode {
  phase: RestPhase = "awake";
  prefs: RestPrefs | null = null;
  private readonly host: RestHost;
  private readonly idle = new IdleClock(() => void this.begin());
  private back: ((touched: boolean) => void) | null = null;
  private heard = false;
  /** Fingers down since the screen woke, and the key that woke it. */
  private fingers = new Set<number>();
  private key: string | null = null;
  private end: ReturnType<typeof setTimeout> | undefined;

  constructor(host: RestHost) {
    this.host = host;
  }

  get resting(): boolean {
    return this.phase === "rest";
  }

  /** This device's choices, read again with every change of them. */
  follow(prefs: RestPrefs | null): void {
    const same = JSON.stringify(prefs) === JSON.stringify(this.prefs);
    this.prefs = prefs;
    if (same) return;
    this.listen(!!prefs?.on);
    this.idle.arm(prefs?.on ? prefs.after : 0);
    if (!prefs?.on && this.phase !== "awake") {
      this.back?.(true);
      this.back = null;
      this.finish();
    }
  }

  /** The panel goes: nothing waits any longer. */
  stop(): void {
    this.listen(false);
    // no wait left either: what was still loading must not start it again
    this.idle.arm(0);
    clearTimeout(this.end);
    this.phase = "awake";
    this.prefs = null;
    this.back = null;
  }

  private listen(on: boolean): void {
    if (on === this.heard || typeof window === "undefined") return;
    this.heard = on;
    for (const type of USES) {
      if (on) window.addEventListener(type, this.onUse, { capture: true, passive: type !== "keydown" });
      else window.removeEventListener(type, this.onUse, { capture: true });
    }
    if (on) window.addEventListener("keyup", this.onKeyUp, true);
    else window.removeEventListener("keyup", this.onKeyUp, true);
  }

  private readonly onUse = (e: Event): void => {
    const p = e as PointerEvent;
    // a finger that moves has touched already; a mouse that moves is someone at the screen
    if (e.type === "pointermove" && (p.pointerType !== "mouse" || (!p.movementX && !p.movementY))) return;
    if (this.phase === "awake") return (this.used = true), this.idle.touch();
    if (e.type !== "keydown") {
      if (this.phase === "rest") this.wake(true);
      return;
    }
    // a key wakes too, and does nothing else until it is let go
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.phase === "rest") {
      this.key = (e as KeyboardEvent).code;
      this.wake(true);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    if (this.phase === "awake" || e.code !== this.key) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.key = null;
    this.settle();
  };

  /** The picture begins, unless someone is in the middle of something or a warning about life and property stands. */
  private async begin(): Promise<void> {
    if (this.phase !== "awake") return;
    if (!this.host.canRest() || this.host.urgent().length) return this.idle.touch();
    // a touch meanwhile starts the wait again
    this.used = false;
    try {
      await this.host.load();
    } catch {
      return this.idle.touch();
    }
    if (this.used || this.phase !== "awake" || !this.prefs?.on || !this.host.canRest()) return this.idle.touch();
    clearTimeout(this.end);
    this.back = this.host.toRest();
    this.phase = "rest";
    this.host.requestUpdate();
  }
  private used = false;

  /** The view looked at the house again: a warning about life and property wakes the screen at once. */
  look(): void {
    if (this.phase === "rest" && this.host.urgent().length) this.wake(false);
  }

  /** `touched`: by a hand, whose whole gesture the picture keeps to itself; else by the house, which shows something. */
  wake(touched: boolean): void {
    if (this.phase !== "rest") return;
    this.phase = "waking";
    this.guarded = touched;
    this.back?.(touched);
    this.back = null;
    this.idle.touch();
    this.host.requestUpdate();
    this.settle();
  }
  /** The gesture that woke the screen is still going on: the picture's layer takes it. */
  guarded = false;

  /** A finger on the picture's layer, down or gone. */
  finger(id: number, down: boolean): void {
    if (down) this.fingers.add(id);
    else this.fingers.delete(id);
    if (this.phase === "waking") this.settle();
  }

  /** The layer goes a moment after the last finger and key are up. */
  private settle(): void {
    clearTimeout(this.end);
    // a finger or key whose end nobody tells does not hold the layer for ever
    const held = this.fingers.size > 0 || this.key !== null;
    this.end = setTimeout(() => this.finish(), held ? WAKE_HELD_MS : WAKE_FADE_MS);
  }

  private finish(): void {
    clearTimeout(this.end);
    this.fingers.clear();
    this.key = null;
    this.guarded = false;
    this.phase = "awake";
    this.idle.touch();
    this.host.requestUpdate();
  }
}
