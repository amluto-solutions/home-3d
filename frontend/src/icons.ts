// Line icons (24 × 24, drawn with stroke="currentColor") for device markers and the room panel.

import type { DeviceKind } from "./devices.ts";

const ICONS: Record<DeviceKind, string> = {
  light: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2v.5h5V16c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z",
  switch: "M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM12 8v8",
  fan: "M12 12c0-4 1-8 4-8s2 5-4 8zm0 0c4 0 8 1 8 4s-5 2-8-4zm0 0c0 4-1 8-4 8s-2-5 4-8zm0 0c-4 0-8-1-8-4s5-2 8 4z",
  cover: "M4 4h16v3H4zM5 7v13M19 7v13M7 10h10M7 13h10M7 16h10",
  climate: "M12 14.5V5a2 2 0 1 0-4 0v9.5a4 4 0 1 0 4 0zM10 11v6M16 6h4M16 10h3",
  media: "M4 6h16v10H4zM9 20h6M12 16v4M10.5 8.8v4.4l3.8-2.2z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2",
  sensor: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  binary: "M5 21V4h11v17M16 21H4M8 21V7h5v14M12.5 13.5h.01",
  camera: "M4 7h11v10H4zM15 10.5l5-3v9l-5-3",
  scene: "M5 19l9-9M14 4l.8 2.2L17 7l-2.2.8L14 10l-.8-2.2L11 7l2.2-.8zM19 11l.5 1.5L21 13l-1.5.5L19 15l-.5-1.5L17 13l1.5-.5z",
  script: "M8 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-2h9M8 4a2 2 0 0 0-2 2v10M9 9h6M9 12h4",
  // #618: a drop with a mist line
  humidifier: "M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11zM9 15h6M10 18h4",
  // a pipe with a hand wheel on top
  valve: "M3 14h4v-3h10v3h4v4h-4v-3H7v3H3zM12 11V6M8 6h8",
  // a tank with a flame
  water_heater: "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 9c1.5 1.6 2.5 2.8 2.5 4.3a2.5 2.5 0 0 1-5 0c0-1.5 1-2.7 2.5-4.3zM9 6h6",
  // a round robot seen from above
  vacuum: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 7.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 15.5h8",
  // a mower body on two wheels with grass
  mower: "M4 14h14l-2-5H8zM5.5 17a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M14.5 17a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M14 9l3-5M3 21l1.5-2.5L6 21l1.5-2.5L9 21",
  // a shield with a keyhole
  alarm: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 13.5V16",
  // a horn with sound waves
  siren: "M4 10h3l6-4v12l-6-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11",
  // a remote control
  remote: "M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM10 13h.01M14 13h.01M10 16.5h.01M14 16.5h.01",
  // a round push button
  button: "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  // a slider with its knob
  number: "M4 12h16M9 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4 7h3M4 17h8",
  // a list with a chosen row
  select: "M4 5h16v14H4zM7 9h10M7 12.5h10M7 16h6M15 15l1.5 1.5L19 14",
  // a text field with a cursor
  text: "M3 7h18v10H3zM6 10h6M6 13.5h4M16 9.5v5",
  // an arrow into a tray
  update: "M12 3v11M8 10l4 4 4-4M4 15v4h16v-4",
  // a bolt in a ring
  event: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM13 6.5L9 13h3l-1 4.5L15 11h-3z",
  // #622: a microphone in a ring, the voice satellite
  assist: "M12 6.5a2 2 0 0 0-2 2v3a2 2 0 0 0 4 0v-3a2 2 0 0 0-2-2zM8.5 11.5a3.5 3.5 0 0 0 7 0M12 15v2.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  // a checklist
  todo: "M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9",
  // a stopwatch
  timer: "M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 9.5v4l2.5 1.5M10 3h4M12 3v3M18.5 6.5l1.5-1.5",
  // a sun behind a cloud
  weather: "M8 4v1.5M3.5 9H5M4.8 5.8l1 1M11.2 5.8l-1 1M6.2 10.5a3 3 0 1 1 5.1-2.8M8 19h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 8 19z",
  // wind lines with dots of dust
  air: "M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7M19 8h.01M17 19h.01",
  // a picture frame with a mountain
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15 8.5h.01",
};

export function iconPath(kind: DeviceKind): string {
  return ICONS[kind];
}

/** Markup for an own symbol: Home Assistant's icon element with a Material Design icon name. */
export function mdiIcon(name: string): string {
  const clean = name.replace(/^mdi:/, "").replace(/[^a-z0-9-]/gi, "");
  return `<ha-icon icon="mdi:${clean}" style="--mdc-icon-size:18px"></ha-icon>`;
}

/** Markup for an inline SVG icon (static strings only). */
export function iconSvg(kind: DeviceKind): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[kind]}"/></svg>`;
}
