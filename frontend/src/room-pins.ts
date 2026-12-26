// Where the stickers of the open room stand (#802): each near its device, whole on the screen, over no other sticker, card
// or button, and touching its device or the room (#831). The one that matters most is placed first. Where there is no room for its word it shows its icon alone; where
// there is none for that either (a phone with everything shown), it waits. Pure: boxes in, places out; it runs while the
// view turns, so a sticker keeps the step it has taken as long as it can.

import type { Box } from "./components/holo-place.ts";

export interface RoomPin {
  key: string;
  /** Its device on the screen. */
  x: number;
  y: number;
  /** Its width with its word, and its height: the icon alone is as wide as high. */
  w: number;
  h: number;
  rank: number;
  /** Its word is the point of it (a number of lamps): it never stands without. */
  whole?: boolean;
}

export interface PinPlace {
  x: number;
  y: number;
  word: boolean;
}

/** The places, and how far each is from its device (px): the next pass starts from there. */
export type RoomPlaces = Map<string, PinPlace & { dx: number; dy: number }>;

/** The space kept between two stickers (px). */
const GAP = 6;
/** How far a sticker steps from its device to keep its word, and as an icon alone (px). */
const NEAR = 90;
const FAR = 220;
/** A device this far outside the free space (px) has no sticker: one has zoomed past it. */
const OUTSIDE = 70;

/** Steps round a place, the nearest first; up and down before sideways, as stickers are wide. */
const STEPS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  const u = 22;
  for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) if ((i || j) && Math.hypot(i, j) * u <= FAR) out.push([i * u, j * u]);
  return out.sort((a, b) => Math.hypot(a[0] * 1.3, a[1]) - Math.hypot(b[0] * 1.3, b[1]));
})();

/** Whether a point is in the (convex) outline of the room on the screen. */
const inside = (h: readonly (readonly [number, number])[], x: number, y: number): boolean => {
  let sign = 0;
  for (let i = 0; i < h.length; i++) {
    const [a, b] = [h[i], h[(i + 1) % h.length]];
    const s = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]));
    if (s && sign && s !== sign) return false;
    sign ||= s;
  }
  return true;
};
/** So near to its device (px, past the sticker's own edge) a sticker stands at it. */
const AT_DEVICE = 12;

/** The convex outline of points on the screen. */
export function outline(points: readonly (readonly [number, number])[]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]) as [number, number][];
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const q of list) {
      while (out.length > 1 && (out.at(-1)![0] - out.at(-2)![0]) * (q[1] - out.at(-2)![1]) - (out.at(-1)![1] - out.at(-2)![1]) * (q[0] - out.at(-2)![0]) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return p.length < 3 ? p : [...half(p), ...half(p.reverse())];
}

/** `room`: the outline of the open room on the screen; a sticker does not leave it for the empty space round it. */
export function placeRoomPins(pins: readonly RoomPin[], area: Box, blocked: readonly Box[], had: Readonly<RoomPlaces>, room: readonly (readonly [number, number])[] | null = null): RoomPlaces {
  const out: RoomPlaces = new Map();
  const taken: Box[] = [];
  const order = [...pins].sort((a, b) => b.rank - a.rank || (a.key < b.key ? -1 : 1));
  for (const p of order) {
    if (p.x < area.x0 - OUTSIDE || p.x > area.x1 + OUTSIDE || p.y < area.y0 - OUTSIDE || p.y > area.y1 + OUTSIDE) continue;
    const clear = (cx: number, cy: number, w: number, pad = 0): boolean => {
      const b = { x0: cx - w / 2 - pad, y0: cy - p.h / 2 - pad, x1: cx + w / 2 + pad, y1: cy + p.h / 2 + pad };
      if (b.x0 < area.x0 || b.x1 > area.x1 || b.y0 < area.y0 || b.y1 > area.y1) return false;
      const over = (o: Box, gap: number) => b.x0 < o.x1 + gap && b.x1 > o.x0 - gap && b.y0 < o.y1 + gap && b.y1 > o.y0 - gap;
      if (room && room.length > 2 && (Math.abs(cx - p.x) > w / 2 + AT_DEVICE || Math.abs(cy - p.y) > p.h / 2 + AT_DEVICE)) {
        // its middle, or the end that is nearer to the room
        const [l, r] = [cx - w / 2 + 8, cx + w / 2 - 8];
        if (!inside(room, cx, cy) && !inside(room, l, cy) && !inside(room, r, cy)) return false;
      }
      return !blocked.some((o) => over(o, 2)) && !taken.some((o) => over(o, GAP));
    };
    const old = had.get(p.key);
    /** The nearest free place for this width, within `reach`; `pad`: with a little more space (a change must be worth it). */
    const find = (w: number, reach: number, pad = 0): [number, number] | null => {
      // on its device, as far as the edge lets it
      const ix = Math.min(area.x1 - w / 2, Math.max(area.x0 + w / 2, p.x));
      const iy = Math.min(area.y1 - p.h / 2, Math.max(area.y0 + p.h / 2, p.y));
      if (clear(ix, iy, w, pad)) return [ix, iy];
      if (old && Math.hypot(old.dx, old.dy) <= reach && clear(p.x + old.dx, p.y + old.dy, w)) return [p.x + old.dx, p.y + old.dy];
      for (const [dx, dy] of STEPS) {
        if (Math.hypot(dx, dy) > reach) continue;
        if (clear(ix + dx, iy + dy, w, pad)) return [ix + dx, iy + dy];
      }
      return null;
    };
    const wordy = p.w > p.h;
    let word = wordy;
    let at = wordy ? find(p.w, p.whole ? FAR : NEAR, old && !old.word ? 3 : 0) : null;
    if (!at && !p.whole) {
      word = false;
      at = find(p.h, FAR);
    }
    if (!at) continue;
    const w = word ? p.w : p.h;
    taken.push({ x0: at[0] - w / 2, y0: at[1] - p.h / 2, x1: at[0] + w / 2, y1: at[1] + p.h / 2 });
    out.set(p.key, { x: at[0], y: at[1], word, dx: at[0] - p.x, dy: at[1] - p.y });
  }
  return out;
}
