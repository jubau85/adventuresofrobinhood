# Kleinkram am Boden aus tools/bodenkram.py packen: ein Bildbogen, jedes Ding zugeschnitten und auf zwei Bildpunkte je
# Weltpixel verkleinert (die Bodenstücke werden höchstens in Weltgröße gezeichnet, mehr wäre nur Ballast). Schreibt:
#   assets/boden/kram.webp
#   src/assets.js   BODENKRAM_ZELLEN (Bild -> [Bogen, x, y, Breite, Höhe])
#   src/render.js   BODENKRAM_P5 (Fußpunkt je Bild in Weltpixeln, Maßstab)
#   python3 -I tools/bodenkram_packen.py <render-ordner>
import sys, os, json
from PIL import Image
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_packen as EP

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K_IN, K_OUT = 3.0, 2.0


def main(q):
    meta = json.load(open(os.path.join(q, 'bodenkram.json')))
    items, p5 = [], {}
    f = K_OUT / K_IN
    for key, b in sorted(meta.items()):
        p = os.path.join(q, key + '.png')
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGBA')
        im = EP.schatten_kuerzen(im, rand=10, weich=24)
        al = np.asarray(im)[..., 3]
        ys, xs = np.nonzero(al > 6)
        if not len(xs): continue
        x0, y0, x1, y1 = max(0, xs.min() - 2), max(0, ys.min() - 2), min(im.width, xs.max() + 3), min(im.height, ys.max() + 3)
        im = im.crop((x0, y0, x1, y1))
        im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
        fx, fy = b['fuss']
        p5[key] = [round((fx - x0) / K_IN, 2), round((fy - y0) / K_IN, 2), round(1 / K_OUT, 4)]
        items.append((key, im))
    (W, Hh), pos = EP.shelf(items, maxw=1024)
    sheet = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
    zellen = {}
    for name, im in items:
        sheet.alpha_composite(im, pos[name]); zellen[name] = ['kram', pos[name][0], pos[name][1], im.width, im.height]
    out = os.path.join(ROOT, 'assets', 'boden', 'kram.webp')
    sheet.save(out, 'WEBP', quality=88, method=6)
    EP.ersetze(os.path.join(ROOT, 'src', 'assets.js'), r'^const BODENKRAM_ZELLEN = .*;$',
               'const BODENKRAM_ZELLEN = ' + json.dumps(dict(sorted(zellen.items())), separators=(',', ':')) + ';')
    EP.ersetze(os.path.join(ROOT, 'src', 'render.js'), r'^const BODENKRAM_P5 = .*;$',
               'const BODENKRAM_P5 = ' + json.dumps(dict(sorted(p5.items())), separators=(',', ':')) + ';')
    print(len(zellen), 'Bilder,', W, 'x', Hh, ',', round(os.path.getsize(out) / 1024), 'KB')


if __name__ == '__main__':
    main(sys.argv[1])
