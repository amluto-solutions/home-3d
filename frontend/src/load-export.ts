// The Export dialog (#634): its bundle loads only when an editor opens it.

import type * as ExportBundle from "./export/entry.ts";
import { lazyBundle } from "./lazy-bundle.ts";

/** Content hash of the export bundle, set by the build (see build.mjs). */
declare const __FP3D_EXPORT_HASH__: string;

export const loadExport = lazyBundle<typeof ExportBundle>("home-3d-export", () => __FP3D_EXPORT_HASH__);
