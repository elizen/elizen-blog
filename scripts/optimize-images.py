#!/usr/bin/env python3
"""Generate responsive AVIF and WebP variants for public/images/ (originals untouched)."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
IMG_DIR = ROOT / "public" / "images"


def save_variant(src: Path, dst: Path, width: int | None, fmt: str, quality: int):
    with Image.open(src) as im:
        im = im.convert("RGB")
        if width and im.width > width:
            h = round(im.height * (width / im.width))
            im = im.resize((width, h), Image.Resampling.LANCZOS)
        if fmt == "AVIF":
            im.save(dst, format="AVIF", quality=quality, speed=4)
        elif fmt == "WEBP":
            im.save(dst, format="WEBP", quality=quality, method=6)
        else:
            raise ValueError(fmt)
    print(f"{dst.relative_to(IMG_DIR)!s:42s} {src.stat().st_size:7d}B -> {dst.stat().st_size:6d}B ({dst.stat().st_size/src.stat().st_size*100:4.1f}%)")


def main():
    # Hero mural (1520x612)
    mural = IMG_DIR / "home-mural.webp"
    save_variant(mural, IMG_DIR / "home-mural-760.avif", 760, "AVIF", 58)
    save_variant(mural, IMG_DIR / "home-mural-1520.avif", 1520, "AVIF", 58)
    save_variant(mural, IMG_DIR / "home-mural-760.webp", 760, "WEBP", 78)

    # Wormhole cover (960x1280)
    worm = IMG_DIR / "wormhole-dudu.webp"
    save_variant(worm, IMG_DIR / "wormhole-dudu-760.avif", 760, "AVIF", 56)
    save_variant(worm, IMG_DIR / "wormhole-dudu-960.avif", 960, "AVIF", 56)
    save_variant(worm, IMG_DIR / "wormhole-dudu-760.webp", 760, "WEBP", 78)

    # Single photo bleed
    walk = IMG_DIR / "photo" / "living-elsewhere-walk.webp"
    save_variant(walk, IMG_DIR / "photo" / "living-elsewhere-walk-880.avif", 880, "AVIF", 56)

    # Gallery plates
    for name in ("baiwangshan-01", "baiwangshan-02", "baiwangshan-03"):
        src = IMG_DIR / "gallery" / f"{name}.webp"
        save_variant(src, IMG_DIR / "gallery" / f"{name}.avif", None, "AVIF", 58)

    # Media artifacts (small posters / covers / album)
    for name in ("poster-juror2", "poster-severance", "cover-zhang-wang", "album-guokeyu"):
        src = IMG_DIR / "media" / f"{name}.webp"
        save_variant(src, IMG_DIR / "media" / f"{name}.avif", None, "AVIF", 60)


if __name__ == "__main__":
    main()
