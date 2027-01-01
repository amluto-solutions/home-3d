// The live parts of pack items in the 3D view (#466) and their fan blades (#1084): a model per item and group (slot
// and kind, see live-parts.ts) at its pivot, in its floor's own wall and line materials (so it takes the look, the
// realistic style and the floor's fading like the rest of the item), moved towards the value its entity gives: doors
// swing, drawers slide, ovens and dishwashers fold down, drums and fans turn, levels fill, status lights show ok, off or
// a fault (a fault pulses). Without an entity a part stands as drawn. Nothing is drawn per frame unless something moves.
// Ported from NeonPlan 3D 3.4.0 (MIT, Mastershort): the poses and the value steps; the class around them is our own.

import { pulled } from "./depth.ts";
import { Color, Group, LineSegments, Mesh, MeshBasicMaterial, SRGBColorSpace, type Material } from "three";
import type { Floor } from "../model.ts";
import { mountBase, packItem, packsVersion } from "../packs.ts";
import { FAN_SLOT, foldShare, hasLiveParts, liveGroups, pathAt, travelStep, travelTop, type GlowTint } from "../live-parts.ts";
import { BLANK } from "../clock-hands.ts";
import { spinEase, sweepStep, type SweepState } from "../live-fx.ts";
import { pushPackLive, type LiveModel } from "./furniture.ts";
import { DEG, GeoBuffer, LineBuffer } from "./geo.ts";

/** What a floor of the view lends the live parts: its plan, its group and its materials. */
export interface LiveFloor {
  floor: Floor;
  group: Group;
  materials: { wall: Material; lines: Material };
}

interface LivePart {
  group: Group;
  mesh: Mesh;
  edges: LineSegments | null;
  /** Its own material (status lights and glowing parts are tinted), else null: the floor's wall material. */
  mat: MeshBasicMaterial | null;
  model: LiveModel;
  floor: LiveFloor;
  /** Its height above the floor (left out above cut walls). */
  y: number;
  furnitureId: string;
  /** The item stays whole in the cut view (Furniture.uncut): shown above cut walls too. */
  uncut: boolean;
  sig: string;
  /** Where it goes and where it is: 0–1, -1 (a fault), NaN (no entity: as drawn). */
  target: number;
  value: number;
  /** A travelling part's speed (shares of its way a second, signed): it speeds up and slows down (#613). */
  speed: number;
  /** A glowing part's linked light while it is on (#616): its colour and level; null: the part's own colour. */
  tint: GlowTint | null;
  /** The item's own turn about the upright (radians) and its middle on the floor, which a fan head sweeps from (#622). */
  rot: number;
  cx: number;
  cz: number;
  /** A fan's head (#622): its swing; the head's turn now (radians). */
  swing: SweepState | null;
  yaw: number;
  /** The item's sweeping head, which the item's fan blades turn with (#622); null for parts that do not sweep. */
  head: LivePart | null;
  /** A filament reel's colour (#658), or the digit a clock shows; null: as drawn. */
  paint: string | null;
}

/** About a second from closed to open. */
const SPEED = 1.6;
/** A clock's hand: turns a second while it goes to another time; a minute is one short tick. */
const HAND_SPEED = 0.5;

export class LiveParts {
  private parts = new Map<string, LivePart>();
  private values = new Map<string, number>();
  private tints = new Map<string, GlowTint>();
  private last = 0;
  /** The last sync once more, for a filament reel of another colour (#658): only that reel is built again. */
  private again: (() => void) | null = null;
  /** The sweeping fan heads (#622), stepped first so their blades follow them in the same frame. */
  private heads: LivePart[] = [];

  /** The parts of these floors a press can meet. */
  pickables(floors: readonly unknown[]): Mesh[] {
    return [...this.parts.values()].filter((p) => p.group.visible && floors.includes(p.floor)).map((p) => p.mesh);
  }

  /** Any live part in the view. */
  get size(): number {
    return this.parts.size;
  }

  /**
   * The values by "<furniture id>|<group key>" (live-values.ts); the parts move towards them. `tints`: the linked
   * lights of glowing parts (#616); only the material's colour changes on the next step, nothing is rebuilt.
   */
  setValues(values: Map<string, number>, tints: Map<string, GlowTint> = new Map()): void {
    this.values = values;
    this.tints = tints;
    for (const [id, p] of this.parts) {
      const v = values.get(id) ?? NaN;
      if ((p.model.bind.kind === "reel" && reelPaint(tints.get(id)) !== p.paint && v !== 0) || (p.model.bind.kind === "digit" && digitFace(v) !== p.paint)) {
        this.again?.();
        break;
      }
    }
    for (const [id, p] of this.parts) {
      p.target = values.get(id) ?? NaN;
      // a light turning off fades out in its own colour: its last tint stays until it is dim (at off the tint is moot)
      p.tint = tints.get(id) ?? (p.target <= 0 ? p.tint : null);
    }
    this.last = 0;
  }

  /**
   * The models for the floors' pack items with live parts: built where missing, rebuilt when the item, its place, size
   * or colours, the look (`look`) or the floor view changed, dropped for items that are gone. Cheap when nothing lives.
   * `build` wraps the making of a model: the live parts are drawn with plain vertex colours outside the look's shader,
   * so under a zoom style the view builds them in the near palette, not the far one (#1259).
   */
  sync(floors: readonly LiveFloor[], look: string, build: <T>(make: () => T) => T = (make) => make()): void {
    this.again = () => this.sync(floors, look, build);
    const seen = new Set<string>();
    const version = packsVersion();
    for (const fv of floors) {
      for (const f of fv.floor.furniture) {
        if (!f.type.startsWith("pack:")) continue;
        const item = packItem(f.type);
        // an own model's links (#633) move its nodes (own-models.ts)
        if (!item || !hasLiveParts(item) || item.model) continue;
        const base = mountBase(fv.floor, f);
        const sig = [f.x, f.z, f.rotation, f.w, f.d, f.h, f.mirror ? 1 : 0, f.uncut ? 1 : 0, base, look, version, JSON.stringify(f.colors ?? null), JSON.stringify(f.materials ?? null)].join("|");
        for (const [key, { bind }] of liveGroups(item.parts)) {
          const id = `${f.id}|${key}`;
          seen.add(id);
          let part = this.parts.get(id);
          // a rebuilt fan keeps its blades' speed and its head's swing (#622): a new look is no jump
          const was = part;
          // a reel has its filament's colour (#658); an emptied one keeps its last while it goes
          const paint = bind.kind === "digit" ? digitFace(this.values.get(id) ?? NaN) : bind.kind !== "reel" ? null : part && this.values.get(id) === 0 ? part.paint : reelPaint(this.tints.get(id));
          if (part && (part.sig !== sig || part.floor !== fv || part.paint !== paint)) {
            this.drop(part);
            this.parts.delete(id);
            part = undefined;
          }
          if (!part) {
            const buf = new GeoBuffer();
            const lines = new LineBuffer();
            const model = build(() => pushPackLive(buf, lines, item, f, key, base, paint));
            if (!model) continue;
            // back by the same slope as the furniture it is part of: a dark middle on a glowing ring stays in front of it
            const mat = model.lit ? new MeshBasicMaterial({ vertexColors: true, ...pulled(1, -2) }) : null;
            const mesh = new Mesh(buf.geometry(), mat ?? fv.materials.wall);
            const edges = lines.p.length ? new LineSegments(lines.geometry(), fv.materials.lines) : null;
            // a press takes the item by them too: the leaves of a shutter are most of it
            mesh.userData = { modelItem: f.id, floorId: fv.floor.id };
            if (edges) mesh.add(edges);
            const inner = new Group();
            inner.add(mesh);
            inner.position.set(model.pivot[0], model.pivot[1], model.pivot[2]);
            const group = new Group();
            group.add(inner);
            group.position.set(f.x, base, f.z);
            group.rotation.y = -(f.rotation * DEG);
            const target = this.values.get(id) ?? NaN;
            // a new part shows where its entity is at once, it does not swing there
            const sweeps = model.bind.kind === "sweep";
            part = { group, mesh, edges, mat, model, floor: fv, y: base + model.pivot[1], furnitureId: f.id, uncut: !!f.uncut, sig, target, value: target, speed: 0, tint: this.tints.get(id) ?? null, rot: group.rotation.y, cx: f.x, cz: f.z, swing: sweeps ? { phase: 0, rate: 0 } : null, yaw: 0, head: null, paint };
            if (was && was.model.bind.kind === model.bind.kind && (model.bind.kind === "spin" || model.bind.kind === "sweep")) {
              part.value = was.value;
              part.swing = was.swing;
              part.yaw = was.yaw;
            }
            if (was && bind.kind === "reel") part.value = was.value;
            this.parts.set(id, part);
            pose(part, 0);
          }
        }
      }
    }
    for (const [id, p] of this.parts) {
      if (seen.has(id)) continue;
      this.drop(p);
      this.parts.delete(id);
    }
    // a fan's blades sweep with its head (#622): every fan part of an item follows the item's sweeping head
    const byItem = new Map<string, LivePart>();
    for (const p of this.parts.values()) if (p.swing) byItem.set(p.furnitureId, p);
    this.heads = [...byItem.values()];
    for (const p of this.parts.values()) p.head = !p.swing && p.model.bind.slot === FAN_SLOT ? (byItem.get(p.furnitureId) ?? null) : null;
    this.last = 0;
  }

  /**
   * One frame: each part into its floor's group, hidden above cut walls (`cutWalls`) or with its item (`hidden`), moved
   * a step towards its value. `moving`: a door or drawer is on its way (frames at full rate); `turning`: blades or a
   * drum turn or a fault pulses (the slower frames of turning fans).
   */
  step(now: number, floors: ReadonlyMap<string, LiveFloor>, cutWalls: boolean, hidden: ReadonlySet<string>, still = false): { moving: boolean; turning: boolean } {
    if (!this.parts.size) return { moving: false, turning: false };
    const dt = this.last ? Math.min(0.2, (now - this.last) / 1000) : 0;
    this.last = now;
    let moving = false;
    let turning = false;
    // fan heads first (#622): a head sweeps like a pendulum while its fan oscillates and stops where it is when it no
    // longer does; with reduced motion it stands
    for (const h of this.heads) {
      const swing = h.swing!;
      if (still) swing.rate = 0;
      const on = !still && h.target > 0;
      h.yaw = sweepStep(swing, on, dt);
      if (on || swing.rate > 0) turning = true;
    }
    for (const p of this.parts.values()) {
      const fv = floors.get(p.floor.floor.id);
      if (!fv || fv !== p.floor) {
        p.group.removeFromParent();
        continue;
      }
      if (p.group.parent !== fv.group) fv.group.add(p.group);
      p.group.visible = !hidden.has(p.furnitureId) && !(cutWalls && !p.uncut && p.y > Math.min(fv.floor.cut_height, fv.floor.height));
      const b = p.model.bind;
      const head = p.swing ? p : p.head;
      if (head) {
        // the head turns about its stand's pole: the upright line at its share of the item's depth from the middle
        const a = (head.model.bind.amount ?? 0) * head.model.depth;
        const turned = p.rot + head.yaw;
        p.group.rotation.y = turned;
        p.group.position.x = p.cx + a * (Math.sin(p.rot) - Math.sin(turned));
        p.group.position.z = p.cz + a * (Math.cos(p.rot) - Math.cos(turned));
      }
      if (b.kind === "sweep") continue;
      if (b.kind === "spin") {
        // blades speed up and coast down, and a fan put in reverse runs down and up the other way (#622): p.value is
        // the speed they turn at now (signed), easing towards the fan's
        const want = Number.isNaN(p.target) ? 0 : p.target;
        p.value = spinEase(Number.isNaN(p.value) ? 0 : p.value, want, dt);
        // a fan just switched on turns from the next frame (this one has no time yet)
        if (want !== 0) turning = true;
        if (p.value !== 0) {
          turning = true;
          // turns a minute at full speed (default one a second); a desk fan's blades turn faster than a ceiling fan's
          const rate = ((b.amount ?? (b.axis === "z" && b.slot === "~fan" ? 150 : 60)) / 60) * Math.PI * 2;
          const turn = p.value * rate * dt;
          if (b.axis === "x") p.mesh.rotation.x -= turn;
          else if (b.axis === "z") p.mesh.rotation.z -= turn;
          else p.mesh.rotation.y -= turn;
        }
        continue;
      }
      if (b.kind === "digit") p.value = p.target;
      if (b.kind === "hand") {
        // a clock's hand takes the short way round, so it passes 12 without running back
        if (Number.isNaN(p.target) || Number.isNaN(p.value)) p.value = p.target;
        const way = ((((p.target - p.value + 0.5) % 1) + 1) % 1) - 0.5;
        if (Math.abs(way) > 1e-6) {
          const step = dt * HAND_SPEED;
          p.value = Math.abs(way) <= step ? p.target : p.value + Math.sign(way) * step;
          moving = true;
        }
        pose(p, now);
        continue;
      }
      if (Number.isNaN(p.target) !== Number.isNaN(p.value)) {
        // linked or unlinked: straight to rest (closed, full) or to its value from there
        p.value = Number.isNaN(p.target) ? NaN : b.kind === "level" || b.kind === "reel" ? 1 : 0;
        moving = true;
      }
      if ((b.kind === "travel" || b.kind === "open") && !Number.isNaN(p.target) && (p.value !== p.target || p.speed !== 0)) {
        // a stairlift or a lift's car speeds up, goes at about 0.6 m a second (at least four seconds end to end) and
        // slows down to a stop: never a jump, never a sudden halt (#613); a door or a valve's lever swings the same way (#627)
        [p.value, p.speed] = travelStep(p.value, p.speed, p.target, dt, b.kind === "open" ? SPEED : travelTop(p.model.travel));
        moving = true;
      } else if (!Number.isNaN(p.target) && p.value !== p.target) {
        const step = dt * SPEED;
        p.value = Math.abs(p.target - p.value) <= step || b.kind === "blink" ? p.target : p.value + Math.sign(p.target - p.value) * step;
        moving = true;
      }
      if (b.kind === "blink" && p.value < -0.5) turning = true;
      // a burning flame keeps the frames coming, like a pulsing fault
      if (b.kind === "glow" && b.flicker && p.value > 0) turning = true;
      pose(p, now);
    }
    if (!moving && !turning) this.last = 0;
    return { moving, turning };
  }

  /** Takes every model out of the scene (the floors are cleared); the next step puts back those whose floor stays. */
  detach(): void {
    for (const p of this.parts.values()) p.group.removeFromParent();
  }

  dispose(): void {
    for (const p of this.parts.values()) this.drop(p);
    this.parts.clear();
    this.heads = [];
  }

  private drop(p: LivePart): void {
    p.group.removeFromParent();
    p.mesh.geometry.dispose();
    p.edges?.geometry.dispose();
    p.mat?.dispose();
  }
}

/** The digit a clock shows, as what its model is built for; an empty one is the eight that is not shown. */
const digitFace = (v: number): string | null => (Number.isNaN(v) ? null : String(v));

/** A reel's colour from the tint its slot gives it (live-values.ts), as "#rrggbb"; null without one. */
function reelPaint(t: GlowTint | undefined): string | null {
  return t?.color ? `#${t.color.map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("")}` : null;
}

/** The colour of a status light at its value (live-values.ts bindValue): green, grey, red (steady or, for a fault, pulsing) or amber. */
export function blinkColour(v: number): number {
  return v > 2.5 ? 0xffb02e : v > 1.5 ? 0xff3b4f : v > 0.5 ? 0x3dff8a : v < -0.5 ? 0xff3b4f : 0x39414f;
}

const TINT = new Color();

/**
 * A glowing part's colour into `c` at `on` (0–1, its fade from off to on): its own colour `rest`, dim (0.22) while off
 * and full while on; with a linked light's `tint` (#616) it turns to the light's colour (when it reports one) and its
 * brightness sets how bright it is on (0.3 at the dimmest, 1 at full), never darker than off. No new objects.
 */
export function glowColour(c: Color, rest: number, on: number, tint: GlowTint | null): Color {
  c.setHex(rest);
  if (!tint) return c.multiplyScalar(0.22 + 0.78 * on);
  if (tint.color) c.lerp(TINT.setRGB(tint.color[0], tint.color[1], tint.color[2], SRGBColorSpace), on);
  // lightGlow's level is 0.2 + 0.8 * sqrt(brightness): back to sqrt(brightness), the perceived share
  const lit = 0.3 + 0.7 * Math.max(0, Math.min(1, (tint.level - 0.2) / 0.8));
  return c.multiplyScalar(0.22 + (lit - 0.22) * on);
}

/**
 * How far a flame dips at `now` (0 to 1): three waves at odd rates, so it never repeats visibly; `at` (the part's pivot)
 * sets each flame's phase, so the flames of one item do not waver in step.
 */
export function flicker(now: number, at: readonly number[]): number {
  const s = (at[0] ?? 0) * 7.3 + (at[1] ?? 0) * 3.1 + (at[2] ?? 0) * 5.7;
  const w = 0.5 * Math.sin(now / 83 + s) + 0.3 * Math.sin(now / 37 + 2.1 * s) + 0.2 * Math.sin(now / 151 + 3.7 * s);
  return 0.5 + 0.5 * w;
}

/** A live part at its value: turned open, slid out, filled, tinted. */
export function pose(p: Pick<LivePart, "mesh" | "mat" | "model" | "value"> & { tint?: GlowTint | null }, now: number): void {
  const { bind: b, rest } = p.model;
  const m = p.mesh;
  // no entity linked: the part as the item was drawn (closed, full, in its own colour)
  if (Number.isNaN(p.value)) {
    if (b.kind !== "spin") m.rotation.set(0, 0, 0);
    m.position.set(0, 0, 0);
    if (p.model.track) travelAlong(m, p.model, 0);
    m.scale.set(1, 1, 1);
    m.visible = true;
    p.mat?.color.setHex(rest);
    return;
  }
  const v = p.value;
  // a mirrored item's x runs the other way: its side hinges turn the other way round
  const side = p.model.mirrored ? -1 : 1;
  switch (b.kind) {
    case "open": {
      const a = (b.amount ?? 95) * DEG * Math.max(0, Math.min(1, v));
      const hinge = b.hinge ?? "left";
      if (hinge === "left") m.rotation.set(0, -a * side, 0);
      else if (hinge === "right") m.rotation.set(0, a * side, 0);
      else if (hinge === "top" || hinge === "back") m.rotation.set(-a, 0, 0);
      else m.rotation.set(a, 0, 0);
      break;
    }
    case "slide": {
      const run = Math.max(0, Math.min(1, v)) * (b.amount ?? 0.45);
      // out to the front, or sideways (a sliding door): left and right as the recipe says, turned round for a mirrored item
      if (b.to) m.position.x = run * p.model.width * (b.to === "left" ? -1 : 1) * side;
      else m.position.z = run * p.model.depth;
      break;
    }
    case "travel": {
      // along its run (the item's x the other way round when mirrored), or along its path turning as the path does;
      // folded up about the top of its hinge edge at either end
      const t = Math.max(0, Math.min(1, v));
      if (p.model.track) travelAlong(m, p.model, t);
      else {
        const run = b.run ?? [0, 0, 0];
        m.position.set(run[0] * t * p.model.width * side, run[1] * t * p.model.height, run[2] * t * p.model.depth);
      }
      const a = (b.fold ?? 0) * DEG * foldShare(t);
      if (b.hinge === "left") m.rotation.set(0, 0, a * side);
      else if (b.hinge === "right") m.rotation.set(0, 0, -a * side);
      else m.rotation.set(-a, 0, 0);
      break;
    }
    case "level":
      m.scale.y = Math.max(0.02, Math.min(1, v));
      break;
    case "reel": {
      // a filament reel (#658): as thick about its axis as it is full; an empty slot shows none
      const s = Math.max(0.01, Math.min(1, v));
      m.visible = v > 0.01;
      m.scale.set(b.axis === "x" ? 1 : s, b.axis === "y" || !b.axis ? 1 : s, b.axis === "z" ? 1 : s);
      break;
    }
    case "blink": {
      // fine: green; off: a dim grey; a fault: red, pulsing; armed away: steady red; armed at home or unlocked: amber (#606)
      p.mat?.color.setHex(blinkColour(v));
      if (v < -0.5) p.mat?.color.multiplyScalar(0.55 + 0.45 * Math.abs(Math.sin(now / 350)));
      break;
    }
    case "glow": {
      // its own colour, dim while off and full while on; a flame (`flicker`, #608) wavers while it burns. A linked light
      // that is on (#616) lends its colour (when it reports one) and its brightness, as the built-in lamps show it
      const on = Math.max(0, Math.min(1, v));
      const wave = b.flicker && on > 0 ? 1 - 0.3 * on * flicker(now, p.model.pivot) : 1;
      if (p.mat) glowColour(p.mat.color, rest, on, p.tint ?? null).multiplyScalar(wave);
      break;
    }
    case "tilt": {
      // a louvre (#609) turns about its own middle, about its length (x) or across it (z), as its cover opens
      const a = (b.amount ?? 90) * DEG * Math.max(0, Math.min(1, v));
      if (b.axis === "z") m.rotation.set(0, 0, -a * side);
      else m.rotation.set(-a, 0, 0);
      break;
    }
    case "hand":
      // clockwise seen from the front, from the angle it is drawn at (the other way round in a mirrored item)
      m.rotation.set(0, 0, -(v * 360 - (b.amount ?? 0) * side) * DEG);
      break;
    case "digit":
      m.visible = v < BLANK;
      p.mat?.color.setHex(rest);
      break;
    case "spin":
    case "sweep":
      break;
  }
}

/**
 * A part travelling a path (#613) at `t`: the model's pivot group (the mesh's parent) is carried so that the path's
 * first point of the part is at the path's point for `t`, turned about the upright through it by the change in heading
 * (eased, pathAt). The mesh itself only folds, about its own pivot, so a folded seat turns with its carriage.
 */
function travelAlong(m: Mesh, model: LiveModel, t: number): void {
  const inner = m.parent;
  const tr = model.track;
  if (!inner || !tr || !tr.pts.length) return;
  const [x0, y0, z0, h0] = tr.pts[0];
  const [x, y, z, h] = pathAt(tr, t);
  const a = h - h0;
  const [cx, cy, cz] = model.pivot;
  const vx = cx - x0;
  const vz = cz - z0;
  const c = Math.cos(a);
  const s = Math.sin(a);
  inner.position.set(x + vx * c + vz * s, cy + y - y0, z - vx * s + vz * c);
  inner.rotation.set(0, a, 0);
}
