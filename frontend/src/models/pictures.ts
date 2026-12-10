// Own 3D models (#633): a model's pictures decoded for the GPU, never larger than MAX_TEXTURE pixels on a side (a 4K
// texture takes 64 MB of a wall tablet's memory; drawn at 2048 it takes a quarter). A picture that does not decode is
// left out (the material keeps its colour). Browser only (createImageBitmap); in the models bundle.

import { MAX_TEXTURE, type ModelImage } from "./gltf.ts";

/** The side lengths a picture is drawn at: at most `max` on its longer side, its proportions kept. */
export function fitTexture(w: number, h: number, max = MAX_TEXTURE): [number, number] {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Each picture as a bitmap (null where it does not decode), made smaller where it is too large. */
export async function decodePictures(images: readonly ModelImage[], max = MAX_TEXTURE): Promise<(ImageBitmap | null)[]> {
  return Promise.all(
    images.map(async (img) => {
      try {
        const bitmap = await createImageBitmap(new Blob([img.bytes as BlobPart], { type: img.mime }));
        const [w, h] = fitTexture(bitmap.width, bitmap.height, max);
        if (w === bitmap.width && h === bitmap.height) return bitmap;
        const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
        const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
        if (!ctx) return bitmap;
        ctx.drawImage(bitmap, 0, 0, w, h);
        bitmap.close();
        return await createImageBitmap(canvas);
      } catch {
        return null;
      }
    }),
  );
}
