// The worker that finds the rooms in a picture (#716): a bundle of its own, started for one picture and ended after it
// (client.ts), so the page stays usable however long an old device takes.

import { findRooms, type FindJob, type FindResult } from "./find.ts";

/** How far it is (0..1), then the answer; `failed` is for the console. */
export type FindAnswer = { part: number } | { found: FindResult } | { failed: string };

const scope = self as unknown as { onmessage: ((e: MessageEvent<FindJob>) => void) | null; postMessage(m: FindAnswer): void };
scope.onmessage = (e) => {
  try {
    const run = findRooms(e.data);
    let step = run.next();
    while (!step.done) {
      scope.postMessage({ part: step.value });
      step = run.next();
    }
    scope.postMessage({ found: step.value });
  } catch (err) {
    scope.postMessage({ failed: String((err as Error)?.message ?? err) });
  }
};
