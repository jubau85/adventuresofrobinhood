# Tierbögen packen: die Bögen aus tools/tiere.py (<ordner>/<tier>.png und <ordner>/tiere.json) auf BOGEN (zwei Drittel)
# verkleinern, als assets/tiere/<tier>.webp ablegen und TIER (Zelle, Fußpunkt) und TIER_K (Maßstab) in src/render.js
# eintragen. Der Maßstab folgt aus tiere.py (15,5 Einheiten je Meter) und wird je Tier vergrößert (--gross katze=1.25)
# oder so gewählt, dass das stehende Tier eine bestimmte Höhe in Spieleinheiten hat (--hoehe schaf=15.0); so behalten
# neu gebaute Tiere die Größe der gemalten, die sie ersetzen.
#   python3 -I tools/tiere_packen.py <ordner> [--gross katze=1.25,hase=1.25] [--hoehe schaf=15,kuh=25.1] [--k-behalten 1]
# --k-behalten 1: den Maßstab (TIER_K) eines schon eingetragenen Tiers nicht neu rechnen (beim erneuten Rendern mit
# gleichem px_m, z. B. als 14 statt 6 Spalten mit dem Schrittzyklus); nur Zelle und Fußpunkt werden neu eingetragen.
# Die 3D-Nahansicht (tools/tiere3d_packen.py) rechnet mit demselben BOGEN.
import json, os, re, sys
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOGEN = 0.66


def liste(s):
    return {k: float(v) for k, v in (x.split('=') for x in s.split(',') if x)} if s else {}


def main():
    a = sys.argv[1:]
    ordner = a[0]
    opt = {a[i][2:]: a[i + 1] for i in range(1, len(a) - 1, 2) if a[i].startswith('--')}
    gross, hoehe = liste(opt.get('gross')), liste(opt.get('hoehe'))
    behalten = opt.get('k-behalten') == '1'
    info = json.load(open(os.path.join(ordner, 'tiere.json')))
    p = os.path.join(R, 'src/render.js')
    s = open(p).read()
    for key, d in info.items():
        cw, ch, ax, ay = d['zelle']
        sp = d.get('spalten', 6)
        im = Image.open(os.path.join(ordner, f'{key}.png')).convert('RGBA')
        assert im.size == (int(cw) * sp, int(ch) * 2), (key, im.size, cw, ch, sp)
        nw, nh = round(cw * BOGEN), round(ch * BOGEN)
        neu = im.resize((nw * sp, nh * 2), Image.LANCZOS)
        neu.save(os.path.join(R, f'assets/tiere/{key}.webp'), 'WEBP', quality=90, method=6)
        nax, nay = round(ax * nw / cw, 1), round(ay * nh / ch, 1)
        if key in hoehe:
            # Höhe des stehenden Tiers (erste Zelle, von vorn) im verkleinerten Bogen
            bb = neu.crop((0, 0, nw, nh)).getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
            k = hoehe[key] / (nay - bb[1])
        else:
            k = d['k'] * cw / nw * gross.get(key, 1.0)
        k = round(k, 4)
        alt = re.search(rf"const TIER_K = \{{[^}}]*'{key}':([\d.]+)", s)
        if behalten and alt and key not in hoehe and key not in gross: k = float(alt.group(1))
        zelle = f"'{key}':[{nw},{nh},{nax},{nay}]"
        s, n = re.subn(rf"'{key}':\[[\d.]+,[\d.]+,[\d.]+,[\d.]+\]", zelle, s, count=1)
        assert n == 1, ('TIER', key)
        s, n = re.subn(rf"('{key}':)[\d.]+(?=[,}}])", rf"\g<1>{k}", s, count=1)
        assert n == 1, ('TIER_K', key)
        print(key, zelle, 'K', k, 'Einheiten je Meter', round(k * d['px_m'] * nw / cw, 2))
    open(p, 'w').write(s)


main()
