// The Kits page (#595): furniture built to measure. A kit's form (kit.ts sections) beside a live 3D picture of what it
// makes; the result is a custom item (kept in Home Assistant, shared by the household) in the library's "My furniture",
// placed as often as wanted, and every placed copy follows a later change here. It lives in its own bundle
// (home-3d-kits.js), loaded when an editor opens it; the picture is drawn by the 3D bundle (itemPicture).

import { backPane } from "../back-pane.ts";
import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { removeCustomItem, saveCustomItem } from "../api.ts";
import { modalFocus } from "../dialog-focus.ts";
import { askConfirm } from "../ask.ts";
import "../components/ask-dialog.ts";
import { colourField } from "../colour-field-tag.ts";
import { colourReset, colourResetCss } from "../colour-reset.ts";
import { CUSTOM_PACK_ID, type CustomItem } from "../custom-items.ts";
import { packType } from "../packs.ts";
import { load3d } from "../load3d.ts";
import type { Building } from "../model.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { onVeil } from "../veil.ts";
import { allKits, followFloor, getKit, shownValue, storedValue, type Kit, type KitBuild, type KitField, type KitHint, type KitParams, type KitPiece } from "./kit.ts";
import { copyName, kitContext, kitItem, kitItems, newKitId, pieceBase, pieceId, placedCount } from "./kit-items.ts";
import { elevationCss } from "./elevation.ts";
import type { KitPlacement } from "./kit-place.ts";

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

export interface KitEditorOptions {
  hass: HomeAssistant;
  /** The current hass object (it is replaced while the page is open). */
  hassSource?: () => HomeAssistant | undefined;
  t: Translate;
  /** The custom items as the backend lists them (the kit items among them are listed here). */
  items: CustomItem[];
  /** The plan: its floors measure the stair, its placed copies are counted before a delete. */
  building: Building | null;
  /** The floor open in the editor: what a new piece is measured for. */
  floorId: string | null;
  /** The custom items changed (saved, removed): the panel loads the packs again. */
  changed: () => void;
  /** Open this kit item at once. */
  open?: string;
  /** Start a new item of this kit at once. */
  kit?: string;
  /** The element that opened it: the page takes that page's look. */
  from?: Element;
  /** The room open in the editor (a kitchen is fitted into it, #597). */
  roomId?: string | null;
  /**
   * Put a kit's pieces into the plan (#597: a kitchen's runs along their walls): on the floor `floorId`, each piece's
   * item where the kit says, a placed copy that is there already moved to it. Without it the page offers no button.
   */
  place?: (pieces: KitPlacement[], floorId: string | null) => void;
}

export type { KitPlacement };

/** The piece being built: its kit, parameters, name and where it is saved. */
interface Draft {
  kit: Kit;
  params: KitParams;
  name: string;
  /** The id it is saved under (null: new, not saved yet). */
  savedId: string | null;
  /** The floor it is measured for. */
  floorId: string | null;
}

const VIEWS: [string, number, number][] = [
  ["ie_view_angle", 35, 25],
  ["ie_view_front", 0, 0],
  ["ie_view_side", 90, 0],
  ["ie_view_top", 0, 80],
];

const LIGHT_KEY = "home3d.items.light";

function readLight(): boolean {
  try {
    return localStorage.getItem(LIGHT_KEY) === "1";
  } catch {
    return false;
  }
}

/** "Nothing built yet" shows only with nothing saved and no kit open: a new, unsaved kit is already something. */
export function showNoneYet(saved: number, draft: unknown): boolean {
  return saved === 0 && !draft;
}

export class KitEditor extends LitElement {
  static properties = {
    options: { attribute: false },
    _items: { state: true },
    _draft: { state: true },
    _dirty: { state: true },
    _picture: { state: true },
    _msg: { state: true },
    _busy: { state: true },
    _yaw: { state: true },
    _pitch: { state: true },
    _zoom: { state: true },
    _light: { state: true },
  };

  declare options: KitEditorOptions;
  private declare _items: CustomItem[];
  private declare _draft: Draft | null;
  private declare _dirty: boolean;
  private declare _picture: string | null;
  private declare _msg: { ok: boolean; text: string } | null;
  private declare _busy: boolean;
  private declare _yaw: number;
  private declare _pitch: number;
  private declare _zoom: number;
  private declare _light: boolean;
  /** Draws the picture (the 3D bundle's itemPicture); a test hands in its own. */
  picture = async (item: CustomItem, size: number, yaw: number, pitch: number, light: boolean, zoom: number): Promise<string> => (await load3d()).itemPicture(item, size, yaw, pitch, light, zoom);
  private built: { key: string; build: KitBuild | null; error: string | null } = { key: "", build: null, error: null };
  private drawn = "";
  private drawing = false;
  private drag: { x: number; y: number; yaw: number; pitch: number } | null = null;
  /** What a kit's own part of the page remembers while a piece is open (KitWorkspace.ui). */
  private kitUi: Record<string, unknown> = {};

  constructor() {
    super();
    this._items = [];
    this._draft = null;
    this._dirty = false;
    this._picture = null;
    this._msg = null;
    this._busy = false;
    this._yaw = 35;
    this._pitch = 22;
    this._zoom = 1;
    this._light = readLight();
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.start();
  }

  /** The list and the first piece: the one asked for, a new one of the kit asked for, else the first kit item. */
  start(): void {
    this._items = kitItems(this.options?.items ?? []);
    const open = this.options?.open ? this._items.find((i) => i.id === this.options.open) : undefined;
    if (open) this.pick(open);
    else if (this.options?.kit && getKit(this.options.kit)) this.startNew(getKit(this.options.kit)!);
    else if (this._items.length) this.pick(this._items[0]);
  }

  private get hass(): HomeAssistant {
    return this.options.hassSource?.() ?? this.options.hass;
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return this.options.t(key, vars);
  }

  /** A kit's own text: `kit_<kit>_<rest>`. */
  private kt(kit: Kit, rest: string, vars?: Record<string, string | number>): string {
    // field names are camelCase (islandHob); text keys are lower case with _ (kit_kitchen_island_hob), as language packs require
    return this.t(`kit_${kit.id}_${rest.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}`, vars);
  }

  private itemName(item: CustomItem): string {
    const lang = (this.hass?.language ?? "en").split("-")[0];
    return item.name[lang] ?? item.name.en ?? Object.values(item.name)[0] ?? item.id;
  }

  private ctx(draft: Draft) {
    return kitContext(this.options.building, draft.floorId ?? this.options.floorId, this.options.roomId);
  }

  /** The pieces of a kit item saved as several items (#597): the custom items of the piece `base`, in the list. */
  private piecesOf(base: string): CustomItem[] {
    return this._items.filter((i) => pieceBase(i) === base && i.kit?.params?.piece !== undefined);
  }

  /** How often a piece (all its items) is placed. */
  private placed(base: string): number {
    const parts = this.piecesOf(base);
    return parts.length ? parts.reduce((n, i) => n + placedCount(this.options.building, i.id), 0) : placedCount(this.options.building, base);
  }

  // ------------------------------------------------------------------ the piece

  private pick(item: CustomItem): void {
    const kit = item.kit ? getKit(item.kit.id) : undefined;
    if (!kit) {
      this._draft = null;
      this._msg = { ok: false, text: this.t("kit_unknown", { kit: item.kit?.id ?? "?" }) };
      return;
    }
    // a piece of a kit of several items opens the whole (its name without the piece's)
    const piece = item.kit?.params?.piece;
    const name = typeof piece === "string" ? this.itemName(item).replace(/ · [^·]*$/, "") : this.itemName(item);
    const draft: Draft = { kit, params: {}, name, savedId: pieceBase(item), floorId: this.options.floorId };
    draft.params = kit.normalize(item.kit?.params ?? {}, this.ctx(draft));
    this._draft = draft;
    this._dirty = false;
    this._msg = null;
    this.kitUi = {};
  }

  private startNew(kit: Kit): void {
    const draft: Draft = { kit, params: {}, name: this.t(kit.newName), savedId: null, floorId: this.options.floorId };
    draft.params = kit.defaults(this.ctx(draft));
    this._draft = draft;
    this._dirty = true;
    this._msg = null;
    this.kitUi = {};
  }

  /** Several parameters at once, from a kit's own part of the page. */
  private setMany(patch: KitParams): void {
    const d = this._draft;
    if (!d) return;
    this._draft = { ...d, params: d.kit.normalize({ ...d.params, ...patch }, this.ctx(d)) };
    this._dirty = true;
    this._msg = null;
  }

  private set(key: string, value: number | string | boolean): void {
    const d = this._draft;
    if (!d) return;
    let params: KitParams = { ...d.params, [key]: value };
    params = d.kit.changed?.(params, key) ?? params;
    this._draft = { ...d, params: d.kit.normalize(params, this.ctx(d)) };
    this._dirty = true;
    this._msg = null;
  }

  /** The draft's build, made again only when it changed. */
  private build(d: Draft): { build: KitBuild | null; error: string | null } {
    const key = JSON.stringify([d.kit.id, d.params, d.floorId]);
    if (this.built.key !== key) {
      try {
        this.built = { key, build: d.kit.generate(d.params, this.ctx(d)), error: null };
      } catch (err) {
        this.built = { key, build: null, error: String((err as Error)?.message ?? err) };
      }
    }
    return this.built;
  }

  /** The item the draft makes, as it would be saved. */
  private item(d: Draft): CustomItem | null {
    const { build } = this.build(d);
    if (!build) return null;
    const id = d.savedId ?? newKitId(d.name, this.options.items.map((i) => i.id).concat(this._items.map((i) => i.id)));
    return kitItem(d.kit, d.params, build, { id, name: d.name });
  }

  private async leave(): Promise<boolean> {
    if (!this._dirty || !this._draft) return true;
    return askConfirm(this.t("ie_discard", { name: this._draft.name }), { ok: this.t("ie_discard_ok"), cancel: this.t("ie_cancel"), danger: true });
  }

  private async close(): Promise<void> {
    if (!(await this.leave())) return;
    this.remove();
  }

  private async save(): Promise<void> {
    const d = this._draft;
    const pieces = d ? this.build(d).build?.pieces : undefined;
    if (d && pieces?.length) return this.savePieces(d, pieces);
    const item = d && this.item(d);
    if (!d || !item || this._busy) return;
    this._busy = true;
    try {
      const saved = await saveCustomItem(this.hass, item);
      const known = this._items.some((i) => i.id === saved.id);
      this._items = known ? this._items.map((i) => (i.id === saved.id ? saved : i)) : [...this._items, saved];
      this._draft = { ...d, savedId: saved.id };
      this._dirty = false;
      const n = placedCount(this.options.building, saved.id);
      this._msg = { ok: true, text: n ? this.t("kit_saved_placed", { n }) : this.t("ie_saved") };
      this.options.changed();
    } catch (err) {
      const e = (err ?? {}) as { message?: string; code?: string };
      this._msg = { ok: false, text: this.t("ie_save_failed", { why: e.message ?? e.code ?? String(err) }) };
    } finally {
      this._busy = false;
    }
  }

  /** The items of a kit's pieces (#597), as they would be saved: one per piece, named after the piece. */
  private pieceItems(d: Draft, pieces: readonly KitPiece[], base: string): CustomItem[] {
    return pieces.map((p) => {
      const name = `${d.name} · ${this.kt(d.kit, `piece_${p.key}`)}`;
      return kitItem(d.kit, { ...d.params, piece: p.key }, { ...p, item: p.item } as KitBuild, { id: pieceId(base, p.key), name });
    });
  }

  /** Save a kit of several items: each piece as its own item; pieces it no longer has go when nothing places them. */
  private async savePieces(d: Draft, pieces: readonly KitPiece[]): Promise<void> {
    if (this._busy) return;
    this._busy = true;
    const base = d.savedId ?? newKitId(d.name, this.options.items.map((i) => i.id).concat(this._items.map((i) => i.id)).flatMap((id) => [id, id.replace(/_[a-z]+$/, "")]));
    try {
      const items = this.pieceItems(d, pieces, base);
      const saved: CustomItem[] = [];
      for (const item of items) saved.push(await saveCustomItem(this.hass, item));
      const ids = new Set(saved.map((i) => i.id));
      // a run the kitchen no longer has: removed, unless it stands in the plan (then it is left for the user)
      for (const old of this.piecesOf(base)) {
        if (ids.has(old.id) || placedCount(this.options.building, old.id)) continue;
        await removeCustomItem(this.hass, old.id);
        this._items = this._items.filter((i) => i.id !== old.id);
      }
      for (const item of saved) this._items = this._items.some((i) => i.id === item.id) ? this._items.map((i) => (i.id === item.id ? item : i)) : [...this._items, item];
      this._draft = { ...d, savedId: base };
      this._dirty = false;
      const n = this.placed(base);
      this._msg = { ok: true, text: n ? this.t("kit_saved_placed", { n }) : this.t("kit_saved_pieces", { n: saved.length }) };
      this.options.changed();
    } catch (err) {
      const e = (err ?? {}) as { message?: string; code?: string };
      this._msg = { ok: false, text: this.t("ie_save_failed", { why: e.message ?? e.code ?? String(err) }) };
    } finally {
      this._busy = false;
    }
  }

  /** Put the saved pieces into the plan where the kit says (#597): a kitchen's runs along their walls. */
  private placePieces(): void {
    const d = this._draft;
    const pieces = d && this.build(d).build?.pieces;
    if (!d || !d.savedId || this._dirty || !pieces?.length || !this.options.place) return;
    const base = d.savedId;
    const out: KitPlacement[] = pieces
      .filter((p) => p.place)
      .map((p) => ({ type: packType(CUSTOM_PACK_ID, pieceId(base, p.key)), x: p.place!.x, z: p.place!.z, rotation: p.place!.rotation, w: p.size[0], d: p.size[1], h: p.size[2] }));
    this.options.place(out, d.floorId ?? this.options.floorId);
    this._msg = { ok: true, text: this.t("kit_placed_pieces", { n: out.length }) };
  }

  /** A copy of the piece, not saved yet. */
  private duplicate(): void {
    const d = this._draft;
    if (!d) return;
    this._draft = { ...d, params: { ...d.params }, savedId: null, name: copyName(d.name, this._items.map((i) => this.itemName(i))) };
    this._dirty = true;
    this._msg = { ok: true, text: this.t("kit_copied") };
  }

  private async deleteItem(): Promise<void> {
    const d = this._draft;
    if (!d) return;
    if (d.savedId === null) {
      this._draft = null;
      this._dirty = false;
      if (this._items.length) this.pick(this._items[0]);
      return;
    }
    const n = this.placed(d.savedId);
    const text = n ? this.t("kit_delete_placed", { name: d.name, n }) : this.t("ie_delete_confirm", { name: d.name });
    if (!(await askConfirm(text, { ok: this.t("ie_delete"), cancel: this.t("ie_cancel"), danger: true }))) return;
    try {
      const parts = this.piecesOf(d.savedId);
      const ids = parts.length ? parts.map((i) => i.id) : [d.savedId];
      for (const id of ids) await removeCustomItem(this.hass, id);
      this._items = this._items.filter((i) => !ids.includes(i.id));
      this._draft = null;
      this._dirty = false;
      if (this._items.length) this.pick(this._items[0]);
      this.options.changed();
    } catch (err) {
      this._msg = { ok: false, text: String((err as Error)?.message ?? err) };
    }
  }

  // ------------------------------------------------------------------ the live picture

  protected updated(): void {
    const d = this._draft;
    if (!d) return;
    const key = JSON.stringify([d.kit.id, d.params, d.floorId, Math.round(this._yaw), Math.round(this._pitch), this._light, Math.round(this._zoom * 20)]);
    if (key === this.drawn || this.drawing) return;
    this.drawing = true;
    requestAnimationFrame(() => void this.draw(key));
  }

  private async draw(key: string): Promise<void> {
    try {
      const d = this._draft;
      const item = d && this.item(d);
      if (item) this._picture = await this.picture(item, 520, this._yaw, this._pitch, this._light, this._zoom);
    } catch (err) {
      this._msg = { ok: false, text: String((err as Error)?.message ?? err) };
    } finally {
      this.drawn = key;
      this.drawing = false;
    }
    this.requestUpdate();
  }

  private pointerDown(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.drag = { x: e.clientX, y: e.clientY, yaw: this._yaw, pitch: this._pitch };
  }

  private pointerMove(e: PointerEvent): void {
    if (!this.drag) return;
    this._yaw = this.drag.yaw - (e.clientX - this.drag.x) * 0.6;
    this._pitch = Math.max(-10, Math.min(80, this.drag.pitch + (e.clientY - this.drag.y) * 0.4));
  }

  private wheel = (e: WheelEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this._zoom = Math.max(0.4, Math.min(5, this._zoom * Math.exp(-dy * 0.0015)));
  };

  private setLight(on: boolean): void {
    this._light = on;
    try {
      localStorage.setItem(LIGHT_KEY, on ? "1" : "0");
    } catch {
      // no storage: the choice lasts while the page is open
    }
  }

  // ------------------------------------------------------------------ rendering

  protected render() {
    const d = this._draft;
    return html`<div class="ke-backdrop" @click=${(e: Event) => onVeil(e) && this.close()}>
      <div class="ke" role="dialog" aria-modal="true" aria-label=${this.t("kit_title")} ${modalFocus()} ${backPane("kit-editor", () => this.close())}>
        <header class="ke-head">
          <h2>${this.t("kit_title")}</h2>
          ${d
            ? html`<div class="ke-actions" role="toolbar" aria-label=${this.t("ie_actions")}>
                ${this._dirty ? html`<span class="ke-sub">${this.t("ie_unsaved")}</span>` : nothing}
                <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy || !this.build(d).build} @click=${() => this.save()}>${this.t("ie_save")}</button>
                ${this.options.place && this.build(d).build?.pieces?.some((p) => p.place)
                  ? html`<button class="fp3d-btn" ?disabled=${this._dirty || !d.savedId} title=${this.t("kit_place_hint")} @click=${() => this.placePieces()}>${this.t("kit_place")}</button>`
                  : nothing}
                <button class="fp3d-btn" @click=${() => this.duplicate()}>${this.t("ie_duplicate")}</button>
                <button class="fp3d-btn fp3d-danger" @click=${() => this.deleteItem()}>${this.t("ie_delete")}</button>
              </div>`
            : nothing}
          <button class="fp3d-btn ke-close" @click=${() => this.close()}>${this.t("ie_close")}</button>
        </header>
        ${this._msg ? html`<p class="ke-msg ${this._msg.ok ? "ok" : "bad"}" role="status">${this._msg.text}</p>` : nothing}
        <div class="ke-body">
          ${this.renderList()} ${d ? this.renderDraft(d) : html`<p class="ke-sub ke-empty">${this.t("kit_intro")}</p>`}
        </div>
        ${d?.kit.workspace ? html`<div class="ke-work">${d.kit.workspace(this.workspaceApi(d))}</div>` : nothing}
      </div>
    </div>`;
  }

  private renderList() {
    const d = this._draft;
    return html`<nav class="ke-list" aria-label=${this.t("kit_list")}>
      <p class="ke-sub">${this.t("kit_intro")}</p>
      <div class="ke-new">
        ${allKits().map(
          (kit) => html`<button class="fp3d-btn fp3d-primary" @click=${async () => (await this.leave()) && this.startNew(kit)}>
            <span aria-hidden="true">${kit.icon}</span> ${this.t("kit_new", { kit: this.t(`kit_${kit.id}`) })}
          </button>`,
        )}
      </div>
      ${showNoneYet(this._items.length, d) ? html`<p class="ke-sub">${this.t("kit_none")}</p>` : nothing}
      <ul>
        ${this.listed().map((item) => {
          const kit = item.kit ? getKit(item.kit.id) : undefined;
          const base = pieceBase(item);
          const n = this.placed(base);
          const name = item.kit?.params?.piece !== undefined ? this.itemName(item).replace(/ · [^·]*$/, "") : this.itemName(item);
          return html`<li>
            <button class="ke-pick ${base === d?.savedId ? "on" : ""}" @click=${async () => base !== d?.savedId && (await this.leave()) && this.pick(item)}>
              <span aria-hidden="true">${kit?.icon ?? "▫"}</span>
              <span class="ke-pick-name">${name}</span>
              ${n ? html`<span class="ke-badge" title=${this.t("kit_placed", { n })}>×${n}</span>` : nothing}
            </button>
          </li>`;
        })}
      </ul>
    </nav>`;
  }

  /** What a kit's own part of the page gets. */
  private workspaceApi(d: Draft) {
    return {
      params: d.params,
      ctx: this.ctx(d),
      build: this.build(d).build,
      kt: (rest: string, vars?: Record<string, string | number>) => this.kt(d.kit, rest, vars),
      t: (key: string, vars?: Record<string, string | number>) => this.t(key, vars),
      set: (patch: KitParams) => this.setMany(patch),
      ui: this.kitUi,
      redraw: () => this.requestUpdate(),
    };
  }

  /** The list's entries: a kit item of several pieces once (its first piece stands for it). */
  private listed(): CustomItem[] {
    const seen = new Set<string>();
    return this._items.filter((i) => {
      const base = pieceBase(i);
      if (seen.has(base)) return false;
      seen.add(base);
      return true;
    });
  }

  private renderDraft(d: Draft) {
    const { build, error } = this.build(d);
    const summary = build?.summary ?? [];
    const rules = build?.hints ?? [];
    return html`<section class="ke-stage">
        <div
          class="ke-picture ${this._light ? "light" : ""}"
          @pointerdown=${(e: PointerEvent) => this.pointerDown(e)}
          @pointermove=${(e: PointerEvent) => this.pointerMove(e)}
          @pointerup=${() => (this.drag = null)}
          @pointercancel=${() => (this.drag = null)}
          @wheel=${{ handleEvent: this.wheel, passive: false } as unknown as EventListener}
          @dblclick=${() => (this._zoom = 1)}
        >
          ${this._picture ? html`<img src=${this._picture} alt=${d.name} draggable="false" />` : html`<span class="ke-wait"></span>`}
        </div>
        <div class="ke-views">
          ${VIEWS.map(
            ([key, yaw, pitch]) => html`<button
              class="fp3d-btn"
              @click=${() => {
                this._yaw = yaw;
                this._pitch = pitch;
              }}
            >
              ${this.t(key)}
            </button>`,
          )}
          <button class="fp3d-btn ke-look" aria-pressed=${this._light} title=${this.t("ie_light_hint")} @click=${() => this.setLight(!this._light)}>${this.t("ie_light")}</button>
        </div>
        <p class="ke-sub">${this.t("ie_turn_hint")}</p>
        ${error ? html`<p class="ke-msg bad" role="alert">${error}</p>` : nothing}
        ${summary.length ? html`<ul class="ke-summary">${summary.map((h) => html`<li>${this.kt(d.kit, `sum_${h.key}`, h.vars)}</li>`)}</ul>` : nothing}
        ${rules.length ? this.renderRules(d.kit, rules) : nothing}
      </section>
      <section class="ke-form">${this.renderHead(d)} ${d.kit.sections.map((s) => this.renderSection(d, s.key, s.fields))}</section>`;
  }

  private renderRules(kit: Kit, hints: KitHint[]) {
    const mark = { ok: "✓", warn: "⚠", info: "ℹ" } as const;
    const warn = hints.filter((h) => h.level === "warn").length;
    return html`<div class="ke-rules" role="group" aria-label=${this.kt(kit, "rules")}>
      <h3>${this.kt(kit, "rules")} <span class="ke-sub">${warn ? this.t("kit_rules_warn", { n: warn }) : this.t("kit_rules_ok")}</span></h3>
      <p class="ke-sub">${this.kt(kit, "rules_hint")}</p>
      <ul>
        ${hints.map((h) => html`<li class="ke-rule ${h.level}"><span class="ke-mark" aria-hidden="true">${mark[h.level]}</span> ${this.kt(kit, `rule_${h.key}`, h.vars)}</li>`)}
      </ul>
    </div>`;
  }

  private renderHead(d: Draft) {
    const floors = [...(this.options.building?.floors ?? [])].sort((a, b) => a.elevation - b.elevation);
    const ctx = this.ctx(d);
    return html`<fieldset class="ke-sec">
      <legend>${this.t("kit_sec_item")}</legend>
      <label class="fp3d-field"
        >${this.t("ie_name")}<input
          type="text"
          maxlength="80"
          .value=${d.name}
          @change=${(e: Event) => {
            const name = (e.target as HTMLInputElement).value.trim();
            if (name && this._draft) {
              this._draft = { ...this._draft, name };
              this._dirty = true;
            }
          }}
      /></label>
      ${floors.length
        ? html`<label class="fp3d-field"
            >${this.t("kit_floor")}
            <select
              @change=${(e: Event) => {
                if (!this._draft) return;
                const floorId = (e.target as HTMLSelectElement).value;
                const next = { ...this._draft, floorId };
                // a new floor brings its height: what the kit measures from it follows (a stair's rise)
                next.params = followFloor(next.kit, next.params, this.ctx(next));
                this._draft = next;
                this._dirty = true;
              }}
            >
              ${floors.map((f) => html`<option value=${f.id} ?selected=${f.id === (d.floorId ?? this.options.floorId)}>${f.name}</option>`)}
            </select>
            <span class="ke-sub">${this.t("kit_floor_hint", { m: ctx.floorToFloor.toFixed(2) })}</span>
          </label>`
        : nothing}
    </fieldset>`;
  }

  private renderSection(d: Draft, key: string, fields: KitField[]) {
    const shown = fields.filter((f) => !f.show || f.show(d.params));
    if (!shown.length) return nothing;
    return html`<fieldset class="ke-sec">
      <legend>${this.kt(d.kit, `sec_${key}`)}</legend>
      ${shown.map((f) => this.renderField(d, f))}
    </fieldset>`;
  }

  private renderField(d: Draft, f: KitField) {
    const label = this.kt(d.kit, f.key);
    const hint = "hint" in f && f.hint ? html`<span class="ke-sub">${this.kt(d.kit, `${f.key}_hint`)}</span>` : nothing;
    const v = d.params[f.key];
    switch (f.type) {
      case "choice":
        if (f.buttons) {
          return html`<div class="fp3d-field" role="group" aria-label=${label}>
            ${label}
            <div class="ke-seg">
              ${f.options.map((o) => html`<button class=${v === o ? "on" : ""} aria-pressed=${v === o} @click=${() => this.set(f.key, o)}>${this.kt(d.kit, `${f.key}_${o}`)}</button>`)}
            </div>
            ${hint}
          </div>`;
        }
        return html`<label class="fp3d-field"
          >${label}
          <select @change=${(e: Event) => this.set(f.key, (e.target as HTMLSelectElement).value)}>
            ${f.options.map((o) => html`<option value=${o} ?selected=${v === o}>${this.kt(d.kit, `${f.key}_${o}`)}</option>`)}
          </select>
          ${hint}
        </label>`;
      case "toggle":
        return html`<label class="fp3d-check"><input type="checkbox" .checked=${v === true} @change=${(e: Event) => this.set(f.key, (e.target as HTMLInputElement).checked)} /> ${label}</label>${hint}`;
      case "colour":
        return html`<div class="fp3d-field ke-colour">
          ${label}
          <span class="fp3d-colour-row"
            >${colourField({ value: String(v ?? "#888888"), label, t: (k, vars) => this.t(k, vars), onChange: (hex) => hex && this.set(f.key, hex) })}${colourReset({
              value: String(v ?? ""),
              fallback: String(d.kit.defaults(this.ctx(d))[f.key] ?? ""),
              label: this.t("colour_reset"),
              onReset: () => this.set(f.key, String(d.kit.defaults(this.ctx(d))[f.key])),
            })}</span
          >
        </div>`;
      case "number": {
        const auto = f.auto && v === 0;
        const unit = f.unit === "mm" ? "mm" : f.unit === "m" ? "m" : f.unit === "deg" ? "°" : "";
        const min = shownValue(f, f.min);
        const max = shownValue(f, f.max);
        const step = f.unit === "mm" ? Math.max(1, Math.round(f.step * 1000)) : f.step;
        return html`<div class="fp3d-field ke-num">
          <label for=${`ke-${f.key}`}>${label}</label>
          <span class="ke-num-row">
            <span class="ke-unit-box"
              ><input
                id=${`ke-${f.key}`}
                type="number"
                min=${min}
                max=${max}
                step=${step}
                ?disabled=${auto}
                .value=${auto ? "" : String(shownValue(f, Number(v)))}
                placeholder=${auto ? this.t("kit_auto") : ""}
                @change=${(e: Event) => {
                  const n = Number((e.target as HTMLInputElement).value);
                  if (Number.isFinite(n) && (e.target as HTMLInputElement).value !== "") this.set(f.key, storedValue(f, n));
                }}
              />${unit ? html`<span class="ke-unit" aria-hidden="true">${unit}</span>` : nothing}</span
            >
            ${f.auto
              ? html`<label class="fp3d-check ke-auto"
                  ><input
                    type="checkbox"
                    .checked=${auto}
                    @change=${(e: Event) => {
                      const on = (e.target as HTMLInputElement).checked;
                      this.set(f.key, on ? 0 : this.autoValue(d, f.key));
                    }}
                  />
                  ${this.t("kit_auto")}</label
                >`
              : nothing}
          </span>
          ${hint}
        </div>`;
      }
    }
  }

  /** The value a kit works out for an "Auto" field, to start from when it is set by hand. */
  private autoValue(d: Draft, key: string): number {
    const build = this.build(d).build as (KitBuild & { layout?: { risers?: number; width?: number } }) | null;
    if (key === "risers" && build?.layout?.risers) return build.layout.risers;
    if (key === "landing" && typeof d.params.width === "number") return d.params.width;
    if (key === "before") return 1;
    return 1;
  }

  static styles = [
    tokens,
    controls,
    colourResetCss,
    unsafeCSS(elevationCss),
    css`
      .ke-work {
        margin-top: 16px;
      }
      .kw {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 10px 12px 12px;
        display: grid;
        gap: 10px;
      }
      .kw-head,
      .kw-fields,
      .kw-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 12px;
        align-items: end;
      }
      .kw-head .fp3d-field,
      .kw-fields .fp3d-field {
        display: grid;
        gap: 4px;
        font-size: 13px;
      }
      .kw-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .kw-tabs button {
        font: inherit;
        font-size: 13px;
        color: inherit;
        background: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 4px 12px;
        cursor: pointer;
      }
      .kw-tabs button.on {
        border-color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
      }
      .kw-elev {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 6px;
      }
      .kw-unit {
        border-top: 1px solid var(--fp3d-line);
        padding-top: 10px;
        display: grid;
        gap: 10px;
      }
      .kw-colour {
        display: flex;
        align-items: center;
        gap: 8px;
      }`,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
      }
      .ke-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .ke {
        width: min(1320px, 100%);
        max-height: 100%;
        overflow: auto;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        padding: 14px 16px;
        box-sizing: border-box;
      }
      .ke-head {
        position: sticky;
        top: -14px;
        z-index: 2;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        margin: -14px -16px 0;
        padding: 12px 16px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      .ke-head h2 {
        margin: 0;
        font-size: 20px;
      }
      .ke-actions {
        margin-left: auto;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .ke-close {
        margin-left: auto;
      }
      .ke-actions + .ke-close {
        margin-left: 0;
      }
      .ke-body {
        display: grid;
        grid-template-columns: 210px minmax(300px, 1.2fr) minmax(320px, 1fr);
        gap: 16px;
        margin-top: 12px;
        align-items: start;
      }
      @media (max-width: 980px) {
        .ke-body {
          grid-template-columns: 1fr;
        }
      }
      .ke-list,
      .ke-stage,
      .ke-form {
        display: grid;
        gap: 10px;
        align-content: start;
      }
      .ke-stage {
        position: sticky;
        top: 52px;
      }
      @media (max-width: 980px) {
        .ke-stage {
          position: static;
        }
      }
      .ke-new {
        display: grid;
        gap: 6px;
      }
      .ke-list ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 4px;
      }
      .ke-pick {
        width: 100%;
        display: flex;
        gap: 8px;
        align-items: center;
        text-align: left;
        font: inherit;
        color: inherit;
        background: none;
        border: 1px solid transparent;
        border-radius: 8px;
        padding: 6px 8px;
        cursor: pointer;
      }
      .ke-pick-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ke-pick.on,
      .ke-pick:hover {
        border-color: var(--fp3d-accent);
      }
      .ke-badge {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .ke-sub {
        color: var(--fp3d-muted);
        font-size: 13px;
        margin: 0;
        font-weight: normal;
      }
      .ke-msg {
        margin: 8px 0 0;
        font-size: 13px;
      }
      .ke-msg.ok {
        color: var(--fp3d-accent);
      }
      .ke-msg.bad {
        color: var(--fp3d-danger);
      }
      .ke-picture {
        aspect-ratio: 1;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: radial-gradient(circle at 50% 60%, rgba(55, 224, 255, 0.08), transparent 70%);
        display: grid;
        place-items: center;
        cursor: grab;
        touch-action: none;
        user-select: none;
      }
      .ke-picture.light {
        background: radial-gradient(circle at 50% 60%, #ffffff, #dfe5ec 75%);
        border-color: rgba(0, 0, 0, 0.12);
      }
      .ke-picture img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
      }
      .ke-wait {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 3px solid var(--fp3d-line);
        border-top-color: var(--fp3d-accent);
        animation: ke-spin 0.9s linear infinite;
      }
      @keyframes ke-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .ke-wait {
          animation: none;
        }
      }
      .ke-views {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .ke-look {
        margin-left: auto;
      }
      .ke-look[aria-pressed="true"] {
        border-color: var(--fp3d-accent);
      }
      .ke-summary {
        margin: 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .ke-summary li {
        font-size: 13px;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 3px 10px;
      }
      .ke-rules {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 8px 12px;
        display: grid;
        gap: 6px;
      }
      .ke-rules h3 {
        margin: 0;
        font-size: 14px;
      }
      .ke-rules ul {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 4px;
      }
      .ke-rule {
        font-size: 13px;
        display: flex;
        gap: 6px;
      }
      .ke-mark {
        width: 1.2em;
        flex: none;
        text-align: center;
      }
      .ke-rule.ok .ke-mark {
        color: var(--fp3d-ok, #3ecf8e);
      }
      .ke-rule.warn {
        color: var(--fp3d-warn, #f5b942);
      }
      .ke-rule.info .ke-mark {
        color: var(--fp3d-muted);
      }
      .ke-sec {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 8px 12px 12px;
        margin: 0;
        display: grid;
        gap: 10px;
      }
      .ke-sec legend {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--fp3d-muted);
        padding: 0 4px;
      }
      .ke-seg {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .ke-seg button {
        font: inherit;
        font-size: 13px;
        color: inherit;
        background: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 4px 12px;
        cursor: pointer;
      }
      .ke-seg button.on {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      .ke-num {
        display: grid;
        gap: 4px;
      }
      .ke-num-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .ke-unit-box {
        position: relative;
        display: grid;
        flex: 1;
        max-width: 180px;
      }
      .ke-unit-box > input {
        padding-right: 40px;
      }
      .ke-unit {
        position: absolute;
        right: 8px;
        top: 50%;
        transform: translateY(-50%);
        font-size: 12px;
        color: var(--fp3d-muted);
        pointer-events: none;
      }
      .ke-colour {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      input,
      select {
        font: inherit;
        font-size: 14px;
        color: var(--fp3d-text);
        background: color-mix(in srgb, var(--fp3d-panel) 40%, transparent);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 6px 8px;
        min-width: 0;
      }
      input:disabled {
        opacity: 0.6;
      }
      input[type="checkbox"] {
        width: auto;
      }
      .fp3d-check {
        display: flex;
        gap: 6px;
        align-items: center;
        font-size: 13px;
      }
    `,
  ];
}

defineElement("fp3d-kit-editor", KitEditor);
