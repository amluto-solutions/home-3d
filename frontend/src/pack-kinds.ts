// The three kinds of packs (#785): furniture, looks of the 3D view (#783) and the texts of a language (#196).

export type PackKind = "furniture" | "style" | "language";
export const PACK_KINDS: readonly PackKind[] = ["furniture", "style", "language"];

/** What an "open-packs" event asks for (#818): a kind to start with, several packs in one preview, or one pack (`items`: only those of it). */
export interface PacksAsk {
  kind?: PackKind | null;
  ids?: string[] | null;
  want?: string | null;
  items?: string[] | null;
}

/** The packs site by name, for the link at the end of Browse packs. Only a link: nothing here loads from it (hosts.test.ts). */
export const PACKS_SITE = "packs.home3d.amluto.com";
/** Its page that fits what the list shows. */
export const packsSite = (kind: PackKind | null): string => `https://packs.home3d.amluto.com/${kind === "style" ? "styles" : kind === "language" ? "languages" : "packs"}`;
export const PACKS_HOME = "https://packs.home3d.amluto.com";
/** Where somebody shares a pack of their own (#787, #792). */
export const PACKS_ADD = "https://packs.home3d.amluto.com/add";

/** A pack without a kind holds furniture, as all of them did at first. */
export const kindOfPack = (pack: { kind?: PackKind }): PackKind => pack.kind ?? "furniture";
