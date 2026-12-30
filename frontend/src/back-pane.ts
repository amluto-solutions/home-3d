// A dialog that is its own element says with one word on its box that Back closes it (#812):
// `<div role="dialog" ${backPane("export", () => this.close())}>`. While the box is drawn it is the newest pane of the
// panel's history (back-stack.ts), however it closes in the end. On a dashboard nothing happens: Back is the dashboard's.
// The history lends its hook through globalThis, so a bundle of its own (items, kits, export) does not carry it.
// overlays.test.ts fails for a dialog without it.

import { nothing } from "lit";
import { AsyncDirective, directive, type ElementPart } from "lit/async-directive.js";

type Open = (close: () => void, key: string) => () => void;

/** After Back a dialog may ask before it goes; drawn again so soon it takes no new entry over its own question. */
const ASKING_MS = 800;

export class BackPane extends AsyncDirective {
  private release: (() => void) | null = null;
  private close: () => void = () => undefined;
  private name = "";
  private since = 0;

  render(_name: string, _close: () => void): typeof nothing {
    return nothing;
  }

  update(_part: ElementPart, [name, close]: [string, () => void]): typeof nothing {
    this.close = close;
    this.name = name;
    this.open();
    return nothing;
  }

  private open(): void {
    const nav = (globalThis as { __home3dNavOpen?: Open }).__home3dNavOpen;
    if (this.release || !nav || Date.now() - this.since < ASKING_MS) return;
    this.release = nav(() => {
      this.release = null;
      this.since = Date.now();
      this.close();
    }, `pane:${this.name}`);
  }

  protected disconnected(): void {
    const release = this.release;
    this.release = null;
    release?.();
  }

  protected reconnected(): void {
    this.since = 0;
    this.open();
  }
}

export const backPane = directive(BackPane);
