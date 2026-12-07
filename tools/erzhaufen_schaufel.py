# Verkleinert die Schaufel im gemalten Erzhaufen (assets/orte/erzhaufen*.webp) auf die halbe Größe.
# Grund: die Schaufel war gut anderthalbmal so hoch wie ein Mensch; eine echte Schaufel reicht etwa bis zur Hüfte.
# Vorgehen: Stiel (warmes Holzbraun), Griff (alles über der Haufenspitze) und Blatt (Vieleck) herauslösen, die Lücke
# glatt aus der Umgebung füllen (Laplace) und die Steinstruktur von weiter links darüberlegen (nur Feinanteil),
# dann die Schaufel halb so groß wieder in den Haufen stecken. Läuft nur einmal: ist der Griff schon tief, passiert nichts.
#   python3 -I tools/erzhaufen_schaufel.py assets/orte/erzhaufen.webp [assets/orte/erzhaufen_winter.webp ...]
#   [--vorschau <ordner>]  schreibt Vorher/Nachher vierfach vergrößert
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

K = 0.5                      # neue Schaufelgröße
BLATT = [(76, 99), (99, 96), (111, 105), (110, 118), (107, 130), (96, 131), (74, 119)]
ZIEL = (100, 119)            # wohin die Blattspitze (unten Mitte) der kleinen Schaufel kommt
SPITZE = (97, 128)           # Blattspitze der großen Schaufel
VERSATZ = (-34, 2)           # woher die Steinstruktur für die Lücke kommt


def dehnen(m, n=1):
    for _ in range(n):
        q = m.copy()
        q[1:] |= m[:-1]; q[:-1] |= m[1:]; q[:, 1:] |= m[:, :-1]; q[:, :-1] |= m[:, 1:]
        m = q
    return m


def laplace(v, loch, schritte=900):
    # füllt v innerhalb von loch glatt aus dem Rand (Jacobi-Schritte), v: H×W×C
    v = v.copy()
    rand = ~loch
    v[loch] = v[rand].mean(0)
    for _ in range(schritte):
        p = np.pad(v, ((1, 1), (1, 1), (0, 0)), mode='edge')
        m = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4
        v[loch] = m[loch]
    return v


def bearbeiten(pfad, vorschau=None):
    im = Image.open(pfad).convert('RGBA')
    a = np.asarray(im).astype(np.float32) / 255
    H, W = a.shape[:2]
    rgb, al = a[..., :3], a[..., 3]
    yy, xx = np.mgrid[0:H, 0:W]
    deckend = al > 0.5
    if not (deckend[:30, 105:140]).any():
        print(os.path.basename(pfad), 'schon verkleinert, nichts zu tun'); return
    mx, mn = rgb.max(-1), rgb.min(-1)
    s = (mx - mn) / np.maximum(mx, 1e-6)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    holz = (r > g) & (g > b) & (s > 0.35) & (r - b > 0.2) & deckend & (xx >= 94) & (xx <= 140) & (yy <= 100)
    holz = dehnen(holz) & (xx >= 94) & (yy <= 100) & (al > 0.05)
    griff = deckend & (yy < 68) & (xx >= 100)
    bm = Image.new('L', (W, H), 0); ImageDraw.Draw(bm).polygon(BLATT, fill=255)
    blatt = np.asarray(bm) > 127
    schaufel = holz | griff | blatt
    loch = dehnen(schaufel | (dehnen(griff, 2) & (al > 0.02)), 1)

    # 1) Lücke glatt füllen (vormultipliziert, damit der Rand zum Durchsichtigen sauber bleibt)
    pm = np.concatenate([rgb * al[..., None], al[..., None]], -1)
    glatt = laplace(pm, loch)
    ga = glatt[..., 3]
    neu_a = np.clip((ga - 0.35) / 0.3, 0, 1)
    neu_rgb = glatt[..., :3] / np.maximum(ga[..., None], 1e-4)
    # 2) Feinstruktur der Steine von weiter links holen
    dx, dy = VERSATZ
    quelle = np.roll(np.roll(rgb, -dy, 0), -dx, 1)
    weich = np.asarray(Image.fromarray((quelle * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255
    fein = quelle - weich
    neu_rgb = np.clip(neu_rgb + fein * 1.1, 0, 1)
    aus = a.copy()
    aus[loch, :3] = neu_rgb[loch]
    aus[loch, 3] = neu_a[loch]

    # 3) Schaufel ausschneiden, verkleinern und wieder hineinstecken
    sm = a.copy(); sm[..., 3] *= schaufel
    ys, xs = np.where(schaufel)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    st = Image.fromarray((sm[y0:y1, x0:x1] * 255 + 0.5).astype(np.uint8), 'RGBA').convert('RGBa')
    st = st.resize((max(1, round((x1 - x0) * K)), max(1, round((y1 - y0) * K))), Image.LANCZOS).convert('RGBA')
    ox = round(ZIEL[0] - (SPITZE[0] - x0) * K); oy = round(ZIEL[1] - (SPITZE[1] - y0) * K)
    grund = Image.fromarray((np.clip(aus, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    # leichter Schlagschatten des Stiels auf dem Haufen (nach rechts unten), nur wo Haufen ist
    sch = np.zeros((H, W), np.float32)
    sa = np.asarray(st)[..., 3].astype(np.float32) / 255
    hy, hx = sa.shape
    sx, sy = ox + 2, oy + 1
    sch[max(0, sy):min(H, sy + hy), max(0, sx):min(W, sx + hx)] = sa[max(0, -sy):min(hy, H - sy), max(0, -sx):min(hx, W - sx)]
    ga2 = np.asarray(grund).astype(np.float32) / 255
    sch = np.asarray(Image.fromarray((sch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255
    ga2[..., :3] *= 1 - 0.35 * sch[..., None] * (ga2[..., 3:] > 0.5)
    grund = Image.fromarray((ga2 * 255 + 0.5).astype(np.uint8), 'RGBA')
    grund.alpha_composite(st, (ox, oy))
    if vorschau:
        os.makedirs(vorschau, exist_ok=True)
        bg = (60, 90, 50, 255)
        def gross(x):
            h = Image.new('RGBA', x.size, bg); h.alpha_composite(x); return h.resize((W * 4, H * 4), Image.NEAREST)
        v = Image.new('RGBA', (W * 8 + 20, H * 4), bg)
        v.paste(gross(im), (0, 0)); v.paste(gross(grund), (W * 4 + 20, 0))
        v.save(os.path.join(vorschau, os.path.basename(pfad)[:-5] + '_vorher_nachher.png'))
    grund.save(pfad, 'WEBP', quality=90, method=6)
    print(os.path.basename(pfad), 'Schaufel', f'{x1 - x0}×{y1 - y0}', '→', st.size, 'bei', (ox, oy))


if __name__ == '__main__':
    args = sys.argv[1:]
    vs = None
    if '--vorschau' in args:
        i = args.index('--vorschau'); vs = args[i + 1]; del args[i:i + 2]
    for p in args:
        bearbeiten(p, vs)
