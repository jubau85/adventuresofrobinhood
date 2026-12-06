# Greifvogel-Bögen packen: die Bögen aus tools/greifvoegel.py (<ordner>/<vogel>.png und <ordner>/greifvoegel.json) auf
# BOGEN (zwei Drittel, wie die Tiere) verkleinern, als assets/tiere/<vogel>.webp ablegen und GREIF_BOGEN in
# src/greifvoegel.js schreiben: Zelle und Fußpunkt im gepackten Bogen, k (Figureneinheiten je Bildpunkt; 15,5 Einheiten
# je Meter), flug (Höhe der Leibesmitte über dem Fußpunkt in den Flugbildern) und unter (so weit hängt der Schwanz
# beim Sitzen unter die Füße), beides in Figureneinheiten.
#   python3 -I tools/greifvoegel_packen.py <ordner>
import json, os, re, sys
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOGEN = 0.66


def main():
    ordner = sys.argv[1]
    info = json.load(open(os.path.join(ordner, 'greifvoegel.json')))
    zeilen = []
    for key, d in info.items():
        cw, ch, ax, ay = d['zelle']
        ncol, nrow = len(d['posen']), 8
        im = Image.open(os.path.join(ordner, f'{key}.png')).convert('RGBA')
        assert im.size == (int(cw) * ncol, int(ch) * nrow), (key, im.size, cw, ch)
        nw, nh = round(cw * BOGEN), round(ch * BOGEN)
        neu = im.resize((nw * ncol, nh * nrow), Image.LANCZOS)
        neu.save(os.path.join(R, f'assets/tiere/{key}.webp'), 'WEBP', quality=90, method=6)
        nax, nay = round(ax * nw / cw, 1), round(ay * nh / ch, 1)
        k = round(d['k'] * cw / nw, 4)
        flug = round(d['flug_px'] * d['k'], 2)
        unter = round(d.get('unter_px', 0) * d['k'], 2)
        zeilen.append(f"  {key}: {{ zelle: [{nw}, {nh}, {nax}, {nay}], k: {k}, flug: {flug}, unter: {unter} }},")
        print(key, nw, nh, nax, nay, 'k', k, 'flug', flug, 'unter', unter, 'Spannweite', round(nw * k / 15.5, 2), 'm Zelle')
    p = os.path.join(R, 'src/greifvoegel.js')
    s = open(p).read()
    s, n = re.subn(r"(export const GREIF_BOGEN = \{\n)(.*?)(\n\};)", lambda m: m.group(1) + '\n'.join(zeilen) + m.group(3), s, count=1, flags=re.S)
    assert n == 1, 'GREIF_BOGEN'
    open(p, 'w').write(s)


main()
