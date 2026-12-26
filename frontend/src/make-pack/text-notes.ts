// Where each text of Home 3D shows and what it means where the English alone does not say: for the people who translate
// (docs/languages.md). text-notes.json holds them; schemas/strings.schema.json has the same sentences (tools/pack_schemas.py
// builds them the same way, a test compares the two).

import notes from "./text-notes.json" with { type: "json" };
import { placeholders } from "./pack-rules.ts";

const { places, fills, texts } = notes as { places: Record<string, string>; fills: Record<string, string>; texts: Record<string, string> };

/** Where a text shows: the longest beginning of its key that has a place. */
export function placeOf(key: string): string {
  for (let k = key; k; k = k.slice(0, Math.max(0, k.lastIndexOf("_")))) if (places[k]) return places[k];
  return "";
}

/** The note of a text: its place, what is special about it, and what fills its placeholders. */
export function noteOf(key: string, english: string): string {
  const filled = placeholders(english).map((name) => `{${name}} is ${fills[name] ?? "filled in by Home 3D"}`);
  return [placeOf(key), texts[key], filled.join(", ")].filter(Boolean).join(". ");
}
