// Where the tools of the 3D house register (#907). The order is the order they are asked in: what is in hand first (a
// card, a colour), then handles and bars, which stand before the things they belong to, then moving and choosing.

import { bar } from "./bar.ts";
import { fit } from "./fit.ts";
import { height } from "./height.ts";
import { held } from "./hold.ts";
import { library } from "./library.ts";
import { move } from "./move.ts";
import { openings } from "./openings.ts";
import { paint } from "./paint.ts";
import { select } from "./select.ts";
import { small } from "./small.ts";
import type { HouseTool } from "./types.ts";
import { view } from "./view.ts";
import { walls } from "./walls.ts";
import { warnings } from "./warnings.ts";

export const TOOLS: readonly HouseTool[] = [library, paint, height, bar, held(walls), openings, fit, warnings, small, view, move, select];
