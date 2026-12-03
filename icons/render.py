"""Renders icon16/48/128.png from the shapes in icon.svg / icon-small.svg (no SVG library needed).

    python icons/render.py

Each icon is drawn 8x larger and scaled down, which gives smooth edges. Keep the numbers here in
step with the SVG files (both use a 96 x 96 grid).
"""
import math
import pathlib

from PIL import Image, ImageChops, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
# The palette in content/theme.js
PLUM, ROSE, CORAL, CREAM = (76, 30, 79), (244, 65, 116), (250, 126, 97), (254, 225, 199)
SUNSET = [(0, PLUM), (0.55, ROSE), (1, CORAL)]  # the page's gradient stops
GRAD_VEC = (0.45, 1)  # gradient direction in the page's box (SVG x2, y2)
SS = 8  # supersampling factor

# icon.svg (48 and 128 px) and icon-small.svg (16 px: whole-pixel strokes, simpler mesh)
FULL = dict(
    box=(16, 8, 78, 92), fold_x=56, fold=22, corner=4,
    lines=[((26, 42), (48, 42)), ((26, 54), (40, 54))], line_w=4,
    handle=((79, 81), (90, 92), 7), c=(62, 64), halo=26, r=22, rim=4, mesh_r=19, mesh_w=2.2,
    mesh=[50, 56, 62, 68, 74], mesh_h=[52, 58, 64, 70, 76],
)
SMALL = dict(
    box=(14, 6, 78, 93), fold_x=56, fold=22, corner=4,
    lines=[((27, 42), (39, 42))], line_w=6,
    handle=((81, 81), (87, 87), 12), c=(63, 63), halo=30, r=21, rim=6, mesh_r=18, mesh_w=6,
    mesh=[57, 69], mesh_h=[57, 69],
)


def arc(cx, cy, r, a0, a1, n=10):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def page_outline(spec):
    """The page with its cut corner and rounded corners, as in the SVG path."""
    x0, y0, x1, y1 = spec['box']
    r, fx = spec['corner'], spec['fold_x']
    return (arc(x0 + r, y0 + r, r, 180, 270) + [(fx, y0), (x1, y0 + spec['fold'])]
            + arc(x1 - r, y1 - r, r, 0, 90) + arc(x0 + r, y1 - r, r, 90, 180))


def fold_outline(spec):
    x0, y0, x1, _ = spec['box']
    fx, f = spec['fold_x'], spec['fold']
    return [(fx, y0)] + arc(fx + 4, y0 + f - 4, 4, 180, 90) + [(x1, y0 + f)]


def sunset_color(t):
    t = min(max(t, 0), 1)
    for (o0, c0), (o1, c1) in zip(SUNSET, SUNSET[1:]):
        if t <= o1:
            u = (t - o0) / (o1 - o0)
            return tuple(round(a + (b - a) * u) for a, b in zip(c0, c1)) + (255,)
    return SUNSET[-1][1] + (255,)


def gradient(spec, px):
    """The page's gradient over the whole canvas, like SVG's objectBoundingBox linearGradient."""
    x0, y0, x1, y1 = spec['box']
    gx, gy = GRAD_VEC
    norm = gx * gx + gy * gy
    k = px / 96
    lut = [sunset_color(i / 255) for i in range(256)]
    data = []
    for Y in range(px):
        v = ((Y + 0.5) / k - y0) / (y1 - y0)
        for X in range(px):
            u = ((X + 0.5) / k - x0) / (x1 - x0)
            t = (gx * u + gy * v) / norm
            data.append(lut[min(max(round(t * 255), 0), 255)])
    img = Image.new('RGBA', (px, px))
    img.putdata(data)
    return img


def render(spec, size):
    px = size * SS
    k = px / 96
    P = lambda pt: (pt[0] * k, pt[1] * k)
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def line(pts, w, color):
        pts = [P(p) for p in pts]
        d.line(pts, fill=color, width=round(w * k), joint='curve')
        for x, y in (pts[0], pts[-1]):  # round caps
            rr = w * k / 2
            d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=color)

    def circle(r, **kw):
        cx, cy = P(spec['c'])
        d.ellipse((cx - r * k, cy - r * k, cx + r * k, cy + r * k), **kw)

    # sunset page, then its cream fold and text lines
    page = Image.new('L', img.size, 0)
    ImageDraw.Draw(page).polygon([P(p) for p in page_outline(spec)], fill=255)
    img.paste(gradient(spec, px), (0, 0), page)
    d.polygon([P(p) for p in fold_outline(spec)], fill=CREAM)
    for a, b in spec['lines']:
        line([a, b], spec['line_w'], CREAM)

    # sieve: coral handle, cream disc (its edge is the halo), plum mesh and rim
    a, b, w = spec['handle']
    line([a, b], w, CORAL)
    circle(spec['halo'], fill=CREAM)
    mesh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    md = ImageDraw.Draw(mesh)
    mw = round(spec['mesh_w'] * k)
    for x in spec['mesh']:
        md.line([P((x, 30)), P((x, 96))], fill=PLUM, width=mw)
    for y in spec['mesh_h']:
        md.line([P((30, y)), P((96, y))], fill=PLUM, width=mw)
    mask = Image.new('L', img.size, 0)
    cx, cy = P(spec['c'])
    rr = spec['mesh_r'] * k
    ImageDraw.Draw(mask).ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=255)
    img.paste(mesh, (0, 0), ImageChops.multiply(mesh.getchannel('A'), mask))
    circle(spec['r'] + spec['rim'] / 2, outline=PLUM, width=round(spec['rim'] * k))
    return img.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    for size, spec in ((16, SMALL), (48, FULL), (128, FULL)):
        render(spec, size).save(HERE / f'icon{size}.png')
        print(f'icon{size}.png')
