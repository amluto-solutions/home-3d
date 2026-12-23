/**
 * The TV view's logic (#764), without any drawing: which entities belong to one TV, which `remote.` entity sends its
 * keys, what each button sends, and how it is turned on and off.
 *
 * One TV is often several devices in Home Assistant (Android TV Remote, Cast, SmartThings, DLNA …). They are put
 * together from the plan (players on the same TV item), then from the registries: the same device, one with the same
 * network address, a small config entry in common, the same host, or the same name.
 *
 * Power is only ever `turn_on` / `turn_off` (or what the editor chose), never a remote key: on a Samsung Frame the
 * power key switches between art mode and TV mode.
 */

import { entityName, isUnavailable, mediaScreenLit as lit } from "./devices.ts";
import { tvGroups } from "./media-groups.ts";
import type { Building, Furniture } from "./model.ts";
import type { HassDevice, HassEntity, HomeAssistant } from "./types.ts";

export const TV_KEYS = ["up", "down", "left", "right", "ok", "back", "home", "menu", "rewind", "forward", "play_pause", "volume_up", "volume_down", "mute"] as const;
export type TvKey = (typeof TV_KEYS)[number];
type Keys = Partial<Record<TvKey, string>>;

/** The keys of the editor's own picks in an item's `binds` (plan-format.md); "none" = none. */
export const TV_REMOTE_BIND = "tv_remote";
export const TV_CAMERA_BIND = "tv_camera";
export const TV_POWER_BIND = "tv_power";

/**
 * What each integration calls the keys, as its page on home-assistant.io lists them (read 22 Dec 2026). A key it does
 * not list is left out: the TV's media player does it, or its button is not shown. Best integration first: a TV with
 * two remotes takes the upper one.
 */
export const REMOTE_KEYS: Record<string, Keys> = {
  androidtv_remote: { up: "DPAD_UP", down: "DPAD_DOWN", left: "DPAD_LEFT", right: "DPAD_RIGHT", ok: "DPAD_CENTER", back: "BACK", home: "HOME", menu: "MENU", rewind: "MEDIA_REWIND", forward: "MEDIA_FAST_FORWARD", play_pause: "MEDIA_PLAY_PAUSE", volume_up: "VOLUME_UP", volume_down: "VOLUME_DOWN", mute: "VOLUME_MUTE" },
  samsungtv: { up: "KEY_UP", down: "KEY_DOWN", left: "KEY_LEFT", right: "KEY_RIGHT", ok: "KEY_ENTER", back: "KEY_RETURN", home: "KEY_HOME", menu: "KEY_MENU", rewind: "KEY_REWIND", forward: "KEY_FF", volume_up: "KEY_VOLUP", volume_down: "KEY_VOLDOWN", mute: "KEY_MUTE" },
  // buttons of its own action, on the media player: LG's integration has no remote entity
  webostv: { up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", ok: "ENTER", back: "BACK", home: "HOME", menu: "MENU", volume_up: "VOLUMEUP", volume_down: "VOLUMEDOWN", mute: "MUTE" },
  braviatv: { up: "Up", down: "Down", left: "Left", right: "Right", ok: "Confirm", back: "Return", home: "Home", menu: "ActionMenu", rewind: "Rewind", forward: "Forward" },
  philips_js: { up: "CursorUp", down: "CursorDown", left: "CursorLeft", right: "CursorRight", ok: "Confirm", back: "Back", home: "Home", menu: "Options", rewind: "Rewind", forward: "FastForward", play_pause: "PlayPause", volume_up: "VolumeUp", volume_down: "VolumeDown", mute: "Mute" },
  vizio: { up: "up", down: "down", left: "left", right: "right", ok: "ok", back: "back", home: "smartcast", menu: "menu", rewind: "seek_back", forward: "seek_fwd", volume_up: "vol_up", volume_down: "vol_down", mute: "mute_toggle" },
  roku: { up: "up", down: "down", left: "left", right: "right", ok: "select", back: "back", home: "home", rewind: "reverse", forward: "forward", volume_up: "volume_up", volume_down: "volume_down", mute: "volume_mute" },
  // Android TV and Fire TV over ADB
  androidtv: { up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", ok: "CENTER", back: "BACK", home: "HOME", menu: "MENU", rewind: "REWIND", forward: "FAST_FORWARD", volume_up: "VOLUME_UP", volume_down: "VOLUME_DOWN", mute: "MUTE" },
  apple_tv: { up: "up", down: "down", left: "left", right: "right", ok: "select", back: "menu", home: "home", rewind: "skip_backward", forward: "skip_forward", volume_up: "volume_up", volume_down: "volume_down" },
};
const RANK = Object.keys(REMOTE_KEYS);
/** Whose remote says whether the TV itself is on. An Apple TV's remote entity only says that it is connected. */
const SAYS_ON = new Set(RANK.filter((p) => p !== "apple_tv" && p !== "webostv"));

const PAUSE = 1;
const VOLUME_SET = 4;
const MUTE = 8;
const PREVIOUS = 16;
const NEXT = 32;
const TURN_ON = 128;
const TURN_OFF = 256;
const VOLUME_STEP = 1024;
const SELECT_SOURCE = 2048;
const PLAY = 16384;

const domain = (id: string) => id.slice(0, id.indexOf("."));
const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const linked = (v: string | null | undefined): v is string => !!v && v !== "none";

export interface Call {
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

/** What the plan says about the TV a player belongs to. */
export interface TvPlace {
  item: Furniture | null;
  /** Its media players in the plan: the item's own first. */
  players: string[];
  binds: Record<string, string>;
  /** The players of the other TVs in the plan: never this one's, whatever the registries say. */
  others?: string[];
  name: string | null;
  confirm: boolean;
}

type Links = ReadonlyMap<string, { entity: string | null }> | null | undefined;

/** The TV of a player in the plan (tvGroups); a player that is no TV's is alone. */
export function tvPlace(hass: HomeAssistant, b: Building | null, links: Links, id: string): TvPlace {
  const all = tvGroups(hass, b?.floors ?? [], links);
  const g = all.find((g) => g.ids.includes(id));
  const item = g?.item ?? null;
  const pins = g?.pins ?? (b?.floors ?? []).flatMap((f) => f.placements).filter((p) => p.entity_id === id);
  return {
    item,
    players: g?.ids ?? [id],
    others: all.flatMap((x) => (x === g ? [] : x.ids)),
    binds: Object.assign({}, ...pins.map((p) => p.binds), item?.binds) as Record<string, string>,
    name: item?.name || pins.find((p) => p.entity_id === id)?.name || null,
    confirm: !!item?.confirm || pins.some((p) => p.confirm),
  };
}

// ------------------------------------------------------------------ one TV, several devices

/** Words an integration adds to a TV's name. */
const NOISE = /^(remote|android|cast|googlecast|chromecast|google|dlna|dmr|plex|smartthings|media|player|renderer|smart|adb|jellyfin|kodi)$/;

/** A name without what integrations add: "Living Room TV (Cast)" = "living room tv"; "" when nothing names one TV. */
export function tvName(name: string): string {
  const words = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !NOISE.test(w));
  return words.some((w) => w !== "tv" && w !== "television" && w !== "samsung" && w !== "philips") ? words.join(" ") : "";
}

const host = (d: HassDevice): string | null => {
  const m = /^https?:\/\/([^/:]+)/i.exec(d.configuration_url ?? "");
  return m ? m[1]!.toLowerCase() : null;
};

/** The media players and remotes of the TV these players belong to, over all its integrations (the given ones first). */
export function tvEntities(hass: HomeAssistant, players: readonly string[], others: readonly string[] = []): string[] {
  const reg = hass.entities ?? {};
  const all = Object.keys(reg).filter((id) => /^(media_player|remote)\./.test(id) && !reg[id]!.disabled_by && !others.includes(id));
  const device = (id: string) => hass.devices?.[reg[id]?.device_id ?? ""];
  const area = (id: string) => reg[id]?.area_id ?? device(id)?.area_id ?? null;
  const entrySize = new Map<string, number>();
  for (const d of new Set(all.map(device))) for (const e of d?.config_entries ?? []) entrySize.set(e, (entrySize.get(e) ?? 0) + 1);
  // a server (Music Assistant, Plex) gives every player its own address: one that two devices of an integration share is no TV's
  const hosts = new Map<string, string>();
  const servers = new Set<string>();
  for (const id of all) {
    const d = device(id);
    const at = d && host(d);
    if (!at) continue;
    const key = `${platform(hass, id)}|${at}`;
    if ((hosts.get(key) ?? d.id) !== d.id) servers.add(at);
    hosts.set(key, d.id);
  }
  // two players of one entry are two TVs (a hub, a music server); a player and a remote are one
  const screens = new Map<string, number>();
  for (const d of new Set(all.filter((id) => domain(id) === "media_player").map(device))) for (const e of d?.config_entries ?? []) screens.set(e, (screens.get(e) ?? 0) + 1);
  const names = (id: string) => [entityName(hass, id), device(id)?.name_by_user, device(id)?.name].map((n) => tvName(n ?? "")).filter(Boolean);
  const same = (x: string, y: string): boolean => {
    const a = device(x);
    const b = device(y);
    if (a && b) {
      if (a.id === b.id) return true;
      if (a.connections?.some(([k, v]) => b.connections?.some(([k2, v2]) => k === k2 && v === v2))) return true;
      // a hub's entry has many devices: only one that holds this TV alone says something
      if (a.config_entries?.some((e) => b.config_entries?.includes(e) && entrySize.get(e)! <= 2 && (screens.get(e) ?? 0) <= 1)) return true;
      if (host(a) && host(a) === host(b) && !servers.has(host(a)!)) return true;
    }
    // two rooms can each have a "Samsung TV": a name counts only where the areas do not speak against it
    const [p, q] = [area(x), area(y)];
    if (p && q && p !== q) return false;
    // … and a speaker may be called as the room, like the TV
    if (/^(speaker|receiver)$/.test(text(hass.states[y]?.attributes.device_class))) return false;
    const theirs = names(y);
    return names(x).some((n) => theirs.includes(n));
  };
  const out = [...players];
  for (let i = 0; i < out.length; i++) for (const id of all) if (!out.includes(id) && same(out[i]!, id)) out.push(id);
  return out;
}

const platform = (hass: HomeAssistant, id: string): string => hass.entities?.[id]?.platform ?? "";

/** The key names of a remote (or of an LG TV's media player), by its integration; null: we do not know its commands. */
export function remoteKeys(hass: HomeAssistant, id: string): Keys | null {
  const p = platform(hass, id);
  return (domain(id) === "remote") === (p !== "webostv") ? (REMOTE_KEYS[p] ?? null) : null;
}

/** The remote a TV takes by itself: the best integration's, one that answers before one that does not. */
export function findRemote(hass: HomeAssistant, entities: readonly string[]): string | null {
  const rank = (id: string) => (isUnavailable(hass.states[id]) ? 100 : 0) + RANK.indexOf(platform(hass, id));
  return entities.filter((id) => remoteKeys(hass, id)).sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

// ------------------------------------------------------------------ what the view shows

export interface TvInfo {
  name: string;
  on: boolean;
  /** Nothing answers: neither on nor off is known. */
  away: boolean;
  title: string;
  sub: string;
  app: string;
  picture: string | null;
  camera: string | null;
  /** Seconds; `pos` at `now`. */
  progress: { pos: number; dur: number; running: boolean } | null;
  playing: boolean;
  /** The level in per cent, when a player says it. */
  volume: number | null;
  muted: boolean;
  /** What each button sends; a key that nothing can serve is missing. "previous" / "next" stand in for the winding keys. */
  calls: Partial<Record<TvKey | "previous" | "next", Call>>;
  /** It has an arrow pad. */
  remote: boolean;
  source: { entity: string; list: string[]; now: string } | null;
  power: Call | null;
  /** Ask before the power button. */
  ask: boolean;
}

/** An app's name; an Android package ("com.example.tv") is none. */
const appName = (st: HassEntity): string => (/^[a-z]\w*(\.\w+)+$/i.test(text(st.attributes.app_name)) ? "" : text(st.attributes.app_name));

/** How much a player says about what is on. */
function tells(st: HassEntity): number {
  const title = text(st.attributes.media_title) ? 2 : 0;
  return st.state === "playing" ? 4 + title : st.state === "paused" || st.state === "buffering" ? 2 + title : lit(st) && (appName(st) || text(st.attributes.source)) ? 1 : 0;
}

/** The entities of the TV, kept until the registry or the plan's players change: a view asks on every state. */
let kept: { entities: unknown; devices: unknown; key: string; ids: string[] } | null = null;
function entitiesOf(hass: HomeAssistant, { players, others }: Pick<TvPlace, "players" | "others">): string[] {
  const key = `${players.join()}|${others?.join()}`;
  if (!kept || kept.entities !== hass.entities || kept.devices !== hass.devices || kept.key !== key) kept = { entities: hass.entities, devices: hass.devices, key, ids: tvEntities(hass, players, others) };
  return kept.ids;
}

/** The remote of a TV: the editor's pick, none, or the one found. */
export function tvRemote(hass: HomeAssistant, place: Pick<TvPlace, "players" | "binds" | "others">): string | null {
  const own = place.binds[TV_REMOTE_BIND];
  return own === "none" ? null : own ? (hass.states[own] ? own : null) : findRemote(hass, entitiesOf(hass, place));
}

/**
 * Turns the TV on or off. The editor's choice first (a script runs, a button is pressed, anything else is turned on or
 * off); else the player of the remote's own integration, which knows the TV itself (turning a Cast player off only ends
 * its app), then any other player that can, then the remote entity.
 */
export function powerCall(hass: HomeAssistant, on: boolean, players: readonly string[], remote: string | null, own?: string): Call | null {
  const call = (id: string, service: string, d = domain(id)): Call => ({ domain: d, service, data: { entity_id: id } });
  const service = on ? "turn_off" : "turn_on";
  if (own === "none") return null;
  if (own) {
    const d = domain(own);
    if (d === "script" || d === "scene") return call(own, "turn_on");
    return d === "button" || d === "input_button" ? call(own, "press") : call(own, service, "homeassistant");
  }
  const can = (id: string) => {
    const f = hass.states[id]?.attributes.supported_features;
    return !!hass.states[id] && (typeof f !== "number" || (f & (on ? TURN_OFF : TURN_ON)) !== 0);
  };
  const same = players.find((id) => !!remote && platform(hass, id) === platform(hass, remote) && can(id));
  // on: the card's own player, as its power button always did; off: the remote's own integration first (Samsung's turns a
  // Frame fully off, where another one may leave it showing art)
  const direct = players.filter((id) => can(id) && !/^(cast|dlna_dmr|plex|music_assistant)$/.test(platform(hass, id)));
  const player = (on ? same : direct[0]) ?? same ?? direct[0];
  if (player) return call(player, service);
  if (remote && SAYS_ON.has(platform(hass, remote))) return call(remote, service);
  const last = players.find(can);
  return last ? call(last, service) : null;
}

/** Everything the TV view shows and what its buttons send. `now`: the moment shown (ms). */
export function tvInfo(hass: HomeAssistant, place: TvPlace, now: number): TvInfo {
  const entities = entitiesOf(hass, place);
  const remote = tvRemote(hass, place);
  const all = entities.filter((id) => domain(id) === "media_player" && hass.states[id]);
  // a music server's player keeps its last queue for days: beside the TV's own it counts only while it plays (#775)
  const heard = all.filter((id) => platform(hass, id) !== "music_assistant" || hass.states[id]!.state === "playing");
  const players = heard.length ? heard : all;
  const state = (id: string) => hass.states[id]!;
  const says = remote && SAYS_ON.has(platform(hass, remote)) ? hass.states[remote]?.state : undefined;
  const on = says === "on" || says === "off" ? says === "on" : players.some((id) => lit(state(id)));
  const away = says !== "on" && says !== "off" && players.every((id) => isUnavailable(state(id)));

  // what is on: the player that says most; the app from any of them (Cast knows the title, Android TV the app)
  const best = [...players].sort((a, b) => tells(state(b)) - tells(state(a)))[0];
  const st = on && best && tells(state(best)) ? state(best) : null;
  const a = st?.attributes ?? {};
  const app = on ? ((st && appName(st)) || players.map((id) => (lit(state(id)) ? appName(state(id)) : "")).find(Boolean) || text(a.source)) : "";
  const title = text(a.media_title);
  const dur = Number(a.media_duration);
  const at = Date.parse(text(a.media_position_updated_at));
  const running = st?.state === "playing";
  const pos = Number(a.media_position ?? NaN) + (running && at ? Math.max(0, now - at) / 1000 : 0);

  const can = (id: string, bit: number) => (Number(state(id).attributes.supported_features) & bit) !== 0;
  const live = players.filter((id) => lit(state(id)));
  const player = (bit: number) => (best && lit(state(best)) && can(best, bit) ? best : live.find((id) => can(id, bit)));
  const media = (id: string | undefined, service: string, data = {}): Call | undefined => (id ? { domain: "media_player", service, data: { entity_id: id, ...data } } : undefined);
  const keys = (remote && remoteKeys(hass, remote)) || {};
  const calls: TvInfo["calls"] = {};
  for (const k of TV_KEYS) {
    const name = keys[k];
    if (name) calls[k] = domain(remote!) === "remote" ? { domain: "remote", service: "send_command", data: { entity_id: remote, command: name } } : { domain: "webostv", service: "button", data: { entity_id: remote, button: name } };
  }
  const loud = live.find((id) => typeof state(id).attributes.volume_level === "number");
  const muted = live.some((id) => state(id).attributes.is_volume_muted === true);
  const step = player(VOLUME_STEP | VOLUME_SET);
  calls.volume_up ??= media(step, "volume_up");
  calls.volume_down ??= media(step, "volume_down");
  calls.mute ??= media(player(MUTE), "volume_mute", { is_volume_muted: !muted });
  // a player that says what it does is told what to do; else the remote's key switches between the two
  const knows = st && ["playing", "paused"].includes(st.state) && can(best!, running ? PAUSE : PLAY);
  calls.play_pause = knows ? media(best, running ? "media_pause" : "media_play") : (calls.play_pause ?? media(player(PLAY | PAUSE), "media_play_pause"));
  if (!calls.rewind) calls.previous = media(player(PREVIOUS), "media_previous_track");
  if (!calls.forward) calls.next = media(player(NEXT), "media_next_track");

  const sources = live.find((id) => can(id, SELECT_SOURCE) && Array.isArray(state(id).attributes.source_list) && (state(id).attributes.source_list as unknown[]).length > 0);
  const own = place.binds[TV_POWER_BIND];
  const camera = place.binds[TV_CAMERA_BIND];
  const power = powerCall(hass, on, players, remote, own);
  return {
    name: place.name || entityName(hass, place.players[0]!),
    on,
    away,
    title,
    sub: text(a.media_series_title) || text(a.media_artist) || text(a.media_album_name),
    app: app === title ? "" : app,
    picture: text(a.entity_picture) || null,
    camera: linked(camera) && hass.states[camera] ? camera : null,
    progress: dur > 0 && pos >= 0 ? { pos: Math.min(pos, dur), dur, running } : null,
    playing: running,
    volume: loud ? Math.round((state(loud).attributes.volume_level as number) * 100) : null,
    muted,
    calls,
    remote: !!calls.up,
    source: sources ? { entity: sources, list: (state(sources).attributes.source_list as unknown[]).map(String), now: text(state(sources).attributes.source) } : null,
    // Home Assistant drops an action on an entity that is unavailable: no button that does nothing
    power: power && (hass.states[String(power.data.entity_id)]?.state ?? "unavailable") !== "unavailable" ? power : null,
    ask: place.confirm,
  };
}
