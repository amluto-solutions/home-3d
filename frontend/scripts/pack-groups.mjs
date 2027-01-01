// Writes src/pack-groups.ts: which groups of the library each pack that does not ship has items for, so that a group's
// last card can say how many packs have more without loading their names. Run `node scripts/pack-groups.mjs` in
// frontend/ after tools/build_bundled.py; src/pack-groups.test.ts fails until the file is up to date.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { awayIndex } from "../src/away-packs.ts";
import { GROUPS, groupOf } from "../src/library-index.ts";

export const FILE = fileURLToPath(new URL("../src/pack-groups.ts", import.meta.url));
const NAMES = new URL("../../custom_components/home_3d/pack_names.json", import.meta.url);

const SHIPPED = new URL("../../custom_components/home_3d/bundled_packs/", import.meta.url);

function lines(packs) {
  const has = {};
  for (const e of awayIndex(packs, "en", String)) (has[groupOf(e.kind)] ??= new Set()).add(e.pack);
  return GROUPS.filter((g) => has[g]).map((g) => `  ${g}: ${JSON.stringify([...has[g]].sort().join(" "))},`).join("\n");
}

export function packGroups() {
  const shipped = readdirSync(SHIPPED).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, SHIPPED), "utf8")));
  return `// Made by scripts/pack-groups.mjs from pack_names.json; do not edit.
import type { LibraryGroup } from "./library-index.ts";

/** The packs that do not come with Home 3D, by the group of the library they have items for. */
const PACKS: Partial<Record<LibraryGroup, string>> = {
${lines(JSON.parse(readFileSync(NAMES, "utf8")).packs)}
};

/** Those that do come with it: only where nothing at all is installed, as in the demo on the website. */
const SHIPPED: Partial<Record<LibraryGroup, string>> = {
${lines(shipped)}
};

/** How many packs that are not installed have items for a group. */
export const packsWith = (group: LibraryGroup, installed: ReadonlySet<string>): number => ((PACKS[group] ?? "") + " " + (installed.size ? "" : (SHIPPED[group] ?? ""))).split(" ").filter((id) => id && !installed.has(id)).length;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(FILE, packGroups());
