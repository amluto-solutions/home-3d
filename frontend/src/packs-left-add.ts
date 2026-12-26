// "Add these 4" (#814): the button of the message about the packs that left Home 3D (packs-left.ts) adds them at once,
// without the editor, and the message shows how far it is. Every pack is a request of its own, all sent at once, at the
// commit our pack list names: each has its own answer, one that fails stops no other, and Home Assistant goes on with
// them when the page is closed. They are written to the disk once, when the last one is there (#796). The state is the
// page's, not the panel's: Home Assistant takes the panel away and puts it back while somebody looks at another page. A
// chunk of its own (load-parts.ts): only an editor who presses it loads it.

import { html, nothing, type TemplateResult } from "lit";
import { announce } from "./announce.ts";
import { addPacks, packsLeftTold, writePacks } from "./api.ts";
import { endLanguageOffer, languageCode, languageOffer, loadLanguage, translate } from "./i18n.ts";
import { loadPackIndex, type PackIndex } from "./pack-index.ts";
import { formatTime, timeStyleOf } from "./time-text.ts";
import type { HomeAssistant } from "./types.ts";

export interface LeftPack {
  id: string;
  name: string;
}

export interface LeftRun {
  state: "adding" | "added" | "failed";
  /** All the packs asked for, and how many of them are here. */
  n: number;
  added: number;
  failed: LeftPack[];
  /** Not one is here, and GitHub could not be reached for any of them. */
  offline: boolean;
  /** Why, when that has a sentence of its own (`said`): a full disk, or GitHub's limit (#796). */
  why: Refusal | null;
  /** There is something to read and decide first (a pinned pack, a list of somebody else): the preview in the editor asks. */
  ask: boolean;
}

/** How long "4 packs added" stays. */
export const LEFT_DONE_MS = 6000;
/** A refusal of the backend: its code, and what it says to it. */
export interface Refusal {
  code: string;
  message?: string;
}

/** The refusals that are said, not only that there was one: they hold for every pack. */
function said(hass: HomeAssistant | undefined, { code, message }: Refusal): string | null {
  if (code === "no_space") return translate(hass, "pack_error_no_space");
  // GitHub's hourly limit: from when it answers again, in seconds
  if (code === "rate_limited" && Number(message)) return translate(hass, "pack_error_rate_limited", { time: formatTime(new Date(Number(message) * 1000), timeStyleOf(hass)) });
  return null;
}
/** What these answers mean: no internet, or nothing came from there. */
const UNREACHED = ["offline", "fetch_failed"];
/** The backend's questions (pack_updates.py _questions): never answered here for the editor. */
const QUESTIONS = ["older_release", "same_release", "pinned", "replaces_bundled", "replaces_official", "other_author", "foreign_commit", "looks_like_ours"];

let run: LeftRun | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const watchers = new Set<() => void>();

export const leftRun = (): LeftRun | null => run;

/** Calls `changed` after every step; returns the release. */
export function watchLeftRun(changed: () => void): () => void {
  watchers.add(changed);
  return () => void watchers.delete(changed);
}

function show(next: LeftRun | null): void {
  run = next;
  clearTimeout(timer);
  if (run?.state === "added") timer = setTimeout(() => show(null), LEFT_DONE_MS);
  for (const changed of [...watchers]) changed();
}

/** The message was answered or is no longer true. */
export const endLeftRun = (): void => show(null);

/** Adds one pack; why it is not here, or null. */
async function addOne(hass: HomeAssistant, index: PackIndex, id: string): Promise<Refusal | null> {
  const entry = index.packs.find((p) => p.id === id);
  if (!entry) return { code: "not_listed" };
  // a list without commits: nobody checked what stands at that address now
  if (!entry.commit) return { code: "foreign_commit" };
  const [result] = await addPacks(hass, [{ url: entry.url, commit: entry.commit, pack_id: id, confirmed: [] }], true);
  return result?.ok ? null : (result?.error ?? { code: "other" });
}

/** Adds these packs, or those that failed before ("Try again"). `language`: the one of them that is a language pack. */
export async function addLeft(hass: HomeAssistant, packs: readonly LeftPack[], language?: string): Promise<void> {
  if (run?.state === "adding" || !packs.length) return;
  const before = run?.state === "failed" ? run : null;
  const now: LeftRun = { state: "adding", n: before?.n ?? packs.length, added: before?.added ?? 0, failed: [], offline: false, why: null, ask: false };
  show(now);
  const refused = new Map<string, Refusal>();
  try {
    const index = await loadPackIndex(hass, !!before);
    await Promise.all(
      packs.map(async (pack) => {
        const refusal = await addOne(hass, index, pack.id).catch(refusalOf);
        if (refusal) return void refused.set(pack.id, refusal);
        now.added++;
        show({ ...now });
      }),
    );
    const here = packs.filter((p) => !refused.has(p.id)).map((p) => p.id);
    const written = here.length ? await writePacks(hass, here).catch((err: unknown) => ({ missing: here, error: refusalOf(err) })) : { missing: [] };
    for (const id of written.missing) refused.set(id, written.error ?? { code: "other" });
    now.added -= written.missing.length;
  } catch (err) {
    for (const pack of packs) refused.set(pack.id, refusalOf(err));
  }
  if (language && !refused.has(packs[0]!.id) && language === languageCode(hass.language)) await loadLanguage(hass.language, hass, true).catch(() => undefined);
  const failed = packs.filter((p) => refused.has(p.id));
  if (failed.length) console.warn("Home 3D: packs not added", JSON.stringify(Object.fromEntries(refused)));
  else {
    // all of them are here: the message is answered for everybody, and does not come back when one is removed later
    endLanguageOffer();
    await packsLeftTold(hass, language).catch(() => undefined);
  }
  const all = [...refused.values()];
  const why = all.find((r) => said(hass, r)) ?? null;
  show({ ...now, state: failed.length ? "failed" : "added", failed, offline: !now.added && all.length > 0 && all.every((r) => UNREACHED.includes(r.code)), why, ask: all.some((r) => QUESTIONS.includes(r.code)) });
}

function refusalOf(err: unknown): Refusal {
  const { code, message } = (err ?? {}) as { code?: unknown; message?: unknown };
  return { code: String(code ?? "other"), message: String(message ?? "") };
}

/** What the message needs of its panel. */
export interface LeftHost {
  hass(): HomeAssistant | undefined;
  root(): ParentNode | null;
  /** Draws the panel again; done when it is drawn. */
  update(): Promise<unknown>;
  /** The packs are here, or some of them: the library is out of date. `all`: the message is answered. */
  changed(all: boolean): void;
  /** Whether this panel shows messages to this person. */
  shows(): boolean;
  /** The preview of these packs in the editor. */
  preview(ids: string[]): void;
  /** "Not now". */
  later(): void;
}

/** "Add these 4" in the notices of one panel: under way, done, or not all of it. */
export class LeftView {
  private readonly host: LeftHost;
  private seen: LeftRun["state"] | null = null;
  private release: (() => void) | null = null;

  constructor(host: LeftHost) {
    this.host = host;
    this.seen = run?.state ?? null;
    this.follow(true);
  }

  /** The panel is on the page (what happened meanwhile is caught up), or went. */
  follow(on: boolean): void {
    this.release?.();
    this.release = on ? watchLeftRun(() => this.step()) : null;
    if (on && (run?.state ?? null) !== this.seen) this.step();
  }

  private step(): void {
    const state = run?.state ?? null;
    const ended = this.seen === "adding" && state !== "adding";
    this.seen = state;
    if (ended) this.host.changed(state !== "failed");
    if (ended && run && this.host.shows()) announce(this.text(run));
    // the keyboard was on the message that goes now: on to the page's first button, or the house, which has no header
    const held = !run && !!this.host.root()?.querySelector(".fp3d-left-run:focus-within");
    const drawn = this.host.update();
    if (held) void drawn.then(() => this.focus("header button, .fp3d-body"));
  }

  private focus(what: string): void {
    const at = this.host.root()?.querySelector<HTMLElement>(what);
    if (!at) return;
    // the house takes the focus only from here: Tab goes on to its first button
    if (!at.matches("button, [tabindex]")) {
      at.tabIndex = -1;
      at.style.outline = "none";
    }
    at.focus();
  }

  /** Adds these packs; the pressed button goes, so the message takes the focus. */
  add(packs: readonly LeftPack[], language?: string): void {
    const hass = this.host.hass();
    if (!hass) return;
    void addLeft(hass, packs, language);
    void this.host.update().then(() => this.focus(".fp3d-left-run"));
  }

  private text(now: LeftRun): string {
    const hass = this.host.hass();
    if (now.state === "adding") return translate(hass, "left_adding");
    if (now.state === "added") return now.n === 1 ? translate(hass, "left_added_one") : translate(hass, "left_added", { n: now.n });
    if (now.offline) return translate(hass, "left_offline");
    const why = now.why && said(hass, now.why);
    // not one is here: the reason says it all
    if (why && !now.added) return why;
    const names = translate(hass, "left_failed", { packs: now.failed.map((p) => p.name).join(", ") });
    return why ? `${names} ${why}` : names;
  }

  /** The notice; null while nothing is added. One element for its three states, so the focus stays on it. */
  notice(): { key: string; body: TemplateResult } | null {
    const now = run;
    if (!now) return null;
    const hass = this.host.hass();
    const { failed, state } = now;
    const text = this.text(now);
    const look = () => (endLeftRun(), this.host.preview(failed.map((p) => p.id)));
    const body = html`<div class="fp3d-notice fp3d-left-run ${state === "failed" ? "fp3d-notice-warn" : `fp3d-left-${state}`}" tabindex="-1">
      <style>
        .fp3d-left-run:focus:not(:focus-visible) {
          outline: none;
        }
        .fp3d-left-run:focus-visible {
          outline: 2px solid var(--fp3d-primary);
          outline-offset: 2px;
        }
        /* the bar stands beside its words, in the middle of a strip as high as its button */
        .fp3d-notices .fp3d-left-run {
          min-height: 32px;
        }
        @media (pointer: coarse) {
          .fp3d-notices .fp3d-left-run {
            min-height: 44px;
          }
        }
        .fp3d-notices .fp3d-left-adding span {
          flex: 0 1 auto;
          min-width: 0;
        }
        .fp3d-left-run progress {
          flex: 1 1 120px;
          max-width: 260px;
          height: 8px;
          accent-color: var(--fp3d-primary);
        }
        .fp3d-left-tick {
          color: var(--fp3d-success);
        }
      </style>
      <span>${state === "added" ? html`<b class="fp3d-left-tick" aria-hidden="true">✓</b> ` : nothing}${text}</span>
      ${state === "adding" ? html`<progress max=${now.n} .value=${now.added} aria-label=${text}></progress><small aria-hidden="true">${now.added} / ${now.n}</small>` : nothing}
      ${state === "failed"
        ? html`${now.ask
              ? html`<button class="fp3d-btn fp3d-primary" @click=${look}>${failed.length === 1 ? translate(hass, "left_add_one") : translate(hass, "left_add", { n: failed.length })}</button>`
              : html`<button class="fp3d-btn fp3d-primary" @click=${() => this.add(failed, languageOffer()?.language)}>${translate(hass, "load_retry")}</button>`}
            <button class="fp3d-btn" @click=${() => (this.host.later(), endLeftRun())}>${translate(hass, "left_later")}</button>`
        : nothing}
    </div>`;
    return { key: `left:${state}`, body };
  }
}
