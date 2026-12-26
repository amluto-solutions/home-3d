// A button that switches off and turns into "Undo" at its own place for 6 seconds (#808, #813): the first screen's tiles and
// the bar's "All lights off". The switching and the way back are undo-bar.ts's, which draws nothing here (quiet).

import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { HomeAssistant } from "../types.ts";
import { switchUndo, undoNow, UNDO_EVENT, type UndoDetail } from "../undo-bar.ts";

export class UndoSpot implements ReactiveController {
  private readonly host: ReactiveControllerHost & Element;
  /** Which button offers Undo now; null: none. */
  at: string | null = null;

  constructor(host: ReactiveControllerHost & Element) {
    this.host = host;
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener(UNDO_EVENT, this.heard);
  }

  hostDisconnected(): void {
    window.removeEventListener(UNDO_EVENT, this.heard);
    this.at = null;
  }

  private readonly heard = (e: Event) => {
    if ((e as CustomEvent<UndoDetail>).detail.open || this.at === null) return;
    this.at = null;
    this.host.requestUpdate();
  };

  /** Switches; `at` names the button that offers the way back. */
  switch(hass: HomeAssistant, at: string, ids: readonly string[], to: "on" | "off"): void {
    void switchUndo(hass, ids, to, { quiet: true, from: this.host });
    this.at = at;
    this.host.requestUpdate();
  }

  undo(): void {
    undoNow();
  }
}
