import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { languageCode, translate, uiLanguage, useLanguage } from "./i18n.ts";
import { nowItems } from "./now.ts";
import { iso, markLanguage } from "./text-direction.ts";
import type { HomeAssistant } from "./types.ts";

// #770: Home Assistant turns its page for Hebrew, Arabic, Persian and Urdu. Our texts there are English, so our parts
// say so themselves, and names in those scripts stay whole inside English sentences.

const hass = (language: string) => ({ language, states: {} }) as unknown as HomeAssistant;
const host = () => {
  const at: Record<string, string> = {};
  let sets = 0;
  return { at, sets: () => sets, getAttribute: (k: string) => at[k] ?? null, setAttribute: (k: string, v: string) => ((at[k] = v), sets++) };
};
const mark = (el: ReturnType<typeof host>, lang?: string) => markLanguage(el as unknown as HTMLElement, lang);
const KITCHEN = "מטבח";
const HALL = "مدخل";

test("the direction follows the language shown, not the one Home Assistant runs in", () => {
  for (const asked of ["he", "ar", "fa-IR", "ur", "iw"]) {
    const el = host();
    mark(el, uiLanguage(hass(asked)));
    assert.deepEqual(el.at, { lang: "en", dir: "ltr" }, asked);
  }
  for (const shown of ["de", "en-GB", "nb", "zh-Hant", "hu", "fi", "arn"]) {
    const el = host();
    mark(el, shown);
    assert.equal(el.at.dir, "ltr", shown);
  }
  // somebody's own Hebrew pack: its texts read from right to left
  useLanguage("he", { view: "תצוגה" });
  const el = host();
  mark(el, uiLanguage(hass("he-IL")));
  assert.deepEqual(el.at, { lang: "he-IL", dir: "rtl" });
  mark(el, "he-IL");
  assert.equal(el.sets(), 2, "written only when it changes");
  useLanguage("he", {});
});

test("a dialog outside the panel takes the language of the panel on the page", () => {
  mark(host(), "de");
  const dialog = host();
  mark(dialog);
  assert.deepEqual(dialog.at, { lang: "de", dir: "ltr" });
  // every dialog of ours that sits on the page itself says its direction
  const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  for (const f of ["./items/entry.ts", "./kits/entry.ts", "./export/export-dialog.ts", "./share/share-dialog.ts"]) assert.match(src(f), /dress\(el, options\.from\);/, f);
  assert.match(src("./components/ask-dialog.ts"), /dress\(this\);/);
  assert.match(src("./locate/entry.ts"), /markLanguage\(el\);/);
});

test("the old code of Hebrew finds a Hebrew pack", () => {
  assert.equal(languageCode("iw"), "he");
  assert.equal(languageCode("iw-IL"), "he");
  assert.equal(languageCode("he"), "he");
  assert.equal(languageCode("nb"), "nb");
});

test("a Hebrew or Arabic name stays whole in an English text; other names are left as they are", () => {
  assert.equal(iso("Kitchen (small)"), "Kitchen (small)");
  assert.equal(iso("Küche 2"), "Küche 2");
  assert.equal(iso(KITCHEN), `\u2068${KITCHEN}\u2069`);
  assert.ok(translate(hass("en"), "confirm_switch", { name: HALL }).includes(`\u2068${HALL}\u2069`));
  assert.ok(!/[\u2066-\u2069]/.test(translate(hass("en"), "confirm_switch", { name: "Hall" })));
});

test("a name that is kept in the plan gets no marks", () => {
  for (const key of ["home_copy_name", "tpl_copy_name", "own_style_copy_name"] as const) {
    const made = translate(hass("en"), key, { name: KITCHEN });
    assert.ok(made.includes(KITCHEN) && !/[\u2066-\u2069]/.test(made), key);
  }
});

test("the list of what is going on keeps each name apart", () => {
  const words = { lights: (n: number) => `${n} lights on` } as never;
  const input = { alerts: [], openings: [], unlocked: [], people: [], household: [], cars: [], energy: null, lights: [{ room: KITCHEN, count: 2, floorId: "f", roomId: "r" }, { room: HALL, count: 1, floorId: "f", roomId: "h" }] } as never;
  const lights = nowItems(input, words).find((x) => x.kind === "lights")!;
  assert.equal(lights.detail, `\u2068${KITCHEN}\u2069, \u2068${HALL}\u2069`);
  assert.equal(lights.targets[0].label, `\u2068${KITCHEN}\u2069 (2)`);
});
