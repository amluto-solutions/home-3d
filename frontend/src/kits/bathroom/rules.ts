// The bathroom's rules (#614): what a bathroom fitter checks, as hints (never a block). The space in front of the WC
// and the basin (700 mm) and beside the WC (200 mm each side), the drying space beside the bath (1100 × 700 mm), the
// space in front of the shower, the doors' swing clear of every fitting, corner fittings in corners, nothing hung over
// a window, an extractor fan (Approved Document F: 15 l/s in a bathroom, 6 l/s in a WC), IP44 lights near the bath or
// shower (zone 2), an electric shower's own circuit, and rows that fit their walls. Pure logic, no DOM.

import type { Vec2 } from "../../model.ts";
import type { KitHint } from "../kit.ts";
import { depthOf, fitType, heightOf, tapsOf } from "./fittings.ts";
import type { BathroomParams } from "./params.ts";
import { windowOver } from "./propose.ts";
import { allPlaced, type BathroomPlan, type Placed } from "./plan.ts";
import { wallPoint } from "./room.ts";
import { BATH_SPACE, bathSpots, footprint, FRONT, freeDepth, inRoom, overlap, ring, WC_HALF, wcMiddle, zones, type Rect } from "./space.ts";
import { tiledArea } from "./tiles.ts";

interface Fit {
  f: Placed;
  foot: Vec2[];
}

/** How far a plan point is from a ring (0 inside it). */
function distance(p: Vec2, r: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i];
    const b = r[(i + 1) % r.length];
    const ab: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const l2 = ab[0] * ab[0] + ab[1] * ab[1] || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2));
    best = Math.min(best, Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t));
  }
  return best;
}

export function bathroomRules(plan: BathroomPlan, p: BathroomParams): KitHint[] {
  const out: KitHint[] = [];
  const room = plan.room;
  if (room.assumed) out.push({ level: "info", key: "room_assumed" });
  // what the proposal could not fit, while the bathroom is still the proposal (a missing WC or basin: the checks below)
  if (plan.walls.every((w) => w.auto)) for (const k of plan.problems.filter((x) => x !== "no_wc" && x !== "no_basin")) out.push({ level: k === "no_bath" || k === "no_shower" ? "warn" : "info", key: k });
  const fits: Fit[] = allPlaced(plan, "floor").map((f) => ({ f, foot: ring(room.walls[f.wall], footprint(f, f)) }));
  const others = (me: Fit) => fits.filter((o) => o !== me).map((o) => o.foot);
  const kind = (f: Placed) => fitType(f.type)?.kind;
  const wallNo = (f: Placed) => f.wall + 1;
  // the space in front of each fitting
  for (const it of fits) {
    const { f } = it;
    const w = room.walls[f.wall];
    const d = depthOf(f);
    const k = kind(f);
    const obstacles = others(it);
    const front = (r: Rect) => freeDepth(room, w, [r[0], r[1], r[2], r[2]], obstacles);
    if (fitType(f.type)?.corner && !f.corner) out.push({ level: "warn", key: "corner_needed", vars: { wall: wallNo(f) } });
    if (k === "wc") {
      const c = wcMiddle(f, f);
      const mm = front([c - WC_HALF, c + WC_HALF, d, d]);
      out.push(mm >= FRONT * 1000 ? { level: "ok", key: "wc_space", vars: { mm } } : { level: "warn", key: "wc_tight", vars: { mm } });
      if (f.type !== "combo") {
        const side: Rect = [c - WC_HALF, c + WC_HALF, 0.05, d];
        const clear = inRoom(room, w, side) && !obstacles.some((o) => overlap(ring(w, side), o));
        out.push(clear ? { level: "ok", key: "wc_side" } : { level: "warn", key: "wc_side_tight" });
      }
    }
    if (k === "basin" || f.type === "combo") {
      const z = zones(f, f).find((x) => x.kind === "front" && (f.type !== "combo" || x.rect[2] < 0.6))!.rect;
      const mm = front(z);
      out.push(mm >= FRONT * 1000 ? { level: "ok", key: "basin_space", vars: { mm } } : { level: "warn", key: "basin_tight", vars: { mm } });
    }
    if (k === "bath") {
      const spots = fitType(f.type)?.corner ? [zones(f, f)[0].rect] : bathSpots(f).map((x) => zones(f, f, x)[0].rect);
      const mm = Math.max(...spots.map(front));
      out.push(mm >= FRONT * 1000 ? { level: "ok", key: "bath_space", vars: { mm } } : { level: "warn", key: "bath_tight", vars: { mm, l: BATH_SPACE * 1000 } });
    }
    if (k === "shower") {
      const mm = front(zones(f, f)[0].rect);
      out.push(mm >= FRONT * 1000 ? { level: "ok", key: "shower_space", vars: { mm } } : { level: "warn", key: "shower_tight", vars: { mm } });
      if (tapsOf(f) === "electric") out.push({ level: "info", key: "electric_circuit" });
    }
  }
  if (!fits.some((x) => kind(x.f) === "wc")) out.push({ level: "warn", key: "no_wc_fitted" });
  if (!fits.some((x) => kind(x.f) === "basin" || x.f.type === "combo")) out.push({ level: "warn", key: "no_basin_fitted" });
  // the doors swing clear
  if (room.swings.length) {
    const blocked = fits.filter((x) => room.swings.some((s) => overlap(x.foot, s.ring)));
    out.push(blocked.length ? { level: "warn", key: "door_blocked", vars: { n: blocked.length } } : { level: "ok", key: "door_clear" });
  }
  // nothing hung over a window, no tall unit in front of one
  const hung = allPlaced(plan, "wall");
  const overWindow = [...hung, ...fits.map((x) => x.f).filter((f) => f.type === "tall")].filter((f) => windowOver(room, f.wall, f.x0, f.x1, ...heightOf(f, room.ceiling))).length;
  if (overWindow) out.push({ level: "warn", key: "wall_window", vars: { n: overWindow } });
  // the extractor fan, and lights near the bath or the shower (zone 2: within 600 mm of them, up to 2.25 m)
  const wet = fits.filter((x) => kind(x.f) === "bath" || kind(x.f) === "shower");
  const fan = hung.some((f) => f.type === "fan");
  if (fan) out.push({ level: "ok", key: "fan", vars: { ls: wet.length ? 15 : 6 } });
  else out.push({ level: wet.length ? "warn" : "info", key: "no_fan", vars: { ls: wet.length ? 15 : 6 } });
  const lit = [...hung.filter((f) => f.type === "mirror_lit" || f.type === "mirror_cab" || (p.leds && f.type === "wall_unit")), ...(p.leds ? fits.map((x) => x.f).filter((f) => f.type === "vanity_hung" || f.type === "counter") : [])];
  const inZone = lit.filter((f) => {
    const mid = wallPoint(room.walls[f.wall], (f.x0 + f.x1) / 2, 0.05);
    return wet.some((x) => distance(mid, x.foot) < 0.6);
  });
  if (inZone.length) out.push({ level: "info", key: "zone_ip", vars: { n: inZone.length } });
  // the rows fit their walls
  for (const wp of plan.walls) if (wp.over) out.push({ level: "warn", key: "too_long", vars: { wall: wp.wall.index + 1, mm: wp.over } });
  return out;
}

export function bathroomSummary(plan: BathroomPlan, p: BathroomParams): KitHint[] {
  void p;
  const n = allPlaced(plan, "floor").length + allPlaced(plan, "wall").length;
  return [
    { level: "info", key: "fittings", vars: { n } },
    { level: "info", key: "area", vars: { m: plan.room.area.toFixed(1) } },
    { level: "info", key: "tiles", vars: { m: tiledArea(plan).toFixed(1) } },
    ...(plan.room.name ? [{ level: "info" as const, key: "room", vars: { room: plan.room.name } }] : []),
  ];
}
