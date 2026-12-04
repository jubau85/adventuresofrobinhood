# Häuser aus dem Blender-Baukasten (tools/haus_baukasten.py) fürs Spiel packen.
#   python3 -I tools/haus_packen.py <render-ordner> <assets-ordner> [prüfbilder-ordner] [--render src/render.js]
# Mit --render werden die Tabellen gleich zwischen // KIT-ANFANG und // KIT-ENDE in src/render.js eingetragen und mit den
# schon vorhandenen Gegenden zusammengeführt (neue Einträge ersetzen gleichnamige).
# Schneidet jedes Bild auf seinen Inhalt zu, speichert es als WebP unter assets/baukasten/ und schreibt die Tabellen für
# src/render.js (tabellen.js.txt): Fußpunkt in Weltpixeln und Maßstab (P5), Grundfläche in Kacheln mit Türseite (KIT)
# und den Rauchpunkt (KIT_RAUCH). Maßstab: 41 Bildpunkte je Meter im Bild der Kamera, im Spiel sind es 13,713
# Weltpixel (eine Kachel, 3,3 m, liegt schräg mit 32 Weltpixeln waagerecht).
import sys, os, json
from PIL import Image, ImageDraw, ImageFilter

M_TILE = 3.3
WORLD_PX_M = 32 / (M_TILE * 0.70710678)


def rand_weich(im, rand=48):
    """Schatten, die das Bild am Rand abschneidet, weich auslaufen lassen und den hauchdünnen Schleier des
    Schattenfängers (Deckkraft unter 6) entfernen; sonst stehen im Spiel dunkle Rechtecke neben den Häusern. Die Kanten
    des Gebäudes selbst (bis 3 Bildpunkte um alles Deckende) bleiben unberührt."""
    import numpy as np
    a = np.asarray(im.convert('RGBA')).copy(); al = a[..., 3].astype(np.float32)
    hh, ww = al.shape
    yy, xx = np.mgrid[0:hh, 0:ww]
    d = np.minimum(np.minimum(xx, ww - 1 - xx), np.minimum(yy, hh - 1 - yy)).astype(np.float32)
    f = np.clip(d / rand, 0, 1); f = f * f * (3 - 2 * f)
    bau = np.asarray(Image.fromarray((al >= 235).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7))) > 0
    neu = np.where(bau, al, al * f)
    neu[(neu < 6) & ~bau] = 0
    a[..., 3] = neu.round().astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def main(src, outdir, check=None):
    os.makedirs(outdir, exist_ok=True)
    if check: os.makedirs(check, exist_ok=True)
    meta = json.load(open(os.path.join(src, 'haeuser.json')))
    p5, kit, rauch, tot = {}, {}, {}, 0
    for key, m in sorted(meta.items()):
        im = rand_weich(Image.open(os.path.join(src, key + '.png')).convert('RGBA'))
        # Zuschnitt auf den Inhalt; einzelne fast durchsichtige Punkte (Rauschen des Renderers) zählen nicht mit
        a = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).filter(ImageFilter.MinFilter(3))
        box = a.getbbox()
        if not box: continue
        x0, y0, x1, y1 = max(0, box[0] - 2), max(0, box[1] - 2), min(im.width, box[2] + 2), min(im.height, box[3] + 2)
        out = im.crop((x0, y0, x1, y1))
        path = os.path.join(outdir, key + '.webp')
        out.save(path, 'WEBP', quality=86, method=6)
        tot += os.path.getsize(path)
        k = WORLD_PX_M / m['pxm']
        fx, fy = m['fusspunkt'][0] - x0, m['fusspunkt'][1] - y0
        p5[f'haus_{key}'] = [round(fx * k, 2), round(fy * k, 2), round(k, 5)]
        if not key.endswith('_winter'):
            L, D = m['grund']
            kit[key] = [round(L / M_TILE, 2), round(D / M_TILE, 2), 'L']
            if m.get('rauch'): rauch[key] = [round((m['rauch'][0] - x0) * k, 2), round((m['rauch'][1] - y0) * k, 2)]
            if check:
                c = Image.new('RGBA', out.size, (110, 140, 90, 255)); c.alpha_composite(out)
                d = ImageDraw.Draw(c)
                d.polygon([(px - x0, py - y0) for px, py in m['ecken']], outline=(255, 0, 0, 255))
                d.ellipse([fx - 3, fy - 3, fx + 3, fy + 3], fill=(255, 0, 0, 255))
                if m.get('rauch'): d.ellipse([m['rauch'][0] - x0 - 3, m['rauch'][1] - y0 - 3, m['rauch'][0] - x0 + 3, m['rauch'][1] - y0 + 3], fill=(0, 0, 255, 255))
                c.convert('RGB').save(os.path.join(check, key + '.png'))
    with open(os.path.join(outdir, 'tabellen.js.txt'), 'w') as f:
        f.write('Object.assign(P5, ' + json.dumps(p5, separators=(',', ':')) + ');\n')
        f.write('const KIT = ' + json.dumps(kit, separators=(',', ':')) + ';\n')
        f.write('const KIT_RAUCH = ' + json.dumps(rauch, separators=(',', ':')) + ';\n')
    print(f'{len(p5)} Bilder, zusammen {tot // 1024} KB')
    return p5, kit, rauch


def eintragen(render_js, p5, kit, rauch):
    # Vorhandene Tabellen zwischen den Marken lesen, zusammenführen und sortiert zurückschreiben
    text = open(render_js, encoding='utf-8').read()
    a, e = text.index('// KIT-ANFANG'), text.index('// KIT-ENDE')
    head = text[a:text.index('\n', a) + 1]
    alt = {'P5': {}, 'KIT': {}, 'KIT_RAUCH': {}}
    for line in text[a:e].splitlines():
        if line.startswith('Object.assign(P5, '): alt['P5'] = json.loads(line[len('Object.assign(P5, '):-2])
        elif line.startswith('const KIT = '): alt['KIT'] = json.loads(line[len('const KIT = '):-1])
        elif line.startswith('const KIT_RAUCH = '): alt['KIT_RAUCH'] = json.loads(line[len('const KIT_RAUCH = '):-1])
    alt['P5'].update(p5); alt['KIT'].update(kit); alt['KIT_RAUCH'].update(rauch)
    srt = lambda d: json.dumps(dict(sorted(d.items())), separators=(',', ':'))
    neu = (head + 'Object.assign(P5, ' + srt(alt['P5']) + ');\n' + 'const KIT = ' + srt(alt['KIT']) + ';\n'
           + 'const KIT_RAUCH = ' + srt(alt['KIT_RAUCH']) + ';\n')
    open(render_js, 'w', encoding='utf-8').write(text[:a] + neu + text[e:])
    print(f'{render_js}: {len(alt["KIT"])} Häuser in der Tabelle')


if __name__ == '__main__':
    args = [x for x in sys.argv[1:]]
    rj = None
    if '--render' in args:
        i = args.index('--render'); rj = args[i + 1]; del args[i:i + 2]
    tab = main(args[0], args[1], args[2] if len(args) > 2 else None)
    if rj: eintragen(rj, *tab)
