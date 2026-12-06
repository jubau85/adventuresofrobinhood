# Bauplätze der eigenen Burg aus tools/eigen_baukasten.py packen: je Platz ein Bildbogen mit allen Zuständen (heil,
# ausgebessert, abgebrannt, Winter, beim Acker Frühling und Herbst, beim Wachturm das Vordergrundbild), zugeschnitten
# auf den Inhalt; die langen Schatten laufen weich aus. Schreibt ins Spiel:
#   src/assets.js   EIGEN_ZELLEN (Bogen und Zelle je Bild; Baustellen, Turmbau und loses Baumaterial bleiben, sie kommen
#                   aus tools/baustelle_packen.py) und die Liste der Bögen (eigenbogen_*)
#   src/render.js   EIGEN_P5 (Fußpunkt je Bild in Weltpixeln) und EIGEN_FEUER (Rauch über der Brandstätte)
#   src/castle.js   EIGEN_PLATZ (Grundflächen, Pferche und Koppeln, Stellen für die Leute je Platz)
#   python3 -I tools/eigen_packen.py <render-ordner> [<weiterer-ordner> …]
import sys, os, json, glob, re
from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = 3.0


def schatten_kuerzen(im, rand=36, weich=80):
    a = np.asarray(im).copy(); al = a[..., 3].astype(np.float32)
    voll = al >= 240
    if not voll.any(): return im
    ys, xs = np.nonzero(voll); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    yy, xx = np.mgrid[0:al.shape[0], 0:al.shape[1]]
    d = np.hypot(np.maximum(0, np.maximum(x0 - xx, xx - x1)), np.maximum(0, np.maximum(y0 - yy, yy - y1)))
    f = np.clip(1 - (d - rand) / weich, 0, 1)
    a[..., 3] = np.where(al < 240, al * f, al).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def shelf(items, maxw=2400):
    items = sorted(items, key=lambda t: -t[1].height)
    x = y = rowh = 0; W = 0; pos = {}
    for name, im in items:
        if x + im.width > maxw: x = 0; y += rowh; rowh = 0
        pos[name] = (x, y); x += im.width; rowh = max(rowh, im.height); W = max(W, x)
    return (W, y + rowh), pos


def ersetze(pfad, muster, neu):
    s = open(pfad, encoding='utf-8').read()
    n = len(re.findall(muster, s, flags=re.M))
    if n != 1: raise SystemExit(f'{pfad}: {muster} {n}-mal gefunden')
    s = re.sub(muster, lambda m: neu, s, flags=re.M)
    open(pfad, 'w', encoding='utf-8').write(s)


def main(*quellen):
    # Mehrere Render-Ordner (parallel gerendert): Bilder und Plätze zusammenführen, je Bild der Ordner, aus dem es kommt
    meta, herkunft = {'bilder': {}, 'plaetze': {}}, {}
    for q in quellen:
        m = json.load(open(os.path.join(q, 'eigen_neu.json')))
        for k, v in m['bilder'].items(): meta['bilder'][k] = v; herkunft[k] = q
        meta['plaetze'].update(m['plaetze'])
    out = os.path.join(ROOT, 'assets', 'eigen')
    alt = json.load(open(os.path.join(out, 'eigen.json')))
    # Baustellen, Turmbau und lose Baustoffe kommen aus tools/baustelle_baukasten.py (tools/baustelle_packen.py) und bleiben
    behalten = {k: v for k, v in alt.items() if k.startswith(('baustelle', 'turmbau', 'bauholz', 'steinquader', 'materialhaufen', 'geruest', 'hebezeug', 'schild'))}
    alte_boegen = set(v['zelle'][0] for v in behalten.values())
    for f in glob.glob(os.path.join(out, '*.webp')):
        if os.path.basename(f)[:-5] not in alte_boegen: os.remove(f)
    boegen, p5, feuer, neu_meta = {}, {}, {}, {}
    for key, b in sorted(meta['bilder'].items()):
        for teil in ([key, key + '_vorn'] if b.get('vorn') else [key]):
            p = os.path.join(herkunft[key], teil + '.png')
            if not os.path.exists(p): continue
            im = schatten_kuerzen(Image.open(p).convert('RGBA'))
            al = np.asarray(im)[..., 3]
            ys, xs = np.nonzero(al > 3)
            if not len(xs): continue
            x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
            im = im.crop((x0, y0, x1, y1))
            fx, fy = b['fuss']
            p5[teil] = [round((fx - x0) / K, 2), round((fy - y0) / K, 2), round(1 / K, 4)]
            boegen.setdefault(b['platz'], []).append((teil, im))
        if b.get('feuer'): feuer[key] = b['feuer']
    zellen = {k: v['zelle'] for k, v in behalten.items()}
    for k, v in behalten.items():
        if k.startswith(('baustelle', 'turmbau')) and 'p5' in v: p5[k] = v['p5']
    for platz, items in boegen.items():
        (W, Hh), pos = shelf(items)
        sheet = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
        for name, im in items:
            sheet.alpha_composite(im, pos[name]); zellen[name] = [platz, pos[name][0], pos[name][1], im.width, im.height]
            neu_meta[name] = {'zelle': zellen[name], 'p5': p5[name]}
        sheet.save(os.path.join(out, platz + '.webp'), 'WEBP', quality=90, method=6)
    for k, v in behalten.items(): neu_meta[k] = v
    json.dump(neu_meta, open(os.path.join(out, 'eigen.json'), 'w'), indent=0)
    # Spiel: Zellen, Bögen, Fußpunkte, Feuerstellen, Plätze
    a = os.path.join(ROOT, 'src', 'assets.js')
    ersetze(a, r'^const EIGEN_ZELLEN = .*;$', 'const EIGEN_ZELLEN = ' + json.dumps(zellen, separators=(',', ':')) + ';')
    s = open(a, encoding='utf-8').read()
    i0 = s.index("  eigenbogen_"); i1 = s.index('  // Ende Paket 6')
    liste = ''.join(f"  eigenbogen_{n}: 'assets/eigen/{n}.webp',\n" for n in sorted(set(z[0] for z in zellen.values())))
    s = s[:i0] + liste + s[i1:]
    open(a, 'w', encoding='utf-8').write(s)
    r = os.path.join(ROOT, 'src', 'render.js')
    ersetze(r, r'^const EIGEN_P5 = .*;$', 'const EIGEN_P5 = ' + json.dumps(p5, separators=(',', ':')) + ';')
    ersetze(r, r'^const EIGEN_FEUER = .*;$', 'const EIGEN_FEUER = ' + json.dumps(feuer, separators=(',', ':')) + ';')
    c = os.path.join(ROOT, 'src', 'castle.js')
    alt_pl = json.loads(re.search(r'^const EIGEN_PLATZ = (.*);$', open(c, encoding='utf-8').read(), flags=re.M).group(1))
    plaetze = {k: v for k, v in alt_pl.items() if k.startswith(('baustelle', 'schild'))}
    plaetze.update(meta['plaetze'])
    ersetze(c, r'^const EIGEN_PLATZ = .*;$', 'const EIGEN_PLATZ = ' + json.dumps(plaetze, separators=(',', ':')) + ';')
    groesse = sum(os.path.getsize(os.path.join(out, n + '.webp')) for n in boegen)
    print(len(p5), 'Bilder in', len(boegen), 'Bögen,', round(groesse / 1e6, 1), 'MB')


if __name__ == '__main__':
    main(*sys.argv[1:])
