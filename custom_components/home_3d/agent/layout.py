"""A draft measured out (#695, #696): its floors in metres with every default filled in, as the importer reads them
(frontend import/simple.ts), for the checks and the drawing."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .clean import FLOOR_STEP, ROOF_KIND, UNITS
from .geometry import Box, Point, Work, area, box_of, clean_outline, self_crossing, turned_rect
from .library import Library, Resolved, round_size

# the importer's defaults, in metres
FLOOR_HEIGHT = 2.5
DOOR = (0.9, 2.01)
WINDOW = (1.2, 1.3, 0.9)
ROOF_WINDOW = (0.78, 1.18)
# a passage that starts this high or higher is a hole in the wall: nobody walks through it (m; the editor's isHole)
LOW_SILL = 0.1
HATCH_HEIGHT = 1.0
UNKNOWN_SIZE = (0.6, 0.6, 0.8)


@dataclass(slots=True)
class Room:
    index: int
    name: str
    # tidied; usable only with `good`
    points: list[Point]
    good: bool
    crossing: Point | None
    area: float
    box: Box | None
    raw: dict[str, Any]


@dataclass(slots=True)
class Wall:
    a: Point
    b: Point
    thickness: float


@dataclass(slots=True)
class Opening:
    kind: str  # "door", "garage", "patio", "opening" or "window"
    index: int
    at: Point
    width: float
    bottom: float
    top: float
    raw: dict[str, Any]
    leaves: int = 1
    # the end of the opening its hinge is at, and the room the leaf swings into (by its name), where the draft says
    hinge: Point | None = None
    opens_into: str | None = None

    @property
    def walks_through(self) -> bool:
        """A door or a passage: no window, and no hole in the wall with wall under it."""
        return self.kind != "window" and not (self.kind == "opening" and self.bottom >= LOW_SILL)


@dataclass(slots=True)
class Item:
    index: int
    name: str
    at: Point
    width: float
    depth: float
    height: float
    rotation: float
    bottom: float
    found: Resolved
    raw: dict[str, Any]
    corners: list[Point] = field(default_factory=list)


@dataclass(slots=True)
class Area:
    type: str
    name: str
    points: list[Point]


@dataclass(slots=True)
class Floor:
    index: int
    name: str
    elevation: float
    height: float
    rooms: list[Room]
    walls: list[Wall]
    openings: list[Opening]
    items: list[Item]
    outdoor: list[Area]
    has_rooms: bool
    # windows in the slope of the roof over this floor; `bottom` and `top` mean nothing for them
    roof_windows: list[Opening] = field(default_factory=list)
    # an attic: the height of its low side walls
    knee_wall: float | None = None

    @property
    def good_rooms(self) -> list[Room]:
        return [room for room in self.rooms if room.good]


def room_label(room: dict[str, Any], index: int) -> str:
    return room.get("name") or f"Room {index + 1}"


def floor_label(floor: dict[str, Any], index: int) -> str:
    return floor.get("name") or f"Floor {index + 1}"


def item_label(item: dict[str, Any], found: Resolved) -> str:
    return (
        item.get("name")
        or item.get("find")
        or (found.entry.name if found.entry else None)
        or item.get("type")
        or "Item"
    )


def measure(plan: dict[str, Any], library: Library, work: Work, only: int | None = None) -> list[Floor]:
    """The draft's floors (as clean.py keeps it), or only the one with the index `only`."""
    unit = UNITS.get(plan.get("units", "m"), 1.0)

    def at(value: list[float]) -> Point:
        return value[0] * unit, value[1] * unit

    def length(value: dict[str, Any], key: str, default: float) -> float:
        return value[key] * unit if key in value else default

    floors = []
    for index, raw in enumerate(plan["floors"]):
        if only is not None and index != only:
            continue
        rooms = []
        for i, room in enumerate(raw.get("rooms", ())):
            points = room.get("points", [])
            work.add(len(points) * 4)
            outline = clean_outline(at(p) for p in points)
            crossing = self_crossing(outline, work) if len(outline) >= 3 else None
            size = area(outline) if len(outline) >= 3 else 0.0
            rooms.append(
                Room(
                    i,
                    room_label(room, i),
                    outline,
                    len(outline) >= 3 and crossing is None and size > 1e-4,
                    crossing,
                    size,
                    box_of(outline) if outline else None,
                    room,
                )
            )
        walls = [
            Wall(at(wall["from"]), at(wall["to"]), length(wall, "thickness", 0.12)) for wall in raw.get("walls", ())
        ]
        openings = []
        roof_windows = []
        for i, door in enumerate(raw.get("doors", ())):
            kind = door.get("kind", "door")
            sill = length(door, "sill", 0.0) if kind == "opening" else 0.0
            high = HATCH_HEIGHT if kind == "opening" and sill >= LOW_SILL else DOOR[1]
            openings.append(
                Opening(
                    kind,
                    i,
                    at(door["at"]),
                    length(door, "width", DOOR[0]),
                    sill,
                    sill + length(door, "height", high),
                    door,
                    door.get("leaves", 2 if kind == "patio" and "action" not in door else 1),
                    at(door["hinge"]) if "hinge" in door else None,
                    door.get("opens_into"),
                )
            )
        for i, window in enumerate(raw.get("windows", ())):
            if window.get("kind") == ROOF_KIND:
                wide, high = length(window, "width", ROOF_WINDOW[0]), length(window, "height", ROOF_WINDOW[1])
                roof_windows.append(Opening(ROOF_KIND, i, at(window["at"]), wide, 0.0, high, window))
                continue
            sill = length(window, "sill", WINDOW[2])
            wide = length(window, "width", WINDOW[0])
            openings.append(
                Opening(
                    "window",
                    i,
                    at(window["at"]),
                    wide,
                    sill,
                    sill + length(window, "height", wide if window.get("shape") == "round" else WINDOW[1]),
                    window,
                    window.get("leaves", 1),
                    at(window["hinge"]) if "hinge" in window else None,
                )
            )
        items = []
        for i, item in enumerate(raw.get("furniture", ())):
            wanted = tuple(item[key] * unit if key in item else None for key in ("width", "depth", "height"))
            work.add(60)
            found = library.resolve(item, (wanted[0], wanted[1], wanted[2]), work)
            if found.entry is not None and found.entry.round:
                wanted = (*round_size(wanted[0], wanted[1]), wanted[2])
            usual = found.entry.size if found.entry else UNKNOWN_SIZE
            width, depth, height = (want or have for want, have in zip(wanted, usual, strict=True))
            placed = Item(
                i,
                item_label(item, found),
                at(item["at"]),
                width,
                depth,
                height,
                item.get("rotation", 0) % 360,
                length(item, "elevation", 0.0),
                found,
                item,
            )
            placed.corners = turned_rect(placed.at, width, depth, placed.rotation)
            items.append(placed)
        floors.append(
            Floor(
                index,
                floor_label(raw, index),
                length(raw, "elevation", index * FLOOR_STEP),
                length(raw, "height", FLOOR_HEIGHT),
                rooms,
                walls,
                openings,
                items,
                [Area(a["type"], a.get("name", ""), [at(p) for p in a["points"]]) for a in raw.get("outdoor", ())],
                bool(raw.get("rooms")),
                roof_windows,
                raw["knee_wall"] * unit if "knee_wall" in raw else None,
            )
        )
    return floors
