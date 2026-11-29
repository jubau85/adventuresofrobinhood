# Wagen- und Blide-Bögen aus tools/wagen.py für das Spiel: jede Zelle auf die gemeinsame Hülle aller Bilder zuschneiden,
# die Blide auf drei Viertel verkleinern, als webp schreiben und die Maße (b, h, k, fuss, bilder) für WAGEN_SP in
# render.js ausgeben. Aufruf: python3 -I tools/wagen_zuschnitt.py <wagen.py-ausgabe> <zielordner>
import json, sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
meta = json.load(open(os.path.join(src, 'wagen.json')))
SCALE = {'blide': 0.75}
out = {}
for n, m in meta.items():
    im = Image.open(os.path.join(src, n + '.png')).convert('RGBA'); C = m['zelle']
    R, F = m['richtungen'], m['bilder']
    x0 = y0 = 10**9; x1 = y1 = 0
    for d in range(R):
        for f in range(F):
            bb = im.crop((f*C, d*C, f*C+C, d*C+C)).getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
            if bb: x0, y0, x1, y1 = min(x0, bb[0]), min(y0, bb[1]), max(x1, bb[2]), max(y1, bb[3])
    x0, y0 = max(0, x0-2), max(0, y0-2); x1, y1 = min(C, x1+2), min(C, y1+2)
    w, h = x1-x0, y1-y0; s = SCALE.get(n, 1)
    W, H = round(w*s), round(h*s)
    sheet = Image.new('RGBA', (W*F, H*R))
    for d in range(R):
        for f in range(F):
            c = im.crop((f*C+x0, d*C+y0, f*C+x1, d*C+y1))
            if s != 1: c = c.resize((W, H), Image.LANCZOS)
            sheet.paste(c, (f*W, d*H))
    p = os.path.join(dst, n + '.webp'); sheet.save(p, 'WEBP', quality=88, method=6)
    out[n] = dict(b=W, h=H, k=round(m['k']/s, 5), fuss=[round((m['fuss'][0]-x0)*s, 1), round((m['fuss'][1]-y0)*s, 1)], bilder=F)
    print(n, 'Hülle', (x0, y0, x1, y1), '->', sheet.size, os.path.getsize(p))
json.dump(out, open(os.path.join(dst, 'wagen.json'), 'w'), separators=(',', ':'))
print(json.dumps(out, separators=(',', ':')))
