// The kits bundle (#595): loaded only when an editor opens the Kits page.

import "./all.ts";
import { KitEditor, type KitEditorOptions } from "./kit-editor.ts";
import { focusScheme, hostScheme } from "../components/ask-dialog.ts";

export type { KitEditorOptions };
export { rebuildForFloor, type Rebuilt, type CopyMove } from "./kit-rebuild.ts";

/** Open the Kits page over the page; `t` is the panel's translate (the kit_ texts are in the late English table and the language packs). */
export function openKitEditor(options: KitEditorOptions): void {
  document.querySelector("fp3d-kit-editor")?.remove();
  const el = document.createElement("fp3d-kit-editor") as KitEditor;
  el.options = options;
  // it sits on the page, outside the panel, so it copies the look of the screen that opened it
  const scheme = hostScheme(options.from) ?? focusScheme();
  el.toggleAttribute("light", scheme === "light");
  el.toggleAttribute("contrast", scheme === "contrast");
  document.body.append(el);
}
