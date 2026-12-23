/** From how many placed devices on a floor on its icons are told apart (#756, quiet-pins.ts); below, all show as before. Here: the view needs it before the 3D bundle. */
export const QUIET_FROM = 13;
/** A device that asks for no look: off or closed, or a lamp, whose light says it. One set to show always never rests. */
export const rests = (m: { show?: unknown; active?: boolean; lamp?: unknown }): boolean => !m.show && (!m.active || !!m.lamp);
