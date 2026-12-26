// The windows of the 3D view (#761): the one place that knows what is open over the house. A card shown large, a device's
// card or menu, a socket's menu, a bin's days, a rack's front, a module's sheet, the list of the cards, the favourites:
// one of them at a time – opening one closes the other. Escape closes what opened last, one step per press, wherever the
// focus is; then the camera wall and the look through a camera, which lie under the windows. The panel goes on from there
// (its own sheets, time travel, the room, the floor). A part of the lazy chunk view-cards.ts.

import { closeNewest, navHosted } from "../back-stack.ts";
import { keyFor } from "../key-for.ts";

/** A window: the view's property that is set while it is open, and how it closes. */
export interface ViewWindow {
  prop: string;
  open(): boolean;
  close(): void;
}

export class ViewWindows {
  private readonly host: HTMLElement;
  private readonly windows: ViewWindow[];
  private readonly under: ViewWindow[];
  /** What goes after the windows and before what lies under them: the card a tap brought (#833). */
  last: ViewWindow | null = null;

  constructor(host: HTMLElement, windows: ViewWindow[], under: ViewWindow[]) {
    this.host = host;
    this.windows = windows;
    this.under = under;
    addEventListener("keydown", this.onKey, true);
  }

  dispose(): void {
    removeEventListener("keydown", this.onKey, true);
  }

  /** Whether one is open. */
  get any(): boolean {
    return this.windows.some((w) => w.open());
  }

  /** Closes all of them. */
  closeAll(): void {
    for (const w of this.windows) if (w.open()) w.close();
  }

  /** Some of the view's properties changed: true when a window opened by it (every other one closes). */
  changed(changed: ReadonlyMap<PropertyKey, unknown>): boolean {
    const fresh = this.windows.filter((w) => changed.has(w.prop) && !changed.get(w.prop) && w.open()).at(-1) ?? this.windows.filter((w) => changed.has(w.prop) && w.open()).at(-1);
    if (!fresh) return false;
    for (const w of this.windows) if (w !== fresh && w.open()) w.close();
    return true;
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    const root = this.host.getRootNode();
    // a question or Home Assistant's details over the view close first
    if (!keyFor(e, root instanceof ShadowRoot ? root.host : this.host)) return;
    const top = [...this.windows, ...(this.last ? [this.last] : []), ...this.under].find((w) => w.open());
    if (!top) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // a key that is held down closes one, not all
    if (e.repeat) return;
    // on the panel every window is a pane of its history: the one that opened last goes, as with Back (#812)
    if (!navHosted() || !closeNewest()) top.close();
  };
}
