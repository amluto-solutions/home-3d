// The Share dialog (#717): its bundle loads only when somebody taps Share.

import { lazyBundle } from "./lazy-bundle.ts";
import type * as ShareBundle from "./share/entry.ts";

/** Content hash of the share bundle, set by the build (see build.mjs). */
declare const __FP3D_SHARE_HASH__: string;

export const loadShare = lazyBundle<typeof ShareBundle>("home-3d-share", () => __FP3D_SHARE_HASH__);
