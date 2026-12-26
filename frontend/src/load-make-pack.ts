// Making packs (#787, #792): the bundle loads only when an editor opens one of its dialogs.

import { lazyBundle } from "./lazy-bundle.ts";
import type * as MakePackBundle from "./make-pack/entry.ts";

/** Content hash of the bundle, set by the build (see build.mjs). */
declare const __FP3D_MAKE_PACK_HASH__: string;

export const loadMakePack = lazyBundle<typeof MakePackBundle>("home-3d-make-pack", () => __FP3D_MAKE_PACK_HASH__);
