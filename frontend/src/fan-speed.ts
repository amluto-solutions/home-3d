// A fan's speeds (#847). Home Assistant knows them as per cent and rounds up to the next speed: 17 % on a fan with six speeds
// is the second one. So the number sent is the speed's own, rounded down, as Home Assistant itself reports it (16 %).

/** How many speeds a fan has; 100 when it does not say. */
export const fanSpeeds = (step: unknown): number => (typeof step === "number" && step > 0 ? Math.max(1, Math.min(100, Math.round(100 / step))) : 100);

/** The speed (0: off) a percentage stands for. */
export const fanSpeed = (percentage: unknown, speeds: number): number => (typeof percentage === "number" ? Math.max(0, Math.min(speeds, Math.ceil((percentage * speeds) / 100 - 1e-9))) : 0);

export const speedPercent = (speed: number, speeds: number): number => Math.floor((speed * 100) / speeds + 1e-9);
