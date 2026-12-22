// Opens the Share dialog (#717) from the panel's 3D view. A chunk of its own, fetched with the tap: the 3D view itself
// does not know of it and does not grow. What it hands over: the plan (the share bundle makes its private copy), how
// the view looks, and nothing live – no Home Assistant object, no states and no signed-in address.

import { load3d } from "../load3d.ts";
import { loadShare } from "../load-share.ts";
import { isLamp, type Building, type Floor, type Furniture } from "../model.ts";
import { isCameraItem, packItem } from "../packs.ts";
import type { ShareLamp } from "../share/private-plan.ts";
import type { StageLook, StageViewer } from "../share/stage.ts";
import { OSM_ATTRIBUTION } from "../surroundings.ts";
import type { HomeAssistant } from "../types.ts";

/** What this reads of the 3D view element (view3d.ts); some of it is private there. */
interface View {
  hass?: HomeAssistant;
  building: Building | null;
  viewer: { getView(): { theta: number; phi: number }; onScreen: boolean; invalidate(): void } | null;
  floorId: string | null;
  explode: boolean;
  quality: "auto" | "low" | "high";
  wallMode: StageLook["wallMode"];
  windowSpill: boolean;
  accent?: string | null;
  effectiveStyle(): StageLook["style"];
  roofHidden(): boolean;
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
    look: { style: view.effectiveStyle(), accent: view.accent ?? null, wallMode: view.wallMode, windowSpill: view.windowSpill, hideRoof: view.roofHidden() },
    explode: view.explode,
    floorId: view.floorId,
    view: live?.getView() ?? null,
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
