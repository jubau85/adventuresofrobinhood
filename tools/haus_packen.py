# Häuser aus dem Blender-Baukasten (tools/haus_baukasten.py) fürs Spiel packen.
#   python3 -I tools/haus_packen.py <render-ordner> <assets-ordner> [prüfbilder-ordner]
# Schneidet jedes Bild auf seinen Inhalt zu, speichert es als WebP unter assets/baukasten/ und schreibt die Tabellen für
# src/render.js (tabellen.js.txt): Fußpunkt in Weltpixeln und Maßstab (P5), Grundfläche in Kacheln mit Türseite (KIT)
# und den Rauchpunkt (KIT_RAUCH). Maßstab: 41 Bildpunkte je Meter im Bild der Kamera, im Spiel sind es 13,713
# Weltpixel (eine Kachel, 3,3 m, liegt schräg mit 32 Weltpixeln waagerecht).
import sys, os, json
from PIL import Image, ImageDraw

M_TILE = 3.3
WORLD_PX_M = 32 / (M_TILE * 0.70710678)


def main(src, outdir, check=None):
    os.makedirs(outdir, exist_ok=True)
    if check: os.makedirs(check, exist_ok=True)
    meta = json.load(open(os.path.join(src, 'haeuser.json')))
    p5, kit, rauch, tot = {}, {}, {}, 0
    for key, m in sorted(meta.items()):
        im = Image.open(os.path.join(src, key + '.png')).convert('RGBA')
        a = im.getchannel('A').point(lambda v: 255 if v > 6 else 0)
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


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
