# Warenbilder aus den Gegenstands-Vorlagen (<name>_vorne.png, 1280 × 1280, transparent): auf den Inhalt zuschneiden,
# premultipliziert auf höchstens 128 Bildpunkte verkleinern und als assets/waren/<name>.webp ablegen.
# Aufruf: python3 -I tools/waren.py <vorlagen-ordner> <ziel-ordner>
#         python3 -I tools/waren.py --bilder <ordner> <ziel-ordner>   (Renders aus tools/waren_baukasten.py: <ordner>/<ware>.png)
import sys, os, glob
import numpy as np
from PIL import Image
if sys.argv[1] == '--bilder':
    SRC, DST = sys.argv[2], sys.argv[3]
    QUELLEN = [(os.path.basename(f)[:-4], f) for f in sorted(glob.glob(os.path.join(SRC, '*.png')))]
else:
    SRC, DST = sys.argv[1], sys.argv[2]
    QUELLEN = [(os.path.basename(f)[:-len('_vorne.png')], f) for f in sorted(glob.glob(os.path.join(SRC, '**', 'waren', '*_vorne.png'), recursive=True))]
os.makedirs(DST, exist_ok=True)
MAXPX = 128
for name, f in QUELLEN:
    im = Image.open(f).convert('RGBA')
    im = im.crop(im.getbbox())
    a = np.asarray(im).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    k = MAXPX / max(im.size)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    pm = Image.fromarray((a * 255).astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS)
    b = np.asarray(pm).astype(np.float32) / 255
    rgb = np.where(b[..., 3:4] > 1e-4, b[..., :3] / np.maximum(b[..., 3:4], 1e-4), 0)
    out = Image.fromarray((np.concatenate([rgb, b[..., 3:4]], -1) * 255).clip(0, 255).astype(np.uint8), 'RGBA')
    out.save(os.path.join(DST, f'{name}.webp'), quality=90)
    print(name, out.size)
