// The saved views on the page "Views" of the menu (#823): a heading that says what they are, a small picture of each, and
// "Save this view" among them. "Edit" turns the pictures into rows: a name to type over, the order, delete, and which of
// them Home 3D opens with. Part of view-more.ts.

import { css, html, nothing, svg } from "lit";
import type { I18nKey } from "../i18n.ts";
import { zonesOf, type Building } from "../model.ts";
import { freeViewName, moveView, removeView, renameView, viewPlace, viewsOf, type SavedView } from "../saved-views.ts";
import { viewPicture } from "../view-picture.ts";
import { ICON, icon } from "./view-icons.ts";

export interface SavedViewsHost {
  building: Building;
  /** The person may save, name and delete them. */
  mayEdit: boolean;
  editing: boolean;
  t(key: I18nKey, vars?: Record<string, string | number>): string;
  edit(on: boolean): void;
  go(v: SavedView): void;
  /** Keeps the view the picture shows now. */
  save(): void;
  /** The list as it is from now on, and the view Home 3D opens with (null: none). */
  change(views: SavedView[], start: string | null): void;
}

const pictures = new WeakMap<Building, Map<string, unknown>>();
/** The small picture; drawn once per plan. */
function picture(b: Building, v: SavedView) {
  let of = pictures.get(b);
  if (!of) pictures.set(b, (of = new Map()));
  let p = of.get(v.id);
  if (!p) of.set(v.id, (p = html`<svg class="shot" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${viewPicture(b, v).map((s) => svg`<path class=${s.kind} d=${s.d} />`)}</svg>`));
  return p;
}

/** Where a view is, in words: the room, else the floor, else the whole house. */
export function viewSays(b: Building, v: SavedView, house: string): string {
  const { floorId, roomId } = viewPlace(b, v);
  const floor = b.floors.find((f) => f.id === floorId);
  return (floor && zonesOf(floor).find((r) => r.id === roomId)?.name) || floor?.name || house;
}

export function savedViewsPart(h: SavedViewsHost) {
  const { building: b, t } = h;
  const views = viewsOf(b);
  if (!views.length && !h.mayEdit) return nothing;
  const start = b.settings.start_saved_view ?? null;
  const editing = h.editing && h.mayEdit && views.length > 0;
  const save = h.mayEdit ? html`<button class="place save" @click=${() => h.save()}><span class="shot">${icon(ICON.plus, 28)}</span><b>${t("view_save")}</b></button>` : nothing;
  return html`<section class="saved" aria-label=${t("views_bar")}>
    <header class="part">
      <h3>${t("views_bar")}</h3>
      ${h.mayEdit && views.length ? html`<button class="word" aria-pressed=${editing} @click=${() => h.edit(!editing)}>${t(editing ? "done" : "editor_short")}</button>` : nothing}
    </header>
    ${editing
      ? rows(h, views, start)
      : html`${views.length ? nothing : html`<p class="none">${t("views_none")}</p>`}
          <div class="places">
            ${views.map((v) => html`<button class="place" @click=${() => h.go(v)}>${picture(b, v)}<b>${v.name}</b>${viewSays(b, v, t("all_floors")) === v.name ? nothing : html`<small>${viewSays(b, v, t("all_floors"))}</small>`}</button>`)}
            ${save}
          </div>`}
  </section>`;
}

function rows(h: SavedViewsHost, views: SavedView[], start: string | null) {
  const { building: b, t } = h;
  const rename = (v: SavedView, e: Event) => {
    const field = e.target as HTMLInputElement;
    const name = freeViewName(views.filter((x) => x.id !== v.id), field.value.trim() || v.name);
    field.value = name;
    if (name !== v.name) h.change(renameView(views, v.id, name), start);
  };
  const tool = (label: string, v: SavedView, sign: unknown, off: boolean, run: () => void) => html`<button class="tool" aria-label=${`${label}: ${v.name}`} title=${label} ?disabled=${off} @click=${run}>${sign}</button>`;
  return html`<div class="edit">
      ${views.map(
        (v, i) => html`<div class="one" data-id=${v.id}>
          ${picture(b, v)}
          <input type="text" maxlength="40" .value=${v.name} aria-label=${`${t("view_rename")}: ${v.name}`} @change=${(e: Event) => rename(v, e)} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && (e.target as HTMLElement).blur()} />
          ${tool(t("move_up"), v, UP, i === 0, () => h.change(moveView(views, v.id, -1), start))}${tool(t("move_down"), v, DOWN, i === views.length - 1, () => h.change(moveView(views, v.id, 1), start))}${tool(t("delete"), v, BIN, false, () => h.change(removeView(views, v.id), start === v.id ? null : start))}
        </div>`,
      )}
    </div>
    <label class="starts"><span>${t("view_opens_with")}</span>
      <select @change=${(e: Event) => h.change(views, (e.target as HTMLSelectElement).value || null)}>
        <option value="" ?selected=${!start}>${t("all_floors")}</option>
        ${views.map((v) => html`<option value=${v.id} ?selected=${v.id === start}>${v.name}</option>`)}
      </select>
    </label>`;
}

const UP = icon(svg`<path d="m6 15 6-6 6 6"/>`);
const DOWN = icon(svg`<path d="m6 9 6 6 6-6"/>`);
const BIN = icon(svg`<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>`);

export const savedViewsCss = css`
  .part {
    display: flex;
    align-items: center;
    min-height: 44px;
  }
  .part h3 {
    flex: 1;
    margin: 0 0 0 4px;
  }
  .part .word {
    min-width: 64px;
    padding: 0 14px;
    border-radius: 14px;
    font-weight: 600;
    color: var(--fp3d-accent);
  }
  .places {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(6.6rem, 30%), 1fr));
    gap: 10px 8px;
  }
  .place {
    display: grid;
    align-content: start;
    gap: 0;
    padding: 0 0 4px;
    border-radius: 16px;
    text-align: start;
  }
  .place b {
    padding: 6px 4px 0;
    line-height: 1.2;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .place small {
    padding: 1px 4px 0;
  }
  .shot {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 10;
    box-sizing: border-box;
    overflow: hidden;
    border: 1px solid var(--fp3d-line);
    border-radius: 14px;
    background: var(--soft);
    stroke-linejoin: round;
  }
  svg.shot path {
    stroke: color-mix(in srgb, var(--fp3d-text) 44%, transparent);
    stroke-width: 0.6;
  }
  .shot .garden {
    fill: color-mix(in srgb, #5fae5a 46%, var(--fp3d-chrome-solid));
  }
  .shot .room {
    fill: color-mix(in srgb, var(--fp3d-accent) 36%, var(--fp3d-chrome-solid));
  }
  .shot .here {
    fill: color-mix(in srgb, var(--fp3d-accent) 78%, var(--fp3d-chrome-solid));
  }
  .shot .wall {
    fill: color-mix(in srgb, var(--fp3d-text) 34%, var(--fp3d-chrome-solid));
    fill-opacity: 0.82;
  }
  .save .shot {
    display: grid;
    place-items: center;
    border-style: dashed;
    background: none;
    color: var(--fp3d-accent);
  }
  .edit {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .one {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .one .shot {
    flex: none;
    width: 58px;
    border-radius: 10px;
    margin-inline-end: 8px;
  }
  .one input {
    flex: 1;
    width: 0;
    min-width: 0;
    height: 48px;
    box-sizing: border-box;
    padding: 0 12px;
    border: 1px solid var(--fp3d-line);
    border-radius: 12px;
    background: var(--soft);
  }
  .one input:focus {
    border-color: var(--fp3d-accent);
  }
  .tool {
    flex: none;
    width: 44px;
    height: 48px;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }
  .tool:disabled {
    opacity: 0.3;
    cursor: default;
  }
  .starts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 12px;
    min-height: 58px;
    padding-inline-start: 4px;
  }
  @media (hover: hover) {
    .part .word:hover,
    .tool:not(:disabled):hover {
      background: var(--hover);
    }
    .place:hover .shot {
      border-color: var(--fp3d-accent);
    }
  }
`;
