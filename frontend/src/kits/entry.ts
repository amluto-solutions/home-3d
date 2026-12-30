// The kits bundle (#595): loaded only when an editor opens the Kits page.

import "./all.ts";
import { KitEditor, type KitEditorOptions } from "./kit-editor.ts";
import { dress } from "../components/ask-dialog.ts";

export type { KitEditorOptions };
export { stairForImport } from "./stairs/for-import.ts";
export { rebuildForFloor, type Rebuilt, type CopyMove } from "./kit-rebuild.ts";

/** Open the Kits page over the page; `t` is the panel's translate (the kit_ texts are in the late English table and the language packs). */
export function openKitEditor(options: KitEditorOptions): void {
  document.querySelector("h3d-kit-editor")?.remove();
  const el = document.createElement("h3d-kit-editor") as KitEditor;
  el.options = options;
  dress(el, options.from);
  document.body.append(el);
}
