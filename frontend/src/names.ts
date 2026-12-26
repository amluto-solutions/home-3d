// Names for people. A device is called what its installer or its integration wrote ("TasmotaPlug7_Washing_Machine",
// "B_Study High resolution channel", "shellyfloodg4 Flood"); a list, a sheet or a warning shows what the thing is
// ("Washing machine", "Study", "Water sensor"). One place for all lists. Only what is SHOWN is cleaned: links, searches
// by entity and everything the plan keeps go by the entity. A name that the owner gave in the plan is never touched.
//
//   cleanName(hass, id, { plan, room })  one device; `plan`: the building, its own name for the device wins (the
//                                        placement's, else that of the item it is linked to) and is used as it is;
//                                        `room`: the room the list is about, its name is left out
//   cleanNames(hass, ids, { plan, room }) a whole list: the same, and two of the same name are told apart by what they are
//   cleanText(text, extra)               a name without an entity (a device, a zone); "" when nothing for people is in it
//   planName(plan, id)                  only the plan's own name, or null
//   inSentence(hass, room)               a room inside an English sentence: "the lounge", "Ann's study"

import { entityAreaId } from "./devices.ts";
import { translate, uiLanguage, type I18nKey } from "./i18n.ts";
import type { Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** Makers of modules and bridges: their word says nothing about what the thing does. (A TV may stay a "Philips TV".) */
const MAKER = "tasmota|shelly|sonoff|athom|tuya|smart ?life|zigbee2mqtt|zigbee|z-?wave|esphome|esp(?:32|8266)|nodemcu|meross|kasa|tapo|gosund|aqara|nous|myenergi|givtcp|givenergy|ubiquiti|unifi|reolink|hikvision|dahua|roborock|dreame|ecovacs|xiaomi";
const MAKER_WORD = new RegExp(`^(?:${MAKER})$`, "i");
const MAKER_GLUED = new RegExp(`^(?:${MAKER})(?=[a-z0-9])`, "i");
/** Words after a maker that name a model: "Shelly Plus 1PM", "Shelly-TRV", "TasmotaPlug7", "EM3". */
const MODEL_WORD = /^(?:plug\d*|plus|gen\d|g\d|v\d|mini\d|\d?pm\d*|\d?em\d*|trv|ht|h&t|rgbw?\d*|switch\d+|relay\d*|module)$/i;
/** Codes nobody says: a serial number, a type plate, an address. */
const CODE = /^(?=(?:[^\d]*\d){3})(?=.*[a-z])[a-z0-9]{8,}$|^\d{7,}$|^(?:\d{1,3}\.){3}\d{1,3}$|^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$|^rgbw{0,2}$|^0x[0-9a-f]+$/i;
/** What a camera's integration adds for its streams. */
const STREAM = /\b(?:(?:insecure |rtsps? )?(?:high|medium|low|package|ultra) (?:resolution|res|quality)(?: channel| stream)?(?: \(insecure\))?|(?:main|sub|third|first|second) ?stream|profile[ _]?\d+|channel \d+|fluent|balanced|(?:hauptstrom|teilstrom)|snapshots?)\b/gi;
/** Notes to the household, not names. */
const NOTE = /[-–(\s]*\b(?:do not (?:turn|switch) (?:off|on)|don'?t (?:turn|switch) (?:off|on)|always on|nicht (?:ausschalten|abschalten))\b[)\s]*/gi;
/** Two words in one that are one word all the same. */
const ONE_WORD = /^(?:HomePod|HomeKit|PlayStation|SwitchBot|MacBook|AirPods|AirPort|SoundTouch|SoundLink|SmartThings|FireTV|AppleTV|GoXLR|WiFi|LaMetric|YouTube|DeLonghi|LuxaFlex|OwnTone|LibreELEC|OpenWrt|TomTom|iPad|iPhone|iMac)/i;
/** Common words, small in the middle of a name ("Washing Machine" → "Washing machine"); names of people and makers keep their capital. */
const COMMON = new Set(
  "lamp lamps light lights lighting ceiling floor table desk wall spot spots strip machine dryer washer fan heater heating radiator thermostat blind blinds curtain curtains shutter window door gate lock speaker speakers display screen sensor motion camera plug socket sockets switch left right top bottom front back rear side big small large middle upper lower tree trees garden garage attic network filament hose pipe hosepipe sink oven hob microwave cabinet cooker hood fridge freezer dishwasher kettle toaster printer pump rack star colour color cherry chamber tower mirror drawers arm outdoor indoor entrance stairs power water leak flood red green blue white and of the in on by with".split(" "),
);
/** What a sensor's name says after the thing itself, by its device class. */
const TAILS: Record<string, RegExp> = {
  door: /[\s-]+(?:contact|opening|door sensor|sensor|kontakt)$/i,
  window: /[\s-]+(?:contact|opening|window sensor|sensor|kontakt)$/i,
  opening: /[\s-]+(?:contact|opening|sensor|kontakt)$/i,
  garage_door: /[\s-]+(?:contact|opening|sensor|kontakt)$/i,
};
/** What a device is called when its name says nothing: by its class first, then by its domain. */
const FALLBACK: Record<string, I18nKey> = {
  moisture: "name_water_sensor",
  smoke: "name_smoke_alarm",
  gas: "name_gas_alarm",
  carbon_monoxide: "name_co_alarm",
  motion: "name_motion",
  occupancy: "name_motion",
  presence: "name_motion",
  door: "name_door",
  garage_door: "name_garage_door",
  window: "name_window",
  tv: "name_tv",
  light: "name_light",
  switch: "name_plug",
  camera: "name_camera",
  climate: "name_heating",
  cover: "name_blind",
  fan: "name_fan",
  media_player: "name_speaker",
  vacuum: "name_vacuum",
  lock: "name_lock",
  water_heater: "name_hot_water",
  power: "name_power",
  energy: "name_energy",
};
/** Sensors that are called by what they watch: the words of their own for it go, ours follows ("Kitchen flood" → "Kitchen water sensor"). */
const WATCHES: Record<string, RegExp> = {
  moisture: /^(?:flood|leak|moisture|sensor|detector)$/i,
  smoke: /^(?:smoke|sensor|detector|alarm)$/i,
  gas: /^(?:gas|sensor|detector|alarm)$/i,
  carbon_monoxide: /^(?:carbon|monoxide|co|sensor|detector|alarm)$/i,
  motion: /^(?:motion|occupancy|presence|sensor|detector)$/i,
  occupancy: /^(?:motion|occupancy|presence|sensor|detector)$/i,
  presence: /^(?:motion|occupancy|presence|sensor|detector)$/i,
};
/** A meter's value stands beside its name: "Tumble dryer ENERGY power" is the tumble dryer. */
const METERED = /^(?:energy|power|total|consumption|usage|leistung|verbrauch|energie)$/i;
/** Only a side or a number is left of a name: what it is goes in front ("Camera left", "Light 2"). */
const ONLY_SIDE = /^(?:(?:left|right|top|bottom|front|back|rear|side|middle|upper|lower|links|rechts|oben|unten|\d+)\s?)+$/i;
/** Words that say what a thing is: a name with one says enough, even when an area is called the same ("Front door"). */
const SAYS_WHAT = /(?:lights?|lamps?|door|window|speakers?|\btv|fan|blinds?|camera|gate)$/i;

const fold = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** "AtticFloorHeating" → "Attic Floor Heating": only words that are plainly two (each part three letters or more). */
function uncamel(word: string): string {
  if (ONE_WORD.test(word)) return word;
  const parts = word.split(/(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll}{2})/u);
  return parts.length > 1 && parts.every((p) => /^\p{L}{3,}\d*$/u.test(p)) ? parts.join(" ") : word;
}

/** Words said twice in a row ("Robbie Robbie", "Kitchen kitchen tap") once. */
function once(words: string[]): string[] {
  for (let n = Math.floor(words.length / 2); n >= 1; n--) {
    for (let i = 0; i + 2 * n <= words.length; i++) {
      if (words.slice(i, i + n).every((w, k) => fold(w) === fold(words[i + n + k]!))) return once([...words.slice(0, i), ...words.slice(i + n)]);
    }
  }
  return words;
}

/** A sentence's capitals: the first word large, common words after it small. A word in other letters stays as it is. */
function sentence(words: string[]): string {
  const small = words.map((w, i) => (i && COMMON.has(w.toLowerCase()) && /^\p{Lu}\p{Ll}*$/u.test(w) ? w.toLowerCase() : w)).join(" ");
  return /^\p{Ll}(?!\p{Lu})/u.test(small) ? small.charAt(0).toLocaleUpperCase() + small.slice(1) : small;
}

const memo = new Map<string, string>();

/**
 * A name without what only the installer knows: channels, serial numbers, addresses, makers of modules, letters for
 * sorting, underscores. `extra`: more words to leave out (the device's own model). "" when nothing is left.
 */
export function cleanText(text: string, extra = ""): string {
  const key = `${extra}\n${text}`;
  const known = memo.get(key);
  if (known !== undefined) return known;
  let s = ` ${text} `.replace(NOTE, " ").replace(/_/g, " \u0001").replace(STREAM, " ").trim();
  // a letter or a number in front, for sorting: "B_Study", "C_ Doorbell", "12-Robbie"
  s = s.replace(/^\p{L}\s*\u0001\s*/u, "").replace(/\u0001/g, "");
  s = s.replace(/(^|\s)\d{1,3}-(?=\p{Lu}\p{Ll})/gu, "$1");
  if (extra) {
    const model = extra.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${model}(?![\\p{L}\\p{N}])`, "giu"), " ");
  }
  // a type plate or a maker in brackets: "(QE55…)", "(Chromecast)"
  s = s.replace(/[([]([^()[\]]*)[)\]]/g, (all, inner: string) => (inner.trim().split(/[\s/]+/).every((w) => !w || CODE.test(w) || MAKER_WORD.test(w) || /^(?:chromecast|cast|dlna|remote)$/i.test(w)) ? " " : all));
  const out: string[] = [];
  const strip = /rgbw/i.test(s); // a light strip's controller: "Hedge_300_RGBW", its length says nothing
  let maker = false;
  for (const raw of s.split(/\s+/)) {
    // a module's name is glued with hyphens: "Shelly-Cellar-Pump", "TasmotaPlug7-FrontLeftPlug"
    const glued = MAKER_WORD.test(raw.split("-")[0]!) || MAKER_GLUED.test(raw);
    if (glued) maker = true;
    const joined = /^(?:\p{L}{4,}-){2,}\p{L}{4,}$/u.test(raw) || (strip && /rgbw/i.test(raw));
    for (let w of glued || maker || joined ? raw.split("-") : [raw]) {
      w = w.replace(MAKER_GLUED, "").replace(maker ? /^plug\d+$|(?<=\p{Ll}{3})g\d$/iu : /$^/, "");
      if (!w || MAKER_WORD.test(w) || CODE.test(w) || (maker && MODEL_WORD.test(w)) || (strip && /^\d{3,}$/.test(w))) continue;
      out.push(...uncamel(w).split(" "));
    }
  }
  // signs that stood between words that are gone
  while (out.length && /^[-–—·:,/|]+$/.test(out[0]!)) out.shift();
  while (out.length && /^[-–—·:,/|]+$/.test(out[out.length - 1]!)) out.pop();
  const words = once(out.filter((w, i) => !(/^[-–—·|]+$/.test(w) && /^[-–—·|]+$/.test(out[i + 1] ?? ""))));
  // only numbers and signs are left: nothing for people
  const clean = words.some((w) => /\p{L}{2}/u.test(w) || (/\p{L}/u.test(w) && words.length === 1)) ? sentence(words) : "";
  if (memo.size > 4000) memo.clear();
  memo.set(key, clean);
  return clean;
}

/** A room's name to compare: "Anns Study", "Ann Study" and "Ann's study" are one, and so are "Livingroom" and "Living room". */
const roomFold = (words: string[]) => fold(words.map((w) => (w.length > 4 ? w.replace(/['’]?s$/i, "") : w)).join(""));

/** A name without the room's in front of it (or, with `behind`, after it); null when nothing else is left. */
function withoutRoom(name: string, room: string, behind: boolean): string | null {
  const words = name.split(" ");
  const want = roomFold(room.split(/\s+/));
  if (!want) return name;
  for (let n = 1; n <= words.length; n++) {
    if (roomFold(words.slice(0, n)) === want) return n === words.length ? null : sentence(words.slice(n));
    if (behind && n < words.length && roomFold(words.slice(-n)) === want) {
      const rest = words.slice(0, -n);
      // "Fan of the kitchen", "Lamp in lounge": the small word before the room goes with it
      while (rest.length > 1 && /^(?:in|of|the|im|der|du|de|la|-|–|·)$/i.test(rest[rest.length - 1]!)) rest.pop();
      return sentence(rest);
    }
  }
  return name;
}

/** The names that the owner gave in the plan, by entity; made once per plan (a changed plan is a new object). */
const planNames = new WeakMap<object, Map<string, string>>();

/** The plan's own name for a device: its placement's, else that of the item it is linked to; null when it has none. */
export function planName(plan: Pick<Building, "floors"> | null | undefined, id: string): string | null {
  if (!plan) return null;
  let names = planNames.get(plan.floors);
  if (!names) {
    planNames.set(plan.floors, (names = new Map()));
    const say = (entity: string | null | undefined, name: string | null | undefined) => {
      if (entity && name?.trim() && !names!.has(entity)) names!.set(entity, name.trim());
    };
    for (const f of plan.floors) for (const p of f.placements ?? []) say(p.entity_id, p.name);
    for (const f of plan.floors) for (const i of f.furniture ?? []) say(i.entity, i.name);
  }
  return names.get(id) ?? null;
}

export interface NameOptions {
  /** The plan: the owner's names in it win. Give it wherever there is one. */
  plan?: Pick<Building, "floors"> | null;
  /** The room the list is about, by name: "Lounge lamp" is "Lamp" there. Leave it out where the room is not said. */
  room?: string | null;
  /** Another name of the owner's (a card's title): used as it is, before the plan's. */
  own?: string | null;
}

/** The word for what a device is ("Speaker"), or "". */
function kindWord(hass: HomeAssistant, id: string): string {
  const cls = String(hass.states[id]?.attributes.device_class ?? "");
  const domain = id.slice(0, id.indexOf("."));
  // the class of a player counts for a TV only, that of a switch or a blind never
  const key = (domain === "binary_sensor" || domain === "sensor" || (domain === "media_player" && cls === "tv") ? FALLBACK[cls] : undefined) ?? FALLBACK[domain];
  return key ? translate(hass, key) : "";
}

/** What a device is called, for people. Never empty. */
export function cleanName(hass: HomeAssistant, id: string, opts: NameOptions = {}): string {
  const given = opts.own?.trim() || planName(opts.plan, id);
  if (given) return given;
  const st = hass.states[id];
  const entry = hass.entities?.[id];
  const device = entry?.device_id ? hass.devices?.[entry.device_id] : undefined;
  const cls = String(st?.attributes.device_class ?? "");
  const domain = id.slice(0, id.indexOf("."));
  // a model with a number is a type plate; "Room" and "Plug" are words
  const model = typeof device?.model === "string" && device.model.length > 1 && /\d/.test(device.model) ? device.model : "";
  const raw = (st?.attributes.friendly_name as string | undefined) ?? entry?.name ?? id.slice(id.indexOf(".") + 1);
  let name = cleanText(raw, model) || cleanText(raw);
  // a plug that is only a number may say in its model field what hangs on it (Tasmota: "Plug3-Printer")
  if (!name && /^plug\d+[-_ ]/i.test(model)) name = cleanText(model.replace(/^plug\d+[-_ ]+/i, ""));
  if (domain === "camera") name = name.replace(/[\s-]+(?:camera|cam|kamera)$/i, "");
  if (TAILS[cls]) name = name.replace(TAILS[cls]!, "");
  if (domain === "sensor" && (cls === "power" || cls === "energy")) {
    const words = name.split(" ");
    while (words.length && METERED.test(words[words.length - 1]!)) words.pop();
    name = words.join(" ");
  }
  const watches = domain === "binary_sensor" ? WATCHES[cls] : undefined;
  if (watches) name = name.split(" ").filter((w) => !watches.test(w)).join(" ");
  const kind = kindWord(hass, id);
  const withKind = (rest: string): string => `${rest} ${kind.charAt(0).toLocaleLowerCase()}${kind.slice(1)}`;
  // all lamps of a room in one (a Hue room, a light group)
  const all = domain === "light" && (device?.model === "Room" || !!st?.attributes.is_hue_group || Array.isArray(st?.attributes.entity_id));
  if (!name) return kind || raw;
  if (!opts.room) return watches ? withKind(name) : name;
  const area = entityAreaId(hass, id);
  const areaName = area ? hass.areas?.[area]?.name : null;
  let left = withoutRoom(name, opts.room, true);
  if (left && areaName) {
    const rest = withoutRoom(left, areaName, false);
    left = rest === null && SAYS_WHAT.test(left) && !watches ? left : rest;
  }
  if (all && (!left || roomFold(name.split(" ")).includes(roomFold(opts.room.split(" "))))) return translate(hass, "name_all_lights");
  if (!left) return kind || name;
  if (watches) return withKind(left);
  if (kind && ONLY_SIDE.test(left)) return `${kind} ${left.charAt(0).toLocaleLowerCase()}${left.slice(1)}`;
  return left;
}

/**
 * The names of a whole list. Two devices with one name are told apart: by what they are ("Office · light", "Office ·
 * speaker"), and two of one kind by a number.
 */
export function cleanNames(hass: HomeAssistant, ids: readonly string[], opts: Omit<NameOptions, "own"> & { own?: (id: string) => string | null | undefined } = {}): Map<string, string> {
  const out = new Map(ids.map((id) => [id, cleanName(hass, id, { plan: opts.plan, room: opts.room, own: opts.own?.(id) })] as const));
  const twins = new Map<string, string[]>();
  for (const [id, name] of out) twins.set(fold(name) || name, [...(twins.get(fold(name) || name) ?? []), id]);
  for (const same of twins.values()) {
    if (same.length < 2) continue;
    const kinds = same.map((id) => kindWord(hass, id));
    const count = new Map<string, number>();
    const shared = kinds.every((k) => k === kinds[0]);
    same.forEach((id, i) => {
      if (opts.own?.(id)?.trim() || planName(opts.plan, id)) return;
      const kind = kinds[i]!;
      const nth = (count.get(kind) ?? 0) + 1;
      count.set(kind, nth);
      const base = out.get(id)!;
      const word = !shared && kind && fold(kind) !== fold(base) ? `${base} · ${/^\p{Lu}+$/u.test(kind) ? kind : kind.toLocaleLowerCase()}` : base;
      out.set(id, nth > 1 ? `${word} ${nth}` : word);
    });
  }
  return out;
}

/** The English words for rooms: small inside a sentence ("the lounge"), while a person's name keeps its capital ("the Smith room"). */
const ROOM_WORDS = new Set("room lounge living dining kitchen hall hallway landing bathroom bedroom master main guest spare family utility garage conservatory attic loft cellar basement downstairs upstairs top middle ground first second airing understairs study office playroom nursery laundry pantry porch entrance entryway stairs shower toilet terrace garden driveway balcony shed workshop".split(" "));

/**
 * A room inside an English sentence: "the lounge", "Ann's study", "bedroom 2". The texts of the other languages put the
 * name after a colon, so there it stays as it is.
 */
export function inSentence(hass: HomeAssistant | undefined, room: string): string {
  if (!/^en\b/i.test(uiLanguage(hass)) || !room) return room;
  const small = room.replace(/\p{Lu}\p{Ll}+/gu, (w) => (ROOM_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w));
  return /^\S+['’]s?\s/.test(room) || /\d$/.test(room) ? small : `the ${small}`;
}
