// Writes custom_components/home_3d/agent/library_words.json: what the server's library search and checks for AI agents
// (#696) share with the editor - the vocabulary's synonyms, the built-in furniture kinds with their size, the words
// that name them, and the closed lists of the plan format. Run `node scripts/agent-words.mjs` in frontend/ after a
// change of vocabulary.ts, library-index.ts, model.ts or import/furniture-map.ts; src/agent-words.test.ts fails until
// the file is up to date.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basicTypes, buildIndex } from "../src/library-index.ts";
import { FLOOR_MATERIALS, FURNITURE_SIZE, FURNITURE_TYPES, LAMP_TYPES, OUTDOOR_TYPES, ROOF_SHAPES } from "../src/model.ts";
import { KIND_WORDS, KINDS, SYNONYMS } from "../src/vocabulary.ts";
import { translate } from "../src/i18n.ts";

export const WORDS_FILE = fileURLToPath(new URL("../../custom_components/home_3d/agent/library_words.json", import.meta.url));
const EN = { language: "en" };

/** The rules of import/furniture-map.ts that name one kind, read from its source (they are private to it). */
function nameRules() {
  const text = readFileSync(new URL("../src/import/furniture-map.ts", import.meta.url), "utf-8");
  const rules = [...text.matchAll(/^ {2}\[\/(.+)\/i, "(\w+)"\],$/gm)].map((m) => [m[1], m[2]]);
  if (rules.length < 40) throw new Error("furniture-map.ts: its rules look different now, adapt scripts/agent-words.mjs");
  return rules;
}

/** The file's text. One entry per line keeps a change readable. */
export function wordsJson() {
  const name = (t) => translate(EN, `furn_${t}`);
  const listed = new Map(
    buildIndex({ packs: [], basics: basicTypes([...FURNITURE_TYPES]), language: "en", basicName: name, basicNameEn: name, kindName: (k) => k, size: (t) => FURNITURE_SIZE[t] }).map((e) => [e.type, e]),
  );
  const basics = FURNITURE_TYPES.map((type) => {
    const e = listed.get(type);
    return { type, name: name(type), size: FURNITURE_SIZE[type], ...(e ? { kind: e.kind, rooms: e.rooms } : {}), ...(LAMP_TYPES.has(type) ? { light: true } : {}) };
  });
  const lines = (rows) => `[\n${rows.map((r) => `    ${JSON.stringify(r)}`).join(",\n")}\n  ]`;
  const parts = {
    note: JSON.stringify("Made by frontend/scripts/agent-words.mjs: do not edit by hand"),
    kinds: JSON.stringify(KINDS),
    kind_words: JSON.stringify(KIND_WORDS),
    floor_materials: JSON.stringify(FLOOR_MATERIALS),
    outdoor_types: JSON.stringify(OUTDOOR_TYPES),
    roof_shapes: JSON.stringify(ROOF_SHAPES),
    synonyms: lines(SYNONYMS),
    basics: lines(basics),
    name_rules: lines(nameRules()),
  };
  return `{\n${Object.entries(parts).map(([k, v]) => `  "${k}": ${v}`).join(",\n")}\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) writeFileSync(WORDS_FILE, wordsJson());
