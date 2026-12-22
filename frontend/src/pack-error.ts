// What the page says when a pack cannot be fetched, checked or installed (the backend's refusals by code).

import { translate, type I18nKey } from "./i18n.ts";
import { formatTime, timeStyleOf } from "./time-text.ts";
import type { HomeAssistant } from "./types.ts";

/** The text of a refusal; `rate_limited` carries the time (in seconds) from which GitHub answers again. */
export function packErrorText(hass: HomeAssistant | undefined, err: unknown): string {
  const { code, message } = (err ?? {}) as { code?: string; message?: string };
  if (code === "rate_limited") return translate(hass, "pack_error_rate_limited", { time: formatTime(new Date(Number(message) * 1000), timeStyleOf(hass)) });
  const detail = message ?? String(err);
  const key = `pack_error_${code}` as I18nKey;
  const text = translate(hass, key, { detail });
  return text === key ? translate(hass, "pack_error_other", { detail }) : text;
}
