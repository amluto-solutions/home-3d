// Finding the rooms in a floor plan picture (#716). The picture becomes an even grey sheet lying straight (sheet.ts);
// its walls are read in several ways, as plans are drawn in several (solid, two lines, hatched, one thin line); door and
// window gaps are closed; the empty areas left are the rooms, and the reading whose rooms look most like a house wins.
// Pure: runs in a worker (worker.ts), or in slices on the page where there is none. Nothing leaves the device.

import type { Vec2 } from "../model.ts";
import { closed, fillStrip, inverted, opened, outline, parts, strips, withoutSmall, type Size } from "./masks.ts";
import { areaOf, cornersOf, fixedSides, insideOf, joinSides, shareInside, sidesOf, tidy, type Side } from "./sides.ts";
import { evened, greyOf, leanOf, paperOf, turned, type Grey, type Picture } from "./sheet.ts";

/** Why nothing was found, for a message that says what to do: too dark, no walls to be seen, walls that enclose nothing. */
export type Problem = "dark" | "faint" | "open";

export interface FindJob {
  picture: Picture;
  /** How far the picture is turned in the plan (degrees, clockwise). */
  rotation: number;
  /** The rooms of the floor already drawn, in the plan's directions, measured from the picture's middle (metres). */
  drawn: Vec2[][];
  /** They run along the plan's axes (or there are none): the new ones do too, and a picture that leans is turned for it. */
  square: boolean;
}

export interface FindResult {
  /** The rooms' outlines as the plan stores them, measured from the picture's middle, in the plan's directions. */
  rooms: Vec2[][];
  /** The rooms are given straight, but in the picture they lean by this (degrees, clockwise): it is to be turned back by it. */
  lean: number;
  /** Rooms left out because one is drawn there already. */
  taken: number;
  /** The usual thickness of the inner and the outer walls, metres. */
  inner: number | null;
  outer: number | null;
  problem?: Problem;
  /** How the walls were read (for the tests' report). */
  how?: string;
}

/** The thickest wall that is still one (an old house's outer walls; blocks beyond it are something else). */
const THICKEST = 0.75;
/** The thickest wall between two rooms that is drawn as two lines or joined as one. */
const WALL = 0.5;
/** A gap up to this width in a wall is a door, whatever is drawn in it. */
const DOOR = 1.3;
/** Up to this width it is a window or a sliding door, when a line runs along it. */
const WINDOW = 6;
/** The smallest room: a toilet. */
const SMALLEST = 0.8;
const NARROWEST = 0.6;
/** A picture that leans more than this (degrees) lies as it is meant to: the house stands at an angle in the plan. */
const LEANING = 10;

/** One way of reading the walls. */
export interface Way {
  /** What counts as dark (0..255). */
  dark: number;
  /** The thinnest solid wall, metres; 0: single lines count. */
  thin: number;
  /** Two lines side by side are one wall. */
  hollow: boolean;
  /** Close hatching up to this wide first, metres. */
  hatch: number;
}

export const WAYS: Way[] = [
  { dark: 128, thin: 0.06, hollow: false, hatch: 0 },
  { dark: 80, thin: 0.06, hollow: false, hatch: 0 },
  { dark: 128, thin: 0.035, hollow: false, hatch: 0 },
  { dark: 190, thin: 0.06, hollow: false, hatch: 0 },
  { dark: 128, thin: 0.05, hollow: true, hatch: 0 },
  { dark: 200, thin: 0.05, hollow: true, hatch: 0 },
  { dark: 200, thin: 0.06, hollow: false, hatch: 0.09 },
  { dark: 200, thin: 0, hollow: false, hatch: 0 },
];

interface Reading {
  sides: Side[][];
  score: number;
  walls: Uint8Array;
  how: string;
  /** Some walls were there, whether or not they enclose rooms. */
  seen: boolean;
}

/** Yields how far it is (0..1) between its steps. */
export function* findRooms(job: FindJob): Generator<number, FindResult> {
  const none = (problem: Problem): FindResult => ({ rooms: [], lean: 0, taken: 0, inner: null, outer: null, problem });
  const raw = greyOf(job.picture);
  const paper = paperOf(raw);
  if (paper < 60) return none("dark");
  yield 0.03;
  const even = evened(raw, paper);
  yield 0.08;
  const lean = leanOf(even);
  yield 0.12;
  const sheet = turned(even, lean);
  yield 0.15;
  let best: Reading | null = null;
  let seen = false;
  for (const [i, way] of WAYS.entries()) {
    const r = readWay(sheet, way);
    seen ||= r.seen;
    if (!best || r.score > best.score * 1.01) best = r;
    yield 0.15 + (0.8 * (i + 1)) / WAYS.length;
  }
  if (!best?.sides.length) return none(seen ? "open" : "faint");

  // from the sheet to the plan's directions: whole quarter turns are exact, what is left over is the lean
  const turn = lean + job.rotation;
  const quarter = Math.round(turn / 90);
  const rest = Math.round((turn - quarter * 90) * 100) / 100;
  const straight = job.square && Math.abs(rest) <= LEANING;
  const outer = outerWall(best, sheet);
  const drawn = job.drawn.map((r) => fixedSides(r.map((p) => spin(straight ? p : swing(p, -rest), -quarter))));
  const thick = joinSides([...best.sides, ...drawn], WALL);
  thick.sort((a, b) => a.thick - b.thick);
  const rooms: Vec2[][] = [];
  let taken = 0;
  for (const sides of best.sides) {
    const pts = cornersOf(tidy(sides, 0.03)) ?? cornersOf(sides);
    if (!pts || areaOf(pts) < SMALLEST * 0.8) continue;
    const room = pts.map((p) => (straight ? spin(p, quarter) : swing(spin(p, quarter), rest)));
    if (job.drawn.some((d) => shareInside(room, d) > 0.15 || shareInside(d, room) > 0.3)) taken++;
    else rooms.push(room);
  }
  // as one reads: from the top left
  const top = (r: Vec2[]) => Math.min(...r.map((p) => p[1])) * 2 + Math.min(...r.map((p) => p[0]));
  rooms.sort((a, b) => top(a) - top(b));
  return { rooms, lean: straight ? rest : 0, taken, inner: middleOf(thick), outer, how: best.how };
}

/** A whole number of quarter turns clockwise (y down). */
function spin([x, y]: Vec2, quarters: number): Vec2 {
  const q = ((quarters % 4) + 4) % 4;
  return q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x];
}

/** Turned by an angle (degrees, clockwise; y down). */
function swing([x, y]: Vec2, deg: number): Vec2 {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return [x * c - y * s, x * s + y * c];
}

/** The thickness half of the walls' length lies under. */
function middleOf(list: { thick: number; length: number }[]): number | null {
  const half = list.reduce((s, x) => s + x.length, 0) / 2;
  let n = 0;
  for (const x of list) {
    n += x.length;
    if (n >= half && x.thick > 0.03) return Math.round(x.thick * 100) / 100;
  }
  return null;
}

/** The walls of a sheet in one way of reading them, with their door and window gaps closed. */
export function wallsOf(sheet: Grey, way: Way): { walls: Uint8Array; gaps: Uint8Array } {
  const size: Size = { w: sheet.w, h: sheet.h };
  const px = (m: number) => Math.round(m / sheet.scale);
  let dark = new Uint8Array(sheet.px.length);
  for (let i = 0; i < dark.length; i++) dark[i] = sheet.px[i] < way.dark ? 1 : 0;
  // letters and small signs go before anything can join them to a wall
  dark = withoutSmall(dark, size, px(0.45)) as typeof dark;
  let walls: Uint8Array;
  if (way.thin === 0) walls = longLines(dark, size, px(0.7));
  else {
    walls = opened(way.hatch ? closed(dark, size, px(way.hatch)) : dark, size, Math.max(2, px(way.thin)));
    if (way.hollow) walls = hollowWalls(dark, walls, size, px, way);
  }
  // blocks thicker than any wall: a dark table top, the desk the plan was photographed on
  const block = opened(walls, size, px(THICKEST));
  if (block.includes(1)) {
    for (let i = 0; i < walls.length; i++) if (block[i]) walls[i] = 0;
    walls = opened(walls, size, Math.max(2, px(Math.max(0.03, way.thin))));
  }
  const [inner, outer] = way.thin === 0 ? [0, 0] : thickness(walls, size, px);
  // the house's own walls say what is too thin to be one: a door's leaf, the frame of a bed
  if (inner * 0.7 > px(way.thin)) walls = opened(walls, size, Math.round(inner * 0.7));
  walls = withoutLumps(walls, size, px, Math.max(outer, px(0.12)));
  const gaps = new Uint8Array(walls.length);
  for (let round = 0; round < 2; round++)
    for (const across of [true, false]) {
      closeGaps(walls, gaps, dark, size, px, across, Math.round(inner * 0.7));
      for (let i = 0; i < walls.length; i++) if (gaps[i]) walls[i] = 1;
    }
  // what still stands alone is furniture; left in, it would push the outline of a room it stands close to the wall in
  const { labels, list } = parts(walls, size);
  const alone = list.map((p) => Math.max(p.x1 - p.x0, p.y1 - p.y0) + 1 < px(2.4));
  for (let i = 0; i < walls.length; i++) if (labels[i] && alone[labels[i] - 1]) walls[i] = 0;
  return { walls, gaps };
}

/** How thick the thinner and the thicker walls of a sheet are (pixels): the stretches of wall longer than a door's leaf. */
function thickness(walls: Uint8Array, size: Size, px: (m: number) => number): [number, number] {
  const free = inverted(walls);
  const bars: { thick: number; long: number }[] = [];
  for (const across of [true, false])
    for (const s of strips(free, size, 2, px(THICKEST), across, 1)) {
      const long = s.to - s.from + 1;
      const [a, b] = s.runs[s.runs.length >> 1];
      if (long >= px(1.3)) bars.push({ thick: b - a + 1, long });
    }
  bars.sort((a, b) => a.thick - b.thick);
  const all = bars.reduce((n, b) => n + b.long, 0);
  const at = (long: number) => {
    let n = 0;
    for (const b of bars) if ((n += b.long) >= long) return b.thick;
    return 0;
  };
  // the thinner ones: at least a short wall of them (a house may have one inner wall only)
  return [at(Math.max(px(1.5), all * 0.1)), at(all * 0.85)];
}

/** Without what stands alone and is no piece of wall: too short, or thicker than the walls are (a bed's head, a filled chair). */
function withoutLumps(walls: Uint8Array, size: Size, px: (m: number) => number, outer: number): Uint8Array {
  const { labels, list } = parts(walls, size);
  const fat = opened(walls, size, Math.round(outer * 1.35));
  const lump = new Uint8Array(list.length + 1);
  for (let i = 0; i < fat.length; i++) if (fat[i]) lump[labels[i]] = 1;
  const keep = list.map((p, i) => {
    const long = Math.max(p.x1 - p.x0, p.y1 - p.y0) + 1;
    return long >= px(2.4) || (long >= px(0.25) && !lump[i + 1]);
  });
  const out = new Uint8Array(walls.length);
  for (let i = 0; i < walls.length; i++) if (labels[i] && keep[labels[i] - 1]) out[i] = 1;
  return out;
}

/** Pixels on straight horizontal or vertical runs at least `n` long: plans whose walls are single lines. */
function longLines(dark: Uint8Array, { w, h }: Size, n: number): Uint8Array {
  const out = new Uint8Array(dark.length);
  for (const [lines, len, step, jump] of [[h, w, 1, w], [w, h, w, 1]])
    for (let l = 0; l < lines; l++)
      for (let i = 0; i < len; i++) {
        if (!dark[l * jump + i * step]) continue;
        let e = i;
        while (e < len && dark[l * jump + e * step]) e++;
        if (e - i >= n) for (let k = i; k < e; k++) out[l * jump + k * step] = 1;
        i = e;
      }
  return out;
}

/**
 * Walls drawn as two lines: the closed white areas between them, narrower than a wall is thick anywhere and longer than
 * that, are filled with the lines round them. A gap between a sofa and the wall belongs to the room, which is wide.
 */
function hollowWalls(dark: Uint8Array, solid: Uint8Array, size: Size, px: (m: number) => number, way: Way): Uint8Array {
  const free = inverted(dark);
  const { labels, list } = parts(free, size);
  // how thick each area is: the largest square that fits into it
  const steps = [0.05, 0.15, 0.25, 0.35, WALL];
  const fits = new Uint8Array(list.length + 1);
  steps.forEach((t, k) => {
    const m = opened(free, size, Math.max(2, px(t)));
    for (let i = 0; i < labels.length; i++) if (m[i]) fits[labels[i]] = k + 1;
  });
  // long for its thickness: a chair, a pillow or the quarter circle of a door is not
  const inWall = list.map((p, i) => {
    const k = fits[i + 1];
    const thick = px(steps[k] ?? 0);
    return k > 0 && k < steps.length && p.area > thick * thick * (k > 2 ? 2 : 1.2);
  });
  const filled = solid.slice();
  for (let i = 0; i < filled.length; i++) if (labels[i] && inWall[labels[i] - 1]) filled[i] = 1;
  // the lines beside them: a few pixels further, where it is dark
  const line = Math.max(2, px(0.05));
  const grown = closed(filled, size, line);
  const out = filled.slice();
  const { w, h } = size;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!filled[y * w + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        for (let k = 1; k <= line; k++) {
          const [a, b] = [x + dx * k, y + dy * k];
          if (a < 0 || b < 0 || a >= w || b >= h || filled[b * w + a] || !dark[b * w + a]) break;
          out[b * w + a] = 1;
        }
    }
  for (let i = 0; i < out.length; i++) if (grown[i] && dark[i]) out[i] = 1;
  return opened(closed(out, size, 3), size, Math.max(2, px(way.thin)));
}

/** Gaps in a wall closed: a strip as deep as a wall between two ends; a wide one only where a window's lines run along it. */
function closeGaps(walls: Uint8Array, out: Uint8Array, dark: Uint8Array, size: Size, px: (m: number) => number, across: boolean, least: number): void {
  const { w, h } = size;
  const at = (l: number, i: number) => (across ? l * w + i : i * w + l);
  const [rows, len] = across ? [h, w] : [w, h];
  const { labels, list } = parts(walls, size);
  // a loose piece (a wall between two doors, or a line of furniture) starts no gap by itself
  const firm = (l: number, i: number) => {
    const p = list[labels[at(l, i)] - 1];
    return !!p && Math.max(p.x1 - p.x0, p.y1 - p.y0) >= px(1.2);
  };
  for (const s of strips(walls, size, 1, px(WINDOW), across, Math.max(1, px(0.025)))) {
    const deep = s.to - s.from + 1;
    if (deep > px(THICKEST) || deep < least) continue;
    const mid = s.runs[s.runs.length >> 1];
    const row = s.from + (s.runs.length >> 1);
    const wide = mid[1] - mid[0] + 1;
    // a wall that runs on in the gap's direction, about as thick as the gap is deep; not the side of a wall across
    const runs = (from: number, dir: 1 | -1) => {
      let n = 0;
      for (let i = from; i >= 0 && i < len && walls[at(row, i)] && n < px(0.2); i += dir) n++;
      if (n < px(0.2)) return false;
      const i = from + dir * px(0.04);
      let a = row;
      let b = row;
      while (a > 0 && walls[at(a - 1, i)]) a--;
      while (b < rows - 1 && walls[at(b + 1, i)]) b++;
      return b - a + 1 <= deep * 1.6 + px(0.05);
    };
    const [one, two] = [runs(mid[0] - 1, -1), runs(mid[1] + 1, 1)];
    const [firm1, firm2] = [firm(row, mid[0] - 1), firm(row, mid[1] + 1)];
    if (!(one && firm1) && !(two && firm2)) continue;
    // too narrow for a door: only a wall that goes on on the other side (not the end of a door's leaf near a wall)
    if (!(one && two) && wide < px(0.55)) continue;
    // a gap has a room on both sides; the corner between a door and the next wall has the wall on one
    const walled = (l: number) => {
      let n = 0;
      if (l >= 0 && l < rows) for (let i = mid[0]; i <= mid[1]; i++) n += walls[at(l, i)];
      return n > wide / 2;
    };
    if (walled(s.from - 2) || walled(s.to + 2)) continue;
    if (wide > px(DOOR)) {
      // a line along the gap, one pixel up or down along the way
      let best = 0;
      for (let l = s.from; l <= s.to; l++) {
        let hit = 0;
        for (let i = mid[0]; i <= mid[1]; i++) if (dark[at(l, i)] || (l > s.from && dark[at(l - 1, i)]) || (l < s.to && dark[at(l + 1, i)])) hit++;
        best = Math.max(best, hit);
      }
      if (best < wide * 0.85) continue;
    }
    fillStrip(out, size, s, across);
  }
}

/** The rooms of a sheet in one way of reading its walls, and how much they look like a house's. */
export function readWay(sheet: Grey, way: Way): Reading {
  const size: Size = { w: sheet.w, h: sheet.h };
  const px = (m: number) => Math.round(m / sheet.scale);
  const { walls } = wallsOf(sheet, way);
  const how = `${way.dark}/${way.thin}${way.hollow ? "/hollow" : ""}${way.hatch ? "/hatch" : ""}`;
  // what is left between the walls, slits closed that no one walks through
  const free = opened(inverted(walls), size, px(0.35));
  const { labels, list } = parts(free, size);
  const found: { sides: Side[]; pts: Vec2[]; area: number }[] = [];
  const outside = labels[0];
  list.forEach((p, i) => {
    const id = i + 1;
    if (id === outside || p.x0 === 0 || p.y0 === 0 || p.x1 === size.w - 1 || p.y1 === size.h - 1) return;
    if (p.area * sheet.scale ** 2 < SMALLEST || Math.min(p.x1 - p.x0, p.y1 - p.y0) + 1 < px(NARROWEST)) return;
    const raw = outline(labels, size, id, p).map(([x, y]) => [(x - size.w / 2) * sheet.scale, (y - size.h / 2) * sheet.scale] as Vec2);
    const sides = sidesOf(raw);
    const pts = cornersOf(sides);
    if (pts) found.push({ sides, pts, area: areaOf(pts) });
  });
  // the sheet's rim inside a frame, or the paper on a desk: an area round other rooms is none itself
  const holds = (r: (typeof found)[number], o: (typeof found)[number]) => o !== r && o.area < r.area && shareInside(o.pts, r.pts, 8) > 0.9;
  const houses = found.filter((r) => found.reduce((s, o) => s + (holds(r, o) ? o.area : 0), 0) < r.area * 0.3);
  // what stands inside a room is furniture (a plan's room has no hole either)
  const rooms = houses.filter((r) => !houses.some((o) => holds(o, r)));
  // the more of the house is rooms the better; plain shapes count for more than ragged ones, and of two readings that
  // cover the same the one with more rooms saw a wall the other missed
  let score = 0;
  let sound = 0;
  for (const r of rooms) {
    const plain = Math.max(0.3, 1 - 0.05 * Math.max(0, r.pts.length - 8));
    const small = r.area < 2.5;
    score += r.area * plain * (small ? 0.6 : 1);
    if (!small && r.pts.length <= 8) sound++;
  }
  score *= 1 + 0.04 * sound;
  // where any line counts, furniture does too: only when no other way finds a house
  if (way.thin === 0) score *= 0.7;
  const seen = parts(walls, size).list.some((p) => Math.max(p.x1 - p.x0, p.y1 - p.y0) > px(1.5));
  return { sides: rooms.map((r) => r.sides), score, walls, how, seen };
}

/** The usual thickness of the walls between a room and the outside: measured outwards from the rooms' sides. */
function outerWall(r: Reading, sheet: Grey): number | null {
  const { w, h, scale } = sheet;
  const list: { thick: number; length: number }[] = [];
  const outlines = r.sides.map((sides) => cornersOf(sides) ?? []);
  r.sides.forEach((sides, self) => {
    for (const s of sides) {
      if (s.n[0] !== 0 && s.n[1] !== 0) continue;
      const u: Vec2 = [-s.n[1], s.n[0]];
      for (let t = s.t0 + 0.1; t < s.t1 - 0.1; t += 0.1) {
        let k = 1;
        const at = (k: number) => {
          const x = Math.floor((s.n[0] * s.d + u[0] * t) / scale + s.n[0] * (k - 0.5) + w / 2);
          const y = Math.floor((s.n[1] * s.d + u[1] * t) / scale + s.n[1] * (k - 0.5) + h / 2);
          return x >= 0 && y >= 0 && x < w && y < h ? { x, y, on: r.walls[y * w + x] } : null;
        };
        while (at(k)?.on && k * scale < THICKEST) k++;
        const end = at(k + 2);
        if (!end || k < 2 || k * scale >= THICKEST) continue;
        // a room on the other side: an inner wall
        const p: Vec2 = [(end.x - w / 2) * scale, (end.y - h / 2) * scale];
        if (outlines.some((o, i) => i !== self && insideOf(p, o))) continue;
        list.push({ thick: (k - 1) * scale, length: 0.1 });
      }
    }
  });
  list.sort((a, b) => a.thick - b.thick);
  return middleOf(list);
}
