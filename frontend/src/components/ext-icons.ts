// The line icons of the Extensions page (#818), drawn like those of "More" (view-icons.ts, which only the 3D view carries).

import { svg, type TemplateResult } from "lit";

export const EXT_ICON = {
  right: svg`<path d="m9 6 6 6-6 6"/>`,
  x: svg`<path d="M6 6l12 12M18 6 6 18"/>`,
  plus: svg`<path d="M12 5v14M5 12h14"/>`,
  update: svg`<path d="M12 3v11M7.500 10l4.500 4.500L16.500 10M4.500 19.500h15"/>`,
  check: svg`<path d="M5 12.500l4.500 4.500L19 7.500"/>`,
  sofa: svg`<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/>`,
  house: svg`<path d="M3 11l9-7 9 7M5 10v10h14V10"/>`,
  share: svg`<path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>`,
  globe: svg`<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.600 2.500 3.800 5.300 3.800 8.500s-1.200 6-3.800 8.500c-2.600-2.500-3.800-5.300-3.800-8.500s1.200-6 3.800-8.500z"/>`,
  pencil: svg`<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>`,
  ruler: svg`<rect x="2.500" y="8" width="19" height="8.500" rx="1.500"/><path d="M7 8v3.500M12 8v4.500M17 8v3.500"/>`,
  file: svg`<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>`,
  folder: svg`<path d="M3 6.500A1.500 1.500 0 0 1 4.500 5H9l2 2.500h8.500A1.500 1.500 0 0 1 21 9v8.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500z"/>`,
  puzzle: svg`<path d="M9 3h4v3a2 2 0 1 0 4 0V3h4v6h-3a2 2 0 1 0 0 4h3v8h-6v-3a2 2 0 1 0-4 0v3H3v-6h3a2 2 0 1 0 0-4H3V3z"/>`,
  paw: svg`<path d="M12 12.500c-2.600 0-5 2.600-5 4.800 0 1.500 1 2.200 2.300 2.200 1 0 1.700-.5 2.700-.5s1.700.5 2.700.5c1.300 0 2.300-.7 2.300-2.200 0-2.200-2.400-4.800-5-4.800z"/><ellipse cx="5" cy="11.500" rx="1.500" ry="2"/><ellipse cx="9.200" cy="7" rx="1.600" ry="2.200"/><ellipse cx="14.800" cy="7" rx="1.600" ry="2.200"/><ellipse cx="19" cy="11.500" rx="1.500" ry="2"/>`,
  tree: svg`<path d="M12 3 7.500 9.500h2.300L5.500 16h13l-4.300-6.500h2.300zM12 16v4.500"/>`,
  spark: svg`<path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900zM18.500 16v4M16.500 18h4"/>`,
} satisfies Record<string, TemplateResult>;

export const extIcon = (name: keyof typeof EXT_ICON, size = 24, cls = "") =>
  svg`<svg class=${cls} viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXT_ICON[name]}</svg>`;
