// Whether a door or window leads out of the house (#679): the rain warning, the phone view's list before going out and
// the front door in the time travel ask the same question.
import { pointInPolygon, type Floor, type Opening, type Vec2 } from "../model.ts";
import { openingHost } from "./walls.ts";

/** The looks of a front door: it leads outside whatever is drawn behind it (a porch). */
export const FRONT_STYLES: ReadonlySet<string> = new Set(["front", "front_glass", "sidelight", "sidelights"]);

/** An opening with no other room behind it. A garage door and a front door always lead outside. */
export function leadsOutside(floor: Floor, o: Opening): boolean {
  if (o.type === "garage" || (o.type === "door" && !!o.style && FRONT_STYLES.has(o.style))) return true;
  const host = openingHost(o, floor.rooms, floor.walls ?? []);
  if (!host) return true;
  const pts = host.room.points;
  const a = pts[host.edge];
  const b = pts[(host.edge + 1) % pts.length];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 1e-6) return true;
  const u: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const probe = (s: number): Vec2 => [a[0] + u[0] * o.offset - u[1] * s, a[1] + u[1] * o.offset + u[0] * s];
  const room = (p: Vec2, not?: string) => floor.rooms.some((r) => r.id !== not && r.points.length >= 3 && pointInPolygon(p, r.points));
  // a wall drawn on its own: rooms on both sides (or the same room) make it an inner one
  if (o.wall) return !room(probe(0.4)) || !room(probe(-0.4));
  // a room's edge: the side away from the room's inside, also a shallow cupboard behind the door
  const out = pointInPolygon(probe(0.05), pts) ? -1 : 1;
  return ![0.1, 0.25, 0.4].some((s) => room(probe(out * s), o.room_id));
}
