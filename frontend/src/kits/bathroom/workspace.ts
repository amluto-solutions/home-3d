// The bathroom's own part of the Kits page (#614): the room, a tab per wall, the wall's elevation view (elevation.ts)
// with its tiling, and the fitting chosen in it: its type, width, size, taps and colour; move, copy, add or take out.
// Every change writes all the walls' rows (so a later proposal never moves a fitting nobody touched) and the 3D picture
// follows.

import { html, nothing, type TemplateResult } from "lit";
import { colourField } from "../../colour-field-tag.ts";
import { colourReset } from "../../colour-reset.ts";
import type { KitBuild, KitParams, KitWorkspace } from "../kit.ts";
import { duplicateItem, insertItem, moveItem, removeItem, renderElevation, replaceItem, roomFor, type Elevation, type ElevationBox, type RowRules } from "../elevation.ts";
import { fitType, heightOf, rowText, rowTypes, sizeOf, tapsOf, widthsThatFit, type FitRow, type Fitting, type Tap } from "./fittings.ts";
import { bathroomChanged, MAX_WALLS, setWallTiles, TILINGS, type BathroomParams, type Tiling } from "./params.ts";
import { placed, type BathroomPlan, type StretchPlan, type WallPlan } from "./plan.ts";
import { tileRects, tilingOf } from "./tiles.ts";

const RULES = (row: FitRow): RowRules<Fitting> => ({
  isFlex: (f) => !!fitType(f.type)?.flex,
  flex: (w) => ({ type: row === "wall" ? "gap" : "space", w }),
});

interface Ui {
  wall?: number;
  sel?: string | null;
  msg?: string | null;
}

/** The bathroom's plan from the build the page made (null before the first one). */
function planOf(build: KitBuild | null): BathroomPlan | null {
  return (build as (KitBuild & { plan?: BathroomPlan }) | null)?.plan ?? null;
}

/** A stretch's floor row as stored: over the whole stretch, the corner a fitting of the next wall takes kept as space. */
function storedFloor(st: StretchPlan): Fitting[] {
  const out = st.floor.map((f) => ({ ...f }));
  const lead = Math.round((st.f0 - st.s0) * 1000);
  const tail = Math.round((st.s1 - st.f1) * 1000);
  const flex = (f: Fitting | undefined) => !!f && !!fitType(f.type)?.flex;
  if (lead > 0) {
    if (flex(out[0])) out[0].w += lead;
    else out.unshift({ type: "space", w: lead });
  }
  if (tail > 0) {
    if (flex(out[out.length - 1])) out[out.length - 1].w += tail;
    else out.push({ type: "space", w: tail });
  }
  return out;
}

/** Every wall's rows as they stand, as parameters: what an edit writes, with one stretch changed. */
function rowsNow(plan: BathroomPlan, change?: { wall: number; stretch: number; row: FitRow; list: Fitting[] }): KitParams {
  const out: KitParams = {};
  for (const wp of plan.walls) {
    const i = wp.wall.index;
    if (i >= MAX_WALLS) continue;
    const floor = wp.stretches.map((st, j) => (change && change.wall === i && change.stretch === j && change.row === "floor" ? storedFloor({ ...st, floor: change.list }) : storedFloor(st)));
    const wall = wp.stretches.map((st, j) => (change && change.wall === i && change.stretch === j && change.row === "wall" ? change.list : st.wall));
    out[`f${i}`] = rowText(floor);
    out[`w${i}`] = rowText(wall);
  }
  return out;
}

export function bathroomWorkspace(w: KitWorkspace): TemplateResult {
  const p = w.params as unknown as BathroomParams;
  const plan = planOf(w.build);
  const ui = w.ui as Ui;
  if (!plan) return html``;
  const floorRooms = (w.ctx.floor?.rooms ?? []).filter((r) => r.points.length >= 3 && !r.outdoor);
  const walls = plan.walls.filter((wp) => wp.stretches.length && wp.wall.index < MAX_WALLS);
  const wp = walls.find((x) => x.wall.index === ui.wall) ?? walls[0];
  const head = html`<div class="kw-head">
    ${floorRooms.length
      ? html`<label class="fp3d-field"
          >${w.kt("room")}
          <select @change=${(e: Event) => w.set(bathroomChanged({ ...w.params, room: (e.target as HTMLSelectElement).value }, "room"))}>
            ${floorRooms.map((r) => html`<option value=${r.id} ?selected=${r.id === plan.room.id}>${r.name}</option>`)}
          </select></label
        >`
      : html`<p class="ke-sub">${w.kt("room_none")}</p>`}
    <button class="fp3d-btn" title=${w.kt("propose_hint")} @click=${() => w.set(bathroomChanged(w.params, "wash"))}>${w.kt("propose")}</button>
  </div>`;
  if (!wp) return html`<section class="kw" aria-label=${w.kt("walls_title")}>${head}<p class="ke-sub">${w.kt("no_walls")}</p></section>`;
  const select = (key: string | null) => {
    ui.sel = key && key.startsWith("x") ? null : key;
    ui.msg = null;
    w.redraw();
  };
  const tabs = html`<div class="kw-tabs" role="tablist" aria-label=${w.kt("walls_title")}>
    ${walls.map((x) => {
      const on = x === wp;
      const fitted = placed(x, "floor").some((f) => !fitType(f.type)?.flex);
      return html`<button
        role="tab"
        aria-selected=${on}
        class=${on ? "on" : ""}
        @click=${() => {
          ui.wall = x.wall.index;
          ui.sel = null;
          ui.msg = null;
          w.redraw();
        }}
      >
        ${w.kt("piece_w", { n: x.wall.index + 1 })} <span class="ke-sub">${x.wall.length.toFixed(2)} m${fitted ? " ●" : ""}</span>
      </button>`;
    })}
  </div>`;
  // the chosen fitting: "f:<stretch>:<index>" on the floor, "w:..." on the wall
  const [rowName, sText, iText] = (ui.sel ?? "").split(":");
  const row: FitRow | null = rowName === "f" ? "floor" : rowName === "w" ? "wall" : null;
  const j = Number(sText);
  const i = Number(iText);
  const st = row && Number.isInteger(j) ? wp.stretches[j] : undefined;
  const list = st ? (row === "wall" ? st.wall : st.floor) : [];
  const fit = Number.isInteger(i) ? list[i] : undefined;
  const tiles = wallTilesPanel(w, p, plan, wp);
  return html`<section class="kw" aria-label=${w.kt("walls_title")}>
    ${head} ${tabs}
    <div class="kw-elev">${renderElevation(elevation(w, plan, wp), { selected: fit ? ui.sel! : null, onSelect: select, label: w.kt("elevation_label", { n: wp.wall.index + 1 }) })}</div>
    <p class="ke-sub">${wp.auto ? w.kt("elevation_hint_auto") : w.kt("elevation_hint")}</p>
    ${tiles} ${fit && row && st ? fittingPanel(w, plan, wp, row, j, i, fit) : nothing}
    ${ui.msg ? html`<p class="ke-msg bad" role="status">${ui.msg}</p>` : nothing}
  </section>`;
}

/** A wall seen from the room: its doors and windows, its fittings, the corners the next walls' fittings take, its tiles. */
export function elevation(w: Pick<KitWorkspace, "kt">, plan: BathroomPlan, wp: WallPlan): Elevation {
  const mm = (m: number) => Math.round(m * 1000);
  const ceiling = plan.room.ceiling;
  const boxes: ElevationBox[] = [];
  const name = (type: string) => w.kt(`f_${type}`);
  const size = (f: Fitting) => {
    const t = fitType(f.type);
    return t?.sizes?.length ? `${f.w} × ${sizeOf(f)}` : `${f.w}`;
  };
  for (const [side, b] of [["l", wp.block.left], ["r", wp.block.right]] as const) {
    if (!b) continue;
    const x0 = side === "l" ? 0 : wp.wall.length - b.depth;
    boxes.push({ key: `x:${side}`, x0: mm(x0), x1: mm(x0 + b.depth), y0: 0, y1: mm(Math.min(ceiling, heightOf({ type: b.type, w: 0 }, ceiling)[1])), label: name(b.type), sub: w.kt("corner_of", { n: b.wall + 1 }), kind: "filler" });
  }
  for (const f of placed(wp, "floor")) {
    const t = fitType(f.type);
    const flex = !!t?.flex;
    const [y0, y1] = flex ? [0, 0.25] : heightOf(f, ceiling);
    boxes.push({
      key: `f:${f.stretch}:${f.index}`,
      x0: mm(f.x0),
      x1: mm(f.x1),
      y0: mm(y0),
      y1: mm(Math.min(ceiling, y1)),
      label: name(f.type),
      sub: size(f),
      kind: flex ? "gap" : t?.kind === "bath" || t?.kind === "shower" ? "appliance" : "unit",
      ...(f.colour ? { colour: f.colour } : {}),
    });
  }
  for (const f of placed(wp, "wall")) {
    const t = fitType(f.type);
    const flex = !!t?.flex;
    // the spaces on the wall: a band under the ceiling, out of the way of what stands on the floor
    const [y0, y1] = flex ? [ceiling - 0.22, ceiling - 0.04] : heightOf(f, ceiling);
    boxes.push({ key: `w:${f.stretch}:${f.index}`, x0: mm(f.x0), x1: mm(f.x1), y0: mm(y0), y1: mm(y1), label: name(f.type), sub: size(f), kind: flex ? "gap" : "wall", ...(f.colour ? { colour: f.colour } : {}) });
  }
  const openings = wp.wall.openings.map((o) => ({ x0: mm(o.s0), x1: mm(o.s1), y0: mm(o.y0), y1: mm(Math.min(o.y1, ceiling)), kind: o.kind }));
  const levels = tileRects(plan, wp)
    .filter((r) => r.y1 < ceiling - 0.01)
    .map((r) => ({ y: mm(r.y1), x0: mm(r.x0), x1: mm(r.x1) }));
  return { length: mm(wp.wall.length), height: mm(ceiling), boxes, openings, levels };
}

/** The wall's tiling: its level (as the form's, or its own) and its colour. */
function wallTilesPanel(w: KitWorkspace, p: BathroomParams, plan: BathroomPlan, wp: WallPlan): TemplateResult {
  void plan;
  const i = wp.wall.index;
  const own = wp.tiles.own ? wp.tiles.level : "auto";
  const set = (level: Tiling | null, colour: string | null) => w.set({ tiles: setWallTiles(p.tiles, i, level, colour) });
  return html`<div class="kw-fields" role="group" aria-label=${w.kt("tiles_title")}>
    <label class="fp3d-field"
      >${w.kt("wall_tiles")}
      <select @change=${(e: Event) => set((e.target as HTMLSelectElement).value as Tiling, wp.tiles.colour)}>
        ${TILINGS.map((t) => html`<option value=${t} ?selected=${t === own}>${t === "auto" ? w.kt("wall_tiles_form", { v: w.kt(`tiling_${tilingOf({ ...wp, tiles: { ...wp.tiles, level: p.tiling } })}`) }) : w.kt(`tiling_${t}`)}</option>`)}
      </select></label
    >
    <div class="fp3d-field kw-colour">
      ${w.kt("wall_tile_colour")}
      <span class="fp3d-colour-row"
        >${colourField({ value: wp.tiles.colour, base: p.tileColour, clearable: true, label: w.kt("wall_tile_colour"), t: (k, vars) => w.t(k, vars), onChange: (hex) => set(wp.tiles.own ? wp.tiles.level : null, hex) })}${colourReset({
          value: wp.tiles.colour ?? "",
          fallback: p.tileColour,
          label: w.t("colour_reset"),
          onReset: () => set(wp.tiles.own ? wp.tiles.level : null, null),
        })}</span
      >
    </div>
  </div>`;
}

/** The chosen fitting's fields and actions. */
function fittingPanel(w: KitWorkspace, plan: BathroomPlan, wp: WallPlan, row: FitRow, j: number, i: number, fit: Fitting): TemplateResult {
  const ui = w.ui as Ui;
  const p = w.params as unknown as BathroomParams;
  const st = wp.stretches[j];
  const list = row === "wall" ? st.wall : st.floor;
  const rules = RULES(row);
  const t = fitType(fit.type);
  const write = (next: Fitting[] | null, sel: number | null, fail = "no_room") => {
    if (!next) {
      ui.msg = w.kt(fail);
      w.redraw();
      return;
    }
    ui.sel = sel === null ? null : `${row === "wall" ? "w" : "f"}:${j}:${sel}`;
    ui.msg = null;
    w.set(rowsNow(plan, { wall: wp.wall.index, stretch: j, row, list: next }));
  };
  const room = roomFor(list, i, rules);
  const change = (patch: Partial<Fitting>) => {
    const next: Fitting = { ...fit, ...patch };
    for (const k of ["s", "colour", "taps"] as const) if (next[k] === undefined) delete next[k];
    write(replaceItem(list, i, next, rules), i);
  };
  const setType = (type: string) => {
    const nt = fitType(type);
    if (!nt) return;
    const fits = widthsThatFit(nt, room);
    const w0 = nt.widths.length ? (fits.includes(fit.w) ? fit.w : (fits.includes(nt.width) ? nt.width : ([...fits].sort((a, b) => Math.abs(a - fit.w) - Math.abs(b - fit.w))[0] ?? null))) : fit.w;
    if (w0 === null) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    write(replaceItem(list, i, { type, w: w0, ...(fit.colour ? { colour: fit.colour } : {}) }, rules), i);
  };
  const add = () => {
    // the most usual fitting of the row that fits the space left
    const free = list.reduce((s, f) => s + (rules.isFlex(f) ? f.w : 0), 0);
    const next: Fitting | null = row === "wall" ? (free >= 600 ? { type: "mirror", w: 600 } : free >= 400 ? { type: "shelf", w: 400 } : free >= 150 ? { type: "fan", w: 150 } : null) : free >= 400 ? { type: "unit", w: 400 } : free >= 380 ? { type: "wc_cc", w: 380 } : null;
    if (!next) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    const done = insertItem(list, i, next, rules);
    write(done?.row ?? null, done?.index ?? null);
  };
  const widths = t?.widths.length ? widthsThatFit(t, room) : [];
  const taps = tapsOf(fit);
  const furniture = !!t?.furniture;
  return html`<div class="kw-unit" role="group" aria-label=${w.kt("fitting_title")}>
    <div class="kw-fields">
      <label class="fp3d-field"
        >${w.kt("fitting_type")}
        <select @change=${(e: Event) => setType((e.target as HTMLSelectElement).value)}>
          ${rowTypes(row).map((o) => html`<option value=${o.id} ?selected=${o.id === fit.type}>${w.kt(`f_${o.id}`)}</option>`)}
        </select></label
      >
      ${t?.widths.length
        ? html`<label class="fp3d-field"
            >${w.kt("fitting_width")}
            <select @change=${(e: Event) => change({ w: Number((e.target as HTMLSelectElement).value) })}>
              ${widths.map((x) => html`<option value=${x} ?selected=${x === fit.w}>${x} mm</option>`)}
            </select></label
          >`
        : html`<label class="fp3d-field"
            >${w.kt("fitting_width")}
            <input
              type="number"
              min="10"
              max=${room}
              step="10"
              .value=${String(fit.w)}
              @change=${(e: Event) => {
                const v = Math.round(Number((e.target as HTMLInputElement).value));
                if (Number.isFinite(v) && v >= 10) change({ w: Math.min(v, room) });
              }}
          /></label>`}
      ${t?.sizes?.length
        ? html`<label class="fp3d-field"
            >${w.kt(t.kind === "rail" || t.kind === "mirror" ? "fitting_height" : "fitting_depth")}
            <select @change=${(e: Event) => change({ s: Number((e.target as HTMLSelectElement).value) })}>
              ${t.sizes.map((x) => html`<option value=${x} ?selected=${x === sizeOf(fit)}>${x} mm</option>`)}
            </select></label
          >`
        : nothing}
      ${taps && t?.taps
        ? html`<label class="fp3d-field"
            >${w.kt(t.kind === "shower" ? "fitting_controls" : "fitting_taps")}
            <select @change=${(e: Event) => change({ taps: (e.target as HTMLSelectElement).value as Tap })}>
              ${t.taps.map((x) => html`<option value=${x} ?selected=${x === taps}>${w.kt(`tap_${x}`)}</option>`)}
            </select></label
          >`
        : nothing}
      ${t && !t.flex && t.kind !== "fan"
        ? html`<div class="fp3d-field kw-colour">
            ${w.kt("fitting_colour")}
            <span class="fp3d-colour-row"
              >${colourField({
                value: fit.colour ?? null,
                base: furniture ? p.frontColour : t.kind === "rail" ? p.tapColour : p.sanitaryColour,
                clearable: true,
                label: w.kt("fitting_colour"),
                t: (k, vars) => w.t(k, vars),
                onChange: (hex) => change({ colour: hex ?? undefined }),
              })}${colourReset({ value: fit.colour ?? "", fallback: furniture ? p.frontColour : p.sanitaryColour, label: w.t("colour_reset"), onReset: () => change({ colour: undefined }) })}</span
            >
          </div>`
        : nothing}
    </div>
    <div class="kw-actions" role="toolbar" aria-label=${w.kt("fitting_actions")}>
      <button class="fp3d-btn" ?disabled=${i === 0} @click=${() => write(moveItem(list, i, -1), i - 1)}>◀ ${w.kt("fitting_left")}</button>
      <button class="fp3d-btn" ?disabled=${i === list.length - 1} @click=${() => write(moveItem(list, i, 1), i + 1)}>${w.kt("fitting_right")} ▶</button>
      <button
        class="fp3d-btn"
        ?disabled=${!!t?.flex}
        @click=${() => {
          const done = duplicateItem(list, i, rules);
          write(done?.row ?? null, done?.index ?? null);
        }}
      >
        ${w.kt("fitting_copy")}
      </button>
      <button class="fp3d-btn" @click=${add}>${w.kt("fitting_add")}</button>
      <button class="fp3d-btn fp3d-danger" ?disabled=${!!t?.flex} @click=${() => write(removeItem(list, i, rules), null)}>${w.kt("fitting_remove")}</button>
    </div>
  </div>`;
}
