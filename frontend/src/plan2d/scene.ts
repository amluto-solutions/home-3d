// What the read-only 2D plan (#41) draws, in floor metres: the floor shown, its items with what a tap on them does
// and their live state, the device markers, doors and windows, energy flows; and the view that fits it on screen.
// Pure data, no DOM: the plan view turns it into SVG.

import { openingSymbol, type PlanPoint } from "../geometry/opening-symbol.ts";
import type { Source } from "../energy.ts";
import { FLOW_COLORS } from "../flow-colors.ts";
import type { SourceMix } from "../power-tree.ts";
import { CABLE_IDLE, CABLE_PX, cableHalf, cableLevel, MAIN_W, MIX_PARTS, mixDrops } from "../viewer/flow-style.ts";
import { shownFloor } from "../shown-floor.ts";
import { itemColourRoles, roleColour } from "../colour-roles.ts";
import { freeOpeningTurned, generateWalls, locateOpening, openingHost, pointOnRoomEdge, type Wall, type WallOptions } from "../geometry/walls.ts";
import { isFrontDoor, openingStyle, sidelightLayout, signedArea, zonesOf, type Building, type Floor, type Furniture, type Vec2 } from "../model.ts";
import { packItem } from "../packs.ts";
import { readRackFrame } from "../rack-frame.ts";
import { rackDrawOf, type RackDraw } from "../rack-elevation.ts";
import type { OpeningState } from "../viewer/openings.ts";
import type { RoofWindowState } from "../viewer/roof.ts";
import type { DeviceMarker, FlowPiece } from "../viewer/viewer3d.ts";

export { shownFloor };

/** A rack with gear and no device of its own is tapped by this pick (+ its furniture id): the tap shows its front view (#115). */
export const RACK_PICK = "rack:";

/** The rack a plan pick names, or null for any other pick. */
export const rackOfPick = (pick: string | null): string | null => (pick?.startsWith(RACK_PICK) ? pick.slice(RACK_PICK.length) : null);

/** How to draw a tapped rack's front view (#115): null when the item is gone or no rack. */
export function rackDraw(floor: Floor, furnitureId: string): RackDraw | null {
  const f = floor.furniture.find((o) => o.id === furnitureId);
  return f ? rackDrawOf(f, packItem) : null;
}

/** A furniture item as the plan draws it. */
export interface PlanItem {
  f: Furniture;
  /** What a tap on it reports (as in 3D: its entity, its pin, "item:<id>" for own actions); null: not tappable. */
  pick: string | null;
  /** Its device is on (a lamp lit, a TV playing …). */
  on: boolean;
  unavailable: boolean;
  /** A light's colour while it is on, or the colour of its temperature ("rgb(…)"). */
  glow: string | null;
  /** It shades with its temperature (a radiator, a cylinder, #10): filled with `glow` whether on or not. */
  shade?: boolean;
  /** The item's own colour of its main colour role (#12), or null for the look's. */
  tint: string | null;
}

/**
 * The floor's items with their pick ids (`targets`: furniture id → pick id) and their devices' states. A lamp has no
 * target: in 3D its light's marker makes the lamp tappable, so here too.
 */
export function planItems(floor: Floor, targets: ReadonlyMap<string, string>, devices: readonly DeviceMarker[], shades: ReadonlyMap<string, readonly number[]> = new Map()): PlanItem[] {
  const byId = new Map(devices.map((d) => [d.id, d]));
  const lamps = new Map(devices.filter((d) => d.furnitureId && d.pickable).map((d) => [d.furnitureId!, d]));
  return floor.furniture.map((f) => {
    const pick = targets.get(f.id) ?? lamps.get(f.id)?.id ?? (f.rack?.slots?.length && readRackFrame(packItem(f.type)) ? `${RACK_PICK}${f.id}` : null);
    const m = pick ? byId.get(pick) : undefined;
    const on = !!m?.active && !m.unavailable;
    const tint = itemColourRoles(f.type).map((r) => roleColour(f.colors, r)).find((c) => !!c) ?? null;
    // a radiator or cylinder in the colour of its temperature (#10)
    const shade = shades.get(f.id);
    return { f, pick, on, unavailable: !!m?.unavailable, glow: shade ? rgb(shade) : on && m?.glow ? rgb(m.glow.color) : null, tint, ...(shade ? { shade: true } : {}) };
  });
}

/** A colour of the 3D view (0..1 per channel) for CSS. */
const rgb = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;

/**
 * The markers the plan shows on a floor: those with a pin (the view decides which carry one). In an open room only its own
 * line-up shows (#802), with `all` its quiet devices too.
 */
export function planMarkers(devices: readonly DeviceMarker[], floorId: string, roomId: string | null = null, all = false): DeviceMarker[] {
  return devices.filter((m) => m.floorId === floorId && (roomId === null || m.zone === undefined ? m.pin !== false : m.zone === roomId && m.matter !== undefined && (all || m.matter > 0)));
}

/** A door, window or garage door in the plan (floor metres). */
export interface PlanOpening {
  id: string;
  type: Floor["openings"][number]["type"];
  front: boolean;
  /** The gap it leaves in the wall. */
  gap: Vec2[];
  /** Panes, a sliding leaf, a garage door's panel. */
  lines: [Vec2, Vec2][];
  /** Dashed lines (a garage door's track). */
  dashed: [Vec2, Vec2][];
  /** Swinging leaves: the leaf and its swing as an SVG path, and the leaf's length. */
  arcs: { d: string; r: number }[];
  /** A wide band along it to tap it by. */
  hit: [Vec2, Vec2];
  pick: string | null;
  /** Open or tilted now (its sensor or cover says so). */
  open: boolean;
  /** Its blind or garage door is (mostly) down. */
  covered: boolean;
}

/** The windows in the slope of the roof over a floor, seen from above; `open` also while only tilted. */
export function planRoofWindows(states: ReadonlyMap<string, RoofWindowState>, floorId: string): { points: Vec2[]; open: boolean; covered: boolean }[] {
  return [...states.values()].flatMap((s) => (s.plan?.floorId === floorId ? [{ points: s.plan.points, open: s.open > 0.02 || s.tilt > 0.02, covered: s.cover > 0.5 }] : []));
}

/** The floor's doors and windows; `targets` maps an opening to what a tap on it reports (as in 3D). */
export function planOpenings(floor: Floor, wallOpts: WallOptions, targets: ReadonlyMap<string, string>, states: ReadonlyMap<string, OpeningState>, walls?: readonly Wall[]): PlanOpening[] {
  const all = walls ?? generateWalls(floor.rooms, wallOpts, floor.walls ?? []).walls;
  const out: PlanOpening[] = [];
  for (const o of floor.openings) {
    const host = openingHost(o, floor.rooms, floor.walls ?? []);
    if (!host) continue;
    const { room, edge } = host;
    const hit = locateOpening(all, o, host);
    const p0 = pointOnRoomEdge(room, edge, o.offset - o.width / 2);
    const p1 = pointOnRoomEdge(room, edge, o.offset + o.width / 2);
    const ux = (p1[0] - p0[0]) / (o.width || 1);
    const uz = (p1[1] - p0[1]) / (o.width || 1);
    // the normal into the room (outlines may run either way round); a free wall along the outside: the side with the rooms (#519)
    const sgn = (signedArea(room.points) >= 0 ? 1 : -1) * (freeOpeningTurned(o, floor.rooms, floor.walls ?? [], wallOpts.interior) ? -1 : 1);
    const n: Vec2 = [-uz * sgn, ux * sgn];
    let across: [number, number] = [0.06, 0.06];
    if (hit) across = hit.wall.free || hit.wall.roomLeft === room.id ? [hit.wall.left, hit.wall.right] : [hit.wall.right, hit.wall.left];
    const q = (p: Vec2, k: number): Vec2 => [p[0] + n[0] * k, p[1] + n[1] * k];
    const style = openingStyle(o, hit?.wall.exterior ?? false);
    const mid = (across[0] - across[1]) / 2;
    const lines: [Vec2, Vec2][] = [];
    const dashed: [Vec2, Vec2][] = [];
    const arcs: { d: string; r: number }[] = [];
    const hingeAtStart = (o.hinge === "left") === sgn > 0;
    const symbol = openingSymbol(o, o.width, across[0], across[1], hingeAtStart);
    if (symbol) {
      const at = ([k, d]: PlanPoint): Vec2 => q([p0[0] + ux * k, p0[1] + uz * k], d);
      for (const [a, b] of symbol.lines) lines.push([at(a), at(b)]);
      for (const [a, b] of symbol.dashed) dashed.push([at(a), at(b)]);
    } else if (o.type === "garage" && style === "roller") {
      // a roller door: the curtain in the wall, and its box as a rectangle on the side it sits (inside the room or outside)
      const inside = o.blind_side === "inside";
      const k = inside ? across[0] : -across[1];
      const d = inside ? 0.24 : -0.24;
      const e = 0.07;
      const m0 = pointOnRoomEdge(room, edge, o.offset - o.width / 2 - e);
      const m1 = pointOnRoomEdge(room, edge, o.offset + o.width / 2 + e);
      lines.push([q(p0, inside ? k - 0.04 : k + 0.04), q(p1, inside ? k - 0.04 : k + 0.04)], [q(m0, k), q(m1, k)], [q(m0, k + d), q(m1, k + d)], [q(m0, k), q(m0, k + d)], [q(m1, k), q(m1, k + d)]);
    } else if (o.type === "garage") {
      // the door panel just inside, its track under the ceiling dashed
      const a0 = q(p0, across[0] - 0.04);
      const a1 = q(p1, across[0] - 0.04);
      lines.push([a0, a1]);
      dashed.push([a0, q(p0, across[0] + Math.min(2, o.height))], [a1, q(p1, across[0] + Math.min(2, o.height))]);
    } else if (o.type === "door") {
      const out = o.swing === "out";
      const face = out ? -across[1] : across[0];
      const hingeAtP0 = hingeAtStart;
      const two = o.leaves === 2;
      let l0 = p0;
      let l1 = p1;
      const lights = sidelightLayout(o.width, style, hingeAtP0, o);
      if (lights) {
        const at = (k: number): Vec2 => (k <= 0.02 ? p0 : k >= o.width - 0.02 ? p1 : pointOnRoomEdge(room, edge, o.offset - o.width / 2 + k));
        l0 = at(lights.x0);
        l1 = at(lights.x1);
        for (const [a, b] of lights.panels) lines.push([q(at(a), mid + 0.035), q(at(b), mid + 0.035)], [q(at(a), mid - 0.035), q(at(b), mid - 0.035)]);
      }
      const midP: Vec2 = [(l0[0] + l1[0]) / 2, (l0[1] + l1[1]) / 2];
      const leafW = (two ? 0.5 : 1) * Math.hypot(l1[0] - l0[0], l1[1] - l0[1]);
      const arc = (hinge: Vec2, free: Vec2) => {
        const h = q(hinge, face);
        const f = q(free, face);
        const leaf = q(hinge, face + (out ? -leafW : leafW));
        const cross = (leaf[0] - h[0]) * (f[1] - h[1]) - (leaf[1] - h[1]) * (f[0] - h[0]);
        arcs.push({ d: `M${h[0]} ${h[1]}L${leaf[0]} ${leaf[1]}A${leafW} ${leafW} 0 0 ${cross > 0 ? 1 : 0} ${f[0]} ${f[1]}`, r: leafW });
      };
      if (style === "passage") dashed.push([q(p0, mid), q(p1, mid)]);
      else if (style === "sliding") lines.push([q(l0, face), q(l1, face)]);
      else if (two) {
        arc(l0, midP);
        arc(l1, midP);
      } else arc(hingeAtP0 ? l0 : l1, hingeAtP0 ? l1 : l0);
    } else {
      // two panes in the middle of the wall; a double window has a post between its leaves
      lines.push([q(p0, mid + 0.035), q(p1, mid + 0.035)], [q(p0, mid - 0.035), q(p1, mid - 0.035)]);
      if (o.leaves === 2) {
        const m: Vec2 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        lines.push([q(m, across[0]), q(m, -across[1])]);
      }
    }
    const st = states.get(o.id);
    out.push({
      id: o.id,
      type: o.type,
      front: o.type === "door" && isFrontDoor(style),
      gap: [q(p0, across[0] + 0.01), q(p1, across[0] + 0.01), q(p1, -across[1] - 0.01), q(p0, -across[1] - 0.01)],
      lines,
      dashed,
      arcs,
      hit: [q(p0, mid), q(p1, mid)],
      pick: targets.get(o.id) ?? null,
      // without a sensor 3D shows a guess: only a sensed state counts as open
      open: !!st?.sensed && (st.open > 0.05 || (st.open2 ?? 0) > 0.05 || st.tilt > 0.05 || (st.tilt2 ?? 0) > 0.05 || (o.type === "garage" && st.cover !== null && st.cover < 0.95)),
      covered: !!st && o.type !== "garage" && st.cover !== null && st.cover > 0.5,
    });
  }
  return out;
}

/** A piece of an energy flow on the plan. */
export interface PlanFlow {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  color: string;
  /** Power runs through it now (its stripes move). */
  moving: boolean;
  /** Width against a plain cable's; of the power flow: its thickness (px, at size 1). */
  width: number;
  /** Half of what it covers with its edges (px, at size 1), and whether it is one of the ways of the house. */
  half?: number;
  main?: boolean;
  /** A cable of the power flow (#871): its light by source, as dashes that run DROP_ROUND px and start again, and the stretches they light. */
  drops?: { color: string; dash: string; body: string }[];
  /** Seconds for one round. */
  round?: number;
  /** It joins two boards. */
  feed?: boolean;
  /** How much of it shows (0..1). */
  seen?: number;
}

/** Drops of light on a cable of the plan (px): one every so far, so long, and so many before the pattern starts again. */
const DROP_EVERY = 24;
const DROP = 7;
export const DROP_ROUND = DROP_EVERY * MIX_PARTS;

/** The stretches of each source on a cable, in the order they have in 3D as well: the drop, and what the whole stretch wears. */
export function sourceDrops(mix: SourceMix): { source: Source; dash: string; body: string; count: number }[] {
  const round = mixDrops(mix);
  const dashes = (source: Source, on: number) => {
    // on and off in turn, from an empty first dash; what follows a drop is as long as it takes to the next one
    const dash = [0, 0];
    for (const s of round) s === source ? dash.push(on, DROP_EVERY - on) : (dash[dash.length - 1]! += DROP_EVERY);
    return dash.join(" ");
  };
  return (["solar", "battery", "grid"] as const).filter((s) => round.includes(s)).map((source) => ({ source, count: round.filter((s) => s === source).length, dash: dashes(source, DROP), body: dashes(source, DROP_EVERY) }));
}

const powerLine = (p: FlowPiece & { mix: SourceMix }, lane: number): PlanFlow => {
  const drops = sourceDrops(p.mix).map((d) => ({ color: rgb(FLOW_COLORS[d.source]), dash: d.dash, body: d.body }));
  const moving = p.power >= CABLE_IDLE;
  const at = (end: readonly number[], o: readonly number[] = [0, 0]) => [end[0]! + o[0]! * lane, end[2]! + o[1]! * lane] as const;
  const [[x1, z1], [x2, z2]] = [at(p.a, p.oa), at(p.b, p.ob)];
  return { x1, z1, x2, z2, color: drops[0]!.color, feed: p.feed, seen: ((p.sa ?? 1) + (p.sb ?? 1)) / 2, moving, width: moving ? CABLE_PX.thin + CABLE_PX.thicker * cableLevel(p.power) : CABLE_PX.idle, half: cableHalf(p.power, p.feed), main: p.feed || p.power >= MAIN_W, drops: moving ? drops : [], round: DROP_ROUND / (18 + 60 * cableLevel(p.power)) };
};

/** The energy flows (#28, #43) on the floor shown; pieces meant for the house view only stay away. `lane`: a px beside its way (m). */
export function flowLines(flows: readonly FlowPiece[], floorId: string, lane = 0): PlanFlow[] {
  return flows
    .filter((p) => p.floorId === floorId && !p.house)
    .map((p) => (p.mix ? powerLine({ ...p, mix: p.mix }, lane) : { x1: p.a[0], z1: p.a[2], x2: p.b[0], z2: p.b[2], color: rgb(p.color), moving: Math.abs(p.power) >= 1, width: p.width ?? 1 }));
}

/** The box around what a floor holds (rooms, else outdoor areas; devices and items too). `inside`: only the rooms, not the garden. */
export function planBounds(floor: Floor, inside = false): { x0: number; z0: number; x1: number; z1: number } | null {
  const rooms = inside ? floor.rooms.filter((r) => !r.outdoor && r.points.length >= 3) : [];
  if (rooms.length) return boxOf(rooms.flatMap((r) => r.points));
  const pts: Vec2[] = floor.rooms.flatMap((r) => r.points);
  if (!pts.length) pts.push(...floor.outdoor.flatMap((a) => a.points));
  for (const f of floor.furniture) pts.push([f.x, f.z]);
  for (const p of floor.placements) pts.push([p.x, p.z]);
  return pts.length ? boxOf(pts) : null;
}

function boxOf(pts: readonly Vec2[]): { x0: number; z0: number; x1: number; z1: number } {
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
}

/** How the plan lies on screen: screen = metres × k + (tx, ty). */
export interface PlanView {
  k: number;
  tx: number;
  ty: number;
}

/**
 * Where the view's anchors sit on screen: a point on the plan (`plan`, the energy cables' ends, #29) on the floor
 * shown is where the plan draws it; the floating cards belong to the 3D view and stay hidden.
 */
export function anchorSpots(anchors: readonly { p: readonly [number, number, number]; floorId: string; plan?: boolean }[], floorId: string | null, v: PlanView): { on: boolean; x: number; y: number }[] {
  return anchors.map((a) => (a.plan && a.floorId === floorId ? { on: true, x: v.tx + a.p[0] * v.k, y: v.ty + a.p[2] * v.k } : { on: false, x: 0, y: 0 }));
}

const MIN_K = 2;
const MAX_K = 2000;

/** The view that shows the box whole, centred, `pad` pixels from the edges. */
export function fitView(box: { x0: number; z0: number; x1: number; z1: number }, w: number, h: number, pad = 24): PlanView {
  const bw = Math.max(0.5, box.x1 - box.x0);
  const bh = Math.max(0.5, box.z1 - box.z0);
  const k = Math.min(MAX_K, Math.max(MIN_K, Math.min((w - 2 * pad) / bw, (h - 2 * pad) / bh)));
  return { k, tx: (w - bw * k) / 2 - box.x0 * k, ty: (h - bh * k) / 2 - box.z0 * k };
}

/**
 * Fit `box` into a view of `size` less what covers its edges: the floor pictures on the left, the stat chips at the
 * top and the bottom bar (with time travel) below, so no part of the plan starts hidden (#91).
 */
export function fitInside(box: { x0: number; z0: number; x1: number; z1: number }, size: { w: number; h: number }, inset: { left: number; top: number; bottom: number }, pad = 28): PlanView {
  const v = fitView(box, Math.max(1, size.w - inset.left), Math.max(1, size.h - inset.top - inset.bottom), pad);
  return { k: v.k, tx: v.tx + inset.left, ty: v.ty + inset.top };
}

/** A plan narrower than this (px) zooms to the room one opens. */
const NARROW = 600;

/**
 * Where the plan goes when a room is chosen while a sheet (the room panel on a phone) covers the lower part of the view
 * (#259, V13): the room, fitted and centred in the part above the sheet, as the 3D view zooms to it. Null when nothing
 * covers the plan (the room panel beside it on a wide screen: the plan keeps its place) or the room is not on the floor.
 */
export function roomFocusView(floor: Floor, roomId: string | null, size: { w: number; h: number }, bottom: number): PlanView | null {
  // beside a panel on a wide screen the plan keeps its place; a phone's plan is small: the room fills it (#803)
  if (!roomId || (bottom < size.h * 0.3 && size.w >= NARROW)) return null;
  const room = zonesOf(floor).find((r) => r.id === roomId);
  if (!room || room.points.length < 3) return null;
  const xs = room.points.map((p) => p[0]);
  const zs = room.points.map((p) => p[1]);
  const box = { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
  // the room with a margin around it: the walls and the doors next to it stay in sight
  return fitInside(box, size, { left: 0, top: 60, bottom: Math.min(Math.max(bottom + 8, 80), size.h * 0.7) }, 36);
}

/** Zoom by `factor` around the screen point (px, py), which stays where it is. */
export function zoomView(v: PlanView, factor: number, px: number, py: number): PlanView {
  const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
  const s = k / v.k;
  return { k, tx: px - (px - v.tx) * s, ty: py - (py - v.ty) * s };
}

/** Small pictures of every floor with rooms (the floor switcher), as SVG data URLs: the rooms' outlines, fitted. */
export function floorPictures(b: Building, width: number, height: number): { floorId: string; url: string }[] {
  const out: { floorId: string; url: string }[] = [];
  for (const floor of b.floors) {
    const rooms = floor.rooms.filter((r) => r.points.length >= 3);
    if (!rooms.length) continue;
    const pts = rooms.flatMap((r) => r.points);
    const box = { x0: Math.min(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), z1: Math.max(...pts.map((p) => p[1])) };
    const v = fitView(box, width, height, 8);
    const at = (p: Vec2) => `${round(p[0] * v.k + v.tx)},${round(p[1] * v.k + v.ty)}`;
    const polys = rooms.map((r) => `<polygon points="${r.points.map(at).join(" ")}" fill="rgba(91,124,255,0.22)" stroke="#37e0ff" stroke-width="1.5" stroke-linejoin="round"/>`).join("");
    const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${polys}</svg>`;
    out.push({ floorId: floor.id, url: `data:image/svg+xml,${encodeURIComponent(text)}` });
  }
  return out;
}

const round = (n: number) => Math.round(n * 10) / 10;
