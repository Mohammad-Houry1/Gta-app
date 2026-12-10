"""Draws The Crew's sunset-palms art: app icons, favicon, Android launcher
icons and the tall splash / sign-in background. Run: python scripts/make-art.py"""

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ANDROID = ROOT / "android-res"

SKY = [(26, 20, 30), (74, 28, 84), (192, 54, 120), (240, 120, 181), (255, 170, 110)]
SUN_TOP, SUN_BOTTOM = (255, 214, 120), (240, 96, 160)
SEA_TOP, SEA_BOTTOM = (60, 24, 78), (20, 14, 26)
PALM = (20, 12, 24)


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def ramp(stops, t):
    t = min(max(t, 0), 1) * (len(stops) - 1)
    i = min(int(t), len(stops) - 2)
    return lerp(stops[i], stops[i + 1], t - i)


def palm(draw, base_x, base_y, height, lean, scale):
    """A trunk curving by `lean`, crowned with drooping fronds."""
    top = (base_x + lean, base_y - height)
    ctrl = (base_x + lean * 0.15, base_y - height * 0.55)
    left, right = [], []
    steps = 40
    for i in range(steps + 1):
        t = i / steps
        x = (1 - t) ** 2 * base_x + 2 * (1 - t) * t * ctrl[0] + t * t * top[0]
        y = (1 - t) ** 2 * base_y + 2 * (1 - t) * t * ctrl[1] + t * t * top[1]
        width = scale * (14 - 8 * t)
        left.append((x - width, y))
        right.append((x + width, y))
    draw.polygon(left + right[::-1], fill=PALM)
    for angle in (-165, -140, -112, -80, -52, -25, 5, 200):
        rad = math.radians(angle)
        length = scale * (150 if -150 < angle < -20 else 125)
        upper, lower = [], []
        for i in range(25):
            t = i / 24
            droop = (t**2) * length * 0.55
            x = top[0] + math.cos(rad) * length * t
            y = top[1] + math.sin(rad) * length * t * 0.6 + droop
            width = scale * 16 * math.sin(math.pi * min(t * 1.15, 1))
            upper.append((x, y - width))
            lower.append((x, y + width * 0.6))
        draw.polygon(upper + lower[::-1], fill=PALM)
    draw.ellipse([top[0] - 9 * scale, top[1] - 9 * scale, top[0] + 9 * scale, top[1] + 9 * scale], fill=PALM)


def scene(width, height, horizon=0.66, sun_size=0.42, palms=True):
    """Sky gradient, striped sun on the horizon, dark sea and two palms."""
    image = Image.new("RGB", (width, height))
    draw = ImageDraw.Draw(image)
    line = round(height * horizon)
    for y in range(line):
        draw.line([(0, y), (width, y)], fill=ramp(SKY, y / line))
    sun_r = round(min(width, height) * sun_size / 2)
    cx, cy = width // 2, line
    sun = Image.new("RGB", (width, height))
    sun_draw = ImageDraw.Draw(sun)
    for y in range(cy - sun_r, cy + 1):
        t = (y - (cy - sun_r)) / sun_r
        sun_draw.line([(0, y), (width, y)], fill=lerp(SUN_TOP, SUN_BOTTOM, t))
    mask = Image.new("L", (width, height))
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.ellipse([cx - sun_r, cy - sun_r, cx + sun_r, cy + sun_r], fill=255)
    # Retro stripes cut through the lower half of the sun.
    stripes = 5
    for i in range(stripes):
        y = cy - sun_r * (0.08 + 0.5 * i / stripes)
        mask_draw.rectangle([0, y, width, y + sun_r * (0.02 + 0.012 * i)], fill=0)
    image.paste(sun, (0, 0), mask)
    for y in range(line, height):
        draw.line([(0, y), (width, y)], fill=lerp(SEA_TOP, SEA_BOTTOM, (y - line) / max(1, height - line)))
    # Sun glints on the water.
    for i in range(6):
        y = line + (height - line) * (0.08 + i * 0.12)
        half = sun_r * (0.8 - i * 0.12)
        draw.line([(cx - half, y), (cx + half, y)], fill=(240, 120, 181), width=max(1, round(height / 260)))
    if palms:
        unit = min(width, height) / 1024
        palm(draw, width * 0.2, height, height * 0.62, width * 0.07, unit * 2.2)
        palm(draw, width * 0.86, height, height * 0.5, -width * 0.05, unit * 1.8)
    return image


def save_icon(image, size, path):
    image.resize((size, size), Image.LANCZOS).save(path, optimize=True)


def main():
    icon = scene(2048, 2048).filter(ImageFilter.SMOOTH)
    save_icon(icon, 512, PUBLIC / "icon-512.png")
    save_icon(icon, 192, PUBLIC / "icon-192.png")
    save_icon(icon, 180, PUBLIC / "apple-touch-icon.png")
    icon.resize((64, 64), Image.LANCZOS).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

    # Tall art for the splash screen and the sign-in background.
    tall = scene(1080, 1920, horizon=0.62, sun_size=0.62)
    tall.save(PUBLIC / "splash.jpg", quality=84, optimize=True)

    # Android launcher icons (legacy and adaptive foreground) and splash.
    for folder, size in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        out = ANDROID / f"mipmap-{folder}"
        out.mkdir(parents=True, exist_ok=True)
        save_icon(icon, size, out / "ic_launcher.png")
        round_mask = Image.new("L", (size, size))
        ImageDraw.Draw(round_mask).ellipse([0, 0, size - 1, size - 1], fill=255)
        round_icon = icon.resize((size, size), Image.LANCZOS)
        round_icon.putalpha(round_mask)
        round_icon.save(out / "ic_launcher_round.png")
        save_icon(icon, round(size * 2.25), out / "ic_launcher_foreground.png")
    tall.resize((720, 1280), Image.LANCZOS).save(ANDROID / "splash.png", optimize=True)
    scene(1280, 720, horizon=0.62, sun_size=0.62).save(ANDROID / "splash-land.png", optimize=True)


if __name__ == "__main__":
    main()
