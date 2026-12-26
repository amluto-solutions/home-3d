// The state of the house in two short lines (#808, #813): the button at the top of a phone and the sentence at the foot of a
// wide screen. Made from the same list that "What's going on?" shows (now.ts), so the two never disagree. Pure code.

import { fromCelsius, tempUnit } from "./devices.ts";
import { formatNumber, translate } from "./i18n.ts";
import type { NowItem } from "./now.ts";
import type { HomeAssistant } from "./types.ts";

export interface HomeState {
  /** The one thing to know: "All is well", "2 windows open". */
  title: string;
  /** What else: "Nothing open · 13° outside". */
  detail: string;
  /** The same in its parts: a narrow screen leaves out the last ones whole. */
  parts: string[];
  /** 0 fine, 1 look, 2 alarm. */
  level: 0 | 1 | 2;
}

export function homeState(items: readonly NowItem[], w: { nothingOpen: string; cheap?: string | null }, outside: string | null): HomeState {
  const alerts = items.filter((it) => it.level === 2);
  const look = items.filter((it) => it.level === 1);
  const first = alerts[0] ?? look[0];
  const state = (title: string, level: 0 | 1 | 2, list: (string | null | undefined)[]): HomeState => {
    const parts = list.filter((x): x is string => !!x);
    return { title, detail: parts.join(" · "), parts, level };
  };
  // the title says already that nothing is open: with more to tell, that goes last
  if (!first) return state(items.find((it) => it.kind === "calm")?.title ?? "", 0, w.cheap ? [outside, w.cheap, w.nothingOpen] : [w.nothingOpen, outside]);
  const more = alerts.length + look.length - 1;
  // where it is says more than how warm it is outside; the next one is told by name
  const next = [...alerts, ...look][1]?.title;
  const where = [first.detail, next, more > 1 ? `+${more - 1}` : null];
  return state(first.title, alerts.length ? 2 : 1, where.some(Boolean) ? [...where, w.cheap] : [outside, w.cheap]);
}

/** "19.7°" (or "67°F"): degrees without a unit, as people say them. */
export function degrees(hass: HomeAssistant, v: number, digits = 1): string {
  return `${formatNumber(hass, v, digits)}${tempUnit(hass) === "°F" ? "°F" : "°"}`;
}

/** "13° outside" from the weather entity, in Home Assistant's unit; null when it does not tell. */
export function outsideText(hass: HomeAssistant, weather: string | null): string | null {
  const st = weather ? hass.states[weather] : undefined;
  const v = st?.attributes.temperature;
  if (typeof v !== "number") return null;
  const unit = String(st!.attributes.temperature_unit ?? tempUnit(hass));
  const own = tempUnit(hass);
  const c = unit === "°F" ? ((v - 32) * 5) / 9 : v;
  return translate(hass, "home_outside", { temp: degrees(hass, unit === own ? v : fromCelsius(hass, c), 0) });
}
