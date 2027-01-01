"""What is wrong with a draft (#695): the same findings, by the same codes, as the editor's import window shows. Both
test suites read tests/fixtures/agent-plans/. Every text is plain English for the agent: what, where, how to correct it.
"""

from __future__ import annotations

from collections.abc import Callable
from collections.abc import Set as AbstractSet
from dataclasses import dataclass
from itertools import pairwise
import math
import re
from typing import Any

from .clean import quoted
from .geometry import Point, Work, area, box_of, distance, edges, inside, near_pairs, overlap_area, to_segment
from .layout import UNITS, Floor, Item, Opening, Room, Wall
from .library import OUTDOOR_ROOMS

ERROR, WARNING, HINT = "error", "warning", "hint"
LEVELS = {
    "no_floors": ERROR,
    "no_rooms": ERROR,
    "room_bad_outline": ERROR,
    "rooms_overlap": ERROR,
    "opening_off_wall": ERROR,
    "opening_too_wide": ERROR,
    "roof_window_off_roof": ERROR,
    "room_no_door": WARNING,
    "room_gap": WARNING,
    "size_odd": WARNING,
    "openings_overlap": WARNING,
    "item_outside": WARNING,
    "items_overlap": WARNING,
    "item_through_wall": WARNING,
    "door_blocked": WARNING,
    "item_unknown": WARNING,
    "entity_unknown": WARNING,
    "floor_levels": WARNING,
    "room_no_window": HINT,
    "no_entrance": HINT,
    "no_roof": HINT,
    "attic_in_roof": HINT,
    "unsure": HINT,
}

# metres, square metres
WALL_REACH = 0.35
OVERLAP_AREA = 0.1
OVERLAP_SHARE = 0.02
GAP_MIN, GAP_MAX = 0.02, 0.35
# a gap counts where two edges face each other for at least this long
GAP_ALONG = 0.3
SMALL_ROOM = 1.0
FLOOR_SMALL, FLOOR_LARGE = 2.0, 250.0
ROOM_LARGE = 200.0
LEVEL_SLACK = 0.5
# items: overlapping by more than this share of the smaller one
ITEMS_SHARE = 0.25
# an item on the floor stands at most this high above it
LIFTED = 0.05
# an item reaching this far past the outline of the room its middle stands in goes through the wall
THROUGH_WALL = 0.15
# in front of a door: this deep from the wall line, over more than this share of its width; what stands there starts
# below DOOR_FLOOR and is taller than DOOR_TALL; a passage wider than WIDE_OPENING is no door anything can block
DOOR_CLEAR = 0.5
DOOR_SHARE = 0.25
DOOR_FLOOR = 0.3
DOOR_TALL = 0.3
WIDE_OPENING = 1.5
# how far to both sides of a door to look for a room
DOOR_PROBE = 0.25
_SLACK = 1e-6
_PLACE = re.compile("\x02(\\S+) (\\S+)\x03")

_NO_WINDOW_NEEDED = re.compile(
    r"\b(?:bath\w*|shower\w*|wet ?room|wc|w\.c|toilet|loo|lavatory|en-?suite|cloak\w*|powder room|hall\w*|corridor|"
    r"landing|lobby|foyer|entr(?:y|ance)\w*|porch|vestibule|stair\w*|stor(?:e|age)\w*|cupboard|closet|wardrobe|"
    r"dressing\w*|pantry|larder|utility|laundry|garage|cellar|basement|loft|attic|boiler\w*|plant ?room|shaft|lift)\b",
    re.IGNORECASE,
)
# what a storey in the roof is called, by the start of a word (as in the editor's plan-check.ts)
_ATTIC = re.compile(
    r"(?<![^\W\d_])(?:attic|loft|garret|dachgescho|dachboden|dachstudio|dachzimmer|dachraum|dachstuhl|zolder|vliering|"
    r"combles|grenier|mansard|buhardilla|desván|desvan|ático|atico|sottotetto|solaio|soffitta|sótão|sotao|vindsv|"
    r"ullakko|poddasze|strych|podkroví|půda|tetőtér|padlás|podstreš|tagetage|kvist)",
    re.IGNORECASE,
)
# kinds that stand outside as well, so one beside the house is no mistake
_OUTSIDE_KINDS = frozenset({"outdoor", "vehicle", "plant", "energy", "lamp"})
_OUTSIDE_TYPES = frozenset({"ac_unit", "waste_bin", "mailbox", "awning", "parking"})
# kinds that lie on, hang over or stand on other things
_LIGHT_KINDS = frozenset({"lamp", "deco", "tray", "frame", "vase", "cushion", "throw", "candle"})
_FLAT = frozenset({"rug", "mat", "carpet"})
_HANGING = frozenset({"curtain", "curtains", "blind", "blinds"})
_SIDE_NAMES = ("right", "left", "lower", "upper")
# what belongs partly under or into something: a chair under a table, a hob in a worktop
_FITTED = (
    (frozenset({"seating", "office"}), frozenset({"table", "office", "kitchen"})),
    (frozenset({"kitchen", "appliance", "bath"}), frozenset({"kitchen", "appliance", "bath", "storage"})),
    (frozenset({"media", "tech", "network"}), frozenset({"storage", "table", "office", "media", "network"})),
)


@dataclass(slots=True)
class Finding:
    """One thing to correct or to know."""

    code: str
    text: str
    floor: str | None = None
    room: str | None = None
    at: Point | None = None
    # the floor's index, as two floors can have the same name
    floor_index: int | None = None

    @property
    def level(self) -> str:
        return LEVELS[self.code]

    def as_dict(self, unit: float = 1.0) -> dict[str, Any]:
        """For the answer; the place in the draft's own units."""
        found: dict[str, Any] = {"code": self.code, "level": self.level, "floor": self.floor}
        if self.floor_index is not None:
            found["floor_index"] = self.floor_index
        if self.room is not None:
            found["room"] = self.room
        if self.at is not None:
            found["at"] = [round(self.at[0] / unit, 2), round(self.at[1] / unit, 2)]
        found["text"] = self.text
        return found


@dataclass(slots=True)
class _Side:
    """A wall a door or window can be in: a room's edge (`room`) or a wall of its own."""

    a: Point
    b: Point
    length: float
    room: Room | None


def _m(value: float) -> str:
    return f"{round(value, 2):g} m"


def _place(at: Point) -> str:
    """A place in a text, still in metres; check_plan writes it in the draft's own units. Between marks that no text of
    an agent can hold (clean.py takes them out)."""
    return f"\x02{at[0]!r} {at[1]!r}\x03"


def _in_units(text: str, unit: float) -> str:
    return _PLACE.sub(lambda m: f"[{round(float(m[1]) / unit, 2):g}, {round(float(m[2]) / unit, 2):g}]", text)


def check_plan(
    plan: dict[str, Any],
    floors: list[Floor],
    *,
    known_entity: Callable[[str], bool] | None = None,
    known_areas: AbstractSet[str] | None = None,
    work: Work | None = None,
) -> list[Finding]:
    """Every finding of a draft measured out as `floors` (layout.py), errors first (slow for a large one: in the
    executor). `known_entity` and `known_areas` (lower case names and ids) only where the caller may know them. Raises
    DraftError when the draft is too detailed to check."""
    work = work or Work()
    found: list[Finding] = []
    if not floors:
        return [Finding("no_floors", 'The draft has no floors. Add at least one entry to "floors".')]
    for floor in floors:
        own = _check_floor(floor, plan.get("rooms_at") == "inner", work)
        if known_entity is not None:
            own += _check_links(floor, known_entity, known_areas or frozenset())
        for finding in own:
            finding.floor_index = floor.index
        found += own
    found += _check_levels(floors)
    found += _check_entrance(floors, work)
    found += _check_roof(plan, floors)
    if "roof" not in plan:
        found.append(
            Finding("no_roof", 'The draft has no "roof". Add one when the photos show it, or {"type": "none"}.')
        )
    for entry in plan.get("unsure", ()):
        place = entry.get("at")
        found.append(
            Finding("unsure", f"You noted: {quoted(entry['text'], 300)}", entry.get("floor"), at=_scaled(place, plan))
        )
    unit = UNITS.get(plan.get("units", "m"), 1.0)
    for finding in found:
        finding.text = _in_units(finding.text, unit)
    order = {ERROR: 0, WARNING: 1, HINT: 2}
    return sorted(found, key=lambda f: order[f.level])


def _scaled(at: list[float] | None, plan: dict[str, Any]) -> Point | None:
    unit = UNITS.get(plan.get("units", "m"), 1.0)
    return None if at is None else (at[0] * unit, at[1] * unit)


# ---------------------------------------------------------------------------- one floor


def _check_floor(floor: Floor, inner: bool, work: Work) -> list[Finding]:
    if not floor.has_rooms:
        return [Finding("no_rooms", f'The floor {quoted(floor.name)} has no rooms. Add its "rooms".', floor.name)]
    found = _check_outlines(floor)
    found += _check_overlaps(floor, work)
    found += _check_sizes(floor)
    if not inner:
        found += _check_gaps(floor, work)
    found += _check_openings(floor, inner, work)
    found += _check_items(floor, work)
    return found


def _check_outlines(floor: Floor) -> list[Finding]:
    found = []
    for room in floor.rooms:
        if room.good:
            continue
        if room.crossing is not None:
            why = f"crosses itself at {_place(room.crossing)}. List the corners in order around the room."
        elif len(room.points) >= 3:
            why = "encloses no area. List the corners in order around the room."
        else:
            why = "has fewer than three different corners. List every corner of the room as [x, z]."
        place = room.crossing or (room.points[0] if room.points else None)
        found.append(
            Finding("room_bad_outline", f"The outline of {quoted(room.name)} {why}", floor.name, room.name, place)
        )
    return found


def _check_overlaps(floor: Floor, work: Work) -> list[Finding]:
    found = []
    rooms = floor.good_rooms
    for i, j in near_pairs([box_of(r.points) for r in rooms], work):
        one, other = rooms[i], rooms[j]
        shared = overlap_area(one.points, other.points, work)
        smaller = one if one.area <= other.area else other
        if shared > OVERLAP_AREA and shared > OVERLAP_SHARE * smaller.area:
            a, b = box_of(one.points), box_of(other.points)
            at = ((max(a[0], b[0]) + min(a[2], b[2])) / 2, (max(a[1], b[1]) + min(a[3], b[3])) / 2)
            found.append(
                Finding(
                    "rooms_overlap",
                    f"{quoted(one.name)} and {quoted(other.name)} overlap by {round(shared, 1):g} m² around "
                    f"{_place(at)}. Neighbours share an edge with the same corners; they never cover each other.",
                    floor.name,
                    smaller.name,
                    at,
                )
            )
    return found


def _check_sizes(floor: Floor) -> list[Finding]:
    found = []
    rooms = floor.good_rooms
    if rooms:
        x0, z0, x1, z1 = box_of(p for room in rooms for p in room.points)
        across = max(x1 - x0, z1 - z0)
        if across < FLOOR_SMALL or across > FLOOR_LARGE:
            found.append(
                Finding(
                    "size_odd",
                    f'The floor {quoted(floor.name)} is {_m(across)} across. Check "units" and the measurements.',
                    floor.name,
                )
            )
    for room in rooms:
        if room.area > ROOM_LARGE:
            found.append(
                Finding(
                    "size_odd",
                    f"{quoted(room.name)} has {round(room.area):g} m². Check its measurements.",
                    floor.name,
                    room.name,
                )
            )
    return found


def _check_gaps(floor: Floor, work: Work) -> list[Finding]:
    """Two rooms whose edges run side by side a little apart: with outlines along the middle of the walls they should
    be one line."""
    found = []
    rooms = floor.good_rooms
    for i, j in near_pairs([box_of(r.points) for r in rooms], work, GAP_MAX):
        one, other = rooms[i], rooms[j]
        work.add(len(one.points) * len(other.points))
        best: tuple[float, Point] | None = None
        for a, b in edges(one.points):
            length = distance(a, b)
            if length < GAP_ALONG:
                continue
            ux, uz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
            for c, d in edges(other.points):
                # the outlines turn the same way round, so facing edges run against each other
                side = distance(c, d)
                if side < GAP_ALONG or (ux * (d[0] - c[0]) + uz * (d[1] - c[1])) / side > -0.999:
                    continue
                # with a positive area the outside lies at (uz, -ux)
                gaps = [(p[0] - a[0]) * uz - (p[1] - a[1]) * ux for p in (c, d)]
                gap = sum(gaps) / 2
                if not GAP_MIN - _SLACK <= gap <= GAP_MAX + _SLACK:
                    continue
                along = sorted((p[0] - a[0]) * ux + (p[1] - a[1]) * uz for p in (c, d))
                start, end = max(0.0, along[0]), min(length, along[1])
                if end - start < GAP_ALONG or (best and best[0] <= gap):
                    continue
                mid = (start + end) / 2
                best = (gap, (a[0] + ux * mid + uz * gap / 2, a[1] + uz * mid - ux * gap / 2))
        if best:
            found.append(
                Finding(
                    "room_gap",
                    f"{quoted(one.name)} and {quoted(other.name)} lie {_m(best[0])} apart at {_place(best[1])}. "
                    "Outlines run along the middle of the walls, so neighbours share the same edge. If you measured "
                    'the inside of the rooms, set "rooms_at": "inner".',
                    floor.name,
                    one.name,
                    best[1],
                )
            )
    return found


def _sides(floor: Floor) -> list[_Side]:
    sides = [
        _Side(a, b, distance(a, b), room)
        for room in floor.rooms
        if len(room.points) >= 2
        for a, b in edges(room.points)
    ]
    return sides + [_Side(wall.a, wall.b, distance(wall.a, wall.b), None) for wall in floor.walls]


def wall_at(floor: Floor, at: Point) -> tuple[Point, Point] | None:
    """The wall an opening at this place is in (for the drawing)."""
    near = [(to_segment(at, s.a, s.b)[0], -s.length, s.a, s.b) for s in _sides(floor)]
    best = min(near, default=None)
    return (best[2], best[3]) if best and best[0] <= WALL_REACH + _SLACK else None


def _what(opening: Opening) -> str:
    return {
        "door": "door",
        "garage": "garage door",
        "patio": "patio door",
        "opening": "open passage",
        "window": "window",
        "roof": "roof window",
    }[opening.kind]


def _list_of(opening: Opening) -> str:
    return f"{'windows' if opening.kind in ('window', 'roof') else 'doors'}[{opening.index}]"


def _check_openings(floor: Floor, inner: bool, work: Work) -> list[Finding]:
    found = []
    sides = _sides(floor)
    with_door: set[int] = set()
    with_window: set[int] = set()
    placed: list[tuple[Opening, _Side, float]] = []
    work.add(len(sides) * len(floor.openings))
    for opening in floor.openings:
        near = sorted(
            (
                (far, i)
                for i, s in enumerate(sides)
                if (far := to_segment(opening.at, s.a, s.b)[0]) <= WALL_REACH + _SLACK
            )
        )
        if not near:
            found.append(
                Finding(
                    "opening_off_wall",
                    f'The {_what(opening)} {_list_of(opening)} at {_place(opening.at)} lies on no wall. "at" is the '
                    "middle of the opening on a room's edge: move it onto the edge it belongs to."
                    + (' A window in the roof slope has "kind": "roof".' if opening.kind == "window" else ""),
                    floor.name,
                    at=opening.at,
                )
            )
            continue
        nearest = near[0][0]
        # where two rooms share a wall, the longer edge is the wall
        wall = max((sides[i] for far, i in near if far <= nearest + 0.01), key=lambda s: s.length)
        placed.append((opening, wall, to_segment(opening.at, wall.a, wall.b)[1]))
        if opening.width > wall.length + 0.01:
            found.append(
                Finding(
                    "opening_too_wide",
                    f"The {_what(opening)} {_list_of(opening)} at {_place(opening.at)} is {_m(opening.width)} wide, "
                    f"its wall only {_m(wall.length)}. Correct the width or the place.",
                    floor.name,
                    wall.room.name if wall.room else None,
                    opening.at,
                )
            )
        # both rooms of the wall have it: measured inside, the second one lies a wall's thickness away
        reach = min(WALL_REACH, nearest + (WALL_REACH if inner else 0.05)) + _SLACK
        rooms = {id(room) for far, i in near if far <= reach and (room := sides[i].room) is not None}
        (with_door if opening.walks_through else with_window).update(rooms)
    for room in floor.good_rooms:
        if any(inside(window.at, room.points) for window in floor.roof_windows):
            with_window.add(id(room))
    found += _check_same_place(floor, placed, work)
    found += _check_doorways(floor, placed, work)
    for room in floor.good_rooms:
        if id(room) not in with_door and room.area >= SMALL_ROOM:
            found.append(
                Finding(
                    "room_no_door",
                    f"{quoted(room.name)} has no door. Add it on one of the room's edges; an open passage is a door "
                    'of kind "opening" as wide as the passage.',
                    floor.name,
                    room.name,
                )
            )
        if id(room) not in with_window and not _NO_WINDOW_NEEDED.search(room.name):
            found.append(
                Finding(
                    "room_no_window",
                    f"{quoted(room.name)} has no window. Look for one on the plan and the photos.",
                    floor.name,
                    room.name,
                )
            )
    return found


def _check_same_place(floor: Floor, placed: list[tuple[Opening, _Side, float]], work: Work) -> list[Finding]:
    """Two openings that cover each other in one wall (one above the other is fine: a transom light)."""
    found = []
    spans = []
    for opening, wall, along in placed:
        length = wall.length or 1.0
        ux, uz = (wall.b[0] - wall.a[0]) / length, (wall.b[1] - wall.a[1]) / length
        middle = (wall.a[0] + ux * along, wall.a[1] + uz * along)
        half = opening.width / 2
        ends = [(middle[0] + s * ux * half, middle[1] + s * uz * half) for s in (-1, 1)]
        spans.append((opening, middle, (ux, uz), box_of(ends)))
    for i, j in near_pairs([span[3] for span in spans], work, GAP_MAX):
        (one, p, u, _), (other, q, v, _) = spans[i], spans[j]
        if abs(u[0] * v[0] + u[1] * v[1]) < 0.98:
            continue
        dx, dz = q[0] - p[0], q[1] - p[1]
        if abs(dx * u[1] - dz * u[0]) > GAP_MAX or abs(dx * u[0] + dz * u[1]) >= (one.width + other.width) / 2 - 0.02:
            continue
        if min(one.top, other.top) - max(one.bottom, other.bottom) <= 0.05:
            continue
        found.append(
            Finding(
                "openings_overlap",
                f"The {_what(one)} {_list_of(one)} and the {_what(other)} {_list_of(other)} cover each other at "
                f"{_place(p)}. List an opening between two rooms once, or move one of them.",
                floor.name,
                at=p,
            )
        )
    return found


# ---------------------------------------------------------------------------- furniture


def _stands_outside(item: Item) -> bool:
    entry = item.found.entry
    if entry is None:
        return False
    return entry.kind in _OUTSIDE_KINDS or entry.type in _OUTSIDE_TYPES or bool(OUTDOOR_ROOMS & set(entry.rooms))


def _takes_room(item: Item) -> bool:
    """Whether an item stands on the floor with its full size, so nothing else can be there."""
    entry = item.found.entry
    if entry is None:
        return item.height > 0.1
    if entry.mount != "floor" or entry.kind in _LIGHT_KINDS or entry.type == "rug":
        return False
    return not _FLAT & {*entry.label, *entry.own}


def _blocks(item: Item) -> bool:
    """Whether an item stands on the floor in the way: no rug, lamp, curtain, stairs or what hangs on a wall."""
    entry = item.found.entry
    if entry is None:
        return True
    if entry.mount != "floor" or entry.kind in ("lamp", "stairs") or entry.type in ("rug", "stairwell"):
        return False
    return not (_FLAT | _HANGING) & {*entry.label, *entry.own}


def _past(corners: list[Point], room: Room) -> tuple[float, dict[str, float]]:
    """How far the corners of an item reach past a room's outline: the farthest, and the farthest to each side."""
    sides = dict.fromkeys(_SIDE_NAMES, 0.0)
    far = 0.0
    for p in corners:
        if inside(p, room.points):
            continue
        gap, foot = min((_foot(p, a, b) for a, b in edges(room.points)), key=lambda hit: hit[0])
        dx, dz = p[0] - foot[0], p[1] - foot[1]
        far = max(far, gap)
        sides["right"], sides["left"] = max(sides["right"], dx), max(sides["left"], -dx)
        sides["lower"], sides["upper"] = max(sides["lower"], dz), max(sides["upper"], -dz)
    return far, sides


def _foot(p: Point, a: Point, b: Point) -> tuple[float, Point]:
    gap, along, length = to_segment(p, a, b)
    t = min(max(along, 0.0), length) / length if length else 0.0
    return gap, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def _through_wall(floor: Floor, item: Item, label: str, rooms: list[Room]) -> list[Finding]:
    room = next((room for room in rooms if inside(item.at, room.points)), None)
    if room is None:
        return []
    far, sides = _past(item.corners, room)
    if far <= THROUGH_WALL + _SLACK:
        return []
    side = max(
        (name for name in _SIDE_NAMES if sides[name] > THROUGH_WALL + _SLACK), key=sides.__getitem__, default="right"
    )
    both = (sides["right"] > THROUGH_WALL and sides["left"] > THROUGH_WALL) or (
        sides["lower"] > THROUGH_WALL and sides["upper"] > THROUGH_WALL
    )
    to = (item.at[0] - sides["right"] + sides["left"], item.at[1] - sides["lower"] + sides["upper"])
    advice = (
        "It is larger than the room: check its size and rotation."
        if both
        else f"Move its middle to {_place(to)}, or check its size and rotation."
    )
    return [
        Finding(
            "item_through_wall",
            f"{label} at {_place(item.at)} reaches {_m(sides[side])} through the {side} wall of {quoted(room.name)}. "
            + advice,
            floor.name,
            room.name,
            item.at,
        )
    ]


def _clip(points: list[Point], base: Point, normal: Point, limit: float) -> list[Point]:
    """The part of a convex outline where (p - base) . normal <= limit."""
    out: list[Point] = []

    def value(p: Point) -> float:
        return (p[0] - base[0]) * normal[0] + (p[1] - base[1]) * normal[1] - limit

    for p, q in edges(points):
        vp, vq = value(p), value(q)
        if vp <= 0:
            out.append(p)
        if vp * vq < 0:
            share = vp / (vp - vq)
            out.append((p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share))
    return out


def _in_front(item: Item, door: Opening, wall: _Side, along: float, side: int) -> tuple[float, float] | None:
    """What of an item stands in front of a door on one side of its wall: its share of the door's width and how far it
    is from the wall line."""
    length = wall.length or 1.0
    ux, uz = (wall.b[0] - wall.a[0]) / length, (wall.b[1] - wall.a[1]) / length
    normal = (-uz * side, ux * side)
    base = (wall.a[0] + ux * along, wall.a[1] + uz * along)
    part = _clip(item.corners, base, (-normal[0], -normal[1]), 0)
    part = _clip(part, base, normal, DOOR_CLEAR)
    part = _clip(part, base, (ux, uz), door.width / 2)
    part = _clip(part, base, (-ux, -uz), door.width / 2)
    if len(part) < 3 or abs(area(part)) < 1e-6:
        return None
    spread = [(p[0] - base[0]) * ux + (p[1] - base[1]) * uz for p in part]
    clear = min((p[0] - base[0]) * normal[0] + (p[1] - base[1]) * normal[1] for p in part)
    return (max(spread) - min(spread)) / door.width, max(0.0, clear)


def _check_doorways(floor: Floor, placed: list[tuple[Opening, _Side, float]], work: Work) -> list[Finding]:
    """Something tall on the floor in front of a door, on a side of it that is a room."""
    found = []
    rooms = floor.good_rooms
    low = [
        item
        for item in floor.items
        if item.bottom < DOOR_FLOOR and item.height > DOOR_TALL and _blocks(item) and len(item.corners) == 4
    ]
    work.add(len(placed) * (len(low) + sum(len(room.points) for room in rooms)))
    for door, wall, along in placed:
        if not door.walks_through or (door.kind == "opening" and door.width > WIDE_OPENING):
            continue
        length = wall.length or 1.0
        ux, uz = (wall.b[0] - wall.a[0]) / length, (wall.b[1] - wall.a[1]) / length
        reach = DOOR_CLEAR + door.width
        near = (door.at[0] - reach, door.at[1] - reach, door.at[0] + reach, door.at[1] + reach)
        for side in (1, -1):
            probe = (door.at[0] - uz * side * DOOR_PROBE, door.at[1] + ux * side * DOOR_PROBE)
            if not any(inside(probe, room.points) for room in rooms):
                continue
            for item in low:
                box = box_of(item.corners)
                if box[0] > near[2] or box[2] < near[0] or box[1] > near[3] or box[3] < near[1]:
                    continue
                hit = _in_front(item, door, wall, along, side)
                if hit is None or hit[0] <= DOOR_SHARE + _SLACK:
                    continue
                found.append(
                    Finding(
                        "door_blocked",
                        f"furniture[{item.index}] {quoted(item.name)} stands {_m(hit[1])} in front of the "
                        f"{_what(door)} {_list_of(door)} at {_place(door.at)} and covers {round(min(1, hit[0]) * 100)} "
                        f"% of its width. Move it at least {_m(DOOR_CLEAR)} away from the door, or move the door.",
                        floor.name,
                        at=door.at,
                    )
                )
    return found


def _fitted(one: Item, other: Item) -> bool:
    a, b = one.found.entry, other.found.entry
    if a is None or b is None or a.type == b.type:
        return False
    return any(
        (a.kind in inner and b.kind in outer) or (b.kind in inner and a.kind in outer) for inner, outer in _FITTED
    )


def _check_items(floor: Floor, work: Work) -> list[Finding]:
    found = []
    rooms = floor.good_rooms
    areas = [area.points for area in floor.outdoor if len(area.points) >= 3]
    corners = sum(len(room.points) for room in rooms) + sum(len(points) for points in areas)
    work.add(corners * len(floor.items) * 5)
    for item in floor.items:
        label = f"furniture[{item.index}] {quoted(item.name)}"
        if item.found.item_missing:
            found.append(
                Finding(
                    "item_unknown",
                    f"The library has no {quoted(item.raw['item'], 110)} ({label}). Use a type from search_items.",
                    floor.name,
                    at=item.at,
                )
            )
        elif item.found.entry is None:
            found.append(
                Finding(
                    "item_unknown",
                    f"Nothing in the library fits {label}: it would become a plain cabinet. Find it with search_items.",
                    floor.name,
                    at=item.at,
                )
            )
        if (
            rooms
            and not _stands_outside(item)
            and not any(inside(item.at, room.points, 0.01) for room in rooms)
            and not any(inside(item.at, points, 0.01) for points in areas)
        ):
            found.append(
                Finding(
                    "item_outside",
                    f"The middle of {label} at {_place(item.at)} lies in no room. Move it into its room, or add the "
                    'terrace or garden it stands on to "outdoor".',
                    floor.name,
                    at=item.at,
                )
            )
        if item.bottom <= LIFTED and _blocks(item):
            found += _through_wall(floor, item, label, rooms)
    solid = [item for item in floor.items if _takes_room(item)]
    for i, j in near_pairs([box_of(item.corners) for item in solid], work):
        one, other = solid[i], solid[j]
        if min(one.bottom + one.height, other.bottom + other.height) - max(one.bottom, other.bottom) <= 0.02:
            continue
        if _fitted(one, other):
            continue
        shared = overlap_area(one.corners, other.corners, work)
        if shared > ITEMS_SHARE * min(one.width * one.depth, other.width * other.depth):
            at = ((one.at[0] + other.at[0]) / 2, (one.at[1] + other.at[1]) / 2)
            found.append(
                Finding(
                    "items_overlap",
                    f"furniture[{one.index}] {quoted(one.name)} and furniture[{other.index}] {quoted(other.name)} "
                    f"stand in each other at {_place(at)}. Move or turn one, or correct its size.",
                    floor.name,
                    at=at,
                )
            )
    return found


def _check_links(floor: Floor, known: Callable[[str], bool], areas: AbstractSet[str]) -> list[Finding]:
    found = []
    advice = "Use one that list_devices returns, or leave it out."

    def add(what: str, value: str, room: str | None, at: Point | None) -> None:
        found.append(
            Finding("entity_unknown", f"{what} {quoted(value, 200)} does not exist. {advice}", floor.name, room, at)
        )

    for room in floor.rooms:
        if (named := room.raw.get("area")) and named.lower() not in areas:
            add(f"rooms[{room.index}]: the area", named, room.name, None)
    for opening in (*floor.openings, *floor.roof_windows):
        for key in ("contact", "lock", "cover"):
            if (entity := opening.raw.get(key)) and not known(entity):
                add(f"{_list_of(opening)}: the {key}", entity, None, opening.at)
    for item in floor.items:
        if (entity := item.raw.get("entity")) and not known(entity):
            add(f"furniture[{item.index}]: the entity", entity, None, item.at)
    return found


# ---------------------------------------------------------------------------- the whole house


def _check_levels(floors: list[Floor]) -> list[Finding]:
    found = []
    rising = sorted(floors, key=lambda floor: floor.elevation)
    for below, above in pairwise(rising):
        if above.elevation < below.elevation + below.height - LEVEL_SLACK - _SLACK:
            found.append(
                Finding(
                    "floor_levels",
                    f"{quoted(above.name)} starts at {_m(above.elevation)}, inside {quoted(below.name)}, which goes up "
                    f'to {_m(below.elevation + below.height)}. Correct "elevation" or "height".',
                    above.name,
                    floor_index=above.index,
                )
            )
    return found


def _check_roof(plan: dict[str, Any], floors: list[Floor]) -> list[Finding]:
    """Roof windows without a sloping roof over them, and a storey called attic that is no attic in the draft."""
    roof = plan.get("roof") or {}
    unit = UNITS.get(plan.get("units", "m"), 1.0)
    high = sorted((f for f in floors if f.good_rooms), key=lambda f: (f.elevation, f.index), reverse=True)
    top = high[0] if high else None
    knee = top.knee_wall if top else None
    # what the sloping roof covers: its sections, or the top floor (over an attic also the floor below it)
    covered: list[tuple[float, float, float, float]] = []
    eaves = []
    if sections := roof.get("sections"):
        for section in sections:
            if section["shape"] not in ("flat", "parapet"):
                covered.append(box_of((p[0] * unit, p[1] * unit) for p in (section["from"], section["to"])))
                eaves.append(section.get("eave"))
    elif roof.get("type") in ("gable", "hip") and top:
        below = high[: 1 if knee is None else 2]
        covered.append(box_of(p for floor in below for room in floor.good_rooms for p in room.points))
        eaves.append(roof.get("eave"))
    reach = WALL_REACH + _SLACK
    found = [
        Finding(
            "roof_window_off_roof",
            f"The roof window {_list_of(window)} at {_place(window.at)} is not under a sloping roof. Give the attic "
            '"knee_wall" and the roof a "pitch", or correct "at".',
            floor.name,
            at=window.at,
            floor_index=floor.index,
        )
        for floor in floors
        for window in floor.roof_windows
        if not any(
            b[0] - reach <= window.at[0] <= b[2] + reach and b[1] - reach <= window.at[1] <= b[3] + reach
            for b in covered
        )
    ]
    if top is None or knee is not None or not covered:
        return found
    low = any(eave is not None and eave * unit < top.elevation + top.height - 0.05 for eave in eaves)
    if not low and (_ATTIC.search(top.name) or any(_ATTIC.search(room.name) for room in top.good_rooms)):
        found.append(
            Finding(
                "attic_in_roof",
                f"{quoted(top.name)} has full-height walls and the roof on top. If its ceiling slopes, add "
                '"knee_wall": the height of its low side walls.',
                top.name,
                floor_index=top.index,
            )
        )
    return found


def _outside_of(door: Opening, wall: _Side | Wall, rooms: list[Room]) -> bool:
    """Whether one side of a door's wall lies in no room."""
    length = distance(wall.a, wall.b) or 1.0
    nx, nz = (wall.b[1] - wall.a[1]) / length * 0.4, (wall.a[0] - wall.b[0]) / length * 0.4
    beside = [(door.at[0] + s * nx, door.at[1] + s * nz) for s in (1, -1)]
    return not all(any(inside(p, room.points) for room in rooms) for p in beside)


def _check_entrance(floors: list[Floor], work: Work) -> list[Finding]:
    ground = (
        floors[0] if len(floors) == 1 else next((f for f in floors if math.isclose(f.elevation, 0, abs_tol=0.01)), None)
    )
    if ground is None or not ground.good_rooms:
        return []
    rooms = ground.good_rooms
    sides = [side for side in _sides(ground) if side.room is not None]
    work.add(len(sides) * len(ground.openings) * 2)
    for door in ground.openings:
        if not door.walks_through:
            continue
        far, _, wall = min(
            ((to_segment(door.at, s.a, s.b)[0], i, s) for i, s in enumerate(sides)), key=lambda hit: hit[:2]
        )
        if far <= WALL_REACH + _SLACK and _outside_of(door, wall, rooms):
            return []
    return [
        Finding(
            "no_entrance",
            f"{quoted(ground.name)} has no door to the outside. Add the front door on an outer wall.",
            ground.name,
            floor_index=ground.index,
        )
    ]


def codes(findings: list[Finding]) -> list[str]:
    """The codes, sorted, with repeats: what the shared fixtures compare."""
    return sorted(finding.code for finding in findings)
