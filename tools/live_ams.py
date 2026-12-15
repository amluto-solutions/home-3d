"""Marks the filament reels of the makers pack's AMS models with their slot (#658), so they follow the real reels.

Each winding gets `"reel": n` (its slot, 1 to 24, in the order it is drawn); the sides and core of an open spool (the
AMS lite's) also `"rim": true`. A filament unit on its own becomes electric, so it can be linked. A second run changes
nothing.

    python tools/live_ams.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path

PACK = Path(__file__).resolve().parent.parent / "custom_components/home_3d/bundled_packs/amluto.makers/tech"
RIM_COLOURS = {"#eceded", "#9a9da1"}


def mark(item: dict) -> int:
    """The number of reels marked."""
    lying = [p for p in item["parts"] if p["shape"] == "cyl" and p.get("axis") in ("x", "z")]
    spools = any(p["color"] in RIM_COLOURS and p["w"] > 0.15 for p in lying)
    if not spools and any(p["axis"] == "x" for p in lying):
        lying = [p for p in lying if p["axis"] == "x"]
    n = 0
    for i, p in enumerate(lying):
        if spools and p["color"] in RIM_COLOURS:
            p["reel"], p["rim"] = n, True
        elif not spools or (i + 1 < len(lying) and lying[i + 1]["color"] in RIM_COLOURS):
            n += 1
            p["reel"] = n
    return n


def main() -> None:
    for path in sorted(PACK.glob("*.json")):
        item = json.loads(path.read_text(encoding="utf-8"))
        alone = re.fullmatch(r"bambu_ams(_\w+)?", item["id"]) is not None
        if not alone and not re.search(r"3d_printer_ams", item["id"]):
            continue
        before = json.dumps(item)
        reels = mark(item)
        if alone:
            item["electric"] = True
        if json.dumps(item) != before:
            path.write_text(FORMAT(item), encoding="utf-8", newline="\n")
        print(f"{item['id']}: {reels} reels")


def FORMAT(item: dict) -> str:
    return json.dumps(item, ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    main()
