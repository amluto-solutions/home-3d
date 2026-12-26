// A weather condition (Home Assistant's `weather.*` state) as one symbol, for the weather tile by the clock and its forecast (#333).

import { html, type TemplateResult } from "lit";
import type { HomeAssistant } from "./types.ts";

const ICONS: Record<string, string> = {
  sunny: "☀️",
  "clear-night": "🌙",
  partlycloudy: "⛅",
  cloudy: "☁️",
  fog: "🌫️",
  hail: "🌨️",
  lightning: "⚡",
  "lightning-rainy": "⛈️",
  pouring: "🌧️",
  rainy: "🌦️",
  snowy: "❄️",
  "snowy-rainy": "🌨️",
  windy: "💨",
  "windy-variant": "💨",
  exceptional: "⚠️",
};

/** No sun after sunset (#822): the same weather by night. */
const NIGHT: Record<string, string> = { sunny: "🌙", partlycloudy: "🌙", rainy: "🌧️" };

export const weatherIcon = (condition: string | undefined, night = false): string => (night ? NIGHT[condition ?? ""] : undefined) ?? ICONS[condition ?? ""] ?? "🌡️";

/** The same as a picture: there is no sign for a moon behind a cloud, so it is one over the other. */
export const weatherMark = (condition: string | undefined, night = false): string | TemplateResult =>
  night && condition === "partlycloudy" ? html`<span style="position:relative">🌙<span style="position:absolute;left:36%;top:26%;font-size:.78em">☁️</span></span>` : weatherIcon(condition, night);

const DAY = 86400000;
const past = (a: number, b: number): number => (((a - b) % DAY) + DAY) % DAY;

/** Whether it is dark at a moment of the next days, by Home Assistant's sun. */
export function nightAt(hass: HomeAssistant | undefined, t = Date.now()): boolean {
  const sun = hass?.states["sun.sun"];
  const down = Date.parse(String(sun?.attributes.next_setting ?? ""));
  const up = Date.parse(String(sun?.attributes.next_rising ?? ""));
  if (!Number.isFinite(down) || !Number.isFinite(up)) return sun?.state === "below_horizon";
  return past(t, down) < past(up, down);
}
