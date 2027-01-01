// How a door, window or garage door that slides, folds or parts across looks on a floor plan. One description for the
// editor's plan and the 2D view: lines in the opening's own measure, `k` along it from its start and `n` from the wall's
// axis towards the room.

import { leafCount, openingAction, type Opening } from "../model.ts";

export type PlanPoint = [k: number, n: number];
export interface OpeningSymbol {
  lines: [PlanPoint, PlanPoint][];
  /** Where a leaf goes when it is open: in the wall, along it, or round the corner. */
  dashed: [PlanPoint, PlanPoint][];
}

/** The symbol, or null where the opening's type already says how it is drawn. `inner` and `outer`: the wall's two faces. */
export function openingSymbol(o: Opening, width: number, inner: number, outer: number, hingeAtStart: boolean): OpeningSymbol | null {
  const action = openingAction(o);
  if (!action || ["stable", "sash", "awning", "louvre", "fixed"].includes(action)) return null;
  const lines: OpeningSymbol["lines"] = [];
  const dashed: OpeningSymbol["dashed"] = [];
  const mid = (inner - outer) / 2;
  const out = o.swing === "out";
  const face = out ? -outer : inner;
  const way = out ? -1 : 1;
  const from = (atStart: boolean) => (u: number, n: number): PlanPoint => [atStart ? u : width - u, n];
  const ends = action !== "side_hinged" && o.leaves !== 2 ? [from(hingeAtStart)] : [from(true), from(false)];
  const span = width / ends.length;
  const each = Math.round(leafCount(o) / ends.length);
  for (const at of ends) {
    if (action === "slide") {
      const step = span / each;
      for (let i = 0; i < each; i++) {
        const n = mid + (i - (each - 1) / 2) * 0.05;
        lines.push([at(Math.max(0, i * step - (i ? 0.05 : 0)), n), at((i + 1) * step, n)]);
      }
    } else if (action === "fold") {
      // half folded, so it is told from a wall
      const wide = span / each;
      const [c, k] = [Math.cos(0.7), Math.sin(0.7)];
      for (let i = 0; i < each; i++) lines.push([at(i * wide * c, mid + (i % 2 ? way * wide * k : 0)), at((i + 1) * wide * c, mid + (i % 2 ? 0 : way * wide * k))]);
    } else if (action === "pocket") {
      lines.push([at(0, mid), at(span, mid)]);
      dashed.push([at(-span, mid), at(0, mid)]);
    } else if (action === "barn") {
      const n = face + way * 0.06;
      lines.push([at(-0.05, n), at(span + (ends.length === 1 ? 0.05 : 0), n)]);
      dashed.push([at(-span, n), at(-0.05, n)]);
    } else if (action === "side_hinged") {
      lines.push([at(0, -outer), at(span * Math.cos(1.2), -outer - span * Math.sin(1.2))]);
      dashed.push([at(span * Math.cos(1.2), -outer - span * Math.sin(1.2)), at(span, -outer)]);
    } else if (action === "side_slide") {
      lines.push([at(0, inner + 0.04), at(width, inner + 0.04)]);
      dashed.push([at(0.02, inner + 0.04), at(0.02, inner + 0.04 + width)]);
    }
  }
  return { lines, dashed };
}
