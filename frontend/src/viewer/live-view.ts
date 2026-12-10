// The live parts of pack items in the 3D view (#466) and their fan blades (#1084): a model per item and group (slot
// and kind, see live-parts.ts) at its pivot, in its floor's own wall and line materials (so it takes the look, the
// realistic style and the floor's fading like the rest of the item), moved towards the value its entity gives: doors
// swing, drawers slide, ovens and dishwashers fold down, drums and fans turn, levels fill, status lights show ok, off or
// a fault (a fault pulses). Without an entity a part stands as drawn. Nothing is drawn per frame unless something moves.
// Ported from NeonPlan 3D 3.4.0 (MIT, Mastershort): the poses and the value steps; the class around them is our own.

import { Group, LineSegments, Mesh, MeshBasicMaterial, type Material } from "three";
import type { Floor } from "../model.ts";
import { mountBase, packItem, packsVersion } from "../packs.ts";
import { foldShare, hasLiveParts, liveGroups, pathAt, travelStep, travelTop } from "../live-parts.ts";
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
  sig: string;
  /** Where it goes and where it is: 0–1, -1 (a fault), NaN (no entity: as drawn). */
  target: number;
  value: number;
  /** A travelling part's speed (shares of its way a second, signed): it speeds up and slows down (#613). */
  speed: number;
}

/** About a second from closed to open. */
const SPEED = 1.6;

export class LiveParts {
  private parts = new Map<string, LivePart>();
  private values = new Map<string, number>();
  private last = 0;

  /** Any live part in the view. */
  get size(): number {
    return this.parts.size;
  }

  /** The values by "<furniture id>|<group key>" (live-values.ts); the parts move towards them. */
  setValues(values: Map<string, number>): void {
    this.values = values;
    for (const [id, p] of this.parts) p.target = values.get(id) ?? NaN;
    this.last = 0;
  }

  /**
   * The models for the floors' pack items with live parts: built where missing, rebuilt when the item, its place, size
   * or colours, the look (`look`) or the floor view changed, dropped for items that are gone. Cheap when nothing lives.
   * `build` wraps the making of a model: the live parts are drawn with plain vertex colours outside the look's shader,
   * so under a zoom style the view builds them in the near palette, not the far one (#1259).
   */
  sync(floors: readonly LiveFloor[], look: string, build: <T>(make: () => T) => T = (make) => make()): void {
    const seen = new Set<string>();
    const version = packsVersion();
    for (const fv of floors) {
      for (const f of fv.floor.furniture) {
        if (!f.type.startsWith("pack:")) continue;
        const item = packItem(f.type);
        if (!item || !hasLiveParts(item)) continue;
        const base = mountBase(fv.floor, f);
        const sig = [f.x, f.z, f.rotation, f.w, f.d, f.h, f.mirror ? 1 : 0, base, look, version, JSON.stringify(f.colors ?? null), JSON.stringify(f.materials ?? null)].join("|");
        for (const key of liveGroups(item.parts).keys()) {
          const id = `${f.id}|${key}`;
          seen.add(id);
          let part = this.parts.get(id);
          if (part && (part.sig !== sig || part.floor !== fv)) {
            this.drop(part);
            this.parts.delete(id);
            part = undefined;
          }
          if (!part) {
            const buf = new GeoBuffer();
            const lines = new LineBuffer();
            const model = build(() => pushPackLive(buf, lines, item, f, key, base));
            if (!model) continue;
            const mat = model.lit ? new MeshBasicMaterial({ vertexColors: true }) : null;
            const mesh = new Mesh(buf.geometry(), mat ?? fv.materials.wall);
            const edges = lines.p.length ? new LineSegments(lines.geometry(), fv.materials.lines) : null;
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
            part = { group, mesh, edges, mat, model, floor: fv, y: base + model.pivot[1], furnitureId: f.id, sig, target, value: target, speed: 0 };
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
    this.last = 0;
  }

  /**
   * One frame: each part into its floor's group, hidden above cut walls (`cutWalls`) or with its item (`hidden`), moved
   * a step towards its value. `moving`: a door or drawer is on its way (frames at full rate); `turning`: blades or a
   * drum turn or a fault pulses (the slower frames of turning fans).
   */
  step(now: number, floors: ReadonlyMap<string, LiveFloor>, cutWalls: boolean, hidden: ReadonlySet<string>): { moving: boolean; turning: boolean } {
    if (!this.parts.size) return { moving: false, turning: false };
    const dt = this.last ? Math.min(0.2, (now - this.last) / 1000) : 0;
    this.last = now;
    let moving = false;
    let turning = false;
    for (const p of this.parts.values()) {
      const fv = floors.get(p.floor.floor.id);
      if (!fv || fv !== p.floor) {
        p.group.removeFromParent();
        continue;
      }
      if (p.group.parent !== fv.group) fv.group.add(p.group);
      p.group.visible = !hidden.has(p.furnitureId) && !(cutWalls && p.y > Math.min(fv.floor.cut_height, fv.floor.height));
      const b = p.model.bind;
      if (b.kind === "spin") {
        p.value = p.target;
        if (p.target > 0) {
          turning = true;
          // turns a minute at full speed (default one a second); a desk fan's blades turn faster than a ceiling fan's
          const rate = ((b.amount ?? (b.axis === "z" && b.slot === "~fan" ? 150 : 60)) / 60) * Math.PI * 2;
          const turn = p.target * rate * dt;
          if (b.axis === "x") p.mesh.rotation.x -= turn;
          else if (b.axis === "z") p.mesh.rotation.z -= turn;
          else p.mesh.rotation.y -= turn;
        }
        continue;
      }
      if (Number.isNaN(p.target) !== Number.isNaN(p.value)) {
        // linked or unlinked: straight to rest (closed, full) or to its value from there
        p.value = Number.isNaN(p.target) ? NaN : b.kind === "level" ? 1 : 0;
        moving = true;
      }
      if (b.kind === "travel" && !Number.isNaN(p.target) && (p.value !== p.target || p.speed !== 0)) {
        // a stairlift or a lift's car speeds up, goes at about 0.6 m a second (at least four seconds end to end) and
        // slows down to a stop: never a jump, never a sudden halt (#613)
        [p.value, p.speed] = travelStep(p.value, p.speed, p.target, dt, travelTop(p.model.travel));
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
  }

  private drop(p: LivePart): void {
    p.group.removeFromParent();
    p.mesh.geometry.dispose();
    p.edges?.geometry.dispose();
    p.mat?.dispose();
  }
}

/** The colour of a status light at its value (live-values.ts bindValue): green, grey, red (steady or, for a fault, pulsing) or amber. */
export function blinkColour(v: number): number {
  return v > 2.5 ? 0xffb02e : v > 1.5 ? 0xff3b4f : v > 0.5 ? 0x3dff8a : v < -0.5 ? 0xff3b4f : 0x39414f;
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
export function pose(p: Pick<LivePart, "mesh" | "mat" | "model" | "value">, now: number): void {
  const { bind: b, rest } = p.model;
  const m = p.mesh;
  // no entity linked: the part as the item was drawn (closed, full, in its own colour)
  if (Number.isNaN(p.value)) {
    if (b.kind !== "spin") m.rotation.set(0, 0, 0);
    m.position.set(0, 0, 0);
    if (p.model.track) travelAlong(m, p.model, 0);
    m.scale.y = 1;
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
    case "blink": {
      // fine: green; off: a dim grey; a fault: red, pulsing; armed away: steady red; armed at home or unlocked: amber (#606)
      p.mat?.color.setHex(blinkColour(v));
      if (v < -0.5) p.mat?.color.multiplyScalar(0.55 + 0.45 * Math.abs(Math.sin(now / 350)));
      break;
    }
    case "glow": {
      // its own colour, dim while off and full while on; a flame (`flicker`, #608) wavers while it burns
      const on = Math.max(0, Math.min(1, v));
      p.mat?.color.setHex(rest).multiplyScalar((0.22 + 0.78 * on) * (b.flicker && on > 0 ? 1 - 0.3 * on * flicker(now, p.model.pivot) : 1));
      break;
    }
    case "tilt": {
      // a louvre (#609) turns about its own middle, about its length (x) or across it (z), as its cover opens
      const a = (b.amount ?? 90) * DEG * Math.max(0, Math.min(1, v));
      if (b.axis === "z") m.rotation.set(0, 0, -a * side);
      else m.rotation.set(-a, 0, 0);
      break;
    }
    case "spin":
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
