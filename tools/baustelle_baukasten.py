# Baustellen der eigenen Burg in Blender, statt der gemalten Bilder aus Paket 6 und der im Spiel gezeichneten Gerüste.
# Dieselben Materialien, Kamera und Sonne wie die Gebäude der Bauplätze (tools/eigen_baukasten.py), damit eine
# Baustelle neben dem fertigen Rittersaal nicht wie aus einem anderen Spiel wirkt.
#
# Um 1190 baut man eine Halle so: Der Platz wird mit Pflöcken und Schnur abgesteckt, dann der Sockel aus Bruchstein
# gesetzt (Steine, Sand und Kalk für den Mörtel liegen daneben, Steine kommen auf der Trage). Darauf legt der Zimmermann
# die Schwellen und stellt das Fachwerk (Ständer, Rähm, Ankerbalken, Kopfbänder), die Balken hebt ein Scherenbein mit
# Haspel; gebeilt wird am Bock. Zuletzt der Dachstuhl aus Sparrenpaaren mit Kehlbalken, Latten, Flechtwerk in den
# Gefachen; gedeckt wird vom Stangengerüst aus (Standbäume mit Seilbund, Netzriegel in Rüstlöchern, Hürden als
# Laufboden), Strohschauben liegen bereit. Ein Steinturm wächst im selben Gerüst, Stück für Stück mit den Rüstlöchern.
#
# Szenen (je heil und Winter):
#   baustelle[_hof]_1 … _3   Neubau auf dem Bauplatz (vor der Mauer 3 × 3, im Hof 2 × 2 Felder): Sockel, Fachwerk,
#                             Dachstuhl im Gerüst; Stellen für die Arbeiter (werk)
#   turmbau_1 … _3            Steinturm (1,4 Felder) im Gerüst, ein Drittel, zwei Drittel, fast fertig mit Hebezeug
#   geruest_x/y_n|h           ein Gerüstfeld (1/2 Feld) vor einer Wand längs Spiel-x bzw. -y, niedrig oder hoch; der
#                             Standbaum steht am Ursprung, das Feld reicht nach +x bzw. −y, die Wand liegt bei 0
#   geruest_pfosten_n|h       ein einzelner Standbaum (Ende eines Gerüstlaufs)
#   steinquader_1 … _3, bauholz_1 … _3, materialhaufen, hebezeug, schild (Bauschild, Stelle brett: Mitte des Bretts)
#
# Aufruf:
#   /opt/blender-venv/bin/python tools/baustelle_baukasten.py -- <ausgabe-ordner> alle --varianten heil,winter
#     [--nur baustelle_hof_1,geruest_x_n] [--samples 24]
# Packen: python3 -I tools/baustelle_packen.py <ausgabe-ordner>
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E

H, B = E.H, E.B
T = E.T
Mesh, box, wall, zyl, kuppel = E.Mesh, E.box, E.wall, E.zyl, E.kuppel
balken, liegend, pfahl = E.balken, E.liegend, E.pfahl
setze, lok, platte, drehbox = E.setze, E.lok, E.platte, E.drehbox

# Zusätzliche Stoffe: Sand, gelöschter Kalk, Mörtel im Kasten, Späne vom Beil
E.NEUE['sand'] = lambda k: E._einfach(k, (0.70, 0.60, 0.42), rau=1.0, skala=22, bump=0.5)
E.NEUE['kalkhaufen'] = lambda k: E._einfach(k, (0.88, 0.87, 0.83), rau=1.0, skala=16, bump=0.4)
E.NEUE['moertel'] = lambda k: E._einfach(k, (0.70, 0.68, 0.62), rau=0.9, skala=12, bump=0.3)
E.NEUE['span'] = lambda k: E._fleck(k, (0.66, 0.52, 0.32), (0.80, 0.66, 0.44), 0.85)

BAY = T / 2                                  # Gerüstfeld: ein halbes Spielfeld (1,65 m)
TIEF = 0.85                                  # Gerüst steht so weit vor der Wand
HOEHEN = {'n': ([1.45, 2.8], 3.5), 'h': ([1.6, 3.2, 4.8], 5.8)}


# ---------------------------------------------------------------- Gerüst
def bund(x, y, z):
    """Seilbund am Standbaum."""
    zyl(x, y, z - 0.07, 0.085, 0.14, 'leinen2', n=8)


def geruest_lauf(x0, x1, hoehen, top, tief=TIEF, ende=True, anfang=True, strebe=True, rng=None):
    """Stangengerüst längs lokal x von x0 bis x1 vor einer Wand bei y = 0 (Gerüst bei −y): Standbäume, Längsriegel,
    Netzriegel in die Wand, Hürden als Laufboden, Seilbünde, eine Strebe."""
    rng = rng or random.Random(int(x0 * 10 + x1 * 7 + len(hoehen)))
    n = max(1, round((x1 - x0) / BAY))
    xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    M = Mesh('geruest')
    st = xs[(0 if anfang else 1):(None if ende else -1)]
    for x in st:
        pfahl(M, x, -tief, 0.065, top + rng.uniform(-0.15, 0.2), spitze=0, n=6, m='pfahl')
    for z in hoehen:
        liegend(M, (x0 - 0.12, -tief - 0.07, z), (x1 + 0.12, -tief - 0.07, z), 0.045, 'pfahl')
        for i in range(n):
            for u in (0.0, 0.5):
                x = xs[i] + (xs[i + 1] - xs[i]) * u + (0.12 if u == 0 else 0)
                balken(M, (x, -tief - 0.18, z + 0.06), (x, 0.12, z + 0.06), 0.075, 'holz')
            # Hürde (Flechtwerk) als Laufboden zwischen den Netzriegeln
            xa, xb = xs[i] + 0.04, xs[i + 1] - 0.04
            box(M, (xa + xb) / 2, -tief / 2 - 0.02, z + 0.1, xb - xa, tief - 0.04, 0.05, 'flechtwerk')
    M.done()
    for x in st:
        for z in hoehen: bund(x, -tief, z)
    if strebe and len(xs) > 2:
        S = Mesh('strebe')
        a, b = (xs[0], -tief - 0.12, 0.15), (xs[min(len(xs) - 1, 2)], -tief - 0.12, hoehen[min(1, len(hoehen) - 1)] + 0.3)
        liegend(S, a, b, 0.04, 'pfahl'); S.done()
    return xs


def geruest_feld(art):
    """Gerüstfeld für das Spiel: Standbaum am Ursprung, Feld bis x = BAY, Wand bei y = 0."""
    hoehen, top = HOEHEN[art]
    M = Mesh('geruest')
    pfahl(M, 0, -TIEF, 0.065, top, spitze=0, n=6, m='pfahl')
    for z in hoehen:
        liegend(M, (-0.06, -TIEF - 0.07, z), (BAY + 0.06, -TIEF - 0.07, z), 0.045, 'pfahl')
        for x in (0.12, BAY * 0.5):
            balken(M, (x, -TIEF - 0.18, z + 0.06), (x, 0.12, z + 0.06), 0.075, 'holz')
        box(M, BAY / 2, -TIEF / 2 - 0.02, z + 0.1, BAY - 0.06, TIEF - 0.04, 0.05, 'flechtwerk')
    M.done()
    for z in hoehen: bund(0, -TIEF, z)


def geruest_pfosten(art):
    hoehen, top = HOEHEN[art]
    M = Mesh('geruest'); pfahl(M, 0, -TIEF, 0.065, top, spitze=0, n=6, m='pfahl'); M.done()
    for z in hoehen: bund(0, -TIEF, z)


def leiter_an(x, y0, y1, z1, w=0.45):
    """Leiter am Boden bei (x, y0), oben angelehnt bei (x, y1, z1)."""
    E.leiter((x, y0, 0.0), (x, y1, z1), w)


# ---------------------------------------------------------------- Baustoffe
def quader(M, x, y, z, s, rng, m='quader'):
    drehbox(M, x, y, z, s * rng.uniform(1.1, 1.5), s, s * rng.uniform(0.75, 0.95), rng.uniform(-0.12, 0.12), m)


def steinquader(n):
    rng = random.Random(n * 17)
    M = Mesh('steine')
    if n == 1:
        for i, (x, y) in enumerate(((0, 0), (0.62, 0.1), (0.25, -0.5))): quader(M, x, y, 0, 0.42, rng)
        quader(M, 0.3, -0.05, 0.38, 0.38, rng)
    elif n == 2:
        for k in (-0.55, 0.55): liegend(M, (-0.9, k, 0.08), (0.9, k, 0.08), 0.08, 'balken')
        for lage in range(2):
            for i in range(4 - lage):
                for j in range(2): quader(M, -0.7 + i * 0.48 + lage * 0.24, -0.3 + j * 0.6, 0.16 + lage * 0.4, 0.4, rng)
    else:
        for k in (-0.75, 0.0, 0.75): liegend(M, (-1.2, k, 0.08), (1.2, k, 0.08), 0.08, 'balken')
        for lage in range(3):
            for i in range(5 - lage):
                for j in range(3 - (lage > 1)): quader(M, -0.95 + i * 0.48 + lage * 0.24, -0.6 + j * 0.6 + lage * 0.3, 0.16 + lage * 0.4, 0.4, rng)
        # daneben Bruchstein (für den Kern der Mauer)
        for i in range(26):
            a = rng.uniform(0, math.tau); r = rng.uniform(0, 0.9); g = rng.uniform(0.16, 0.3)
            drehbox(M, 1.9 + math.cos(a) * r, 0.2 + math.sin(a) * r * 0.8, max(0, 0.35 - r * 0.35) + rng.uniform(0, 0.1), g, g * 0.8, g * 0.65, rng.uniform(0, 3), 'kalkstein')
    M.done()


def bauholz(n):
    M = Mesh('bauholz')
    if n == 1:
        for k in (-0.9, 0.9): liegend(M, (k, -0.5, 0.06), (k, 0.5, 0.06), 0.07, 'pfahl')
        for i in range(3): balken(M, (-1.4, -0.3 + i * 0.3, 0.27), (1.4, -0.3 + i * 0.3, 0.27), 0.24, 'balken')
    elif n == 2:
        for k in (-1.1, 0.0, 1.1): liegend(M, (k, -0.6, 0.06), (k, 0.6, 0.06), 0.07, 'pfahl')
        for lage in range(2):
            for i in range(4 - lage): balken(M, (-1.6, -0.45 + i * 0.3 + lage * 0.15, 0.27 + lage * 0.25), (1.6, -0.45 + i * 0.3 + lage * 0.15, 0.27 + lage * 0.25), 0.24, 'balken')
        M.done(); M = Mesh('bretter')
        for lage in range(5):
            for i in range(2): box(M, 0.1, 0.95 + (i - 0.5) * 0.3, 0.05 + lage * 0.06, 2.6, 0.27, 0.05, 'holz')
        for x in (-1.0, 1.1): box(M, x, 0.95, 0.0, 0.08, 0.7, 0.05, 'balken')
    else:
        M.done()
        lok(lambda: E.stammpolter(3.6, 7, 0.2), 0, -0.5)
        M = Mesh('bauholz')
        for k in (-1.0, 1.0): liegend(M, (k, 0.45, 0.06), (k, 1.35, 0.06), 0.07, 'pfahl')
        for i in range(3): balken(M, (-1.5, 0.6 + i * 0.3, 0.27), (1.5, 0.6 + i * 0.3, 0.27), 0.24, 'balken')
    M.done()


def moertelkasten():
    M = Mesh('kasten')
    L, D, h = 1.3, 0.75, 0.32
    for a, b in (((-L / 2, -D / 2), (L / 2, -D / 2)), ((L / 2, -D / 2), (L / 2, D / 2)), ((L / 2, D / 2), (-L / 2, D / 2)), ((-L / 2, D / 2), (-L / 2, -D / 2))):
        wall(M, a, b, 0, h, 'holz')
    M.quad([(-L / 2, -D / 2, h - 0.08), (L / 2, -D / 2, h - 0.08), (L / 2, D / 2, h - 0.08), (-L / 2, D / 2, h - 0.08)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'moertel')
    M.done(solid=0.04)
    # Mörtelhacke angelehnt, Eimer
    S = Mesh('hacke'); balken(S, (0.3, 0.1, 0.25), (1.2, 0.45, 0.95), 0.04, 'holz'); box(S, 0.25, 0.08, 0.18, 0.22, 0.04, 0.16, 'eisen'); S.done()
    zyl(-0.95, 0.2, 0, 0.17, 0.3, 'holz', r1=0.2, n=12)


def materialhaufen():
    o = kuppel(-0.7, 0.2, 0, 0.75, 0.5, 'sand'); o.scale = (0.75, 0.6, 0.5)
    o = kuppel(0.45, 0.75, 0, 0.55, 0.38, 'kalkhaufen'); o.scale = (0.55, 0.45, 0.38)
    lok(moertelkasten, 0.55, -0.35, 15)
    M = Mesh('schaufel'); balken(M, (-0.3, -0.25, 0.05), (-0.2, -0.6, 1.0), 0.035, 'holz'); box(M, -0.32, -0.2, 0.0, 0.2, 0.06, 0.24, 'eisen'); M.done()


def trage(stein=True):
    """Tragbahre: zwei Holme, Querbretter, darauf Steine."""
    M = Mesh('trage')
    for y in (-0.3, 0.3): balken(M, (-1.1, y, 0.12), (1.1, y, 0.12), 0.07, 'holz')
    for x in (-0.35, -0.1, 0.15, 0.4): box(M, x, 0, 0.16, 0.2, 0.62, 0.035, 'holz')
    for x in (-0.6, 0.6): box(M, x, 0, 0, 0.06, 0.06, 0.12, 'balken')
    M.done()
    if stein:
        rng = random.Random(3); S = Mesh('steine')
        for i in range(5): quader(S, -0.25 + (i % 3) * 0.3, -0.12 + (i // 3) * 0.26, 0.2 + (i // 3) * 0.12, 0.22, rng, 'kalkstein')
        S.done()


def steinhaufen(r=0.9, n=30, seed=5):
    rng = random.Random(seed); M = Mesh('steine')
    for i in range(n):
        a = rng.uniform(0, math.tau); q = rng.uniform(0, r); g = rng.uniform(0.15, 0.3)
        drehbox(M, math.cos(a) * q, math.sin(a) * q * 0.8, max(0, 0.4 - q * 0.45) + rng.uniform(0, 0.08), g, g * 0.8, g * 0.65, rng.uniform(0, 3), 'kalkstein')
    M.done()


def strohschauben(n=9):
    """Strohbündel (Schauben) zum Decken, liegend aufgeschichtet."""
    k = 0
    for lage in range(3):
        for i in range(4 - lage):
            if k >= n: break
            y, z = -0.6 + i * 0.4 + lage * 0.2, 0.2 + lage * 0.34
            o = zyl(0, 0, 0, 0.2, 1.1, 'stroh', r1=0.13, n=10)
            o.rotation_euler = (0, math.radians(90), 0); o.location = (-0.55, y, z)
            # Band um das Bündel
            o = zyl(0, 0, 0, 0.19, 0.06, 'leinen2', n=10)
            o.rotation_euler = (0, math.radians(90), 0); o.location = (-0.75, y, z)
            k += 1


def bauschild():
    M = Mesh('schild')
    box(M, 0, 0, 0, 0.12, 0.12, 2.05, 'balken')
    box(M, 0, -0.08, 1.22, 1.1, 0.05, 0.78, 'brett')
    for z in (1.3, 1.92): box(M, 0, -0.04, z, 1.14, 0.06, 0.07, 'balken')
    M.done()
    o = kuppel(0, 0, 0.0, 0.25, 0.08, 'erde')


def hebezeug():
    E.hebebaum(4.2)


# ---------------------------------------------------------------- Halle im Bau
def sockel(L, D, h, dicke=0.5, teil=False, seed=1):
    """Sockel aus Bruchstein unter den Schwellen; teil: vorn und rechts erst begonnen, lose Steine an den Enden."""
    rng = random.Random(seed)
    M = Mesh('sockel')
    box(M, 0, D / 2 - dicke / 2, 0, L, dicke, h, 'bruchstein')                                # hinten
    box(M, -L / 2 + dicke / 2, 0, 0, dicke, D - 2 * dicke, h, 'bruchstein')                  # links
    if teil:
        f = 0.55
        box(M, -L / 2 + L * f / 2, -D / 2 + dicke / 2, 0, L * f, dicke, h, 'bruchstein')
        box(M, -L / 2 + L * f + 0.35, -D / 2 + dicke / 2, 0, 0.7, dicke, h * 0.5, 'bruchstein')
        box(M, L / 2 - dicke / 2, D / 2 - dicke - 0.6, 0, dicke, 1.2, h * 0.6, 'bruchstein')
        # Graben für den Rest (ausgehoben), lose Steine
        box(M, L * 0.3, -D / 2 + dicke / 2, -0.02, L * 0.42, dicke + 0.1, 0.03, 'dunkel')
        box(M, L / 2 - dicke / 2, -0.45, -0.02, dicke + 0.1, D - 1.6, 0.03, 'dunkel')
        for i in range(9):
            g = rng.uniform(0.16, 0.26)
            drehbox(M, -L / 2 + L * f + 0.9 + rng.uniform(0, 1.2), -D / 2 - 0.35 + rng.uniform(-0.2, 0.2), 0, g, g * 0.8, g * 0.6, rng.uniform(0, 3), 'kalkstein')
    else:
        box(M, 0, -D / 2 + dicke / 2, 0, L, dicke, h, 'bruchstein')
        box(M, L / 2 - dicke / 2, 0, 0, dicke, D - 2 * dicke, h, 'bruchstein')
    M.done()


def absteckung(L, D):
    """Pflöcke an den Ecken und der Mitte der Langseiten, Schnur ringsum."""
    M = Mesh('pfloecke')
    pts = [(-L / 2, -D / 2), (0, -D / 2), (L / 2, -D / 2), (L / 2, D / 2), (0, D / 2), (-L / 2, D / 2)]
    for x, y in pts: pfahl(M, x, y, 0.04, 0.7, spitze=0.08, n=6, m='holz')
    M.done()
    S = Mesh('schnur')
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        balken(S, (a[0], a[1], 0.58), (b[0], b[1], 0.58), 0.014, 'leinen2')
    S.done()


def fachwerk(L, D, Hh, hs, voll, dach, rng):
    """Fachwerk auf dem Sockel (Oberkante hs): Schwellen, Ständer, Rähm, Ankerbalken, Kopfbänder; voll: alles, sonst
    vorn rechts noch offen; dach: Sparren, Kehlbalken, Latten. Lokal: Länge x, vorn −y."""
    M = Mesh('fachwerk')
    w = 0.2
    nx = max(2, round(L / 1.25)); xs = [-L / 2 + w / 2 + (L - w) * i / nx for i in range(nx + 1)]
    yv, yh = -D / 2 + w / 2, D / 2 - w / 2
    zt = hs + Hh
    for y in (yv, yh): balken(M, (-L / 2, y, hs + w / 2), (L / 2, y, hs + w / 2), w, 'balken')
    for x in (-L / 2 + w / 2, L / 2 - w / 2): balken(M, (x, -D / 2, hs + w / 2), (x, D / 2, hs + w / 2), w, 'balken')
    stehen = []
    for i, x in enumerate(xs):
        for y in (yv, yh):
            if not voll and y == yv and i > nx // 2 + 1: continue
            stehen.append((x, y))
    if True:  # Giebelständer in der Mitte (links immer, rechts nur voll)
        stehen.append((-L / 2 + w / 2, 0.0))
        if voll: stehen.append((L / 2 - w / 2, 0.0))
    for x, y in stehen: balken(M, (x, y, hs + w), (x, y, zt), w * 0.9, 'balken')
    # Rähm: hinten ganz, vorn nur, wo Ständer stehen
    balken(M, (-L / 2, yh, zt + w / 2), (L / 2, yh, zt + w / 2), w, 'balken')
    xv = max(x for x, y in stehen if y == yv)
    balken(M, (-L / 2, yv, zt + w / 2), (xv + 0.1, yv, zt + w / 2), w, 'balken')
    # Ankerbalken quer über die Ständerpaare
    for i, x in enumerate(xs):
        if not voll and i > nx // 2 + 1: continue
        balken(M, (x, -D / 2 - 0.15, zt + w * 1.5), (x, D / 2 + 0.15, zt + w * 1.5), w, 'balken')
    # Kopfbänder an den Ständern unter dem Rähm
    for x, y in stehen:
        if abs(y) < 0.01: continue
        for s in (-1, 1):
            if abs(x + s * 0.6) > L / 2: continue
            balken(M, (x, y, zt - 0.6), (x + s * 0.6, y, zt), 0.12, 'balken')
    # Riegel auf halber Höhe hinten und links (die Gefache)
    for i in range(nx): balken(M, (xs[i], yh, hs + Hh * 0.5), (xs[i + 1], yh, hs + Hh * 0.5), 0.14, 'balken')
    balken(M, (-L / 2 + w / 2, -D / 2, hs + Hh * 0.5), (-L / 2 + w / 2, D / 2, hs + Hh * 0.5), 0.14, 'balken')
    M.done()
    if dach:
        R = Mesh('dachstuhl')
        pitch = math.radians(50); over = 0.45
        ridge = zt + w * 2 + D / 2 * math.tan(pitch)
        z0 = zt + w * 2 - over * math.tan(pitch)
        for i in range(nx * 2 + 1):
            x = -L / 2 + w / 2 + (L - w) * i / (nx * 2)
            for s in (-1, 1): balken(R, (x, s * (D / 2 + over), z0), (x, 0, ridge), 0.13, 'balken')
            zk = zt + w * 2 + (ridge - zt - w * 2) * 0.6
            yk = (ridge - zk) / math.tan(pitch)
            if i % 2 == 0: balken(R, (x, -yk, zk), (x, yk, zk), 0.11, 'balken')
        # Latten auf der hinteren Dachseite unten und vorn die ersten zwei
        for k in range(6):
            v = 0.08 + k * 0.13
            y = (D / 2 + over) * (1 - v); z = z0 + (ridge - z0) * v + 0.09
            liegend(R, (-L / 2 - 0.1, y, z), (L / 2 + 0.1, y, z), 0.03, 'holz')
        for k in range(2):
            v = 0.08 + k * 0.13
            y = -(D / 2 + over) * (1 - v); z = z0 + (ridge - z0) * v + 0.09
            liegend(R, (-L / 2 - 0.1, y, z), (-L / 2 + L * 0.6, y, z), 0.03, 'holz')
        R.done()
        # Gefache hinten und links mit Flechtwerk, teils schon mit Lehm beworfen; vorn erst zwei
        F = Mesh('gefach')
        for i in range(nx):
            m = 'lehm' if i < nx - 1 else 'flechtwerk'
            for z0_, z1_ in ((hs + w, hs + Hh * 0.5 - 0.07), (hs + Hh * 0.5 + 0.07, zt)):
                wall(F, (xs[i + 1] - 0.1, yh + 0.02), (xs[i] + 0.1, yh + 0.02), z0_, z1_, m)
        for z0_, z1_ in ((hs + w, hs + Hh * 0.5 - 0.07), (hs + Hh * 0.5 + 0.07, zt)):
            wall(F, (-L / 2 + w / 2, D / 2 - 0.1), (-L / 2 + w / 2, -D / 2 + 0.1), z0_, z1_, 'lehm')
        for i in range(min(2, nx)):
            wall(F, (xs[i] + 0.1, yv), (xs[i + 1] - 0.1, yv), hs + w, zt, 'flechtwerk' if i else 'lehm')
        F.done(solid=0.1)
        return ridge
    return zt


def halle_im_bau(stufe, L, D, hof):
    rng = random.Random(stufe * 11 + (3 if hof else 7))
    Hh, hs = 2.5, 0.45
    if stufe == 1:
        sockel(L, D, 0.32, teil=True, seed=stufe)
        absteckung(L + 0.7, D + 0.7)
        return 0.6
    sockel(L, D, hs)
    return fachwerk(L, D, Hh, hs, stufe >= 3, stufe >= 3, rng)


def baustelle(P):
    st, hof = P.L, P.hof
    s = 1.0 if hof else 1.45
    L, D = (4.4, 3.4) if hof else (5.8, 4.2)
    bx, by = (-0.2, -0.32) if hof else (-0.5, -0.62)
    def at(u, v): return bx + u, by + v          # relativ zur Mitte der Halle, in Feldern
    # Boden: festgetreten um die Halle, Späne am Bock
    P.fleck(bx + 0.05, by + 0.08, (L + 2.2) / T, (D + 2.2) / T, 'fleck')
    hoehe = [0]
    def halle():
        hoehe[0] = halle_im_bau(st, L, D, hof)
        if st == 3:
            # Gerüst vor der Langseite (vorn) und Leiter an der Traufe
            lok(lambda: geruest_lauf(-L / 2 - 0.3, L / 2 + 0.3, [1.4, 2.75], 3.6, strebe=True), 0, -D / 2)
            leiter_an(L / 2 - 0.5, -D / 2 - TIEF - 1.3, -D / 2 - TIEF + 0.1, 2.9)
        elif st == 2:
            leiter_an(-L / 2 + 0.9, -D / 2 - 1.2, -D / 2 - 0.05, 2.7)
    P.bau(halle, bx, by, 0, 4.5, rect=[(L + 0.4) / T, (D + 0.4) / T], feuer=False)
    # Rechts der Halle (Spiel +x) und vorn (+y) liegt das Material
    rx = bx + (L / 2) / T + 0.32 * s; vy = by + (D / 2) / T + 0.3 * s
    if st == 1:
        P.ding(materialhaufen, rx + 0.02, by + 0.12, 90)
        P.ding(lambda: steinquader(3), bx - 0.15, vy + 0.12 * s, 0)
        P.ding(lambda: trage(True), rx - 0.1, vy + 0.05, 35)
        P.ding(lambda: bauholz(1), bx + 0.55 * s, vy + 0.42 * s - 0.15, 0)
        P.spot('werk', bx + 0.05, by + (D / 2) / T + 0.2); P.spot('werk', rx - 0.05, by - 0.15)
        P.fleck(rx, by + 0.12, 0.9, 0.8, 'staub')
    elif st == 2:
        P.ding(lambda: (E.saegebock(2.6)), rx - 0.02 * s, vy + 0.1, 90)
        P.fleck(rx - 0.02 * s, vy + 0.1, 0.55, 0.9, 'span')
        P.ding(lambda: bauholz(2), bx - 0.2, vy + 0.15 * s, 0)
        P.ding(materialhaufen, rx + 0.05, by - 0.35 * s, 90)
        if not hof: P.ding(hebezeug, bx + 0.25, by + (D / 2) / T + 0.25, 0)
        P.spot('werk', rx + 0.18, vy + 0.1); P.spot('werk', bx + 0.25, by + (D / 2) / T + 0.18)
    else:
        P.ding(lambda: strohschauben(9 if hof else 11), rx + 0.05, by + 0.05, 90)
        P.ding(lambda: bauholz(2), bx + 0.1, vy + 0.25 * s, 0)
        if not hof: P.ding(lambda: E.saegebock(2.4), rx + 0.1, vy + 0.15, 90)
        P.spot('werk', rx - 0.05, vy + 0.05); P.spot('werk', bx - 0.35, by + (D / 2) / T + 0.42)
    P.spot('schild', bx - (L / 2) / T - 0.1, vy + 0.1)


# ---------------------------------------------------------------- Steinturm im Gerüst
def turmbau(P):
    st = P.L
    a, d = 4.4, 1.1
    h = [2.4, 4.8, 7.0][st - 1]
    rng = random.Random(st * 5)
    def turm():
        M = Mesh('turm')
        for (cx, cy, sx, sy) in ((0, -a / 2 + d / 2, a, d), (0, a / 2 - d / 2, a, d), (-a / 2 + d / 2, 0, d, a - 2 * d), (a / 2 - d / 2, 0, d, a - 2 * d)):
            box(M, cx, cy, 0, sx, sy, h, 'quader')
        box(M, 0, 0, 0, a - 2 * d, a - 2 * d, 0.3, 'erde')
        # unebene Mauerkrone: einzelne Quader oben, frischer Mörtel
        # (nicht ineinander: zwei Quader im selben Platz geben schwarze Flecken)
        gesetzt = []
        for i in range(40):
            if len(gesetzt) >= 10: break
            side = rng.randrange(4)
            u = rng.uniform(-a / 2 + 0.3, a / 2 - 0.3) if side < 2 else rng.uniform(-a / 2 + d + 0.3, a / 2 - d - 0.3)
            x, y = [(u, -a / 2 + d / 2), (u, a / 2 - d / 2), (-a / 2 + d / 2, u), (a / 2 - d / 2, u)][side]
            if any(math.hypot(x - qx, y - qy) < 0.75 for qx, qy in gesetzt): continue
            gesetzt.append((x, y))
            drehbox(M, x, y, h, 0.55, 0.42, 0.35, rng.uniform(-0.1, 0.1), 'quader')
        box(M, 0, -a / 2 + d / 2, h - 0.02, a - 0.3, d - 0.2, 0.04, 'moertel')
        M.done()
        # Rüstlöcher in der Vorderwand und rechts (dunkel)
        R = Mesh('loecher')
        for z in [1.45, 2.8, 4.15, 5.5][: max(1, int(h / 1.35))]:
            for u in (-1.2, 0.0, 1.2):
                R.quad([(u - 0.1, -a / 2 - 0.01, z), (u + 0.1, -a / 2 - 0.01, z), (u + 0.1, -a / 2 - 0.01, z + 0.16), (u - 0.1, -a / 2 - 0.01, z + 0.16)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
                R.quad([(a / 2 + 0.01, u - 0.1, z), (a / 2 + 0.01, u + 0.1, z), (a / 2 + 0.01, u + 0.1, z + 0.16), (a / 2 + 0.01, u - 0.1, z + 0.16)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
        R.done()
        # Gerüst ringsum: Lagen bis knapp unter die Krone
        lagen = [z for z in (1.4, 2.75, 4.1, 5.45, 6.8) if z < h - 0.3] or [1.2]
        top = max(lagen) + 1.3
        # je Seite von der eigenen Ecke bis über die nächste (sonst liegen an den Ecken zwei Hürden ineinander)
        for (x, y, r) in ((0, -a / 2, 0), (a / 2, 0, 90), (0, a / 2, 180), (-a / 2, 0, 270)):
            lok(lambda: geruest_lauf(-a / 2, a / 2 + TIEF, lagen, top, strebe=(r in (0, 90))), x, y, r)
        leiter_an(-0.9, -a / 2 - TIEF - 1.4, -a / 2 - TIEF + 0.05, lagen[0] + 0.3)
        if st == 3:
            # Hebezeug oben auf der Mauer: Galgen mit Rolle, Seil, Stein
            G = Mesh('galgen')
            balken(G, (a / 2 - 0.5, -a / 2 + 0.5, h + 0.3), (a / 2 - 0.5, -a / 2 + 0.5, h + 2.0), 0.16, 'balken')
            balken(G, (a / 2 - 0.5, -a / 2 + 0.5, h + 1.9), (a / 2 + 0.9, -a / 2 + 0.5, h + 1.9), 0.14, 'balken')
            balken(G, (a / 2 - 0.5, -a / 2 + 0.5, h + 1.1), (a / 2 + 0.3, -a / 2 + 0.5, h + 1.9), 0.1, 'balken')
            balken(G, (a / 2 + 0.85, -a / 2 + 0.5, h + 1.85), (a / 2 + 0.85, -a / 2 + 0.5, 2.0), 0.025, 'leinen2')
            drehbox(G, a / 2 + 0.85, -a / 2 + 0.5, 1.5, 0.55, 0.42, 0.42, 0.2, 'quader')
            G.done()
    P.bau(turm, 0, 0, 0, h, rect=[a / T, a / T], feuer=False)


# ---------------------------------------------------------------- Lose Teile als Szenen
def einzeln(fn, rot=0):
    def szene(P): P.ding(fn, 0, 0, rot)
    return szene


def schild_szene(P):
    P.ding(bauschild, 0, 0, 45)
    P.spot('brett', 0, 0, 1.61)


SZ = {}
for _hof, _gr in (('_hof', 2), ('', 3)):
    for _s in (1, 2, 3): SZ[f'baustelle{_hof}_{_s}'] = (baustelle, _gr, _s)
for _s in (1, 2, 3): SZ[f'turmbau_{_s}'] = (turmbau, 2, _s)
for _a in ('n', 'h'):
    SZ[f'geruest_x_{_a}'] = (einzeln((lambda a: lambda: geruest_feld(a))(_a), 0), 2, 1)
    SZ[f'geruest_y_{_a}'] = (einzeln((lambda a: lambda: geruest_feld(a))(_a), 90), 2, 1)
    SZ[f'geruest_pfosten_{_a}'] = (einzeln((lambda a: lambda: geruest_pfosten(a))(_a), 0), 2, 1)
for _n in (1, 2, 3):
    SZ[f'steinquader_{_n}'] = (einzeln((lambda n: lambda: steinquader(n))(_n), 0), 2, 1)
    SZ[f'bauholz_{_n}'] = (einzeln((lambda n: lambda: bauholz(n))(_n), 0), 2, 1)
SZ['materialhaufen'] = (einzeln(materialhaufen, 0), 2, 1)
SZ['hebezeug'] = (einzeln(hebezeug, 0), 2, 1)
SZ['schild'] = (schild_szene, 2, 1)

E.SZENEN.clear(); E.SZENEN.update(SZ)

if __name__ == '__main__':
    E.main()
