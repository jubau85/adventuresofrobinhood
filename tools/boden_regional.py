# Regionale Böden aus den gemalten Böden in assets/boden ableiten (gleicher Malstil, nahtlos kachelbar):
#   trocken_*   Mittelmeer (Iberien, Okzitanien, Italien, Inseln, Dalmatien): Sommer verdorrt gelb mit roter Erde,
#               im Frühling und Winter (Regenzeit) grün mit offenen Erdflecken
#   karg        Hochebenen und Trockengebiete (Meseta, Ebrotal, Südosten): offene Erde mit spärlichen Grasbüscheln
#   garrigue    Hügel im Süden: Kalkstein mit immergrünem, graugrünem Gestrüpp
#   waldboden_trocken  Kiefern- und Steineichenwald im Süden: Nadeln, trockenes Laub, helle Erde
#   steppe_*    Puszta und Tiefebenen im Osten: hohes, im Sommer strohfarbenes Gras
#   moorgras_*  Moor und Heide im Norden und Westen (Highlands, Connacht, Jütland, Lüneburg, Bretagne): Pfeifengras, Binsen
#   weide_*     Weideland (Irland, Wales, Normandie, Friesland, Alpen): kurz abgegrastes Gras mit Trittstellen
#   ortsboden_* festgetretene Erde in Dörfern, Städten, Burghöfen und auf Höfen, mit Grasresten und Kieseln
#   python3 -I tools/boden_regional.py [<ziel>]          (Standard: assets/boden; --vorschau <datei> für eine Übersicht,
#                                                         --nur <anfang> schreibt nur die Böden mit diesem Anfang)
import sys, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.join(ROOT, 'assets', 'boden')
S = 512


def lade(name):
    return np.asarray(Image.open(os.path.join(QUELLE, name + '.jpg')).convert('RGB').resize((S, S), Image.LANCZOS), dtype=np.float32) / 255


def rauschen(skala, seed, oktaven=3):
    """Kachelbares Rauschen 0..1 (gefiltertes weißes Rauschen über die FFT: periodisch auf 512 × 512)."""
    rng = np.random.default_rng(seed)
    fy = np.fft.fftfreq(S)[:, None]; fx = np.fft.fftfreq(S)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    out = np.zeros((S, S), np.float32)
    amp = 1.0
    for o in range(oktaven):
        k = skala * (2 ** o)
        spec = np.fft.fft2(rng.standard_normal((S, S))) * np.exp(-(f * S / k) ** 2)
        n = np.real(np.fft.ifft2(spec))
        out += amp * (n - n.mean()) / (n.std() + 1e-9)
        amp *= 0.5
    out = (out - out.min()) / (out.max() - out.min())
    return out


def maske(n, schwelle, weich=0.06):
    t = np.clip((n - (schwelle - weich)) / (2 * weich), 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


def hell(img):
    return (img * np.array([0.299, 0.587, 0.114], np.float32)).sum(-1, keepdims=True)


def verlauf(img, farben, kontrast=1.0):
    """Gradient-Map: Helligkeit des gemalten Bildes auf eine Farbleiste (dunkel … hell) legen."""
    L = hell(img)[..., 0]
    L = np.clip((L - L.mean()) * kontrast + 0.5, 0, 1)
    pos = np.linspace(0, 1, len(farben))
    F = np.array(farben, np.float32)
    out = np.stack([np.interp(L, pos, F[:, c]) for c in range(3)], -1)
    return out


def saett(img, s):
    L = hell(img)
    return np.clip(L + (img - L) * s, 0, 1)


def angleichen(img, ziel, staerke=1.0):
    """Mittlere Farbe auf ziel schieben (Struktur bleibt)."""
    m = img.reshape(-1, 3).mean(0)
    return np.clip(img + (np.array(ziel, np.float32) - m) * staerke, 0, 1)


def mische(a, b, m):
    return a * (1 - m) + b * m


def speichere(img, ziel, name):
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(os.path.join(ziel, name + '.jpg'), 'JPEG', quality=88)


def anteil(n, a):
    """Schwelle, über der der Anteil a des Rauschens liegt."""
    return float(np.quantile(n, 1 - a))


def toenen(img, ziel, kontrast=1.0):
    """Auf eine Farbe tönen, die gemalte Helligkeit (und damit alle Einzelheiten) bleibt."""
    L = hell(img)
    r = np.clip(1 + (L / L.mean() - 1) * kontrast, 0, 2.2)
    return np.clip(np.array(ziel, np.float32) * r, 0, 1)


def bueschel(bild, tex, n, a, schatten=0.38, weich=0.012):
    """Flecken (Heide, Gestrüpp) mit scharfem Rand und Schatten nach rechts unten auf das Bild setzen."""
    m = maske(n, anteil(n, a), weich)
    sch = np.clip(np.roll(np.roll(m, 4, 0), 5, 1) - m, 0, 1)
    out = bild * (1 - sch * schatten)
    return mische(out, tex, m)


def buesche(bild, tex, a, seed, rmin=5.0, rmax=13.0):
    """Runde Büsche von oben (Zistrose, Rosmarin, Kermeseiche): Scheiben mit gewelltem Rand, oben links Licht, unten
    rechts Schatten auf dem Boden; nahtlos über den Bildrand. a = bedeckter Anteil."""
    rng = np.random.default_rng(seed)
    rand_n = rauschen(36, seed + 1, 1)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    m = np.zeros((S, S), np.float32); licht = np.ones((S, S), np.float32); sch = np.zeros((S, S), np.float32)
    flaeche = 0.0
    while flaeche < a * S * S:
        cx, cy, r = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(rmin, rmax)
        flaeche += np.pi * r * r
        dx = (xx - cx + S / 2) % S - S / 2; dy = (yy - cy + S / 2) % S - S / 2
        d = np.sqrt(dx * dx + dy * dy) / r + (rand_n - 0.5) * 0.55
        inner = np.clip((1.0 - d) / 0.12, 0, 1)
        sdx, sdy = dx - r * 0.35, dy - r * 0.3
        ds = np.sqrt(sdx * sdx + sdy * sdy) / (r * 1.05) + (rand_n - 0.5) * 0.4
        sch = np.maximum(sch, np.clip((1.0 - ds) / 0.25, 0, 1))
        hl = np.clip(1.25 - 0.45 * (dx + dy) / (r * 1.4) - 0.25 * np.clip(d, 0, 1), 0.6, 1.4)
        neu = inner > m
        licht = np.where(neu, hl, licht)
        m = np.maximum(m, inner)
    sch = np.clip(sch - m, 0, 1)[..., None]
    out = bild * (1 - sch * 0.42)
    return mische(out, np.clip(tex * licht[..., None], 0, 1), m[..., None])


def erzeuge():
    wiese_s, wiese_f, wiese_h = lade('wiese_sommer'), lade('wiese_fruehling'), lade('wiese_herbst')
    heide_s, heide_h = lade('heide_sommer'), lade('heide_herbst')
    wald_s, wald_h = lade('waldboden_sommer'), lade('waldboden_herbst')
    acker, sand, kies, fels, schlamm = lade('acker_brach'), lade('sand'), lade('kies'), lade('fels'), lade('schlamm')

    # Erde des Südens: ockerbraun bis rötlich (Terra rossa), aus dem brachen Acker und dem Sand
    erde = mische(verlauf(acker, [(0.34, 0.21, 0.11), (0.64, 0.44, 0.26), (0.85, 0.68, 0.47)], 1.25), sand, 0.2)
    erde_hell = mische(erde, sand, 0.45)
    n_stein = rauschen(90, 5, 1)
    steine = maske(n_stein, anteil(n_stein, 0.05), 0.02)          # vereinzelte Steinchen aus dem Kies
    n_flecken = rauschen(10, 11)
    n_fein = rauschen(26, 12)
    erdflecken = lambda a, w=0.05: maske(n_flecken, anteil(n_flecken, a), w)

    # Trockenes Gras: verdorrt goldgelb (aus der Herbstwiese, als Gradient-Map)
    stroh = verlauf(wiese_h, [(0.26, 0.19, 0.08), (0.60, 0.48, 0.23), (0.84, 0.72, 0.42), (0.95, 0.87, 0.62)], 1.2)
    oliv = saett(angleichen(wiese_s, (0.43, 0.47, 0.23)), 0.85)  # graugrünes Gras der Regenzeit
    # Immergrünes Gestrüpp (Zistrose, Rosmarin, Kermeseiche): Heidebüschel graugrün getönt, Einzelheiten bleiben
    busch = saett(toenen(heide_s, (0.26, 0.30, 0.19), 0.9), 0.6)
    # Mohn im Frühling
    n_mohn = rauschen(120, 14, 1)
    mohn = maske(n_mohn, anteil(n_mohn, 0.012), 0.008)

    out = {}
    # Sommer: Stroh, Erdflecken, Steinchen, einzelne Büsche
    t = mische(stroh, erde, erdflecken(0.22))
    t = mische(t, kies, steine * 0.85)
    out['trocken_sommer'] = buesche(t, busch, 0.06, 101)
    # Frühling: grün mit Blüten (Frühlingswiese, gedämpft), offene Erde, roter Mohn
    f = mische(saett(angleichen(wiese_f, (0.47, 0.54, 0.23)), 0.85), stroh, maske(n_fein, anteil(n_fein, 0.15), 0.08) * 0.6)
    f = mische(f, erde, erdflecken(0.14))
    f = mische(f, kies, steine * 0.7)
    f = mische(f, np.array([0.78, 0.16, 0.10], np.float32) * np.ones_like(f), mohn)
    out['trocken_fruehling'] = buesche(f, busch, 0.06, 102)
    # Herbst: Stroh, nach den ersten Regen grünt es wieder
    h = mische(verlauf(wiese_h, [(0.23, 0.16, 0.08), (0.52, 0.40, 0.20), (0.74, 0.61, 0.35), (0.88, 0.78, 0.55)], 1.15), oliv, maske(n_fein, anteil(n_fein, 0.3), 0.1) * 0.6)
    h = mische(h, erde, erdflecken(0.22))
    h = mische(h, kies, steine * 0.85)
    out['trocken_herbst'] = buesche(h, busch, 0.06, 103)
    # Winter (Regenzeit, kein Schnee): graugrün mit Erdflecken
    w = mische(oliv, erde, erdflecken(0.18))
    w = mische(w, stroh, maske(n_fein, anteil(n_fein, 0.15), 0.08) * 0.5)
    w = mische(w, kies, steine * 0.8)
    out['trocken_winter'] = buesche(w, busch, 0.06, 104)

    # Karg: offene helle Erde, spärliche Grasbüschel, Steine, selten ein Busch
    n_gras = rauschen(34, 31, 2)
    k = mische(erde_hell, stroh, maske(n_gras, anteil(n_gras, 0.28), 0.03))
    n_k2 = rauschen(60, 32, 1)
    k = mische(k, kies, maske(n_k2, anteil(n_k2, 0.07), 0.02) * 0.9)
    out['karg'] = buesche(k, busch, 0.035, 105, 4, 9)

    # Garrigue: heller Kalkfels und Geröll, dazwischen dichtes graugrünes Gestrüpp
    kalk = verlauf(fels, [(0.46, 0.44, 0.39), (0.70, 0.67, 0.60), (0.88, 0.85, 0.77)], 1.1)
    n_g = rauschen(9, 41)
    g = mische(mische(erde_hell, kalk, maske(n_g, anteil(n_g, 0.45), 0.06)), kies, steine * 0.6)
    g = mische(g, stroh, maske(n_fein, anteil(n_fein, 0.25), 0.05) * 0.8)
    out['garrigue'] = buesche(g, busch, 0.36, 106, 6, 16)

    # Trockener Waldboden: Kiefernnadeln und Steineichenlaub auf heller Erde, etwas Unterholz
    wt = verlauf(wald_h, [(0.19, 0.14, 0.09), (0.40, 0.31, 0.20), (0.58, 0.48, 0.33), (0.74, 0.66, 0.50)], 1.15)
    wt = mische(wt, erde_hell, erdflecken(0.22) * 0.85)
    out['waldboden_trocken'] = buesche(wt, busch, 0.08, 107, 5, 12)

    # Steppe: hohes Gras, im Sommer strohblond mit silbrigem Federgras, im Frühling frisch grün
    feder = verlauf(wiese_h, [(0.40, 0.38, 0.28), (0.66, 0.64, 0.52), (0.86, 0.84, 0.74)], 1.1)
    n_f = rauschen(12, 51)
    st = verlauf(wiese_h, [(0.30, 0.23, 0.10), (0.62, 0.52, 0.27), (0.84, 0.74, 0.46), (0.95, 0.88, 0.66)], 1.15)
    st = mische(st, feder, maske(n_f, anteil(n_f, 0.35), 0.1) * 0.6)
    st = mische(st, erde, erdflecken(0.06) * 0.6)
    out['steppe_sommer'] = st
    n_f2 = rauschen(12, 52)
    out['steppe_fruehling'] = mische(saett(angleichen(wiese_s, (0.47, 0.55, 0.24)), 0.9), st, maske(n_f2, anteil(n_f2, 0.25), 0.1) * 0.5)
    sh = verlauf(wiese_h, [(0.24, 0.18, 0.11), (0.50, 0.41, 0.26), (0.70, 0.60, 0.42), (0.84, 0.76, 0.60)], 1.1)
    n_f3 = rauschen(12, 53)
    out['steppe_herbst'] = mische(sh, feder, maske(n_f3, anteil(n_f3, 0.35), 0.1) * 0.45)

    # Moorgras: olivbraune Bulten mit Heideflecken und nassen Stellen, im Herbst rostbraun (Pfeifengras, Adlerfarn)
    n_m = rauschen(14, 61, 2)
    n_n = rauschen(10, 62)
    nass = maske(n_n, anteil(n_n, 0.06), 0.03) * 0.6
    mg = verlauf(wiese_h, [(0.15, 0.14, 0.07), (0.34, 0.33, 0.17), (0.52, 0.50, 0.29), (0.70, 0.67, 0.46)], 1.15)
    mg = mische(bueschel(mg, heide_s, n_m, 0.3, 0.25, 0.03), schlamm, nass)
    out['moorgras_sommer'] = mg
    mh = verlauf(wiese_h, [(0.20, 0.12, 0.06), (0.40, 0.27, 0.15), (0.56, 0.42, 0.26), (0.70, 0.58, 0.40)], 1.15)
    mh = mische(bueschel(mh, heide_h, n_m, 0.3, 0.25, 0.03), schlamm, nass)
    out['moorgras_herbst'] = mh

    # Weide: kurz abgegrast (gleichmäßiger, weniger Blüten), kleine Trittstellen mit Erde
    from PIL import ImageFilter
    n_t = rauschen(40, 71, 1)
    tritt = maske(n_t, anteil(n_t, 0.04), 0.02)

    def weide(src, ziel):
        glatt = np.asarray(Image.fromarray((src * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1)), np.float32) / 255
        L = hell(glatt)
        flach = np.clip(L.mean() + (glatt - L.mean()) * 0.8, 0, 1)
        return mische(angleichen(flach, ziel), schlamm, tritt * 0.85)
    out['weide_fruehling'] = weide(wiese_s, (0.47, 0.60, 0.24))
    out['weide_sommer'] = weide(wiese_s, (0.42, 0.53, 0.21))
    out['weide_herbst'] = weide(mische(wiese_s, wiese_h, 0.55), (0.44, 0.45, 0.22))

    # Ortsboden: in Dörfern, Städten, Burghöfen und auf Höfen festgetretene Erde mit Grasresten (wo wenig gelaufen wird),
    # Kiesel und dunkleren Trittstellen; im Herbst und kahlen Winter schlammig, mit weniger Gras
    weg, weg_m = lade('weg'), lade('weg_matsch')
    n_g = rauschen(22, 81, 3); n_d = rauschen(34, 83, 2); n_k = rauschen(110, 85, 1)
    kiesel = maske(n_k, anteil(n_k, 0.035), 0.02)
    dunkel = maske(n_d, anteil(n_d, 0.18), 0.08)

    def ort(erde, gras, a_gras, nass):
        b = mische(erde, kies, kiesel * 0.8)
        b = mische(b, schlamm, dunkel * nass)
        return bueschel(b, gras, n_g, a_gras, 0.18, 0.05)
    out['ortsboden_fruehling'] = ort(angleichen(weg, (0.50, 0.42, 0.31), 0.6), wiese_f, 0.28, 0.35)
    out['ortsboden_sommer'] = ort(angleichen(weg, (0.53, 0.45, 0.33), 0.6), wiese_s, 0.24, 0.3)
    out['ortsboden_herbst'] = ort(mische(weg, weg_m, 0.6), mische(wiese_s, wiese_h, 0.6), 0.16, 0.6)
    return out


def main():
    args = sys.argv[1:]
    vorschau = None
    if '--vorschau' in args:
        i = args.index('--vorschau'); vorschau = args[i + 1]; del args[i:i + 2]
    nur = None
    if '--nur' in args:
        i = args.index('--nur'); nur = args[i + 1]; del args[i:i + 2]
    ziel = args[0] if args else QUELLE
    os.makedirs(ziel, exist_ok=True)
    bilder = {k: v for k, v in erzeuge().items() if not nur or k.startswith(nur)}
    for name, img in bilder.items():
        speichere(img, ziel, name)
    if vorschau:
        n = len(bilder); cols = 4; rows = (n + cols - 1) // cols; k = 256
        sheet = Image.new('RGB', (cols * k, rows * k), (0, 0, 0))
        for idx, (name, img) in enumerate(bilder.items()):
            im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
            # 2 × 2 gekachelt verkleinert: zeigt, ob die Nähte passen
            t = Image.new('RGB', (S * 2, S * 2)); [t.paste(im, (x * S, y * S)) for x in range(2) for y in range(2)]
            sheet.paste(t.resize((k, k)), ((idx % cols) * k, (idx // cols) * k))
        sheet.save(vorschau)
    print(len(bilder), 'Böden nach', ziel)


if __name__ == '__main__':
    main()
