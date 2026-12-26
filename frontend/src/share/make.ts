// Makes the files the Share dialog hands over (#717): the picture, and the turn as a video by the ways formats.ts found.
// The frames are drawn one after the other on a fixed clock, so a slow device takes longer but its video runs as evenly
// as any other. Everything happens on the device; nothing is sent anywhere.

import { fileName, fileType, kindOf, type VideoWay } from "./formats.ts";
import { mp4, type Mp4Frame } from "./mp4.ts";
import { soon, type ShareStage } from "./stage.ts";
import { FPS, FRAMES, frameAngle } from "./turn.ts";

/** The person closed or cancelled: nothing went wrong. */
export class Cancelled extends Error {}

export interface Job {
  cancelled: boolean;
  /** 0 to 1. */
  progress: (share: number) => void;
  /** The preview stands still while the film is made (reduced motion); else it shows the turn being filmed. */
  still?: boolean;
  /** The side the frame drawn last was seen from. */
  theta?: number;
}

const check = (job: Job) => {
  if (job.cancelled) throw new Cancelled();
};

const file = (blob: Blob, kind: "png" | "mp4" | "webm"): File => new File([blob], fileName(kind), { type: fileType(kind), lastModified: 0 });

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> =>
  new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error(type))), type, quality));

/** Written at once: toBlob waits for the page to have nothing to do, up to a second for each of 300 frames. */
function jpeg(c: HTMLCanvasElement): Blob {
  const text = atob(c.toDataURL("image/jpeg", 0.93).split(",")[1]!);
  return new Blob([Uint8Array.from(text, (ch) => ch.charCodeAt(0))]);
}

/** `gone`: nobody wants the picture any more. A busy page takes seconds to write it, and the next one must not wait. */
export async function makePicture(stage: ShareStage, size: readonly [number, number], gone: Promise<void>): Promise<File> {
  // on a canvas of its own: the preview can be turned again while the file is written
  const canvas = await stage.film(
    size,
    async (draw) => {
      // drawn twice: the first frame at a new size still sets up what follows it
      draw();
      return draw();
    },
    false,
  );
  const written = toBlob(canvas, "image/png").finally(() => {
    // its memory at once, not when the browser gets round to it: a new one is made after every turn of the house
    canvas.width = canvas.height = 0;
  });
  const blob = await Promise.race([written, gone]);
  if (!blob) throw new Cancelled();
  return file(blob, "png");
}

/** The turn as a video, starting at the angle given; each way is tried until one makes a file. */
export async function makeVideo(stage: ShareStage, ways: readonly VideoWay[], start: number, phi: number, job: Job): Promise<File> {
  let last: unknown = new Error("video");
  for (const way of ways) {
    check(job);
    try {
      const made = way.kind === "encoder" ? await encode(stage, way, start, phi, job) : await record(stage, way, start, phi, job);
      if (made.size > 0) return made;
    } catch (err) {
      if (err instanceof Cancelled) throw err;
      console.warn("Home 3D: video", way, err);
      last = err;
    }
  }
  throw last;
}

/** Draws every frame of the turn and waits for `take` after each. */
function turn(stage: ShareStage, size: readonly [number, number], start: number, phi: number, job: Job, share: number, take: (canvas: HTMLCanvasElement, i: number) => Promise<void>): Promise<void> {
  const at = stage.turn(phi);
  return stage.film(size, async (draw) => {
    // the walls that face the camera and the shadows settle before the first frame counts
    for (let i = 0; i < 3; i++) draw(start, at(start), phi);
    for (let i = 0; i < FRAMES; i++) {
      check(job);
      job.theta = frameAngle(i, FRAMES, start);
      await take(draw(job.theta, at(job.theta)), i);
      job.progress(((i + 1) / FRAMES) * share);
      // the page stays usable: the progress moves and Cancel works
      await soon();
    }
  }, !job.still);
}

/** How the encoder names its colours, as the numbers a file holds. */
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 };
const MATRIX: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

/** Frames encoded before the first and left out of the file: an encoder starts coarse, and the loop would show it. */
const RUN_IN = 20;

async function encode(stage: ShareStage, way: Extract<VideoWay, { kind: "encoder" }>, start: number, phi: number, job: Job): Promise<File> {
  const [width, height] = way.size;
  const step = 1e6 / FPS;
  const frames: Mp4Frame[] = [];
  let avcc: Uint8Array | null = null;
  let colour: [number, number, number] | null = null;
  let failed: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig;
      if (d?.description) {
        const src = d.description as ArrayBuffer | ArrayBufferView;
        avcc = ArrayBuffer.isView(src) ? new Uint8Array(src.buffer, src.byteOffset, src.byteLength).slice() : new Uint8Array(src).slice();
        const c = d.colorSpace;
        const nums = [PRIMARIES[c?.primaries ?? ""], TRANSFER[c?.transfer ?? ""], MATRIX[c?.matrix ?? ""]];
        if (nums.every((n) => n !== undefined)) colour = nums as [number, number, number];
      }
      const at = Math.round(chunk.timestamp / step) - RUN_IN;
      if (at < 0) return;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data, key: chunk.type === "key", at });
    },
    error: (err) => (failed = err),
  });
  try {
    encoder.configure({ codec: way.codec, width, height, bitrate: way.bitrate, framerate: FPS, latencyMode: "quality", avc: { format: "avc" } });
    const put = async (canvas: HTMLCanvasElement, i: number) => {
      // not too many frames in the encoder's hands: each is a whole picture of memory
      while (encoder.encodeQueueSize > 3 && !failed && !job.cancelled) await new Promise((r) => setTimeout(r, 4));
      if (failed) throw failed;
      const picture = canvas.width === width && canvas.height === height ? canvas : fitted(canvas, width, height);
      const frame = new VideoFrame(picture, { timestamp: Math.round((i + RUN_IN) * step), duration: Math.round(step) });
      encoder.encode(frame, { keyFrame: i === -RUN_IN || (i >= 0 && i % (2 * FPS) === 0) });
      frame.close();
    };
    await turn(stage, way.size, start, phi, job, 0.97, async (canvas, i) => {
      if (i === 0) for (let n = -RUN_IN; n < 0; n++) await put(canvas, n);
      await put(canvas, i);
    });
    await encoder.flush();
    if (failed) throw failed;
    check(job);
    if (!avcc || frames.length !== FRAMES) throw new Error(`${frames.length}/${FRAMES}`);
    const bytes = mp4({ width, height, fps: FPS, avcc, frames, colour });
    job.progress(1);
    return file(new Blob([bytes as BlobPart], { type: "video/mp4" }), "mp4");
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

/** A graphics chip that draws less than the video's size: the frame is enlarged. */
function fitted(from: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(from, 0, 0, w, h);
  return c;
}

/**
 * MediaRecorder films a canvas in real time, which drawing the house can not promise on a slow device: the frames are
 * drawn first and kept as small pictures, then played to it at the right pace.
 */
async function record(stage: ShareStage, way: Extract<VideoWay, { kind: "recorder" }>, start: number, phi: number, job: Job): Promise<File> {
  const shots: Blob[] = [];
  await turn(stage, way.size, start, phi, job, 0.6, async (canvas) => void shots.push(jpeg(canvas)));
  // a hidden page gets no steady clock: the film is played again once it shows
  for (let round = 0; round < 3; round++) {
    const made = await play(shots, way, job);
    if (made) return file(new Blob([made], { type: fileType(kindOf(way.mime)) }), kindOf(way.mime));
  }
  throw new Error("hidden");
}

async function play(shots: readonly Blob[], way: Extract<VideoWay, { kind: "recorder" }>, job: Job): Promise<Blob | null> {
  while (document.hidden) {
    check(job);
    await new Promise((r) => setTimeout(r, 250));
  }
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = way.size;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const ahead = new Map<number, Promise<ImageBitmap>>();
  const load = (i: number) => {
    if (i < shots.length && !ahead.has(i)) ahead.set(i, createImageBitmap(shots[i]!));
  };
  for (let i = 0; i < 12; i++) load(i);
  ctx.drawImage(await ahead.get(0)!, 0, 0, canvas.width, canvas.height);
  await Promise.all(ahead.values());
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType: way.mime, videoBitsPerSecond: way.bitrate });
  const parts: Blob[] = [];
  let hidden = false;
  const onHide = () => (hidden ||= document.hidden);
  document.addEventListener("visibilitychange", onHide);
  const stopped = new Promise<void>((done, fail) => {
    recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    recorder.onstop = () => done();
    recorder.onerror = (e) => fail((e as Event & { error?: unknown }).error ?? new Error("MediaRecorder"));
  });
  stopped.catch(() => undefined);
  try {
    recorder.start();
    const from = performance.now();
    for (let i = 0; i < shots.length; i++) {
      check(job);
      if (hidden) return null;
      const wait = from + (i * 1000) / FPS - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      load(i + 12);
      const picture = await ahead.get(i)!;
      ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
      picture.close();
      job.progress(0.6 + (0.4 * (i + 1)) / shots.length);
    }
    await new Promise((r) => setTimeout(r, 1000 / FPS));
    recorder.stop();
    await stopped;
    return hidden ? null : new Blob(parts);
  } finally {
    document.removeEventListener("visibilitychange", onHide);
    if (recorder.state !== "inactive") recorder.stop();
    for (const t of stream.getTracks()) t.stop();
  }
}
