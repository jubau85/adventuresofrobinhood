# Baustellen aus tools/baustelle_baukasten.py in die Bögen der eigenen Burg packen, ohne die Gebäude anzufassen:
#   baustelle[_hof]_1 … _3 je ein Bogen (heil und Winter), turmbau_1 … _3 ein Bogen, alles Lose (Gerüstfelder,
#   Steinquader, Bauholz, Materialhaufen, Hebezeug, Bauschild) im Bogen „lose“. Die gemalten Absteckungen, Baustellen und
#   Baustoffe aus Paket 6 fallen weg. Schreibt:
#   assets/eigen/<bogen>.webp, assets/eigen/eigen.json
#   src/assets.js   EIGEN_ZELLEN und die Liste der Bögen (eigenbogen_*)
#   src/render.js   EIGEN_P5 (Baustellen, Turmbau) und P5 der losen Teile (eigen_<name>)
#   src/castle.js   EIGEN_PLATZ (Stellen für die Arbeiter, Bauschild: Mitte des Bretts)
#   python3 -I tools/baustelle_packen.py <render-ordner>
import sys, os, json, re
from PIL import Image
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eigen_packen import schatten_kuerzen, shelf, ersetze

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = 3.0
ALT = ('absteckung', 'baustelle', 'bauholz', 'steinquader', 'materialhaufen', 'bauplatz_schild')


def bogen_von(name):
    if name.startswith('baustelle'): return re.sub(r'_winter$', '', name)
    if name.startswith('turmbau'): return 'turmbau'
    return 'lose'


def main(quelle):
    meta = json.load(open(os.path.join(quelle, 'eigen_neu.json')))
    out = os.path.join(ROOT, 'assets', 'eigen')
    alt = json.load(open(os.path.join(out, 'eigen.json')))
    weg = {k for k in alt if k.startswith(ALT)}
    alte_boegen = {alt[k]['zelle'][0] for k in weg}
    boegen, p5 = {}, {}
    for key, b in sorted(meta['bilder'].items()):
        p = os.path.join(quelle, key + '.png')
        im = schatten_kuerzen(Image.open(p).convert('RGBA'), rand=24, weich=50)
        al = np.asarray(im)[..., 3]
        ys, xs = np.nonzero(al > 3)
        if not len(xs): print('leer', key); continue
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        im = im.crop((x0, y0, x1, y1))
        fx, fy = b['fuss']
        p5[key] = [round((fx - x0) / K, 2), round((fy - y0) / K, 2), round(1 / K, 4)]
        boegen.setdefault(bogen_von(key), []).append((key, im))
    neu = {}
    for bogen, items in boegen.items():
        (W, Hh), pos = shelf(items)
        sheet = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
        for name, im in items:
            sheet.alpha_composite(im, pos[name])
            neu[name] = {'zelle': [bogen, pos[name][0], pos[name][1], im.width, im.height], 'p5': p5[name]}
        sheet.save(os.path.join(out, bogen + '.webp'), 'WEBP', quality=90, method=6)
    for b in alte_boegen - set(boegen):
        f = os.path.join(out, b + '.webp')
        if os.path.exists(f): os.remove(f)
    ges = {k: v for k, v in alt.items() if k not in weg}
    ges.update(neu)
    json.dump(ges, open(os.path.join(out, 'eigen.json'), 'w'), indent=0)
    # assets.js: Zellen und Bögen
    a = os.path.join(ROOT, 'src', 'assets.js')
    s = open(a, encoding='utf-8').read()
    m = re.search(r'^const EIGEN_ZELLEN = (.*);$', s, flags=re.M)
    zellen = json.loads(m.group(1))
    zellen = {k: v for k, v in zellen.items() if not k.startswith(ALT)}
    zellen.update({k: v['zelle'] for k, v in neu.items()})
    zellen = dict(sorted(zellen.items()))
    ersetze(a, r'^const EIGEN_ZELLEN = .*;$', 'const EIGEN_ZELLEN = ' + json.dumps(zellen, separators=(',', ':')) + ';')
    s = open(a, encoding='utf-8').read()
    i0 = s.index("  eigenbogen_"); i1 = s.index('  // Ende Paket 6')
    liste = ''.join(f"  eigenbogen_{n}: 'assets/eigen/{n}.webp',\n" for n in sorted(set(z[0] for z in zellen.values())))
    open(a, 'w', encoding='utf-8').write(s[:i0] + liste + s[i1:])
    # render.js: Fußpunkte der Baustellen und des Turmbaus in EIGEN_P5, die losen Teile in P5
    r = os.path.join(ROOT, 'src', 'render.js')
    s = open(r, encoding='utf-8').read()
    m = re.search(r'^const EIGEN_P5 = (.*);$', s, flags=re.M)
    ep5 = json.loads(m.group(1))
    ep5 = {k: v for k, v in ep5.items() if not k.startswith(('baustelle', 'turmbau'))}
    ep5.update({k: v for k, v in p5.items() if bogen_von(k) != 'lose'})
    ersetze(r, r'^const EIGEN_P5 = .*;$', 'const EIGEN_P5 = ' + json.dumps(ep5, separators=(',', ':')) + ';')
    lose = {'eigen_' + k: v for k, v in sorted(p5.items()) if bogen_von(k) == 'lose'}
    ersetze(r, r'^Object\.assign\(P5, \{"eigen_.*\}\);$', 'Object.assign(P5, ' + json.dumps(lose, separators=(',', ':')) + ');')
    # castle.js: Stellen (Arbeiter, Bauschild)
    c = os.path.join(ROOT, 'src', 'castle.js')
    s = open(c, encoding='utf-8').read()
    m = re.search(r'^const EIGEN_PLATZ = (.*);$', s, flags=re.M)
    pl = json.loads(m.group(1))
    pl = {k: v for k, v in pl.items() if not k.startswith(('baustelle', 'turmbau', 'schild'))}
    for k, v in meta['plaetze'].items():
        if k.startswith(('baustelle', 'schild')): pl[k] = v
    ersetze(c, r'^const EIGEN_PLATZ = .*;$', 'const EIGEN_PLATZ = ' + json.dumps(pl, separators=(',', ':')) + ';')
    groesse = sum(os.path.getsize(os.path.join(out, n + '.webp')) for n in boegen)
    print(len(p5), 'Bilder in', len(boegen), 'Bögen,', round(groesse / 1e6, 2), 'MB; entfernt:', sorted(alte_boegen - set(boegen)))


if __name__ == '__main__':
    main(sys.argv[1])
