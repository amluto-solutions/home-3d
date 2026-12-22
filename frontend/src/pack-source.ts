// For tests and scripts: where the furniture packs live, packs/ at the top of the repository (one folder per pack,
// one JSON file per item). The integration ships built files made from them (tools/build_bundled.py).

import { fileURLToPath } from "node:url";

/** The packs folder as a URL that ends with a slash: new URL("amluto.it/network/", PACKS_URL). */
export const PACKS_URL = new URL("../../packs/", import.meta.url);

/** The same folder as a path. */
export const PACKS_DIR = fileURLToPath(PACKS_URL);
