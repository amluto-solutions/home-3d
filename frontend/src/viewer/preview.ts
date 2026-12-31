// Small pictures of furniture and lamps for the editor's library: one offscreen renderer draws the
// same low-poly models as the 3D view, seen from the front at an angle, into a PNG data URL.

import { Box3, Color, DirectionalLight, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhongMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer, type Material } from "three";
import type { Furniture } from "../model.ts";
import { DRAFT_TYPE, isPackType, packItem, packMotion, usePacksQuietly, withPackItem, type FurniturePack, type PackItem } from "../packs.ts";
import { furnitureLook, pushAwning, pushFurniture, pushPackLamp, pushPackMotion, setLightLook } from "./furniture.ts";
import { GeoBuffer, LineBuffer } from "./geo.ts";
import { keepRender } from "./keep-render.ts";
import { inPaletteOf } from "./palette.ts";
import { makeStyleUniforms, themed, themeIndex, type ThemeUniform } from "./theme.ts";
import { pushLampModel, type LampModel } from "./viewer3d.ts";

let renderer: WebGLRenderer | null = null;
/** The last picture was drawn on a lost context: blank, and not worth keeping (#200). */
let blank = false;

/** Frees the shared renderer (the editor closed); the next picture makes a new one. */
export function releasePreviewRenderer(): void {
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
}

/** Whether this browser hands the WebGL picture over upside down (found out once, see `testOrientation`). */
let flipped: boolean | null = null;
let sheet: HTMLCanvasElement | null = null;

/**
 * The renderer's picture as a PNG data URL, the right way up. Some browsers and graphics drivers read a WebGL
 * canvas back with its rows from the bottom - every picture in the furniture library stood on its head (#573).
 * So the picture goes through a 2D canvas, turned over where the test picture said so.
 */
function pictureUrl(r: WebGLRenderer): string {
  const gl = r.domElement;
  sheet ??= document.createElement("canvas");
  const ctx = sheet.getContext("2d", { willReadFrequently: true });
  if (!ctx) return gl.toDataURL("image/png");
  sheet.width = gl.width;
  sheet.height = gl.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, sheet.width, sheet.height);
  if (flipped) ctx.setTransform(1, 0, 0, -1, 0, sheet.height);
  ctx.drawImage(gl, 0, 0);
  return sheet.toDataURL("image/png");
}

/** Paints the top half of a small picture and looks where it arrives on a 2D canvas. */
function testOrientation(r: WebGLRenderer): void {
  // a lost context paints nothing: ask again with the next renderer
  if (flipped !== null || r.getContext().isContextLost()) return;
  flipped = false;
  try {
    r.setPixelRatio(1);
    r.setSize(8, 8, false);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.setScissorTest(true);
    r.setScissor(0, 4, 8, 4); // from the bottom: the upper half
    r.setClearColor(0xff0000, 1);
    r.clear();
    r.setScissorTest(false);
    r.setClearColor(0x000000, 0);
    const test = document.createElement("canvas");
    test.width = test.height = 8;
    const ctx = test.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(r.domElement, 0, 0);
    const top = ctx.getImageData(4, 1, 1, 1).data[3];
    const bottom = ctx.getImageData(4, 6, 1, 1).data[3];
    flipped = bottom > 128 && top < 128;
  } catch {
    flipped = false;
  }
}

/** The shared renderer, made when there is none. */
function offscreen(): WebGLRenderer {
  if (!renderer) {
    renderer = keepRender(new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }));
    testOrientation(renderer);
  }
  return renderer;
}

/** The picture of the current render; a lost context leaves the renderer to be made anew. */
function snapshot(r: WebGLRenderer): string {
  blank = r.getContext().isContextLost();
  const url = pictureUrl(r);
  if (blank) renderer = null;
  return url;
}
const DAY = { value: themeIndex("day") };
/** Own colours in full, thin edges; numbers of its own, so the style of the house does not reach it. */
const REAL = { value: themeIndex("realistic"), style: makeStyleUniforms() };
const cache = new Map<string, string>();

export interface PreviewItem {
  type: string;
  w: number;
  d: number;
  h: number;
  variant?: string | null;
  mirror?: boolean;
  /** Lamp model for lamp types (they are drawn by the lamp code, lit). */
  lamp?: LampModel | null;
}

/**
 * The item's model (lamps lit, pack lamps from their parts) in buffers, turned by `rotation` degrees. `look`: as
 * Neon, Day (#877) or Realistic (#912) has it, whatever the house is drawn in; "house": as the house has it now. A picture
 * needs the material of the same look: Day's and Realistic's colours carry marks, white without their shader (#818).
 */
export function buildModel(item: PreviewItem, rotation = 0, look: "neon" | "day" | "real" | "house" = "neon"): { buf: GeoBuffer; lines: LineBuffer } {
  if (look !== "house") {
    const light = setLightLook(look !== "neon");
    try {
      return inPaletteOf(look, () => buildModel(item, rotation, "house"));
    } finally {
      setLightLook(light);
    }
  }
  const buf = new GeoBuffer();
  const lines = new LineBuffer();
  const packed = packItem(item.type);
  if (packed?.light) {
    pushPackLamp(buf, packed, { x: 0, z: 0, rotation, w: item.w, d: item.d, h: item.h, mirror: item.mirror }, 0, 0xffb547, true);
  } else if (item.lamp) {
    // hanging lamps hang from a ceiling just above them
    pushLampModel(buf, { x: 0, z: 0, size: [item.w, item.d, item.h], base: 0, rotation, variant: item.variant ?? null, lamp: item.lamp }, Math.max(item.h + 0.15, 0.6), 0xffb547);
  } else {
    const f: Furniture = { id: "preview", type: item.type, x: 0, z: 0, rotation, w: item.w, d: item.d, h: item.h, variant: item.variant ?? null, entity: null, power: null, ...(item.mirror ? { mirror: true } : {}) };
    pushFurniture(buf, lines, new GeoBuffer(), f, 0, true);
    // what a cover moves is not in the item itself: a picture shows it partly open
    const motion = packed && packMotion(item.type);
    if (motion) pushPackMotion(buf, packed, motion, f, 0, 0.3);
    if (item.type === "awning") pushAwning(buf, f, 0, 1);
  }
  return { buf, lines };
}

/** PNG data URL of an item in its real colours, whatever style the house has (#912; cached per type and size); `packs` are needed for pack furniture. */
export function furniturePreview(item: PreviewItem, size = 180, packs?: FurniturePack[], brightness = 1.3): string {
  const key = `${item.type}|${item.w}|${item.d}|${item.h}|${item.variant ?? ""}|${size}|${brightness}|${furnitureLook()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (packs) usePacksQuietly(packs);
  const url = picture(buildModel(item, 0, "real"), size, new Vector3(0.9, 0.75, 1.3), brightness, REAL);
  // a library item drawn before its recipe came (#44) is a plain box: not kept, the next call draws it properly
  if (!blank && (!isPackType(item.type) || packItem(item.type))) cache.set(key, url);
  return url;
}

/**
 * A picture of an item that need not be installed, drawn like a placed pack item at its default size, seen from `yaw`
 * degrees around it (0: from the front) and `pitch` degrees above: in its real colours like the library's, or for the item
 * editor's live picture (#13) as Day has it (`light`, for a light background, #84) or as Neon has it (`light` false).
 */
export function itemPicture(item: PackItem, size = 320, yaw = 35, pitch = 25, light?: boolean, zoom = 1): string {
  const [w, d, h] = item.size;
  const model = withPackItem(DRAFT_TYPE, item, () => buildModel({ type: DRAFT_TYPE, w, d, h }, 0, light === undefined ? "real" : light ? "day" : "neon"));
  const a = (yaw * Math.PI) / 180;
  const b = (Math.max(-80, Math.min(80, pitch)) * Math.PI) / 180;
  return picture(model, size, new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), 1.3, light ?? REAL, true, zoom);
}

const matt = () => new MeshPhongMaterial({ vertexColors: true, flatShading: true, specular: 0x000000, shininess: 0 });
/** Daylight from the front left, as in Realistic. */
function daylight(scene: Scene): void {
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-0.5, 1.6, 1);
  scene.add(new HemisphereLight(0xffffff, 0xb8b0a8, 1.5), sun);
}

/** Draw a model seen from `dir` (towards the camera) into a square PNG data URL, the model filling it. */
function picture({ buf, lines }: { buf: GeoBuffer; lines: LineBuffer }, size: number, dir: Vector3, brightness: number, light: boolean | ThemeUniform = false, steady = false, zoom = 1, more?: (scene: Scene, wall: Material, lines: Material) => void): string {
  const renderer = offscreen();
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  // the neon palette is made for a dark room: pictures get a little more light and brighter edges
  const real = light === REAL;
  // (Day's marked colours are read as they are)
  if (light === true) brightness = 1;
  const mesh = new Mesh(buf.geometry(), real ? matt() : new MeshBasicMaterial({ vertexColors: true, color: new Color(brightness, brightness, brightness) }));
  const edges = new LineSegments(lines.geometry(), new LineBasicMaterial({ vertexColors: true, color: new Color(brightness * 1.8, brightness * 1.8, brightness * 1.8) }));
  if (real) daylight(scene);
  if (light) {
    // the 3D view's day look (theme.ts), so the picture matches a light plan
    const look = light === true ? DAY : light;
    themed(mesh.material, look);
    themed(edges.material, look, true);
    edges.material.transparent = real;
  }
  scene.add(mesh, edges);
  // an own model (#633) in the same materials, or its own lit ones
  more?.(scene, mesh.material, edges.material);

  // fit the item's box into the picture
  const box = new Box3().setFromObject(scene);
  const center = box.isEmpty() ? new Vector3() : box.getCenter(new Vector3());
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  camera.position.copy(center).add(dir.clone().normalize().multiplyScalar(20));
  camera.lookAt(center);
  camera.updateMatrixWorld();
  // the camera looks at the centre: the corners' distances in view space give the picture's extent
  let r = 0.05;
  if (!box.isEmpty())
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const p = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
          r = Math.max(r, Math.abs(p.x), Math.abs(p.y));
        }
  // steady (#290): fit the box's bounding sphere, so turning the item never changes the scale; `zoom` magnifies
  if (steady && !box.isEmpty()) r = Math.max(0.05, box.getSize(new Vector3()).length() / 2);
  const pad = (r * 1.12) / Math.max(0.2, zoom);
  camera.left = -pad;
  camera.right = pad;
  camera.top = pad;
  camera.bottom = -pad;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = snapshot(renderer);

  mesh.geometry.dispose();
  (mesh.material as Material).dispose();
  edges.geometry.dispose();
  (edges.material as LineBasicMaterial).dispose();
  return url;
}

/** A picture of what `more` puts in the scene (an own model, #633: models/layer.ts), handed the neon materials. */
export function scenePicture(size: number, dir: Vector3, light: boolean, zoom: number, more: (scene: Scene, wall: Material, lines: Material) => void): string {
  return picture({ buf: new GeoBuffer(), lines: new LineBuffer() }, size, dir, 1.3, light, true, zoom, more);
}

export interface FrontPicture {
  url: string;
  /** What the picture covers, in metres: across (x, from the item's centre, right as seen) and up from its base (y). */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * The item seen straight from the front without perspective (the wall view): `rotation` is its turn relative
 * to the viewer (0 = its front faces the viewer), the picture covers exactly the model's extent at `pxPerM`.
 */
export function furnitureFront(item: PreviewItem, rotation: number, pxPerM = 160, packs?: FurniturePack[]): FrontPicture | null {
  const key = `front|${item.type}|${item.w}|${item.d}|${item.h}|${item.variant ?? ""}|${Math.round(rotation)}|${pxPerM}|${furnitureLook()}`;
  const hit = frontCache.get(key);
  if (hit) return hit;
  if (packs) usePacksQuietly(packs);
  // in its real colours, like the library's picture
  const { buf, lines } = buildModel(item, rotation, "real");
  const mesh = new Mesh(buf.geometry(), matt());
  const edges = new LineSegments(lines.geometry(), new LineBasicMaterial({ vertexColors: true, transparent: true }));
  themed(mesh.material, REAL);
  themed(edges.material, REAL, true);
  const box = new Box3().setFromObject(mesh);
  if (box.isEmpty()) return null;
  const x0 = box.min.x;
  const x1 = box.max.x;
  const y0 = Math.max(0, box.min.y);
  const y1 = box.max.y;
  const w = Math.max(1, Math.min(1024, Math.round((x1 - x0) * pxPerM)));
  const h = Math.max(1, Math.min(1024, Math.round((y1 - y0) * pxPerM)));
  const renderer = offscreen();
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  daylight(scene);
  scene.add(mesh, edges);
  // straight from the front (+z), the box exactly in the picture
  const camera = new OrthographicCamera(x0, x1, y1, y0, 0.01, 100);
  camera.position.set(0, 0, 50);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = snapshot(renderer);
  mesh.geometry.dispose();
  mesh.material.dispose();
  edges.geometry.dispose();
  edges.material.dispose();
  const out = { url, x0, x1, y0, y1 };
  if (!blank && (!isPackType(item.type) || packItem(item.type))) frontCache.set(key, out);
  return out;
}

const frontCache = new Map<string, FrontPicture>();
