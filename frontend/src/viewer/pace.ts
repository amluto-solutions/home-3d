// How often the 3D view draws on the tablet level (weak wall tablets: old Fire tablets in Fully Kiosk or Silk).

/** Tablet level: decorative animations (energy flow, solar fields, sound rings, pool water, robots, pets) draw about 5 frames a second. */
export const LOW_DECOR_MS = 200;
/** Tablet level: decorative animations rest this long after the last touch (or the start of a new animation). */
export const DECOR_REST_MS = 30_000;

/**
 * Delay until the next frame of a decorative animation: the animation's own interval on a normal device; on the
 * tablet level at least `lowMs`, and null (rest, no frame) once nobody touched the view for DECOR_REST_MS.
 */
export function decorDelay(ms: number, low: boolean, idleMs: number, lowMs = LOW_DECOR_MS): number | null {
  if (!low) return ms;
  if (idleMs >= DECOR_REST_MS) return null;
  return Math.max(ms, lowMs);
}

/**
 * Tablet level: pets, the ghost and the fish are what people watch – about 15 frames a second while the view is
 * used, and still about 4 a second when it rests (they stood still before and looked jerky, #752).
 */
export const PET_LOW_MS = 66;
export const PET_REST_MS = 250;

/** Delay until the next frame of a living decoration (pets, ghost, fish): never a full rest. */
export function petDelay(low: boolean, idleMs: number): number {
  if (!low) return 0;
  return idleMs >= DECOR_REST_MS ? PET_REST_MS : PET_LOW_MS;
}

/**
 * A device that gets the tablet level on its own ("auto"): little memory, few cores, or an Amazon Fire tablet –
 * Silk, or a Fire's model code (KFTRWI, KFMAWI …) in an Android user agent (Fully Kiosk and other WebViews), whose
 * eight slow cores would pass the core count.
 */
export function lowEndDevice(ua: string, memory: number | undefined, cores: number | undefined): boolean {
  const mem = memory ?? 8;
  const n = cores || 8;
  if (mem <= 3 || n <= 4) return true;
  if (/\bSilk\b/.test(ua)) return true;
  return /Android/.test(ua) && /\bKF[A-Z]{2,5}\b/.test(ua);
}

/**
 * "Auto" also watches how the view turns: while it is turned, the time between frames is measured, and when half of
 * them take longer than SLOW_FRAME_MS (under 25 frames a second) the device is too slow for the full level, however
 * many cores it says it has. Idea from NeonPlan 3D (#952, MIT, (c) 2026 Mastershort).
 */
export const SLOW_FRAME_MS = 40;
/** Frames measured before deciding: two to three seconds of turning on a slow device. */
export const SLOW_SAMPLES = 50;
/** The first moments after the house is built are left out (shaders still compiling, textures loading). */
export const SLOW_WARMUP_MS = 1000;

/** A device this slow (under 10 frames a second) is known after far fewer frames: nobody waits eight seconds for it. */
const CRAWL_MS = 100;
const CRAWL_SAMPLES = 6;

/** A browser that draws 3D without a graphics card (its name for the renderer): the full level is out of reach. */
export const softwareGpu = (name: string | null | undefined): boolean => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name ?? "");

/** Whether the measured frame times (ms, while turning) show a device too slow for the level it has. */
export function slowFrames(ms: readonly number[]): boolean {
  if (ms.length < CRAWL_SAMPLES) return false;
  const sorted = [...ms].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] > (ms.length < SLOW_SAMPLES ? CRAWL_MS : SLOW_FRAME_MS);
}

/**
 * What "Auto" does on a slow device: 0 nothing, 1 fewer pixels on a sharp screen (the picture keeps all it shows),
 * 2 the tablet level.
 */
export type SlowStep = 0 | 1 | 2;
/** The sharpness of step 1. */
export const SLOW_RATIO = 1.25;
/** The next step for a device that is too slow at `step` with `ratio` pixels per point (`useless`: fewer pixels do not help it). */
export const nextSlowStep = (step: SlowStep, ratio: number, useless = false): SlowStep => (step === 0 && !useless && ratio > SLOW_RATIO + 0.2 ? 1 : 2);

/** Slower than this while turning (under some 40 frames a second), fewer pixels are tried. */
const SOFT_FRAME_MS = 24;
const SOFT_SAMPLES = 5;
/** The part of the pixels' width and height left while turning. */
export const SOFT_FACTOR = 0.6;
/** After this long the full sharpness gets a new try: the device may have been busy with something else. */
const SOFT_AGAIN_MS = 60_000;

/**
 * Fewer pixels while the view turns, all of them as soon as it stands: for a device whose graphics card is the slow
 * part. It is tried, and kept only when it helps; where the processor is the slow part the picture stays sharp.
 */
export class TurnPixels {
  private ms: number[] = [];
  private state: "full" | "try" | "on" | "off" = "full";
  private before = 0;
  private since = 0;

  /** The time (ms) one frame took while turning. */
  frame(ms: number, now: number): void {
    if (this.state === "off" || ms >= 1000) return;
    if (this.state === "on") {
      if (now - this.since > SOFT_AGAIN_MS) this.state = "full";
      return;
    }
    if (this.ms.push(ms) < SOFT_SAMPLES) return;
    const half = this.ms.sort((a, b) => a - b)[SOFT_SAMPLES >> 1];
    this.ms = [];
    if (this.state === "try") this.state = half < this.before * 0.85 ? "on" : "off";
    else if (half > SOFT_FRAME_MS) {
      this.before = half;
      this.state = "try";
    }
    this.since = now;
  }

  factor(turning: boolean): number {
    return turning && (this.state === "try" || this.state === "on") ? SOFT_FACTOR : 1;
  }

  get trying(): boolean {
    return this.state === "try";
  }

  /** Whether fewer pixels were tried and changed nothing. */
  get useless(): boolean {
    return this.state === "off";
  }
}

/** Where a slow device is remembered (per browser), and for how long: after that it is measured again. */
export const SLOW_KEY = "home3d.slow_device";
const SLOW_DAYS = 30;
export function readSlow(raw: string | null, now: number): SlowStep {
  const [step, at] = (raw ?? "").split("|").map(Number);
  return (step === 1 || step === 2) && now - at < SLOW_DAYS * 86_400_000 ? step : 0;
}

/**
 * While the view is turned (and while it glides on), new states wait: showing one takes whole frames on a slow device
 * (NeonPlan 3D #952). They are shown this soon after the view came to rest, and after MOVE_HOLD_MAX at the latest.
 */
export const MOVE_SYNC_MS = 120;
export const MOVE_HOLD_MAX = 3000;

/** Tablet level: a change of measured values alone (power, temperature …) reaches the 3D view at most this often. */
export const SENSOR_SYNC_MS = 2000;

/** How long a sensor-only change waits on the tablet level, given the time since the last sync (0: show it now). */
export function lowSyncDelay(sinceLast: number): number {
  return Math.max(0, SENSOR_SYNC_MS - sinceLast);
}

/**
 * Every other device: measured values alone reach the 3D view at most this often (#131). Power sensors tick several
 * times a second and each sync redoes markers, light, cables and cards (16 ms on average on a large home, 130 ms at
 * worst); a value shown a second late is still live.
 */
export const SENSOR_SYNC_FULL_MS = 1000;

/** How long a sensor-only change waits, given the time since the last sync and the tablet level (0: show it now). */
export function sensorSyncDelay(sinceLast: number, low: boolean): number {
  return low ? lowSyncDelay(sinceLast) : Math.max(0, SENSOR_SYNC_FULL_MS - sinceLast);
}

/**
 * The 3D view beside the editor's plan (#389): a change of states reaches it at most this often. There the states are
 * context only, and each sync redoes markers, light and cards of the whole plan while the owner is typing or dragging.
 */
export const EDITOR_SYNC_MS = 1000;

/**
 * Beside the editor's plan, a change of measured values alone (power, energy, temperature) reaches the 3D view at most
 * this often (#393): a circuit monitor ticks many times a second, and on a weak device each sync of a large plan costs
 * more than a frame. A switch, lamp or door still shows within EDITOR_SYNC_MS.
 */
export const EDITOR_SENSOR_SYNC_MS = 2000;

/** How long a paced state change waits, given the time since the last sync and the pace (0: show it now). */
export function pacedSyncDelay(sinceLast: number, pace: number): number {
  return pace > 0 ? Math.max(0, pace - sinceLast) : 0;
}

/** A wall at rest (#815): measured values alone (watts, degrees) reach the picture this often. */
export const REST_SENSOR_MS = 60_000;
