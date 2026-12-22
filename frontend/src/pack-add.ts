// Adding one or several packs with one preview and one tap (#724): the rules of the list with tick boxes
// (components/pack-adder.ts), for a set of the pack list and for the packs of an install link (#725).

import type { PackPreview } from "./pack-updates.ts";
import { changesNothing } from "./pack-updates.ts";
import type { IndexPack, PackIndex, PackSet } from "./pack-index.ts";
import { packStatus } from "./pack-index.ts";
import type { FurniturePack } from "./packs.ts";

/** The packs of one preview; the backend takes no more in one call (pack_add.py). */
export const MAX_ADDED = 20;
/** The longest query an install link may have: 20 packs with long names fit. */
const MAX_LINK = 8000;

/** One pack to add: its GitHub address, and the id it must have when the pack list names it. */
export interface WantedPack {
  url: string;
  id?: string;
  /** What is known before the preview is there. */
  name: string;
}

/** "waiting": not looked at yet, its preview is in a later step (#750). */
export type AddState = "waiting" | "loading" | "ready" | "failed" | "adding" | "added";

export interface AddRow extends WantedPack {
  state: AddState;
  /** Ticked to be added. */
  ticked: boolean;
  preview?: PackPreview;
  /** Why it failed, in words. */
  error?: string;
  /** What was shown when the editor pressed Add: the commit and the warnings confirmed with the tick. */
  asked?: { commit: string; warnings: string[] };
}

/** One pack for the backend's install_many. */
export interface AddRequest {
  url: string;
  commit: string;
  pack_id: string;
  confirmed: string[];
}

const OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const REPO = /^(?!\.{1,2}$)[A-Za-z0-9_.-]{1,100}$/;
const COMMIT = /^[0-9a-f]{40}$/;
const FOLDER = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;
/** Folders in folders a link may name. */
const MAX_DEPTH = 5;

/**
 * The packs an install link names, or why it is refused: "many" (more than MAX_ADDED) or "bad". One strange value
 * refuses the whole link, so nothing is shown that its maker did not mean. Only parts of a GitHub address are read: the
 * host is fixed here, and Home Assistant checks the address again.
 */
export function parseAddLink(search: string): WantedPack[] | "many" | "bad" {
  if (search.length > MAX_LINK) return "many";
  const values = [...new Set(new URLSearchParams(search).getAll("add"))];
  if (values.length > MAX_ADDED) return "many";
  const found = new Map<string, WantedPack>();
  for (const value of values) {
    const [owner = "", repo = "", commit = "", ...folder] = value.split("/");
    if (!OWNER.test(owner) || !REPO.test(repo) || repo.endsWith(".git") || !COMMIT.test(commit)) return "bad";
    if (folder.length > MAX_DEPTH || !folder.every((part) => FOLDER.test(part))) return "bad";
    // two commits of one pack: which one is meant?
    const place = [owner.toLowerCase(), repo.toLowerCase(), ...folder].join("/");
    if (found.has(place)) return "bad";
    found.set(place, { url: `https://github.com/${owner}/${repo}/tree/${[commit, ...folder].join("/")}`, name: folder.at(-1) ?? repo });
  }
  return found.size ? [...found.values()] : "bad";
}

/** The sets of the pack list with something to add here: not installed, or installed in an older release. */
export function setsToAdd(index: Pick<PackIndex, "packs" | "sets">, installed: readonly FurniturePack[]): { set: PackSet; packs: IndexPack[] }[] {
  return (index.sets ?? [])
    .map((set) => ({ set, packs: set.packs.flatMap((id) => index.packs.filter((p) => p.id === id)) }))
    .filter(({ packs }) => packs.some((p) => packStatus(p, installed).state !== "installed"));
}

/** The name of a set in a language, else in English. */
export function setName(set: PackSet, language: string): string {
  return set.name[language] ?? set.name[language.split("-")[0]!] ?? set.name.en ?? Object.values(set.name)[0] ?? set.id;
}

/** Whether a pack is here already as the preview shows it: nothing to add. */
export function isCurrent(p: PackPreview): boolean {
  return p.installed !== null && p.installed.release === p.pack.release && changesNothing(p);
}

/** A language pack of somebody else could word this very page (#720): it is installed alone, with its own preview. */
export function onlyAlone(p: PackPreview): boolean {
  return p.pack.kind === "language" && !p.official;
}

/** The repositories one step of previews asks GitHub about. Each costs two of the 60 API requests an hour, however many
 * of its packs are shown at one commit. */
export const STEP = 5;

/**
 * The next packs to preview (#750): those of the first STEP places (a repository at a commit), and every pack the pack
 * list names, which costs none of those requests: one of our own, at exactly the listed commit.
 */
export function nextStep(rows: readonly AddRow[], listed: readonly IndexPack[]): string[] {
  const free = new Set(listed.filter((p) => p.commit && p.source === "official").map((p) => p.url));
  const places = new Set<string>();
  const step: string[] = [];
  for (const { url, state } of rows) {
    if (state !== "waiting") continue;
    const place = url.split("/").slice(0, 7).join("/").toLowerCase();
    if (!free.has(url) && !places.has(place)) {
      if (places.size >= STEP) continue;
      places.add(place);
    }
    step.push(url);
  }
  return step;
}

/** Whether a row can be ticked. */
export function canTick(row: AddRow): boolean {
  return row.state === "ready" && !!row.preview && !isCurrent(row.preview) && !onlyAlone(row.preview);
}

/** A row once its preview is there: ticked, unless there is something to read and decide first. */
export function withPreview(row: AddRow, preview: PackPreview): AddRow {
  const next: AddRow = { ...row, state: "ready", preview, name: preview.pack.name, error: undefined, ticked: false };
  return { ...next, ticked: canTick(next) && preview.warnings.length === 0 };
}

/** The first other row that shows the same pack: only one of them can be added. */
export function sameAs(rows: readonly AddRow[], row: AddRow): AddRow | undefined {
  const id = row.preview?.pack.id;
  return id ? rows.find((r) => r !== row && r.preview?.pack.id === id) : undefined;
}

/** Ticks or unticks a row; a second row of the same pack loses its tick. */
export function tick(rows: readonly AddRow[], url: string, on: boolean): AddRow[] {
  const row = rows.find((r) => r.url === url);
  if (!row || (on && !canTick(row))) return [...rows];
  return rows.map((r) => (r === row ? { ...r, ticked: on } : on && r.preview?.pack.id === row.preview?.pack.id ? { ...r, ticked: false } : r));
}

/** What the button adds: the ticked rows that are ready. */
export function toAdd(rows: readonly AddRow[]): AddRow[] {
  return rows.filter((r) => r.ticked && canTick(r));
}

/** A row as the backend takes it: the commit that was shown, and the warnings the editor saw next to the tick. */
export function requestOf(row: AddRow): AddRequest {
  const p = row.preview!;
  return { url: row.url, commit: p.origin.commit, pack_id: p.pack.id, confirmed: [...p.warnings] };
}

/** Whether "Try again" may add a pack at once: the editor pressed Add for exactly what the new preview shows. */
export function stillAsked(row: AddRow, preview: PackPreview): boolean {
  return row.asked?.commit === preview.origin.commit && preview.warnings.every((w) => row.asked!.warnings.includes(w));
}
