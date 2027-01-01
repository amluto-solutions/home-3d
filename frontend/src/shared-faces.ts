// Two parts of an item that end in the same plane (a power station's dark body and its grey lid, a bookcase's side and its
// oak top) are equally far from the camera: their colours tore into each other as the view turned. Nobody sees a
// millimetre, the depth does: of two such faces the larger one steps back, so the smaller, the detail, lies on top,
// and what lay below the larger one steps back with it: a rug's field stays on the rug.
import type { PackPart } from "./packs.ts";

/** How far the larger face steps back (m), at most a fifth of the part. */
const STEP = 0.0015;
/** Faces nearer to each other than this lie in one plane (m). */
const SAME = 0.0005;
/** Faces that only meet along an edge do not count (m). */
const OVERLAP = 0.003;
/** Two faces in one plane whose sizes differ less than this: the part that comes later in the recipe is the detail. */
const ALIKE = 1.5;
/** A part never loses more than this share of its length at one end. */
const MOST = 0.4;
/** What is left between two faces where the lower one has nothing more to give (m). */
const LEAST = 0.0003;

/** From and to along x, upwards and along z (m). */
type Span = [number, number];
interface Solid {
  at: number;
  look: string;
  /** Along which ways it ends in a flat face: a box in all three, a cylinder at its two ends, a turned box above and below, a slanted one where both its ends end. */
  flat: [boolean, boolean, boolean];
  spans: [Span, Span, Span];
  /** One flat ring or end of a turned shape (a lathe): the height in its profile. */
  level?: number;
  /** Which way that ring looks: 1 up, 0 down. */
  face?: 0 | 1;
  /** That ring lies inside the shape (the floor of a pot), so what lies on it is what one sees. */
  inner?: boolean;
}

/** The flat faces of a lathe (its rim, the floor of a pot, its two ends): the height in the profile, the radius, and whether it looks up (1) or down (0). */
function levels(profile: readonly [number, number][]): [number, number, 0 | 1][] {
  // (viewer/rings.ts: counter-clockwise runs up the outside; both ends then close along the axis)
  let turn = 0;
  const closed = [[0, profile[0][1]], ...profile, [0, profile[profile.length - 1][1]]];
  closed.forEach(([r, y], i) => {
    const [r2, y2] = closed[(i + 1) % closed.length];
    turn += r * y2 - r2 * y;
  });
  const pts = turn < 0 ? [...closed].reverse() : closed;
  const out = new Map<string, [number, number, 0 | 1]>();
  for (let i = 1; i < pts.length; i++) {
    const [[r0, y0], [r1, y1]] = [pts[i - 1], pts[i]];
    const [r, face] = [Math.max(r0, r1), r1 < r0 ? 1 : 0] as const;
    if (y0 === y1 && r0 !== r1 && r > 0.02) out.set(`${y1}|${face}`, [y1, Math.max(r, out.get(`${y1}|${face}`)?.[1] ?? 0), face]);
  }
  return [...out.values()];
}

function flatOf(p: PackPart): Solid["flat"] | null {
  if (p.node) return null;
  if (p.shape === "cyl") {
    const axis = p.axis ?? "y";
    // (turned about its upright axis, a lying one ends askew)
    return p.rot && axis !== "y" ? null : [axis === "x", axis === "y", axis === "z"];
  }
  if (p.shape === "loft") return p.rot ? [false, true, false] : [(p.tx ?? p.x) === p.x && (p.tw ?? p.w) === p.w, true, (p.tz ?? p.z) === p.z && (p.td ?? p.d) === p.d];
  return p.shape === "box" || p.shape === "rbox" ? [!p.rot, true, !p.rot] : null;
}
const overlap = (a: Span, b: Span): number => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const length = (s: Span): number => s[1] - s[0];

/** All faces that look one way: who lies on whom, as drawn, and how far each then has to step back so that the order stays. */
function stepBack(solids: Solid[], was: Span[][], axis: number, end: 0 | 1, hangs: boolean): Map<number, number> {
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const out = (i: number) => (end ? 1 : -1) * was[i][axis][end];
  const area = (i: number) => length(was[i][u]) * length(was[i][v]);
  const pairs: { high: number; low: number; need: number; sure: number }[] = [];
  const own = solids.map((_, i) => i).filter((i) => {
    const s = solids[i];
    // what stands on the floor is not seen from below, a ceiling lamp is
    return s.flat[axis] && (s.face ?? end) === end && (hangs || axis !== 1 || end === 1 || was[i][1][0] >= OVERLAP);
  });
  let close = false;
  for (let n = 0; n < own.length; n++) {
    for (let m = n + 1; m < own.length; m++) {
      const [i, j] = [own[n], own[m]];
      const [a, b] = [solids[i], solids[j]];
      if (a.look === b.look || a.at === b.at) continue;
      const gap = Math.abs(out(i) - out(j));
      // (further apart than all steps together: nothing can change their order)
      if (gap > STEP * own.length || overlap(was[i][u], was[j][u]) < OVERLAP || overlap(was[i][v], was[j][v]) < OVERLAP) continue;
      let high: number;
      let sure = 1e6;
      if (gap > SAME) high = out(i) > out(j) ? i : j;
      else {
        close = true;
        const ratio = area(i) / area(j);
        sure = Math.max(ratio, 1 / ratio);
        // the floor inside a pot lies under what is in it; else the smaller one is the detail, and of two alike the later one
        if (!a.inner !== !b.inner) [high, sure] = [a.inner ? j : i, 1e5];
        else if (sure < ALIKE) high = a.at > b.at ? i : j;
        else high = ratio < 1 ? i : j;
      }
      pairs.push({ high, low: high === i ? j : i, need: gap > SAME ? Math.min(gap, STEP) : STEP, sure });
    }
  }
  const back = new Map<number, number>();
  if (!close) return back;
  // the surest first; one that would close a circle is left out
  const under = new Map<number, { high: number; need: number }[]>();
  const over = (from: number, to: number): boolean => from === to || (under.get(from) ?? []).some((e) => over(e.high, to));
  for (const { high, low, need } of pairs.sort((a, b) => b.sure - a.sure)) {
    if (!over(high, low)) under.set(low, [...(under.get(low) ?? []), { high, need }]);
  }
  // how low a face can go: a thin one has little to give, and what lies on it stops there
  const lowest = new Map<number, number>();
  const floor = (i: number): number => {
    const known = lowest.get(i);
    if (known !== undefined) return known;
    const y = Math.max(out(i) - length(was[i][axis]) * MOST, ...[...under].filter(([, over]) => over.some((e) => e.high === i)).map(([low]) => Math.min(out(i), floor(low) + LEAST)));
    lowest.set(i, y);
    return y;
  };
  const at = new Map<number, number>();
  const place = (i: number): number => {
    const known = at.get(i);
    if (known !== undefined) return known;
    const y = Math.min(out(i), Math.max(floor(i), Math.min(...(under.get(i) ?? []).map((e) => place(e.high) - e.need))));
    at.set(i, y);
    return y;
  };
  for (const i of own) {
    const y = place(i);
    if (y < out(i) - 1e-9) back.set(i, out(i) - y);
  }
  return back;
}

function apart(parts: PackPart[], w: number, d: number, h: number, hangs: boolean): PackPart[] {
  const solids: Solid[] = [];
  parts.forEach((p, at) => {
    if (p.shape === "lathe" && !p.node && p.profile?.length) {
      const ends = [Math.min(...p.profile.map((pt) => pt[1])), Math.max(...p.profile.map((pt) => pt[1]))];
      for (const [level, r, face] of levels(p.profile)) {
        const y = (p.y + p.h * level) * h;
        solids.push({ at, look: `${p.color}|${p.top ?? ""}|${p.finish ?? ""}|${p.glow ? 1 : 0}|0`, flat: [false, true, false], level, face, inner: level !== ends[face], spans: [[(p.x - (p.w * r) / 2) * w, (p.x + (p.w * r) / 2) * w], face ? [Math.min(p.y * h, y - OVERLAP), y] : [y, Math.max((p.y + p.h) * h, y + OVERLAP)], [(p.z - (p.d * r) / 2) * d, (p.z + (p.d * r) / 2) * d]] });
      }
      return;
    }
    const flat = flatOf(p);
    if (!flat) return;
    const look = `${p.color}|${p.top ?? ""}|${p.finish ?? ""}|${p.glow ? 1 : 0}|${p.screen ? 1 : 0}`;
    // a turned part: what it reaches over
    const [c, s] = p.rot ? [Math.abs(Math.cos((p.rot * Math.PI) / 180)), Math.abs(Math.sin((p.rot * Math.PI) / 180))] : [1, 0];
    const [pw, pd] = [p.w * w * c + p.d * d * s, p.w * w * s + p.d * d * c];
    // (furniture.ts cuts a part off at the item's height: joints that stand out of a paving slab end in its face)
    const spans: Solid["spans"] = [[p.x * w - pw / 2, p.x * w + pw / 2], [p.y * h, Math.min(h, (p.y + p.h) * h)], [p.z * d - pd / 2, p.z * d + pd / 2]];
    if (p.shape === "loft") {
      const [tx, tz, tw, td] = [(p.tx ?? p.x) * w, (p.tz ?? p.z) * d, ((p.tw ?? p.w) * w) / 2, ((p.td ?? p.d) * d) / 2];
      spans[0] = [Math.min(spans[0][0], tx - tw), Math.max(spans[0][1], tx + tw)];
      spans[2] = [Math.min(spans[2][0], tz - td), Math.max(spans[2][1], tz + td)];
    }
    solids.push({ at, look, flat, spans });
  });
  const moved = new Set<Solid>();
  const was = solids.map((o) => o.spans.map((span) => [...span] as Span));
  for (let axis = 0; axis < 3; axis++) {
    const back = [0, 1].map((end) => stepBack(solids, was, axis, end as 0 | 1, hangs));
    solids.forEach((s, i) => {
      const [from, to] = [back[0].get(i) ?? 0, back[1].get(i) ?? 0];
      if (!from && !to) return;
      s.spans[axis] = [was[i][axis][0] + from, was[i][axis][1] - to];
      moved.add(s);
    });
  }
  if (!moved.size) return parts;
  const out = [...parts];
  for (const { at, flat, level, face, spans: [x, y, z] } of moved) {
    if (level !== undefined) {
      const { y: from, h: tall } = parts[at];
      out[at] = { ...out[at], profile: out[at].profile!.map(([r, v], i) => [r, parts[at].profile![i][1] === level ? Math.min(1, Math.max(0, (y[face!] / h - from) / tall)) : v]) };
      continue;
    }
    // (only where it can have moved: a turned part's reach is not its width)
    const top = parts[at].shape === "loft";
    const [px, pw] = [(x[0] + x[1]) / 2 / w, length(x) / w];
    const [pz, pd] = [(z[0] + z[1]) / 2 / d, length(z) / d];
    out[at] = { ...parts[at], ...(flat[0] && { x: px, w: pw, ...(top && { tx: px, tw: pw }) }), ...(flat[1] && { y: y[0] / h, h: length(y) / h }), ...(flat[2] && { z: pz, d: pd, ...(top && { tz: pz, td: pd }) }) };
  }
  return out;
}

const done = new WeakMap<PackPart[], { size: string; parts: PackPart[] }>();

/** The parts of an item `w` x `d` x `h` m with no two colours in one plane; the same array when there are none. `hangs`: on a wall or under a ceiling, where its underside is seen. */
export function partFaces(parts: PackPart[], w: number, d: number, h: number, hangs = false): PackPart[] {
  const size = `${w}|${d}|${h}|${hangs}`;
  const known = done.get(parts);
  if (known?.size === size) return known.parts;
  const out = apart(parts, w, d, h, hangs);
  done.set(parts, { size, parts: out });
  return out;
}
