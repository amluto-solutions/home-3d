// Procedural low-poly furniture in the neon look. Every model is built from boxes and cylinders in
// local coordinates (x across, z depth with the front at +z, y up) scaled to the item's size, then
// rotated and moved into place. Solids go into the floor's wall buffer, main outlines into its line
// buffer and a soft contact shadow into the shadow layer, so furniture adds no draw calls.

import { Color } from "three";
import type { Furniture, Vec2 } from "../model.ts";
import { builtinBase, gangsOf, STAIR_TYPES, stairPlan, stairsULayout, STAIR_WINDERS, POOL_VALVE_Y } from "../model.ts";
import { frameWindow, heatFront, isDockedRobot, isPackType, isPictureFrame, mountBase, packItem, packMotion, packMovingPart, packRobotCentre, packRobotPart, packScreen, type PackItem, type PackMotion, type PackPart } from "../packs.ts";
import { fitParts } from "../pack-scale.ts";
import { partFaces } from "../shared-faces.ts";
import { adventCandles } from "../advent.ts";
import { digitParts } from "../clock-hands.ts";
import { isLivePart, liveKey, partBind, pathTrack, type PartBind, type PathTrack } from "../live-parts.ts";
import { rackLayout, rackMarks, readRackFrame, type RackLayout } from "../rack-frame.ts";
import { rackContents, rackLedSpot } from "../rack.ts";
import { COLOUR_ROLES, drawnColours, roleColour, type ColourRole, type RoleColours, shadePart } from "../colour-roles.ts";
import { isRealRole, REAL_ROLES, ROLE_NATURAL, ROLE_NEON, SCREEN_OFF } from "../look-surface.ts";
import { CHOSEN_MARK, hexColor, naturalPalette, ownColouring, palette, paletteKey, trueColouring, WALL_TINT } from "./palette.ts";
import { materialId, roleMaterial, type RoleMaterials } from "../role-materials.ts";
import { itemKind } from "../item-kind.ts";
import { binColors, binShape, householdCountry, mailboxShape, type BinShape, type MailboxShape } from "../household.ts";
import type { Floor } from "../model.ts";
import { ALWAYS, DEG, EDGE_TOP, GeoBuffer, LineBuffer, pushLoft, pushLyingCyl, pushPrism, pushRings, pushSlab, SCREEN_GLASS, shade, shadedTri, type Ring } from "./geo.ts";
import { latheRings, roundedBoxRings, sphereRings } from "./rings.ts";
import { shellTriangles, type ShellDetail, type V3 } from "./shell.ts";

/** The theme's colour per role (and a lighter top for some); the looks map them in the shaders (look-surface.ts); the homely styles build with natural ones (#436). */
const THEME = palette(ROLE_NEON, ROLE_NATURAL);

type Palette = Record<keyof typeof THEME, number>;

/** The palette the models draw with: the theme's, or the one of the item being drawn with its own role colours (#12). */
let C: Palette = THEME;

/** The role colours of the item being drawn (its own over its pack item's, #478): what it follows and what it overrides. */
let OWN: RoleColours | null = null;

/**
 * The colours of a built-in item's own roles while it is drawn in Realistic, a natural style or Day (#602, #877): the Builder marks
 * what it draws all in them, so the shader shows them as they are (pack items are marked part by part in packModel).
 */
let OWN_MARK: Set<number> | null = null;
/** The item drawn now keeps the colours chosen for it in every look: a stair (#927). */
let KEEPS = false;

/**
 * The smallest width or depth a model is drawn at. It used to be 5 cm, so a socket (1.4 cm deep), a switch (1.2 cm)
 * or a sensor made thinner by hand stood far out of the wall, while the plan and the selection showed them thin
 * (#1236). Only a size of zero needs catching, the same floor the height has.
 */
export const MIN_SIZE = 0.005;

const EDGE_FURN = shade(0x5b7cff, 0.3);
const EDGE_FAINT = shade(0x5b7cff, 0.17);
const EDGE_GLOW = shade(0x37e0ff, 0.45);

type Tf = (x: number, z: number) => Vec2;

class Builder {
  private readonly buf: GeoBuffer;
  private readonly lines: LineBuffer;
  private readonly tf: Tf;
  /** The transform mirrors (negative determinant): parts not wound by ccw() come out inside out. */
  readonly mirrored: boolean;

  /** The vertex colours drawn so far (a part's own range is lifted for the light looks). */
  get colors(): number[] {
    return this.buf.c;
  }

  constructor(buf: GeoBuffer, lines: LineBuffer, tf: Tf) {
    this.buf = buf;
    this.lines = lines;
    this.tf = tf;
    this.mirrored = tfMirrors(tf);
  }

  /** The glass drawn from the colour index `from` on is a screen's (geo.ts SCREEN_GLASS). */
  screenFrom(from: number): void {
    const m = this.buf.m;
    if (m) for (let i = from / 3; i < m.length; i++) if (m[i] === materialId("glass")) m[i] = SCREEN_GLASS;
  }

  /** The same buffers with the local coordinates turned by `deg` around (cx, cz): turned parts of pack items. */
  rotated(cx: number, cz: number, deg: number, kx = 1, kz = 1): Builder {
    const a = deg * DEG;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const tf = this.tf;
    // `kx`, `kz`: what a metre here was in the item's own size. The part turns there and is stretched with the item
    // afterwards, so a stair's turned winder treads stay inside a footprint of another shape (NeonPlan 3D #1462)
    return new Builder(this.buf, this.lines, (x, z) => {
      const dx = (x - cx) * kx;
      const dz = (z - cz) * kz;
      return tf(cx + (dx * c - dz * s) / kx, cz + (dx * s + dz * c) / kz);
    });
  }

  /** The same buffers with the local coordinates moved by (dx, dz): an item drawn inside another (a rack's gear). */
  moved(dx: number, dz: number): Builder {
    const tf = this.tf;
    return new Builder(this.buf, this.lines, (x, z) => tf(x + dx, z + dz));
  }

  /** Draws with `draw`; all in a built-in item's own colours (OWN_MARK), what it drew gets their mark (#602). */
  private own(side: number, top: number, draw: () => void): void {
    const c0 = this.buf.c.length;
    draw();
    if (OWN_MARK?.has(side) && OWN_MARK.has(top)) markOwn(this.buf.c, c0);
  }

  /** Axis-aligned box in local coordinates; `edges` draws its outline. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, side: number, top = side, edges: Color | null = null): void {
    if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4 || y1 - y0 < 1e-4) return;
    const poly = [this.tf(x0, z0), this.tf(x0, z1), this.tf(x1, z1), this.tf(x1, z0)];
    this.own(side, top, () => pushPrism(this.buf, ccw(poly), y0, y1, side, top, { aoFrom: 0, bottom: y0 + this.buf.lift > 0.05 }));
    if (edges) this.outline(poly, y0, y1, edges);
  }

  /** An upright prism over a polygon in local coordinates (winder steps, wedges); `edges` draws its top outline. */
  prism(pts: [number, number][], y0: number, y1: number, side: number, top = side, edges: Color | null = null): void {
    if (pts.length < 3 || y1 - y0 < 1e-4) return;
    const poly = pts.map(([x, z]) => this.tf(x, z));
    this.own(side, top, () => pushPrism(this.buf, ccw(poly), y0, y1, side, top, { aoFrom: 0, bottom: y0 + this.buf.lift > 0.05 }));
    if (edges) for (let i = 0; i < poly.length; i++) this.line(poly[i], poly[(i + 1) % poly.length], y1, y1, edges);
  }

  /** A box whose top face is the rectangle `t` (sloped sides): hoods, windscreens, tapered shades. */
  loft(b: [number, number, number, number], t: [number, number, number, number], y0: number, y1: number, side: number, top = side, edges: Color | null = null): void {
    if (y1 - y0 < 1e-4) return;
    const lo: Vec2[] = [this.tf(b[0], b[2]), this.tf(b[0], b[3]), this.tf(b[1], b[3]), this.tf(b[1], b[2])];
    const hi: Vec2[] = [this.tf(t[0], t[2]), this.tf(t[0], t[3]), this.tf(t[1], t[3]), this.tf(t[1], t[2])];
    if (lo !== ccw(lo)) {
      lo.reverse();
      hi.reverse();
    }
    this.own(side, top, () => pushLoft(this.buf, lo, hi, y0, y1, side, top));
    if (edges) {
      for (let i = 0; i < 4; i++) {
        this.line(hi[i], hi[(i + 1) % 4], y1, y1, edges);
        this.line(lo[i], hi[i], y0, y1, edges);
      }
    }
  }

  /** A prism from one face (local x, y, z points) pushed along `dir`; `edges` outlines it (no bottom outline when pushed up). */
  slab(face: [number, number, number][], dir: [number, number, number], side: number, top = side, edges: Color | null = null): void {
    const o = this.tf(0, 0);
    const e = this.tf(dir[0], dir[2]);
    const d: [number, number, number] = [e[0] - o[0], dir[1], e[1] - o[1]];
    const f = face.map(([x, y, z]): [number, number, number] => {
      const p = this.tf(x, z);
      return [p[0], y, p[1]];
    });
    this.own(side, top, () => pushSlab(this.buf, f, d, side, top));
    if (!edges) return;
    const up = Math.abs(d[0]) + Math.abs(d[2]) < 1e-6;
    const far = (a: number[]) => [a[0] + d[0], a[1] + d[1], a[2] + d[2]];
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length];
      if (!up) this.lines.seg(a, b, edges, ALWAYS);
      this.lines.seg(far(a), far(b), edges, ALWAYS);
      this.lines.seg(a, far(a), edges, ALWAYS);
    });
  }

  /** Box with bevelled top and bottom edges (cushions, mattresses, arm rests). */
  pad(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, side: number, top = side, r = 0.03, edges: Color | null = null): void {
    r = Math.min(r, (x1 - x0) / 2 - 0.005, (z1 - z0) / 2 - 0.005, (y1 - y0) / 2);
    if (r < 0.008) return this.box(x0, x1, y0, y1, z0, z1, side, top, edges);
    this.loft([x0 + r, x1 - r, z0 + r, z1 - r], [x0, x1, z0, z1], y0, y0 + r, side);
    if (y1 - y0 - 2 * r > 0.005) this.box(x0, x1, y0 + r, y1 - r, z0, z1, side, side, edges);
    this.loft([x0, x1, z0, z1], [x0 + r, x1 - r, z0 + r, z1 - r], y1 - r, y1, side, top);
  }

  /** A cylinder lying along x or z (wheels, rollers); `edges` draws both rims. */
  lyingCyl(axis: "x" | "z", cx: number, cz: number, y0: number, y1: number, len: number, dia: number, side: number, cap = side, n = 12, edges: Color | null = null): void {
    const r = Math.min(dia, y1 - y0) / 2;
    if (r < 1e-4 || len < 1e-4) return;
    const cy = (y0 + y1) / 2;
    const along = axis === "x" ? cx : cz;
    const across = axis === "x" ? cz : cx;
    const at = (a: number, c: number): Vec2 => (axis === "x" ? this.tf(a, c) : this.tf(c, a));
    // the faces are turned outwards in world space already (also when the builder mirrors)
    this.own(side, cap, () => pushLyingCyl(this.buf, at, along - len / 2, along + len / 2, across, cy, r, side, cap, n));
    if (edges) {
      for (const a of [along - len / 2, along + len / 2]) {
        for (let i = 0; i < n; i++) {
          const t0 = (i / n) * Math.PI * 2;
          const t1 = ((i + 1) / n) * Math.PI * 2;
          this.line(at(a, across + Math.sin(t0) * r), at(a, across + Math.sin(t1) * r), cy + Math.cos(t0) * r, cy + Math.cos(t1) * r, edges);
        }
      }
    }
  }

  /** A closed solid from rings in local coordinates (spheres, lathes, rounded boxes); `edges` outlines its widest ring. */
  rings(rings: Ring[], side: number, top = side, edges: Color | null = null): void {
    // a mirroring transform turns the rings clockwise: they run the other way round to face outwards again
    const world = rings.map((r) => {
      const pts = r.pts.map(([x, z]) => this.tf(x, z));
      return { pts: this.mirrored ? pts.reverse() : pts, y: r.y };
    });
    this.own(side, top, () => pushRings(this.buf, world, side, top));
    if (edges) {
      const reach = (r: Ring) => Math.max(...r.pts.map(([x, z]) => Math.hypot(x - r.pts[0][0], z - r.pts[0][1])));
      const widest = world.reduce((m, r) => (reach(r) > reach(m) + 1e-9 ? r : m), world[0]);
      for (let i = 0; i < widest.pts.length; i++) this.line(widest.pts[i], widest.pts[(i + 1) % widest.pts.length], widest.y, widest.y, edges);
    }
  }

  /**
   * Triangles in local coordinates, each facing outwards (a curved shell, #252), shaded like the round shapes;
   * `edges` outlines the silhouette's top line.
   */
  mesh(tris: [V3, V3, V3][], side: number, top = side, edges: Color | null = null): void {
    const tri = shadedTri(this.buf, side, top);
    const at = (q: V3): V3 => {
      const [x, z] = this.tf(q[0], q[2]);
      return [x, q[1], z];
    };
    // a mirroring transform turns every face inside out: the last two corners swap back
    this.own(side, top, () => {
      for (const [a, b, c] of tris) (this.mirrored ? tri(at(a), at(c), at(b)) : tri(at(a), at(b), at(c)));
    });
    if (edges) {
      const tops = new Map<number, V3>();
      for (const t of tris) for (const q of t) if ((tops.get(q[2])?.[1] ?? -Infinity) < q[1]) tops.set(q[2], q);
      const line = [...tops.values()].sort((a, b) => a[2] - b[2]);
      for (let i = 0; i + 1 < line.length; i++) this.seg(line[i][0], line[i][1], line[i][2], line[i + 1][0], line[i + 1][1], line[i + 1][2], edges);
    }
  }

  /** A square bar `t` thick from one local point to another (a handrail, a pipe's arm, a sleeve). */
  bar(p: V3, q: V3, t: number, side: number, top = side): void {
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...d), run = Math.hypot(d[0], d[2]);
    if (len < 1e-4) return;
    // across it: level, and square to both
    const u: V3 = run < 1e-6 ? [t / 2, 0, 0] : [((-d[2] / run) * t) / 2, 0, ((d[0] / run) * t) / 2];
    const v: V3 = [(d[1] * u[2] - d[2] * u[1]) / len, (d[2] * u[0] - d[0] * u[2]) / len, (d[0] * u[1] - d[1] * u[0]) / len];
    const at = (i: number, j: number): V3 => [p[0] + i * u[0] + j * v[0], p[1] + i * u[1] + j * v[1], p[2] + i * u[2] + j * v[2]];
    this.slab([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], d, side, top);
  }

  /** Vertical cylinder with `n` sides. */
  cyl(cx: number, cz: number, r: number, y0: number, y1: number, side: number, top = side, n = 10, edges: Color | null = null): void {
    const poly: Vec2[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      poly.push(this.tf(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
    }
    this.own(side, top, () => pushPrism(this.buf, ccw(poly), y0, y1, side, top, { aoFrom: 0, bottom: y0 + this.buf.lift > 0.05 }));
    if (edges) for (let i = 0; i < n; i++) this.line(poly[i], poly[(i + 1) % n], y1, y1, edges);
  }

  /** Line between two local points at heights ya and yb. */
  seg(xa: number, ya: number, za: number, xb: number, yb: number, zb: number, color: Color = EDGE_FURN): void {
    this.line(this.tf(xa, za), this.tf(xb, zb), ya, yb, color);
  }

  private line(a: Vec2, b: Vec2, ya: number, yb: number, color: Color): void {
    this.lines.seg([a[0], ya, a[1]], [b[0], yb, b[1]], color, ALWAYS);
  }

  private outline(poly: Vec2[], y0: number, y1: number, color: Color): void {
    for (let i = 0; i < 4; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % 4];
      this.line(a, b, y1, y1, color);
      this.line(a, a, y0, y1, color);
    }
  }
}

/** Whether a plan transform mirrors (its determinant is negative). */
function tfMirrors(tf: Tf): boolean {
  const o = tf(0, 0);
  const ex = tf(1, 0);
  const ez = tf(0, 1);
  return (ex[0] - o[0]) * (ez[1] - o[1]) - (ex[1] - o[1]) * (ez[0] - o[0]) < 0;
}

function ccw(poly: Vec2[]): Vec2[] {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a >= 0 ? poly : [...poly].reverse();
}

/** Four legs inside a w × d footprint. */
function legs(b: Builder, w: number, d: number, h: number, t: number, inset: number, color = C.metal, taper = false): void {
  const x = w / 2 - inset - t;
  const z = d / 2 - inset - t;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * x;
      const cz = sz * z;
      if (taper) b.loft([cx - t * 0.3, cx + t * 0.3, cz - t * 0.3, cz + t * 0.3], [cx - t / 2, cx + t / 2, cz - t / 2, cz + t / 2], 0, h, color);
      else b.box(cx - t / 2, cx + t / 2, 0, h, cz - t / 2, cz + t / 2, color);
    }
  }
}

/** Door or drawer fronts: division lines on the front face (+z) and small glowing handles. */
function fronts(b: Builder, x0: number, x1: number, y0: number, y1: number, z: number, count: number, handleY: number | null = null, horizontal = false): void {
  const w = (x1 - x0) / count;
  for (let i = 1; i < count; i++) {
    const x = x0 + w * i;
    b.seg(x, y0, z, x, y1, z, EDGE_FAINT);
  }
  for (let i = 0; i < count; i++) {
    const cx = x0 + w * (i + 0.5);
    const hy = handleY ?? y1 - 0.08;
    if (horizontal) b.seg(cx - Math.min(0.1, w / 4), hy, z + 0.012, cx + Math.min(0.1, w / 4), hy, z + 0.012, EDGE_GLOW);
    else {
      const hx = count > 1 ? cx + (i % 2 ? -w / 2 + 0.06 : w / 2 - 0.06) : cx + w / 2 - 0.06;
      b.seg(hx, hy - 0.08, z + 0.012, hx, hy + 0.08, z + 0.012, EDGE_GLOW);
    }
  }
}

function sofa(b: Builder, w: number, d: number, h: number, seats: number): void {
  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2;
  const z1 = d / 2;
  const arm = Math.min(0.2, w * 0.12);
  const seatH = h * 0.5;
  const back = Math.min(0.24, d * 0.28);
  legs(b, w, d, 0.07, 0.05, 0.05, C.wood, true);
  b.pad(x0, x1, 0.07, seatH - 0.08, z0 + 0.02, z1, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  // the back leans a little: its top is thinner than its base
  b.loft([x0, x1, z0, z0 + back], [x0 + 0.01, x1 - 0.01, z0, z0 + back * 0.5], seatH - 0.08, h, C.fabric, C.fabricTop, EDGE_FURN);
  b.pad(x0, x0 + arm, seatH - 0.08, h * 0.72, z0 + 0.02, z1 - 0.02, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  b.pad(x1 - arm, x1, seatH - 0.08, h * 0.72, z0 + 0.02, z1 - 0.02, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  // seat cushions with a small gap, and back cushions leaning against the back
  const inner = x1 - arm - (x0 + arm);
  const cw = inner / seats;
  for (let i = 0; i < seats; i++) {
    const cx0 = x0 + arm + cw * i + 0.02;
    const cx1 = cx0 + cw - 0.04;
    b.pad(cx0, cx1, seatH - 0.08, seatH + 0.05, z0 + back + 0.02, z1 - 0.06, C.cushion, C.cushion, 0.04);
    b.loft([cx0 + 0.01, cx1 - 0.01, z0 + back * 0.55, z0 + back + 0.14], [cx0 + 0.03, cx1 - 0.03, z0 + back * 0.4, z0 + back * 0.4 + 0.06], seatH + 0.03, h * 0.93, C.cushion);
  }
}

/**
 * Corner sofa in the straight sofa's style: a back along the rear and along the left side (-x), for a
 * U-sofa along the right side too. The open ends at the front carry the arms; the L's other arm sits at
 * the right end of the rear section. Mirroring puts the L's side section on the right.
 */
function cornerSofa(b: Builder, w: number, d: number, h: number, u: boolean): void {
  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2;
  const z1 = d / 2;
  // seat depth of every section (incl. its back), like the straight sofa's 0.9 m
  const dep = Math.max(0.3, Math.min(0.95, d * 0.5, w * (u ? 0.34 : 0.45)));
  const back = Math.min(0.24, dep * 0.28);
  const arm = Math.min(0.2, dep * 0.24);
  const seatH = h * 0.5;
  const armH = h * 0.72;
  const sides = u ? [-1, 1] : [-1];
  // tapered legs under the corners of the outline
  const leg = (x: number, z: number) => b.loft([x - 0.015, x + 0.015, z - 0.015, z + 0.015], [x - 0.025, x + 0.025, z - 0.025, z + 0.025], 0, 0.07, C.wood);
  leg(x0 + 0.06, z0 + 0.06);
  leg(x1 - 0.06, z0 + 0.06);
  if (!u) leg(x1 - 0.06, z0 + dep - 0.06);
  for (const sx of sides) {
    leg(sx * (w / 2 - 0.06), z1 - 0.06);
    leg(sx * (w / 2 - dep + 0.06), z1 - 0.06);
  }
  // frames: the rear section across the whole width, the side sections in front of it
  b.pad(x0, x1, 0.07, seatH - 0.08, z0 + 0.02, z0 + dep, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  for (const sx of sides) {
    const [a0, a1] = sx < 0 ? [x0 + 0.02, x0 + dep] : [x1 - dep, x1 - 0.02];
    b.pad(a0, a1, 0.07, seatH - 0.08, z0 + dep - 0.02, z1, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  }
  // backs lean a little: their tops are thinner than their bases
  b.loft([x0, x1, z0, z0 + back], [x0 + 0.01, x1 - 0.01, z0, z0 + back * 0.5], seatH - 0.08, h, C.fabric, C.fabricTop, EDGE_FURN);
  for (const sx of sides) {
    if (sx < 0) b.loft([x0, x0 + back, z0 + back, z1], [x0, x0 + back * 0.5, z0 + back, z1 - 0.01], seatH - 0.08, h, C.fabric, C.fabricTop, EDGE_FURN);
    else b.loft([x1 - back, x1, z0 + back, z1], [x1 - back * 0.5, x1, z0 + back, z1 - 0.01], seatH - 0.08, h, C.fabric, C.fabricTop, EDGE_FURN);
  }
  // arms: at the front end of each side section, and (L) at the right end of the rear section
  for (const sx of sides) {
    const [a0, a1] = sx < 0 ? [x0 + back, x0 + dep] : [x1 - dep, x1 - back];
    b.pad(a0, a1, seatH - 0.08, armH, z1 - arm, z1, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  }
  if (!u) b.pad(x1 - arm, x1, seatH - 0.08, armH, z0 + 0.02, z0 + dep - 0.02, C.fabric, C.fabricTop, 0.04, EDGE_FURN);
  // seat and back cushions along x (rear section, the corners included) ...
  const ra = x0 + back;
  const rb = u ? x1 - back : x1 - arm;
  const nx = Math.max(1, Math.round((rb - ra) / 0.62));
  const cw = (rb - ra) / nx;
  for (let i = 0; i < nx; i++) {
    const cx0 = ra + cw * i + 0.02;
    const cx1 = cx0 + cw - 0.04;
    b.pad(cx0, cx1, seatH - 0.08, seatH + 0.05, z0 + back + 0.02, z0 + dep - 0.04, C.cushion, C.cushion, 0.04);
    b.loft([cx0 + 0.01, cx1 - 0.01, z0 + back * 0.55, z0 + back + 0.14], [cx0 + 0.03, cx1 - 0.03, z0 + back * 0.4, z0 + back * 0.4 + 0.06], seatH + 0.03, h * 0.93, C.cushion);
  }
  // ... and along z (side sections, in front of the rear one)
  const za = z0 + dep;
  const zb = z1 - arm;
  if (zb - za < 0.2) return;
  const nz = Math.max(1, Math.round((zb - za) / 0.62));
  const cd = (zb - za) / nz;
  for (const sx of sides) {
    for (let i = 0; i < nz; i++) {
      const cz0 = za + cd * i + 0.02;
      const cz1 = cz0 + cd - 0.04;
      if (sx < 0) {
        b.pad(x0 + back + 0.02, x0 + dep - 0.04, seatH - 0.08, seatH + 0.05, cz0, cz1, C.cushion, C.cushion, 0.04);
        b.loft([x0 + back * 0.55, x0 + back + 0.14, cz0 + 0.01, cz1 - 0.01], [x0 + back * 0.4, x0 + back * 0.4 + 0.06, cz0 + 0.03, cz1 - 0.03], seatH + 0.03, h * 0.93, C.cushion);
      } else {
        b.pad(x1 - dep + 0.04, x1 - back - 0.02, seatH - 0.08, seatH + 0.05, cz0, cz1, C.cushion, C.cushion, 0.04);
        b.loft([x1 - back - 0.14, x1 - back * 0.55, cz0 + 0.01, cz1 - 0.01], [x1 - back * 0.4 - 0.06, x1 - back * 0.4, cz0 + 0.03, cz1 - 0.03], seatH + 0.03, h * 0.93, C.cushion);
      }
    }
  }
}

function bed(b: Builder, w: number, d: number, h: number): void {
  const z0 = -d / 2;
  const z1 = d / 2;
  const x0 = -w / 2;
  const x1 = w / 2;
  const frame = Math.min(0.32, h * 0.36);
  legs(b, w, d, 0.08, 0.06, 0.03, C.wood, true);
  b.box(x0, x1, 0.08, frame, z0 + 0.06, z1, C.wood, C.woodTop, EDGE_FURN);
  b.pad(x0 + 0.03, x1 - 0.03, frame, frame + 0.2, z0 + 0.08, z1 - 0.03, C.white, C.whiteTop, 0.03);
  b.box(x0, x1, 0.08, h - 0.05, z0, z0 + 0.07, C.wood, C.woodTop, EDGE_FURN);
  b.box(x0, x1, h - 0.05, h, z0, z0 + 0.09, C.wood, C.woodTop, EDGE_FAINT);
  // duvet over the lower two thirds with a folded-back edge, puffy pillows at the head
  const top = frame + 0.2;
  const fold = z0 + (d - 0.1) * 0.36;
  b.pad(x0 + 0.01, x1 - 0.01, top - 0.1, top + 0.05, fold, z1 - 0.01, C.cushion, C.fabricTop, 0.025, EDGE_FAINT);
  b.lyingCyl("x", 0, fold + 0.05, top - 0.02, top + 0.09, w - 0.02, 0.1, C.cushion, C.fabricTop, 8);
  const pillows = w > 1.2 ? 2 : 1;
  const pw = (w - 0.2) / pillows;
  for (let i = 0; i < pillows; i++) {
    const px = x0 + 0.1 + pw * i;
    const pz = z0 + 0.12;
    const pd = Math.min(0.42, d * 0.2);
    const k = 0.1;
    b.loft([px + 0.03 + k, px + pw - 0.03 - k, pz + k * 0.5, pz + pd - k * 0.5], [px + 0.03, px + pw - 0.03, pz, pz + pd], top, top + 0.06, C.whiteTop);
    b.loft([px + 0.03, px + pw - 0.03, pz, pz + pd], [px + 0.03 + k, px + pw - 0.03 - k, pz + k * 0.5, pz + pd - k * 0.5], top + 0.06, top + 0.12, C.whiteTop, C.whiteTop, EDGE_FAINT);
  }
}

function chair(b: Builder, w: number, d: number, h: number): void {
  const seat = Math.min(0.46, h * 0.52);
  legs(b, w, d, seat - 0.04, 0.035, 0.02, C.wood, true);
  b.box(-w / 2, w / 2, seat - 0.04, seat, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  b.pad(-w / 2 + 0.02, w / 2 - 0.02, seat, seat + 0.04, -d / 2 + 0.05, d / 2 - 0.03, C.cushion, C.cushion, 0.015);
  b.loft([-w / 2, w / 2, -d / 2 + 0.02, -d / 2 + 0.07], [-w / 2 + 0.02, w / 2 - 0.02, -d / 2, -d / 2 + 0.03], seat, h, C.wood, C.woodTop, EDGE_FURN);
}

function table(b: Builder, w: number, d: number, h: number): void {
  legs(b, w, d, h - 0.04, 0.06, 0.05, C.wood, true);
  b.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, C.wood, C.woodTop, EDGE_GLOW);
  b.box(-w / 2 + 0.08, w / 2 - 0.08, h - 0.1, h - 0.04, -d / 2 + 0.08, d / 2 - 0.08, C.body);
}

function desk(b: Builder, w: number, d: number, h: number): void {
  const x0 = -w / 2;
  const x1 = w / 2;
  b.box(x0, x1, h - 0.035, h, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  b.box(x0, x0 + 0.03, 0, h - 0.035, -d / 2 + 0.03, d / 2 - 0.03, C.metal);
  const dw = Math.min(0.42, w * 0.32);
  b.box(x1 - dw, x1, 0, h - 0.035, -d / 2 + 0.03, d / 2 - 0.02, C.body, C.bodyTop, EDGE_FURN);
  const zf = d / 2 - 0.02;
  for (const y of [h * 0.35, h * 0.66]) b.seg(x1 - dw, y, zf, x1, y, zf, EDGE_FAINT);
  for (const y of [h * 0.2, h * 0.5, h * 0.82]) b.seg(x1 - dw / 2 - 0.07, y, zf + 0.012, x1 - dw / 2 + 0.07, y, zf + 0.012, EDGE_GLOW);
  // screen
  b.box(-0.3, 0.3, h + 0.08, h + 0.42, -d / 2 + 0.08, -d / 2 + 0.11, screenDark(), screenDark(), EDGE_GLOW);
  b.box(-0.03, 0.03, h, h + 0.1, -d / 2 + 0.09, -d / 2 + 0.13, C.metal);
}

function cabinet(b: Builder, w: number, d: number, h: number, doors: number, handleY: number | null = null, horizontal = false): void {
  b.box(-w / 2, w / 2, 0.02, h, -d / 2, d / 2 - 0.02, C.body, C.bodyTop, EDGE_FURN);
  b.box(-w / 2 + 0.02, w / 2 - 0.02, 0, 0.08, -d / 2 + 0.02, d / 2 - 0.06, C.dark);
  fronts(b, -w / 2, w / 2, 0.08, h, d / 2 - 0.02, doors, handleY, horizontal);
}

function shelf(b: Builder, w: number, d: number, h: number): void {
  const t = 0.025;
  b.box(-w / 2, -w / 2 + t, 0, h, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  b.box(w / 2 - t, w / 2, 0, h, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  b.box(-w / 2 + t, w / 2 - t, 0, h, -d / 2, -d / 2 + 0.015, C.body);
  const n = Math.max(2, Math.round(h / 0.38));
  for (let i = 0; i <= n; i++) {
    const y = Math.min(h - t, (h / n) * i);
    b.box(-w / 2 + t, w / 2 - t, y, y + t, -d / 2 + 0.015, d / 2, C.wood, C.woodTop, EDGE_FAINT);
    // a few books on every shelf except the top
    if (i < n) {
      let x = -w / 2 + t + 0.04;
      let k = i * 3;
      while (x < w / 2 - t - 0.12) {
        const bw = 0.03 + ((k * 7) % 5) * 0.008;
        const bh = h / n - t - 0.08 - ((k * 5) % 4) * 0.025;
        if ((k * 11) % 7 !== 0) b.box(x, x + bw, y + t, y + t + bh, -d / 2 + 0.04, d / 2 - 0.05, (k % 3) ? C.fabric : C.cushion, C.fabricTop);
        x += bw + 0.006;
        k++;
      }
    }
  }
}

function kitchen(b: Builder, w: number, d: number, h: number): void {
  const doors = Math.max(1, Math.round(w / 0.6));
  cabinet(b, w, d - 0.02, h - 0.04, doors, h - 0.2);
  b.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, worktop(), worktop(), EDGE_FURN);
}

/** A built-in worktop's slab (#478): light like the white parts, or the placed item's own wood colour, the whole slab. */
function worktop(): number {
  return OWN && roleColour(OWN, "wood") ? C.woodTop : C.whiteTop;
}

function fridge(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  const split = h * 0.62;
  b.seg(-w / 2, split, d / 2, w / 2, split, d / 2, EDGE_FAINT);
  const hx = w / 2 - 0.06;
  b.seg(hx, split + 0.08, d / 2 + 0.015, hx, split + 0.4, d / 2 + 0.015, EDGE_GLOW);
  b.seg(hx, split - 0.4, d / 2 + 0.015, hx, split - 0.08, d / 2 + 0.015, EDGE_GLOW);
}

/** A real colour toned into the neon look: darker for a body, a little brighter for a lid. */
const tone = (hex: string, k: number) => shade(parseInt(hex.slice(1), 16), k).getHex();

/** In the light looks at least as bright as the looks keep a colour (a dark brown or green bin too). */
function full(hex: string): number {
  const mx = Math.max(...new Color(hex).toArray());
  return tone(hex, mx > 0.05 ? Math.max(1, 0.62 / mx) : 1);
}

/**
 * The blueprint and day looks keep only bright, strong colours and turn the rest into their own tones: waste bins
 * are drawn in their full colour there, or a brown or blue bin turns blue or grey like any cupboard (#609).
 */
let lightLook = false;
/**
 * The colours an own model (#633) is drawn in, in the neon look and the homely styles: an item's body and top in the
 * current palette, and its outline.
 */
export function modelColours(): { side: number; top: number; edge: number } {
  return { side: C.body, top: C.bodyTop, edge: EDGE_FURN.getHex() };
}

let ownModelsDrawn = false;

/**
 * Whether the models bundle draws the own models (#633), set with `on` once it has loaded: from then on their stand-in
 * boxes leave the furniture (a floor's key changes with it).
 */
export function ownModels(on?: boolean): boolean {
  if (on !== undefined) ownModelsDrawn = on;
  return ownModelsDrawn;
}

/** Returns what it was. */
export function setLightLook(on: boolean): boolean {
  const was = lightLook;
  lightLook = on;
  return was;
}

/**
 * What else than the item and the packs changes how an item in colours of its own is drawn (#131: a cached model is
 * only reused under the same). `other`: the one of the other looks (neon against the light ones).
 */
export function furnitureLook(other = false): string {
  const light = lightLook !== other;
  // Neon's other look is Day (a house that follows the sun changes between the two)
  const marks = other ? (light ? "o" : "") : trueColouring() ? "t" : ownColouring() ? "o" : "";
  return `${light ? "light" : "dark"}${marks}|${householdCountry()}${paletteKey()}`;
}

/** Drawn for Realistic now: true colours without the natural palette. */
export const realRoles = (): boolean => lightLook && trueColouring() && !naturalPalette();

/**
 * The theme's palette with an item's own role colours (#12): toned into the neon look like a waste bin (darker sides,
 * a lighter top), in full in the light looks. Roles without an override keep the theme's colour.
 */
function paletteWith(colors: RoleColours | null | undefined, keeps = false): Palette {
  let out: Palette | null = null;
  // Realistic: wood and fabric in their natural colours (#875), under the item's own ones
  if (realRoles()) {
    out = { ...THEME };
    for (const role of REAL_ROLES) {
      out[role] = ROLE_NATURAL[role];
      const top = `${role}Top` as keyof Palette;
      if (top in out) out[top] = ROLE_NATURAL[top];
    }
  }
  for (const role of COLOUR_ROLES) {
    const hex = roleColour(colors, role);
    if (!hex) continue;
    out ??= { ...THEME };
    // Realistic, the natural styles and Day show it as it is (#602, #877: marked in packModel), High contrast in full
    const own = ownColouring() || keeps ? parseInt(hex.slice(1), 16) : null;
    out[role] = own ?? (lightLook ? full(hex) : tone(hex, 0.55));
    const top = `${role}Top`;
    if (top in out) out[top as keyof Palette] = own ?? (lightLook ? full(hex) : tone(hex, 0.75));
  }
  return out ?? THEME;
}

/**
 * Blue colours in the homely styles (#478). Their shader turns the neon palette's dark navy leftovers neutral grey (theme.ts:
 * blue far over red and green, green not below red, and dark), and with the shading towards the floor a blue front fell
 * into that rule on its darker faces only: grey on the underside of a rounded door beside its blue top. Vertices (from
 * `from` on) that are dark and that blue get the smaller of two nudges out of the rule, also halfway to a lighter
 * neighbour: red a little above green, or green up to blue / 1.4. Green alone turned a deep blue or a violet teal; a
 * violet (more red than green) is no leftover and stays as it is (#588, from NeonPlan 3D 4.1.2, MIT, Mastershort).
 * Every other colour stays exactly as it is.
 */
export function keepBlue(c: number[], from: number): void {
  // the nudges compared as the eye sees them (roughly sRGB), not in the linear vertex colours
  const seen = (v: number) => Math.pow(Math.max(0, v), 1 / 2.2);
  for (let i = from; i + 2 < c.length; i += 3) {
    const r = c[i];
    const g = c[i + 1];
    const b = c[i + 2];
    if (!(b > r * 1.8 && b > g * 1.4 && g >= r && Math.max(r, g, b) < 0.32)) continue;
    const red = g * 1.05 + 0.002;
    const green = Math.min(1, b / 1.4);
    if (seen(red) - seen(r) <= seen(green) - seen(g)) c[i] = red;
    else c[i + 1] = green;
  }
}

/**
 * Fronts and carcass (#478): the "front" parts take the front colour, the "white" parts the carcass colour or, while
 * there is none, the front colour as well (a front colour colours the whole cabinet, as a colour for the white parts
 * always did).
 */
function frontsAndCarcass(colors: RoleColours | null): RoleColours | null {
  const front = roleColour(colors, "front");
  return front && !roleColour(colors, "white") ? { ...colors, white: front } : colors;
}

/**
 * Draws an item into `buf` with its own role colours (#12) and its materials per role (#40, each colour of a role
 * marks its triangles with the role's material for the realistic look), then goes back to the theme's palette.
 */
function withColours<T>(buf: GeoBuffer, f: { type?: string; colors?: RoleColours | null; materials?: RoleMaterials | null }, draw: () => T, item?: PackItem): T {
  const prev = C;
  const prevOwn = OWN;
  // a pack item's own role colours (#404, a car's colourway) under the placed item's
  const own = (item?.colors ? { ...(item.colors as RoleColours), ...f.colors } : drawnColours(f.type, f.colors)) ?? null;
  // only pack items have front parts: a built-in item has no "front" role to colour its white parts
  OWN = item || (f.type && isPackType(f.type)) ? frontsAndCarcass(own) : own;
  const prevKeeps = KEEPS;
  KEEPS = isStair(f.type);
  C = paletteWith(OWN, KEEPS);
  const prevMark = OWN_MARK;
  OWN_MARK = !item && !(f.type && isPackType(f.type)) && (KEEPS || (lightLook && ownColouring())) ? ownMark(OWN) : null;
  const was = buf.useMaterials(materialsOf(C, f.materials));
  const c0 = buf.c.length;
  try {
    return draw();
  } finally {
    OWN_MARK = prevMark;
    KEEPS = prevKeeps;
    // a pack item's parts are guarded one by one (packModel: a lit part keeps the light's colour)
    if (!item && lightLook && OWN && naturalPalette()) keepBlue(buf.c, c0);
    C = prev;
    OWN = prevOwn;
    buf.useMaterials(was);
  }
}

/** A stair: a built-in one, or one built to measure in the stair kit. */
const isStair = (type: string | undefined): boolean => !!type && (STAIR_TYPES.has(type) || packItem(type)?.kit?.id === "stairs");

/** The face of a screen that shows nothing (#923): near black in the styles with real colours; the others keep their glass. */
const screenOff = (): number | null => (trueColouring() ? hexColor(SCREEN_OFF) : null);
/** The same for a built-in item, whose screen is its `dark` part: a colour chosen for that wins. */
const screenDark = (): number => (OWN && roleColour(OWN, "dark") ? C.dark : (screenOff() ?? C.dark));

/** The colours an item's own roles are drawn in now (paletteWith in Realistic and the natural styles), null for none. */
function ownMark(colors: RoleColours | null): Set<number> | null {
  const hexes = COLOUR_ROLES.map((r) => roleColour(colors, r)).filter((h): h is string => !!h);
  const own = new Set(hexes.map((h) => parseInt(h.slice(1), 16)));
  if (realRoles()) for (const role of REAL_ROLES) if (!roleColour(colors, role)) for (const k of [role, `${role}Top`] as (keyof Palette)[]) if (k in C) own.add(C[k]);
  const off = screenOff();
  if (off !== null) own.add(off);
  return own.size ? own : null;
}

/** Colour → material for a palette: each role's colour (and its top shade) takes the role's material. */
function materialsOf(palette: Palette, materials: RoleMaterials | null | undefined): (hex: number) => number | undefined {
  const byHex = new Map<number, number>();
  const add = (hex: number | undefined, id: number) => {
    if (hex !== undefined && !byHex.has(hex)) byHex.set(hex, id);
  };
  for (const role of COLOUR_ROLES) {
    const id = materialId(roleMaterial(materials, role));
    add(palette[role], id);
    add((palette as Record<string, number>)[`${role}Top`], id);
  }
  return (hex) => byHex.get(hex);
}

/** Vertex colours from `from` on: saturated ones darkened by the shading are lifted back to a kept brightness. */
export function keepBright(c: number[], from: number): void {
  for (let i = from; i + 2 < c.length; i += 3) {
    const mx = Math.max(c[i], c[i + 1], c[i + 2]);
    const mn = Math.min(c[i], c[i + 1], c[i + 2]);
    // wheels and dark parts stay dark; grey and white parts follow the look
    if (mx < 0.1 || (mx - mn) / mx < 0.45 || mx >= 0.62) continue;
    const k = 0.62 / mx;
    c[i] *= k;
    c[i + 1] *= k;
    c[i + 2] *= k;
  }
}

/**
 * A waste bin in its shape and colours (household.ts): wheelie bins taper to the bottom and have their wheels and
 * handle at the back (-z), a 1100 l container stands on four castors, a sack is tied at the top.
 */
function wasteBin(b: Builder, w: number, d: number, h: number, shape: BinShape, colors: [string, string]): void {
  const body = lightLook ? full(colors[0]) : tone(colors[0], 0.55);
  const lid = lightLook ? full(colors[1]) : tone(colors[1], 0.8);
  const lidTop = tone(colors[1], 1);
  if (shape === "bag") {
    // a full sack: wider in the middle, gathered and tied at the top
    b.loft([-w * 0.42, w * 0.42, -d * 0.4, d * 0.4], [-w / 2, w / 2, -d / 2, d / 2], 0, h * 0.55, body, body, EDGE_FAINT);
    b.loft([-w / 2, w / 2, -d / 2, d / 2], [-w * 0.12, w * 0.12, -d * 0.12, d * 0.12], h * 0.55, h * 0.9, lid, lid, EDGE_FAINT);
    b.cyl(0, 0, Math.min(w, d) * 0.1, h * 0.9, h, lidTop, lidTop, 8);
    return;
  }
  if (shape === "caddy") {
    b.loft([-w * 0.45, w * 0.45, -d * 0.45, d * 0.45], [-w / 2, w / 2, -d / 2, d / 2], 0, h * 0.85, body, body, EDGE_FURN);
    b.box(-w / 2, w / 2, h * 0.85, h * 0.95, -d / 2, d / 2, lid, lidTop, EDGE_FAINT);
    // the carrying handle over the lid
    b.box(-w * 0.42, -w * 0.36, h * 0.95, h, -0.01, 0.01, lid);
    b.box(w * 0.36, w * 0.42, h * 0.95, h, -0.01, 0.01, lid);
    b.box(-w * 0.42, w * 0.42, h * 0.98, h, -0.01, 0.01, lid);
    return;
  }
  if (shape === "underground") {
    // only the column of an underground container stands out of the ground: a slot in front, the lid on top
    const r = Math.min(w, d) * 0.32;
    b.cyl(0, 0, r, 0, h * 0.9, body, body, 16, EDGE_FURN);
    b.cyl(0, 0, r * 1.08, h * 0.9, h, lid, lidTop, 16, EDGE_FAINT);
    b.box(-r * 0.5, r * 0.5, h * 0.62, h * 0.8, r * 0.7, r * 1.02, C.dark);
    // the paved plate around it
    b.box(-w / 2, w / 2, 0, 0.02, -d / 2, d / 2, C.metal, C.metal, EDGE_FAINT);
    return;
  }
  if (shape === "bin1100") {
    const cast = 0.14;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * (w / 2 - 0.12), sz * (d / 2 - 0.12), 0.05, 0, cast, C.dark, C.dark, 8);
    b.loft([-w / 2 + 0.06, w / 2 - 0.06, -d / 2 + 0.06, d / 2 - 0.08], [-w / 2, w / 2, -d / 2, d / 2], cast, h - 0.1, body, body, EDGE_FURN);
    // two lid halves, the front one a little lower (a rounded lid seen as two slopes)
    b.loft([-w / 2, w / 2, -d / 2, 0], [-w / 2, w / 2, -d / 2, 0], h - 0.1, h, lid, lidTop, EDGE_FAINT);
    b.loft([-w / 2, w / 2, 0, d / 2], [-w / 2, w / 2, 0, d / 2 - 0.05], h - 0.1, h - 0.03, lid, lidTop, EDGE_FAINT);
    return;
  }
  // wheelie bins (120 l, 240 l, a multi-compartment bin): wheels and handle at the back
  const wheel = Math.min(0.2, h * 0.19);
  const back = -d / 2;
  for (const sx of [-1, 1]) b.lyingCyl("x", sx * (w / 2 - 0.05), back + wheel / 2 + 0.01, 0, wheel, 0.05, wheel, C.dark, C.metal, 12);
  b.loft([-w * 0.42, w * 0.42, back + 0.07, d / 2 - 0.05], [-w / 2 + 0.01, w / 2 - 0.01, back + 0.05, d / 2 - 0.01], 0.03, h - 0.05, body, body, EDGE_FURN);
  // the lid reaches over the front; the handle runs along the back
  b.box(-w / 2, w / 2, h - 0.05, h, back + 0.03, d / 2, lid, lidTop, EDGE_FAINT);
  b.box(-w * 0.42, w * 0.42, h - 0.1, h - 0.02, back, back + 0.04, lid, lidTop);
  if (shape === "multi") {
    // the lid in two parts: a seam across it, and the front split for a second compartment
    b.seg(-w / 2, h + 0.002, (back + d / 2) / 2, w / 2, h + 0.002, (back + d / 2) / 2, EDGE_GLOW);
    b.seg(0, h * 0.25, d / 2 - 0.01, 0, h - 0.06, d / 2 - 0.01, EDGE_FAINT);
  }
}

/**
 * Wall switch or socket: a flat frame with one rocker or socket per gang (front at +z, the back on the wall);
 * "outdoor" a grey box with a lid over each socket.
 */
function wallPlate(b: Builder, w: number, d: number, h: number, n: number, socket: boolean, outdoor: boolean): void {
  const gw = w / n;
  b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, outdoor ? C.metal : C.white, outdoor ? C.metal : C.whiteTop, EDGE_FURN);
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + gw * (i + 0.5);
    if (i) b.seg(-w / 2 + gw * i, h * 0.06, d / 2 + 0.001, -w / 2 + gw * i, h * 0.94, d / 2 + 0.001, EDGE_FAINT);
    if (!socket) {
      // the rocker with its seam
      b.box(cx - gw * 0.34, cx + gw * 0.34, h * 0.16, h * 0.84, d / 2, d / 2 + 0.006, C.white, C.whiteTop, EDGE_FAINT);
      b.seg(cx - gw * 0.3, h * 0.5, d / 2 + 0.007, cx + gw * 0.3, h * 0.5, d / 2 + 0.007, EDGE_FAINT);
    } else if (outdoor) {
      // the hinged lid over the socket
      b.box(cx - gw * 0.4, cx + gw * 0.4, h * 0.12, h * 0.9, d / 2, d / 2 + 0.018, C.metal, C.metal, EDGE_FAINT);
      b.seg(cx - gw * 0.36, h * 0.86, d / 2 + 0.019, cx + gw * 0.36, h * 0.86, d / 2 + 0.019, EDGE_FAINT);
    } else {
      // the round recess with its two holes
      const r = Math.min(gw, h) * 0.34;
      b.lyingCyl("z", cx, d / 2 + 0.002, h / 2 - r, h / 2 + r, 0.004, r * 2, C.dark, C.dark, 14, EDGE_FAINT);
      b.seg(cx - r * 0.45, h / 2, d / 2 + 0.0045, cx - r * 0.45 + 0.004, h / 2, d / 2 + 0.0045, EDGE_FURN);
      b.seg(cx + r * 0.45 - 0.004, h / 2, d / 2 + 0.0045, cx + r * 0.45, h / 2, d / 2 + 0.0045, EDGE_FURN);
    }
  }
}

/** Wi-Fi access point: a flat disc under the ceiling (its LED ring below) or a square plate on the wall (ring in front). */
function wifiAp(b: Builder, w: number, d: number, h: number, wall: boolean): void {
  if (wall) {
    b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
    const r = Math.min(w, h) * 0.3;
    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2;
      const a1 = ((i + 1) / 20) * Math.PI * 2;
      b.seg(Math.cos(a0) * r, h / 2 + Math.sin(a0) * r, d / 2 + 0.002, Math.cos(a1) * r, h / 2 + Math.sin(a1) * r, d / 2 + 0.002, EDGE_FAINT);
    }
    return;
  }
  const r = Math.min(w, d) / 2;
  b.cyl(0, 0, r, 0, h, C.white, C.whiteTop, 24, EDGE_FURN);
  // the mounting plate on the ceiling
  b.cyl(0, 0, r * 0.5, h, h + 0.01, C.metal, C.metal, 12);
}

/** Water heater: a standing tank with its pipes below, or a slim flat tank on the wall (like an Ariston Velis). */
function waterHeater(b: Builder, w: number, d: number, h: number, wall: boolean): void {
  if (wall) {
    b.pad(-w / 2, w / 2, 0, h, -d / 2, d / 2, C.white, C.whiteTop, 0.05, EDGE_FURN);
    // the display near the top and the two pipes underneath
    b.box(-w * 0.18, w * 0.18, h * 0.8, h * 0.88, d / 2, d / 2 + 0.006, C.dark);
    for (const x of [-w * 0.2, w * 0.2]) b.cyl(x, 0, 0.012, -0.12, 0, C.metal, C.metal, 6);
    return;
  }
  const r = Math.min(w, d) / 2;
  b.cyl(0, 0, r, 0.04, h - 0.05, C.white, C.whiteTop, 20, EDGE_FURN);
  // a domed top, the feet and the controls in front
  b.cyl(0, 0, r * 0.85, h - 0.05, h, C.white, C.whiteTop, 20);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.cyl(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, 0.03, 0, 0.04, C.dark, C.dark, 6);
  }
  b.box(-r * 0.3, r * 0.3, h * 0.55, h * 0.65, r - 0.01, r + 0.01, C.dark);
}

/** A mailbox in its local shape. */
function mailbox(b: Builder, w: number, d: number, h: number, shape: MailboxShape): void {
  const body = C.metal;
  const top = shade(C.metal, 1.25).getHex();
  const panel = shade(C.metal, 0.85).getHex();
  if (shape === "pole") {
    // the US mailbox on a post: a box with a round top lying lengthwise, a red flag on its side
    const post = Math.min(0.09, w * 0.4);
    const boxH = Math.min(0.24, h * 0.22);
    b.box(-post / 2, post / 2, 0, h - boxH, -post / 2, post / 2, C.wood, C.woodTop, EDGE_FAINT);
    b.box(-w / 2, w / 2, h - boxH, h - boxH * 0.45, -d / 2, d / 2, body, top, EDGE_FURN);
    b.lyingCyl("z", 0, 0, h - boxH * 0.9, h, d, w, body, top, 14, EDGE_FURN);
    b.box(w / 2, w / 2 + 0.015, h - boxH * 0.4, h + 0.08, -d * 0.1, -d * 0.04, 0x8a1c1c);
    b.box(w / 2, w / 2 + 0.015, h + 0.02, h + 0.08, -d * 0.04, d * 0.12, 0x8a1c1c);
    return;
  }
  if (shape === "pillar") {
    // a post box on a pillar: the box on top, a newspaper roll below
    const boxH = Math.min(0.4, h * 0.3);
    b.box(-w * 0.2, w * 0.2, 0, h - boxH, -d * 0.2, d * 0.2, C.dark, C.dark, EDGE_FAINT);
    b.lyingCyl("z", 0, 0, h - boxH - 0.2, h - boxH - 0.04, d * 0.9, 0.16, body, top, 12, EDGE_FAINT);
    b.loft([-w / 2, w / 2, -d / 2, d / 2], [-w / 2, w / 2, -d / 2, d / 2 - 0.05], h - boxH, h, body, top, EDGE_FURN);
    b.box(-w * 0.32, w * 0.32, h - 0.1, h - 0.08, d / 2 - 0.05, d / 2 - 0.04, C.dark);
    return;
  }
  if (shape === "parcel") {
    // a parcel box: a big door in front, a letter slot above
    b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, body, top, EDGE_FURN);
    b.box(-w / 2 + 0.04, w / 2 - 0.04, 0.08, h * 0.72, d / 2, d / 2 + 0.012, panel, top, EDGE_FAINT);
    b.box(-w * 0.3, w * 0.3, h * 0.82, h * 0.86, d / 2, d / 2 + 0.01, C.dark);
    return;
  }
  if (shape === "bank") {
    // a mailbox bank: three by two boxes, each with its own slot
    b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, body, top, EDGE_FURN);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const x0 = -w / 2 + (w / 3) * i + 0.015;
        const y0 = (h / 2) * j + 0.015;
        b.box(x0, x0 + w / 3 - 0.03, y0, y0 + h / 2 - 0.03, d / 2, d / 2 + 0.01, panel, top, EDGE_FAINT);
        b.box(x0 + 0.04, x0 + w / 3 - 0.07, y0 + h / 2 - 0.09, y0 + h / 2 - 0.07, d / 2 + 0.01, d / 2 + 0.014, C.dark);
      }
    return;
  }
  // a wall mailbox: a box with a slanted roof and the slot under it
  b.box(-w / 2, w / 2, 0, h * 0.8, -d / 2, d / 2, body, top, EDGE_FURN);
  b.loft([-w / 2, w / 2, -d / 2, d / 2 + 0.02], [-w / 2, w / 2, -d / 2, -d / 2 + 0.02], h * 0.8, h, body, top, EDGE_FURN);
  b.box(-w * 0.36, w * 0.36, h * 0.66, h * 0.7, d / 2, d / 2 + 0.008, C.dark);
}

/** Smart side-by-side fridge without its doors (they move: see pushFridgeDoors): the body and, behind the doors, shelves. */
function fridgeSmart(b: Builder, w: number, d: number, h: number): void {
  const front = d / 2 - FRIDGE_DOOR;
  b.box(-w / 2, w / 2, 0.02, h, -d / 2, front, C.body, C.bodyTop, EDGE_FURN);
  b.box(-w / 2 + 0.05, w / 2 - 0.05, 0, 0.02, -d / 2 + 0.05, front - 0.05, C.dark);
  // shelves of both compartments, seen when a door stands open
  for (const y of [0.35, 0.7, 1.05, 1.4]) {
    if (y > h - 0.15) continue;
    b.seg(-w / 2 + 0.03, y, front + 0.001, -0.03, y, front + 0.001, EDGE_FAINT);
    b.seg(0.03, y, front + 0.001, w / 2 - 0.03, y, front + 0.001, EDGE_FAINT);
  }
}

/** Thickness of a smart fridge's doors. */
export const FRIDGE_DOOR = 0.06;

/**
 * The two doors of a smart fridge, each swung open by a fraction (0 closed … 1 wide open) around its
 * outer hinge: the left one carries the water dispenser, the right one the screen. An open door turns
 * red – it should not stay open for long.
 */
/**
 * An awning, by its kind (`variant`): "arm" a folding-arm awning over a terrace (default), "drop" a drop-arm awning
 * at a balcony or window, "vertical" a vertical screen running down in side rails (ZIP), "pergola" a frame with posts
 * whose fabric runs out on top, "side" a side awning pulled out sideways from a post (a privacy screen). `out` is how
 * far it is run out (0 … 1); `base` the cassette's underside above the floor (a side awning: its top).
 */
export function pushAwning(buf: GeoBuffer, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "variant" | "awning_pitch" | "awning_valance" | "colors" | "materials">, base: number, out: number): void {
  withColours(buf, f, () => drawAwning(buf, f, base, out));
}

function drawAwning(buf: GeoBuffer, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "variant" | "awning_pitch" | "awning_valance">, base: number, out: number): void {
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = Math.max(0, Math.min(1, out));
  // local x along the wall, local z out from the wall (the item's front), y up
  const P = (lx: number, y: number, lz: number): number[] => [f.x + lx * c - lz * s, y, f.z + lx * s + lz * c];
  const quad = (p: number[], q: number[], r: number[], u: number[], col: Color) => {
    buf.paint(roleOf.get(col) ?? -1);
    buf.tri(p, q, r, col);
    buf.tri(p, r, u, col);
    buf.tri(p, r, q, col);
    buf.tri(p, u, r, col);
  };
  // a square beam between two local points (arms, bars, posts, rails)
  const beam = (pl: number[], ql: number[], r: number, col: Color) => {
    const p = P(pl[0], pl[1], pl[2]);
    const q = P(ql[0], ql[1], ql[2]);
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const dz = q[2] - p[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const d = [dx / len, dy / len, dz / len];
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const ul = Math.hypot(u[0], u[1], u[2]) || 1;
    const n1 = [(u[0] / ul) * r, (u[1] / ul) * r, (u[2] / ul) * r];
    const n2 = [d[1] * n1[2] - d[2] * n1[1], d[2] * n1[0] - d[0] * n1[2], d[0] * n1[1] - d[1] * n1[0]];
    const K = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ];
    buf.paint(roleOf.get(col) ?? -1);
    const corner = (o: number[], i: number) => [o[0] + n1[0] * K[i][0] + n2[0] * K[i][1], o[1] + n1[1] * K[i][0] + n2[1] * K[i][1], o[2] + n1[2] * K[i][0] + n2[2] * K[i][1]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      buf.tri(corner(p, i), corner(q, i), corner(q, j), col);
      buf.tri(corner(p, i), corner(q, j), corner(p, j), col);
    }
  };
  // a box between two local corners (cassettes)
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: Color, topCol: Color) => {
    quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), topCol);
    quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col);
    quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col);
    quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), col);
    quad(P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), col);
  };
  const body = new Color(C.body);
  const top = new Color(C.bodyTop);
  const accent = new Color(C.accent);
  // the striped fabric, or the item's own fabric colour (#12) in two shades
  const ownFabric = C.fabric !== THEME.fabric;
  const stripeA = new Color(ownFabric ? C.fabricTop : 0x1d6f8a);
  const stripeB = new Color(ownFabric ? C.fabric : 0x0f2f45);
  // the material of each colour (#40): the stripes are the fabric's, whatever colour they are drawn in
  const roleOf = new Map<Color, number>([
    [body, C.body],
    [top, C.body],
    [accent, C.accent],
    [stripeA, C.fabric],
    [stripeB, C.fabric],
  ]);
  // a striped sheet between two local edges (p0–p1 the first edge, q0–q1 the second), stripes across the first edge
  const sheet = (p0: number[], p1: number[], q0: number[], q1: number[], n: number) => {
    const mix = (u: number[], v: number[], k: number) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, u[2] + (v[2] - u[2]) * k];
    for (let i = 0; i < n; i++) {
      const a0 = mix(p0, p1, i / n);
      const a1 = mix(p0, p1, (i + 1) / n);
      const b1 = mix(q0, q1, (i + 1) / n);
      const b0 = mix(q0, q1, i / n);
      quad(P(a0[0], a0[1], a0[2]), P(a1[0], a1[1], a1[2]), P(b1[0], b1[1], b1[2]), P(b0[0], b0[1], b0[2]), i % 2 ? stripeA : stripeB);
    }
  };
  const hw = f.w / 2;
  const back = -f.d / 2;
  const cas = Math.max(0.12, Math.min(0.3, f.h));
  const stripes = Math.max(4, Math.round(f.w / 0.3));
  const pitch = ((f.awning_pitch ?? 12) * Math.PI) / 180;
  const valance = (y: number, z: number) => {
    if (f.awning_valance === false) return;
    sheet([-hw + 0.04, y, z + 0.01], [hw - 0.04, y, z + 0.01], [-hw + 0.04, y - 0.2, z + 0.01], [hw - 0.04, y - 0.2, z + 0.01], stripes);
  };
  const kind = f.variant ?? "arm";

  if (kind === "side") {
    // a post with the rolled fabric at the left end, the pull bar running to the right, a post to hook it into
    const y1 = base;
    const y0 = 0.05;
    const z = 0;
    const end = -hw + 0.08 + t * (f.w - 0.16);
    box(-hw, -hw + 0.1, 0, y1 + 0.05, z - 0.05, z + 0.05, body, top);
    box(hw - 0.06, hw, 0, y1 + 0.05, z - 0.03, z + 0.03, body, top);
    if (t > 0.01) sheet([-hw + 0.1, y1, z], [-hw + 0.1, y0, z], [end, y1, z], [end, y0, z], Math.max(4, Math.round((y1 - y0) / 0.3)));
    beam([end, y0, z], [end, y1, z], 0.02, accent);
    return;
  }

  if (kind === "vertical") {
    // a cassette across the top, side rails down to the floor, the fabric running down to its bottom bar
    const z0 = back;
    const z1 = Math.min(f.d / 2, back + cas);
    box(-hw, hw, base, base + cas, z0, z1, body, top);
    const zf = (z0 + z1) / 2;
    for (const x of [-hw + 0.02, hw - 0.02]) beam([x, 0.02, zf], [x, base, zf], 0.02, accent);
    const yb = base - t * Math.max(0, base - 0.04);
    if (t > 0.01) sheet([-hw + 0.04, base, zf], [hw - 0.04, base, zf], [-hw + 0.04, yb, zf], [hw - 0.04, yb, zf], stripes);
    beam([-hw + 0.03, yb, zf], [hw - 0.03, yb, zf], 0.025, accent);
    return;
  }

  if (kind === "pergola") {
    // a fixed frame: rails from the wall to the posts at the front, falling with the pitch; the fabric runs out on top
    const zf = f.d / 2 - 0.05;
    const yw = base + cas;
    const yf = yw - (zf - back) * Math.tan(pitch);
    box(-hw, hw, base, yw, back, back + cas, body, top);
    for (const x of [-hw + 0.05, hw - 0.05]) {
      beam([x, yw, back + cas], [x, yf, zf], 0.035, accent);
      beam([x, 0, zf], [x, yf, zf], 0.045, body);
    }
    beam([-hw + 0.05, yf, zf], [hw - 0.05, yf, zf], 0.035, accent);
    const zr = back + cas + t * (zf - back - cas);
    const yr = yw - (zr - back) * Math.tan(pitch) + 0.04;
    if (t > 0.01) sheet([-hw + 0.08, yw + 0.04, back + cas], [hw - 0.08, yw + 0.04, back + cas], [-hw + 0.08, yr, zr], [hw - 0.08, yr, zr], stripes);
    beam([-hw + 0.08, yr, zr], [hw - 0.08, yr, zr], 0.025, accent);
    return;
  }

  // the cassette on the wall (folding-arm and drop-arm awnings)
  const z0 = back;
  const z1 = back + cas;
  box(-hw, hw, base, base + cas, z0, z1, body, top);
  const mouth = [z1 - 0.02, base + cas * 0.35];

  if (kind === "drop") {
    // arms hinged on the wall below the cassette swing out and down; the fabric runs from the cassette to their bar
    const arm = Math.max(0.3, f.d - cas);
    // the hinge sits an arm's length under the cassette's mouth: retracted, the bar rests at the cassette
    const pivot = [z1, mouth[1] - arm];
    // retracted the arms point up along the wall, run out they reach the set angle below the horizontal
    const phi = t * (Math.PI / 2 + pitch);
    const bar = [pivot[0] + Math.sin(phi) * arm, pivot[1] + Math.cos(phi) * arm];
    for (const x of [-hw + 0.08, hw - 0.08]) beam([x, pivot[1], pivot[0]], [x, bar[1], bar[0]], 0.018, accent);
    if (t > 0.01) sheet([-hw + 0.04, mouth[1], mouth[0]], [hw - 0.04, mouth[1], mouth[0]], [-hw + 0.04, bar[1], bar[0]], [hw - 0.04, bar[1], bar[0]], stripes);
    beam([-hw + 0.02, bar[1], bar[0]], [hw - 0.02, bar[1], bar[0]], 0.03, accent);
    if (t > 0.05) valance(bar[1], bar[0]);
    return;
  }

  // folding-arm awning: the fabric down its fall to the front bar, two folding arms bending out sideways
  const reach = Math.max(0, f.d - cas) * t;
  const end = [mouth[0] + reach, mouth[1] - reach * Math.tan(pitch)];
  if (reach > 0.01) {
    sheet([-hw + 0.04, mouth[1], mouth[0]], [hw - 0.04, mouth[1], mouth[0]], [-hw + 0.04, end[1], end[0]], [hw - 0.04, end[1], end[0]], stripes);
    const arm = Math.max(0.3, (f.d - cas) / 2 + 0.05);
    for (const side of [-1, 1]) {
      const x = side * (hw - 0.12);
      const sh = [x, base + 0.02, z1 - 0.04];
      const hand = [x, end[1] - 0.02, end[0]];
      const span = Math.hypot(hand[2] - sh[2], hand[1] - sh[1]);
      const bend = Math.sqrt(Math.max(0, arm * arm - (span / 2) ** 2));
      const elbow = [x - side * Math.min(bend, hw - 0.15), (sh[1] + hand[1]) / 2, (sh[2] + hand[2]) / 2];
      beam(sh, elbow, 0.018, accent);
      beam(elbow, hand, 0.018, accent);
    }
  }
  beam([-hw + 0.02, end[1], end[0]], [hw - 0.02, end[1], end[0]], 0.03, accent);
  if (reach > 0.05) valance(end[1], end[0]);
}

export function pushFridgeDoors(buf: GeoBuffer, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror" | "colors" | "materials">, base: number, left: number, right: number): void {
  const p0 = buf.p.length;
  withColours(buf, f, () => pushFridgeDoorsUnflipped(buf, f, base, left, right));
  if (f.mirror) flipWinding(buf, p0);
}

function pushFridgeDoorsUnflipped(buf: GeoBuffer, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror">, base: number, left: number, right: number): void {
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = f.mirror ? -1 : 1;
  const tf = (lx: number, lz: number): [number, number] => [f.x + mx * lx * c - lz * s, f.z + mx * lx * s + lz * c];
  const y0 = base + 0.05;
  const y1 = base + f.h - 0.02;
  const red = new Color(0.75, 0.1, 0.14);
  const dark = new Color(C.dark);
  const accent = new Color(C.accent);
  const dw = f.w / 2 - 0.006;
  // a door: u runs from the hinge along the door (positive to the right), v through its thickness (0 = front face)
  const door = (hx: number, sign: 1 | -1, angle: number) => {
    // the doors are the body's material (#40), whatever colour they turn while open
    buf.paint(C.body);
    const open = angle / opening;
    const front = new Color(C.body !== THEME.body ? C.bodyTop : 0x1f2d4c).lerp(red, open);
    const side = new Color(C.body).lerp(red, open * 0.8);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const at = (u: number, v: number): [number, number] => tf(hx + sign * (u * ca - v * sa), f.d / 2 + u * sa + v * ca);
    const quad = (p: [number, number][], ya: number, yb: number, col: Color) => {
      const [p0, p1, p2, p3] = p;
      buf.tri([p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p2[0], yb, p2[1]], col);
      buf.tri([p0[0], ya, p0[1]], [p2[0], yb, p2[1]], [p3[0], yb, p3[1]], col);
    };
    const box = (u0: number, u1: number, ya: number, yb: number, v0: number, v1: number, col: Color, face = col) => {
      const q = [at(u0, v1), at(u1, v1), at(u1, v0), at(u0, v0)];
      // front (v1 side), back, sides, top and bottom
      quad([q[0], q[1], q[1], q[0]], ya, yb, face);
      quad([q[3], q[2], q[2], q[3]], ya, yb, col);
      quad([q[0], q[3], q[3], q[0]], ya, yb, col);
      quad([q[1], q[2], q[2], q[1]], ya, yb, col);
      quad([q[0], q[1], q[2], q[3]], yb, yb, col);
      quad([q[3], q[2], q[1], q[0]], ya, ya, col);
    };
    box(0, dw, y0, y1, -FRIDGE_DOOR, 0, side, front);
    // handle at the free edge
    box(dw - 0.05, dw - 0.03, base + f.h * 0.45, base + f.h * 0.75, 0.005, 0.025, accent);
    return box;
  };
  const opening = 1.83; // ~105°
  const leftBox = door(-f.w / 2, 1, left * opening);
  // water dispenser: a dark recess in the left door
  leftBox(0.12, 0.3, base + f.h * 0.5, base + f.h * 0.68, 0.001, 0.005, dark);
  const rightBox = door(f.w / 2, -1, right * opening);
  // the screen: a dark panel on the right door (a picture rule puts its picture over it)
  rightBox(0.06, dw - 0.06, base + f.h * 0.52, base + f.h * 0.86, 0.001, 0.005, dark);
}

function stove(b: Builder, w: number, d: number, h: number): void {
  cabinet(b, w, d - 0.02, h - 0.04, 1, h - 0.24, true);
  b.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, C.dark, C.dark, EDGE_FURN);
  for (const [x, z, r] of [
    [-0.14, -0.13, 0.09],
    [0.14, -0.13, 0.07],
    [-0.14, 0.13, 0.07],
    [0.14, 0.13, 0.09],
  ]) {
    const sx = (x * w) / 0.6;
    const sz = (z * d) / 0.62;
    b.cyl(sx, sz, r, h, h + 0.004, C.dark, 0x16263f, 12, EDGE_GLOW);
  }
}

function sink(b: Builder, w: number, d: number, h: number): void {
  cabinet(b, w, d - 0.02, h - 0.04, Math.max(1, Math.round(w / 0.45)), h - 0.2);
  const bw = Math.min(0.5, w - 0.2);
  b.box(-w / 2, -bw / 2, h - 0.04, h, -d / 2, d / 2, C.whiteTop, C.whiteTop, EDGE_FURN);
  b.box(bw / 2, w / 2, h - 0.04, h, -d / 2, d / 2, C.whiteTop, C.whiteTop, EDGE_FURN);
  b.box(-bw / 2, bw / 2, h - 0.04, h, -d / 2, -d / 2 + 0.1, C.whiteTop, C.whiteTop);
  b.box(-bw / 2, bw / 2, h - 0.04, h, d / 2 - 0.08, d / 2, C.whiteTop, C.whiteTop);
  b.box(-bw / 2, bw / 2, h - 0.2, h - 0.17, -d / 2 + 0.1, d / 2 - 0.08, C.metal, C.metal, EDGE_GLOW);
  b.cyl(0, -d / 2 + 0.05, 0.02, h, h + 0.28, C.metal, C.metal, 8);
  b.box(-0.015, 0.015, h + 0.24, h + 0.28, -d / 2 + 0.05, -d / 2 + 0.22, C.metal);
}

function bathtub(b: Builder, w: number, d: number, h: number): void {
  const rim = 0.07;
  b.box(-w / 2, w / 2, 0, h - 0.02, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  b.box(-w / 2, w / 2, h - 0.02, h, -d / 2, -d / 2 + rim, C.whiteTop);
  b.box(-w / 2, w / 2, h - 0.02, h, d / 2 - rim, d / 2, C.whiteTop);
  b.box(-w / 2, -w / 2 + rim, h - 0.02, h, -d / 2 + rim, d / 2 - rim, C.whiteTop);
  b.box(w / 2 - rim, w / 2, h - 0.02, h, -d / 2 + rim, d / 2 - rim, C.whiteTop);
  // the water stands a few millimetres above the tub's own top inside the rim: level with it, the two flickered as the view turned (NeonPlan 3D #1465)
  b.box(-w / 2 + rim, w / 2 - rim, h - 0.03, h - 0.014, -d / 2 + rim, d / 2 - rim, C.glass, C.glass, EDGE_GLOW);
  b.cyl(-w / 2 + 0.04, 0, 0.02, h, h + 0.12, C.metal, C.metal, 8);
}

function shower(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0, 0.05, -d / 2, d / 2, C.whiteTop, C.whiteTop, EDGE_FURN);
  b.cyl(0, 0, 0.04, 0.05, 0.052, C.metal, C.metal, 8);
  // glass on the front and one side, in a metal frame: panes you see, or its edges hang in the air (#869)
  const f = 0.025;
  const x1 = w / 2 - f, z1 = d / 2 - f;
  b.box(-w / 2 + f, x1, 0.05 + f, h - f, z1 + 0.008, z1 + 0.016, C.glass);
  b.box(x1 + 0.008, x1 + 0.016, 0.05 + f, h - f, -d / 2 + f, z1, C.glass);
  for (const [x, z] of [[-w / 2, z1], [x1, z1], [x1, -d / 2]]) b.box(x, x + f, 0.05, h, z, z + f, C.metal, C.metal, EDGE_FAINT);
  for (const y of [0.05, h - f]) {
    b.box(-w / 2 + f, x1, y, y + f, z1, d / 2, C.metal);
    b.box(x1, w / 2, y, y + f, -d / 2 + f, z1, C.metal);
  }
  // the door's handle
  b.box(-w * 0.12, -w * 0.12 + 0.02, h * 0.45, h * 0.6, d / 2, d / 2 + 0.02, C.metal);
  // the pole in the corner, its arm and the head at the arm's end, and the valve
  const px = -w / 2 + 0.06, pz = -d / 2 + 0.06, ha = h - 0.06;
  b.cyl(px, pz, 0.015, 0.05, ha, C.metal, C.metal, 8);
  const hx = px + Math.min(0.26, w * 0.3), hz = pz + Math.min(0.26, d * 0.3);
  b.bar([px, ha, pz], [hx, ha, hz], 0.024, C.metal);
  b.cyl(hx, hz, 0.012, ha - 0.05, ha, C.metal, C.metal, 6);
  b.cyl(hx, hz, 0.11, ha - 0.07, ha - 0.05, C.metal, C.metal, 16, EDGE_FAINT);
  b.box(px - 0.03, px + 0.03, 1.05, 1.13, pz - 0.05, pz + 0.05, C.metal);
}

function wc(b: Builder, w: number, d: number, h: number): void {
  const tankD = Math.min(0.18, d * 0.3);
  b.box(-w / 2, w / 2, 0.45, h, -d / 2, -d / 2 + tankD, C.white, C.whiteTop, EDGE_FURN);
  b.box(-w * 0.3, w * 0.3, 0, 0.36, -d / 2 + tankD - 0.02, d / 2 - 0.12, C.white, C.whiteTop);
  b.cyl(0, d / 2 - 0.26, Math.min(w / 2, 0.19), 0.36, 0.41, C.white, C.whiteTop, 12, EDGE_FURN);
  b.box(-w / 2 + 0.02, w / 2 - 0.02, 0.41, 0.43, -d / 2 + tankD, -d / 2 + tankD + 0.05, C.whiteTop);
}

function washbasin(b: Builder, w: number, d: number, h: number): void {
  cabinet(b, w, d - 0.02, h - 0.12, w > 0.8 ? 2 : 1, h - 0.3);
  b.box(-w / 2, w / 2, h - 0.12, h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  // a few millimetres proud of the top, as in the tub (NeonPlan 3D #1465)
  b.box(-w / 2 + 0.07, w / 2 - 0.07, h - 0.005, h + 0.006, -d / 2 + 0.12, d / 2 - 0.06, C.glass, C.glass, EDGE_GLOW);
  b.cyl(0, -d / 2 + 0.06, 0.018, h, h + 0.2, C.metal, C.metal, 8);
  // mirror above
  b.box(-w / 2 + 0.04, w / 2 - 0.04, h + 0.35, h + 1.0, -d / 2, -d / 2 + 0.02, C.glass, C.glass, EDGE_GLOW);
}

function tvBoard(b: Builder, w: number, d: number, h: number): void {
  cabinet(b, w, d, h, Math.max(2, Math.round(w / 0.6)), h * 0.55, true);
  const tw = Math.min(w * 0.8, 1.45);
  const th = tw * 0.56;
  b.box(-0.1, 0.1, h, h + 0.02, -d / 2 + 0.08, -d / 2 + 0.24, C.metal);
  b.box(-0.02, 0.02, h + 0.02, h + 0.12, -d / 2 + 0.14, -d / 2 + 0.18, C.metal);
  b.box(-tw / 2, tw / 2, h + 0.1, h + 0.1 + th, -d / 2 + 0.12, -d / 2 + 0.16, screenDark(), screenDark(), EDGE_GLOW);
}

function plant(b: Builder, w: number, d: number, h: number): void {
  const r = Math.min(w, d) / 2;
  const potH = Math.min(0.4, h * 0.34);
  b.cyl(0, 0, r * 0.62, 0, potH, C.pot, C.pot, 10, EDGE_FURN);
  b.cyl(0, 0, r * 0.08, potH, h * 0.55, C.wood, C.wood, 6);
  // foliage as stacked, slightly rotated octagonal layers
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const lr = r * (0.95 - 0.55 * t);
    const y0 = potH + (h - potH) * (0.18 + 0.2 * i);
    b.cyl(Math.sin(i * 2.1) * 0.03, Math.cos(i * 1.7) * 0.03, lr, y0, y0 + (h - potH) * 0.16, C.plant, C.plantTop, 8, i === layers - 1 ? EDGE_FAINT : null);
  }
}

function rug(b: Builder, w: number, d: number): void {
  b.box(-w / 2, w / 2, 0, 0.012, -d / 2, d / 2, C.fabric, C.fabricTop);
  const i = Math.min(0.12, Math.min(w, d) * 0.08);
  for (const [xa, za, xb, zb] of [
    [-w / 2 + i, -d / 2 + i, w / 2 - i, -d / 2 + i],
    [w / 2 - i, -d / 2 + i, w / 2 - i, d / 2 - i],
    [w / 2 - i, d / 2 - i, -w / 2 + i, d / 2 - i],
    [-w / 2 + i, d / 2 - i, -w / 2 + i, -d / 2 + i],
  ]) {
    b.seg(xa, 0.014, za, xb, 0.014, zb, EDGE_FURN);
  }
}

export { STAIR_WINDERS };
/** Thickness of an open (floating) stair's treads. */
const OPEN_TREAD = 0.045;

/** The board of a step over its riser, and how far its nose stands out (m), once the risers have a colour of their own (#923). */
const TREAD = 0.035;
const NOSE = 0.02;

/** The risers and the body of a stair in their own colour, null: like the steps. */
function stairPaint(): { riser: number; riserTop: number } | null {
  return OWN && roleColour(OWN, "white") ? { riser: C.white, riserTop: C.whiteTop } : null;
}
/** The handrail's and the posts' own colour, else the steps'. */
const railPaint = (): [number, number] => (OWN && roleColour(OWN, "dark") ? [C.dark, C.dark] : [C.wood, C.woodTop]);

/** One step from y0 to y1: a block of wood, or a riser in its colour under a board. `nose`: the side it is climbed from (1 = +z), null for none. */
function tread(b: Builder, paint: ReturnType<typeof stairPaint>, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, nose: 1 | -1 | null, edge: Color | null = null): void {
  if (!paint) return void (edge ? b.box(x0, x1, y0, y1, z0, z1, C.wood, C.woodTop, edge) : b.box(x0, x1, y0, y1, z0, z1, C.wood, C.woodTop));
  b.box(x0, x1, y0, y1 - TREAD, z0, z1, paint.riser, paint.riserTop);
  b.box(x0, x1, y1 - TREAD, y1, z0 - (nose === -1 ? NOSE : 0), z1 + (nose === 1 ? NOSE : 0), C.wood, C.woodTop, edge);
}

/**
 * Straight stair rising towards -z (the back), with a handrail on the +x side (mirror it for the other side).
 * `open`: treads and stringers only, so the stair floats and what is beneath shows through. `turn`: a quarter turn
 * at the bottom – it is entered from the -x side ("left": walking +x, turning left up the flight) or the +x side
 * ("right"), with winders fanning round the inner corner of the bottom w × w square. `landing`: instead, the bottom
 * w × w square is a flat landing that many risers up (reached by separate steps from the side, e.g. a quarter
 * landing in front of a cupboard); the flight climbs on from there. `top`: the top step runs on flat for that many
 * metres (a few steps up to a landing, the flight going on from its side).
 */
function stairs(b: Builder, w: number, d: number, h: number, open = false, turn: "left" | "right" | null = null, landing = 0, top = 0): void {
  const paint = stairPaint();
  const { n, flat, winders, skip } = stairPlan({ w, d, h, stair_turn: turn, stair_landing: landing }); // skip: steps taken before the straight flight starts
  const rise = h / n;
  const z0s = d / 2 - (skip ? w : 0); // where the straight flight starts
  const flatTop = Math.max(0, Math.min(top, d - 0.2 * (n - skip)));
  const run = (z0s + d / 2 - flatTop) / (n - skip);
  const bottom = (y1: number) => (open ? Math.max(0, y1 - OPEN_TREAD) : 0);
  if (flat) {
    // the landing stands on the floor (it is usually built over a cupboard or the stair below)
    const yl = rise * flat;
    tread(b, paint, -w / 2, w / 2, 0, yl, z0s, d / 2, null, EDGE_FURN);
  }
  if (winders) {
    // the winders fan from the inner corner (entry side, top of the turn) along the outer edges of the square
    const sx = turn === "right" ? -1 : 1;
    const pivot: [number, number] = [-sx * (w / 2), z0s];
    const along = (t: number): [number, number] => (t <= w ? [-sx * (w / 2) + sx * t, d / 2] : [sx * (w / 2), d / 2 - (t - w)]);
    for (let i = 0; i < winders; i++) {
      const t0 = (2 * w * i) / winders;
      const t1 = (2 * w * (i + 1)) / winders;
      const pts: [number, number][] = [pivot, along(t0)];
      if (t0 < w && t1 > w) pts.push(along(w));
      pts.push(along(t1));
      const y1 = rise * (i + 1);
      if (!paint || open) b.prism(pts, bottom(y1), y1, C.wood, C.woodTop, EDGE_FURN);
      else {
        b.prism(pts, 0, y1 - TREAD, paint.riser, paint.riserTop);
        b.prism(pts, y1 - TREAD, y1, C.wood, C.woodTop, EDGE_FURN);
      }
    }
  }
  for (let i = skip; i < n; i++) {
    const z1 = z0s - run * (i - skip);
    // the top step runs on to the back when it is a flat landing
    const z0 = i === n - 1 && flatTop > 0 ? -d / 2 : z1 - run;
    const y1 = rise * (i + 1);
    tread(b, open ? null : paint, -w / 2, w / 2, bottom(y1), y1, z0, z1, 1);
    b.seg(-w / 2, y1, z1, w / 2, y1, z1, EDGE_FURN);
  }
  if (!skip) b.seg(-w / 2, 0, d / 2, -w / 2, rise, d / 2, EDGE_FURN);
  // the edge of the steps along both sides. (One straight line from nose to nose hung in the air over them, and with the
  // wall beside it gone it looked as if the sloped top of that wall had stayed behind, #873)
  for (let i = skip; i < n; i++) {
    const z1 = z0s - run * (i - skip);
    const y1 = rise * (i + 1);
    for (const x of [-w / 2, w / 2]) {
      b.seg(x, y1, z1, x, y1, i === n - 1 ? -d / 2 : z1 - run, EDGE_FAINT);
      if (i > skip) b.seg(x, open ? bottom(y1) : y1 - rise, z1, x, y1, z1, EDGE_FAINT);
    }
  }
  if (open) {
    // an open stair hangs on two slim stringers: boards under the tread ends, stepping up with them
    for (let i = skip; i < n; i++) {
      const z1 = z0s - run * (i - skip);
      const y1 = rise * (i + 1);
      for (const x of [-w / 2, w / 2 - 0.035]) b.box(x, x + 0.035, Math.max(0, y1 - 0.28), y1 - OPEN_TREAD, z1 - run, z1, C.wood, C.woodTop);
    }
  }
  // handrail and posts along the straight flight
  const rail = 0.9;
  const xr = w / 2 - 0.03;
  // the rail ends where the stair passes through the ceiling opening
  const last = Math.max(skip + 1, n - 4);
  const zAt = (i: number) => z0s - run * (i - skip + 0.5);
  handrail(b, [xr, rise * (skip + 1) + rail, zAt(skip)], [xr, rise * last + rail, zAt(last - 1)]);
  // a stout post at both ends, a spindle on every step between them
  for (let i = skip; i < last; i++) post(b, xr, rise * (i + 1), rise * (i + 1) + rail, zAt(i), i === skip || i === last - 1);
}

/** A stair's handrail between two points: a wooden rail one can grip (a line of one pixel was all of it, #869). */
function handrail(b: Builder, p: V3, q: V3): void {
  const [side, top] = railPaint();
  b.bar(p, q, 0.05, side, top);
  b.seg(p[0], p[1] + 0.026, p[2], q[0], q[1] + 0.026, q[2], EDGE_GLOW);
}

/** What stands under a handrail, from the step at `y0` to the rail at `y1`: a post, or a slim spindle. */
function post(b: Builder, x: number, y0: number, y1: number, z: number, stout: boolean): void {
  const k = stout ? 0.025 : 0.01;
  const [side, top] = railPaint();
  b.box(x - k, x + k, y0, y1, z - k, z + k, side, top);
}

/**
 * U-stair: the first flight rises on the left half (-x) from the front towards the back, a landing across
 * the whole width turns it, the second flight comes back up on the right half to the front. Mirroring
 * turns it the other way. A handrail runs along the eye between the flights.
 */
/** How steeply a pulled-down loft ladder stands, in degrees from the floor. */
const LOFT_LADDER_ANGLE = 72;

/**
 * A loft ladder pulled down: the item is the hatch in the ceiling (the floor above leaves it open), its door hanging
 * from the back edge, and an aluminium ladder from just in front of the door steeply down to the floor under the
 * hatch. `h` is the ceiling height.
 */
function loftLadder(b: Builder, w: number, d: number, h: number): void {
  const zb = -d / 2;
  const zh = d / 2;
  const t = 0.05; // the hatch lining
  // the lining round the opening, on the ceiling
  b.box(-w / 2, w / 2, h - 0.03, h, zb, zb + t, C.white, C.whiteTop, EDGE_FURN);
  b.box(-w / 2, w / 2, h - 0.03, h, zh - t, zh, C.white, C.whiteTop, EDGE_FURN);
  b.box(-w / 2, -w / 2 + t, h - 0.03, h, zb + t, zh - t, C.white, C.whiteTop, EDGE_FURN);
  b.box(w / 2 - t, w / 2, h - 0.03, h, zb + t, zh - t, C.white, C.whiteTop, EDGE_FURN);
  // the door, hinged at the back edge, hanging down
  const door = Math.min(d - 2 * t, h - 0.3);
  b.box(-w / 2 + t, w / 2 - t, h - door, h - 0.03, zb, zb + 0.035, C.white, C.whiteTop, EDGE_FURN);
  // the ladder: two rails from the top (in front of the door) to the foot, rungs every ~25 cm
  const half = Math.max(0.12, w / 2 - 0.1);
  const zTop = zb + 0.06;
  // the foot stands where the ladder's angle puts it, inside the hatch's length (a long, low hatch: at its front)
  const zFoot = Math.min(zh, zTop + h / Math.tan(LOFT_LADDER_ANGLE * DEG));
  const rail = 0.03;
  for (const x of [-half, half - 0.04]) {
    b.loft([x, x + 0.04, zFoot - rail, zFoot], [x, x + 0.04, zTop, zTop + rail], 0, h - 0.03, C.metal, C.metal, EDGE_FURN);
  }
  const n = Math.max(2, Math.round(h / 0.25));
  for (let i = 1; i < n; i++) {
    const y = (h * i) / n;
    const z = zFoot + ((zTop - zFoot) * i) / n;
    b.box(-half, half, y - 0.015, y + 0.015, z - 0.06, z + 0.02, C.metal, C.metal);
  }
}

function stairsU(b: Builder, w: number, d: number, h: number): void {
  const paint = stairPaint();
  const { k, steps1, steps2, fw, landing, run, rise } = stairsULayout(w, d, h);
  const xa0 = -w / 2;
  const xa1 = -w / 2 + fw;
  const xb0 = w / 2 - fw;
  const xb1 = w / 2;
  const zl = -d / 2 + landing;
  for (let i = 0; i < steps1; i++) {
    const z1 = d / 2 - run * i;
    const y1 = rise * (i + 1);
    tread(b, paint, xa0, xa1, 0, y1, z1 - run, z1, 1);
    b.seg(xa0, y1, z1, xa1, y1, z1, EDGE_FURN);
  }
  b.seg(xa0, 0, d / 2, xa0, rise, d / 2, EDGE_FURN);
  // the landing across both flights: solid under the first flight's half, a slab over the second's
  const yl = rise * k;
  const slab = 0.2;
  tread(b, paint, xa0, xa1, 0, yl, -d / 2, zl, 1);
  tread(b, paint, xa1, xb1, Math.max(0, yl - slab), yl, -d / 2, zl, null);
  b.seg(xa0, yl, zl, xa1, yl, zl, EDGE_FURN);
  // the second flight rises from the landing towards the front as stepped slabs (open below, so it
  // does not stand like a wall); its top step is the upper floor
  for (let j = 0; j < steps2; j++) {
    const z0 = zl + run * j;
    const y1 = rise * (k + 1 + j);
    tread(b, paint, xb0, xb1, Math.max(0, y1 - rise - slab), y1, z0, z0 + run, -1);
    b.seg(xb0, y1, z0, xb1, y1, z0, EDGE_FURN);
  }
  // stringer lines along the outer sides
  b.seg(xa0, rise, d / 2, xa0, yl, zl, EDGE_FAINT);
  b.seg(xb1, yl, zl, xb1, h, zl + run * (steps2 - 1), EDGE_FAINT);
  // handrail along the eye and around the landing; it ends where the second flight passes the ceiling
  const rail = 0.9;
  const ra = xa1 - 0.03;
  const rb = xb0 + 0.03;
  const zr = zl - 0.03;
  const last = Math.max(1, steps2 - 4);
  handrail(b, [ra, rise + rail, d / 2 - run / 2], [ra, yl + rail, zr]);
  handrail(b, [ra, yl + rail, zr], [rb, yl + rail, zr]);
  handrail(b, [rb, yl + rail, zr], [rb, rise * (k + last) + rail, zl + run * (last - 0.5)]);
  for (let i = 0; i < steps1; i++) post(b, ra, rise * (i + 1), rise * (i + 1) + rail, d / 2 - run * (i + 0.5), !i);
  for (const x of [ra, rb]) post(b, x, yl, yl + rail, zr, true);
  for (let j = 0; j < last; j++) post(b, rb, rise * (k + 1 + j), rise * (k + 1 + j) + rail, zl + run * (j + 0.5), j === last - 1);
}

function sideboard(b: Builder, w: number, d: number, h: number): void {
  legs(b, w, d, 0.12, 0.03, 0.04, C.metal);
  b.box(-w / 2, w / 2, 0.12, h, -d / 2, d / 2 - 0.02, C.wood, C.woodTop, EDGE_FURN);
  fronts(b, -w / 2, w / 2, 0.12, h, d / 2 - 0.02, Math.max(2, Math.round(w / 0.45)), h - 0.1, true);
}

function dresser(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0.06, h, -d / 2, d / 2 - 0.02, C.wood, C.woodTop, EDGE_FURN);
  b.box(-w / 2 + 0.02, w / 2 - 0.02, 0, 0.06, -d / 2 + 0.02, d / 2 - 0.06, C.dark);
  const n = Math.max(3, Math.round((h - 0.06) / 0.22));
  const z = d / 2 - 0.02;
  for (let i = 1; i < n; i++) {
    const y = 0.06 + ((h - 0.06) / n) * i;
    b.seg(-w / 2, y, z, w / 2, y, z, EDGE_FAINT);
  }
  for (let i = 0; i < n; i++) {
    const y = 0.06 + ((h - 0.06) / n) * (i + 0.5);
    b.seg(-0.08, y, z + 0.012, 0.08, y, z + 0.012, EDGE_GLOW);
  }
}

function coatRack(b: Builder, w: number, d: number, h: number): void {
  // shoe bench, back panel with hooks, hat shelf
  b.box(-w / 2, w / 2, 0, 0.45, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  fronts(b, -w / 2, w / 2, 0.02, 0.45, d / 2, Math.max(2, Math.round(w / 0.5)), 0.38, true);
  b.box(-w / 2, w / 2, 0.45, h, -d / 2, -d / 2 + 0.03, C.body, C.bodyTop, EDGE_FURN);
  b.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  // a rail with hooks, and what hangs on them: two coats and a bag, or it is a bare board (#869)
  const back = -d / 2 + 0.03, yh = h - 0.3;
  b.box(-w / 2 + 0.03, w / 2 - 0.03, yh - 0.03, yh + 0.05, back, back + 0.02, C.wood, C.woodTop);
  const hooks = Math.max(3, Math.round(w / 0.25) | 1);
  const half = Math.min(0.14, w * 0.16), edge = half + 0.08;
  const reach = Math.min(0.1, d * 0.3);
  const coats = [C.fabric, C.cushion];
  for (let i = 0; i < hooks; i++) {
    const x = -w / 2 + edge + ((w - 2 * edge) / (hooks - 1)) * i;
    b.box(x - 0.01, x + 0.01, yh - 0.02, yh, back + 0.02, back + reach, C.metal, C.metal);
    b.box(x - 0.01, x + 0.01, yh, yh + 0.04, back + reach - 0.02, back + reach, C.metal, C.metal);
    // a coat on the first and the last hook, a bag between them
    const bag = i * 2 === hooks - 1;
    if (h < 1.4 || (!bag && i > 0 && i < hooks - 1)) continue;
    const z0 = back + 0.03, z1 = z0 + Math.min(0.13, d * 0.4);
    if (bag) {
      // a bag on its strap
      for (const s of [-1, 1]) b.bar([x + s * 0.01, yh - 0.02, z0 + 0.03], [x + s * 0.07, yh - 0.42, z0 + 0.03], 0.014, C.dark);
      b.loft([x - 0.1, x + 0.1, z0, z1 - 0.01], [x - 0.08, x + 0.08, z0 + 0.02, z1 - 0.03], yh - 0.68, yh - 0.42, C.dark, C.dark, EDGE_FAINT);
      continue;
    }
    // a coat: the collar on the hook, sloping shoulders, the body wider towards the hem, a sleeve on each side
    const c = coats[i ? 1 : 0];
    const hem = Math.max(0.55, yh - 0.95), chest = yh - 0.16;
    b.loft([x - half, x + half, z0, z1], [x - 0.045, x + 0.045, z0 + 0.01, z1 - 0.03], chest, yh - 0.01, c, c, EDGE_FAINT);
    b.loft([x - half - 0.025, x + half + 0.025, z0 - 0.01, z1 + 0.02], [x - half, x + half, z0, z1], hem, chest, c, c, EDGE_FAINT);
    for (const s of [-1, 1]) b.bar([x + s * (half + 0.005), chest + 0.02, z0 + 0.05], [x + s * (half + 0.045), chest - 0.52, z0 + 0.06], 0.065, c);
  }
  // shoes on the bench
  if (d >= 0.3) {
    for (const [i, x] of [-w * 0.3, w * 0.22].entries()) {
      for (const s of [-1, 1]) {
        b.box(x + s * 0.055 - 0.04, x + s * 0.055 + 0.04, 0.45, 0.5, d / 2 - 0.27, d / 2 - 0.02, i ? C.cushion : C.dark);
        b.box(x + s * 0.055 - 0.035, x + s * 0.055 + 0.035, 0.5, i ? 0.53 : 0.6, d / 2 - 0.27, d / 2 - 0.17, i ? C.cushion : C.dark);
      }
    }
  }
}

/** Bench with a back along the rear; `side` adds the second arm of a corner bench along -x. */
function bench(b: Builder, w: number, d: number, h: number, corner: boolean): void {
  const seat = 0.45;
  const depth = Math.min(0.5, corner ? d * 0.4 : d);
  const back = 0.08;
  // rear arm
  b.box(-w / 2, w / 2, 0, seat - 0.06, -d / 2, -d / 2 + depth, C.wood, C.woodTop, EDGE_FURN);
  b.box(-w / 2, w / 2, 0, h, -d / 2, -d / 2 + back, C.wood, C.woodTop, EDGE_FURN);
  b.box(-w / 2 + (corner ? depth : 0.02), w / 2 - 0.02, seat - 0.06, seat + 0.02, -d / 2 + back, -d / 2 + depth, C.cushion, C.cushion, EDGE_FAINT);
  if (corner) {
    // side arm along -x, meeting the rear arm in the corner
    b.box(-w / 2, -w / 2 + depth, 0, seat - 0.06, -d / 2 + depth, d / 2, C.wood, C.woodTop, EDGE_FURN);
    b.box(-w / 2, -w / 2 + back, 0, h, -d / 2 + back, d / 2, C.wood, C.woodTop, EDGE_FURN);
    b.box(-w / 2 + back, -w / 2 + depth, seat - 0.06, seat + 0.02, -d / 2 + back, d / 2 - 0.02, C.cushion, C.cushion, EDGE_FAINT);
  }
}

function barStool(b: Builder, w: number, d: number, h: number): void {
  const r = Math.min(w, d) / 2;
  b.cyl(0, 0, r * 0.8, 0, 0.02, C.metal, C.metal, 12);
  b.cyl(0, 0, 0.025, 0.02, h - 0.05, C.metal, C.metal, 6);
  b.cyl(0, 0, r * 0.75, h * 0.35, h * 0.35 + 0.015, C.metal, C.metal, 12, EDGE_FAINT);
  b.cyl(0, 0, r, h - 0.05, h, C.cushion, C.fabricTop, 14, EDGE_FURN);
}

function officeChair(b: Builder, w: number, d: number, h: number): void {
  const r = Math.min(w, d) / 2;
  // five-star base as two crossed bars and a hub, gas lift, seat and back
  b.box(-r, r, 0.04, 0.08, -0.03, 0.03, C.metal);
  b.box(-0.03, 0.03, 0.04, 0.08, -r, r, C.metal);
  b.cyl(0, 0, 0.06, 0.02, 0.1, C.dark, C.dark, 8);
  b.cyl(0, 0, 0.025, 0.1, 0.44, C.metal, C.metal, 6);
  b.box(-r * 0.75, r * 0.75, 0.44, 0.52, -r * 0.7, r * 0.75, C.fabric, C.cushion, EDGE_FURN);
  b.box(-r * 0.7, r * 0.7, 0.58, h, -r * 0.78, -r * 0.62, C.fabric, C.fabricTop, EDGE_FURN);
  b.box(-0.03, 0.03, 0.5, 0.62, -r * 0.72, -r * 0.62, C.metal);
}

function stool(b: Builder, w: number, d: number, h: number): void {
  legs(b, w, d, 0.08, 0.04, 0.05, C.wood);
  b.box(-w / 2, w / 2, 0.08, h, -d / 2, d / 2, C.fabric, C.cushion, EDGE_FURN);
}

function kitchenWall(b: Builder, w: number, d: number, h: number): void {
  // hangs above the worktop
  const y0 = 1.45;
  b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2 - 0.02, C.body, C.bodyTop, EDGE_FURN);
  fronts(b, -w / 2, w / 2, y0, y0 + h, d / 2 - 0.02, Math.max(1, Math.round(w / 0.5)), y0 + 0.08);
}

function kitchenTall(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0.02, h, -d / 2, d / 2 - 0.02, C.body, C.bodyTop, EDGE_FURN);
  b.box(-w / 2 + 0.02, w / 2 - 0.02, 0, 0.08, -d / 2 + 0.02, d / 2 - 0.06, C.dark);
  const z = d / 2 - 0.02;
  // oven with a dark glass door and a glowing handle, fronts above and below
  b.box(-w / 2 + 0.03, w / 2 - 0.03, 0.85, 1.45, z, z + 0.01, C.dark, C.dark, EDGE_GLOW);
  b.seg(-w / 2 + 0.08, 1.4, z + 0.02, w / 2 - 0.08, 1.4, z + 0.02, EDGE_GLOW);
  for (const y of [0.85, 1.45]) b.seg(-w / 2, y, z, w / 2, y, z, EDGE_FAINT);
  b.seg(w / 2 - 0.06, 0.5, z + 0.012, w / 2 - 0.06, 0.7, z + 0.012, EDGE_GLOW);
  b.seg(w / 2 - 0.06, 1.6, z + 0.012, w / 2 - 0.06, 1.8, z + 0.012, EDGE_GLOW);
}

function island(b: Builder, w: number, d: number, h: number): void {
  const inner = d - 0.3;
  b.box(-w / 2 + 0.05, w / 2 - 0.05, 0.08, h - 0.04, -d / 2 + 0.02, -d / 2 + inner, C.body, C.bodyTop, EDGE_FURN);
  b.box(-w / 2 + 0.07, w / 2 - 0.07, 0, 0.08, -d / 2 + 0.04, -d / 2 + inner - 0.04, C.dark);
  fronts(b, -w / 2 + 0.05, w / 2 - 0.05, 0.08, h - 0.04, -d / 2 + inner, Math.max(2, Math.round(w / 0.6)), h - 0.2);
  // worktop overhangs on the front for bar stools
  b.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, worktop(), worktop(), EDGE_FURN);
}

function dishwasher(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0.02, h - 0.04, -d / 2, d / 2 - 0.02, C.body, C.bodyTop, EDGE_FURN);
  b.box(-w / 2 + 0.02, w / 2 - 0.02, 0, 0.08, -d / 2 + 0.02, d / 2 - 0.06, C.dark);
  b.seg(-w / 2 + 0.08, h - 0.12, d / 2 - 0.008, w / 2 - 0.08, h - 0.12, d / 2 - 0.008, EDGE_GLOW);
  b.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, C.whiteTop, C.whiteTop, EDGE_FURN);
}

function laundry(b: Builder, w: number, d: number, h: number, dryer: boolean): void {
  b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2 - 0.02, C.white, C.whiteTop, EDGE_FURN);
  const z = d / 2 - 0.012;
  // control panel line and a round door drawn on the front
  b.seg(-w / 2, h - 0.14, z, w / 2, h - 0.14, z, EDGE_FAINT);
  b.seg(w / 2 - 0.16, h - 0.07, z, w / 2 - 0.08, h - 0.07, z, EDGE_GLOW);
  const cy = (h - 0.14) / 2 + 0.04;
  const r = Math.min(w * 0.36, (h - 0.2) * 0.42);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    b.seg(Math.cos(a0) * r, cy + Math.sin(a0) * r, z, Math.cos(a1) * r, cy + Math.sin(a1) * r, z, EDGE_GLOW);
    if (!dryer) b.seg(Math.cos(a0) * r * 0.72, cy + Math.sin(a0) * r * 0.72, z, Math.cos(a1) * r * 0.72, cy + Math.sin(a1) * r * 0.72, z, EDGE_FAINT);
  }
}

function bunkBed(b: Builder, w: number, d: number, h: number): void {
  const t = 0.05;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (w / 2) - (sx > 0 ? t : 0), sx * (w / 2) + (sx < 0 ? t : 0), 0, h, sz * (d / 2) - (sz > 0 ? t : 0), sz * (d / 2) + (sz < 0 ? t : 0), C.wood, C.woodTop);
  for (const y of [0.25, h - 0.55]) {
    b.box(-w / 2, w / 2, y, y + 0.08, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
    b.box(-w / 2 + 0.04, w / 2 - 0.04, y + 0.08, y + 0.24, -d / 2 + 0.05, d / 2 - 0.05, C.white, C.whiteTop, EDGE_FAINT);
    b.box(-w / 2 + 0.05, w / 2 - 0.05, y + 0.24, y + 0.33, -d / 2 + 0.08, -d / 2 + 0.4, C.whiteTop, C.whiteTop);
  }
  // guard rail on top and a ladder at the front
  b.box(-w / 2, w / 2, h - 0.2, h - 0.15, d / 2 - t, d / 2, C.wood, C.woodTop);
  const lx = w / 2 - 0.35;
  for (const x of [lx - 0.18, lx + 0.18]) b.seg(x, 0, d / 2 + 0.02, x, h - 0.15, d / 2 + 0.02, EDGE_FURN);
  for (let y = 0.3; y < h - 0.2; y += 0.28) b.seg(lx - 0.18, y, d / 2 + 0.02, lx + 0.18, y, d / 2 + 0.02, EDGE_FAINT);
}

function roundTable(b: Builder, w: number, d: number, h: number): void {
  const r = Math.min(w, d) / 2;
  b.cyl(0, 0, r * 0.4, 0, 0.03, C.metal, C.metal, 12);
  b.cyl(0, 0, 0.05, 0.03, h - 0.04, C.wood, C.wood, 8);
  b.cyl(0, 0, r, h - 0.04, h, C.wood, C.woodTop, 20, EDGE_FURN);
}

function coffeeTable(b: Builder, w: number, d: number, h: number): void {
  legs(b, w, d, h - 0.03, 0.04, 0.03, C.wood);
  b.box(-w / 2, w / 2, h - 0.03, h, -d / 2, d / 2, C.wood, C.woodTop, EDGE_FURN);
  b.box(-w / 2 + 0.05, w / 2 - 0.05, 0.1, 0.13, -d / 2 + 0.05, d / 2 - 0.05, C.body, C.bodyTop, EDGE_FAINT);
}

function tvWall(b: Builder, w: number, d: number, h: number): void {
  // flat screen on a wall bracket, centred at 1.3 m
  const y0 = 1.3 - h / 2;
  b.box(-0.12, 0.12, y0 + h * 0.3, y0 + h * 0.7, -d / 2, -d / 2 + 0.03, C.metal);
  b.box(-w / 2, w / 2, y0, y0 + h, -d / 2 + 0.03, d / 2, screenDark(), screenDark(), EDGE_GLOW);
}

/** Neon sign: a dark acrylic plate on four little spacers; its text is a picture on the plate (see screenRect). */
function neonSign(b: Builder, w: number, d: number, h: number): void {
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
    for (const y of [0.04, h - 0.04]) b.box(x - 0.008, x + 0.008, y - 0.008, y + 0.008, -d / 2, -d / 2 + 0.02, C.metal);
  b.box(-w / 2, w / 2, 0, h, -d / 2 + 0.02, d / 2, C.dark, C.dark, EDGE_FAINT);
}

/** Radiator on the wall (back at -z): panel with vertical fins, standing on short brackets. */
function radiator(b: Builder, w: number, d: number, h: number): void {
  const y0 = RADIATOR_Y;
  b.box(-w / 2 + 0.05, -w / 2 + 0.08, 0, y0, -d / 2, -d / 2 + 0.03, C.metal);
  b.box(w / 2 - 0.08, w / 2 - 0.05, 0, y0, -d / 2, -d / 2 + 0.03, C.metal);
  b.box(-w / 2, w / 2, y0, y0 + h, -d / 2 + 0.02, d / 2, C.white, C.whiteTop, EDGE_FURN);
  const n = Math.max(3, Math.round(w / 0.1));
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + (w / n) * i;
    b.seg(x, y0 + 0.03, d / 2 + 0.002, x, y0 + h - 0.03, d / 2 + 0.002, EDGE_FAINT);
  }
}

/** An air conditioner's indoor unit (a wall split unit): a long body, the air outlet with its louvre at the bottom. */
function acUnit(b: Builder, w: number, d: number, h: number): void {
  const y0 = AC_Y;
  b.box(-w / 2, w / 2, y0 + 0.07, y0 + h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  b.box(-w / 2, w / 2, y0, y0 + 0.07, -d / 2, d / 2 - 0.05, C.white, C.white, EDGE_FURN);
  b.box(-w / 2 + 0.04, w / 2 - 0.04, y0 + 0.012, y0 + 0.06, d / 2 - 0.05, d / 2 - 0.02, C.dark);
  // a line across the front and the little display
  b.seg(-w / 2 + 0.03, y0 + h * 0.55, d / 2 + 0.002, w / 2 - 0.03, y0 + h * 0.55, d / 2 + 0.002, EDGE_FAINT);
  b.seg(w / 2 - 0.14, y0 + h * 0.75, d / 2 + 0.002, w / 2 - 0.07, y0 + h * 0.75, d / 2 + 0.002, EDGE_GLOW);
}

/** A ring of glowing line on a front face (z = front), for dials and fans. */
function ring(b: Builder, cx: number, cy: number, r: number, z: number, n = 20): void {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    b.seg(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z, EDGE_GLOW);
  }
}

/**
 * Solar inverter on the wall (from 1.1 m): a flat box with a display and a status line; "slim" a tall narrow
 * one with a vertical light strip; "hybrid" with a round dial and two fans below.
 */
function inverter(b: Builder, w: number, d: number, h: number, variant: string | null): void {
  const y0 = 1.1;
  const z = d / 2;
  if (variant === "slim") {
    b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2, C.dark, C.body, EDGE_FURN);
    b.seg(-w * 0.25, y0 + h * 0.15, z + 0.004, -w * 0.25, y0 + h * 0.85, z + 0.004, EDGE_GLOW);
    b.box(-w * 0.1, w * 0.3, y0 + h * 0.7, y0 + h * 0.85, z, z + 0.005, C.dark);
    return;
  }
  if (variant === "hybrid") {
    b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
    ring(b, 0, y0 + h * 0.66, Math.min(w, h) * 0.22, z + 0.004);
    b.seg(-w * 0.08, y0 + h * 0.66, z + 0.005, w * 0.08, y0 + h * 0.66, z + 0.005, EDGE_GLOW);
    for (const s of [-1, 1]) ring(b, s * w * 0.22, y0 + h * 0.2, Math.min(w, h) * 0.1, -d / 2 - 0.002, 12);
    return;
  }
  b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  b.box(-w * 0.28, w * 0.28, y0 + h * 0.58, y0 + h * 0.82, d / 2, d / 2 + 0.006, C.dark);
  b.seg(-w * 0.3, y0 + h * 0.45, d / 2 + 0.004, w * 0.3, y0 + h * 0.45, d / 2 + 0.004, EDGE_GLOW);
  // cooling fins at the sides
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) b.seg((s * w) / 2 + s * 0.002, y0 + (h * i) / 6, -d / 2 + 0.03, (s * w) / 2 + s * 0.002, y0 + (h * i) / 6, d / 2 - 0.03, EDGE_FAINT);
}

/** Pool pump (on the floor): the motor lying along x with its fan cover, the pre-filter pot with a lid at one end. */
function poolPump(b: Builder, w: number, d: number, h: number): void {
  const r = Math.min(d, h) * 0.32;
  // base plate
  b.box(-w / 2, w / 2, 0, 0.03, -d / 2, d / 2, C.dark);
  // motor: a row of short cylinders lying along x (cylinders stand upright, so a box with rings stands in)
  b.box(-w / 2, w * 0.1, 0.05, 0.05 + r * 2, -r, r, C.metal, C.metal, EDGE_FURN);
  for (const x of [-w * 0.4, -w * 0.25, -w * 0.1]) b.seg(x, 0.05 + r * 2 + 0.003, -r, x, 0.05 + r * 2 + 0.003, r, EDGE_FAINT);
  // the pre-filter pot with its clear lid and the glowing ring that shows the pump runs
  b.cyl(w * 0.28, 0, Math.min(w * 0.2, d * 0.45), 0.03, h * 0.82, C.dark, C.body, 14, EDGE_FURN);
  b.cyl(w * 0.28, 0, Math.min(w * 0.2, d * 0.45) * 0.9, h * 0.82, h, C.glass, C.glass, 14);
  const rr = Math.min(w * 0.2, d * 0.45) * 0.95;
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    const a1 = ((i + 1) / 16) * Math.PI * 2;
    b.seg(w * 0.28 + Math.cos(a0) * rr, h * 0.83, Math.sin(a0) * rr, w * 0.28 + Math.cos(a1) * rr, h * 0.83, Math.sin(a1) * rr, EDGE_GLOW);
  }
}

/** Sand filter: a round tank on a foot with its multiport valve on top (six- or four-way) or at its side. */
function poolFilter(b: Builder, w: number, d: number, h: number, valve: string | null): void {
  const r = Math.min(w, d) / 2;
  b.cyl(0, 0, r * 0.95, 0, h * 0.08, C.dark, C.dark, 16);
  b.cyl(0, 0, r, h * 0.08, h * 0.78, C.dark, C.body, 18, EDGE_FURN);
  b.cyl(0, 0, r * 0.75, h * 0.78, h * 0.84, C.dark, C.body, 16);
  if (valve === "side6") {
    // the valve at the right side: a block with the round dial facing forward and its three connections
    const x0 = r * 0.9;
    b.box(x0, x0 + 0.12, h * 0.3, h * 0.66, -0.07, 0.07, C.dark, C.metal, EDGE_FURN);
    ring(b, x0 + 0.06, h * 0.56, 0.05, 0.075, 16);
    b.box(x0 + 0.04, x0 + 0.08, h * 0.66, h * 0.72, -0.015, 0.015, C.dark, C.body);
    return;
  }
  // the six-way valve: a flat round head with the dial and the handle
  b.cyl(0, 0, r * 0.45, h * 0.84, h * 0.95, C.dark, C.metal, 16, EDGE_FURN);
  const rr = r * 0.4;
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    const a1 = ((i + 1) / 16) * Math.PI * 2;
    b.seg(Math.cos(a0) * rr, h * 0.955, Math.sin(a0) * rr, Math.cos(a1) * rr, h * 0.955, Math.sin(a1) * rr, EDGE_GLOW);
  }
  b.box(-0.02, 0.02, h * 0.95, h, -r * 0.35, r * 0.35, C.dark, C.body);
}

/** Heat pump (outside or in the technical room): a wide box with a round fan grille in front and fins at the side. */
function poolHeatPump(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0.06, h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  for (const x of [-w * 0.4, w * 0.4]) b.box(x - 0.03, x + 0.03, 0, 0.06, -d / 2 + 0.02, d / 2 - 0.02, C.dark);
  const r = Math.min(h * 0.38, w * 0.3);
  const cx = -w * 0.15;
  const cy = h * 0.53;
  ring(b, cx, cy, r, d / 2 + 0.004, 24);
  ring(b, cx, cy, r * 0.55, d / 2 + 0.004, 16);
  b.seg(cx - r, cy, d / 2 + 0.005, cx + r, cy, d / 2 + 0.005, EDGE_FAINT);
  b.seg(cx, cy - r, d / 2 + 0.005, cx, cy + r, d / 2 + 0.005, EDGE_FAINT);
  // the display at the right
  b.box(w * 0.22, w * 0.42, h * 0.62, h * 0.8, d / 2, d / 2 + 0.006, C.dark);
  b.seg(w * 0.25, h * 0.71, d / 2 + 0.008, w * 0.39, h * 0.71, d / 2 + 0.008, EDGE_GLOW);
  for (let i = 1; i < 8; i++) b.seg(w / 2 + 0.002, h * (0.1 + i * 0.1), -d / 2 + 0.03, w / 2 + 0.002, h * (0.1 + i * 0.1), d / 2 - 0.03, EDGE_FAINT);
}

/** Dosing unit (on the wall from 0.9 m): a box with two pump heads and two canisters standing below it. */
function poolDosing(b: Builder, w: number, d: number, h: number): void {
  const y0 = 0.9;
  b.box(-w / 2, w / 2, y0, y0 + h * 0.45, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  for (const s of [-1, 1]) ring(b, s * w * 0.22, y0 + h * 0.22, Math.min(w, h) * 0.09, d / 2 + 0.004, 12);
  b.seg(-w * 0.35, y0 + h * 0.4, d / 2 + 0.004, w * 0.35, y0 + h * 0.4, d / 2 + 0.004, EDGE_GLOW);
  // canisters (pH minus, chlorine) on the floor
  for (const s of [-1, 1]) b.box(s * w * 0.25 - w * 0.18, s * w * 0.25 + w * 0.18, 0, h * 0.5, -d / 2, d / 2, C.white, C.glass, EDGE_FAINT);
}

/** Ball valve: a short pipe piece with the blue lever on top. */
function poolValve(b: Builder, w: number, d: number, h: number): void {
  const y0 = POOL_VALVE_Y - h * 0.4;
  b.box(-w / 2, w / 2, y0 + h * 0.25, y0 + h * 0.6, -d * 0.25, d * 0.25, C.metal, C.metal, EDGE_FURN);
  b.box(-w * 0.12, w * 0.12, y0 + h * 0.6, y0 + h * 0.8, -d * 0.12, d * 0.12, C.dark);
  b.box(-w * 0.1, w * 0.45, y0 + h * 0.8, y0 + h, -d * 0.15, d * 0.15, C.accent, C.accent);
}

/** The grid connection at the edge of the plot: a small dark street cabinet with a glowing lid edge. */
function gridCabinet(b: Builder, w: number, d: number, h: number): void {
  b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, C.dark, C.body, EDGE_FURN);
  b.box(-w / 2 - 0.01, w / 2 + 0.01, h, h + 0.03, -d / 2 - 0.01, d / 2 + 0.01, C.dark, C.body);
  b.seg(-w / 2, h + 0.032, d / 2 + 0.01, w / 2, h + 0.032, d / 2 + 0.01, EDGE_GLOW);
  b.seg(-w * 0.3, h * 0.55, d / 2 + 0.003, w * 0.3, h * 0.55, d / 2 + 0.003, EDGE_FAINT);
}

/** Wallbox (from 1.0 m): a compact box with a glowing ring and the charging cable hanging below. */
function wallbox(b: Builder, w: number, d: number, h: number): void {
  const y0 = 1.0;
  b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2, C.dark, C.body, EDGE_FURN);
  const r = Math.min(w, h) * 0.28;
  const cy = y0 + h * 0.58;
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    b.seg(Math.cos(a0) * r, cy + Math.sin(a0) * r, d / 2 + 0.003, Math.cos(a1) * r, cy + Math.sin(a1) * r, d / 2 + 0.003, EDGE_GLOW);
  }
  // the coiled cable below the box
  b.box(-0.015, 0.015, y0 - 0.35, y0, d / 2 - 0.03, d / 2, C.dark);
  b.box(-0.06, 0.06, y0 - 0.42, y0 - 0.35, d / 2 - 0.05, d / 2, C.dark, C.body);
}

/** Meter cabinet on the wall (from 0.4 m): a tall box with the meter window and the glowing pulse LED. */
function meterCabinet(b: Builder, w: number, d: number, h: number): void {
  const y0 = 0.4;
  b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  // the door's edge and handle
  b.seg(-w / 2 + 0.025, y0 + 0.025, d / 2 + 0.003, -w / 2 + 0.025, y0 + h - 0.025, d / 2 + 0.003, EDGE_FAINT);
  b.seg(-w / 2 + 0.025, y0 + h - 0.025, d / 2 + 0.003, w / 2 - 0.025, y0 + h - 0.025, d / 2 + 0.003, EDGE_FAINT);
  b.box(w / 2 - 0.06, w / 2 - 0.035, y0 + h * 0.5 - 0.05, y0 + h * 0.5 + 0.05, d / 2, d / 2 + 0.012, C.dark);
  // the meter behind its window with the display line
  b.box(-w * 0.3, w * 0.3, y0 + h * 0.6, y0 + h * 0.8, d / 2, d / 2 + 0.005, C.dark);
  b.seg(-w * 0.22, y0 + h * 0.7, d / 2 + 0.008, w * 0.22, y0 + h * 0.7, d / 2 + 0.008, EDGE_GLOW);
}

/**
 * Home battery: a tower of stacked modules with a charge bar; "wall" a flat battery hanging at hip height
 * with a light bar; "cube" a compact box (a balcony battery) with a light bar and a handle.
 */
function homeBattery(b: Builder, w: number, d: number, h: number, variant: string | null): void {
  if (variant === "wall") {
    const y0 = 0.5;
    b.box(-w / 2, w / 2, y0, y0 + h, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
    b.seg(-w * 0.3, y0 + h * 0.9, d / 2 + 0.004, w * 0.3, y0 + h * 0.9, d / 2 + 0.004, EDGE_GLOW);
    b.seg(-w * 0.3, y0 + h * 0.08, d / 2 + 0.003, w * 0.3, y0 + h * 0.08, d / 2 + 0.003, EDGE_FAINT);
    return;
  }
  if (variant === "cube") {
    b.box(-w / 2 + 0.01, w / 2 - 0.01, 0, 0.03, -d / 2 + 0.01, d / 2 - 0.01, C.dark);
    b.box(-w / 2, w / 2, 0.03, h, -d / 2, d / 2, C.dark, C.body, EDGE_FURN);
    b.seg(-w * 0.35, h * 0.85, d / 2 + 0.004, w * 0.35, h * 0.85, d / 2 + 0.004, EDGE_GLOW);
    b.box(-w * 0.15, w * 0.15, h, h + 0.025, -0.012, 0.012, C.dark);
    return;
  }
  b.box(-w / 2 + 0.02, w / 2 - 0.02, 0, 0.06, -d / 2 + 0.02, d / 2 - 0.02, C.dark);
  const modules = Math.max(2, Math.round((h - 0.06) / 0.3));
  const mh = (h - 0.06) / modules;
  for (let i = 0; i < modules; i++) b.box(-w / 2, w / 2, 0.06 + i * mh + 0.004, 0.06 + (i + 1) * mh, -d / 2, d / 2, C.white, C.whiteTop, EDGE_FURN);
  // charge bar: five short segments
  for (let k = 0; k < 5; k++) {
    const y = 0.06 + h * 0.18 + k * ((h - 0.3) / 5);
    b.seg(-w * 0.04, y, d / 2 + 0.003, w * 0.04, y, d / 2 + 0.003, EDGE_GLOW);
  }
}

/** Height of the underside of a radiator. */
export const RADIATOR_Y = 0.12;
/** Height of the bottom of an air conditioner's indoor unit (as builtinBase). */
export const AC_Y = 2.05;

/**
 * The size of a picture (cover, app icon) on a screen of sw × sh metres: the whole picture visible ("contain"),
 * with a dark margin that grows with the screen – 4 cm on a TV, a few millimetres on a small smart display
 * (a fixed 4 cm left only a sliver on a 5″ display, #799).
 */
export function screenPictureSize(sw: number, sh: number, aspect: number): { w: number; h: number } {
  const m = Math.min(0.04, 0.08 * Math.min(sw, sh));
  const w = Math.min(sw - m, (sh - m) * aspect);
  return { w, h: w / aspect };
}

/**
 * Screen of a TV or monitor in local coordinates (x across, y up, z = its front face), for the glow
 * shown while the linked device is on. Null for furniture without a screen.
 */
export function screenRect(f: Furniture, floor?: Floor): { x0: number; x1: number; y0: number; y1: number; z: number } | null {
  const r = screenRectUnmirrored(f, floor);
  return r && f.mirror ? { ...r, x0: -r.x1, x1: -r.x0 } : r;
}

function screenRectUnmirrored(f: Furniture, floor?: Floor): { x0: number; x1: number; y0: number; y1: number; z: number } | null {
  const w = Math.max(MIN_SIZE, f.w);
  const d = Math.max(MIN_SIZE, f.d);
  const h = Math.max(0.005, f.h);
  const part = packScreen(f.type) ?? heatFront(f.type);
  if (part) {
    // the screen part's front face, at the item's mount height
    const base = floor ? mountBase(floor, f) : 0;
    const x0 = (part.x - part.w / 2) * w;
    const x1 = (part.x + part.w / 2) * w;
    const inset = Math.min(0.02, (x1 - x0) * 0.05);
    return { x0: x0 + inset, x1: x1 - inset, y0: base + part.y * h + inset, y1: base + (part.y + part.h) * h - inset, z: (part.z + part.d / 2) * d };
  }
  // a picture frame (#628): its picture, where a calendar, a to-do list or an image shows
  const framed = isPictureFrame(f.type) ? packItem(f.type) : undefined;
  const win = framed ? frameWindow(fitParts(framed, w, d, h)) : null;
  if (win) {
    const base = floor ? mountBase(floor, f) : 0;
    return { x0: win.x0 * w, x1: win.x1 * w, y0: base + win.y0 * h, y1: base + win.y1 * h, z: win.z * d };
  }
  // built-in models are lifted as a whole by their mount height
  const lift = floor && f.type !== "fridge_smart" ? mountBase(floor, f) - builtinBase(f) : 0;
  const r = builtInScreen(f, w, d, h, floor);
  return r ? { ...r, y0: r.y0 + lift, y1: r.y1 + lift } : null;
}

function builtInScreen(f: Furniture, w: number, d: number, h: number, floor?: Floor): { x0: number; x1: number; y0: number; y1: number; z: number } | null {
  // Pool module: the pump's motor side, the heat pump's grille, the filter's valve head, the dosing unit's front
  if (f.type === "pool_pump") {
    const r = Math.min(d, h) * 0.32;
    return { x0: -w / 2 + 0.03, x1: w * 0.08, y0: 0.07, y1: 0.03 + r * 2, z: r + 0.004 };
  }
  if (f.type === "pool_heat_pump") return { x0: -w / 2 + 0.05, x1: w * 0.15, y0: h * 0.15, y1: h * 0.9, z: d / 2 + 0.003 };
  if (f.type === "pool_filter") {
    const r = Math.min(w, d) / 2;
    return { x0: -r * 0.4, x1: r * 0.4, y0: h * 0.85, y1: h * 0.94, z: r * 0.45 + 0.004 };
  }
  if (f.type === "pool_dosing") return { x0: -w * 0.4, x1: w * 0.4, y0: 0.9 + h * 0.05, y1: 0.9 + h * 0.4, z: d / 2 + 0.003 };
  if (f.type === "tv_board") {
    const tw = Math.min(w * 0.8, 1.45);
    const th = tw * 0.56;
    return { x0: -tw / 2 + 0.02, x1: tw / 2 - 0.02, y0: h + 0.12, y1: h + 0.08 + th, z: -d / 2 + 0.165 };
  }
  if (f.type === "tv_wall") {
    const y0 = 1.3 - h / 2;
    return { x0: -w / 2 + 0.02, x1: w / 2 - 0.02, y0: y0 + 0.02, y1: y0 + h - 0.02, z: d / 2 + 0.003 };
  }
  if (f.type === "neon_sign") {
    const y0 = builtinBase(f);
    return { x0: -w / 2 + 0.01, x1: w / 2 - 0.01, y0: y0 + 0.01, y1: y0 + h - 0.01, z: d / 2 + 0.002 };
  }
  if (f.type === "desk") return { x0: -0.28, x1: 0.28, y0: h + 0.1, y1: h + 0.4, z: -d / 2 + 0.115 };
  if (f.type === "fridge_smart") {
    // the screen sits on the right door (mirrored: the door's u runs to the left from its hinge at +w/2)
    const base = floor ? mountBase(floor, f) : 0;
    return { x0: 0.06, x1: w / 2 - 0.06, y0: base + h * 0.52 + 0.01, y1: base + h * 0.86 - 0.01, z: d / 2 + 0.006 };
  }
  // glowing fronts of appliances that run and of a radiator that heats
  if (f.type === "radiator") return { x0: -w / 2 + 0.02, x1: w / 2 - 0.02, y0: RADIATOR_Y + 0.02, y1: RADIATOR_Y + h - 0.02, z: d / 2 + 0.004 };
  // an air conditioner glows at its air outlet in the colour of its mode
  if (f.type === "ac_unit") return { x0: -w / 2 + 0.05, x1: w / 2 - 0.05, y0: AC_Y + 0.015, y1: AC_Y + 0.06, z: d / 2 - 0.015 };
  if (f.type === "washer" || f.type === "dryer") {
    const cy = (h - 0.14) / 2 + 0.04;
    const r = Math.min(w * 0.36, (h - 0.2) * 0.42) * 0.8;
    return { x0: -r, x1: r, y0: cy - r, y1: cy + r, z: d / 2 - 0.004 };
  }
  if (itemKind(f.type) === "dishwasher") return { x0: -w / 2 + 0.06, x1: w / 2 - 0.06, y0: h - 0.16, y1: h - 0.08, z: d / 2 - 0.004 };
  return null;
}

/**
 * Round things cast a round shadow: a round table, a plant, a pack item whose largest part is an upright cylinder
 * (#719), a sphere or a lathe (#4), or one that stands on a round foot alone (a pot under its leaves, #869), or one
 * made of round parts that leaves its corners free (a tree, a shrub: many round clumps, none of them the whole).
 */
export function roundFootprint(f: Pick<Furniture, "type">): boolean {
  // (a toilet: what one sees of its shade lies round the bowl, not under the cistern at the wall, #869)
  if (f.type === "table_round" || f.type === "plant" || f.type === "wc") return true;
  const item = packItem(f.type);
  if (!item?.parts.length) return false;
  if (item.family === "toilet") return true;
  const big = item.parts.reduce((m, p) => (p.w * p.d > m.w * m.d ? p : m), item.parts[0]);
  const round = (p: PackPart) => (p.shape === "cyl" && (p.axis ?? "y") === "y") || p.shape === "sphere" || p.shape === "lathe";
  if (round(big) && big.w >= 0.85 && big.d >= 0.85) return true;
  const area = (ps: readonly PackPart[]) => ps.reduce((s, p) => s + p.w * p.d, 0);
  const corner = (p: PackPart) => {
    const [x, z] = [Math.max(0, 0.42 - Math.abs(p.x)) / p.w, Math.max(0, 0.42 - Math.abs(p.z)) / p.d];
    return round(p) ? x * x + z * z < 0.25 : x < 0.5 && z < 0.5;
  };
  if (area(item.parts.filter(round)) > 0.6 * area(item.parts) && !item.parts.some(corner)) return true;
  const feet = item.parts.filter((p) => p.y < 0.01);
  return feet.length === 1 && round(feet[0]) && feet[0].w >= 0.3 && !(big.shape === "box" || big.shape === "rbox");
}

/** A tree: its crown is wide and high over a thin trunk, so its shade is soft, not a dark disc as wide as the crown. */
function crowned(f: Pick<Furniture, "type">): boolean {
  const item = packItem(f.type);
  return !!item && item.size[2] > 1.2 && item.parts.every((p) => p.y > 0.15 || Math.max(p.w, p.d) < 0.4);
}

/**
 * Soft contact shadow under an item: a dark core that fades out beyond its footprint – round under round things.
 * `y`: the ground it lies on (an item in the garden stands lower than the floor, #708). `core`: how much of a round one is dark.
 */
function contactShadow(shadow: GeoBuffer, tf: Tf, w: number, d: number, strength: number, round = false, ground = 0, core = 1): void {
  const grow = Math.min(0.14, Math.max(0.06, Math.min(w, d) * 0.15));
  const dark = new Color(1 - strength, 1 - strength, 1 - strength);
  const clear = new Color(1, 1, 1);
  const y = ground + 0.003;
  if (round) {
    const P = (p: Vec2) => [p[0], y, p[1]];
    const n = 24;
    const at = (i: number, rx: number, rz: number) => tf(Math.cos((i / n) * 2 * Math.PI) * rx, Math.sin((i / n) * 2 * Math.PI) * rz);
    const s0 = shadow.p.length;
    const c = P(tf(0, 0));
    for (let i = 0; i < n; i++) {
      const a0 = P(at(i, (w / 2) * core, (d / 2) * core));
      const a1 = P(at(i + 1, (w / 2) * core, (d / 2) * core));
      const o0 = P(at(i, w / 2 + grow, d / 2 + grow));
      const o1 = P(at(i + 1, w / 2 + grow, d / 2 + grow));
      // the same turn as the square shadow's triangles
      shadow.tri(c, a0, a1, dark);
      shadow.tri(a0, o0, o1, dark, clear, clear);
      shadow.tri(a0, o1, a1, dark, clear, dark);
    }
    if (tfMirrors(tf)) flipWinding(shadow, s0);
    return;
  }
  const inner = [tf(-w / 2, -d / 2), tf(w / 2, -d / 2), tf(w / 2, d / 2), tf(-w / 2, d / 2)];
  const outer = [tf(-w / 2 - grow, -d / 2 - grow), tf(w / 2 + grow, -d / 2 - grow), tf(w / 2 + grow, d / 2 + grow), tf(-w / 2 - grow, d / 2 + grow)];
  const P = (p: Vec2) => [p[0], y, p[1]];
  const s0 = shadow.p.length;
  shadow.tri(P(inner[0]), P(inner[1]), P(inner[2]), dark);
  shadow.tri(P(inner[0]), P(inner[2]), P(inner[3]), dark);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    shadow.tri(P(inner[i]), P(outer[i]), P(outer[j]), dark, clear, clear);
    shadow.tri(P(inner[i]), P(outer[j]), P(inner[j]), dark, clear, dark);
  }
  if (tfMirrors(tf)) flipWinding(shadow, s0);
}

/**
 * `still`: a picture of the item (a preview), so a pack's robot vacuum keeps its robot instead of driving it (#645).
 * `gear`: false leaves a rack's gear out (#121: the viewer draws it on its own with pushRackGear, near or far).
 */
export function pushFurniture(buf: GeoBuffer, lines: LineBuffer, shadow: GeoBuffer, f: Furniture, base = 0, still = false, gear = true): void {
  // a mirrored item needs no rewinding here: boxes, lofts and upright cylinders wind themselves (ccw),
  // lying cylinders and the contact shadow rewind themselves when the transform mirrors (#159)
  withColours(buf, f, () => pushUpright(buf, lines, shadow, f, base, still, gear));
}

/** Swap the second and third vertex of every triangle from `from` on (positions, colours, folds, uvs, tiles). */
export function flipWinding(buf: GeoBuffer, from: number): void {
  const swap = (arr: number[] | null, start: number, n: number) => {
    if (!arr) return;
    for (let k = 0; k < n; k++) {
      const i = start + n + k;
      const j = start + 2 * n + k;
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
  };
  for (let i = from; i < buf.p.length; i += 9) {
    const tri = i / 9;
    swap(buf.p, i, 3);
    swap(buf.c, i, 3);
    swap(buf.f, tri * 3, 1);
    swap(buf.uv, tri * 6, 2);
    swap(buf.tile, tri * 6, 2);
  }
}

function pushUpright(buf: GeoBuffer, lines: LineBuffer, shadow: GeoBuffer, f: Furniture, base: number, still = false, gear = true): void {
  // pack items place their parts at `base` themselves; built-in models are drawn on the floor and
  // lifted as a whole (a dryer on the washer, a shelf on the wall), without a shadow on the floor
  // the mount height is absolute: a wall cabinet drawn at 1.45 m moves by the difference (up or down)
  const lift = packItem(f.type) ? 0 : base - builtinBase(f);
  if (packItem(f.type) || Math.abs(lift) < 0.001) return buildFurniture(buf, lines, shadow, f, base, still, gear);
  const p0 = buf.p.length;
  const l0 = lines.p.length;
  const s0 = shadow.p.length;
  buildFurniture(buf, lines, base < 0.05 ? shadow : new GeoBuffer(), f, 0);
  for (let i = p0 + 1; i < buf.p.length; i += 3) buf.p[i] += lift;
  for (let i = l0 + 1; i < lines.p.length; i += 3) lines.p[i] += lift;
  // in the garden the item stands lower than the floor: its shadow goes down with it
  if (base < 0) for (let i = s0 + 1; i < shadow.p.length; i += 3) shadow.p[i] += lift;
}

function buildFurniture(buf: GeoBuffer, lines: LineBuffer, shadow: GeoBuffer, f: Furniture, base: number, still = false, gear = true): void {
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // mirrored: the item's own x runs the other way
  const mx = f.mirror ? -1 : 1;
  const tf: Tf = (x, z) => [f.x + mx * x * c - z * s, f.z + mx * x * s + z * c];
  const b = new Builder(buf, lines, tf);
  const w = Math.max(MIN_SIZE, f.w);
  const d = Math.max(MIN_SIZE, f.d);
  const h = Math.max(0.005, f.h);
  switch (f.type) {
    case "sofa":
      sofa(b, w, d, h, Math.max(1, Math.round((w - 0.4) / 0.62)));
      break;
    case "armchair":
      sofa(b, w, d, h, 1);
      break;
    case "sofa_l":
      cornerSofa(b, w, d, h, false);
      break;
    case "sofa_u":
      cornerSofa(b, w, d, h, true);
      break;
    case "bed":
      bed(b, w, d, h);
      break;
    case "chair":
      chair(b, w, d, h);
      break;
    case "table":
      table(b, w, d, h);
      break;
    case "desk":
      desk(b, w, d, h);
      break;
    case "nightstand":
      cabinet(b, w, d, h, 1, h * 0.72, true);
      b.seg(-w / 2, h * 0.5, d / 2 - 0.02, w / 2, h * 0.5, d / 2 - 0.02, EDGE_FAINT);
      break;
    case "wardrobe":
      cabinet(b, w, d, h, Math.max(2, Math.round(w / 0.5)), h * 0.5);
      break;
    case "shelf":
      shelf(b, w, d, h);
      break;
    case "kitchen":
      kitchen(b, w, d, h);
      break;
    case "fridge":
      fridge(b, w, d, h);
      break;
    case "fridge_smart":
      fridgeSmart(b, w, d, h);
      break;
    case "waste_bin": {
      const c0 = buf.c.length;
      wasteBin(b, w, d, h, binShape(f), binColors(f, householdCountry()));
      // the light looks keep only bright saturated colours: the shading towards the floor made the lower half of a
      // bin fall back to the look's grey (#609), so its coloured parts keep their brightness all the way down
      if (lightLook) keepBright(buf.c, c0);
      break;
    }
    case "mailbox": {
      // like the other built-in wall models it is drawn at its own height (a wall mailbox at 1 m, a bank at 0.75 m)
      const p0 = buf.p.length;
      const l0 = lines.p.length;
      mailbox(b, w, d, h, mailboxShape(f));
      const lift = builtinBase(f);
      for (let i = p0 + 1; i < buf.p.length; i += 3) buf.p[i] += lift;
      for (let i = l0 + 1; i < lines.p.length; i += 3) lines.p[i] += lift;
      if (lift > 0) return; // hangs on the wall: no shadow on the floor
      break;
    }
    case "wifi_ap":
      // under the ceiling or on the wall: lifted by its mount height, no shadow
      wifiAp(b, w, d, h, f.variant === "wall");
      return;
    case "water_heater":
      waterHeater(b, w, d, h, f.variant === "wall");
      if (f.variant === "wall") return;
      break;
    case "wall_switch":
    case "wall_socket": {
      // drawn at its own height like the other built-in wall models; never a shadow on the floor
      const p0 = buf.p.length;
      const l0 = lines.p.length;
      wallPlate(b, w, d, h, gangsOf(f).length, f.type === "wall_socket", f.variant === "outdoor");
      const lift = builtinBase(f);
      for (let i = p0 + 1; i < buf.p.length; i += 3) buf.p[i] += lift;
      for (let i = l0 + 1; i < lines.p.length; i += 3) lines.p[i] += lift;
      return;
    }
    case "awning":
      // drawn with its moving fabric and arms by pushAwning (it runs in and out with its cover)
      return;
    case "stove":
      stove(b, w, d, h);
      break;
    case "sink":
      sink(b, w, d, h);
      break;
    case "bathtub":
      bathtub(b, w, d, h);
      break;
    case "shower":
      shower(b, w, d, h);
      break;
    case "wc":
      wc(b, w, d, h);
      break;
    case "washbasin":
      washbasin(b, w, d, h);
      break;
    case "tv_board":
      tvBoard(b, w, d, h);
      break;
    case "plant":
      plant(b, w, d, h);
      break;
    case "rug":
      rug(b, w, d);
      return; // flat, no contact shadow
    case "stairs":
      stairs(b, w, d, h, !!f.stair_open, f.stair_turn ?? null, f.stair_landing ?? 0, f.stair_top ?? 0);
      break;
    case "stairs_u":
      stairsU(b, w, d, h);
      break;
    case "stairwell":
      return; // only a hole in the floor (see stairHoles in build.ts), nothing to draw
    case "loft_ladder":
      loftLadder(b, w, d, h);
      break;
    case "sideboard":
      sideboard(b, w, d, h);
      break;
    case "dresser":
      dresser(b, w, d, h);
      break;
    case "tall_cabinet":
      cabinet(b, w, d, h, 1, h * 0.5);
      break;
    case "coat_rack":
      coatRack(b, w, d, h);
      break;
    case "bench":
      bench(b, w, d, h, false);
      break;
    case "corner_bench":
      bench(b, w, d, h, true);
      break;
    case "bar_stool":
      barStool(b, w, d, h);
      break;
    case "office_chair":
      officeChair(b, w, d, h);
      break;
    case "stool":
      stool(b, w, d, h);
      break;
    case "kitchen_wall":
      kitchenWall(b, w, d, h);
      return; // hangs on the wall, no shadow on the floor
    case "kitchen_tall":
      kitchenTall(b, w, d, h);
      break;
    case "island":
      island(b, w, d, h);
      break;
    case "worktop":
      // only the 4 cm top at its height, nothing below it (no contact shadow)
      b.box(-w / 2, w / 2, Math.max(0, h - 0.04), h, -d / 2, d / 2, worktop(), worktop(), EDGE_FURN);
      return;
    case "dishwasher":
      dishwasher(b, w, d, h);
      break;
    case "washer":
      laundry(b, w, d, h, false);
      break;
    case "dryer":
      laundry(b, w, d, h, true);
      break;
    case "bunk_bed":
      bunkBed(b, w, d, h);
      break;
    case "table_round":
      roundTable(b, w, d, h);
      break;
    case "coffee_table":
      coffeeTable(b, w, d, h);
      break;
    case "tv_wall":
      tvWall(b, w, d, h);
      return;
    case "neon_sign": {
      // hangs on the wall at its own height: no shadow on the floor
      const p0 = buf.p.length;
      const l0 = lines.p.length;
      neonSign(b, w, d, h);
      const lift = builtinBase(f);
      for (let i = p0 + 1; i < buf.p.length; i += 3) buf.p[i] += lift;
      for (let i = l0 + 1; i < lines.p.length; i += 3) lines.p[i] += lift;
      return;
    }
    case "parking": {
      // only the marking of the spot: a vehicle standing in it is added by the viewer
      const y = 0.012;
      const corners: [number, number][] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
      for (let i = 0; i < 4; i++) b.seg(corners[i][0], y, corners[i][1], corners[(i + 1) % 4][0], y, corners[(i + 1) % 4][1], EDGE_FAINT);
      // an arrow head at the front: the direction the vehicle faces
      b.seg(-w * 0.15, y, d / 2 - 0.45, 0, y, d / 2 - 0.2, EDGE_FURN);
      b.seg(0, y, d / 2 - 0.2, w * 0.15, y, d / 2 - 0.45, EDGE_FURN);
      return;
    }
    case "robot_vacuum":
      // only the dock: the robot itself is drawn (and moved) by the viewer
      b.box(-w * 0.45, w * 0.45, 0, h, -d / 2, -d / 2 + d * 0.3, C.white, C.whiteTop, EDGE_FURN);
      b.box(-w * 0.2, w * 0.2, h * 0.5, h * 0.62, -d / 2 + d * 0.3, -d / 2 + d * 0.31, C.accent);
      return;
    case "radiator":
      radiator(b, w, d, h);
      return; // on the wall, no shadow on the floor
    case "ac_unit":
      acUnit(b, w, d, h);
      return;
    case "inverter":
      inverter(b, w, d, h, f.variant ?? null);
      return;
    case "grid_point":
      gridCabinet(b, w, d, h);
      break;
    case "wallbox":
      wallbox(b, w, d, h);
      return;
    case "pool_pump":
      poolPump(b, w, d, h);
      break;
    case "pool_filter":
      poolFilter(b, w, d, h, f.variant ?? null);
      break;
    case "pool_heat_pump":
      poolHeatPump(b, w, d, h);
      break;
    case "pool_dosing":
      poolDosing(b, w, d, h);
      break;
    case "pool_valve":
      poolValve(b, w, d, h);
      return;
    case "meter":
      meterCabinet(b, w, d, h);
      return;
    case "home_battery":
      homeBattery(b, w, d, h, f.variant ?? null);
      if (f.variant === "wall") return;
      break;
    default: {
      const item = packItem(f.type);
      if (item?.model && !still && ownModelsDrawn) {
        // an own 3D model (#633) is drawn by the models bundle (models/layer.ts), its stand-in too; only its shadow is
        // here. Until that bundle has loaded, its parts below stand in.
        if (base > 0.05) return;
      } else if (item) {
        // a motorised curtain's fabric or a roll-down screen's cloth is drawn with its cover's state (pushPackMotion);
        // a pack's robot vacuum or mower drives around as the viewer's robot (pushPackRobot), only its dock stays here (#645, #605)
        const motion = packMotion(f.type);
        const own = motion ? (p: PackPart) => packMovingPart(motion, p) : isDockedRobot(f.type) && !still ? packRobotPart : null;
        // live parts and fan blades (#466, #1084) are models of their own the viewer moves (pushPackLive); a picture keeps them
        const skip = !still && item.parts.some(isLivePart) ? (p: PackPart) => isLivePart(p) || !!own?.(p) : own;
        packModel(b, item, w, d, h, base, null, null, skip);
        // a rack (#112): ticks on its front rails at every U, and its gear (#113)
        if (item.rack_frame) rackModel(b, item, f, w, d, h, base, gear);
        // items on furniture, walls or ceilings cast no shadow on the floor
        if (base > 0.05) return;
      } else b.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, C.body, C.bodyTop, EDGE_FURN);
    }
  }
  const robot = isDockedRobot(f.type) && !still ? packItem(f.type) : undefined;
  // the robot takes its own shadow along (pushPackRobot, #885): only what of the dock stands on the floor casts one here
  if (robot) partsShadow(shadow, robot.parts.filter((p) => !packRobotPart(p) && p.y < 0.01), tf, w, d, Math.min(0, base));
  else contactShadow(shadow, tf, w, d, f.type === "plant" ? 0.35 : 0.5, roundFootprint(f), Math.min(0, base), crowned(f) ? 0.25 : 1);
}

/** The soft shadow of some parts of a pack item alone, round under a round one; none under next to nothing. */
function partsShadow(shadow: GeoBuffer, parts: readonly PackPart[], tf: Tf, w: number, d: number, ground = 0): void {
  if (!parts.length) return;
  const [x0, x1] = [Math.min(...parts.map((p) => p.x - p.w / 2)) * w, Math.max(...parts.map((p) => p.x + p.w / 2)) * w];
  const [z0, z1] = [Math.min(...parts.map((p) => p.z - p.d / 2)) * d, Math.max(...parts.map((p) => p.z + p.d / 2)) * d];
  if (Math.min(x1 - x0, z1 - z0) < 0.05) return;
  const big = parts.reduce((m, p) => (p.w * p.d > m.w * m.d ? p : m));
  contactShadow(shadow, (x, z) => tf(x + (x0 + x1) / 2, z + (z0 + z1) / 2), x1 - x0, z1 - z0, 0.5, big.shape === "lathe" || (big.shape === "cyl" && (big.axis ?? "y") === "y"), ground);
}

/** The shadow of the built-in robot vacuum, a disc of this radius: it drives with it. */
export function pushRobotShadow(shadow: GeoBuffer, radius: number): void {
  contactShadow(shadow, (x, z) => [x, z], radius * 2, radius * 2, 0.5, true);
}

/**
 * The U marks of a pack rack (rack-frame.ts) at its placed size and the gear in its slots (#113, rack.ts), each drawn
 * from its own recipe (the plan's copy) at its U; nothing for a rack frame that breaks the rules. `gear`: false leaves
 * the gear out (#121).
 */
function rackModel(b: Builder, item: PackItem, f: Furniture, w: number, d: number, h: number, base: number, gear = true): void {
  const frame = readRackFrame(item);
  if (!frame) return;
  const at = rackLayout(frame, w, d, h);
  for (const m of rackMarks(at)) b.box(m.x0, m.x1, base + m.y0, base + m.y1, m.z0, m.z1, C.accent, C.accent);
  if (gear) rackGear(b, f, at, base, true);
}

/**
 * The gear in a rack's slots (rack-local, `at` = rackLayout at the placed size): `detail` every part of every piece
 * from its recipe, else one plain box per piece (gearSlab, #121: a rack seen from afar).
 */
function rackGear(b: Builder, f: Pick<Furniture, "rack">, at: RackLayout, base: number, detail: boolean): void {
  const slots = f.rack?.slots;
  if (!slots?.length) return;
  for (const g of rackContents(at, slots, packItem)) {
    // rear-face gear is turned round (#114), its front to the rack's back
    const gb = g.back ? b.moved(g.x, g.z).rotated(0, 0, 180) : b.moved(g.x, g.z);
    if (detail) packModel(gb, g.item, g.w, g.d, g.h, base + g.y, null);
    else gearSlab(gb, g.item, g.w, g.d, g.h, base + g.y);
  }
}

/**
 * One box over the space a piece of gear's parts fill (#121), in the colours of its biggest part seen from the front,
 * with faint edges: about 12 triangles a piece, whatever its recipe holds.
 */
function gearSlab(b: Builder, item: PackItem, w: number, d: number, h: number, base: number): void {
  const parts = fitParts(item, w, d, h);
  if (!parts.length) return;
  const box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  const reach = (k: number, ...v: number[]) => {
    box[k] = Math.min(box[k], ...v);
    box[k + 1] = Math.max(box[k + 1], ...v);
  };
  let face = parts[0];
  for (const p of parts) {
    // a turned part may reach anywhere in the piece: it counts as the whole piece; a loft's top may stick out
    const loft = p.shape === "loft";
    if (p.rot) reach(0, -0.5, 0.5);
    else reach(0, p.x - p.w / 2, p.x + p.w / 2, ...(loft ? [(p.tx ?? p.x) - (p.tw ?? p.w) / 2, (p.tx ?? p.x) + (p.tw ?? p.w) / 2] : []));
    if (p.rot) reach(2, -0.5, 0.5);
    else reach(2, p.z - p.d / 2, p.z + p.d / 2, ...(loft ? [(p.tz ?? p.z) - (p.td ?? p.d) / 2, (p.tz ?? p.z) + (p.td ?? p.d) / 2] : []));
    reach(4, p.y, p.y + p.h);
    if (p.w * p.h > face.w * face.h) face = p;
  }
  const side = packColor(face.color, false) ?? C.body;
  const top = packColor(face.top, false) ?? packColor(face.color, true) ?? shade(side, 1.25).getHex();
  b.box(box[0] * w, box[1] * w, base + box[4] * h, base + Math.min(h, box[5] * h), box[2] * d, box[3] * d, side, top, EDGE_FAINT);
}

/**
 * A placed rack's gear on its own (#121), placed and turned with the rack: `detail` exactly as pushFurniture draws it
 * inside the rack, else one slab per piece (gearSlab). The viewer keeps each in a mesh of its own per rack and shows the
 * detail only near the camera (rack-lod.ts).
 */
export function pushRackGear(buf: GeoBuffer, lines: LineBuffer, f: Furniture, base: number, detail: boolean): void {
  const item = packItem(f.type);
  const frame = item ? readRackFrame(item) : null;
  if (!frame || !f.rack?.slots?.length) return;
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = f.mirror ? -1 : 1;
  const b = new Builder(buf, lines, (x, z) => [f.x + mx * x * c - z * s, f.z + mx * x * s + z * c]);
  const at = rackLayout(frame, Math.max(MIN_SIZE, f.w), Math.max(MIN_SIZE, f.d), Math.max(0.005, f.h));
  withColours(buf, f, () => rackGear(b, f, at, base, detail));
}

/**
 * The status LEDs of a placed rack's linked gear (#119): a small box in front of each listed slot's panel
 * (rack.ts rackLedSpot), placed and turned with the rack, drawn white for the viewer to colour in place. Returns the
 * triangle range of each slot's LED, so a status change rewrites colours and never this geometry.
 */
export function pushRackLeds(buf: GeoBuffer, f: Pick<Furniture, "type" | "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror" | "rack">, base: number, slotIds: readonly string[]): Map<string, { start: number; end: number }> {
  const out = new Map<string, { start: number; end: number }>();
  const item = packItem(f.type);
  const frame = item ? readRackFrame(item) : null;
  const slots = f.rack?.slots;
  if (!frame || !slots?.length || !slotIds.length) return out;
  const want = new Set(slotIds);
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = f.mirror ? -1 : 1;
  const b = new Builder(buf, new LineBuffer(), (x, z) => [f.x + mx * x * c - z * s, f.z + mx * x * s + z * c]);
  const at = rackLayout(frame, Math.max(MIN_SIZE, f.w), Math.max(MIN_SIZE, f.d), Math.max(0.005, f.h));
  for (const p of rackContents(at, slots, packItem)) {
    if (!want.has(p.slot.id) || out.has(p.slot.id)) continue;
    const led = rackLedSpot(p);
    const r = led.size / 2;
    const start = buf.count;
    b.box(led.x - r, led.x + r, base + led.y - r, base + led.y + r, led.z - r, led.z + r, 0xffffff, 0xffffff);
    out.set(p.slot.id, { start, end: buf.count });
  }
  return out;
}

/**
 * A pack item with parts in a colour of their own ("#rrggbb", a pumpkin's orange): the light looks keep such colours
 * only while bright and strong enough, so these parts are drawn anew on a look change (#609).
 */
export function hasFixedColors(type: string): boolean {
  const item = packItem(type);
  return !!item && (!!item.colors || item.parts.some((p) => p.color?.startsWith("#") || p.top?.startsWith("#")));
}

/**
 * Drawn in colours of its own, which the light looks show in full: a waste bin, a pack item with "#rrggbb" parts, an
 * item with its own role colours (#12). Such items are drawn anew on a look change.
 */
export function hasOwnColours(f: Pick<Furniture, "type" | "colors">): boolean {
  return f.type === "waste_bin" || hasFixedColors(f.type) || COLOUR_ROLES.some((r) => roleColour(f.colors, r));
}

/** How finely curved shells are cut (#252): "low" on the tablet level, which the viewer sets before it builds. */
let shellDetail: ShellDetail = "full";

/** Sets how finely curved shells (#252) are cut from now on; the floors' item cache keys on it (build.ts). */
export function setShellDetail(detail: ShellDetail): void {
  shellDetail = detail;
}

/** How finely curved shells are cut now. */
export function currentShellDetail(): ShellDetail {
  return shellDetail;
}

/** Colour of a pack part: a palette role (so packs follow the look) or "#rrggbb". */
function packColor(value: string | undefined, top: boolean): number | null {
  if (!value) return null;
  if (value.startsWith("#")) return parseInt(value.slice(1), 16);
  const palette = C as Record<string, number>;
  return (top ? palette[`${value}Top`] : undefined) ?? palette[value] ?? null;
}

/**
 * A part drawn all in colours of its own (#602): a "#rrggbb" or a role the item has a colour for, its top as well (no
 * top: its colour's top shade); a part that follows a role with a colour takes that one.
 */
function ownPart(p: PackPart, follow: string | null): boolean {
  const own = (v: string | undefined) => !!v && (v.startsWith("#") || ((COLOUR_ROLES as readonly string[]).includes(v) && (!!roleColour(OWN, v as ColourRole) || (realRoles() && isRealRole(v)))));
  return (!!follow || own(p.color)) && (!p.top || own(p.top));
}

/**
 * Vertex colours from `from` on with the wall colours' mark (#437, palette.ts WALL_TINT): the look's shader takes it off
 * and shows the colour as it is (Realistic turned an own dark green or navy into a pale cream, and kept a bright one
 * only above its signal threshold: bright on top, cream towards the floor).
 */
export function markOwn(c: number[], from: number): void {
  // a stair's colours show in the looks that map every other one, too (#927)
  const mark = KEEPS && !trueColouring() ? CHOSEN_MARK * WALL_TINT : WALL_TINT;
  for (let i = from; i < c.length; i++) c[i] += mark;
}

/** Model of a pack item: its parts scaled to the item's size; glowing parts take `glow` (a lit lamp). */
function packModel(
  b: Builder,
  item: PackItem,
  w: number,
  d: number,
  h: number,
  base: number,
  glow: number | null,
  only: ((p: PackItem["parts"][number]) => boolean) | null = null,
  skip: ((p: PackItem["parts"][number]) => boolean) | null = null,
  /** The item's own width and depth, for the turned parts (`item.size` unless the item is drawn at a size it was fitted to). */
  own: readonly number[] = item.size,
): void {
  const onlyGlow = !!only;
  // an Advent candle's flame burns only from its Sunday on (#598)
  const advent = item.parts.some((p) => p.advent) ? adventCandles() : 4;
  for (const q of partFaces(fitParts(item, w, d, h), w, d, h, item.mount === "ceiling" || item.mount === "wall")) {
    if (skip?.(q)) continue;
    // a link of an own model (#633) stands for a node of the model: it is never drawn as a shape
    if (q.node) continue;
    if (q.advent && q.advent > advent) continue;
    // only some parts (the glowing ones of a speaker, a car's windows), a hair larger so they cover the item's own
    if (only && !only(q)) continue;
    const p = onlyGlow ? { ...q, glow: true, w: q.w + 0.006 / w, d: q.d + 0.006 / d, y: Math.max(0, q.y - 0.002 / h), h: q.h + 0.004 / h } : q;
    const lit = p.glow && glow !== null;
    // a part in a colour of its own that follows a colour role (a gaming chair's red cover, a table's oak top, #478)
    // takes the placed item's colour for that role; without one it keeps its own
    const follow = p.finish && OWN && roleColour(OWN, p.finish) ? p.finish : null;
    // a screen that is off is near black, unless its glass has a colour of its own
    const off = p.screen && p.color === "glass" && !lit && !(OWN && roleColour(OWN, "glass")) ? screenOff() : null;
    const side = off ?? (lit ? glow : ((follow ? packColor(follow, false) : packColor(p.color, false)) ?? C.body));
    // without a top colour, the top is the role's top shade or a little lighter
    const top = off ?? (lit ? glow : follow ? (packColor(follow, true) ?? shade(side, 1.25).getHex()) : (packColor(p.top, false) ?? packColor(p.color, true) ?? shade(side, 1.25).getHex()));
    const y0 = base + p.y * h;
    const y1 = base + Math.min(h, (p.y + p.h) * h);
    const c0 = b.colors.length;
    // "glow" lines are as bright as the wall lines, so a pack item can be drawn like the walls
    const edges = p.edges === "glow" ? EDGE_TOP : p.edges === "faint" ? EDGE_FAINT : p.edges ? EDGE_FURN : null;
    // a turned part draws through a builder whose coordinates turn around the part's centre
    // (a part that keeps its measure when the item is resized turns as it is)
    const bb = p.rot ? (p.fix ? b.rotated(p.x * w, p.z * d, p.rot) : b.rotated(p.x * w, p.z * d, p.rot, own[0] / w || 1, own[1] / d || 1)) : b;
    if (p.shape === "poly" && (p.pts?.length ?? 0) >= 3) {
      // a polygon in the part's own box (fractions of it), pushed along its axis: up (a plate), across x or along z
      // (ported from NeonPlan 3D 4.0.7, MIT, Mastershort)
      const X = (a: number) => (p.x + a * p.w) * w;
      const Z = (c: number) => (p.z + c * p.d) * d;
      const Y = (c: number) => y0 + (c + 0.5) * (y1 - y0);
      const ax = p.axis ?? "y";
      const face = p.pts!.map(([a, c]): [number, number, number] => (ax === "y" ? [X(a), y0, Z(c)] : ax === "z" ? [X(a), Y(c), Z(-0.5)] : [X(-0.5), Y(c), Z(a)]));
      bb.slab(face, ax === "y" ? [0, y1 - y0, 0] : ax === "z" ? [0, 0, p.d * d] : [p.w * w, 0, 0], side, top, edges);
    } else if (p.shape === "cyl" && (p.axis === "x" || p.axis === "z")) {
      bb.lyingCyl(p.axis, p.x * w, p.z * d, y0, y1, p.axis === "x" ? p.w * w : p.d * d, p.axis === "x" ? p.d * d : p.w * w, side, top, 14, edges);
    } else if (p.shape === "cyl") bb.cyl(p.x * w, p.z * d, (Math.min(p.w * w, p.d * d)) / 2, y0, y1, side, top, 14, edges);
    else if (p.shape === "sphere") bb.rings(sphereRings(p.x * w, p.z * d, (p.w * w) / 2, (p.d * d) / 2, y0, y1), side, top, edges);
    else if (p.shape === "lathe") bb.rings(latheRings(p.x * w, p.z * d, (p.w * w) / 2, (p.d * d) / 2, y0, y1, p.profile ?? [[1, 0], [1, 1]]), side, top, edges);
    else if (p.shape === "rbox") {
      const r = (p.round ?? 0.2) * Math.min(p.w * w, p.d * d, y1 - y0);
      bb.rings(roundedBoxRings((p.x - p.w / 2) * w, (p.x + p.w / 2) * w, (p.z - p.d / 2) * d, (p.z + p.d / 2) * d, y0, y1, r), side, top, edges);
    }
    else if (p.shape === "shell") bb.mesh(shellTriangles(p, { cx: p.x * w, cz: p.z * d, w: p.w * w, d: p.d * d, y0, h: y1 - y0 }, shellDetail), side, top, edges);
    else if (p.shape === "loft") {
      const tx = p.tx ?? p.x;
      const tz = p.tz ?? p.z;
      const tw = p.tw ?? p.w;
      const td = p.td ?? p.d;
      bb.loft([(p.x - p.w / 2) * w, (p.x + p.w / 2) * w, (p.z - p.d / 2) * d, (p.z + p.d / 2) * d], [(tx - tw / 2) * w, (tx + tw / 2) * w, (tz - td / 2) * d, (tz + td / 2) * d], y0, y1, side, top, edges);
    } else bb.box((p.x - p.w / 2) * w, (p.x + p.w / 2) * w, y0, y1, (p.z - p.d / 2) * d, (p.z + p.d / 2) * d, side, top, edges);
    if (p.screen) b.screenFrom(c0);
    // a part in a colour of its own keeps it in the light looks down to the ground, like a waste bin (#609): the
    // shading towards the floor would push its lower half under the looks' signal-colour threshold (palette roles
    // follow the look and stay as they are)
    // (in Realistic, the natural styles and Day a part all in colours of its own shows them as they are instead, #602, #877)
    const ownLook = lightLook && !lit && !onlyGlow;
    if (((ownLook && ownColouring()) || (KEEPS && !lit && !onlyGlow)) && (off !== null || ownPart(p, follow))) markOwn(b.colors, c0);
    else if (ownLook && !follow && (p.color?.startsWith("#") || p.top?.startsWith("#"))) keepBright(b.colors, c0);
    // a blue colour of the placed item stays blue on the darker faces in the homely styles (#478)
    else if (ownLook && OWN && naturalPalette()) keepBlue(b.colors, c0);
  }
}

/**
 * A security camera into the lamp buffer: on a wall a small body with a lens looking along +z (turned
 * by `rotation`), on the ceiling a dome hanging at the ceiling height `y`.
 */
export function pushCameraModel(buf: GeoBuffer, model: "camera_wall" | "camera_ceiling", x: number, y: number, z: number, rotation: number, alert = false): void {
  const a = rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const tf: Tf = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c];
  const b = new Builder(buf, new LineBuffer(), tf);
  // red while the camera sees motion
  const body = alert ? 0xb81c2c : 0x1a2640;
  const bodyTop = alert ? 0xf0303f : 0x243660;
  const lens = 0x0b111f;
  if (model === "camera_ceiling") {
    // dome: a flat base and a half-dome below it
    b.cyl(0, 0, 0.07, y - 0.03, y, body, bodyTop, 12);
    b.loft([-0.05, 0.05, -0.05, 0.05], [-0.025, 0.025, -0.025, 0.025], y - 0.1, y - 0.03, lens, body);
    b.cyl(0, 0, 0.012, y - 0.075, y - 0.06, C.accent, C.accent, 6);
    return;
  }
  // wall camera: bracket at the wall (-z), body pointing into the room (+z), lens in front
  b.box(-0.02, 0.02, y - 0.02, y + 0.02, -0.06, -0.03, body, bodyTop);
  b.box(-0.01, 0.01, y - 0.01, y + 0.06, -0.05, -0.03, body, bodyTop);
  b.loft([-0.035, 0.035, -0.03, 0.09], [-0.04, 0.04, -0.03, 0.09], y + 0.02, y + 0.09, body, bodyTop);
  b.lyingCyl("z", 0, 0.1, y + 0.03, y + 0.08, 0.03, 0.05, lens, C.accent, 10);
  b.box(-0.006, 0.006, y + 0.075, y + 0.085, 0.085, 0.09, 0xff3b4f, 0xff3b4f);
}

/**
 * The robot of a pack's robot vacuum (the parts in front of its dock) as a model of its own, centred on the robot
 * and standing on y = 0, facing +z – the viewer drives it around (#645). Returns the robot's radius and height, for
 * the status light on top.
 */
export function pushPackRobot(buf: GeoBuffer, item: PackItem, w: number, d: number, h: number, shadow?: GeoBuffer): { radius: number; top: number } {
  const cz = packRobotCentre(item) * d;
  const tf: Tf = (x, z) => [x, z - cz];
  const b = new Builder(buf, new LineBuffer(), tf);
  packModel(b, item, Math.max(MIN_SIZE, w), Math.max(MIN_SIZE, d), Math.max(0.005, h), 0, null, packRobotPart);
  if (shadow) partsShadow(shadow, item.parts.filter(packRobotPart), tf, w, d);
  let radius = 0;
  let top = 0;
  for (const p of fitParts(item, w, d, h)) {
    if (!packRobotPart(p)) continue;
    const r = Math.min(p.w * w, p.d * d) / 2;
    if (p.shape === "cyl" && r > radius) radius = r;
    top = Math.max(top, Math.min(h, (p.y + p.h) * h));
  }
  return { radius: radius || 0.17, top: top || 0.09 };
}

/** The glowing parts of a pack item that is no lamp (a smart speaker's light ring) in `color`: for the screen layer. */
export function pushPackGlow(buf: GeoBuffer, item: PackItem, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror">, base: number, color: number, pick: (p: PackItem["parts"][number]) => boolean = (p) => !!p.glow): void {
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = f.mirror ? -1 : 1;
  const tf: Tf = (x, z) => [f.x + mx * x * c - z * s, f.z + mx * x * s + z * c];
  packModel(new Builder(buf, new LineBuffer(), tf), item, Math.max(MIN_SIZE, f.w), Math.max(MIN_SIZE, f.d), Math.max(0.005, f.h), base, color, pick);
}

/**
 * The moving parts of a motorised curtain or roll-down screen from a pack (#511), `open` 0 … 1 as its cover reports
 * (open = curtain drawn aside, screen rolled up). The curtain's panels gather towards both ends; the screen's cloth
 * and bar hang from the roller as far as it is down.
 */
export function pushPackMotion(buf: GeoBuffer, item: PackItem, kind: PackMotion, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror" | "variant" | "colors" | "materials">, base: number, open: number): void {
  const parts = packMotionParts(item, kind, open, f.variant === "left" || f.variant === "right" ? f.variant : "both");
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = f.mirror ? -1 : 1;
  const tf: Tf = (x, z) => [f.x + mx * x * c - z * s, f.z + mx * x * s + z * c];
  withColours(buf, f, () => packModel(new Builder(buf, new LineBuffer(), tf), { ...item, parts }, Math.max(MIN_SIZE, f.w), Math.max(MIN_SIZE, f.d), Math.max(0.005, f.h), base, null), item);
}

/** The moving parts of such an item where they are at `open` (in the item's fractions of its size). */
export function packMotionParts(item: PackItem, kind: PackMotion, open: number, side: "both" | "left" | "right" = "both"): PackItem["parts"] {
  const t = Math.min(1, Math.max(0, open));
  const moving = item.parts.filter((p) => packMovingPart(kind, p));
  let parts: PackItem["parts"];
  if (kind === "curtain") {
    // each panel keeps its width and moves outwards: fully open, the panels bunch up in the outer fifth of each half
    parts = moving.map((p) => {
      // x is the part's centre as a share of the width, from -0.5 (left end) to 0.5 (right end, seen from the front);
      // a curtain opening to one side gathers all its panels at that end (#511)
      const edge = side === "left" ? -0.5 : side === "right" ? 0.5 : Math.sign(p.x || 1) * 0.5;
      return { ...p, x: edge - (edge - p.x) * (1 - 0.8 * t) };
    });
  } else if (kind === "blind") {
    // a roof window's blind lies on the slope (a loft from the low edge up to the high one): it keeps its top edge
    // and reaches as far down the slope as it is closed
    const down = Math.max(0.02, 1 - t);
    const up = 1 - down;
    parts = moving.map((p) => {
      // the bottom rectangle moves this far towards the top one
      const along = (bottom: number, upper: number | undefined) => bottom + ((upper ?? bottom) - bottom) * up;
      return { ...p, y: p.y + p.h * up, h: p.h * down, x: along(p.x, p.tx), z: along(p.z, p.tz), w: along(p.w, p.tw), d: along(p.d, p.td) };
    });
  } else {
    // the cloth hangs from its top edge (under the roller) and is as long as the screen is down
    const top = Math.max(...moving.map((p) => p.y + p.h));
    const down = Math.max(0.02, 1 - t);
    parts = moving.map((p) => ({ ...p, y: top - (top - p.y) * down, h: p.h * down }));
  }
  return parts;
}

/** A pack lamp into the lamp buffer: glowing parts in the light's colour (`glow`), or dark when off. */
/**
 * Where a pack lamp's light comes from (#680): the centre of its glowing parts – each weighed by its size, so the
 * glass of a lantern counts more than a small indicator – turned and mirrored like the item, as plan x and z and the
 * height y. Null for an item without glowing parts.
 */
export function packGlowCentre(item: PackItem, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror">, base: number): [number, number, number] | null {
  const w = Math.max(MIN_SIZE, f.w);
  const d = Math.max(MIN_SIZE, f.d);
  const h = Math.max(0.005, f.h);
  let weight = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const p of fitParts(item, w, d, h)) {
    if (!p.glow) continue;
    // a loft's centre lies between its bottom and its top rectangle; a turned part turns around its own centre
    const x = ((p.x + (p.shape === "loft" ? (p.tx ?? p.x) : p.x)) / 2) * w;
    const z = ((p.z + (p.shape === "loft" ? (p.tz ?? p.z) : p.z)) / 2) * d;
    const y0 = p.y * h;
    const y1 = Math.min(h, (p.y + p.h) * h);
    const k = Math.max(1e-6, p.w * w * p.d * d * Math.max(0, y1 - y0));
    weight += k;
    sx += x * k;
    sy += ((y0 + y1) / 2) * k;
    sz += z * k;
  }
  if (!weight) return null;
  const x = sx / weight;
  const z = sz / weight;
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = f.mirror ? -1 : 1;
  return [f.x + mx * x * c - z * s, base + sy / weight, f.z + mx * x * s + z * c];
}

/**
 * The colour of a pack lamp's shade while it is off (#703): its largest glowing part's own colour, or the placed or
 * pack item's colour for the part's role; null for a shade without either.
 */
export function packShadeColor(item: PackItem, colors: RoleColours | null | undefined): number | null {
  const best = shadePart(item);
  if (!best) return null;
  const all = { ...(item.colors as RoleColours | undefined), ...colors };
  const hex = (best.finish && roleColour(all, best.finish)) || (best.color?.startsWith("#") ? best.color : roleColour(all, best.color as ColourRole));
  return hex ? parseInt(hex.slice(1), 16) : null;
}

/** The colour someone chose for this placed lamp's shade (#923), null when it has none: a built-in lamp's is its `fabric`. */
export function chosenShade(item: PackItem | undefined, colors: RoleColours | null | undefined): number | null {
  const part = item && shadePart(item);
  const hex = item ? part && ((part.finish && roleColour(colors, part.finish)) || roleColour(colors, part.color as ColourRole)) : roleColour(colors, "fabric");
  return hex ? parseInt(hex.slice(1), 16) : null;
}

export function pushPackLamp(buf: GeoBuffer, item: PackItem, f: Pick<Furniture, "x" | "z" | "rotation" | "w" | "d" | "h" | "mirror" | "colors" | "materials">, base: number, glow: number, still = false): void {
  const a = f.rotation * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // mirrored: the item's own x runs the other way (the builder rewinds what needs it)
  const mx = f.mirror ? -1 : 1;
  const tf: Tf = (x, z) => [f.x + mx * x * c - z * s, f.z + mx * x * s + z * c];
  // lamps have no outlines: their edges are dropped; a ceiling fan's blades turn as a model of their own (pushPackLive)
  const skip = !still && item.parts.some(isLivePart) ? isLivePart : null;
  withColours(buf, f, () => packModel(new Builder(buf, new LineBuffer(), tf), item, Math.max(MIN_SIZE, f.w), Math.max(MIN_SIZE, f.d), Math.max(0.005, f.h), base, glow, null, skip), item);
}

/** What pushPackLive made: where the model turns (its pivot, in the item's own coordinates), its tie and rest colour. */
export interface LiveModel {
  /** The pivot (x, y, z) in the item's own coordinates (x already mirrored for a mirrored item). */
  pivot: [number, number, number];
  bind: PartBind;
  /** The item's depth (m): a drawer slides a share of it. */
  depth: number;
  /** The item's width (m): a door that slides to a side moves a share of it. */
  width: number;
  /** The item's height (m): a travelling part rises a share of it. */
  height: number;
  /** A part travelling a path (#613): the path in metres in the item's own coordinates, mirrored like the item. */
  track?: PathTrack;
  /** A travelling part: the length of its way (m), which sets its pace; 0 for other kinds. */
  travel: number;
  /** Status lights and glowing parts: drawn white for the viewer to tint; the colour they show with nothing linked. */
  lit: boolean;
  rest: number;
  /** Drawn mirrored (its side hinges turn the other way round). */
  mirrored: boolean;
}

/**
 * One group of live parts of a pack item (#466: same slot, kind, edge and amount; or its fan blades, #1084) as a model
 * of its own about its pivot, in the item's own coordinates (not turned, standing on y = 0; mirrored like the item): a
 * door about its hinge edge at the front, a drawer, a drum or a status light about its middle, a filling tank from its
 * bottom, fan blades about the middle of the blades. The parts take the placed item's colours and materials (#410,
 * #411) and their edges go to `lines`; status lights and glowing parts are drawn white for the viewer to tint. Null when
 * the item has no such group. `base`: where the item stands above the floor (its mount height, m).
 */
export function pushPackLive(buf: GeoBuffer, lines: LineBuffer, item: PackItem, f: Pick<Furniture, "w" | "d" | "h" | "mirror" | "type" | "colors" | "materials">, key: string, base = 0, paint: string | null = null): LiveModel | null {
  const W = Math.max(MIN_SIZE, f.w);
  const D = Math.max(MIN_SIZE, f.d);
  const H = Math.max(0.005, f.h);
  const parts = partFaces(fitParts(item, W, D, H), W, D, H, item.mount === "ceiling" || item.mount === "wall").filter((p) => {
    const b = partBind(p);
    return !!b && liveKey(b) === key;
  }).flatMap((p) => (!paint ? [p] : p.digit ? digitParts(p, Number(paint), W, H) : [{ ...p, color: paint, top: undefined }]));
  if (!parts.length) return null;
  const bind = partBind(parts[0])!;
  const x0 = Math.min(...parts.map((p) => (p.x - p.w / 2) * W));
  const x1 = Math.max(...parts.map((p) => (p.x + p.w / 2) * W));
  const y0 = Math.min(...parts.map((p) => p.y * H));
  const y1 = Math.max(...parts.map((p) => Math.min(1, p.y + p.h) * H));
  const z0 = Math.min(...parts.map((p) => (p.z - p.d / 2) * D));
  const z1 = Math.max(...parts.map((p) => (p.z + p.d / 2) * D));
  let pivot: [number, number, number] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  if (bind.kind === "open") {
    const hinge = bind.hinge ?? "left";
    const [cx, cy] = pivot;
    // a lid (hinge "back") turns about its back edge, at its underside
    pivot = hinge === "left" ? [x0, cy, z1] : hinge === "right" ? [x1, cy, z1] : hinge === "top" ? [cx, y1, z1] : hinge === "back" ? [cx, y0, z0] : [cx, y0, z1];
  } else if (bind.kind === "travel" && bind.fold) {
    // a part that folds up while parked (a stairlift's seat) turns about the top of the edge it folds on, so a seat
    // folds up in front of its backrest, not into it
    const [cx, , cz] = pivot;
    pivot = bind.hinge === "left" ? [x0, y1, cz] : bind.hinge === "right" ? [x1, y1, cz] : [cx, y1, z0];
  } else if (bind.kind === "level") pivot = [pivot[0], y0, pivot[2]];
  else if (bind.slot === "~fan") {
    // fan blades turn about the middle of the blades (their hub), at their height
    const mean = (g: (p: PackPart) => number) => parts.reduce((s, p) => s + g(p), 0) / parts.length;
    pivot = [mean((p) => p.x) * W, mean((p) => p.y + p.h / 2) * H, mean((p) => p.z) * D];
  }
  const hand = parts[0].hand;
  if (hand) pivot = [hand.x * W, hand.y * H, pivot[2]];
  const lit = bind.kind === "digit" || bind.kind === "blink" || bind.kind === "glow";
  // mirrored, the item's own x runs the other way (the builder rewinds what needs it)
  const mx = f.mirror ? -1 : 1;
  const [px, py, pz] = pivot;
  // the edges move with the part (a neon door keeps its outline); a status light has none
  const b = new Builder(buf, lit ? new LineBuffer() : lines, (x, z) => [mx * (x - px), z - pz]);
  const drawn = { ...item, size: [W, D, H] as [number, number, number], parts: lit ? parts.map((p) => ({ ...p, glow: true })) : parts };
  // the parts are fitted already: drawn at the size they were fitted to
  // drawn about its pivot, so shaded by its height above the floor (`base`: the item's mount height) like the item
  buf.lift = base + py;
  try {
    withColours(buf, f, () => packModel(b, drawn, W, D, H, -py, lit ? 0xffffff : null, null, null, item.size), item);
  } finally {
    buf.lift = 0;
  }
  // its own colour: what a status light or a glowing part shows while no entity is linked
  const rest = withColours(new GeoBuffer(), f, () => packColor(parts[0].color, false) ?? 0xffffff, item);
  const track = bind.kind === "travel" && bind.path?.length ? pathTrack(bind.path, W, H, D, mx < 0) : undefined;
  const run = bind.run ?? [0, 0, 0];
  const travel = bind.kind !== "travel" ? 0 : track ? track.length : Math.hypot(run[0] * W, run[1] * H, run[2] * D);
  return { pivot: [mx * px, py, pz], bind, depth: D, width: W, height: H, lit, rest, mirrored: mx < 0, travel, ...(track ? { track } : {}) };
}
