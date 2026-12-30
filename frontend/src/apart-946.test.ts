// Home 3D and NeonPlan 3D run in one browser page (#946). Home 3D began as a copy of it, so both once named their parts
// "fp3d-...": the page keeps one class for a name, and the app loaded first supplied it to both. Nothing that the page,
// the browser's storage or Home Assistant holds by name may start with a name of NeonPlan 3D.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts") && !/\.(test|fixture)\.ts$/.test(f));

const SHARED: [string, RegExp][] = [
  ["an element", /<\/?fp3d-[a-z]|(?:defineElement|customElements\.define|customElement|whenDefined|createElement|\.get)\(\s*["'`]fp3d-/],
  ["an event", /(?:CustomEvent|addEventListener|removeEventListener)\(\s*["'`](?:fp3d|neonplan)/],
  ["a stored setting", /(?:Item|writeKey|readKey)\(\s*["'`](?:fp3d|neonplan)/],
  ["a database", /DB\s*=\s*["'`](?:fp3d|neonplan)/],
  ["an id in the page", /(?:getElementById\(|\bstyle\.id\s*=)\s*["'`]fp3d-/],
  ["a value on the page", /__fp3d[A-Z]|Symbol\.for\(["'`](?:fp3d|neonplan)/],
];

for (const [what, rule] of SHARED)
  test(`Home 3D shares no name with NeonPlan 3D: ${what} (#946)`, () => {
    const found = files.filter((f) => rule.test(readFileSync(join(SRC, f), "utf8"))).map((f) => relative(SRC, join(SRC, f)));
    assert.deepEqual(found, []);
  });
