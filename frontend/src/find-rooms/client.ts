// The page's side of the worker that finds the rooms (#716).

import type { FindJob, FindResult } from "./find.ts";
import type { FindAnswer } from "./worker.ts";

/** Content hash of the worker's bundle, set by the build (see build.mjs). */
declare const __FP3D_FIND_HASH__: string;

export interface Finding {
  /** Rejects when the worker does not start or fails; never settles once stopped. */
  done: Promise<FindResult>;
  stop(): void;
}

/** Looks for the rooms in a worker of its own; the picture's pixels move there. */
export function findInWorker(job: FindJob, onPart: (part: number) => void, start: () => Worker = startWorker): Finding {
  let worker: Worker | undefined;
  const done = new Promise<FindResult>((ok, fail) => {
    worker = start();
    const end = (then: () => void) => {
      worker?.terminate();
      then();
    };
    worker.onmessage = (e: MessageEvent<FindAnswer>) => {
      const a = e.data;
      if ("part" in a) onPart(a.part);
      else end(() => ("found" in a ? ok(a.found) : fail(new Error(a.failed))));
    };
    worker.onerror = (e) => end(() => fail(new Error(e?.message || "the worker did not start")));
    worker.postMessage(job, [job.picture.data.buffer as ArrayBuffer]);
  });
  return { done, stop: () => worker?.terminate() };
}

function startWorker(): Worker {
  return new Worker(new URL(`./home-3d-find-rooms.js?v=${__FP3D_FIND_HASH__}`, import.meta.url), { type: "module" });
}
