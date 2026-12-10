// A drawing sheet (#634): what the plan export draws, in paper millimetres (x right, y down), as a few plain shapes.
// The SVG and the PDF writers both read it, so the two files show the same drawing. Arcs are cubic curves already,
// which both formats draw natively.

export type PathCmd = ["M", number, number] | ["L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];

export interface SheetPath {
  k: "path";
  d: PathCmd[];
  /** "#rrggbb"; absent: not stroked / not filled. */
  stroke?: string;
  fill?: string;
  /** Line width in mm. */
  width?: number;
  /** Dash pattern in mm. */
  dash?: number[];
}

export interface SheetText {
  k: "text";
  /** The baseline's start, middle or end (see `anchor`), in mm. */
  x: number;
  y: number;
  text: string;
  /** Font size in mm (the height of a capital is about 0.72 of it). */
  size: number;
  anchor: "start" | "middle" | "end";
  /** Degrees, clockwise on the sheet; the text turns about (x, y). */
  angle?: number;
  bold?: boolean;
  color?: string;
  /** A band of this colour around the letters, so lines under them do not cut through (room names over furniture). */
  halo?: string;
}

export type SheetItem = SheetPath | SheetText;

export interface Sheet {
  /** Paper size in mm. */
  w: number;
  h: number;
  /** For the file's title (PDF) and the SVG's <title>. */
  title: string;
  items: SheetItem[];
}

/** A closed polygon as a path. */
export function polyPath(points: readonly (readonly [number, number])[], close = true): PathCmd[] {
  const d: PathCmd[] = points.map(([x, y], i): PathCmd => (i ? ["L", x, y] : ["M", x, y]));
  if (close && d.length) d.push(["Z"]);
  return d;
}

export function linePath(x0: number, y0: number, x1: number, y1: number): PathCmd[] {
  return [
    ["M", x0, y0],
    ["L", x1, y1],
  ];
}

/**
 * The arc of a circle about (cx, cy) from angle a0 by `sweep` radians (positive: clockwise on the sheet, y down) as
 * cubic curves of at most a quarter turn each, continuing a path at its start point.
 */
export function arcCurves(cx: number, cy: number, r: number, a0: number, sweep: number): PathCmd[] {
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
  const step = sweep / n;
  const k = (4 / 3) * Math.tan(step / 4);
  const out: PathCmd[] = [];
  let a = a0;
  for (let i = 0; i < n; i++) {
    const b = a + step;
    const [x0, y0] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [x1, y1] = [cx + r * Math.cos(b), cy + r * Math.sin(b)];
    out.push(["C", x0 - k * r * Math.sin(a), y0 + k * r * Math.cos(a), x1 + k * r * Math.sin(b), y1 - k * r * Math.cos(b), x1, y1]);
    a = b;
  }
  return out;
}

/** A full circle as a path. */
export function circlePath(cx: number, cy: number, r: number): PathCmd[] {
  return [["M", cx + r, cy], ...arcCurves(cx, cy, r, 0, 2 * Math.PI), ["Z"]];
}

/** Widths of Helvetica's characters 32-126 (1/1000 em), from its Adobe font metrics; the PDF uses that font. */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722,
  778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722,
  778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/** How wide a text is in mm at `size` (Helvetica; other characters count as a digit). */
export function textWidth(text: string, size: number, bold = false): number {
  const table = bold ? HELVETICA_BOLD : HELVETICA;
  let units = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    units += c >= 32 && c <= 126 ? table[c - 32] : 556;
  }
  return (units / 1000) * size;
}
