// "This device > Screen > At rest" (#815): when this screen becomes a picture and what it shows then. Kept on this device.

import { REST_AFTER, REST_AFTER_DEFAULT, REST_AFTER_KEY, REST_DARK_KEY, REST_DRIFT_KEY, REST_KEY, REST_NIGHT_DEFAULT, REST_NIGHT_KEY, REST_NIGHT_MIN, REST_WORDS_KEY, restNight, thisTablet } from "../rest-state.ts";
import type { Setting, SettingsEnv } from "./registry.ts";
import { deviceChoice, deviceSwitch } from "./view-settings.ts";

/** A tablet rests by itself, any other screen when it was switched on here. */
const rests = (env: SettingsEnv): boolean => {
  const own = env.prefs.get(REST_KEY);
  return own === null ? thisTablet() : own === "1";
};

export const REST: Setting[] = [
  { ...deviceSwitch("rest", "screen", "rest", REST_KEY, false, "st_rest", "st_rest_hint"), read: rests },
  ...[
    deviceChoice("rest_after", "screen", "rest", REST_AFTER_KEY, REST_AFTER, REST_AFTER_DEFAULT, "st_rest_after", REST_AFTER.map((value) => ({ value, label: value, raw: true }))),
    {
      id: "rest_night",
      section: "screen",
      card: "rest",
      scope: "device",
      permission: "everyone",
      label: "st_rest_night",
      hint: "st_rest_night_hint",
      control: { kind: "range", min: REST_NIGHT_MIN, max: 100, step: 5 },
      default: REST_NIGHT_DEFAULT,
      prefKeys: [REST_NIGHT_KEY],
      read: (env) => restNight(env.prefs.get(REST_NIGHT_KEY)),
      write: (env, v) => env.prefs.set(REST_NIGHT_KEY, String(restNight(String(v)))),
    } as Setting<number>,
    deviceSwitch("rest_dark", "screen", "rest", REST_DARK_KEY, true, "st_rest_dark", "st_rest_dark_hint"),
    deviceSwitch("rest_words", "screen", "rest", REST_WORDS_KEY, true, "st_rest_words", "st_rest_words_hint"),
    deviceSwitch("rest_drift", "screen", "rest", REST_DRIFT_KEY, true, "st_rest_drift", "st_rest_drift_hint"),
  ].map((s) => ({ ...s, visible: rests }) as Setting),
];
