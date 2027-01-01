"""The home's current plan in the draft format (#696), for an agent to read.

Built from a list of what may go out, never by taking things away: names, outlines, sizes, colours and library types.
Entity ids and areas only where the caller asks for them (the second option is on), and then only those the format has:
doors, windows, items and rooms. Never in it: the neighbourhood map and the home's place, people, pets and their
trackers, cameras, alarms, chosen sensors, actions, pictures, notes of modules.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from .clean import ACTIONS, DOOR_LOOKS, ENTITY_ID, FORMAT, HEX_COLOUR, MAX_NAME, PANELS, ROOF_KIND, SHAPES, plain_text
from .geometry import area, inside
from .roof import attic, roof_windows
from .words import FLOOR_MATERIALS, OUTDOOR_TYPES, ROOF_SHAPES

# the colour roles that can be an item's main colour, the one that shows most first (frontend colours.ts)
_MAIN_ROLES = (
    "fabric",
    "body",
    "wood",
    "white",
    "paint",
    "front",
    "metal",
    "accent",
    "dark",
    "cushion",
    "plant",
    "pot",
)


# the looks of a stored door that the format has a kind for
_DOOR_KINDS = {"passage": "opening"}
# a door without a kind is a garage door from this width on, and has two leaves from the next one on (builder.ts)
_WIDE_DOOR = 2.2
_TWO_LEAVES = {"door": 1.25, "window": 1.4}


def _outline(room: dict[str, Any]) -> list[tuple[float, float]]:
    return [(float(p[0]), float(p[1])) for p in room.get("points") or []]


def _n(value: Any) -> float:
    return round(float(value), 3)


def _points(points: Any) -> list[list[float]]:
    return [[_n(p[0]), _n(p[1])] for p in points]


def _colour(entry: dict[str, Any], key: str, colour: Any) -> None:
    if isinstance(colour, str) and HEX_COLOUR.fullmatch(colour):
        entry[key] = colour


def _name(entry: dict[str, Any], name: Any) -> None:
    if isinstance(name, str) and (text := plain_text(name, MAX_NAME)):
        entry["name"] = text


def _moves(opening: dict[str, Any], kind: str) -> dict[str, Any]:
    """How a stored door or window moves and looks, as far as the format has words for it."""
    found: dict[str, Any] = {}
    style = opening.get("style")
    if kind == "door" and style in DOOR_LOOKS:
        found["style"] = style
    if opening.get("shape"):
        # an outline of its own has plain leaves
        if opening["shape"] in SHAPES[kind]:
            found["shape"] = opening["shape"]
            if opening["shape"] == "arch" and opening.get("shape_low") is not None:
                found["shape_low"] = _n(opening["shape_low"])
    elif opening.get("action") in ACTIONS[kind] and style != "glass_wall":
        found["action"] = opening["action"]
        if found["action"] in ("slide", "fold") and opening.get("leaf_count"):
            found["leaf_count"] = min(PANELS[1], max(PANELS[0], opening["leaf_count"]))
    return found


class Exporter:
    """`allowed`: whether an entity id may be named (None: none may), `area_name`: an area's name by its id."""

    def __init__(
        self, allowed: Callable[[str], bool] | None = None, area_name: Callable[[str], str | None] | None = None
    ) -> None:
        self._allowed = allowed
        self._area_name = area_name

    def _link(self, entry: dict[str, Any], key: str, entity: Any) -> None:
        if self._allowed is None or not isinstance(entity, str) or not ENTITY_ID.fullmatch(entity):
            return
        if self._allowed(entity):
            entry[key] = entity

    def plan(self, building: dict[str, Any], only: int | None = None) -> dict[str, Any]:
        """A stored plan; `only`: one floor by its index. Slow for a large plan: in the executor."""
        settings = building.get("settings") or {}
        plan: dict[str, Any] = {"format": FORMAT, "units": "m", "rooms_at": "centre"}
        _colour(plan, "facade_color", settings.get("facade_color"))
        # an attic says how high its low side walls are; the roof over it then starts there
        loft = attic(building)
        wall = settings.get("wall_exterior", 0.24)
        if roof := self._roof(settings.get("roof") or {}, wall, loft.sections if loft else []):
            plan["roof"] = roof
        floors = [self._floor(floor) for floor in building.get("floors", [])]
        if loft:
            at = next(i for i, floor in enumerate(building["floors"]) if floor is loft.floor)
            floors[at]["knee_wall"] = _n(loft.knee_wall)
            if loft.open_to_ridge:
                floors[at].pop("height")
        for window, under, place, width, height in roof_windows(building):
            entry: dict[str, Any] = {"kind": ROOF_KIND, "at": [_n(place[0]), _n(place[1])]}
            entry |= {"width": _n(width), "height": _n(height)}
            self._link(entry, "contact", window.get("contact"))
            self._link(entry, "cover", window.get("cover"))
            floors[under].setdefault("windows", []).append(entry)
        plan["floors"] = [floor for i, floor in enumerate(floors) if only is None or i == only]
        return plan

    def _floor(self, floor: dict[str, Any]) -> dict[str, Any]:
        rooms = {room["id"]: room for room in floor["rooms"]}
        walls = {wall["id"]: wall for wall in floor.get("walls") or []}
        found: dict[str, Any] = {"elevation": _n(floor["elevation"]), "height": _n(floor["height"])}
        _name(found, floor.get("name"))
        found["rooms"] = [self._room(room) for room in floor["rooms"]]
        if walls:
            found["walls"] = [self._wall(wall) for wall in walls.values()]
        doors: list[dict[str, Any]] = []
        windows: list[dict[str, Any]] = []
        for opening in floor.get("openings") or []:
            if (entry := self._opening(opening, rooms, walls)) is not None:
                (windows if opening["type"] == "window" else doors).append(entry)
        if doors:
            found["doors"] = doors
        if windows:
            found["windows"] = windows
        if furniture := [self._item(item) for item in floor.get("furniture") or []]:
            found["furniture"] = furniture
        if outdoor := [self._outdoor(area) for area in floor.get("outdoor") or [] if area["type"] in OUTDOOR_TYPES]:
            found["outdoor"] = outdoor
        return found

    def _room(self, room: dict[str, Any]) -> dict[str, Any]:
        entry: dict[str, Any] = {}
        _name(entry, room.get("name"))
        entry["points"] = _points(room["points"])
        if room.get("floor_material") in FLOOR_MATERIALS:
            entry["floor_material"] = room["floor_material"]
        _colour(entry, "floor_color", room.get("floor_color"))
        _colour(entry, "wall_color", room.get("wall_color"))
        if self._area_name is not None and room.get("area_id") and (area := self._area_name(room["area_id"])):
            entry["area"] = area
        return entry

    def _wall(self, wall: dict[str, Any]) -> dict[str, Any]:
        entry: dict[str, Any] = {}
        entry["from"], entry["to"] = _points([wall["a"], wall["b"]])
        for key in ("thickness", "height"):
            if wall.get(key):
                entry[key] = _n(wall[key])
        return entry

    def _opening(
        self, opening: dict[str, Any], rooms: dict[str, dict[str, Any]], walls: dict[str, dict[str, Any]]
    ) -> dict[str, Any] | None:
        room = None
        if opening.get("wall"):
            if (wall := walls.get(opening["wall"])) is None:
                return None
            a, b = wall["a"], wall["b"]
        else:
            room = rooms.get(opening["room_id"])
            if room is None or not 0 <= opening["edge"] < len(room["points"]):
                return None
            a, b = room["points"][opening["edge"]], room["points"][(opening["edge"] + 1) % len(room["points"])]
        length = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
        if not length:
            return None
        share = opening["offset"] / length
        window = opening["type"] == "window"
        entry: dict[str, Any] = {
            "at": [_n(a[0] + (b[0] - a[0]) * share), _n(a[1] + (b[1] - a[1]) * share)],
            "width": _n(opening["width"]),
            "height": _n(opening["height"]),
        }
        kind = "window" if window else _DOOR_KINDS.get(str(opening.get("style")), opening["type"])
        if window:
            entry["sill"] = _n(opening["sill"])
            if opening.get("sill_board") in ("none", "inside", "outside"):
                entry["sill_board"] = opening["sill_board"]
        elif kind != "door" or opening["width"] >= _WIDE_DOOR:
            entry["kind"] = kind
            if kind == "opening" and opening.get("sill"):
                entry["sill"] = _n(opening["sill"])
        leaves = 2 if opening.get("leaves") == 2 else 1
        entry |= _moves(opening, kind)
        if leaves == 2 or opening["width"] > _TWO_LEAVES.get(kind, 1e9):
            entry["leaves"] = leaves
        if room is not None and kind in ("door", "window"):
            # which end the hinges are at and which room the leaf swings into, seen as the editor draws it
            # (plan2d/scene.ts): "left" is the edge's start when the room's outline runs clockwise on the plan
            turn = 1 if area([(p[0], p[1]) for p in room["points"]]) >= 0 else -1
            ux, uz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
            if leaves == 1:
                end = -1 if (opening.get("hinge", "left") == "left") == (turn > 0) else 1
                half = opening["width"] / 2 * end
                entry["hinge"] = [_n(entry["at"][0] + ux * half), _n(entry["at"][1] + uz * half)]
            if not window:
                side = 1 if opening.get("swing", "in") == "in" else -1
                probe = (entry["at"][0] - uz * turn * side * 0.4, entry["at"][1] + ux * turn * side * 0.4)
                into = room if side > 0 else next((r for r in rooms.values() if inside(probe, _outline(r))), None)
                if (
                    into is not None
                    and isinstance(into.get("name"), str)
                    and (named := plain_text(into["name"], MAX_NAME))
                ):
                    entry["opens_into"] = named
        self._link(entry, "contact", opening.get("contact"))
        self._link(entry, "cover", opening.get("cover"))
        if not window:
            self._link(entry, "lock", opening.get("lock"))
        return entry

    def _item(self, item: dict[str, Any]) -> dict[str, Any]:
        entry: dict[str, Any] = {"item": item["type"]}
        _name(entry, item.get("name"))
        entry |= {
            "at": [_n(item["x"]), _n(item["z"])],
            "width": _n(item["w"]),
            "depth": _n(item["d"]),
            "height": _n(item["h"]),
            "rotation": _n(item.get("rotation") or 0),
        }
        if item.get("mount_y"):
            entry["elevation"] = _n(item["mount_y"])
        colours = item.get("colors") or {}
        _colour(entry, "color", next((colours[role] for role in _MAIN_ROLES if colours.get(role)), None))
        self._link(entry, "entity", item.get("entity"))
        return entry

    def _outdoor(self, area: dict[str, Any]) -> dict[str, Any]:
        entry: dict[str, Any] = {"type": area["type"], "points": _points(area["points"])}
        if area.get("height"):
            entry["height"] = _n(area["height"])
        _name(entry, area.get("name"))
        return entry

    def _section(self, section: dict[str, Any], wall: float, low: bool) -> dict[str, Any]:
        """A part of the roof over the rooms: a stored one reaches to the outer faces of the walls, and the importer
        adds their thickness again. `low`: it starts at the attic's low side walls."""
        x0, x1 = sorted((section["x0"], section["x1"]))
        z0, z1 = sorted((section["z0"], section["z1"]))
        # a part narrower than its walls keeps its size
        dx, dz = (wall if b - a - 2 * wall >= 0.3 else 0.0 for a, b in ((x0, x1), (z0, z1)))
        found = {
            "shape": section["shape"],
            "from": [_n(x0 + dx), _n(z0 + dz)],
            "to": [_n(x1 - dx), _n(z1 - dz)],
            "ridge": section["axis"],
            "eave": _n(section["eave_a"]),
            "pitch": _n(section["pitch_a"]),
        }
        if low:
            found.pop("eave")
        return found

    def _roof(self, roof: dict[str, Any], wall: float, low: list[str]) -> dict[str, Any] | None:
        found: dict[str, Any] = {}
        if roof.get("type") == "custom":
            found["sections"] = [
                self._section(section, wall, section["id"] in low)
                for section in roof.get("sections") or []
                if section.get("shape") in ROOF_SHAPES and not section.get("dormer")
            ]
        elif roof.get("type") in ("none", "flat", "gable"):
            found["type"] = roof["type"]
            if roof["type"] == "gable":
                found["pitch"] = _n(roof.get("pitch", 35))
                if roof.get("ridge") in ("long", "short"):
                    found["ridge"] = roof["ridge"]
        if found and found.get("type") != "none":
            if roof.get("overhang") is not None:
                found["overhang"] = _n(roof["overhang"])
            if roof.get("material") in ("tile", "slate", "metal", "green"):
                found["material"] = roof["material"]
            _colour(found, "color", roof.get("color"))
        return found or None
