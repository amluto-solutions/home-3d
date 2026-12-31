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


RELEASES = {"amluto.garden-kitchen": (2, "Release 2: the kale patch is lighter to draw.")}

#: Leaves to take away, spread over the plant: the packs site takes at most 20,000 triangles for an item, and a curved
#: leaf has about 450.
FEWER_LEAVES = {
    "curly_kale_patch": 11, "flowering_currant_bush": 12, "lambs_ear_edging": 7, "mahonia_winter_flowering": 9,
    "photinia_red_tips": 2,
}


def lighter(items: list) -> list:
    for item in items:
        if count := FEWER_LEAVES.get(item.id):
            parts = getattr(item, "m", None) or item.parts
            leaves = [part for part in parts if part["shape"] == "shell"]
            out = {id(leaves[int((k + 0.5) * len(leaves) / count)]) for k in range(count)}
            parts[:] = [part for part in parts if id(part) not in out]
            item._raw = [row for row in item._raw if id(row[0]) not in out]
    return items


def main() -> None:
    for pack_id, name, text, makers in PACKS_OF_ITEMS:
        write_pack(pack_id, name, text, lighter([item for make in makers for item in make()]),
                   *RELEASES.get(pack_id, (1, None)))
    add_items("amluto.outdoor-plants", lighter(flower_items() + shrub_items() + tree_items()), 8,
              "Release 8: seven plants are lighter to draw. Release 7: 90 more plants: flowers, shrubs, climbers, trees, hedges and topiary.")


if __name__ == "__main__":
    main()
