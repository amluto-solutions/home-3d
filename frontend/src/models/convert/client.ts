// The page's side of the import's worker (#651): started for one file and ended after it.

import { ModelFileError } from "../../model-files.ts";
import type { ImportAnswer, ImportJob } from "./worker.ts";

/** Content hash of the import's bundle, set by the build (see build.mjs). */
declare const __FP3D_IMPORT_HASH__: string;

/** After this long a file counts as one that never finishes (a large one takes a few seconds). */
export const IMPORT_TIMEOUT_MS = 120_000;

type Answer = Extract<ImportAnswer, { ok: true }>["made"];

/**
 * Runs a job in a worker of its own. Throws ModelFileError: the reader's code, "too_slow" after the timeout, or
 * "unavailable" in a browser without workers or WebAssembly.
 */
export function runImport(job: ImportJob, start: () => Worker = startWorker, timeout = IMPORT_TIMEOUT_MS): Promise<Answer> {
  return new Promise((ok, fail) => {
    let worker: Worker;
    try {
      worker = start();
    } catch (err) {
      fail(new ModelFileError("unavailable", String((err as Error)?.message ?? err)));
      return;
    }
    const end = (then: () => void) => {
      clearTimeout(timer);
      worker.terminate();
      then();
    };
    const timer = setTimeout(() => end(() => fail(new ModelFileError("too_slow", `no answer after ${timeout} ms`))), timeout);
    worker.onmessage = (e: MessageEvent<ImportAnswer>) => end(() => (e.data.ok ? ok(e.data.made) : fail(new ModelFileError(e.data.code, e.data.detail))));
    // the worker's file did not load, or the browser knows no module workers
    worker.onerror = (e) => end(() => fail(new ModelFileError("unavailable", e?.message || "the import did not start")));
    worker.postMessage(job);
  });
}

function startWorker(): Worker {
  return new Worker(new URL(`./home-3d-model-import.js?v=${__FP3D_IMPORT_HASH__}`, import.meta.url), { type: "module" });
}
