// The entities whose state changes redraw the 3D view (markers, cables, openings, warnings, weather …).
// Shared by the view (it compares them on every update) and the time travel (it fetches their history).

import { slotEntities } from "./rack-links.ts";
import { carWatched, kindOf, areaEntities, robotRoomSensor, type FurnitureLinks, type OpeningEntities } from "./devices.ts";
import { powerSensorFor } from "./energy.ts";
import { cameraMotionSensors, placedEntities } from "./markers.ts";
import { zonesOf, type Building } from "./model.ts";
import { isRobotVacuum } from "./packs.ts";
import { parkingEntities } from "./parking.ts";
import { trailSources } from "./trail.ts";
import type { HomeAssistant } from "./types.ts";
import { weatherEntity } from "./weather.ts";
import { householdEntities } from "./household.ts";
import { isPrinterLike, printerWatched } from "./printer.ts";
import { floorHeatSource, itemTempSource, roomLiveSensors } from "./room-effects.ts";

export interface WatchLinks {
  /** Entities of each door and window. */
  openings: Map<string, OpeningEntities>;
  /** Entities of electric furniture (TV, fridge, …). */
  furniture: Map<string, FurnitureLinks>;
  /** The heatmap or the room values need the sensors of every room's area. */
  heat: boolean;
  /** Entities of the warnings (smoke, water, alarm, rain). */
  warnings: string[];
  /** The weather entity chosen for this view (null: the plan's, else the first). */
  weatherEntityId: string | null;
  /** 3D printers (#425): the entities each one shows, once the printers' chunk is there (printer-live.ts). */
  printers?: (linked: string | null, binds: Record<string, string> | null | undefined) => (string | null)[];
}

/** Every entity the view watches, each once, in a stable order. */
export function watchedEntities(hass: HomeAssistant, b: Building, w: WatchLinks): string[] {
  const links = [...w.openings.values()].flatMap((e) => [e.cover, e.motor ?? null, e.contact, e.tilt, e.contact2 ?? null, e.tilt2 ?? null, e.position ?? null, e.tiltAngle ?? null, e.lock ?? null]);
  const placed = placedEntities(b);
  const cameraSensors = placed.filter((id) => kindOf(id) === "camera").flatMap((id) => cameraMotionSensors(hass, id));
  const power = placed.map((id) => powerSensorFor(hass, id));
  const e = b.energy;
  const presence = b.presence.flatMap((p) => [p.person, p.sensor]);
  const lights = b.floors.flatMap((f) => f.rooms.flatMap((r) => areaEntities(hass, r.area_id).filter((id) => kindOf(id) === "light")));
  const furniture = [...w.furniture.values()].flatMap((l) => [l.entity, l.power]);
  const states = b.floors.flatMap((f) => f.furniture.flatMap((m) => [m.state_entity ?? null, m.state_entity2 ?? null, m.color_entity ?? null, m.sign_entity ?? null, m.show_when?.entity ?? null]));
  const doors = b.floors.flatMap((f) => f.furniture.flatMap((m) => [m.door_left ?? null, m.door_right ?? null, m.soc ?? null, m.status ?? null, m.charge ?? null, m.export ?? null, m.fan ?? null, ...Object.values(m.binds ?? {})]).concat(f.placements.flatMap((p) => Object.values(p.binds ?? {}))));
  const roofWindowIds = (b.settings.roof?.windows ?? []).flatMap((x) => [x.cover, x.contact, x.tilt, x.window]).filter((x): x is string => !!x && x !== "none");
  // the solar fields' and strings' sensors feed the roof cables
  const solarIds = [...(b.settings.roof?.solar ?? []).map((f) => f.entity), ...(b.settings.roof?.strings ?? []).map((s) => s.entity)].filter((x): x is string => !!x && x !== "none");
  const robotRooms = b.floors.flatMap((f) => f.furniture.filter((m) => isRobotVacuum(m.type)).map((m) => robotRoomSensor(hass, w.furniture.get(m.id)?.entity ?? null, m.room_sensor)));
  const pictureRules = b.floors.flatMap((f) => f.furniture.flatMap((m) => (m.pictures ?? []).flatMap((r) => [r.entity, ...(r.image.startsWith("camera:") ? [r.image.slice(7)] : [])])));
  const heat = w.heat ? b.floors.flatMap((f) => zonesOf(f).flatMap((r) => [...Object.values(r.climate ?? {}).filter((id): id is string => !!id && id !== "none"), ...areaEntities(hass, r.area_id).filter((id) => /^(sensor|climate)\./.test(id))])) : [];
  const parking = [...parkingEntities(b.floors), ...carWatched(hass, b.floors)];
  const motion = trailSources(hass, b).map((s) => s.entity);
  // Household: the bins' calendars and sensors, the mailboxes' flaps and doors
  const household = [...b.floors.flatMap((f) => f.furniture.flatMap(householdEntities)), b.settings.household?.notes ?? null].filter((id): id is string => !!id && id !== "none");
  const weather = weatherEntity(hass, w.weatherEntityId ?? b.settings.weather_entity);
  // 3D printers (#11, #425): status, progress, chamber light, camera and job picture on the linked entity's device
  const printers = b.floors.flatMap((f) => f.furniture.filter((m) => isPrinterLike(m.type)).flatMap((m) => printerWatched(w.furniture.get(m.id)?.entity ?? null, m.binds, w.printers)));
  // live room effects (#10): the rooms' motion sensors, what says that a floor heats (#664), the temperatures radiators and cylinders shade with
  const live = b.floors.flatMap((f) => [...f.rooms.flatMap((r) => [...roomLiveSensors(hass, f, r, "motion"), floorHeatSource(hass, f, r)]), ...f.furniture.map((m) => itemTempSource(hass, m))]);
  // rack gear's status entities and links (#119): its LEDs and details
  const racks = b.floors.flatMap((f) => f.furniture.flatMap((m) => (m.rack?.slots ?? []).flatMap(slotEntities)));
  const all = [...placed, ...racks, ...printers, ...cameraSensors, ...links, ...power, ...furniture, ...states, ...doors, ...robotRooms, ...roofWindowIds, ...solarIds, ...pictureRules, e.grid, e.solar, e.battery, e.battery_soc, e.consumption, e.tariff, e.cheap_rate, e.rate_entity, ...[e.price_peak, e.price_cheap].filter((x): x is string => typeof x === "string"), ...(e.systems ?? []).flatMap((x) => [x.grid, x.solar, x.battery, x.battery_soc]), ...presence, ...lights, ...heat, ...w.warnings, ...parking, ...motion, ...live, ...household, weather, "sun.sun"];
  return [...new Set(all.filter((id): id is string => !!id))];
}
