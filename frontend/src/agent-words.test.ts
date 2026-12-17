import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
// @ts-expect-error a plain script without types
import { WORDS_FILE, wordsJson } from "../scripts/agent-words.mjs";

test("the words the server shares with the library are up to date (#696)", () => {
  const stored = readFileSync(WORDS_FILE, "utf-8").replace(/\r\n/g, "\n");
  assert.ok(stored === wordsJson(), "library_words.json is out of date: run `node scripts/agent-words.mjs` in frontend/");
});
