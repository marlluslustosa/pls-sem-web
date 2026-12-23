"""Prepara as fontes do PDF de passos (public/fonts/) a partir das originais.

Uso: python3 scripts/fontes.py PASTA_TINOS PASTA_COUSINE
As pastas são os pacotes @expo-google-fonts/tinos e @expo-google-fonts/cousine
abertos (`npm pack`). As fontes são livres, sob a licença em public/fonts/OFL.txt.
Requer fonttools.
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

# Latim, grego e símbolos: os nomes de constructos são do usuário.
RANGES = [
    (0x20, 0x7E), (0xA0, 0x24F), (0x2B0, 0x36F), (0x370, 0x3FF), (0x1E00, 0x1EFF), (0x2000, 0x209F), (0x20A0, 0x20BF),
    (0x2100, 0x214F), (0x2190, 0x22FF), (0x2460, 0x2473), (0x25A0, 0x25FF), (0x2713, 0x2715),
]
tinos, cousine = Path(sys.argv[1]), Path(sys.argv[2])
out = Path(__file__).resolve().parent.parent / 'public' / 'fonts'
for source, name in [
    (tinos / '400Regular/Tinos_400Regular.ttf', 'Tinos-Regular'), (tinos / '700Bold/Tinos_700Bold.ttf', 'Tinos-Bold'),
    (tinos / '400Regular_Italic/Tinos_400Regular_Italic.ttf', 'Tinos-Italic'), (tinos / '700Bold_Italic/Tinos_700Bold_Italic.ttf', 'Tinos-BoldItalic'),
    (cousine / '400Regular/Cousine_400Regular.ttf', 'Cousine-Regular'),
]:
    font = TTFont(source)
    options = subset.Options(hinting=False, layout_features=['kern', 'liga', 'mark', 'mkmk', 'ccmp', 'locl'])
    s = subset.Subsetter(options)
    s.populate(unicodes=[c for a, b in RANGES for c in range(a, b + 1)])
    s.subset(font)
    # O hífen que não quebra usa o desenho do comum; ver `solid` em src/document/pdf.ts.
    for table in font['cmap'].tables:
        if 0x2D in table.cmap and 0x2011 in table.cmap:
            table.cmap[0x2010] = table.cmap[0x2011] = table.cmap[0x2D]
    font.save(out / f'{name}.ttf')
    print(name, (out / f'{name}.ttf').stat().st_size)
