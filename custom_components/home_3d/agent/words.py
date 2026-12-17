"""What the server shares with the editor about the furniture library and the plan format (#696): library_words.json,
written by frontend/scripts/agent-words.mjs from the editor's own lists (a frontend test fails when it is old)."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
import json
from pathlib import Path
import re
from typing import Any

WORDS_FILE = Path(__file__).parent / "library_words.json"

# the closed lists of the format; tests/test_agent_library.py keeps them equal to the file, so importing this module
# reads nothing from the disk
FLOOR_MATERIALS = ("wood", "oak", "tiles", "carpet", "stone", "concrete", "herringbone", "large_tiles", "vinyl")
OUTDOOR_TYPES = (
    "lawn",
    "terrace",
    "path",
    "driveway",
    "pool",
    "bed",
    "wild",
    "hedge",
    "fence",
    "pergola",
    "balcony",
)
ROOF_SHAPES = ("gable", "hip", "halfhip", "pyramid", "mansard", "pent", "flat", "parapet")


@dataclass(frozen=True, slots=True)
class Words:
    """The file, read."""

    kind_words: dict[str, str]
    synonyms: list[dict[str, Any]]
    basics: list[dict[str, Any]]
    name_rules: list[tuple[re.Pattern[str], str]]


@lru_cache(maxsize=1)
def load_words() -> Words:
    """The shared words (reads the disk: in the executor)."""
    data = json.loads(WORDS_FILE.read_text(encoding="utf-8"))
    return Words(
        data["kind_words"],
        data["synonyms"],
        data["basics"],
        [(re.compile(pattern, re.IGNORECASE), kind) for pattern, kind in data["name_rules"]],
    )
