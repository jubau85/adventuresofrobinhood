# Waffen, Schilde und Werkzeuge als 3D-Teile für die Hände der Grundfigur (src/grund3d.js g3Dinge, src/nah3d.js).
# Jedes Ding liegt im Raum der Faust: Ursprung = Mitte der Faust (Handfläche, GRUND3D[g].griff), Y = Daumenachse (Klinge,
# Schaft, Oberkante des Schildes), X = von der Handwurzel zu den Fingern (Schneide, Axtblatt, Hammerkopf), Z = Handrücken
# (Schauseite des Schildes). Das Spiel setzt das Ding starr an den Handknochen; links gespiegelt, damit Z auch dort der
# Handrücken ist.
# Teile je Werkstoff, als eigene Gitter "<ding>.<art>": metall (Eisen, glänzt), holz, leder, bemalt (Schauseite der
# Schilde in der Wappenfarbe). Farbe je Ecke: R Helligkeit, G Anteil der Zweitfarbe, B Anteil der Drittfarbe (wie die
# Kleider der Grundfigur; welche Palettenfarben das sind, legt grund3d.js G3_DING_ART fest: Metall Stahl/Eisen/Dunkel,
# Holz Holz/Leder/Weiß, Leder Leder/Holz/Dunkel, bemalt Wappenfarbe/Holz/Leder). Helligkeit über 1 nur beim Metall (Schneiden).
# Aufruf: /opt/blender-venv/bin/python -I tools/waffen3d.py -- <ziel.glb> [ding …]
import bpy, sys, os, math, random

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
ZIEL = os.path.abspath(args[0]); NUR = set(args[1:])

# ---------------------------------------------------------------- Werkzeugkasten
class Ding:
    def __init__(self, name):
        self.name = name; self.teile = {}
    def teil(self, art):
        return self.teile.setdefault(art, {'v': [], 'f': [], 'c': []})

def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, s): return (a[0] * s, a[1] * s, a[2] * s)
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def kreuz(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

def farbe(c):
    if isinstance(c, (int, float)): return (float(c), 0.0, 0.0)
    return (float(c[0]), float(c[1]) if len(c) > 1 else 0.0, float(c[2]) if len(c) > 2 else 0.0)

def zug(d, art, st, kappe0=True, kappe1=True, ring=True):
    """Zug durch Stationen (o, U, V, punkte, farbe): Punkt = o + u·U + v·V. Gleich viele Punkte je Station; eine Station
    mit einem Punkt ist eine Spitze. farbe: eine Farbe für die Station oder eine Liste je Punkt. ring: Querschnitt
    geschlossen."""
    T = d.teil(art); idx = []
    for o, U, V, pts, c in st:
        r = []
        for k, (u, v) in enumerate(pts):
            T['v'].append(add(o, add(mul(U, u), mul(V, v))))
            T['c'].append(farbe(c[k] if isinstance(c, list) else c))
            r.append(len(T['v']) - 1)
        idx.append(r)
    for a, b in zip(idx, idx[1:]):
        n = max(len(a), len(b)); m = n if ring else n - 1
        for k in range(m):
            k1 = (k + 1) % n
            if len(a) == 1: T['f'].append((a[0], b[k1], b[k]))
            elif len(b) == 1: T['f'].append((a[k], a[k1], b[0]))
            else: T['f'].append((a[k], a[k1], b[k1], b[k]))
    if ring:
        if kappe0 and len(idx[0]) > 2: T['f'].append(tuple(reversed(idx[0])))
        if kappe1 and len(idx[-1]) > 2: T['f'].append(tuple(idx[-1]))

def achse(a, s, pts, c, o=(0, 0, 0)):
    """Station auf der Achse a ('x', 'y', 'z') an der Stelle s; Punkte (u, v) in den beiden anderen Achsen"""
    if a == 'y': return (add(o, (0, s, 0)), X, Z, pts, c)
    if a == 'x': return (add(o, (s, 0, 0)), Y, Z, pts, c)
    return (add(o, (0, 0, s)), X, Y, pts, c)

def ellipse(rx, rz=None, n=10, ph=0.0, dx=0.0, dz=0.0):
    rz = rx if rz is None else rz
    return [(dx + rx * math.cos(ph + 2 * math.pi * k / n), dz + rz * math.sin(ph + 2 * math.pi * k / n)) for k in range(n)]

def drehkoerper(d, art, ys, rs, c, n=10, rz=None, o=(0, 0, 0), a='y', spitze0=False, spitze1=False):
    """Rund um die Achse a: ys Stellen, rs Halbmesser (oder (rx, rz)), c Farbe je Stelle oder eine"""
    st = []
    for i, (y, r) in enumerate(zip(ys, rs)):
        f = c[i] if isinstance(c, list) else c
        if (i == 0 and spitze0) or (i == len(ys) - 1 and spitze1): st.append(achse(a, y, [(0, 0)], f, o)); continue
        rx, rr = (r if isinstance(r, tuple) else (r, r if rz is None else r * rz))
        st.append(achse(a, y, ellipse(rx, rr, n), f, o))
    zug(d, art, st)

def rohr(d, art, pfad, r, c, n=6, kappen=True):
    """Dünnes Rohr entlang der Punkte pfad (Saite, Bügel, Randleiste)"""
    st = []
    for i, p in enumerate(pfad):
        t = norm(sub(pfad[min(i + 1, len(pfad) - 1)], pfad[max(i - 1, 0)]))
        ref = Z if abs(dot(t, Z)) < 0.9 else X
        U = norm(kreuz(t, ref)); V = kreuz(t, U)
        st.append((p, U, V, ellipse(r, r, n), c))
    zug(d, art, st, kappen, kappen)

def niete(d, art, p, nrm, r, c=1.05, n=6):
    """Nietkopf (flache Kuppel) bei p, nach außen nrm"""
    t = norm(nrm); ref = Z if abs(dot(t, Z)) < 0.9 else X
    U = norm(kreuz(t, ref)); V = kreuz(t, U)
    st = [(add(p, mul(t, -r * 0.3)), U, V, ellipse(r, r, n), c * 0.8), (add(p, mul(t, r * 0.35)), U, V, ellipse(r * 0.8, r * 0.8, n), c),
          (add(p, mul(t, r * 0.7)), U, V, [(0, 0)], c * 1.1)]
    zug(d, art, st)

def platte(d, art, umriss, z0, z1, c0, c1=None, crand=None, ebene='xy'):
    """Flache Platte aus dem Umriss (Punkte im Uhrzeigersinn egal) zwischen z0 und z1 (Dicke senkrecht zur Ebene)"""
    T = d.teil(art); c1 = c0 if c1 is None else c1; crand = c0 if crand is None else crand
    def P(u, v, w):
        return (u, v, w) if ebene == 'xy' else (u, w, v) if ebene == 'xz' else (w, u, v)
    n = len(umriss); b = len(T['v'])
    for (u, v) in umriss: T['v'].append(P(u, v, z0)); T['c'].append(farbe(c0))
    for (u, v) in umriss: T['v'].append(P(u, v, z1)); T['c'].append(farbe(c1))
    T['f'].append(tuple(range(b, b + n))); T['f'].append(tuple(range(b + 2 * n - 1, b + n - 1, -1)))
    r = len(T['v'])
    for (u, v) in umriss: T['v'].append(P(u, v, z0)); T['c'].append(farbe(crand))
    for (u, v) in umriss: T['v'].append(P(u, v, z1)); T['c'].append(farbe(crand))
    for k in range(n):
        k1 = (k + 1) % n
        T['f'].append((r + k, r + k1, r + n + k1, r + n + k))

def bogenplatte(d, art, umriss, mitte, zf, dicke, cv, ch, cr, ringe=4):
    """Gewölbte Platte (Schild): Umriss sternförmig um mitte, Vorderseite bei zf(x, y), Rückseite dicke dahinter.
    cv Vorderseite, ch Rückseite, cr Rand. Gibt die Punkte des vorderen Randes zurück (für Randleiste und Nägel)."""
    T = d.teil(art); n = len(umriss)
    def flaeche(dz, c, umkehren):
        b = len(T['v'])
        T['v'].append((mitte[0], mitte[1], zf(*mitte) + dz)); T['c'].append(farbe(c))
        for i in range(1, ringe + 1):
            t = i / ringe
            for (u, v) in umriss:
                x = mitte[0] + (u - mitte[0]) * t; y = mitte[1] + (v - mitte[1]) * t
                T['v'].append((x, y, zf(x, y) + dz)); T['c'].append(farbe(c))
        def q(i, k): return b + 1 + (i - 1) * n + (k % n)
        for k in range(n):
            f = (b, q(1, k), q(1, k + 1))
            T['f'].append(tuple(reversed(f)) if umkehren else f)
        for i in range(1, ringe):
            for k in range(n):
                f = (q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1))
                T['f'].append(tuple(reversed(f)) if umkehren else f)
        return [q(ringe, k) for k in range(n)]
    vorn = flaeche(0.0, cv, False); hinten = flaeche(-dicke, ch, True)
    r = len(T['v'])
    for k in vorn: T['v'].append(T['v'][k]); T['c'].append(farbe(cr))
    for k in hinten: T['v'].append(T['v'][k]); T['c'].append(farbe(cr))
    for k in range(n):
        k1 = (k + 1) % n
        T['f'].append((r + k, r + n + k, r + n + k1, r + k1))
    return [(x, y, zf(x, y)) for (x, y) in umriss]

# Farben: Helligkeit allein, oder (Helligkeit, Zweit, Dritt)
STAHL, SCHNEIDE, KEHLE, EISEN, DUNKEL = 1.12, 1.4, 0.82, 0.78, (0.9, 1.0, 0.0)
HOLZ, HOLZ_D, LEDERBAND = 1.0, 0.8, (1.0, 1.0, 0.0)

def wicklung(d, art, y0, y1, rx, rz, n=8, schritt=0.012, hell=(1.0, 0.72)):
    """Griff mit Lederwicklung: Ringe abwechselnd hell und dunkel"""
    k = max(2, int(round((y1 - y0) / schritt)))
    st = [achse('y', y0 + (y1 - y0) * i / k, ellipse(rx * (1.0 if i % 2 == 0 else 1.06), rz * (1.0 if i % 2 == 0 else 1.06), n), hell[i % 2]) for i in range(k + 1)]
    zug(d, art, st)

# ---------------------------------------------------------------- Klingen
def klinge(d, y0, L, w0, w1, t, kehle=0.7, spitze=0.12, einschneidig=False, breit_vorn=None):
    """Zweischneidige Klinge (Hohlkehle bis kehle·L) oder einschneidig (Falchion: Rücken bei −X, Schneide +X)"""
    st = []; N = 9
    for i in range(N + 1):
        q = i / N; y = y0 + L * q
        if q >= 1.0: st.append(achse('y', y, [(0.0 if not einschneidig else -w1 * 0.3, 0)], SCHNEIDE)); break
        w = w0 + (w1 - w0) * min(1, q / (1 - spitze))
        if breit_vorn: w = w0 + (breit_vorn - w0) * min(1, q / 0.8)
        if q > 1 - spitze: w *= max(0.05, (1 - q) / spitze) ** 0.8
        tc = t * (1 - 0.45 * q); te = tc * 0.25
        tf = tc * 0.45 if q < kehle and not einschneidig else tc
        if einschneidig:
            sp = -w * 0.35; ed = w * 0.65
            pts = [(ed, 0), (ed - 0.006, te), (sp + 0.004, tc), (sp, tc * 0.6), (sp, -tc * 0.6), (sp + 0.004, -tc), (ed - 0.006, -te)]
            col = [SCHNEIDE, STAHL * 1.08, STAHL, EISEN, EISEN, STAHL, STAHL * 1.08]
        else:
            h = w / 2; f = w * 0.16; b = w * 0.14
            pts = [(h, 0), (h - b, te), (f, tc), (0, tf), (-f, tc), (-h + b, te), (-h, 0), (-h + b, -te), (-f, -tc), (0, -tf), (f, -tc), (h - b, -te)]
            kc = KEHLE if q < kehle else STAHL
            col = [SCHNEIDE, STAHL * 1.1, STAHL, kc, STAHL, STAHL * 1.1, SCHNEIDE, STAHL * 1.1, STAHL, kc, STAHL, STAHL * 1.1]
        st.append(achse('y', y, pts, col))
    zug(d, 'metall', st)

def parier(d, y, breit, hoch=0.016, dick=0.02, gebogen=0.0):
    st = []
    for i in range(9):
        q = i / 8 * 2 - 1; x = q * breit / 2
        s = 1 - 0.35 * abs(q)
        yy = y + gebogen * q * q
        st.append(achse('x', x, [(yy - hoch / 2 * s, -dick / 2 * s), (yy + hoch / 2 * s, -dick / 2 * s), (yy + hoch / 2 * s, dick / 2 * s), (yy - hoch / 2 * s, dick / 2 * s)], EISEN))
    zug(d, 'metall', st)
    for sx in (-1, 1): niete(d, 'metall', (sx * breit / 2, y, 0), (sx, 0, 0), hoch * 0.7, EISEN)

def knauf(d, y, art='scheibe', r=0.028):
    if art == 'scheibe':      # Radknauf: Scheibe mit Kante, Mitte erhaben
        st = [achse('z', z, ellipse(rr, rr, 14, dz=0), c, o=(0, y, 0)) for z, rr, c in
              [(-0.013, 0.012, EISEN), (-0.011, r * 0.85, EISEN), (-0.008, r, STAHL), (0.008, r, STAHL), (0.011, r * 0.85, EISEN), (0.013, 0.012, EISEN)]]
        zug(d, 'metall', st)
    elif art == 'nuss':       # Paranussknauf
        drehkoerper(d, 'metall', [y + 0.025, y + 0.018, y, y - 0.02, y - 0.03], [(0.006, 0.006), (0.018, 0.012), (r * 0.95, r * 0.6), (0.016, 0.011), (0.004, 0.004)],
                    [EISEN, STAHL, STAHL, EISEN, EISEN], n=12)
    else:                     # Kugel
        drehkoerper(d, 'metall', [y + 0.018, y + 0.012, y, y - 0.012, y - 0.018], [0.006, 0.014, r * 0.7, 0.014, 0.004], [EISEN, STAHL, STAHL, EISEN, EISEN], n=10, spitze1=True)

def schwert(name, L, griff, parier_b, knauf_art='scheibe', w0=0.052, w1=0.036, t=0.009, kehle=0.72):
    d = Ding(name)
    g2 = griff / 2
    wicklung(d, 'leder', -g2, g2, 0.014, 0.012)
    parier(d, g2 + 0.009, parier_b)
    knauf(d, -g2 - 0.022, knauf_art)
    klinge(d, g2 + 0.017, L, w0, w1, t, kehle)
    return d

def falchion():
    d = Ding('falchion')
    wicklung(d, 'leder', -0.05, 0.05, 0.014, 0.012)
    parier(d, 0.059, 0.15, gebogen=-0.008)
    knauf(d, -0.068, 'kugel')
    klinge(d, 0.067, 0.68, 0.04, 0.04, 0.009, einschneidig=True, breit_vorn=0.068, spitze=0.16)
    return d

# ---------------------------------------------------------------- Stangen, Äxte, Kolben
def schaft(d, y0, y1, r=0.015, r1=None, n=8, c=HOLZ, rz=None, wellig=0.0, seed=1):
    r1 = r if r1 is None else r1
    k = max(2, int((y1 - y0) / 0.12)); rnd = random.Random(seed)
    st = []
    for i in range(k + 1):
        q = i / k; rr = r + (r1 - r) * q
        pts = []
        for j in range(n):
            a = 2 * math.pi * j / n; f = 1 + wellig * (rnd.random() - 0.5)
            pts.append((rr * f * math.cos(a), rr * f * (rz or 1) * math.sin(a)))
        st.append(achse('y', y0 + (y1 - y0) * q, pts, c if not isinstance(c, list) else c[i % len(c)]))
    zug(d, 'holz', st)

def zwinge(d, y0, y1, r, c=EISEN, n=8):
    drehkoerper(d, 'metall', [y0, y0 + 0.002, y1 - 0.002, y1], [r * 0.96, r, r, r * 0.96], c, n=n)

def spitze_blatt(d, y0, L, w, t, tuelle=0.1, rt=0.016, niet=True):
    """Tülle (Kegel über dem Schaft) und Blatt (Rautenquerschnitt mit Grat)"""
    drehkoerper(d, 'metall', [y0, y0 + 0.008, y0 + tuelle * 0.5, y0 + tuelle], [rt * 1.12, rt * 1.08, rt * 0.9, rt * 0.62], [EISEN * 0.85, EISEN, STAHL * 0.95, STAHL], n=8)
    if niet:
        for s in (-1, 1): niete(d, 'metall', (0, y0 + tuelle * 0.35, s * rt * 1.0), (0, 0, s), 0.004, EISEN)
    st = []; ys = [0.0, 0.18, 0.45, 0.7, 0.9, 1.0]; ws = [0.25, 0.85, 1.0, 0.75, 0.35, 0]
    for q, f in zip(ys, ws):
        y = y0 + tuelle + L * q
        if f == 0: st.append(achse('y', y, [(0, 0)], SCHNEIDE)); continue
        ww = w * f; tt = t * (1 - 0.5 * q) * (1 if q > 0 else 1.6)
        pts = [(ww, 0), (0.35 * ww, 0.55 * tt), (0, tt), (-0.35 * ww, 0.55 * tt), (-ww, 0), (-0.35 * ww, -0.55 * tt), (0, -tt), (0.35 * ww, -0.55 * tt)]
        st.append(achse('y', y, pts, [SCHNEIDE, STAHL, STAHL * 1.15, STAHL, SCHNEIDE, STAHL, STAHL * 1.15, STAHL]))
    zug(d, 'metall', st)

def speer(name, unten, oben, kopf, breite, r=0.015, tuelle=0.1):
    d = Ding(name)
    schaft(d, unten + 0.04, oben - kopf - tuelle + 0.02, r, r * 0.9)
    zwinge(d, unten, unten + 0.045, r * 1.05)
    drehkoerper(d, 'metall', [unten - 0.004, unten], [r * 0.6, r * 1.0], EISEN, n=8)
    spitze_blatt(d, oben - kopf - tuelle, kopf, breite, 0.0055, tuelle, r)
    return d

def axtblatt(d, y_mitte, auge_h, auge_b, auge_t, x_schneide, schneide_oben, schneide_unten, hals=0.4, hals_h=None, bart=0.0, nacken=0.02):
    """Auge (Tülle um den Stiel) und Blatt nach +X; die Schneide reicht von schneide_unten bis schneide_oben"""
    # Auge
    st = [achse('y', y_mitte + s * auge_h / 2, [(-auge_b / 2 - nacken, -auge_t / 2), (auge_b / 2, -auge_t / 2), (auge_b / 2, auge_t / 2), (-auge_b / 2 - nacken, auge_t / 2)], EISEN)
          for s in (-1, 1)]
    zug(d, 'metall', st)
    hh = hals_h or auge_h * 0.65
    ys = [0.0, hals, 0.75, 1.0]
    st = []
    for q in [0.0, 0.2, hals, 0.6, 0.8, 0.93, 1.0]:
        x = auge_b / 2 - 0.002 + (x_schneide - auge_b / 2) * q
        if q <= hals:
            t = q / max(hals, 1e-6); lo = y_mitte - auge_h / 2 + (auge_h - hh) / 2 * t; hi = y_mitte + auge_h / 2 - (auge_h - hh) / 2 * t
        else:
            t = (q - hals) / (1 - hals); tt = t ** 0.7
            lo = (y_mitte - hh / 2) + (schneide_unten - (y_mitte - hh / 2)) * tt - bart * math.sin(t * math.pi) * 0.3
            hi = (y_mitte + hh / 2) + (schneide_oben - (y_mitte + hh / 2)) * tt
        dk = auge_t * (0.85 - 0.8 * q) if q < 1 else 0.0012
        dk = max(dk, 0.0012); dl = min(0.006, (hi - lo) * 0.2)
        c = SCHNEIDE if q >= 0.93 else STAHL if q > 0.5 else EISEN
        pts = [(lo, 0), (lo + dl, dk / 2), (hi - dl, dk / 2), (hi, 0), (hi - dl, -dk / 2), (lo + dl, -dk / 2)]
        st.append(achse('x', x, pts, c))
    zug(d, 'metall', st)
    for s in (-1, 1): niete(d, 'metall', (0, y_mitte, s * auge_t / 2), (0, 0, s), 0.004, EISEN * 0.9)

def axt(name, unten, oben, kopf_y, auge_h, x_schneide, s_oben, s_unten, r=0.016, bart=0.0, stiel_c=HOLZ):
    d = Ding(name)
    st = []; k = 10
    for i in range(k + 1):
        q = i / k; y = unten + (oben - unten) * q
        rr = r * (1.3 - 0.3 * min(1, q * 4))     # Stiel unten verdickt (Knauf)
        st.append(achse('y', y, ellipse(rr, rr * 0.78, 8), stiel_c))
    zug(d, 'holz', st)
    if name in ('streitaxt', 'daenenaxt'): wicklung(d, 'leder', -0.05, 0.05, r * 1.08, r * 0.86, n=8)
    axtblatt(d, kopf_y, auge_h, 0.034, r * 2.0, x_schneide, s_oben, s_unten, bart=bart)
    return d

def hammerkopf(d, y, laenge_vorn, laenge_hinten, q=0.03, spitz_hinten=True, oben=0.0):
    # Auge
    zug(d, 'metall', [achse('y', y + s * 0.035, [(-0.02, -0.02), (0.02, -0.02), (0.02, 0.02), (-0.02, 0.02)], EISEN) for s in (-1, 1)])
    # Bahn nach +X: Vierkant, vorn mit Kanten und rauer Schlagfläche
    st = [achse('x', x, [(y - h, -h), (y + h, -h), (y + h, h), (y - h, h)], c) for x, h, c in
          [(0.019, q * 0.45, EISEN), (laenge_vorn * 0.6, q * 0.42, STAHL), (laenge_vorn - 0.004, q * 0.5, STAHL), (laenge_vorn, q * 0.44, SCHNEIDE)]]
    zug(d, 'metall', st)
    if laenge_hinten:
        st = [achse('x', -x, [(y - h - dy, -h), (y + h - dy, -h), (y + h - dy, h), (y - h - dy, h)] if h else [(y - dy, 0)], c) for x, h, dy, c in
              [(0.019, q * 0.42, 0, EISEN), (laenge_hinten * 0.5, q * 0.28, 0.006, STAHL), (laenge_hinten * 0.85, q * 0.12, 0.016, STAHL),
               (laenge_hinten, 0 if spitz_hinten else q * 0.1, 0.024, SCHNEIDE)]]
        zug(d, 'metall', st)
    if oben:
        drehkoerper(d, 'metall', [y + 0.03, y + 0.04, y + 0.04 + oben], [0.012, 0.009, 0.0], [EISEN, STAHL, SCHNEIDE], n=4, spitze1=True)

def kriegshammer():
    d = Ding('kriegshammer')
    schaft(d, -0.106, 0.66, 0.015, 0.014, rz=0.85)
    wicklung(d, 'leder', -0.05, 0.05, 0.016, 0.0135)
    for s in (-1, 1):   # Schienen den Stiel hinab
        zug(d, 'metall', [achse('y', y, [(-0.006, s * 0.0125), (0.006, s * 0.0125), (0.006, s * 0.0155), (-0.006, s * 0.0155)], EISEN) for y in (0.42, 0.6)])
        for y in (0.45, 0.52, 0.58): niete(d, 'metall', (0, y, s * 0.0155), (0, 0, s), 0.003, EISEN)
    hammerkopf(d, 0.635, 0.062, 0.13, q=0.034, oben=0.07)
    return d

def streitkolben():
    d = Ding('streitkolben')
    schaft(d, -0.1, 0.45, 0.0145, 0.014)
    wicklung(d, 'leder', -0.055, 0.055, 0.016, 0.016)
    zwinge(d, -0.105, -0.085, 0.016)
    drehkoerper(d, 'metall', [0.42, 0.44, 0.555, 0.565, 0.58], [0.019, 0.021, 0.021, 0.017, 0.0], [EISEN, EISEN, EISEN, STAHL, STAHL], n=8, spitze1=True)
    for k in range(6):   # Schlagblätter
        a = 2 * math.pi * k / 6; R = (math.cos(a), 0, math.sin(a)); Tn = (-math.sin(a), 0, math.cos(a))
        st = []
        for y, r1 in [(0.43, 0.024), (0.46, 0.046), (0.52, 0.05), (0.55, 0.038), (0.56, 0.026)]:
            st.append(((0, y, 0), R, Tn, [(0.019, -0.0035), (r1, -0.0015), (r1, 0.0015), (0.019, 0.0035)], [EISEN, SCHNEIDE, SCHNEIDE, EISEN]))
        zug(d, 'metall', st)
    return d

def knueppel():
    d = Ding('knueppel')
    st = []; rnd = random.Random(7)
    for i in range(12):
        q = i / 11; y = -0.12 + 0.8 * q
        r = 0.017 + 0.026 * max(0, (q - 0.25) / 0.75) ** 1.4
        if q > 0.95: r *= 0.6
        pts = []
        for j in range(9):
            a = 2 * math.pi * j / 9; f = 1 + 0.18 * (rnd.random() - 0.5) * (q > 0.3)
            pts.append((r * f * math.cos(a), r * f * math.sin(a)))
        st.append(achse('y', y, pts, HOLZ_D if i % 3 == 0 else HOLZ))
    zug(d, 'holz', st)
    wicklung(d, 'leder', -0.06, 0.05, 0.0185, 0.0185)
    for k in range(5):   # Ast-Knubbel
        a = k * 2.4; y = 0.3 + k * 0.08; r = 0.03 + k * 0.004
        niete(d, 'holz', (r * math.cos(a), y, r * math.sin(a)), (math.cos(a), 0.3, math.sin(a)), 0.012, HOLZ_D)
    return d

def pilgerstab():
    d = Ding('pilgerstab')
    schaft(d, -1.0, 0.7, 0.016, 0.0155, wellig=0.08)
    drehkoerper(d, 'holz', [0.69, 0.7, 0.72, 0.745, 0.765, 0.775], [0.016, 0.022, 0.03, 0.03, 0.02, 0.0], [HOLZ, HOLZ, HOLZ_D, HOLZ, HOLZ_D, HOLZ], n=10, spitze1=True)
    zwinge(d, -1.0, -0.95, 0.0165)
    drehkoerper(d, 'metall', [-1.012, -1.0], [0.008, 0.016], EISEN, n=8)
    wicklung(d, 'leder', -0.06, 0.06, 0.0175, 0.0175)
    return d

def gabel(name='mistgabel'):
    d = Ding(name)
    schaft(d, -0.66, 0.7, 0.016, 0.015)
    zwinge(d, 0.66, 0.72, 0.017)
    # Querstück und zwei Zinken, leicht nach vorn (+Z) gebogen
    zug(d, 'metall', [achse('x', x, [(0.715, -0.008), (0.735, -0.008), (0.735, 0.008), (0.715, 0.008)], EISEN) for x in (-0.06, 0.06)])
    for sx in (-1, 1):
        pf = [(sx * 0.055, 0.72 + 0.27 * q, 0.04 * q * q) for q in [0, 0.25, 0.5, 0.75, 1.0]]
        st = []
        for i, p in enumerate(pf):
            r = 0.0065 * (1 - 0.8 * i / 4)
            st.append((p, X, Z, ellipse(r, r, 6) if i < 4 else [(0, 0)], STAHL if i < 3 else SCHNEIDE))
        zug(d, 'metall', st)
    return d

def sense():
    d = Ding('sense')
    # Wurf (Stiel) leicht geschwungen, zwei Griffe nach +Z
    st = []
    for i in range(14):
        q = i / 13; y = -0.52 + 1.72 * q
        st.append(achse('y', y, ellipse(0.016, 0.016, 8, dx=0.03 * math.sin(q * math.pi)), HOLZ))
    zug(d, 'holz', st)
    for y in (0.22, -0.32):
        zug(d, 'holz', [achse('z', z, ellipse(0.011, 0.011, 6, dx=0.03 * math.sin((y + 0.52) / 1.72 * math.pi), dz=y), HOLZ_D) for z in (0.0, 0.12)])
    # Blatt am oberen Ende: lang nach +X, gekrümmt nach −Z, flach (Ebene X-Z)
    st = []
    for i in range(12):
        q = i / 11; x = 0.01 + 0.62 * q; zc = -0.16 * q * q; w = 0.065 * (1 - q) + 0.004
        y = 1.18 - 0.03 * q
        if i == 11: st.append(achse('x', x, [(y, zc)], SCHNEIDE)); break
        st.append(achse('x', x, [(y - 0.0015, zc - w * 0.2), (y - 0.0015, zc + w * 0.8), (y + 0.0015, zc + w * 0.8), (y + 0.0015, zc - w * 0.2)], [SCHNEIDE, STAHL, STAHL, SCHNEIDE]))
    zug(d, 'metall', st)
    zwinge(d, 1.14, 1.19, 0.018)
    return d

def hacke(name='hacke', L=1.1, griff=0.21):
    d = Ding(name)
    oben = L - griff
    schaft(d, -griff, oben, 0.017, 0.016)
    drehkoerper(d, 'metall', [oben - 0.06, oben - 0.055, oben + 0.005, oben + 0.01], [0.022, 0.025, 0.025, 0.02], EISEN, n=8)
    st = []
    for i in range(6):
        q = i / 5; x = 0.02 + 0.15 * q; y = oben - 0.025 - 0.05 * q; w = 0.05 + 0.07 * q
        t = 0.008 * (1 - q) + 0.002
        st.append(achse('x', x, [(y - t, -w / 2), (y + t, -w / 2), (y + t, w / 2), (y - t, w / 2)], SCHNEIDE if q == 1 else EISEN if q < 0.4 else STAHL))
    zug(d, 'metall', st)
    return d

def bogen(name, L, wicklung_farbe=LEDERBAND, saite=True):
    d = Ding(name)
    h = L / 2; a = 0.085 * L
    st = []; N = 16
    for i in range(N + 1):
        q = i / N * 2 - 1; y = q * h
        xc = -a * q * q
        tx = 0.026 * (1 - 0.55 * abs(q)) + 0.006; tz = 0.03 * (1 - 0.5 * abs(q)) + 0.006
        c = wicklung_farbe if abs(y) < 0.055 else (0.8, 0, 1.0) if abs(q) > 0.97 else HOLZ * (1.05 if i % 2 else 0.95)
        st.append(achse('y', y, ellipse(tx / 2, tz / 2, 8, dx=xc), c))
    zug(d, 'holz', st)
    if saite:
        rohr(d, 'holz', [(-a + 0.002, -h + 0.02, 0), (-a + 0.002, h - 0.02, 0)], 0.0016, (0.6, 0.0, 1.0), n=4)
    return d

def armbrust():
    d = Ding('armbrust')
    # Säule: oben (−X) die Rinne für den Bolzen, hinten der breitere Kolben
    st = []
    for y in [-0.33, -0.3, -0.16, -0.05, 0.1, 0.3, 0.46]:
        hinten = max(0, min(1, (-0.05 - y) / 0.2))
        xo, xu, zb = -0.02, 0.026 + 0.028 * hinten, 0.021 + 0.004 * hinten
        pts = [(xo, -zb), (xo, -0.004), (xo + 0.004, 0), (xo, 0.004), (xo, zb), (xu, zb), (xu, -zb)]
        st.append(achse('y', y, pts, [HOLZ, HOLZ, (0.55, 0, 0), HOLZ, HOLZ, HOLZ_D, HOLZ_D]))
    zug(d, 'holz', st)
    # Bogen (Horn und Sehnen: dunkel), Spitzen zum Schützen gebogen
    st = []
    for i in range(13):
        q = i / 12 * 2 - 1; z = q * 0.34; y = 0.43 - 0.055 * q * q
        tx = 0.022 * (1 - 0.4 * abs(q)); ty = 0.032 * (1 - 0.45 * abs(q))
        c = LEDERBAND if abs(z) < 0.03 else (0.85, 1.0, 0) if i % 2 else (0.7, 1.0, 0)
        st.append(((0, y, z), X, Y, ellipse(tx / 2, ty / 2, 8, dx=-0.004), c))
    zug(d, 'holz', st)
    # Sehne gespannt bis zur Nuss
    for s in (-1, 1): rohr(d, 'holz', [(-0.022, 0.43 - 0.055, s * 0.335), (-0.022, 0.145, 0)], 0.0018, (0.8, 0.0, 1.0), n=4)
    drehkoerper(d, 'holz', [-0.012, 0.012], [0.011, 0.011], (0.6, 0, 1.0), n=8, a='z', o=(-0.022, 0.14, 0))
    # Abzug unter der Säule, Bügel vorn
    st = []
    for i in range(5):
        y = 0.12 - 0.3 * i / 4; x = 0.03 + 0.05 * (i / 4) ** 1.5
        st.append(achse('y', y, [(x - 0.003, -0.004), (x + 0.003, -0.004), (x + 0.003, 0.004), (x - 0.003, 0.004)], EISEN))
    zug(d, 'metall', st)
    pf = [(0.004, 0.46 + 0.13 * math.sin(t), 0.06 * math.cos(t)) for t in [k * math.pi / 8 for k in range(9)]]
    rohr(d, 'metall', pf, 0.005, EISEN, n=6)
    for y in (0.36, 0.5):
        for s in (-1, 1): niete(d, 'metall', (0, y, s * 0.022), (0, 0, s), 0.004, EISEN)
    return d

# ---------------------------------------------------------------- Werkzeuge
def werkzeug_axt():
    return axt('axt', -0.1, 0.65, 0.6, 0.08, 0.135, 0.665, 0.545)

def hammer():
    d = Ding('hammer')
    schaft(d, -0.109, 0.31, 0.012, 0.0125, rz=0.8)
    hammerkopf(d, 0.29, 0.05, 0.06, q=0.032, spitz_hinten=False)
    return d

def sichel():
    d = Ding('sichel')
    drehkoerper(d, 'holz', [-0.065, -0.06, 0.0, 0.055, 0.06], [0.013, 0.016, 0.017, 0.015, 0.014], HOLZ, n=8)
    zwinge(d, 0.058, 0.074, 0.0145)
    st = []; c = (0.13, 0.1); R = 0.13
    for i in range(12):
        q = i / 11; ph = math.radians(170 - 205 * q)
        p = (c[0] + R * math.cos(ph), c[1] + R * math.sin(ph) * 0.9, 0)
        rad = norm((math.cos(ph), math.sin(ph) * 0.9, 0)); tz = 0.0012 + 0.0012 * (1 - q)
        w = 0.03 * (1 - q) + 0.003
        if i == 11: st.append((p, rad, Z, [(0, 0)], SCHNEIDE)); break
        st.append((p, rad, Z, [(-w, -tz), (0, -tz * 0.5), (0, tz * 0.5), (-w, tz)], [SCHNEIDE, STAHL, STAHL, SCHNEIDE]))
    zug(d, 'metall', st)
    return d

def schaufel():
    d = Ding('schaufel')
    schaft(d, -0.096, 0.85, 0.017, 0.016)
    # Blatt in der Ebene Y-Z (Fläche nach X), unten mit Eisenschuh
    zug(d, 'holz', [achse('y', y, [(-0.008, -w), (0.008, -w), (0.008, w), (-0.008, w)], HOLZ) for y, w in [(0.8, 0.05), (0.85, 0.1), (1.06, 0.11)]])
    zug(d, 'metall', [achse('y', y, [(-0.01, -0.112), (0.01, -0.112), (0.01, 0.112), (-0.01, 0.112)], EISEN) for y in (1.05, 1.1)])
    for z in (-0.07, 0, 0.07): niete(d, 'metall', (-0.01, 1.075, z), (-1, 0, 0), 0.004, EISEN)
    return d

def spitzhacke():
    d = Ding('spitzhacke')
    schaft(d, -0.11, 0.79, 0.017, 0.017, rz=0.85)
    zug(d, 'metall', [achse('y', 0.77 + s * 0.035, [(-0.022, -0.022), (0.022, -0.022), (0.022, 0.022), (-0.022, 0.022)], EISEN) for s in (-1, 1)])
    for sx in (-1, 1):
        st = []
        for i, (x, h) in enumerate([(0.02, 0.016), (0.1, 0.013), (0.18, 0.008), (0.25, 0.0)]):
            y = 0.77 - 0.05 * (x / 0.25) ** 2
            st.append(achse('x', sx * x, [(y - h, -h), (y + h, -h), (y + h, h), (y - h, h)] if h else [(y, 0)], STAHL if i else EISEN))
        zug(d, 'metall', st)
    return d

def saege():
    d = Ding('saege')
    drehkoerper(d, 'holz', [-0.06, 0.06], [(0.02, 0.014), (0.02, 0.014)], HOLZ, n=8)
    zwinge(d, 0.055, 0.075, 0.019)
    umriss = [(-0.012, 0.07), (-0.012, 0.62)]
    zahn = []
    for k in range(40):
        y = 0.62 - k * 0.0138; x = 0.045 + (0.085 - 0.045) * (0.62 - y) / 0.55
        zahn.append((x + (0.006 if k % 2 == 0 else 0), y))
    umriss = umriss + zahn + [(0.085, 0.07)]
    platte(d, 'metall', umriss, -0.0008, 0.0008, STAHL, STAHL, SCHNEIDE)
    return d

def besen():
    d = Ding('besen')
    schaft(d, -0.61, 0.6, 0.016, 0.015)
    st = []; rnd = random.Random(3)
    for y, r in [(0.42, 0.03), (0.5, 0.045), (0.62, 0.065), (0.72, 0.08)]:
        pts = [(r * (1 + 0.25 * (rnd.random() - 0.5)) * math.cos(2 * math.pi * k / 12), r * (1 + 0.25 * (rnd.random() - 0.5)) * math.sin(2 * math.pi * k / 12)) for k in range(12)]
        st.append(achse('y', y, pts, (1.0, 0.0, 0.65)))
    zug(d, 'holz', st)
    for y in (0.46, 0.53): drehkoerper(d, 'holz', [y - 0.008, y + 0.008], [0.04 + (y - 0.42) * 0.25, 0.042 + (y - 0.42) * 0.25], LEDERBAND, n=12)
    return d

def zange():
    d = Ding('zange')
    for s in (-1, 1):
        pf = [(s * 0.007, -0.06, 0), (s * 0.006, 0.2, 0), (s * 0.002, 0.36, 0), (-s * 0.008, 0.42, 0), (-s * 0.004, 0.45, 0)]
        rohr(d, 'metall', pf, 0.0055, EISEN, n=6)
    niete(d, 'metall', (0, 0.37, 0.006), Z, 0.006, STAHL)
    return d

# ---------------------------------------------------------------- Schilde (linke Hand)
def kreis_umriss(R, n=36, dx=0.0, dy=0.0):
    return [(dx + R * math.cos(2 * math.pi * k / n), dy + R * math.sin(2 * math.pi * k / n)) for k in range(n)]

def buckel(d, mitte, z0, R, hoch, nieten=4):
    st = []
    for rr, dz, c in [(R, 0.0, EISEN), (R, 0.004, EISEN), (R * 0.78, 0.006, STAHL * 0.95), (R * 0.72, hoch * 0.45, STAHL), (R * 0.5, hoch * 0.85, STAHL * 1.1), (0, hoch, SCHNEIDE)]:
        if rr == 0: st.append(((mitte[0], mitte[1], z0 + dz), X, Y, [(0, 0)], c)); continue
        st.append(((mitte[0], mitte[1], z0 + dz), X, Y, ellipse(rr, rr, 16), c))
    zug(d, 'metall', st)
    for k in range(nieten):
        a = 2 * math.pi * k / nieten + math.pi / 4
        niete(d, 'metall', (mitte[0] + R * 0.89 * math.cos(a), mitte[1] + R * 0.89 * math.sin(a), z0 + 0.005), Z, 0.005, EISEN)

def randleiste(d, rand, dicke, art='leder', r=0.007, c=1.0):
    pf = [(x, y, z - dicke / 2) for (x, y, z) in rand] + [(rand[0][0], rand[0][1], rand[0][2] - dicke / 2)]
    rohr(d, art, pf, r, c, n=6, kappen=False)

def randnaegel(d, rand, abstand, einrueck, mitte, zf):
    L = 0.0; letzte = None
    for i in range(len(rand)):
        p = rand[i]; q = rand[(i + 1) % len(rand)]
        seg = math.dist(p[:2], q[:2]); s = 0.0
        while s < seg:
            if L - (letzte if letzte is not None else -1e9) >= abstand:
                t = s / seg; x = p[0] + (q[0] - p[0]) * t; y = p[1] + (q[1] - p[1]) * t
                v = norm((mitte[0] - x, mitte[1] - y, 0)); x += v[0] * einrueck; y += v[1] * einrueck
                niete(d, 'metall', (x, y, zf(x, y)), (0, 0, 1), 0.0045, EISEN, n=5)
                letzte = L
            step = min(0.01, seg - s); s += step; L += step

def griff_hinten(d, laenge=0.16, z_brett=0.05):
    # Faustgriff entlang der Daumenachse durch die Faust, mit zwei Stegen zum Brett
    drehkoerper(d, 'holz', [-laenge / 2, laenge / 2], [(0.012, 0.012), (0.012, 0.012)], HOLZ_D, n=8)
    for y in (-laenge / 2, laenge / 2):
        zug(d, 'holz', [achse('z', z, [(-0.012, y - 0.008), (0.012, y - 0.008), (0.012, y + 0.008), (-0.012, y + 0.008)], HOLZ_D) for z in (0.0, z_brett)])

def armriemen(d, punkte, z, breite=0.028):
    # Riemen (Enarmes) auf der Rückseite: flache Bänder entlang der Punkte
    for a, b in zip(punkte, punkte[1:]):
        t = norm(sub(b, a)); U = norm(kreuz(t, Z))
        zug(d, 'leder', [(add(p, (0, 0, z)), U, Z, [(-breite / 2, -0.003), (breite / 2, -0.003), (breite / 2, 0.003), (-breite / 2, 0.003)], (0.85, 0, 0)) for p in (a, b)])

def holzschild():
    d = Ding('holzschild')
    R = 0.3; z0 = 0.05; dk = 0.012
    # Bretter (Fugen dunkel), Rückseite gleiches Holz
    xs = [-R + k * 2 * R / 6 for k in range(7)]; rnd = random.Random(5)
    for i in range(6):
        a, b = xs[i] + 0.0006, xs[i + 1] - 0.0006
        um = []
        for k in range(7):
            x = a + (b - a) * k / 6; um.append((x, -math.sqrt(max(0, R * R - x * x))))
        for k in range(7):
            x = b - (b - a) * k / 6; um.append((x, math.sqrt(max(0, R * R - x * x))))
        h = 0.85 + 0.3 * rnd.random()
        platte(d, 'holz', um, z0 - dk, z0, h, h * 0.9, HOLZ_D)
    rand = [(x, y, z0) for (x, y) in kreis_umriss(R - 0.002, 40)]
    randleiste(d, rand, dk, 'leder', 0.0075)
    buckel(d, (0, 0), z0, 0.065, 0.045, nieten=4)
    # Querleisten hinten
    for y in (-0.14, 0.14):
        zug(d, 'holz', [achse('x', x, [(y - 0.025, z0 - dk - 0.012), (y + 0.025, z0 - dk - 0.012), (y + 0.025, z0 - dk), (y - 0.025, z0 - dk)], HOLZ_D)
                        for x in (-math.sqrt(R * R - y * y) + 0.02, math.sqrt(R * R - y * y) - 0.02)])
        for x in (-0.2, 0.2): niete(d, 'metall', (x, y, z0), Z, 0.0045, EISEN)
    griff_hinten(d, 0.14, z0 - dk)
    return d

def rundschild():
    d = Ding('rundschild')
    R = 0.4; z0 = 0.06
    zf = lambda x, y: z0 + 0.04 * (1 - (x * x + y * y) / (R * R))
    rand = bogenplatte(d, 'bemalt', kreis_umriss(R, 40), (0, 0), zf, 0.011, 1.0, (1.0, 1.0, 0.0), (0.9, 0.0, 1.0), ringe=5)
    randleiste(d, rand, 0.011, 'leder', 0.008)
    buckel(d, (0, 0), zf(0, 0) - 0.003, 0.085, 0.06, nieten=5)
    randnaegel(d, rand, 0.075, 0.018, (0, 0), zf)
    griff_hinten(d, 0.14, zf(0, 0) - 0.011)
    return d

def drehen(d, grad):
    """Alles bisher Gebaute in der Ebene X-Y drehen (+Y wandert nach −X)"""
    a = math.radians(grad); c, s = math.cos(a), math.sin(a)
    for T in d.teile.values():
        T['v'] = [(x * c - y * s, x * s + y * c, z) for (x, y, z) in T['v']]

def schildarm(d, zb):
    """Schilde mit Armriemen: die Längsachse liegt am Unterarm (−X, zum Ellbogen), darum nach dem Bau um 70° gedreht.
    Hinten ein Riemen quer über den Unterarm und der Faustgriff entlang der Daumenachse"""
    drehen(d, 70)
    armriemen(d, [(-0.24, -0.075, 0), (-0.24, 0.075, 0)], zb - 0.003)
    griff_hinten(d, 0.12, zb)

def drachenschild():
    d = Ding('drachenschild')
    um = []
    for k in range(13):    # oben rund, von links nach rechts
        a = math.radians(180 - 180 * k / 12); um.append((0.275 * math.cos(a), 0.30 + 0.12 * math.sin(a)))
    seite = [(0.274, 0.22), (0.262, 0.08), (0.235, -0.08), (0.19, -0.25), (0.13, -0.42), (0.065, -0.56)]
    um = um + [(x, y) for x, y in seite] + [(0.0, -0.68)] + [(-x, y) for x, y in reversed(seite)]
    z0 = 0.065
    zf = lambda x, y: z0 - 0.38 * x * x - 0.02 * max(0, -y - 0.2)
    rand = bogenplatte(d, 'bemalt', um, (0.0, 0.02), zf, 0.012, 1.0, (1.0, 1.0, 0.0), (0.9, 0.0, 1.0), ringe=5)
    randleiste(d, rand, 0.012, 'leder', 0.007)
    randnaegel(d, rand, 0.07, 0.016, (0.0, 0.0), zf)
    buckel(d, (0.0, 0.1), zf(0.0, 0.1) - 0.002, 0.055, 0.035, nieten=4)
    schildarm(d, zf(0.0, 0.0) - 0.012)
    return d

def wappenschild():
    d = Ding('wappenschild')
    seite = [(0.3, 0.3), (0.298, 0.16), (0.288, 0.02), (0.262, -0.12), (0.215, -0.25), (0.14, -0.36), (0.07, -0.42)]
    um = [(-x, y) for x, y in seite] + [(0.0, -0.45)] + [(x, y) for x, y in reversed(seite)]
    oben = [(-0.3 + 0.6 * k / 8, 0.3) for k in range(1, 8)]
    um = list(reversed(um)) + oben
    z0 = 0.062
    zf = lambda x, y: z0 - 0.28 * x * x
    rand = bogenplatte(d, 'bemalt', um, (0.0, 0.0), zf, 0.012, 1.0, (1.0, 1.0, 0.0), (0.9, 0.0, 1.0), ringe=5)
    randleiste(d, rand, 0.012, 'leder', 0.0065)
    randnaegel(d, rand, 0.08, 0.016, (0.0, -0.02), zf)
    schildarm(d, zf(0.0, 0.0) - 0.012)
    return d

# ---------------------------------------------------------------- Liste
def alle():
    return [
        schwert('kurzschwert', 0.55, 0.095, 0.17, 'nuss', w0=0.05, w1=0.038),
        schwert('langschwert', 0.78, 0.1, 0.2, 'scheibe'),
        schwert('ritterschwert', 0.86, 0.15, 0.24, 'scheibe', w0=0.054, w1=0.034, t=0.01),
        schwert('dolch', 0.24, 0.085, 0.085, 'kugel', w0=0.032, w1=0.02, t=0.008, kehle=0.5),
        falchion(),
        speer('speer', -0.81, 1.29, 0.24, 0.028),
        speer('wurfspeer', -0.6, 0.88, 0.13, 0.014, r=0.0115, tuelle=0.07),
        gabel('mistgabel'), pilgerstab(), knueppel(), streitkolben(),
        axt('streitaxt', -0.114, 0.74, 0.665, 0.11, 0.165, 0.73, 0.53, bart=0.06),
        axt('beil', -0.1, 0.5, 0.445, 0.075, 0.11, 0.495, 0.385, r=0.014),
        axt('daenenaxt', -0.485, 1.13, 1.04, 0.12, 0.24, 1.17, 0.85, r=0.018),
        kriegshammer(),
        bogen('kurzbogen', 1.2), bogen('langbogen', 1.74), bogen('eibenbogen', 1.8),
        armbrust(), sense(), hacke('hacke'), werkzeug_axt(), hammer(), sichel(), schaufel(), spitzhacke(), saege(), besen(), zange(),
        holzschild(), rundschild(), drachenschild(), wappenschild(),
    ]

# ---------------------------------------------------------------- Ausgabe
def gitter(name, T):
    # Spiel-Achsen (X, Y Klinge, Z Handrücken) -> Blender (X, −Z, Y); export_yup macht daraus wieder (X, Y, Z)
    vs = [(x, -z, y) for (x, y, z) in T['v']]
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], T['f'])
    me.validate(clean_customdata=False)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new('farbe', 'FLOAT_COLOR', 'POINT')
    cs = []
    for c in T['c']: cs += [c[0] / 1.6, c[1], c[2], 1.0]      # Helligkeit bis 1,6 in 0…1 (grund3d.js mal 1,6)
    ca.data.foreach_set('color', cs[:len(me.vertices) * 4])
    me.color_attributes.active_color = ca
    for p in me.polygons: p.use_smooth = True
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    except Exception as e: print('Kanten', e)
    ob.select_set(False)
    return ob

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    n = 0; dreiecke = 0
    for d in alle():
        if NUR and d.name not in NUR: continue
        for art, T in d.teile.items():
            if not T['f']: continue
            ob = gitter(f'{d.name}.{art}', T)
            dreiecke += sum(len(p.vertices) - 2 for p in ob.data.polygons); n += 1
        print('DING', d.name, {a: len(T['v']) for a, T in d.teile.items()}, flush=True)
    for ob in bpy.context.scene.objects: ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=ZIEL, export_format='GLB', use_selection=True, export_yup=True, export_animations=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True,
                              export_texcoords=False, export_materials='NONE', export_extras=False)
    print('WAFFEN3D', n, 'Gitter', dreiecke, 'Dreiecke', os.path.getsize(ZIEL) // 1024, 'KB', flush=True)

main()
