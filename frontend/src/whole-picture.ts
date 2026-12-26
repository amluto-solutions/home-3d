// A picture that is the content of its box is shown whole (#844): a doorbell's tall picture is not cut to a wide strip.
// The free sides have the same picture, small and soft, drawn from the one that has loaded: nothing is fetched twice.
//
//   ${whole({ src, cls: "cam", live, inner: html`<button …>` })}     in a component that has `wholeCss` in its styles
//
// `live` is Home Assistant's player (live-camera.ts): it gets the shape of the camera's picture and lies over the same soft
// sides. What the box looks like (its size, its corners) is the component's.

import { css, html, nothing, type TemplateResult } from "lit";
import { pictureGone, pictureHere } from "./broken-picture.ts";
import type { LiveCamera } from "./live-camera.ts";

/** Width by height of the pictures seen, by their address without what changes with every still. */
const shapes = new Map<string, number>();
/** The still that is on show behind a live picture: while that plays no other is fetched. */
const shown = new Map<string, string>();

const keyOf = (src: string): string => (/\/api\/camera_proxy\//.test(src) ? src.split("?")[0]! : src);
const keep = <T>(map: Map<string, T>, key: string, value: T): void => {
  // a TV has a new address with every film
  if (map.size > 200) map.clear();
  map.set(key, value);
};

/** Width by height of a picture seen before; 0: not known yet. */
export const shapeOf = (src: string | null | undefined): number => (src && shapes.get(keyOf(src))) || 0;
/** Higher than wide. */
export const isTall = (src: string | null | undefined): boolean => shapeOf(src) > 0 && shapeOf(src) < 1;

/** Notes the shape of a picture that has loaded. */
export function noteShape(src: string, img: Pick<HTMLImageElement, "naturalWidth" | "naturalHeight">): number {
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || !h) return shapeOf(src);
  keep(shapes, keyOf(src), w / h);
  return w / h;
}

const SOFT_W = 48;
const SOFT_H = 27;

/** Draws the picture small and soft over the canvas behind it. True: the picture is black from edge to edge. */
export function drawSoft(canvas: HTMLCanvasElement, img: HTMLImageElement): boolean {
  const c = canvas.getContext("2d");
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!c || !w || !h) return false;
  canvas.width = SOFT_W;
  canvas.height = SOFT_H;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  // the middle of the picture in the shape of a screen; twice down and up is as good as a blur, and costs a tablet nothing
  const [bw, bh] = [Math.min(w, (h * 16) / 9), Math.min(h, (w * 9) / 16)];
  c.drawImage(img, (w - bw) / 2, (h - bh) / 2, bw, bh, 0, 0, SOFT_W, SOFT_H);
  let black = false;
  try {
    black = !c.getImageData(0, 0, SOFT_W, SOFT_H).data.some((v, i) => i % 4 < 3 && v > 14);
  } catch {
    // a picture of another server does not say
  }
  c.drawImage(canvas, 0, 0, SOFT_W, SOFT_H, 0, 0, 8, 5);
  c.drawImage(canvas, 0, 0, 8, 5, 0, 0, SOFT_W, SOFT_H);
  c.fillStyle = "rgba(0, 0, 0, 0.38)";
  c.fillRect(0, 0, SOFT_W, SOFT_H);
  return black;
}

/** The screens that came black: an app that protects its film leaves nothing of it in a screenshot. */
const blacks = new Set<string>();
export const isBlack = (src: string | null | undefined): boolean => !!src && blacks.has(src);

/** The picture of a TV: a screenshot that came black gives way to what else there is. */
export const tvArt = (tv: { picture: string | null; shows: string | null; spare: string | null }): string | null => (tv.shows === "screen" && isBlack(tv.picture) ? tv.spare : tv.picture);

/** For `@load`: shows the picture whole if it is tall, and what is behind it. */
export function wholeHere(e: Event): void {
  pictureHere(e);
  const img = e.currentTarget as HTMLImageElement;
  const src = img.getAttribute("src") ?? "";
  const box = img.parentElement;
  const shape = noteShape(src, img);
  if (!box || !shape) return;
  keep(shown, keyOf(src), src);
  box.toggleAttribute("data-tall", shape < 1);
  box.style.setProperty("--shape", shape.toFixed(4));
  if (!drawSoft(box.querySelector<HTMLCanvasElement>(":scope > .soft") ?? document.createElement("canvas"), img)) return;
  if (blacks.size > 200) blacks.clear();
  blacks.add(src);
}

/** Tells Home Assistant's player the shape of the picture; without it a tall one is as wide as its box and cut below. */
function fitLive(live: LiveCamera, shape: number): void {
  const ratio = `${Math.round((shape || 16 / 9) * 1000)}x1000`;
  if (!live.cameraConfig || live.cameraConfig.aspect_ratio === ratio) return;
  live.cameraConfig = { ...live.cameraConfig, aspect_ratio: ratio };
  live.setConfig?.(live.cameraConfig);
}

export interface WholeOptions {
  src: string | null;
  cls: string;
  alt?: string;
  /** Home Assistant's player, once it is there. */
  live?: LiveCamera | null;
  /** What lies over the picture. */
  inner?: unknown;
  /** After the picture has loaded or failed. */
  done?: (ok: boolean) => void;
}

export function whole({ src, cls, alt = "", live, inner, done }: WholeOptions): TemplateResult {
  const still = src && live ? (shown.get(keyOf(src)) ?? src) : src;
  const shape = shapeOf(still);
  if (live) fitLive(live, shape);
  return html`<div class="whole ${cls}" ?data-tall=${shape > 0 && shape < 1} ?data-live=${!!live} style=${shape ? `--shape: ${shape.toFixed(4)}` : ""}>
    <canvas class="soft" width="1" height="1" aria-hidden="true"></canvas>
    ${still ? html`<img src=${still} alt=${alt} @error=${(e: Event) => (pictureGone(e), done?.(false))} @load=${(e: Event) => (wholeHere(e), done?.(true))} />` : nothing}${live ?? nothing}${inner ?? nothing}
  </div>`;
}

export const wholeCss = css`
  .whole {
    position: relative;
    overflow: hidden;
    container-type: size;
  }
  .whole > .soft,
  .whole > img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }
  .whole > img {
    object-fit: contain;
  }
  .whole[data-no-picture] > .soft {
    visibility: hidden;
  }
  .whole[data-live] > img {
    visibility: hidden !important;
  }
  /* a tap anywhere on the picture */
  .whole > .open {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: inherit;
    background: none;
    cursor: pointer;
  }
  .whole > .open:focus-visible {
    outline: 3px solid var(--fp3d-accent);
    outline-offset: -4px;
  }
  /* the player is exactly as large as its picture, so the soft sides show beside it */
  .whole > :is(hui-picture-entity-card, hui-error-card) {
    position: absolute;
    inset: 0;
    display: block;
    margin: auto;
    height: fit-content;
    width: 100%;
    width: min(100cqw, 100cqh * var(--shape, 1.7778));
    pointer-events: none;
    --ha-card-background: transparent;
    --ha-card-border-width: 0;
    --ha-card-border-radius: 0;
    --ha-card-box-shadow: none;
  }
`;
