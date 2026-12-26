// The parts of the editor that only the Settings page shows (its topics, #139): a lazy chunk (lazy.ts, loadTopics) whose
// methods come onto the element when it loads. The plan's own first open has no use for them.

import { html, nothing } from "lit";
import type { Fp3dEditor } from "../editor.ts";
import type { EditorTopic } from "./helpers.ts";
import { mixParts } from "./parts.ts";
import { BackupPart } from "./backup.ts";
import { IrrigationPart } from "./irrigation-form.ts";
import { PersonDotsPart } from "./person-dots-form.ts";
import { TopicFormsPart } from "./topic-forms.ts";

export interface TopicMethods extends BackupPart, IrrigationPart, PersonDotsPart, TopicFormsPart {}

const mixed = new WeakSet<object>();
export function mixTopics(editor: { prototype: object }): void {
  if (mixed.has(editor)) return;
  mixed.add(editor);
  mixParts(editor, [BackupPart, IrrigationPart, PersonDotsPart, TopicFormsPart]);
}

/** A topic of this chunk, drawn for the Settings page. */
export function renderOwnTopic(ed: Fp3dEditor, topic: EditorTopic): unknown {
  const doc = ed._doc;
  if (topic === "director_triggers") {
    const placed = [...new Set(doc.floors.flatMap((f) => f.placements.map((p) => p.entity_id)))];
    return ed.renderDirectorTriggers(doc.settings.director ?? {}, placed);
  }
  if (topic === "favorites") return ed.renderFavorites();
  if (topic === "own_buttons") return ed.renderOwnButtons();
  if (topic === "media_presets") return ed.renderMediaPresets();
  if (topic === "editors") return ed.renderEditors();
  if (topic === "tablet_users") {
    ed.askEditors();
    return ed.editorsList ? html`<div class="fp3d-form">${ed.renderTabletUsers(ed.editorsList.users)}</div>` : html`<p class="fp3d-sub">${ed.t("loading")}</p>`;
  }
  if (topic === "backup") return html`${ed.renderBackup()}${ed.renderImport()}`;
  if (topic === "presence") return ed.renderPresenceSettings();
  if (topic === "person_dots") return ed.renderPersonDots();
  if (topic === "irrigation") return ed.renderIrrigation();
  return nothing;
}
