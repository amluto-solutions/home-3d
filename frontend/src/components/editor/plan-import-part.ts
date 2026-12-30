// "Import a plan …" (#615): where the editor opens the import dialog (the floor menu, the empty home's checklist,
// Settings › Backup, a file dropped on the plan) and what it does with the answer. The dialog and the converters are a
// lazy chunk of their own (plan-import.ts, editor/lazy.ts); this part is only the opening and the storing: new floors
// or an addition to this floor are one undo step, a new home is created and opened. A plan an AI agent left for this
// home (#696) is one quiet line over the plan, with Review (the same dialog, live as the agent works) and Dismiss.

import { html, nothing } from "lit";
import type { AgentState } from "../../agent-api.ts";
import { createHome, saveBuilding, storeImage } from "../../api.ts";
import { errorText } from "../../failure.ts";
import { loadExport } from "../../load-export.ts";
import { dateLanguage } from "../../time-format.ts";
import type { I18nKey } from "../../i18n.ts";
import type { ImportApply } from "../plan-import.ts";
import type { AgentLine } from "./agent-line.ts";
import { loadAgentLine, loadPlanImport, need } from "./lazy.ts";
import { renderBetter, setBetter, setSwaps } from "./better-items.ts";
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

  /** The line over the plan: a better match for what was imported (#732), else what an AI agent left. */
  renderAgentLine(this: Fp3dEditor) {
    const better = renderBetter(this);
    if (better !== nothing) return better;
    if (!this.agents || !this.isEditor) return nothing;
    need(loadAgentLine);
    return html`<h3d-agent-line
      .hass=${this.hass}
      .home=${this.home}
      .t=${(k: string) => this.t(k as I18nKey)}
      .ask=${(text: string, ok: string) => this.ask(text, ok)}
      .quiet=${!!this._import}
      @agent-state=${(e: CustomEvent<AgentState | null>) => (this._agent = e.detail)}
      @agent-review=${() => this.reviewAgent()}
    ></h3d-agent-line>`;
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
    return html`<h3d-plan-import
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
    ></h3d-plan-import>`;
  }

  /** The dialog's answer: new floors or an addition are stored as one undo step; a new home is created and opened. */
  async importApplied(this: Fp3dEditor, a: ImportApply): Promise<void> {
    // pictures of the plan (#947); one that does not fit is left out
    const pictures = async (home?: string | null) => {
      for (const [id, data] of Object.entries(a.pictures ?? {})) if (this.hass) await storeImage(this.hass, id, data, home).catch(() => undefined);
    };
    setBetter(this, a.better ?? []);
    setSwaps(this, a.swaps ?? []);
    if (a.mode === "home") {
      if (!this.hass) return;
      try {
        const made = await createHome(this.hass, a.name ?? "", { areaImport: false });
        await pictures(made.home.id);
        await saveBuilding(this.hass, a.building, undefined, made.home.id);
        this._import = null;
        if (a.agent !== undefined) await this.renderRoot.querySelector<AgentLine>("h3d-agent-line")?.clear(a.agent);
        this._notice = this.t("plan_import_done_home", { name: made.home.name, rooms: a.rooms });
        this.dispatchEvent(new CustomEvent("home-open", { detail: { home: made.home.id }, bubbles: true, composed: true }));
      } catch (err) {
        await this.tell(this.t("plan_import_failed", { error: errorText(err) }));
      }
      return;
    }
    await pictures(this.home);
    this.setDoc(a.building);
    if (a.floorId) this._floorId = a.floorId;
    this.selectItem("room", null);
    this._import = null;
    if (a.agent !== undefined) void this.renderRoot.querySelector<AgentLine>("h3d-agent-line")?.clear(a.agent);
    this.fit();
    this._notice = this.t(a.mode === "here" ? (a.shifted ? "plan_import_done_here_beside" : "plan_import_done_here") : "plan_import_done_floor", { rooms: a.rooms, floors: a.floors });
  }

  /**
   * The Export dialog (#634): plan drawings (PDF, SVG), a picture of the 3D view (PNG), the house as a model (GLB, STL).
   * A bundle of its own (load-export.ts): it loads when it is asked for, from the floor menu or Settings › Backup. The
   * picture and the model come from the 3D view beside the plan, so they work in the editor (Settings has none).
   */
  async openExport(this: Fp3dEditor, from: Element): Promise<void> {
    let openExportDialog: typeof import("../../export/entry.ts").openExportDialog;
    try {
      ({ openExportDialog } = await loadExport());
    } catch (err) {
      await this.tell(this.t("export_failed", { error: errorText(err) }));
      return;
    }
    type Viewer = ReturnType<Parameters<typeof openExportDialog>[0]["viewer"]>;
    openExportDialog({
      building: this.docWithDraft(),
      home: this.homeName || this.t("export_home"),
      floorId: this._floorId,
      unit: this.unit,
      lang: this.hass?.language,
      dates: dateLanguage(this.hass),
      t: (key, vars) => this.t(key as I18nKey, vars),
      // the 3D pane's viewer (its own field), once it is open and drawn with WebGL
      viewer: () => {
        const view = this.renderRoot.querySelector(".fp3d-editor-3d h3d-view3d") as (Element & { viewer?: unknown }) | null;
        const v = view?.viewer as (Viewer & { renderer?: unknown }) | null | undefined;
        return v && v.renderer && Array.isArray(v.floors) ? v : null;
      },
      // in Settings (the Backup topic) there is no 3D view beside the plan: the dialog points to the editor's floor menu
      showViewer: this.topic
        ? null
        : () => {
            if (!this._split) this.toggleSplit();
          },
      from,
    });
  }
}
