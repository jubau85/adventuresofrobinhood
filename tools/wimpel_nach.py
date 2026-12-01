# Nach tools/wimpel.py: die Wimpelbilder verkleinern (premultipliziert), alle auf denselben Ausschnitt zuschneiden, damit
# der Ankerpunkt (Mitte des Lieks am Schaft) in jedem Bild gleich liegt, und als WebP speichern.
# Aufruf: python3 -I tools/wimpel_nach.py <render-ordner> <ziel-ordner> [kontaktbild.png]
# Schreibt wimpel_<n>.webp und wimpel.json: {bilder, anker: [x, y] im Bild, laenge in Metern, ppm}
import sys, os, json
import numpy as np
from PIL import Image

SRC, DST = sys.argv[1], sys.argv[2]
os.makedirs(DST, exist_ok=True)
m = json.load(open(os.path.join(SRC, '_wimpel.json')))
f = m['ss']

def shrink(path):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    H, W = a.shape[0] // f * f, a.shape[1] // f * f
    a = a[:H, :W].reshape(H // f, f, W // f, f, 4).mean(axis=(1, 3))
    rgb = np.where(a[..., 3:4] > 1e-4, a[..., :3] / np.maximum(a[..., 3:4], 1e-4), 0)
    return Image.fromarray((np.concatenate([rgb, a[..., 3:4]], -1) * 255).clip(0, 255).astype(np.uint8), 'RGBA')

ims = [shrink(os.path.join(SRC, f'_wimpel_{i}.png')) for i in range(m['bilder'])]
# Gemeinsamer Ausschnitt über alle Bilder
box = None
for im in ims:
    b = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
    box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
x0, y0, x1, y1 = max(0, box[0] - 1), max(0, box[1] - 1), box[2] + 1, box[3] + 1
for i, im in enumerate(ims):
    im.crop((x0, y0, x1, y1)).save(os.path.join(DST, f'wimpel_{i}.webp'), 'WEBP', quality=90, method=6)
ax, ay = m['anker'][0] / f - x0, m['anker'][1] / f - y0
out = {'bilder': m['bilder'], 'anker': [round(ax, 1), round(ay, 1)], 'laenge': m['laenge'], 'ppm': m['ppm']}
json.dump(out, open(os.path.join(DST, 'wimpel.json'), 'w'))
print(json.dumps(out))
if len(sys.argv) > 3:
    w, h = x1 - x0, y1 - y0
    sheet = Image.new('RGBA', (w * len(ims) * 2, h * 2), (110, 140, 90, 255))
    for i, im in enumerate(ims):
        sheet.alpha_composite(im.crop((x0, y0, x1, y1)).resize((w * 2, h * 2), Image.NEAREST), (i * w * 2, 0))
    sheet.convert('RGB').save(sys.argv[3])
