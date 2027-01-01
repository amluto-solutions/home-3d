// Clocks in the house that tell the time (2.14.1): which parts of an item are hands or digits. The packs say nothing of
// it, for an older Home 3D refuses an item with a field it does not know; and a clock that is placed already keeps its
// recipe. So the hands are found by their shape, in our clocks, in other people's and in an item somebody made for
// their own home. Pure data, no DOM and no Home Assistant.

import type { PackItem, PackPart } from "./packs.ts";

/** A hand: which one, the middle it turns about (shares of the item, as a part is placed) and the angle it is drawn at (degrees clockwise from 12). */
export interface ClockHand {
  of: "hour" | "minute";
  x: number;
  y: number;
  at: number;
}

/** Clocks whose hands cannot be found by their shape: how many parts they have, and which are hands or digits. */
interface ClockFace {
  parts: number;
  hands?: readonly ClockHands[];
  digits?: readonly number[];
}
interface ClockHands extends ClockHand {
  part: number;
  /** Where the hand belongs across the item, for one drawn apart from the middle. */
  moved?: number;
}

const FACES: Record<string, ClockFace> = {
  // its minute hand is drawn 10 mm beside the middle
  dekad_alarm_clock_10: {
    parts: 11,
    hands: [
      { part: 3, of: "hour", x: 0, y: 0.3571, at: 0 },
      { part: 2, of: "minute", x: 0, y: 0.3571, at: 90, moved: 0.2 },
    ],
  },
  clock_radio: { parts: 11, digits: [2, 3, 4, 5] },
};

/** "Clock" in the languages items are named in: only such an item is searched for hands. */
const CLOCK = /clock|uhr|klok|klock|horloge|pendule|reloj|orologi|rel[oó]gio|zegar|kello|ceas|hodin|(^|\W)[oó]ra|(^|\W)ura(\W|$)|[时時][钟鐘]|[钟鐘]$/i;

interface Bar {
  part: number;
  ends: [[number, number], [number, number]];
  long: number;
  thin: number;
}

/** A thin straight bar facing the front, in metres across and up; null for any other part. */
function bar(p: PackPart, part: number, W: number, H: number): Bar | null {
  if (p.rot || p.bind) return null;
  const at = (u: number, v: number): [number, number] => [(p.x + u * p.w) * W, (p.y + p.h / 2 + v * p.h) * H];
  let ends: Bar["ends"], thin: number;
  if (p.shape === "box" || p.shape === "rbox") {
    const [w, h] = [p.w * W, p.h * H];
    ends = w > h ? [at(-0.5, 0), at(0.5, 0)] : [at(0, -0.5), at(0, 0.5)];
    thin = Math.min(w, h);
  } else if (p.shape === "poly" && p.axis === "z" && p.pts?.length === 4) {
    const c = p.pts.map(([u, v]) => at(u, v));
    const side = (i: number): number => Math.hypot(c[i][0] - c[(i + 1) % 4][0], c[i][1] - c[(i + 1) % 4][1]);
    const middle = (i: number): [number, number] => [(c[i][0] + c[(i + 1) % 4][0]) / 2, (c[i][1] + c[(i + 1) % 4][1]) / 2];
    const short = side(0) < side(1) ? 0 : 1;
    ends = [middle(short), middle(short + 2)];
    thin = side(short);
  } else return null;
  const long = Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]);
  return long > thin * 2.5 ? { part, ends, long, thin } : null;
}

/** The two hands of a clock: the only two thin bars of one colour through the middle of a round part (the hub or the dial). The longer one is the minute hand. */
function findHands(item: PackItem): ClockHands[] | null {
  const [W, , H] = item.size;
  const bars = item.parts.flatMap((p, i) => bar(p, i, W, H) ?? []);
  const round = item.parts.filter((p) => p.axis === "z" && (p.shape === "cyl" || (p.pts?.length ?? 0) >= 12)).sort((a, b) => a.w - b.w);
  for (const hub of round) {
    const c = [hub.x * W, (hub.y + hub.h / 2) * H];
    const from = ([x, y]: [number, number]): number => Math.hypot(x - c[0], y - c[1]);
    const hands = bars.flatMap((b) => {
      const [near, far] = from(b.ends[0]) < from(b.ends[1]) ? b.ends : [b.ends[1], b.ends[0]];
      // the middle lies on the bar's own line, near its start: a hand may have a tail behind it, or begin at the hub's edge
      const [ux, uy] = [(far[0] - near[0]) / b.long, (far[1] - near[1]) / b.long];
      const [dx, dy] = [c[0] - near[0], c[1] - near[1]];
      const along = dx * ux + dy * uy;
      if (Math.abs(dx * uy - dy * ux) > Math.max(b.thin * 0.75, b.long * 0.06) || along < b.long * -0.25 || along > b.long * 0.35) return [];
      const at = (Math.atan2(far[0] - near[0], far[1] - near[1]) * 180) / Math.PI;
      return { part: b.part, reach: from(far), at: (at + 360) % 360, color: item.parts[b.part].color };
    });
    if (hands.length !== 2 || hands[0].color !== hands[1].color) continue;
    const [hour, minute] = hands.sort((a, b) => a.reach - b.reach);
    if (minute.reach < hour.reach * 1.05) continue;
    const middle = { x: hub.x, y: hub.y + hub.h / 2 };
    return [
      { part: hour.part, of: "hour", ...middle, at: hour.at },
      { part: minute.part, of: "minute", ...middle, at: minute.at },
    ];
  }
  return null;
}

const made = new WeakMap<readonly PackPart[], PackItem | null>();

/** A clock with its hands and digits marked; any other item as it is. */
export function withClockHands(item: PackItem): PackItem {
  if (!item.parts) return item;
  let out = made.get(item.parts);
  if (out === undefined) made.set(item.parts, (out = mark(item)));
  return out ?? item;
}

function mark(item: PackItem): PackItem | null {
  const known = Object.prototype.hasOwnProperty.call(FACES, item.id) ? FACES[item.id] : undefined;
  const face = known?.parts === item.parts.length ? known : undefined;
  const hands = face ? face.hands : CLOCK.test(`${item.id} ${Object.values(item.name ?? {}).join(" ")}`) ? findHands(item) : null;
  if (!hands && !face) return null;
  const parts = item.parts.slice();
  for (const { part, moved, ...hand } of hands ?? []) parts[part] = { ...parts[part], ...(moved === undefined ? {} : { x: moved }), hand };
  // the digits tell the time whether the radio plays or not
  face?.digits?.forEach((n, i) => {
    const { bind: _, ...rest } = parts[n];
    parts[n] = { ...rest, digit: i + 1 };
  });
  return { ...item, parts };
}

/** The time a clock in the house shows. */
export interface ClockTime {
  h: number;
  m: number;
  /** Digits count to 12. */
  h12: boolean;
}

/** An empty digit: the tens of an hour below ten on a 12 hour clock. */
export const BLANK = 10;

/** Where a hand points, as a share of a turn clockwise from 12. */
export const handTurn = (of: "hour" | "minute", t: ClockTime): number => (of === "minute" ? t.m / 60 : ((t.h % 12) + t.m / 60) / 12);

/** Digit 1 to 4 of the time: hours, then minutes. */
export function clockDigit(n: number, t: ClockTime): number {
  if (n > 2) return n === 3 ? Math.floor(t.m / 10) : t.m % 10;
  const h = t.h12 ? t.h % 12 || 12 : t.h;
  return n === 2 ? h % 10 : h < 10 && t.h12 ? BLANK : Math.floor(h / 10);
}

/** The segments of each digit: top, top right, bottom right, bottom, bottom left, top left, middle. */
const SEGMENTS = [0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111];

/** A digit's box drawn as seven segments (the whole eight for an empty one, which is not shown). `w`, `h`: the item's size (m). */
export function digitParts(p: PackPart, n: number, w: number, h: number): PackPart[] {
  const on = SEGMENTS[n] ?? SEGMENTS[8];
  const [bw, bh] = [p.w * w, p.h * h];
  const t = Math.min(bw, bh / 2) * 0.2;
  const half = (bh - t) / 2;
  const box = (x: number, y: number, wide: number, high: number): PackPart => ({ ...p, x: p.x + x / w, w: wide / w, y: p.y + y / h, h: high / h, fix: undefined });
  const side = (bw - t) / 2;
  const all = [
    box(0, bh - t, bw - 2 * t, t),
    box(side, half + t / 2, t, half),
    box(side, t / 2, t, half),
    box(0, 0, bw - 2 * t, t),
    box(-side, t / 2, t, half),
    box(-side, half + t / 2, t, half),
    box(0, half, bw - 2 * t, t),
  ];
  return all.filter((_, i) => on & (1 << i));
}
