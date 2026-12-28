"""Run python icons/render.py after installing Pillow and resvg-py."""
from io import BytesIO
from pathlib import Path

from PIL import Image
from resvg_py import svg_to_bytes

HERE = Path(__file__).resolve().parent


def render(size):
    # Chrome requests a 96 px artwork area inside the 128 px store icon.
    width = 96 if size == 128 else size
    source = "icon-small.svg" if size == 16 else "icon.svg"
    svg = (HERE / source).read_text(encoding="utf-8")
    png = svg_to_bytes(svg_string=svg, width=width * 8, height=width * 8)
    art = Image.open(BytesIO(png)).convert("RGBA").resize((width, width), Image.LANCZOS)
    image = Image.new("RGBA", (size, size))
    inset = (size - width) // 2
    image.paste(art, (inset, inset))
    return image


if __name__ == "__main__":
    for size in (16, 48, 128):
        render(size).save(HERE / f"icon{size}.png")
