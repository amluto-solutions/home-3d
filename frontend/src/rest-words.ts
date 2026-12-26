// The words of a wall at rest (#815, components/rest-view.ts): how dark the picture is, where the words stand and the most
// useful two sentences of now. Pure, no DOM; the panel's part is rest-state.ts.

import { sortAlerts } from "./alert-line.ts";
import type { HouseholdItem } from "./household.ts";
import type { I18nKey } from "./i18n.ts";
import type { NowInput } from "./now.ts";
import type { RestFacts, RestPrefs } from "./rest-state.ts";
import { iso } from "./text-direction.ts";

// ---------------------------------------------------------------------------------------------------- night

const ramp = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** The evening's share of the night: the sun is down, people are up. */
const EVENING = 0.25;

/** 0 by day, a little once the sun is down, 1 from 23:00 to 6:00; `hour` with its minutes as a fraction. `sunUp` null: not known, the clock alone. */
export function nightLevel(sunUp: boolean | null, hour: number): number {
  if (sunUp) return 0;
  const deep = hour >= 12 ? ramp(hour, 22, 23) : 1 - ramp(hour, 6, 7);
  const down = sunUp === false || hour >= 20 || hour < 7;
  return down ? Math.max(EVENING, deep) : 0;
}

/** The picture's brightness (1: as it is) at a night level. */
export const restBrightness = (level: number, night: number): number => 1 - level * (1 - night);

/** Late: the lights that are on, an open lock are worth a word. */
export const isLate = (hour: number): boolean => hour >= 21.5 || hour < 5;

/** The clock alone: late at night, the owner wants it, and no light is on where the tablet hangs (the whole house while no room is known). */
export function clockAlone(p: Pick<RestPrefs, "dark">, level: number, lights: NowInput["lights"], roomId: string | null): boolean {
  if (!p.dark || level < 1) return false;
  const near = roomId ? lights.filter((l) => l.roomId === roomId) : [];
  return !(near.length ? near : lights).some((l) => l.count > 0);
}

/** Where the words stand in a minute: a few pixels round their place, so no part of the screen wears out. One step is 1 to 3 px. */
export function wander(minute: number, reach = 14): { x: number; y: number } {
  return { x: Math.round(reach * Math.sin(minute * 0.19)), y: Math.round(reach * 0.7 * Math.sin(minute * 0.13 + 1)) };
}

// ---------------------------------------------------------------------------------------------------- sentences

export interface RestLine {
  /** `warn` a warning, `on` something is on or open, `plain` good to know. */
  tone: "warn" | "on" | "plain";
  text: string;
}

export interface RestWords {
  t: (key: I18nKey, vars?: Record<string, string | number>) => string;
}

const ONE_OPEN = { window: "rest_open_window", roof_window: "rest_open_window", door: "rest_open_door", garage: "rest_open_garage" } as const;

/** "Kitchen: 2 lights on". */
const at = (w: RestWords, place: string, what: string) => (place ? w.t("rest_at", { place: iso(place), what }) : what);

/**
 * The two most useful sentences of now, none when nothing is: a warning; what is open; a lock that is open and lights that
 * are on when it is late or nobody is home; bins to put out; a machine that has finished; the household's other jobs.
 * What is on or open stands above what is good to know.
 */
export function restLines(i: NowInput, h: Pick<RestFacts, "items" | "bins">, when: { late: boolean; nobody: boolean }, w: RestWords, max = 2): RestLine[] {
  const out: RestLine[] = [];
  const add = (tone: RestLine["tone"], text: string) => text && !out.some((l) => l.text === text) && out.push({ tone, text });
  for (const a of sortAlerts(i.alerts)) add("warn", a.text);

  const seen = new Set<string>();
  // a window named by its warning (open in the rain) is not named twice
  const warned = new Set(i.alerts.map((a) => a.entity));
  const open = i.openings.filter((o) => (o.open || o.tilted) && !warned.has(o.entity) && !seen.has(o.id) && !!seen.add(o.id));
  if (open.length === 1) {
    const o = open[0];
    add("on", at(w, o.room, w.t(ONE_OPEN[o.kind])));
  } else if (open.length) {
    const kinds = new Set(open.map((o) => (o.kind === "roof_window" ? "window" : o.kind)));
    add("on", w.t(kinds.size > 1 || kinds.has("garage") ? "now_open" : kinds.has("window") ? "rest_open_windows" : "rest_open_doors", { n: open.length }));
  }

  const watch = when.late || when.nobody;
  if (watch && i.unlocked.length) add("on", i.unlocked.length === 1 ? w.t("rest_unlocked", { name: iso(i.unlocked[0].name) }) : w.t("now_unlocked", { n: i.unlocked.length }));

  const lit = i.lights.filter((l) => l.count > 0);
  const lights = lit.reduce((n, l) => n + l.count, 0);
  if (watch && lights) add("on", at(w, lit.length === 1 ? lit[0].room : "", w.t(lights === 1 ? "now_lights_one" : "now_lights", { n: lights })));

  // a bin glows from the evening before (the hour set in the house) until it is out or the lorry came
  const glows = (name: string) => h.items.some((it) => it.hot && it.icon === "trash-can-outline" && it.text.startsWith(name));
  const bins = h.bins.filter((b) => !b.icon && !b.out && b.days >= 0 && b.days <= 1 && glows(b.name));
  for (const [days, key] of [[0, "rest_bins_today"], [1, "rest_bins"]] as const) {
    const names = [...new Set(bins.filter((b) => b.days === days).map((b) => iso(b.name)))];
    if (names.length) add("plain", w.t(key, { names: names.join(", ") }));
  }
  // a bin that is put out has the same sign as a finished machine
  const isOut = (it: HouseholdItem) => h.bins.some((b) => b.out && it.text.startsWith(b.name));
  for (const it of h.items) if (it.icon === "check-circle-outline" && !isOut(it)) add("plain", it.text);
  for (const it of h.items) if (it.hot && it.icon !== "trash-can-outline") add("plain", it.text);

  const best = out.slice(0, max);
  const rank = { warn: 0, on: 1, plain: 2 };
  return best.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
