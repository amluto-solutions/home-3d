// The pictures of an own 3D model at its import (#651): made smaller and read for their colours, on a canvas. Runs in
// the import's worker (OffscreenCanvas); a browser without one keeps the pictures as they are.

import type { ModelImage } from "../gltf.ts";
import { fitTexture, openPicture, pixelsOf } from "../pictures.ts";
import type { PictureTools } from "./convert.ts";

/** Quality of the JPEGs written: no visible loss on furniture. */
const QUALITY = 0.86;

export function pictureTools(): PictureTools | null {
  if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") return null;
  return {
    async shrink(img, max, alpha) {
      const bitmap = await openPicture(img);
      if (!bitmap) return null;
      try {
        const [w, h] = fitTexture(bitmap.width, bitmap.height, max);
        const canvas = new OffscreenCanvas(w, h);
        const ctx = canvas.getContext("2d");
        if (!ctx) return img;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, w, h);
        const blob = await canvas.convertToBlob(alpha ? { type: "image/png" } : { type: "image/jpeg", quality: QUALITY });
        const same = w === bitmap.width && h === bitmap.height && /^image\/(?:png|jpeg)$/.test(img.mime);
        // a picture that is small enough stays untouched unless writing it again makes it clearly smaller
        if (same && blob.size > img.bytes.length * 0.7) return img;
        return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type } satisfies ModelImage;
      } finally {
        bitmap.close();
      }
    },
    async pixels(img) {
      const bitmap = await openPicture(img);
      if (!bitmap) return null;
      try {
        return pixelsOf(bitmap);
      } finally {
        bitmap.close();
      }
    },
  };
}
