# Die zwölf Wappenbilder im Buchmalerei-Stil (Recraft, Stil „Occidens Buchmalerei“) für das Spiel aufbereiten.
#   python3 -I tools/wappenbilder_recraft.py <quell-ordner> <ziel-ordner>
# Im Quell-Ordner liegt je Wappenbild <id>.webp: das Bild in Blattgold mit Tintenkontur auf weißem Grund (1024 × 1024).
# Je Bild: Rahmenlinien abschneiden, den weißen Grund vom Rand her wegfluten, das Gold auf einen warmen Goldton bringen,
# die Tinte dunkelbraun, dann auf höchstens 200 Bildpunkte verkleinern. Die Silberfassung entsteht aus der Helligkeit
# des Goldes über eine Verlaufskarte; Rot, Blau und Tinte bleiben. Der Rabe ist in beiden Fassungen schwarz.
# Schreibt <id>_gold.webp und <id>_silber.webp.
import sys, os
from collections import deque
from PIL import Image, ImageFilter
import numpy as np

IDS = ['loewe', 'adler', 'hirsch', 'eber', 'rabe', 'kreuz', 'lilie', 'stern', 'turm', 'mond', 'schwerter', 'rose']
# Ausschnitt (links, oben, rechts, unten) bei Bildern mit gemaltem Rahmen
CROP = {'kreuz': (40, 40, 985, 985), 'rabe': (60, 0, 978, 1000), 'loewe': (0, 0, 1000, 1024)}
# Heraldisch schaut das Tier nach vorn (vom Betrachter aus links)
MIRROR = {'loewe'}
# Weiße Flächen, die ganz vom Bild umschlossen sind, aber Pergament zeigen (zwischen Schweif und Leib)
HOLES = {'loewe': 1500}
# Ganz in Metall (Mauerwerk des Turms ist braun gemalt): Helligkeit über die Verlaufskarte statt Farbton schieben
ALL_METAL = {'turm'}
GOLD = [(0, (40, 25, 8)), (0.3, (118, 76, 20)), (0.6, (201, 146, 42)), (0.85, (233, 187, 74)), (1, (247, 219, 124))]
OUT = 200
SILBER = [(0, (28, 28, 32)), (0.3, (92, 94, 98)), (0.58, (178, 180, 178)), (0.82, (228, 228, 222)), (1, (251, 250, 246))]
RABE = [(0, (12, 11, 14)), (0.45, (34, 34, 42)), (0.8, (82, 88, 102)), (1, (150, 156, 168))]


def ramp(stops, v):
    xs = np.array([s[0] for s in stops]); out = np.zeros(v.shape + (3,))
    for ch in range(3):
        out[..., ch] = np.interp(v, xs, np.array([s[1][ch] for s in stops], dtype=float))
    return out


def rgb2hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.where(m, d, 1), 0); gc = np.where(m, (mx - g) / np.where(m, d, 1), 0); bc = np.where(m, (mx - b) / np.where(m, d, 1), 0)
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2.0 + rc - bc, 4.0 + gc - rc))
    h = np.where(m, (h / 6.0) % 1.0, 0)
    s = np.where(mx > 1e-6, d / np.where(mx > 1e-6, mx, 1), 0)
    return h, s, mx


def hsv2rgb(h, s, v):
    i = np.floor(h * 6).astype(int) % 6; f = h * 6 - np.floor(h * 6)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    r = np.choose(i, [v, q, p, p, t, v]); g = np.choose(i, [t, v, v, q, p, p]); b = np.choose(i, [p, p, t, v, v, q])
    return np.stack([r, g, b], -1)


def components(mask):
    H, W = mask.shape
    seen = np.zeros_like(mask); out = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]: continue
        comp = [(y0, x0)]; seen[y0, x0] = True; dq = deque(comp)
        while dq:
            y, x = dq.popleft()
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; dq.append((yy, xx)); comp.append((yy, xx))
        out.append(comp)
    return out


def background(a, holes=0):
    # Weißer Grund: hell und ungesättigt, vom Rand her zusammenhängend
    mn, mx = a.min(-1), a.max(-1)
    light = (mn > 0.80) & (mx - mn < 0.16)
    H, W = light.shape
    bg = np.zeros_like(light)
    dq = deque()
    for x in range(W):
        for y in (0, H - 1):
            if light[y, x] and not bg[y, x]: bg[y, x] = True; dq.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if light[y, x] and not bg[y, x]: bg[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= yy < H and 0 <= xx < W and light[yy, xx] and not bg[yy, xx]:
                bg[yy, xx] = True; dq.append((yy, xx))
    if holes:
        for comp in components(light & ~bg):
            if len(comp) >= holes:
                ys, xs = zip(*comp); bg[list(ys), list(xs)] = True
    return bg


def process(src, cid):
    im = Image.open(src).convert('RGB')
    if cid in CROP: im = im.crop(CROP[cid])
    if cid in MIRROR: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    a = np.asarray(im).astype(float) / 255.0
    bg = background(a, HOLES.get(cid, 0))
    # Kleine Inseln im Grund (Staub, Punkte) weg, Rand um 2 Punkte nach innen, damit kein heller Saum bleibt
    fig = Image.fromarray((~bg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))
    fig = np.asarray(fig) > 127
    h, s, v = rgb2hsv(a)
    if cid == 'rabe':
        lum = 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]
        gold = ramp(RABE, np.clip(lum * 1.15, 0, 1)) / 255.0
        silber = gold
    else:
        # Gold: gelbe und olivgrüne Töne auf warmes Gold, Tinte dunkelbraun
        isgold = (h > 0.045) & (h < 0.26) & (s > 0.12) & (v > 0.30)
        ink = (v < 0.34)
        if cid in ALL_METAL:
            isgold = (v > 0.30) & ~((h > 0.5) & (h < 0.8) & (s > 0.2))
        h2 = np.where(isgold, 0.115 + (h - 0.14) * 0.15, h)
        s2 = np.where(isgold, np.clip(s * 1.25 + 0.08, 0, 0.92), s)
        v2 = np.where(isgold, np.clip(v * 1.1 + 0.04, 0, 1), v)
        h2 = np.where(ink, 0.07, h2); s2 = np.where(ink, np.clip(s * 0.6 + 0.35, 0, 0.8), s2); v2 = np.where(ink, v * 0.75, v2)
        gold = hsv2rgb(h2, s2, v2)
        if cid in ALL_METAL:
            lum0 = 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]
            gold = np.where(isgold[..., None], ramp(GOLD, np.clip((lum0 - 0.15) / 0.7, 0, 1)) / 255.0, gold)
        lum = 0.3 * gold[..., 0] + 0.59 * gold[..., 1] + 0.11 * gold[..., 2]
        sil = ramp(SILBER, np.clip((lum - 0.18) / 0.72, 0, 1)) / 255.0
        silber = np.where(isgold[..., None], sil, gold)
    out = {}
    ys, xs = np.nonzero(fig)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    for name, col in (('gold', gold), ('silber', silber)):
        rgba = np.dstack([np.clip(col, 0, 1) * 255, fig * 255.0]).astype(np.uint8)[y0:y1, x0:x1]
        img = Image.fromarray(rgba, 'RGBA')
        k = OUT / max(img.size)
        img = img.resize((max(1, round(img.size[0] * k)), max(1, round(img.size[1] * k))), Image.LANCZOS)
        out[name] = img
    return out


def main():
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    for cid in IDS:
        p = os.path.join(src, f'{cid}.webp')
        if not os.path.exists(p): print('fehlt', cid); continue
        res = process(p, cid)
        for name, img in res.items():
            img.save(os.path.join(dst, f'{cid}_{name}.webp'), 'WEBP', quality=90, method=6)
        print(cid, res['gold'].size)


if __name__ == '__main__':
    main()
