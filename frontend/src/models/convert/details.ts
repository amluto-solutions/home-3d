// What the import of an own 3D model may take and make (#651): the limits of a picked file and the details offered. Plain
// constants, so the item editor knows them without the import's code.

import { MAX_TRIANGLES } from "../gltf.ts";

/** The largest file read and the most triangles it may have (the stored ones keep the limits of gltf.ts). */
export const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
export const MAX_SOURCE_TRIANGLES = 4_000_000;

export const DETAILS = ["low", "medium", "high", "original"] as const;
export type Detail = (typeof DETAILS)[number];
/** Triangles and picture size (pixels a side) of each detail; "original" keeps all a stored model may have. */
export const DETAIL_LIMITS: Record<Detail, { triangles: number; picture: number }> = {
  low: { triangles: 10_000, picture: 512 },
  medium: { triangles: 50_000, picture: 1024 },
  high: { triangles: 150_000, picture: 2048 },
  original: { triangles: MAX_TRIANGLES, picture: 2048 },
};
/** The detail a new file comes in with. */
export const FIRST_DETAIL: Detail = "medium";
