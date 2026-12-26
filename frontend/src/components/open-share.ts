// Opens the Share dialog (#717) from the panel's 3D view. A chunk of its own, fetched with the tap: the 3D view itself
// does not know of it and does not grow. What it hands over: the plan (the share bundle makes its private copy), how
// the view looks, and nothing live – no Home Assistant object, no states and no signed-in address.

import { load3d } from "../load3d.ts";
import { allStyles } from "../looks.ts";
import { styleName } from "../style-names.ts";
import { styleHouse } from "../style-swatch.ts";
import { loadShare } from "../load-share.ts";
import { isLamp, type Building, type Floor, type Furniture } from "../model.ts";
import { isCameraItem, packItem } from "../packs.ts";
import type { Glow, ShareLamp } from "../share/private-plan.ts";
import type { StageLook, StageViewer } from "../share/stage.ts";
import { OSM_ATTRIBUTION } from "../surroundings.ts";
import type { HomeAssistant } from "../types.ts";

/** What this reads of the 3D view (viewer3d.ts); much of it is private there. */
interface Live {
  getView(): { theta: number; phi: number };
  onScreen: boolean;
  invalidate(): void;
  render(now: number): void;
  renderer: { domElement: HTMLCanvasElement };
  roofO: number;
  sun: { elevation: number; azimuth: number } | null;
  weather: { cloud: number; sky: [number, number, number] } | null;
  devices: readonly { furnitureId?: string; lamp?: unknown; glow: Glow | null }[];
  festive: { snowTarget: number; mode: "off" | "warm" | "color"; outline: boolean };
}

/** What this reads of the 3D view element (view3d.ts); some of it is private there. */
interface View {
  hass?: HomeAssistant;
  building: Building | null;
  viewer: Live | null;
  floorId: string | null;
  roomId: string | null;
  explode: boolean;
  quality: "auto" | "low" | "high";
  wallMode: StageLook["wallMode"];
  windowSpill: boolean;
  accent?: string | null;
  effectiveStyle(): StageLook["style"];
  hiddenItemSet(b: Building): ReadonlySet<string>;
  lampMarker(hass: HomeAssistant, floor: Floor, f: Furniture, entity: string | null): object;
}

export async function openShare(element: HTMLElement, t: (key: string, vars?: Record<string, string | number>) => string): Promise<void> {
  const view = element as unknown as View;
  const [share, mod] = await Promise.all([loadShare(), load3d()]);
  const b = view.building;
  if (!element.isConnected || !b) return;
  const live = view.viewer;
  share.openShareDialog({
    building: b,
    create: (host) => mod.createViewer(host, { quality: view.quality, explode: view.explode }) as unknown as StageViewer,
    // the patterns of roofs, facades and floors are a chunk of their own (#635), as the 3D view lends them
    dress: async (v) => {
      const viewer = v as unknown as { surfaceFxWanted(): boolean; attachSurfaceFx(fx: unknown): void };
      if (!viewer.surfaceFxWanted()) return;
      const { SurfaceFx } = await import("../viewer/surface-fx.ts");
      viewer.attachSurfaceFx(new SurfaceFx(mod.funLib));
    },
    styles: allStyles().map((style) => ({ style, name: styleName(view.hass, style), picture: styleHouse(style) })),
    look: { style: view.effectiveStyle(), accent: view.accent ?? null, wallMode: view.wallMode },
    // the first picture is what is on the screen: the floor or room, from where, in which light, with which lamps
    seen: { floorId: view.floorId, roomId: b.floors.some((f) => f.rooms.some((r) => r.id === view.roomId)) ? view.roomId : null, explode: view.explode && !view.floorId, roof: (live?.roofO ?? 0) > 0.4 },
    view: live?.getView() ?? null,
    outside: { sun: live?.sun ? { elevation: live.sun.elevation, azimuth: (live.sun.azimuth + (b.settings.north ?? 0) + 360) % 360 } : null, cloud: live?.weather?.cloud ?? 0, sky: live?.weather?.sky ?? [206, 224, 242] },
    lit: new Map((live?.devices ?? []).flatMap((d) => (d.furnitureId && d.lamp && d.glow ? [[d.furnitureId, { color: d.glow.color, level: d.glow.level }] as const] : []))),
    festive: live ? { snow: live.festive.snowTarget, lights: live.festive.mode, outline: live.festive.outline } : { snow: 0, lights: "off", outline: false },
    spill: view.windowSpill,
    // (its drawing buffer is gone after the task: drawn and read in one go)
    peek: () => (live ? (live.render(performance.now()), live.renderer.domElement) : null),
    hidden: view.hiddenItemSet(b),
    kind: (type) => {
      const item = packItem(type);
      return { vehicle: !!item?.vehicle, camera: isCameraItem(type), ownModel: !!item?.model };
    },
    // asked without a light and without any state: only its model and where it hangs
    lamps: (plan) => {
      const blank = { ...view.hass, states: {} } as unknown as HomeAssistant;
      return plan.floors.flatMap((fl) => fl.furniture.filter((f) => isLamp(f.type)).map((f) => view.lampMarker(blank, fl, f, null) as ShareLamp));
    },
    mapCredit: OSM_ATTRIBUTION,
    // the view behind the dialog draws nothing meanwhile: the graphics chip works for one house at a time
    rest: (on) => {
      if (!live) return;
      live.onScreen = !on;
      live.invalidate();
    },
    t,
    from: element,
  });
}
