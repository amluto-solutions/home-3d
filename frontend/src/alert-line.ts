// The one line about what is wrong (#811): the worst warning in words ("Water leak in the lounge"), how many more there
// are, and what "Show" does. The state row of the first screen turns into it; where there is no state row (a dashboard
// card), the 3D view shows the same line itself (components/alert-row.ts). Never both. Pure code, no DOM.
//
//   const line = alertLine(input.alerts)        input: the view's nowInput(); null: nothing is wrong
//   line.text, line.detail, line.tone           "danger": red (life and property), "warn": amber
//   translate(hass, "alert_more", { n: line.more })   "+2 more", when line.more > 0; line.all has every one, worst first
//   view.showNow(line.target)                   "Show": the room opens, the door or the device is marked

import type { NowInput, NowTarget } from "./now.ts";

export type AlertTone = "danger" | "warn";

/** A warning as nowInput() gives it. */
export type SaidAlert = NowInput["alerts"][number];

export interface AlertLine {
  text: string;
  detail: string;
  tone: AlertTone;
  /** How many others there are. */
  more: number;
  target: NowTarget;
  /** All of them, worst first; the first is the line itself. */
  all: SaidAlert[];
}

/** Worst first: what takes life, then what ruins the house, then what is only wrong. A module's own warning comes last. */
const ORDER = ["smoke", "co", "gas", "alarm", "water", "alarm_pending", "power_outage", "lock_jammed", "door_open_locked", "window_rain", "fridge_door", "contact_unavailable"];
const rank = (kind: string | undefined): number => {
  const i = ORDER.indexOf(kind ?? "");
  return i < 0 ? ORDER.length : i;
};

/** Whether a warning is about life or property (red) or can wait a little (amber). */
export function alertTone(kind: string | undefined): AlertTone {
  return rank(kind) <= ORDER.indexOf("alarm_pending") ? "danger" : "warn";
}

/** The warnings worst first, each sentence once: two sensors in one puddle are one leak. */
export function sortAlerts<A extends { kind?: string; text: string }>(alerts: readonly A[]): A[] {
  const seen = new Set<string>();
  return alerts
    .map((a, i) => ({ a, i }))
    .sort((x, y) => rank(x.a.kind) - rank(y.a.kind) || x.i - y.i)
    .map(({ a }) => a)
    .filter((a) => !seen.has(a.text) && !!seen.add(a.text));
}

/** The line for the state row; null when nothing is wrong. */
export function alertLine(alerts: readonly SaidAlert[] | null | undefined): AlertLine | null {
  const all = sortAlerts(alerts ?? []);
  const first = all[0];
  if (!first) return null;
  return { text: first.text, detail: first.detail ?? "", tone: alertTone(first.kind), more: all.length - 1, target: first, all };
}
