# Cuts M PLUS Rounded 1c down to the characters Japanese text uses (Docs/languages.md).
# Run after changing src/locales/ja.json, with the original font from
# https://github.com/google/fonts/tree/main/ofl/mplusrounded1c :
#   pip install fonttools brotli
#   python tools/subset-ja-font.py MPLUSRounded1c-ExtraBold.ttf
import json
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent


def texts(value):
    if isinstance(value, str):
        yield value
    else:
        for entry in value.values() if isinstance(value, dict) else value:
            yield from texts(entry)


wanted = set(''.join(texts(json.loads((root / 'src/locales/ja.json').read_text(encoding='utf-8')))) + '日本語')
wanted |= {chr(code) for code in (*range(0x3041, 0x3097), *range(0x30A1, 0x30FD))}
wanted = {char for char in wanted if ord(char) >= 0x3000}
font = TTFont(sys.argv[1])
missing = sorted(wanted - {chr(code) for code in font.getBestCmap()})
if missing:
    print('not in the font:', ''.join(missing))
options = subset.Options(flavor='woff2', layout_features=['kern', 'palt', 'liga'])
cut = subset.Subsetter(options)
cut.populate(unicodes=[ord(char) for char in wanted])
cut.subset(font)
out = root / 'public/fonts/MPLUSRounded1c-ja.woff2'
subset.save_font(font, str(out), options)
(root / 'tools/ja-font-chars.txt').write_text(''.join(sorted(wanted)), encoding='utf-8')
print(len(wanted), 'characters', out.stat().st_size // 1024, 'KB')
