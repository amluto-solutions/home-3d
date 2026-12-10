"""tools/pack_builder.py `fit` (#611): a part past the item box grows the box; it is never moved or shrunk into it."""

import importlib.util
from pathlib import Path
import sys

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
_spec = importlib.util.spec_from_file_location("pack_builder", ROOT / "tools" / "pack_builder.py")
assert _spec and _spec.loader
pack_builder = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pack_builder)


class Fit(pack_builder.Item):
    fit = True


def _metres(data: dict, part: dict) -> tuple[float, float, float, float, float, float]:
    w, d, h = data["size"]
    return (part["x"] * w, part["z"] * d, part["w"] * w, part["d"] * d, part["y"] * h, part["h"] * h)


def test_fit_grows_the_box_and_keeps_every_part_in_metres() -> None:
    it = Fit("t", "T", (0.4, 0.4, 0.2), "deco")
    it.box(0, 0, 0.4, 0.4, 0, 0.2, "#111111")
    it.sphere(0, 0, 0.05, 0.05, 0.2, 0.05, "#ffffff")
    it.box(0.25, 0, 0.1, 0.02, 0.05, 0.05, "#222222")  # a handle past the right side
    it.p("loft", 0, 0, 0.1, 0.1, 0.0, 0.1, "#333333", tx=0, tz=0.3, tw=0.1, td=0.1)  # a loft whose top leans out
    data = it.data()
    assert data["size"] == [0.6, 0.7, 0.25]
    assert _metres(data, data["parts"][1]) == pytest.approx((0, 0, 0.05, 0.05, 0.2, 0.05), abs=1e-4)
    assert _metres(data, data["parts"][2]) == pytest.approx((0.25, 0, 0.1, 0.02, 0.05, 0.05), abs=1e-4)
    assert data["parts"][3]["tz"] * 0.7 == pytest.approx(0.3, abs=1e-4)
    for part in data["parts"]:
        assert part["x"] - part["w"] / 2 >= -0.5001 and part["x"] + part["w"] / 2 <= 0.5001
        assert part["y"] + part["h"] <= 1.0001


def test_fit_lowers_a_wall_item_for_a_part_below_its_bottom() -> None:
    it = Fit("w", "W", (0.5, 0.05, 0.5), "deco")
    it.meta = {"mount": "wall", "wall_y": 1.5}
    it.box(0, 0, 0.5, 0.05, 0, 0.5, "#111111")
    it.box(0, 0, 0.1, 0.05, -0.1, 0.1, "#222222")  # a drop hanging under it
    data = it.data()
    assert data["wall_y"] == pytest.approx(1.4, abs=1e-4)
    assert data["size"][2] == pytest.approx(0.6, abs=1e-4)
    assert _metres(data, data["parts"][0])[4] == pytest.approx(0.1, abs=1e-4)


def test_fit_refuses_a_floor_item_part_below_the_floor() -> None:
    it = Fit("f", "F", (0.5, 0.5, 0.5), "deco")
    it.box(0, 0, 0.5, 0.5, -0.05, 0.5, "#111111")
    with pytest.raises(SystemExit):
        it.data()
