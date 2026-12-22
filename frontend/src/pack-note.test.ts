import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { PACKS_URL } from "./pack-source.ts";

// Run 25: merged release notes grew past the server's limit (packs.py: release_note at most 200 characters, one line),
// and the server then refuses the whole pack. This keeps every bundled pack and language pack inside that rule.
const LANGUAGES_URL = new URL("../../custom_components/home_3d/bundled_languages/", import.meta.url);

test("every bundled pack and language pack has a release note the server accepts", () => {
  const bad: string[] = [];
  for (const dir of [PACKS_URL, LANGUAGES_URL]) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const pack = JSON.parse(readFileSync(new URL(`${e.name}/pack.json`, dir), "utf8")) as { release_note?: string };
      const note = pack.release_note ?? "";
      if (note.length > 200 || /[\r\n]/.test(note)) bad.push(`${e.name}: ${note.length}`);
    }
  }
  assert.deepEqual(bad, []);
});
