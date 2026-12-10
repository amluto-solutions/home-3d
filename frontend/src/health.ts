// Device health (#619): which placed devices need a look. A device has a low battery (a battery sensor of the same Home
// Assistant device below the set %, or a battery binary sensor that says "low"), has been unavailable or unknown for
// longer than the set minutes, or has an update entity with an update waiting (or installing). The battery sensors and
// update entities are linked to the placed entity through the entity registry (same device_id). Pure code, no DOM: the
// health layer (components/health-panel.ts) and the 3D view's pins read the report.

import type { HealthLimits } from "./health-pref.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export type { HealthLimits };
export type HealthKind = "unavailable" | "battery" | "update";

export interface HealthIssue {
  kind: HealthKind;
  /** The placed entity whose pin shows it. */
  entity: string;
  /** Its Home Assistant device (null: an entity without one). */
  device: string | null;
  /** The entity that reports it (the battery sensor, the update entity, or the placed entity itself). */
  source: string;
  /** Battery: the % (null: a binary "battery low" sensor). */
  level: number | null;
  /** Unavailable: since when (epoch ms; null when not known). */
  since: number | null;
  /** Update: it is installing now. */
  installing: boolean;
  /** Update: the version on offer. */
  version: string | null;
}

export interface HealthReport {
  /** Each placed entity with its issues, worst first. */
  byEntity: Map<string, HealthIssue[]>;
  /** One line per device (its worst issue first), sorted by severity. */
  list: HealthIssue[];
  counts: Record<HealthKind, number>;
  /** When an unavailable device will pass the minutes (epoch ms), so the view looks again then; null: none waits. */
  next: number | null;
  /** The battery sensors and update entities of the placed devices: a change of one redraws the layer. */
  watched: string[];
}

/** "unknown" is the normal state of these (never pressed, never fired): it is no fault. */
const UNKNOWN_OK = /^(button|input_button|event|image|scene|notify|tts|conversation|stt|wake_word)\./;

/** Unavailable, or unknown where that is not normal. */
export function isDown(st: HassEntity): boolean {
  return st.state === "unavailable" || (st.state === "unknown" && !UNKNOWN_OK.test(st.entity_id));
}

/** A battery sensor: % of charge (sensor) or "battery low" (binary sensor). */
function isBattery(st: HassEntity | undefined): boolean {
  if (!st || st.attributes.device_class !== "battery") return false;
  if (st.entity_id.startsWith("binary_sensor.")) return true;
  if (!st.entity_id.startsWith("sensor.")) return false;
  const unit = st.attributes.unit_of_measurement;
  return unit === undefined || unit === "%";
}

/**
 * The entities of each device, found in one pass over the entity registry and kept while it stays the same object (a
 * large home has thousands of entities; the registry object changes only when the registry does).
 */
const byDeviceCache = new WeakMap<object, Map<string, string[]>>();
export function entitiesByDevice(entities: NonNullable<HomeAssistant["entities"]>): Map<string, string[]> {
  let map = byDeviceCache.get(entities);
  if (!map) {
    map = new Map();
    for (const e of Object.values(entities)) {
      if (!e.device_id || !(e.entity_id.startsWith("sensor.") || e.entity_id.startsWith("binary_sensor.") || e.entity_id.startsWith("update."))) continue;
      let list = map.get(e.device_id);
      if (!list) map.set(e.device_id, (list = []));
      list.push(e.entity_id);
    }
    byDeviceCache.set(entities, map);
  }
  return map;
}

/** The battery sensors and update entities that belong with a placed entity: its device's, and the entity itself. */
export function linkedHealthEntities(hass: HomeAssistant, entity: string): { device: string | null; batteries: string[]; updates: string[] } {
  const device = hass.entities?.[entity]?.device_id ?? null;
  const ids = new Set([entity, ...(device && hass.entities ? (entitiesByDevice(hass.entities).get(device) ?? []) : [])]);
  const batteries: string[] = [];
  const updates: string[] = [];
  for (const id of ids) {
    if (id.startsWith("update.")) updates.push(id);
    else if (isBattery(hass.states[id])) batteries.push(id);
  }
  return { device, batteries, updates };
}

/** Severity order: unavailable first, then low batteries (emptiest first), then updates (installing last). */
const RANK: Record<HealthKind, number> = { unavailable: 0, battery: 1, update: 2 };

export function compareIssues(a: HealthIssue, b: HealthIssue): number {
  return (
    RANK[a.kind] - RANK[b.kind] ||
    // a binary "battery low" has no %: it sorts with an empty one
    (a.kind === "battery" ? (a.level ?? 0) - (b.level ?? 0) : 0) ||
    // the one down the longest first
    (a.kind === "unavailable" ? (a.since ?? 0) - (b.since ?? 0) : 0) ||
    (a.kind === "update" ? Number(a.installing) - Number(b.installing) : 0) ||
    a.entity.localeCompare(b.entity)
  );
}

/** What is wrong with one placed entity right now (worst first); `next` learns when a down device will count. */
export function healthOf(hass: HomeAssistant, entity: string, limits: HealthLimits, now: number, next?: { at: number | null }): HealthIssue[] {
  const st = hass.states[entity];
  if (!st) return [];
  const { device, batteries, updates } = linkedHealthEntities(hass, entity);
  const out: HealthIssue[] = [];
  const base = { entity, device, level: null, since: null, installing: false, version: null };
  if (isDown(st)) {
    const changed = Date.parse(st.last_changed ?? "");
    const since = Number.isFinite(changed) ? changed : null;
    const due = since === null ? now : since + limits.minutes * 60_000;
    if (due <= now) out.push({ ...base, kind: "unavailable", source: entity, since });
    else if (next && (next.at === null || due < next.at)) next.at = due;
  }
  let low: HealthIssue | null = null;
  for (const id of batteries) {
    const b = hass.states[id];
    if (!b || isDown(b)) continue;
    let issue: HealthIssue | null = null;
    if (b.entity_id.startsWith("binary_sensor.")) {
      if (b.state === "on") issue = { ...base, kind: "battery", source: id };
    } else {
      const v = Number(b.state);
      if (Number.isFinite(v) && v < limits.battery) issue = { ...base, kind: "battery", source: id, level: v };
    }
    if (issue && (!low || compareIssues(issue, low) < 0)) low = issue;
  }
  if (low) out.push(low);
  for (const id of updates) {
    const u = hass.states[id];
    if (!u || u.state !== "on") continue;
    const a = u.attributes;
    const installing = a.in_progress === true || typeof a.in_progress === "number";
    out.push({ ...base, kind: "update", source: id, installing, version: typeof a.latest_version === "string" ? a.latest_version : null });
    break;
  }
  return out.sort(compareIssues);
}

/** The report for the placed entities `ids` (several entities of one device are one line of the list). */
export function healthReport(hass: HomeAssistant, ids: Iterable<string>, limits: HealthLimits, now: number): HealthReport {
  const byEntity = new Map<string, HealthIssue[]>();
  const watched = new Set<string>();
  const next = { at: null as number | null };
  const lines = new Map<string, HealthIssue>();
  for (const id of new Set(ids)) {
    if (!hass.states[id]) continue;
    const linked = linkedHealthEntities(hass, id);
    for (const w of [...linked.batteries, ...linked.updates]) if (w !== id) watched.add(w);
    const issues = healthOf(hass, id, limits, now, next);
    if (!issues.length) continue;
    byEntity.set(id, issues);
    for (const issue of issues) {
      // one line per device and kind: a lamp and its plug of one device are not two low batteries
      const key = `${issue.device ?? issue.entity}|${issue.kind}`;
      const had = lines.get(key);
      if (!had || compareIssues(issue, had) < 0) lines.set(key, issue);
    }
  }
  const list = [...lines.values()].sort(compareIssues);
  const counts: Record<HealthKind, number> = { unavailable: 0, battery: 0, update: 0 };
  for (const issue of list) counts[issue.kind]++;
  return { byEntity, list, counts, next: next.at, watched: [...watched] };
}

/** The worst issue's kind per placed entity, for the pins' badges ("updating" while an update installs). */
export function healthBadges(report: HealthReport): Map<string, HealthKind | "updating"> {
  const out = new Map<string, HealthKind | "updating">();
  for (const [id, issues] of report.byEntity) {
    const worst = issues[0];
    out.set(id, worst.kind === "update" && worst.installing ? "updating" : worst.kind);
  }
  return out;
}
