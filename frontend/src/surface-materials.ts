// Roof, facade and floor materials (#635): the choices, their natural colours and the pattern code each surface carries
// to the patterns' lazy chunk (viewer/surface-fx.ts). Pure data and small helpers, no three.js: the plan, the editor and
// the house builder read it on every path, so it stays tiny. The patterns themselves (procedural shader code) load
// only for a plan that uses a material, and never on the Tablet level, which draws these colours flat.

/** Roof coverings: clay or concrete tiles, slate, metal standing seam, a green (sedum) roof. */
export const ROOF_MATERIALS = ["tile", "slate", "metal", "green"] as const;
export type RoofMaterial = (typeof ROOF_MATERIALS)[number];

/** Facade finishes of a wall's outer face: brick, render, timber cladding, stone. */
export const FACADE_MATERIALS = ["brick", "render", "timber", "stone"] as const;
export type FacadeMaterial = (typeof FACADE_MATERIALS)[number];

/** The floor finishes drawn with a pattern of their own (the older ones keep the neon atlas and the styles' structure). */
export const PATTERN_FLOORS = ["herringbone", "large_tiles", "vinyl"] as const;

/** The floor materials in the realistic look (#39) and the homely styles (#436): dark wood, light oak, pale tiles, a beige carpet, stone and concrete. */
export const FLOOR_REAL: Record<string, number> = {
  wood: 0x8a5a36,
  oak: 0xc4a274,
  tiles: 0xcfcfca,
  carpet: 0xaea593,
  stone: 0xa9a49c,
  concrete: 0x9d9d9a,
  // #635: herringbone parquet, large porcelain tiles, vinyl planks (their patterns: surface-fx.ts)
  herringbone: 0xa97b50,
  large_tiles: 0xd9d5cd,
  vinyl: 0xb39a7c,
};

/** Natural colours (the Homely styles, Realistic and Day): a roof's or a facade's own colour replaces them. */
export const ROOF_COLOURS: Record<RoofMaterial, number> = { tile: 0x8f4c37, slate: 0x4b5059, metal: 0x3f4852, green: 0x667a3a };
export const FACADE_COLOURS: Record<FacadeMaterial, number> = { brick: 0x9b5b45, render: 0xe8e3d8, timber: 0x8e6b4b, stone: 0xb9ae9b };

/** The pattern code of each material (0: none). Roofs 1-4, facades 5-8, floors 9-11; the shader picks by it. */
export const SURFACE_CODE: Record<string, number> = Object.fromEntries([...ROOF_MATERIALS, ...FACADE_MATERIALS, ...PATTERN_FLOORS].map((k, i) => [k, i + 1]));

/** Roof top faces carry their code in the fold attribute (roofs never fold): fold = ROOF_FOLD + code. */
export const ROOF_FOLD = 100;

const known = <T extends string>(list: readonly T[], v: unknown): T | null => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null);

/** A roof's covering: the section's own, else the roof's (an unknown word from a newer release counts as none). */
export function roofMaterialOf(roof: { material?: string | null } | null | undefined, section?: { material?: string | null } | null): RoofMaterial | null {
  return known(ROOF_MATERIALS, section?.material) ?? known(ROOF_MATERIALS, roof?.material);
}

/** A roof's own colour ("#rrggbb"): the section's, else the roof's; null: its material's colour. */
export function roofColourOf(roof: { color?: string | null } | null | undefined, section?: { color?: string | null } | null): string | null {
  const ok = (c: unknown) => (typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c) ? c : null);
  return ok(section?.color) ?? ok(roof?.color);
}

/** The finish of the outer face of a room's wall on edge `i`, or null. */
export function facadeOf(room: { facades?: (string | null)[] | null }, i: number): FacadeMaterial | null {
  return known(FACADE_MATERIALS, room.facades?.[i]);
}

interface Dressed {
  settings?: { roof?: { material?: string | null; color?: string | null; sections?: { material?: string | null; color?: string | null }[] } | null };
  floors: { rooms: { floor_material?: string; facades?: (string | null)[] | null }[] }[];
}

/** Whether a plan uses any roof material or colour or facade finish (they show through the wall colours' path). */
export function hasDressedShell(b: Dressed | null | undefined): boolean {
  const roof = b?.settings?.roof;
  return !!roof && (!!roofMaterialOf(roof) || !!roofColourOf(roof) || !!roof.sections?.some((s) => roofMaterialOf(null, s) || roofColourOf(null, s))) || !!b?.floors.some((f) => f.rooms.some((r) => r.facades?.some((x) => known(FACADE_MATERIALS, x))));
}

/** Whether a plan has a patterned surface at all: only then does the patterns' chunk load. */
export function usesSurfacePatterns(b: Dressed | null | undefined): boolean {
  const roof = b?.settings?.roof;
  return !!roof && (!!roofMaterialOf(roof) || !!roof.sections?.some((s) => roofMaterialOf(null, s))) || !!b?.floors.some((f) => f.rooms.some((r) => !!known(PATTERN_FLOORS, r.floor_material) || r.facades?.some((x) => known(FACADE_MATERIALS, x))));
}
