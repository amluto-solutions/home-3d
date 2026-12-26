// The search of the 3D view as answers (#811): not names, but the thing asked for, with its state and a way to switch it.
//   "lounge"          the room first: "Lounge · 8 lights on · Off", then what is in it
//   "lounge lights"   the room's lights together, then each lamp
//   "all off"         every light of the house, then the rooms that are lit
//   "open"            the windows, doors and blinds that are open
//   "what is on"      the rooms with light, then players, fans and plugs that run
//   "tv", "hoover"    words people use, for each language in the texts (find_w_*), small typing errors forgiven
// Pure code: components/search-results.ts draws the rows and switches.

import { confirmEntities, furnitureEntities, isActive, isUnavailable, kindOf, openingEntities, openingState, openingOpen, type DeviceKind } from "./devices.ts";
import { fuzzyEquals } from "./fuzzy.ts";
import { translate, type I18nKey } from "./i18n.ts";
import { maySwitch } from "./may-switch.ts";
import { litRooms, type LitRoom } from "./lights-once.ts";
import { stateText } from "./markers.ts";
import { tvRest, tvShows } from "./media-groups.ts";
import { type Building } from "./model.ts";
import { cleanName, cleanNames, planName } from "./names.ts";
import { oneEach, speaker } from "./one-device.ts";
import { searchIndex, type SearchItem } from "./search.ts";
import { tvInfo, tvPlace } from "./tv-remote.ts";
import type { HomeAssistant } from "./types.ts";
import { wallCameras } from "./camera-wall.ts";

export interface Answer {
  id: string;
  kind: "room" | "lights" | "device" | "note";
  name: string;
  /** Its room, when the name does not say it. */
  where: string;
  state: string;
  icon: DeviceKind | "room" | null;
  /** It is on, open or running: the row is lit. */
  on: boolean;
  /** Nothing of it answers: such rows stand last, under a heading of their own. */
  away?: boolean;
  /** What the row's button does; none: the row only leads there. `calls` "toggle" is a switch, "off"/"on" a word. */
  act?: { look: "switch" | "word"; to: "on" | "off" | "open" | "close"; ids: string[] };
  /** Where a tap leads: a room, or a device as the index knows it. */
  room?: { floorId: string; roomId: string };
  item?: SearchItem;
}

const fold = (s: string) => s.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/['’`]/g, "");
const split = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Scripts that are written without spaces. */
const DENSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** "厨房灯" is "厨房" and "灯": cuts a word that has no spaces at the words that are known, the longest first; what is between them stays. */
export function cutDense(word: string, known: ReadonlySet<string>): string[] {
  if (known.has(word) || !DENSE.test(word)) return [word];
  const longest = Math.max(0, ...[...known].map((w) => w.length));
  const out: string[] = [];
  let left = "";
  for (let i = 0; i < word.length; ) {
    let n = Math.min(longest, word.length - i);
    while (n && !known.has(word.slice(i, i + n))) n--;
    if (n) {
      if (left) out.push(left);
      left = "";
      out.push(word.slice(i, i + n));
      i += n;
    } else left += word[i++];
  }
  return left ? [...out, left] : out;
}

const KIND_WORDS = {
  light: "find_w_light",
  cover: "find_w_blind",
  climate: "find_w_heating",
  tv: "find_w_tv",
  music: "find_w_music",
  plug: "find_w_plug",
  camera: "find_w_camera",
  door: "find_w_door",
  window: "find_w_window",
  vacuum: "find_w_vacuum",
  fan: "find_w_fan",
} as const satisfies Record<string, I18nKey>;
type Kind = keyof typeof KIND_WORDS;

interface Known {
  item: SearchItem;
  /** Everything it is (one-device.ts): a TV's players, else itself. */
  ids: string[];
  tv: boolean;
  name: string;
  /** Words of the name, then those of the room and of the entity: a hit in the name counts more. */
  words: string[];
  more: string[];
  /** The room it is in, else its floor; "" when the name says it. */
  room: string;
  kinds: Kind[];
  last: boolean;
}

interface Index {
  hass: HomeAssistant["entities"];
  building: Building;
  language: string;
  links: ReturnType<typeof furnitureEntities>;
  items: Map<string, SearchItem>;
  devices: Known[];
  rooms: { floorId: string; roomId: string; name: string; floor: string; words: string[][] }[];
  kinds: [Kind, string[]][];
  /** The words that cut a phrase without spaces; made when one is typed. */
  known?: ReadonlySet<string>;
}

let memo: Index | null = null;

/** Everything one can ask for, worked out once per plan, registry and language. */
function indexOf(hass: HomeAssistant, b: Building): Index {
  const language = hass.language ?? "";
  if (memo && memo.hass === hass.entities && memo.building === b && memo.language === language) return memo;
  const words = (key: I18nKey) => translate(hass, key).split(",").flatMap(split);
  const many = b.floors.length > 1;
  // one row per camera, by its place; its other streams and the machines' pictures stay out
  const cams = new Map(wallCameras(hass, b).map((c) => [c.id, c]));
  const found = searchIndex(hass, b).filter((it) => it.entity && (!it.entity.startsWith("camera.") || cams.has(it.entity)));
  const itemOf = new Map(found.map((it) => [it.entity!, it]));
  // a TV, a speaker, a robot: one row each, however many integrations know it
  const links = furnitureEntities(hass, b.floors);
  const things = new Map<string, { ids: string[]; own: string | null; tv: boolean }>();
  const inside = new Set<string>();
  for (const { ids: all, tv } of oneEach(hass, b, new Map(found.map((it) => [it.entity!, it.roomId])), links)) {
    const ids = all.filter((id) => itemOf.has(id));
    if (!ids.length) continue;
    ids.slice(1).forEach((id) => inside.add(id));
    // the plan's name for the item, else for one of its marks
    things.set(ids[0]!, { ids, own: tv?.item?.name?.trim() || ids.map((id) => planName(b, id)).find(Boolean) || null, tv: !!tv });
  }
  const items = found.filter((it) => !inside.has(it.entity!));
  const roomName = new Map(b.floors.flatMap((f) => f.rooms.map((r) => [r.id, r.name] as const)));
  const byRoom = new Map<string, SearchItem[]>();
  for (const it of items) byRoom.set(it.roomId ?? "", [...(byRoom.get(it.roomId ?? "") ?? []), it]);
  const devices: Known[] = [];
  for (const [roomId, list] of byRoom) {
    const room = roomName.get(roomId);
    const names = cleanNames(hass, list.map((it) => it.entity!), { plan: b, room, own: (id) => (things.get(id)?.ids.length ?? 0) > 1 ? things.get(id)!.own : null });
    for (const item of list) {
      const id = item.entity!;
      const cam = cams.get(id);
      const name = cam ? cam.name : (names.get(id) ?? cleanName(hass, id, { plan: b, room }));
      const { ids = [id], tv = false } = things.get(id) ?? {};
      const kinds: Kind[] = tv ? ["tv", "music"] : kindsOf(hass.states[id], item, name, cam?.group === "door");
      devices.push({
        item,
        ids,
        tv,
        name,
        words: split(name),
        more: [...split(item.where), ...ids.flatMap((x) => [...split(itemOf.get(x)!.name), ...split(x.slice(x.indexOf(".") + 1))])],
        room: !room ? item.where : room === name ? "" : room,
        kinds,
        last: /^(sensor|binary_sensor|event|button|image|number|select)\./.test(id),
      });
    }
  }
  const areas = hass.areas ?? {};
  const rooms = b.floors.flatMap((f) =>
    f.rooms
      .filter((r) => r.points.length >= 3 && r.name.trim())
      .map((r) => ({ floorId: f.id, roomId: r.id, name: r.name, floor: many ? f.name : "", words: [r.name, ...(r.aliases ?? []), r.area_id ? (areas[r.area_id]?.name ?? "") : ""].map(split).filter((w) => w.length) })),
  );
  const kinds = (Object.keys(KIND_WORDS) as Kind[]).map((k) => [k, words(KIND_WORDS[k])] as [Kind, string[]]);
  return (memo = { hass: hass.entities, building: b, language, links, items: itemOf, devices, rooms, kinds });
}

/** What was typed, as words. */
function typedWords(hass: HomeAssistant, ix: Index, query: string): string[] {
  const typed = split(query);
  if (!typed.some((w) => DENSE.test(w))) return typed;
  if (!ix.known) {
    const lists = (["find_w_skip", "find_w_off", "find_w_on", "find_w_open", "find_w_close", "find_w_all"] as const).flatMap((k) => split(translate(hass, k)));
    const known = new Set([...lists, ...ix.kinds.flatMap(([, w]) => w), ...ix.rooms.flatMap((r) => r.words.flat())]);
    // a device's name counts as one word only when these do not say it: "厨房灯" asks for the kitchen's lights
    const names = ix.devices.flatMap((k) => [...k.words, ...k.more]).filter((w) => DENSE.test(w) && cutDense(w, known).some((x) => !known.has(x)));
    ix.known = new Set([...known, ...names]);
  }
  return typed.flatMap((w) => cutDense(w, ix.known!));
}

function kindsOf(st: HomeAssistant["states"][string] | undefined, item: SearchItem, name: string, bell: boolean): Kind[] {
  const cls = String(st?.attributes.device_class ?? "");
  switch (item.icon) {
    case "light":
      return ["light"];
    case "cover":
      return cls === "garage" || cls === "gate" || cls === "door" ? ["door"] : ["cover"];
    case "climate":
      return ["climate"];
    case "media":
      return cls === "tv" || /\btv\b/i.test(`${name} ${item.name}`) ? ["tv", "music"] : ["music"];
    case "switch":
      return ["plug"];
    case "camera":
      return bell ? ["camera", "door"] : ["camera"];
    case "lock":
      return ["door"];
    case "vacuum":
      return ["vacuum"];
    case "fan":
      return ["fan"];
    default:
      return cls === "window" ? ["window"] : cls === "door" || cls === "garage_door" || cls === "opening" ? ["door"] : cls === "temperature" ? ["climate"] : [];
  }
}

/** How well a typed word meets a word: 0 the same, 1 its start, 2 a slip of the finger, 3 inside it; null not at all. */
function meets(typed: string, word: string): number | null {
  if (typed === word) return 0;
  if (word.startsWith(typed)) return 1;
  if (fuzzyEquals(typed, word)) return 2;
  return (typed.length > 2 || DENSE.test(typed)) && word.includes(typed) ? 3 : null;
}

const best = (typed: string, words: readonly string[]): number | null => {
  let b: number | null = null;
  for (const w of words) {
    const m = meets(typed, w);
    if (m !== null && (b === null || m < b)) b = m;
  }
  return b;
};

/** A word people use for a kind, whole or with a slip: "ligths" is lights, "l" is nothing yet. */
const isWord = (typed: string, words: readonly string[]) => words.some((w) => w === typed || fuzzyEquals(typed, w));

/** A typed word is close enough to a room's name to mean the room. */
function roomHit(typed: readonly string[], words: readonly string[][]): number | null {
  let out: number | null = null;
  for (const name of words) {
    let sum = 0;
    const ok = typed.every((t) => {
      const m = best(t, name);
      if (m === null || m === 3) return false;
      sum += m;
      return true;
    });
    if (ok && (out === null || sum < out)) out = sum + (name.length - typed.length) * 0.1;
  }
  return out;
}

/** The rows for what was typed, best first; empty: nothing is like it. */
export function searchAnswers(hass: HomeAssistant, b: Building, query: string, limit = 14): Answer[] {
  const ix = indexOf(hass, b);
  const typed = typedWords(hass, ix, query);
  if (!typed.length) return [];
  const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
  const words = (key: I18nKey) => translate(hass, key).split(",").flatMap(split);
  const lit = litRooms(hass, b);
  const guarded = confirmEntities(hass, b.floors, b.settings.roof?.windows);
  /** What asks first or must stay on (a server, a freezer) has no switch here: its sheet asks. */
  const free = (id: string) => maySwitch(hass, id, guarded, planName(b, id)) === "free";
  const rows: Answer[] = [];

  // what is asked: a state ("off", "open"), every one ("all"), a kind ("lights"), and the words left, a name
  const skip = words("find_w_skip");
  const off = words("find_w_off");
  const on = words("find_w_on");
  const open = words("find_w_open");
  const close = words("find_w_close");
  const all = words("find_w_all");
  const has = (list: string[]) => typed.some((w) => list.includes(w));
  const verbs = [...off, ...on, ...open, ...close, ...all, ...skip];
  const rest = typed.filter((w) => !verbs.includes(w));
  const asked = rest.map((w) => ix.kinds.filter(([, list]) => isWord(w, list)).map(([k]) => k));
  const kinds = new Set(asked.flat());
  const named = rest.filter((_, i) => !asked[i]!.length);

  const device = (k: Known): Answer => {
    const id = speaker(hass, k.ids);
    const st = hass.states[id];
    const away = isUnavailable(st);
    const kind = kindOf(id);
    const item = ix.items.get(id) ?? k.item;
    if (k.tv && !away) {
      const tv = tvInfo(hass, tvPlace(hass, b, ix.links, k.ids[0]!), Date.now());
      const lit = tv.on || (!tv.said && tvRest(hass, id) > 1);
      const off = lit && tv.power?.domain === "media_player" && !tv.ask && k.ids.every(free) ? String(tv.power.data.entity_id) : null;
      const now = lit ? (tv.on && (tv.title || tv.app)) || (!tv.said && tvShows(hass, k.ids, id)) || stateText(hass, st) : translate(hass, "state_off");
      return { id: k.item.entity!, kind: "device", name: k.name, where: k.room, state: now, icon: k.item.icon, on: lit, act: off ? { look: "word", to: "off", ids: [off] } : undefined, item };
    }
    const running = !away && (kind === "cover" ? st!.state !== "closed" : kind === "camera" ? false : isActive(st));
    const ready = !away && k.ids.every(free);
    const act: Answer["act"] =
      ready && (kind === "light" || kind === "switch" || kind === "fan" || kind === "humidifier")
        ? { look: "switch", to: st!.state === "on" ? "off" : "on", ids: [id] }
        : ready && kind === "media" && st!.state !== "off"
          ? { look: "word", to: "off", ids: [id] }
          : ready && kind === "cover" && k.kinds.includes("cover")
            ? { look: "word", to: st!.state === "closed" ? "open" : "close", ids: [id] }
            : undefined;
    return { id, kind: "device", name: k.name, where: k.room, state: kind === "camera" && !away ? "" : stateText(hass, st), icon: k.item.icon, on: running, away: away || undefined, act, item };
  };
  const runsNow = (k: Known) => {
    const id = speaker(hass, k.ids);
    const tv = k.tv ? tvInfo(hass, tvPlace(hass, b, ix.links, k.ids[0]!), Date.now()) : null;
    return tv?.said ? tv.on : !isUnavailable(hass.states[id]) && (k.tv ? tvRest(hass, id) > 1 : isActive(hass.states[id]));
  };
  /** The lights of a room or of the house, as one row. */
  const lights = (id: string, name: string, list: readonly LitRoom[], where = "", kind: Answer["kind"] = "lights"): Answer => {
    const lamps = list.flatMap((r) => r.lights).filter((l) => !isUnavailable(hass.states[l]) && free(l));
    const lampsOn = lamps.filter((l) => hass.states[l]!.state === "on");
    const state = !lamps.length ? "" : !lampsOn.length ? t(lamps.length === 1 ? "find_light_off" : "find_lights_off") : t(lampsOn.length === 1 ? "now_lights_one" : "now_lights", { n: lampsOn.length });
    // the whole house is only ever switched off with one tap
    const act: Answer["act"] = lampsOn.length ? { look: "word", to: "off", ids: lampsOn } : lamps.length && list.length === 1 && !has(off) ? { look: "word", to: "on", ids: lamps } : undefined;
    return { id, kind, name, where, state, icon: kind === "room" ? "room" : "light", on: lampsOn.length > 0, act, ...(list.length === 1 ? { room: { floorId: list[0]!.floorId, roomId: list[0]!.roomId } } : {}) };
  };
  const room = (r: Index["rooms"][number]): Answer => {
    const own = lit.filter((x) => x.roomId === r.roomId);
    return { ...lights(`room:${r.roomId}`, r.name, own, r.floor, "room"), room: { floorId: r.floorId, roomId: r.roomId } };
  };
  const allLights = () => lights("all", t("name_all_lights"), lit);
  const litRows = () => lit.filter((r) => r.on.length).map((r) => lights(`lights:${r.roomId}`, r.name, [r]));
  const done = (list: Answer[]) => {
    const seen = new Set<string>();
    return list.filter((r) => !seen.has(r.id) && !!seen.add(r.id)).slice(0, limit);
  };

  if (!named.length) {
    // "what is on", "on": what must stay on all year says nothing
    if (has(on) && !has(off) && !kinds.size && typed.every((w) => verbs.includes(w))) {
      rows.push(...litRows(), ...ix.devices.filter((k) => !k.last && /^(media_player|fan|switch|vacuum|climate|humidifier)\./.test(k.item.entity!) && runsNow(k) && maySwitch(hass, k.item.entity!, null, k.name) !== "sheet").map(device));
      return rows.length ? done(rows) : [note(t("find_nothing_on"))];
    }
    // "all off", "off", "lights off", "all lights"
    if ((has(off) || has(all)) && (!kinds.size || (kinds.size === 1 && kinds.has("light")))) return done([allLights(), ...litRows()]);
    // "open", "open windows", "what is open"
    if (has(open)) {
      rows.push(...openThings(hass, b, ix, kinds).map((k) => (k.item.entity ? device(k) : opening(k))));
      if (rows.length) return done(rows);
      // "open" and "open windows" tell how it is; "open blinds" goes on to the blinds
      if (!kinds.has("cover")) return [note(t("find_nothing_open"))];
    }
  }

  const roomsHit = (list: readonly string[]) =>
    list.length
      ? ix.rooms
          .map((r) => ({ r, m: roomHit(list, r.words) }))
          .filter((x): x is { r: Index["rooms"][number]; m: number } => x.m !== null)
          .sort((x, y) => x.m - y.m)
          .slice(0, 4)
          .map((x) => x.r)
      : [];
  const places = roomsHit(named);
  if (kinds.has("light")) {
    // "lounge lights": the room's lights together; "lights": the house's, then the lit rooms
    if (places.length) rows.push(...places.flatMap((r) => { const own = lit.filter((x) => x.roomId === r.roomId && x.lights.length); return own.length ? [lights(`lights:${r.roomId}`, t("find_room_lights", { room: r.name }), own)] : []; }));
    else if (!named.length) rows.push(allLights(), ...litRows());
  } else rows.push(...roomsHit(rest.length ? rest : typed).map(room), ...(kinds.size ? [] : places.map(room)));

  const score = (k: Known): number | null => {
    let sum = k.last ? 1.5 : 0;
    const each = rest.length ? rest : typed;
    for (const w of each) {
      const own = best(w, k.words);
      const kind = k.kinds.some((x) => ix.kinds.some(([y, list]) => x === y && isWord(w, list))) ? -0.5 : null; // "tv": the TV before the lamp behind it
      const more = best(w, k.more);
      const at = [own, kind, more === null ? null : more + 1].filter((x): x is number => x !== null);
      if (!at.length) return null;
      sum += Math.min(...at);
    }
    if (k.ids.every((id) => isUnavailable(hass.states[id]))) sum += 20;
    return sum;
  };
  const found = ix.devices.map((k) => ({ k, s: score(k) })).filter((x): x is { k: Known; s: number } => x.s !== null);
  // of equal hits, what runs comes first: that is what one looks for
  const runs = (k: Known) => Number(k.item.icon === "light" ? hass.states[k.item.entity!]?.state === "on" : k.item.icon === "media" && runsNow(k));
  found.sort((x, y) => x.s - y.s || runs(y.k) - runs(x.k) || x.k.name.localeCompare(y.k.name));
  rows.push(...found.map((x) => device(x.k)));
  // "garage door" where no door tells its state: the garage itself
  if (!rows.length) rows.push(...places.map(room));
  return done(rows);
}

const note = (name: string): Answer => ({ id: "note", kind: "note", name, where: "", state: "", icon: null, on: false });

const opening = (k: Known): Answer => ({ id: `open:${k.item.name}:${k.item.x}`, kind: "device", name: k.name, where: k.item.where, state: "", icon: null, on: true, item: k.item });

/** Every window, door and blind that is open. */
function openThings(hass: HomeAssistant, b: Building, ix: Index, kinds: ReadonlySet<Kind>): Known[] {
  const want = (k: Kind) => !kinds.size || kinds.has(k);
  const seen = new Set<string>();
  const known = new Map(ix.devices.map((k) => [k.item.entity!, k]));
  const out: Known[] = [];
  const links = openingEntities(hass, b.floors);
  for (const f of b.floors)
    for (const o of f.openings) {
      const link = links.get(o.id);
      const id = link?.contact ?? link?.contact2;
      if (!id || seen.has(id) || !want(o.type === "window" ? "window" : "door") || !openingOpen(openingState(hass, link!, o.type), o.type)) continue;
      seen.add(id);
      const r = f.rooms.find((x) => x.id === o.room_id);
      const k = known.get(id);
      const item: SearchItem = k?.item ?? { kind: "device", name: "", where: r?.name ?? "", floorId: f.id, roomId: r?.id ?? null, entity: id, icon: kindOf(id), x: 0, z: 0, y: 1 };
      out.push(k ?? { item, ids: [id], tv: false, name: cleanName(hass, id, { plan: b, room: r?.name }), words: [], more: [], room: r?.name ?? f.name, kinds: [], last: false });
    }
  for (const k of ix.devices) {
    const id = k.item.entity!;
    const st = hass.states[id];
    if (seen.has(id) || !st || isUnavailable(st)) continue;
    const contact = /^binary_sensor\./.test(id) && (k.kinds.includes("window") || k.kinds.includes("door")) && st.state === "on";
    const blind = kindOf(id) === "cover" && st.state !== "closed";
    if ((contact || blind) && k.kinds.some(want)) out.push(k);
  }
  return out;
}

/** Every room, for "Nothing found": one tap away from anything. */
export function allRooms(hass: HomeAssistant, b: Building): { floorId: string; roomId: string; name: string }[] {
  // a chimney or a cupboard without a device answers nothing: it is left out, except in a plan that has no devices yet
  const used = new Set(indexOf(hass, b).devices.map((k) => k.item.roomId).filter(Boolean));
  return [...b.floors].sort((x, y) => x.elevation - y.elevation).flatMap((f) => f.rooms.filter((r) => r.name.trim() && !r.hide_in_picker && (!used.size || used.has(r.id))).map((r) => ({ floorId: f.id, roomId: r.id, name: r.name })));
}
