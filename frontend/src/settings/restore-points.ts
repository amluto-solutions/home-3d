// The restore points in Settings > Backup (#845): how many there are and how much room they take, then the list, the
// newest first. A tap on one opens what can be done with it: go back to it, keep it, delete it. How many are kept and how
// long are two rows of the page itself (registry.ts), written with changeLimits() here. A chunk of the Settings bundle of
// its own, loaded when the page is first shown; texts come from the page (`t`), never from i18n.ts. The backend checks
// every change again: they are for administrators, as a restore point replaces the whole plan.

import { css, html, LitElement, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { deleteSnapshot, keepSnapshot, listHistory, restoreSnapshot, setPointLimits, type PointLimits, type Snapshot } from "../api.ts";
import { askConfirm, tell } from "../ask.ts";
import { bytesText } from "../bytes-text.ts";
import "../components/ask-dialog.ts";
import { defineElement } from "../define.ts";
import { controls, tokens } from "../styles.ts";
import { formatDateTime, timeStyleOf } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";
import { offerUndo } from "../undo-bar.ts";

type Texts = (key: string, vars?: Record<string, string | number>) => string;

/** So many show at first; the rest after a tap. */
export const FIRST = 5;
/** How long (ms) the way back from a restore stays: as for a changed setting (changes.ts). */
const BACK_MS = 10_000;

// drawn here: the view's icon table would come along whole (11 KB)
const icon = (d: TemplateResult, size: number) =>
  svg`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PIN = svg`<path d="M9 3.500h6l-1 6.500 3.500 3.500h-11L10 10zM12 13.500v7"/>`;
const DOWN = svg`<path d="m6 9 6 6 6-6"/>`;

const reason = (err: unknown): string => String((err as { message?: string })?.message ?? err);

/**
 * Changes how many restore points are kept or how long. When some would go now it asks first and says how many. Null: the
 * answer was no, nothing changed. False: changed, and some went, which no Undo brings back (it says so itself).
 */
export async function changeLimits(hass: HomeAssistant, change: Partial<PointLimits>, t: Texts): Promise<boolean | null> {
  let res = await setPointLimits(hass, change);
  if (!res.saved) {
    const ask = res.homes > 1 ? "points_ask_homes" : res.removes === 1 ? "points_ask_one" : "points_ask";
    if (!(await askConfirm(t(ask, { n: res.removes, homes: res.homes }), { ok: t("delete"), cancel: t("cancel"), danger: true }))) return null;
    res = await setPointLimits(hass, change, true);
  }
  if (!res.removes) return true;
  offerUndo({ text: res.removes === 1 ? t("points_gone_one") : t("points_gone", { n: res.removes }) });
  return false;
}

export class Fp3dRestorePoints extends LitElement {
  static properties = {
    hass: { attribute: false },
    home: { attribute: false },
    limits: { attribute: false },
    building: { attribute: false },
    admin: { attribute: false },
    t: { attribute: false },
    _points: { state: true },
    _open: { state: true },
    _all: { state: true },
    _busy: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** The home this view shows: each has its own restore points. */
  declare home: string | null;
  /** The limits as the page loaded them: a new answer means the list may be shorter; an error, a server from before them. */
  declare limits: (Partial<PointLimits> & { error?: string }) | undefined;
  /** The plan: when it changes there may be a new restore point. */
  declare building: unknown;
  declare admin: boolean;
  declare t: Texts;
  private declare _points: Snapshot[] | null;
  /** The one whose buttons show. */
  private declare _open: string | null;
  private declare _all: boolean;
  private declare _busy: boolean;
  private asked = 0;

  constructor() {
    super();
    this.home = null;
    this.admin = false;
    this.t = (key) => key;
    this._points = null;
    this._open = null;
    this._all = false;
    this._busy = false;
  }

  protected willUpdate(changed: PropertyValues): void {
    if (this.hass && (!this.asked || ["home", "limits", "building"].some((k) => changed.has(k)))) void this.load();
  }

  async load(): Promise<void> {
    const turn = ++this.asked;
    let list: Snapshot[] = [];
    try {
      list = await listHistory(this.hass!, this.home);
    } catch {
      // nothing to show then
    }
    // an answer that a later question overtook
    if (turn === this.asked) this._points = list;
  }

  private time(p: Snapshot): string {
    return formatDateTime(p.saved_at * 1000, timeStyleOf(this.hass), "medium");
  }

  /** One change at a time; what went wrong is said. Whether it was made. */
  private async run(change: (hass: HomeAssistant) => Promise<unknown>, failed = "service_failed"): Promise<boolean> {
    if (!this.hass || this._busy) return false;
    this._busy = true;
    try {
      await change(this.hass);
      return true;
    } catch (err) {
      await tell(this.t(failed, { error: reason(err) }), { ok: this.t("ask_ok") });
      return false;
    } finally {
      await this.load();
      this._busy = false;
    }
  }

  async restore(p: Snapshot): Promise<void> {
    // a picture it names may be gone (kept only so many days, #154): it restores without it, and says so
    const lacks = p.missing_pictures ? ` ${this.t("backup_restore_missing", { n: p.missing_pictures })}` : "";
    if (!(await askConfirm(this.t("backup_restore_confirm", { time: this.time(p) }) + lacks, { ok: this.t("backup_restore"), cancel: this.t("cancel") }))) return;
    const before = new Set(this._points?.map((x) => x.id));
    let missing = 0;
    if (!(await this.run(async (hass) => (missing = (await restoreSnapshot(hass, p.id, this.home)).missing_pictures ?? 0), "restore_failed"))) return;
    this._open = null;
    // the state before is the restore point that came with it
    const back = this._points?.find((x) => !before.has(x.id));
    const home = this.home;
    offerUndo({
      text: missing ? this.t("backup_restored_missing", { n: missing }) : this.t("backup_restored"),
      from: this,
      ...(back ? { ms: BACK_MS, undo: () => void this.run((hass) => restoreSnapshot(hass, back.id, home), "restore_failed") } : {}),
    });
    await this.focusRow(this._points?.findIndex((x) => x.id === p.id) ?? 0);
  }

  async keep(p: Snapshot): Promise<void> {
    await this.run((hass) => keepSnapshot(hass, p.id, !p.pinned, this.home));
  }

  async drop(p: Snapshot): Promise<void> {
    if (!(await askConfirm(this.t("points_delete_ask", { time: this.time(p) }), { ok: this.t("delete"), cancel: this.t("cancel"), danger: true }))) return;
    const at = this._points?.findIndex((x) => x.id === p.id) ?? 0;
    if (!(await this.run((hass) => deleteSnapshot(hass, p.id, this.home)))) return;
    this._open = null;
    offerUndo({ text: this.t("points_gone_one"), from: this });
    await this.focusRow(at);
  }

  /** The button that was pressed is gone: the keyboard goes on with this row (or the last one). */
  private async focusRow(at: number): Promise<void> {
    await this.updateComplete;
    const rows = [...(this.renderRoot?.querySelectorAll<HTMLElement>(".row") ?? [])];
    rows[Math.min(at, rows.length - 1)]?.focus({ preventScroll: true });
  }

  private about(p: Snapshot) {
    return html`<span class="what">
      <b>${this.time(p)}</b>
      <small>${this.t("backup_summary", { rooms: p.rooms, furniture: p.furniture })}${p.size ? ` · ${bytesText(p.size, this.hass?.language)}` : ""}</small>
    </span>`;
  }

  private row(p: Snapshot, marks: boolean) {
    const open = this.admin && this._open === p.id;
    // open, its pressed button says it
    const kept = marks && p.pinned && !open ? html`<span class="kept">${icon(PIN, 16)}${this.t("points_kept")}</span>` : nothing;
    if (!this.admin) return html`<li><div class="row">${this.about(p)}${kept}</div></li>`;
    return html`<li class=${open ? "open" : ""}>
      <button class="row" aria-expanded=${open} @click=${() => (this._open = open ? null : p.id)}>${this.about(p)}${kept}${icon(DOWN, 18)}</button>
      ${open
        ? html`<div class="acts">
            <button class="fp3d-btn" ?disabled=${this._busy} @click=${() => void this.restore(p)}>${this.t("backup_restore")}</button>
            ${marks
              ? html`<button class="fp3d-btn" aria-pressed=${!!p.pinned} ?disabled=${this._busy} @click=${() => void this.keep(p)}>${icon(PIN, 16)}${this.t("points_keep")}</button>
                  <button class="fp3d-btn fp3d-danger" ?disabled=${this._busy} @click=${() => void this.drop(p)}>${this.t("delete")}</button>`
              : nothing}
          </div>`
        : nothing}
    </li>`;
  }

  protected render() {
    const points = this._points;
    if (!points) return html`<p>${this.t("loading")}</p>`;
    if (!points.length) return html`<p>${this.t("backup_none")}</p>`;
    // a server from before #845 knows no marks and deletes none
    const marks = !!this.limits && !this.limits.error;
    const size = bytesText(points.reduce((sum, p) => sum + (p.size ?? 0), 0), this.hass?.language);
    // never "Show all" for one or two more
    const shown = this._all || points.length <= FIRST + 2 ? points : points.slice(0, FIRST);
    return html`<p class="sum">${this.t(points.length === 1 ? "points_count_one" : "points_count", { n: points.length, size })}</p>
      <ul>
        ${shown.map((p) => this.row(p, marks))}
      </ul>
      ${shown.length < points.length ? html`<button class="fp3d-btn all" @click=${() => (this._all = true)}>${this.t("points_all", { n: points.length })}</button>` : nothing}`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        display: block;
      }
      p {
        margin: 0;
        font-size: 13px;
        color: var(--fp3d-muted);
      }
      .sum {
        margin-bottom: 10px;
        font-size: 14px;
        color: var(--fp3d-text);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 6px;
      }
      li {
        border-radius: 12px;
        background: color-mix(in srgb, var(--fp3d-text) 6%, transparent);
      }
      .row {
        display: flex;
        align-items: center;
        gap: 10px;
        box-sizing: border-box;
        width: 100%;
        min-height: 56px;
        padding: 8px 14px;
        border: 0;
        border-radius: 12px;
        background: none;
        color: var(--fp3d-text);
        font: inherit;
        text-align: start;
      }
      button.row {
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      @media (hover: hover) {
        button.row:hover {
          background: color-mix(in srgb, var(--fp3d-text) 6%, transparent);
        }
      }
      button.row:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .row > svg {
        flex: none;
        color: var(--fp3d-muted);
        transition: rotate 0.15s;
      }
      .open .row > svg {
        rotate: 180deg;
      }
      .what {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 2px;
      }
      b {
        font-size: 14px;
        font-weight: 600;
      }
      small {
        font-size: 12.5px;
        color: var(--fp3d-muted);
      }
      .kept {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--fp3d-accent);
      }
      .acts {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 2px 14px 12px;
      }
      .acts button,
      .all {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 44px;
      }
      .acts button[aria-pressed="true"] {
        color: var(--fp3d-accent);
        border-color: currentColor;
      }
      .acts .fp3d-danger {
        margin-inline-start: auto;
      }
      .all {
        margin-top: 8px;
      }
      @media (prefers-reduced-motion: reduce) {
        .row > svg {
          transition: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-restore-points", Fp3dRestorePoints);
