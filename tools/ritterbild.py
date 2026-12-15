# Den gemalten Ritter für die Vorschau im Startmenü aufbereiten (Bild von Recraft, Stil „Occidens Buchmalerei“).
#   python3 -I tools/ritterbild.py <bild.webp> <ziel-ordner> <name> [links oben rechts unten]
# Im Bild sind Waffenrock, Schild, Banner und Pferdedecke einfarbig blau gemalt. Daraus entstehen:
#   <name>.webp        das Bild ohne weißen Grund
#   <name>_ton.webp    Helligkeit der blauen Flächen (128 = Wappenfarbe unverändert), Deckkraft = diese Flächen
#   <name>_tinte.webp  die dunklen Tintenlinien, damit sie über den gestreuten Wappenbildern liegen
# Außerdem schreibt es eine kurze Liste der blauen Flächen (Schild, Banner, Decke) mit Mittelpunkt und Größe, aus der
# die Lagen in src/heraldry.js (RITTER_BILD) gesetzt sind.
import sys, os, json
from collections import deque
from PIL import Image, ImageFilter
import numpy as np

WIDTH = 600
# Je Bild (Koordinaten im Bild von 600 Punkten Breite): Schild als Vieleck, Saatpunkte für Banner und Waffenrock,
# der Bereich, in dem das blau gemalte Pferd grau wird; kleinere blaue Flecken als 'min' werden eisengrau.
# Die Ritterin ist dasselbe Bild mit Zopf (Recraft-Bearbeitung), daher dieselben Lagen.
CFG = {
    'ritter': {
        'schild': [(272, 290), (402, 286), (402, 330), (392, 390), (372, 435), (352, 468), (330, 440), (300, 400), (282, 350), (274, 310)],
        'banner': (300, 80), 'rock': (290, 520),
        'pferd': (385, 225, 600, 478),
        'banner_x': [432, 340, 248],
        'min': 1500,
    },
}
CFG['ritterin'] = dict(CFG['ritter'])


def rgb2hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1); d = mx - mn
    m = d > 1e-6
    dd = np.where(m, d, 1)
    rc, gc, bc = (mx - r) / dd, (mx - g) / dd, (mx - b) / dd
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2.0 + rc - bc, 4.0 + gc - rc))
    h = np.where(m, (h / 6.0) % 1.0, 0)
    s = np.where(mx > 1e-6, d / np.where(mx > 1e-6, mx, 1), 0)
    return h, s, mx


def flood(mask, seeds):
    H, W = mask.shape
    out = np.zeros_like(mask); dq = deque()
    for y, x in seeds:
        if mask[y, x] and not out[y, x]: out[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not out[yy, xx]:
                out[yy, xx] = True; dq.append((yy, xx))
    return out


def components(mask, minsize):
    H, W = mask.shape
    seen = np.zeros_like(mask); comps = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]: continue
        pts = [(y0, x0)]; seen[y0, x0] = True; dq = deque(pts)
        while dq:
            y, x = dq.popleft()
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; dq.append((yy, xx)); pts.append((yy, xx))
        if len(pts) >= minsize: comps.append(pts)
    return comps


def main():
    src, dst, name = sys.argv[1], sys.argv[2], sys.argv[3]
    box = tuple(int(v) for v in sys.argv[4:8]) if len(sys.argv) >= 8 else None
    os.makedirs(dst, exist_ok=True)
    im = Image.open(src).convert('RGB')
    if box: im = im.crop(box)
    k = WIDTH / im.size[0]
    im = im.resize((WIDTH, round(im.size[1] * k)), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255.0
    H, W, _ = a.shape
    mn, mx = a.min(-1), a.max(-1)
    light = (mn > 0.80) & (mx - mn < 0.16)
    seeds = [(0, x) for x in range(W)] + [(H - 1, x) for x in range(W)] + [(y, 0) for y in range(H)] + [(y, W - 1) for y in range(H)]
    bg = flood(light, seeds)
    # Größere eingeschlossene Pergamentflächen (zwischen Lanze, Banner und Reiter) sind auch Grund
    for comp in components(light & ~bg, 400):
        ys, xs = zip(*comp); bg[list(ys), list(xs)] = True
    fig = np.asarray(Image.fromarray((~bg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 127
    h, s, v = rgb2hsv(a)
    blue = fig & (h > 0.54) & (h < 0.80) & (s > 0.16) & (v > 0.12)
    # Löcher schließen, Spritzer weg
    bm = Image.fromarray((blue * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    blue = (np.asarray(bm) > 127) & fig
    lum = 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]
    cfg = CFG.get(name, {})
    from PIL import ImageDraw
    sp = Image.new('L', (W, H), 0)
    if cfg.get('schild'): ImageDraw.Draw(sp).polygon(cfg['schild'], fill=255)
    shield = np.asarray(sp) > 127
    # Das blau gemalte Pferd (Hals und Kopf) wird ein Grauschimmel wie seine Beine
    if cfg.get('pferd'):
        x0, y0, x1, y1 = cfg['pferd']
        yy, xx = np.mgrid[0:H, 0:W]
        horse = blue & ~shield & (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
        grey = np.clip(0.42 + lum * 0.75, 0, 0.93)
        g3 = np.dstack([grey * 1.0, grey * 0.985, grey * 0.955])
        a = np.where(horse[..., None], g3, a)
        blue = blue & ~horse
    # Kleine blaue Flecken (Schatten im Kettenhemd, Hufe, Lanzenschaft) werden grau wie Eisen
    small = np.zeros_like(blue)
    for comp in components(blue, 1):
        if len(comp) < cfg.get('min', 0):
            ys, xs = zip(*comp); small[list(ys), list(xs)] = True
    blue = blue & ~small
    sm = np.asarray(Image.fromarray((small * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 127
    sm = sm & fig & ~blue & (h > 0.52) & (h < 0.82) & (s > 0.10)
    steel = np.clip(0.18 + lum * 0.95, 0, 0.9)
    a = np.where(sm[..., None], np.dstack([steel * 0.97, steel * 0.98, steel * 1.0]), a)
    # Helligkeit je Fläche auf ihr Mittel beziehen: Mittel → 128, dunkle Falten darunter, Lichter darüber
    shade = np.full((H, W), 0.5)
    comps = components(blue, 60)
    info = []
    rx, ry = cfg.get('rock', (-1, -1))
    for comp in comps:
        ys, xs = np.array([p[0] for p in comp]), np.array([p[1] for p in comp])
        med = float(np.median(lum[ys, xs]))
        rel = lum[ys, xs] / max(med, 1e-3)
        # Der Waffenrock ist hellblau mit fast weißen Lichtern gemalt: dort sanfter, sonst wird er fleckig weiß
        rock = bool(np.any((ys == ry) & (xs == rx)))
        shade[ys, xs] = np.clip(0.5 + (rel - 1) * (0.36 if rock else 0.55), 0.18 if rock else 0.12, 0.78 if rock else 0.92)
        info.append({'n': len(comp), 'cx': round(float(xs.mean()) / W, 3), 'cy': round(float(ys.mean()) / H, 3),
                     'x0': round(xs.min() / W, 3), 'x1': round((xs.max() + 1) / W, 3), 'y0': round(ys.min() / H, 3), 'y1': round((ys.max() + 1) / H, 3)})
    info.sort(key=lambda d: -d['n'])
    # Lagen für die Wappenbilder: Schild, Banner, gestreut auf der Decke (nicht auf Banner, Waffenrock, Schild)
    lagen = {}
    if cfg:
        lab = np.full((H, W), -1)
        for i, comp in enumerate(comps):
            ys, xs = zip(*comp); lab[list(ys), list(xs)] = i
        bi = lab[cfg['banner'][1], cfg['banner'][0]]; ri = lab[cfg['rock'][1], cfg['rock'][0]]
        sy, sx = np.nonzero(shield)
        lagen['schild'] = [round(float(sx.mean()) / W, 4), round(float(sy.min() + (sy.max() - sy.min()) * 0.42) / H, 4), round(float(sx.max() - sx.min()) / W, 4)]
        ban = []
        for x in cfg['banner_x']:
            col = np.nonzero(lab[:, x] == bi)[0]
            if len(col): ban.append([round(x / W, 4), round(float(col.min() + col.max()) / 2 / H, 4), round(float(col.max() - col.min()) * 0.62 / W, 4)])
        lagen['banner'] = ban
        decke = blue & (lab != bi) & (lab != ri) & ~shield
        # Falten und Lichter in der Decke schließen, dann nur Punkte mit etwas Abstand zum Rand
        dimg = Image.fromarray((decke * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))
        decke = (np.asarray(dimg) > 127) & fig & ~shield
        er = np.asarray(Image.fromarray((decke * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9))) > 127
        step, pts = 52, []
        for r, y in enumerate(range(20, H, step)):
            for x in range(10 + (r % 2) * step // 2, W, step):
                if er[y, x]: pts.append([round(x / W, 4), round(y / H, 4)])
        lagen['decke'] = pts; lagen['decke_s'] = round(34 / W, 4)
        Image.fromarray(np.dstack([np.full((H, W, 3), 255, np.uint8), (decke * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(dst, f'{name}_decke.webp'), 'WEBP', lossless=True, method=6)
    base = np.dstack([a * 255, fig * 255.0]).astype(np.uint8)
    Image.fromarray(base, 'RGBA').save(os.path.join(dst, f'{name}.webp'), 'WEBP', quality=90, method=6)
    g = (shade * 255).astype(np.uint8)
    ton = np.dstack([g, g, g, (blue * 255).astype(np.uint8)])
    Image.fromarray(ton, 'RGBA').save(os.path.join(dst, f'{name}_ton.webp'), 'WEBP', lossless=True, method=6)
    ink = fig & (v < 0.30) & ~(blue & (s > 0.35))
    tinte = np.dstack([a * 255, ink * 255.0]).astype(np.uint8)
    Image.fromarray(tinte, 'RGBA').save(os.path.join(dst, f'{name}_tinte.webp'), 'WEBP', lossless=True, method=6)
    # Blaue Flächen als Bild zum Nachsehen (jede Fläche eine Farbe)
    dbg = np.full((H, W, 3), 240, np.uint8)
    rng = np.random.default_rng(3)
    for i, comp in enumerate(comps):
        ys, xs = zip(*comp); dbg[list(ys), list(xs)] = rng.integers(40, 230, 3)
    Image.fromarray(dbg).save(os.path.join(dst, f'{name}_flaechen.png'))
    print(json.dumps({'size': [W, H], 'lagen': lagen}))


if __name__ == '__main__':
    main()
