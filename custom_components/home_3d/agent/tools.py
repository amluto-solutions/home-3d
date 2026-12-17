"""What an AI agent can do in Home 3D (#696, #697): the tools, their arguments and their answers.

Every tool works for one signed-in editor and one home. No tool here saves a plan, calls a service or tells a state.
"""

from __future__ import annotations

import asyncio
import base64
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from functools import partial
import json
from typing import Any, NamedTuple

from homeassistant.auth.models import User
from homeassistant.core import HomeAssistant
import voluptuous as vol

from ..storage import FloorplanData, Home
from .checks import ERROR, HINT, WARNING, Finding, check_plan
from .clean import FLOOR_LISTS, DraftError, Notes, clean_plan, drop_links, quoted
from .devices import DOMAINS, Devices
from .drafts import Draft, Drafts, RevisionGone
from .drawing import draw_floor
from .edit import MAX_OPERATIONS, PARTS, edit_plan, find_floor
from .export import Exporter
from .geometry import Work
from .guide import guide_text
from .layout import UNITS, Floor, Item, measure
from .library import Entry, Library, LibraryCache, same_thing
from .schemas import DRAFT_SCHEMA, OPERATIONS_SCHEMA

# how much one answer holds
MAX_FINDINGS = 150
# an item found by words and made this many times larger or smaller than its own size on a side is shown to the agent
STRETCHED = 1.4
MAX_RESOLVED = 100
MAX_ANSWER = 600_000
SEARCH_LIMIT, SEARCH_MAX = 12, 50
# search_items with a list: how many searches one call takes, and the results for each when no limit is given
SEARCHES_MAX, SEARCHES_LIMIT = 20, 5
DEVICES_LIMIT, DEVICES_MAX = 100, 300
# how many drawings, checks and other slow jobs run at once, for every agent together
MAX_JOBS = 2

Content = list[dict[str, Any]]
# the keys of an opening or an item that name an entity
_LINKS = ("contact", "lock", "cover", "entity")


class ToolError(Exception):
    """A call that cannot be done; the text tells the agent how to correct it."""


@dataclass(slots=True)
class AgentTools:
    """What the tools share and keep between calls."""

    drafts: Drafts
    library: LibraryCache
    jobs: asyncio.Semaphore


@dataclass(slots=True)
class Call:
    """One call: who, on which home, with what."""

    hass: HomeAssistant
    user: User
    data: FloorplanData
    kept: AgentTools
    devices: bool
    home: Home
    args: dict[str, Any]

    async def job[T](self, work: Callable[[], T]) -> T:
        """Slow work, outside the event loop and only a few at a time."""
        async with self.kept.jobs:
            return await self.hass.async_add_executor_job(work)

    def draft(self) -> Draft:
        draft = self.kept.drafts.get(self.home.id, self.user.id)
        if draft is None:
            raise ToolError(
                "You have no draft for this home yet. Make one with set_draft; get_guide explains the format."
            )
        return draft

    def draft_at(self, revision: int) -> Draft:
        draft = self.draft()
        if draft.revision != revision:
            raise ToolError(
                f"The draft is at revision {draft.revision}, not {revision}: it changed since you read it. "
                "Read it again with get_draft, then repeat with the new revision."
            )
        return draft

    async def library(self) -> Library:
        async with self.kept.jobs:
            return await self.kept.library.async_get(self.hass, self.data.offered_packs)


def _text(value: Any) -> dict[str, Any]:
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if len(text) > MAX_ANSWER:
        raise ToolError('The answer is too long. Ask for one "floor" at a time.')
    return {"type": "text", "text": text}


# ---------------------------------------------------------------------------- the tools


async def _get_guide(call: Call) -> Content:
    draft = call.kept.drafts.get(call.home.id, call.user.id)
    homes = ", ".join(quoted(home.name) for home in call.data.homes.values())
    now = f'# Now\n\nHomes: {homes}. Without "home" every tool works on {quoted(call.home.name)}.\n'
    if draft is None:
        now += "You have no draft yet."
    else:
        state = ", submitted" if draft.submitted else ""
        now += f"You have a draft at revision {draft.revision}{state}; read it with get_draft."
    return [_text(f"{guide_text(call.devices)}\n\n{tools_text(call.devices)}\n\n{now}")]


def _links_of(building: dict[str, Any]) -> tuple[set[str], set[str]]:
    """The entity ids and area ids of a stored plan that the draft format has a place for."""
    entities: set[str] = set()
    areas: set[str] = set()
    for floor in building.get("floors", []):
        areas |= {room["area_id"] for room in floor.get("rooms", []) if isinstance(room.get("area_id"), str)}
        for entry in (*(floor.get("openings") or []), *(floor.get("furniture") or [])):
            entities |= {entry[key] for key in _LINKS if isinstance(entry.get(key), str)}
    return entities, areas


async def _get_plan(call: Call) -> Content:
    building = call.home.building
    if call.home.problem:
        raise ToolError("This home's plan cannot be read at the moment. You can still make a draft.")
    floors = building.get("floors", [])
    only = None
    if (named := call.args.get("floor")) is not None:
        only = find_floor({"floors": floors}, named)
    exporter = Exporter()
    if call.devices:
        devices = Devices(call.hass, call.user)
        entities, area_ids = _links_of(building)
        allowed = frozenset(entity_id for entity_id in entities if devices.allowed(entity_id))
        areas = {area_id: name for area_id in area_ids if (name := devices.area_name(area_id))}
        exporter = Exporter(allowed.__contains__, areas.get)
    answer: dict[str, Any] = {
        "home": call.home.name,
        "floors": [{"index": i, "name": floor.get("name", "")} for i, floor in enumerate(floors)],
        "plan": await call.job(partial(exporter.plan, building, only)),
    }
    if not any(floor.get("rooms") for floor in floors):
        answer["note"] = "This plan is empty."
    return [_text(answer)]


async def _get_draft(call: Call) -> Content:
    draft = call.draft()
    plan = draft.plan
    if (named := call.args.get("floor")) is not None:
        plan = {**plan, "floors": [plan["floors"][find_floor(plan, named)]]}
    return [_text({"revision": draft.revision, "submitted": draft.submitted, "updated": draft.when, "draft": plan})]


def _kept(draft: Draft, notes: Notes) -> dict[str, Any]:
    """What an agent is told after a change: what is in the draft now and what was left out."""
    floors = [
        {"index": i, "name": floor.get("name", "")} | {key: len(floor[key]) for key in FLOOR_LISTS if floor.get(key)}
        for i, floor in enumerate(draft.plan["floors"])
    ]
    answer: dict[str, Any] = {"revision": draft.revision, "floors": floors}
    if left_out := notes.listed():
        answer["left_out"] = left_out
    answer["next"] = "check_draft, then draw_draft"
    return answer


async def _set_draft(call: Call) -> Content:
    notes = Notes()
    if "revision" in call.args:
        call.draft_at(call.args["revision"])
    plan = await call.job(partial(clean_plan, call.args["plan"], notes))
    if not call.devices:
        drop_links(plan, notes)
    if not plan["floors"]:
        raise ToolError(
            'The plan has no floors. Send {"format": "home3d-import", "floors": [{"name": …, "rooms": […]}]}. '
            + " ".join(notes.listed())
        )
    draft = call.kept.drafts.put(call.home.id, call.user.id, plan, call.args.get("revision"))
    return [_text(_kept(draft, notes))]


async def _edit_draft(call: Call) -> Content:
    draft = call.draft_at(call.args["revision"])
    notes = Notes()
    plan = await call.job(partial(edit_plan, draft.plan, call.args["operations"], notes))
    if not call.devices:
        drop_links(plan, notes)
    changed = call.kept.drafts.put(call.home.id, call.user.id, plan, draft.revision)
    return [_text(_kept(changed, notes))]


def _links_in(plan: dict[str, Any]) -> set[str]:
    return {
        entry[key]
        for floor in plan["floors"]
        for part in ("doors", "windows", "furniture")
        for entry in floor.get(part, ())
        for key in _LINKS
        if key in entry
    }


async def _checked(call: Call, draft: Draft) -> tuple[list[Floor], list[Finding]]:
    library = await call.library()
    known: Callable[[str], bool] | None = None
    areas: frozenset[str] = frozenset()
    if call.devices:
        devices = Devices(call.hass, call.user)
        known = frozenset(entity_id for entity_id in _links_in(draft.plan) if devices.allowed(entity_id)).__contains__
        areas = devices.area_words()

    def check() -> tuple[list[Floor], list[Finding]]:
        work = Work()
        floors = measure(draft.plan, library, work)
        return floors, check_plan(draft.plan, floors, known_entity=known, known_areas=areas, work=work)

    return await call.job(check)


def _unit(draft: Draft) -> float:
    return UNITS[draft.plan["units"]]


def _counts(findings: list[Finding]) -> dict[str, int]:
    return {f"{level}s": sum(finding.level == level for finding in findings) for level in (ERROR, WARNING, HINT)}


def _doubt(item: Item, entry: Entry) -> str | None:
    """Why what words found may not be what was meant: another thing, or stretched far out of its own size."""
    asked = item.raw.get("find") or item.raw.get("name") or item.raw.get("type") or ""
    if not same_thing(entry, asked):
        return "another thing than the words say"
    for side, want, have in zip(_SIDES, (item.width, item.depth, item.height), entry.size, strict=True):
        if have > 0 and max(want / have, have / want) > STRETCHED:
            return f"stretched from {round(have, 2):g} m to {round(want, 2):g} m in {side}"
    return None


def _resolved(floors: list[Floor], every: bool) -> tuple[int, list[dict[str, Any]]]:
    """Which library item the furniture found by words became: how many, and those that may not be what was meant (or
    all of them)."""
    count = 0
    rows = []
    for floor in floors:
        for item in floor.items:
            if (entry := item.found.entry) is None or item.raw.get("item") == entry.type:
                continue
            count += 1
            doubt = _doubt(item, entry)
            if every or doubt:
                row = {"floor": floor.name, "index": item.index, "asked": item.name, "type": entry.type}
                row |= {"name": entry.name, "size": list(entry.size)}
                rows.append(row | ({"doubt": doubt} if doubt else {}))
    return count, rows


async def _check_draft(call: Call) -> Content:
    draft = call.draft()
    floors, findings = await _checked(call, draft)
    # the agent's own notes are in its draft: only counted
    notes = sum(finding.code == "unsure" for finding in findings)
    findings = [finding for finding in findings if finding.code != "unsure"]
    counts = _counts(findings)
    answer: dict[str, Any] = {"revision": draft.revision, **counts}
    if notes:
        answer["unsure_notes"] = notes
    answer["findings"] = [finding.as_dict(_unit(draft)) for finding in findings[:MAX_FINDINGS]]
    if len(findings) > MAX_FINDINGS:
        answer["more_findings"] = len(findings) - MAX_FINDINGS
    every = call.args["details"]
    count, rows = _resolved(floors, every)
    if count:
        answer["furniture_by_words"] = count
        answer["furniture_found"] = rows[:MAX_RESOLVED]
        if len(rows) > MAX_RESOLVED:
            answer["more_furniture_found"] = len(rows) - MAX_RESOLVED
        if not every:
            answer["furniture_note"] = (
                "furniture_found lists only what may not be what you meant; details: true lists all."
            )
    if counts["errors"]:
        answer["next"] = "Correct the errors (edit_draft or set_draft), then check again."
    else:
        answer["next"] = (
            "No errors. Look at the warnings; compare draw_draft of each floor with the original. Then submit_draft."
        )
    return [_text(answer)]


async def _draw_draft(call: Call) -> Content:
    draft = call.draft()
    at = find_floor(draft.plan, call.args.get("floor"))
    floors, findings = await _checked(call, draft)
    floor = floors[at]
    shown = [finding for finding in findings if finding.floor_index == at and finding.level != HINT][:MAX_FINDINGS]
    picture = await call.job(partial(draw_floor, floor, shown, _unit(draft), draft.plan["units"], Work()))
    about = {"revision": draft.revision, "floor": {"index": at, "name": floor.name}, **_counts(shown)}
    return [
        {"type": "image", "data": base64.b64encode(picture).decode("ascii"), "mimeType": "image/png"},
        _text(about),
    ]


def _row(entry: Entry) -> dict[str, Any]:
    row: dict[str, Any] = {"type": entry.type, "name": entry.name, "size": list(entry.size), "kind": entry.kind}
    if entry.mount != "floor":
        row["stands_on"] = entry.mount
    return row


_SIDES = ("width", "depth", "height")


async def _search_items(call: Call) -> Content:
    args = call.args
    several: list[str] | None = args.get("searches")
    if (several is None) == ("words" not in args):
        raise ToolError(
            'Give either "words" for one search or "searches" for several, for example '
            f"{json.dumps(EXAMPLES['search_items'])}."
        )
    library = await call.library()
    most = [args.get(f"max_{side}") for side in _SIDES]
    least = [args.get(f"min_{side}") for side in _SIDES]
    limit = args.get("limit", SEARCH_LIMIT if several is None else SEARCHES_LIMIT)

    def search(words: str) -> dict[str, Any]:
        hits, not_used = library.search_told(words)
        found = [
            entry
            for _, entry in hits
            if all(high is None or have <= high for have, high in zip(entry.size, most, strict=True))
            and all(low is None or have >= low for have, low in zip(entry.size, least, strict=True))
        ]
        answer: dict[str, Any] = {"found": len(found), "items": [_row(entry) for entry in found[:limit]]}
        if not found:
            answer["note"] = "Nothing fits. Use one or two plain words for the thing itself, or wider size limits."
        elif not_used:
            answer["not_used"] = not_used
            answer["note"] = "Nothing has all the words, so these results may be something else. Search for one thing."
        return answer

    size_is = {"size_is": "[width, depth, height] in metres"}
    if several is None:
        return [_text(size_is | await call.job(lambda: search(args["words"])))]
    answers = await call.job(lambda: [{"words": words} | search(words) for words in several])
    return [_text(size_is | {"searches": answers})]


async def _list_devices(call: Call) -> Content:
    if not call.devices:
        raise ToolError(
            "The owner of this Home Assistant does not let agents read the names of devices. Leave the links out."
        )
    devices = Devices(call.hass, call.user)
    domain, words = call.args.get("domain"), call.args.get("words", "").casefold().split()
    area = call.args.get("area", "").strip().casefold()
    rows = [devices.row(entity_id) for entity_id in devices.entity_ids(domain)]
    rows = [
        row
        for row in rows
        if (not area or row.get("area", "").casefold() == area)
        and all(word in f"{row['entity_id']} {row['name']}".casefold() for word in words)
    ]
    start, limit = call.args["offset"], call.args["limit"]
    answer: dict[str, Any] = {"found": len(rows), "devices": rows[start : start + limit]}
    if start == 0:
        answer["areas"] = devices.areas()[:DEVICES_MAX]
    if len(rows) > start + limit:
        answer["next_offset"] = start + limit
    return [_text(answer)]


async def _submit_draft(call: Call) -> Content:
    draft = call.draft_at(call.args["revision"])
    _, findings = await _checked(call, draft)
    findings = [finding for finding in findings if finding.code != "unsure"]
    if errors := [finding for finding in findings if finding.level == ERROR]:
        listed = "\n".join(f"- {finding.code}: {finding.text}" for finding in errors[:20])
        raise ToolError(
            f"The draft has {len(errors)} errors, so it was not submitted. Correct them, then submit again:\n{listed}"
        )
    ready = call.kept.drafts.submit(draft)
    return [
        _text(
            {
                "revision": ready.revision,
                "submitted": True,
                **_counts(findings),
                "next": "Tell the user: open the Home 3D editor. The draft waits there to be looked at and imported. "
                "Nothing in the plan changed yet.",
            }
        )
    ]


async def _clear_draft(call: Call) -> Content:
    draft = call.draft_at(call.args["revision"]) if "revision" in call.args else call.draft()
    call.kept.drafts.clear(draft)
    return [_text({"cleared": True})]


# ---------------------------------------------------------------------------- their descriptions and arguments


class _Argument(NamedTuple):
    schema: dict[str, Any]
    marker: vol.Marker
    check: Any


class Tool(NamedTuple):
    """One tool: what runs, and what the agent reads."""

    run: Callable[[Call], Awaitable[Content]]
    title: str
    description: str
    arguments: dict[str, _Argument]
    read_only: bool = True
    destructive: bool = False

    def listed(self, name: str) -> dict[str, Any]:
        schema: dict[str, Any] = {
            "type": "object",
            "properties": {key: argument.schema for key, argument in self.arguments.items()},
            "additionalProperties": False,
        }
        if required := [key for key, arg in self.arguments.items() if isinstance(arg.marker, vol.Required)]:
            schema["required"] = required
        return {
            "name": name,
            "title": self.title,
            "description": self.description,
            "inputSchema": schema,
            "annotations": {
                "title": self.title,
                "readOnlyHint": self.read_only,
                "destructiveHint": self.destructive,
                "idempotentHint": self.read_only,
                "openWorldHint": False,
            },
        }


def _whole(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value % 1 != 0:
        raise vol.Invalid("expected a whole number")
    return int(value)


def _arg(
    name: str, schema: dict[str, Any], check: Any, *, required: bool = False, default: Any = vol.UNDEFINED
) -> dict[str, _Argument]:
    marker = vol.Required(name) if required else vol.Optional(name, default=default)
    return {name: _Argument(schema, marker, check)}


def _revision(text: str, *, required: bool) -> dict[str, _Argument]:
    check = vol.All(_whole, vol.Range(min=0, max=2**53))
    return _arg("revision", {"type": "integer", "description": text}, check, required=required)


def _size_limits() -> dict[str, _Argument]:
    limits: dict[str, _Argument] = {}
    for limit, words in (("max", "At most"), ("min", "At least")):
        for side in _SIDES:
            schema = {"type": "number", "description": f"{words} this {side}, in metres."}
            limits |= _arg(f"{limit}_{side}", schema, vol.All(vol.Any(int, float), vol.Range(min=0, max=1000)))
    return limits


def _limit(most: int, usual: int) -> dict[str, _Argument]:
    schema = {"type": "integer", "minimum": 1, "maximum": most, "default": usual}
    return _arg("limit", schema, vol.All(_whole, vol.Range(min=1, max=most)), default=usual)


_WORDS = vol.All(str, vol.Length(min=1, max=120))
_HOME = _arg(
    "home",
    {"type": "string", "description": "The home's name, when there are several. Default: the active home."},
    vol.All(str, vol.Length(max=80)),
)
_WHICH_FLOOR = vol.Any(vol.All(str, vol.Length(max=200)), _whole)
_FLOOR = _arg(
    "floor",
    {"type": ["integer", "string"], "description": "The floor: its index (0 is the first) or its name."},
    _WHICH_FLOOR,
)
_OPERATION = vol.Schema(
    {
        vol.Required("op"): vol.In(("add", "change", "remove")),
        vol.Required("what"): vol.In((*PARTS, "floor", "plan")),
        vol.Optional("floor"): _WHICH_FLOOR,
        vol.Optional("index"): _whole,
        vol.Optional("name"): vol.All(str, vol.Length(max=200)),
        vol.Optional("value"): dict,
    }
)

TOOLS: dict[str, Tool] = {
    "get_guide": Tool(
        _get_guide,
        "Read the guide",
        "Read this first. Explains step by step how to turn floor plans and photos into a Home 3D draft, and the draft "
        "format with a complete example.",
        _HOME,
    ),
    "get_plan": Tool(
        _get_plan,
        "Read the current plan",
        "The plan the home has now, in the draft format: rooms, walls, doors, windows, furniture, outdoor areas and "
        "roof, in metres. Use it to complete or correct an existing plan. It cannot be changed here: copy what stays "
        "into your draft.",
        _HOME | _FLOOR,
    ),
    "get_draft": Tool(
        _get_draft,
        "Read your draft",
        "Your draft as it is kept, with its revision. Use it to look up indexes before edit_draft.",
        _HOME | _FLOOR,
    ),
    "set_draft": Tool(
        _set_draft,
        "Write the draft",
        "Write the whole draft; it replaces the draft you had. Start with floors, rooms, doors and windows. The answer "
        "lists what was left out and why. Nothing in the home's plan changes. See get_guide for the format.",
        _HOME
        | _arg("plan", DRAFT_SCHEMA, vol.Any(dict, str), required=True)
        | _revision("Optional: replace the draft only if it is still at this revision.", required=False),
        read_only=False,
        destructive=True,
    ),
    "edit_draft": Tool(
        _edit_draft,
        "Correct the draft",
        "Add, change or remove single rooms, walls, doors, windows, items, outdoor areas or floors of your draft, "
        "without sending the whole plan again. The operations run in order; if one cannot be done, none is. Indexes "
        "after a removed entry move up, so remove from the last to the first. Example: "
        '{"revision": 7, "operations": [{"op": "change", "what": "door", "floor": 0, "index": 2, '
        '"value": {"at": [5, 2.4]}}]}',
        _HOME
        | _revision("The draft's latest revision, from the last answer about it.", required=True)
        | _arg(
            "operations",
            OPERATIONS_SCHEMA,
            vol.All(list, vol.Length(min=1, max=MAX_OPERATIONS), [_OPERATION]),
            required=True,
        ),
        read_only=False,
    ),
    "check_draft": Tool(
        _check_draft,
        "Check the draft",
        "Find mistakes in your draft: rooms that overlap or leave a gap, doors and windows on no wall, rooms without a "
        "door, furniture outside or in each other, unknown items. Each finding has a level (error, warning, hint), the "
        "place in the draft's units and how to correct it. Also lists furniture your words found that may not be what "
        "you meant (details: true lists all). Errors must be corrected before submit_draft.",
        _HOME
        | _arg(
            "details",
            {"type": "boolean", "default": False, "description": "List every item found by words, not only doubtful."},
            bool,
            default=False,
        ),
    ),
    "draw_draft": Tool(
        _draw_draft,
        "Draw the draft",
        "A picture of one floor of your draft, seen from above like a floor plan: a grid with coordinates, rooms with "
        "names and sizes, doors (D), windows (W) and furniture with their indexes, and red rings at mistakes. Compare "
        "it with the original floor plan and correct what differs.",
        _HOME | _FLOOR,
    ),
    "search_items": Tool(
        _search_items,
        "Search the furniture library",
        "Find furniture, kitchen units, bathroom fittings, lamps, plants, cars and more in the library, by plain "
        'English words for the thing ("corner sofa", "bunk bed", "washing machine"). Put the "type" of a result into '
        "furniture.item. Any item can have any colour: set furniture.color. Look up a whole room in one call with "
        '"searches".',
        _arg("words", {"type": "string", "description": 'One search: what it is, for example "corner sofa".'}, _WORDS)
        | _arg(
            "searches",
            {
                "type": "array",
                "minItems": 1,
                "maxItems": SEARCHES_MAX,
                "items": {"type": "string"},
                "description": "Several searches in one call, one thing each.",
            },
            vol.All([_WORDS], vol.Length(min=1, max=SEARCHES_MAX)),
        )
        | _size_limits()
        | _arg(
            "limit",
            {
                "type": "integer",
                "minimum": 1,
                "maximum": SEARCH_MAX,
                "description": f"Results for each search. Default: {SEARCH_LIMIT}, or {SEARCHES_LIMIT} for several.",
            },
            vol.All(_whole, vol.Range(min=1, max=SEARCH_MAX)),
        ),
    ),
    "list_devices": Tool(
        _list_devices,
        "List devices and areas",
        "The names, entity ids and areas of the devices that can be linked to items, doors, windows and rooms. Names "
        "only: no states and no readings.",
        _arg(
            "domain",
            {"type": "string", "enum": sorted(DOMAINS), "description": 'Only this kind, for example "light".'},
            vol.In(sorted(DOMAINS)),
        )
        | _arg("area", {"type": "string", "description": "Only devices in this area (its name)."}, _WORDS)
        | _arg("words", {"type": "string", "description": "Only names with all these words."}, _WORDS)
        | _arg(
            "offset",
            {"type": "integer", "minimum": 0, "default": 0, "description": "The next_offset of the answer before."},
            vol.All(_whole, vol.Range(min=0, max=1_000_000)),
            default=0,
        )
        | _limit(DEVICES_MAX, DEVICES_LIMIT),
    ),
    "submit_draft": Tool(
        _submit_draft,
        "Submit the draft",
        "Mark your draft as ready, so the person finds it in the Home 3D editor. Refused while check_draft finds "
        "errors. It does not change the home's plan: a person imports it.",
        _HOME | _revision("The draft's latest revision, the one you checked and compared.", required=True),
        read_only=False,
    ),
    "clear_draft": Tool(
        _clear_draft,
        "Delete the draft",
        "Delete your draft. The home's plan stays as it is. Only when the user wants to stop or start again.",
        _HOME | _revision("Optional: delete it only if it is still at this revision.", required=False),
        read_only=False,
        destructive=True,
    ),
}

_CHECKS = {
    name: vol.Schema({argument.marker: argument.check for argument in tool.arguments.values()})
    for name, tool in TOOLS.items()
}

# one call of each tool, for the guide and for an answer to wrong arguments
EXAMPLES: dict[str, dict[str, Any]] = {
    "get_guide": {},
    "get_plan": {"floor": 0},
    "get_draft": {"floor": "Ground floor"},
    "set_draft": {
        "plan": {
            "format": "home3d-import",
            "floors": [
                {"name": "Ground floor", "rooms": [{"name": "Hall", "points": [[0, 0], [2, 0], [2, 4], [0, 4]]}]}
            ],
        }
    },
    "edit_draft": {
        "revision": 7,
        "operations": [{"op": "change", "what": "door", "floor": 0, "index": 2, "value": {"at": [5, 2.4]}}],
    },
    "check_draft": {"details": False},
    "draw_draft": {"floor": 0},
    "search_items": {"searches": ["corner sofa", "tv bench", "floor lamp"], "limit": 5},
    "list_devices": {"domain": "light", "area": "Kitchen"},
    "submit_draft": {"revision": 7},
    "clear_draft": {"revision": 7},
}
# other names agents give an argument, and the name it has
_ALIASES = {"search_items": {"query": "words", "search": "words"}, "list_devices": {"query": "words"}}


def tools_text(devices: bool) -> str:
    """The guide's part about the tools: one call of each."""
    rows = [
        f"- {name}: {json.dumps(EXAMPLES[name], ensure_ascii=False)}"
        for name in TOOLS
        if devices or name != "list_devices"
    ]
    return "# One call of each tool\n\n" + "\n".join(rows)


def _path(path: list[Any]) -> str:
    return "".join(f"[{key}]" if isinstance(key, int) else f".{key}" for key in path).lstrip(".")


def _argument_error(name: str, arguments: Any, err: vol.Invalid) -> str:
    """What is wrong with the arguments, which keys the tool takes, and an example, in one plain sentence."""
    first = err.errors[0] if isinstance(err, vol.MultipleInvalid) and err.errors else err
    where = quoted(_path(first.path), 60) if first.path else ""
    # decided from the path, not from voluptuous' wording, which changes between its versions
    known = {str(key) for key in TOOLS[name].arguments}
    top = str(first.path[0]) if len(first.path) == 1 else None
    if not isinstance(arguments, dict):
        problem = "the arguments must be one JSON object"
    elif top is not None and top not in known:
        problem = f"{where} is not one of its keys"
    elif top is not None and top not in arguments:
        problem = f"{where} is missing"
    else:
        # the text may quote what was sent, so it is cut
        problem = f"{where} {first.error_message[:120]}".strip()
    keys = ", ".join(
        f"{key} (needed)" if isinstance(argument.marker, vol.Required) else key
        for key, argument in TOOLS[name].arguments.items()
    )
    example = json.dumps(EXAMPLES[name], ensure_ascii=False)
    return f"The arguments do not fit {name}: {problem}; its keys are {keys or 'none'}, for example {example}."


def list_tools(devices: bool) -> Content:
    """The tools as tools/list answers, always in the same order; list_devices only where it would answer."""
    return [tool.listed(name) for name, tool in TOOLS.items() if devices or name != "list_devices"]


def _home(data: FloorplanData, named: str | None) -> Home:
    if not named:
        return data.active
    if (home := data.homes.get(named)) is not None:
        return home
    hits = [home for home in data.homes.values() if home.name.casefold() == named.strip().casefold()]
    if len(hits) == 1:
        return hits[0]
    listed = ", ".join(quoted(home.name) for home in data.homes.values())
    raise ToolError(f"There is no home {quoted(named)}. The homes are {listed}.")


async def call_tool(
    hass: HomeAssistant, user: User, data: FloorplanData, kept: AgentTools, devices: bool, name: str, arguments: Any
) -> dict[str, Any]:
    """Run a tool (its name is known) and answer as tools/call does: what went wrong is an answer too, for the agent
    to read."""
    try:
        if isinstance(arguments, dict) and (aliases := _ALIASES.get(name)):
            arguments = {
                aliases.get(key, key) if aliases.get(key) not in arguments else key: value
                for key, value in arguments.items()
            }
        try:
            args = _CHECKS[name](arguments)
        except vol.Invalid as err:
            raise ToolError(_argument_error(name, arguments, err)) from err
        call = Call(hass, user, data, kept, devices, _home(data, args.get("home")), args)
        return {"content": await TOOLS[name].run(call), "isError": False}
    except RevisionGone:
        text = "The draft changed while this ran. Read it again with get_draft and repeat."
    except (ToolError, DraftError) as err:
        text = str(err)
    return {"content": [{"type": "text", "text": text}], "isError": True}
