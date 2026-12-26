#!/usr/bin/env python3
"""Subset local Latin web fonts into minimal WOFF2 files under public/fonts/."""
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "fonts"
OUT_DIR.mkdir(parents=True, exist_ok=True)

NEWSREADER_DIR = ROOT / "node_modules" / "@fontsource" / "newsreader" / "files"
MONO_DIR = ROOT / "node_modules" / "@fontsource" / "ibm-plex-mono" / "files"

JOBS = [
    (
        NEWSREADER_DIR / "newsreader-latin-400-normal.woff2",
        OUT_DIR / "newsreader-400.woff2",
        "U+0020-007E,U+00A9,U+00B7,U+2018-201D,U+2026,U+2190,U+2192,U+2197",
        "kern,liga",
    ),
    (
        NEWSREADER_DIR / "newsreader-latin-400-italic.woff2",
        OUT_DIR / "newsreader-400-italic.woff2",
        "U+0020-007E,U+00A9,U+00B7,U+2018-201D,U+2026,U+2190,U+2192,U+2197",
        "kern,liga",
    ),
    (
        NEWSREADER_DIR / "newsreader-latin-500-normal.woff2",
        OUT_DIR / "newsreader-500.woff2",
        "U+0020-007E,U+00A9,U+00B7,U+2018-201D,U+2026,U+2190,U+2192,U+2197",
        "kern,liga",
    ),
    (
        MONO_DIR / "ibm-plex-mono-latin-400-normal.woff2",
        OUT_DIR / "ibm-plex-mono-400.woff2",
        "U+0020-007E,U+00A9,U+00B7",
        "tnum",
    ),
]

total = 0
for src, dst, unicodes, features in JOBS:
    if not src.exists():
        raise FileNotFoundError(f"Missing source font: {src}")
    subprocess.run(
        [
            "pyftsubset",
            str(src),
            f"--output-file={dst}",
            f"--unicodes={unicodes}",
            "--flavor=woff2",
            f"--layout-features={features}",
            "--no-hinting",
            "--desubroutinize",
        ],
        check=True,
    )
    sz = dst.stat().st_size
    total += sz
    print(f"{dst.name:28s} {src.stat().st_size:7d}B -> {sz:6d}B ({sz/src.stat().st_size*100:4.1f}%)")

print(f"TOTAL subset fonts: {total}B ({total/1024:.1f} KB)")
