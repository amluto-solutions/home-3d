// What a style is called on screen and by voice: a shipped style and the eight of 1.x by their `style_<id>` texts, a
// pack's style by the names its pack gives (#783), an own style by its name.

import { languageCode, translate } from "./i18n-core.ts";
import type { I18nKey } from "./i18n.ts";
import { knownStyles, styleById, type StyleDef } from "./looks.ts";
import type { HomeAssistant } from "./types.ts";

type Hass = Pick<HomeAssistant, "language"> | null | undefined;

/** The name in the language shown, else in English, else the first one the pack has. */
export function nameIn(names: Record<string, string>, language: string | undefined): string {
  return names[languageCode(language) ?? "en"] ?? names.en ?? Object.values(names)[0] ?? "";
}

export function styleName(hass: Hass, style: StyleDef | string): string {
  const s = typeof style === "string" ? styleById(style) : style;
  if (!s) return String(style);
  if (!s.names) return s.name ?? translate(hass as HomeAssistant, `style_${s.id}` as I18nKey);
  // its pack is gone: the look underneath is what shows
  return s.group === "used" ? `${nameIn(s.names, hass?.language)} (${translate(hass as HomeAssistant, `style_${s.base}` as I18nKey)})` : nameIn(s.names, hass?.language);
}

/** The names of each style, for matching a spoken word or the state of a helper entity to one. */
export function styleNames(hass: Hass): Record<string, string[]> {
  return Object.fromEntries(knownStyles().map((s) => [s.id, [styleName(hass, s)]]));
}
