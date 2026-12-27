"""Cut a sheet of the 12 hand signs (a 4 x 3 grid) into one square picture per sign.

    python scripts/split-signs.py SHEET --bottom 0.85 --mirror

Signs are read left to right, then top to bottom, in the game's order (rat, ox, tiger, ... boar; see --names).
Each one is written to frontend/public/art-private/signs/<sign>.png (git-ignored), where the game looks for it.

--bottom  where each square ends, as a share of the cell's height. Use it to leave out a caption under the hands.
--mirror  flip the pictures. Use it when the hands are seen from the front: the player's camera is a mirror, so
          the picture then looks like what they see of themselves.

Needs Pillow (pip install pillow).
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "frontend" / "public" / "art-private" / "signs"
SIGNS = "rat,ox,tiger,hare,dragon,snake,horse,ram,monkey,bird,dog,boar"
COLS = 4


def square(cell: Image.Image, bottom: float) -> Image.Image:
    """The full-width square of a cell that ends at `bottom` (a tall cell; a wide one is cut to its middle)."""
    w, h = cell.size
    size = min(w, round(h * bottom))
    y1 = round(h * bottom)
    x0 = (w - size) // 2
    return cell.crop((x0, y1 - size, x0 + size, y1))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("sheet", type=Path, help="the picture with all signs in a grid, 4 per row")
    parser.add_argument("--names", default=SIGNS, help="sign names in the sheet's order (default: the game's order)")
    parser.add_argument("--bottom", type=float, default=1.0, help="where each square ends, 0..1 of the cell's height")
    parser.add_argument("--mirror", action="store_true", help="flip each picture left to right")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="folder (default: art-private/signs)")
    parser.add_argument("--force", action="store_true", help="overwrite existing files")
    args = parser.parse_args()

    names = [n.strip() for n in args.names.split(",") if n.strip()]
    if sorted(names) != sorted(SIGNS.split(",")):
        print(f"--names must be the 12 signs, each once: {SIGNS}", file=sys.stderr)
        return 1
    if not 0 < args.bottom <= 1:
        print("--bottom must be between 0 and 1.", file=sys.stderr)
        return 1

    sheet = Image.open(args.sheet).convert("RGB")
    rows = len(names) // COLS
    w, h = sheet.width / COLS, sheet.height / rows
    args.out.mkdir(parents=True, exist_ok=True)
    for i, name in enumerate(names):
        out = args.out / f"{name}.png"
        if out.exists() and not args.force:
            print(f"skip {out.name} (exists; use --force to overwrite)")
            continue
        col, row = i % COLS, i // COLS
        cell = sheet.crop((round(col * w), round(row * h), round((col + 1) * w), round((row + 1) * h)))
        picture = square(cell, args.bottom)
        (ImageOps.mirror(picture) if args.mirror else picture).save(out)
        print(f"wrote {out.name}  {picture.width}x{picture.height}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
