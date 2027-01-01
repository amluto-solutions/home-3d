// Moving and state-dependent parts of doors and windows: fixed frames, sashes with glass (open or
// tilted from contact sensors), window sills, door frames, blind boxes and blind slats. They are
// rebuilt as merged geometry whenever a state changes (and during the short open/close animation),
// so all windows of a floor stay three draw calls: frames, glass and blinds.

import { HOUSE_NATURAL, HOUSE_NEON } from "../look-surface.ts";
import { Color, Float32BufferAttribute, type BufferGeometry } from "three";
import { openingAction, sidelightLayout, isFrontDoor, openingStyle, panesOf, tiltsOnly, topPanesOf } from "../model.ts";
import { dressingOf, GARAGE_WOOD, transomOf } from "../geometry/opening-extras.ts";
import type { Furniture, Opening } from "../model.ts";
import { liveGroups } from "../live-parts.ts";
import { keepsLightOut, packItem } from "../packs.ts";
import type { OpeningInfo } from "./build.ts";
import { ALWAYS, GeoBuffer, shade } from "./geo.ts";
import { doorColor, frameColor, hexColor, palette, SIGN_MARK, WALL_TINT, wallTinting } from "./palette.ts";
import { windowDressing } from "./window-dressing.ts";
import { HOPPER_ANGLE, keepOwn, ownPaint, shapedBlind, shapedGlassWall, shapedWindow, type WindowPen } from "./shaped-window.ts";
import { LOCK_COLOURS, type LockLook } from "../live-fx.ts";
import { archedDoor, movingLeaves } from "./moving-leaves.ts";

export interface OpeningState {
  /** Window sash or door leaf: 0 = closed, 1 = swung open. */
  open: number;
  /** Second leaf of a double door or window. */
  open2?: number;
  /** 0 = closed, 1 = tilted. */
  tilt: number;
  /** Second leaf tilted. */
  tilt2?: number;
  /** Closed fraction of the blind or garage door (0 = up, 1 = down); null = no blind. */
  cover: number | null;
  /** A venetian blind or Raffstore: how far its slats stand open (1 = level, 0 = shut); null or missing: a plain blind. */
  slats?: number | null;
  /** A sensor reports the state (contact, tilt sensor or cover); without one "closed" is a guess. */
  sensed?: boolean;
  /** It stands as far open as its own setting says, for no sensor does: no warm colour, and its angle counts in full at 100 %. */
  rest?: boolean;
  /** The door's smart lock is unlocked: the leaf's free edge glows softly (#682). */
  unlocked?: boolean;
  /** The door's smart lock as the door shows it (#622): a badge on the leaf and a tint of the frame. */
  lock?: LockLook | null;
}

export const CLOSED: OpeningState = { open: 0, open2: 0, tilt: 0, tilt2: 0, cover: null };

/** Colours of the parts: neon, or natural materials while a homely style is on (palette.ts, #436): white frames and leaves, a grey door front. */
export const OP = palette(
  { FRAME: HOUSE_NEON.frame, FRAME_TOP: 0x2a4270, SASH: 0x22375f, SILL: 0x1c2a47, BLIND_BOX: 0x16223a, LEAF: HOUSE_NEON.leaf, LEAF_TOP: 0x27406b, LEAF_FRONT: HOUSE_NEON.front, LEAF_FRONT_TOP: 0x1c2a47, HANDLE: 0x5b7cff, HANDLE_TOP: 0x8aa2ff, GLASS: shade(0x37e0ff, 0.08) },
  { FRAME: HOUSE_NATURAL.frame, FRAME_TOP: 0xfbfbfa, SASH: 0xeeeeec, SILL: 0xe3dfd7, BLIND_BOX: 0xdedbd5, LEAF: HOUSE_NATURAL.leaf, LEAF_TOP: 0xe9e5dd, LEAF_FRONT: HOUSE_NATURAL.front, LEAF_FRONT_TOP: 0x585e67, HANDLE: 0x9da3ab, HANDLE_TOP: 0xbcc2c9, GLASS: new Color(0xb9d6e6) },
);

export const OPEN_WARM = 0xffb547;
/** The stock accent: the leaf edge of an unlocked door (takes the user's accent in the neon look). */
export const UNLOCKED = 0x37e0ff;

const OPEN_ANGLE = 1.2;
export const DOOR_ANGLE = 1.5;
/** How far a door without a sensor stands open (devices.ts DOOR_DEFAULT_OPEN): its own angle counts in full. */
const SENSORLESS_OPEN = 0.5;
const TILT_ANGLE = 0.2;

type Tf = (x: number, n: number, y: number) => number[];

/** Box in local coordinates (x along the opening, n towards the room, y up), all six faces. */
function box(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n0: number, n1: number, y0: number, y1: number, side: Color, top: Color, fold: number): void {
  const from = buf.c.length;
  const v = (x: number, n: number, y: number) => tf(x, n, y);
  const quads: [number[], number[], number[], number[], Color][] = [
    [v(x0, n0, y1), v(x1, n0, y1), v(x1, n1, y1), v(x0, n1, y1), top],
    [v(x0, n0, y0), v(x1, n0, y0), v(x1, n1, y0), v(x0, n1, y0), shade(side.getHex(), 0.6)],
    [v(x0, n1, y0), v(x1, n1, y0), v(x1, n1, y1), v(x0, n1, y1), side],
    [v(x0, n0, y0), v(x1, n0, y0), v(x1, n0, y1), v(x0, n0, y1), shade(side.getHex(), 0.85)],
    [v(x0, n0, y0), v(x0, n1, y0), v(x0, n1, y1), v(x0, n0, y1), shade(side.getHex(), 0.92)],
    [v(x1, n0, y0), v(x1, n1, y0), v(x1, n1, y1), v(x1, n0, y1), shade(side.getHex(), 0.92)],
  ];
  for (const [a, b, c, d, col] of quads) {
    buf.tri(a, b, c, col, col, col, undefined, fold);
    buf.tri(a, c, d, col, col, col, undefined, fold);
  }
  keepOwn(buf, from, side);
}

/** Box split at the cut height: the part above folds away with its wall. */
export function splitBox(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n0: number, n1: number, y0: number, y1: number, side: Color, top: Color, cut: number, bucket: number): void {
  if (y1 <= cut + 1e-6) return box(buf, tf, x0, x1, n0, n1, y0, y1, side, top, ALWAYS);
  if (y0 >= cut - 1e-6) return box(buf, tf, x0, x1, n0, n1, y0, y1, side, top, bucket);
  box(buf, tf, x0, x1, n0, n1, y0, cut, side, top, ALWAYS);
  box(buf, tf, x0, x1, n0, n1, cut, y1, side, top, bucket);
}

/** The colours of a frame painted by its owner (#923): the frame, its lighter top and the sash. */
export interface FramePaint {
  frame: Color;
  top: Color;
  sash: Color;
}

/** An opening's own frame colour, else the house's; null for neither. */
function framePaint(o: Opening): FramePaint | null {
  const hex = hexColor(o.frame_color) ?? frameColor();
  if (hex === null) return null;
  return { frame: ownPaint(new Color(hex)), top: ownPaint(new Color(hex).lerp(new Color(0xffffff), 0.06)), sash: ownPaint(shade(hex, 0.93)) };
}

/** The two faces of a leaf: towards the opening's room, and away from it. */
export interface LeafPaint {
  room: FacePaint;
  out: FacePaint;
  /** The faces have colours of their own: the leaf is drawn as two halves. */
  two: boolean;
  /** Made of boards (#920). */
  wood?: boolean;
}
interface FacePaint {
  side: Color;
  top: Color;
}

const facePaint = (h: number): FacePaint => ({ side: ownPaint(new Color(h)), top: ownPaint(new Color(h).lerp(new Color(0xffffff), 0.06)) });

/**
 * The colour someone chose for a leaf (#923): its own, else the house's for a door inside; its other side may have another.
 * Null for neither. A side without one is `plain`, the style's own.
 */
function leafPaint(o: Opening, exterior: boolean, plain: FacePaint): LeafPaint | null {
  const own = hexColor(o.leaf_color);
  const other = hexColor(o.leaf_color_out);
  const wood = (o.type === "garage" || o.action === "barn") && o.leaf_finish === "wood";
  const hex = own ?? (wood ? hexColor(GARAGE_WOOD) : o.type === "door" && !exterior ? doorColor() : null);
  if (hex === null && other === null) return null;
  const two = other !== null;
  const room = hex === null ? plain : facePaint(hex);
  return { room, out: other === null ? room : facePaint(other), two, ...(wood ? { wood } : {}) };
}

/** The width of a wooden garage door's boards. */
const BOARD = 0.16;

/** A leaf's colours a little darker or lighter: one board beside the next. */
function toned(p: LeafPaint, k: number): LeafPaint {
  const face = (f: FacePaint): FacePaint => ({ side: ownPaint(f.side.clone().multiplyScalar(k)), top: ownPaint(f.top.clone().multiplyScalar(k)) });
  return { ...p, room: face(p.room), out: face(p.out) };
}

/** A piece of a wooden leaf: upright boards of slightly different tones with a dark groove between them. */
export function boards(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n: number, y0: number, y1: number, p: LeafPaint, cut: number, bucket: number): void {
  const count = Math.max(1, Math.round((x1 - x0) / BOARD));
  const w = (x1 - x0) / count;
  leafBoard(buf, tf, x0, x1, n - 0.008, n + 0.008, y0, y1, toned(p, 0.5), false, cut, bucket);
  for (let i = 0; i < count; i++) leafBoard(buf, tf, x0 + i * w + 0.004, x0 + (i + 1) * w - 0.004, n - 0.015, n + 0.015, y0, y1, toned(p, [1, 0.88, 0.95, 0.83, 0.92][(i * 3) % 5]), false, cut, bucket);
}

/** A board of a leaf; its side towards the room is at `n1`, or at `n0` when `flip`. */
export function leafBoard(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n0: number, n1: number, y0: number, y1: number, p: LeafPaint, flip: boolean, cut: number, bucket: number): void {
  if (!p.two) return splitBox(buf, tf, x0, x1, n0, n1, y0, y1, p.room.side, p.room.top, cut, bucket);
  const mid = (n0 + n1) / 2;
  const [a, b] = flip ? [p.room, p.out] : [p.out, p.room];
  splitBox(buf, tf, x0, x1, n0, mid, y0, y1, a.side, a.top, cut, bucket);
  splitBox(buf, tf, x0, x1, mid, n1, y0, y1, b.side, b.top, cut, bucket);
}

/** Height of a section of a garage door, and of the joint under it (as the slats' texture has them). */
const SECTION = 0.5;
const SECTION_JOINT = 0.014;

/** A garage door in a colour of its own: boards from `y1` down with a set-back joint between them (the texture takes no own colour). */
function sections(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n: number, y0: number, y1: number, p: LeafPaint, cut: number, bucket: number): void {
  const joint: LeafPaint = p.wood ? toned(p, 0.5) : { ...p, room: { side: p.room.top, top: p.room.top }, out: { side: p.out.top, top: p.out.top } };
  for (let top = y1; top > y0 + 1e-6; top -= SECTION) {
    const low = Math.max(y0, top - SECTION);
    const seam = low > y0 + 1e-6 ? SECTION_JOINT : 0;
    if (p.wood) boards(buf, tf, x0, x1, n, low + seam, top, p, cut, bucket);
    else leafBoard(buf, tf, x0, x1, n - 0.015, n + 0.015, low + seam, top, p, false, cut, bucket);
    if (seam) leafBoard(buf, tf, x0, x1, n - 0.007, n + 0.007, low, low + seam, joint, false, cut, bucket);
  }
}

/** Where the glass begins over a leaf's solid lower part (#923); `low` without one, and some glass is always left. */
export function footOf(o: Pick<Opening, "panel_height">, sill: number, low: number, high: number): number {
  const y = Math.min(high - 0.2, sill + (o.panel_height ?? 0));
  return y > low + 0.12 ? y : low;
}

/** The middles of the bars that part `a` to `b` into `n` equal panes. */
export function paneBars(n: number, a: number, b: number, bar: (at: number) => void): void {
  for (let i = 1; i < n; i++) bar(a + ((b - a) * i) / n);
}

/** Flat quad in a local plane (for glass and slats), split at the cut height, with optional uvs. */
export function panel(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n: number, y0: number, y1: number, color: Color, cut: number, bucket: number, vScale = 0): void {
  const part = (ya: number, yb: number, fold: number) => {
    const uv = (y: number) => (vScale ? (y1 - y) / vScale : 0.5);
    const a = tf(x0, n, ya);
    const b = tf(x1, n, ya);
    const c = tf(x1, n, yb);
    const d = tf(x0, n, yb);
    buf.tri(a, b, c, color, color, color, [0, uv(ya), 1, uv(ya), 1, uv(yb)], fold);
    buf.tri(a, c, d, color, color, color, [0, uv(ya), 1, uv(yb), 0, uv(yb)], fold);
  };
  if (y1 <= cut + 1e-6) part(y0, y1, ALWAYS);
  else if (y0 >= cut - 1e-6) part(y0, y1, bucket);
  else {
    part(y0, cut, ALWAYS);
    part(cut, y1, bucket);
  }
}

/** Depth of a roller door's box (cassette) and its height above the opening,  */
const ROLLER_BOX = 0.24;
const ROLLER_BAR = 0.05;
/** Distance between the slats of a roller door. */
const ROLLER_PITCH = 0.075;

/** True when a roller garage door has its box inside the garage (blind_side "inside"); else it sits outside. */
export function rollerBoxInside(o: Pick<Opening, "blind_side">): boolean {
  return o.blind_side === "inside";
}

/**
 * A roller (roll-up) garage door (#632): a box over the opening (inside or outside), a guide rail down each side, and a
 * curtain of horizontal slats hanging from the box. `cover` is the closed fraction: the curtain's lower edge rises by
 * it, and the slats wind up into the box, so they vanish there (never a jump). The box rides on the wall face, the
 * curtain runs in a plane just off it, tucked between the rails.
 */
function rollerDoor(info: OpeningInfo, tf: Tf, st: OpeningState, cut: number, bucket: number, frames: GeoBuffer, blinds: GeoBuffer, paint: FramePaint | null, leaf: LeafPaint | null): void {
  const W = info.width;
  const { sill: S, top: T } = info;
  const inside = rollerBoxInside(info.opening);
  // direction away from the wall face: towards the room inside, out of the house outside
  const dir = inside ? 1 : -1;
  const face = inside ? info.faceRoom : -info.faceOut;
  const nA = face + dir * 0.002;
  const nB = face + dir * ROLLER_BOX;
  const plane = face + dir * 0.03;
  const lo = Math.min(nA, nB);
  const hi = Math.max(nA, nB);
  // the box and rails take the door frame's colours, so the neon look edges them like the frame (a dark box vanished)
  const boxC = paint?.frame ?? new Color(OP.FRAME);
  const frameTop = paint?.top ?? new Color(OP.FRAME_TOP);
  // the box over the head, a little wider than the opening, and the rails on both sides, down to the floor
  splitBox(frames, tf, -0.07, W + 0.07, lo, hi, T, T + ROLLER_BOX, boxC, frameTop, cut, bucket);
  const r0 = Math.min(face, plane + dir * 0.025);
  const r1 = Math.max(face, plane + dir * 0.025);
  splitBox(frames, tf, -0.05, 0.05, r0, r1, S, T, boxC, frameTop, cut, bucket);
  splitBox(frames, tf, W - 0.05, W + 0.05, r0, r1, S, T, boxC, frameTop, cut, bucket);
  // a thin bright edge round the front of the box and along each rail: in the neon look they read as outlined parts
  // (a plain dark navy box vanished against the wall); in the homely looks it is a slim metal trim
  const edge = new Color(OP.HANDLE);
  const edgeTop = new Color(OP.HANDLE_TOP);
  const front = dir > 0 ? hi : lo;
  const e0 = front - dir * 0.006;
  const e1 = front + dir * 0.004;
  const [en0, en1] = [Math.min(e0, e1), Math.max(e0, e1)];
  const bt = T + ROLLER_BOX;
  splitBox(frames, tf, -0.07, W + 0.07, en0, en1, T, T + 0.012, edge, edgeTop, cut, bucket);
  splitBox(frames, tf, -0.07, W + 0.07, en0, en1, bt - 0.012, bt, edge, edgeTop, cut, bucket);
  splitBox(frames, tf, -0.07, -0.058, en0, en1, T, bt, edge, edgeTop, cut, bucket);
  splitBox(frames, tf, W + 0.058, W + 0.07, en0, en1, T, bt, edge, edgeTop, cut, bucket);
  const rf = dir > 0 ? r1 : r0;
  const [rn0, rn1] = [Math.min(rf - dir * 0.006, rf + dir * 0.004), Math.max(rf - dir * 0.006, rf + dir * 0.004)];
  for (const [x0, x1] of [[-0.05, -0.038], [0.038, 0.05], [W - 0.05, W - 0.038], [W + 0.038, W + 0.05]]) splitBox(frames, tf, x0, x1, rn0, rn1, S, T, edge, edgeTop, cut, bucket);
  const closed = Math.min(1, Math.max(0, st.cover ?? 1));
  const bottom = T - closed * (T - S);
  if (closed <= 0.001) return;
  const slat = new Color(0xd4e0ff);
  // slats from the box down to the heavier bottom bar; each is a thin strip standing nearly upright
  const barTop = Math.min(T, bottom + ROLLER_BAR);
  // the slats keep their place on the curtain (counted up from the bar), so they travel with it and the last ones
  // are cut off at the box where they wind in
  for (let y = barTop; y < T - 0.002; y += ROLLER_PITCH) {
    const top = Math.min(T, y + ROLLER_PITCH - 0.004);
    const f = (top - y) / (ROLLER_PITCH - 0.004);
    // each slat leans a little, its lower edge proud of the one above (the profile's overlap)
    const nLow = plane + dir * 0.012;
    const nHigh = plane;
    const a = tf(0.05, nLow, y);
    const b = tf(W - 0.05, nLow, y);
    const c = tf(W - 0.05, nHigh + (nLow - nHigh) * (1 - f), top);
    const d = tf(0.05, nHigh + (nLow - nHigh) * (1 - f), top);
    if (leaf) {
      leafBoard(frames, tf, 0.05, W - 0.05, Math.min(nHigh, nLow), Math.max(nHigh, nLow), y, top, leaf.wood ? toned(leaf, [1, 0.88, 0.95][Math.round((y - barTop) / ROLLER_PITCH) % 3]) : leaf, false, cut, bucket);
      continue;
    }
    const fold = top <= cut + 1e-6 ? ALWAYS : y >= cut - 1e-6 ? bucket : ALWAYS;
    blinds.tri(a, b, c, slat, slat, slat, [0, 0.03, 1, 0.03, 1, 0.03 + 0.82 * f], fold);
    blinds.tri(a, c, d, slat, slat, slat, [0, 0.03, 1, 0.03 + 0.82 * f, 0, 0.03 + 0.82 * f], fold);
  }
  // the bottom bar slides up into the box with the curtain: it shrinks to nothing under the head
  if (barTop - bottom > 0.002) splitBox(frames, tf, 0.05, W - 0.05, plane - 0.02, plane + 0.02, bottom, barTop, boxC, frameTop, cut, bucket);
}

/** A blind hung inside the room (a roller shade): windows and doors only, never a garage door. */
export function blindInside(o: Pick<Opening, "type" | "blind_side">): boolean {
  return o.blind_side === "inside" && o.type !== "garage";
}

/** Distance between the slats of a venetian blind, their depth, and how steep they stand when shut (radians). */
const SLAT_PITCH = 0.07;
const SLAT_DEPTH = 0.075;
const SLAT_SHUT = 1.4;
/** Below this the slats count as shut: the blind is drawn as one closed panel, like a roller shutter. */
const SLATS_SHUT = 0.04;

/**
 * How much of the opening a blind covers for the light (0 = none, 1 = all): the lowered part of a venetian blind
 * lets light through as far as its slats stand open.
 */
export function lightCover(st: Pick<OpeningState, "cover" | "slats"> | null | undefined): number {
  const cover = Math.min(1, Math.max(0, st?.cover ?? 0));
  return typeof st?.slats === "number" ? cover * (1 - Math.min(1, Math.max(0, st.slats))) : cover;
}

/** The same for an opening: without a cover, what hangs there as decoration counts (#920). */
export function openingCover(o: Opening, st: Pick<OpeningState, "cover" | "slats"> | null | undefined): number {
  return (st?.cover ?? null) === null ? (dressingOf(o)?.closed ?? 0) : lightCover(st);
}

/** How its leaves, slats or cloth move in a shutter, a blind or a curtain that is no motor item (packs.ts packMotion). */
const LEAVES = /^(open|slide|tilt|travel)$/;
/** Such a pack item for a window, which keeps the light out while it is closed. */
function blindItem(type: string): ReturnType<typeof packItem> | null {
  const item = packItem(type);
  if (!item || item.mount !== "wall" || !/^(deco|kids)$/.test(item.group ?? "") || !/blind|shutter|curtain/.test(type) || /insect|grille|net_|bead|fly|lights|_bare|tie_back|held_open|propped/.test(type)) return null;
  return item;
}

/** How far the leaves, the slats or the cloth of such an item are open (0 … 1); null: it is none, or has nothing that moves. `values`: live-values.ts. */
export function blindOpen(f: Pick<Furniture, "id" | "type">, values: ReadonlyMap<string, number>): number | null {
  const item = blindItem(f.type);
  const moves = item ? [...liveGroups(item.parts)].filter(([, g]) => LEAVES.test(g.bind.kind)) : [];
  if (!moves.length) return null;
  // without an entity they stand as drawn: closed
  const open = moves.map(([key]) => values.get(`${f.id}|${key}`) ?? NaN).map((v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0));
  return open.reduce((a, v) => a + v, 0) / open.length;
}

/** One that never moves keeps the light out when it is drawn closed: a cloth or a board over (nearly) all of it. */
const drawnClosed = (type: string): boolean => !keepsLightOut(type) && !!blindItem(type)?.parts.some((p) => !p.bind && p.shape === "box" && p.w > 0.85 && p.h > 0.8);

/** The same with what is fitted to it as an item of its own: a curtain, a blind or a shutter. `openOf`: how far an item is open (0 … 1), null: nobody knows. */
export function coverWith(o: Opening, st: Pick<OpeningState, "cover" | "slats"> | null | undefined, furniture: readonly Pick<Furniture, "id" | "type" | "opening">[], openOf: (id: string) => number | null): number {
  let cover = openingCover(o, st);
  for (const f of furniture) {
    if (f.opening !== o.id || !(keepsLightOut(f.type) || blindItem(f.type))) continue;
    cover = Math.max(cover, 1 - (openOf(f.id) ?? (drawnClosed(f.type) ? 0 : 1)));
  }
  return cover;
}

/**
 * The slats of a venetian blind from `y1` down to `y0`, each a strip turned about its long axis: level when open
 * (1), steep when shut (0). `n` is the plane the blind hangs in; `side` 1 hangs outside (the outer edge drops),
 * −1 inside the room (the edge towards the room drops). Each strip folds away with its wall above the cut height.
 * Returns how many strips it drew. `span`: a shaped window's width at a height (#663), in place of x0 … x1.
 */
export function slatStrips(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n: number, y0: number, y1: number, open: number, color: Color, cut: number, bucket: number, side = 1, span?: (y: number) => [number, number] | null): number {
  const a = (1 - Math.min(1, Math.max(0, open))) * SLAT_SHUT;
  const dn = ((Math.cos(a) * SLAT_DEPTH) / 2) * side;
  const dy = (Math.sin(a) * SLAT_DEPTH) / 2;
  let count = 0;
  for (let y = y1 - SLAT_PITCH / 2; y > y0 - 1e-6; y -= SLAT_PITCH) {
    if (span) {
      const at = span(y);
      if (!at) continue;
      [x0, x1] = at;
    }
    const fold = y <= cut + 1e-6 ? ALWAYS : bucket;
    // the low edge (away from the room outside) carries the texture's bright line
    const p = tf(x0, n - dn, y - dy);
    const q = tf(x1, n - dn, y - dy);
    const r = tf(x1, n + dn, y + dy);
    const t = tf(x0, n + dn, y + dy);
    buf.tri(p, q, r, color, color, color, [0, 0.03, 1, 0.03, 1, 0.85], fold);
    buf.tri(p, r, t, color, color, color, [0, 0.03, 1, 0.85, 0, 0.85], fold);
    count++;
  }
  return count;
}

/** Horizontal quad in local coordinates (x along the opening, n towards the room) at height y. */
function flatPanel(buf: GeoBuffer, tf: Tf, x0: number, x1: number, n0: number, n1: number, y: number, color: Color, fold: number, vScale: number): void {
  const a = tf(x0, n0, y);
  const b = tf(x1, n0, y);
  const c = tf(x1, n1, y);
  const d = tf(x0, n1, y);
  const v0 = 0;
  const v1 = (n1 - n0) / vScale;
  buf.tri(a, b, c, color, color, color, [0, v0, 1, v0, 1, v1], fold);
  buf.tri(a, c, d, color, color, color, [0, v0, 1, v1, 0, v1], fold);
}

/**
 * True when another opening of the same wall sits directly below this one – its span along the wall
 * overlapping by at least half of the narrower one, and its top at (or up to 0.3 m under) this
 * window's sill: a transom light over a window or door, or a split floor-to-ceiling front. Such an
 * upper part has no sill of its own (#655).
 */
export function stackedOnOpening(info: OpeningInfo, infos: readonly OpeningInfo[]): boolean {
  const [ax, az] = info.axis;
  for (const other of infos) {
    if (other === info || other.opening.id === info.opening.id) continue;
    // the same wall line: parallel axes, and its start on this opening's wall axis
    const dot = ax * other.axis[0] + az * other.axis[1];
    if (Math.abs(dot) < 0.999) continue;
    const dx = other.start[0] - info.start[0];
    const dz = other.start[1] - info.start[1];
    if (Math.abs(dx * az - dz * ax) > 0.03) continue;
    // its span in this opening's x
    const u = dx * ax + dz * az;
    const u0 = dot > 0 ? u : u - other.width;
    const u1 = u0 + other.width;
    const overlap = Math.min(info.width, u1) - Math.max(0, u0);
    if (overlap < Math.min(info.width, other.width) * 0.5) continue;
    const gap = info.sill - other.top;
    if (gap >= -0.05 && gap <= 0.3) return true;
  }
  return false;
}

/** Which of the window board (inside) and the sill (outside) a window gets, by its setting and position. */
export function sillBoards(info: OpeningInfo, infos: readonly OpeningInfo[]): { inside: boolean; outside: boolean } {
  const mode = info.opening.sill_board ?? "auto";
  if (mode === "none") return { inside: false, outside: false };
  // chosen by hand it is drawn on any window, a floor-to-ceiling one too (at the floor, #702)
  if (mode === "inside" || mode === "outside") return { inside: mode === "inside", outside: mode === "outside" };
  // a glass wall has none unless chosen
  const auto = info.sill > 0.3 && !stackedOnOpening(info, infos) && openingStyle(info.opening, info.exterior) !== "glass_wall";
  return { inside: auto, outside: auto && info.exterior };
}

export interface OpeningParts {
  frames: BufferGeometry;
  glass: BufferGeometry;
  blinds: BufferGeometry;
  /** Triangle ranges per opening in frames, glass and blinds, for tapping them in 3D. */
  frameTris: { id: string; start: number; end: number }[];
  glassTris: { id: string; start: number; end: number }[];
  blindTris: { id: string; start: number; end: number }[];
}

/**
 * The window board inside and the sill outside, by the window's setting. On a window down to the floor they lie
 * on the floor's level (a board chosen there was not drawn at all, #702).
 */
function boardsOf(info: OpeningInfo, infos: readonly OpeningInfo[], frames: GeoBuffer, tf: Tf, mid: number, fd: number, top: Color, cut: number, bucket: number): void {
  // nothing lies straight under a round window
  if (info.foot) return;
  const boards = sillBoards(info, infos);
  const W = info.width;
  const S = Math.max(info.sill, 0.03);
  if (boards.inside) splitBox(frames, tf, -0.04, W + 0.04, mid + fd, info.faceRoom + 0.07, S - 0.03, S, new Color(OP.SILL), top, cut, bucket);
  if (boards.outside) splitBox(frames, tf, -0.03, W + 0.03, -info.faceOut - 0.06, mid - fd, S - 0.04, S - 0.02, new Color(OP.SILL), top, cut, bucket);
}

/** How far a lock's state tints its door's frame (#622). */
export const LOCK_TINT: Record<LockLook, number> = { locked: 0.22, unlocked: 0, jammed: 0.6, open_locked: 0.55 };

/**
 * A padlock badge on both faces of a door leaf (#622), its body's middle at x along the leaf and its bottom at y: a
 * body of 50 × 40 mm and a shackle above it, closed while locked (jammed, too) and lifted with one leg free while
 * unlocked.
 */
export function lockBadge(buf: GeoBuffer, tf: Tf, x: number, y: number, thick: number, look: LockLook, cut: number, bucket: number): void {
  const from = buf.c.length;
  const side = shade(LOCK_COLOURS[look], 0.75);
  const top = shade(LOCK_COLOURS[look], 1);
  const open = look === "unlocked";
  const lift = open ? 0.012 : 0;
  for (const [n0, n1] of [
    [0.004, 0.016],
    [-thick - 0.016, -thick - 0.004],
  ]) {
    const m0 = n0 + 0.003;
    const m1 = n1 - 0.003;
    splitBox(buf, tf, x - 0.025, x + 0.025, n0, n1, y, y + 0.04, side, top, cut, bucket);
    // the shackle: two legs and a bar over them; unlocked, it rises and its right leg stands clear of the body
    splitBox(buf, tf, x - 0.018, x - 0.01, m0, m1, y + 0.04, y + 0.064 + lift, side, top, cut, bucket);
    splitBox(buf, tf, x + 0.01, x + 0.018, m0, m1, y + 0.04 + (open ? 0.016 : 0), y + 0.064 + lift, side, top, cut, bucket);
    splitBox(buf, tf, x - 0.018, x + 0.018, m0, m1, y + 0.064 + lift, y + 0.072 + lift, side, top, cut, bucket);
  }
  // a sign: every style shows it in these colours (palette.ts SIGN_MARK)
  for (let i = from; i < buf.c.length; i++) buf.c[i] += SIGN_MARK * WALL_TINT;
}

/**
 * Where each opening sits in its wall (x, z: the middle of the opening and of the wall), at every vertex of its parts: in
 * an open room they go with the wall as one, also what stands out of it: a sill, a handle, an open leaf (focus.ts, #869).
 */
function withHomes(g: BufferGeometry, tris: readonly { start: number; end: number }[], infos: readonly OpeningInfo[]): BufferGeometry {
  const home = new Float32Array(g.getAttribute("position").count * 2);
  infos.forEach((info, i) => {
    const n = (info.faceRoom - info.faceOut) / 2;
    const x = info.start[0] + (info.axis[0] * info.width) / 2 + info.toRoom[0] * n;
    const z = info.start[1] + (info.axis[1] * info.width) / 2 + info.toRoom[1] * n;
    for (let v = tris[i]!.start * 3; v < tris[i]!.end * 3; v++) home.set([x, z], v * 2);
  });
  g.setAttribute("fp3dHome", new Float32BufferAttribute(home, 2));
  return g;
}

/** The size of the panes at the top of a door (m): small ones lying flat, with the same way between them and to the edges. */
export function topPaneSize(leaf: number, height: number, n: number): { pane: number; gap: number; high: number } {
  const least = Math.min(0.05, leaf * 0.06);
  const pane = Math.min(0.22, (leaf - (n + 1) * least) / n);
  return { pane, gap: (leaf - n * pane) / (n + 1), high: Math.min(0.13, pane * 0.6, height * 0.08) };
}

/**
 * Small panes side by side at the top of a solid leaf (#927): a slim raised rim round each, in the leaf's own colours, and
 * its glass on both faces, for the leaf is solid.
 */
function topPanes(frames: GeoBuffer, glass: GeoBuffer, tf: Tf, lw: number, thick: number, S: number, T: number, n: number, leaf: LeafPaint, flip: boolean, cut: number, bucket: number): void {
  const { pane, gap, high } = topPaneSize(lw, T - S, n);
  const y1 = T - Math.min(0.15, (T - S) * 0.08);
  const y0 = y1 - high;
  const rim = 0.014;
  const board = (a: number, b: number, from: number, to: number) => leafBoard(frames, tf, a, b, -thick - 0.008, 0.008, from, to, leaf, flip, cut, bucket);
  for (let k = 0; k < n; k++) {
    const a = gap + k * (pane + gap);
    const b = a + pane;
    board(a - rim, a, y0 - rim, y1 + rim);
    board(b, b + rim, y0 - rim, y1 + rim);
    board(a, b, y0 - rim, y0);
    board(a, b, y1, y1 + rim);
    for (const face of [0.001, -thick - 0.001]) panel(glass, tf, a, b, face, y0, y1, OP.GLASS, cut, bucket);
  }
}

export function buildOpeningParts(infos: readonly OpeningInfo[], states: ReadonlyMap<string, OpeningState>, cut: number): OpeningParts {
  const frames = new GeoBuffer();
  const glass = new GeoBuffer();
  const blinds = new GeoBuffer(true);
  const plainFrame = new Color(OP.FRAME);
  const frameTop = new Color(OP.FRAME_TOP);
  const frameTris: OpeningParts["frameTris"] = [];
  const glassTris: OpeningParts["glassTris"] = [];
  const blindTris: OpeningParts["blindTris"] = [];
  for (const info of infos) {
    const fStart = frames.count;
    const gStart = glass.count;
    const bStart = blinds.count;
    const st = states.get(info.opening.id) ?? CLOSED;
    const W = info.width;
    const { sill: S, top: T, bucket } = info;
    // local frame: x from the opening start along the wall, n from the wall axis towards the room
    const tf: Tf = (x, n, y) => [info.start[0] + info.axis[0] * x + info.toRoom[0] * n, y, info.start[1] + info.axis[1] * x + info.toRoom[1] * n];
    const mid = (info.faceRoom - info.faceOut) / 2;
    // the frame's own colour or the house's (#923), else the style's
    const paint = framePaint(info.opening);
    const frameC = paint?.frame ?? plainFrame;
    const headC = paint?.top ?? frameTop;
    // highlighted while open, or while closed when the opening asks for it (and a sensor knows)
    const markClosed = info.opening.mark === "closed";
    // a window with a sloped top or a peak (#663) is drawn cut to its shape
    const pen: WindowPen | null = info.head ? { frames, glass, blinds, tf, cut, bucket, frame: frameC, top: headC, glassColor: OP.GLASS } : null;
    // a passage (wall opening without a door) shows nothing but the gap in the wall
    const passage = info.opening.type === "door" && openingStyle(info.opening, info.exterior) === "passage";
    const garage = info.opening.type === "garage" ? leafPaint(info.opening, info.exterior, wallTinting() ? facePaint(HOUSE_NATURAL.garage) : { side: new Color(OP.LEAF), top: new Color(OP.LEAF_TOP) }) : null;
    const arched = info.opening.type === "door" && !passage && !!pen;
    if ((info.opening.type === "door" && !passage && !arched) || info.opening.type === "garage") {
      // door frame (Zarge) around the opening, covering the reveal on both faces; an open garage door glows warm
      const n0 = -info.faceOut - 0.012;
      const n1 = info.faceRoom + 0.012;
      const garageOpen = info.opening.type === "garage" && (markClosed ? !!st.sensed && (st.cover ?? 1) >= 0.95 : (st.cover ?? 1) < 0.95 && !st.rest);
      const paint = garageOpen ? null : framePaint(info.opening);
      const frameC = garageOpen ? shade(OPEN_WARM, 0.8) : (paint?.frame ?? new Color(OP.FRAME));
      const headC = garageOpen ? shade(OPEN_WARM, 1) : (paint?.top ?? new Color(OP.FRAME_TOP));
      // a door's smart lock tints its frame (#622): faintly green while locked, red while jammed, amber while it is
      // locked with the door standing open; unlocked keeps the frame (the leaf's edge glows instead, #682)
      const tint = st.lock && info.opening.type === "door" ? LOCK_TINT[st.lock] : 0;
      if (tint > 0) {
        frameC.lerp(shade(LOCK_COLOURS[st.lock!], 0.8), tint);
        headC.lerp(shade(LOCK_COLOURS[st.lock!], 1), tint);
      }
      // a door may start above the floor (a cupboard door on a raised landing): everything stands on its sill
      splitBox(frames, tf, -0.045, 0.02, n0, n1, S, T + 0.045, frameC, headC, cut, bucket);
      splitBox(frames, tf, W - 0.02, W + 0.045, n0, n1, S, T + 0.045, frameC, headC, cut, bucket);
      splitBox(frames, tf, 0.02, W - 0.02, n0, n1, T - 0.02, T + 0.045, frameC, headC, cut, bucket);
    }
    const action = openingAction(info.opening);
    const leafPlain = (front: boolean): FacePaint => ({ side: new Color(front ? OP.LEAF_FRONT : OP.LEAF), top: new Color(front ? OP.LEAF_FRONT_TOP : OP.LEAF_TOP) });
    if (arched || (action && !pen)) {
      // leaves that slide, fold, part across or do not move at all, and a door with an arch (moving-leaves.ts)
      const front = info.opening.type === "door" && isFrontDoor(openingStyle(info.opening, info.exterior));
      const plain = leafPlain(front);
      const job = { info, st, tf, mid, frames, glass, cut, bucket, frame: frameC, top: headC, sash: paint?.sash ?? new Color(OP.SASH), paint, front, leaf: garage ?? leafPaint(info.opening, info.exterior, plain) ?? { room: plain, out: plain, two: false }, markClosed };
      if (arched) archedDoor(job, pen!);
      else movingLeaves(job, action!);
      if (info.opening.type === "window") boardsOf(info, infos, frames, tf, mid, 0.035, frameTop, cut, bucket);
    } else if (info.opening.type === "door") {
      // leaves flush with the face they swing towards (the room, or the other side), turning around
      // their hinges; a double door has a leaf at each end meeting in the middle
      const style = openingStyle(info.opening, info.exterior);
      const front = isFrontDoor(style);
      const s = info.opening.swing === "out" ? -1 : 1;
      const face = s > 0 ? info.faceRoom : -info.faceOut;
      const two = info.opening.leaves === 2;
      // fixed glass beside the leaf (one sidelight opposite the hinge, or one on each side)
      // (a hair clear of the frame: the leaf's edge in the frame's own plane flickered)
      let x0 = 0.022;
      let x1 = W - 0.022;
      const lights = sidelightLayout(W, style, info.hingeAtStart, info.opening);
      if (lights) {
        // the sidelight's frame fills the whole depth of the door frame, with a real mullion beside the leaf, and
        // its glass sits in the leaf's plane – not a thin pane in the middle of a deep wall (#519)
        const n0 = -info.faceOut - 0.012;
        const n1 = info.faceRoom + 0.012;
        const glassN = face - (s * (front ? 0.06 : 0.04)) / 2;
        const fw = 0.06;
        for (const [a, b] of lights.panels) {
          splitBox(frames, tf, a, a + fw, n0, n1, S + 0.02, T - 0.02, frameC, headC, cut, bucket);
          splitBox(frames, tf, b - fw, b, n0, n1, S + 0.02, T - 0.02, frameC, headC, cut, bucket);
          splitBox(frames, tf, a + fw, b - fw, n0, n1, S + 0.02, S + 0.12, frameC, headC, cut, bucket);
          panel(glass, tf, a + fw, b - fw, glassN, S + 0.12, T - 0.02, OP.GLASS, cut, bucket);
        }
        x0 = lights.x0;
        x1 = lights.x1;
      }
      const lw = two ? (x1 - x0) / 2 - 0.004 : x1 - x0;
      const thick = front ? 0.06 : 0.04;
      // a small light over every door to the outside, glazed garden and French doors too: grey, for it has no state of its
      // own, and orange is what an open door says (#869)
      if (info.exterior && (front || style === "glass")) splitBox(frames, tf, W / 2 - 0.08, W / 2 + 0.08, -info.faceOut - 0.1, -info.faceOut, T + 0.1, T + 0.17, new Color(OP.HANDLE), new Color(OP.HANDLE_TOP), cut, ALWAYS);
      if (front) {
        // threshold across the wall, set back behind the face of a leaf that swings in
        splitBox(frames, tf, 0.02, W - 0.02, -info.faceOut - 0.02, info.faceRoom - 0.003, S, S + 0.02, new Color(OP.SILL), frameTop, cut, bucket);
      }
      const leaves: [boolean, number][] = passage ? [] : [[info.hingeAtStart, st.open]];
      if (two && !passage) leaves.push([!info.hingeAtStart, st.open2 ?? 0]);
      // a door's own opening angle: the leaf stands that far open (without a sensor) or opens that far (with one)
      const ownAngle = info.opening.open_angle;
      for (const [atStart, openness] of leaves) {
        const open = Math.min(1, Math.max(0, openness));
        const theta =
          style === "sliding"
            ? 0
            : ownAngle != null && ownAngle > 0
              ? (st.sensed || st.rest ? open : Math.min(1, open / SENSORLESS_OPEN)) * Math.min(170, ownAngle) * (Math.PI / 180)
              : open * DOOR_ANGLE;
        // a sliding leaf runs along the wall face past the hinge side instead of turning
        const slide = style === "sliding" ? open * lw : 0;
        const leafTf: Tf = (u, n, y) => {
          const along = u * Math.cos(theta) - n * Math.sin(theta) - slide;
          const nn = face + s * (n * Math.cos(theta) + u * Math.sin(theta) + (slide ? 0.05 : 0));
          return tf(atStart ? x0 + along : x1 - along, nn, y);
        };
        // open or shut, the leaf's part above the cut height folds away with its wall (#244): swung or slid out of
        // the wall it would otherwise stand full height over the cut walls
        const warm = markClosed ? !!st.sensed && open < 0.05 : open > 0.9 && !st.rest;
        const leafC = warm ? shade(OPEN_WARM, 0.7) : new Color(front ? OP.LEAF_FRONT : OP.LEAF);
        const leafTop = warm ? shade(OPEN_WARM, 0.9) : new Color(front ? OP.LEAF_FRONT_TOP : OP.LEAF_TOP);
        // the side towards the room is the face it lies flush with when it swings in
        const flip = s < 0;
        const chosen = leafPaint(info.opening, info.exterior, { side: leafC, top: leafTop });
        const orange: FacePaint = { side: leafC, top: leafTop };
        const leaf: LeafPaint = chosen && !warm ? chosen : { room: orange, out: orange, two: !!chosen?.two };
        if (style === "glass") {
          // a glass door: slim stiles and rails around the glass, in the frame's colour where it has one
          const railC = (!warm && paint?.frame) || leafC;
          const railTop = (!warm && paint?.top) || leafTop;
          const foot = footOf(info.opening, S, S + 0.12, T - 0.08);
          const framed = !warm && !!paint;
          const board = (a: number, b: number, y0: number, y1: number, n0: number, n1: number) => leafBoard(frames, leafTf, a, b, n0, n1, y0, y1, leaf, flip, cut, bucket);
          const rail = (a: number, b: number, y0: number, y1: number, n0 = -thick, n1 = 0) => (framed ? splitBox(frames, leafTf, a, b, n0, n1, y0, y1, railC, railTop, cut, bucket) : board(a, b, y0, y1, n0, n1));
          rail(0, 0.05, S + 0.01, T - 0.01);
          rail(lw - 0.05, lw, S + 0.01, T - 0.01);
          // a solid lower part: a board set back between the bottom rail and a rail under the glass
          if (foot > S + 0.12) {
            rail(0.05, lw - 0.05, S + 0.01, S + 0.12);
            (chosen ? board : rail)(0.05, lw - 0.05, S + 0.12, foot - 0.07, -thick * 0.72, -thick * 0.28);
            rail(0.05, lw - 0.05, foot - 0.07, foot);
          } else rail(0.05, lw - 0.05, S + 0.01, foot);
          rail(0.05, lw - 0.05, T - 0.08, T - 0.01);
          panel(glass, leafTf, 0.05, lw - 0.05, -thick / 2, foot, T - 0.08, OP.GLASS, cut, bucket);
          const [cols, rows] = panesOf(info.opening);
          const bars = thick * 0.35;
          paneBars(cols, 0.05, lw - 0.05, (x) => rail(x - 0.011, x + 0.011, foot, T - 0.08, -thick / 2 - bars, -thick / 2 + bars));
          paneBars(rows, foot, T - 0.08, (y) => rail(0.05, lw - 0.05, y - 0.011, y + 0.011, -thick / 2 - bars, -thick / 2 + bars));
        } else {
          leafBoard(frames, leafTf, 0, lw, -thick, 0, S + 0.01, T - 0.01, leaf, flip, cut, bucket);
        }
        // the pane on both faces of the solid leaf: from outside the leaf hid it (#712)
        const small = style === "glass" ? 0 : topPanesOf(info.opening);
        if (small) topPanes(frames, glass, leafTf, lw, thick, S, T, small, leaf, flip, cut, bucket);
        else for (const n of [0.001, -thick - 0.001]) {
          if (style === "front_glass") panel(glass, leafTf, 0.12, lw - 0.12, n, S + (T - S) * 0.55, T - 0.18, OP.GLASS, cut, bucket);
          else if (front) panel(glass, leafTf, 0.1, 0.18, n, S + 0.3, T - 0.3, OP.GLASS, cut, bucket);
        }
        // handle on both sides: a knob on a room door, a bar on a front door
        const hy = S + Math.min(1.05, (T - S) * 0.5);
        const hh = front ? 0.3 : 0.012;
        const hx0 = front ? lw - 0.11 : lw - 0.16;
        const hx1 = front ? lw - 0.08 : lw - 0.05;
        splitBox(frames, leafTf, hx0, hx1, 0.004, 0.05, hy - hh, hy + hh, new Color(OP.HANDLE), new Color(OP.HANDLE_TOP), cut, bucket);
        splitBox(frames, leafTf, hx0, hx1, -thick - 0.05, -thick - 0.004, hy - hh, hy + hh, new Color(OP.HANDLE), new Color(OP.HANDLE_TOP), cut, bucket);
        // an unlocked smart lock: a soft accent strip along the leaf's free edge, on both faces (#682)
        if (st.unlocked && atStart === info.hingeAtStart) splitBox(frames, leafTf, lw - 0.022, lw + 0.004, -thick - 0.006, 0.006, S + 0.03, T - 0.03, shade(UNLOCKED, 0.85), shade(UNLOCKED, 1), cut, bucket);
        // the smart lock's badge above the handle on both faces (#622): a small padlock in its state's colour, its
        // shackle closed while locked and lifted open while unlocked; it swings with the leaf
        if (st.lock && atStart === info.hingeAtStart) lockBadge(frames, leafTf, (hx0 + hx1) / 2, hy + hh + 0.07, thick, st.lock, cut, bucket);
      }
    } else if (info.opening.type === "garage" && openingStyle(info.opening, info.exterior) === "up_and_over") {
      // up-and-over door (#24): one leaf on side arms a third of its height up; opening, the bottom swings out and up
      // while the top runs into the garage, and open it lies under the head with a third outside as a canopy
      const closed = Math.min(1, Math.max(0, st.cover ?? 1));
      const plane = info.faceRoom - 0.03;
      const H = T - S;
      const k = H / 3;
      const a = (1 - closed) * (Math.PI / 2);
      const py = S + k + (T - 0.03 - S - k) * (1 - closed);
      // leaf coordinates: x along the opening, n across the leaf, u along the leaf from the pivot (up when shut)
      const leafTf: Tf = (x, n, u) => tf(x, plane + u * Math.sin(a) + n * Math.cos(a), py + u * Math.cos(a) - n * Math.sin(a));
      // the wall's cut height in leaf coordinates: the part above it folds away with the wall
      const cutU = Math.cos(a) > 0.01 ? (cut - py) / Math.cos(a) : py > cut ? -Infinity : Infinity;
      // of wood it is one leaf of boards from top to bottom
      if (garage?.wood) boards(frames, leafTf, 0.02, W - 0.02, 0, -k, H - k, garage, cutU, bucket);
      else if (garage) sections(frames, leafTf, 0.02, W - 0.02, 0, -k, H - k, garage, cutU, bucket);
      else panel(blinds, leafTf, 0.02, W - 0.02, 0, -k, H - k, new Color(0xd4e0ff), cutU, bucket, 0.5);
    } else if (info.opening.type === "garage" && openingStyle(info.opening, info.exterior) === "roller") {
      rollerDoor(info, tf, st, cut, bucket, frames, blinds, paint, garage);
    } else if (info.opening.type === "garage") {
      // sectional door: the closed part hangs in the opening, the open part lies under the ceiling
      const closed = Math.min(1, Math.max(0, st.cover ?? 1));
      const panelC = new Color(0xd4e0ff);
      const plane = info.faceRoom - 0.03;
      const bottom = T * (1 - closed);
      if (closed > 0.01 && garage) sections(frames, tf, 0.02, W - 0.02, plane, bottom, T, garage, cut, bucket);
      else if (closed > 0.01) panel(blinds, tf, 0.02, W - 0.02, plane, bottom, T, panelC, cut, bucket, 0.5);
      const up = (1 - closed) * T;
      // under the ceiling its outside looks down
      if (up > 0.01 && garage) for (let n = 0; n < up; n += SECTION) splitBox(frames, tf, 0.02, W - 0.02, plane + n, plane + Math.min(up, n + SECTION - SECTION_JOINT), T + 0.015, T + 0.045, garage.out.side, garage.room.top, -Infinity, bucket);
      else if (up > 0.01) flatPanel(blinds, tf, 0.02, W - 0.02, plane, plane + up, T + 0.03, panelC, bucket, 0.5);
    } else if (pen && openingStyle(info.opening, info.exterior) === "glass_wall") {
      shapedGlassWall(info, pen, mid, 0.04, 0.025);
      boardsOf(info, infos, frames, tf, mid, 0.025, frameTop, cut, bucket);
    } else if (openingStyle(info.opening, info.exterior) === "glass_wall") {
      // an indoor glass wall: a slim frame, mullions about every 0.9 m, glass from the floor up, no sashes
      const fw = 0.04;
      const fd = 0.025;
      splitBox(frames, tf, 0, fw, mid - fd, mid + fd, S, T, frameC, headC, cut, bucket);
      splitBox(frames, tf, W - fw, W, mid - fd, mid + fd, S, T, frameC, headC, cut, bucket);
      splitBox(frames, tf, fw, W - fw, mid - fd, mid + fd, S, S + 0.03, frameC, headC, cut, bucket);
      splitBox(frames, tf, fw, W - fw, mid - fd, mid + fd, T - fw, T, frameC, headC, cut, bucket);
      boardsOf(info, infos, frames, tf, mid, fd, frameTop, cut, bucket);
      const n = Math.max(1, Math.round((W - 2 * fw) / 0.9));
      const pane = (W - 2 * fw) / n;
      for (let k = 1; k < n; k++) {
        const x = fw + k * pane;
        splitBox(frames, tf, x - 0.02, x + 0.02, mid - fd, mid + fd, S + 0.03, T - fw, frameC, headC, cut, bucket);
      }
      for (let k = 0; k < n; k++) {
        const x0 = fw + k * pane + (k ? 0.02 : 0);
        const x1 = fw + (k + 1) * pane - (k < n - 1 ? 0.02 : 0);
        panel(glass, tf, x0, x1, mid, S + 0.03, T - fw, OP.GLASS, cut, bucket);
      }
    } else if (pen) {
      // one sash, hinged or tilting like any other, in a frame that follows the head
      const ajar = st.open > 0.02 || st.tilt > 0.02;
      const alert = markClosed ? !!st.sensed && !ajar : ajar && !st.rest;
      const fd = 0.035;
      shapedWindow(
        info,
        pen,
        {
          open: st.open,
          tilt: st.tilt,
          out: info.opening.swing === "out",
          side: alert ? shade(OPEN_WARM, 0.75) : (paint?.sash ?? new Color(OP.SASH)),
          top: alert ? shade(OPEN_WARM, 0.95) : headC,
          glass: alert ? shade(OPEN_WARM, 0.16) : OP.GLASS,
          bars: openingStyle(info.opening, info.exterior) === "bars" ? panesOf(info.opening, 2) : null,
          edge: st.unlocked ? [shade(UNLOCKED, 0.85), shade(UNLOCKED, 1)] : null,
          openAngle: OPEN_ANGLE,
          tiltAngle: tiltsOnly(info.opening) ? HOPPER_ANGLE : TILT_ANGLE,
        },
        mid,
        0.06,
        fd,
      );
      boardsOf(info, infos, frames, tf, mid, fd, frameTop, cut, bucket);
    } else {
      const fw = 0.06;
      const fd = 0.035;
      // fixed frame in the middle of the wall
      splitBox(frames, tf, 0, fw, mid - fd, mid + fd, S, T, frameC, headC, cut, bucket);
      splitBox(frames, tf, W - fw, W, mid - fd, mid + fd, S, T, frameC, headC, cut, bucket);
      splitBox(frames, tf, fw, W - fw, mid - fd, mid + fd, S, S + (S > 0.05 ? fw : 0.03), frameC, headC, cut, bucket);
      splitBox(frames, tf, fw, W - fw, mid - fd, mid + fd, T - fw, T, frameC, headC, cut, bucket);
      // window board inside and sill outside (by the window's setting; none on a transom light, #655)
      boardsOf(info, infos, frames, tf, mid, fd, frameTop, cut, bucket);
      // sashes: each rotates into the room around its hinge, or tilts around its bottom edge; a
      // double window (or French door) has two sashes meeting in the middle, each tilting on its own
      const sw = 0.055;
      const sy0 = S + (S > 0.05 ? fw : 0.03);
      // fixed panes over the sashes, above a bar of the frame (#920)
      const transom = transomOf(info.opening);
      const sy1 = transom ? T - fw - transom.height - fw : T - fw;
      if (transom) {
        splitBox(frames, tf, fw, W - fw, mid - fd, mid + fd, sy1, sy1 + fw, frameC, headC, cut, bucket);
        panel(glass, tf, fw, W - fw, mid, sy1 + fw, T - fw, OP.GLASS, cut, bucket);
        paneBars(transom.panes, fw, W - fw, (x) => splitBox(frames, tf, x - 0.02, x + 0.02, mid - fd, mid + fd, sy1 + fw, T - fw, frameC, headC, cut, bucket));
      }
      const n0 = mid + fd;
      const n1 = mid + fd + 0.06;
      const two = info.opening.leaves === 2;
      const sashes: { atStart: boolean; x0: number; x1: number; open: number; tilt: number }[] = two
        ? [
            { atStart: info.hingeAtStart, x0: info.hingeAtStart ? fw : W / 2, x1: info.hingeAtStart ? W / 2 : W - fw, open: st.open, tilt: st.tilt },
            { atStart: !info.hingeAtStart, x0: info.hingeAtStart ? W / 2 : fw, x1: info.hingeAtStart ? W - fw : W / 2, open: st.open2 ?? 0, tilt: st.tilt2 ?? 0 },
          ]
        : [{ atStart: info.hingeAtStart, x0: fw, x1: W - fw, open: st.open, tilt: st.tilt }];
      for (const sash of sashes) {
        const ajar = sash.open > 0.02 || sash.tilt > 0.02;
        const alert = markClosed ? !!st.sensed && !ajar : ajar && !st.rest;
        const sashC = alert ? shade(OPEN_WARM, 0.75) : (paint?.sash ?? new Color(OP.SASH));
        const sashTop = alert ? shade(OPEN_WARM, 0.95) : headC;
        const sx0 = sash.x0;
        const sx1 = sash.x1;
        const sashW = sx1 - sx0;
        // a terrace door may open outwards (swing "out"); tilting stays inwards
        const theta = sash.open * OPEN_ANGLE * (info.opening.swing === "out" ? -1 : 1);
        const phi = sash.tilt * (tiltsOnly(info.opening) ? HOPPER_ANGLE : TILT_ANGLE);
        // sash coordinates: u from the hinge across the sash, n, y
        const sashTf: Tf = (u, n, y) => {
          const dy = y - sy0;
          let nn = n + dy * Math.sin(phi);
          const yy = sy0 + dy * Math.cos(phi);
          const along = u * Math.cos(theta) - (nn - n0) * Math.sin(theta);
          nn = n0 + (nn - n0) * Math.cos(theta) + u * Math.sin(theta);
          const x = sash.atStart ? sx0 + along : sx1 - along;
          return tf(x, nn, yy);
        };
        // open, tilted or shut, the sash is cut with the walls (#244); a tilted sash leans into the room, so the wall's
        // cut height lies a little higher along the sash
        const sashCut = sy0 + (cut - sy0) / Math.cos(phi);
        splitBox(frames, sashTf, 0, sw, n0, n1, sy0, sy1, sashC, sashTop, sashCut, bucket);
        splitBox(frames, sashTf, sashW - sw, sashW, n0, n1, sy0, sy1, sashC, sashTop, sashCut, bucket);
        splitBox(frames, sashTf, sw, sashW - sw, n0, n1, sy0, sy0 + sw, sashC, sashTop, sashCut, bucket);
        splitBox(frames, sashTf, sw, sashW - sw, n0, n1, sy1 - sw, sy1, sashC, sashTop, sashCut, bucket);
        // a window with glazing bars: as many panes as it says, on a solid lower part where it has one (#923)
        const barred = openingStyle(info.opening, info.exterior) === "bars";
        const foot = barred ? footOf(info.opening, S, sy0 + sw, sy1 - sw) : sy0 + sw;
        if (foot > sy0 + sw) {
          splitBox(frames, sashTf, sw, sashW - sw, n0 + 0.018, n1 - 0.018, sy0 + sw, foot - 0.05, sashC, sashTop, sashCut, bucket);
          splitBox(frames, sashTf, sw, sashW - sw, n0, n1, foot - 0.05, foot, sashC, sashTop, sashCut, bucket);
        }
        panel(glass, sashTf, sw, sashW - sw, (n0 + n1) / 2, foot, sy1 - sw, alert ? shade(OPEN_WARM, 0.16) : OP.GLASS, sashCut, bucket);
        // a terrace door with an unlocked smart lock: the main sash's free edge glows like a door leaf's (#682)
        if (st.unlocked && sash.atStart === info.hingeAtStart) splitBox(frames, sashTf, sashW - 0.022, sashW + 0.004, n0 - 0.006, n1 + 0.006, sy0 + 0.02, sy1 - 0.02, shade(UNLOCKED, 0.85), shade(UNLOCKED, 1), sashCut, bucket);
        if (barred) {
          const [cols, rows] = panesOf(info.opening, 2);
          const nm = (n0 + n1) / 2;
          paneBars(rows, foot, sy1 - sw, (y) => splitBox(frames, sashTf, sw, sashW - sw, nm - 0.012, nm + 0.012, y - 0.012, y + 0.012, sashC, sashTop, sashCut, bucket));
          paneBars(cols, sw, sashW - sw, (x) => splitBox(frames, sashTf, x - 0.012, x + 0.012, nm - 0.012, nm + 0.012, foot, sy1 - sw, sashC, sashTop, sashCut, bucket));
        }
      }
    }
    // a venetian blind shows its slats while they stand open (they turn with its tilt); shut it is one closed panel
    const slatsOpen = typeof st.slats === "number" && st.slats > SLATS_SHUT ? st.slats : null;
    if (st.cover !== null && info.blind) {
      // a blind from a pack hangs here in its stead
    } else if (st.cover !== null && pen) {
      const inside = blindInside(info.opening);
      const closed = Math.min(1, Math.max(0, st.cover));
      shapedBlind(info, pen, {
        closed,
        slats: slatsOpen,
        inside,
        box: new Color(OP.BLIND_BOX),
        strips: (n, y0, span) => slatStrips(blinds, tf, 0, W, n, y0, T, slatsOpen ?? 1, new Color(0xffffff), cut, bucket, inside ? -1 : 1, span),
      });
    } else if (st.cover !== null && blindInside(info.opening)) {
      // a roller shade inside the room: a slim cassette on the wall above the opening, the cloth runs down in front
      // of the reveal onto the window board, a bar along its lower edge; plain cloth, no slat stripes
      const face = info.faceRoom;
      splitBox(frames, tf, -0.04, W + 0.04, face, face + 0.07, T, T + 0.09, new Color(OP.BLIND_BOX), frameTop, cut, bucket);
      const closed = Math.min(1, Math.max(0, st.cover));
      if (closed > 0.01) {
        const bottom = T - closed * (T - S);
        if (slatsOpen !== null) slatStrips(blinds, tf, 0, W, face + 0.04, bottom, T, slatsOpen, new Color(0xffffff), cut, bucket, -1);
        else panel(blinds, tf, -0.02, W + 0.02, face + 0.03, bottom, T, new Color(0xffffff), cut, bucket);
        splitBox(frames, tf, -0.02, W + 0.02, face + 0.02, face + 0.045, bottom, bottom + 0.025, new Color(OP.BLIND_BOX), frameTop, cut, bucket);
      }
    } else if (st.cover !== null && info.opening.type !== "garage") {
      // blind on the outside: box above the opening, slats down to the closed fraction. A garage door's closed
      // fraction is the door itself (drawn above): it never gets a roller shutter in front of it (#1094)
      const out = -info.faceOut;
      const boxTop = T + 0.2;
      splitBox(frames, tf, -0.05, W + 0.05, out - 0.15, out, T, boxTop, new Color(OP.BLIND_BOX), frameTop, cut, bucket);
      const closed = Math.min(1, Math.max(0, st.cover));
      if (closed > 0.01) {
        const bottom = T - closed * (T - S);
        if (slatsOpen !== null) slatStrips(blinds, tf, 0, W, out - 0.07, bottom, T, slatsOpen, new Color(0xffffff), cut, bucket);
        else panel(blinds, tf, 0, W, out - 0.07, bottom, T, new Color(0xffffff), cut, bucket, 0.045);
      }
    }
    // without a blind that works: what hangs there as decoration (#920)
    const dressing = st.cover === null && !info.dressed ? dressingOf(info.opening) : null;
    if (dressing) windowDressing(frames, tf, (x0, x1, n0, n1, y0, y1, side, top) => splitBox(frames, tf, x0, x1, n0, n1, y0, y1, side, top, cut, bucket), info, dressing, hexColor(dressing.color)!, cut, bucket);
    frameTris.push({ id: info.opening.id, start: fStart, end: frames.count });
    glassTris.push({ id: info.opening.id, start: gStart, end: glass.count });
    blindTris.push({ id: info.opening.id, start: bStart, end: blinds.count });
  }
  return { frames: withHomes(frames.geometry(), frameTris, infos), glass: withHomes(glass.geometry(), glassTris, infos), blinds: withHomes(blinds.geometry(), blindTris, infos), frameTris, glassTris, blindTris };
}
