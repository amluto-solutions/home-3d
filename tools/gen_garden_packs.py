"""Build the four optional garden packs: Pools & ponds, Kitchen garden & orchard, Garden tools & watering, Garden living.

    python tools/gen_garden_packs.py

The models live in gen_garden_*.py, one file per theme, each with functions that return lists of items. The flowers,
shrubs and trees are added to amluto.outdoor-plants; its older plants were repaired after gen_plants.py made them, so
do not run that one again.
"""

from __future__ import annotations

from gen_garden_growing import growing_items
from gen_garden_flowers import flower_items, shrub_items
from gen_garden_glass import glass_items
from gen_garden_living import living_items
from gen_garden_tools import tool_items
from gen_garden_trees import orchard_items, tree_items
from gen_garden_water import water_items
from gen_garden_watering import watering_items
from gen_garden_wildlife import wildlife_items
from pack_builder import add_items, write_pack

PACKS_OF_ITEMS = (
    ("amluto.garden-water", "Pools & ponds",
     "Plunge pools, swim spas, steps and covers, garden ponds, fountains and water features.",
     (water_items,)),
    ("amluto.garden-kitchen", "Kitchen garden & orchard",
     "Raised beds and planters, fruit, vegetables and herbs, greenhouses and a whole orchard with its picking gear.",
     (growing_items, glass_items, orchard_items)),
    ("amluto.garden-tools", "Garden tools & watering",
     "Hoses, sprinklers, drip lines and water butts, hand and power tools, compost and tidying up.",
     (watering_items, tool_items)),
    ("amluto.garden-living", "Garden living",
     "Homes for wildlife, play for children and pets, seats, shade and everything to cook outside.",
     (wildlife_items, living_items)),
)


def main() -> None:
    for pack_id, name, text, makers in PACKS_OF_ITEMS:
        write_pack(pack_id, name, text, [item for make in makers for item in make()])
    add_items("amluto.outdoor-plants", flower_items() + shrub_items() + tree_items(), 7,
              "Release 7: 90 more plants: flowers, shrubs, climbers, trees, hedges and topiary.")


if __name__ == "__main__":
    main()
