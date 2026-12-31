// Festive roof (#594): the snow skin on the roof and the fairy lights along its eaves, as children of the roof's parts
// (they ride and fade with the roof). Built when the roof is built or the lights change, never per frame: a frame only
// sets the materials' opacity (the fade, day and night) and, while the bulbs twinkle, their colours a few times a second.
// The arrays come from snow.ts (ported from NeonPlan 3D 4.0.2, MIT, Mastershort).
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, type Group, Mesh, MeshBasicMaterial, type Object3D, Points, PointsMaterial } from "three";
import type { RoofFace } from "../solar.ts";
import type { RoofLightsMode } from "../winter.ts";
import { dotTexture, roofLightPoints, roofSnowGeometry, type FaceHole } from "./snow.ts";

/** One part of the roof: its group, its faces and its own height origin. */
export interface FestivePart {
  group: Group;
  faces: readonly RoofFace[];
  dy: number;
}

/** How fast the snow and the lights come and go (ms). */
const FADE_TAU = 700;
/**
 * The smallest a bulb and its glow are drawn, in CSS pixels: from across the plot a 16 cm bulb is under a pixel, so the
 * chain is drawn at least this size and reads as a glowing line along the eave (as real fairy lights do from afar).
 */
const MIN_CORE_PX = 3;
const MIN_HALO_PX = 12;

/**
 * How far a bulb is drawn towards the camera for the depth test (m): a bulb hangs a few centimetres under its eave, and
 * its spot, drawn larger than the bulb from afar, would be cut by the roof's own edge right above it.
 */
const DEPTH_PULL = 0.35;

/**
 * A points material that never draws a point smaller than `min.value` device pixels, tested for depth a little nearer
 * the camera (DEPTH_PULL) so the roof's edge does not cut it; the point stays where it is on the screen.
 */
function minSized(m: PointsMaterial, min: { value: number }, key: string): PointsMaterial {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.minPx = min;
    shader.vertexShader = `uniform float minPx;\n${shader.vertexShader}`
      .replace("#include <project_vertex>", `#include <project_vertex>\ngl_Position = projectionMatrix * vec4( mvPosition.xyz * max( 0.0, 1.0 - ${DEPTH_PULL.toFixed(2)} / length( mvPosition.xyz ) ), 1.0 );`)
      .replace("#include <clipping_planes_vertex>", "gl_PointSize = max( gl_PointSize, minPx );\n#include <clipping_planes_vertex>");
  };
  m.customProgramCacheKey = () => key;
  return m;
}

interface Chain {
  geometry: BufferGeometry;
  base: Float32Array;
  phase: Float32Array;
  speed: Float32Array;
}

/** How long after the first roof a home still counts as opening (its states come in after the plan). */
const OPENING_MS = 5000;

export class FestiveRoof {
  private parts: FestivePart[] = [];
  private all: readonly RoofFace[] = [];
  private holes: ReadonlyMap<string, readonly FaceHole[]> = new Map();
  private snowTarget = 0;
  /** When the first roof was there: what a home opens with stands at once, only a change after it fades. */
  private openedAt: number | null = null;
  private snowO = 0;
  private mode: RoofLightsMode = "off";
  private outline = false;
  private lightsO = 0;
  private snowObjs: Mesh[] = [];
  private lightObjs: Object3D[] = [];
  private chains: Chain[] = [];
  private twinkled = false;
  private twinkledAt = -1e9;
  private snowMat: MeshBasicMaterial | null = null;
  private coreMat: PointsMaterial | null = null;
  private haloMat: PointsMaterial | null = null;
  private readonly coreMin = { value: MIN_CORE_PX };
  private readonly haloMin = { value: MIN_HALO_PX };

  /** The roof was built again: the snow and the lights go onto its new parts. */
  attach(parts: FestivePart[], all: readonly RoofFace[], holes: ReadonlyMap<string, readonly FaceHole[]>): void {
    this.detach();
    this.parts = parts;
    this.all = all;
    this.holes = holes;
    this.openedAt ??= performance.now();
    this.standAtOnce();
    if (this.snowTarget > 0 || this.snowO > 0) this.buildSnow();
    if (this.mode !== "off" || this.lightsO > 0) this.buildLights();
  }

  /** Takes the snow and the lights off the roof's parts (before the roof goes). */
  detach(): void {
    this.dropSnow();
    this.dropLights();
    this.parts = [];
  }

  /** How much snow lies on the roof (0 … 1); it fades to the new amount. */
  setSnow(level: number): void {
    const l = Math.round(Math.max(0, Math.min(1, level)) * 10) / 10;
    if (l === this.snowTarget) return;
    this.snowTarget = l;
    this.standAtOnce();
    if (l > 0 && !this.snowObjs.length) this.buildSnow();
  }

  /** The fairy lights: off, warm white or colourful, along the eaves only or the whole outline. */
  setLights(mode: RoofLightsMode, outline: boolean): void {
    if (mode === this.mode && outline === this.outline) return;
    const rebuild = mode !== "off" && (mode !== this.mode || outline !== this.outline || !this.lightObjs.length);
    this.mode = mode;
    this.outline = outline;
    this.standAtOnce();
    if (rebuild) this.buildLights();
  }

  private standAtOnce(): void {
    if (this.openedAt === null || performance.now() - this.openedAt > OPENING_MS) return;
    this.snowO = this.snowTarget;
    this.lightsO = this.mode === "off" ? 0 : 1;
  }

  /** Whether anything festive is on the roof now (snow or lights, also while fading). */
  get active(): boolean {
    return this.snowObjs.length > 0 || this.lightObjs.length > 0;
  }

  /**
   * One frame: the fade, the brightness by the time of day (night 0 … 1), the roof's own fade (0 … 1) and the twinkle
   * (when allowed). `moving` while something fades, `twinkling` while the bulbs twinkle.
   */
  step(dt: number, now: number, night: number, roof: number, twinkle: boolean, low: boolean, pixelRatio = 1): { moving: boolean; twinkling: boolean } {
    this.coreMin.value = MIN_CORE_PX * pixelRatio;
    this.haloMin.value = MIN_HALO_PX * pixelRatio;
    const k = 1 - Math.exp(-dt / FADE_TAU);
    const lightsTarget = this.mode === "off" ? 0 : 1;
    const before = [this.snowO, this.lightsO];
    this.snowO += (this.snowTarget - this.snowO) * k;
    if (Math.abs(this.snowTarget - this.snowO) < 0.004) this.snowO = this.snowTarget;
    this.lightsO += (lightsTarget - this.lightsO) * k;
    if (Math.abs(lightsTarget - this.lightsO) < 0.004) this.lightsO = lightsTarget;
    if (this.snowO === 0 && this.snowTarget === 0 && this.snowObjs.length) this.dropSnow();
    if (this.lightsO === 0 && lightsTarget === 0 && this.lightObjs.length) this.dropLights();
    // white snow over a roof that is half gone hangs as sheets over the rooms: it goes first, and the lights with it
    const r = Math.max(0, Math.min(1, (roof - 0.7) / 0.3));
    if (this.snowMat) this.snowMat.opacity = 0.85 * this.snowO * r;
    // faint by day, bright after sunset
    if (this.coreMat) this.coreMat.opacity = this.lightsO * r * (0.35 + 0.65 * night);
    if (this.haloMat) this.haloMat.opacity = this.lightsO * r * (0.04 + 0.18 * night);
    // a glow nobody can see in daylight is not drawn
    const dim = !!this.haloMat && this.haloMat.opacity < 0.05;
    for (const o of this.snowObjs) o.visible = r > 0;
    for (const o of this.lightObjs) o.visible = r > 0 && !((low || dim) && (o as Points).material === this.haloMat);
    const moving = before[0] !== this.snowO || before[1] !== this.lightsO;
    const shown = this.lightObjs.length > 0 && r > 0.02;
    const twinkling = twinkle && shown;
    // four small steps a second, also while the house turns: each writes every bulb's colour again
    if (twinkling && now - this.twinkledAt > 200) {
      this.twinkledAt = now;
      this.twinkle(now / 1000);
    }
    if (!twinkling && this.twinkled) this.still();
    return { moving, twinkling };
  }

  /** Lets go of everything (the view closes). */
  dispose(): void {
    this.detach();
    this.snowMat?.dispose();
    this.coreMat?.dispose();
    this.haloMat?.dispose();
    this.snowMat = this.coreMat = this.haloMat = null;
  }

  private buildSnow(): void {
    this.dropSnow();
    for (const part of this.parts) {
      const g = roofSnowGeometry(part.faces, part.dy, this.holes);
      if (!g) continue;
      this.snowMat ??= new MeshBasicMaterial({ color: 0xf1f5ff, transparent: true, opacity: 0, side: DoubleSide, forceSinglePass: true, depthWrite: false });
      const mesh = new Mesh(g, this.snowMat);
      // under the living solar overlay (render order 9): the modules stay readable in the snow
      mesh.renderOrder = 8;
      part.group.add(mesh);
      this.snowObjs.push(mesh);
    }
  }

  private dropSnow(): void {
    for (const m of this.snowObjs) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.snowObjs = [];
  }

  private buildLights(): void {
    this.dropLights();
    for (const part of this.parts) {
      const bulbs = roofLightPoints(part.faces, part.dy, this.mode === "color", this.outline, this.all, this.holes);
      if (!bulbs) continue;
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(bulbs.positions, 3));
      g.setAttribute("color", new Float32BufferAttribute(bulbs.colors.slice(), 3));
      const n = bulbs.positions.length / 3;
      const phase = new Float32Array(n);
      const speed = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        phase[i] = Math.random() * Math.PI * 2;
        // a slow twinkle: one swell every 4 to 10 seconds
        speed[i] = 0.6 + Math.random() * 0.9;
      }
      this.chains.push({ geometry: g, base: bulbs.colors, phase, speed });
      // the lights' own colour in every look: no tone mapping or fog dims them
      this.coreMat ??= minSized(new PointsMaterial({ size: 0.16, vertexColors: true, sizeAttenuation: true, map: dotTexture(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }), this.coreMin, "fp3d-bulb-core");
      // a soft glow round each bulb, added over what lies behind
      this.haloMat ??= minSized(new PointsMaterial({ size: 0.6, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true, map: dotTexture(), toneMapped: false, fog: false }), this.haloMin, "fp3d-bulb-halo");
      const pts = new Points(g, this.coreMat);
      const halo = new Points(g, this.haloMat);
      pts.renderOrder = 10;
      halo.renderOrder = 11;
      part.group.add(pts, halo);
      this.lightObjs.push(pts, halo);
    }
  }

  private dropLights(): void {
    for (const o of this.lightObjs) o.removeFromParent();
    for (const c of this.chains) c.geometry.dispose();
    this.lightObjs = [];
    this.chains = [];
    this.twinkled = false;
  }

  /** Each bulb swells and dims on its own slow beat (only its colour changes; nothing is built). */
  private twinkle(t: number): void {
    for (const c of this.chains) {
      const attr = c.geometry.getAttribute("color") as Float32BufferAttribute;
      const out = attr.array as Float32Array;
      for (let i = 0; i < c.phase.length; i++) {
        const b = 0.62 + 0.38 * Math.sin(t * c.speed[i] + c.phase[i]);
        out[i * 3] = c.base[i * 3] * b;
        out[i * 3 + 1] = c.base[i * 3 + 1] * b;
        out[i * 3 + 2] = c.base[i * 3 + 2] * b;
      }
      attr.needsUpdate = true;
    }
    this.twinkled = true;
  }

  /** Back to a steady glow (reduced motion, the tablet level, a hidden page). */
  private still(): void {
    for (const c of this.chains) {
      const attr = c.geometry.getAttribute("color") as Float32BufferAttribute;
      (attr.array as Float32Array).set(c.base);
      attr.needsUpdate = true;
    }
    this.twinkled = false;
  }
}
