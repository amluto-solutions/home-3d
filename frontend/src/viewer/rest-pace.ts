// The 3D picture of a wall tablet at rest (#815): nobody uses the screen, so it draws only what changed, once a second at
// most, and nothing that merely decorates (fans, pets, energy flows). The house turns so slowly that no eye sees it move:
// a step of less than a pixel every few seconds, there and back in half an hour. No three.js.

import type { Insets } from "./fit.ts";

/** At rest a change of the house (a lamp, a door) is drawn at most this often. */
export const REST_FRAME_MS = 1000;
/** One step of the slow turn; the tablet level (no smoothed edges) takes them less often. */
export const DRIFT_STEP_MS = 5000;
export const DRIFT_STEP_LOW_MS = 10_000;
/** With the turn switched off: one step a minute, a fifth as far. */
export const STILL_STEP_MS = 60_000;
const STILL_SHARE = 0.2;
/** There and back again. */
export const DRIFT_PERIOD_MS = 30 * 60_000;
/** How far it turns to each side and how much it rises and sinks (radians: 7 and 1.5 degrees). */
export const DRIFT_TURN = 0.122;
export const DRIFT_TILT = 0.026;
/** The house comes together and the camera arrives before the frames are held back. */
export const REST_SETTLE_MS = 2500;

/** Where the turn stands after `ms` at rest, from the place it began at. */
export function driftAt(ms: number): { theta: number; phi: number } {
  const a = (2 * Math.PI * ms) / DRIFT_PERIOD_MS;
  // a second, slower way for the height, so the way back is not the way there
  return { theta: DRIFT_TURN * Math.sin(a), phi: DRIFT_TILT * Math.sin(a / 2) };
}

/** What the viewer lets this file do. */
export interface RestHost {
  draw(): void;
  /** The camera stands turned by this much from where it began. */
  turn(by: { theta: number; phi: number }): void;
  /** The tablet level (no smoothed edges). */
  low(): boolean;
}

export class RestPace {
  private readonly host: RestHost;
  private readonly now: () => number;
  private since = 0;
  private last = 0;
  private moving = false;
  private held: ReturnType<typeof setTimeout> | undefined;
  private step: ReturnType<typeof setTimeout> | undefined;

  constructor(host: RestHost, drift: boolean, now: () => number = () => performance.now()) {
    this.host = host;
    this.now = now;
    this.since = now();
    // what decorates stops now; the last frame of it stays
    this.held = setTimeout(() => ((this.held = undefined), this.host.draw()), REST_SETTLE_MS);
    this.moving = drift;
    this.step = setTimeout(() => this.drift(), REST_SETTLE_MS + this.wait);
  }

  /** The house has settled: from now on frames are held back. */
  get settled(): boolean {
    return this.now() - this.since >= REST_SETTLE_MS;
  }

  /** Whether the frame asked for has to wait; it then comes by itself. */
  hold(): boolean {
    if (!this.settled) return false;
    const wait = this.last + REST_FRAME_MS - this.now();
    if (wait <= 0) return false;
    this.held ??= setTimeout(() => ((this.held = undefined), this.host.draw()), wait);
    return true;
  }

  /** A frame was drawn. */
  drawn(): void {
    this.last = this.now();
  }

  private drift(): void {
    const at = driftAt(this.now() - this.since - REST_SETTLE_MS);
    // without the turn the picture still goes to and fro by a pixel or so a minute, or the screen would wear out
    this.host.turn(this.moving ? at : { theta: at.theta * STILL_SHARE, phi: at.phi * STILL_SHARE });
    this.host.draw();
    this.step = setTimeout(() => this.drift(), this.wait);
  }

  private get wait(): number {
    return !this.moving ? STILL_STEP_MS : this.host.low() ? DRIFT_STEP_LOW_MS : DRIFT_STEP_MS;
  }

  stop(): void {
    clearTimeout(this.held);
    clearTimeout(this.step);
    this.held = this.step = undefined;
  }
}

/** What the words leave to the house (px at each edge): beside them on a wide screen, between them on an upright one. */
export function restFree(w: number, h: number): Insets {
  const [top, right, bottom, left] = w >= h ? [0.13, 0.01, 0, 0.24] : [0.22, 0, 0.17, 0];
  return { top: Math.round(h * top), right: Math.round(w * right), bottom: Math.round(h * bottom), left: Math.round(w * left) };
}

/** What the viewer needs at rest: it comes with the chunk of the words (components/rest-view.ts), no page loads it before. */
export const restKit = { RestPace, restFree };
export type RestKit = typeof restKit;
