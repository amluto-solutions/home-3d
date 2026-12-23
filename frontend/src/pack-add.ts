// Adding one or several packs with one preview and one tap (#724): the rules of the list with tick boxes
// (components/pack-adder.ts), for a set of the pack list and for the packs of an install link (#725).

import type { PackPreview } from "./pack-updates.ts";
import { changesNothing } from "./pack-updates.ts";
import { itemChoices, pickedItems } from "./pack-items.ts";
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
  /** Only these items of it (#777): what somebody pressed in the library. A link names them by pack (parseOnly). */
  only?: string[];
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
  /** The ticked items (#777), while there is a choice: undefined for a pack that comes as a whole. */
  picks?: ReadonlySet<string>;
  /** Item ids the link names that this pack does not have. */
  unknown?: string[];
  /** What was shown when the editor pressed Add: the commit, the warnings confirmed with the tick, and how many items it
   * was when it was not the pack. */
  asked?: { commit: string; warnings: string[]; items?: number };
}

/** One pack for the backend's install_many. */
export interface AddRequest {
  url: string;
  commit: string;
  pack_id: string;
  confirmed: string[];
  /** Only these items of it (#777). */
  items?: string[];
}

const OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const REPO = /^(?!\.{1,2}$)[A-Za-z0-9_.-]{1,100}$/;
const COMMIT = /^[0-9a-f]{40}$/;
const FOLDER = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;
// the ids of a pack and of an item, as the backend has them (packs.py)
const PACK_ID = /^[a-z0-9][a-z0-9_-]{0,29}\.[a-z0-9][a-z0-9_-]{0,29}$/;
const ITEM_ID = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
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
  if (parseOnly(search) === "bad") return "bad";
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

/**
 * The items an install link names (#777), by pack: `only=<pack id>:<item id>,<item id>`, one per pack. As strict as
 * `add`: one strange value, a pack named twice with other items, or more of them than packs refuses the link.
 */
export function parseOnly(search: string): ReadonlyMap<string, string[]> | "bad" {
  const query = new URLSearchParams(search);
  const only = new Map<string, string[]>();
  for (const value of new Set(query.getAll("only"))) {
    const colon = value.indexOf(":");
    const pack = value.slice(0, Math.max(0, colon));
    const items = value.slice(colon + 1).split(",");
    if (!PACK_ID.test(pack) || only.has(pack) || !items.every((id) => ITEM_ID.test(id))) return "bad";
    only.set(pack, [...new Set(items)]);
  }
  return only.size > new Set(query.getAll("add")).size ? "bad" : only;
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
  return row.state === "ready" && !!row.preview && (hasWork(row) || !!row.picks) && !onlyAlone(row.preview);
}

/** Whether adding this row would change anything: a new item (#777), a new release, or the pack itself. */
export function hasWork(row: AddRow): boolean {
  const p = row.preview;
  if (!p) return false;
  if (!row.picks) return !isCurrent(p);
  const c = p.changes;
  return row.picks.size > 0 || (p.installed !== null && (p.installed.release !== p.pack.release || c.changed.length > 0 || c.removed.length > 0));
}

/**
 * A row once its preview is there: ticked, unless there is something to read and decide first. `only`: the items the
 * link names of this pack (#777). They alone are ticked; one the pack does not have is said, never replaced.
 */
export function withPreview(row: AddRow, preview: PackPreview, only?: readonly string[]): AddRow {
  const open = itemChoices(preview);
  const known = new Set([...preview.changes.added.map((i) => i.id), ...(preview.installed?.items ?? [])]);
  const unknown = only?.filter((id) => !known.has(id));
  // looked at again: what was ticked before stays
  const wanted = row.picks ?? (only ? new Set(only) : null);
  const picks = open.length ? new Set(open.map((i) => i.id).filter((id) => !wanted || wanted.has(id))) : undefined;
  const next: AddRow = { ...row, state: "ready", preview, name: preview.pack.name, error: undefined, ticked: false, picks, unknown: unknown?.length ? unknown : undefined };
  const found = !only || only.length > (unknown?.length ?? 0);
  return { ...next, ticked: canTick(next) && hasWork(next) && found && preview.warnings.length === 0 };
}

/**
 * Packs whose items a link names while no row shows them (#777), once every preview is there. A row without a choice of its
 * own is then no longer ticked: the link meant some items, not that whole pack.
 */
export function strayOnly(rows: readonly AddRow[], only: ReadonlyMap<string, readonly string[]>): string[] {
  if (rows.some((r) => r.state !== "ready")) return [];
  return [...only.keys()].filter((id) => !rows.some((r) => r.preview?.pack.id === id));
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
  // ticked with no item ticked: the whole pack (#777)
  const all = on && !hasWork(row) ? { picks: new Set(itemChoices(row.preview!).map((i) => i.id)) } : {};
  return rows.map((r) => (r === row ? { ...r, ...all, ticked: on } : on && r.preview?.pack.id === row.preview?.pack.id ? { ...r, ticked: false } : r));
}

/** Ticks items of a row (#777): the row is ticked while it adds something. */
export function pick(rows: readonly AddRow[], url: string, picks: ReadonlySet<string>): AddRow[] {
  const next = rows.map((r) => (r.url === url ? { ...r, picks } : r));
  return tick(next, url, hasWork(next.find((r) => r.url === url)!));
}

/** How many items a row adds, when it is not the pack that is added (#777); undefined: the pack, or an update of it. */
export function itemsOnly(row: AddRow): number | undefined {
  return row.picks?.size && pickedItems(row.preview!, row.picks) ? row.picks.size : undefined;
}

/** The items of these rows together, when each of them adds only items; undefined: packs are added. */
export function itemCount(counts: readonly (number | undefined)[]): number | undefined {
  return counts.length && counts.every((n) => n !== undefined) ? counts.reduce((sum, n) => sum! + n!, 0) : undefined;
}

/** What the button adds: the ticked rows that are ready. */
export function toAdd(rows: readonly AddRow[]): AddRow[] {
  return rows.filter((r) => r.ticked && canTick(r) && hasWork(r));
}

/** A row as the backend takes it: the commit that was shown, and the warnings the editor saw next to the tick. */
export function requestOf(row: AddRow): AddRequest {
  const p = row.preview!;
  const items = pickedItems(p, row.picks ?? new Set());
  return { url: row.url, commit: p.origin.commit, pack_id: p.pack.id, confirmed: [...p.warnings], ...(items ? { items } : {}) };
}

/** Whether "Try again" may add a pack at once: the editor pressed Add for exactly what the new preview shows. */
export function stillAsked(row: AddRow, preview: PackPreview): boolean {
  return row.asked?.commit === preview.origin.commit && preview.warnings.every((w) => row.asked!.warnings.includes(w));
}
