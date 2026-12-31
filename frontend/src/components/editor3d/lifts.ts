// The things that follow the pointer (#907). A floor's items are merged into a few big meshes, and modelling the floor
// anew takes far longer than a frame. So the first step of a drag takes the item's triangles out of those meshes (they
// collapse to a point, as setHiddenItems does) and puts a copy of them into meshes of its own, with the same materials;
// from then on a step only moves those. They stay until the floor was built with the item in its new place.
//
// `follow` compares the draft with the floor as drawn, so an undo, a nudge with the arrow keys or a drag in the plan
// beside it show at once too.

import type { BufferAttribute, BufferGeometry, Mesh, Object3D } from "three";
import type { Floor } from "../../model.ts";
import { mountBase } from "../../packs.ts";
import type { House } from "./house.ts";
import type { FloorDrawn } from "./viewer.ts";

export interface Pose {
  x: number;
  z: number;
  rotation: number;
  /** Height above the floor (m). */
  y?: number;
  /** Its width and height: what is put at a window takes that one's. */
  w?: number;
  h?: number;
}

/** More things than this changed place at once (another floor plan, a whole room): the floor is built anew instead. */
const MOST = 24;
const RAD = Math.PI / 180;

/**
 * Where the drawn thing goes for a new pose: it was drawn standing at `from`, so it is turned about the floor's origin and
 * shifted. `turn` is three.js's rotation.y. Pure.
 */
export function shift(from: Pose, to: Pose): { x: number; z: number; turn: number } {
  const turn = -(to.rotation - from.rotation) * RAD;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return { x: to.x - (from.x * c + from.z * s), z: to.z - (-from.x * s + from.z * c), turn };
}

/** The furniture and devices of a floor by id with their poses. */
export function posesOf(floor: Pick<Floor, "furniture" | "placements">): Map<string, Pose> {
  const out = new Map<string, Pose>();
  for (const f of floor.furniture) out.set(f.id, { x: f.x, z: f.z, rotation: f.rotation, y: mountBase(floor as Floor, f), w: f.w, h: f.h });
  for (const p of floor.placements) out.set(p.entity_id, { x: p.x, z: p.z, rotation: p.rotation ?? 0, y: p.y ?? 0 });
  return out;
}

/** How much higher `b` is. */
const up = (a: Pose, b: Pose) => (b.y ?? 0) - (a.y ?? 0);
const same = (a: Pose, b: Pose) => Math.abs(a.x - b.x) < 5e-4 && Math.abs(a.z - b.z) < 5e-4 && Math.abs(a.rotation - b.rotation) < 0.01 && Math.abs(up(a, b)) < 5e-4 && a.w === b.w && a.h === b.h;

/** A piece drawn at `from` with the width and height of `to`: stretched along its own sides, not the house's. */
function stretch(m: Object3D, from: Pose, to: Pose): void {
  const [k, v] = [(to.w ?? 1) / (from.w ?? 1), (to.h ?? 1) / (from.h ?? 1)];
  m.matrixAutoUpdate = k === 1 && v === 1;
  if (m.matrixAutoUpdate) return;
  const [a, b] = [-to.rotation * RAD, -from.rotation * RAD];
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  const [xx, xz, zx, zz] = [k * ca * cb + sa * sb, -k * ca * sb + sa * cb, -k * sa * cb + ca * sb, k * sa * sb + ca * cb];
  const y = from.y ?? 0;
  m.matrix.set(xx, 0, xz, to.x - xx * from.x - xz * from.z, 0, v, 0, (to.y ?? 0) - v * y, zx, 0, zz, to.z - zx * from.x - zz * from.z, 0, 0, 0, 1);
  m.matrixWorldNeedsUpdate = true;
}

/** Copies the vertices of `ranges` out of a geometry; every attribute goes along. */
function cut(geo: BufferGeometry, ranges: readonly [number, number][], to: BufferGeometry): BufferGeometry {
  const n = ranges.reduce((s, [a, b]) => s + b - a, 0);
  for (const name of Object.keys(geo.attributes)) {
    const at = geo.getAttribute(name) as BufferAttribute;
    const k = at.itemSize;
    const arr = new (at.array.constructor as Float32ArrayConstructor)(n * k);
    let i = 0;
    for (const [a, b] of ranges) {
      arr.set((at.array as Float32Array).subarray(a * k, b * k), i);
      i += (b - a) * k;
    }
    to.setAttribute(name, new (at.constructor as new (a: Float32Array, k: number, n?: boolean) => BufferAttribute)(arr, k, at.normalized));
  }
  return to;
}

/** One copy of a piece of one merged mesh. */
interface Part {
  src: Mesh;
  geo: BufferGeometry;
  ranges: [number, number][];
  own: Mesh;
  /** The pose it was drawn in. */
  from: Pose;
}

interface Lift {
  fv: FloorDrawn;
  /** The pose the floor was built with, and the one it has now. */
  built: Pose;
  pose: Pose;
  parts: Part[];
  /** Meshes of the item's own (a rack's gear, a picture, an own model, live parts) as they stood. */
  whole: Map<Object3D, { x: number; y: number; z: number; turn: number }>;
  hidden: boolean;
}

export class Lifts {
  private readonly held = new Map<string, Lift>();
  private readonly h: House;
  private drawn: FloorDrawn | null = null;
  private seen: Floor | null = null;
  private readonly owners = new WeakMap<BufferGeometry, Map<string, [number, number][]>>();

  constructor(h: House) {
    this.h = h;
  }

  /** The things held out of their floor now. */
  get ids(): string[] {
    return [...this.held.keys()];
  }

  /**
   * The drawn floor as the draft has it: everything (or only `ids`, during a drag) that stands elsewhere or is gone moves
   * or hides, and what stands right again goes back into its floor.
   */
  follow(plan: Floor | undefined, ids?: readonly string[]): void {
    const fv = plan && this.h.viewer.floorMap.get(plan.id);
    if (!fv) return this.forget();
    if (this.drawn !== fv) {
      // built anew: the copies went with the old floor
      this.forget();
      this.drawn = fv;
    }
    this.seen = plan;
    const was = posesOf(fv.floor);
    const now = posesOf(plan);
    const list = ids ?? [...new Set([...was.keys()].filter((id) => !now.has(id) || !same(was.get(id)!, now.get(id)!)))];
    if (!ids) for (const id of this.held.keys()) if (!list.includes(id)) this.put(id);
    if (!ids && list.length > MOST) return;
    for (const id of list) {
      const from = was.get(id);
      if (!from) continue;
      const to = now.get(id);
      if (to && same(from, to)) this.put(id);
      else this.move(id, from, to ?? null, fv);
    }
    this.h.viewer.moveGhost();
    this.h.viewer.invalidate();
  }

  /** Before a frame: a floor built meanwhile, lamps recoloured, markers set again from the states. */
  ready(): void {
    const plan = this.h.plan;
    if (plan && (this.seen?.id !== plan.id || (this.drawn && this.h.viewer.floorMap.get(plan.id) !== this.drawn))) this.follow(plan);
    for (const [id, l] of this.held) {
      l.parts = l.parts.filter((p) => {
        if (p.src.geometry === p.geo) return true;
        p.own.removeFromParent();
        p.own.geometry.dispose();
        return false;
      });
      if (!l.parts.some((p) => p.src === l.fv.lampMesh)) this.take(l, id, l.fv.lampMesh, lampRanges(l.fv, id), l.pose);
      this.place(id, l);
    }
  }

  /** The box round the chosen items, moved like the one it stands round; false: nothing of it is held. */
  ghost(box: Object3D): boolean {
    const l = this.h.viewer.ghostIds.map((id) => this.held.get(id)).find((x) => x);
    if (!l) {
      box.rotation.y = 0;
      box.position.y = 0;
      box.matrixAutoUpdate = true;
      return false;
    }
    const s = shift(l.built, l.pose);
    box.position.x = s.x;
    box.position.y = up(l.built, l.pose);
    box.position.z = s.z;
    box.rotation.y = s.turn;
    stretch(box, l.built, l.pose);
    return true;
  }

  forget(): void {
    for (const id of [...this.held.keys()]) this.put(id);
    this.drawn = null;
  }

  private move(id: string, from: Pose, to: Pose | null, fv: FloorDrawn): void {
    let l = this.held.get(id);
    if (!l) {
      l = { fv, built: { ...from }, pose: { ...from }, parts: [], whole: new Map(), hidden: false };
      this.held.set(id, l);
      const item = fv.geo.furnitureTris.find((r) => r.id === id);
      if (item) {
        this.take(l, id, fv.wallMesh, [[item.start * 3, item.end * 3]], from);
        const edges = fv.group.children.find((o) => (o as Mesh).geometry === fv.geo.lines) as Mesh | undefined;
        if (item.line && edges) this.take(l, id, edges, [item.line], from);
        if (item.shadow) this.take(l, id, fv.shadowMesh, [item.shadow], from);
        // a lit screen, a fridge's doors, a printer's ring: merged by floor without a list of whose they are
        for (const m of [fv.screenMesh, fv.fridgeMesh, fv.ringMesh]) if (m.visible) this.take(l, id, m, this.nearRanges(fv, m, id), from);
        this.take(l, id, fv.rackLedMesh, [...fv.rackLedRanges].filter(([k]) => k.startsWith(`${id}/`)).map(([, r]) => [r.start * 3, r.end * 3]), from);
      }
      this.take(l, id, fv.lampMesh, lampRanges(fv, id), from);
    }
    l.hidden = !to;
    if (to) l.pose = { x: to.x, z: to.z, rotation: to.rotation, y: to.y, w: to.w, h: to.h };
    this.place(id, l);
  }

  private take(l: Lift, _id: string, src: Mesh, ranges: [number, number][], from: Pose): void {
    const geo = src.geometry;
    const pos = geo.getAttribute("position") as BufferAttribute | undefined;
    ranges = ranges.filter(([a, b]) => b > a);
    if (!pos || !ranges.length) return;
    const own = new (src.constructor as new (g: BufferGeometry, m: Mesh["material"]) => Mesh)(cut(geo, ranges, new this.h.lib.BufferGeometry()), src.material);
    own.renderOrder = src.renderOrder;
    own.frustumCulled = false;
    own.raycast = src.raycast;
    own.castShadow = src.castShadow;
    own.receiveShadow = src.receiveShadow;
    l.fv.group.add(own);
    for (const [a, b] of ranges) {
      (pos.array as Float32Array).fill(0, a * 3, b * 3);
      // only these go to the graphics card again, not the whole house
      pos.addUpdateRange(a * 3, (b - a) * 3);
    }
    pos.needsUpdate = true;
    l.parts.push({ src, geo, ranges, own, from: { ...from } });
  }

  private place(id: string, l: Lift): void {
    for (const p of l.parts) {
      const s = shift(p.from, l.pose);
      p.own.position.set(s.x, up(p.from, l.pose), s.z);
      p.own.rotation.y = s.turn;
      stretch(p.own, p.from, l.pose);
      p.own.visible = !l.hidden && p.src.visible;
    }
    for (const o of this.wholes(l.fv, id)) {
      if (!l.whole.has(o)) l.whole.set(o, { x: o.position.x, y: o.position.y, z: o.position.z, turn: o.rotation.y });
      const at = l.whole.get(o)!;
      const s = shift(l.built, l.pose);
      const c = Math.cos(s.turn);
      const n = Math.sin(s.turn);
      o.position.y = at.y + up(l.built, l.pose);
      o.position.x = s.x + at.x * c + at.z * n;
      o.position.z = s.z - at.x * n + at.z * c;
      o.rotation.y = at.turn + s.turn;
      if (l.built.w) o.scale.set(l.pose.w! / l.built.w, l.pose.h! / l.built.h!, 1);
      if (l.hidden) o.visible = false;
    }
    // its pin, and the lamp it lights
    for (const d of this.h.viewer.devices)
      if ((d.id === id || d.furnitureId === id) && (d.x !== l.pose.x || d.z !== l.pose.z)) {
        d.x = l.pose.x;
        d.z = l.pose.z;
        this.h.viewer.labelsDirty = true;
      }
  }

  /** Back into its floor as that was built. */
  private put(id: string): void {
    const l = this.held.get(id);
    if (!l) return;
    this.held.delete(id);
    for (const p of l.parts) {
      const from = p.own.geometry.getAttribute("position").array as Float32Array;
      if (p.src.geometry === p.geo) {
        const pos = p.geo.getAttribute("position") as BufferAttribute;
        let i = 0;
        for (const [a, b] of p.ranges) {
          (pos.array as Float32Array).set(from.subarray(i, i + (b - a) * 3), a * 3);
          i += (b - a) * 3;
          pos.addUpdateRange(a * 3, (b - a) * 3);
        }
        pos.needsUpdate = true;
      }
      p.own.removeFromParent();
      p.own.geometry.dispose();
    }
    for (const [o, at] of l.whole) {
      o.position.x = at.x;
      o.position.y = at.y;
      o.position.z = at.z;
      o.rotation.y = at.turn;
      o.scale.set(1, 1, 1);
      if (l.hidden) o.visible = true;
    }
    for (const d of this.h.viewer.devices) if (d.id === id || d.furnitureId === id) Object.assign(d, { x: l.built.x, z: l.built.z });
    this.h.viewer.labelsDirty = true;
  }

  private wholes(fv: FloorDrawn, id: string): Object3D[] {
    const v = this.h.viewer;
    const rack = fv.racks.find((r) => r.at.f.id === id);
    const pic = fv.screenPics.get(id);
    return [
      ...(rack ? [...rack.slab, ...(rack.detail ?? [])] : []),
      ...(pic ? [pic.mesh] : []),
      ...(v.models?.layer?.pickables().filter((o) => o.userData.modelItem === id) ?? []),
      ...[...(v.live?.parts?.values() ?? [])].filter((p) => p.furnitureId === id).map((p) => p.group),
    ];
  }

  /**
   * The triangles of a mesh that stand on the item. Whose each one is gets worked out once for a drawn mesh, while they
   * all still stand in it: a pulled wall takes a dozen items along in one step.
   */
  private nearRanges(fv: FloorDrawn, m: Mesh, id: string): [number, number][] {
    let owned = this.owners.get(m.geometry);
    if (!owned) {
      this.owners.set(m.geometry, (owned = new Map()));
      const pos = m.geometry.getAttribute("position");
      for (let i = 0; pos && i + 2 < pos.count; i += 3) {
        const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
        const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
        const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
        const owner = this.h.viewer.furnitureNear(fv, m, x, y, z);
        if (!owner) continue;
        const out = owned.get(owner) ?? [];
        owned.set(owner, out);
        const last = out[out.length - 1];
        if (last && last[1] === i) last[1] = i + 3;
        else out.push([i, i + 3]);
      }
    }
    return owned.get(id) ?? [];
  }
}

function lampRanges(fv: FloorDrawn, id: string): [number, number][] {
  const r = fv.lampFurnTris.find((t) => t.id === id) ?? fv.lampTris.find((t) => t.id === id);
  return r ? [[r.start * 3, r.end * 3]] : [];
}
