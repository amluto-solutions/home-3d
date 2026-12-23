// The way up a stair from the Stair Kit, for the walk (#769). A lazy chunk of its own: it needs the kit's layout, and only a
// house with such a stair loads it.
import type { StairWay } from "../geometry/stair-links.ts";
import { stairLayout, type LayoutInput } from "../kits/stairs/layout.ts";
import type { Furniture, Vec2 } from "../model.ts";
import { packItem } from "../packs.ts";
import { lineAt, stairLength } from "./walk-stairs.ts";

/** Where a segment crosses an edge: how far along the segment (0 … 1), or null. */
function crossing(a: Vec2, b: Vec2, [c, d]: readonly [Vec2, Vec2]): number | null {
  const r: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const q: Vec2 = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * q[1] - r[1] * q[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= -1e-6 && t <= 1 + 1e-6 && u >= -0.02 && u <= 1.02 ? t : null;
}

/**
 * The way up a stair of the Stair Kit, whatever its shape and name (#769): along the walking line that its plan shows, in
 * the item's own coordinates, heights 0 … 1 of its rise. One rises over one going per step, and walks level on a landing.
 */
export function kitWay(f: Furniture): StairWay | null {
  const item = packItem(f.type);
  if (item?.kit?.id !== "stairs") return null;
  const p = item.kit.params as unknown as LayoutInput;
  if (!(p.rise > 0) || !(p.width > 0)) return null;
  const { walk, steps, arrive } = stairLayout(p);
  if (walk.length < 2 || !steps.length) return null;
  // where the kit's own origin lies in the item: its plan symbol draws a dot at the foot of the walking line
  const dot = [...(item.symbol ?? [])].reverse().find((s) => s.shape === "circle") as { x: number; z: number } | undefined;
  if (!dot) return null;
  const [ox, oz] = [dot.x * f.w - walk[0][0], dot.z * f.d - walk[0][1]];
  // the line from a going before the first riser to where one stands on the floor above
  const first: Vec2 = [walk[1][0] - walk[0][0], walk[1][1] - walk[0][1]];
  const n = Math.hypot(first[0], first[1]);
  const going = Math.max(0.15, p.going);
  const before = (k: number): Vec2 => [walk[0][0] - (first[0] / n) * k, walk[0][1] - (first[1] / n) * k];
  const line: Vec2[] = [before(going), ...walk];
  // the height at each step's front edge is its top; before a riser one rises over one going
  const marks: [s: number, h: number][] = [[0, 0]];
  let acc = 0;
  let k = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const len = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    for (; k < steps.length; k++) {
      const t = crossing(line[i], line[i + 1], steps[k].front);
      if (t === null) break;
      marks.push([acc + t * len, steps[k].top]);
    }
    acc += len;
  }
  if (k < steps.length) return null;
  marks.push([acc, p.rise]);
  const rises = marks.flatMap(([s, h], i): [number, number][] => (i && s - marks[i - 1][0] > going * 1.5 ? [[s - going, marks[i - 1][1]], [s, h]] : [[s, h]]));
  const height = (s: number) => {
    const i = Math.max(1, rises.findIndex((r) => r[0] >= s - 1e-9));
    const [[s0, h0], [s1, h1]] = [rises[i - 1], rises[i]];
    return h0 + (h1 - h0) * Math.min(1, Math.max(0, (s - s0) / (s1 - s0 || 1)));
  };
  // every bend of the line and every change of its slope
  const way: [number, number, number][] = [];
  const flat = line.map(([x, z]): [number, number, number] => [x, 0, z]);
  const bends = line.map((_, i) => stairLength(flat.slice(0, i + 1)));
  for (const s of [...bends, ...rises.map((r) => r[0])].sort((a, b) => a - b)) {
    const { p: q } = lineAt(flat, s);
    const last = way[way.length - 1];
    if (!last || Math.hypot(q[0] + ox - last[0], q[1] + oz - last[1]) > 1e-3) way.push([q[0] + ox, q[1] + oz, height(s) / p.rise]);
  }
  const off = before(going + 0.35);
  const end = walk[walk.length - 1];
  return { way: [[off[0] + ox, off[1] + oz, 0], ...way, [end[0] + arrive.dir[0] * 0.35 + ox, end[1] + arrive.dir[1] * 0.35 + oz, 1]], rise: p.rise };
}
