import assert from "node:assert/strict";
import { test } from "node:test";
import { mp4 } from "./mp4.ts";

const text = (b: Uint8Array) => String.fromCharCode(...b);
const num = (b: Uint8Array, at: number) => new DataView(b.buffer, b.byteOffset).getUint32(at);

/** The boxes of a file by path (the first of each). */
function boxes(b: Uint8Array, path = "", out: Record<string, Uint8Array> = {}): Record<string, Uint8Array> {
  for (let at = 0; at < b.length; ) {
    const size = num(b, at);
    assert.ok(size >= 8 && at + size <= b.length, `box at ${path}+${at}`);
    const type = text(b.subarray(at + 4, at + 8));
    const body = b.subarray(at + 8, at + size);
    out[path + type] = body;
    if (["moov", "trak", "mdia", "minf", "stbl"].includes(type)) boxes(body, `${path}${type}/`, out);
    at += size;
  }
  return out;
}

const frames = Array.from({ length: 90 }, (_, i) => ({ data: new Uint8Array(10 + (i % 7)).fill(i), key: i % 30 === 0 }));
const file = mp4({ width: 1080, height: 1920, fps: 30, avcc: new Uint8Array([1, 100, 0, 40, 255]), frames });

test("the file is one track with the index first, and the index finds every frame", () => {
  const b = boxes(file);
  assert.deepEqual(Object.keys(b).filter((k) => !k.includes("/")), ["ftyp", "moov", "mdat"]);
  const stbl = "moov/trak/mdia/minf/stbl/";
  assert.equal(num(b[`${stbl}stsz`]!, 8), 90);
  let at = num(b[`${stbl}stco`]!, 8);
  for (let i = 0; i < 90; i++) {
    const size = num(b[`${stbl}stsz`]!, 12 + 4 * i);
    assert.deepEqual(file.subarray(at, at + size), frames[i]!.data);
    at += size;
  }
  assert.equal(at, file.length);
  assert.deepEqual([num(b[`${stbl}stss`]!, 4), num(b[`${stbl}stss`]!, 8), num(b[`${stbl}stss`]!, 12)], [3, 1, 31]);
  // 90 frames of 1/30 s
  const mdhd = b["moov/trak/mdia/mdhd"]!;
  assert.equal(num(mdhd, 16) / num(mdhd, 12), 3);
});

test("frames the encoder hands over out of order keep their place in the film", () => {
  const b = boxes(mp4({ width: 64, height: 64, fps: 30, avcc: new Uint8Array(4), colour: [1, 13, 6], frames: [0, 2, 1, 3].map((at) => ({ data: new Uint8Array(1), key: at === 0, at })) }));
  const ctts = b["moov/trak/mdia/minf/stbl/ctts"]!;
  assert.deepEqual([0, 1, 2, 3].map((i) => num(ctts, 12 + 8 * i) / 1000), [1, 2, 0, 1], "each shown at its place, one frame late");
  assert.ok(b["moov/trak/edts"], "and the edit list takes that frame off again");
  assert.equal(boxes(file)["moov/trak/edts"], undefined);
});

test("the file says nothing about who made it, when or where", () => {
  const b = boxes(file);
  for (const k of ["moov/mvhd", "moov/trak/tkhd", "moov/trak/mdia/mdhd"]) assert.deepEqual([num(b[k]!, 4), num(b[k]!, 8)], [0, 0], `${k}: no date`);
  for (const k of Object.keys(b)) assert.doesNotMatch(k, /udta|meta|uuid|free/);
});
