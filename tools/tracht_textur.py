# Grundfarbe einer Meshy-Figur für eine Tracht umfärben: das flache Cyan (die Fläche, die das Spiel sonst in der Farbe
# des Gewands einfärbt) wird zu einer festen Farbe, z. B. Safrangelb für das Leinenhemd (léine) der Iren und Schotten.
# Helligkeit und Falten der Bemalung bleiben, nur Farbton und Sättigung wechseln.
# Aufruf: python3 -I tools/tracht_textur.py <rig.glb> <ausgabe.png> <farbe>
#   farbe: safran | leinen | r,g,b (0 … 1)
import sys, json, struct, io
import numpy as np
from PIL import Image

FARBEN = {'safran': (0.70, 0.52, 0.20), 'leinen': (0.86, 0.83, 0.74)}

def glb_bild(src):
    # erstes Bild der GLB-Datei (Meshy legt nur das der Grundfarbe hinein)
    b = open(src, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    js = json.loads(b[20:20 + n])
    off = 20 + n
    bl = struct.unpack('<I', b[off:off + 4])[0]
    binc = b[off + 8: off + 8 + bl]
    bv = js['bufferViews'][js['images'][0]['bufferView']]
    data = binc[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    return Image.open(io.BytesIO(data)).convert('RGB')

def umfaerben(im, ziel):
    a = np.asarray(im).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1); d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = (mx - mn) / np.maximum(mx, 1e-6)
    # Farbton der Cyan-Fläche dieser Bemalung (Meshy trifft „flat cyan“ je Modell etwas anders: 177° … 192°)
    kern = (np.abs(h - 185) < 25) & (s > 0.3) & (mx > 0.15)
    hue = float(np.median(h[kern])); ref = float(np.median(mx[kern]))
    w = np.clip(1 - np.abs(h - hue) / 28, 0, 1) * np.clip((s - 0.15) / 0.15, 0, 1) * (mx > 0.06)
    neu = np.array(ziel, np.float32)[None, None, :] * np.clip(mx / ref, 0, 1.4)[..., None]
    out = a * (1 - w[..., None]) + np.clip(neu, 0, 1) * w[..., None]
    print('Cyan', round(hue, 1), '°, Anteil', round(float((w > 0.5).mean()) * 100, 1), '%')
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGB')

if __name__ == '__main__':
    src, dst, farbe = sys.argv[1], sys.argv[2], sys.argv[3]
    ziel = FARBEN.get(farbe) or tuple(float(x) for x in farbe.split(','))
    umfaerben(glb_bild(src), ziel).save(dst)
