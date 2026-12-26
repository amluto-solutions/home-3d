// For tests: the library with every one of our packs and the built-in kinds, in English; SHIPPED: what a fresh install has.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { englishTable } from "../i18n.ts";
import { basicTypes, buildIndex, type LibraryEntry } from "../library-index.ts";
import { FURNITURE_SIZE, type FurnitureType } from "../model.ts";
import { PACKS_URL } from "../pack-source.ts";
import type { FurniturePack, PackItem } from "../packs.ts";

const ROOT = PACKS_URL;

/** The packs that come with Home 3D (custom_components/home_3d/bundled_packs, made by tools/build_bundled.py). */
export const SHIPPED = readdirSync(new URL("../../../custom_components/home_3d/bundled_packs/", import.meta.url)).map((f) => f.replace(/\.json$/, ""));

export function bundledPacks(): FurniturePack[] {
  return readdirSync(ROOT).map((id) => {
    const dir = new URL(`${id}/`, ROOT);
    const items = readdirSync(dir)
      .filter((type) => statSync(new URL(type, dir)).isDirectory())
      .flatMap((type) => readdirSync(new URL(`${type}/`, dir)).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(`${type}/${f}`, dir), "utf8")) as PackItem))
      .filter((i) => i.size && i.name);
    return { ...(JSON.parse(readFileSync(new URL("pack.json", dir), "utf8")) as FurniturePack), id, items };
  });
}

export function bundledLibrary(packs = bundledPacks()): LibraryEntry[] {
  const en = englishTable() as Record<string, string>;
  return buildIndex({
    packs,
    basics: basicTypes(["fridge_smart"]),
    language: "en",
    basicName: (t) => en[`furn_${t}`] ?? t,
    basicNameEn: (t) => en[`furn_${t}`] ?? t,
    kindName: (k) => en[`lib_kind_${k}`] ?? k,
    size: (t) => FURNITURE_SIZE[t as FurnitureType] ?? [1, 1, 1],
  });
}
