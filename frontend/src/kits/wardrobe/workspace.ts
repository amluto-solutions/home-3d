// The wardrobe's own part of the Kits page (#602): the room and the wall (or alcove) it stands against, a tab per run
// (along the wall, and the return round a corner), the run's elevation view (the shared elevation.ts) and the bay
// chosen in it: what it holds, its width, a count, its door, leaves and colour; move, copy, add or take out. Every
// change writes both rows (so a later proposal never moves a bay nobody touched) and the 3D picture follows.

import { html, nothing, type TemplateResult } from "lit";
import { colourField } from "../../colour-field-tag.ts";
import { colourReset } from "../../colour-reset.ts";
import type { KitBuild, KitParams, KitWorkspace } from "../kit.ts";
import { duplicateItem, insertItem, moveItem, removeItem, renderElevation, replaceItem, roomFor, type Elevation, type ElevationBox, type RowRules } from "../elevation.ts";
import { BAY_DOORS, BAY_TYPES, countRange, rowText, widthRange, type Bay, type BayType } from "./bays.ts";
import { wardrobeChanged, type RowKey, type WardrobeParams } from "./params.ts";
import { alcoveDepth, bayDoor, effectiveDoors, placeBays, topAt, type WardrobePlan } from "./plan.ts";

const RULES: RowRules<Bay> = {
  isFlex: (b) => b.type === "filler",
  flex: (w) => ({ type: "filler", w }),
};

interface Ui {
  run?: RowKey;
  sel?: number | null;
  msg?: string | null;
}

function planOf(build: KitBuild | null): WardrobePlan | null {
  return (build as (KitBuild & { plan?: WardrobePlan }) | null)?.plan ?? null;
}

/** Every row as it stands, as parameters: what an edit writes, with one row changed. */
function rowsNow(plan: WardrobePlan): KitParams {
  const out: KitParams = {};
  for (const r of plan.runs) out[r.key] = rowText(plan.rows[r.key]?.bays ?? []);
  return out;
}

export function wardrobeWorkspace(w: KitWorkspace): TemplateResult {
  const p = w.params as unknown as WardrobeParams;
  const plan = planOf(w.build);
  const ui = w.ui as Ui;
  if (!plan) return html``;
  const floorRooms = (w.ctx.floor?.rooms ?? []).filter((r) => r.points.length >= 3 && !r.outdoor);
  const pickRoom = (id: string) => w.set(wardrobeChanged({ ...w.params, room: id }, "room"));
  const pickWall = (i: number) => w.set(wardrobeChanged({ ...w.params, wall: i }, "wall"));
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
        ${plan.room.walls.map((wall) => {
          const kind = alcoveDepth(plan.room, wall) !== undefined && wall.length <= 1.8 ? "wall_alcove" : wall.openings.some((o) => o.kind === "window") ? "wall_window" : "wall_plain";
          return html`<option value=${wall.index} ?selected=${wall.index === plan.wall}>${w.kt(kind, { n: wall.index + 1, m: wall.length.toFixed(2) })}</option>`;
        })}
      </select></label
    >
    <button class="fp3d-btn" title=${w.kt("propose_hint")} @click=${() => w.set({ m: "", r: "" })}>${w.kt("propose")}</button>
  </div>`;
  const run = plan.runs.find((r) => r.key === ui.run) ?? plan.runs[0];
  if (!run) return html`<section class="kw" aria-label=${w.kt("bays_title")}>${head}<p class="ke-sub">${w.kt("no_runs")}</p></section>`;
  const rows = plan.rows[run.key] ?? { bays: [], over: 0, auto: true };
  const select = (key: string) => {
    const i = Number(key.split(":")[1]);
    ui.sel = Number.isInteger(i) ? i : null;
    ui.msg = null;
    w.redraw();
  };
  const tabs =
    plan.runs.length > 1
      ? html`<div class="kw-tabs" role="tablist" aria-label=${w.kt("runs")}>
          ${plan.runs.map((r) => {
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
              ${w.kt(r.key === "m" ? "piece_main" : "piece_return")} <span class="ke-sub">${r.length.toFixed(2)} m</span>
            </button>`;
          })}
        </div>`
      : nothing;
  const i = ui.sel ?? -1;
  const bay = rows.bays[i];
  return html`<section class="kw" aria-label=${w.kt("bays_title")}>
    ${head} ${tabs}
    <div class="kw-elev">${renderElevation(elevation(w, plan, run.key, p), { selected: bay ? `b:${i}` : null, onSelect: select, label: w.kt("elevation_label") })}</div>
    <p class="ke-sub">${rows.auto ? w.kt("elevation_hint_auto") : w.kt("elevation_hint")}</p>
    ${bay ? bayPanel(w, plan, run.key, i, bay, p) : nothing}
    ${ui.msg ? html`<p class="ke-msg bad" role="status">${ui.msg}</p>` : nothing}
  </section>`;
}

/** The run's wall seen from the room: the whole wall with its doors and windows, the run's bays on it. */
export function elevation(w: Pick<KitWorkspace, "kt">, plan: WardrobePlan, key: RowKey, p: WardrobeParams): Elevation {
  const run = plan.runs.find((r) => r.key === key)!;
  const wall = plan.room.walls[run.wall];
  const rows = plan.rows[key] ?? { bays: [], over: 0, auto: true };
  const mm = (m: number) => Math.round(m * 1000);
  const off = run.s0;
  const doors = effectiveDoors(p, run);
  const boxes: ElevationBox[] = placeBays(rows.bays, run.x0).map((b) => {
    const door = bayDoor({ p, doors }, b);
    return {
      key: `b:${b.index}`,
      x0: mm(off + b.x0),
      x1: mm(off + b.x1),
      y0: 0,
      y1: mm(Math.max(topAt(plan, p, run, b.x0), topAt(plan, p, run, b.x1))),
      label: w.kt(`c_${b.type}`),
      sub: b.type === "filler" ? `${b.w}` : `${b.w} · ${w.kt(`door_${door}`)}`,
      kind: b.type === "filler" ? "filler" : b.type === "tv" ? "appliance" : "unit",
      ...(b.colour ? { colour: b.colour } : {}),
    };
  });
  const openings = wall ? wall.openings.map((o) => ({ x0: mm(o.s0), x1: mm(o.s1), y0: mm(o.y0), y1: mm(Math.min(o.y1, plan.ceiling)), kind: o.kind })) : [];
  const levels = p.plinth > 0 ? [{ y: mm(p.plinth), x0: mm(off), x1: mm(off + run.length) }] : [];
  return { length: wall ? mm(wall.length) : mm(run.length), height: mm(plan.ceiling), boxes, openings, levels };
}

/** The chosen bay's fields and actions. */
function bayPanel(w: KitWorkspace, plan: WardrobePlan, key: RowKey, i: number, bay: Bay, p: WardrobeParams): TemplateResult {
  const ui = w.ui as Ui;
  const run = plan.runs.find((r) => r.key === key)!;
  const list = plan.rows[key]!.bays;
  const write = (next: Bay[] | null, sel: number | null) => {
    if (!next) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    ui.sel = sel;
    ui.msg = null;
    w.set({ ...rowsNow(plan), [key]: rowText(next) });
  };
  const room = roomFor(list, i, RULES);
  const change = (patch: Partial<Bay>) => {
    const next: Bay = { ...bay, ...patch };
    for (const k of ["n", "door", "leaves", "colour"] as const) if (next[k] === undefined) delete next[k];
    write(replaceItem(list, i, next, RULES), i);
  };
  const setType = (type: BayType) => {
    const [lo, hi] = widthRange(type);
    const width = Math.max(lo, Math.min(hi, bay.w, room));
    if (width > room) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    const { door, leaves, colour } = bay;
    write(replaceItem(list, i, { type, w: width, ...(door ? { door } : {}), ...(leaves ? { leaves } : {}), ...(colour ? { colour } : {}) }, RULES), i);
  };
  const add = () => {
    const free = list.reduce((s, b) => s + (RULES.isFlex(b) ? b.w : 0), 0);
    const width = [1000, 900, 800, 600, 500, 400, 300].find((x) => x <= free);
    if (!width) {
      ui.msg = w.kt("no_room");
      w.redraw();
      return;
    }
    const done = insertItem(list, i, { type: "shelves", w: width }, RULES);
    write(done?.row ?? null, done?.index ?? null);
  };
  const [lo, hi] = widthRange(bay.type);
  const counts = countRange(bay.type);
  const hinged = effectiveDoors(p, run) === "hinged" && bay.type !== "filler";
  const flex = bay.type === "filler";
  return html`<div class="kw-unit" role="group" aria-label=${w.kt("bay_title")}>
    <div class="kw-fields">
      <label class="fp3d-field"
        >${w.kt("bay_type")}
        <select @change=${(e: Event) => setType((e.target as HTMLSelectElement).value as BayType)}>
          ${BAY_TYPES.map((t) => html`<option value=${t} ?selected=${t === bay.type}>${w.kt(`c_${t}`)}</option>`)}
        </select></label
      >
      <label class="fp3d-field"
        >${w.kt("bay_width")}
        <input
          type="number"
          min=${lo}
          max=${Math.min(hi, room)}
          step="5"
          .value=${String(bay.w)}
          @change=${(e: Event) => {
            const v = Math.round(Number((e.target as HTMLInputElement).value));
            if (Number.isFinite(v)) change({ w: Math.max(lo, Math.min(hi, room, v)) });
          }}
      /></label>
      ${counts
        ? html`<label class="fp3d-field"
            >${w.kt(`bay_count_${bay.type}`)}
            <select @change=${(e: Event) => change({ n: Number((e.target as HTMLSelectElement).value) || undefined })}>
              <option value="0" ?selected=${!bay.n}>${w.t("kit_auto")}</option>
              ${Array.from({ length: counts[1] - counts[0] + 1 }, (_, k) => counts[0] + k).map((n) => html`<option value=${n} ?selected=${bay.n === n}>${n}</option>`)}
            </select></label
          >`
        : nothing}
      ${hinged
        ? html`<label class="fp3d-field"
              >${w.kt("bay_door")}
              <select @change=${(e: Event) => change({ door: ((e.target as HTMLSelectElement).value || undefined) as Bay["door"] })}>
                <option value="" ?selected=${!bay.door}>${w.kt("bay_as_wardrobe", { v: w.kt(`door_${p.front}`) })}</option>
                ${BAY_DOORS.map((d) => html`<option value=${d} ?selected=${bay.door === d}>${w.kt(`door_${d}`)}</option>`)}
              </select></label
            >
            ${bay.type !== "tv" && bayDoor({ p, doors: "hinged" }, bay) !== "none"
              ? html`<label class="fp3d-field"
                  >${w.kt("bay_leaves")}
                  <select @change=${(e: Event) => change({ leaves: (Number((e.target as HTMLSelectElement).value) || undefined) as Bay["leaves"] })}>
                    <option value="0" ?selected=${!bay.leaves}>${w.t("kit_auto")}</option>
                    <option value="1" ?selected=${bay.leaves === 1}>1</option>
                    <option value="2" ?selected=${bay.leaves === 2}>2</option>
                  </select></label
                >`
              : nothing}`
        : nothing}
      <div class="fp3d-field kw-colour">
        ${w.kt("bay_colour")}
        <span class="fp3d-colour-row"
          >${colourField({ value: bay.colour ?? null, base: p.frontColour, clearable: true, label: w.kt("bay_colour"), t: (k, vars) => w.t(k, vars), onChange: (hex) => change({ colour: hex ?? undefined }) })}${colourReset({
            value: bay.colour ?? "",
            fallback: p.frontColour,
            label: w.t("colour_reset"),
            onReset: () => change({ colour: undefined }),
          })}</span
        >
      </div>
    </div>
    <div class="kw-actions" role="toolbar" aria-label=${w.kt("bay_actions")}>
      <button class="fp3d-btn" ?disabled=${i === 0} @click=${() => write(moveItem(list, i, -1), i - 1)}>◀ ${w.kt("bay_left")}</button>
      <button class="fp3d-btn" ?disabled=${i === list.length - 1} @click=${() => write(moveItem(list, i, 1), i + 1)}>${w.kt("bay_right")} ▶</button>
      <button
        class="fp3d-btn"
        ?disabled=${flex}
        @click=${() => {
          const done = duplicateItem(list, i, RULES);
          write(done?.row ?? null, done?.index ?? null);
        }}
      >
        ${w.kt("bay_copy")}
      </button>
      <button class="fp3d-btn" @click=${add}>${w.kt("bay_add")}</button>
      <button class="fp3d-btn fp3d-danger" ?disabled=${flex} @click=${() => write(removeItem(list, i, RULES), null)}>${w.kt("bay_remove")}</button>
    </div>
  </div>`;
}
