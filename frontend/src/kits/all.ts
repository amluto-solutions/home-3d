// Every kit the Kits page offers (#595): add a kit here and to KIT_LIST (kit-list.ts). In the kits bundle only.

import { registerKit } from "./kit.ts";
import { bathroomKit } from "./bathroom/index.ts";
import { kitchenKit } from "./kitchen/index.ts";
import { stairKit } from "./stairs/index.ts";
import { wardrobeKit } from "./wardrobe/index.ts";

registerKit(stairKit);
registerKit(kitchenKit);
registerKit(wardrobeKit);
registerKit(bathroomKit);
