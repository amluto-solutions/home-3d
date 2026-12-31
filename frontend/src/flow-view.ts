// What the power flow says over the picture (#871): which users carry their name and watts, where the labels stand so that
// none lies over another, the key with the sources, and what a home still needs before there is anything to see. Pure code.

import { unreadOf, type Consumer, type EnergySummary } from "./energy.ts";
import { unreadName, unreadWord } from "./board-names.ts";
import { translate, type I18nKey } from "./i18n.ts";
import { cleanName, planName } from "./names.ts";
import type { Building } from "./model.ts";
import { batteryNow, LEAST_WATTS, powerUsers, type PowerKnown } from "./power-users.ts";
import type { DashboardDevice } from "./energy-names.ts";
import type { MeterKind, MeterToday } from "./energy-meters.ts";
import { roomAt } from "./person-dots.ts";
import type { Source } from "./energy.ts";
import type { HomeAssistant } from "./types.ts";
import type { CableLine } from "./viewer/flow-style.ts";

/** One end of a cable that uses power. */
export interface FlowUser {
  id: string;
  name: string;
  watts: number;
  floorId: string;
  roomId: string | null;
  x: number;
  z: number;
  /** A car charger: it says so in any view while it works. */
  car: boolean;
  /** Its power sensor: today's kWh are known by it. */
  power: string;
}

/** Everything a cable ends at, the biggest first, with the names and watts of the power sheet (a circuit without what is known behind it). */
export function flowUsers(hass: HomeAssistant, b: Building, consumers: readonly Consumer[], summary: EnergySummary | null, dashboard: readonly DashboardDevice[] | null = null, more: PowerKnown = {}): FlowUser[] {
  const known = new Map(powerUsers(hass, b, consumers, summary, Infinity, dashboard, more).users.map((u) => [u.id, u]));
  const out = new Map<string, FlowUser>();
  for (const c of consumers) {
    const floor = b.floors.find((f) => f.id === c.floorId);
    if (!floor || !Number.isFinite(c.x)) continue;
    const u = known.get(c.id);
    // the house's own meter, a battery's clamp: no user, whatever it measures
    if (!u && !c.wallbox && c.power >= LEAST_WATTS) continue;
    const room = roomAt(floor, [c.x, c.z]);
    const name = u?.name ?? cleanName(hass, c.id, { plan: b, own: planName(b, c.id) ?? (c.wallbox && c.id === c.powerEntity ? translate(hass, "holo_wallbox") : null) });
    const had = out.get(c.id);
    if (had) had.watts = u ? u.watts : had.watts + c.power;
    else out.set(c.id, { id: c.id, name, watts: u ? u.watts : c.power, floorId: c.floorId, roomId: room?.id ?? null, x: c.x, z: c.z, car: !!c.wallbox, power: c.powerEntity });
  }
  return [...out.values()].sort((x, y) => y.watts - x.watts || x.name.localeCompare(y.name));
}

/** A line of a board's list. `key`: the label in the picture that says the same. */
export interface BoardRow {
  name: string;
  watts: number;
  key?: string;
  /** Its name says why nothing is known: read to its end. */
  why?: true;
}

/** What stands at a point: a user of power, a source, a board with what comes in and goes out, the feed between two boards, or where a cable leaves the open room. */
export type FlowPoint =
  | ({ kind: "user"; key: string } & FlowUser)
  | { kind: "source"; key: string; source: Source; name: string; watts: number; /** It takes power now: a battery that charges, a street that is sold to. */ takes: boolean }
  | { kind: "board"; key: string; name: string; watts: number; floorId: string; /** There are several boards. */ many: boolean; from: readonly BoardRow[]; to: readonly BoardRow[] }
  | { kind: "inverter"; key: string; name: string; /** What runs through it. */ watts: number }
  | { kind: "feed"; key: string; name: string; watts: number; /** The labels of the boards it comes from and goes to. */ from: string; to: string }
  | { kind: "dot"; key: string; source: Source; /** A further battery that shares the first one's figure: the end of its cable. */ name: string; watts: number }
  | { kind: "exit"; key: string; name: string; watts: number }
  | { kind: "meter"; key: string; /** What it counts, and how much of it today. */ meter: MeterKind; name: string; text: string; watts: 0 };

/** How many users the whole house names, on a phone and on a wider picture. */
export const NAMED = { narrow: 3, wide: 5 };
/** On a phone so many give way to the names of the boards and what runs between them. */
const FOR_BOARDS = 1;
/** A few watts are no news: such a user speaks when it is tapped. */
const FEW_WATTS = 20;
/** A user below this part of what the biggest one takes is small talk from afar. */
const WORTH = 0.04;
/** The one named now keeps its label until another takes this much more. */
const KEEP = 1.15;
/** An open floor names at most so many. */
const ON_FLOOR = 14;
/** So many of the biggest users always find a place for their label: in the whole house, and on an open floor or in a room. */
export const SURE = { house: 2, floor: 3 };

/** The biggest user that found no place while a smaller one did: it chooses before the others next time. */
export const passedOver = (named: readonly string[], placed: { has(key: string): boolean }): string | undefined => named.find((k, i) => !placed.has(k) && named.slice(i + 1).some((x) => placed.has(x)));

/** Which users carry their name now, the most important first. `had`: the ones that did. */
export function namedUsers(users: readonly FlowUser[], at: { floorId: string | null; roomId: string | null; wide: boolean; boards?: boolean }, had: ReadonlySet<string> = new Set()): string[] {
  const uses = users.filter((u) => u.watts >= Math.max(LEAST_WATTS, FEW_WATTS));
  if (at.roomId) return uses.filter((u) => u.roomId === at.roomId && u.floorId === at.floorId).map((u) => u.id);
  if (at.floorId) return uses.filter((u) => u.floorId === at.floorId).slice(0, ON_FLOOR).map((u) => u.id);
  const most = uses[0]?.watts ?? 0;
  const rank = (u: FlowUser) => (u.car ? Infinity : u.watts * (had.has(u.id) ? KEEP : 1));
  return uses.filter((u) => u.watts >= most * WORTH).sort((x, y) => rank(y) - rank(x)).slice(0, at.wide ? NAMED.wide : NAMED.narrow - (at.boards ? FOR_BOARDS : 0)).map((u) => u.id);
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface LabelWish {
  key: string;
  /** The point it belongs to (px), and its own size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** It gets the nearest free place its line can reach. */
  must?: boolean;
  /** Somebody opened it: it has a place, however far. */
  asked?: boolean;
  /** Where it stands now beside its point, and what that cost: it stays there while the place is good. */
  old?: { dx: number; dy: number; cost: number };
}

export interface LabelPlace {
  left: number;
  top: number;
  /** Which of the places round its point it took: the next frame asks for the same one first. */
  way: number;
  /** How good the place is (px, see COST): the less the better. */
  cost: number;
}

/** How fine the picture is searched for a label that must have a place (px). */
const SEARCH = 12;
const GAP = 6;
/** Labels keep this far from a cable (px). */
const CLEAR = 3;
/** The places round a point: near ones first, above before below, then further off. */
const FAR = [14, 30, 50, 76, 108, 144, 190];
/** A label's line is never longer than this part of the picture's short side, within these limits (px): past it nobody sees whose it is. */
const LINE = { part: 0.22, least: 92, most: 130 };
export const WAYS: readonly (readonly [number, number, number])[] = FAR.flatMap((far) => [
  [0, -1, far],
  [0.3, -0.95, far],
  [-0.3, -0.95, far],
  [0.62, -0.8, far],
  [-0.62, -0.8, far],
  [1, 0, far],
  [-1, 0, far],
  [1, -0.45, far],
  [-1, -0.45, far],
  [0, 1, far],
  [0.3, 0.95, far],
  [-0.3, 0.95, far],
  [0.62, 0.8, far],
  [-0.62, 0.8, far],
] as const);
/** What a place costs, in px of distance: on a thin cable (more than any longer line to a free place), with its line along a cable, over one of the thick ones, below its point; the place it has now is worth so much, and that all stay where they are. What costs more is not worth a label. The last way out hides a thick cable or a point. */
const COST = { thin: 340, along: 40, over: 40, below: 4, stay: 30, stayAll: 200, near: 60, poor: 150, most: 200, hides: 900 };

/** Past this a label's line is hard to follow (px): the rest counts half as much again. */
const LONG = 60;

const meets = (a: Rect, b: Rect) => a.left < b.right + GAP && a.right > b.left - GAP && a.top < b.bottom + GAP && a.bottom > b.top - GAP;

type Line = readonly [x0: number, y0: number, x1: number, y1: number];

/** Where a label's line runs: from its point to the label's nearest edge. */
export const leader = (x: number, y: number, b: Rect): Line => [x, y, Math.min(b.right - 10, Math.max(b.left + 10, x)), Math.min(b.bottom, Math.max(b.top, y))];

/** How far a point is from a box. */
const off = (x: number, y: number, b: Rect) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));

/** Whether a line runs through a box (a clip against its four sides). */
export function crosses([x0, y0, x1, y1]: Line, b: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[x0 - x1, x0 - b.left], [x1 - x0, b.right - x0], [y0 - y1, y0 - b.top], [y1 - y0, b.bottom - y0]] as const) {
    if (!p && q < 0) return false;
    if (p < 0) t0 = Math.max(t0, q / p);
    else if (p > 0) t1 = Math.min(t1, q / p);
  }
  return t0 < t1;
}

/** The point of a cable's end that is in the picture: the end itself, or, where that lies outside or under something (`taken`), the place where its cable comes in. */
export function comesIn(p: { x: number; y: number }, area: Rect, cables: readonly CableLine[], taken: readonly Rect[] = []): { x: number; y: number } | null {
  const inside = (x: number, y: number) => x >= area.left && x <= area.right && y >= area.top && y <= area.bottom && !taken.some((t) => x > t.left - GAP && x < t.right + GAP && y > t.top - GAP && y < t.bottom + GAP);
  let [x, y] = [p.x, p.y];
  const left = [...cables];
  while (!inside(x, y)) {
    const near = (a: number, b: number) => Math.hypot(a - x, b - y) < 4;
    const i = left.findIndex((c) => near(c.x0, c.y0) || near(c.x1, c.y1));
    if (i < 0) return null;
    const [c] = left.splice(i, 1);
    const [u, v] = near(c!.x0, c!.y0) ? [c!.x1, c!.y1] : [c!.x0, c!.y0];
    if (!crosses([x, y, u, v], area)) {
      [x, y] = [u, v];
      continue;
    }
    // the first spot of this piece that is in
    for (let t = 0; t <= 1; t += 1 / 256) if (inside(x + (u - x) * t, y + (v - y) * t)) return { x: x + (u - x) * t, y: y + (v - y) * t };
    // all that shows of it is under something else: on with the next piece
    [x, y] = [u, v];
  }
  return { x, y };
}

/** Whether two lines cross each other. */
function cut(a: Line, b: Line): boolean {
  const side = (l: Line, x: number, y: number) => Math.sign((l[2] - l[0]) * (y - l[1]) - (l[3] - l[1]) * (x - l[0]));
  return side(a, b[0], b[1]) * side(a, b[2], b[3]) < 0 && side(b, a[0], a[1]) * side(b, a[2], a[3]) < 0;
}

/** Whether a label's line runs on a cable for most of its way. */
function lies([x0, y0, x1, y1]: Line, c: { line: Line; half: number }): boolean {
  const [a0, b0, a1, b1] = c.line;
  const l = Math.hypot(a1 - a0, b1 - b0);
  if (l < 1) return false;
  return [0.4, 0.7, 1].every((t) => {
    const [px, py] = [x0 + (x1 - x0) * t - a0, y0 + (y1 - y0) * t - b0];
    const along = (px * (a1 - a0) + py * (b1 - b0)) / l;
    return along > 0 && along < l && Math.abs(px * (b1 - b0) - py * (a1 - a0)) / l < c.half + 2;
  });
}

const longestLine = (area: Rect) => Math.min(LINE.most, Math.max(LINE.least, Math.min(area.right - area.left, area.bottom - area.top) * LINE.part));

/** What the places round a point cost, and the free ones on the whole picture, the best first. */
interface Known {
  ways: number[];
  spots?: { box: Rect; cost: number }[];
}

/**
 * A place for each label, the first ones first; one that finds none has to wait (it is not in the result). No label lies
 * over another, over what is `taken`, over the point or the line of another label, over one of the thick `cables` or
 * outside of `area`; no two lines cross. A thin cable is left free where there is room. `anywhere`: one that must be
 * there and finds nothing near its point is given a place further off. `known`: what
 * the places round each point cost, kept for the next try with the same picture.
 */
export function placeLabels(wishes: readonly LabelWish[], area: Rect, taken: readonly Rect[], had: ReadonlyMap<string, number> = new Map(), cables: readonly CableLine[] = [], anywhere = true, known: Map<string, Known> = new Map()): Map<string, LabelPlace> {
  const out = new Map<string, LabelPlace>();
  const lines: Line[] = [];
  const boxes: Rect[] = [];
  const dots = wishes.map((w) => ({ key: w.key, box: { left: w.x - 3, right: w.x + 3, top: w.y - 3, bottom: w.y + 3 } }));
  const ways = cables.map((c) => {
    const half = c.half + CLEAR;
    return { line: [c.x0, c.y0, c.x1, c.y1] as Line, half, main: c.main, feed: !!c.feed, left: Math.min(c.x0, c.x1) - half, right: Math.max(c.x0, c.x1) + half, top: Math.min(c.y0, c.y1) - half, bottom: Math.max(c.y0, c.y1) + half };
  });
  const longest = longestLine(area);
  /** Whether a line runs under something else on the picture: past what its own point stands in (a board's joint). */
  const leaves = ([x0, y0, x1, y1]: Line, t: Rect) => !(x0 >= t.left && x0 <= t.right && y0 >= t.top && y0 <= t.bottom) && crosses([x0, y0, x1, y1], t);
  /** A line that begins on a cable leaves it, it does not cross it. */
  const starts = (l: Line, c: { line: Line; half: number }) => off(l[0], l[1], { left: Math.min(c.line[0], c.line[2]), right: Math.max(c.line[0], c.line[2]), top: Math.min(c.line[1], c.line[3]), bottom: Math.max(c.line[1], c.line[3]) }) < c.half && Math.abs((l[0] - c.line[0]) * (c.line[3] - c.line[1]) - (l[1] - c.line[1]) * (c.line[2] - c.line[0])) < c.half * Math.hypot(c.line[2] - c.line[0], c.line[3] - c.line[1]);
  const near = (c: Rect, b: Rect) => c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top;
  const fat = ways.filter((c) => c.main);
  const feeds = ways.filter((c) => c.feed);
  const thin = ways.filter((c) => !c.main);
  const on = (list: typeof ways, b: Rect) => list.filter((c) => near(c, b) && crosses(c.line, { left: b.left - c.half, right: b.right + c.half, top: b.top - c.half, bottom: b.bottom + c.half })).length;
  /** Whether the labels that are placed leave room for this one. */
  const free = (w: LabelWish, box: Rect, strict: boolean): boolean => {
    if (boxes.some((t) => meets(box, t))) return false;
    const line = leader(w.x, w.y, box);
    // no line runs under words, whatever it costs
    if (lines.some((l) => crosses(l, box)) || boxes.some((b) => crosses(line, b))) return false;
    return !strict || !lines.some((l) => cut(l, line));
  };
  /** What a box there would cost, the other labels aside; Infinity: it can not stand there. */
  const cost = (w: LabelWish, box: Rect, strict: boolean, asked = false): number => {
    if (box.left < area.left || box.right > area.right || box.top < area.top || box.bottom > area.bottom) return Infinity;
    if (taken.some((t) => meets(box, t)) || (strict && dots.some((d) => d.key !== w.key && meets(box, d.box)))) return Infinity;
    const line = leader(w.x, w.y, box);
    const long = Math.hypot(line[2] - line[0], line[3] - line[1]);
    if (!asked && long > longest) return Infinity;
    const hides = on(fat, box);
    if (hides && (strict || (!asked && on(feeds, box)))) return Infinity;
    // its own cable ends at the point: only one that is crossed on the way counts
    const reach = { left: Math.min(line[0], line[2]), right: Math.max(line[0], line[2]), top: Math.min(line[1], line[3]), bottom: Math.max(line[1], line[3]) };
    const by = ways.filter((c) => near(c, reach));
    const cuts = by.filter((c) => c.main && cut(line, c.line));
    if (!asked && (cuts.some((c) => c.feed && !starts(line, c)) || taken.some((t) => leaves(line, t)))) return Infinity;
    const over = cuts.length;
    // a line that runs on a cable is not seen
    const along = by.some((c) => lies(line, c)) ? COST.along : 0;
    // it reads as the name of the point it stands nearest to
    const other = dots.some((d) => d.key !== w.key && off(d.box.left + 3, d.box.top + 3, box) < long - 2) ? COST.near : 0;
    return long + Math.max(0, long - LONG) / 2 + along + other + (strict ? 0 : COST.hides * (1 + hides)) + Math.min(2, on(thin, box)) * COST.thin + Math.min(2, over) * COST.over + (box.top > w.y ? COST.below : 0);
  };
  const put = (w: LabelWish, box: Rect, way: number, cost: number) => {
    boxes.push(box), lines.push(leader(w.x, w.y, box));
    out.set(w.key, { left: box.left, top: box.top, way, cost });
  };
  /** All places on the picture for a label, by what they cost. */
  const search = (w: LabelWish, strict: boolean, asked: boolean) => {
    const spots: { box: Rect; cost: number }[] = [];
    // (only as far as its line reaches)
    const from = (low: number, at: number, size: number) => Math.ceil(low) + (asked ? 0 : Math.max(0, Math.floor((at - longest - size - low) / SEARCH) * SEARCH));
    const to = (high: number, at: number) => (asked ? high : Math.min(high, at + longest + SEARCH));
    for (let top = from(area.top, w.y, w.h); top + w.h <= area.bottom && top <= to(area.bottom, w.y); top += SEARCH) for (let left = from(area.left, w.x, w.w); left + w.w <= area.right && left <= to(area.right, w.x); left += SEARCH) {
      const box = { left, top, right: left + w.w, bottom: top + w.h };
      const c = asked || off(w.x, w.y, box) <= longest ? cost(w, box, strict, asked) : Infinity;
      if (c < Infinity) spots.push({ box, cost: c });
    }
    return spots.sort((p, q) => p.cost - q.cost);
  };
  /** It stays where it is, if that is still a good place. */
  const stays = (w: LabelWish): boolean => {
    if (!w.old) return false;
    const [left, top] = [w.x + w.old.dx, w.y + w.old.dy];
    const box = { left, top, right: left + w.w, bottom: top + w.h };
    const c = cost(w, box, true, w.asked);
    if (c > Math.max(COST.poor, w.old.cost + COST.stay) || !free(w, box, true)) return false;
    put(w, box, had.get(w.key) ?? -1, c);
    return true;
  };
  const find = (w: LabelWish): void => {
    let best: { box: Rect; way: number; cost: number; own: number } | null = null;
    if (!known.has(w.key)) known.set(w.key, { ways: [] });
    const mine = known.get(w.key)!;
    for (const [way, [dx, dy, far]] of WAYS.entries()) {
      if (best && far > best.cost + COST.stay) break;
      const left = Math.round(w.x + dx * (far + w.w / 2) - w.w / 2);
      const top = Math.round(w.y + dy * (far + w.h / 2) - w.h / 2);
      const box = { left, top, right: left + w.w, bottom: top + w.h };
      const own = (mine.ways[way] ??= cost(w, box, true));
      const c = own - (had.get(w.key) === way ? COST.stay : 0);
      if (c < (best?.cost ?? Infinity) && free(w, box, true)) best = { box, way, cost: c, own };
    }
    // one that must be there and has no good place near its point looks over the whole picture
    if (w.must && (best?.own ?? Infinity) > COST.poor) {
      const at = (mine.spots ??= search(w, true, false)).find((s) => s.cost >= (best?.own ?? Infinity) || free(w, s.box, true));
      if (at && at.cost < (best?.own ?? Infinity)) best = { ...at, way: -1, own: at.cost };
    }
    if (best && best.cost < (w.must ? Infinity : COST.most)) {
      put(w, best.box, best.way, best.own);
      return;
    }
    if (!w.must || !anywhere) return;
    // the last way out: wherever no words are, and for one that somebody opened however far
    const at = search(w, false, false).find((s) => free(w, s.box, false)) ?? (w.asked ? search(w, false, true).find((s) => free(w, s.box, false)) : undefined);
    if (at) put(w, at.box, -1, at.cost);
  };
  // the open one first, then all that can stay where they are, then the others round them
  for (const w of wishes) if (!stays(w) && w.asked) find(w);
  for (const w of wishes) if (!out.has(w.key)) find(w);
  return out;
}

/** What it is worth that a label is there at all (px, see COST): one that must be there, and another. */
const MISSED = { must: 1500, may: 40 };
/** So much must a new order of the labels gain (px): they do not jump about at every reading. */
const GAIN = 20;
/** So many labels may choose their place before the others. */
const AHEAD = 4;

/**
 * `placeLabels` in the order that serves all best: each pair of labels that must be there chooses first in turn, and
 * the best pair may get company. `ahead`: the ones that did last time; `quick`: keep to those.
 */
export function placeWell(...args: Parameters<typeof placing>): Placed {
  const steps = placing(...args);
  for (;;) {
    const at = steps.next();
    if (at.done) return at.value;
  }
}

export interface Placed {
  places: Map<string, LabelPlace>;
  ahead: readonly string[];
}

/** `placeWell` in small steps, so that a slow device can do something else between them. Where the labels stand already they stay, unless one that must be there has no good place then. */
export function* placing(wishes: readonly LabelWish[], area: Rect, taken: readonly Rect[], had: ReadonlyMap<string, number>, cables: readonly CableLine[], ahead: readonly string[] = [], quick = false): Generator<undefined, Placed> {
  const known = new Map<string, Known>();
  const fresh = wishes.map(({ old: _old, ...w }): LabelWish => w);
  const worth = (places: Placed["places"]) => wishes.reduce((n, w) => n + (places.get(w.key)?.cost ?? (w.must ? MISSED.must : MISSED.may)), 0);
  const run = (keys: readonly string[], anywhere = false, list: readonly LabelWish[] = fresh) => {
    const places = placeLabels([...keys.map((k) => list.find((w) => w.key === k)!), ...list.filter((w) => !keys.includes(w.key))], area, taken, had, cables, anywhere, known);
    return { places, ahead: keys, cost: worth(places) };
  };
  if (wishes.some((w) => w.old)) {
    const still = run([], true, wishes);
    if (quick || wishes.every((w) => !w.must || (still.places.get(w.key)?.cost ?? Infinity) <= COST.most)) return { ...still, ahead };
    yield;
    const next = yield* placing(fresh, area, taken, had, cables, ahead);
    return worth(next.places) < still.cost - COST.stayAll ? next : { ...still, ahead };
  }
  const must = wishes.filter((w) => w.must).map((w) => w.key);
  const now = run(ahead.filter((k) => must.includes(k)), true);
  if (quick) return now;
  let best = run([]);
  function* better(keys: readonly string[]): Generator<undefined, void> {
    yield;
    const next = run(keys);
    if (next.cost < best.cost) best = next;
  }
  // two that stand close need each other's place: one alone would change nothing
  for (const a of must) {
    yield* better([a]);
    for (const b of must) if (b !== a) yield* better([a, b]);
  }
  for (let had = best.ahead; had.length && had.length < AHEAD; had = best.ahead) {
    for (const key of must) if (!had.includes(key)) yield* better([...had, key]), yield* better([key, ...had]);
    if (best.ahead === had) break;
  }
  // (what the tries leave out is found a place only now)
  if (best.ahead.join() === now.ahead.join()) return now;
  best = run(best.ahead, true);
  return best.cost < now.cost - (had.size ? GAIN : 0) ? best : now;
}

export interface KeyRow {
  /** "house": in a home where nothing but its devices is measured. */
  source: Source | "house" | MeterKind;
  /** "Solar", "Battery is charging", "To the grid"; `short`: beside its sign on a narrow screen. */
  label: string;
  short?: string;
  watts: number | null;
  /** The battery's charge (%). */
  soc: number | null;
  /** Why it has no figure: "not measured", "no reading"; beside one: "1 of 2 measured". */
  why?: string;
  /** The same with the source's name, for a line of its own. */
  note?: string;
  /** Gas and water: today's use in words instead of watts. */
  text?: string;
  /** It does something now. */
  on: boolean;
  /** It takes power now instead of giving it. */
  takes: boolean;
}

/** Less than this is nothing (W): sensors that report at different moments never meet at zero. */
export const FLOW_IDLE = 20;

/** The sources this home has, with what each does now in plain words. */
export function flowKey(hass: HomeAssistant, b: Building, e: EnergySummary, house: number | null = null): KeyRow[] {
  const t = (k: I18nKey) => translate(hass, k);
  const rows: KeyRow[] = [];
  const silent = (source: Source) => {
    const u = unreadOf(e).find((x) => x.source === source);
    return u ? [{ source, label: t(source === "solar" ? "energy_solar" : source === "battery" ? "energy_battery" : "holo_grid"), watts: null, soc: source === "battery" ? e.soc : null, on: false, takes: false, why: unreadWord(hass, u) }] : [];
  };
  // a figure that not all of them tell
  const some = (source: Source) => {
    const u = unreadOf(e).find((x) => x.source === source && x.some);
    return u ? { why: unreadWord(hass, u), note: unreadName(hass, [u]) } : {};
  };
  if (e.solar !== null) rows.push({ source: "solar", label: t("energy_solar"), watts: Math.max(0, e.solar), soc: null, on: e.solar > FLOW_IDLE, takes: false, ...some("solar") });
  else rows.push(...silent("solar"));
  const battery = batteryNow(e, !!b.energy.consumption);
  if (battery === null) rows.push(...(silent("battery").length || e.soc === null ? silent("battery") : [{ source: "battery" as const, label: t("energy_battery"), watts: null, soc: e.soc, on: false, takes: false }]));
  else {
    const on = Math.abs(battery) > FLOW_IDLE;
    rows.push({ source: "battery", label: t(!on ? "energy_battery" : battery > 0 ? "flow_battery_gives" : "flow_battery_charges"), watts: Math.abs(battery), soc: e.soc, on, takes: on && battery < 0, ...some("battery"), ...(on ? { short: t(battery > 0 ? "flow_short_gives" : "flow_short_charges") } : {}) });
  }
  if (e.grid !== null) rows.push({ source: "grid", label: t(Math.abs(e.grid) <= FLOW_IDLE ? "holo_grid" : e.grid < 0 ? "energy_grid_export" : "energy_grid_import"), watts: Math.abs(e.grid), soc: null, on: Math.abs(e.grid) > FLOW_IDLE, takes: e.grid < -FLOW_IDLE, ...(Math.abs(e.grid) > FLOW_IDLE ? { short: t(e.grid < 0 ? "flow_short_sells" : "flow_short_buys") } : {}) });
  else rows.push(...silent("grid"));
  // where no source is measured the devices are all that is known
  if (house !== null && rows.every((r) => r.watts === null)) rows.unshift({ source: "house", label: t("energy_consumption"), watts: house, soc: null, on: house > FLOW_IDLE, takes: false });
  return rows;
}

/** Gas and water in the key (public #9): what went through today. No power, so nothing of it is in the sums. */
export function meterRows(hass: HomeAssistant, meters: readonly MeterToday[]): KeyRow[] {
  return meters.map((m) => ({ source: m.kind, label: translate(hass, `flow_${m.kind}_today`), watts: null, soc: null, text: m.text, on: m.on, takes: false }));
}

/** What the flow has to have before it can show anything: a meter or consumer unit in the plan, a sensor that tells watts. */
export type FlowGap = "meter" | "sensor";

export function flowGap(hasBoard: boolean, e: EnergySummary | null, consumers: readonly Consumer[]): FlowGap | null {
  const told = consumers.length > 0 || (!!e && [e.solar, e.battery, e.grid].some((v) => v !== null));
  return !hasBoard ? "meter" : told ? null : "sensor";
}
