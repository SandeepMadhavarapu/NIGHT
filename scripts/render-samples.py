#!/usr/bin/env python3
"""Render high-contrast sample photos of discharge sheets and bottle labels."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "fixtures" / "photos"
FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"


def render_sheet(source: Path, dest: Path) -> None:
    text = source.read_text(encoding="utf8").strip("\n")
    font = ImageFont.truetype(FONT, 28)
    bold = ImageFont.truetype(BOLD, 28)
    lines = text.split("\n")
    width = 1400
    line_height = 42
    height = 80 + line_height * max(len(lines), 1) + 40
    image = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(image)
    y = 36
    for line in lines:
        face = bold if line.isupper() and line.strip() else font
        draw.text((40, y), line, fill="black", font=face)
        y += line_height
    dest.parent.mkdir(parents=True, exist_ok=True)
    image.save(dest, "PNG")


def render_bottle(label: str, dest: Path) -> None:
    font = ImageFont.truetype(BOLD, 42)
    image = Image.new("RGB", (900, 280), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((16, 16, 884, 264), outline="black", width=4)
    draw.text((48, 108), label, fill="black", font=font)
    dest.parent.mkdir(parents=True, exist_ok=True)
    image.save(dest, "PNG")


def main() -> None:
    render_sheet(ROOT / "fixtures/tuned/heart-night.txt", OUT / "heart-sheet.png")
    render_sheet(ROOT / "fixtures/held-out/unreadable.txt", OUT / "unreadable-sheet.png")
    render_bottle("FUROSEMIDE 20 MG", OUT / "furosemide-20.png")
    render_bottle("LISINOPRIL 10 MG", OUT / "lisinopril-10.png")
    render_bottle("METFORMIN 500 MG", OUT / "metformin-500.png")
    render_bottle("IBUPROFEN 200 MG", OUT / "ibuprofen-200.png")
    print(f"wrote sample photos to {OUT}")


if __name__ == "__main__":
    main()
