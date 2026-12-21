// "Import a plan …" (#615): where the editor opens the import dialog (the floor menu, the empty home's checklist,
// Settings › Backup, a file dropped on the plan) and what it does with the answer. The dialog and the converters are a
// lazy chunk of their own (plan-import.ts, editor/lazy.ts); this part is only the opening and the storing: new floors
// or an addition to this floor are one undo step, a new home is created and opened. A plan an AI agent left for this
// home (#696) is one quiet line over the plan, with Review (the same dialog, live as the agent works) and Dismiss.

import { html, nothing } from "lit";
import type { AgentState } from "../../agent-api.ts";
import { createHome, saveBuilding } from "../../api.ts";
import { errorText } from "../../failure.ts";
import type { I18nKey } from "../../i18n.ts";
import type { ImportApply } from "../plan-import.ts";
import type { AgentLine } from "./agent-line.ts";
import { loadAgentLine, loadPlanImport, need } from "./lazy.ts";
import type { Fp3dEditor } from "../editor.ts";

/** A drag that carries files from the computer (not an item or a device from the side bar). */
export function carriesFiles(dt: DataTransfer | null | undefined): boolean {
  return !!dt && Array.from(dt.types ?? []).includes("Files");
}

/** A picture file a floor can have as its template (the kinds "Choose image" takes). */
export function isPicture(f: File): boolean {
  return /^image\/(png|jpeg|webp)$/.test(f.type);
}

/** PlanImportPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class PlanImportPart {
  /** Opens the import dialog, with a file to read at once (dropped on the plan) or empty. */
  openImport(this: Fp3dEditor, file: File | null = null): void {
    if (!this.isEditor) return;
    this._toolMenu = null;
    this._floorMenu = false;
    need(loadPlanImport);
    this._import = { file };
  }

  /** The AI agent's line over the plan (agent-line.ts), which also watches its draft for the dialog. */
  renderAgentLine(this: Fp3dEditor) {
    if (!this.agents || !this.isEditor) return nothing;
    need(loadAgentLine);
    return html`<fp3d-agent-line
      .hass=${this.hass}
      .home=${this.home}
      .t=${(k: string) => this.t(k as I18nKey)}
      .ask=${(text: string, ok: string) => this.ask(text, ok)}
      .quiet=${!!this._import}
      @agent-state=${(e: CustomEvent<AgentState | null>) => (this._agent = e.detail)}
      @agent-review=${() => this.reviewAgent()}
    ></fp3d-agent-line>`;
  }

  reviewAgent(this: Fp3dEditor): void {
    this.openImport();
    if (this._import) this._import = { file: null, agent: true };
  }

  closeImport(this: Fp3dEditor): void {
    this._import = null;
  }

  renderImport(this: Fp3dEditor) {
    if (!this._import) return nothing;
    return html`<fp3d-plan-import
      .building=${this._doc}
      .floorId=${this._floorId}
      .file=${this._import.file}
      .hass=${this.hass}
      .packs=${this.packs}
      .library=${this.importLibrary}
      .agent=${this._agent}
      .review=${this._import.agent ? (this._agent?.draft ?? null) : null}
      .t=${(k: string, v?: Record<string, string | number>) => this.t(k as I18nKey, v)}
      .len=${(m: number) => this.m(m, 1)}
      .area=${(m2: number) => this.area(m2)}
      @plan-import-apply=${(e: CustomEvent<ImportApply>) => void this.importApplied(e.detail)}
      @plan-import-close=${() => this.closeImport()}
      @plan-import-review=${() => this.reviewAgent()}
    ></fp3d-plan-import>`;
  }

  /** The dialog's answer: new floors or an addition are stored as one undo step; a new home is created and opened. */
  async importApplied(this: Fp3dEditor, a: ImportApply): Promise<void> {
    if (a.mode === "home") {
      if (!this.hass) return;
      try {
        const made = await createHome(this.hass, a.name ?? "", { areaImport: false });
        await saveBuilding(this.hass, a.building, undefined, made.home.id);
        this._import = null;
        if (a.agent !== undefined) await this.renderRoot.querySelector<AgentLine>("fp3d-agent-line")?.clear(a.agent);
        this._notice = this.t("plan_import_done_home", { name: made.home.name, rooms: a.rooms });
        this.dispatchEvent(new CustomEvent("home-open", { detail: { home: made.home.id }, bubbles: true, composed: true }));
      } catch (err) {
        await this.tell(this.t("plan_import_failed", { error: errorText(err) }));
      }
      return;
    }
    this.setDoc(a.building);
    if (a.floorId) this._floorId = a.floorId;
    this.selectItem("room", null);
    this._import = null;
    if (a.agent !== undefined) void this.renderRoot.querySelector<AgentLine>("fp3d-agent-line")?.clear(a.agent);
    this.fit();
    this._notice = this.t(a.mode === "here" ? (a.shifted ? "plan_import_done_here_beside" : "plan_import_done_here") : "plan_import_done_floor", { rooms: a.rooms, floors: a.floors });
  }
}
