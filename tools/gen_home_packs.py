"""Build three optional packs: Curtains, blinds & shutters, European home and Electrical.

    python tools/gen_home_packs.py

The models live in gen_windows_*.py, gen_europe_*.py and gen_electric_*.py, each with functions that return lists of
items.
"""

from __future__ import annotations

from gen_electric_leads import board_items, cable_items, lead_items
from gen_electric_wall import heavy_items, smart_items, socket_items, switch_items, world_items
from gen_europe_inside import bath_items, heating_items, kitchen_items
from gen_europe_outside import outside_items, season_items
from gen_europe_rooms import building_items, living_items
from gen_windows_inside import blind_items, curtain_items, window_extra_items
from gen_windows_outside import roller_items, shutter_items, sun_items
from pack_builder import write_pack

PACKS_OF_ITEMS = (
    ("amluto.windows", "Curtains, blinds & shutters",
     "Curtains, blinds, shutters, roller shutters, awnings and insect screens. Many open and close with your covers.",
     (curtain_items, blind_items, window_extra_items, shutter_items, roller_items, sun_items)),
    ("amluto.european-home", "European home",
     "Tiled stoves, kitchens, bathrooms, rooms, courtyards and seasons from all over Europe.",
     (heating_items, kitchen_items, bath_items, living_items, building_items, outside_items, season_items)),
    ("amluto.electrical", "Electrical",
     "Sockets, switches, smart plugs, extension leads, fuse boards, meters and cables, with on/off and power use.",
     (socket_items, world_items, heavy_items, switch_items, smart_items, lead_items, board_items, cable_items)),
)


def main() -> None:
    for pack_id, name, text, makers in PACKS_OF_ITEMS:
        write_pack(pack_id, name, text, [item for make in makers for item in make()])


if __name__ == "__main__":
    main()
