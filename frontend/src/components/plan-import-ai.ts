// The AI parts of the import dialog (plan-import.ts): the three steps with a chat (#694), what the checks found (#695),
// the AI agent's connection (#696) and the device links to tick (#697). Text from a draft is only ever shown as text.

import { html, nothing } from "lit";
import type { AgentDraft } from "../agent-api.ts";
import { AI_PROMPT } from "../import/ai-prompt.ts";
import { tickedCount, type LinkChoice } from "../import/links.ts";
import type { Finding, Level } from "../import/plan-check.ts";
import type { PlanImport } from "./plan-import.ts";

/** Findings shown of a group before "Show all". */
const FIRST = 6;

export const AI_STYLE = `
fp3d-plan-import .fp3d-pi-ways { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; margin-bottom: 14px; border-radius: 12px; background: color-mix(in srgb, var(--fp3d-text, #e2e8f0) 8%, transparent); }
fp3d-plan-import .fp3d-pi-way { min-height: 40px; padding: 6px 10px; border: 0; border-radius: 9px; background: none; color: var(--fp3d-text, #e2e8f0); font: inherit; font-size: 14px; cursor: pointer; }
fp3d-plan-import .fp3d-pi-way[aria-pressed="true"] { background: var(--fp3d-panel-solid, var(--fp3d-panel, #0f172a)); font-weight: 600; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35); }
fp3d-plan-import .fp3d-pi-steps { list-style: none; margin: 0 0 14px; padding: 0; counter-reset: pi; display: grid; gap: 18px; }
fp3d-plan-import .fp3d-pi-steps > li { counter-increment: pi; position: relative; padding-left: 42px; }
fp3d-plan-import .fp3d-pi-steps > li::before { content: counter(pi); position: absolute; left: 0; top: 0; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: 14px; color: var(--fp3d-text, #e2e8f0); border: 2px solid var(--fp3d-accent, #22d3ee); box-sizing: border-box; }
fp3d-plan-import .fp3d-pi-steps h4 { margin: 0 0 4px; font-size: 15px; line-height: 28px; }
fp3d-plan-import .fp3d-pi-steps p { margin: 0 0 8px; font-size: 13.5px; line-height: 1.45; }
fp3d-plan-import .fp3d-pi-steps textarea { display: block; width: 100%; box-sizing: border-box; min-height: 84px; margin: 0 0 8px; padding: 8px 10px; border-radius: 10px; resize: vertical; border: 1px solid color-mix(in srgb, var(--fp3d-text, #e2e8f0) 45%, transparent); background: transparent; color: var(--fp3d-text, #e2e8f0); font: 13px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace; }
fp3d-plan-import .fp3d-pi-steps textarea::placeholder { color: var(--fp3d-muted, #94a3b8); opacity: 1; }
fp3d-plan-import .fp3d-pi-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
fp3d-plan-import .fp3d-pi-fold { margin: 0 0 8px; font-size: 13.5px; }
fp3d-plan-import .fp3d-pi-fold > summary { cursor: pointer; padding: 4px 0; }
fp3d-plan-import .fp3d-pi-fold ul, fp3d-plan-import .fp3d-pi-fold ol { margin: 4px 0 8px; padding-left: 22px; line-height: 1.5; }
fp3d-plan-import .fp3d-pi-private { color: var(--fp3d-muted, #94a3b8); }
fp3d-plan-import .fp3d-pi-agent { border-top: 1px solid var(--fp3d-line, rgba(148, 163, 184, 0.25)); padding-top: 8px; margin-bottom: 0; }
fp3d-plan-import .fp3d-pi-agent code { display: inline-block; padding: 4px 8px; border-radius: 8px; background: color-mix(in srgb, var(--fp3d-text, #e2e8f0) 10%, transparent); overflow-wrap: anywhere; font-size: 12.5px; }
fp3d-plan-import .fp3d-pi-agent p { margin: 4px 0 8px; line-height: 1.45; }
fp3d-plan-import .fp3d-pi-live { margin: 0 0 8px; padding: 8px 10px; border-radius: 10px; font-size: 13px; background: color-mix(in srgb, var(--fp3d-accent, #22d3ee) 12%, transparent); }
fp3d-plan-import .fp3d-pi-check { margin: 0 0 12px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--fp3d-line, rgba(148, 163, 184, 0.25)); }
fp3d-plan-import .fp3d-pi-check h4 { margin: 8px 0 4px; font-size: 14px; }
fp3d-plan-import .fp3d-pi-check h4:first-child { margin-top: 0; }
fp3d-plan-import .fp3d-pi-check ul { list-style: none; margin: 0; padding: 0; }
fp3d-plan-import .fp3d-pi-finding { display: grid; grid-template-columns: 26px 1fr; gap: 8px; align-items: baseline; width: 100%; padding: 6px; border: 0; border-radius: 8px; background: none; color: var(--fp3d-text, #e2e8f0); font: inherit; font-size: 13px; line-height: 1.4; text-align: start; cursor: pointer; }
fp3d-plan-import .fp3d-pi-finding:hover, fp3d-plan-import .fp3d-pi-finding[aria-pressed="true"] { background: color-mix(in srgb, var(--fp3d-text, #e2e8f0) 10%, transparent); }
fp3d-plan-import .fp3d-pi-num { box-sizing: border-box; min-width: 22px; height: 22px; padding: 0 4px; border-radius: 11px; display: inline-grid; place-items: center; font-size: 12px; font-weight: 700; }
fp3d-plan-import .fp3d-pi-num-error { background: #b91c1c; color: #ffffff; }
fp3d-plan-import .fp3d-pi-num-warning { background: #ffd166; color: #1b1400; }
fp3d-plan-import .fp3d-pi-num-hint { background: #475569; color: #ffffff; }
fp3d-plan-import .fp3d-pi-mark circle { stroke: #ffffff; stroke-width: 1.5; vector-effect: non-scaling-stroke; fill: #475569; }
fp3d-plan-import .fp3d-pi-mark-error circle { fill: #b91c1c; }
fp3d-plan-import .fp3d-pi-mark-warning circle { fill: #ffd166; stroke: #1b1400; }
fp3d-plan-import .fp3d-pi-mark.fp3d-pi-on circle { stroke: var(--fp3d-accent, #22d3ee); stroke-width: 4; }
fp3d-plan-import .fp3d-pi-plan .fp3d-pi-mark text { fill: #ffffff; font-weight: 700; dominant-baseline: central; }
fp3d-plan-import .fp3d-pi-plan .fp3d-pi-mark-warning text { fill: #1b1400; }
fp3d-plan-import .fp3d-pi-tell { margin: 10px 0 0; padding-top: 10px; border-top: 1px solid var(--fp3d-line, rgba(148, 163, 184, 0.25)); }
fp3d-plan-import .fp3d-pi-tell > span { flex: 1 1 200px; }
fp3d-plan-import .fp3d-pi-tools { margin: 0 0 12px; }
fp3d-plan-import .fp3d-pi-links { margin: 0 0 12px; }
fp3d-plan-import .fp3d-pi-links .fp3d-pi-linklist { display: grid; gap: 2px; margin: 6px 0 0; padding: 0; list-style: none; }
fp3d-plan-import .fp3d-pi-link { display: grid; grid-template-columns: 22px 1fr; gap: 2px 8px; align-items: start; padding: 6px; border-radius: 8px; font-size: 13px; line-height: 1.4; cursor: pointer; }
fp3d-plan-import .fp3d-pi-link input { margin: 2px 0 0; width: 16px; height: 16px; }
fp3d-plan-import .fp3d-pi-link small { grid-column: 2; color: var(--fp3d-muted, #94a3b8); overflow-wrap: anywhere; }
fp3d-plan-import .fp3d-pi-link.fp3d-pi-nolink { cursor: default; }
@media (max-width: 600px) {
  fp3d-plan-import .fp3d-pi-steps > li { padding-left: 0; }
  fp3d-plan-import .fp3d-pi-steps h4 { padding-left: 38px; }
}
`;

/** The way with a chat: copy the prompt, paste the answer, check; and the AI agent below. */
export function renderAi(el: PlanImport) {
  const t = el.t;
  const waiting = el.agent?.draft;
  return html`${waiting
      ? html`<p class="fp3d-pi-live fp3d-pi-row">
          <span>${t(waiting.submitted ? "agent_line" : "agent_line_working")}</span>
          <button class="fp3d-btn" @click=${() => el.dispatchEvent(new CustomEvent("plan-import-review", { bubbles: true, composed: true }))}>${t("agent_review")}</button>
        </p>`
      : nothing}
    <ol class="fp3d-pi-steps">
      <li>
        <h4>${t("plan_import_step_prompt")}</h4>
        <p>${t("plan_import_step_prompt_text")}</p>
        <div class="fp3d-pi-row">
          <button class="fp3d-btn fp3d-primary" @click=${() => void el.copyPrompt()}>${t("plan_import_ai")}</button>
          <span role="status">${el._copied === "prompt" ? t("plan_import_copied") : el._copied === "failed" ? t("plan_import_copy_failed") : nothing}</span>
        </div>
        ${el._copied === "failed" ? html`<textarea readonly aria-label=${t("plan_import_ai")} .value=${AI_PROMPT} @focus=${(e: Event) => (e.target as HTMLTextAreaElement).select()}></textarea>` : nothing}
        <details class="fp3d-pi-fold">
          <summary>${t("plan_import_photos")}</summary>
          <ul>
            <li>${t("plan_import_photos_plan")}</li>
            <li>${t("plan_import_photos_rooms")}</li>
            <li>${t("plan_import_photos_walls")}</li>
            <li>${t("plan_import_photos_outside")}</li>
          </ul>
        </details>
        <p class="fp3d-pi-private">${t("plan_import_private")}</p>
      </li>
      <li>
        <h4 id="fp3d-pi-paste">${t("plan_import_step_paste")}</h4>
        <textarea
          aria-labelledby="fp3d-pi-paste"
          placeholder=${t("plan_import_paste_hint")}
          spellcheck="false"
          .value=${el.pasted}
          @input=${(e: Event) => (el.pasted = (e.target as HTMLTextAreaElement).value)}
        ></textarea>
      </li>
      <li>
        <h4>${t("plan_import_step_check")}</h4>
        <p>${t("plan_import_step_check_text")}</p>
        <button class="fp3d-btn fp3d-primary" ?disabled=${!!el._busy} @click=${() => void el.paste(el.pasted)}>${t("plan_import_check")}</button>
      </li>
    </ol>
    ${el.agent ? renderAgent(el) : nothing}`;
}

/** How an AI agent connects, or where to switch that on. */
function renderAgent(el: PlanImport) {
  const t = el.t;
  const a = el.agent!;
  const address = `${location.origin}${a.url_path}`;
  return html`<details class="fp3d-pi-fold fp3d-pi-agent">
    <summary>${t("plan_import_agent")}</summary>
    <p>${t("plan_import_agent_text")}</p>
    ${a.enabled
      ? html`<ol>
            <li>${t("plan_import_agent_address")}<br /><code>${address}</code> <button class="fp3d-link" @click=${() => void el.copy("address", address)}>${el._copied === "address" ? t("plan_import_copied_short") : t("plan_import_copy")}</button></li>
            <li>${t("plan_import_agent_token")}</li>
            <li>${t("plan_import_agent_ask")}</li>
          </ol>
          <p class="fp3d-pi-private">${t(a.devices ? "plan_import_agent_devices_on" : "plan_import_agent_devices_off")}</p>`
      : html`<p>${t("plan_import_agent_off")}</p>`}
  </details>`;
}

/** Above an agent's draft: whether it is done or still changes. */
export function renderLive(el: PlanImport, d: AgentDraft) {
  return html`<p class="fp3d-pi-live" role="status">${el.t(d.submitted ? "plan_import_live_ready" : "plan_import_live_working")}</p>`;
}

/** A finding in the reader's language: its code's text with the names and measurements. */
export function findingText(el: Pick<PlanImport, "t" | "len" | "area">, f: Finding): string {
  const v = f.vars;
  const len = (m?: number) => (m === undefined ? "" : el.len(m));
  // one code, two texts: a floor or a room of an odd size; a door or a window
  const key = f.code === "size_odd" ? (f.room === undefined ? "size_odd" : "size_odd_room") : f.code === "opening_off_wall" || f.code === "opening_too_wide" ? `${f.code}_${v.kind ?? "door"}` : f.code;
  const said = el.t(`plan_check_${key}`, { name: v.name ?? "", other: v.other ?? "", m: len(v.m), m2: len(v.m2), area: v.area === undefined ? "" : el.area(v.area), text: v.text ?? "", side: v.side ? el.t(`plan_check_side_${v.side}`) : "" });
  return f.floor ? `${f.floor}: ${said}` : said;
}

/** What the checks found, by how much it matters, and the way back to the AI. */
export function renderFindings(el: PlanImport) {
  const t = el.t;
  const all = el._findings.map((f, i) => ({ f, i }));
  const of = (level: Level) => all.filter((x) => x.f.level === level);
  const row = ({ f, i }: { f: Finding; i: number }) =>
    html`<li>
      <button class="fp3d-pi-finding" aria-pressed=${el._mark === i ? "true" : "false"} @click=${() => el.pick(i)}><span class="fp3d-pi-num fp3d-pi-num-${f.level}">${i + 1}</span><span>${findingText(el, f)}</span></button>
    </li>`;
  const list = (rows: { f: Finding; i: number }[]) =>
    html`<ul>
        ${rows.slice(0, FIRST).map(row)}
      </ul>
      ${rows.length > FIRST
        ? html`<details class="fp3d-pi-fold"><summary>${t("plan_import_more", { n: rows.length - FIRST })}</summary><ul>${rows.slice(FIRST).map(row)}</ul></details>`
        : nothing}`;
  const [errors, warnings, hints] = [of("error"), of("warning"), of("hint")];
  return html`<section class="fp3d-pi-check" aria-label=${t("plan_import_findings")}>
    ${errors.length ? html`<h4>${t("plan_import_errors", { n: errors.length })}</h4>${list(errors)}` : nothing}
    ${warnings.length ? html`<h4>${t("plan_import_warnings", { n: warnings.length })}</h4>${list(warnings)}` : nothing}
    ${errors.length + warnings.length ? nothing : html`<h4>✓ ${t("plan_import_all_well")}</h4>`}
    ${hints.length ? html`<details class="fp3d-pi-fold"><summary>${t("plan_import_hints", { n: hints.length })}</summary><ul>${hints.map(row)}</ul></details>` : nothing}
    ${all.length && !el.review
      ? html`<div class="fp3d-pi-tell fp3d-pi-row">
          <button class="fp3d-btn" @click=${() => void el.copy("check", el.checkText())}>${t("plan_import_copy_check")}</button>
          <span class="fp3d-pi-small" role="status">${el._copied === "check" ? t("plan_import_check_copied") : el._copied === "failed" ? t("plan_import_copy_failed") : t("plan_import_copy_check_hint")}</span>
        </div>`
      : nothing}
  </section>`;
}

/** Every device link the draft suggests, unticked at first (#698); what does not exist or does not fit cannot be ticked. */
export function renderLinks(el: PlanImport) {
  const t = el.t;
  const on = tickedCount(el._links, el._ticked);
  const ok = el._links.filter((l) => l.state === "ok");
  const floors = el._result?.building.floors ?? [];
  const what = (l: LinkChoice) => {
    const thing = l.target === "opening" ? t(l.type === "window" ? "plan_import_link_window" : "plan_import_link_door") : (l.name && l.name !== l.type ? l.name : el.itemName(l.type));
    return floors.length > 1 ? `${floors[l.floor]?.name ?? ""}: ${thing}` : thing;
  };
  const why = (l: LinkChoice) => (l.state === "ok" ? (l.field === "area" ? t("plan_import_link_area") : l.id_to) : t(l.state === "unknown" ? "plan_import_link_unknown" : "plan_import_link_kind", { id: l.value }));
  const tick = (l: LinkChoice, yes: boolean) => {
    const ticked = new Set(el._ticked);
    if (yes) ticked.add(l.key);
    else ticked.delete(l.key);
    el._ticked = ticked;
  };
  return html`<details class="fp3d-pi-fold fp3d-pi-links" open>
    <summary>${t("plan_import_links", { on, n: el._links.length })}</summary>
    ${on < ok.length ? html`<button class="fp3d-link" @click=${() => (el._ticked = new Set(ok.map((l) => l.key)))}>${t("plan_import_links_all")}</button>` : nothing}
    <ul class="fp3d-pi-linklist">
      ${el._links.map(
        (l) => html`<li>
          <label class="fp3d-pi-link ${l.state === "ok" ? "" : "fp3d-pi-nolink"}">
            <input type="checkbox" .checked=${l.state === "ok" && el._ticked.has(l.key)} ?disabled=${l.state !== "ok"} @change=${(e: Event) => tick(l, (e.target as HTMLInputElement).checked)} />
            <span>${what(l)} → ${l.label}</span><small>${why(l)}</small>
          </label>
        </li>`,
      )}
    </ul>
  </details>`;
}
