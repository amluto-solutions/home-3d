// One device, one row (#811): a TV that Home Assistant reaches through four integrations is one TV to the people who
// live there, and so are a speaker with a music server's player or a robot with two entries. Lists of the whole house
// (the search) take their things from here; an open room does the same with its own (room-sheet.ts).

import { isUnavailable, kindOf } from "./devices.ts";
import { isWay, tvGroups, tvRest, type TvGroup } from "./media-groups.ts";
import { pointInPolygon, type Building } from "./model.ts";
import { playersOf } from "./room-sheet.ts";
import { tvEntities } from "./tv-remote.ts";
import type { HomeAssistant } from "./types.ts";

export interface OneDevice {
  /** Everything it is, its own entity first. */
  ids: string[];
  tv: TvGroup | null;
}

const SOUND = /sound ?bar|subwoofer/i;

/** Players and robots in the plan, each thing once. `at`: the entities of the list with the room each stands in. */
export function oneEach(hass: HomeAssistant, b: Building, at: ReadonlyMap<string, string | null>, links: Parameters<typeof tvGroups>[2]): OneDevice[] {
  const name = (id: string) => String(hass.states[id]?.attributes.friendly_name ?? "");
  const cls = (id: string) => String(hass.states[id]?.attributes.device_class ?? "");
  const left = new Set([...at.keys()].filter((id) => /^(media_player|vacuum)\./.test(id)));
  const groups = tvGroups(hass, b.floors, links).filter((g) => g.ids.some((id) => left.has(id)));
  const placeOf = (g: TvGroup) => at.get(g.ids.find((id) => left.has(id))!) ?? (g.item ? (g.floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon([g.item!.x, g.item!.z], r.points))?.id ?? null) : null);
  // the other integrations of the same set, wherever their marks stand
  const out = groups.map((g): OneDevice & { room: string | null } => {
    const others = groups.flatMap((x) => (x === g ? [] : x.ids));
    const all = tvEntities(hass, g.ids, others).filter((id) => left.has(id) || g.ids.includes(id));
    return { ids: all.filter((id) => id.startsWith("media_player.")), tv: g, room: placeOf(g) };
  });
  // two marks of one set can find each other through the registry: the TV of the plan takes the other in
  for (let i = out.length - 1; i > 0; i--) {
    const same = out.slice(0, i).find((x) => x.ids.some((id) => out[i]!.ids.includes(id)));
    if (same) {
      same.ids = [...new Set([...same.ids, ...out[i]!.ids])];
      out.splice(i, 1);
    }
  }
  for (const o of out) for (const id of o.ids) left.delete(id);
  // a room with one TV in the plan: what else says it is a TV there is that one
  for (const o of out.filter((x) => x.tv!.item && x.room && out.filter((y) => y.tv!.item && y.room === x.room).length === 1)) {
    const says = (id: string) => id.startsWith("media_player.") && at.get(id) === o.room && !SOUND.test(name(id)) && (cls(id) === "tv" || /\btv\b/i.test(name(id)));
    for (const id of [...left].filter(says)) (o.ids.push(id), left.delete(id));
    for (const x of out.filter((y) => y !== o && !y.tv!.item && y.room === o.room)) (o.ids.push(...x.ids), out.splice(out.indexOf(x), 1));
  }
  const rooms = new Map<string, string[]>();
  for (const id of left) {
    const key = `${kindOf(id)}|${at.get(id) ?? ""}`;
    rooms.set(key, [...(rooms.get(key) ?? []), id]);
  }
  const rest = [...rooms.values()].flatMap((ids) => playersOf(hass, ids)).map((ids): OneDevice => ({ ids: [...ids].sort((x, y) => Number(isWay(hass, x)) - Number(isWay(hass, y))), tv: null }));
  return [...out.map(({ ids, tv }) => ({ ids, tv })), ...rest];
}

/** The entity that speaks for the thing now: what plays, else what is on, else what answers at all. */
export function speaker(hass: HomeAssistant, ids: readonly string[]): string {
  const says = (id: string) => {
    const st = hass.states[id];
    return !st || isUnavailable(st) ? -1 : (/^(playing|buffering)$/.test(st.state) ? 4 : st.state === "paused" ? 2.5 : 0) + tvRest(hass, id);
  };
  return ids.length < 2 ? ids[0]! : [...ids].sort((x, y) => says(y) - says(x))[0]!;
}
