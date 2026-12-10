// The kitchen's own part of the Kits page (#597): the room and its main wall, a tab per run, the run's elevation view
// (elevation.ts) and the unit chosen in it: its type, width, front, colour and handle; move, copy, add or take out.
// Every change writes all the rows (so a later proposal never moves a unit nobody touched) and the 3D picture follows.

import { html, nothing, type TemplateResult } from "lit";
import { colourField } from "../../colour-field-tag.ts";
import { colourReset } from "../../colour-reset.ts";
import type { KitBuild, KitParams, KitWorkspace } from "../kit.ts";
import { duplicateItem, insertItem, moveItem, removeItem, renderElevation, replaceItem, roomFor, type Elevation, type ElevationBox, type RowRules } from "../elevation.ts";
import type { RunKey } from "./layout.ts";
import { kitchenChanged, type KitchenParams } from "./params.ts";
import { isTall, placeRow, rowKeys, tallTop, type KitchenPlan } from "./plan.ts";
import { FRONTS, HANDLES, rowText, rowTypes, SIZES, unitType, widthsThatFit, type Unit } from "./units.ts";

const RULES = (row: "base" | "wall"): RowRules<Unit> => ({
  isFlex: (u) => !!unitType(u.type)?.flex,
  flex: (w) => ({ type: row === "wall" ? "gap" : "filler", w }),
});

const RUN_LETTER: Record<RunKey, string> = { a: "A", b: "B", c: "C", island: "I" };

interface Ui {
  run?: RunKey;
  sel?: string | null;
  msg?: string | null;
}

/** The kitchen's plan from the build the page made (null before the first one). */
function planOf(build: KitBuild | null): KitchenPlan | null {
  return (build as (KitBuild & { plan?: KitchenPlan }) | null)?.plan ?? null;
}

/** Every row as it stands, as parameters: what an edit writes, with one row changed. */
function rowsNow(plan: KitchenPlan): KitParams {
  const out: KitParams = {};
  for (const r of plan.runs) {
    const rows = plan.rows[r.key];
    if (!rows) continue;
    const k = rowKeys(r.key);
    out[k.base] = rowText(rows.base);
    if (k.wall) out[k.wall] = rowText(rows.wall);
  }
  return out;
}

export function kitchenWorkspace(w: KitWorkspace): TemplateResult {
  const p = w.params as unknown as KitchenParams;
  const plan = planOf(w.build);
  const ui = w.ui as Ui;
  if (!plan) return html``;
  const runs = plan.runs;
  const run = runs.find((r) => r.key === ui.run) ?? runs[0];
  const floorRooms = (w.ctx.floor?.rooms ?? []).filter((r) => r.points.length >= 3 && !r.outdoor);
  const pickRoom = (id: string) => w.set(kitchenChanged({ ...w.params, room: id }, "room"));
  const pickWall = (i: number) => w.set(kitchenChanged({ ...w.params, wall: i }, "wall"));
  const head = html`<div class="kw-head">
    ${floorRooms.length
      ? html`<label class="fp3d-field"
          >${w.kt("room")}
          <select @change=${(e: Event) => pickRoom((e.target as HTMLSelectElement).value)}>
            ${floorRooms.map((r) => html`<option value=${r.id} ?selected=${r.id === plan.room.id}>${r.name}</option>`)}
          </select></label
        >`
      : html`<p class="ke-sub">${w.kt("room_none")}</p>`}
    <label class="fp3d-field"
      >${w.kt("wall")}
      <select @change=${(e: Event) => pickWall(Number((e.target as HTMLSelectElement).value))}>
        ${plan.room.walls.map(
          (wall) => html`<option value=${wall.index} ?selected=${wall.index === plan.wall}>
            ${w.kt(wall.openings.some((o) => o.kind === "window") ? "wall_window" : "wall_plain", { n: wall.index + 1, m: wall.length.toFixed(2) })}
          </option>`,
        )}
      </select></label
    >
    <button class="fp3d-btn" title=${w.kt("propose_hint")} @click=${() => w.set(Object.fromEntries(["ab", "aw", "bb", "bw", "cb", "cw", "ib"].map((k) => [k, ""])))}>${w.kt("propose")}</button>
  </div>`;
  if (!run) return html`<section class="kw" aria-label=${w.kt("units_title")}>${head}<p class="ke-sub">${w.kt("no_runs")}</p></section>`;
  const rows = plan.rows[run.key] ?? { base: [], wall: [], over: 0, auto: true };
  const select = (key: string | null) => {
    ui.sel = key;
    ui.msg = null;
    w.redraw();
  };
  const tabs = html`<div class="kw-tabs" role="tablist" aria-label=${w.kt("runs")}>
    ${runs.map((r) => {
      const name = w.kt(`piece_${r.key === "island" ? r.kind : r.key}`);
      const on = r.key === run.key;
      return html`<button
        role="tab"
        aria-selected=${on}
        class=${on ? "on" : ""}
        @click=${() => {
          ui.run = r.key;
          ui.sel = null;
          ui.msg = null;
          w.redraw();
        }}
      >
        ${name} <span class="ke-sub">${(r.base1 - r.base0).toFixed(2)} m</span>
      </button>`;
    })}
  </div>`;
  const elev = elevation(w, plan, run.key, p);
  // the chosen unit
  const [rowName, idxText] = (ui.sel ?? "").split(":");
  const row: "base" | "wall" | null = rowName === "b" ? "base" : rowName === "w" ? "wall" : null;
  const list = row === "wall" ? rows.wall : rows.base;
  const i = Number(idxText);
  const unit = row && Number.isInteger(i) ? list[i] : undefined;
  return html`<section class="kw" aria-label=${w.kt("units_title")}>
    ${head} ${tabs}
    <div class="kw-elev">${renderElevation(elev, { selected: unit ? ui.sel! : null, onSelect: select, label: w.kt("elevation_label", { run: RUN_LETTER[run.key] }) })}</div>
    <p class="ke-sub">${rows.auto ? w.kt("elevation_hint_auto") : w.kt("elevation_hint")}</p>
    ${unit && row ? unitPanel(w, plan, run.key, row, i, unit, p) : nothing}
    ${ui.msg ? html`<p class="ke-msg bad" role="status">${ui.msg}</p>` : nothing}
  </section>`;
}

/** The run's wall seen from the room: the whole wall with its doors and windows, the run's units on it. */
export function elevation(w: Pick<KitWorkspace, "kt">, plan: KitchenPlan, key: RunKey, p: KitchenParams): Elevation {
  const run = plan.runs.find((r) => r.key === key)!;
  const rows = plan.rows[key] ?? { base: [], wall: [], over: 0, auto: true };
  const wall = run.wall !== null ? plan.room.walls[run.wall] : null;
  // where the run starts along its wall (mm)
  const off = wall ? Math.round(((run.origin[0] - wall.p0[0]) * wall.ex[0] + (run.origin[1] - wall.p0[1]) * wall.ex[1]) * 1000) : 0;
  const length = wall ? Math.round(wall.length * 1000) : Math.round(run.length * 1000);
  const mm = (m: number) => Math.round(m * 1000);
  const tt = tallTop(p);
  const boxes: ElevationBox[] = [];
  const label = (u: Unit) => w.kt(`u_${u.type}`);
  for (const u of placeRow(rows.base, run.base0)) {
    const t = unitType(u.type);
    const tall = isTall(rows.base, u.index);
    boxes.push({
      key: `b:${u.index}`,
      x0: off + mm(u.x0),
      x1: off + mm(u.x1),
      y0: u.type === "end_panel" ? 0 : 0,
      y1: mm(tall ? tt : SIZES.worktop),
      label: label(u),
      sub: `${u.w}`,
      kind: t?.flex ? "filler" : t?.appliances?.length ? "appliance" : "unit",
      ...(u.colour ? { colour: u.colour } : {}),
    });
  }
  for (const u of run.wall0 !== null ? placeRow(rows.wall, run.wall0) : []) {
    const t = unitType(u.type);
    const hood = u.type === "hood";
    boxes.push({
      key: `w:${u.index}`,
      x0: off + mm(u.x0),
      x1: off + mm(u.x1),
      y0: hood ? mm(SIZES.worktop + 0.65) : mm(p.wallY),
      y1: hood ? mm(plan.room.ceiling) : mm(tt),
      label: label(u),
      sub: `${u.w}`,
      kind: t?.flex ? "gap" : hood ? "appliance" : "wall",
      ...(u.colour ? { colour: u.colour } : {}),
    });
  }
  const openings = wall ? wall.openings.map((o) => ({ x0: mm(o.s0), x1: mm(o.s1), y0: mm(o.y0), y1: mm(Math.min(o.y1, plan.room.ceiling)), kind: o.kind })) : [];
  return { length, height: mm(plan.room.ceiling), boxes, openings, levels: [{ y: mm(SIZES.worktop), x0: off + mm(run.base0), x1: off + mm(run.base1) }] };
}

/** The chosen unit's fields and actions. */
function unitPanel(w: KitWorkspace, plan: KitchenPlan, key: RunKey, row: "base" | "wall", i: number, unit: Unit, p: KitchenParams): TemplateResult {
  const ui = w.ui as Ui;
  const run = plan.runs.find((r) => r.key === key)!;
  const rows = plan.rows[key]!;
  const list = row === "wall" ? rows.wall : rows.base;
  const rules = RULES(row);
  const kind = row === "wall" ? "wall" : run.kind === "wall" ? "base" : "island";
  const t = unitType(unit.type);
  const keys = rowKeys(key);
  const write = (next: Unit[] | null, sel: number | null, fail = "no_room") => {
    if (!next) {
      ui.msg = w.kt(fail);
      w.redraw();
      return;
    }
    ui.sel = sel === null ? null : `${row === "wall" ? "w" : "b"}:${sel}`;
    ui.msg = null;
    w.set({ ...rowsNow(plan), [row === "wall" ? keys.wall! : keys.base]: rowText(next) });
  };
  const room = roomFor(list, i, rules);
  const change = (patch: Partial<Unit>) => {
    const next: Unit = { ...unit, ...patch };
    for (const k of ["front", "colour", "handle"] as const) if (next[k] === undefined) delete next[k];
    write(replaceItem(list, i, next, rules), i);
  };
  const setType = (type: string) => {
    const nt = unitType(type);
    if (!nt) return;
    // the width it had, when the new type comes in it; else the nearest one that fits
    const fits = widthsThatFit(nt, room);
    const w0 = nt.widths.length ? (fits.includes(unit.w) ? unit.w : (fits.sort((a, b) => Math.abs(a - unit.w) - Math.abs(b - unit.w))[0] ?? null)) : unit.w;
    if (w0 === null) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    const { front, colour, handle } = unit;
    write(replaceItem(list, i, { type, w: w0, ...(front ? { front } : {}), ...(colour ? { colour } : {}), ...(handle ? { handle } : {}) }, rules), i);
  };
  const add = () => {
    // the most usual unit of the row that fits the room left
    const type = row === "wall" ? "wall" : "base";
    const free = list.reduce((s, u) => s + (rules.isFlex(u) ? u.w : 0), 0);
    const width = [600, 500, 400, 300].find((x) => x <= free);
    if (!width) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    const done = insertItem(list, i, { type, w: width }, rules);
    write(done?.row ?? null, done?.index ?? null);
  };
  const widths = t?.widths.length ? widthsThatFit(t, room) : [];
  const frontText = (f: string) => w.kt(`front_${f}`);
  return html`<div class="kw-unit" role="group" aria-label=${w.kt("unit_title")}>
    <div class="kw-fields">
      <label class="fp3d-field"
        >${w.kt("unit_type")}
        <select @change=${(e: Event) => setType((e.target as HTMLSelectElement).value)}>
          ${rowTypes(kind).map((o) => html`<option value=${o.id} ?selected=${o.id === unit.type}>${w.kt(`u_${o.id}`)}</option>`)}
        </select></label
      >
      ${t?.widths.length
        ? html`<label class="fp3d-field"
            >${w.kt("unit_width")}
            <select @change=${(e: Event) => change({ w: Number((e.target as HTMLSelectElement).value) })}>
              ${widths.map((x) => html`<option value=${x} ?selected=${x === unit.w}>${x} mm</option>`)}
            </select></label
          >`
        : html`<label class="fp3d-field"
            >${w.kt("unit_width")}
            <input
              type="number"
              min="10"
              max=${room}
              step="5"
              .value=${String(unit.w)}
              @change=${(e: Event) => {
                const v = Math.round(Number((e.target as HTMLInputElement).value));
                if (Number.isFinite(v) && v >= 10) change({ w: Math.min(v, room) });
              }}
          /></label>`}
      ${t?.fronts
        ? html`<label class="fp3d-field"
              >${w.kt("unit_front")}
              <select @change=${(e: Event) => change({ front: ((e.target as HTMLSelectElement).value || undefined) as Unit["front"] })}>
                <option value="" ?selected=${!unit.front}>${w.kt("unit_kitchens", { v: frontText(p.front) })}</option>
                ${FRONTS.map((f) => html`<option value=${f} ?selected=${unit.front === f}>${frontText(f)}</option>`)}
              </select></label
            >
            ${p.front !== "handleless" && unit.front !== "handleless"
              ? html`<label class="fp3d-field"
                  >${w.kt("unit_handle")}
                  <select @change=${(e: Event) => change({ handle: ((e.target as HTMLSelectElement).value || undefined) as Unit["handle"] })}>
                    <option value="" ?selected=${!unit.handle}>${w.kt("unit_kitchens", { v: w.kt(`handle_${p.handle}`) })}</option>
                    ${HANDLES.map((h) => html`<option value=${h} ?selected=${unit.handle === h}>${w.kt(`handle_${h}`)}</option>`)}
                  </select></label
                >`
              : nothing}
            <div class="fp3d-field kw-colour">
              ${w.kt("unit_colour")}
              <span class="fp3d-colour-row"
                >${colourField({ value: unit.colour ?? null, base: p.frontColour, clearable: true, label: w.kt("unit_colour"), t: (k, vars) => w.t(k, vars), onChange: (hex) => change({ colour: hex ?? undefined }) })}${colourReset({
                  value: unit.colour ?? "",
                  fallback: p.frontColour,
                  label: w.t("colour_reset"),
                  onReset: () => change({ colour: undefined }),
                })}</span
              >
            </div>`
        : nothing}
    </div>
    <div class="kw-actions" role="toolbar" aria-label=${w.kt("unit_actions")}>
      <button class="fp3d-btn" ?disabled=${i === 0} @click=${() => write(moveItem(list, i, -1), i - 1)}>◀ ${w.kt("unit_left")}</button>
      <button class="fp3d-btn" ?disabled=${i === list.length - 1} @click=${() => write(moveItem(list, i, 1), i + 1)}>${w.kt("unit_right")} ▶</button>
      <button class="fp3d-btn" ?disabled=${!!t?.flex} @click=${() => {
        const done = duplicateItem(list, i, rules);
        write(done?.row ?? null, done?.index ?? null);
      }}>${w.kt("unit_copy")}</button>
      <button class="fp3d-btn" @click=${add}>${w.kt("unit_add")}</button>
      <button class="fp3d-btn fp3d-danger" ?disabled=${!!t?.flex} @click=${() => write(removeItem(list, i, rules), null)}>${w.kt("unit_remove")}</button>
    </div>
  </div>`;
}
