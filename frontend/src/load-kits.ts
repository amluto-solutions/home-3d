// The Kits page (#595): its bundle loads only when an editor opens it.

import type * as KitsBundle from "./kits/entry.ts";
import { lazyBundle } from "./lazy-bundle.ts";

/** Content hash of the kits bundle, set by the build (see build.mjs). */
declare const __FP3D_KITS_HASH__: string;

export const loadKits = lazyBundle<typeof KitsBundle>("home-3d-kits", () => __FP3D_KITS_HASH__);
