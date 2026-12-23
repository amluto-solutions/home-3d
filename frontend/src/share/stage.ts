// The picture behind the Share dialog (#717): a 3D view of its own, fed with the private copy of the plan only, and a
// canvas that puts together what goes into the file – the look's background, the sky, the house and the small texts.
// The preview and the file come from this one canvas, so what is shown is what is shared. The view the dialog was
// opened from is never touched: its camera is where it was, whatever happens here.

import type { Building } from "../model.ts";
import type { StyleDef } from "../looks.ts";
import { realisticSky } from "../realistic.ts";
import { STAGE } from "../themes.ts";
import { plotBox } from "../viewer/fit.ts";
import { frame, outline, type Framing, type Point, type Shape } from "./turn.ts";

interface Vec {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): unknown;
}

interface Mesh {
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  count?: number;
  visible: boolean;
  parent: Mesh | null;
  children: Mesh[];
  matrixWorld: { elements: ArrayLike<number> };
  instanceMatrix?: { array: ArrayLike<number> };
  geometry?: { getAttribute(name: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } | undefined; index?: { count: number; getX(i: number): number } | null; drawRange?: { start: number; count: number } };
  updateMatrixWorld(force?: boolean): void;
}

/** The parts of the 3D view (viewer3d.ts) this uses; it runs one in a hidden host. */
export interface StageViewer {
  setStyle(s: StyleDef): void;
  setAccent(accent: string | null): void;
  setWallMode(mode: "auto" | "cut"): void;
  setWindowSpill(on: boolean): void;
  setKeepRoof(on: boolean): void;
  setHideRoof(on: boolean): void;
  setBuilding(b: Building): void;
  setFloor(id: string | null, animate?: boolean): void;
  setSun(sun: { elevation: number; azimuth: number } | null): void;
  setDevices(list: unknown[]): void;
  setExplode(on: boolean): void;
  setDescription(text: string): void;
  busy(): boolean;
  dispose(): void;
  readonly low: boolean;
  // private in the 3D view: this one is driven frame by frame
  render(now: number): void;
  invalidate(): void;
  controls: { view: { target: Vec; radius: number; theta: number; phi: number }; minRadius: number; maxRadius: number; flight: unknown; velocity: { theta: number; phi: number }; active: boolean };
  renderer: { domElement: HTMLCanvasElement; info: { render: { frame: number } }; setPixelRatio(r: number): void; getContext(): WebGL2RenderingContext };
  sky: { canvas: HTMLCanvasElement; t0: number };
  flowStart: number;
  floors: { floor: { id: string; elevation: number; height: number; rooms: { points: [number, number][] }[]; outdoor?: { points: [number, number][] }[] }; group: Mesh; y: number; ty: number; o: number; to: number }[];
  roof: { group: Mesh } | null;
  /** How far the roof has faded in. */
  roofO: number;
  lastFrame: number;
  frame: number;
  floorId: string | null;
  contextLost: boolean;
}

export type Light = "day" | "evening";

export interface StageLook {
  style: StyleDef;
  accent: string | null;
  wallMode: "auto" | "cut";
  windowSpill: boolean;
  hideRoof: boolean;
}

export interface Scene {
  plan: Building;
  /** Lamps, lit or not (private-plan.ts makes them). */
  lamps: unknown[];
  floorId: string | null;
  explode: boolean;
  light: Light;
}

/** The small texts drawn into the picture. */
export interface Credits {
  made: string | null;
  /** OpenStreetMap's licence asks for its line wherever its map is shown. */
  map: string | null;
}

/** Everything is laid out on a stage of this many CSS pixels on its shorter side, whatever the screen: the preview and
 * the file then have the same proportions down to the glow of a lamp and the size of the texts. */
const STAGE_SIDE = 720;
export const FOV = 38;

export const stageSize = (s: Shape): [number, number] => {
  const k = STAGE_SIDE / Math.min(...s.video);
  return [Math.round(s.video[0] * k), Math.round(s.video[1] * k)];
};

/** The sun of the picture is made up: high from one side by day, just gone in the evening. `north`: as the map lies. */
export function sunOf(light: Light, north: number): { elevation: number; azimuth: number } {
  const azimuth = (((215 - north) % 360) + 360) % 360;
  return light === "day" ? { elevation: 48, azimuth } : { elevation: -7, azimuth };
}

const rgb = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

/** The look's background as the 3D view's stage draws it in CSS (view3d.ts), without the household's own picture. */
export function paintBackground(ctx: CanvasRenderingContext2D, w: number, h: number, style: StyleDef, plan: Building, light: Light): void {
  const down = (stops: readonly (readonly [number, string])[]) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    for (const [at, c] of stops) g.addColorStop(at, c);
    return g;
  };
  const own = plan.settings.backdrop;
  const { elevation } = sunOf(light, 0);
  const hex = (c: string | null | undefined, other: string) => (c && /^#[0-9a-f]{3,8}$/i.test(c) ? c : other);
  if (own?.kind === "color") ctx.fillStyle = hex(own.color, "#0b1426");
  else if (own?.kind === "gradient") ctx.fillStyle = down([[0, hex(own.color, "#0b1426")], [1, hex(own.color2, "#03060c")]]);
  else if (style.base === "realistic") {
    const s = realisticSky(elevation, null);
    ctx.fillStyle = down([[0, rgb(s.top)], [0.62, rgb(s.horizon)], [1, rgb(s.ground)]]);
  } else if (style.bg) ctx.fillStyle = down([[0, style.bg[0]], [1, style.bg[1]]]);
  else {
    const stage = STAGE[style.base] ?? STAGE.neon;
    const k = Math.min(1, Math.max(0, (elevation + 4) / 16));
    const mix = (i: 0 | 1) => rgb(stage.night[i].map((v, n) => v + (stage.day[i][n]! - v) * k));
    // radial-gradient(ellipse at 50% 35%, sky, ground 72%), farthest corner: an ellipse of the picture's proportions
    ctx.fillStyle = mix(1);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.35);
    ctx.scale(w * 0.5 * Math.SQRT2, h * 0.65 * Math.SQRT2);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, mix(0));
    g.addColorStop(0.72, mix(1));
    ctx.fillStyle = g;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
    return;
  }
  ctx.fillRect(0, 0, w, h);
}

function paintCredits(ctx: CanvasRenderingContext2D, w: number, h: number, c: Credits): void {
  const size = Math.round(Math.min(w, h) * 0.026);
  const pad = Math.round(size * 1.15);
  ctx.save();
  ctx.textBaseline = "alphabetic";
  const text = (s: string, x: number, align: CanvasTextAlign, px: number, weight: number) => {
    ctx.font = `${weight} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = align;
    // readable on any background: white with a dark edge (a light sky or a neighbour's wall may lie under it)
    ctx.shadowColor = "rgba(0,0,0,.65)";
    ctx.shadowBlur = px * 0.35;
    ctx.lineJoin = "round";
    ctx.lineWidth = px * 0.2;
    ctx.strokeStyle = "rgba(12,18,30,.8)";
    ctx.strokeText(s, x, h - pad);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#fff";
    ctx.fillText(s, x, h - pad);
  };
  if (c.made) text(c.made, w - pad, "right", size, 600);
  if (c.map) text(c.map, pad, "left", Math.round(size * 0.8), 500);
  ctx.restore();
}

/** Waits for a task of its own, without the 1 s pause a hidden page puts on timers. */
export const soon = (): Promise<void> =>
  new Promise((done) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      done();
    };
    c.port2.postMessage(null);
  });

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export class ShareStage {
  /** What is shown and shared. */
  readonly canvas: HTMLCanvasElement = document.createElement("canvas");
  /** The 3D view's own element: invisible over the canvas, it takes the fingers and keys that turn the house. */
  readonly host: HTMLElement = document.createElement("div");
  readonly viewer: StageViewer;
  /** Where the frames go: the canvas on show, or one of its own for a file or a thumbnail made meanwhile. */
  private to = { canvas: this.canvas, ctx: this.canvas.getContext("2d", { alpha: false })! };
  private readonly draw: (now: number) => void;
  private readonly asks: () => void;
  private look: StageLook;
  private scene: Scene | null = null;
  private shape: Shape;
  private points: Point[] = [];
  /** The stage makes something: it takes no other camera meanwhile. */
  held = false;
  /** The stage runs on the quick clock of settle: the page's own frames, which lie behind it, wait. */
  private settling = false;
  private disposed = false;
  credits: Credits = { made: null, map: null };
  /** Without the small texts (a thumbnail). */
  private bare = false;
  /** Called before a frame of the preview: the camera may have been turned by hand. */
  beforeFrame: (() => void) | null = null;

  constructor(mount: HTMLElement, create: (host: HTMLElement) => StageViewer, look: StageLook, shape: Shape) {
    this.shape = shape;
    this.look = look;
    this.host.className = "share-host";
    this.canvas.className = "share-canvas";
    this.sizeHost();
    mount.append(this.canvas, this.host);
    try {
      this.viewer = create(this.host);
    } catch (err) {
      this.host.remove();
      this.canvas.remove();
      throw err;
    }
    const v = this.viewer;
    this.draw = v.render.bind(v);
    this.asks = v.invalidate.bind(v);
    // every frame of the 3D view is put together in the same task: its drawing buffer is gone after it
    v.render = (now) => {
      // (left out, but no longer waited for: the next one asked for comes)
      if (this.held || this.settling || this.disposed) return void (v.frame = 0);
      this.beforeFrame?.();
      this.paint(now);
    };
    this.applyLook();
  }

  private sizeHost(): void {
    const [w, h] = stageSize(this.shape);
    this.host.style.width = `${w}px`;
    this.host.style.height = `${h}px`;
  }

  setLook(look: StageLook): void {
    this.look = look;
    this.applyLook();
  }

  private applyLook(): void {
    const v = this.viewer;
    v.setStyle(this.look.style);
    v.setAccent(this.look.accent);
    v.setWallMode(this.look.wallMode);
    v.setWindowSpill(this.look.windowSpill);
    // the camera stands as far off as the shape asks: the roof does not lift because of that
    v.setKeepRoof(true);
    v.setHideRoof(this.look.hideRoof);
  }

  /** The size of the preview's pixels: as many as the screen shows, no more. */
  setPreview(cssWidth: number): void {
    if (this.held) return;
    const [w, h] = stageSize(this.shape);
    const ratio = Math.min(2, Math.max(0.4, (cssWidth * Math.min(2, window.devicePixelRatio || 1)) / w));
    this.size(Math.round(w * ratio), Math.round(h * ratio));
    this.asks();
  }

  private size(w: number, h: number): void {
    const c = this.to.canvas;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    // a hair more than asked, so that rounding down never leaves a row short
    this.viewer.renderer.setPixelRatio((w + 0.01) / stageSize(this.shape)[0]);
  }

  setShape(shape: Shape): void {
    this.shape = shape;
    this.sizeHost();
    // the viewer sees its new size with the next layout
    (this.viewer as unknown as { resize(): void }).resize();
  }

  /** A frame of the 3D view and with it the whole picture; false while the 3D view has nothing to draw yet. */
  private paint(now: number): boolean {
    const v = this.viewer;
    // stars and water stand still: the turn's last frame then goes over into the first
    v.sky.t0 = v.flowStart = performance.now() - 4000;
    const before = v.renderer.info.render.frame;
    this.draw(now);
    if (v.renderer.info.render.frame === before || !this.scene) return false;
    const { width: w, height: h } = this.to.canvas;
    const ctx = this.to.ctx;
    paintBackground(ctx, w, h, this.look.style, this.scene.plan, this.scene.light);
    const sky = v.sky.canvas;
    if (!sky.hidden && sky.width && sky.height) ctx.drawImage(sky, 0, 0, w, h);
    ctx.drawImage(v.renderer.domElement, 0, 0, w, h);
    if (!this.bare) paintCredits(ctx, w, h, this.credits);
    return true;
  }

  redraw(): void {
    this.asks();
  }

  /** Draws the preview at once: what lay over it goes in the same moment. */
  now(): void {
    if (!this.held) this.viewer.render(performance.now());
  }

  /** Puts a plan on the stage and waits until it stands: floors, roof and shaders. False if `stop` said so. */
  async show(scene: Scene, stop: () => boolean): Promise<boolean> {
    const v = this.viewer;
    const had = this.scene;
    this.scene = scene;
    v.setExplode(scene.explode);
    v.setFloor(scene.floorId, false);
    v.setSun(sunOf(scene.light, scene.plan.settings.north ?? 0));
    if (had?.plan !== scene.plan) v.setBuilding(scene.plan);
    v.setDevices(scene.lamps);
    return this.settle(stop);
  }

  /** Draws on a quick clock until nothing on the stage moves any more. */
  async settle(stop: () => boolean): Promise<boolean> {
    this.settling = true;
    try {
      return await this.run(stop);
    } finally {
      this.settling = false;
      this.viewer.lastFrame = 0;
      this.asks();
    }
  }

  private async run(stop: () => boolean): Promise<boolean> {
    const v = this.viewer;
    const from = performance.now();
    let clock = from;
    let still = 0;
    while (still < 3) {
      if (stop() || this.disposed) return false;
      if (v.contextLost) throw new Error("WebGL");
      if (performance.now() - from > 60_000) throw new Error("timeout");
      await pause(12);
      if (v.busy() || !v.floors.length) {
        still = 0;
        this.asks();
        continue;
      }
      clock += 100;
      const roof = v.roofO;
      if (!this.paint(clock)) continue;
      // the roof fades out over a floor of its own: a picture taken before that has half a roof hanging over it
      const moving = v.roofO !== roof || v.floors.some((f) => Math.abs(f.y - f.ty) > 1e-3 || Math.abs(f.o - f.to) > 1e-3);
      still = moving ? 0 : still + 1;
    }
    this.points = this.measure();
    return true;
  }

  /** The points on the outside of all that is shown: the rooms, the roof, trees; a very large garden is cut to size. */
  private measure(): Point[] {
    const v = this.viewer;
    const shown = v.floors.filter((f) => f.to > 0.5 && (v.floorId === null || f.floor.id === v.floorId));
    const box = plotBox(shown.map((f) => ({ y0: f.floor.elevation + f.ty, height: f.floor.height, rooms: f.floor.rooms.map((r) => r.points), outdoor: (f.floor.outdoor ?? []).map((a) => a.points) })));
    const seen = new Set<number>();
    const out: Point[] = [];
    const add = (x: number, y: number, z: number) => {
      if (!Number.isFinite(x + y + z)) return;
      if (box) {
        x = Math.min(box.max[0], Math.max(box.min[0], x));
        z = Math.min(box.max[2], Math.max(box.min[2], z));
        y = Math.max(box.min[1] - 1, y);
      }
      const key = (Math.round(x * 5) + 4000) * 64_000_000 + (Math.round(y * 5) + 4000) * 8000 + Math.round(z * 5) + 4000;
      if (seen.has(key)) return;
      seen.add(key);
      out.push([x, y, z]);
    };
    const walk = (o: Mesh) => {
      if (!o.visible) return;
      const at = o.isMesh ? o.geometry?.getAttribute("position") : undefined;
      if (at) {
        const m = o.matrixWorld.elements as number[];
        const range = o.geometry!.drawRange;
        const index = o.geometry!.index;
        const end = Math.min(index ? index.count : at.count, range ? range.start + range.count : Infinity);
        const copies = o.isInstancedMesh ? Math.min(o.count ?? 0, 400) : 1;
        for (let c = 0; c < copies; c++) {
          const n = o.isInstancedMesh ? Array.prototype.slice.call(o.instanceMatrix!.array, c * 16, c * 16 + 16) : null;
          for (let k = range?.start ?? 0; k < end; k++) {
            const i = index ? index.getX(k) : k;
            let [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
            if (n) [x, y, z] = [n[0] * x + n[4] * y + n[8] * z + n[12], n[1] * x + n[5] * y + n[9] * z + n[13], n[2] * x + n[6] * y + n[10] * z + n[14]];
            add(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
          }
        }
      }
      for (const c of o.children) walk(c);
    };
    for (const f of shown) {
      f.group.updateMatrixWorld(true);
      walk(f.group);
    }
    if (v.roof?.group.visible) {
      v.roof.group.updateMatrixWorld(true);
      walk(v.roof.group);
    }
    return outline(out);
  }

  private get aspect(): number {
    const [w, h] = stageSize(this.shape);
    return w / h;
  }

  get theta(): number {
    return this.viewer.controls.view.theta;
  }

  get phi(): number {
    return this.viewer.controls.view.phi;
  }

  /** The framing for the whole turn, or for a picture from one side. */
  fit(phi: number, theta?: number): Framing {
    return frame(this.points, { aspect: this.aspect, fov: FOV, phi, theta });
  }

  /** Places the camera at once. `free`: how far the hand may zoom (1 = not at all). */
  place(f: Framing, theta: number, phi: number, free = 1): void {
    const c = this.viewer.controls;
    c.flight = null;
    c.velocity = { theta: 0, phi: 0 };
    c.minRadius = f.radius / free;
    c.maxRadius = f.radius * Math.min(free, 1.6);
    c.view.target.set(...f.target);
    Object.assign(c.view, { radius: f.radius, theta, phi });
    this.asks();
  }

  /** The biggest picture the graphics chip can draw of a size asked for. */
  private capped([w, h]: readonly [number, number]): [number, number] {
    const gl = this.viewer.renderer.getContext();
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as ArrayLike<number>;
    const most = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, dims[0]!, dims[1]!);
    const k = Math.min(1, most / Math.max(w, h));
    return [Math.floor((w * k) / 2) * 2, Math.floor((h * k) / 2) * 2];
  }

  /**
   * Draws on a clock of its own at the size asked for and hands the canvas over after each frame: nothing else moves
   * the stage meanwhile, and the preview comes back as it was, also after an error. `seen`: the preview shows the frames
   * as they are made; else it stands still and they go to a canvas of their own, which `work` may keep.
   */
  async film<T>(size: readonly [number, number], work: (draw: (theta?: number, f?: Framing, phi?: number) => HTMLCanvasElement) => Promise<T>, seen = true): Promise<T> {
    const v = this.viewer;
    const cam = v.controls;
    const view = cam.view;
    const shown = this.to;
    if (!seen) {
      const canvas = document.createElement("canvas");
      this.to = { canvas, ctx: canvas.getContext("2d", { alpha: false })! };
    }
    const was = { size: [this.canvas.width, this.canvas.height] as const, target: [view.target.x, view.target.y, view.target.z] as [number, number, number], radius: view.radius, theta: view.theta, phi: view.phi, min: cam.minRadius, max: cam.maxRadius };
    let clock = performance.now();
    let moved = !!cam.flight;
    this.held = true;
    v.invalidate = () => undefined;
    try {
      this.size(...this.capped(size));
      return await work((theta, f, phi) => {
        if (this.disposed || v.contextLost) throw new Error("WebGL");
        // asked anew each time: a scene change may put another view object in the controls
        const view = cam.view;
        if (f) {
          view.target.set(...f.target);
          view.radius = f.radius;
        }
        // a change of the scene may have sent the camera on a flight of its own
        moved ||= !!cam.flight || !!f || theta !== undefined || phi !== undefined;
        cam.flight = null;
        if (theta !== undefined) view.theta = theta;
        if (phi !== undefined) view.phi = phi;
        clock += 1000 / 30;
        this.paint(clock);
        return this.to.canvas;
      });
    } finally {
      this.held = false;
      v.lastFrame = 0;
      this.to = shown;
      if (!this.disposed) {
        delete (v as { invalidate?: unknown }).invalidate;
        this.size(...was.size);
        // where nothing here moved the camera, a hand may have meanwhile: it stays where the hand left it
        if (moved || cam.flight) {
          cam.view.target.set(...was.target);
          Object.assign(cam.view, { radius: was.radius, theta: was.theta, phi: was.phi });
        }
        Object.assign(cam, { flight: null, minRadius: was.min, maxRadius: was.max });
        this.asks();
      }
    }
  }

  /**
   * A small square picture of each scene, seen from the side the preview shows; the preview stands still meanwhile and
   * has its own scene back at the end. `stop` is asked before each.
   */
  thumbs(scenes: readonly Scene[], px: number, back: Scene, stop: () => boolean, each: (i: number, picture: HTMLCanvasElement) => void): Promise<void> {
    const [w, h] = stageSize(this.shape);
    // drawn larger and shrunk: at so few pixels the neon lines would fill the house
    const k = (px * 3) / Math.min(w, h);
    const { theta, phi } = this;
    return this.film(
      [w * k, h * k],
      async (draw) => {
        this.bare = true;
        try {
          for (const [i, scene] of scenes.entries()) {
            if (stop() || !(await this.show(scene, stop))) break;
            const from = draw(theta, this.fit(phi, theta), phi);
            const c = document.createElement("canvas");
            c.width = c.height = px;
            const ctx = c.getContext("2d")!;
            ctx.imageSmoothingQuality = "high";
            const side = Math.min(from.width, from.height);
            ctx.drawImage(from, (from.width - side) / 2, (from.height - side) / 2, side, side, 0, 0, px, px);
            each(i, c);
          }
        } finally {
          this.bare = false;
          if (!this.disposed) await this.show(back, () => this.disposed);
        }
      },
      false,
    );
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.viewer.dispose();
    this.host.remove();
    this.canvas.remove();
    this.canvas.width = this.canvas.height = 0;
  }
}
