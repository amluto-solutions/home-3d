// The words and the deeds of "What's going on?" (now.ts, components/now-list.ts), in the user's language: shared by the
// view bar of the panel (components/view-bar.ts) and the card's phone view (components/phone-shell.ts).

import type { NowLabels } from "./components/now-list.ts";
import { callServiceSafe } from "./failure.ts";
import { formatNumber, translate, type I18nKey } from "./i18n.ts";
import type { NowAction, NowWords } from "./now.ts";
import type { HomeAssistant } from "./types.ts";

export function nowWords(hass: HomeAssistant): NowWords {
  const t = (key: I18nKey) => translate(hass, key);
  const n = (one: I18nKey, many: I18nKey) => (count: number) => t(count === 1 ? one : many).replace("{n}", String(count));
  return {
    open: n("now_open_one", "now_open"),
    tilted: t("now_tilted"),
    unlocked: n("now_unlocked_one", "now_unlocked"),
    home: t("now_home"),
    away: t("now_away"),
    nobodyHome: t("now_nobody"),
    notKnown: t("now_not_known"),
    lights: n("now_lights_one", "now_lights"),
    events: n("now_events_one", "now_events"),
    energyUse: t("energy_consumption"),
    energySolar: t("energy_solar"),
    energyGrid: t("energy_grid_import"),
    energyFeed: t("energy_grid_export"),
    battery: t("now_battery"),
    charging: t("wallbox_charging"),
    carAway: t("now_car_away"),
    calm: t("now_calm"),
    calmDetail: t("now_calm_detail"),
    watts: (w) => (Math.abs(w) >= 1000 ? `${formatNumber(hass, w / 1000, 1)} kW` : `${Math.round(w)} W`),
    health: n("now_health_one", "now_health"),
  };
}

export function nowLabels(hass: HomeAssistant): NowLabels {
  const t = (key: I18nKey) => translate(hass, key);
  return {
    title: t("now_title"),
    close: t("close"),
    lightsOff: t("now_lights_off"),
    lock: t("now_lock"),
    check: t("now_check"),
    checkHint: t("now_check_hint"),
    next: t("now_next"),
    done: t("now_done"),
    checkDone: t("now_check_done"),
    checkNothing: t("now_check_nothing"),
    windowHint: t("now_window_hint"),
    allLightsOff: t("now_all_lights_off"),
    hide: t("now_hide"),
  };
}

/** Does what a line of the list offers: locks the locks, or switches the lights off. */
export function nowAct(hass: HomeAssistant | undefined, action: NowAction): void {
  if (!hass || !action.entities.length) return;
  const failed = (error: string) => translate(hass, "service_failed", { error });
  if (action.kind === "lock") callServiceSafe(hass, "lock", "lock", { entity_id: action.entities }, failed);
  else callServiceSafe(hass, "homeassistant", "turn_off", { entity_id: action.entities }, failed);
}
