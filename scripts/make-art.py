"""Turns the art in art/ into every size the app needs: the web splash and
logo (WebP), PWA icons and favicon, and the Android launcher, launch and
notification icons. Run after changing anything in art/:
python scripts/make-art.py"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ART, PUBLIC, ANDROID = ROOT / "art", ROOT / "public", ROOT / "android-res"
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def circle_mask(size, scale=4):
    """An anti-aliased circle: drawn 4x larger, then scaled down."""
    big = Image.new("L", (size * scale, size * scale))
    ImageDraw.Draw(big).ellipse([0, 0, size * scale - 1, size * scale - 1], fill=255)
    return big.resize((size, size), Image.LANCZOS)


def main():
    for name in ("splash-portrait", "splash-wide"):
        art = Image.open(ART / f"{name}.jpg").convert("RGB")
        art.save(PUBLIC / f"{name}.webp", quality=86, method=6)
    Image.open(ART / "monkee-logo.png").convert("RGBA").save(
        PUBLIC / "monkee-logo.webp", quality=90, method=6
    )

    icon = Image.open(ART / "app-icon.png").convert("RGB")
    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
        icon.resize((size, size), Image.LANCZOS).save(PUBLIC / name, optimize=True)
    icon.save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

    # Android: launcher icons (legacy, round, adaptive 108dp foreground) and
    # the white status-bar icon push notifications use (24dp).
    note = Image.open(ART / "notification-icon.png").convert("RGBA")
    for folder, scale in DENSITIES.items():
        size = round(48 * scale)
        mipmap = ANDROID / f"mipmap-{folder}"
        mipmap.mkdir(parents=True, exist_ok=True)
        icon.resize((size, size), Image.LANCZOS).save(mipmap / "ic_launcher.png")
        round_icon = icon.resize((size, size), Image.LANCZOS)
        round_icon.putalpha(circle_mask(size))
        round_icon.save(mipmap / "ic_launcher_round.png")
        icon.resize((round(108 * scale),) * 2, Image.LANCZOS).save(mipmap / "ic_launcher_foreground.png")
        drawable = ANDROID / f"drawable-{folder}"
        drawable.mkdir(parents=True, exist_ok=True)
        note.resize((round(24 * scale),) * 2, Image.LANCZOS).save(drawable / "ic_stat_monkee.png")

    # Android 12+ launch icon: 288dp, shown inside a 192dp circle. Made at 4x
    # (1152px) in drawable-nodpi so the system only ever scales it down.
    splash_icon = Image.new("RGBA", (1152, 1152))
    art = icon.resize((768, 768), Image.LANCZOS)
    art.putalpha(circle_mask(768))
    splash_icon.paste(art, (192, 192), art)
    (ANDROID / "drawable-nodpi").mkdir(parents=True, exist_ok=True)
    splash_icon.save(ANDROID / "drawable-nodpi" / "splash_icon.png", optimize=True)

    # Colors for the launch gradient and PWA background, from the splash art.
    portrait = Image.open(ART / "splash-portrait.jpg").convert("RGB")
    for label, box in (("top", (0, 0, 1290, 280)), ("middle", (0, 1260, 1290, 1540)), ("bottom", (0, 2516, 1290, 2796))):
        r, g, b = portrait.crop(box).resize((1, 1), Image.LANCZOS).getpixel((0, 0))
        print(f"{label}: #{r:02X}{g:02X}{b:02X}")


if __name__ == "__main__":
    main()
