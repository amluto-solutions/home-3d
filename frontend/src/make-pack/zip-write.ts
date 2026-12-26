// A small ZIP writer: folders of text files, packed with the browser's own CompressionStream where it has one. No library.

let table: Uint32Array | null = null;

/** The checksum every entry of a ZIP file carries. */
export function crc32(data: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const b of data) crc = table[(crc ^ b) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflate(data: Uint8Array): Promise<Uint8Array | null> {
  try {
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    // an older browser: the files go in as they are
    return null;
  }
}

/** A ZIP file of texts by path, in the order given. */
export async function writeZip(files: Record<string, string>, when: Date = new Date()): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const day = (Math.max(0, when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = enc.encode(path);
    const raw = enc.encode(text);
    const packed = raw.length > 200 ? await deflate(raw) : null;
    const data = packed && packed.length < raw.length ? packed : raw;
    // the fields both headers share: version, UTF-8 names, method, time, checksum, sizes, name length, no extra field
    const shared = new DataView(new ArrayBuffer(26));
    const put: [number, number, 2 | 4][] = [[0, 20, 2], [2, 0x0800, 2], [4, data === raw ? 0 : 8, 2], [6, time, 2], [8, day, 2], [10, crc32(raw), 4], [14, data.length, 4], [18, raw.length, 4], [22, name.length, 2]];
    for (const [o, v, n] of put) n === 2 ? shared.setUint16(o, v, true) : shared.setUint32(o, v, true);
    const head = new Uint8Array(shared.buffer);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), head, name, data);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    list.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), head, new Uint8Array(tail.buffer), name);
    at += 30 + name.length + data.length;
  }
  const size = list.reduce((n, p) => n + p.length, 0);
  const count = Object.keys(files).length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  const all = [...parts, ...list, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of all) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
