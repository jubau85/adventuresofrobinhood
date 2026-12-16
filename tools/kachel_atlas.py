# Muster-Atlas für die Grundfigur (tools/grundfigur.py, src/nah3d.js): nahtlose Detailkacheln für Haut, Stoff,
# Leder, Kettengeflecht, Haar, Fell und Metall, je Kachel drei Kanäle:
#   R Helligkeit (Mittel 0.5, der Shader färbt damit die Palettenfarbe ab)
#   G Höhe (0.5 = Fläche; der Shader neigt damit die Normale, Ringe, Webfäden, Beulen)
#   B Glanz (0 matt, 1 spiegelnd; der Shader macht daraus die Rauheit)
# Stoff-, Leder-, Haar- und Fellvorlagen sind mit Recraft gemalt (quellen/kacheln/*.webp, 1024²); hier werden sie grau,
# gleich hell, nahtlos (versetzt überblendet) und auf N² gebracht, Höhe und Glanz kommen aus ihrer Helligkeit. Das
# Kettengeflecht (4-in-1, acht Ringe je Kachel) und das gehämmerte Metall (Dellen, Kratzer) rechnet das Werkzeug selbst,
# Haut ist feines Rauschen.
#   python3 -I tools/kachel_atlas.py   -> assets/modelle/grund_kacheln.png (Helligkeit, 4 × 2, für die Blender-Probe)
#                                         assets/modelle/grund_kacheln.bin (acht Lagen N² RGBA für das Spiel)
#                                         quellen/kacheln/vorschau.png (alle Kanäle zum Ansehen)
# Reihenfolge = KACHELN, die Nummer steht als Kachel-Index in den Teilen (extras.kachel) und im Shader (G3_KACHELN).
import os, sys
import numpy as np
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.join(R, 'quellen', 'kacheln')
ZIEL = os.path.join(R, 'assets', 'modelle', 'grund_kacheln.png')
ZIEL_BIN = os.path.join(R, 'assets', 'modelle', 'grund_kacheln.bin')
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

def weich(a, r):
    """Gaußsch weichzeichnen, über die Ränder hinweg (die Kachel wiederholt sich): im Frequenzraum."""
    if r <= 0: return a.copy()
    fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.fftfreq(a.shape[1])[None, :]
    k = np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * k))

def norm01(a):
    lo, hi = np.percentile(a, 1), np.percentile(a, 99)
    return np.clip((a - lo) / (hi - lo + 1e-9), 0, 1)

def rauschen(seed, skalen):
    rng = np.random.default_rng(seed); out = np.zeros((N, N))
    for k, w in skalen:
        g = rng.random((k, k))
        g = np.tile(g, (3, 3))
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((3 * N, 3 * N), Image.BICUBIC)
        out += np.asarray(im, np.float64)[N:2 * N, N:2 * N] / 255 * w   # Mitte: nahtlos
    return out

def hoehe_aus(lum, fein=0.8, grob=10):
    """Höhe aus der Helligkeit: helle Stellen stehen vor; großflächige Helligkeit (Licht der Vorlage) fällt weg."""
    h = weich(lum, fein) - weich(lum, grob)
    return norm01(h)

def kette(quer=8, kipp=0.75, draht=0.09, rm=0.50):
    """Kettengeflecht 4-in-1: Reihen versetzt, abwechselnd gekippt; je Punkt der oberste Draht."""
    p = N / quer; dy = p / 2; reihen = int(round(N / dy))
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float64) + 0.5
    H = np.full((N, N), -9.0); L = np.zeros((N, N))
    Rr = rm * p; r = draht * p; c, sn = np.cos(kipp), np.sin(kipp)
    for j in range(reihen):
        s = 1 if j % 2 == 0 else -1
        for i in range(quer):
            cx = (i + 0.5 * (j % 2)) * p; cy = j * dy
            dx = (xx - cx + N / 2) % N - N / 2; dyv = (yy - cy + N / 2) % N - N / 2
            qx = dx / c; q = np.sqrt(qx * qx + dyv * dyv) + 1e-9
            d = (q - Rr) * np.sqrt((dx * dx + dyv * dyv) / (q * q))
            inn = np.abs(d) < r
            z = np.where(inn, np.sqrt(np.clip(r * r - d * d, 0, None)) + s * qx * sn * 0.55, -9.0)
            t = np.clip(d / r, -1, 1)
            neu = z > H
            H = np.where(neu, z, H); L = np.where(neu, np.sqrt(np.clip(1 - t * t, 0, 1)), L)
    leer = H < -8
    H = np.where(leer, H[~leer].min() - r * 0.6, H)
    h = (H - H.min()) / (H.max() - H.min())
    lum = np.where(leer, 0.06, 0.32 + 0.5 * L)
    glanz = np.where(leer, 0.0, 0.45 + 0.55 * L)
    return lum, h, glanz

def metall(seed=5):
    """Gehämmertes Eisen: flache Dellen, feine Kratzer, etwas Rauschen."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float64) + 0.5
    h = np.zeros((N, N))
    for _ in range(70):                      # Hammerschläge
        cx, cy = rng.random(2) * N; rad = rng.uniform(7, 16)
        dx = (xx - cx + N / 2) % N - N / 2; dy = (yy - cy + N / 2) % N - N / 2
        h -= np.exp(-(dx * dx + dy * dy) / (2 * rad * rad)) * rng.uniform(0.4, 1.0)
    kr = np.zeros((N, N))
    for _ in range(45):                      # Kratzer
        a = rng.uniform(0, np.pi); x0, y0 = rng.random(2) * N; ln = rng.uniform(15, 70)
        for t in np.linspace(0, 1, int(ln * 2)):
            x = int(x0 + np.cos(a) * ln * t) % N; y = int(y0 + np.sin(a) * ln * t) % N
            kr[y, x] = 1
    kr = weich(kr, 0.5); kr = kr / (kr.max() + 1e-9)
    h = norm01(weich(h, 1.0)) * 0.85 + 0.15 * norm01(rauschen(seed + 1, [(96, 0.6), (32, 0.4)])) - 0.25 * kr
    h = norm01(h)
    lum = angleichen(0.6 * h + 0.4 * rauschen(seed + 2, [(128, 0.5), (32, 0.5)]) + 0.5 * kr, 0.45)
    glanz = np.clip(0.82 - 0.35 * kr + 0.1 * (h - 0.5), 0, 1)
    return lum, h, glanz

def gemalt(name):
    a = np.asarray(Image.open(os.path.join(QUELLE, name + '.webp')).convert('L'), np.float64) / 255
    a = nahtlos(a)
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((N, N), Image.LANCZOS), np.float64) / 255
    lum = angleichen(a, {'haar': 1.2, 'leder': 0.55}.get(name, 1.0))
    h = hoehe_aus(a, *{'leinen': (0.6, 6), 'wolle': (0.8, 8), 'leder': (1.2, 14), 'haar': (0.6, 8), 'fell': (1.0, 12)}.get(name, (0.8, 10)))
    g = {'leinen': 0.06 + 0.12 * h, 'wolle': 0.03 + 0.06 * h, 'leder': 0.25 + 0.45 * weich(h, 2.0),
         'haar': 0.30 + 0.45 * h, 'fell': 0.08 + 0.15 * h}[name]
    return lum, h, np.clip(g, 0, 1)

def kachel(name):
    """(Helligkeit, Höhe, Glanz) je N², Werte 0…1."""
    if name == 'kette': return kette()
    if name == 'metall': return metall()
    if name == 'haut':
        lum = angleichen(rauschen(3, [(64, 0.6), (16, 0.4)]), 0.35)
        h = norm01(rauschen(4, [(96, 0.7), (24, 0.3)]))
        return lum, h, np.clip(0.22 + 0.12 * h, 0, 1)
    if os.path.exists(os.path.join(QUELLE, name + '.webp')): return gemalt(name)
    raise SystemExit('Kachel fehlt: ' + name)

if __name__ == '__main__':
    if '--ziel' in sys.argv:                 # zum Ausprobieren in einen anderen Ordner
        d = sys.argv[sys.argv.index('--ziel') + 1]
        ZIEL, ZIEL_BIN = os.path.join(d, 'grund_kacheln.png'), os.path.join(d, 'grund_kacheln.bin')
        VORSCHAU = os.path.join(d, 'vorschau.png')
    else: VORSCHAU = os.path.join(QUELLE, 'vorschau.png')
    lagen = [kachel(n) for n in KACHELN]
    atlas = np.zeros((2 * N, 4 * N))
    for i, (lum, h, g) in enumerate(lagen):
        atlas[(i // 4) * N:(i // 4 + 1) * N, (i % 4) * N:(i % 4 + 1) * N] = lum
    Image.fromarray((atlas * 255).astype(np.uint8)).save(ZIEL, optimize=True)
    roh = np.zeros((8, N, N, 4), np.uint8)
    for i, (lum, h, g) in enumerate(lagen):
        roh[i, ..., 0] = np.clip(np.round(lum * 255), 0, 255)
        roh[i, ..., 1] = np.clip(np.round(h * 255), 0, 255)
        roh[i, ..., 2] = np.clip(np.round(g * 255), 0, 255)
        roh[i, ..., 3] = 255
    roh.tofile(ZIEL_BIN)
    v = np.zeros((3 * N, 8 * N))
    for i, t in enumerate(lagen):
        for k in range(3): v[k * N:(k + 1) * N, i * N:(i + 1) * N] = t[k]
    Image.fromarray((v * 255).astype(np.uint8)).save(VORSCHAU, optimize=True)
    print('ATLAS', ZIEL, os.path.getsize(ZIEL) // 1024, 'KB;', ZIEL_BIN, os.path.getsize(ZIEL_BIN) // 1024, 'KB', flush=True)
