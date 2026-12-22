// What this browser can make of the turn (#717), asked at run time and never guessed from its name:
//  1. WebCodecs: every frame is drawn and encoded on its own clock, as slow as the device needs; the file is an MP4.
//     Only on a secure page (https or localhost): Chrome and Android's WebView 94, Safari 16.4, Firefox 130 (desktop).
//  2. MediaRecorder on a canvas: it records in real time, so the frames are drawn first and played to it afterwards;
//     MP4 where the browser writes it (Safari, newer Chrome), else WebM. Works on plain http too.
//  3. Neither: only the picture is offered.

import type { Shape } from "./turn.ts";

/** Main ways in order; each is tried until one makes a file. */
export type VideoWay =
  | { kind: "encoder"; size: readonly [number, number]; codec: string; bitrate: number }
  | { kind: "recorder"; size: readonly [number, number]; mime: string; bitrate: number };

/** Bits a second: 10 s of the large one come to about 8 MB, of the small one to about 5 MB. */
export const BITRATE = 6_000_000;
export const BITRATE_SMALL = 3_500_000;
/** Files over this are hard to post. */
export const MAX_BYTES = 15_000_000;

// H.264 High, Main and Baseline: level 4.0 holds 1080p at 30 frames a second, 3.1 holds 720p
const LARGE = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];
const SMALL = ["avc1.64001f", "avc1.4d001f", "avc1.42e01f"];
export const RECORDER_TYPES = ["video/mp4;codecs=avc1.42E01F", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

export interface VideoEnv {
  /** VideoEncoder.isConfigSupported, or null where there is no VideoEncoder. */
  encodes: ((config: { codec: string; width: number; height: number; bitrate: number; framerate: number }) => Promise<boolean>) | null;
  /** MediaRecorder.isTypeSupported, or null without MediaRecorder or canvas.captureStream. */
  records: ((mime: string) => boolean) | null;
}

export function browserEnv(): VideoEnv {
  const canRecord = typeof MediaRecorder === "function" && typeof MediaRecorder.isTypeSupported === "function" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
  return {
    encodes:
      typeof VideoEncoder === "function" && typeof VideoFrame === "function"
        ? async (c) => !!(await VideoEncoder.isConfigSupported({ ...c, avc: { format: "avc" } })).supported
        : null,
    records: canRecord ? (mime) => MediaRecorder.isTypeSupported(mime) : null,
  };
}

/** The ways to make the video here, best first; empty = only the picture. `low`: the small size on a weak device. */
export async function videoWays(shape: Shape, low: boolean, env: VideoEnv = browserEnv()): Promise<VideoWay[]> {
  const out: VideoWay[] = [];
  if (env.encodes) {
    for (const [size, codecs, bitrate] of [...(low ? [] : [[shape.video, LARGE, BITRATE] as const]), [shape.small, SMALL, BITRATE_SMALL] as const]) {
      for (const codec of codecs) {
        const ok = await env.encodes({ codec, width: size[0], height: size[1], bitrate, framerate: 30 }).catch(() => false);
        if (!ok) continue;
        out.push({ kind: "encoder", size, codec, bitrate });
        break;
      }
    }
  }
  const mime = env.records && RECORDER_TYPES.find((m) => env.records!(m));
  if (mime) out.push({ kind: "recorder", size: shape.small, mime, bitrate: BITRATE_SMALL });
  return out;
}

export type FileKind = "png" | "mp4" | "webm";

/** The file's name: never the home's, a floor's or a date's. */
export const fileName = (kind: FileKind): string => `home-3d-share.${kind}`;

export const fileType = (kind: FileKind): string => (kind === "png" ? "image/png" : `video/${kind}`);

export const kindOf = (mime: string): FileKind => (/mp4/.test(mime) ? "mp4" : "webm");
