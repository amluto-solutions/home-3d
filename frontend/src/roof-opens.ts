// When the roof opens as the camera comes closer to the whole house (#841): a choice of this device. The numbers are the
// camera's distance in house radii: the view of the whole house stands at about 1. "1" is what the switch "The roof stays"
// kept before there was a choice.

export type RoofOpens = "early" | "normal" | "late" | "1";

export const ROOF_OPENS: readonly RoofOpens[] = ["early", "normal", "late", "1"];

/** Gone at the first number, whole from the second on. Early: open already in the view of the whole house. */
const FADE: Record<Exclude<RoofOpens, "1">, readonly [number, number]> = { early: [1.08, 1.28], normal: [0.62, 0.92], late: [0.42, 0.62] };

export const readRoofOpens = (pref: string | null): RoofOpens => (ROOF_OPENS.includes(pref as RoofOpens) ? (pref as RoofOpens) : "normal");

/** How much of the roof shows (0..1) from `far`. */
export function roofShows(opens: RoofOpens, far: number): number {
  if (opens === "1") return 1;
  const [gone, whole] = FADE[opens];
  return Math.min(1, Math.max(0, (far - gone) / (whole - gone)));
}
