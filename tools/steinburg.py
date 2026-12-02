# Steinburg-Baukasten (im Stil von Rochester Castle) einlesen: Ringmauer gerade (x, y, je innen mit Wehrgang und
# außen), acht Ecken mit Zinnenpfeiler, eckiger Mauerturm, Torhaus (x, y) und der Donjon (3 × 3 Felder, Vorbau mit
# Außentreppe nach sw), je Sommer und, sobald geliefert, Winter und zwei Schadensstufen (auch im Winter).
#   python3 -I tools/steinburg.py <assets-ordner> <entpackter-teil> [<weiterer-teil> ...]
# Wie tools/holzburg.py: Die Bilder kommen in vierfacher Größe (ein Feld = 256 × 128 px); steinburg.json nennt je Teil
# den Fußpunkt = untere Ecke des Feldes (beim Donjon die untere Ecke seiner 3 × 3 Felder). Das Spiel setzt jedes Teil
# auf die Mitte seines (beim Donjon: seines unteren) Feldes, die liegt ein halbes Feld (16 Weltpixel) höher.
# Ausgabe mit 3 Bildpunkten je Weltpixel in Bögen unter assets/steinburg/ (heil, heil_winter, schaden,
# schaden_winter, je nachdem, was geliefert ist), dazu sb.json. Druckt SB_ZELLEN und SB_P5 für den Code.
import sys, os, json, glob
from PIL import Image

SRC_K, OUT_K = 4.0, 3.0


def schatten_kuerzen(im, rand=40, weich=90):
    """Gerenderte Teile werfen lange Schatten (Türme bis an den Bildrand). Halbdurchsichtige Bildpunkte (Schatten) außerhalb
    des Bauwerks laufen ab rand Bildpunkten über weich Bildpunkte aus; das Bauwerk selbst (Alpha ≥ 240) bleibt."""
    import numpy as np
    a = np.asarray(im).copy(); al = a[..., 3].astype(np.float32)
    voll = al >= 240
    if not voll.any(): return im
    ys, xs = np.nonzero(voll); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    yy, xx = np.mgrid[0:al.shape[0], 0:al.shape[1]]
    d = np.hypot(np.maximum(0, np.maximum(x0 - xx, xx - x1)), np.maximum(0, np.maximum(y0 - yy, yy - y1)))
    f = np.clip(1 - (d - rand) / weich, 0, 1)
    a[..., 3] = np.where(al < 240, al * f, al).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def shelf(items, maxw=2048):
    items = sorted(items, key=lambda t: -t[1].height)
    x = y = rowh = 0; W = 0; pos = {}
    for name, im in items:
        if x + im.width > maxw: x = 0; y += rowh; rowh = 0
        pos[name] = (x, y); x += im.width; rowh = max(rowh, im.height); W = max(W, x)
    return (W, y + rowh), pos


def main(assets, parts):
    out = os.path.join(assets, 'steinburg'); os.makedirs(out, exist_ok=True)
    for f in glob.glob(os.path.join(out, '*.webp')): os.remove(f)
    teile = {}
    for part in parts:
        for j in glob.glob(os.path.join(part, '**', 'steinburg.json'), recursive=True): teile.update(json.load(open(j))['teile'])
    k = OUT_K / SRC_K
    sheets, meta, seen = {}, {}, set()
    for part in parts:
        for p in sorted(glob.glob(os.path.join(part, '**', '*.png'), recursive=True)):
            name = os.path.basename(p)[:-4]
            if name in seen: continue
            seen.add(name)
            base = name
            for suf in ('_schaden_1_winter', '_schaden_2_winter', '_schaden_1', '_schaden_2', '_winter'):
                if base.endswith(suf): base = base[:-len(suf)]; break
            # eigener Fußpunkt je Fassung (tools/burg_baukasten.py), sonst der des Teils
            t = teile.get(name) or teile.get(base)
            if not t: print('ohne Anker:', name); continue
            fx, fy = t['fuss']
            im = schatten_kuerzen(Image.open(p).convert('RGBA'))
            # auf den Inhalt zuschneiden (gerenderte Teile haben leeren Rand), der Fußpunkt rückt mit
            bb = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox()
            if bb:
                x0, y0 = max(0, bb[0] - 2), max(0, bb[1] - 2)
                im = im.crop((x0, y0, min(im.width, bb[2] + 2), min(im.height, bb[3] + 2))); fx, fy = fx - x0, fy - y0
            w, h = im.size
            small = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
            sheet = ('schaden' if '_schaden_' in name else 'heil') + ('_winter' if name.endswith('_winter') else '')
            sheets.setdefault(sheet, []).append((name, small))
            meta[name] = {'anker': [round(fx / SRC_K, 2), round(fy / SRC_K - 16, 2), round(1 / OUT_K, 4)], 'bogen': sheet}
    for sheet, items in sheets.items():
        (W, H), pos = shelf(items)
        atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        for name, im in items:
            atlas.paste(im, pos[name]); meta[name]['zelle'] = [sheet, pos[name][0], pos[name][1], im.width, im.height]
        atlas.save(os.path.join(out, sheet + '.webp'), 'WEBP', quality=84, method=6)
        print(sheet, (W, H), len(items), 'Bilder')
    json.dump(meta, open(os.path.join(out, 'sb.json'), 'w'), indent=1, ensure_ascii=False, sort_keys=True)
    tot = sum(os.path.getsize(os.path.join(out, x)) for x in os.listdir(out) if x.endswith('.webp'))
    print(f'{len(meta)} Bilder, zusammen {tot // 1024} KB')
    print('const SB_ZELLEN = ' + json.dumps({n: m['zelle'] for n, m in sorted(meta.items())}, separators=(',', ':')) + ';')
    print('const SB_P5 = ' + json.dumps({'sb_' + n: m['anker'] for n, m in sorted(meta.items())}, separators=(',', ':')) + ';')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
