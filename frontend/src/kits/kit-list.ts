// The kits there are (#595), for the buttons that open the Kits page (the library's "My furniture", Settings >
// Extensions): their ids and symbols only, so the editor knows them without loading the kits bundle. A kit's title is
// the text `kit_<id>`. The kits themselves are registered in all.ts (kits bundle); kits.test.ts keeps the two equal.

export interface KitEntry {
  id: string;
  icon: string;
  /**
   * The parameter (in metres) a kit takes from the floor-to-floor height (#613: a stair's rise): a placed copy whose
   * value differs from its floor's height is offered a rebuild (kit-follow.ts). The kit's defaults take it from the floor.
   */
  follows?: string;
}

export const KIT_LIST: readonly KitEntry[] = [
  { id: "stairs", icon: "🪜", follows: "rise" },
  { id: "kitchen", icon: "🍳" },
  { id: "wardrobe", icon: "🚪" },
  { id: "bathroom", icon: "🛁" },
];

/** The library section of the household's own items (#595): every kit item, and own items without a section. */
export const MY_FURNITURE = "mine";
