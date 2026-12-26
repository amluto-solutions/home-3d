// The camera wall's cameras and its layout (Kamera-Cockpit).
//
// wallCameras(hass, building): one entry per real camera (#810). Its streams are one, it has the name of its place
// ("Garage"), the front door comes first, then outside, then the rooms; what is offline comes last. Pictures of a
// printer and the map of a robot are no cameras: they live with their device.

import { isUnavailable } from "./devices.ts";
import { translate } from "./i18n.ts";
import { cameraMotionSensors } from "./markers.ts";
import type { Building } from "./model.ts";
import { cleanName, planName } from "./names.ts";
import { roomAt } from "./person-dots.ts";
import type { HomeAssistant } from "./types.ts";

export interface WallCamera {
  /** The entity for a small picture: the lightest stream. */
  id: string;
  /** The entity for the large picture: the best stream. */
  big: string;
  name: string;
  group: "door" | "outside" | "room";
  offline: boolean;
}

/** Whether a camera entity is a printer's picture or a robot's map. */
function belongsToMachine(hass: HomeAssistant, id: string): boolean {
  if (/\b(map|preview)\b/i.test(`${id.replace(/[._]/g, " ")} ${hass.states[id]?.attributes.friendly_name ?? ""}`)) return true;
  const device = hass.entities?.[id]?.device_id;
  if (!device) return false;
  return machines(hass.entities ?? {}).has(device);
}

/** The devices that vacuum, mow or print, found in one pass over the registry and kept while it stays the same object. */
const machinesOf = new WeakMap<object, Set<string>>();
function machines(entities: NonNullable<HomeAssistant["entities"]>): Set<string> {
  let set = machinesOf.get(entities);
  if (!set) {
    set = new Set();
    for (const e of Object.values(entities)) if (e.device_id && /^(vacuum|lawn_mower)\.|(nozzle|hotend|heatbed|print_(status|progress|stage))/.test(e.entity_id)) set.add(e.device_id);
    machinesOf.set(entities, set);
  }
  return set;
}

/** How fine a stream is, by its name: 0 low … 3 high. */
const fineness = (hass: HomeAssistant, id: string): number => {
  const text = `${id.replace(/[._]/g, " ")} ${hass.states[id]?.attributes.friendly_name ?? ""}`;
  return /\b(high|main|hd|4k|mainstream)\b/i.test(text) ? 3 : /\b(medium|mid)\b/i.test(text) ? 1 : /\b(low|sub|sd|substream)\b/i.test(text) ? 0 : 2;
};

const doorbell = (hass: HomeAssistant, id: string): boolean => {
  const device = hass.devices?.[hass.entities?.[id]?.device_id ?? ""];
  const said = `${id.replace(/[._]/g, " ")} ${hass.states[id]?.attributes.friendly_name ?? ""} ${device?.name_by_user ?? device?.name ?? ""} ${device?.model ?? ""}`;
  return /door ?bell|front ?door|\bentry\b/i.test(said) && !/entry ?way/i.test(said);
};

export function wallCameras(hass: HomeAssistant, building: Building): WallCamera[] {
  // the streams of one camera: the same device and the same words once the stream is off
  const groups = new Map<string, { ids: string[]; own: string | null; room: string; level: number; area: string; areaId: string }>();
  building.floors.forEach((floor, level) => {
    // a doorbell or a camera from the library shows its camera too
    const items = (floor.furniture ?? []).filter((f) => f.entity).map((f) => ({ entity_id: f.entity!, x: f.x, z: f.z }));
    for (const p of [...floor.placements, ...items]) {
      const id = p.entity_id;
      if (!id.startsWith("camera.") || !hass.states[id] || belongsToMachine(hass, id)) continue;
      const e = hass.entities?.[id];
      const key = `${e?.device_id ?? id}|${cleanName(hass, id).toLowerCase()}`;
      const g = groups.get(key);
      if (g) {
        if (!g.ids.includes(id)) g.ids.push(id);
        g.own ??= planName(building, id);
        continue;
      }
      const areaId = e?.area_id ?? hass.devices?.[e?.device_id ?? ""]?.area_id ?? "";
      groups.set(key, { ids: [id], own: planName(building, id), room: roomAt(floor, [p.x, p.z])?.name ?? "", level, area: areaId ? (hass.areas?.[areaId]?.name ?? "") : "", areaId });
    }
  });
  const rooms = building.floors.flatMap((f) => f.rooms);
  const list = [...groups.values()].map((g) => {
    const ids = [...g.ids].sort((a, b) => fineness(hass, a) - fineness(hass, b));
    const live = ids.filter((id) => !isUnavailable(hass.states[id]));
    const id = live[0] ?? ids[0]!;
    // a camera at an outer wall may stand a hand's breadth inside the plan's room: its area says that it looks at the garden
    const indoors = g.area ? rooms.find((r) => r.area_id === g.areaId) ?? rooms.find((r) => sameWords(r.name, g.area)) : undefined;
    const outside = g.area ? !indoors : !g.room;
    const group: WallCamera["group"] = doorbell(hass, id) ? "door" : outside ? "outside" : "room";
    return { id, big: live[live.length - 1] ?? id, group, offline: !live.length, own: g.own, room: g.room || indoors?.name || "", area: g.area, level: g.level };
  });
  const roomCount = new Map<string, number>();
  for (const c of list) if (c.group === "room") roomCount.set(c.room, (roomCount.get(c.room) ?? 0) + 1);
  let doors = 0;
  const said = list.map((c) => {
    const words = cleanName(hass, c.id);
    // the wall is all cameras: "Driveway camera, garage" is "Driveway, garage" there
    if (c.own) return c.own.replace(/\s*\b(?:camera|cam|kamera)\b/giu, "").trim() || c.own;
    if (c.group === "door" && !doors++) return translate(hass, "camera_front_door");
    // alone in its room it is the room's camera; two of them say which one they are
    if (c.group === "room" && (roomCount.get(c.room) === 1 || words === translate(hass, "name_camera"))) return c.room;
    return words === translate(hass, "name_camera") && c.area ? c.area : words;
  });
  const seen = new Map<string, number>();
  const order = { door: 0, outside: 1, room: 2 };
  return list
    .map((c, i) => {
      const n = (seen.get(said[i]!) ?? 0) + 1;
      seen.set(said[i]!, n);
      return { id: c.id, big: c.big, name: n > 1 ? `${said[i]} ${n}` : said[i]!, group: c.group, offline: c.offline, level: c.level, i };
    })
    .sort((a, b) => Number(a.offline) - Number(b.offline) || order[a.group] - order[b.group] || a.level - b.level || (a.group === "outside" ? a.name.localeCompare(b.name) : a.i - b.i))
    .map(({ id, big, name, group, offline }) => ({ id, big, name, group, offline }));
}

/** "Hallway" and "Entrance hallway": the same place, word by word ("Den" is not in "Garden"). */
function sameWords(a: string, b: string): boolean {
  const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const [x, y] = [words(a), words(b)];
  return x.every((w) => y.includes(w)) || y.every((w) => x.includes(w));
}

/** Whether something moves before a camera now. */
export function cameraSees(hass: HomeAssistant, id: string): boolean {
  return cameraMotionSensors(hass, id).some((s) => hass.states[s]?.state === "on");
}

/** A still of a camera, not larger than its place needs (a 4K still for a tile of 180 px stalls a phone). */
export function stillUrl(hass: HomeAssistant, id: string, tick: number, width = 0): string | null {
  const st = hass.states[id];
  const picture = st?.attributes.entity_picture as string | undefined;
  if (!picture || isUnavailable(st)) return null;
  if (picture.startsWith("data:")) return picture;
  const size = width && picture.startsWith("/api/camera_proxy/") ? `&width=${width}&height=${Math.round((width * 9) / 16)}` : "";
  return `${picture}${picture.includes("?") ? "&" : "?"}fp3d=${tick}${size}`;
}

/** The space round and between the tiles (px), and what the wall's head and foot take. */
const GAP = 12;

/**
 * The wall's columns and the height of a row in a window of `w` x `h` px (#844). The front door is first and large; a
 * camera whose picture is tall takes two rows of one column, so nothing of it is cut and the grid stays even.
 */
export function wallGrid(cams: readonly { tall: boolean; door: boolean }[], w: number, h: number): { cols: number; row: number; hero: boolean } {
  const wide = w >= 700;
  const first = cams[0];
  const cells = cams.reduce((n, c) => n + (c.tall ? 2 : 1), 0);
  // on a phone an odd number leaves a hole: the first tile then takes a whole row
  const hero = !!first && (first.door || (!wide && cells % 2 === 1));
  const [inner, high] = [w - (wide ? 48 : 32), h - 100];
  const cols = wide ? Math.max(2, wallLayout(cells + (hero ? (first!.tall ? 4 : 3) : 0), inner, high, GAP, 210).cols) : 2;
  return { cols, row: Math.max(60, Math.round((((inner - GAP * (cols - 1)) / cols) * 9) / 16)), hero };
}

/**
 * The camera wall's grid (#217): the column count that gives the largest 16:9 tiles inside the wall, so
 * every camera fits without overlapping; below a usable size the tiles keep that size and the wall scrolls.
 */
export function wallLayout(n: number, width: number, height: number, gap = 12, min = 180): { cols: number; tile: number } {
  const w = Math.max(min, width);
  const h = Math.max(min * 0.5625, height);
  let best = { cols: 1, tile: Math.min(w, (h * 16) / 9) };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const byWidth = (w - gap * (cols - 1)) / cols;
    const byHeight = (((h - gap * (rows - 1)) / rows) * 16) / 9;
    const tile = Math.min(byWidth, byHeight);
    if (tile > best.tile || cols === 1) best = { cols, tile };
  }
  if (best.tile < min) {
    // too many to fit: as many columns of the smallest tile as the width takes, the wall scrolls
    const cols = Math.max(1, Math.floor((w + gap) / (min + gap)));
    return { cols: Math.min(cols, Math.max(1, n)), tile: min };
  }
  return { cols: best.cols, tile: Math.floor(best.tile) };
}
