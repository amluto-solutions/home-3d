// The elevation view of a kit (#597, shared with the wardrobe kit #602): a wall seen from the front with its doors and
// windows, and the kit's units on it as boxes to tap. Below it, the row editing every such kit needs: move a unit along
// its row, put one in, copy it, take it out. A row always fills its stretch of wall: what is left over is a "flex" unit
// (a filler, a gap) that gives way when a unit is put in or made wider, and a unit taken out leaves one in its place.
// The drawing is a Lit template (it is in the kits bundle); the row editing is plain logic, tested on its own.

import { html, nothing, svg, type TemplateResult } from "lit";

/** A unit on the wall: millimetres along the wall from its left end (seen from the room) and above the floor. */
export interface ElevationBox {
  /** What is handed back when it is tapped ("b:3": a kit's own key). */
  key: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Its name and a second line (its width). */
  label: string;
  sub?: string;
  /** How it is drawn: a cupboard, an appliance, a gap left free, a filler or panel, or something hanging on the wall. */
  kind: "unit" | "appliance" | "gap" | "filler" | "wall";
  /** Its front's colour ("#rrggbb"), as a swatch. */
  colour?: string;
}

/** A door or a window in the wall (mm). */
export interface ElevationOpening {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  kind: "window" | "door";
}

export interface Elevation {
  /** The stretch of wall shown (mm) and the ceiling's height. */
  length: number;
  height: number;
  boxes: ElevationBox[];
  openings: ElevationOpening[];
  /** Level lines across the units (the worktop: mm above the floor), drawn behind the boxes. */
  levels?: { y: number; x0: number; x1: number }[];
}

export interface ElevationOptions {
  selected: string | null;
  onSelect: (key: string) => void;
  /** The view's name for assistive technology ("Run A, seen from the front"). */
  label: string;
}

/** The wall and its units, as an SVG that fills its width; units are buttons. */
export function renderElevation(e: Elevation, o: ElevationOptions): TemplateResult {
  const pad = 60;
  const W = Math.max(600, e.length);
  const H = Math.max(1800, e.height);
  const Y = (y: number) => H - y;
  const font = Math.max(42, Math.min(80, W / 45));
  const choose = (key: string) => (ev: Event) => {
    ev.stopPropagation();
    o.onSelect(key);
  };
  const key = (k: string) => (ev: KeyboardEvent) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      o.onSelect(k);
    }
  };
  return html`<svg class="ke-elev" viewBox="${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}" role="group" aria-label=${o.label} preserveAspectRatio="xMidYMid meet">
    <rect class="ke-elev-wall" x="0" y="0" width=${W} height=${H}></rect>
    ${e.openings.map((g) => svg`<rect class="ke-elev-${g.kind}" x=${g.x0} y=${Y(g.y1)} width=${Math.max(1, g.x1 - g.x0)} height=${Math.max(1, g.y1 - g.y0)}></rect>
      ${g.kind === "window" ? svg`<line class="ke-elev-mullion" x1=${(g.x0 + g.x1) / 2} x2=${(g.x0 + g.x1) / 2} y1=${Y(g.y1)} y2=${Y(g.y0)}></line>` : nothing}`)}
    ${(e.levels ?? []).map((l) => svg`<line class="ke-elev-level" x1=${l.x0} x2=${l.x1} y1=${Y(l.y)} y2=${Y(l.y)}></line>`)}
    ${e.boxes.map((b) => {
      const w = b.x1 - b.x0;
      const h = b.y1 - b.y0;
      const on = o.selected === b.key;
      const fs = Math.min(font, w / 3.2);
      const showText = w >= 120 && h >= fs * 2.2;
      const name = b.sub ? `${b.label}, ${b.sub}` : b.label;
      return svg`<g class="ke-elev-box ${b.kind} ${on ? "on" : ""}" role="button" tabindex="0" aria-pressed=${on ? "true" : "false"} aria-label=${name} @click=${choose(b.key)} @keydown=${key(b.key)}>
        <rect x=${b.x0 + 4} y=${Y(b.y1) + 4} width=${Math.max(2, w - 8)} height=${Math.max(2, h - 8)} rx="14"></rect>
        ${b.colour && w > 60 ? svg`<rect class="ke-elev-swatch" x=${b.x0 + 18} y=${Y(b.y1) + 18} width=${Math.min(80, w / 4)} height=${Math.min(80, h / 6)} rx="8" fill=${b.colour}></rect>` : nothing}
        ${showText ? svg`<text x=${b.x0 + w / 2} y=${Y(b.y0 + h / 2) - fs * 0.15} font-size=${fs}>${b.label}</text>${b.sub ? svg`<text class="sub" x=${b.x0 + w / 2} y=${Y(b.y0 + h / 2) + fs * 1.05} font-size=${fs * 0.85}>${b.sub}</text>` : nothing}` : nothing}
        <title>${name}</title>
      </g>`;
    })}
    <line class="ke-elev-floor" x1=${-pad} x2=${W + pad} y1=${H} y2=${H}></line>
  </svg>`;
}

/** The look of the elevation view (shared by every kit that shows one). */
export const elevationCss = `
  .ke-elev { width: 100%; height: auto; max-height: 340px; display: block; touch-action: manipulation; }
  .ke-elev-wall { fill: color-mix(in srgb, var(--fp3d-text) 4%, transparent); stroke: var(--fp3d-line); stroke-width: 6; }
  .ke-elev-window { fill: color-mix(in srgb, #7cc7ff 22%, transparent); stroke: #7cc7ff; stroke-width: 8; }
  .ke-elev-door { fill: color-mix(in srgb, var(--fp3d-text) 8%, transparent); stroke: var(--fp3d-muted); stroke-width: 8; stroke-dasharray: 30 20; }
  .ke-elev-mullion { stroke: #7cc7ff; stroke-width: 6; }
  .ke-elev-level { stroke: var(--fp3d-muted); stroke-width: 10; opacity: 0.6; }
  .ke-elev-floor { stroke: var(--fp3d-text); stroke-width: 10; }
  .ke-elev-box { cursor: pointer; outline: none; }
  .ke-elev-box rect:first-child { fill: color-mix(in srgb, var(--fp3d-panel) 70%, transparent); stroke: var(--fp3d-text); stroke-opacity: 0.55; stroke-width: 6; }
  .ke-elev-box.appliance rect:first-child { fill: color-mix(in srgb, var(--fp3d-accent) 14%, var(--fp3d-panel)); }
  .ke-elev-box.wall rect:first-child { fill: color-mix(in srgb, var(--fp3d-panel) 55%, transparent); }
  .ke-elev-box.gap rect:first-child, .ke-elev-box.filler rect:first-child { fill: transparent; stroke-dasharray: 24 18; stroke-opacity: 0.4; }
  .ke-elev-box:hover rect:first-child { stroke: var(--fp3d-accent); stroke-opacity: 1; }
  .ke-elev-box:focus-visible rect:first-child { stroke: var(--fp3d-accent); stroke-opacity: 1; stroke-width: 14; }
  .ke-elev-box.on rect:first-child { stroke: var(--fp3d-accent); stroke-opacity: 1; stroke-width: 16; fill: color-mix(in srgb, var(--fp3d-accent) 22%, var(--fp3d-panel)); }
  .ke-elev-box text { fill: var(--fp3d-text); text-anchor: middle; dominant-baseline: middle; pointer-events: none; font-family: inherit; }
  .ke-elev-box text.sub { fill: var(--fp3d-muted); }
  .ke-elev-swatch { stroke: rgba(0, 0, 0, 0.35); stroke-width: 4; }
`;

// ------------------------------------------------------------------ editing a row

/** A unit in a row: its width (mm). */
export interface RowItem {
  w: number;
}

/** What a row's editing needs to know of its units: which give way, and how a new one of those is made. */
export interface RowRules<T extends RowItem> {
  isFlex: (u: T) => boolean;
  flex: (w: number) => T;
}

/** Neighbouring flex units as one. */
function merge<T extends RowItem>(row: T[], r: RowRules<T>): T[] {
  const out: T[] = [];
  for (const u of row) {
    const last = out[out.length - 1];
    if (last && r.isFlex(last) && r.isFlex(u)) out[out.length - 1] = r.flex(last.w + u.w);
    else if (u.w > 0) out.push(u);
  }
  return out;
}

/**
 * Take `need` mm from the flex units of a row, nearest to `from` first (never the unit at `keep`). Null when they
 * do not have that much.
 */
function takeFromFlex<T extends RowItem>(row: T[], need: number, from: number, keep: number, r: RowRules<T>): T[] | null {
  if (need <= 0) return row;
  const order = row.map((_, i) => i).filter((i) => i !== keep && r.isFlex(row[i])).sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
  if (order.reduce((s, i) => s + row[i].w, 0) < need) return null;
  const out = [...row];
  let left = need;
  for (const i of order) {
    const take = Math.min(out[i].w, left);
    out[i] = r.flex(out[i].w - take);
    left -= take;
    if (!left) break;
  }
  return out.filter((u) => u.w > 0);
}

/** The unit at `i` swapped with its neighbour (dir -1: to the left). */
export function moveItem<T extends RowItem>(row: readonly T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (i < 0 || i >= row.length || j < 0 || j >= row.length) return [...row];
  const out = [...row];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** The unit at `i` taken out: a flex unit of its width takes its place, so the others stay where they are. */
export function removeItem<T extends RowItem>(row: readonly T[], i: number, r: RowRules<T>): T[] {
  if (i < 0 || i >= row.length) return [...row];
  const out = [...row];
  out[i] = r.flex(row[i].w);
  return merge(out, r);
}

/**
 * A unit put in after `i` (at the start of a flex unit when `i` is one): the room comes out of the flex units, nearest
 * first. Null when the row has no such room.
 */
export function insertItem<T extends RowItem>(row: readonly T[], i: number, item: T, r: RowRules<T>): { row: T[]; index: number } | null {
  const at = i < 0 ? 0 : r.isFlex(row[i]) ? i : i + 1;
  const out = [...row];
  out.splice(at, 0, item);
  const taken = takeFromFlex(out, item.w, at, at, r);
  if (!taken) return null;
  const merged = merge(taken, r);
  return { row: merged, index: merged.indexOf(item) };
}

/** A copy of the unit at `i` beside it; null when the row has no room for it. */
export function duplicateItem<T extends RowItem>(row: readonly T[], i: number, r: RowRules<T>): { row: T[]; index: number } | null {
  if (i < 0 || i >= row.length || r.isFlex(row[i])) return null;
  return insertItem(row, i, { ...row[i] }, r);
}

/** The unit at `i` changed (another type or width): a wider one takes room from the flex units, a narrower one leaves some. */
export function replaceItem<T extends RowItem>(row: readonly T[], i: number, item: T, r: RowRules<T>): T[] | null {
  if (i < 0 || i >= row.length) return null;
  const out = [...row];
  const d = item.w - row[i].w;
  out[i] = item;
  if (d > 0) {
    const taken = takeFromFlex(out, d, i, i, r);
    return taken ? merge(taken, r) : null;
  }
  if (d < 0) out.splice(i + 1, 0, r.flex(-d));
  return merge(out, r);
}

/** The room a row has for a unit at `i` to grow into (its own width and every flex unit's). */
export function roomFor<T extends RowItem>(row: readonly T[], i: number, r: RowRules<T>): number {
  return row.reduce((s, u, k) => s + (k === i || r.isFlex(u) ? u.w : 0), 0);
}
