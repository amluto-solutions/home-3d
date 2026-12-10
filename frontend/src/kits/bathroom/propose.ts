// The bathroom kit's first layout (#614): what a bathroom fitter would put in this room. The bath (from wall to wall
// where it fits, else into a corner), then the shower (into a corner), the WC, the basin, the towel rail and a tall
// unit, each where it leaves the space a person needs in front of it (space.ts) clear of every other fitting, keeps out
// of the doors' swing, and fits the room; then a mirror over the basin and the extractor fan over the shower or bath.
// The result is each wall's rows of fittings, stretch by stretch. Pure logic, no DOM.

import type { Vec2 } from "../../model.ts";
import { fitType, heightOf, type Fitting, type Tap } from "./fittings.ts";
import type { BathroomParams } from "./params.ts";
import { CLOAK_NAMES, ENSUITE_NAMES, wallPoint, type BRoom } from "./room.ts";
import { bathSpots, footprint, inRoom, overlap, ring, zones, type Rect, type Spot } from "./space.ts";

export interface Proposal {
  /** Per wall, per stretch: the floor row and the wall row (spaces and gaps filling each stretch). */
  floor: Fitting[][][];
  wall: Fitting[][][];
  problems: string[];
  wash: "bath" | "shower" | "both" | "none";
  /** Fittings put in without the space in front of them (the room has none): the rules say so. */
  tight: number;
}

/** A fitting the proposal has put in: where, its footprint and its spaces in plan. */
interface Put {
  f: Fitting;
  wall: number;
  stretch: number;
  at: Spot;
  foot: Vec2[];
  zones: Vec2[][];
}

interface Option {
  f: Fitting;
  /** How much the proposal prefers it over the other options (its usual size first). */
  bonus: number;
}

const BATH_TYPE = { straight: "bath", p: "bath_p", free: "bath_free", corner: "bath_corner" } as const;
const SHOWER_TYPE = { quad: "sh_quad", square: "sh_square", rect: "sh_rect", walkin: "sh_walkin" } as const;
const WC_TYPE = { cc: "wc_cc", btw: "wc_btw", hung: "wc_hung" } as const;
const BASIN_TYPE = { ped: "basin_ped", semi: "basin_semi", vanity: "vanity", vanity_hung: "vanity_hung", double: "vanity2", counter: "counter", combo: "combo" } as const;

/** The sizes a shower is tried at, the usual first. */
const SHOWER_SIZES: Record<string, [number, number?][]> = {
  sh_quad: [[900], [800], [1000]],
  sh_square: [[900], [800], [760], [1000]],
  sh_rect: [[1200, 800], [1000, 800], [1200, 900], [1400, 900], [1100, 760], [1000, 760], [1000, 700]],
  sh_walkin: [[1400, 900], [1200, 900], [1200, 800], [1600, 900]],
};

/** What the bathroom has when the form says auto: a cloakroom by name or size, an en-suite a shower, else a bath. */
export function decideWash(room: Pick<BRoom, "name" | "area" | "stretches">, wash: BathroomParams["wash"]): Proposal["wash"] {
  if (wash !== "auto") return wash;
  const lengths = room.stretches.flat().map(([a, b]) => b - a);
  const longest = Math.max(0, ...lengths);
  if (CLOAK_NAMES.test(room.name) || room.area < 2.2 || longest < 1.3) return "none";
  if (ENSUITE_NAMES.test(room.name)) return "shower";
  if (room.area >= 6.5 && lengths.filter((l) => l >= 1.5).length >= 2) return "both";
  return longest >= 1.5 && room.area >= 3.2 ? "bath" : "shower";
}

/** Does a window of the wall overlap the stretch x0..x1 between heights y0 and y1? */
export function windowOver(room: BRoom, wall: number, x0: number, x1: number, y0: number, y1: number): boolean {
  return room.walls[wall].openings.some((o) => o.kind === "window" && o.s1 > x0 + 0.01 && o.s0 < x1 - 0.01 && o.y1 > y0 && o.y0 < y1);
}

/** The problems a smaller bath or shower may solve (a room too small for all of them at their usual sizes). */
const MISSING = ["no_wc", "no_basin", "no_bath", "no_shower"];

/**
 * The proposal: the bath and the shower at their usual sizes first; when that leaves no space for the WC or the basin,
 * again with the basin before the WC, then with the bath and the shower a size smaller, and so on.
 */
export function propose(room: BRoom, p: BathroomParams): Proposal {
  let best: Proposal | null = null;
  const bad = (q: Proposal) => q.problems.filter((k) => MISSING.includes(k)).length * 10 + q.tight;
  for (let shrink = 0; shrink < 8 && (!best || bad(best)); shrink++) {
    for (const basinFirst of [false, true]) {
      const q = proposeOnce(room, p, shrink, basinFirst);
      if (!best || bad(q) < bad(best)) best = q;
      if (!bad(best)) break;
    }
  }
  return best!;
}

function proposeOnce(room: BRoom, p: BathroomParams, shrink: number, basinFirst: boolean): Proposal {
  const puts: Put[] = [];
  const problems: string[] = [];
  const swings = room.swings.map((s) => s.ring);
  const wash = decideWash(room, p.wash);
  const auto = p.wash === "auto";

  /** The fitting at a spot, when it fits there: its footprint and spaces in plan. */
  let tight = 0;
  /** Relaxed: a fitting that does not fit with the space in front of it, put in without that space. */
  let relaxed = false;
  const check = (f: Fitting, wall: number, at: Spot): Pick<Put, "foot" | "zones"> | null => {
    const w = room.walls[wall];
    const fr = footprint(f, at);
    if (!inRoom(room, w, fr)) return null;
    const foot = ring(w, fr);
    if (swings.some((s) => overlap(foot, s))) return null;
    if (puts.some((q) => overlap(foot, q.foot) || (!relaxed && q.zones.some((z) => overlap(foot, z))))) return null;
    const t = fitType(f.type)!;
    // a tall unit or a towel rail stands clear of a window
    if ((t.id === "tall" || t.kind === "rail") && windowOver(room, wall, at.x0, at.x1, ...heightOf(f, room.ceiling))) return null;
    const free = (r: Rect) => relaxed || (inRoom(room, w, r) && !puts.some((q) => overlap(ring(w, r), q.foot)));
    let zs: Rect[];
    if (t.kind === "bath" && !t.corner) {
      const x = bathSpots(at).find((s) => free(zones(f, at, s)[0].rect));
      if (x === undefined) return null;
      zs = zones(f, at, x).map((z) => z.rect);
    } else {
      zs = zones(f, at).map((z) => z.rect);
      if (!zs.every(free)) return null;
    }
    return { foot, zones: zs.map((r) => ring(w, r)) };
  };

  /** The best spot for the first option that fits anywhere, by its bonus and the score; null when none fits. */
  const place = (options: Option[], score: (f: Fitting, wall: number, at: Spot, s0: number, s1: number) => number): Put | null => {
    let best: (Put & { score: number }) | null = null;
    for (const opt of options) {
      const t = fitType(opt.f.type);
      if (!t) continue;
      const w = opt.f.w / 1000;
      room.walls.forEach((wall, i) => {
        room.stretches[i].forEach(([s0, s1], j) => {
          if (s1 - s0 < w - 1e-6) return;
          const xs = new Set<number>([s0, s1 - w]);
          for (let x = s0 + 0.05; x < s1 - w; x += 0.05) xs.add(Math.round((x - s0) / 0.05) * 0.05 + s0);
          for (const x0 of xs) {
            let corner: Spot["corner"];
            if (t.corner) {
              if (Math.abs(x0 - s0) < 1e-6 && s0 < 0.01 && room.corners[i].left !== null) corner = "left";
              else if (Math.abs(x0 + w - s1) < 1e-6 && s1 > wall.length - 0.01 && room.corners[i].right !== null) corner = "right";
              else continue;
            }
            const at: Spot = { x0, x1: x0 + w, ...(corner ? { corner } : {}) };
            const ok = check(opt.f, i, at);
            if (!ok) continue;
            const sc = opt.bonus + score(opt.f, i, at, s0, s1);
            if (!best || sc > best.score + 1e-9) best = { f: opt.f, wall: i, stretch: j, at, ...ok, score: sc };
          }
        });
      });
    }
    if (!best && !relaxed && options.some((o) => ["wc", "basin"].includes(fitType(o.f.type)?.kind ?? ""))) {
      // a WC or a basin goes in even where the room has not the space in front of it: the rules say so
      relaxed = true;
      const put = place(options, score);
      relaxed = false;
      if (put) tight++;
      return put;
    }
    if (!best) return null;
    const { score: _, ...put } = best as Put & { score: number };
    void _;
    puts.push(put);
    return put;
  };

  /** The options without the `shrink` largest (the last one always stays). */
  const smaller = (o: Option[]): Option[] => {
    const order = [...o].sort((a, b) => b.f.w * (b.f.s ?? b.f.w) - a.f.w * (a.f.s ?? a.f.w));
    const drop = new Set(order.slice(0, Math.min(shrink, o.length - 1)).map((x) => x.f));
    return o.filter((x) => !drop.has(x.f));
  };
  const atCorner = (i: number, at: Spot, s0: number, s1: number) =>
    (Math.abs(at.x0 - s0) < 1e-6 && s0 < 0.01 && room.corners[i].left !== null) || (Math.abs(at.x1 - s1) < 1e-6 && s1 > room.walls[i].length - 0.01 && room.corners[i].right !== null);
  const hasDoor = (i: number) => room.walls[i].openings.some((o) => o.kind === "door");
  const mid = (q: Put): Vec2 => wallPoint(room.walls[q.wall], (q.at.x0 + q.at.x1) / 2, 0.3);
  const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const door = room.swings[0] ? wallPoint(room.walls[room.swings[0].wall], (room.swings[0].s0 + room.swings[0].s1) / 2, 0.3) : null;

  // the bath: from wall to wall where a wall fits one, else into a corner
  let bath: Put | null = null;
  const wantBath = wash === "bath" || wash === "both";
  let wantShower = wash === "shower" || wash === "both";
  if (wantBath) {
    const type = BATH_TYPE[p.bath];
    const t = fitType(type)!;
    const taps: Tap | undefined = type === "bath" && (auto || wash === "bath") && wash !== "both" ? "shower" : undefined;
    const options: Option[] = t.widths.map((w) => ({ f: { type, w, ...(taps ? { taps } : {}) }, bonus: -Math.abs(w - (t.corner ? 1350 : 1700)) / 1000 }));
    bath = place(smaller(options), (f, i, at, s0, s1) => {
      if (f.type === "bath_free") {
        const c = (s0 + s1) / 2;
        return 2 - Math.abs((at.x0 + at.x1) / 2 - c) * 2 + (hasDoor(i) ? -0.5 : 0);
      }
      const tight = s1 - s0 - (at.x1 - at.x0) < 0.12 ? 3 : 0;
      const win = windowOver(room, i, at.x0, at.x1, 0.6, 2.2) ? 0.4 : 0;
      return tight + (atCorner(i, at, s0, s1) ? 2 : 0) + win + (hasDoor(i) ? -0.5 : 0);
    });
    if (!bath && type !== "bath") bath = place([1700, 1600, 1500].map((w, k) => ({ f: { type: "bath", w }, bonus: -k })), (_f, i, at, s0, s1) => (atCorner(i, at, s0, s1) ? 2 : 0));
    if (!bath) {
      problems.push("no_bath");
      if (auto) wantShower = true;
    }
  }
  // the shower: into a corner where it can
  if (wantShower) {
    const type = SHOWER_TYPE[p.shower];
    const sizes = (t: string) => SHOWER_SIZES[t].map(([w, s], k) => ({ f: { type: t, w, ...(s ? { s } : {}) }, bonus: -0.4 * k }));
    const score = (_f: Fitting, i: number, at: Spot, s0: number, s1: number) => (atCorner(i, at, s0, s1) ? 3 : 0) + (hasDoor(i) ? -0.3 : 0);
    // the chosen enclosure at its sizes, then (a size smaller each time round) the other kinds
    const other = ["sh_square", "sh_quad", "sh_rect"].filter((t) => t !== type).flatMap((t) => sizes(t).map((o) => ({ ...o, bonus: o.bonus - 2 })));
    const shower = place(smaller([...sizes(type), ...other]), score);
    if (!shower && bath && bath.f.type === "bath") {
      bath.f.taps = "shower";
      problems.push("shower_over_bath");
    } else if (!shower) problems.push("no_shower");
  }
  // the WC (or a WC and vanity in one unit), the basin
  const nearEnd = (at: Spot, s0: number, s1: number) => -0.4 * Math.min(at.x0 - s0, s1 - at.x1);
  const small = wash === "none";
  let wc: Put | null = null;
  let basin: Put | null = null;
  if (p.basin === "combo" && !small) {
    wc = basin = place([1100, 1000, 1200].map((w, k) => ({ f: { type: "combo", w }, bonus: -0.3 * k })), (_f, _i, at, s0, s1) => nearEnd(at, s0, s1));
  }
  const placeWc = () => {
    const type = p.basin === "combo" ? "wc_btw" : WC_TYPE[p.wc];
    const t = fitType(type)!;
    wc = place([...t.widths.map((w) => ({ f: { type, w }, bonus: 0 })), { f: { type: "wc_cc", w: 380 }, bonus: -1 }], (_f, _i, at, s0, s1) => nearEnd(at, s0, s1));
  };
  const placeBasin = () => {
    const type = p.basin === "combo" ? "vanity_hung" : BASIN_TYPE[p.basin];
    const t = fitType(type)!;
    const cap = small ? 500 : 1200;
    const widths = [...t.widths].filter((w) => w <= cap).sort((a, b) => Math.abs(a - t.width) - Math.abs(b - t.width));
    const options: Option[] = [...widths.map((w, k) => ({ f: { type, w }, bonus: -0.2 * k })), ...[450, 400].map((w) => ({ f: { type: "basin_semi", w }, bonus: -2 })), ...[400, 350].map((w) => ({ f: { type: "basin_cloak", w }, bonus: -3 }))];
    basin = place(options, (_f, i, at) => {
      const here = wallPoint(room.walls[i], (at.x0 + at.x1) / 2, 0.3);
      const mirror = windowOver(room, i, at.x0, at.x1, 1.0, 1.95) ? 0 : 1.5;
      return mirror + (wc ? -0.15 * dist(mid(wc), here) : 0) + (door ? -0.1 * dist(door, here) : 0);
    });
  };
  // in a small room the basin may need to go first, so the WC takes what is left
  if (!wc && !basinFirst) placeWc();
  if (!basin) placeBasin();
  if (!wc && basinFirst) placeWc();
  if (!wc) problems.push("no_wc");
  if (!basin) problems.push("no_basin");
  // the towel rail beside the bath or the shower, a tall unit where one fits
  const wet = puts.filter((q) => ["bath", "shower"].includes(fitType(q.f.type)?.kind ?? ""));
  if (p.rail && !(auto && wash === "none")) {
    const target = wet[0] ?? basin;
    const rail = place([500, 600, 400].map((w, k) => ({ f: { type: "rail", w, s: wash === "none" ? 800 : 1200 }, bonus: -0.2 * k })), (_f, i, at) => (target ? -dist(mid(target), wallPoint(room.walls[i], (at.x0 + at.x1) / 2, 0.3)) : 0));
    if (!rail) problems.push("no_rail");
  }
  let tall: Put | null = null;
  if (p.storage) tall = place([350, 300, 400].map((w, k) => ({ f: { type: "tall", w }, bonus: -0.2 * k })), (_f, i, at, s0, s1) => (atCorner(i, at, s0, s1) ? 1 : 0) + nearEnd(at, s0, s1));

  // on the walls: a mirror over the basin, a cupboard over the WC (storage without a tall unit), the extractor fan
  const hung: { f: Fitting; wall: number; stretch: number; x0: number }[] = [];
  const freeOnWall = (wall: number, x0: number, x1: number, f: Fitting, stretch: number) => {
    const [s0, s1] = room.stretches[wall][stretch];
    if (x0 < s0 - 1e-6 || x1 > s1 + 1e-6) return false;
    if (windowOver(room, wall, x0, x1, ...heightOf(f, room.ceiling))) return false;
    return !hung.some((h) => h.wall === wall && h.stretch === stretch && h.x0 < x1 - 1e-6 && h.x0 + h.f.w / 1000 > x0 + 1e-6);
  };
  const hang = (f: Fitting, wall: number, stretch: number, centre: number): boolean => {
    const [s0, s1] = room.stretches[wall][stretch];
    const w = f.w / 1000;
    const c = Math.round((Math.min(s1 - w / 2, Math.max(s0 + w / 2, centre)) - s0) * 100) / 100 + s0;
    for (const dx of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.5, -0.5]) {
      const x0 = c + dx - w / 2;
      if (freeOnWall(wall, x0, x0 + w, f, stretch)) {
        hung.push({ f, wall, stretch, x0 });
        return true;
      }
    }
    return false;
  };
  if (basin && p.mirror !== "none") {
    const type = p.mirror === "plain" ? "mirror" : p.mirror === "lit" ? "mirror_lit" : "mirror_cab";
    const bw = basin.f.type === "combo" ? basin.at.x1 - basin.at.x0 - 0.5 : basin.at.x1 - basin.at.x0;
    const centre = basin.f.type === "combo" ? basin.at.x0 + 0.5 + bw / 2 : (basin.at.x0 + basin.at.x1) / 2;
    const widths = fitType(type)!.widths.filter((w) => w <= Math.max(400, Math.round(bw * 1000) + 1));
    const w = Math.min(widths[widths.length - 1] ?? 400, 1000);
    if (!hang({ type, w }, basin.wall, basin.stretch, centre)) problems.push("mirror_window");
  }
  if (p.storage && !tall && wc) hang({ type: "wall_unit", w: 600 }, wc.wall, wc.stretch, wcMid(wc)) || hang({ type: "wall_unit", w: 400 }, wc.wall, wc.stretch, wcMid(wc));
  if (p.fan) {
    const over = wet.find((q) => fitType(q.f.type)?.kind === "shower") ?? wet[0] ?? wc;
    const fan: Fitting = { type: "fan", w: 150 };
    let done = !!over && hang(fan, over.wall, over.stretch, (over.at.x0 + over.at.x1) / 2);
    for (let i = 0; !done && i < room.walls.length; i++) for (let j = 0; !done && j < room.stretches[i].length; j++) done = hang(fan, i, j, (room.stretches[i][j][0] + room.stretches[i][j][1]) / 2);
    if (!done) problems.push("fan_no_place");
  }

  // each wall's rows, stretch by stretch: the fittings in order with the space between them
  const rows = (items: { f: Fitting; x0: number }[], s0: number, s1: number, flex: "space" | "gap"): Fitting[] => {
    const out: Fitting[] = [];
    let at = 0;
    const end = Math.round((s1 - s0) * 1000);
    for (const it of [...items].sort((a, b) => a.x0 - b.x0)) {
      const x = Math.round((it.x0 - s0) * 1000);
      if (x > at) out.push({ type: flex, w: x - at });
      out.push({ ...it.f });
      at = Math.max(at, x) + it.f.w;
    }
    if (end > at) out.push({ type: flex, w: end - at });
    return out;
  };
  const floor = room.walls.map((_, i) => room.stretches[i].map(([s0, s1], j) => rows(puts.filter((q) => q.wall === i && q.stretch === j).map((q) => ({ f: q.f, x0: q.at.x0 })), s0, s1, "space")));
  const wall = room.walls.map((_, i) => room.stretches[i].map(([s0, s1], j) => rows(hung.filter((h) => h.wall === i && h.stretch === j), s0, s1, "gap")));
  const hasShower = puts.some((q) => fitType(q.f.type)?.kind === "shower");
  return { floor, wall, problems, tight, wash: bath && hasShower ? "both" : bath ? "bath" : hasShower ? "shower" : "none" };
}

function wcMid(q: Put): number {
  return q.f.type === "combo" ? q.at.x0 + 0.25 : (q.at.x0 + q.at.x1) / 2;
}
