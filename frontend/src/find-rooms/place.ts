// Where a found room lies in the plan (#716): the search counts from the picture's middle, the plan from its own zero.

import type { Background, Vec2 } from "../model.ts";

const mm = (v: number) => Math.round(v * 1000) / 1000;

/** The middle of a floor's picture in the plan; `aspect` is its height over its width. It stays when the picture is turned. */
export const middleOfPicture = (bg: Background, aspect: number): Vec2 => [bg.x + bg.width / 2, bg.z + (bg.width * aspect) / 2];

/** Points counted from `c`, turned about it by `deg` (clockwise as seen) and laid into the plan, to the millimetre. */
export function placed(points: readonly Vec2[], c: Vec2, deg = 0): Vec2[] {
  const cos = Math.cos((deg * Math.PI) / 180);
  const sin = Math.sin((deg * Math.PI) / 180);
  return points.map(([x, y]) => [mm(c[0] + x * cos - y * sin), mm(c[1] + x * sin + y * cos)]);
}

/** A room's outline counted from `c`, as the search wants the rooms drawn already. */
export const fromMiddle = (points: readonly Vec2[], c: Vec2): Vec2[] => points.map(([x, z]) => [x - c[0], z - c[1]]);

/** The picture's turn after `by` degrees more, within ±180. */
export const turnedBy = (rotation: number | null | undefined, by: number): number => {
  const r = (((((rotation ?? 0) + by + 180) % 360) + 360) % 360) - 180;
  return Math.round(r * 100) / 100;
};

/** Most of the drawn walls run along the plan's axes (true with nothing drawn): then new rooms do too, and a picture that leans is turned. */
export function alongAxes(rooms: readonly (readonly Vec2[])[]): boolean {
  let straight = 0;
  let all = 0;
  for (const r of rooms)
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length];
      const [dx, dy] = [Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])];
      const len = Math.hypot(dx, dy);
      all += len;
      if (Math.min(dx, dy) < len * 0.01) straight += len;
    });
  return straight >= all / 2;
}

/** The picture still has the width it got when it was put in: nobody has set its scale yet. */
export function noScaleYet(bg: Background, rooms: readonly (readonly Vec2[])[]): boolean {
  if (!rooms.length) return bg.width === 12;
  const xs = rooms.flatMap((r) => r.map((p) => p[0]));
  return bg.width === Math.max(4, mm(Math.max(...xs) - Math.min(...xs)));
}

/** Rooms no house has: the picture's scale is likely wrong. */
export function oddScale(areas: readonly number[]): boolean {
  const mid = [...areas].sort((a, b) => a - b)[areas.length >> 1] ?? 10;
  return mid < 2 || mid > 70;
}
