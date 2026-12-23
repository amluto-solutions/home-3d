// The line icons of the view bar and its panel (view-bar.ts, view-more.ts).

import { svg, type TemplateResult } from "lit";

export const icon = (d: TemplateResult, size = 22) =>
  svg`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  house: svg`<path d="M3 11l9-7 9 7M5 10v10h14V10"/>`,
  search: svg`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,
  camera: svg`<path d="M3 8a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m16 10.5 5-3v9l-5-3"/>`,
  star: svg`<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>`,
  more: svg`<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>`,
  walk: svg`<circle cx="13" cy="4.5" r="1.8"/><path d="m9 20 2.5-6 2.5 2.5V21M7.5 11l3-3.5 3.5 1.5 2 3.5M11.5 14l1-5"/>`,
  time: svg`<path d="M4 5v5h5"/><path d="M4.6 10a8 8 0 1 1-.4 4"/><path d="M12 8v4.5l3 2"/>`,
  share: svg`<path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>`,
  eye: svg`<path d="M3 12c2-4 5.3-6 9-6s7 2 9 6c-2 4-5.300 6-9 6s-7-2-9-6z"/><path d="M4 4l16 16"/>`,
  mic: svg`<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>`,
  plus: svg`<path d="M12 5v14M5 12h14"/>`,
  card: svg`<rect x="4" y="5" width="16" height="12" rx="2"/><path d="M8 9h8M8 13h5"/>`,
  cardOff: svg`<path d="M8 5h10a2 2 0 0 1 2 2v8a2 2 0 0 1-.6 1.400M16 17H6a2 2 0 0 1-2-2V7M8 9h.5M12.500 9H16M8 13h4.500"/><path d="M4 3.500l16 17"/>`,
  sliders: svg`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`,
  pencil: svg`<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>`,
  puzzle: svg`<path d="M9 3h4v3a2 2 0 1 0 4 0V3h4v6h-3a2 2 0 1 0 0 4h3v8h-6v-3a2 2 0 1 0-4 0v3H3v-6h3a2 2 0 1 0 0-4H3V3z"/>`,
  gear: svg`<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.100 2.100M4.900 19.100 7 17M17 7l2.100-2.100"/>`,
  menu: svg`<path d="M4 7h16M4 12h16M4 17h16"/>`,
  right: svg`<path d="m9 6 6 6-6 6"/>`,
  bell: svg`<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20.500h4"/>`,
  covers: svg`<path d="M4 4h16M5 8h14M5 12h14M5 16h14M12 16v4"/>`,
  list: svg`<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>`,
  solo: svg`<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="9" y="9" width="6" height="6" rx="1"/>`,
  // the values of the state line
  total: svg`<path d="M3 11l9-7 9 7M5 10v10h14V10"/>`,
  grid: svg`<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>`,
  export: svg`<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>`,
  solar: svg`<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M5.300 18.700 7 17M17 7l1.700-1.700"/>`,
  battery: svg`<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21.500 11v3M6.500 12.500h6"/>`,
  tariff: svg`<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v9M14.500 9.500h-3.700a1.500 1.500 0 0 0 0 3h2.400a1.500 1.500 0 0 1 0 3H9.500"/>`,
  cost: svg`<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v9M14.500 9.500h-3.700a1.500 1.500 0 0 0 0 3h2.400a1.500 1.500 0 0 1 0 3H9.500"/>`,
} satisfies Record<string, TemplateResult>;

/** The icon of a value of the house's power (view3d.ts energyItems). */
export const valueIcon = (cls: string): TemplateResult => (ICON as Record<string, TemplateResult>)[cls] ?? ICON.total;
