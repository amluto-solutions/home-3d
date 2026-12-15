/**
 * "Clean this room" in a room's panel (#648): a robot vacuum whose integration maps its rooms to Home Assistant areas
 * (vacuum.clean_area) is sent to the room's area. The plan keeps no cleaning field: the room's Home Assistant area and
 * the robot's own area mapping are all it needs, the same mapping the robot's device popup lists. When any of it is
 * unknown (no area, no robot that cleans by area, a mapping that cannot be read, or that lacks this area) there is no
 * button and no guess.
 */
import { entityAreaId, isUnavailable } from "./devices.ts";
import { vacuumAreasOf, vacuumControls } from "./device-popup-model.ts";
import type { HomeAssistant } from "./types.ts";

/** Robot vacuums that can clean by area and can be sent now, by entity id. */
export function areaRobots(hass: HomeAssistant): string[] {
  return Object.values(hass.states)
    .filter((st) => st.entity_id.startsWith("vacuum.") && !isUnavailable(st) && vacuumControls(st).cleanArea)
    .map((st) => st.entity_id)
    .sort();
}

/** The robots that clean this area: their own area mapping lists it. */
export async function robotsCleaningArea(hass: HomeAssistant, areaId: string | null | undefined): Promise<string[]> {
  if (!areaId) return [];
  const robots = areaRobots(hass);
  const maps = await Promise.all(robots.map((id) => vacuumAreasOf(hass, id)));
  return robots.filter((_, i) => maps[i].some(([id]) => id === areaId));
}

/** The one robot to offer: with several, the one on the area's floor, else the first. */
export function pickRobot(hass: HomeAssistant, areaId: string, robots: readonly string[]): string | null {
  const floor = hass.areas?.[areaId]?.floor_id;
  const same = floor ? robots.find((id) => hass.areas?.[entityAreaId(hass, id) ?? ""]?.floor_id === floor) : undefined;
  return same ?? robots[0] ?? null;
}

/** The service call that sends a robot to an area (what the robot's device popup sends). */
export function cleanRoomCall(robot: string, areaId: string): { domain: string; service: string; data: Record<string, unknown> } {
  return { domain: "vacuum", service: "clean_area", data: { entity_id: robot, cleaning_area_id: [areaId] } };
}

/**
 * The robot that gets the button for a room, or null for no button: never in time travel or on a card that only looks
 * (`locked`), never without an area, and only a robot whose mapping is known to hold the area.
 */
export async function roomCleaner(hass: HomeAssistant, areaId: string | null | undefined, locked: boolean): Promise<string | null> {
  if (locked || !areaId) return null;
  return pickRobot(hass, areaId, await robotsCleaningArea(hass, areaId));
}
