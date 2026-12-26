// Our own language packs, read for the tests: the ones that ship with Home 3D
// (custom_components/home_3d/bundled_languages/*) and the ones people add (packs/amluto.lang-*, #791). Not part of any
// bundle.
import { readdirSync, readFileSync } from "node:fs";

const SHIPPED = new URL("../../custom_components/home_3d/bundled_languages/", import.meta.url);
const ADDED = new URL("../../packs/", import.meta.url);

export interface BundledLanguage {
  folder: string;
  pack: Record<string, unknown>;
  language: string;
  strings: Record<string, string>;
}

function languagesIn(dir: URL): BundledLanguage[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith("amluto.lang-"))
    .map((e) => {
      const read = (f: string) => JSON.parse(readFileSync(new URL(`${e.name}/${f}`, dir), "utf8")) as Record<string, unknown>;
      const pack = read("pack.json");
      return { folder: e.name, pack, language: String(pack.language), strings: read("strings.json") as Record<string, string> };
    });
}

/** The language packs that ship, by folder name. */
export const shippedLanguages = (): BundledLanguage[] => languagesIn(SHIPPED);

/** Every language pack of ours, shipped or added, by folder name. */
export function bundledLanguages(): BundledLanguage[] {
  return [...languagesIn(SHIPPED), ...languagesIn(ADDED)].sort((a, b) => (a.folder < b.folder ? -1 : 1));
}
