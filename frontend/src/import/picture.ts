// "Save the plan picture" (#695): one floor as a PNG with a grid of one metre, coordinates along the edges, names and
// sizes, so an AI (or a person) can compare it with the floor plan and the photos. Drawn straight on a canvas: names
// from a draft are only ever text there.

import { centroid, pointInPolygon, polygonArea, type Floor, type Room, type Vec2 } from "../model.ts";
import { openingEnds } from "./opening-ends.ts";

/** Pixels per metre, the largest side of the picture, and the room round the plan for the coordinates. */
const PX_PER_M = 90;
const MAX_PX = 2400;
const MARGIN = 56;
const HEAD = 44;

const INK = { paper: "#ffffff", grid: "#e3e7ee", grid5: "#b9c2d0", text: "#1e293b", soft: "#526079", room: "#eef4fb", wall: "#334155", item: "#fdf1dc", itemLine: "#a15c00", outdoor: "#e3f3e2", outdoorLine: "#3f7d3a", door: "#15803d", window: "#1d4ed8", mark: "#b91c1c" } as const;

export interface PictureText {
  title: string;
  /** A length and an area with their unit. */
  len: (m: number) => string;
  area: (m2: number) => string;
  /** An item's name. */
  item: (m: Floor["furniture"][number]) => string;
  /** An area outside: its name, else its kind. */
  outdoor?: (a: Floor["outdoor"][number]) => string;
}

export interface PictureMark {
  n: number;
  at: Vec2;
}

/** Places tried for a room's name along each side of the room. */
const SPOTS = 9;

/** What a room's name keeps clear of: an item or a mark, in metres. */
type Thing = Pick<Floor["furniture"][number], "x" | "z" | "w" | "d" | "rotation">;

/** The furniture and the marks of a floor; `r`: a mark's radius in metres. */
export const things = (f: Floor, marks: readonly { at: Vec2 }[], r: number): Thing[] => [...f.furniture, ...marks.map((m) => ({ x: m.at[0], z: m.at[1], w: r * 2, d: r * 2, rotation: 0 }))];

/** Where a room's name (w × d metres) covers none of these things: the free place nearest to the room's middle; the middle when there is none. */
export function labelSpot(r: Room, furniture: readonly Thing[], w: number, d: number): Vec2 {
  const middle = centroid(r.points);
  const xs = r.points.map((p) => p[0]);
  const zs = r.points.map((p) => p[1]);
  const [x0, z0, x1, z1] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  const boxes = furniture
    .map((m) => {
      const [c, s] = [Math.abs(Math.cos((m.rotation * Math.PI) / 180)), Math.abs(Math.sin((m.rotation * Math.PI) / 180))];
      return { x: m.x, z: m.z, w: (m.w * c + m.d * s + w) / 2, d: (m.w * s + m.d * c + d) / 2 };
    })
    .filter((b) => b.x + b.w > x0 && b.x - b.w < x1 && b.z + b.d > z0 && b.z - b.d < z1);
  const free = ([x, z]: Vec2) =>
    !boxes.some((b) => Math.abs(b.x - x) < b.w && Math.abs(b.z - z) < b.d) && [-1, 1].every((i) => [-1, 1].every((j) => pointInPolygon([x + (i * w) / 2, z + (j * d) / 2], r.points)));
  if (free(middle)) return middle;
  let best = middle;
  let near = Infinity;
  for (let i = 1; i <= SPOTS; i++)
    for (let j = 1; j <= SPOTS; j++) {
      const p: Vec2 = [x0 + ((x1 - x0) * i) / (SPOTS + 1), z0 + ((z1 - z0) * j) / (SPOTS + 1)];
      const far = Math.hypot(p[0] - middle[0], p[1] - middle[1]);
      if (far < near && free(p)) [best, near] = [p, far];
    }
  return best;
}

/** The part of a floor the picture shows: everything on it, in whole metres. */
export function pictureBox(f: Floor, marks: readonly PictureMark[] = []): { x0: number; z0: number; x1: number; z1: number; scale: number; width: number; height: number } {
  const pts: Vec2[] = [...f.rooms.flatMap((r) => r.points), ...(f.walls ?? []).flatMap((w) => [w.a, w.b]), ...f.outdoor.flatMap((a) => a.points), ...f.furniture.map((m): Vec2 => [m.x, m.z]), ...marks.map((m) => m.at)];
  let [x0, z0, x1, z1] = pts.length ? [Infinity, Infinity, -Infinity, -Infinity] : [0, 0, 1, 1];
  for (const [x, z] of pts) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
  [x0, z0, x1, z1] = [Math.floor(x0 - 0.3), Math.floor(z0 - 0.3), Math.ceil(x1 + 0.3), Math.ceil(z1 + 0.3)];
  const scale = Math.min(PX_PER_M, (MAX_PX - MARGIN * 2) / Math.max(x1 - x0, z1 - z0));
  return { x0, z0, x1, z1, scale, width: Math.round((x1 - x0) * scale + MARGIN * 2), height: Math.round((z1 - z0) * scale + MARGIN * 2 + HEAD) };
}

/** Draws a floor. `origin` is where the file's [0, 0] lies in the plan, so the coordinates along the edges are the file's. */
export function drawPicture(ctx: CanvasRenderingContext2D, f: Floor, words: PictureText, marks: readonly PictureMark[] = [], origin: Vec2 = [0, 0]): void {
  const box = pictureBox(f, marks);
  const { scale } = box;
  const X = (x: number) => MARGIN + (x - box.x0) * scale;
  const Z = (z: number) => HEAD + MARGIN + (z - box.z0) * scale;
  const font = (px: number, weight = 400) => (ctx.font = `${weight} ${Math.round(px)}px system-ui, "Segoe UI", Roboto, sans-serif`);
  const path = (pts: readonly Vec2[]) => {
    ctx.beginPath();
    pts.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))));
    ctx.closePath();
  };
  const line = (a: Vec2, b: Vec2, colour: string, width: number) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(X(a[0]), Z(a[1]));
    ctx.lineTo(X(b[0]), Z(b[1]));
    ctx.stroke();
  };
  /** Text in the middle of a place, made smaller until it fits `room` pixels; left out when it would be too small to read. */
  const label = (s: string, x: number, y: number, px: number, room: number, colour: string, weight = 400) => {
    font(px, weight);
    const wide = ctx.measureText(s).width;
    const size = wide > room ? (px * room) / wide : px;
    if (size < 9) return;
    font(size, weight);
    ctx.fillStyle = colour;
    ctx.fillText(s, x, y);
  };

  /** A name in lines of at most `room` pixels, broken between words; three lines at most. */
  const lines = (s: string, room: number): string[] => {
    font(11.5);
    const out: string[] = [];
    for (const word of s.split(" ")) {
      const longer = out.length ? `${out[out.length - 1]} ${word}` : word;
      if (out.length && ctx.measureText(longer).width <= room) out[out.length - 1] = longer;
      else out.push(word);
    }
    return out.slice(0, 3);
  };
  // a small thing's name stands under it: the room's name keeps clear of that too
  font(13);
  const under = f.furniture.filter((m) => ctx.measureText(words.item(m)).width * 0.7 > (Math.abs(Math.round(m.rotation / 90)) % 2 === 1 ? m.d : m.w) * scale - 4).map((m) => ({ x: m.x, z: m.z + Math.max(m.w, m.d) / 2 + 16 / scale, w: Math.max(m.w, 90 / scale), d: 28 / scale, rotation: 0 }));
  const clear = [...things(f, marks, 12 / scale), ...under];
  // the names beside things are drawn over the walls
  const small: (() => void)[] = [];

  ctx.fillStyle = INK.paper;
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  label(words.title, MARGIN, HEAD / 2 + 6, 22, box.width - MARGIN * 2, INK.text, 600);
  ctx.textAlign = "center";

  for (const a of f.outdoor) {
    path(a.points);
    ctx.fillStyle = INK.outdoor;
    ctx.fill();
    ctx.strokeStyle = INK.outdoorLine;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const a of f.outdoor) {
    const name = words.outdoor?.(a);
    const xs = a.points.map((p) => p[0]);
    if (name) label(name, X(centroid(a.points)[0]), Z(centroid(a.points)[1]), 15, (Math.max(...xs) - Math.min(...xs)) * scale - 8, INK.outdoorLine, 600);
  }
  for (const r of f.rooms) {
    path(r.points);
    ctx.fillStyle = INK.room;
    ctx.fill();
  }
  // the grid over the fills, with the file's own coordinates along the edges
  const tick = (v: number) => String(Math.round(v * 100) / 100);
  const gridX: number[] = [];
  const gridZ: number[] = [];
  for (let x = Math.ceil(box.x0 - origin[0]); x + origin[0] <= box.x1; x++) gridX.push(x);
  for (let z = Math.ceil(box.z0 - origin[1]); z + origin[1] <= box.z1; z++) gridZ.push(z);
  const every = scale < 22 ? 5 : 1;
  for (const x of gridX) {
    line([x + origin[0], box.z0], [x + origin[0], box.z1], x % 5 ? INK.grid : INK.grid5, 1);
    if (x % every === 0) label(tick(x), X(x + origin[0]), HEAD + MARGIN - 16, 14, MARGIN, INK.soft);
  }
  for (const z of gridZ) {
    line([box.x0, z + origin[1]], [box.x1, z + origin[1]], z % 5 ? INK.grid : INK.grid5, 1);
    if (z % every === 0) label(tick(z), MARGIN - 22, Z(z + origin[1]), 14, MARGIN - 8, INK.soft);
  }

  for (const r of f.rooms) {
    path(r.points);
    ctx.strokeStyle = INK.wall;
    ctx.lineWidth = Math.max(2, 0.1 * scale);
    ctx.stroke();
  }
  for (const w of f.walls ?? []) line(w.a, w.b, INK.wall, Math.max(2, (w.thickness ?? 0.12) * scale));
  for (const m of f.furniture) {
    ctx.save();
    ctx.translate(X(m.x), Z(m.z));
    ctx.rotate((m.rotation * Math.PI) / 180);
    const [w, d] = [m.w * scale, m.d * scale];
    ctx.fillStyle = INK.item;
    ctx.strokeStyle = INK.itemLine;
    ctx.lineWidth = 1;
    ctx.fillRect(-w / 2, -d / 2, w, d);
    ctx.strokeRect(-w / 2, -d / 2, w, d);
    // the front, so a wrong rotation shows
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w / 2, d / 2);
    ctx.lineTo(w / 2, d / 2);
    ctx.stroke();
    ctx.restore();
    const quarter = Math.abs(Math.round(m.rotation / 90)) % 2 === 1;
    const [wide, deep] = quarter ? [d, w] : [w, d];
    // a small thing has its name under it, in as many lines as it needs
    const name = words.item(m);
    font(13);
    if (ctx.measureText(name).width * 0.7 <= wide - 4) label(name, X(m.x), Z(m.z) + (deep > 56 && marks.some((k) => Math.hypot(k.at[0] - m.x, k.at[1] - m.z) * scale < 20) ? 20 : 0), 13, wide - 4, INK.itemLine);
    else lines(name, Math.max(wide + 30, 84)).forEach((s, i, all) => {
      const inside = deep > all.length * 13 + 6 && wide >= 84;
      small.push(() => label(s, X(m.x), Z(m.z) + (inside ? (i - (all.length - 1) / 2) * 13 : deep / 2 + 10 + i * 13), 11.5, Math.max(wide + 30, 84), INK.itemLine));
    });
  }
  for (const o of f.openings) {
    const ends = openingEnds(f, o);
    if (ends) line(ends[0], ends[1], o.type === "window" ? INK.window : INK.door, Math.max(5, 0.14 * scale));
  }
  for (const r of f.rooms) {
    const xs = r.points.map((p) => p[0]);
    const zs = r.points.map((p) => p[1]);
    const [w, d] = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
    const size = `${words.len(w)} × ${words.len(d)} · ${words.area(Math.abs(polygonArea(r.points)))}`;
    font(13);
    const wide = Math.min(ctx.measureText(size).width, w * scale - 8) / scale;
    const [cx, cz] = labelSpot(r, clear, wide, 44 / scale);
    label(r.name, X(cx), Z(cz) - 10, 18, w * scale - 8, INK.text, 600);
    label(size, X(cx), Z(cz) + 11, 13, w * scale - 8, INK.soft);
  }
  for (const draw of small) draw();
  for (const m of marks) {
    ctx.beginPath();
    ctx.arc(X(m.at[0]), Z(m.at[1]), 12, 0, Math.PI * 2);
    ctx.fillStyle = INK.mark;
    ctx.fill();
    label(String(m.n), X(m.at[0]), Z(m.at[1]) + 1, 14, 22, INK.paper, 700);
  }
}

/** The picture as a PNG file; null when the browser cannot draw it. */
export function pictureBlob(f: Floor, words: PictureText, marks: readonly PictureMark[], origin: Vec2): Promise<Blob | null> {
  const box = pictureBox(f, marks);
  const canvas = document.createElement("canvas");
  canvas.width = box.width;
  canvas.height = box.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  drawPicture(ctx, f, words, marks, origin);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
