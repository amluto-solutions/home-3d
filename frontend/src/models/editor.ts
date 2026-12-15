// The item editor's model section (#633), in the models bundle (home-3d-models.js) so the item editor's own bundle does
// not carry it: reading a stored model file for its size and named parts, importing a new one (checked here, then
// uploaded to Home Assistant, which checks it again), and the section itself: the file, how it stands, its true size,
// and its live parts. lit's `html` comes from the item editor (no copy of lit here).

import type { ModelSpec, PackItem } from "../packs.ts";
import type { PartBind } from "../live-parts.ts";
import { MODEL_UNITS } from "../model-fit.ts";
import { addLink, changeLink, LINK_KINDS, modelItem, modelLinks, removeLink, setModel, setModelColours, useFileSize, type LinkKind, type ModelFacts } from "../items/model-item.ts";
import { fetchModelFile, ModelFileError, uploadModel } from "../model-files.ts";
import { inspectModel } from "./picture.ts";
import { DETAILS, FIRST_DETAIL, MAX_SOURCE_BYTES, type Detail } from "./convert/details.ts";
import { runImport } from "./convert/client.ts";

/** What the item editor hands the section: lit, its texts, how an edit is made, and Home Assistant's signed-in fetch. */
export interface ModelEditorHost {
  html: (strings: TemplateStringsArray, ...values: unknown[]) => unknown;
  nothing: unknown;
  t: (key: string, vars?: Record<string, string | number>) => string;
  edit: (next: PackItem) => void;
  keep: boolean;
  setKeep: (on: boolean) => void;
  fetch: (path: string, init?: RequestInit) => Promise<Response>;
  /** Runs a job that takes a while (the section's buttons wait for it) and takes over what it made. */
  work: (job: (item: PackItem, data: ArrayBuffer | undefined) => Promise<Partial<Made> & { item: PackItem }>) => void;
  busy: boolean;
}

/** What an import or a new detail gives the item editor. */
export interface Made {
  item: PackItem;
  state: ModelState;
  data: ArrayBuffer;
}

/** The open item's model file as read here: its box, triangles and named parts; or why it is not used. */
export interface ModelState {
  file: string;
  facts?: ModelFacts & { triangles: number; heavy: boolean; names: string[] };
  error?: string;
  /** The file as it was picked (#651), until the item is closed: another detail is made from it. */
  source?: { data: ArrayBuffer; name: string; detail: Detail; triangles: number };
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
export async function readModelState(host: ModelEditorHost, item: PackItem, data?: ArrayBuffer): Promise<{ state: ModelState; data?: ArrayBuffer }> {
  const { file, light } = item.model!;
  if (light && !madeFor.has(light.file)) madeFor.set(light.file, liveNames(item));
  try {
    const bytes = data ?? (await fetchModelFile({ fetchWithAuth: host.fetch }, file));
    return { state: { file, facts: await facts(bytes) }, data: bytes };
  } catch (err) {
    const code = (err as ModelFileError)?.code;
    return { state: { file, error: code === "not_found" ? host.t("ie_model_missing") : why(host, code ?? String((err as Error)?.message ?? err)) } };
  }
}

/** The names the item's live parts use: the light version keeps them apart. */
const liveNames = (item: PackItem): string[] => [...new Set(modelLinks(item).map((p) => p.node!))];

/** The live parts each light version was made for (as stored when its item was opened, or as made here). */
const madeFor = new Map<string, readonly string[]>();

/** The import's codes whose words differ from a stored file's (the limits are the import's). */
const IMPORT_CODES: Record<string, string> = { too_large: "too_big", too_many_triangles: "source_triangles", compressed: "basis" };

/** Both versions of a picked file made (worker) and uploaded; a browser that cannot keeps a plain file as it is. */
async function store(host: ModelEditorHost, data: ArrayBuffer, detail: Detail, keep: string[]): Promise<{ file: string; triangles: number; light?: ModelSpec["light"]; before: number; data: ArrayBuffer }> {
  const hass = { fetchWithAuth: host.fetch };
  let made: Awaited<ReturnType<typeof runImport>>;
  try {
    made = await runImport({ data, detail, keep });
  } catch (err) {
    const code = (err as ModelFileError)?.code ?? "";
    if (code !== "unavailable") throw new ModelFileError(IMPORT_CODES[code] ?? code, String((err as Error)?.message ?? err));
    // no worker or no WebAssembly: a plain file within the limits still comes in, without a light version
    const known = await facts(data);
    const stored = await uploadModel(hass, new Blob([data]));
    return { file: stored.file, triangles: stored.triangles, before: known.triangles, data };
  }
  const normal = made.normal!;
  const stored = await uploadModel(hass, new Blob([normal]));
  const light = await uploadModel(hass, new Blob([made.light]));
  madeFor.set(light.file, keep);
  return { file: stored.file, triangles: stored.triangles, light: { file: light.file, triangles: light.triangles }, before: made.before!, data: normal };
}

/** An error with the reason in words. */
const inWords = (host: ModelEditorHost, err: unknown): Error => {
  const code = (err as ModelFileError)?.code;
  return new Error(code ? why(host, code) : String((err as Error)?.message ?? err));
};

/**
 * A model file becomes a new item: made into its normal and its light version (#651, convert.ts), uploaded, sized from
 * it. Throws an Error with the reason in words.
 */
export async function importModelFile(host: ModelEditorHost, file: File, taken: string[]): Promise<Made> {
  try {
    if (file.size > MAX_SOURCE_BYTES) throw new ModelFileError("source_too_large", file.name);
    const source = await file.arrayBuffer();
    const stored = await store(host, source, FIRST_DETAIL, []);
    const known = await facts(stored.data);
    return {
      item: modelItem(file.name, stored, known, taken),
      state: { file: stored.file, facts: known, source: stored.light ? { data: source, name: file.name, detail: FIRST_DETAIL, triangles: stored.before } : undefined },
      data: stored.data,
    };
  } catch (err) {
    throw inWords(host, err);
  }
}

/** The item with its model made again from the picked file with another detail. */
async function withDetail(host: ModelEditorHost, item: PackItem, source: NonNullable<ModelState["source"]>, detail: Detail): Promise<Made> {
  try {
    const stored = await store(host, source.data, detail, liveNames(item));
    const { light: _old, ...spec } = item.model!;
    return {
      item: { ...item, model: { ...spec, file: stored.file, triangles: stored.triangles, ...(stored.light ? { light: stored.light } : {}) } },
      state: { file: stored.file, facts: await facts(stored.data), source: { ...source, detail } },
      data: stored.data,
    };
  } catch (err) {
    throw inWords(host, err);
  }
}

/** The item with a new light version of its stored model (one imported before there were any, or with new live parts). */
async function withLight(host: ModelEditorHost, item: PackItem, data?: ArrayBuffer): Promise<PackItem> {
  try {
    const hass = { fetchWithAuth: host.fetch };
    const keep = liveNames(item);
    const made = await runImport({ data: data ?? (await fetchModelFile(hass, item.model!.file)), detail: null, keep });
    const light = await uploadModel(hass, new Blob([made.light]));
    madeFor.set(light.file, keep);
    return { ...item, model: { ...item.model!, light: { file: light.file, triangles: light.triangles } } };
  } catch (err) {
    throw inWords(host, err);
  }
}

/**
 * The item to save: its light version is made again when a live part has been added since that it does not keep apart (a
 * door would stand still at the Tablet quality). When that fails the old one stays.
 */
export async function freshLight(host: ModelEditorHost, item: PackItem, data?: ArrayBuffer): Promise<PackItem> {
  const light = item.model?.light;
  const had = light && madeFor.get(light.file);
  if (!had || liveNames(item).every((n) => had.includes(n))) return item;
  return withLight(host, item, data).catch(() => item);
}

/** What the model weighs: its triangles before and after, the detail (while the picked file is at hand), its light version. */
function detailSection(host: ModelEditorHost, draft: PackItem, m: ModelState | null): unknown {
  const { html, nothing } = host;
  const spec = draft.model!;
  const n = (v: number) => v.toLocaleString();
  const src = m?.source;
  return html`${src
      ? html`<div class="ie-flags">
          <label class="fp3d-field"
            >${host.t("ie_model_detail")}
            <select ?disabled=${host.busy} @change=${(e: Event) => host.work((item) => withDetail(host, item, src, (e.target as HTMLSelectElement).value as Detail))}>
              ${DETAILS.map((d) => html`<option value=${d} ?selected=${src.detail === d}>${host.t(`ie_model_detail_${d}`)}</option>`)}
            </select>
          </label>
        </div>
        ${m.facts ? html`<p class="ie-sub ie-reduced">${host.t("ie_model_reduced", { from: n(src.triangles), to: n(m.facts.triangles) })}</p>` : nothing}`
      : nothing}
    ${spec.light
      ? html`<p class="ie-sub ie-light">${host.t("ie_model_light_tris", { n: n(spec.light.triangles ?? 0) })}</p>`
      : m?.facts
        ? html`<div class="ie-flags">
            <button class="fp3d-btn ie-make-light" ?disabled=${host.busy} @click=${() => host.work(async (item, data) => ({ item: await withLight(host, item, data) }))}>${host.t("ie_model_make_light")}</button>
          </div>`
        : nothing}`;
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
    ${facts?.heavy && !spec.light ? html`<p class="ie-msg bad ie-heavy" role="status">${host.t("ie_model_heavy", { n: facts.triangles.toLocaleString() })}</p>` : nothing}
    ${detailSection(host, draft, m)}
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
      <label class="fp3d-field" title=${host.t("ie_model_colors_hint")}
        >${host.t("ie_model_colors")}
        <select class="ie-colors" @change=${(e: Event) => host.edit(setModelColours(draft, value(e) === "file"))}>
          <option value="file" ?selected=${spec.colors === "file"}>${host.t("ie_model_colors_file")}</option>
          <option value="style" ?selected=${spec.colors !== "file"}>${host.t("ie_model_colors_style")}</option>
        </select>
      </label>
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

