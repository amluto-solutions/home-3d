// The picture behind the Share dialog (#717): a 3D view of its own, fed with the private copy of the plan only, and a
// canvas that puts together what goes into the file – the look's background, the sky, the house and the small texts.
// The preview and the file come from this one canvas, so what is shown is what is shared. The view the dialog was
// opened from is never touched: its camera is where it was, whatever happens here.

import type { RoofOpens } from "../roof-opens.ts";
import type { Building } from "../model.ts";
import type { StyleDef } from "../looks.ts";
import { realisticSky } from "../realistic.ts";
import { STAGE } from "../themes.ts";
import { bestSide, type Side } from "./shots.ts";
import { frame, outline, turnFraming, type Framing, type Point, type Shape } from "./turn.ts";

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
  setRoofOpens(when: RoofOpens): void;
  setHideRoof(on: boolean): void;
  setFloorStack(mode: "stacked"): void;
  setSolo(on: boolean): void;
  selectRoom(id: string | null): void;
  setWeather(w: { rain: number; snow: number; fog: number; cloud: number; wind: number; sky: Rgb; disc: boolean }): void;
  setRoofSnow(level: number): void;
  setRoofLights(mode: "off" | "warm" | "color", outline?: boolean): void;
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
  floors: { floor: { id: string; elevation: number; height: number; rooms: { id: string; points: [number, number][] }[] }; group: Mesh; mask: { glass: { value: number }; standing: { value: number } }; y: number; ty: number; o: number; to: number }[];
  roof: { group: Mesh; cheekMask: { glass: { value: number } } } | null;
  camera: { near: number; far: number; updateProjectionMatrix(): void };
  updateWalls(): void;
  /** The open room's light: 1 once it is the subject. */
  focus3d: { shared: { uFocus: { value: number } } };
  focusWay: unknown;
  realism: { lawn: { scale: { x: number; setScalar(n: number): void } } };
  /** How far the roof has faded in. */
  roofO: number;
  lastFrame: number;
  frame: number;
  floorId: string | null;
  contextLost: boolean;
}

type Rgb = [number, number, number];

/** What lights the picture. `sun`: seen from the plan as it lies (its north is not in the picture); null: none known. */
export interface Outside {
  sun: { elevation: number; azimuth: number } | null;
  cloud: number;
  /** The sky's colour in the weather then: how bright the light is. */
  sky: Rgb;
}

export interface StageLook {
  style: StyleDef;
  accent: string | null;
  wallMode: "auto" | "cut";
}

export interface Scene {
  plan: Building;
  /** Lamps, lit or not (private-plan.ts makes them). */
  lamps: unknown[];
  floorId: string | null;
  roomId: string | null;
  explode: boolean;
  roof: boolean;
  closed: boolean;
  /** The walls as the 3D view has them. */
  asSeen: boolean;
  outside: Outside;
  /** Snow and fairy lights on the roof, as the 3D view has them. */
  festive: { snow: number; lights: "off" | "warm" | "color"; outline: boolean };
  /** The light of lit rooms falls out of their windows. */
  spill: boolean;
}

/** The small texts drawn into the picture. */
export interface Credits {
  made: string | null;
  /** OpenStreetMap's licence asks for its line wherever its map is shown. */
  map: string | null;
}

/** The longer side of the first haze, in pixels. */
const HAZE = 56;
/** How far the lawn round the house reaches (metres). */
const LAWN = 240;
/** How far the camera sees (m). */
const FAR = 2400;

/** Everything is laid out on a stage of this many CSS pixels on its shorter side, whatever the screen: the preview and
 * the file then have the same proportions down to the glow of a lamp and the size of the texts. */
const STAGE_SIDE = 720;
export const FOV = 38;

export const stageSize = (s: Shape): [number, number] => {
  const k = STAGE_SIDE / Math.min(...s.video);
  return [Math.round(s.video[0] * k), Math.round(s.video[1] * k)];
};

/** The light of a picture that is not the one on the screen is made up: a clear day with the sun high from one side, or the hour after sunset. */
const CLEAR: Rgb = [206, 224, 242];
export const day = (azimuth: number): Outside => ({ sun: { elevation: 38, azimuth }, cloud: 0.1, sky: CLEAR });
export const evening = (azimuth: number): Outside => ({ sun: { elevation: -1.8, azimuth }, cloud: 0.1, sky: CLEAR });

const rgb = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

/** The look's background as the 3D view's stage draws it in CSS (view3d.ts), without the household's own picture. */
export function paintBackground(ctx: CanvasRenderingContext2D, w: number, h: number, style: StyleDef, plan: Building, { sun, cloud }: Outside): void {
  const down = (stops: readonly (readonly [number, string])[]) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    for (const [at, c] of stops) g.addColorStop(at, c);
    return g;
  };
  const own = plan.settings.backdrop;
  const elevation = sun?.elevation ?? null;
  const hex = (c: string | null | undefined, other: string) => (c && /^#[0-9a-f]{3,8}$/i.test(c) ? c : other);
  if (own?.kind === "color") ctx.fillStyle = hex(own.color, "#0b1426");
  else if (own?.kind === "gradient") ctx.fillStyle = down([[0, hex(own.color, "#0b1426")], [1, hex(own.color2, "#03060c")]]);
  else if (style.base === "realistic") {
    const s = realisticSky(elevation, { cloud, rain: 0, snow: 0, fog: 0 });
    ctx.fillStyle = down([[0, rgb(s.top)], [0.62, rgb(s.horizon)], [1, rgb(s.ground)]]);
  } else if (style.bg) ctx.fillStyle = down([[0, style.bg[0]], [1, style.bg[1]]]);
  else {
    const stage = STAGE[style.base] ?? STAGE.neon;
    const k = (elevation === null ? 0 : Math.min(1, Math.max(0, (elevation + 4) / 16))) * (1 - 0.45 * cloud);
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
  private to = this.canvasOf(this.canvas);
  private readonly scratch = this.canvasOf(document.createElement("canvas"));
  private readonly draw: (now: number) => void;
  private readonly asks: () => void;
  private look: StageLook;
  private scene: Scene | null = null;
  private shape: Shape;
  private points: Point[] = [];
  private round: { phi: number; at: (theta: number) => Framing } | null = null;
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
    // seen from the street a house is closed: the walls before the camera do not turn into glass. On an open floor or in a
    // room they are cut low, as in a model of a house: glass walls lay as lines over what is behind them
    const walls = v.updateWalls.bind(v);
    v.updateWalls = () => {
      walls();
      if (!this.scene || this.scene.asSeen) return;
      for (const { mask, floor } of v.floors) {
        if (!this.scene.closed && floor.id === this.scene.floorId) mask.standing.value &= ~mask.glass.value;
        mask.glass.value = 0;
      }
      if (v.roof) v.roof.cheekMask.glass.value = 0;
    };
    // an upper floor stands on the house below it, not over see-through floors; a room stands alone, as in the panel
    v.setFloorStack("stacked");
    v.setSolo(true);
    // every frame of the 3D view is put together in the same task: its drawing buffer is gone after it
    v.render = (now) => {
      // (left out, but no longer waited for: the next one asked for comes)
      if (this.held || this.settling || this.disposed) return void (v.frame = 0);
      this.beforeFrame?.();
      this.paint(now);
    };
    this.applyLook();
  }

  private canvasOf(canvas: HTMLCanvasElement) {
    return { canvas, ctx: canvas.getContext("2d", { alpha: false })! };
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
    // the camera stands as far off as the shape asks: the roof does not lift because of that
    v.setRoofOpens("1");
  }

  /** The size of the preview's pixels: as many as the screen shows, no more. */
  setPreview(cssWidth: number): void {
    if (this.held) return;
    const [w, h] = stageSize(this.shape);
    const ratio = Math.min(2, Math.max(0.4, (cssWidth * Math.min(2, window.devicePixelRatio || 1)) / w));
    this.size(Math.round(w * ratio), Math.round(h * ratio), this.canvas);
    this.mist();
    this.asks();
  }

  private size(w: number, h: number, c = this.to.canvas): void {
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    // a hair more than asked, so that rounding down never leaves a row short
    this.viewer.renderer.setPixelRatio((w + 0.01) / stageSize(this.shape)[0]);
  }

  setShape(shape: Shape): void {
    this.shape = shape;
    this.round = null;
    this.sizeHost();
    // the viewer sees its new size with the next layout
    (this.viewer as unknown as { resize(): void }).resize();
  }

  /** A frame of the 3D view and with it the whole picture; false while the 3D view has nothing to draw yet. */
  private paint(now: number): boolean {
    const v = this.viewer;
    // stars and water stand still: the turn's last frame then goes over into the first
    v.sky.t0 = v.flowStart = performance.now() - 4000;
    this.lens();
    const before = v.renderer.info.render.frame;
    this.draw(now);
    if (v.renderer.info.render.frame === before || !this.scene) return false;
    const { width: w, height: h } = this.to.canvas;
    const ctx = this.to.ctx;
    paintBackground(ctx, w, h, this.look.style, this.scene.plan, this.scene.outside);
    const sky = v.sky.canvas;
    if (!sky.hidden && sky.width && sky.height) ctx.drawImage(sky, 0, 0, w, h);
    ctx.drawImage(v.renderer.domElement, 0, 0, w, h);
    if (!this.bare) paintCredits(ctx, w, h, this.credits);
    return true;
  }

  /** The lawn reaches the horizon instead of ending as a blurred disc (#829); where depth begins is the 3D view's own (viewer/depth.ts). */
  private lens(): void {
    const v = this.viewer;
    if (v.camera.far !== FAR) {
      v.camera.far = FAR;
      v.camera.updateProjectionMatrix();
    }
    const { lawn } = v.realism;
    if (lawn.scale.x !== LAWN) lawn.scale.setScalar(LAWN);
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
    const { to } = this;
    // the picture before stays until the new one stands
    this.to = this.scratch;
    try {
      return await this.stand(scene, stop);
    } finally {
      this.to = to;
      this.haze = null;
    }
  }

  private async stand(scene: Scene, stop: () => boolean): Promise<boolean> {
    const v = this.viewer;
    const had = this.scene;
    this.scene = scene;
    v.setHideRoof(!scene.roof);
    v.setExplode(scene.explode);
    v.setFloor(scene.floorId, false);
    if (had?.outside !== scene.outside) {
      const { sun, cloud, sky } = scene.outside;
      v.setWeather({ rain: 0, snow: 0, fog: 0, cloud, wind: 0, sky, disc: false });
      v.setSun(sun && { ...sun, azimuth: sun.azimuth + (scene.plan.settings.north ? -scene.plan.settings.north : 0) });
    }
    v.setWindowSpill(scene.spill);
    v.setRoofSnow(scene.festive.snow);
    v.setRoofLights(scene.festive.lights, scene.festive.outline);
    if (had?.plan !== scene.plan) v.setBuilding(scene.plan);
    if (had?.lamps !== scene.lamps) v.setDevices(scene.lamps);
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
    let open = true;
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
      // a room opens once its floor is there
      if (open && this.scene!.roomId) v.selectRoom(this.scene!.roomId);
      open = false;
      clock += 100;
      const roof = v.roofO;
      if (!this.paint(clock)) continue;
      // the roof fades out over a floor of its own: a picture taken before that has half a roof hanging over it
      const moving = v.roofO !== roof || !!v.focusWay || v.focus3d.shared.uFocus.value !== (this.scene!.roomId ? 1 : 0) || v.floors.some((f) => Math.abs(f.y - f.ty) > 1e-3 || Math.abs(f.o - f.to) > 1e-3);
      still = moving ? 0 : still + 1;
    }
    this.points = this.measure();
    this.round = null;
    return true;
  }

  /**
   * The points the picture is framed by: the walls and the roof of what it shows. The garden round it is in the picture as
   * far as there is room, it never makes the house small (#829).
   */
  private measure(): Point[] {
    const v = this.viewer;
    const scene = this.scene!;
    const shown = v.floors.filter((f) => f.to > 0.5);
    const top = Math.max(...shown.map((f) => f.floor.elevation + f.ty));
    const out: Point[] = [];
    const seen = new Set<number>();
    const add = (x: number, y: number, z: number) => {
      if (!Number.isFinite(x + y + z)) return;
      const key = (Math.round(x * 5) + 4000) * 64_000_000 + (Math.round(y * 5) + 4000) * 8000 + Math.round(z * 5) + 4000;
      if (seen.has(key)) return;
      seen.add(key);
      out.push([x, y, z]);
    };
    for (const f of shown) {
      const y = f.floor.elevation + f.ty;
      // under the roof the corners of a room are lower than its ridge: the roof itself is measured there
      const height = scene.roof && y === top ? Math.min(1, f.floor.height) : f.floor.height;
      for (const r of f.floor.rooms) for (const [x, z] of r.points) add(x, y, z), add(x, y + height, z);
    }
    if (scene.roof && v.roof?.group.visible) {
      v.roof.group.updateMatrixWorld(true);
      const walk = (o: Mesh) => {
        const at = o.visible && o.isMesh ? o.geometry?.getAttribute("position") : undefined;
        if (at) {
          const m = o.matrixWorld.elements as number[];
          for (let i = 0; i < at.count; i++) {
            const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
            add(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
          }
        }
        if (o.visible) for (const c of o.children) walk(c);
      };
      walk(v.roof.group);
    }
    return outline(out);
  }

  /** The open room as a stage seen from a side: its far walls up to their top, those on the camera's side are cut low. */
  private room(theta: number): Point[] {
    const f = this.viewer.floors.find((f) => f.floor.id === this.scene?.floorId);
    const pts = f?.floor.rooms.find((r) => r.id === this.scene?.roomId)?.points;
    if (!f || !pts) return this.points;
    const mid = (k: 0 | 1) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2;
    const [mx, mz] = [mid(0), mid(1)];
    const y = f.floor.elevation + f.ty;
    return pts.flatMap(([x, z]): Point[] => {
      const [px, pz] = [x + 0.2 * Math.sign(x - mx), z + 0.2 * Math.sign(z - mz)];
      const near = (x - mx) * Math.sin(theta) + (z - mz) * Math.cos(theta) > 0.3;
      return [[px, y, pz], [px, y + f.floor.height * (near ? 0.35 : 1), pz]];
    });
  }

  private subject = (theta: number): readonly Point[] => (this.scene?.roomId ? this.room(theta) : this.points);

  /** The side from which the subject fills this format best, of those offered. */
  best(sides: readonly (Side & { cost: number })[]): Side {
    const { theta, phi } = bestSide(this.subject, sides, { aspect: this.aspect, fov: FOV });
    return { theta, phi };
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

  /** The framing for a picture from one side. */
  fit(phi: number, theta: number): Framing {
    return frame(this.subject(theta), { aspect: this.aspect, fov: FOV, phi, theta });
  }

  /** The framing of a turn at each of its sides. */
  turn(phi: number): (theta: number) => Framing {
    if (this.round?.phi !== phi) {
      const pts = this.scene?.roomId ? [...this.room(0), ...this.room(Math.PI)] : this.points;
      this.round = { phi, at: turnFraming(pts, { aspect: this.aspect, fov: FOV, phi }) };
    }
    return this.round.at;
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
      this.to = this.canvasOf(document.createElement("canvas"));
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
   * A small square picture of each scene, seen from the side it will be taken from; the preview stands still meanwhile and
   * has its own scene back at the end. `stop` is asked before each.
   */
  thumbs(shots: readonly { scene: Scene; sides: readonly (Side & { cost: number })[] }[], px: number, back: Scene, stop: () => boolean, each: (i: number, picture: HTMLCanvasElement) => void): Promise<void> {
    const [w, h] = stageSize(this.shape);
    // drawn larger and shrunk: at so few pixels the neon lines would fill the house
    const k = (px * 3) / Math.min(w, h);
    return this.film(
      [w * k, h * k],
      async (draw) => {
        this.bare = true;
        try {
          for (const [i, { scene, sides }] of shots.entries()) {
            if (stop() || !(await this.show(scene, stop))) break;
            const { theta, phi } = this.best(sides);
            await soon();
            const from = draw(theta, this.fit(phi, theta), phi);
            const c = document.createElement("canvas");
            c.width = c.height = px;
            const ctx = c.getContext("2d")!;
            ctx.imageSmoothingQuality = "high";
            const side = Math.min(from.width, from.height);
            ctx.drawImage(from, (from.width - side) / 2, (from.height - side) / 2, side, side, 0, 0, px, px);
            each(i, c);
            await soon();
          }
        } finally {
          this.bare = false;
          if (!this.disposed) await this.show(back, () => this.disposed);
        }
      },
      false,
    );
  }

  /**
   * The colours of the 3D view on the page, there at once, until the stage's own first picture stands. So few pixels that
   * no person, car or sign on it can be made out; it is never the picture that is shared.
   */
  hang(from: HTMLCanvasElement, style: StyleDef, plan: Building, outside: Outside): void {
    const [w, h] = stageSize(this.shape);
    const few = document.createElement("canvas");
    few.width = Math.max(1, Math.round((HAZE * w) / Math.max(w, h)));
    few.height = Math.max(1, Math.round((HAZE * h) / Math.max(w, h)));
    const ctx = few.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    paintBackground(ctx, few.width, few.height, style, plan, outside);
    const k = Math.min(from.width / few.width, from.height / few.height);
    ctx.drawImage(from, (from.width - few.width * k) / 2, (from.height - few.height * k) / 2, few.width * k, few.height * k, 0, 0, few.width, few.height);
    this.haze = few;
    this.canvas.width = Math.round(w / 3);
    this.canvas.height = Math.round(h / 3);
    this.mist();
  }

  private haze: HTMLCanvasElement | null = null;

  /** (again with each new size of the canvas, which empties it) */
  private mist(): void {
    if (!this.haze) return;
    const ctx = this.canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.haze, 0, 0, this.canvas.width, this.canvas.height);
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
