"""Turns console photos into the setup wizard's system art.

Usage: python3 -I scripts/system-photos.py <download folder> <out folder>

The download folder holds <system code>.<jpg|png> files and credits.tsv (code, Commons file
title, file page URL, license, artist). Each photo loses its plain white background, is trimmed
and scaled to fit 320 px, and is saved as <code>.webp next to a CREDITS.md built from the tsv.
"""

import csv
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

SIZE = 320
NEAR_WHITE = 253


def is_background(pixel):
    r, g, b, a = pixel
    return a < 16 or (r >= NEAR_WHITE and g >= NEAR_WHITE and b >= NEAR_WHITE)


def clear_background(image):
    """Makes the near-white region touching the edges transparent, leaving white parts inside."""
    image = image.convert("RGBA")
    width, height = image.size
    pixels = image.load()
    seen = bytearray(width * height)
    queue = deque()
    for x in range(width):
        queue.extend([(x, 0), (x, height - 1)])
    for y in range(height):
        queue.extend([(0, y), (width - 1, y)])
    while queue:
        x, y = queue.popleft()
        index = y * width + x
        if seen[index]:
            continue
        seen[index] = 1
        if not is_background(pixels[x, y]):
            continue
        pixels[x, y] = (255, 255, 255, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < width and 0 <= ny < height and not seen[ny * width + nx]:
                queue.append((nx, ny))
    # Pulls the edge in a pixel, so a photo shot on white keeps no light halo on a dark screen.
    image.putalpha(image.getchannel("A").filter(ImageFilter.MinFilter(3)))
    return image


def main(source, out):
    out.mkdir(parents=True, exist_ok=True)
    credits = list(csv.reader((source / "credits.tsv").open(), delimiter="\t"))
    lines = [
        "# System photos",
        "",
        "Photos of each system's hardware for the setup wizard, from Wikimedia Commons.",
        "`scripts/system-photos.py` cut out their backgrounds and resized them.",
        "",
    ]
    for row in credits:
        if len(row) < 5 or row[0] == "code":
            continue
        code, title, url, license_name, artist = row[:5]
        photo = next(source.glob(f"{code}.*"), None)
        if photo is None or photo.suffix == ".tsv":
            continue
        image = clear_background(Image.open(photo))
        image = image.crop(image.getbbox())
        image.thumbnail((SIZE, SIZE), Image.LANCZOS)
        image.save(out / f"{code}.webp", "WEBP", quality=85, method=6)
        lines.append(f"- `{code}.webp`: [{title}]({url}) by {artist}, {license_name}.")
    (out / "CREDITS.md").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
