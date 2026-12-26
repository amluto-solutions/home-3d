// The parts of the panel that load late (#779): a page says so when its code takes long, and offers "Try again" when it
// did not come. A file that hangs cannot be asked for twice (the browser keeps the one request), so after a while the
// page offers a reload; it still shows by itself when the file comes after all.

/** From here the page says that the connection is slow. */
export const SLOW_MS = 8_000;
/** From here it offers a reload. */
export const STUCK_MS = 30_000;

export type LoadState = "waiting" | "slow" | "stuck" | "failed" | "ready";

type Later = (fn: () => void, ms: number) => () => void;
const later: Later = (fn, ms) => {
  const timer = setTimeout(fn, ms) as unknown as { unref?: () => void };
  timer.unref?.(); // Node (tests) must not wait for it
  return () => clearTimeout(timer as unknown as number);
};

/** One late part: how its load goes. A failure stays until `retry`, so a page that draws again does not hide it. */
export class LateLoad {
  state: LoadState = "waiting";
  error = "";
  failedAt = 0;
  private started = false;
  private readonly load: () => Promise<unknown>;
  private readonly changed: (state: LoadState) => void;
  private readonly wait: Later;

  constructor(load: () => Promise<unknown>, changed: (state: LoadState) => void, wait: Later = later) {
    this.load = load;
    this.changed = changed;
    this.wait = wait;
  }

  /** Starts the load once (from a render). */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.state = "waiting";
    const stop = [this.wait(() => this.now("slow"), SLOW_MS), this.wait(() => this.now("stuck"), STUCK_MS)];
    const end = (state: LoadState) => {
      for (const s of stop) s();
      this.now(state);
    };
    this.load().then(
      () => end("ready"),
      (err: unknown) => {
        console.error("Home 3D: a part of the page failed to load", err);
        this.error = String((err as { message?: unknown } | null)?.message ?? err);
        this.failedAt = Date.now();
        end("failed");
      },
    );
  }

  retry(): void {
    this.started = false;
    this.start();
    this.changed(this.state);
  }

  private now(state: LoadState): void {
    this.state = state;
    this.changed(state);
  }
}

/** What `need` (lazy-part.ts) tells the panel: a small part of a page is late, did not come, or is there now. */
export const PART_EVENT = "fp3d-late-part";
const AGAIN_MS = 5_000;
const parts = new Map<() => Promise<unknown>, LateLoad>();

/** Loads a small part of a page; the panel shows a notice while it is late or did not come. */
export function watchPart(load: () => Promise<unknown>): void {
  let part = parts.get(load);
  if (!part) {
    let told = false;
    part = new LateLoad(load, (state) => {
      if (state === "ready" && !told) return;
      told = true;
      globalThis.dispatchEvent?.(new CustomEvent(PART_EVENT, { detail: part }));
    });
    parts.set(load, part);
  }
  // a later wish for the part is a new try; the drawing that shows the notice is not (it would try without end)
  if (part.state !== "failed") part.start();
  else if (Date.now() - part.failedAt > AGAIN_MS) part.retry();
}
