// Reading a model file for drawing (#633): its data, the outlines of its meshes and its pictures (made smaller above
// 2048 px).

import { parseModel, type ParsedModel } from "./gltf.ts";
import { edgeLines } from "./edges.ts";
import { decodePictures } from "./pictures.ts";


/** A model read for drawing: its data, the outline of each mesh's primitives and its pictures. */
export interface ReadModel {
  model: ParsedModel;
  /** Per mesh, per primitive: the outline's line segments in the mesh's own space. */
  edges: Float32Array[][];
  pictures: (ImageBitmap | null)[];
}

/** Reads a model file (throws ModelError for a file that is not drawn); `edges`: the neon outline's threshold (degrees); a light version's
 * few large faces meet at wider angles on a round surface, which are no edges. */
export async function readModel(data: ArrayBuffer, edges?: number): Promise<ReadModel> {
  const model = parseModel(data);
  edges ??= model.light ? 52 : 35;
  const lines = model.meshes.map((m) => m.primitives.map((p) => edgeLines(p.position, p.index, edges)));
  const pictures = await decodePictures(model.images);
  return { model, edges: lines, pictures };
}

