"""
Builds the two font files of the shop from the Noto Kufi Arabic TTF of
github.com/google/fonts (ronde 3, DESIGN.md, Typography).

    python scripts/fonts/subset.py <path to NotoKufiArabic[wght].ttf>

Source: https://github.com/google/fonts/raw/main/ofl/notokufiarabic/NotoKufiArabic%5Bwght%5D.ttf
Licence: SIL OFL 1.1, no Reserved Font Name (src/fonts/OFL.txt, same folder).

Why our own subset: the woff2 files Google serves have no U+202F, the narrow
no-break space between the thousands in "4 500 DA" (measured in ronde 0).
The TTF has it. Needs fontTools and brotli (pip install fonttools brotli).

Two files, so /fr never downloads Arabic:
- latin: Basic Latin, Latin-1, the French extras, U+202F and U+2212;
- arabic: the Arabic block and the joiners. Digits are not in it: they come
  from the latin file, so prices look the same in both languages.

The weight axis is cut to 400-700 (the two weights DESIGN.md uses) before
subsetting, which removes most of the variation data.
"""
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = Path(__file__).resolve().parents[2] / "src" / "fonts"

LATIN = (
    "U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+0304,U+0308,"
    "U+2009,U+200B-200F,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,"
    "U+202F,U+2039-203A,U+20AC,U+2122,U+2212,U+FEFF"
)
ARABIC = "U+0600-06FF,U+200C-200F,U+2E41"

# Shaping (Arabic joining forms, marks), kerning and tabular digits. Leaves
# out aalt, dlig, ordn and pnum: no browser turns them on by default.
FEATURES = ["ccmp", "locl", "init", "medi", "fina", "isol", "rlig", "rtlm", "liga", "calt", "tnum", "kern", "mark", "mkmk"]


def build(source: Path, unicodes: str, name: str) -> None:
    limited = instancer.instantiateVariableFont(TTFont(source), {"wght": (400, 700)})
    # Reload from bytes: subsetting the instancer's in-memory result fails on
    # its lazily loaded variation table.
    buffer = io.BytesIO()
    limited.save(buffer)
    buffer.seek(0)
    font = TTFont(buffer)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = FEATURES
    options.name_IDs = ["*"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(unicodes))
    subsetter.subset(font)
    target = OUT / name
    subset.save_font(font, str(target), options)
    cmap = font.getBestCmap()
    print(f"{target.name}: {target.stat().st_size} bytes, {len(cmap)} characters, U+202F {'yes' if 0x202F in cmap else 'NO'}")


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    source = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    build(source, LATIN, "noto-kufi-arabic-latin.woff2")
    build(source, ARABIC, "noto-kufi-arabic-arabic.woff2")


if __name__ == "__main__":
    main()
