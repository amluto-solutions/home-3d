// Warnings shown in 3D: smoke, gas, carbon monoxide and water sensors of a room, a triggered alarm,
// a window open while it rains, a power outage and (household feature) a fridge door standing open too long; modules
// add their own (a pool's pH far off). The rooms concerned pulse in the warning's colour.

import { areaEntities, entityAreaId, openingState, type OpeningEntities } from "./devices.ts";
import { translate, type I18nKey } from "./i18n.ts";
import { cleanName, inSentence } from "./names.ts";
import { zonesOf, type Building, type BuildingSettings } from "./model.ts";
import type { HomeAssistant } from "./types.ts";
import { stationRain, weatherEntity } from "./weather.ts";
import { isOutage } from "./outage.ts";
import { doorsOf, fridgeOpenTooLong } from "./household.ts";
import { itemKind } from "./item-kind.ts";
import { pointInPolygon } from "./model.ts";
import { leadsOutside } from "./geometry/outside.ts";
import { LEAK_COLOR, roomLiveSensors } from "./room-effects.ts";
import { iso } from "./text-direction.ts";

export { isOutage };

export type AlertKind = "smoke" | "gas" | "co" | "water" | "alarm" | "alarm_pending" | "window_rain" | "power_outage" | "fridge_door" | "contact_unavailable" | "lock_jammed" | "door_open_locked";

/** How long a contact must be unavailable before it is a warning: a restart of Home Assistant passes without one. */
export const UNAVAILABLE_AFTER = 10 * 60_000;

export interface Alert {
  /** One of the house's own kinds, or a module's ("pool_ph"). */
  kind: AlertKind | string;
  entity: string;
  /** Room and floor concerned; null for the whole house (an alarm). */
  roomId: string | null;
  floorId: string | null;
  /** A module's warning: its text and colour come with it. */
  text?: string;
  color?: [number, number, number];
  /** Shows at the top only, no room pulses (a pool's warning: the pool is outside). */
  quiet?: boolean;
  /** The window or door of the plan it is about: "Show" looks at it. */
  opening?: string;
  /**
   * When this activation of the warning began (ms, Home Assistant's `last_changed`), #138: a "for now" dismissal from
   * before it does not hide it. Unset where no entity time tells it (a module's warning, a voltage reading).
   */
  since?: number;
}

/** An entity's `last_changed` in ms (undefined when Home Assistant does not say). */
function changedAt(hass: HomeAssistant, id: string | null | undefined): number | undefined {
  const t = id ? Date.parse(hass.states[id]?.last_changed ?? "") : NaN;
  return Number.isFinite(t) ? t : undefined;
}

/** The latest of some entities' `last_changed`. */
function latestChange(hass: HomeAssistant, ids: (string | null | undefined)[]): number | undefined {
  const ts = ids.map((id) => changedAt(hass, id)).filter((t): t is number => t !== undefined);
  return ts.length ? Math.max(...ts) : undefined;
}

/** Entities the warnings come from; found once per registry. */
export interface AlertSources {
  rooms: { floorId: string; roomId: string; sensors: string[] }[];
  alarms: string[];
  weather: string | null;
  /** The entity that reports a power outage (#214). */
  outage: string | null;
  /** A weather station's rain sensor or rain rate, used instead of the weather entity (D407). */
  rain?: string | null;
  /** Sensors chosen by hand for a kind of warning, with their room (#817); they are not in `rooms`. */
  chosen?: { entity: string; kind: AlertKind; floorId: string | null; roomId: string | null }[];
  /** Household: the fridges with door sensors (their doors may not stand open too long). */
  fridges?: { floorId: string; roomId: string | null; furnitureId: string; ids: string[] }[];
}

export const RAIN_STATES = new Set(["rainy", "pouring", "lightning-rainy", "hail", "snowy-rainy"]);

/** What a sensor chosen by hand warns of (#817): one whose integration gives it no device class. */
export const HAND_KINDS = ["smoke", "co", "gas", "water"] as const;
/** States of such a sensor that mean "it has gone off" (a binary sensor's "on", a text sensor's words). */
const RAISED = new Set(["on", "true", "detected", "alarm", "alert", "triggered", "wet", "leak", "smoke", "fire", "problem"]);

const CLASS_KIND: Record<string, AlertKind> = { smoke: "smoke", gas: "gas", carbon_monoxide: "co", moisture: "water" };

/** Warning sensors per room, alarm panels and the weather entity (the chosen one, else the first; none without the rain warning). */
export function alertSources(hass: HomeAssistant, building: Building, weatherId?: string | null): AlertSources {
  const rooms: AlertSources["rooms"] = [];
  const byHand = (building.settings.alert_sensors ?? []).filter((s) => HAND_KINDS.includes(s.kind) && !!hass.states[s.entity]);
  const own = new Set(byHand.map((s) => s.entity));
  for (const floor of building.floors) {
    for (const room of floor.rooms) {
      // smoke, gas and CO from the room's area; leak sensors as the room effects find them (placed, chosen, #10)
      const others = areaEntities(hass, room.area_id).filter((id) => {
        const kind = id.startsWith("binary_sensor.") ? CLASS_KIND[String(hass.states[id]?.attributes.device_class)] : undefined;
        return !!kind && kind !== "water";
      });
      const sensors = [...others, ...roomLiveSensors(hass, floor, room, "leak")].filter((id) => !own.has(id));
      if (sensors.length) rooms.push({ floorId: floor.id, roomId: room.id, sensors });
    }
  }
  const ids = Object.keys(hass.states);
  const weather = building.settings.rain_warning === false ? null : weatherEntity(hass, weatherId ?? building.settings.weather_entity);
  const outage = building.settings.outage_entity && hass.states[building.settings.outage_entity] ? building.settings.outage_entity : null;
  const fridges = building.floors.flatMap((floor) =>
    floor.furniture
      .filter((f) => itemKind(f.type) === "fridge" && doorsOf(f).length)
      .map((f) => ({ floorId: floor.id, roomId: floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([f.x, f.z], r.points))?.id ?? null, furnitureId: f.id, ids: doorsOf(f) })),
  );
  const rainId = building.settings.rain_warning === false ? null : building.settings.rain_entity;
  const rain = rainId && hass.states[rainId] ? rainId : null;
  const chosen = byHand.map((s) => ({ entity: s.entity, kind: s.kind, ...sensorRoom(hass, building, s.entity) }));
  return { rooms, alarms: ids.filter((id) => id.startsWith("alarm_control_panel.")), weather, outage, rain, fridges, ...(chosen.length ? { chosen } : {}) };
}

/** The room a sensor is in: where it is placed, else its area; nulls when the plan has neither. */
function sensorRoom(hass: HomeAssistant, building: Building, entity: string): { floorId: string | null; roomId: string | null } {
  for (const floor of building.floors) {
    const p = floor.placements.find((x) => x.entity_id === entity);
    const room = p && floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([p.x, p.z], r.points));
    if (room) return { floorId: floor.id, roomId: room.id };
  }
  const area = entityAreaId(hass, entity);
  for (const floor of area ? building.floors : []) {
    const room = floor.rooms.find((r) => r.area_id === area);
    if (room) return { floorId: floor.id, roomId: room.id };
  }
  return { floorId: null, roomId: null };
}

/** Whether a sensor chosen by hand has gone off. */
export function handAlarm(settings: Pick<BuildingSettings, "alert_sensors">, st: { entity_id: string; state: string } | undefined): boolean {
  return !!st && RAISED.has(st.state.trim().toLowerCase()) && !!settings.alert_sensors?.some((s) => s.entity === st.entity_id && HAND_KINDS.includes(s.kind));
}

/** Entities whose state changes may raise or clear a warning. */
export function alertEntities(sources: AlertSources): string[] {
  return [...sources.rooms.flatMap((r) => r.sensors), ...(sources.chosen ?? []).map((c) => c.entity), ...sources.alarms, ...(sources.weather ? [sources.weather] : []), ...(sources.outage ? [sources.outage] : []), ...(sources.rain ? [sources.rain] : []), ...(sources.fridges ?? []).flatMap((f) => f.ids)];
}

/** The active warnings, rooms first, then the house-wide alarm. */
export function findAlerts(hass: HomeAssistant, building: Building, sources: AlertSources, links: Map<string, OpeningEntities>): Alert[] {
  const out: Alert[] = [];
  for (const r of sources.rooms) {
    for (const id of r.sensors) {
      const st = hass.states[id];
      if (st?.state !== "on") continue;
      // a leak sensor picked for the room may have no class of its own
      out.push({ kind: CLASS_KIND[String(st.attributes.device_class)] ?? "water", entity: id, roomId: r.roomId, floorId: r.floorId, since: changedAt(hass, id) });
    }
  }
  for (const c of sources.chosen ?? []) {
    if (handAlarm(building.settings, hass.states[c.entity])) out.push({ kind: c.kind, entity: c.entity, roomId: c.roomId, floorId: c.floorId, since: changedAt(hass, c.entity) });
  }
  // a weather station of its own answers first; without one the weather entity's condition counts
  const station = sources.rain ? stationRain(hass, sources.rain) : null;
  const raining = station !== null ? station > 0 : !!sources.weather && RAIN_STATES.has(hass.states[sources.weather]?.state ?? "");
  if (raining) {
    for (const floor of building.floors) {
      for (const o of floor.openings) {
        // rain comes in from outside only: a glazed sliding door between two rooms is drawn as a window too (#679)
        if (o.type !== "window" || o.rain_ignore || !leadsOutside(floor, o)) continue;
        const link = links.get(o.id);
        if (!link) continue;
        const s = openingState(hass, link, "window");
        if (s.open < 0.5 && s.tilt < 0.5 && s.open2 < 0.5 && s.tilt2 < 0.5) continue;
        // since the window's sensors last changed (opened, tilted); the rain's own changes do not count: a rain rate or
        // a weather condition moves all the time
        const since = latestChange(hass, [link.contact, link.tilt, link.contact2, link.tilt2, link.motor]);
        out.push({ kind: "window_rain", entity: link.contact ?? link.tilt ?? link.contact2 ?? link.motor ?? o.id, roomId: o.room_id, floorId: floor.id, opening: o.id, since });
      }
    }
  }
  if (sources.outage && isOutage(hass.states[sources.outage])) {
    // a reported state (on battery, off) began at its last change; a voltage reading changes all the time: no time
    const numeric = Number.isFinite(Number(hass.states[sources.outage]?.state));
    out.push({ kind: "power_outage", entity: sources.outage, roomId: null, floorId: null, since: numeric ? undefined : changedAt(hass, sources.outage) });
  }
  // a window or door contact that has been unavailable for a while (switched on in ⚙ House): the opening would look
  // shut although nobody knows – an empty battery, out of radio reach
  if (building.settings.alert_unavailable) {
    const now = Date.now();
    const seen = new Set<string>();
    for (const floor of building.floors) {
      for (const o of floor.openings) {
        const link = links.get(o.id);
        if (!link) continue;
        for (const id of [link.contact, link.tilt, link.contact2, link.tilt2]) {
          if (!id || seen.has(id)) continue;
          const st = hass.states[id];
          if (!st || (st.state !== "unavailable" && st.state !== "unknown")) continue;
          const since = Date.parse(st.last_changed ?? "");
          if (Number.isFinite(since) && now - since < UNAVAILABLE_AFTER) continue;
          seen.add(id);
          out.push({ kind: "contact_unavailable", entity: id, roomId: o.room_id, floorId: floor.id, opening: o.id, since: Number.isFinite(since) ? since : undefined });
        }
      }
    }
  }
  // a door's smart lock that is jammed, or locked while its door stands open (the bolt out, the door will not shut, #622)
  for (const floor of building.floors) {
    for (const o of floor.openings) {
      const link = links.get(o.id);
      if (!link?.lock) continue;
      const look = openingState(hass, link, o.type).lock;
      if (look === "jammed") out.push({ kind: "lock_jammed", entity: link.lock, roomId: o.room_id, floorId: floor.id, opening: o.id, since: changedAt(hass, link.lock) });
      else if (look === "open_locked") out.push({ kind: "door_open_locked", entity: link.lock, roomId: o.room_id, floorId: floor.id, opening: o.id, since: latestChange(hass, [link.lock, link.contact, link.contact2]) });
    }
  }
  // Household: a fridge door open longer than its limit
  for (const fr of sources.fridges ?? []) {
    const f = building.floors.find((x) => x.id === fr.floorId)?.furniture.find((m) => m.id === fr.furnitureId);
    const door = f ? fridgeOpenTooLong(f, hass) : null;
    if (door) out.push({ kind: "fridge_door", entity: door, roomId: fr.roomId, floorId: fr.floorId, since: changedAt(hass, door) });
  }
  for (const id of sources.alarms) {
    const state = hass.states[id]?.state;
    if (state === "triggered") out.push({ kind: "alarm", entity: id, roomId: null, floorId: null, since: changedAt(hass, id) });
    else if (state === "pending") out.push({ kind: "alarm_pending", entity: id, roomId: null, floorId: null, since: changedAt(hass, id) });
  }
  return out;
}

/** Colour a room pulses in (0..1 channels); a module's warning brings its own. */
export function alertColor(a: Pick<Alert, "kind" | "color">): [number, number, number] {
  if (a.color) return a.color;
  switch (a.kind) {
    case "water":
      return [0.2, 0.6, 1];
    case "window_rain":
      return [0.35, 0.72, 1];
    case "alarm_pending":
      return [1, 0.62, 0.2];
    case "power_outage":
      return [1, 0.78, 0.2];
    case "fridge_door":
      return [0.45, 0.85, 1];
    case "contact_unavailable":
      return [0.72, 0.62, 1];
    case "door_open_locked":
      return [1, 0.69, 0.18];
    default:
      return [1, 0.2, 0.25];
  }
}

/** The colour a warning tints its room's floor in: a leak turns the floor red (#10), the others use their own colour. */
export function alertTint(a: Pick<Alert, "kind" | "color">): [number, number, number] {
  return a.kind === "water" && !a.color ? LEAK_COLOR : alertColor(a);
}

/** A warning as a person says it: "Water leak in the lounge". The sensor's name is not in it (alertDetail). */
export function alertText(hass: HomeAssistant | undefined, building: Building, a: Alert): string {
  const room = a.roomId ? building.floors.flatMap((f) => zonesOf(f)).find((r) => r.id === a.roomId)?.name : null;
  // a module's warning brings its text
  const what = a.text ?? translate(hass, `alert_say_${a.kind}` as I18nKey);
  if (!room) return what;
  return a.text !== undefined ? `${iso(room)} · ${what}` : translate(hass, "alert_say_in", { what, room: inSentence(hass, room) });
}

/** The name of the device behind a warning, where it says more than the warning does ("Tank sensor"); "" else, or when the home leaves names out. */
export function alertDetail(hass: HomeAssistant | undefined, building: Building, a: Alert): string {
  if (!hass?.states[a.entity] || a.text !== undefined || building.settings.alert_names === false) return "";
  const room = building.floors.flatMap((f) => zonesOf(f)).find((r) => r.id === a.roomId)?.name;
  const name = cleanName(hass, a.entity, { plan: building, room });
  // "Water sensor", "Water leak": the warning says it already
  const said = alertText(hass, building, a).toLowerCase();
  return !name || name === cleanName(hass, a.entity, { room: name }) || name.toLowerCase().split(/\s+/).every((w) => said.includes(w)) ? "" : name;
}

// ---------------------------------------------------------------- dismissed warnings (#138)

/** A warning by its kind and entity, as the plan keeps a dismissed one. */
export interface AlertRef {
  kind: string;
  entity: string;
}

/** A warning dismissed "for now" at `at` (ms): it hides that warning only while its activation began at or before then. */
export interface AlertSnooze extends AlertRef {
  at: number;
}

/** Warnings about life and property: they may be dismissed "for now" only, never ignored for good. */
export const SAFETY_ALERTS: ReadonlySet<string> = new Set(["smoke", "co", "gas", "water", "alarm", "alarm_pending"]);

/** The house's own kinds of warning (the rest come from modules). */
export const HOUSE_ALERTS: ReadonlySet<string> = new Set<AlertKind>(["smoke", "gas", "co", "water", "alarm", "alarm_pending", "window_rain", "power_outage", "fridge_door", "contact_unavailable", "lock_jammed", "door_open_locked"]);

/** Whether a warning of this kind may be ignored for good (all but the safety ones). */
export function mayIgnoreAlert(kind: string): boolean {
  return !SAFETY_ALERTS.has(kind);
}

export const alertKey = (a: AlertRef): string => `${a.kind}:${a.entity}`;

/** One "for now" dismissal: its warning plus the moment. */
export const snoozeKey = (s: AlertSnooze): string => `${alertKey(s)}@${s.at}`;

/** Whether a "for now" dismissal still covers this warning: the same activation (it began at or before the dismissal). */
function snoozeCovers(s: AlertSnooze, a: AlertRef & { since?: number }): boolean {
  return a.since === undefined || a.since <= s.at;
}

/**
 * The warnings the banner and the rooms show: without the ones dismissed for now – only while it is the same activation,
 * so a warning that cleared and fired again shows whether or not anyone saw it clear – and without the ones ignored for
 * good (never a safety warning, whatever the plan says). Needs no memory: every screen decides the same from the plan
 * and Home Assistant's states.
 */
export function shownAlerts<A extends AlertRef & { since?: number }>(alerts: A[], settings: Pick<BuildingSettings, "alert_snoozed" | "alert_ignored">): A[] {
  const snoozed = settings.alert_snoozed ?? [];
  const ignored = settings.alert_ignored ?? [];
  if (!snoozed.length && !ignored.length) return alerts;
  const byKey = new Map(snoozed.map((x) => [alertKey(x), x] as const));
  const gone = new Set(ignored.filter((r) => mayIgnoreAlert(r.kind)).map(alertKey));
  return alerts.filter((a) => {
    const key = alertKey(a);
    if (gone.has(key)) return false;
    const s = byKey.get(key);
    return !s || !snoozeCovers(s, a);
  });
}

/**
 * The "for now" dismissals that no longer hide anything: their warning is gone, or it is a later activation. Only
 * tidying – the plan keeps fewer entries; showing a fired-again warning does not depend on it.
 */
export function clearedSnoozes(snoozed: readonly AlertSnooze[] | undefined, active: readonly (AlertRef & { since?: number })[]): AlertSnooze[] {
  if (!snoozed?.length) return [];
  const on = new Map(active.map((a) => [alertKey(a), a] as const));
  return snoozed.filter((s) => {
    const a = on.get(alertKey(s));
    return !a || !snoozeCovers(s, a);
  });
}

/**
 * The plan's dismissal lists after "dismiss for now" or "for good" on a warning (a safety warning: for now only). A
 * "for now" is stamped no earlier than the warning's own start, so a screen whose clock runs behind Home Assistant's
 * still hides the warning it dismissed.
 */
export function dismissAlert(settings: Pick<BuildingSettings, "alert_snoozed" | "alert_ignored">, a: AlertRef & { since?: number }, forGood: boolean, now: number): Pick<BuildingSettings, "alert_snoozed" | "alert_ignored"> {
  const ref = { kind: a.kind, entity: a.entity };
  const key = alertKey(ref);
  const snoozed = (settings.alert_snoozed ?? []).filter((s) => alertKey(s) !== key);
  const ignored = (settings.alert_ignored ?? []).filter((r) => alertKey(r) !== key);
  if (forGood && mayIgnoreAlert(a.kind)) return { alert_snoozed: snoozed, alert_ignored: [...ignored, ref] };
  return { alert_snoozed: [...snoozed, { ...ref, at: Math.max(now, a.since ?? 0) }], alert_ignored: ignored };
}

/** The ignored list without one warning (undo of "for good"). */
export function restoreAlert(ignored: readonly AlertRef[] | undefined, a: AlertRef): AlertRef[] {
  return (ignored ?? []).filter((r) => alertKey(r) !== alertKey(a));
}
