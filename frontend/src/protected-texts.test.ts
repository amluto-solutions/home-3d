// The texts only Home 3D's own language packs may change (#784): custom_components/home_3d/protected_texts.json. A pack of
// somebody else must never word a lock, an alarm, a warning, a question before something happens, or the page that
// installs packs. This finds texts of those kinds by their key and their English words, so that a new one joins the list.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { englishTable } from "./i18n.ts";

const en = englishTable() as Record<string, string>;
const listed = new Set((JSON.parse(readFileSync(new URL("../../custom_components/home_3d/protected_texts.json", import.meta.url), "utf8")) as { keys: string[] }).keys);

const KEY =
  /^(?:alarm|alert|alerts|pp|agent|add|left|pack_confirm|pack_error|upd_held|editors)(?:_|$)|(?:^|_)(?:confirm|unlock|unlocked|locked|disarm|armed|alarm|smoke|gas|co|leak|delete|deleted|restore|install|installed|admin|admins|warn|warning|warnings|official|publisher|community)(?:_|$)/;
const TEXT = /[?？][”"]?$|\b(?:unlocks?|disarms?|cannot be undone|are you sure|really|administrators?|admins?)\b/i;

/** Texts that look like one and are none: names of things, and notes about the drawing of a plan. */
const HARMLESS = new Set(
  `add_floor cable_unlock help_key_lock unfix unfix_all wall_view_fixed fixed_drag_hint_touch place_armed_house card_for chip_warn circuit_delete circuit_deleted corner_keep_openings delete_point energy_gas_meter faults_no_room find_none_rooms flow_gas_today help_key_delete hh_door_alarm holo_gas kit_bathroom_leak
   kit_rules_warn loc_fly no_building_admin note_deleted note_deleted_items note_deleted_with note_item_locked note_plan_locked note_plan_unlocked now_title out_ghost_ask overlap_warning place_armed plan_check_size_odd plan_check_size_odd_room
   plan_import_e_neon_failed plan_import_photos plan_import_warnings plan_locked plan_unlock pool_choose room_live_leak surround_err_offline`.split(/\s+/),
);

test("every text about locks, alarms, warnings, questions and installing packs is protected", () => {
  const wrong = Object.keys(en).filter((k) => (KEY.test(k) || TEXT.test(en[k]!)) && !k.endsWith("_hint") && !HARMLESS.has(k) && !listed.has(k));
  assert.deepEqual(wrong, [], "add these keys to protected_texts.json (or to HARMLESS here, when somebody else may word them)");
});

test("the list names only texts there are, once and in order, and nothing is both listed and harmless", () => {
  const keys = [...listed];
  assert.deepEqual(keys.filter((k) => !(k in en)), []);
  assert.deepEqual(keys, [...keys].sort());
  assert.deepEqual([...HARMLESS].filter((k) => listed.has(k) || !(k in en)), []);
});
