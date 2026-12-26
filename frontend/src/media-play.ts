// The one main button of a TV or a speaker (#833), the same on its card (components/media-card.ts) and in its controls
// (components/device-sheet.ts): turn on, play or pause. A TV that is on without anything to play or to pause can only be
// turned off; art mode and inputs are never touched.

import { isUnavailable } from "./devices.ts";
import type { I18nKey } from "./i18n.ts";
import type { TvInfo } from "./tv-remote.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export type MediaAct = "on" | "off" | "play" | "pause";
/** What a player can do (Home Assistant's supported_features). */
const PAUSE = 1;
const TURN_ON = 128;
const PLAY = 16384;
export const ACT_KEYS: Record<MediaAct, I18nKey> = { on: "tv_on", off: "tv_off", play: "media_play_head", pause: "dp_vac_pause" };

const resting = (st: HassEntity): boolean => st.state === "off" || st.state === "standby";

/** What the main button does now; null: there is nothing to press. A player that does not say what it can do gets its button. */
export function mainAct(st: HassEntity | undefined, tv = false): MediaAct | null {
  if (!st || isUnavailable(st)) return null;
  const f = st.attributes.supported_features;
  const can = (bit: number) => typeof f !== "number" || (f & bit) !== 0;
  if (resting(st)) return tv || can(TURN_ON) ? "on" : can(PLAY) ? "play" : null;
  if (st.state === "playing" && can(PAUSE)) return "pause";
  // one that can pause and does not say "play" (an Echo) resumes all the same (#400)
  if (st.state === "paused" || (!tv && st.state !== "playing")) return can(PLAY) || can(PAUSE) ? "play" : tv ? "off" : null;
  return tv ? "off" : null;
}

/** The same for a TV, from what all its players say together (tv-remote.ts); `state`: what it is after the last press. */
export function tvAct(tv: Pick<TvInfo, "on" | "power" | "calls" | "state">, state = tv.state): MediaAct | null {
  if (!tv.on) return tv.power ? "on" : null;
  if (tv.calls.play_pause && (state === "playing" || state === "paused")) return state === "playing" ? "pause" : "play";
  return tv.power ? "off" : null;
}

/** Play and pause by their own services: an Echo ignores play_pause, but resumes with it alone (#400). */
export function playService(st: HassEntity | undefined, play: boolean): string {
  const f = st?.attributes.supported_features;
  return !play ? "media_pause" : typeof f !== "number" || f & PLAY ? "media_play" : "media_play_pause";
}

/** Whom a command goes to: a group of Home Assistant passes it on by itself, two speakers without one each get it. */
export function commanded(hass: HomeAssistant, ids: readonly string[]): string[] {
  const group = hass.states[ids[0]]?.attributes.group_members;
  return Array.isArray(group) && ids.every((id) => group.includes(id)) ? [ids[0]] : [...ids];
}
/** For a service call: one player as before, several as a list. */
export const target = (ids: readonly string[]): string | string[] => (ids.length === 1 ? ids[0] : [...ids]);
