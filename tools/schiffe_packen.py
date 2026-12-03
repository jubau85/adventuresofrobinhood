# Schiffe aus tools/schiffe_baukasten.py packen: je Schiff ein Bildbogen mit den acht Richtungen, zugeschnitten auf den
# Inhalt, die langen Schatten laufen weich aus (wie tools/staetten_packen.py). Schreibt ins Spiel:
#   assets/schiffe/<schiff>.webp
#   src/assets.js   SCHIFFE_ZELLEN (Bild -> [Bogen, x, y, Breite, Höhe]) und die Liste der Bögen (schiffbogen_*)
#   src/render.js   SCHIFFE_P5 (Fußpunkt = Schiffsmitte auf der Wasserlinie, in Weltpixeln, Maßstab)
#   python3 -I tools/schiffe_packen.py <render-ordner> [<weiterer-ordner> …]
# Bilder aus früheren Läufen, die in den neuen Ordnern fehlen, bleiben erhalten.
import sys, os, json, glob
from PIL import Image, ImageFilter
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_packen as EP

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = 3.0
OUT = os.path.join(ROOT, 'assets', 'schiffe')


def main(*quellen):
    os.makedirs(OUT, exist_ok=True)
    meta, herkunft = {}, {}
    for q in quellen:
        m = json.load(open(os.path.join(q, 'schiffe.json')))
        for k, v in m.items():
            if os.path.exists(os.path.join(q, k + '.png')): meta[k] = v; herkunft[k] = q
    altp = os.path.join(OUT, 'schiffe.json')
    alt = json.load(open(altp)) if os.path.exists(altp) else {}
    neue_gruppen = set(v['gruppe'] for v in meta.values())
    behalten = {k: v for k, v in alt.items() if v['zelle'][0] not in neue_gruppen}
    boegen, p5, neu_meta = {}, {}, {}
    for key, b in sorted(meta.items()):
        im = EP.schatten_kuerzen(Image.open(os.path.join(herkunft[key], key + '.png')).convert('RGBA'))
        # Zuschnitt auf den Inhalt; einzelne fast durchsichtige Punkte (Rauschen des Renderers) zählen nicht mit
        al = np.asarray(im.getchannel('A').point(lambda v: 255 if v > 6 else 0).filter(ImageFilter.MinFilter(3)))
        ys, xs = np.nonzero(al)
        if not len(xs): continue
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        im = im.crop((x0, y0, x1, y1))
        fx, fy = b['fuss']
        p5[key] = [round((fx - x0) / K, 2), round((fy - y0) / K, 2), round(1 / K, 4)]
        boegen.setdefault(b['gruppe'], []).append((key, im))
    zellen = {k: v['zelle'] for k, v in behalten.items()}
    p5.update({k: v['p5'] for k, v in behalten.items()})
    for gruppe, items in boegen.items():
        (W, Hh), pos = EP.shelf(items)
        sheet = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
        for name, im in items:
            sheet.alpha_composite(im, pos[name]); zellen[name] = [gruppe, pos[name][0], pos[name][1], im.width, im.height]
            neu_meta[name] = {'zelle': zellen[name], 'p5': p5[name]}
        sheet.save(os.path.join(OUT, gruppe + '.webp'), 'WEBP', quality=88, method=6)
    neu_meta.update(behalten)
    json.dump(neu_meta, open(altp, 'w'), indent=0)
    # Spiel: Zellen, Liste der Bögen, Fußpunkte
    a = os.path.join(ROOT, 'src', 'assets.js')
    EP.ersetze(a, r'^const SCHIFFE_ZELLEN = .*;$', 'const SCHIFFE_ZELLEN = ' + json.dumps(dict(sorted(zellen.items())), separators=(',', ':')) + ';')
    s = open(a, encoding='utf-8').read()
    i0 = s.index('  // Schiffe (tools/schiffe_packen.py)\n'); i1 = s.index('  // Ende Schiffe\n')
    liste = '  // Schiffe (tools/schiffe_packen.py)\n' + ''.join(f"  schiffbogen_{n}: 'assets/schiffe/{n}.webp',\n" for n in sorted(set(z[0] for z in zellen.values())))
    s = s[:i0] + liste + s[i1:]
    open(a, 'w', encoding='utf-8').write(s)
    r = os.path.join(ROOT, 'src', 'render.js')
    EP.ersetze(r, r'^const SCHIFFE_P5 = .*;$', 'const SCHIFFE_P5 = ' + json.dumps(dict(sorted(p5.items())), separators=(',', ':')) + ';')
    groesse = sum(os.path.getsize(f) for f in glob.glob(os.path.join(OUT, '*.webp')))
    print(len(zellen), 'Bilder in', len(set(z[0] for z in zellen.values())), 'Bögen,', round(groesse / 1e6, 2), 'MB')


if __name__ == '__main__':
    main(*sys.argv[1:])
