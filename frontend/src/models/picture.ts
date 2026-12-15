// The item editor's side of own 3D models (#633, in the models bundle): what a model file holds (its size, triangles and the names of its
// nodes, meshes and materials, so links can be picked), and the live picture of an item drawn from one, in the neon look
// or in the model's own materials. Both load the models bundle; the picture reads the model once per page like the view.

import type { PackItem } from "../packs.ts";
import { modelNames, namedBox, parseModel, WARN_TRIANGLES } from "./gltf.ts";
import { buildCopy, drawPicture, modelTemplate, pictureMaterial, type Copy } from "./layer.ts";

/** What the item editor shows of a model file, or why it is not taken. */
export type ModelInspection =
  | {
      ok: true;
      box: [number, number, number, number, number, number];
      triangles: number;
      heavy: boolean;
      names: { nodes: string[]; meshes: string[]; materials: string[] };
      /** Where each named node, mesh or material lies (the file's space), for a link's box. */
      boxes: Record<string, [number, number, number, number, number, number]>;
    }
  | { ok: false; code: string; detail: string };

/** Reads a model file as the 3D view will (the same checks as the backend's); never throws. */
export async function inspectModel(data: ArrayBuffer): Promise<ModelInspection> {
  try {
    const model = parseModel(data);
    const names = modelNames(model);
    const boxes: Record<string, [number, number, number, number, number, number]> = {};
    for (const n of [...names.nodes, ...names.meshes, ...names.materials]) {
      const box = namedBox(model, n);
      if (box && !boxes[n]) boxes[n] = box;
    }
    return { ok: true, box: model.box, triangles: model.triangles, heavy: model.triangles > WARN_TRIANGLES, names, boxes };
  } catch (err) {
    const e = err as { code?: string; message?: string };
    return { ok: false, code: e.code ?? "not_gltf", detail: e.message ?? String(err) };
  }
}

/**
 * The editor's picture of an item drawn from an own model: like itemPicture, the model at the item's size seen from
 * `yaw` and `pitch`; `own`: in the model's own materials, lit (as the realistic look shows it). `data`: the file, when the
 * editor has it at hand (just uploaded), so it is not fetched again.
 */
export async function modelPicture(item: PackItem, size = 320, yaw = 35, pitch = 25, light = false, zoom = 1, own = false, data?: ArrayBuffer): Promise<string> {
  const tpl = await modelTemplate(item.model!.file, data);
  let made: Copy | null = null;
  // in the file's colours (#652): a material that reads them
  const file = !own && item.model!.colors === "file" ? pictureMaterial(light) : null;
  try {
    return drawPicture(
      (wall, lines) => {
        made = buildCopy(tpl, item, item.size, { own, wall: file ?? wall, lines });
        return made.root;
      },
      size,
      yaw,
      pitch,
      light,
      zoom,
      own,
    );
  } finally {
    // the copy's own materials (glowing meshes, glass)
    for (const m of (made as Copy | null)?.materials ?? []) m.dispose();
    file?.dispose();
  }
}
