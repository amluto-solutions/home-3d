// For tests and scripts: where our packs live, packs/ at the top of the repository (one folder per pack,
// one JSON file per item). The integration ships built files made from them (tools/build_bundled.py).

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The packs folder as a URL that ends with a slash: new URL("amluto.it/network/", PACKS_URL). */
export const PACKS_URL = new URL("../../packs/", import.meta.url);

/** The same folder as a path. */
export const PACKS_DIR = fileURLToPath(PACKS_URL);

/** The names of the folders with furniture; next to them are style and language packs (#783, #791), which have no items. */
export const furnitureFolders = (): string[] =>
  readdirSync(PACKS_DIR).filter((name) => statSync(join(PACKS_DIR, name)).isDirectory() && !(JSON.parse(readFileSync(join(PACKS_DIR, name, "pack.json"), "utf8")) as { kind?: string }).kind);
