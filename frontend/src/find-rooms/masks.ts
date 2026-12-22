// Black and white pictures ("masks", one byte a pixel: 1 or 0) for reading walls out of a floor plan (#716): pure
// functions on typed arrays, no canvas, so they run in a worker and in tests.

export interface Size {
  w: number;
  h: number;
}

/** Shrinks (`to` = 0) or grows (`to` = 1) along rows or columns: a pixel becomes `to` when any of the `k` from it on (or, `back`, up to it) is `to`. */
function spread(src: Uint8Array, { w, h }: Size, k: number, to: 0 | 1, across: boolean, back: boolean): Uint8Array {
  const out = new Uint8Array(src.length);
  const other = to ? 0 : 1;
  // the distance to the last pixel seen that is `to`; outside the picture nothing is filled
  const start = to === 0 ? 0 : k;
  if (across) {
    for (let y = 0; y < h; y++) {
      let since = start;
      if (back) {
        for (let p = y * w, e = p + w; p < e; p++) {
          since = src[p] === to ? 0 : since + 1;
          out[p] = since < k ? to : other;
        }
      } else {
        for (let p = y * w + w - 1, e = y * w; p >= e; p--) {
          since = src[p] === to ? 0 : since + 1;
          out[p] = since < k ? to : other;
        }
      }
    }
    return out;
  }
  // down the columns, but row by row: that is how the picture lies in memory
  const since = new Int32Array(w).fill(start);
  for (let i = 0; i < h; i++) {
    const at = (back ? i : h - 1 - i) * w;
    for (let x = 0; x < w; x++) {
      const s = src[at + x] === to ? 0 : since[x] + 1;
      since[x] = s;
      out[at + x] = s < k ? to : other;
    }
  }
  return out;
}

/** Only what a square of `k` × `k` pixels fits into stays: thin lines and text go, walls keep their exact shape. */
export function opened(src: Uint8Array, size: Size, k: number): Uint8Array {
  if (k <= 1) return src.slice();
  let m = spread(src, size, k, 0, true, false);
  m = spread(m, size, k, 0, false, false);
  m = spread(m, size, k, 1, false, true);
  return spread(m, size, k, 1, true, true);
}

export function inverted(src: Uint8Array): Uint8Array {
  const out = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = src[i] ? 0 : 1;
  return out;
}

/** Gaps a square of `k` × `k` does not fit into are filled. */
export function closed(src: Uint8Array, size: Size, k: number): Uint8Array {
  return k <= 1 ? src.slice() : inverted(opened(inverted(src), size, k));
}

export interface Part {
  area: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The connected parts of a mask: a number for each pixel (0 = none, else index + 1) and each part's size and box. */
export function parts(src: Uint8Array, { w, h }: Size, corners = false): { labels: Int32Array; list: Part[] } {
  const labels = new Int32Array(src.length);
  const list: Part[] = [];
  // whole runs of a row at a time: far fewer steps than pixel by pixel
  const stack: number[] = [];
  const reach = corners ? 1 : 0;
  for (let s = 0; s < src.length; s++) {
    if (!src[s] || labels[s]) continue;
    const id = list.length + 1;
    const part: Part = { area: 0, x0: w, y0: h, x1: 0, y1: 0 };
    stack.push(s);
    while (stack.length) {
      const p = stack.pop()!;
      if (labels[p]) continue;
      const y = (p / w) | 0;
      const row = y * w;
      let a = p;
      while (a > row && src[a - 1] && !labels[a - 1]) a--;
      let b = p;
      while (b < row + w - 1 && src[b + 1] && !labels[b + 1]) b++;
      for (let q = a; q <= b; q++) labels[q] = id;
      part.area += b - a + 1;
      part.x0 = Math.min(part.x0, a - row);
      part.x1 = Math.max(part.x1, b - row);
      part.y0 = Math.min(part.y0, y);
      part.y1 = Math.max(part.y1, y);
      for (const d of [-1, 1]) {
        if (y + d < 0 || y + d >= h) continue;
        const from = Math.max(a - reach, row) + d * w;
        const to = Math.min(b + reach, row + w - 1) + d * w;
        for (let q = from; q <= to; q++) if (src[q] && !labels[q] && (q === from || !src[q - 1] || labels[q - 1])) stack.push(q);
      }
    }
    list.push(part);
  }
  return { labels, list };
}

/** The mask without its parts whose box is smaller than `side` both ways (letters, digits, small signs). */
export function withoutSmall(src: Uint8Array, size: Size, side: number): Uint8Array {
  const { labels, list } = parts(src, size, true);
  const keep = list.map((p) => Math.max(p.x1 - p.x0, p.y1 - p.y0) + 1 >= side);
  const out = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = labels[i] && keep[labels[i] - 1] ? 1 : 0;
  return out;
}

/** An empty stretch between two filled ends, over `n` rows (or columns) in a row whose ends stay in place. */
export interface Strip {
  /** First and last row (or column) of the strip. */
  from: number;
  to: number;
  /** The empty stretch in each row: [first, last] pixel. */
  runs: [number, number][];
}

/**
 * Every empty stretch of `min` to `max` pixels between two filled pixels of a row (`across`) or a column, neighbouring
 * rows joined while both ends move by at most `slip`: a door gap in a wall is a short strip as deep as the wall is
 * thick, a wall drawn as two lines a long one as wide as the wall.
 */
export function strips(src: Uint8Array, { w, h }: Size, min: number, max: number, across: boolean, slip = 2): Strip[] {
  const [lines, len, step, jump] = across ? [h, w, 1, w] : [w, h, w, 1];
  const out: Strip[] = [];
  let open: Strip[] = [];
  for (let l = 0; l < lines; l++) {
    const next: Strip[] = [];
    let last = -1;
    let o = 0;
    for (let i = 0; i < len; i++) {
      if (!src[l * jump + i * step]) continue;
      const n = i - last - 1;
      if (last >= 0 && n >= min && n <= max) {
        const a = last + 1;
        const b = i - 1;
        // the strips of the line before are sorted by where they start
        while (o < open.length && open[o].runs[open[o].runs.length - 1][0] < a - slip) o++;
        const s = open[o];
        const r = s?.runs[s.runs.length - 1];
        if (s && r && Math.abs(r[0] - a) <= slip && Math.abs(r[1] - b) <= slip) {
          s.runs.push([a, b]);
          s.to = l;
          next.push(s);
          o++;
        } else {
          const fresh: Strip = { from: l, to: l, runs: [[a, b]] };
          out.push(fresh);
          next.push(fresh);
        }
      }
      last = i;
    }
    open = next;
  }
  return out;
}

/** Fills a strip in a mask. */
export function fillStrip(out: Uint8Array, { w }: Size, s: Strip, across: boolean): void {
  s.runs.forEach(([a, b], k) => {
    const l = s.from + k;
    for (let i = a; i <= b; i++) out[across ? l * w + i : i * w + l] = 1;
  });
}

/** The outer outline of one part of a labelled picture, along the pixels' edges (y down), only its corners. */
export function outline(labels: Int32Array, { w, h }: Size, id: number, part: Part): [number, number][] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && labels[y * w + x] === id;
  // the first pixel of the top row: its top edge belongs to the outer outline
  let sx = part.x0;
  while (!inside(sx, part.y0)) sx++;
  let [x, y, dx, dy] = [sx, part.y0, 1, 0];
  const out: [number, number][] = [[x, y]];
  do {
    // walking with the part on the right: [ahead left, ahead right] decide the turn
    const lx = x + (dx + dy - 1) / 2;
    const ly = y + (dy - dx - 1) / 2;
    const rx = x + (dx - dy - 1) / 2;
    const ry = y + (dy + dx - 1) / 2;
    if (!inside(rx, ry)) {
      out.push([x, y]);
      [dx, dy] = [-dy, dx];
    } else if (inside(lx, ly)) {
      out.push([x, y]);
      [dx, dy] = [dy, -dx];
    }
    x += dx;
    y += dy;
  } while (x !== sx || y !== part.y0);
  return out;
}
