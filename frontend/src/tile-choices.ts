// What a tile of the first screen can be about (#860), for the search of its editor: Home 3D's own tiles, the rooms, the own
// buttons and values, and every entity of Home Assistant that is not hidden. A home can have thousands: they are read once
// when the search opens, by their plain names; the tidy names (names.ts) are made only for the few that show. Pure code.

import type { ChipView } from "./energy-chips.ts";
import { entityAreaId, hiddenInHa, isUnavailable } from "./devices.ts";
import { CHIP, OWN_TILES, tileFacts, type OwnTile, type TileRef } from "./home-tiles.ts";
import type { I18nKey } from "./i18n.ts";
import type { Building } from "./model.ts";
import { cleanName, planName } from "./names.ts";
import { favouriteRefs } from "./own-buttons.ts";
import type { RoomTile } from "./room-tiles.ts";
import type { HomeAssistant } from "./types.ts";

type T = (key: I18nKey, vars?: Record<string, string | number>) => string;

/** The names of the tiles that are no device. */
export const OWN_NAME: Record<OwnTile, I18nKey> = { lights: "home_lights_on", door: "home_door", climate: "nav_climate", night: "home_night", covers: "nav_covers" };

export interface Found {
  ref: TileRef;
  /** Where it is, or what kind of thing. */
  where: string;
  /** Its name, where it needs no tidying. */
  name?: string;
  /** What the words typed are looked for in, in small letters. */
  hay: string;
  /** Its names alone, in small letters: found by them it comes before what only its place or its id fits. */
  names?: string;
  /** Lower comes first. */
  rank: number;
}

const low = (s: string): string => s.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** The entities, each with the words one can find it by. */
export function entityIndex(hass: HomeAssistant, b: Building): Found[] {
  const placed = new Set(b.floors.flatMap((f) => [...f.placements.map((p) => p.entity_id), ...f.furniture.flatMap((i) => (i.entity ? [i.entity] : []))]));
  const liked = new Set(b.settings.favorites ?? []);
  const out: Found[] = [];
  for (const id of Object.keys(hass.states)) {
    if (hiddenInHa(hass, id)) continue;
    const st = hass.states[id]!;
    const area = entityAreaId(hass, id);
    const where = (area && hass.areas?.[area]?.name) || "";
    const name = typeof st.attributes.friendly_name === "string" ? st.attributes.friendly_name : "";
    const names = low(`${planName(b, id) ?? ""} ${name}`.trim());
    out.push({ ref: id, where, names, hay: low(`${names} ${where} ${id} ${id.replace(/[._]/g, " ")}`), rank: isUnavailable(st) ? 5 : liked.has(id) ? 1 : placed.has(id) ? 2 : 3 });
  }
  return out;
}

/** Everything a tile can be about: Home 3D's own first, then the home's buttons, values and rooms, then the entities. */
export function tileIndex(hass: HomeAssistant, b: Building, rooms: readonly RoomTile[], chips: readonly ChipView[], t: T): Found[] {
  const f = tileFacts(hass, b, rooms);
  const there: Record<OwnTile, boolean> = { lights: f.lights > 0, night: f.lights > 0, door: !!f.door, climate: f.climates.length > 0, covers: f.covers.length > 0 };
  const named = (ref: TileRef, name: string, where: string, rank: number): Found => ({ ref, name, where, names: low(name), hay: low(`${name} ${where}`), rank });
  const liked = favouriteRefs(hass, b).filter((r) => r.startsWith("button:"));
  return [
    ...OWN_TILES.filter((r) => there[r]).map((r) => named(r, t(OWN_NAME[r]), "", 0)),
    ...liked.map((r) => named(r, b.settings.buttons!.find((x) => `button:${x.id}` === r)!.label, t("home_favs"), 1)),
    ...chips.map((c) => named(CHIP + c.id, c.label, c.value, 1)),
    ...rooms.map((r) => named(`room:${r.roomId}`, r.name, t("rooms"), 2)),
    ...entityIndex(hass, b),
  ];
}

/** Those that have every word typed: first those named so, of them what begins with it, then by rank; without a word the first of the list. */
export function findIn(index: readonly Found[], typed: string, limit: number): Found[] {
  const q = low(typed.trim());
  const words = q.split(/\s+/).filter(Boolean);
  const hits = words.length ? index.filter((x) => words.every((w) => x.hay.includes(w))) : index.filter((x) => x.rank < 3);
  const score = (x: Found) => {
    if (!words.length) return x.rank;
    const names = x.names ?? x.hay;
    if (!words.every((w) => names.includes(w))) return x.rank + 12;
    return x.rank + (names.startsWith(q) ? 0 : names.includes(` ${q}`) ? 3 : 6);
  };
  const scored = hits.map((x) => ({ x, s: score(x) }));
  return scored.sort((p, r) => p.s - r.s || p.x.hay.localeCompare(r.x.hay)).slice(0, limit).map(({ x }) => x);
}

/** What a tile's thing is called, there or not. */
export function refName(hass: HomeAssistant, b: Building, ref: TileRef, chips: readonly ChipView[], t: T): string {
  const own = OWN_NAME[ref as OwnTile];
  if (own) return t(own);
  if (ref.startsWith(CHIP)) return chips.find((c) => CHIP + c.id === ref)?.label ?? ref.slice(CHIP.length);
  if (ref.startsWith("button:")) return b.settings.buttons?.find((x) => `button:${x.id}` === ref)?.label ?? ref.slice(7);
  if (ref.startsWith("room:")) return b.floors.flatMap((f) => [...f.rooms, ...(f.outdoor ?? [])]).find((r) => `room:${r.id}` === ref)?.name ?? ref.slice(5);
  if (hass.states[ref]) return cleanName(hass, ref, { plan: b });
  const words = (planName(b, ref) ?? ref.slice(ref.indexOf(".") + 1)).replace(/_/g, " ");
  return words.charAt(0).toLocaleUpperCase() + words.slice(1);
}

interface Services {
  services?: Record<string, Record<string, { name?: string } | undefined>>;
  localize?(key: string): string;
}

/** An action of Home Assistant by its name; its address where it has none. */
export function serviceName(hass: HomeAssistant, id: string): string {
  const [d, s] = id.split(".") as [string, string?];
  if (!s) return id;
  const h = hass as unknown as Services;
  const key = `component.${d}.services.${s}.name`;
  const own = h.localize?.(key);
  return (own && own !== key ? own : h.services?.[d]?.[s]?.name) || id;
}

/** All actions Home Assistant offers. */
export function serviceIndex(hass: HomeAssistant): Found[] {
  const all = (hass as unknown as Services).services ?? {};
  const daily = /^(light|switch|script|scene|automation|cover|media_player|climate|fan|homeassistant|input_|notify)/;
  return Object.keys(all).flatMap((d) =>
    Object.keys(all[d]!).map((s) => {
      const id = `${d}.${s}`;
      const name = serviceName(hass, id);
      return { ref: id, name, where: name === id ? "" : id, hay: low(`${name} ${id} ${id.replace(/[._]/g, " ")}`), rank: daily.test(id) ? 1 : 2 };
    }),
  );
}

/** The pages in Home Assistant's sidebar and its dashboards. */
export function pageIndex(hass: HomeAssistant): Found[] {
  const h = hass as unknown as Services & { panels?: Record<string, { url_path?: string; title?: string | null }> };
  return Object.values(h.panels ?? {}).flatMap((p) => {
    if (!p?.url_path || !p.title) return [];
    const key = `panel.${p.title}`;
    const said = h.localize?.(key);
    const name = said && said !== key ? said : p.title;
    return [{ ref: `/${p.url_path}`, name, where: `/${p.url_path}`, hay: low(`${name} ${p.url_path}`), rank: 1 }];
  });
}

/** Attributes that are no value for a tile. */
const NO_VALUE = /^(friendly_name|icon|entity_picture.*|supported_.*|device_class|state_class|unit_of_measurement|attribution|editable|id|restored|assumed_state|access_token|.*_token|.*_id|options|min|max|step|mode)$/;

/** The attributes of an entity that read as a value, with their names. */
export function attributesOf(hass: HomeAssistant, id: string): [string, string][] {
  const st = hass.states[id];
  if (!st) return [];
  const f = hass as { formatEntityAttributeName?(st: unknown, a: string): string };
  return Object.entries(st.attributes)
    .filter(([k, v]) => !NO_VALUE.test(k) && ["string", "number", "boolean"].includes(typeof v) && String(v).length < 60)
    .map(([k]): [string, string] => {
      const name = f.formatEntityAttributeName?.(st, k) ?? k.replace(/_/g, " ");
      return [k, name.charAt(0).toLocaleUpperCase() + name.slice(1)];
    })
    .sort((p, q) => p[1].localeCompare(q[1]));
}
