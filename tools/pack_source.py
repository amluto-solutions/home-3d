"""Where the furniture packs live: packs/ at the top of the repository, one folder per pack (pack.json, a licence and
one JSON file per item). It is the source of truth: the generators write it, publish_packs.py publishes it, and
build_bundled.py makes the files that ship inside the integration from it. Tools and tests take the place from here;
the frontend's tests and scripts take it from frontend/src/pack-source.ts."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKS = ROOT / "packs"
