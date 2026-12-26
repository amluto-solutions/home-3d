// Giving a file to the person (#838): the share sheet on a phone that takes it, else a download, and which one it was.

import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { giveFile } from "./give-file.ts";

const file = new File(["{}"], "harbour.style.json", { type: "application/json" });

/** Runs it on a made-up device; `given` counts what reached the share sheet and the downloads. */
async function on(o: { touch: boolean; share?: () => Promise<void>; app?: boolean }): Promise<[how: string, shared: number, downloads: string[]]> {
  let shared = 0;
  const downloads: string[] = [];
  const g = globalThis as Record<string, unknown>;
  const had = ["navigator", "matchMedia", "document", "window"].map((k) => [k, Object.getOwnPropertyDescriptor(g, k)] as const);
  const put = (k: string, value: unknown) => Object.defineProperty(g, k, { value, configurable: true, writable: true });
  mock.timers.enable({ apis: ["setTimeout"] });
  mock.method(URL, "createObjectURL", () => "blob:x");
  put("navigator", o.share ? { canShare: () => true, share: () => (shared++, o.share!()) } : {});
  put("matchMedia", (q: string) => ({ matches: q === "(pointer: coarse)" && o.touch }));
  put("document", { createElement: () => ({ click(this: { download: string }) { downloads.push(this.download); } }) });
  put("window", o.app ? { externalApp: {} } : {});
  try {
    return [await giveFile(file), shared, downloads];
  } finally {
    mock.timers.reset();
    mock.restoreAll();
    for (const [k, d] of had) d ? Object.defineProperty(g, k, d) : delete g[k];
  }
}
const no = (name: string) => () => Promise.reject(Object.assign(new Error(), { name }));

test("a phone with a share sheet gets that; closing it saves nothing behind the person's back", async () => {
  assert.deepEqual(await on({ touch: true, share: async () => {} }), ["sent", 1, []]);
  assert.deepEqual(await on({ touch: true, share: no("AbortError") }), ["closed", 1, []]);
});

test("a share sheet that refuses the file (Chrome on Android and .json) leads to a download", async () => {
  assert.deepEqual(await on({ touch: true, share: no("NotAllowedError") }), ["saved", 1, ["harbour.style.json"]]);
  assert.deepEqual(await on({ touch: true, share: no("TypeError") }), ["saved", 1, ["harbour.style.json"]]);
});

test("a computer saves to the downloads at once; in the Home Assistant app the page says that the app has it", async () => {
  assert.deepEqual(await on({ touch: false, share: async () => {} }), ["saved", 0, ["harbour.style.json"]]);
  assert.deepEqual(await on({ touch: true, app: true }), ["app", 0, ["harbour.style.json"]]);
});
