"""The colours an admin can change on items whose large parts are drawn in colours of their own (#677).

A part in a fixed colour ("#3a3d40") follows no colour row of the item panel. Here each of these items says which of its
colours follow which role: the parts get the role as their `finish` (docs/packs.md), so the item looks the same until a
colour is picked. `pack_builder` applies the table whenever a generator writes one of the items; run this file to apply
it to the files of the packs (some have no generator):

    python tools/colour_rows.py
"""

from __future__ import annotations

import json
from pathlib import Path

BUNDLED = Path(__file__).resolve().parent.parent / "custom_components" / "home_3d" / "bundled_packs"

Rows = dict[str, tuple[str, str]]  # colour -> (role, the name of its row: item-format.ts PART_NAMES)

# what stays fixed on purpose: screens, glass and lit parts, cage wire, food and toys, makers' marks
ROWS: dict[str, dict[str, Rows]] = {
    "amluto.bedroom": {
        i: {"#f1e9d8": ("body", "main"), "#b98a58": ("wood", "wood")} for i in ("dolls_house_georgian", "dolls_house_georgian_open")
    },
    "amluto.celebrations": {"party_table_set": {"#f7c6d4": ("fabric", "fabric")}},
    "amluto.decor": {
        "cushion_bolster": {"#8a9a7b": ("cushion", "cushion")},
        "cushion_round": {"#d9c7a7": ("cushion", "cushion")},
        "plant_hanging_macrame": {
            "#efece4": ("pot", "pot"),
            "#d8c9a8": ("fabric", "fabric"),
            **{c: ("plant", "plant") for c in ("#3d7a42", "#4a7f45", "#2f5d34", "#3b6e3a", "#27502f", "#58904f")},
        },
    },
    "amluto.devices": {
        "cold_water_tank_227": {c: ("body", "main") for c in ("#1c1d1f", "#26282b")},
        "lpg_cylinders_47kg_pair": {"#c8342c": ("body", "main")},
        "mvhr_unit_loft": {"#f1f2ee": ("body", "case")},
        **{
            f"oil_tank_bunded_{n}": {c: ("body", "main") for c in ("#2a5434", "#2f5d3a", "#244a2e")} for n in (1000, 1800, 2500)
        },
        # the same row as their white sisters, which are drawn in the role itself
        **{
            f"radiator_{i}": {c: ("white", "panels")}
            for c, ids in {
                "#3a3b3e": ("cast_iron_6", "cast_iron_10", "school_cast_iron_8"),
                "#3b3d41": ("flat_tube_600", "flat_tube_1000"),
                "#3a3d40": (
                    "column2_600_1000_anthr",
                    "column3_600_1400_anthr",
                    "column4_600_1000_anthr",
                    "flatvert_1800_452_anthr",
                    "towel_straight_1000_600_anthr",
                    "vcolumn3_1800_470_anthr",
                ),
            }.items()
            for i in ids
        },
    },
    "amluto.hobby": {
        "cable_tower": {"#2c2f33": ("body", "frame"), "#3a3d42": ("accent", "second")},
        "card_table_baize": {"#4a2e1c": ("wood", "frame"), "#1f7a45": ("fabric", "fabric"), "#175c34": ("fabric", "fabric")},
        "dj_desk": {c: ("body", "main") for c in ("#1b1c1f", "#1d1d20")},
        "drum_kit_electronic": {"#2c2f33": ("body", "frame"), "#c9a24a": ("accent", "second")},
        **{f"exercise_ball_{n}": {"#4a7fc4": ("body", "main")} for n in (55, 65, 75)},
        "guitar_amp_combo": {"#1d1d20": ("body", "case"), "#5a4a36": ("fabric", "grille")},
        "guitar_amp_stack": {"#1d1d20": ("body", "case"), "#2a2a2e": ("fabric", "grille")},
        **{
            f"pool_table_{n}ft": {
                **{c: ("wood", "frame") for c in ("#4a2e1c", "#5a381f", "#3a2418")},
                **{c: ("fabric", "fabric") for c in ("#1f7a45", "#175c34")},
            }
            for n in (7, 8)
        },
    },
    "amluto.household": {
        "cat_flap": {"#f0eee8": ("body", "frame")},
        "cat_flap_microchip": {"#d8dde0": ("body", "frame"), "#8f9aa3": ("accent", "second")},
        "guinea_pig_cage": {"#e9ebee": ("body", "base"), "#c8573c": ("accent", "second")},
        "hamster_cage": {"#c9d6e2": ("body", "base"), "#c8573c": ("accent", "second")},
        "litter_tray_hooded": {"#d8dde0": ("body", "main"), "#8f9aa3": ("accent", "second")},
    },
    "amluto.ikea-uk": {
        **{f"fenomen_pillar_candle_{n}": {"#efe6cf": ("body", "main")} for n in (14, 19)},
        "stenfro_sheer_curtain_300x250": {"#f1eee6": ("fabric", "fabric")},
    },
    "amluto.kitchen-bath": {"bread_bin_enamel": {"#f3f3ef": ("body", "main")}},
    "amluto.living": {
        "midcentury_ceramic_lamp": {"#d98a3a": ("body", "base")},
        "n64": {"#6b6e74": ("body", "case")},
        **{
            i: {"#1c1d20": ("body", "case")}
            for i in ("ps3_flat", "ps4_flat", "ps4_pro_flat", "xbox_360_flat", "xbox_one_x_flat")
        },
        "xbox_series_x_flat": {"#16171a": ("body", "case")},
    },
    "amluto.makers": {
        i: {c: ("body", "case") for c in ("#2b2d31", "#26282b", "#2e3033")}
        for i in ("bambu_p1p_3d_printer", "bambu_p1p_3d_printer_camera")
    },
    "amluto.workshop": {"table_saw": {"#1f4e9c": ("body", "main"), "#8d969e": ("metal", "top")}},
}

#: The release of each pack that brought the colour rows, with its note.
RELEASES: dict[str, tuple[int, str]] = {
    "amluto.bedroom": (10, "Release 10: the dolls' houses take colours of your own (#677). Release 9: blanket box and ottoman storage bench (#629)."),
    "amluto.celebrations": (3, "Release 3: the cloth of the party table takes a colour of your own (#677)."),
    "amluto.decor": (8, "Release 8: round and bolster cushions and the macrame plant take colours of your own (#677). Release 7: more curtains, motorised ones too (#629)."),
    "amluto.devices": (10, "Release 10: dark radiators, oil and water tanks, gas cylinders and the loft MVHR take colours of your own (#677). Release 8: boilers, heaters, tanks, sensors (#631, #629)."),
    "amluto.household": (10, "Release 10: cat flaps, the hooded litter tray and the small pets' cages take colours of your own (#677). Release 9: later living aids (#629)."),
    "amluto.ikea-uk": (11, "Release 11: the FENOMEN candles and the STENFRÖ sheer curtain take colours of your own (#677). Release 10: desks, drawers, beds and TV bench doors move with Home Assistant (run16 last) (run16 misc)."),
    "amluto.kitchen-bath": (9, "Release 9: the enamel bread bin takes a colour of your own (#677). Release 8: bathroom and laundry items (#631, #629)."),
    "amluto.living": (10, "Release 10: lying games consoles, the N64 and the ceramic lamp take colours of your own (#677). Release 9: more TV sizes, fire surrounds, radios (#629)."),
    "amluto.makers": (8, "Release 8: the case of the Bambu Lab P1P takes a colour of your own (#677)."),
    "amluto.workshop": (3, "Release 3: the table saw takes colours of your own (#677)."),
}


def recolour(item_id: str, parts: list[dict], meta: dict) -> None:
    """Give an item of the table its colour rows; any other item stays as it is."""
    rows = next((items[item_id] for items in ROWS.values() if item_id in items), None)
    if rows is None:
        return
    for part in parts:
        row = rows.get(part["color"])
        if row and not (part.get("glow") or part.get("screen")):
            part["finish"] = row[0]
    meta["role_names"] = dict(rows.values())


def _edited(text: str) -> str:
    """An item file with its colour rows, every other character as it was (indented, or a part a line)."""
    data = json.loads(text)
    indented = json.dumps(data, indent=2, ensure_ascii=False) + "\n" == text
    meta: dict = {}
    recolour(data["id"], data["parts"], meta)
    if indented:
        parts = data.pop("parts")
        return json.dumps({**data, **meta, "parts": parts}, indent=2, ensure_ascii=False) + "\n"
    parts = iter(data["parts"])
    out = []
    for line in text.split("\n"):
        if line.strip().startswith('{"shape"') and (part := next(parts, None)) and "finish" in part and '"finish"' not in line:
            end = line.rindex("}")
            line = f'{line[:end]}, "finish": "{part["finish"]}"{line[end:]}'
        if line.startswith('  "parts": [') and '"role_names"' not in text:
            out.append(f'  "role_names": {json.dumps(meta["role_names"])},')
        out.append(line)
    new = "\n".join(out)
    if json.loads(new) != {**data, **meta}:
        raise SystemExit(f"{data['id']}: not a part a line")
    return new


def main() -> None:
    for pack, items in ROWS.items():
        for path in sorted((BUNDLED / pack).rglob("*.json")):
            text = path.read_text(encoding="utf-8")
            if path.name != "pack.json" and json.loads(text).get("id") in items:
                path.write_bytes(_edited(text).encode("utf-8"))
        if pack in RELEASES:
            release, note = RELEASES[pack]
            path = BUNDLED / pack / "pack.json"
            data = json.loads(path.read_text(encoding="utf-8"))
            if data["release"] <= release:
                data.update(release=release, release_note=note)
                path.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


if __name__ == "__main__":
    main()
