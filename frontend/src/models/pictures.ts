// Own 3D models (#633): a model's pictures decoded for the GPU, never larger than MAX_TEXTURE pixels on a side (a 4K
// texture takes 64 MB of a wall tablet's memory; drawn at 2048 it takes a quarter). A picture that does not decode is
// left out (the material keeps its colour). Browser only (createImageBitmap); in the models bundle and the import.

import { MAX_TEXTURE, type ModelImage } from "./gltf.ts";
import { COLOUR_PIXELS, linearPixels, type Pixels } from "./surface-colour.ts";

/** The side lengths a picture is drawn at: at most `max` on its longer side, its proportions kept. */
export function fitTexture(w: number, h: number, max = MAX_TEXTURE): [number, number] {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** The most pixels a picture may claim: a small file can name a size that takes gigabytes to decode (#651). */
export const MAX_PICTURE_PIXELS = 16384 * 8192;

/** A PNG's, JPEG's or WebP's size from its first bytes, null when they do not say. */
export function pictureSize(b: Uint8Array): [number, number] | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length >= 24 && dv.getUint32(0) === 0x89504e47) return [dv.getUint32(16), dv.getUint32(20)];
  if (b.length >= 30 && dv.getUint32(0) === 0x52494646 && dv.getUint32(8) === 0x57454250) {
    const kind = dv.getUint32(12);
    const u24 = (at: number) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16);
    if (kind === 0x56503858) return [u24(24) + 1, u24(27) + 1];
    if (kind === 0x5650384c) return [(dv.getUint32(21, true) & 0x3fff) + 1, ((dv.getUint32(21, true) >>> 14) & 0x3fff) + 1];
    if (kind === 0x56503820) return [dv.getUint16(26, true) & 0x3fff, dv.getUint16(28, true) & 0x3fff];
    return null;
  }
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  // a JPEG's frame header (SOF0 … SOF15, not the tables' markers C4, C8 and CC between them)
  for (let at = 2; at + 9 < b.length; ) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1];
    if (marker === 0xff) at++;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return [dv.getUint16(at + 7), dv.getUint16(at + 5)];
    else at += 2 + dv.getUint16(at + 2);
  }
  return null;
}

/** A picture decoded, null when it does not decode or claims too many pixels. */
export async function openPicture(img: ModelImage): Promise<ImageBitmap | null> {
  const size = pictureSize(img.bytes);
  if (!size || size[0] * size[1] > MAX_PICTURE_PIXELS) return null;
  try {
    return await createImageBitmap(new Blob([img.bytes as BlobPart], { type: img.mime }));
  } catch {
    return null;
  }
}

type Drawing = { canvas: OffscreenCanvas | HTMLCanvasElement; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null };

function drawn(bitmap: ImageBitmap, w: number, h: number): Drawing {
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d") as Drawing["ctx"];
  ctx?.drawImage(bitmap, 0, 0, w, h);
  return { canvas, ctx };
}

/** Each picture as a bitmap (null where it does not decode), made smaller where it is too large. */
export async function decodePictures(images: readonly ModelImage[], max = MAX_TEXTURE): Promise<(ImageBitmap | null)[]> {
  return Promise.all(
    images.map(async (img) => {
      try {
        const bitmap = await openPicture(img);
        if (!bitmap) return null;
        const [w, h] = fitTexture(bitmap.width, bitmap.height, max);
        if (w === bitmap.width && h === bitmap.height) return bitmap;
        const { canvas, ctx } = drawn(bitmap, w, h);
        if (!ctx) return bitmap;
        bitmap.close();
        return await createImageBitmap(canvas);
      } catch {
        return null;
      }
    }),
  );
}

/** A decoded picture as a small grid of linear colours (surface-colour.ts averages them). */
export function pixelsOf(bitmap: ImageBitmap): Pixels | null {
  const [w, h] = fitTexture(bitmap.width, bitmap.height, COLOUR_PIXELS);
  const { ctx } = drawn(bitmap, w, h);
  return ctx ? linearPixels(w, h, ctx.getImageData(0, 0, w, h).data) : null;
}
