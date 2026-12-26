// How far before the camera depth begins (#852). The nearer, the less it can tell apart far away: from 10 cm, right for a
// room, a phone held upright (its camera 70 m from the house) could not tell the lawn from the ground 2 cm under it,
// and both tore into stripes while the house turned.

/** Depth begins here in a room (m). */
export const NEAR_PLANE = 0.1;
/** From this far on (m) it moves away with the camera; nothing of a home stands that close to a camera out there. */
const FAR_FROM = 12;

/** Where depth begins for a camera `radius` m from what it looks at. */
export const nearPlane = (radius: number): number => Math.max(NEAR_PLANE, (radius - FAR_FROM) * 0.15);
