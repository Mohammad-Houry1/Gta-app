"""Draws Monkee's art in the game-menu look the app's settings screen uses: a
plum-to-magenta gradient with soft palm silhouettes. Writes the app icons,
favicon, Android launcher icons and splash, and public/palms.png (the palms
the sign-in screen and web splash lay over a CSS gradient).
Run: python scripts/make-art.py"""

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ANDROID = ROOT / "android-res"

# The settings-menu colors in src/styles.css (--settings-top/mid/low/palm).
TOP, MID, LOW = (140, 72, 133), (99, 57, 105), (66, 40, 77)
PALM, PALM_DARK = (63, 37, 74), (44, 24, 52)
GLOW = (255, 176, 222)
STRIP = (2000, 1100)

# Palms on the strip as (x, trunk height, lean, frond length), in strip fractions.
FAR = [(0.06, 0.52, 0.012, 0.15), (0.28, 0.44, -0.005, 0.12), (0.56, 0.66, 0.01, 0.14), (0.97, 0.6, -0.015, 0.15)]
NEAR = [(0.72, 0.8, -0.022, 0.19), (0.88, 0.56, 0.018, 0.16), (0.44, 0.38, 0.008, 0.11)]


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def gradient(w, h):
    """Lightest at the top right, darkest at the bottom left, like the game menu
    (the CSS twin is linear-gradient(200deg, top, mid 45%, low) plus a glow)."""
    sw, sh = 64, max(2, round(64 * h / w))
    small = Image.new("RGB", (sw, sh))
    px = small.load()
    dx, dy = math.sin(math.radians(200)), -math.cos(math.radians(200))
    ends = [x * dx + y * dy for x in (0, w) for y in (0, h)]
    lo, hi = min(ends), max(ends)
    diag = math.hypot(w, h)
    for i in range(sw):
        for j in range(sh):
            x, y = (i + 0.5) / sw * w, (j + 0.5) / sh * h
            t = (x * dx + y * dy - lo) / (hi - lo)
            color = mix(TOP, MID, t / 0.45) if t < 0.45 else mix(MID, LOW, (t - 0.45) / 0.55)
            glow = max(0.0, 1 - math.hypot(x - 0.92 * w, y + 0.05 * h) / (0.6 * diag)) ** 2
            px[i, j] = mix(color, GLOW, 0.22 * glow)
    return small.resize((w, h), Image.BICUBIC)


def palm(draw, rnd, x, base, height, lean, crown):
    """A curved trunk and a crown of arching, feathery fronds with a few dead
    ones hanging below, drawn as hundreds of jittered leaflets so the blur
    turns them into the soft masses of the game's menu palms."""
    top = (x + lean, base - height)
    ctrl = (x + lean * 0.2, base - height * 0.6)
    left, right = [], []
    for i in range(31):
        t = i / 30
        px = (1 - t) ** 2 * x + 2 * (1 - t) * t * ctrl[0] + t * t * top[0]
        py = (1 - t) ** 2 * base + 2 * (1 - t) * t * ctrl[1] + t * t * top[1]
        half = height * (0.02 - 0.009 * t)
        left.append((px - half, py))
        right.append((px + half, py))
    draw.polygon(left + right[::-1], fill=255)
    fronds = [(-185 + 190 * i / 18 + rnd.uniform(-10, 10), 1.0) for i in range(19)]
    fronds += [(rnd.uniform(65, 115), 0.55) for _ in range(3)]
    for degrees, size in fronds:
        angle = math.radians(degrees)
        length = crown * size * rnd.uniform(0.8, 1.15)
        droop = rnd.uniform(0.6, 1.0) if size == 1.0 else 0.1

        def at(t, a=angle, l=length, d=droop):
            return (top[0] + math.cos(a) * l * t, top[1] + math.sin(a) * l * t + d * l * t * t)

        draw.line([at(k / 20) for k in range(21)], fill=255, width=max(1, round(length * 0.016)))
        for k in range(2, 46):
            t = k / 46
            sx, sy = at(t)
            tx, ty = math.cos(angle), math.sin(angle) + 2 * droop * t
            norm = math.hypot(tx, ty)
            tx, ty = tx / norm, ty / norm
            leaflet = length * 0.3 * math.sin(math.pi * min(t * 1.1, 1)) ** 0.7 * (1 - 0.35 * t)
            for side in (1, -1):
                # Forward along the frond, out to the side, and pulled down.
                spread = 0.75 + rnd.uniform(-0.25, 0.25)
                ux = tx * 0.6 - ty * side * spread
                uy = ty * 0.6 + tx * side * spread + rnd.uniform(0.5, 1.1)
                norm = math.hypot(ux, uy)
                reach = leaflet * rnd.uniform(0.75, 1.15)
                end = (sx + ux / norm * reach, sy + uy / norm * reach)
                draw.line([(sx, sy), end], fill=255, width=max(1, round(length * 0.009)))
    r = crown * 0.05
    draw.ellipse([top[0] - r, top[1] - r, top[0] + r, top[1] + r], fill=255)


def grove(w, h, near=PALM):
    """Two depths of palms on a transparent strip: hazy far ones, sharper near ones."""
    out = Image.new("RGBA", (w, h))
    for trees, color, alpha, blur, seed in ((FAR, PALM, 0.45, 9, 1), (NEAR, near, 0.85, 4.5, 2)):
        mask = Image.new("L", (w, h))
        draw = ImageDraw.Draw(mask)
        rnd = random.Random(seed)
        for x, height, lean, crown in trees:
            palm(draw, rnd, x * w, h * 1.02, height * h, lean * w, crown * w)
        mask = mask.filter(ImageFilter.GaussianBlur(blur * w / 2000))
        layer = Image.new("RGBA", (w, h), color + (0,))
        layer.putalpha(mask.point(lambda v, a=alpha: round(v * a)))
        out = Image.alpha_composite(out, layer)
    return out


def scene(w, h, strip, height=0.82, offset=0.06):
    """The gradient with the palms `height` of the screen tall, pinned bottom
    right and pushed `offset` past the right edge, as the sign-in CSS does."""
    image = gradient(w, h)
    sh = round(h * height)
    sw = round(strip.width * sh / strip.height)
    palms = strip.resize((sw, sh), Image.LANCZOS)
    image.paste(palms, (round(w + w * offset - sw), h - sh), palms)
    return image


def main():
    strip = grove(*STRIP)
    strip.resize((1400, 770), Image.LANCZOS).save(PUBLIC / "palms.png", optimize=True)

    icon = scene(1024, 1024, grove(*STRIP, near=PALM_DARK), height=0.82, offset=0.12)
    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
        icon.resize((size, size), Image.LANCZOS).save(PUBLIC / name, optimize=True)
    icon.resize((64, 64), Image.LANCZOS).save(
        PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)]
    )

    # Android launcher icons (legacy, round and adaptive foreground) and splash.
    for folder, size in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        out = ANDROID / f"mipmap-{folder}"
        out.mkdir(parents=True, exist_ok=True)
        icon.resize((size, size), Image.LANCZOS).save(out / "ic_launcher.png")
        round_mask = Image.new("L", (size, size))
        ImageDraw.Draw(round_mask).ellipse([0, 0, size - 1, size - 1], fill=255)
        round_icon = icon.resize((size, size), Image.LANCZOS)
        round_icon.putalpha(round_mask)
        round_icon.save(out / "ic_launcher_round.png")
        icon.resize((round(size * 2.25),) * 2, Image.LANCZOS).save(out / "ic_launcher_foreground.png")
    scene(720, 1280, strip).save(ANDROID / "splash.png", optimize=True)
    scene(1280, 720, strip).save(ANDROID / "splash-land.png", optimize=True)


if __name__ == "__main__":
    main()
