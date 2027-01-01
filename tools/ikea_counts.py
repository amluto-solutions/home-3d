"""Recount the UK catalogue from the actual recipes during the pack build."""

from fnmatch import fnmatchcase
import json
from pathlib import Path
import re

from pack_source import PACKS, ROOT

CATALOGUE = ROOT / "docs/ikea-uk-models.md"
PACK = PACKS / "amluto.ikea-uk"


def recount(markdown: str, folder: Path = PACK) -> str:
    """Each file belongs to exactly one row. Shared names use explicit id patterns."""
    items = {}
    for path in folder.rglob("*.json"):
        if path.name != "pack.json":
            item = json.loads(path.read_bytes())
            if item["id"] in items:
                raise ValueError(f"Duplicate item {item['id']}")
            items[item["id"]] = item["ikea"], item["group"]

    lines = markdown.splitlines()
    assigned = set()
    models = done = rows = 0
    # First reserve the narrower matches, such as SKUBB cases beside the original boxes.
    for index, line in sorted(enumerate(lines), key=lambda row: "<!--" not in row[1]):
        if not re.match(r"^\| \d+ \| ", line):
            continue
        cells = line.split(" | ")
        description, ikea, group = cells[1:4]
        status, _, selector = cells[-1].partition(" <!-- ")
        if status.startswith("dropped"):
            continue
        rows += 1
        new_model = "(more sizes)" not in description
        models += new_model
        if selector:
            patterns = selector.removesuffix(" --> |").split()
            matches = {key for key in items if any(fnmatchcase(key, p) for p in patterns)}
            if any(items[key][0] != ikea and not items[key][0].startswith(ikea + " / ") for key in matches):
                raise ValueError(f"Wrong IKEA name for {description}")
        else:
            matches = {key for key, pair in items.items() if pair == (ikea, group.strip("`"))} - assigned
        if matches & assigned:
            raise ValueError(f"Multiple catalogue rows for {sorted(matches & assigned)}")
        if matches:
            assigned.update(matches)
            done += new_model
            count = len(matches)
            label = f"done, {count} item" + ("s" if count != 1 else "")
            cells[-1] = label + (f" <!-- {selector}" if selector else " |")
            lines[index] = " | ".join(cells)
        elif not status.startswith("planned"):
            raise ValueError(f"No items for {ikea} {description}")
    if missing := items.keys() - assigned:
        raise ValueError(f"Missing catalogue rows for {sorted(missing)}")
    lines[2] = f"Models: {models} ({rows} catalogue rows). Done: {done} ({len(items)} items)."
    return "\n".join(lines) + "\n"


def catalogue_text() -> bytes:
    return recount(CATALOGUE.read_text(encoding="utf-8")).encode()
