// The two ends of a door or window on its wall, for drawing a floor (the preview, the picture).

import type { Floor, Opening, Vec2 } from "../model.ts";

export function openingEnds(f: Floor, o: Opening): [Vec2, Vec2] | null {
  const wall = o.wall ? f.walls?.find((w) => w.id === o.wall) : null;
  const room = o.wall ? null : f.rooms.find((r) => r.id === o.room_id);
  const a = wall?.a ?? room?.points[o.edge];
  const b = wall?.b ?? room?.points[(o.edge + 1) % room.points.length];
  if (!a || !b) return null;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const at = (s: number): Vec2 => [a[0] + ux * s, a[1] + uz * s];
  return [at(o.offset - o.width / 2), at(o.offset + o.width / 2)];
}
