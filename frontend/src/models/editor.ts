// The item editor's model section (#633), in the models bundle (home-3d-models.js) so the item editor's own bundle does
// not carry it: reading a stored model file for its size and named parts, importing a new one (checked here, then
// uploaded to Home Assistant, which checks it again), and the section itself: the file, how it stands, its true size,
// and its live parts. lit's `html` comes from the item editor (no copy of lit here).

import type { PackItem } from "../packs.ts";
import type { PartBind } from "../live-parts.ts";
import { MODEL_UNITS } from "../model-fit.ts";
import { addLink, changeLink, LINK_KINDS, modelItem, modelLinks, removeLink, setModel, useFileSize, type LinkKind, type ModelFacts } from "../items/model-item.ts";
import { fetchModelFile, ModelFileError, uploadModel } from "../model-files.ts";
import { inspectModel } from "./picture.ts";

/** What the item editor hands the section: lit, its texts, how an edit is made, and Home Assistant's signed-in fetch. */
export interface ModelEditorHost {
  html: (strings: TemplateStringsArray, ...values: unknown[]) => unknown;
  nothing: unknown;
  t: (key: string, vars?: Record<string, string | number>) => string;
  edit: (next: PackItem) => void;
  keep: boolean;
  setKeep: (on: boolean) => void;
  fetch: (path: string, init?: RequestInit) => Promise<Response>;
}

/** The open item's model file as read here: its box, triangles and named parts; or why it is not used. */
export interface ModelState {
  file: string;
  facts?: ModelFacts & { triangles: number; heavy: boolean; names: string[] };
  error?: string;
}

/** A refusal's reason in words (its code when there are none). */
function why(host: ModelEditorHost, code: string): string {
  const key = `ie_model_err_${code}`;
  const text = host.t(key);
  return text === key ? code : text;
}

async function facts(data: ArrayBuffer): Promise<NonNullable<ModelState["facts"]>> {
  const read = await inspectModel(data);
  if (!read.ok) throw new ModelFileError(read.code, read.detail);
  return { box: read.box, boxes: read.boxes, triangles: read.triangles, heavy: read.heavy, names: [...new Set([...read.names.nodes, ...read.names.meshes, ...read.names.materials])] };
}

/** Reads a stored model file (or the bytes at hand) for the section. */
export async function readModelState(host: ModelEditorHost, file: string, data?: ArrayBuffer): Promise<{ state: ModelState; data?: ArrayBuffer }> {
  try {
    const bytes = data ?? (await fetchModelFile({ fetchWithAuth: host.fetch }, file));
    return { state: { file, facts: await facts(bytes) }, data: bytes };
  } catch (err) {
    const code = (err as ModelFileError)?.code;
    return { state: { file, error: code === "not_found" ? host.t("ie_model_missing") : why(host, code ?? String((err as Error)?.message ?? err)) } };
  }
}

/** A model file becomes a new item: checked, uploaded, sized from it. Throws an Error with the reason in words. */
export async function importModelFile(host: ModelEditorHost, file: File, taken: string[]): Promise<{ item: PackItem; state: ModelState; data: ArrayBuffer }> {
  try {
    if (file.size > 10 * 1024 * 1024) throw new ModelFileError("too_large", file.name);
    const data = await file.arrayBuffer();
    const known = await facts(data);
    const stored = await uploadModel({ fetchWithAuth: host.fetch }, file);
    return { item: modelItem(file.name, stored, known, taken), state: { file: stored.file, facts: known }, data };
  } catch (err) {
    const code = (err as ModelFileError)?.code;
    throw new Error(code ? why(host, code) : String((err as Error)?.message ?? err));
  }
}

/** A model item's own section (#633): its file, how it stands, its true size, and its live parts. */
export function modelSection(host: ModelEditorHost, draft: PackItem, m: ModelState | null): unknown {
const { html, nothing } = host;
  const spec = draft.model!;
  const facts = m?.facts;
  const value = (e: Event) => (e.target as HTMLInputElement).value;
  const checked = (e: Event) => (e.target as HTMLInputElement).checked;
  const box = spec.box;
  const unit = spec.units ?? "m";
  const fmt = (v: number) => String(Math.round(v * 1000) / 1000);
  return html`<h3>${host.t("ie_model_title")}</h3>
    <p class="ie-sub">${host.t("ie_model_file", { name: spec.name ?? spec.file })}${facts ? html` · ${host.t("ie_model_tris", { n: facts.triangles.toLocaleString() })}` : nothing}</p>
    ${m?.error ? html`<p class="ie-msg bad" role="status">${m.error}</p>` : nothing}
    ${facts?.heavy ? html`<p class="ie-msg bad ie-heavy" role="status">${host.t("ie_model_heavy", { n: facts.triangles.toLocaleString() })}</p>` : nothing}
    ${box ? html`<p class="ie-sub ie-box">${host.t("ie_model_box", { w: fmt(box[0]), d: fmt(box[1]), h: fmt(box[2]), unit })}</p>` : nothing}
    <div class="ie-flags">
      <label class="fp3d-field"
        >${host.t("ie_model_units")}
        <select ?disabled=${!facts} @change=${(e: Event) => facts && host.edit(setModel(draft, { units: value(e) as typeof unit }, facts))}>
          ${MODEL_UNITS.map((u) => html`<option value=${u} ?selected=${unit === u}>${u}</option>`)}
        </select>
      </label>
      <button class="fp3d-btn" ?disabled=${!facts} @click=${() => facts && host.edit(useFileSize(draft, facts))}>${host.t("ie_model_use_size")}</button>
      <label class="fp3d-check"><input type="checkbox" .checked=${host.keep} @change=${(e: Event) => host.setKeep(checked(e))} /> ${host.t("ie_model_keep")}</label>
    </div>
    <div class="ie-flags">
      <label class="fp3d-field"
        >${host.t("ie_model_up")}
        <select ?disabled=${!facts} @change=${(e: Event) => facts && host.edit(setModel(draft, { up: value(e) as "y" | "z" }, facts))}>
          <option value="y" ?selected=${spec.up !== "z"}>${host.t("ie_model_up_y")}</option>
          <option value="z" ?selected=${spec.up === "z"}>${host.t("ie_model_up_z")}</option>
        </select>
      </label>
      <button class="fp3d-btn" ?disabled=${!facts} @click=${() => facts && host.edit(setModel(draft, { turn: (((spec.turn ?? 0) + 90) % 360) as 0 | 90 | 180 | 270 }, facts))}>
        ${host.t("ie_model_turn")}${spec.turn ? ` (${spec.turn}°)` : ""}
      </button>
      <label class="fp3d-check"
        ><input type="checkbox" ?disabled=${!facts} .checked=${spec.origin !== "file"} @change=${(e: Event) => facts && host.edit(setModel(draft, { origin: checked(e) ? undefined : "file" }, facts))} />
        ${host.t("ie_model_origin")}</label
      >
    </div>
    ${linksSection(host, draft, facts)}`;
}

/** The model's live parts (#633): a named node, mesh or material that opens, slides, turns or glows. */
function linksSection(host: ModelEditorHost, draft: PackItem, facts: ModelState["facts"]): unknown {
const { html, nothing } = host;
  const links = modelLinks(draft);
  const names = facts?.names ?? [];
  const value = (e: Event) => (e.target as HTMLSelectElement).value;
  const change = (i: number, patch: { node?: string; kind?: LinkKind; bind?: Partial<PartBind> }) => facts && host.edit(changeLink(draft, i, patch, facts));
  return html`<h3>${host.t("ie_model_links")}</h3>
    <p class="ie-sub">${host.t("ie_model_links_hint")}</p>
    ${facts && !names.length ? html`<p class="ie-sub">${host.t("ie_model_none")}</p>` : nothing}
    ${links.map((p, i) => {
      const b = p.bind!;
      const kind = b.kind as LinkKind;
      const num = (label: string, v: number, min: number, max: number, step: number, put: (n: number) => Partial<PartBind>) =>
        html`<label class="ie-num"
          >${host.t(label)}<input
            type="number"
            min=${min}
            max=${max}
            step=${step}
            .value=${String(v)}
            @change=${(e: Event) => {
              const n = Number((e.target as HTMLInputElement).value);
              if (Number.isFinite(n)) change(i, { bind: put(Math.min(max, Math.max(min, n))) });
            }}
        /></label>`;
      return html`<fieldset class="ie-part ie-link">
        <legend>${p.node}</legend>
        <div class="ie-part-top">
          <label class="fp3d-field"
            >${host.t("ie_model_link_node")}
            <select @change=${(e: Event) => change(i, { node: value(e) })}>
              ${(names.includes(p.node!) ? names : [p.node!, ...names]).map((n) => html`<option value=${n} ?selected=${n === p.node}>${n}</option>`)}
            </select>
          </label>
          <label class="fp3d-field"
            >${host.t("ie_model_link_kind")}
            <select @change=${(e: Event) => change(i, { kind: value(e) as LinkKind })}>
              ${LINK_KINDS.map((k) => html`<option value=${k} ?selected=${kind === k}>${host.t(`ie_model_kind_${k}`)}</option>`)}
            </select>
          </label>
          <button class="fp3d-btn fp3d-danger" @click=${() => host.edit(removeLink(draft, i))}>${host.t("ie_model_link_remove")}</button>
        </div>
        <div class="ie-flags">
          ${kind === "open"
            ? html`<label class="fp3d-field"
                  >${host.t("ie_model_hinge")}
                  <select @change=${(e: Event) => change(i, { bind: { hinge: value(e) as PartBind["hinge"] } })}>
                    ${(["left", "right", "top", "bottom", "back"] as const).map((h) => html`<option value=${h} ?selected=${(b.hinge ?? "left") === h}>${host.t(`ie_model_hinge_${h}`)}</option>`)}
                  </select>
                </label>
                ${num("ie_model_amount_deg", b.amount ?? 95, 5, 180, 5, (n) => ({ amount: n }))}`
            : kind === "slide"
              ? html`<label class="fp3d-field"
                    >${host.t("ie_model_to")}
                    <select @change=${(e: Event) => change(i, { bind: { to: (value(e) || undefined) as PartBind["to"] } })}>
                      <option value="" ?selected=${!b.to}>${host.t("ie_model_to_front")}</option>
                      <option value="left" ?selected=${b.to === "left"}>${host.t("ie_model_to_left")}</option>
                      <option value="right" ?selected=${b.to === "right"}>${host.t("ie_model_to_right")}</option>
                    </select>
                  </label>
                  ${num("ie_model_amount_share", Math.round((b.amount ?? 0.45) * 100), 5, 100, 5, (n) => ({ amount: n / 100 }))}`
              : kind === "spin"
                ? html`<label class="fp3d-field"
                      >${host.t("ie_model_axis")}
                      <select @change=${(e: Event) => change(i, { bind: { axis: value(e) as PartBind["axis"] } })}>
                        ${(["y", "x", "z"] as const).map((a) => html`<option value=${a} ?selected=${(b.axis ?? "y") === a}>${a}</option>`)}
                      </select>
                    </label>
                    ${num("ie_model_amount_turns", b.amount ?? 60, 1, 600, 1, (n) => ({ amount: n }))}`
                : nothing}
        </div>
      </fieldset>`;
    })}
    ${names.length && links.length < 24
      ? html`<div class="ie-add">
          <button class="fp3d-btn" ?disabled=${!facts} @click=${() => facts && host.edit(addLink(draft, names[0], "open", facts))}>+ ${host.t("ie_model_link_add")}</button>
        </div>`
      : nothing}`;
}

