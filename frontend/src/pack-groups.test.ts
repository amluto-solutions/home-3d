import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
// @ts-expect-error a plain script without types
import { FILE, packGroups } from "../scripts/pack-groups.mjs";
import { packsWith } from "./pack-groups.ts";

test("the packs per group are those of pack_names.json", () => {
  assert.equal(readFileSync(FILE, "utf8"), packGroups(), "run `node scripts/pack-groups.mjs` in frontend/");
});

test("an installed pack no longer counts", () => {
  const all = packsWith("outdoor", new Set(["amluto.living"]));
  assert.ok(all >= 5);
  assert.equal(packsWith("outdoor", new Set(["amluto.living", "amluto.garden-tools"])), all - 1);
  assert.ok(packsWith("outdoor", new Set()) > all, "the demo has none of those that come with Home 3D either");
});
