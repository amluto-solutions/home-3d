// The rows of the Extensions page (#818): which packs stand on it, what each row says at its end, and which parts are folded.
// Pure functions; components/extensions.ts draws them.

import type { I18nKey } from "./i18n.ts";
import { STYLES } from "./looks.ts";
import type { Pet } from "./model.ts";
import type { IndexPack } from "./pack-index.ts";
import { kindOfPack, PACK_KINDS, type PackKind } from "./pack-kinds.ts";
import type { PackUpdateState, PackUpdateStatus, PlacedUpdate } from "./pack-updates.ts";
import type { FurniturePack } from "./packs.ts";

export type Say = (key: I18nKey, vars?: Record<string, string | number>) => string;

/** So many rows of packs show at once; a longer list ends with "All packs". */
export const ROWS = 6;

export interface Waiting {
  /** New releases that somebody has to look at before they come (#189). */
  packs: PackUpdateState[];
  /** Placed items whose pack is newer than their copy. */
  items: PlacedUpdate[];
  n: number;
}

/** The updates that ask for a hand. A pack whose release is kept never asks. */
export function waitingUpdates(status: PackUpdateStatus | null): Waiting {
  const packs = (status?.packs ?? []).filter((p) => p.available && !p.pinned);
  const items = (status?.items ?? []).filter((i) => !i.pinned);
  return { packs, items, n: packs.length + items.length };
}

/** The packs somebody added: one with an update first, then furniture, styles and languages by name. */
export function addedPacks(packs: readonly FurniturePack[] | undefined, status: PackUpdateStatus | null): FurniturePack[] {
  const waits = new Set(waitingUpdates(status).packs.map((p) => p.id));
  const place = (p: FurniturePack) => (waits.has(p.id) ? -1 : PACK_KINDS.indexOf(kindOfPack(p)));
  return (packs ?? []).filter((p) => !p.bundled && !p.custom).sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name));
}

/** What comes with Home 3D: its packs, how many styles are built in, and its language packs (English is built in besides). */
export function shippedPacks(packs: readonly FurniturePack[] | undefined): { furniture: FurniturePack[]; styles: number; languages: FurniturePack[] } {
  const own = (packs ?? []).filter((p) => p.bundled && !p.custom);
  return { furniture: own.filter((p) => kindOfPack(p) === "furniture"), styles: STYLES.length, languages: own.filter((p) => p.kind === "language") };
}

/** "9 packs · 4 styles · 5 languages": English counts, which is built in. */
export function shipsLine(s: ReturnType<typeof shippedPacks>, t: Say): string {
  const some = (key: "ext_packs" | "ext_styles" | "ext_languages", n: number) => (n === 1 ? t(`${key}_one`) : t(key, { n }));
  return [some("ext_packs", s.furniture.length), some("ext_styles", s.styles), some("ext_languages", s.languages.length + 1)].join(" · ");
}

/** A language in the reader's words ("Swedish"), or its code. */
function languageIn(code: string, lang: string): string {
  try {
    return new Intl.DisplayNames([lang], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** What a pack holds: "193 items", "3 of 193 items", "3 styles", "Swedish" (nothing when that is its name already). */
function has(p: { kind?: PackKind; name: string; language?: string; styles: number; items: number; total?: number }, t: Say, lang: string): string {
  if (p.kind === "language") {
    const name = languageIn(p.language ?? "", lang);
    return name.toLocaleLowerCase() === p.name.toLocaleLowerCase() ? "" : name;
  }
  if (p.kind === "style") return p.styles === 1 ? t("ext_styles_one") : t("ext_styles", { n: p.styles });
  return p.total ? t("pi_some", { n: p.items, total: p.total }) : t("item_picker_count", { n: p.items });
}

/** The end of the row of a pack that is here. */
export const packHas = (p: FurniturePack, t: Say, lang: string): string => has({ ...p, styles: p.styles?.length ?? 0, items: p.items.length }, t, lang);

/** The same of a pack of the pack list; one that is here in part says so. */
export const listedHas = (p: IndexPack, here: FurniturePack | undefined, t: Say, lang: string): string => (here?.total ? packHas(here, t, lang) : has({ ...p, styles: p.styles ?? 0 }, t, lang));

/** "checked today", or the day of the last check. */
export function checkedWhen(seconds: number, now: Date, t: Say, date: (d: Date) => string): string {
  const at = new Date(seconds * 1000);
  return at.toDateString() === now.toDateString() ? t("ext_checked_today") : t("ext_checked", { date: date(at) });
}

/** The row about updates. "All up to date" is said only after a check that worked. */
export function updatesRow(status: PackUpdateStatus, now: Date, t: Say, date: (d: Date) => string): { title: string; state: string; bad: boolean } {
  if (status.last_check == null) return { title: t("upd_title"), state: t("ext_never_checked"), bad: false };
  if (status.packs.some((p) => p.error && !p.pinned)) return { title: t("upd_title"), state: t("ext_check_failed"), bad: true };
  return { title: t(waitingUpdates(status).n ? "upd_title" : "ext_up_to_date"), state: checkedWhen(status.last_check, now, t, date), bad: false };
}

/** "2 cats, 1 dog"; "Off"; nothing without a pet. */
export function petsText(pets: { on?: boolean; list?: readonly Pet[] | null } | null | undefined, t: Say): string {
  const list = pets?.list ?? [];
  if (!list.length) return "";
  if (pets?.on === false) return t("nav_dev_off");
  return (["cat", "dog", "rabbit"] as const)
    .map((kind) => [kind, list.filter((p) => p.kind === kind).length] as const)
    .filter(([, n]) => n > 0)
    .map(([kind, n]) => (n === 1 ? t(`ext_${kind}s_one`) : t(`ext_${kind}s`, { n })))
    .join(", ");
}

const FOLDS = ["updates", "ships", "from", "kits", "pets", "holidays"];

/** The parts to open for a hit of the Settings search (an anchor of extensions-index.ts), so that what it names is in sight. */
export function foldsFor(anchor: string, modules: readonly string[]): string[] {
  if (anchor.startsWith("season:")) return ["holidays", `dates:${anchor.slice(7)}`];
  if (anchor === "modules") return modules.slice(0, 1).map((id) => `mod:${id}`);
  return FOLDS.includes(anchor) ? [anchor] : [];
}

/** What of the open rows is remembered for the next visit: the parts of the page. A pack's details are for once. */
export function keptOpen(open: unknown): string[] {
  return Array.isArray(open) ? open.filter((k): k is string => typeof k === "string" && (FOLDS.includes(k) || /^(mod|dates):/.test(k))) : [];
}
