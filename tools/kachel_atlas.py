# Muster-Atlas für die Grundfigur (tools/grundfigur.py, src/nah3d.js): graue, nahtlose Detailkacheln für Stoff,
# Leder, Kettengeflecht, Haar und Fell. Die Vorlagen sind mit Recraft gemalt (quellen/kacheln/*.webp, 1024²); hier
# werden sie grau, gleich hell (Mittel 0.5), nahtlos (versetzt überblendet) und auf 256² gebracht und zu einem Atlas
# 4 × 2 gelegt. Haut und Metall sind feines Rauschen aus dem Rechner.
#   python3 -I tools/kachel_atlas.py            -> assets/modelle/grund_kacheln.png (1024 × 512)
# Reihenfolge = KACHELN, die Nummer steht als Kachel-Index in den Teilen (extras.kachel) und im Shader.
import os, sys
import numpy as np
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.join(R, 'quellen', 'kacheln')
ZIEL = os.path.join(R, 'assets', 'modelle', 'grund_kacheln.png')
KACHELN = ['haut', 'leinen', 'wolle', 'leder', 'kette', 'haar', 'fell', 'metall']
N = 256

def nahtlos(a):
    """Versetzt um die halbe Kachel und mit dem Original überblendet: die Ränder stammen dann aus der Mitte."""
    h, w = a.shape
    b = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    y = np.abs(np.linspace(-1, 1, h))[:, None]; x = np.abs(np.linspace(-1, 1, w))[None, :]
    m = np.clip((np.maximum(x, y) - 0.55) / 0.4, 0, 1)   # 0 innen, 1 am Rand
    m = m * m * (3 - 2 * m)
    return a * (1 - m) + b * m

def angleichen(a, kontrast):
    a = a - a.mean(); s = a.std() + 1e-6
    return np.clip(0.5 + a / s * 0.17 * kontrast, 0, 1)

def rauschen(seed, skalen):
    rng = np.random.default_rng(seed); out = np.zeros((N, N))
    for k, w in skalen:
        g = rng.random((k, k))
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC)
        # nahtlos: kleines Gitter wiederholt sich ganzzahlig
        out += np.asarray(im, np.float64) / 255 * w
    return out

def kachel(name):
    p = os.path.join(QUELLE, name + '.webp')
    if os.path.exists(p):
        a = np.asarray(Image.open(p).convert('L'), np.float64) / 255
        a = nahtlos(a)
        a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((N, N), Image.LANCZOS), np.float64) / 255
        return angleichen(a, {'kette': 1.4, 'haar': 1.2, 'leder': 0.55}.get(name, 1.0))
    if name == 'haut': return angleichen(rauschen(3, [(64, 0.6), (16, 0.4)]), 0.35)
    if name == 'metall':
        a = rauschen(5, [(128, 0.5), (32, 0.5)])
        a = 0.6 * a + 0.4 * np.roll(a, 1, 1)
        return angleichen(a, 0.45)
    raise SystemExit('Kachel fehlt: ' + name)

if __name__ == '__main__':
    atlas = np.zeros((2 * N, 4 * N))
    for i, n in enumerate(KACHELN):
        atlas[(i // 4) * N:(i // 4 + 1) * N, (i % 4) * N:(i % 4 + 1) * N] = kachel(n)
    Image.fromarray((atlas * 255).astype(np.uint8)).save(ZIEL, optimize=True)
    print('ATLAS', ZIEL, os.path.getsize(ZIEL) // 1024, 'KB', flush=True)
