// The badge a device pin carries in the device health layer (#619): its kind and its small symbol (24 × 24 line
// drawings in the text colour). Shared by the 3D view's pins and the 2D plan's.

export type HealthBadge = "unavailable" | "battery" | "update" | "updating";

const PATHS: Record<HealthBadge, string> = {
  unavailable: '<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>',
  battery: '<rect x="3" y="8" width="15" height="8" rx="1.5"/><path d="M21 11v2"/><path d="M6 11v2" stroke-width="3"/>',
  update: '<path d="M12 4v10M8 10l4 4 4-4M5 16v3h14v-3"/>',
  updating: '<path d="M19 12a7 7 0 1 1-2-4.9M19 4v4h-4"/>',
};

/** The badge's symbol as SVG markup. */
export function healthBadgeSvg(kind: HealthBadge): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${PATHS[kind] ?? ""}</svg>`;
}
