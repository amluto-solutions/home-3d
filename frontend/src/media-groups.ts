/**
 * One TV reached through several integrations (Android TV, Cast, the TV's own) is several media players placed on
 * it. They share one now-playing card (#356). Only players of one TV group (#362): those on (or linked to) the same
 * TV item, or within GROUP_RADIUS of each other when both are TV players (device_class tv) or share a friendly name.
 * A speaker or a PC on the TV bench or a desk keeps its own card.
 */
import { appOf, shownOn, sourceOf, titleOf, tvInUse } from "./app-name.ts";
import { isTvItemType, isUnavailable, mediaScreenLit } from "./devices.ts";
import type { Floor, Furniture, Placement } from "./model.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export const GROUP_RADIUS = 0.5;
/** How far from a TV item its players may lie (m): a flat screen is a few centimetres deep, a pin is dropped beside it (#775). */
export const AT_TV = 0.4;

export interface MediaCandidate {
  id: string;
  floorId: string;
  x: number;
  z: number;
  /** The furniture item it is linked to or placed on, when there is one. */
  hostId?: string;
  /** The host item is a TV / screen item (isTvItemType). */
  hostTv?: boolean;
  /** The player is a TV (device_class tv, or on a TV item). */
  tv?: boolean;
  /** Its friendly name: players sharing one are the same device reached through several integrations. */
  name?: string;
  /** How much it deserves the card: 5 playing, 4 showing paused/source, 2 held in grace, 1 an idle TV, 0 nothing. */
  rank: number;
}

type Foot = { id: string; x: number; z: number; w: number; d: number; rotation?: number };

/** How far a point is from an item's footprint, turned by its rotation in degrees; 0 on it. */
function gapTo(f: Foot, x: number, z: number): number {
  const a = ((f.rotation ?? 0) * Math.PI) / 180;
  const dx = x - f.x;
  const dz = z - f.z;
  const lx = Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) - f.w / 2;
  const lz = Math.abs(-dx * Math.sin(a) + dz * Math.cos(a)) - f.d / 2;
  return Math.hypot(Math.max(0, lx), Math.max(0, lz));
}

/** The furniture item (of the given ones) whose footprint holds the point. */
export const hostAt = (items: readonly Foot[], x: number, z: number): string | undefined => items.find((f) => gapTo(f, x, z) === 0)?.id;

// ------------------------------------------------------------------ one TV, all its players (#775)

/** Integrations whose player is one more way to a device that has a player of its own. */
const WAYS = /^(music_assistant|cast|dlna_dmr|plex|jellyfin|emby)$/;
export const isWay = (hass: HomeAssistant, id: string): boolean => WAYS.test(hass.entities?.[id]?.platform ?? "");

/** One TV of the plan with every player of it: its own first. */
export interface TvGroup {
  floor: Floor;
  item: Furniture | null;
  ids: string[];
  pins: Placement[];
}

type Links = ReadonlyMap<string, { entity: string | null }> | null | undefined;

/**
 * The TVs of the plan. A TV item takes its own player and those placed on it; beside it, those that say they are a TV
 * and those that are one more way to a device (Music Assistant and Cast know no TV by itself: only the place tells).
 * TV players on no item are one TV within GROUP_RADIUS. A soundbar or speaker beside the TV never is the TV, nor are
 * the other ways to that speaker.
 */
export function tvGroups(hass: HomeAssistant, floors: readonly Floor[], links: Links): TvGroup[] {
  const attr = (id: string, key: string) => String(hass.states[id]?.attributes[key] ?? "").trim().toLowerCase();
  const isTv = (p: Placement) => attr(p.entity_id, "device_class") === "tv";
  const alike = (a: string, b: string) => {
    const device = hass.entities?.[a]?.device_id;
    return (!!device && device === hass.entities?.[b]?.device_id) || (!!attr(a, "friendly_name") && attr(a, "friendly_name") === attr(b, "friendly_name"));
  };
  const media = (id: string | null | undefined): id is string => !!id && id.startsWith("media_player.");
  return floors.flatMap((floor) => {
    const own = (f: Furniture) => links?.get(f.id)?.entity ?? f.entity;
    // a TV item, or something else a TV player is linked to (a projector screen)
    const shows = (f: Furniture) => isTvItemType(f.type) || attr(own(f) ?? "", "device_class") === "tv";
    const groups: TvGroup[] = floor.furniture.filter(shows).map((item) => ({ floor, item, ids: [own(item)].filter(media), pins: [] }));
    const placed = floor.placements.filter((p) => media(p.entity_id));
    const linked = floor.furniture.filter((f) => !shows(f)).map(own).filter(media);
    const speaks = (id: string) => (!isWay(hass, id) && /^(speaker|receiver)$/.test(attr(id, "device_class"))) || /sound ?bar|subwoofer/.test(attr(id, "friendly_name"));
    const speakers = [...linked, ...placed.map((p) => p.entity_id).filter(speaks)];
    let free = placed.filter((p) => {
      const g = groups.find((g) => g.ids.includes(p.entity_id));
      g?.pins.push(p);
      return !g && !speakers.some((s) => s === p.entity_id || (isWay(hass, p.entity_id) && alike(s, p.entity_id)));
    });
    /** Takes the free players that pass into a group, again and again: a chain of them is one TV. */
    const take = (g: TvGroup, pass: (p: Placement) => boolean) => {
      for (let p; (p = free.find(pass)); ) {
        free = free.filter((q) => q !== p);
        g.ids.push(p.entity_id);
        g.pins.push(p);
      }
    };
    const near = (p: Placement, pins: readonly Placement[]) => pins.some((q) => Math.hypot(p.x - q.x, p.z - q.z) <= GROUP_RADIUS);
    for (const p of [...free]) {
      const [g, gap] = groups.map((g) => [g, gapTo(g.item!, p.x, p.z)] as const).sort((a, b) => a[1] - b[1])[0] ?? [];
      if (g && ((!gap && isTvItemType(g.item!.type)) || (gap <= AT_TV && (isTv(p) || isWay(hass, p.entity_id) || g.ids.some((id) => alike(id, p.entity_id)))))) take(g, (q) => q === p);
    }
    const chain = (g: TvGroup) => take(g, (p) => isTv(p) && near(p, g.pins.filter(isTv)));
    groups.forEach(chain);
    for (let p; (p = free.find(isTv)); ) {
      const g: TvGroup = { floor, item: null, ids: [], pins: [] };
      take(g, (q) => q === p);
      chain(g);
      groups.push(g);
    }
    for (const g of groups) {
      const core = g.pins.filter(isTv);
      take(g, (p) => near(p, core) && (isWay(hass, p.entity_id) || core.some((q) => alike(q.entity_id, p.entity_id))));
      // its own player first, the other ways to it last
      const own1 = g.item ? own(g.item) : null;
      g.ids.sort((a, b) => +(b === own1) - +(a === own1) || +isWay(hass, a) - +isWay(hass, b));
    }
    return groups;
  });
}

// ------------------------------------------------------------------ on or off, from an entity of the owner's choice (#850)

/** The key of that entity in an item's `binds` (plan-format.md): it decides, whatever the players say. */
export const TV_STATE_BIND = "tv_state";
const ON = /^(on|online|true|home|connected|active|awake|playing|paused|buffering|idle)$/i;
const OFF = /^(off|offline|false|not_home|disconnected|inactive|asleep|standby|sleep)$/i;

/** On or off as an entity says it, in the words of a switch, a ping, a sensor or a player; null: it says neither. */
export function saysOn(st: HassEntity | undefined): boolean | null {
  if (!st || isUnavailable(st)) return null;
  if (st.entity_id.startsWith("media_player.")) return mediaScreenLit(st);
  return ON.test(st.state) ? true : OFF.test(st.state) ? false : null;
}

/** What is chosen by hand for a TV: that of its item goes first. */
export const tvBinds = (item: Furniture | null, pins: readonly Placement[]): Record<string, string> => Object.assign({}, ...pins.map((p) => p.binds), item?.binds) as Record<string, string>;

/** Whether the entity chosen for a TV says that it is on; null: none is chosen, or it does not answer, and the players decide. */
export const tvSaid = (hass: HomeAssistant, binds: Record<string, string>): boolean | null => saysOn(hass.states[binds[TV_STATE_BIND] ?? ""]);

/** What a TV shows, asked of all its players: the best one's title, else the app or input any of them can name (#800). */
export function tvShows(hass: HomeAssistant, ids: readonly string[], best: string): string {
  const own = hass.states[best];
  const live = ids.filter((id) => id !== best && !isWay(hass, id) && mediaScreenLit(hass.states[id])).map((id) => hass.states[id]);
  const app = [own, ...live].map(appOf).find(Boolean);
  // (a player on its home screen may give its app's id or name as the title)
  return titleOf(own) || app || [own, ...live].map((st) => titleOf(st) || sourceOf(st)).find(Boolean) || "";
}

/** How much a TV's player says about it, as its card ranks them (MediaCandidate.rank), where nothing else is known. */
export function tvRest(hass: HomeAssistant, id: string): number {
  const st = hass.states[id];
  return !st || isUnavailable(st) ? 0 : isWay(hass, id) ? 0.5 : mediaScreenLit(st) ? (tvInUse(st) ? (appOf(st) ? 1.8 : st.state === "paused" && !shownOn(st) ? 1.5 : 1.7) : 1.5) : 1;
}

/**
 * The players that give way to another of their group: the best-ranked of a group keeps the card (the playing one,
 * else a paused one with a title, else the first). A group without anything to show gets its card from the first.
 */
export function losers(list: readonly MediaCandidate[]): Set<string> {
  const parent = list.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  list.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = list[j];
      if (a.floorId !== b.floorId) continue;
      const sameTvItem = !!a.hostId && a.hostId === b.hostId && !!a.hostTv && !!b.hostTv;
      const sameKind = (!!a.tv && !!b.tv) || (!!a.name && a.name === b.name);
      if (sameTvItem || (sameKind && Math.hypot(a.x - b.x, a.z - b.z) <= GROUP_RADIUS)) parent[find(i)] = find(j);
    }
  });
  const best = new Map<number, number>();
  list.forEach((c, i) => {
    const r = find(i);
    const cur = best.get(r);
    if (cur === undefined || c.rank > list[cur].rank) best.set(r, i);
  });
  const out = new Set<string>();
  list.forEach((c, i) => {
    if (best.get(find(i)) !== i) out.add(c.id);
  });
  return out;
}
