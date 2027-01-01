"""One floor of a draft as a picture (#696), drawn to be compared with a floor plan: the same view from above, a grid
in whole metres with the draft's own numbers on both axes, and every room, door, window and item where the draft puts
it. Pillow comes with Home Assistant (its own requirement); it is imported when the first picture is asked for."""

from __future__ import annotations

from collections.abc import Sequence
import io
import math
from typing import TYPE_CHECKING, Any

from .checks import ERROR, Finding, wall_at
from .clean import DraftError
from .geometry import Box, Point, Work, box_of, distance, inside, middle, turned_rect
from .layout import Floor, Item, Opening, Room

if TYPE_CHECKING:
    from PIL.ImageDraw import ImageDraw as Pen

# pixels
PLAN_SIDE = 1400
PLAN_MIN = 520
LEGEND_WIDTH = 400
MARGIN = 58
LINE = 21
MAX_GRID_LINES = 80
# metres: an item no higher lies flat, and others stand on it
FLAT = 0.05
# metres: how far from a door its rooms are looked for
SWING_PROBE = 0.25
# a label is moved off the furniture only while that is cheap to work out
# the steps all room names of one floor may take to find a free place; past them a name goes in its room's middle
MAX_LABEL_WORK = 400_000

INK = (24, 28, 36)
PAPER = (255, 255, 255)
GRID = (222, 226, 232)
GRID_FIVE = (188, 195, 206)
MUTED = (92, 100, 114)
DOOR = (196, 92, 0)
WINDOW = (0, 120, 220)
ITEM_LINE = (96, 84, 130)
ITEM_FILL = (232, 226, 245)
FRONT = (96, 60, 180)
TROUBLE = (214, 24, 44)
ROOM_FILLS = (
    (253, 243, 214),
    (222, 241, 226),
    (222, 235, 250),
    (250, 227, 222),
    (238, 238, 214),
    (216, 240, 242),
    (246, 226, 240),
)
OUTDOOR_FILLS = {
    "lawn": (205, 230, 190),
    "wild": (205, 230, 190),
    "bed": (222, 208, 186),
    "hedge": (170, 208, 160),
    "pool": (176, 218, 240),
}
OUTDOOR_FILL = (226, 226, 226)


# a line of the legend: its text, colour and size
Row = tuple[str, tuple[int, int, int], int]


class _Sheet:
    """The picture being drawn: plan metres to pixels, and text."""

    def __init__(self, box: Box, legend_lines: int) -> None:
        try:
            from PIL import Image, ImageDraw, ImageFont
        except ImportError as err:
            raise DraftError(
                "This Home Assistant has no Pillow, so it cannot draw. Use check_draft and get_draft instead."
            ) from err
        self.x0, self.z0, x1, z1 = box
        width, depth = max(x1 - self.x0, 0.5), max(z1 - self.z0, 0.5)
        self.scale = min(PLAN_SIDE / width, (PLAN_SIDE - 200) / depth, 160.0)
        self.width = max(PLAN_MIN, math.ceil(width * self.scale))
        self.depth = max(PLAN_MIN, math.ceil(depth * self.scale))
        self.legend_x = MARGIN + self.width + 24
        size = (self.legend_x + LEGEND_WIDTH, max(2 * MARGIN + self.depth, MARGIN + LINE * (legend_lines + 2)))
        self.image = Image.new("RGB", size, PAPER)
        self.draw: Pen = ImageDraw.Draw(self.image)
        self._fonts: dict[int, Any] = {}
        self._font = ImageFont

    def at(self, p: Point) -> Point:
        return MARGIN + (p[0] - self.x0) * self.scale, MARGIN + (p[1] - self.z0) * self.scale

    def font(self, size: int) -> Any:
        if size not in self._fonts:
            try:
                self._fonts[size] = self._font.load_default(size)
            except (ImportError, TypeError):
                # a Pillow without FreeType has one small font
                self._fonts[size] = self._font.load_default()
        return self._fonts[size]

    def text_size(self, text: str, size: int) -> tuple[float, float]:
        left, top, right, bottom = self.draw.textbbox((0, 0), text, font=self.font(size))
        return right - left, bottom - top

    def text(self, at: Point, text: str, size: int, colour: tuple[int, int, int] = INK, anchor: str = "mm") -> None:
        self.draw.text(at, text, font=self.font(size), fill=colour, anchor=anchor, stroke_width=3, stroke_fill=PAPER)

    def polygon(self, points: Sequence[Point], fill: Any, outline: Any = None, width: int = 1) -> None:
        self.draw.polygon([self.at(p) for p in points], fill=fill, outline=outline, width=width)

    def line(self, points: Sequence[Point], colour: Any, width: int) -> None:
        self.draw.line([self.at(p) for p in points], fill=colour, width=width)

    def fitted(self, text: str, size: int, width: float) -> str:
        """The text, cut where it is wider than `width`."""
        while len(text) > 3 and self.text_size(text, size)[0] > width:
            text = f"{text[: max(1, int(len(text) * 0.9) - 1)].rstrip('…')}…"
        return text


def _extent(floor: Floor) -> Box:
    points: list[Point] = [p for room in floor.rooms for p in room.points]
    points += [p for wall in floor.walls for p in (wall.a, wall.b)]
    points += [opening.at for opening in (*floor.openings, *floor.roof_windows)]
    points += [p for item in floor.items for p in item.corners]
    points += [p for area in floor.outdoor for p in area.points]
    if not points:
        return 0.0, 0.0, 5.0, 5.0
    x0, z0, x1, z1 = box_of(points)
    return x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5


def grid_step(box: Box) -> int:
    """Whole metres between two grid lines: 1, or more for a very large floor."""
    across = max(box[2] - box[0], box[3] - box[1])
    step = 1
    while across / step > MAX_GRID_LINES:
        step *= 5 if str(step)[0] == "1" else 2
    return step


def _number(value: float) -> str:
    return f"{round(value, 2):g}"


def _grid(sheet: _Sheet, box: Box, step: int, unit: float) -> None:
    right, bottom = MARGIN + sheet.width, MARGIN + sheet.depth
    # a number at every line where there is room for it
    every = max(1, math.ceil((44 if unit == 1 else 60) / (step * sheet.scale)))
    for axis in (0, 1):
        low, high = box[axis], box[axis + 2]
        for i in range(math.ceil(low / step), math.floor(high / step) + 1):
            value = i * step
            colour = GRID_FIVE if i % 5 == 0 else GRID
            label = _number(value / unit)
            if axis == 0:
                x = sheet.at((value, 0))[0]
                sheet.draw.line([(x, MARGIN), (x, bottom)], fill=colour)
                if i % every == 0:
                    sheet.text((x, MARGIN - 14), label, 17, MUTED)
                    sheet.text((x, bottom + 14), label, 17, MUTED)
            else:
                y = sheet.at((0, value))[1]
                sheet.draw.line([(MARGIN, y), (right, y)], fill=colour)
                if i % every == 0:
                    sheet.text((MARGIN - 8, y), label, 17, MUTED, "rm")


def _opening(sheet: _Sheet, floor: Floor, opening: Opening) -> Point:
    """Draw a door or window; where its number goes."""
    wall = wall_at(floor, opening.at)
    window = opening.kind == "window"
    colour = WINDOW if window else DOOR
    x, y = sheet.at(opening.at)
    if wall is None:
        # on no wall: a cross where it was put
        for dx in (-9, 9):
            sheet.draw.line([(x - dx, y - 9), (x + dx, y + 9)], fill=TROUBLE, width=4)
        y -= 34
    else:
        a, b = wall
        length = distance(a, b) or 1.0
        ux, uz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
        half = opening.width / 2
        start = (opening.at[0] - ux * half, opening.at[1] - uz * half)
        end = (opening.at[0] + ux * half, opening.at[1] + uz * half)
        sheet.line((start, end), PAPER, 11)
        if window or opening.kind == "patio":
            # glass: two thin lines
            sheet.line((start, end), colour, 7)
            sheet.line((start, end), PAPER, 2)
        elif opening.kind == "opening":
            _dashed(sheet, start, end, colour)
        else:
            sheet.line((start, end), colour, 5)
        if not window:
            for p in (start, end):
                px, py = sheet.at(p)
                sheet.draw.ellipse((px - 5, py - 5, px + 5, py + 5), fill=colour)
            _swing(sheet, floor, opening, start, end, (ux, uz))
        # the number beside the wall
        x, y = x + uz * 16, y - ux * 16
    return x, y


def _roof_window(sheet: _Sheet, window: Opening) -> None:
    """A window in the slope of the roof: a dashed square as wide as it is (its slope, and so its length seen from
    above, is the roof's)."""
    (x, z), half = window.at, window.width / 2
    corners = [(x - half, z - half), (x + half, z - half), (x + half, z + half), (x - half, z + half)]
    for a, b in zip(corners, [*corners[1:], corners[0]], strict=True):
        _dashed(sheet, a, b, WINDOW)


def _dashed(sheet: _Sheet, start: Point, end: Point, colour: tuple[int, int, int]) -> None:
    (x0, y0), (x1, y1) = sheet.at(start), sheet.at(end)
    steps = max(1, round(math.hypot(x1 - x0, y1 - y0) / 10))
    for i in range(0, steps, 2):
        a, b = i / steps, min(1.0, (i + 1) / steps)
        sheet.draw.line(
            [(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=colour, width=4
        )


def _swing(sheet: _Sheet, floor: Floor, opening: Opening, start: Point, end: Point, along: Point) -> None:
    """The leaf and its swing as a quarter circle, where the draft says which room it opens into (and, for one leaf,
    where its hinges are)."""
    # leaves that slide or fold have no arc; those of a stable door swing
    if opening.kind not in ("door", "patio") or not opening.opens_into or opening.raw.get("style") == "sliding":
        return
    if opening.raw.get("action") not in (None, "stable"):
        return
    named = opening.opens_into.casefold()
    rooms = [room for room in floor.good_rooms if room.name.casefold() == named]
    ux, uz = along
    side = next(
        (
            s
            for s in (1, -1)
            for room in rooms
            if inside((opening.at[0] - uz * s * SWING_PROBE, opening.at[1] + ux * s * SWING_PROBE), room.points)
        ),
        None,
    )
    if side is None:
        return
    normal = (-uz * side, ux * side)
    if opening.leaves == 2:
        mid = ((start[0] + end[0]) / 2, (start[1] + end[1]) / 2)
        leaves = [(start, mid), (end, mid)]
    elif opening.hinge is not None:
        leaves = [(start, end) if distance(opening.hinge, start) <= distance(opening.hinge, end) else (end, start)]
    else:
        return
    for hinge, free in leaves:
        reach = distance(hinge, free)
        open_end = (hinge[0] + normal[0] * reach, hinge[1] + normal[1] * reach)
        sheet.line((hinge, open_end), DOOR, 3)
        hx, hy = sheet.at(hinge)
        r = reach * sheet.scale
        a1 = math.degrees(math.atan2(free[1] - hinge[1], free[0] - hinge[0]))
        a2 = math.degrees(math.atan2(normal[1], normal[0]))
        # the shorter way round from the closed leaf to the open one
        first, last = (a1, a2) if (a2 - a1) % 360 <= 180 else (a2, a1)
        sheet.draw.arc((hx - r, hy - r, hx + r, hy + r), first, last, fill=DOOR, width=2)


def _pillows(sheet: _Sheet, item: Item) -> None:
    """A bed's pillows at its head, the back side (-z at rotation 0)."""
    width, depth = item.width, item.depth
    deep = min(0.35, depth * 0.18)
    count = 2 if width > 1.1 else 1
    gap = 0.1
    each = (width - gap * (count + 1)) / count
    if each <= 0.05 or deep <= 0.03:
        return
    for i in range(count):
        x0 = -width / 2 + gap + i * (each + gap)
        centre = (x0 + each / 2, -depth / 2 + 0.06 + deep / 2)
        angle = math.radians(item.rotation)
        cos, sin = math.cos(angle), math.sin(angle)
        at = (item.at[0] + centre[0] * cos - centre[1] * sin, item.at[1] + centre[0] * sin + centre[1] * cos)
        sheet.polygon(turned_rect(at, each, deep, item.rotation), PAPER, ITEM_LINE, 2)


def _label_place(sheet: _Sheet, room: Room, size: tuple[float, float], taken: list[Box], labels: Work) -> Point:
    """Where a room's name is written: in its middle, or near it where no item is. Every place tried takes steps of
    `labels` (#698); when they run out, the middle."""
    assert room.box is not None
    centre = middle(room.points)
    x0, z0, x1, z1 = room.box
    inner = [(x0 + (x1 - x0) * i / 8, z0 + (z1 - z0) * j / 8) for i in range(1, 8) for j in range(1, 8)]
    places = [centre, *sorted(inner, key=lambda p: distance(p, centre))]
    half = size[0] / 2 / sheet.scale, size[1] / 2 / sheet.scale
    cost = 4 * len(room.points) + len(taken) + 1
    for p in places:
        if not labels.spare(cost):
            return centre
        box = (p[0] - half[0], p[1] - half[1], p[0] + half[0], p[1] + half[1])
        corners = ((box[0], box[1]), (box[2], box[1]), (box[2], box[3]), (box[0], box[3]))
        if all(inside(c, room.points) for c in corners) and not any(
            box[0] < t[2] and t[0] < box[2] and box[1] < t[3] and t[1] < box[3] for t in taken
        ):
            return p
    return centre


def _room_label(sheet: _Sheet, room: Room, taken: list[Box], unit: float, labels: Work) -> None:
    assert room.box is not None
    x0, z0, x1, z1 = room.box
    width = (x1 - x0) * sheet.scale - 12
    lines = [
        (room.name, 22, INK),
        (f"{_number((x1 - x0) / unit)} x {_number((z1 - z0) / unit)}", 17, MUTED),
        (f"{round(room.area, 1):g} m2", 17, MUTED),
    ]
    if (z1 - z0) * sheet.scale < 70 or width < 80:
        lines = lines[:1]
    lines = [(sheet.fitted(text, size, max(width, 30)), size, colour) for text, size, colour in lines]
    sizes = [sheet.text_size(text, size)[0] for text, size, _ in lines]
    total = 24 + 20 * (len(lines) - 1)
    x, y = sheet.at(_label_place(sheet, room, (max(sizes), total), taken, labels))
    y -= total / 2 - 12
    for text, size, colour in lines:
        sheet.text((x, y), text, size, colour)
        y += 21


def _legend(
    floor: Floor, findings: list[Finding], step: int, units: str
) -> list[tuple[str, tuple[int, int, int], int]]:
    rows: list[tuple[str, tuple[int, int, int], int]] = [
        (floor.name, INK, 22),
        (f"x to the right, z down, in {units}", MUTED, 16),
        (f"Grid: {step} m. Sizes: width x depth.", MUTED, 16),
        (f"Floor height {_number(floor.height)} m, elevation {_number(floor.elevation)} m", MUTED, 16),
        ("", INK, 16),
        (f"D = doors[n] ({sum(o.kind != 'window' for o in floor.openings)})", DOOR, 16),
        ("with its swing when opens_into is given", DOOR, 16),
        (f"W = windows[n] ({sum(o.kind == 'window' for o in floor.openings) + len(floor.roof_windows)})", WINDOW, 16),
        *([("dashed: in the slope of the roof", WINDOW, 16)] if floor.roof_windows else []),
        (f"Number = furniture[n] ({len(floor.items)}),", ITEM_LINE, 16),
        ("with a thick line along its front;", ITEM_LINE, 16),
        ("beds with pillows at the head", ITEM_LINE, 16),
    ]
    if findings:
        rows += [("", INK, 16), ("To correct (check_draft says more):", TROUBLE, 16)]
        counted: dict[str, int] = {}
        for finding in findings:
            counted[finding.code] = counted.get(finding.code, 0) + 1
        rows += [(f"{code} x {count}" if count > 1 else code, TROUBLE, 16) for code, count in counted.items()]
        rows.append(("Rings show where, red for an error.", TROUBLE, 16))
    if floor.items:
        rows.append(("", INK, 16))
        rows += [(f"{item.index}  {item.name}", INK, 16) for item in floor.items[:60]]
        if len(floor.items) > 60:
            rows.append((f"… {len(floor.items) - 60} more: see get_draft", MUTED, 16))
    return rows


def draw_floor(floor: Floor, findings: list[Finding], unit: float, units: str, work: Work) -> bytes:
    """The picture of one floor as a PNG (in the executor). `findings`: those of this floor, hints left out."""
    box = _extent(floor)
    step = grid_step(box)
    legend = _legend(floor, findings, step, units)
    work.add((len(floor.openings) + 1) * sum(len(room.points) for room in floor.rooms) + 100 * len(floor.items))
    sheet = _Sheet(box, len(legend))
    for area in floor.outdoor:
        if len(area.points) >= 3:
            sheet.polygon(area.points, OUTDOOR_FILLS.get(area.type, OUTDOOR_FILL), MUTED)
        elif len(area.points) == 2:
            sheet.line(area.points, MUTED, 4)
    for i, room in enumerate(floor.rooms):
        if room.good:
            sheet.polygon(room.points, ROOM_FILLS[i % len(ROOM_FILLS)])
    _grid(sheet, box, step, unit)
    # what lies flat and what is large first, so nothing hides what stands on it
    for item in sorted(floor.items, key=lambda i: (i.height > FLAT, -i.width * i.depth)):
        sheet.polygon(item.corners, ITEM_FILL, ITEM_LINE, 2)
        # the front: the side from the front right to the front left corner
        sheet.line(item.corners[2:], FRONT, 6)
        if item.found.entry is not None and item.found.entry.kind == "bed":
            _pillows(sheet, item)
    for room in floor.rooms:
        if len(room.points) >= 2:
            sheet.line([*room.points, room.points[0]], INK if room.good else TROUBLE, 6)
            for p in room.points:
                x, y = sheet.at(p)
                sheet.draw.ellipse((x - 3, y - 3, x + 3, y + 3), fill=INK)
    for wall in floor.walls:
        sheet.line((wall.a, wall.b), INK, max(4, min(10, round(wall.thickness * sheet.scale))))
    for light in floor.roof_windows:
        _roof_window(sheet, light)
    numbers = [(opening, _opening(sheet, floor, opening)) for opening in floor.openings]
    for area in floor.outdoor:
        if len(area.points) >= 3:
            sheet.text(sheet.at(middle(area.points)), area.name or area.type, 17, MUTED)
    taken = [box_of(item.corners) for item in floor.items]
    # the names' search for a free place counts against the same budget as the rest, and never ends the drawing
    labels = Work(max(0, min(MAX_LABEL_WORK, work.left)))
    for room in floor.good_rooms:
        _room_label(sheet, room, taken, unit, labels)
    work.add(max(0, min(MAX_LABEL_WORK, work.left)) - labels.left)
    for opening, place in numbers:
        window = opening.kind == "window"
        sheet.text(place, f"{'W' if window else 'D'}{opening.index}", 16, WINDOW if window else DOOR)
    for light in floor.roof_windows:
        sheet.text(sheet.at(light.at), f"W{light.index}", 16, WINDOW)
    for item in floor.items:
        x, y = sheet.at(item.at)
        if item.height <= FLAT:
            # in its corner: something may stand on its middle
            a, b = sheet.at(item.corners[0]), sheet.at(item.corners[2])
            x, y = a[0] + (b[0] - a[0]) * 0.12, a[1] + (b[1] - a[1]) * 0.12
        sheet.text((x, y), str(item.index), 17, FRONT)
    for finding in findings:
        if finding.at is not None:
            x, y = sheet.at(finding.at)
            for r in (20, 21, 22):
                sheet.draw.ellipse((x - r, y - r, x + r, y + r), outline=TROUBLE if finding.level == ERROR else DOOR)
    y = MARGIN
    for text, colour, size in legend:
        if text:
            sheet.draw.text(
                (sheet.legend_x, y), sheet.fitted(text, size, LEGEND_WIDTH - 16), font=sheet.font(size), fill=colour
            )
        y += LINE + (6 if size > 16 else 0)
    out = io.BytesIO()
    sheet.image.save(out, "PNG", optimize=True)
    return out.getvalue()
