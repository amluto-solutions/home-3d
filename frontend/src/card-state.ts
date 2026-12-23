// What this device keeps of the glass cards (#763): the size of each, chosen with a click. Small shows the first value,
// normal the usual rows; the solar card has a third size with the forecast. A card nobody has touched has no entry.

import type { ModuleCard } from "./modules.ts";

/** 0 small, 1 normal, 2 with every detail (the solar card only). */
export type CardSize = 0 | 1 | 2;

const KEY = "home3d.card_sizes";

/** A card by its kind and what it hangs over. */
export const zoomKey = (c: { kind: string; rule?: string; module?: Pick<ModuleCard, "id"> }): string => `${c.kind}|${c.rule ?? c.module?.id ?? ""}`;

/** The size of a card nobody has chosen one for: a rack's card is small, as it can be long. */
const usual = (kind: string): CardSize => (kind === "rack" ? 0 : 1);

export class CardSizes {
  private all: Record<string, number> = {};

  constructor() {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (raw && typeof raw === "object" && !Array.isArray(raw)) this.all = raw as Record<string, number>;
    } catch {
      // private mode or a broken entry: every card starts with its usual size
    }
  }

  of(kind: string, key: string): CardSize {
    const size = this.all[key];
    return size === 0 || size === 1 || (size === 2 && kind === "main") ? size : usual(kind);
  }

  set(kind: string, key: string, size: CardSize): void {
    if (size === usual(kind)) delete this.all[key];
    else this.all[key] = size;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.all));
    } catch {
      // private mode: for this page only
    }
  }
}

/** The size after this one, with a click: the solar card goes round its three, another card between its two. */
export const nextSize = (kind: string, size: CardSize): CardSize => (((size + 1) % (kind === "main" ? 3 : 2)) as CardSize);
