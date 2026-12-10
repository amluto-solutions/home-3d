// A pen for kits that draw runs of units along walls (#597 kitchen, #602 wardrobe): a run draws in its own frame (x
// along it, z out from its back, y up) and the pen puts that into a recipe builder's frame, turned by quarter turns, so
// several runs make one picture. Pure logic, no DOM.

import type { Vec2 } from "../model.ts";
import { RecipeBuilder, type P2, type PartLook } from "./recipe.ts";

/** A run's frame in the plan: a point (x, z) of the run lies at origin + ex·x + n·z. */
export interface Frame {
  origin: Vec2;
  ex: Vec2;
  n: Vec2;
}

/**
 * Where a run's parts go: the run draws in its own frame (x along it, z out from its back, y up) and a pen puts that
 * into the builder's frame, turned by a quarter turn or more (the whole kitchen as one picture).
 */
export class Pen {
  readonly b: RecipeBuilder;
  // builder x = ox + a·x + c·z, builder z = oz + b·x + d·z (a, b, c, d are 0 or ±1); kits may draw more shapes with it
  protected readonly m: [number, number, number, number, number, number];
  constructor(b: RecipeBuilder, m: [number, number, number, number, number, number] = [0, 0, 1, 0, 0, 1]) {
    this.b = b;
    this.m = m;
  }

  at(x: number, z: number): P2 {
    const [ox, oz, a, b, c, d] = this.m;
    return [ox + a * x + c * z, oz + b * x + d * z];
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: PartLook): void {
    const p = this.at(x0, z0);
    const q = this.at(x1, z1);
    this.b.box(p[0], q[0], y0, y1, p[1], q[1], look);
  }

  ball(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: PartLook): void {
    const p = this.at(x0, z0);
    const q = this.at(x1, z1);
    this.b.ball(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[1], q[1]), Math.max(p[1], q[1]), look);
  }

  cyl(x: number, z: number, r: number, y0: number, y1: number, look: PartLook): void {
    this.b.cyl(this.at(x, z), r, y0, y1, look);
  }

  /** A side outline (z, y) pushed along x from x0 to x1. */
  sideX(pts: readonly P2[], x0: number, x1: number, look: PartLook): void {
    if (this.m[2] !== 0) {
      // x stays x: the outline's z turns with the pen (the renderer winds outlines itself)
      const outline = pts.map(([z, y]) => [this.at(0, z)[1], y] as P2);
      this.b.prism("x", outline, this.at(x0, 0)[0], this.at(x1, 0)[0], look);
    } else {
      // turned a quarter: pushed along the builder's z, the outline in (builder x, y)
      const outline = pts.map(([z, y]) => [this.at(0, z)[0], y] as P2);
      this.b.prism("z", outline, this.at(x0, 0)[1], this.at(x1, 0)[1], look);
    }
  }

  /** A front outline (x, y) pushed along z from z0 to z1 (#602: a door under a sloping ceiling). */
  sideZ(pts: readonly P2[], z0: number, z1: number, look: PartLook): void {
    if (this.m[2] !== 0) {
      // x stays x: the outline's x turns with the pen, pushed along the builder's z
      const outline = pts.map(([x, y]) => [this.at(x, 0)[0], y] as P2);
      this.b.prism("z", outline, this.at(0, z0)[1], this.at(0, z1)[1], look);
    } else {
      // turned a quarter: the outline in (builder z, y), pushed along the builder's x
      const outline = pts.map(([x, y]) => [this.at(x, 0)[1], y] as P2);
      this.b.prism("x", outline, this.at(0, z0)[0], this.at(0, z1)[0], look);
    }
  }

  rect(x0: number, z0: number, x1: number, z1: number, fill = false): void {
    this.b.rect(this.at(x0, z0), this.at(x1, z1), fill);
  }

  line(x0: number, z0: number, x1: number, z1: number): void {
    this.b.line(this.at(x0, z0), this.at(x1, z1));
  }

  circle(x: number, z: number, r: number): void {
    this.b.circle(this.at(x, z), r);
  }
}


/** The pen matrix that puts `run`'s frame into `main`'s (null when the two are not square to each other). */
export function frameIn(main: Frame, run: Frame): [number, number, number, number, number, number] | null {
  const d: P2 = [run.origin[0] - main.origin[0], run.origin[1] - main.origin[1]];
  const dot = (u: P2, v: P2) => u[0] * v[0] + u[1] * v[1];
  const q = (v: number) => (Math.abs(v) < 0.05 ? 0 : Math.abs(v - 1) < 0.05 ? 1 : Math.abs(v + 1) < 0.05 ? -1 : NaN);
  const a = q(dot(run.ex, main.ex));
  const b = q(dot(run.ex, main.n));
  const c = q(dot(run.n, main.ex));
  const e = q(dot(run.n, main.n));
  if ([a, b, c, e].some(Number.isNaN)) return null;
  return [dot(d, main.ex), dot(d, main.n), a, b, c, e];
}
