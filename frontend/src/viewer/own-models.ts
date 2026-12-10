// Own 3D models (#633), the 3D bundle's side: a small hook. The drawing itself (geometry, outlines, materials,
// pictures, links) is the models bundle (home-3d-models.js, models/layer.ts), loaded only when a plan has an item drawn
// from an own model or the item editor opens one; this bundle lends it three.js and the view's helpers. Until it has
// loaded (and if it fails to), the item's own parts stand in, drawn with the furniture (a box of its size).

import { BufferAttribute, ClampToEdgeWrapping, FrontSide, LineSegments, MeshPhongMaterial, Object3D, SRGBColorSpace, Texture, Box3, DirectionalLight, HemisphereLight, Scene, Vector3 } from "three";
import { mountBase, packItem, packsVersion } from "../packs.ts";
import type * as ModelsBundle from "../models/entry.ts";
import { modelColours, ownModels } from "./furniture.ts";
import { glowColour, pose, type LiveFloor } from "./live-view.ts";
import { funLib } from "./viewer3d.ts";
import { scenePicture } from "./preview.ts";

/** Content hash of the models bundle, set by the build (see build.mjs). */
declare const __FP3D_MODELS_HASH__: string;

type Bundle = typeof ModelsBundle;
let bundle: Promise<Bundle> | undefined;
/** Who has Home Assistant (the 3D view or the item editor): its signed-in fetch reads the model files. */
export type ModelSource = { hass: { fetchWithAuth: (path: string) => Promise<Response> } };
let source: ModelSource | null = null;

const HOST = { packItem, mountBase, packsVersion, modelColours, pose, glowColour, scenePicture, source: () => source };

/** The models bundle, loaded once and lent three.js (a failed download is tried again next time). */
export function loadModelsBundle(): Promise<Bundle> {
  // no reload guard (guard-import.ts): the file keeps its name over updates, only its ?v= changes
  bundle ??= (import(/* @vite-ignore */ new URL(`./home-3d-models.js?v=${__FP3D_MODELS_HASH__}`, import.meta.url).href) as Promise<Bundle>).then(
    (b) => {
      // three.js as the other lazy layers get it (funLib), and what only the models need
      const lib = { ...funLib, BufferAttribute, ClampToEdgeWrapping, FrontSide, LineSegments, MeshPhongMaterial, Object3D, SRGBColorSpace, Texture, Box3, DirectionalLight, HemisphereLight, Scene, Vector3 };
      b.lend(lib as unknown as ModelsBundle.ModelLib, HOST as unknown as ModelsBundle.ModelHost);
      return b;
    },
    (err: unknown) => {
      bundle = undefined;
      throw err;
    },
  );
  return bundle;
}

/** The element that reads the model files with its `hass.fetchWithAuth` (the view or the item editor). */
export function setModelSource(next: ModelSource | null): void {
  source = next;
}

type Layer = InstanceType<Bundle["OwnModels"]>;

/**
 * The view's own models: nothing until a floor has an item drawn from one; then the models bundle loads and its layer
 * draws them (`changed(true)`: the floors are built again without the stand-ins). The view calls the layer directly.
 */
export class OwnModels {
  layer: Layer | null = null;
  private loading = false;
  private readonly changed: (built: boolean) => void;

  constructor(changed: (built: boolean) => void) {
    this.changed = changed;
  }

  sync(floors: readonly LiveFloor[], own: boolean, low: boolean, look: string): void {
    if (this.layer) return this.layer.sync(floors as never, own, low, look);
    if (this.loading || !floors.some((fv) => fv.floor.furniture.some((f) => packItem(f.type)?.model))) return;
    this.loading = true;
    loadModelsBundle().then(
      (b) => {
        // a view gone meanwhile ignores `changed` (it checks its own disposed flag)
        this.layer = new b.OwnModels(() => this.changed(false));
        ownModels(true);
        this.changed(true);
      },
      (err: unknown) => {
        // the stand-ins stay; the next sync tries again
        this.loading = false;
        console.error(err);
      },
    );
  }

  dispose(): void {
    this.layer?.dispose();
  }
}
