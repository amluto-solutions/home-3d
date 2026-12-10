"""Contact sheets of rendered pack items (#611), from frontend/scripts/render-items.mjs output.

    python tools/contact_sheet.py <render-dir>/<pack-id> <look-time> [<look-time> ...] [--out DIR] [--cols N] [--thumb W]
    python tools/contact_sheet.py --pairs <before-dir>/<pack-id> <after-dir>/<pack-id> <look-time> <item> [<item> ...] --out DIR

One PNG per look-time (e.g. neon-night, realistic-day, scale): a grid of labelled thumbnails in pack order.
--pairs: before and after side by side for the items named.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def font(size: int) -> ImageFont.ImageFont:
    for name in ("segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def sheet(pack_dir: Path, look: str, out: Path, cols: int, thumb: int) -> Path:
    items = json.loads((pack_dir / "items.json").read_text(encoding="utf8"))
    src = pack_dir / look
    th = round(thumb * 0.75)
    label = 22
    rows = (len(items) + cols - 1) // cols
    head = 44
    img = Image.new("RGB", (cols * thumb, head + rows * (th + label)), "#0d1014")
    d = ImageDraw.Draw(img)
    d.text((10, 8), f"{pack_dir.name}  {look}  ({len(items)} items)", fill="#ffffff", font=font(24))
    f = font(14)
    for i, it in enumerate(items):
        x, y = (i % cols) * thumb, head + (i // cols) * (th + label)
        p = src / f"{it['id']}.png"
        if p.exists():
            im = Image.open(p).convert("RGB")
            im.thumbnail((thumb, th))
            img.paste(im, (x + (thumb - im.width) // 2, y))
        d.text((x + 4, y + th + 2), f"{i + 1}. {it['id']}"[:44], fill="#e6e6e6", font=f)
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{pack_dir.name}-{look}.png"
    img.save(path)
    return path


def pairs(before: Path, after: Path, look: str, ids: list[str], out: Path, thumb: int) -> Path:
    th = round(thumb * 0.75)
    label = 22
    head = 44
    img = Image.new("RGB", (2 * thumb + 10, head + len(ids) * (th + label)), "#0d1014")
    d = ImageDraw.Draw(img)
    d.text((10, 8), f"{after.name}  {look}  before | after", fill="#ffffff", font=font(24))
    f = font(15)
    for r, iid in enumerate(ids):
        y = head + r * (th + label)
        for c, root in enumerate((before, after)):
            p = root / look / f"{iid}.png"
            if p.exists():
                im = Image.open(p).convert("RGB")
                im.thumbnail((thumb, th))
                img.paste(im, (c * (thumb + 10), y))
        d.text((4, y + th + 2), f"{iid}: before", fill="#e6e6e6", font=f)
        d.text((thumb + 14, y + th + 2), f"{iid}: after", fill="#9fe6a0", font=f)
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{after.name}-{look}-before-after.png"
    img.save(path)
    return path


def main(argv: list[str]) -> None:
    def take(flag: str, default: str) -> str:
        if flag in argv:
            i = argv.index(flag)
            v = argv[i + 1]
            del argv[i : i + 2]
            return v
        return default

    out = Path(take("--out", "out/sheets"))
    cols = int(take("--cols", "6"))
    thumb = int(take("--thumb", "300"))
    if argv and argv[0] == "--pairs":
        before, after, look, *ids = argv[1:]
        print(pairs(Path(before), Path(after), look, ids, out, max(thumb, 420)))
        return
    pack_dir, *looks = argv
    for look in looks:
        print(sheet(Path(pack_dir), look, out, cols, thumb))


if __name__ == "__main__":
    main(sys.argv[1:])
