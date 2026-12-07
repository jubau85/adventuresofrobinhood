# Färbt die cremeweißen Flächen einer Meshy-Bemalung (Gambeson aus ungefärbtem Leinen) in einen gedeckten Stoffton um.
# Grund: im Spiel las sich der helle Gambeson des Fußsoldaten unter dem Waffenrock wie nackte Haut (Oswin, Speerknechte).
# Haut (lachsfarben, kräftig gesättigt), Eisen (kühles Grau), Leder (dunkelbraun) und die cyanfarbene Wappenfläche bleiben;
# erkannt wird nur helles, fast ungesättigtes, warmes Weiß. Die Stofffalten bleiben als Helligkeitsverlauf erhalten.
# Aufruf: python3 -I tools/gambeson_faerben.py <ein.webp> <aus.webp> [--ton 0.50,0.39,0.25] [--vorschau <bild.png>]
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
opt = dict(zip(sys.argv[3::2], sys.argv[4::2]))
TON = np.array([float(v) for v in opt.get('--ton', '0.50,0.39,0.25').split(',')], np.float32)

a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
mx, mn = a.max(-1), a.min(-1)
d = np.maximum(mx - mn, 1e-6)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
v = mx

def rampe(x, a0, a1):
    # 0 unter a0, 1 über a1, weich dazwischen
    return np.clip((x - a0) / (a1 - a0), 0, 1)

# warmes Weiß: hell, kaum gesättigt, Farbton gelblich bis rötlich (Grau des Eisens ist kühler und dunkler)
w = rampe(v, 0.62, 0.74) * (1 - rampe(s, 0.16, 0.24)) * rampe(s, 0.015, 0.035)
warm = ((h >= 15) & (h <= 80)).astype(np.float32)
w *= warm
lum = 0.3 * r + 0.59 * g + 0.11 * b
ref = float(np.median(lum[w > 0.9])) if (w > 0.9).any() else 0.85
neu = np.clip(TON[None, None, :] * (lum / ref)[..., None] ** 1.15, 0, 1)
out = a * (1 - w[..., None]) + neu * w[..., None]
Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGB').save(dst, quality=95, method=6)
print('umgefärbt', f'{(w > 0.5).mean() * 100:.1f} %', 'Bezug', round(ref, 3))
if '--vorschau' in opt:
    Image.fromarray((np.concatenate([a, out], 1) * 255).astype(np.uint8)).resize((2048, 1024)).save(opt['--vorschau'])
