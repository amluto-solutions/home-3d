// From a picture to an even grey sheet whose walls run straight (#716): colours to grey, the light of the room taken out
// (a photo's shade, coloured floors), the angle the walls run at found, and the picture redrawn turned by it.

/** A picture as it comes from a canvas, and how much of the house a pixel covers. */
export interface Picture {
  /** RGBA. */
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
  /** Metres a pixel stands for. */
  scale: number;
}

/** Grey values (0 black … 255 white), row by row. */
export interface Grey {
  px: Uint8Array;
  w: number;
  h: number;
  scale: number;
}

/** The working picture's largest number of pixels: a house of 15 × 12 m at about a centimetre and a half each. */
const MAX_PIXELS = 1.3e6;
/** White added round the turned picture (metres), so that a plan cut close at its outer walls still has an outside. */
export const MARGIN = 0.9;

export function greyOf(p: Picture): Grey {
  const px = new Uint8Array(p.width * p.height);
  for (let i = 0, o = 0; i < px.length; i++, o += 4) {
    const a = p.data[o + 3] / 255;
    px[i] = (p.data[o] * 0.299 + p.data[o + 1] * 0.587 + p.data[o + 2] * 0.114) * a + 255 * (1 - a);
  }
  return { px, w: p.width, h: p.height, scale: p.scale };
}

/** The value below which `part` (0..1) of these counted grey values lie. */
function quantile(count: Uint32Array, total: number, part: number): number {
  let n = 0;
  for (let v = 0; v < 256; v++) {
    n += count[v];
    if (n >= total * part) return v;
  }
  return 255;
}

/** How bright the paper is (0..255): the photo is too dark to read below about a quarter. */
export function paperOf(g: Grey): number {
  const count = new Uint32Array(256);
  for (let i = 0; i < g.px.length; i++) count[g.px[i]]++;
  return quantile(count, g.px.length, 0.9);
}

/**
 * The paper made evenly white: each pixel against the paper round it (the bright values of the cells of half a metre
 * near it). A photo's shade and the colour of a floor go, dark lines and walls stay.
 */
export function evened(g: Grey, paper = paperOf(g)): Grey {
  const cell = Math.max(8, Math.round(0.5 / g.scale));
  const cw = Math.ceil(g.w / cell);
  const ch = Math.ceil(g.h / cell);
  const bright = new Float32Array(cw * ch);
  for (let cy = 0; cy < ch; cy++)
    for (let cx = 0; cx < cw; cx++) {
      const count = new Uint32Array(256);
      let n = 0;
      for (let y = cy * cell; y < Math.min(g.h, (cy + 1) * cell); y++) for (let x = cx * cell; x < Math.min(g.w, (cx + 1) * cell); x++, n++) count[g.px[y * g.w + x]]++;
      bright[cy * cw + cx] = quantile(count, n, 0.85);
    }
  // the brightest of the cells round it (a cell can lie in a thick wall), then smoothed
  const around = (src: Float32Array, take: (list: number[]) => number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const list: number[] = [];
        for (let j = Math.max(0, y - 1); j <= Math.min(ch - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(cw - 1, x + 1); i++) list.push(src[j * cw + i]);
        out[y * cw + x] = take(list);
      }
    return out;
  };
  const base = around(
    around(bright, (l) => Math.max(...l)),
    (l) => l.reduce((a, b) => a + b, 0) / l.length,
  );
  const least = Math.max(24, paper * 0.35);
  const px = new Uint8Array(g.px.length);
  for (let y = 0; y < g.h; y++) {
    const fy = Math.max(0, Math.min(ch - 1, (y + 0.5) / cell - 0.5));
    const y0 = Math.min(ch - 1, Math.floor(fy));
    const y1 = Math.min(ch - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < g.w; x++) {
      const fx = Math.max(0, Math.min(cw - 1, (x + 0.5) / cell - 0.5));
      const x0 = Math.min(cw - 1, Math.floor(fx));
      const x1 = Math.min(cw - 1, x0 + 1);
      const tx = fx - x0;
      const b = (base[y0 * cw + x0] * (1 - tx) + base[y0 * cw + x1] * tx) * (1 - ty) + (base[y1 * cw + x0] * (1 - tx) + base[y1 * cw + x1] * tx) * ty;
      px[y * g.w + x] = Math.min(255, (255 * g.px[y * g.w + x]) / Math.max(least, b));
    }
  }
  return { ...g, px };
}

/**
 * The angle the walls run at in the picture, degrees (-45..45, clockwise as seen, y grows downwards): 0 for a plan that
 * lies straight. The strongest direction of the edges, then the angle at which most of them fall on common lines.
 */
export function leanOf(g: Grey): number {
  // edges by direction, in half degrees of a quarter turn
  const BINS = 180;
  const bins = new Float64Array(BINS);
  const pts: number[] = [];
  const every = Math.max(1, Math.floor((g.w * g.h) / 1.5e6));
  for (let i = g.w + 1; i < g.px.length - g.w - 1; i += every) {
    const x = i % g.w;
    if (x === 0 || x === g.w - 1) continue;
    const p = g.px;
    const gx = p[i - g.w + 1] + 2 * p[i + 1] + p[i + g.w + 1] - p[i - g.w - 1] - 2 * p[i - 1] - p[i + g.w - 1];
    const gy = p[i + g.w - 1] + 2 * p[i + g.w] + p[i + g.w + 1] - p[i - g.w - 1] - 2 * p[i - g.w] - p[i - g.w + 1];
    const m = Math.abs(gx) + Math.abs(gy);
    if (m < 160) continue;
    let a = (Math.atan2(gy, gx) * 180) / Math.PI;
    a = ((a % 90) + 90) % 90;
    bins[Math.floor(a * 2) % BINS] += m;
    pts.push(x, (i - x) / g.w, a);
  }
  if (pts.length < 300) return 0;
  const near = (b: number) => {
    let s = 0;
    for (let d = -2; d <= 2; d++) s += bins[(b + d + BINS) % BINS];
    return s;
  };
  const sum = bins.reduce((a, b) => a + b, 0);
  // the directions that stand out (a wall's hatching can be one): the walls' is the one with the longest lines
  const peaks: number[] = [];
  for (const b of [...bins.keys()].sort((a, b) => near(b) - near(a) || bins[b] - bins[a])) {
    if (peaks.length > 2 || near(b) < (sum * 5 * 3) / BINS) break;
    if (peaks.every((p) => Math.min(Math.abs(p - b), BINS - Math.abs(p - b)) > 6)) peaks.push(b);
  }
  // no direction stands out: taken as straight
  if (!peaks.length) return 0;
  // nearly straight is always tried: a photo's grain and a wall's hatching can stand out more
  let level = 0;
  for (let b = -10; b <= 10; b++) if (near((b + BINS) % BINS) > near(level)) level = (b + BINS) % BINS;
  if (peaks.every((p) => Math.min(Math.abs(p - level), BINS - Math.abs(p - level)) > 6)) peaks.push(level);
  const skip = Math.max(1, Math.floor(pts.length / 3 / 60000));
  const reach = Math.ceil(Math.hypot(g.w, g.h)) + 2;
  // the edges of a direction (at most some 30,000), thrown onto the two axes turned by the angle tried
  const linesOf = (rough: number) => {
    const lines: number[] = [];
    for (let i = 0; i < pts.length; i += 3 * skip) {
      let d = Math.abs(pts[i + 2] - rough);
      d = Math.min(d, 90 - d);
      if (d < 4) lines.push(pts[i], pts[i + 1]);
    }
    return lines;
  };
  const score = (lines: number[], deg: number) => {
    const c = Math.cos((deg * Math.PI) / 180);
    const s = Math.sin((deg * Math.PI) / 180);
    const u = new Uint16Array(2 * reach);
    const v = new Uint16Array(2 * reach);
    for (let i = 0; i < lines.length; i += 2) {
      u[Math.round(lines[i] * c + lines[i + 1] * s) + reach]++;
      v[Math.round(-lines[i] * s + lines[i + 1] * c) + reach]++;
    }
    // the few longest lines count, not the many short ones of a hatching
    u.sort();
    v.sort();
    let sum = 0;
    for (let i = u.length - 12; i < u.length; i++) sum += u[i] ** 2 + v[i] ** 2;
    return sum;
  };
  let at = 0;
  let top = -1;
  for (const b of peaks) {
    const rough = (b + 0.5) / 2;
    const lines = linesOf(rough);
    let mid = rough;
    let best = -1;
    for (const step of [0.25, 0.05]) {
      // on while the best is at the end of the stretch tried: a hard black and white scan has steps for edges, and they
      // tell the direction badly
      for (let tries = 0; tries < 4; tries++) {
        const from = mid;
        for (let k = -6; k <= 6; k++) {
          const s = score(lines, from + k * step);
          if (s > best) {
            best = s;
            mid = from + k * step;
          }
        }
        if (Math.abs(mid - from) < 5.5 * step) break;
      }
    }
    // most plans lie nearly straight, and most hatching runs at 45 degrees
    const off = Math.min(mid, 90 - mid);
    if (off < 12) best *= 3;
    if (best > top) {
      top = best;
      at = mid;
    }
  }
  const lean = at > 45 ? at - 90 : at;
  // under a tenth of a degree is a centimetre in six metres: straight
  return Math.abs(lean) < 0.1 ? 0 : Math.round(lean * 100) / 100;
}

/** The working sheet: its pixel (x, y) shows the picture's point at `(x − w/2, y − h/2) · scale` metres from its middle, turned back by `lean`. */
export function turned(g: Grey, lean: number, finest = 0.01): Grey {
  const c = Math.cos((lean * Math.PI) / 180);
  const s = Math.sin((lean * Math.PI) / 180);
  const W = g.w * g.scale;
  const H = g.h * g.scale;
  const tw = W * Math.abs(c) + H * Math.abs(s) + 2 * MARGIN;
  const th = W * Math.abs(s) + H * Math.abs(c) + 2 * MARGIN;
  const scale = Math.max(finest, g.scale / 2, Math.sqrt((tw * th) / MAX_PIXELS));
  const w = Math.round(tw / scale);
  const h = Math.round(th / scale);
  const px = new Uint8Array(w * h).fill(255);
  // several samples a pixel where the picture is finer than the sheet, so thin lines do not slip through
  const n = Math.max(1, Math.min(4, Math.ceil(scale / g.scale - 0.2)));
  const k = scale / g.scale;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const dx = (x + (i + 0.5) / n - w / 2) * k;
          const dy = (y + (j + 0.5) / n - h / 2) * k;
          const fx = dx * c - dy * s + g.w / 2 - 0.5;
          const fy = dx * s + dy * c + g.h / 2 - 0.5;
          if (fx < -0.5 || fy < -0.5 || fx > g.w - 0.5 || fy > g.h - 0.5) {
            sum += 255;
            continue;
          }
          const x0 = Math.max(0, Math.min(g.w - 1, Math.floor(fx)));
          const y0 = Math.max(0, Math.min(g.h - 1, Math.floor(fy)));
          const x1 = Math.min(g.w - 1, x0 + 1);
          const y1 = Math.min(g.h - 1, y0 + 1);
          const tx = Math.max(0, fx - x0);
          const ty = Math.max(0, fy - y0);
          sum += (g.px[y0 * g.w + x0] * (1 - tx) + g.px[y0 * g.w + x1] * tx) * (1 - ty) + (g.px[y1 * g.w + x0] * (1 - tx) + g.px[y1 * g.w + x1] * tx) * ty;
        }
      px[y * w + x] = sum / (n * n);
    }
  return { px, w, h, scale };
}
