// Underfloor heating in 3D (#664): the floors that heat glow warm in the pattern of the pipes below, blue while they
// cool. A lazy chunk of the main bundle (home-3d-floor-warmth-<hash>.js), loaded by the 3D view the first time a floor
// heats; three.js is lent by the 3D bundle (its `funLib`), so the chunk carries no copy of it.
//
// Each floor gets one mesh: the tops of its heated rooms as the floor is built (stair holes stay open), with one small
// texture, a soft line across every pipe. A room warms up and cools down over a moment and then lies still: nothing
// moves while nothing changes, so a wall tablet draws no extra frames.

import type * as THREE from "three";
import type { BufferAttribute, BufferGeometry, CanvasTexture, Material, Mesh, MeshBasicMaterial, Object3D } from "three";
import type { Floor, Vec2 } from "../model.ts";
import type { FloorHeatState } from "../room-effects.ts";

/** The three.js classes the layer needs, lent by the 3D bundle (its `funLib`). */
export type WarmthLib = Pick<typeof THREE, "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute" | "CanvasTexture"> & { AdditiveBlending: typeof THREE.AdditiveBlending; RepeatWrapping: typeof THREE.RepeatWrapping };

/** What a floor of the view lends: its plan, its group, its floor geometry and its floor material (its opacity). */
export interface WarmthFloor {
  floor: Floor;
  group: Object3D;
  geo: { floor: BufferGeometry; roomTris: { roomId: string; start: number; end: number }[] };
  materials: { floor: Material };
}

/** Metres between two pipes as drawn: wider than real ones (0.1 to 0.2 m), so they still read in the house view. */
const PIPE_GAP = 0.32;
/** Milliseconds a floor takes to warm up or cool down in the view. */
const WARM_MS = 1800;
/** How strongly the warmth shows: as added light on the neon look, as a tint on the bright ones. */
const STRENGTH = { neon: 0.66, bright: 0.62 };
const COLOURS: Record<FloorHeatState, { neon: Vec3; bright: Vec3 }> = {
  heat: { neon: [1, 0.36, 0.1], bright: [0.95, 0.3, 0.06] },
  cool: { neon: [0.16, 0.5, 1], bright: [0.12, 0.45, 0.95] },
};
type Vec3 = [number, number, number];

/** The way the pipes run: along the room's longest wall. A unit vector across them, for the pattern. */
export function acrossPipes(points: readonly Vec2[]): Vec2 {
  let best: Vec2 = [0, 1];
  let len = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // a hair longer is not longer: the pipes must not turn because of a rounded corner point
    if (l > len + 0.01) {
      len = l;
      best = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    }
  });
  return best;
}

/** One step of a room's warmth (0 … 1) towards its goal; eased at both ends by `ease` where it is drawn. */
export function stepLevel(level: number, goal: number, dt: number): number {
  const d = dt / WARM_MS;
  return goal > level ? Math.min(goal, level + d) : Math.max(goal, level - d);
}
const ease = (x: number) => x * x * (3 - 2 * x);

interface Warm {
  level: number;
  state: FloorHeatState;
}
interface Layer {
  mesh: Mesh;
  /** The floor geometry and the rooms it was built from. */
  geo: BufferGeometry;
  rooms: string;
  ranges: { roomId: string; start: number; end: number }[];
  /** What its colours were written for. */
  sig: string;
}

/** The heated floors of a view. */
export class FloorWarmth {
  private lib: WarmthLib;
  private warm = new Map<string, Warm>();
  private layers = new Map<string, Layer>();
  private texture: CanvasTexture | null = null;

  constructor(lib: WarmthLib) {
    this.lib = lib;
  }

  /**
   * Each frame: cheap while nothing changes. `neon`: the glow adds light (the dark look), else it tints. `still`: no
   * motion wanted (the tablet level, reduced motion), the change shows at once. True while a floor warms up or cools down.
   */
  step(dt: number, floors: readonly WarmthFloor[], heat: ReadonlyMap<string, FloorHeatState>, neon: boolean, still: boolean): boolean {
    if (!heat.size && !this.warm.size) return false;
    let moving = false;
    for (const [id, state] of heat) {
      const w = this.warm.get(id);
      if (!w) this.warm.set(id, { level: 0, state });
      else w.state = state;
    }
    for (const [id, w] of this.warm) {
      const goal = heat.has(id) ? 1 : 0;
      w.level = still ? goal : stepLevel(w.level, goal, dt);
      if (w.level !== goal) moving = true;
      else if (!goal) this.warm.delete(id);
    }
    for (const fl of floors) this.dress(fl, neon);
    for (const id of [...this.layers.keys()]) if (!floors.some((f) => f.floor.id === id)) this.drop(id);
    return moving;
  }

  private dress(fl: WarmthFloor, neon: boolean): void {
    const mine = fl.geo.roomTris.filter((r) => this.warm.has(r.roomId) && r.end > r.start);
    const key = mine.map((r) => r.roomId).join();
    let layer = this.layers.get(fl.floor.id);
    // a rebuilt floor brings a new group and geometry: its layer is made again
    if (layer && (layer.geo !== fl.geo.floor || layer.rooms !== key || layer.mesh.parent !== fl.group)) {
      this.drop(fl.floor.id);
      layer = undefined;
    }
    if (!mine.length) return;
    layer ??= this.build(fl, mine, key);
    const m = layer.mesh.material as MeshBasicMaterial;
    const blending = neon ? this.lib.AdditiveBlending : 1; // 1: NormalBlending
    if (m.blending !== blending) {
      m.blending = blending;
      m.needsUpdate = true;
    }
    m.opacity = (fl.materials.floor as MeshBasicMaterial).opacity ?? 1;
    layer.mesh.visible = m.opacity > 0.02;
    const sig = `${neon}|${layer.ranges.map((r) => `${this.warm.get(r.roomId)!.level.toFixed(3)}${this.warm.get(r.roomId)!.state}`).join()}`;
    if (sig === layer.sig) return;
    layer.sig = sig;
    const colours = layer.mesh.geometry.getAttribute("color") as BufferAttribute;
    for (const r of layer.ranges) {
      const w = this.warm.get(r.roomId)!;
      const c = COLOURS[w.state][neon ? "neon" : "bright"];
      const a = ease(w.level) * STRENGTH[neon ? "neon" : "bright"];
      for (let i = r.start; i < r.end; i++) colours.setXYZW(i, c[0], c[1], c[2], a);
    }
    colours.needsUpdate = true;
  }

  private build(fl: WarmthFloor, rooms: Layer["ranges"], key: string): Layer {
    const src = fl.geo.floor.getAttribute("position");
    const pos: number[] = [];
    const uv: number[] = [];
    const ranges: Layer["ranges"] = [];
    for (const r of rooms) {
      const across = acrossPipes(fl.floor.rooms.find((x) => x.id === r.roomId)?.points ?? []);
      const start = pos.length / 3;
      for (let v = r.start * 3; v < r.end * 3; v++) {
        pos.push(src.getX(v), src.getY(v), src.getZ(v));
        uv.push((src.getX(v) * across[0] + src.getZ(v) * across[1]) / PIPE_GAP, 0.5);
      }
      ranges.push({ roomId: r.roomId, start, end: pos.length / 3 });
    }
    const g = new this.lib.BufferGeometry();
    g.setAttribute("position", new this.lib.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new this.lib.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new this.lib.Float32BufferAttribute(new Float32Array((pos.length / 3) * 4), 4));
    // over the floor, its pattern and a heatmap's place, under the light of the room; never writes depth (items stand on it)
    const material = new this.lib.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, map: this.pipes(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new this.lib.Mesh(g, material);
    mesh.renderOrder = 2.4;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    // the view disposes a floor's geometries with the floor: the layer's own material goes along
    g.addEventListener("dispose", () => material.dispose());
    fl.group.add(mesh);
    const layer = { mesh, geo: fl.geo.floor, rooms: key, ranges, sig: "" };
    this.layers.set(fl.floor.id, layer);
    return layer;
  }

  /** The pattern across one pipe: a soft line on a fainter glow of the whole floor. Shrunk (the house from afar) it is an even glow. */
  private pipes(): CanvasTexture {
    if (this.texture) return this.texture;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 4;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 64, 0);
      for (let i = 0; i <= 16; i++) {
        const d = Math.abs(i / 16 - 0.5) * 2;
        g.addColorStop(i / 16, `rgba(255,255,255,${(0.45 + 0.55 * Math.exp(-((d / 0.38) ** 2))).toFixed(3)})`);
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 4);
    }
    const t = new this.lib.CanvasTexture(canvas);
    t.wrapS = this.lib.RepeatWrapping;
    t.anisotropy = 4;
    return (this.texture = t);
  }

  private drop(floorId: string): void {
    const layer = this.layers.get(floorId);
    if (!layer) return;
    layer.mesh.removeFromParent();
    layer.mesh.geometry.dispose();
    this.layers.delete(floorId);
  }

  dispose(): void {
    for (const id of [...this.layers.keys()]) this.drop(id);
    this.texture?.dispose();
    this.texture = null;
  }
}
