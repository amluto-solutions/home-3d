import assert from "node:assert/strict";
import { test } from "node:test";
import { bundledLanguages } from "./bundled-languages.fixture.ts";
import { englishTable } from "./i18n.ts";
import { lateEnglish } from "./i18n-late.ts";

// Run 25: kit field names are camelCase (islandHob), and their texts once used them as keys (kit_kitchen_islandHob).
// The server refuses a language pack whose strings.json has such a key (packs.py _STRING_KEY), so on Home Assistant
// every bundled language failed to load while the frontend tests still passed. This keeps the two rules in step.
const SERVER_KEY = /^[a-z][a-z0-9_]{0,79}$/;

test("every English text key has the shape the server accepts in a language pack", () => {
  const bad = [...Object.keys(englishTable()), ...Object.keys(lateEnglish)].filter((k) => !SERVER_KEY.test(k));
  assert.deepEqual(bad, []);
});

test("every bundled language pack only has keys the server accepts", () => {
  for (const lang of bundledLanguages()) {
    const bad = Object.keys(lang.strings).filter((k) => !SERVER_KEY.test(k));
    assert.deepEqual(bad, [], lang.folder);
  }
});
