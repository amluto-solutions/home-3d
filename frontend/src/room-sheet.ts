// What the sheet of an open room holds (#805), as plain lists: its lamps as one, a tile for what is on or can be set,
// and the rest folded away. The order an editor chose (panel-layout.ts) counts first: pinned things stand on top, and so
// does a group that was moved above the lights. No drawing here and no texts: components/room-panel.ts has both.

import { coverControls, entityAreaId, isUnavailable, kindOf, type DeviceKind } from "./devices.ts";
import { isWay, tvRest } from "./media-groups.ts";
import type { PanelLayout } from "./model.ts";
import { cleanName } from "./names.ts";
import { groupOrder, panelGroup, sortByOrder, type PanelGroup } from "./panel-layout.ts";
import { matters, RUNNING_W } from "./room-show.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

/** One lamp of the list; a group of lamps is one, with its bulbs inside. */
export interface Lamp {
  id: string;
  /** The name of several lamps numbered through (joinNumbered). */
  name?: string;
  /** The bulbs of a group that the room lists; empty for a lamp. */
  bulbs: string[];
}

export interface TvOf {
  id: string;
  on: boolean;
}

/** What a tile stands for; "covers" is all blinds of the room in one. */
export type TileKind = DeviceKind | "tv" | "printer" | "covers";

export interface Tile {
  /** Its first entity; a TV's or printer's own id. */
  id: string;
  kind: TileKind;
  /** Every entity it stands for. */
  ids: string[];
}

export interface RoomSheet {
  /** Above the lights: what an editor pinned or moved there. */
  top: Tile[];
  /** Each light, without the ones not reachable. */
  lamps: Lamp[];
  /** Groups that are all lights of the room: the dimmer stands for them. */
  whole: string[];
  tiles: Tile[];
  /** Behind the last line, in this order. */
  rest: { cameras: string[]; others: Tile[]; sensors: string[] };
  /** The motion sensors that belong to a camera: they are said with its picture. */
  sees: ReadonlyMap<string, string[]>;
  /** Not reachable, one id a device. */
  away: string[];
}

export interface SheetInput {
  hass: HomeAssistant;
  /** What the room lists, scenes left out. */
  ids: readonly string[];
  layout?: PanelLayout | null;
  /** The room's and its area's name and the area: a group with that name is all lights of the room. */
  places: readonly string[];
  area?: string | null;
  tvs?: readonly TvOf[];
  /** Printers with the entities that belong to them. */
  printers?: readonly { id: string; ids: readonly string[]; on: boolean }[];
  /** What stands in the plan: of a camera's streams that one is shown. */
  placed?: ReadonlySet<string>;
  /** A machine of the plan (washer, fridge …) behind a plug or meter, with its power sensor. */
  machines?: ReadonlyMap<string, { power: string | null }>;
  /** Things that have a tile already, in their order: they keep it while the room is open, so nothing moves under a finger. */
  stay?: { tiles: readonly string[]; lamps: readonly string[] };
}

/** As many tiles as a look takes in; what is less urgent waits behind the last line. */
export const MAX_TILES = 6;

const BIG_COVER = /^(garage|gate|door)$/;

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The lamps of a room with the bulbs of a group inside it, and the groups that are the whole room. */
export function lampsOf(hass: HomeAssistant, ids: readonly string[], places: readonly string[] = [], area: string | null = null): { lamps: Lamp[]; whole: string[] } {
  const names = new Set(places.map(squash).filter(Boolean));
  const label = (id: string) => String(hass.states[id]?.attributes.friendly_name ?? "");
  const others = (id: string) => ids.filter((x) => x !== id);
  /** The members Home Assistant tells: by id, or by name (a Hue room). */
  const members = (id: string): string[] | null => {
    const a = hass.states[id]?.attributes ?? {};
    const own = strings(a.entity_id);
    if (own.length) return own.filter((x) => x !== id);
    const said = strings(a.lights);
    if (said.length) return others(id).filter((x) => said.includes(label(x)));
    return null;
  };
  // all lamps of the room in one that do not tell which they are: a helper with the room's name, a Hue room of its area
  const named = (id: string) => {
    const e = hass.entities?.[id];
    const hue = /^(room|zone)$/i.test(hass.devices?.[e?.device_id ?? ""]?.model ?? "") || hass.states[id]?.attributes.is_hue_group === true;
    return (hue && !!area && entityAreaId(hass, id) === area) || ((hue || e?.platform === "group") && names.has(squash(label(id))));
  };
  const groups = ids.map((id) => ({ id, m: members(id), named: named(id) })).filter((g) => g.m?.length || g.named);
  const isGroup = new Set(groups.map((g) => g.id));
  const plain = ids.filter((id) => !isGroup.has(id));
  const whole: string[] = [];
  const inside = new Map<string, string[]>();
  const taken = new Set<string>();
  for (const g of [...groups].sort((a, b) => (b.m?.length ?? 0) - (a.m?.length ?? 0))) {
    const elsewhere = (g.m ?? []).some((x) => !ids.includes(x) && entityAreaId(hass, x) !== null && entityAreaId(hass, x) !== area);
    const here = (g.m ?? []).filter((x) => plain.includes(x));
    if (plain.length > 1 && !elsewhere && (g.named || here.length === plain.length)) {
      whole.push(g.id);
      continue;
    }
    const free = here.filter((x) => !taken.has(x));
    // a group inside a larger one says nothing new
    if (here.length && !free.length) continue;
    free.forEach((x) => taken.add(x));
    inside.set(g.id, free);
  }
  const lamps = ids.filter((id) => (isGroup.has(id) ? inside.has(id) : !taken.has(id))).map((id) => ({ id, bulbs: inside.get(id) ?? [] }));
  return { lamps, whole };
}

/** Lamps numbered through ("Ceiling 1" to "Ceiling 8") are one light to the people in the room: one entry with all of them inside. */
export function joinNumbered(lamps: readonly Lamp[], nameOf: (id: string) => string): Lamp[] {
  const base = (l: Lamp) => /^(.*\p{L}.*?)\s+\d+$/u.exec(nameOf(l.id))?.[1] ?? nameOf(l.id);
  const by = new Map<string, Lamp[]>();
  const keyOf = (l: Lamp) => (l.bulbs.length ? l.id : base(l).toLocaleLowerCase());
  for (const l of lamps) by.set(keyOf(l), [...(by.get(keyOf(l)) ?? []), l]);
  return [...by.values()].map((same) => (same.length > 1 ? { id: same[0]!.id, name: base(same[0]!), bulbs: same.map((l) => l.id) } : same[0]!));
}

/** The entities a lamp of the list is switched by: a group's bulbs, itself without any. */
export const bulbsOf = (l: Lamp): string[] => (l.bulbs.length ? l.bulbs : [l.id]);
export const lampOn = (hass: HomeAssistant, l: Lamp): boolean => bulbsOf(l).some((id) => hass.states[id]?.state === "on");

/** Players that are one device, reached through several integrations: the one that says most stands for all. */
export function playersOf(hass: HomeAssistant, ids: readonly string[]): string[][] {
  const by = new Map<string, string[]>();
  const keyOf = new Map<string, string>();
  for (const id of ids) {
    const device = hass.entities?.[id]?.device_id;
    const name = squash(String(hass.states[id]?.attributes.friendly_name ?? id));
    const key = (device && keyOf.get(device)) || keyOf.get(name) || name;
    if (device) keyOf.set(device, key);
    keyOf.set(name, key);
    by.set(key, [...(by.get(key) ?? []), id]);
  }
  const plays = (id: string) => (/^(playing|buffering)$/.test(hass.states[id]?.state ?? "") ? 4 : hass.states[id]?.state === "paused" ? 3 : 0);
  return [...by.values()].map((l) => [...l].sort((a, b) => plays(b) - plays(a) || tvRest(hass, b) - tvRest(hass, a) || Number(isWay(hass, a)) - Number(isWay(hass, b))));
}

/** The streams of a camera ("high", "medium" …) are one picture: the one placed in the plan stands for all, else the finest. */
export function camerasOf(hass: HomeAssistant, ids: readonly string[], placed: ReadonlySet<string> = new Set()): string[] {
  const by = new Map<string, string[]>();
  for (const id of ids) {
    const key = `${hass.entities?.[id]?.device_id ?? id}|${cleanName(hass, id).toLowerCase()}`;
    by.set(key, [...(by.get(key) ?? []), id]);
  }
  const fine = (id: string) => (/high|main|hd/i.test(`${id} ${hass.states[id]?.attributes.friendly_name}`) ? 1 : 0);
  return [...by.values()].map((l) => [...l].sort((a, b) => Number(placed.has(b)) - Number(placed.has(a)) || fine(b) - fine(a))[0]!);
}

const watts = (st: HassEntity | undefined): number | null => {
  if (!st || isUnavailable(st)) return null;
  const v = Number(st.state) * (st.attributes.unit_of_measurement === "kW" ? 1000 : 1);
  return Number.isFinite(v) ? v : null;
};

/** What a plug or a meter's machine draws now (W); null: nobody says. */
export function drawOf(hass: HomeAssistant, id: string, machines?: SheetInput["machines"]): number | null {
  const power = machines?.get(id)?.power;
  if (power) return watts(hass.states[power]);
  return hass.states[id]?.attributes.device_class === "power" ? watts(hass.states[id]) : null;
}

/** How soon a tile comes; null: it has none of its own accord. */
function rankOf(i: SheetInput, t: Tile): number | null {
  const st = i.hass.states[t.id];
  const urgent = st ? matters(st, null) : 0;
  if (urgent === 3) return 0;
  if (t.kind === "tv") return i.tvs?.find((x) => x.id === t.id)?.on ? 2 : 3;
  if (t.kind === "printer") return i.printers?.find((x) => x.id === t.id)?.on ? 7 : 12;
  if (t.kind === "covers") return 5;
  if (t.kind === "binary") return urgent === 2 ? 1 : null;
  if (t.kind === "media") return /^(playing|paused|buffering)$/.test(st?.state ?? "") ? 4 : null;
  const machine = i.machines?.has(t.id);
  if (machine) {
    const w = drawOf(i.hass, t.id, i.machines);
    const running = w !== null ? w >= RUNNING_W : st?.state === "on";
    if (running) return 6;
    // a machine that rests: its plug can be switched, a meter alone says nothing
    return t.kind === "switch" ? 11 : null;
  }
  switch (t.kind) {
    case "climate":
      return 4.5;
    case "cover":
      return 5;
    case "vacuum":
    case "mower":
      return 8;
    case "lock":
      return urgent ? 1 : 9;
    case "fan":
    case "humidifier":
      return st?.state === "on" ? 5.5 : 12;
    case "water_heater":
    case "alarm":
      return 12;
    case "valve":
    case "switch":
    case "siren":
    case "remote":
      return st?.state === "on" || (t.kind === "valve" && st?.state !== "closed") ? 13 : null;
    default:
      return null;
  }
}

/** Keeps the order things had, new ones behind them. */
const keep = <T>(list: readonly T[], id: (t: T) => string, had: readonly string[] = []): T[] => {
  const at = new Map(had.map((x, i) => [x, i]));
  const old = list.filter((t) => at.has(id(t))).sort((a, b) => at.get(id(a))! - at.get(id(b))!);
  return [...old, ...list.filter((t) => !at.has(id(t)))];
};

export function roomSheet(i: SheetInput): RoomSheet {
  const { hass, layout } = i;
  const order = sortByOrder([...new Set(i.ids)].filter((id) => !!hass.states[id] && !!kindOf(id)), layout?.order);
  const dead = (id: string) => isUnavailable(hass.states[id]);
  const pins = new Set((layout?.pinned ?? []).filter((id) => order.includes(id)));
  const stay = i.stay ?? { tiles: [], lamps: [] };
  const held = new Set(stay.tiles);

  // ---- one tile a device
  const spoken = new Set((i.printers ?? []).flatMap((p) => [...p.ids]));
  const free = order.filter((id) => !spoken.has(id));
  const live = free.filter((id) => !dead(id) || held.has(id));
  const all: Tile[] = [
    ...(i.tvs ?? []).map((tv): Tile => ({ id: tv.id, kind: "tv", ids: [tv.id] })),
    ...(i.printers ?? []).filter((p) => !dead(p.id)).map((p): Tile => ({ id: p.id, kind: "printer", ids: [...p.ids] })),
  ];
  const blinds = live.filter((id) => kindOf(id) === "cover" && !pins.has(id) && !BIG_COVER.test(String(hass.states[id]!.attributes.device_class ?? "")));
  const together = blinds.filter((id) => coverControls(hass.states[id]).open || coverControls(hass.states[id]).close).length > 1;
  if (together) all.push({ id: blinds[0]!, kind: "covers", ids: blinds });
  const players = playersOf(hass, live.filter((id) => kindOf(id) === "media" && !pins.has(id)));
  for (const p of players) all.push({ id: p[0]!, kind: "media", ids: p });
  const cams = camerasOf(hass, live.filter((id) => kindOf(id) === "camera" && !pins.has(id)), i.placed);
  const sees = new Map<string, string[]>();
  for (const cam of cams) {
    const device = hass.entities?.[cam]?.device_id;
    // a recorder may be one device for all its cameras: then nobody can tell whose sensor it is
    if (!device || cams.filter((c) => hass.entities?.[c]?.device_id === device).length > 1) continue;
    sees.set(cam, live.filter((id) => kindOf(id) === "binary" && !pins.has(id) && hass.entities?.[id]?.device_id === device && /^(motion|occupancy|presence)$/.test(String(hass.states[id]!.attributes.device_class))));
  }
  const said = new Set([...sees.values()].flat());
  for (const id of live) {
    const kind = kindOf(id)!;
    if (pins.has(id) || said.has(id) || kind === "light" || kind === "camera" || kind === "media" || (together && blinds.includes(id))) continue;
    all.push({ id, kind, ids: [id] });
  }

  // ---- the lights
  const { lamps, whole } = lampsOf(hass, free.filter((id) => kindOf(id) === "light" && !dead(id)), i.places, i.area ?? null);
  const seen = keep(
    lamps.filter((l) => !pins.has(l.id)),
    (l) => l.id,
    stay.lamps,
  );
  const known = new Set(stay.lamps);
  const chosen = new Set(layout?.order ?? []);
  // an order an editor chose stays; else what is on comes first
  if (!lamps.some((l) => chosen.has(l.id))) seen.sort((a, b) => (known.has(a.id) || known.has(b.id) ? 0 : Number(lampOn(hass, b)) - Number(lampOn(hass, a))));

  // ---- where each goes
  const groups = groupOrder(layout);
  const above = new Set<PanelGroup>(layout?.groups?.length ? groups.slice(0, groups.indexOf("lights")) : []);
  const groupOf = (t: Tile): PanelGroup => (t.kind === "tv" ? "media" : t.kind === "covers" ? "covers" : t.kind === "printer" ? "switches" : (panelGroup(t.kind) ?? "sensors"));
  const nth = (t: Tile) => {
    const at = (layout?.order ?? []).indexOf(t.id);
    return at < 0 ? Infinity : at;
  };
  const ranked = all.map((t) => ({ t, rank: rankOf(i, t) }));
  const sorted = ranked
    .filter((x) => x.rank !== null || held.has(x.t.id))
    .sort((a, b) => {
      const urgent = Number((b.rank ?? 99) <= 1) - Number((a.rank ?? 99) <= 1);
      const byGroup = layout?.groups?.length ? groups.indexOf(groupOf(a.t)) - groups.indexOf(groupOf(b.t)) : 0;
      const [p, q] = [nth(a.t), nth(b.t)];
      return urgent || byGroup || (p === q ? 0 : p - q) || (a.rank ?? 99) - (b.rank ?? 99);
    })
    .map((x) => x.t);
  const pinned = [...pins].filter((id) => (layout?.pinned ?? []).includes(id) && (!dead(id) || held.has(id))).sort((a, b) => layout!.pinned!.indexOf(a) - layout!.pinned!.indexOf(b));
  const raised = ranked.filter((x) => above.has(groupOf(x.t)) && (x.rank !== null || held.has(x.t.id) || panelGroup(x.t.kind as DeviceKind) === "sensors")).map((x) => x.t);
  const top: Tile[] = [
    ...pinned.map((id): Tile => ({ id, kind: kindOf(id)!, ids: [id] })),
    ...groups.filter((g) => above.has(g)).flatMap((g) => (g === "cameras" ? cams.map((id): Tile => ({ id, kind: "camera", ids: [id] })) : sorted.filter((t) => raised.includes(t) && groupOf(t) === g).concat(raised.filter((t) => groupOf(t) === g && !sorted.includes(t))))),
  ];
  const up = new Set(top.map((t) => t.id));
  const open = keep(sorted.filter((t) => !up.has(t.id)), (t) => t.id, stay.tiles);
  const room = Math.max(MAX_TILES, stay.tiles.length);
  const tiles = open.slice(0, room);
  const shown = new Set([...up, ...tiles.map((t) => t.id)]);
  const others = all.filter((t) => !shown.has(t.id));
  const isSensor = (t: Tile) => panelGroup(t.kind as DeviceKind) === "sensors";

  // ---- not reachable: once a device, whatever it consists of
  const devices = new Set<string>();
  const away = [...free.filter((id) => dead(id) && !held.has(id)), ...(i.printers ?? []).filter((p) => dead(p.id)).map((p) => p.id)].filter((id) => {
    const key = hass.entities?.[id]?.device_id ?? id;
    return !devices.has(key) && !!devices.add(key);
  });
  return {
    top,
    lamps: seen,
    whole,
    tiles,
    rest: { cameras: cams.filter((id) => !up.has(id)), others: others.filter((t) => !isSensor(t)), sensors: others.filter(isSensor).map((t) => t.id) },
    sees,
    away,
  };
}

// ------------------------------------------------------------------ the lights as one

export const dimmable = (st: HassEntity | undefined): boolean => strings(st?.attributes.supported_color_modes).some((m) => m !== "onoff");

/** The dimmer's value: the mean of the lamps that are on; 0 with none on, null when none of them can be dimmed. */
export function lightLevel(hass: HomeAssistant, ids: readonly string[]): number | null {
  if (!ids.some((id) => dimmable(hass.states[id]))) return null;
  const on = ids.map((id) => hass.states[id]).filter((st) => st?.state === "on" && dimmable(st));
  if (!on.length) return ids.some((id) => hass.states[id]?.state === "on") ? 100 : 0;
  const sum = on.reduce((n, st) => n + (typeof st!.attributes.brightness === "number" ? st!.attributes.brightness / 2.55 : 100), 0);
  return Math.max(1, Math.round(sum / on.length));
}

/** Which lamps the dimmer moves: those that are on, else every one that can be dimmed. */
export function dimTargets(hass: HomeAssistant, ids: readonly string[]): string[] {
  const can = ids.filter((id) => dimmable(hass.states[id]));
  const on = can.filter((id) => hass.states[id]?.state === "on");
  return on.length ? on : can;
}

/** Whole degrees to choose with one tap, always the same ones, within what the thermostat takes. */
export function warmSteps(unit: string, min: number, max: number, cools = false): number[] {
  const list = unit === "°F" ? (cools ? [68, 70, 72, 75, 78] : [64, 66, 68, 70, 72]) : cools ? [20, 21, 22, 24, 26] : [18, 19, 20, 21, 22];
  return list.filter((v) => v >= min && v <= max);
}

/** The scenes that stand in the sheet: as an editor ordered them, else the ones used last. Their places stay the same. */
export function firstScenes(hass: HomeAssistant, ids: readonly string[], n: number, layout?: PanelLayout | null): string[] {
  if (ids.length <= n) return [...ids];
  const chosen = [...(layout?.pinned ?? []), ...(layout?.order ?? [])].filter((id) => ids.includes(id));
  const used = (id: string) => Date.parse(hass.states[id]?.state ?? "") || 0;
  const pick = chosen.length ? sortByOrder(ids, chosen).slice(0, n) : [...ids].sort((a, b) => used(b) - used(a)).slice(0, n);
  return chosen.length ? pick : ids.filter((id) => pick.includes(id));
}
