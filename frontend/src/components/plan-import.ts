// Import a plan from another program (#615): the editor's dialog around the converters in src/import/. A file in
// (picked or dropped), its program found by its name and first bytes, the floors, rooms, walls, doors and windows
// shown before anything changes, its size checked (a file read in the wrong unit), and then one of three ways in:
// a new home, new floors on top, or added to the floor being edited. The element changes nothing itself: it hands the
// editor the new plan (`plan-import-apply`), which stores it as one undo step, or creates the new home.
// A plan an AI wrote comes by its own way in: pasted from a chat (#694) or left by an AI agent (#696), with what is wrong
// with it listed and marked (plan-check.ts) and the device links to tick (#697). Those parts draw in plan-import-ai.ts.
// Draws in the editor's shadow root (no shadow root of its own), so the editor's dialog and button styles apply.
// A lazy chunk of its own (editor/lazy.ts): the converters load only when someone opens the dialog.

import { backPane } from "../back-pane.ts";
import { roofFaces, roofWindowRoom } from "../solar.ts";
import { html, LitElement, nothing, svg } from "lit";
import { defineElement } from "../define.ts";
import { modalFocus } from "../dialog-focus.ts";
import { onVeil } from "../veil.ts";
import { FURNITURE_SIZE, pointInPolygon, polygonArea, type Building, type Floor, type Vec2 } from "../model.ts";
import type { AgentDraft, AgentState } from "../agent-api.ts";
import { addPacks, fetchPackNames } from "../api.ts";
import { awayIndex } from "../away-packs.ts";
import { fileStem, save } from "../export/files.ts";
import type { LibraryEntry } from "../library-index.ts";
import { storedImageIds } from "../transfer.ts";
import { ensureRecipes } from "../pack-recipes.ts";
import { furnitureSize } from "../packs.ts";
import type { HomeAssistant } from "../types.ts";
import { MAX_PASTE, planFromAnswer } from "../import/answer.ts";
import { buildPlan, fitHeight, type BuildOptions, type BuildResult, type Warning } from "../import/builder.ts";
import { isObject, unitOf } from "../import/draft.ts";
import { finder, findEntry } from "../import/find-item.ts";
import { betterAway, markSwaps, takeBetter, takeSwaps, type Better, type BetterItem, type SwapItem } from "../import/better-away.ts";
import { areaOf, linkChoices, withLinks, type LinkChoice } from "../import/links.ts";
import { matchPackItems, wantsStairKit, type MakeStair, type Swap } from "../import/neonplan.ts";
import { loadKits } from "../load-kits.ts";
import { loadPackIndex } from "../pack-index.ts";
import { openingEnds } from "../import/opening-ends.ts";
import { paintItems } from "../import/paint.ts";
import { labelSpot, pictureBlob, things } from "../import/picture.ts";
import { checkPlan, type Finding } from "../import/plan-check.ts";
import { AI_STYLE, renderAi, renderFindings, renderLinks, renderLive } from "./plan-import-ai.ts";
import { readFile, type Kind, type ReadOptions, type ReadResult } from "../import/detect.ts";
import type { LayerRole } from "../import/dxf.ts";
import { AI_PROMPT } from "../import/ai-prompt.ts";
import { addFloors, addToFloor, asNewHome, floorUsed, homeNameOf, importStats, planExtent, scaleRaw, SCALES, sizeCheck, suggestScale, type ImportMode } from "../import/apply.ts";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Files larger than this are refused before they are read (a plan of a house is a few megabytes at most). */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

/** What the file picker offers. */
export const IMPORT_ACCEPT = ".sh3d,.dxf,.json,.fml,.glb,.gltf,.obj,.stl";

/** Error codes of the converters that have a text of their own; any other shows as plan_import_e_other. */
const ERRORS = new Set(["unknown_format", "not_json", "sh3d_old", "sh3d_broken", "nothing_found", "dxf_broken", "gltf_external", "zip_broken", "zip_method", "not_plan", "plan_too_new", "too_large", "empty", "paste_empty", "paste_large", "paste_none", "paste_cut", "paste_broken", "paste_prompt", "neon_failed"]);
/** Warning codes of the converters with a text of their own; others are not shown. */
const WARNINGS = new Set(["no_rooms", "no_rooms_found", "room_tiny", "openings_dropped", "furniture_unknown", "furniture_mapped", "furniture_decor", "rooms_skipped", "robot_map", "values_odd", "values_odd_house", "neon_items", "neon_top_hung", "neon_wall_slope", "neon_gates", "neon_frames", "neon_styles", "neon_map", "attic_guessed", "attic_no_roof", "roof_windows_moved", "roof_windows_dropped"]);
/** Notes the list of findings makes already, with their places. */
const FOUND_ALREADY = new Set(["no_rooms", "openings_dropped", "rooms_skipped"]);

/** What the editor is told: the plan to store (floor, here) or the home to create (home). */
export interface ImportApply {
  mode: ImportMode;
  building: Building;
  /** floor / here: the floor to show afterwards. */
  floorId?: string | null;
  /** here: the import went beside what the floor held. */
  shifted?: boolean;
  /** home: its name. */
  name?: string;
  rooms: number;
  floors: number;
  /** The plan was an AI agent's waiting draft: its revision, to clear it. */
  agent?: number;
  /** Items that a pack that is not installed has a better match for (#732). */
  better?: BetterItem[];
  /** Items of another program's packs that became the nearest of ours (#951). */
  swaps?: SwapItem[];
  /** Stored pictures that come with the plan, by id (#947). */
  pictures?: Record<string, string>;
}

export function errorKey(err: unknown): { key: string; vars?: Record<string, string | number> } {
  const code = String((err as { message?: string })?.message ?? err);
  return ERRORS.has(code) ? { key: `plan_import_e_${code}`, vars: { mb: (code === "paste_large" ? MAX_PASTE : MAX_IMPORT_BYTES) / 1024 / 1024, near: (err as { near?: string })?.near ?? "" } } : { key: "plan_import_e_other", vars: { error: code } };
}

export function warningText(t: Translate, w: Warning): string | null {
  if (!WARNINGS.has(w.code)) return null;
  return t(`plan_import_w_${w.code}`, { floor: w.floor ?? "", n: w.n ?? 0, name: w.name ?? "" });
}

/** The step between the marks of findings about one place, metres. */
const MARK_STEP = 0.4;

const STYLE = `
h3d-plan-import .fp3d-dialog { width: min(760px, 100%); }
h3d-plan-import .fp3d-pi-lead { margin: 0 0 10px; color: var(--fp3d-muted, #94a3b8); font-size: 13px; }
h3d-plan-import .fp3d-pi-drop {
  display: grid; gap: 6px; place-items: center; text-align: center; padding: 22px 14px; margin-bottom: 12px;
  border: 2px dashed color-mix(in srgb, var(--fp3d-accent, #22d3ee) 55%, transparent); border-radius: 14px; cursor: pointer;
}
h3d-plan-import .fp3d-pi-drop.fp3d-pi-over, h3d-plan-import .fp3d-pi-drop:focus-within { border-color: var(--fp3d-accent, #22d3ee); background: color-mix(in srgb, var(--fp3d-accent, #22d3ee) 8%, transparent); }
h3d-plan-import .fp3d-pi-drop input { position: absolute; width: 1px; height: 1px; opacity: 0; }
h3d-plan-import .fp3d-pi-drop b { font-size: 15px; }
h3d-plan-import .fp3d-pi-small { font-size: 12px; color: var(--fp3d-muted, #94a3b8); }
h3d-plan-import .fp3d-pi-error { margin: 0 0 10px; padding: 8px 10px; border-radius: 10px; color: var(--fp3d-text); background: color-mix(in srgb, var(--fp3d-danger, #f87171) 22%, transparent); }
h3d-plan-import .fp3d-pi-sum { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 0 0 8px; font-size: 13px; }
h3d-plan-import .fp3d-pi-warn { margin: 0 0 8px; padding: 8px 10px 8px 26px; border-radius: 10px; background: color-mix(in srgb, var(--fp3d-warn, #ffd166) 14%, transparent); font-size: 12.5px; }
h3d-plan-import .fp3d-pi-warn li + li { margin-top: 3px; }
h3d-plan-import .fp3d-pi-packs { margin: 0 0 8px; padding: 10px 12px; border: 1px solid var(--fp3d-line); border-radius: 10px; font-size: 13px; }
h3d-plan-import .fp3d-pi-packs p { margin: 0 0 8px; }
h3d-plan-import .fp3d-pi-swaps { margin: 0 0 10px; font-size: 13px; }
h3d-plan-import .fp3d-pi-swaps summary { padding: 8px 2px; cursor: pointer; }
h3d-plan-import .fp3d-pi-swaps ul { margin: 0; padding: 0 0 0 18px; max-height: 220px; overflow: auto; }
h3d-plan-import .fp3d-pi-swaps li + li { margin-top: 4px; }
h3d-plan-import .fp3d-pi-size { margin: 0 0 8px; font-size: 13px; }
h3d-plan-import .fp3d-pi-size.fp3d-pi-bad { color: var(--fp3d-warn, #ffd166); }
h3d-plan-import .fp3d-pi-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
h3d-plan-import .fp3d-pi-tabs .fp3d-chip[aria-pressed="true"] { border-color: var(--fp3d-accent, #22d3ee); color: #ffffff; }
h3d-plan-import .fp3d-pi-plan { height: min(300px, 36vh); border-radius: 12px; background: rgba(2, 6, 14, 0.45); border: 1px solid var(--fp3d-line, rgba(148, 163, 184, 0.2)); }
h3d-plan-import .fp3d-pi-plan svg { width: 100%; height: 100%; display: block; }
h3d-plan-import .fp3d-pi-room { fill: color-mix(in srgb, var(--fp3d-accent, #22d3ee) 12%, transparent); stroke: var(--fp3d-accent, #22d3ee); vector-effect: non-scaling-stroke; stroke-width: 1.5; }
h3d-plan-import .fp3d-pi-wall { stroke: var(--fp3d-text, #e2e8f0); stroke-linecap: square; opacity: 0.8; }
h3d-plan-import .fp3d-pi-furn { fill: color-mix(in srgb, var(--fp3d-warm, #f59e0b) 18%, transparent); stroke: var(--fp3d-warm, #f59e0b); vector-effect: non-scaling-stroke; stroke-width: 1; }
h3d-plan-import .fp3d-pi-door { stroke: #4ade80; stroke-width: 4; vector-effect: non-scaling-stroke; stroke-linecap: round; }
h3d-plan-import .fp3d-pi-roofwin { fill: rgba(96, 165, 250, 0.15); stroke: #60a5fa; stroke-width: 2; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
h3d-plan-import .fp3d-pi-win { stroke: #60a5fa; stroke-width: 4; vector-effect: non-scaling-stroke; stroke-linecap: round; }
h3d-plan-import .fp3d-pi-out { fill: color-mix(in srgb, #4ade80 12%, transparent); stroke: color-mix(in srgb, #4ade80 60%, transparent); vector-effect: non-scaling-stroke; stroke-width: 1; }
h3d-plan-import .fp3d-pi-plan text { fill: var(--fp3d-text, #e2e8f0); text-anchor: middle; dominant-baseline: middle; }
h3d-plan-import .fp3d-pi-legend { display: flex; flex-wrap: wrap; gap: 12px; margin: 6px 0 10px; font-size: 12px; color: var(--fp3d-muted, #94a3b8); }
h3d-plan-import .fp3d-pi-legend i { display: inline-block; width: 14px; height: 4px; border-radius: 2px; margin-right: 5px; vertical-align: middle; }
h3d-plan-import .fp3d-pi-opts { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 8px 0 4px; font-size: 13px; }
h3d-plan-import .fp3d-pi-opts label { display: inline-flex; align-items: center; gap: 6px; }
h3d-plan-import .fp3d-pi-layers { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; width: 100%; }
h3d-plan-import fieldset { margin: 0 0 12px; padding: 0; border: 0; display: grid; gap: 6px; }
h3d-plan-import legend { font-weight: 600; margin-bottom: 4px; }
h3d-plan-import .fp3d-pi-mode { display: grid; grid-template-columns: auto 1fr; gap: 0 8px; align-items: start; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--fp3d-line, rgba(148, 163, 184, 0.25)); cursor: pointer; }
h3d-plan-import .fp3d-pi-mode:has(input:checked) { border-color: var(--fp3d-accent, #22d3ee); }
h3d-plan-import .fp3d-pi-mode input { margin-top: 3px; }
h3d-plan-import .fp3d-pi-mode small { grid-column: 2; color: var(--fp3d-muted, #94a3b8); }
h3d-plan-import .fp3d-pi-foot { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
@media (max-width: 600px) {
  h3d-plan-import .fp3d-dialog-veil { padding: 0; }
  h3d-plan-import .fp3d-dialog { width: 100%; height: 100%; max-height: 100%; border-radius: 0; padding: 12px 14px 16px; box-sizing: border-box; }
}
`;

export class PlanImport extends LitElement {
  static properties = {
    building: { attribute: false },
    floorId: { attribute: false },
    t: { attribute: false },
    len: { attribute: false },
    area: { attribute: false },
    file: { attribute: false },
    _busy: { state: true },
    _error: { state: true },
    _read: { state: true },
    _result: { state: true },
    _floor: { state: true },
    _mode: { state: true },
    _scale: { state: true },
    _build: { state: true },
    _over: { state: true },
    _copied: { state: true },
    hass: { attribute: false },
    library: { attribute: false },
    packs: { attribute: false },
    agent: { attribute: false },
    review: { attribute: false },
    _tab: { state: true },
    _findings: { state: true },
    _links: { state: true },
    _ticked: { state: true },
    _mark: { state: true },
    _adding: { state: true },
    _packsFailed: { state: true },
  };

  /** The home's plan now (for "new floors" and "add to this floor"). */
  declare building: Building | null;
  /** The floor being edited. */
  declare floorId: string | null;
  declare t: Translate;
  /** A length with its unit ("2.45 m" or 8' 0.5"). */
  declare len: (m: number) => string;
  /** An area with its unit. */
  declare area: (m2: number) => string;
  /** A file to read at once (dropped on the plan). */
  declare file: File | null;
  declare _busy: string | null;
  declare _error: { key: string; vars?: Record<string, string | number> } | null;
  declare _read: ReadResult | null;
  declare _result: { building: Building; warnings: Warning[] } | null;
  declare _floor: number;
  declare _mode: ImportMode;
  declare _scale: number;
  declare _build: BuildOptions;
  declare _over: boolean;
  declare hass: HomeAssistant | undefined;
  /** The library's entries, for `item` and `find` (asked for only when a draft needs them). */
  declare library: (() => LibraryEntry[]) | null;
  /** The installed packs: when they arrive, the items are looked up again. */
  declare packs: readonly unknown[] | null;
  /** What the server says about AI agents; null from one that does not know them. */
  declare agent: AgentState | null;
  /** An AI agent's draft to show, live: a newer revision is read again. */
  declare review: AgentDraft | null;
  /** The way in shown at the start: a file, or an AI. */
  declare _tab: "file" | "ai" | "neon";
  declare _findings: Finding[];
  declare _links: LinkChoice[];
  /** The links the person ticked; every link starts unticked (#698). */
  declare _ticked: ReadonlySet<string>;
  /** The finding chosen in the list (counted from 0). */
  declare _mark: number | null;
  /** Packs are being added; some could not be. */
  declare _adding: boolean;
  declare _packsFailed: boolean;
  /** What was copied last; "failed" when the browser refused. */
  declare _copied: "prompt" | "check" | "address" | "failed" | null;
  /** The text in the paste box. */
  pasted = "";
  /** How the plan built relates to the file; null for a complete Home 3D plan. */
  private built: BuildResult | null = null;
  /** The revision of the agent's draft read last. */
  private reading: number | null = null;
  private packsRead: readonly unknown[] | null = null;
  /** The file read: its name and bytes (read again when a layer or the up axis changes). */
  name = "";
  bytes: Uint8Array | null = null;
  readOpt: ReadOptions = {};
  /** A 3D model's triangles, kept between reads with other options. */
  meshCache: { tris?: number[] } = {};
  private taken: File | null = null;

  constructor() {
    super();
    this.building = null;
    this.floorId = null;
    this.t = (k) => k;
    this.len = (m) => `${Math.round(m * 100) / 100} m`;
    this.area = (m2) => `${Math.round(m2 * 10) / 10} m²`;
    this.file = null;
    this._busy = null;
    this._error = null;
    this._read = null;
    this._result = null;
    this._floor = 0;
    this._mode = "floor";
    this._scale = 1;
    this._build = {};
    this._over = false;
    this._copied = null;
    this.hass = undefined;
    this.library = null;
    this.packs = null;
    this.agent = null;
    this.review = null;
    this._tab = "file";
    this._findings = [];
    this._links = [];
    this._ticked = new Set();
    this._mark = null;
    this._adding = false;
    this._packsFailed = false;
  }

  protected createRenderRoot() {
    return this;
  }

  protected willUpdate(): void {
    if (this.file && this.file !== this.taken) {
      this.taken = this.file;
      void this.take(this.file);
    }
    if (this.review && this.review.revision !== this.reading) void this.readDraft(this.review);
    // the packs came in after the plan was read: its items are looked up again
    if (this.packs !== this.packsRead) {
      this.packsRead = this.packs;
      if (this._read?.neon) void this.loadAway().then(() => this.rebuild());
      else if (this._read?.draft !== undefined) {
        this.check();
        this.rebuild();
      }
    }
  }

  /** An AI agent's draft; a newer revision of the one shown keeps the choices made. */
  private async readDraft(d: AgentDraft): Promise<void> {
    const again = this.reading !== null && !!this._result;
    const { _ticked, _floor, _mode, _build, _scale } = this;
    this.reading = d.revision;
    await this.load(this.t("plan_import_agent_name"), new TextEncoder().encode(JSON.stringify(d.plan)));
    if (!this._read) return;
    if (again) {
      Object.assign(this, { _ticked, _floor, _mode, _build, _scale });
      this.rebuild();
    } else if (this.building?.floors.some(floorUsed)) this._mode = "home"; // an agent draws the whole house: beside the one there, not on top of it
  }

  /** The plan in an answer pasted from a chat. */
  async paste(text: string): Promise<void> {
    this.pasted = text;
    try {
      const data = planFromAnswer(text);
      await this.load(this.t("plan_import_ai_name"), new TextEncoder().encode(JSON.stringify(data)));
    } catch (err) {
      this.fail(err);
    }
  }

  /** Back to the start, for the AI's next answer. */
  again(): void {
    this.pasted = "";
    this._tab = "ai";
    this._result = this._read = this._error = this._copied = null;
  }

  /** A picked or dropped file: refused when too large, else read. */
  async take(file: File): Promise<void> {
    if (file.size > MAX_IMPORT_BYTES) {
      this.fail(new Error("too_large"));
      return;
    }
    this._busy = file.name;
    try {
      await this.load(file.name, new Uint8Array(await file.arrayBuffer()));
    } catch (err) {
      this.fail(err);
    }
  }

  /** Reads a file by its name and bytes: the program is found, the plan built and shown. */
  async load(name: string, bytes: Uint8Array): Promise<void> {
    this.name = name;
    this.bytes = bytes;
    this.readOpt = {};
    this.meshCache = {};
    this._scale = 1;
    this._build = {};
    this._floor = 0;
    this._error = null;
    this._ticked = new Set();
    this._mark = null;
    this._copied = null;
    if (!bytes.length) {
      this.fail(new Error("empty"));
      return;
    }
    await this.reread();
    // an empty home takes the plan as its floors; else the floors go on top (a whole NeonPlan home: beside the one here)
    this._mode = this._read?.neon && this.building?.floors.some(floorUsed) ? "home" : "floor";
  }

  /** The NeonPlan 3D of this Home Assistant (#947): asked for its plans, as for a backup; nothing there changes. */
  get neonHere(): boolean {
    return !!this.hass?.config?.components?.includes("neonplan3d");
  }

  async takeNeon(): Promise<void> {
    if (!this.hass) return;
    this._tab = "neon";
    this._error = null;
    this._busy = "NeonPlan 3D";
    try {
      const data = await this.hass.callWS<Record<string, unknown>>({ type: "neonplan3d/backup/export" });
      await this.load("NeonPlan 3D", new TextEncoder().encode(JSON.stringify(data)));
    } catch {
      this.fail(new Error("neon_failed"));
    }
  }

  /** The stored pictures of a NeonPlan plan: from its file, else asked for one by one; a missing one is left out. */
  private async neonPictures(building: Building): Promise<Record<string, string>> {
    const file = this._read?.neon?.images ?? {};
    const out: Record<string, string> = {};
    for (const id of storedImageIds(building)) {
      const data = file[id] ?? (this._tab === "neon" ? (await this.hass?.callWS<{ data: string }>({ type: "neonplan3d/image/get", image_id: id }).catch(() => null))?.data : undefined);
      if (data) out[id] = data;
    }
    // a drawing whose picture is not there would be an empty frame under the floor
    for (const f of building.floors) if (f.background && !out[f.background.image_id]) f.background = null;
    return out;
  }

  /** Reads the file again with the options chosen (DXF layers, a model's up axis). */
  async reread(): Promise<void> {
    if (!this.bytes) return;
    this._busy = this.name;
    this._error = null;
    try {
      this._read = await readFile(this.name, this.bytes, this.readOpt, this.meshCache);
      this.check();
      if (this._read.draft !== undefined || this._read.neon) await this.loadAway();
      const plan = this._read.neon?.plans[this.readOpt.plan ?? 0];
      // the nearest built-in stair stands in when the kits do not load
      if (plan && !this.makeStair && wantsStairKit(plan.building, plan.names)) this.makeStair = await loadKits().then((k) => k.stairForImport, () => null);
      this.rebuild();
    } catch (err) {
      this.fail(err);
    } finally {
      this._busy = null;
    }
  }

  /** What builds a stair with the stair kit, once a plan needed it; and what became of the other program's items. */
  private makeStair: MakeStair | null = null;
  private swaps: Swap[] = [];

  /** The items of our packs that are not installed, by name (#732): Home Assistant has the list, without the internet. */
  private away: LibraryEntry[] = [];

  private async loadAway(): Promise<void> {
    if (!this.hass) return;
    const names = await fetchPackNames(this.hass).catch(() => []);
    this.away = awayIndex(names.filter((p) => !p.partial), this.hass.language ?? "en", (k) => this.t(`lib_kind_${k}`));
  }

  /** Builds the plan from what was read, with the scale and options chosen. */
  rebuild(): void {
    const r = this._read;
    if (!r) return;
    try {
      this.built = null;
      this._links = [];
      if (r.building) {
        const building = structuredClone(r.building);
        const plan = r.neon?.plans[this.readOpt.plan ?? 0];
        const lib = this.library?.() ?? null;
        this.swaps = plan ? matchPackItems(building, plan.names, lib && finder(lib), { better: lib && this.away.length ? betterAway(lib, this.away) : null, stair: this.makeStair }) : [];
        markSwaps(building, this.swaps);
        const near = this.swaps.length;
        this._result = { building, warnings: [...(near ? [{ code: "neon_items", n: near }] : []), ...r.warnings] };
      }
      else if (r.raw) {
        const wants = r.raw.floors.some((f) => f.furniture.some((m) => m.item || m.find));
        const res = buildPlan(scaleRaw(r.raw, this._scale), { ...this._build, ...(wants && this.library ? { find: finder(this.library()), ...(this.away.length ? { better: betterAway(this.library(), this.away) } : {}) } : {}) });
        this.built = res;
        this._links = linkChoices(res.links, this.hass);
        this._result = { building: res.building, warnings: [...r.warnings, ...res.warnings] };
      }
      const n = this._result?.building.floors.length ?? 0;
      if (!n) throw new Error("nothing_found");
      this._floor = Math.min(this._floor, n - 1);
    } catch (err) {
      this.fail(err);
    }
  }

  /** What is wrong with a plan in the import format; nothing for any other file. */
  private check(): void {
    const draft = this._read?.draft;
    if (draft === undefined) {
      this._findings = [];
      return;
    }
    const { library, hass } = this;
    let types: Set<string> | null = null;
    // built-in kinds the library list leaves out (the floor opening) are known too
    const known = (type: string) => type in FURNITURE_SIZE || (!!library && (types ??= new Set(library().map((e) => e.type))).has(type));
    this._findings = checkPlan(draft, {
      ...(library ? { knownItem: known, itemName: (type: string) => library().find((e) => e.type === type && !e.mirror)?.label ?? null, knownFind: (find: string) => !!findEntry(library(), find), findSize: (find: string, w: number, d: number) => findEntry(library(), find, w, d)?.size ?? null } : {}),
      itemSize: (type) => (known(type) ? furnitureSize(type) : null),
      ...(hass ? { knownEntity: (id: string) => id in hass.states, knownArea: (area: string) => !!areaOf(hass, area) } : {}),
    });
  }

  /** The findings with a place on a floor of the plan built, numbered as in the list. */
  marks(floor: number): { n: number; at: Vec2; level: Finding["level"] }[] {
    const [built, draft] = [this.built, this._read?.draft];
    if (!built || !isObject(draft)) return [];
    const unit = unitOf(draft.units) * this._scale;
    const taken = new Map<string, number>();
    return this._findings.flatMap((f, i) => {
      if (!f.at || built.floorOf[f.floor_index] !== floor) return [];
      const [x, z] = built.place([f.at[0] * unit, f.at[1] * unit]);
      // two findings about one place stand side by side
      const key = `${Math.round(x / MARK_STEP)}|${Math.round(z / MARK_STEP)}`;
      const before = taken.get(key) ?? 0;
      taken.set(key, before + 1);
      return [{ n: i + 1, at: [x + before * MARK_STEP, z] as Vec2, level: f.level }];
    });
  }

  /** A finding was chosen in the list: its floor is shown and its mark stands out. */
  pick(i: number): void {
    this._mark = i;
    const floor = this.built?.floorOf[this._findings[i].floor_index] ?? -1;
    if (floor >= 0) this._floor = floor;
  }

  /** The findings and the plan, as text for the AI's chat (English, as the prompt). */
  checkText(): string {
    const name = { error: "ERROR", warning: "WARNING", hint: "HINT" } as const;
    const list = this._findings.map((f, i) => `${i + 1}. ${name[f.level]} ${f.text}`);
    return [
      "Home 3D checked your plan. Correct every ERROR. For every WARNING and HINT look at the floor plan and the photos again; leave what is right as it is.",
      list.join("\n"),
      "Answer with the whole corrected plan as one JSON object. This is the plan as it is now:",
      `\`\`\`json\n${JSON.stringify(this._read?.draft)}\n\`\`\``,
    ].join("\n\n");
  }

  /** The floor shown as a PNG file with a grid of one metre. */
  async savePicture(): Promise<void> {
    const floor = this._result?.building.floors[this._floor];
    if (!floor) return;
    // the edges count in the file's own coordinates, as long as the plan is not turned
    const origin: Vec2 = this.built && !this._build.turn && !this._build.mirror ? this.built.place([0, 0]) : [0, 0];
    const words = { title: `${floor.name} · ${this.t("plan_import_picture_grid")}`, len: this.len, area: this.area, item: (m: Floor["furniture"][number]) => m.name || this.itemName(m.type), outdoor: (a: Floor["outdoor"][number]) => a.name || this.t(`out_${a.type}`) };
    const blob = await pictureBlob(floor, words, this.marks(this._floor), origin);
    if (blob) save(`${fileStem(`${this.name.replace(/\.[^.]+$/, "")} ${floor.name}`)}.png`, blob, "image/png");
  }

  itemName(type: string): string {
    return this.library?.().find((e) => e.type === type)?.label ?? type.split(":").pop()!.replace(/_/g, " ");
  }

  private fail(err: unknown): void {
    this._busy = null;
    this._result = null;
    this._read = null;
    this._error = errorKey(err);
  }

  /** Whether the plan goes into a home that keeps its own roof. */
  private keepsRoof(): boolean {
    return this._mode === "here" || (this._mode === "floor" && !!this.building?.floors.some(floorUsed));
  }

  /** What stays behind then: the attic's place in the roof, and the roof windows. */
  private atticLeft(b: Building): string {
    const n = b.settings.roof.windows?.length ?? 0;
    const floor = this.built?.attic && b.floors[this.built.attic.floor]?.name;
    return this.t(!floor ? "plan_import_roof_windows_left" : n ? "plan_import_attic_left_windows" : "plan_import_attic_left", { floor: floor ?? "", n });
  }

  /** What the chosen way in makes of the home's plan; null without a result. */
  applied(): ImportApply | null {
    if (!this._result) return null;
    const linked = withLinks(this._result.building, this._links, this._ticked);
    const res = { building: this.built ? paintItems(linked, this.built.colours) : linked };
    // an attic without its roof is an ordinary storey
    const attic = this.keepsRoof() ? this.built?.attic : null;
    if (attic) {
      res.building = structuredClone(res.building);
      fitHeight(res.building.floors[attic.floor], attic.height);
    }
    const agent = this.review ? { agent: this.review.revision } : {};
    const stats = importStats(res.building);
    const neon = this._read?.neon?.plans[this.readOpt.plan ?? 0];
    // a whole NeonPlan home keeps its ids: its meter, cables and pets name the floors
    if (this._mode === "home") return { mode: "home", building: neon ? structuredClone(res.building) : asNewHome(res.building), name: neon ? neon.name.slice(0, 60) : homeNameOf(this.name), rooms: stats.rooms, floors: stats.floors, ...agent };
    if (!this.building) return null;
    if (this._mode === "here" && this.floorId) {
      const floor = res.building.floors[this._floor];
      const { building, shifted } = addToFloor(this.building, this.floorId, floor);
      return { mode: "here", building, floorId: this.floorId, shifted, rooms: floor.rooms.length, floors: 1, ...agent };
    }
    // an empty home becomes the NeonPlan home, with its roof, energy, favourites and settings
    if (neon && !this.building.floors.some(floorUsed)) {
      const building = structuredClone(res.building);
      return { mode: "floor", building, floorId: building.floors[0].id, rooms: stats.rooms, floors: stats.floors };
    }
    const { building, floorId } = addFloors(this.building, res.building.floors, undefined, homeNameOf(this.name));
    // an empty home takes the house's own looks too; one with rooms keeps its roof and the colour of its walls
    if (this.built && !this.building.floors.some(floorUsed)) {
      const { roof, facade_color } = res.building.settings;
      if (this._read?.raw?.roof) building.settings.roof = structuredClone(roof);
      if (facade_color) building.settings.facade_color = facade_color;
    }
    return { mode: "floor", building, floorId, rooms: stats.rooms, floors: stats.floors, ...agent };
  }

  /** Hands the plan over; coloured library items get their recipes first, so each colour finds its part. */
  async apply(): Promise<void> {
    const colours = this.built?.colours;
    if (colours?.size && this.hass) {
      const items = this._result?.building.floors.flatMap((f) => f.furniture) ?? [];
      this._busy = this.name;
      await ensureRecipes(this.hass, [...new Set(items.filter((m) => colours.has(m.id)).map((m) => m.type))]);
      this._busy = null;
    }
    const detail = this.applied();
    if (detail) {
      // things made in the other plan bring their shape along, also into a home that has a plan
      const made = this._read?.neon ? this._result?.building.recipes : null;
      const used = new Set(detail.building.floors.flatMap((f) => f.furniture.map((m) => m.type as string)));
      for (const [type, recipe] of Object.entries(made ?? {})) if (used.has(type)) (detail.building.recipes ??= {})[type] ??= recipe;
      detail.better = takeBetter(detail.building);
      // offered before the import already (#950)
      if (this._read?.neon) detail.better = [];
      detail.swaps = takeSwaps(detail.building);
    }
    if (detail && this._read?.neon) {
      this._busy = this.name;
      detail.pictures = await this.neonPictures(detail.building);
      this._busy = null;
    }
    if (detail) this.dispatchEvent(new CustomEvent<ImportApply>("plan-import-apply", { detail, bubbles: true, composed: true }));
  }

  close(): void {
    this.dispatchEvent(new CustomEvent("plan-import-close", { bubbles: true, composed: true }));
  }

  async copy(what: "prompt" | "check" | "address", text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this._copied = what;
    } catch {
      this._copied = "failed";
    }
  }

  copyPrompt(): Promise<void> {
    return this.copy("prompt", AI_PROMPT);
  }

  private dropped(e: DragEvent): void {
    e.preventDefault();
    // the drop area's drop goes no further (the dialog's veil takes drops beside it too)
    e.stopPropagation();
    this._over = false;
    const f = e.dataTransfer?.files?.[0];
    if (f) void this.take(f);
  }

  private picked(e: Event): void {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = "";
    if (f) void this.take(f);
  }

  private setScale(k: number): void {
    this._scale = k;
    this.rebuild();
  }

  private setOpt<K extends keyof BuildOptions>(key: K, value: BuildOptions[K]): void {
    this._build = { ...this._build, [key]: value };
    this.rebuild();
  }

  private kindName(kind: Kind): string {
    return this.t(`plan_import_kind_${kind}`);
  }

  protected render() {
    const t = this.t;
    const res = this._result;
    return html`<style>
        ${STYLE}${AI_STYLE}
      </style>
      <div class="fp3d-dialog-veil" @click=${(e: Event) => onVeil(e) && this.close()} @dragover=${(e: DragEvent) => e.preventDefault()} @drop=${(e: DragEvent) => this.dropped(e)}>
        <div class="fp3d-dialog" role="dialog" aria-modal="true" aria-label=${t("plan_import_head")} tabindex="-1" ${modalFocus()} ${backPane("plan-import", () => this.close())} @keydown=${(e: KeyboardEvent) => e.key === "Escape" && this.close()}>
          <div class="fp3d-dialog-head">
            <h3>${t("plan_import_head")}</h3>
            <button class="fp3d-btn" aria-label=${t("close")} @click=${() => this.close()}>✕</button>
          </div>
          ${this._error ? html`<p class="fp3d-pi-error" role="alert">${t(this._error.key, this._error.vars)}</p>` : nothing}
          ${res ? this.renderResult(res) : this.renderPick()}
        </div>
      </div>`;
  }

  /** The start: a file from another program, or the way with an AI. */
  renderPick() {
    const t = this.t;
    const way = (id: "file" | "ai" | "neon", label: string) =>
      html`<button class="fp3d-pi-way" aria-pressed=${this._tab === id ? "true" : "false"} ?disabled=${!!this._busy} @click=${() => (id === "neon" ? void this.takeNeon() : ([this._tab, this._error] = [id, null]))}>${label}</button>`;
    return html`<div class="fp3d-pi-ways" role="group" aria-label=${t("plan_import_head")}>${way("file", t("plan_import_way_file"))} ${way("ai", t("plan_import_way_ai"))} ${this.neonHere ? way("neon", "NeonPlan 3D") : nothing}</div>
      ${this._tab === "ai" ? renderAi(this) : this._tab === "neon" ? html`<p class="fp3d-pi-lead" role="status">${this._busy ? t("plan_import_reading", { name: this._busy }) : t("plan_import_neon_lead")}</p>` : this.renderDrop()}`;
  }

  /** The drop zone with the formats. */
  private renderDrop() {
    const t = this.t;
    return html`<p class="fp3d-pi-lead">${t("plan_import_lead")}</p>
      <label
        class="fp3d-pi-drop ${this._over ? "fp3d-pi-over" : ""}"
        @dragover=${(e: DragEvent) => {
          e.preventDefault();
          this._over = true;
        }}
        @dragleave=${() => (this._over = false)}
        @drop=${(e: DragEvent) => this.dropped(e)}
      >
        <input type="file" accept=${IMPORT_ACCEPT} @change=${(e: Event) => this.picked(e)} />
        <b>${this._busy ? t("plan_import_reading", { name: this._busy }) : t("plan_import_drop")}</b>
        <span class="fp3d-btn fp3d-primary" aria-hidden="true">${t("plan_import_choose")}</span>
        <span class="fp3d-pi-small">${t("plan_import_formats")}</span>
      </label>`;
  }

  /** The preview: what was found, the notes, the size check, the options, the floors drawn, and where it goes. */
  renderResult(res: { building: Building; warnings: Warning[] }) {
    const t = this.t;
    const b = res.building;
    const s = importStats(b);
    const read = this._read;
    const extent = planExtent(b);
    const check = sizeCheck(extent);
    const suggested = read?.raw ? suggestScale(extent) : 1;
    const ai = read?.draft !== undefined;
    const marks = this.marks(this._floor);
    const offRoof = this._findings.filter((f) => f.code === "roof_window_off_roof").length;
    const left = this.keepsRoof() && this.built && (this.built.attic || b.settings.roof.windows?.length) ? [this.atticLeft(b)] : [];
    const notes = res.warnings.filter((w) => !ai || !(FOUND_ALREADY.has(w.code) || (w.code === "roof_windows_dropped" && (w.n ?? 0) <= offRoof))).map((w) => warningText(t, w)).filter((x): x is string => !!x).concat(left);
    const floor = b.floors[this._floor];
    const here = this.building?.floors.find((f) => f.id === this.floorId);
    return html`${this.review ? renderLive(this, this.review) : nothing}
      <p class="fp3d-pi-sum" role="status">
        <span>${t("plan_import_found", { kind: read ? this.kindName(read.kind) : "" })}${read && this.name === this.kindName(read.kind) ? nothing : html` · <b>${this.name}</b>`}</span>
        <span>${t("plan_import_stats", { floors: s.floors, rooms: s.rooms, doors: s.doors, windows: s.windows, furniture: s.furniture })}</span>
        ${s.walls ? html`<span>${t("plan_import_stats_walls", { n: s.walls })}</span>` : nothing}
      </p>
      ${extent
        ? html`<p class="fp3d-pi-size ${check === "ok" ? "" : "fp3d-pi-bad"}" role=${check === "ok" ? nothing : "alert"}>
            ${t("plan_import_size", { w: this.len(extent.w), d: this.len(extent.d) })}
            ${check === "ok" ? nothing : html` ${t(check === "too_big" ? "plan_import_too_big" : "plan_import_too_small")}`}
            ${suggested !== 1 && this._scale === 1 ? html` <button class="fp3d-link" @click=${() => this.setScale(suggested)}>${t("plan_import_use_scale", { k: String(suggested) })}</button>` : nothing}
          </p>`
        : nothing}
      ${notes.length ? html`<ul class="fp3d-pi-warn" aria-label=${t("plan_import_notes")}>${notes.map((n) => html`<li>${n}</li>`)}</ul>` : nothing}
      ${this.renderMissing(b)} ${this.renderSwaps(b)} ${ai ? renderFindings(this) : this.renderConverterOptions(read)}
      ${read?.neon && read.neon.plans.length > 1
        ? html`<div class="fp3d-pi-tabs" role="group" aria-label=${t("plan_import_neon_plans")}>
            ${read.neon.plans.map((p, i) => html`<button class="fp3d-chip" aria-pressed=${i === (this.readOpt.plan ?? 0) ? "true" : "false"} @click=${() => { this.readOpt = { ...this.readOpt, plan: i }; this._floor = 0; void this.reread(); }}>${p.name}</button>`)}
          </div>`
        : nothing}
      ${b.floors.length > 1
        ? html`<div class="fp3d-pi-tabs" role="group" aria-label=${t("floors")}>
            ${b.floors.map((f, i) => html`<button class="fp3d-chip" aria-pressed=${i === this._floor ? "true" : "false"} @click=${() => (this._floor = i)}>${f.name}</button>`)}
          </div>`
        : nothing}
      <div class="fp3d-pi-plan" role="img" aria-label=${t("plan_import_preview_of", { floor: floor?.name ?? "" })}>${floor ? this.preview(floor, marks) : nothing}</div>
      <div class="fp3d-pi-legend" aria-hidden="true">
        <span><i style="background:#4ade80"></i>${t("plan_import_legend_doors")}</span><span><i style="background:#60a5fa"></i>${t("plan_import_legend_windows")}</span><span><i style="background:var(--fp3d-warm, #f59e0b)"></i>${t("plan_import_legend_items")}</span>
      </div>
      <p class="fp3d-pi-tools"><button class="fp3d-link" @click=${() => void this.savePicture()}>${t("plan_import_picture")}</button></p>
      ${this._links.length ? renderLinks(this) : nothing} ${ai ? this.renderConverterOptions(read) : nothing}
      <fieldset>
        <legend>${t("plan_import_where")}</legend>
        ${this.modeRow("floor", t("plan_import_mode_floor", { n: s.floors }), t(this.building?.floors.some((f) => f.rooms.length || f.furniture.length) ? "plan_import_mode_floor_hint" : "plan_import_mode_floor_empty"))}
        ${here ? this.modeRow("here", t("plan_import_mode_here", { floor: here.name }), t(b.floors.length > 1 ? "plan_import_mode_here_hint_one" : "plan_import_mode_here_hint", { floor: floor?.name ?? "" })) : nothing}
        ${this.modeRow("home", t("plan_import_mode_home"), t("plan_import_mode_home_hint", { name: read?.neon?.plans[this.readOpt.plan ?? 0]?.name ?? homeNameOf(this.name) }))}
      </fieldset>
      <div class="fp3d-pi-foot">
        ${this.review
          ? nothing
          : ai
            ? html`<button class="fp3d-btn" @click=${() => this.again()}>${t("plan_import_paste_again")}</button>`
            : html`<label class="fp3d-btn fp3d-upload">${t("plan_import_another")}<input type="file" accept=${IMPORT_ACCEPT} @change=${(e: Event) => this.picked(e)} /></label>`}
        <button class="fp3d-btn" @click=${() => this.close()}>${t("cancel")}</button>
        <button class="fp3d-btn fp3d-primary" ?disabled=${!!this._busy} @click=${() => void this.apply()}>${t("plan_import_apply")}</button>
      </div>`;
  }

  /** Packs with a better match for things of the plan, offered before it is imported (#950). */
  private renderMissing(b: Building) {
    const items = b.floors.flatMap((f) => f.furniture as { better?: Better }[]).flatMap((m) => (m.better ? [m.better] : []));
    if (!this._read?.neon || !items.length || !this.hass) return nothing;
    const packs = [...new Map(items.map((i) => [i.pack, i.packName]))];
    const n = items.length;
    return html`<div class="fp3d-pi-packs" role="status">
      <p>${this.t(n === 1 ? "better_away_one" : "better_away", { n, packs: packs.map(([, name]) => name).join(", ") })} ${this.t("plan_import_packs_first")}</p>
      ${this._packsFailed ? html`<p role="alert">${this.t("left_failed", { packs: packs.map(([, name]) => name).join(", ") })}</p>` : nothing}
      <button class="fp3d-btn" ?disabled=${this._adding || !!this._busy} @click=${() => void this.addMissing(packs.map(([id]) => id))}>
        ${this._adding ? this.t("left_adding") : packs.length === 1 ? this.t("box_add_pack") : this.t("left_add", { n: packs.length })}
      </button>
    </div>`;
  }

  /** Adds these packs; the library that comes back finds the better matches (willUpdate). */
  private async addMissing(ids: string[]): Promise<void> {
    const hass = this.hass;
    if (!hass || this._adding) return;
    this._adding = true;
    this._packsFailed = false;
    try {
      const index = await loadPackIndex(hass);
      const want = index.packs.filter((p) => ids.includes(p.id) && p.commit);
      const done = !want.length ? [] : await addPacks(hass, want.map((p) => ({ url: p.url, commit: p.commit!, pack_id: p.id, confirmed: [] })));
      this._packsFailed = want.length < ids.length || done.some((r) => !r.ok);
      if (done.some((r) => r.ok)) this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
    } catch {
      this._packsFailed = true;
    } finally {
      this._adding = false;
    }
  }

  /** What each swapped thing was and is, by room (#951). */
  private renderSwaps(b: Building) {
    if (!this._read?.neon || !this.swaps.length) return nothing;
    const own = b.recipes ?? {};
    const labels = new Map((this.library?.() ?? []).filter((e) => !e.mirror).map((e) => [e.type, e.label]));
    const now = (type: string) => labels.get(type) ?? (own[type] ? this.t("plan_import_own_stairs") : type);
    const was = new Map(this.swaps.map((s) => [s.id, s]));
    const rows = b.floors.flatMap((f) =>
      f.furniture.flatMap((m) => {
        const s = was.get(m.id);
        const room = f.rooms.find((r) => r.points.length >= 3 && pointInPolygon([m.x, m.z], r.points))?.name ?? f.name;
        return s ? [html`<li><b>${s.from}</b> → ${now(s.type)} <span class="fp3d-pi-small">${room}</span></li>`] : [];
      }),
    );
    return html`<details class="fp3d-pi-swaps"><summary>${this.t("plan_import_swaps", { n: rows.length })}</summary><ul>${rows}</ul></details>`;
  }

  private modeRow(mode: ImportMode, label: string, hint: string) {
    return html`<label class="fp3d-pi-mode">
      <input type="radio" name="fp3d-pi-mode" .checked=${this._mode === mode} @change=${() => (this._mode = mode)} />
      <span>${label}</span><small>${hint}</small>
    </label>`;
  }

  /** The converters' options: scale, joining and straightening, turn and mirror; DXF layers; a model's up axis. */
  renderConverterOptions(read: ReadResult | null) {
    if (!read?.raw) return nothing;
    const t = this.t;
    const o = this._build;
    const raw = read.raw;
    const check = (key: "join" | "align" | "square" | "furniture" | "mirror", label: string, on: boolean, hint = "") =>
      html`<label title=${hint}><input type="checkbox" .checked=${on} @change=${(e: Event) => this.setOpt(key, (e.target as HTMLInputElement).checked)} /> ${label}</label>`;
    const roles: LayerRole[] = ["wall", "room", "door", "window", "ignore"];
    return html`<details class="fp3d-pi-options" ?open=${read.kind === "dxf" || this._scale !== 1}>
      <summary>${t("plan_import_options")}</summary>
      <div class="fp3d-pi-opts">
        <label
          >${t("plan_import_scale")}
          <select @change=${(e: Event) => this.setScale(Number((e.target as HTMLSelectElement).value))}>
            ${SCALES.map((k) => html`<option value=${k} ?selected=${k === this._scale}>${k === 1 ? t("plan_import_scale_as_read") : `× ${k}`}</option>`)}
          </select></label
        >
        ${check("join", t("plan_import_join"), o.join ?? raw.roomsAtInnerFaces ?? false, t("plan_import_join_hint"))}
        ${check("align", t("plan_import_align"), o.align ?? raw.align ?? false, t("plan_import_align_hint"))} ${check("square", t("plan_import_square"), o.square ?? true)}
        ${check("furniture", t("plan_import_furniture"), o.furniture ?? true)} ${check("mirror", t("plan_import_mirror"), o.mirror ?? false)}
        <label
          >${t("plan_import_turn")}
          <select @change=${(e: Event) => this.setOpt("turn", Number((e.target as HTMLSelectElement).value) as BuildOptions["turn"])}>
            ${[0, 90, 180, 270].map((v) => html`<option value=${v} ?selected=${(o.turn ?? 0) === v}>${v}°</option>`)}
          </select></label
        >
        ${read.kind === "mesh"
          ? html`<label
              >${t("plan_import_up")}
              <select
                @change=${(e: Event) => {
                  this.readOpt = { ...this.readOpt, mesh: { ...this.readOpt.mesh, up: (e.target as HTMLSelectElement).value as "auto" | "y" | "z" } };
                  void this.reread();
                }}
              >
                ${(["auto", "y", "z"] as const).map((v) => html`<option value=${v} ?selected=${(this.readOpt.mesh?.up ?? "auto") === v}>${v === "auto" ? `${t("plan_import_auto")} (${read.mesh?.up.toUpperCase() ?? ""})` : v.toUpperCase()}</option>`)}
              </select></label
            >`
          : nothing}
        ${read.kind === "dxf" && read.layers?.length
          ? html`<div class="fp3d-pi-layers">
              <b>${t("plan_import_layers")}</b><span></span>
              ${read.layers.map(
                (l) => html`<span>${l.name} <span class="fp3d-pi-small">(${l.count})</span></span>
                  <select
                    aria-label=${l.name}
                    @change=${(e: Event) => {
                      this.readOpt = { ...this.readOpt, roles: { ...this.readOpt.roles, [l.name]: (e.target as HTMLSelectElement).value as LayerRole } };
                      void this.reread();
                    }}
                  >
                    ${roles.map((r) => html`<option value=${r} ?selected=${l.role === r}>${t(`plan_import_role_${r}`)}</option>`)}
                  </select>`,
              )}
            </div>`
          : nothing}
      </div>
    </details>`;
  }

  /** The windows in the roof slope over a floor's rooms; none when the home keeps its own roof. */
  private roofWindowsOver(f: Floor) {
    const b = this._result?.building;
    const windows = b?.settings.roof.windows ?? [];
    if (!b || !windows.length || this.keepsRoof()) return [];
    const faces = new Map(roofFaces(b).map((x) => [x.key, x]));
    return windows.flatMap((w) => {
      const over = roofWindowRoom(b, faces.get(w.face), w);
      return over?.floor.id === f.id ? [over.corners] : [];
    });
  }

  /** One floor drawn small: rooms with their names and areas, free walls, doors and windows on their edges, furniture. */
  preview(f: Floor, marks: { n: number; at: Vec2; level: string }[] = []) {
    const pts: Vec2[] = [...marks.map((m) => m.at), ...f.outdoor.flatMap((a) => a.points), ...f.rooms.flatMap((r) => r.points), ...(f.walls ?? []).flatMap((w) => [w.a, w.b]), ...f.furniture.map((m) => [m.x, m.z] as Vec2)];
    if (!pts.length) return nothing;
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, z] of pts) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
    const pad = Math.max(0.6, (x1 - x0) * 0.04);
    [x0, z0, x1, z1] = [x0 - pad, z0 - pad, x1 + pad, z1 + pad];
    const fs = Math.max(0.12, Math.min(0.5, Math.max(x1 - x0, z1 - z0) / 45));
    const clear = things(f, marks, fs * 0.85);
    return html`<svg viewBox="${x0} ${z0} ${x1 - x0} ${z1 - z0}" preserveAspectRatio="xMidYMid meet">
      ${f.outdoor.map((a) => svg`<polygon class="fp3d-pi-out" points=${a.points.map((p) => p.join(",")).join(" ")}></polygon>`)}
      ${f.rooms.map((r) => svg`<polygon class="fp3d-pi-room" points=${r.points.map((p) => p.join(",")).join(" ")}></polygon>`)}
      ${(f.walls ?? []).map((w) => svg`<line class="fp3d-pi-wall" x1=${w.a[0]} y1=${w.a[1]} x2=${w.b[0]} y2=${w.b[1]} stroke-width=${w.thickness ?? 0.12}></line>`)}
      ${f.furniture.map((m) => svg`<rect class="fp3d-pi-furn" x=${-m.w / 2} y=${-m.d / 2} width=${m.w} height=${m.d} transform="translate(${m.x} ${m.z}) rotate(${m.rotation})"></rect>`)}
      ${f.openings.map((o) => {
        const ends = openingEnds(f, o);
        if (!ends) return nothing;
        const [a, b] = ends;
        return svg`<line class=${o.type === "window" ? "fp3d-pi-win" : "fp3d-pi-door"} x1=${a[0]} y1=${a[1]} x2=${b[0]} y2=${b[1]}></line>`;
      })}
      ${this.roofWindowsOver(f).map((c) => svg`<polygon class="fp3d-pi-roofwin" points=${c.map((p) => `${p[0]},${p[2]}`).join(" ")}></polygon>`)}
      ${f.rooms.map((r) => {
        const c = labelSpot(r, clear, r.name.length * fs * 0.55, fs * 2.2);
        return svg`<text x=${c[0]} y=${c[1] - fs * 0.45} font-size=${fs}>${r.name}</text><text x=${c[0]} y=${c[1] + fs * 0.75} font-size=${fs * 0.8} opacity="0.7">${this.area(polygonArea(r.points))}</text>`;
      })}
      ${marks.map((m) => {
        const on = this._mark === m.n - 1;
        const r = fs * (on ? 1.25 : 0.85);
        return svg`<g class="fp3d-pi-mark fp3d-pi-mark-${m.level} ${on ? "fp3d-pi-on" : ""}"><circle cx=${m.at[0]} cy=${m.at[1]} r=${r}></circle><text x=${m.at[0]} y=${m.at[1]} font-size=${r * 1.1}>${m.n}</text></g>`;
      })}
    </svg>`;
  }
}

defineElement("h3d-plan-import", PlanImport);
