// "Good night" (#813): what would go off, and what a person has to do by hand. Nothing here locks or closes a door: the sheet
// names them. A device marked "ask before switching" stays as it is.

import { lightsOnce } from "./lights-once.ts";
import { floorLinks, isUnavailable, kindOf, roomPanelEntities } from "./devices.ts";
import { zonesOf, type Building } from "./model.ts";
import type { NowInput } from "./now.ts";
import { tvBinds, tvGroups, tvSaid } from "./media-groups.ts";
import { roomTiles } from "./room-tiles.ts";
import { roofWindowsOver } from "./solar.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

/** A media player that can be switched off. */
const TURN_OFF = 256;
const canOff = (st: HassEntity | undefined): boolean => ((Number(st?.attributes.supported_features) || 0) & TURN_OFF) !== 0;
const RESTING = new Set(["off", "standby", "unavailable", "unknown"]);

/** On, and it can be switched off. A speaker that waits ("idle") is not on; a TV that waits is. */
function mediaOn(hass: HomeAssistant, id: string): boolean {
  const st = hass.states[id];
  if (!st || RESTING.has(st.state) || (st.state === "idle" && st.attributes.device_class !== "tv")) return false;
  return canOff(st);
}

/** The players to switch off. A TV whose on or off comes from an entity of its own (#850) is off when that says so, and on when it does although no player does. */
function mediaOff(hass: HomeAssistant, b: Building): string[] {
  const all = players(hass, b);
  const out = new Set(all.filter((id) => mediaOn(hass, id)));
  const items = b.floors.flatMap((f) => [...f.furniture, ...f.placements]);
  if (!items.some((x) => x.binds?.tv_state)) return [...out];
  for (const g of tvGroups(hass, b.floors, new Map(b.floors.flatMap((f) => [...floorLinks(hass, f).furniture])))) {
    const said = tvSaid(hass, tvBinds(g.item, g.pins));
    if (said === false) g.ids.forEach((id) => out.delete(id));
    const can = g.ids.find((id) => !isUnavailable(hass.states[id]) && canOff(hass.states[id]));
    if (said && can && !g.ids.some((id) => out.has(id))) out.add(can);
  }
  return [...out];
}

let memo: { entities: unknown; building: Building; media: string[] } | null = null;
/** The home's players, found once per registry and plan. */
function players(hass: HomeAssistant, b: Building): string[] {
  if (!memo || memo.entities !== hass.entities || memo.building !== b) {
    const all = b.floors.flatMap((f) => {
      const links = floorLinks(hass, f);
      return [...f.placements.map((p) => p.entity_id), ...zonesOf(f).flatMap((r) => roomPanelEntities(hass, f, r, roofWindowsOver(b, r.id), links).shown)];
    });
    memo = { entities: hass.entities, building: b, media: [...new Set(all.filter((id) => kindOf(id) === "media"))] };
  }
  return memo.media;
}

export interface NightPlan {
  /** Lamps inside and outside that are on, each counted once. */
  inside: string[];
  outside: string[];
  /** TVs and speakers that are on. */
  media: string[];
  /** Doors, windows and locks to see to, by name. */
  open: { text: string; floorId: string | null; roomId: string | null; opening?: string; entity?: string | null }[];
}

export function nightPlan(hass: HomeAssistant, b: Building, input: Pick<NowInput, "openings" | "unlocked"> | null, guarded: ReadonlySet<string>): NightPlan {
  const outdoor = new Set(b.floors.flatMap((f) => zonesOf(f).filter((r) => r.outdoor).map((r) => r.id)));
  const tiles = roomTiles(hass, b, null);
  const free = (id: string) => !guarded.has(id);
  const once = new Set(lightsOnce(hass, tiles.flatMap((t) => t.lightsOn)));
  const take = (out: boolean) => tiles.filter((t) => outdoor.has(t.roomId) === out).flatMap((t) => t.lightsOn).filter((id) => free(id) && once.delete(id));
  // a lamp that a room and the garden both list belongs to the room
  const inside = take(false);
  const outside = take(true);
  const seen = new Set<string>();
  const open: NightPlan["open"] = [];
  for (const o of input?.openings ?? []) {
    if (!(o.open || o.tilted) || seen.has(o.id)) continue;
    seen.add(o.id);
    open.push({ text: [o.name, o.room].filter(Boolean).join(" · "), floorId: o.floorId ?? null, roomId: o.roomId ?? null, opening: o.id, entity: o.entity });
  }
  for (const l of input?.unlocked ?? []) open.push({ text: l.name, floorId: l.floorId ?? null, roomId: l.roomId ?? null, entity: l.entity });
  return { inside, outside, media: mediaOff(hass, b).filter(free), open };
}
