// Opens the page "Weather" (#846, components/weather-page.ts) from the tile by the clock and from a phone's first screen. It
// lies over the whole panel, or over the page around a dashboard card, so it is put into the outermost element of ours: the
// tile itself rests while a page is open. The page's code loads with the first tap.

import type { ClockLook } from "./clock.ts";
import { need } from "./lazy-part.ts";
import { loadWeatherPage } from "./load-parts.ts";
import type { HomeAssistant } from "./types.ts";

/** The element the page lives in and takes the states from. */
export type WeatherHost = HTMLElement & { hass?: HomeAssistant; renderRoot: ShadowRoot };

/** The outermost element of ours around `from`: the panel, the card. */
export function weatherHost(from: Node): WeatherHost | null {
  let host: WeatherHost | null = null;
  for (let n: Node | null | undefined = from; n; n = n.parentNode ?? (n as ShadowRoot).host) if (/^(HOME|FP)-?3D-/.test((n as Element).tagName ?? "") && (n as WeatherHost).shadowRoot) host = n as WeatherHost;
  return host;
}

export function openWeather(from: Node, entity: string, look: ClockLook | null = null): void {
  const root = weatherHost(from)?.shadowRoot;
  if (!root) return;
  // a file that does not come is said there
  need(loadWeatherPage);
  void loadWeatherPage().then(
    // the panel keeps its accent colour and its place beside the phone's own bars in this box
    () => root.host.isConnected && !root.querySelector("fp3d-weather-page") && (root.querySelector(".fp3d-app") ?? root).append(Object.assign(document.createElement("fp3d-weather-page"), { entity, look })),
    () => undefined,
  );
}
