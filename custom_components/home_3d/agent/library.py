"""The furniture library as an AI agent searches it (#696): the built-in kinds and every installed pack's items, found
by the same words as in the editor (library_words.json) and in nearly the same order (frontend library-index.ts):
the thing itself ("desk") before what is named after it ("desk fan") and before what only has it among its tags.
"""

from __future__ import annotations

from array import array
import asyncio
from collections.abc import Iterable
from dataclasses import dataclass
import math
import re
from typing import Any
import unicodedata

from homeassistant.core import HomeAssistant

from .geometry import Work
from .words import Words, load_words

Size = tuple[float, float, float]

_WORDS = re.compile(r"[^\W_]+")
# numbers with their units in a name: what tells a 160 from a 200 cm bed, not what it is
_VARIANT = re.compile(
    r"\s*\(?\b\d+(?:[.,]\d+)?\s*(?:[\u00d7x/]\s*\d+(?:[.,]\d+)?)*\s*"
    r"(?:(?:mm|cm|m|ft|kg|kw|w|litres|l|u|seats|parts)\b|″|\"|-seater|-seat|-door|-drawer|-piece)?\)?",
    re.IGNORECASE,
)
_AFTER_NAME = re.compile(r",| \(| (?:with|on|for|in|and) ")
# words that say how a thing looks: they help nobody to find it, as an item can have any colour
_LOOKS_TEXT = (
    "black white grey gray silver gold golden brown beige cream ivory red blue green yellow orange pink purple violet "
    "turquoise teal navy anthracite charcoal light dark bright pale modern old new big large small little tall low "
    "wide narrow long short a an the of with and"
)
_LOOKS = frozenset(_LOOKS_TEXT.split())
# a word this short counts only as a whole word when the vocabulary has it ("hob" is no hobby bench)
_SHORT = 3
# the most words of a query that are read
MAX_WORDS = 8
# what looking up one word costs, in the steps of geometry.Work; one nothing has is looked for with slips of the pen too
_WORD_WORK, _SLIP_WORK = 400, 3000
# the built-in kinds that do not stand on the floor (a pack item says so itself)
_ON_CEILING = ("lamp_ceiling", "lamp_downlight", "lamp_spot", "lamp_panel", "lamp_pendant", "lamp_fan", "wifi_ap")
_ON_WALL = ("lamp_wall", "kitchen_wall", "wall_switch", "wall_socket", "ac_unit", "tv_wall", "wallbox", "neon_sign")
_BASIC_MOUNT = dict.fromkeys(_ON_CEILING, "ceiling") | dict.fromkeys(_ON_WALL, "wall")
OUTDOOR_ROOMS = frozenset({"garden", "balcony", "terrace", "carport"})
# the choice by size (find-rule.md, the same in the editor): how much a shape unlike the one asked for counts against an
# item, beside its size; a round item, whose name says "round" or "circular" and whose width and depth differ by at most
# ROUND_SAME, is only chosen for a width and depth that differ by at most ROUND_ASKED (or when nothing else is left)
SHAPE_WEIGHT = 1.0
ROUND_SAME = 0.02
ROUND_ASKED = 0.1
_ROUND_WORDS = frozenset({"round", "circular"})


def fold(text: str) -> str:
    """Lower case without accents."""
    flat = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in flat if not unicodedata.combining(c)).replace("ß", "ss")


def words_of(text: str) -> list[str]:
    return _WORDS.findall(fold(text))


def _plain(text: str) -> str:
    return " ".join(words_of(text))


@dataclass(frozen=True, slots=True)
class Entry:
    """One thing the library offers."""

    type: str
    name: str
    size: Size
    kind: str
    rooms: tuple[str, ...]
    # where it stands: "floor", "surface", "wall" or "ceiling"
    mount: str
    # what the search reads: the words of the name, the other names for the name, the thing without sizes and
    # additions, and every other word of its own (tags, synonyms)
    label: tuple[str, ...]
    named: tuple[str, ...]
    thing: str
    own: frozenset[str]
    pack: int
    # round seen from above: never stretched to an oval
    round: bool = False


@dataclass(frozen=True, slots=True)
class _Group:
    words: list[str]
    also: list[str]
    kinds: frozenset[str]


class _Synonyms:
    """The vocabulary's groups by the first word of each of their phrases (vocabulary.ts groupsIn)."""

    def __init__(self, words: Words) -> None:
        self.by_first: dict[str, list[tuple[_Group, str]]] = {}
        self.whole: set[str] = set()
        for row in words.synonyms:
            group = _Group(row["words"], row.get("also", []), frozenset(row.get("kinds", ())))
            for phrase in [*group.words, *group.also]:
                self.whole.add(fold(phrase))
            for phrase in group.words:
                plain = _plain(phrase)
                self.by_first.setdefault(plain.split(" ", 1)[0], []).append((group, f" {plain} "))

    def groups(self, text: list[str], kind: str) -> list[_Group]:
        own = f" {' '.join(text)} "
        hit: dict[int, _Group] = {}
        for first in dict.fromkeys(text):
            for group, phrase in self.by_first.get(first, ()):
                if (not group.kinds or kind in group.kinds) and phrase in own:
                    hit[id(group)] = group
        return list(hit.values())

    def words(self, text: list[str], kind: str) -> set[str]:
        hit = self.groups(text, kind)
        also = [phrase for group in hit for phrase in group.also]
        if also:
            hit += self.groups([w for phrase in also for w in (*words_of(phrase), "|")], kind)
        return {w for phrase in also for w in words_of(phrase)} | {
            w for group in hit for phrase in group.words for w in words_of(phrase)
        }

    def names(self, thing: str, kind: str) -> list[str]:
        """The other names of a thing: of the groups whose word it ends with ("bookshelf speaker" is a loudspeaker,
        no bookcase)."""
        names: dict[str, None] = {}
        for group in self.groups(thing.split(" "), kind):
            if any(f" {thing}".endswith(f" {_plain(phrase)}") for phrase in group.words):
                names.update(dict.fromkeys(_plain(phrase) for phrase in group.words))
        return list(names)


@dataclass(frozen=True, slots=True)
class Resolved:
    """What a furniture entry of a draft becomes."""

    # None: nothing in the library fits, it would come in as a plain box
    entry: Entry | None
    # the `item` it names does not exist
    item_missing: bool


def _singular(word: str) -> str | None:
    if len(word) < 5 or not word.endswith("s") or word.endswith(("ss", "us", "is")):
        return None
    if word.endswith("lves"):
        return f"{word[:-3]}f"
    if word.endswith("ies"):
        return f"{word[:-3]}y"
    return word[:-2] if word.endswith(("ches", "shes", "xes", "sses")) else word[:-1]


def _slips(a: str, b: str, limit: int) -> bool:
    """Whether `a` becomes `b` with at most `limit` inserted, dropped, changed or swapped letters."""
    before: list[int] = []
    last = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        row = [i]
        for j, y in enumerate(b, 1):
            cost = min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (x != y))
            if i > 1 and j > 1 and x == b[j - 2] and a[i - 2] == y:
                cost = min(cost, before[j - 2] + 1)
            row.append(cost)
        if min(row) > limit:
            return False
        before, last = last, row
    return last[-1] <= limit


class Library:
    """The index; made once for a set of packs, then only read (so it is safe in any thread)."""

    def __init__(self, words: Words, packs: Iterable[dict[str, Any]]) -> None:
        self._synonyms = _Synonyms(words)
        self._name_rules = words.name_rules
        self.entries: list[Entry] = []
        self._pack_words: list[frozenset[str]] = [frozenset()]
        shared: dict[str, str] = {}
        for row in words.basics:
            if "kind" in row:
                mount = _BASIC_MOUNT.get(row["type"], "floor")
                self._add(
                    shared, row["type"], row["name"], row["size"], row["kind"], row["rooms"], mount, [row["type"]], 0
                )
        for pack in packs:
            if not pack.get("items"):
                continue
            self._pack_words.append(frozenset(words_of(str(pack.get("name", "")))))
            for item in pack["items"]:
                name = item["name"].get("en") or next(iter(item["name"].values()))
                more = [*item["name"].values(), item["id"], *item.get("tags", ()), item.get("ikea") or ""]
                self._add(
                    shared,
                    f"pack:{pack['id']}:{item['id']}",
                    name,
                    item["size"],
                    item.get("group") or "deco",
                    item.get("room") or (),
                    item.get("mount") or "floor",
                    more,
                    len(self._pack_words) - 1,
                )
        self.by_type = {entry.type: entry for entry in self.entries}
        # which entries have a word, and which are of a kind whose everyday words hold it
        self._having: dict[str, array[int]] = {}
        self._kinds: dict[str, array[int]] = {}
        for at, entry in enumerate(self.entries):
            for word in {*entry.label, *entry.own}:
                self._having.setdefault(word, array("I")).append(at)
            self._kinds.setdefault(entry.kind, array("I")).append(at)
        self._kind_words = {kind: frozenset(words_of(text)) for kind, text in words.kind_words.items()}
        self._resolved: dict[tuple[Any, ...], Entry | None] = {}

    def _add(
        self,
        shared: dict[str, str],
        kind_type: str,
        name: str,
        size: Any,
        kind: str,
        rooms: Iterable[str],
        mount: str,
        more: Iterable[str],
        pack: int,
    ) -> None:
        label = [shared.setdefault(w, w) for w in words_of(name)]
        own = list(label)
        for text in more:
            own += ["|", *words_of(text)]
        every = {*own, *self._synonyms.words(own, kind)} - {"|"} - set(label)
        thing = _plain(_AFTER_NAME.split(_VARIANT.sub(" ", name).strip(" ,\u2013-"), maxsplit=1)[0])
        named = self._synonyms.names(thing, kind)
        if kind == "vehicle" and 1.4 < size[0] < 2.3 and 2.5 < size[1] < 5.6 and not thing.endswith("trailer"):
            # a car's name is its model, and nobody tagged it "car"
            named.append("car")
        self.entries.append(
            Entry(
                kind_type,
                name,
                (float(size[0]), float(size[1]), float(size[2])),
                kind,
                tuple(shared.setdefault(r, r) for r in rooms),
                shared.setdefault(mount, mount),
                tuple(label),
                tuple(shared.setdefault(n, n) for n in named),
                shared.setdefault(thing, thing),
                frozenset(shared.setdefault(w, w) for w in every),
                pack,
                bool(_ROUND_WORDS & set(label)) and abs(size[0] - size[1]) <= ROUND_SAME * max(size[0], size[1]),
            )
        )

    # ------------------------------------------------------------------------ search

    def _matches(self, word: str) -> dict[int, float]:
        """How well a word fits each entry that has it, as library-index.ts wordScore counts: a whole word of the
        name 7, its start 6, inside it 5, the last word of another name 4.5, a whole tag 4, inside a tag 3, a word of
        the kind or the pack 2."""
        whole = word in self._synonyms.whole and len(word) <= _SHORT
        found: dict[int, float] = {}
        for other, entries in self._having.items():
            if other == word:
                in_name, in_tags = 7.0, 4.0
            elif whole or word not in other:
                continue
            elif other.startswith(word):
                in_name, in_tags = 6.0, 3.0
            elif len(word) > _SHORT:
                in_name, in_tags = 5.0, 3.0
            else:
                continue
            for at in entries:
                score = in_name if other in self.entries[at].label else in_tags
                if score > found.get(at, 0):
                    found[at] = score
        for at, score in found.items():
            if score < 4.5 and any(n.rsplit(" ", 1)[-1] == word for n in self.entries[at].named):
                found[at] = 4.5
        for kind, kind_words in self._kind_words.items():
            if word in kind_words:
                for at in self._kinds.get(kind, ()):
                    found.setdefault(at, 2.0)
        if len(word) > _SHORT:
            packs = {i for i, pack_words in enumerate(self._pack_words) if word in pack_words}
            if packs:
                for at, entry in enumerate(self.entries):
                    if entry.pack in packs:
                        found.setdefault(at, 2.0)
        return found

    def _scores(self, word: str, work: Work | None) -> dict[int, float]:
        if work is not None:
            work.add(_WORD_WORK)
        found = self._matches(word)
        if (one := _singular(word)) is not None:
            for at, score in self._matches(one).items():
                typed = found.get(at, 0.0)
                found[at] = max(typed, score - 0.1) + (0.2 if typed > 1 else 0)
        if not found and len(word) > _SHORT:
            # a slip of the pen, never before anything that fits
            if work is not None:
                work.add(_SLIP_WORK)
            limit = 1 if len(word) < 9 else 2
            for other, entries in self._having.items():
                if other[0] == word[0] and abs(len(other) - len(word)) <= limit and _slips(word, other, limit):
                    for at in entries:
                        found[at] = 1.0
        return found

    def _ranked(self, words: list[str], each: list[dict[int, float]]) -> list[tuple[float, int]]:
        """Every entry that has all the words, best first; `each`: the scores of each word."""
        phrase = " ".join(words)
        ranked = []
        for at in set(each[0]).intersection(*each[1:]):
            entry = self.entries[at]
            scores = [score[at] for score in each]
            weakest = min(scores)
            label = " ".join(entry.label)
            # what it is comes first: a name with the words in it ("bookshelf speaker") waits behind every thing that
            # is one, also by another name ("bookcase")
            if label == phrase:
                level, bonus = 8.0, 80
            elif entry.thing == phrase or phrase in entry.named:
                level, bonus = 8.0, 60
            elif entry.thing.endswith(f" {phrase}"):
                level, bonus = 8.0, 0
            else:
                level = min(weakest, 6.0)
                bonus = 100 if weakest > 1 and f" {phrase} " in f" {label} " else 0
            # of two alike the built-in kind, the plainest one
            bonus += 15 if entry.pack == 0 else 0
            ranked.append((level * 1000 + sum(scores) + bonus - min(len(label), 90) / 100, at))
        ranked.sort(key=lambda hit: (-hit[0], hit[1]))
        return ranked

    def search(self, query: str, work: Work | None = None) -> list[tuple[float, Entry]]:
        """The entries a query finds, best first."""
        return self.search_told(query, work)[0]

    def search_told(self, query: str, work: Work | None = None) -> tuple[list[tuple[float, Entry]], list[str]]:
        """The entries a query finds, best first, and the words that were not used. Words that say how a thing looks
        count only when nothing else is left; when no entry has all the words, the first ones go ("leather
        chesterfield sofa" still finds a sofa)."""
        typed = words_of(query)[:MAX_WORDS]
        if " ".join(typed) not in self._synonyms.whole:
            typed = [w for w in typed if w not in _LOOKS] or typed
        each = [self._scores(word, work) for word in typed]
        for left_out in range(len(typed)):
            if ranked := self._ranked(typed[left_out:], each[left_out:]):
                return [(score, self.entries[at]) for score, at in ranked], typed[:left_out]
        return [], []

    # ------------------------------------------------------------------------ what a draft's item becomes

    def _best(
        self, words: str, size: tuple[float | None, float | None, float | None], work: Work | None
    ) -> Entry | None:
        key = (_plain(words), size)
        if key in self._resolved:
            return self._resolved[key]
        hits = self.search(words, work)
        best: Entry | None = None
        if hits:
            # among the hits that are about as good, the one nearest in size and shape
            good = [entry for score, entry in hits if score >= hits[0][0] - 120]
            if not round_asked(size):
                good = [entry for entry in good if not entry.round] or good
            best = min(good, key=lambda entry: size_gap(entry.size, size)) if any(size) else good[0]
        if len(self._resolved) > 5000:
            self._resolved.clear()
        self._resolved[key] = best
        return best

    def resolve(
        self, item: dict[str, Any], size: tuple[float | None, float | None, float | None], work: Work | None = None
    ) -> Resolved:
        """The library item a draft's furniture entry stands for: `item`, then `find`, `type`, `name`."""
        missing = False
        if named := item.get("item"):
            if named in self.by_type:
                return Resolved(self.by_type[named], False)
            missing = True
        if (words := item.get("find")) and (found := self._best(words, size, work)):
            return Resolved(found, missing)
        if item.get("type") in self.by_type:
            return Resolved(self.by_type[item["type"]], missing)
        for text in (item.get("name"), item.get("type")):
            if not text:
                continue
            spaced = re.sub(r"[_-]+", " ", text)
            for pattern, kind in self._name_rules:
                if pattern.search(spaced) and kind in self.by_type:
                    return Resolved(self.by_type[kind], missing)
            if found := self._best(text, size, work):
                return Resolved(found, missing)
        return Resolved(None, missing)


def same_thing(entry: Entry, words: str) -> bool:
    """Whether an entry is plainly the thing some words ask for: the last word that is no look (in English the thing
    itself: "grey corner sofa") is a word of its name, of what it is or of its other names."""
    typed = [word for word in words_of(words) if word not in _LOOKS]
    if not typed:
        return True
    last = typed[-1]
    have = {*entry.label, *entry.thing.split(" "), *(word for name in entry.named for word in name.split(" "))}
    return last in have or _singular(last) in have


def size_gap(size: Size, wanted: tuple[float | None, float | None, float | None]) -> float:
    """How far a size is from the wanted one: 0 for the same, growing with each side's ratio; with a width and a depth
    also how unlike the shapes are seen from above, either way round (a rug of 2 x 3 m is the shape of one of 3 x 2 m).
    """
    gap = sum(abs(math.log(have / want)) for have, want in zip(size, wanted, strict=True) if want and have > 0)
    width, depth = wanted[0], wanted[1]
    if width and depth and size[0] > 0 and size[1] > 0:
        own, asked = math.log(size[0] / size[1]), math.log(width / depth)
        gap += SHAPE_WEIGHT * min(abs(own - asked), abs(own + asked))
    return gap


def round_asked(wanted: tuple[float | None, float | None, float | None]) -> bool:
    """Whether a size leaves room for a round item: not both width and depth, or the two nearly the same."""
    width, depth = wanted[0], wanted[1]
    return not (width and depth) or abs(width - depth) <= ROUND_ASKED * max(width, depth)


def round_size(width: float | None, depth: float | None) -> tuple[float | None, float | None]:
    """The width and depth a round item gets: one side for both, their mean when both are given."""
    if width and depth:
        width = depth = (width + depth) / 2
    return width or depth, depth or width


class LibraryCache:
    """The index for the packs offered now, made when it is first asked for and again when a pack changes."""

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._of: list[Any] = []
        self._library: Library | None = None

    async def async_get(self, hass: HomeAssistant, packs: list[dict[str, Any]]) -> Library:
        # a pack's list of items is made anew whenever it changes (storage.py `library` relies on it too)
        of = [pack["items"] for pack in packs if pack.get("items")]
        async with self._lock:
            same = len(of) == len(self._of) and all(a is b for a, b in zip(of, self._of, strict=True))
            if self._library is None or not same:
                self._library = await hass.async_add_executor_job(lambda: Library(load_words(), packs))
                self._of = of
            return self._library
