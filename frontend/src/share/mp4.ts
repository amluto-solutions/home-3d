// A small writer for MP4 files (#717): one H.264 picture track with a fixed frame rate, the index before the pictures
// so a player can start at once. WebCodecs gives the encoded frames, not a file. Nothing but what a player needs goes
// in: no title, no maker, no place, and the creation time stays zero.

export interface Mp4Frame {
  data: Uint8Array;
  key: boolean;
  /** Its place in the film, where the encoder hands the frames over in another order (B-frames); none = as they come. */
  at?: number;
}

export interface Mp4Video {
  width: number;
  height: number;
  fps: number;
  /** The decoder's settings (the content of the `avcC` box), as the encoder reports them. */
  avcc: Uint8Array;
  frames: readonly Mp4Frame[];
  /** Primaries, transfer and matrix as the H.264 standard numbers them; none = left out. */
  colour?: readonly [number, number, number] | null;
}

const enc = new TextEncoder();
const u16 = (...v: number[]) => v.flatMap((n) => [(n >>> 8) & 255, n & 255]);
const u32 = (...v: number[]) => v.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);

function join(parts: readonly (Uint8Array | readonly number[])[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function box(type: string, ...parts: (Uint8Array | readonly number[])[]): Uint8Array {
  const body = join(parts);
  return join([u32(body.length + 8), enc.encode(type), body]);
}

const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
/** Ticks a second; every common frame rate divides it. */
const SCALE = 30_000;

export function mp4(v: Mp4Video): Uint8Array {
  const n = v.frames.length;
  if (!n) throw new Error("no frames");
  const tick = Math.round(SCALE / v.fps);
  const length = tick * n;
  const keys = v.frames.flatMap((f, i) => (f.key ? [i + 1] : []));
  // frames out of order are shown later than they are read: all by as much as the worst needs, taken off again by the
  // edit list
  const late = v.frames.map((f, i) => (f.at ?? i) - i);
  const lead = Math.max(0, -late.reduce((a, b) => Math.min(a, b), 0));
  const mixed = late.some((d) => d !== 0);
  const ftyp = box("ftyp", enc.encode("isom"), u32(512), enc.encode("isomiso2avc1mp41"));

  const moov = (at: number) => {
    const avc1 = box(
      "avc1",
      u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(v.width, v.height), u32(0x480000, 0x480000, 0), u16(1),
      new Uint8Array(32), u16(24, 0xffff),
      box("avcC", v.avcc),
      // which colours the numbers stand for, so that every player shows them alike
      ...(v.colour ? [box("colr", enc.encode("nclx"), u16(...v.colour), [0])] : []),
    );
    const stbl = box(
      "stbl",
      box("stsd", u32(0, 1), avc1),
      box("stts", u32(0, 1, n, tick)),
      ...(mixed ? [box("ctts", u32(0, n), late.flatMap((d) => u32(1, (d + lead) * tick)))] : []),
      box("stss", u32(0, keys.length, ...keys)),
      box("stsc", u32(0, 1, 1, n, 1)),
      box("stsz", u32(0, 0, n), v.frames.flatMap((f) => u32(f.data.length))),
      box("stco", u32(0, 1, at)),
    );
    const minf = box("minf", box("vmhd", u32(1, 0, 0)), box("dinf", box("dref", u32(0, 1), box("url ", u32(1)))), stbl);
    const mdia = box("mdia", box("mdhd", u32(0, 0, 0, SCALE, length), u16(0x55c4, 0)), box("hdlr", u32(0, 0), enc.encode("vide"), u32(0, 0, 0), [0]), minf);
    const trak = box("trak", box("tkhd", u32(3, 0, 0, 1, 0, length, 0, 0), u16(0, 0, 0, 0), MATRIX, u32(v.width * 65536, v.height * 65536)), ...(lead ? [box("edts", box("elst", u32(0, 1, length, lead * tick, 0x10000)))] : []), mdia);
    return box("moov", box("mvhd", u32(0, 0, 0, SCALE, length, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, 2)), trak);
  };
  // the index names where the pictures begin, and its own length does not depend on that number
  const head = ftyp.length + moov(0).length + 8;
  const size = v.frames.reduce((s, f) => s + f.data.length, 8);
  return join([ftyp, moov(head), u32(size), enc.encode("mdat"), ...v.frames.map((f) => f.data)]);
}
