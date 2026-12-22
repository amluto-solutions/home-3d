// The everyday words stay findable with the nine packs that stay in Home 3D (#739). The words are list 1 of the slimming
// study; hobby and season things (a guitar, a dartboard, a pumpkin) may stay in packs a person adds.

import assert from "node:assert/strict";
import { test } from "node:test";
import { searchLibrary } from "../library-index.ts";
import { findEntry } from "./find-item.ts";
import { bundledLibrary, bundledPacks } from "./test-library.ts";

const NINE = ["living", "kitchen-bath", "bedroom", "decor", "household", "devices", "office", "outdoor", "it"].map((p) => `amluto.${p}`);
const library = bundledLibrary(bundledPacks().filter((p) => NINE.includes(p.id)));

const WORDS: Record<string, string> = {
  living: "sofa|corner sofa|two-seat sofa|three-seat sofa|armchair|recliner|footstool|coffee table|round coffee table|side table|tv bench|tv on the wall|television on a stand|soundbar|bookcase|sideboard|display cabinet|floor lamp|table lamp|pendant light|ceiling light|wall light|rug|round rug|curtains|roller blind|fireplace|wood burner|picture frame|mirror|potted plant|large plant|wall shelf|console table|piano|speaker|games console|cushion|vase|clock",
  dining: "dining table|round dining table|dining chair|dining bench|bar stool|high chair|chandelier|drinks cabinet",
  kitchen: "kitchen base unit|kitchen wall unit|tall kitchen cabinet|kitchen island|kitchen sink|hob|induction hob|gas hob|oven|cooker hood|range cooker|microwave|fridge freezer|american fridge|under-counter fridge|dishwasher|kettle|toaster|coffee machine|kitchen bin|wine cooler|air fryer|spice rack|knife block",
  bathroom: "bath|corner bath|freestanding bath|shower|walk-in shower|shower screen|toilet|wall-hung toilet|basin|vanity unit|double basin|towel rail|bathroom cabinet|bathroom mirror|laundry basket|toilet roll holder|bidet",
  bedroom: "double bed|king size bed|single bed|bunk bed|cot|bedside table|wardrobe|sliding wardrobe|chest of drawers|dressing table|bed with drawers|ottoman bed|blanket box|sofa bed|baby changing table|toy box",
  office: "desk|corner desk|standing desk|office chair|monitor|laptop|computer|printer|filing cabinet|desk lamp|bookshelf|keyboard|whiteboard",
  hall: "coat rack|coat hooks|shoe rack|shoe cabinet|hall bench|umbrella stand|stairs|front door mat|doorbell|key cabinet|hall mirror|stair gate",
  utility: "washing machine|tumble dryer|ironing board|clothes airer|boiler|hot water cylinder|vacuum cleaner|robot vacuum|utility sink|chest freezer|broom|recycling bin|consumer unit|water softener|laundry sink",
  smart: "radiator|radiator with thermostat|thermostat|smoke alarm|motion sensor|door sensor|temperature sensor|security camera|video doorbell|smart speaker|wall tablet|light switch|socket|ceiling fan|air conditioner|heat pump|electric car charger|solar inverter|home battery|wifi access point|router|smart plug|dehumidifier|fan heater|electric fire|air purifier|network rack|network switch|nas|water meter|gas meter|leak sensor",
  garage: "car|electric car|van|motorbike|bicycle|workbench|tool chest|metal shelving|ladder|lawn mower|storage boxes|garage door",
  garden: "garden table|garden chair|garden bench|sun lounger|parasol|barbecue|shed|greenhouse|trampoline|swing|hot tub|raised bed|tree|hedge|shrub|flower pot|water butt|wheelie bin|garden light|pergola|patio heater|robot mower|sprinkler|washing line|garden sofa|fence|climbing frame|bird table|sandpit",
  pets: "dog bed|cat bed|cat tree|litter tray|pet bowl|aquarium|rabbit hutch|cat flap|dog crate",
  hobby: "treadmill|exercise bike|dumbbells|sewing machine|3d printer|pool table|table football|record player|easel|yoga mat",
};

/** Words that only an item of a leaving pack answered before, with the item that answers them now. */
const FILLED: Record<string, string> = {
  "wall shelf": "household:wall_shelf_80",
  "round dining table": "living:dining_table_round_110",
  "roller blind": "decor:roller_blind_120",
  "shoe rack": "household:shoe_rack_80",
  "flower pot": "outdoor:flower_pot_30",
  shrub: "outdoor:shrub_90",
  hedge: "outdoor:hedge_plant_100",
  "hedge plant": "outdoor:hedge_plant_100",
  piano: "living:piano_upright",
  aquarium: "household:aquarium_100",
  "fish tank": "household:aquarium_100",
  sandpit: "outdoor:sandpit_120",
};

test("every everyday word finds an item in the nine packs", () => {
  const missing = Object.values(WORDS)
    .flatMap((list) => list.split("|"))
    .filter((word) => !findEntry(library, word));
  assert.deepEqual(missing, []);
});

test("the new everyday items are the first answer for their word", () => {
  for (const [word, id] of Object.entries(FILLED)) {
    const { hits } = searchLibrary(library, { query: word, room: null, electric: false, light: false, outdoor: false });
    assert.equal(hits[0]?.type, `pack:amluto.${id}`, word);
    if (word !== "fish tank") assert.equal(findEntry(library, word)?.type, `pack:amluto.${id}`, `AI plan: ${word}`);
  }
});
