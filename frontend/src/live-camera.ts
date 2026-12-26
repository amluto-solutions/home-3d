// A camera's live picture by Home Assistant's own player (HLS or WebRTC, whatever the camera offers): a picture-entity
// card in live view, without a name or a tap of its own. Null where Home Assistant's card helpers are missing (the
// preview, an old frontend): the caller keeps the still. A chunk of its own: the 3D view, the camera's card and the TV
// view load it the first time one of them plays a camera. whole-picture.ts gives it the shape of the camera's picture.

import type { HomeAssistant } from "./types.ts";

type CardConfig = Record<string, unknown>;
export type LiveCamera = HTMLElement & { hass?: unknown; setConfig?: (c: CardConfig) => void; /** What it was made with. */ cameraConfig?: CardConfig };

export async function liveCamera(hass: HomeAssistant | undefined, entity: string): Promise<LiveCamera | null> {
  const w = window as unknown as { loadCardHelpers?: () => Promise<{ createCardElement: (c: unknown) => LiveCamera }> };
  const helpers = await w.loadCardHelpers?.();
  if (!helpers) return null;
  const none = { action: "none" };
  const config = { type: "picture-entity", entity, camera_view: "live", fit_mode: "contain", show_name: false, show_state: false, tap_action: none, hold_action: none };
  const el = helpers.createCardElement(config);
  el.cameraConfig = config;
  el.hass = hass;
  return el;
}
