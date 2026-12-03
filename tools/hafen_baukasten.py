# Hafengebäude der Seegegenden um 1190 in Blender, mit denselben Materialien, derselben Kamera und Sonne wie die Häuser
# (tools/haus_baukasten.py): je Gegend ein Speicher hinter dem Kai und ein Bootshaus am Ufer, mit Winterbild.
#
#   nord          Lübeck, Schleswig, Stade, Danzig: Fachwerkspeicher mit zwei Speicherböden, Luken übereinander und
#                 Windenbalken unter der Traufe; Fischerschuppen mit Reetdach, Netzgestell und Boot kieloben
#   atlantik      Southampton, Bristol, Rouen, La Rochelle, Bordeaux: Steinspeicher mit gewölbtem Keller (Rundbogentor zum
#                 Kai) und Kaufmannssaal darüber, Außentreppe aus Stein, Schieferdach, Ladeluke mit Winde am Giebel;
#                 Bootsschuppen aus Holz auf Steinsockel, ein Boot auf Böcken davor
#   skandinavien  Bergen, Trondheim, Ribe, Sigtuna: zwei Giebelhäuser aus Holz mit den Giebeln zum Kai, Galerie an der Seite,
#                 Luken und Winden in den Giebeln (wie die Brücke in Bergen); Naust: langes, niedriges Bootshaus mit
#                 Seitenmauern aus Feldstein, hölzernem Giebel mit großem Tor und Grassodendach
#   keltisch      Dublin, Waterford, Galway, die Inseln: niedriges Steinhaus mit Strohdach unter Steinen, Fässer, Körbe und
#                 Trockengestell mit Fisch; kleine Steinhütte mit einem Currach kieloben auf Steinen
#   mittelmeer    Genua, Pisa, Venedig, Amalfi, Palermo, Marseille, Barcelona: Fondaco aus Kalkstein mit drei offenen
#                 Bögen im Erdgeschoss (Lager und Verkauf), Fenster darüber, flaches Ziegeldach; Schiffshaus des Arsenals:
#                 offener Schuppen auf Pfeilern, darin das Gerippe eines Schiffs auf der Helling
#   andalus       Sevilla, Almería, Málaga, Lissabon: Funduq, weiß gekalkt, Hufeisentor mit Rahmen (Alfiz), Flachdach mit
#                 Brüstung, Krüge davor; Atarazana: zwei Schiffshallen nebeneinander mit Bögen zum Strand, ein Boot davor
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/hafen_baukasten.py -- <ausgabe-ordner> alle [--nur nord_speicher,..] [--samples 20]
#     [--winter 1]
# Ausgabe wie beim Haus-Baukasten: hafen_<gegend>_<bau>[_winter].png und haeuser.json. Packen:
#   python3 -I tools/haus_packen.py <ausgabe-ordner> assets/baukasten --render src/render.js
# Lage: längs x, die Vorderseite (Tür, Tor, Bögen) bei −y zur Kamera, die rechte Seite bei +x.
import bpy, sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E
from mathutils import Vector

B, H = E.B, E.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
SAMPLES = int(opt.get('samples', 20))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
WINTER = opt.get('winter', '1') != '0'
LEBEN = opt.get('leben', '1') != '0'
Mesh, box, wall, zyl, kuppel = H.Mesh, H.box, H.wall, H.zyl, H.kuppel
balken, liegend = B.balken, B.liegend
os.makedirs(OUT, exist_ok=True)
E.NEUE.setdefault('leder_teer', lambda k: E._einfach(k, (0.12, 0.10, 0.08), rau=0.45))
E.NEUE.setdefault('netz', lambda k: E._einfach(k, (0.42, 0.38, 0.30), skala=30))


# ---------------------------------------------------------------- Bauteile
def flaeche_v(M, x0, x1, y, z0, z1, m, e=0.07):
    """Fläche vor der Vorderwand (y, Normale −y)."""
    M.quad([(x0, y - e, z0), (x1, y - e, z0), (x1, y - e, z1), (x0, y - e, z1)], [(0, z0), (x1 - x0, z0), (x1 - x0, z1), (0, z1)], m)


def flaeche_r(M, x, y0, y1, z0, z1, m, e=0.07):
    """Fläche vor der rechten Wand (x, Normale +x)."""
    M.quad([(x + e, y0, z0), (x + e, y1, z0), (x + e, y1, z1), (x + e, y0, z1)], [(0, z0), (y1 - y0, z0), (y1 - y0, z1), (0, z1)], m)


def luke_v(M, x, y, z, w=1.0, h=1.1, rahmen='balken'):
    """Ladeluke in der Vorderwand: dunkle Öffnung, ein Flügel offen an der Wand, Rahmen."""
    flaeche_v(M, x - w / 2, x + w / 2, y, z, z + h, 'dunkel')
    flaeche_v(M, x + w / 2 + 0.05, x + w + 0.05, y, z, z + h, 'tuer', 0.1)
    for dx in (-w / 2 - 0.06, w / 2 + 0.06): box(M, x + dx, y - 0.09, z - 0.06, 0.12, 0.08, h + 0.12, rahmen)
    box(M, x, y - 0.09, z + h, w + 0.24, 0.08, 0.12, rahmen)
    box(M, x, y - 0.14, z - 0.12, w + 0.3, 0.16, 0.08, rahmen)


def luke_r(M, x, y, z, w=1.0, h=1.1, rahmen='balken'):
    """Ladeluke in der rechten Wand."""
    flaeche_r(M, x, y - w / 2, y + w / 2, z, z + h, 'dunkel')
    flaeche_r(M, x, y + w / 2 + 0.05, y + w + 0.05, z, z + h, 'tuer', 0.1)
    for dy in (-w / 2 - 0.06, w / 2 + 0.06): box(M, x + 0.09, y + dy, z - 0.06, 0.08, 0.12, h + 0.12, rahmen)
    box(M, x + 0.09, y, z + h, 0.08, w + 0.24, 0.12, rahmen)


def winde(p, d, laenge=1.3, last=True):
    """Windenbalken aus der Wand bei p (x, y, z) in Richtung d (dx, dy), Rolle, Seil und ein Fass (oder Ballen) daran."""
    x, y, z = p; dx, dy = d
    M = Mesh('winde')
    balken(M, (x - dx * 0.4, y - dy * 0.4, z), (x + dx * laenge, y + dy * laenge, z), 0.2, 'balken')
    balken(M, (x, y, z - 0.9), (x + dx * laenge * 0.7, y + dy * laenge * 0.7, z - 0.05), 0.12, 'balken')
    ex, ey = x + dx * (laenge - 0.15), y + dy * (laenge - 0.15)
    zl = z - 2.2 if last else 0.6
    liegend(M, (ex, ey, z - 0.1), (ex, ey, zl + 0.75), 0.025, 'leinen2')
    M.done()
    zyl(ex, ey, z - 0.32, 0.14, 0.18, 'holz', n=10)
    if last: fass(ex, ey, zl)


def fass(x, y, z=0.0):
    zyl(x, y, z, 0.27, 0.74, 'holz', r1=0.25, n=14)
    for zr in (0.14, 0.58): zyl(x, y, z + zr, 0.285, 0.05, 'eisen', n=14)


def fass_liegend(x, y, z=0.0, rot=0.0):
    a = math.radians(rot); M = Mesh('fass')
    dx, dy = math.cos(a) * 0.38, math.sin(a) * 0.38
    liegend(M, (x - dx, y - dy, z + 0.28), (x + dx, y + dy, z + 0.28), 0.27, 'holz')
    M.done()


def ballen(x, y, z=0.0, m='wolle', sx=0.75, sy=0.55, sz=0.5):
    M = Mesh('ballen'); box(M, x, y, z, sx, sy, sz, m); M.done()


def kiste(x, y, z=0.0, s=0.5):
    M = Mesh('kiste'); box(M, x, y, z, s, s * 0.8, s * 0.7, 'brett'); M.done()


def krug(x, y, z=0.0, h=0.8):
    zyl(x, y, z, 0.12, h * 0.25, 'ton', r1=0.26, n=10); zyl(x, y, z + h * 0.25, 0.26, h * 0.55, 'ton', r1=0.14, n=10)
    zyl(x, y, z + h * 0.8, 0.09, h * 0.2, 'ton', n=8)


def korb(x, y, z=0.0):
    zyl(x, y, z, 0.2, 0.36, 'korb', r1=0.26, n=10)


def boot(x, y, z, lang, breit, m='holz', kiel_oben=False, rot=0.0):
    """Kleines Boot (Klinker), längs x; kiel_oben: kieloben; z: Höhe des Kiels (auf Böcken) bzw. des Dollbords."""
    M = Mesh('boot'); n = 10; h = 0.6
    a = math.radians(rot); ca, sa = math.cos(a), math.sin(a)
    def T(px, py, pz): return (x + px * ca - py * sa, y + px * sa + py * ca, z + pz)
    def sp(t): return (t * lang / 2, (1 - t * t) ** 0.6 * breit / 2)
    pts = [sp(-1 + 2 * k / n) for k in range(n + 1)]
    for sgn in (-1, 1):
        for k in range(n):
            (x0, y0), (x1, y1) = pts[k], pts[k + 1]
            q = [(x0, sgn * y0 * 0.55, 0.0), (x1, sgn * y1 * 0.55, 0.0), (x1, sgn * y1, h), (x0, sgn * y0, h)]
            if kiel_oben: q = [(qx, qy, h - qz) for qx, qy, qz in q]
            M.quad([T(*p) for p in q], [(0, 0), (1, 0), (1, 1), (0, 1)], m)
    # Steven
    for sx in (-1, 1):
        zz = (0, h + 0.25) if not kiel_oben else (-0.1, h)
        balken(M, T(sx * lang / 2, 0, zz[0]), T(sx * (lang / 2 + 0.12), 0, zz[1]), 0.08, 'balken')
    if not kiel_oben:
        for px in (0.3, -lang * 0.25): box(M, *T(px, 0, 0)[:2], z + 0.3, 0.22 if abs(ca) > 0.7 else breit * 0.7, breit * 0.7 if abs(ca) > 0.7 else 0.22, 0.05, 'balken')
    M.done(solid=0.04)


def boecke(x, y, lang, z=0.55, rot=0.0):
    """Zwei Böcke unter einem Boot."""
    a = math.radians(rot); ca, sa = math.cos(a), math.sin(a)
    M = Mesh('boecke')
    for t in (-0.3, 0.3):
        cx, cy = x + t * lang * ca, y + t * lang * sa
        for s in (-1, 1):
            balken(M, (cx - sa * s * 0.45, cy + ca * s * 0.45, 0), (cx, cy, z), 0.08, 'balken')
        balken(M, (cx - sa * 0.5, cy + ca * 0.5, z), (cx + sa * 0.5, cy - ca * 0.5, z), 0.1, 'balken')
    M.done()


def netzgestell(x, y, L=2.4, rot=0.0):
    a = math.radians(rot); ca, sa = math.cos(a), math.sin(a)
    def T(u, v, z): return (x + u * ca - v * sa, y + u * sa + v * ca, z)
    M = Mesh('netz')
    for u in (-L / 2, L / 2): balken(M, T(u, 0, 0), T(u, 0, 1.7), 0.08, 'balken')
    balken(M, T(-L / 2, 0, 1.65), T(L / 2, 0, 1.65), 0.05, 'holz')
    for i in range(5):
        u = -L / 2 + 0.2 + i * (L - 0.4) / 4
        M.quad([T(u - 0.22, 0.01, 1.62), T(u + 0.22, 0.01, 1.62), T(u + 0.26, 0.01, 0.55 + 0.1 * (i % 2)), T(u - 0.26, 0.01, 0.55)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'netz')
    M.done()


def fischgestell(x, y, L=2.0):
    """Trockengestell mit Stockfisch (längs x)."""
    M = Mesh('fischgestell')
    for u in (-L / 2, L / 2):
        for s in (-1, 1): balken(M, (x + u, y + s * 0.35, 0), (x + u, y, 1.6), 0.07, 'balken')
    balken(M, (x - L / 2, y, 1.55), (x + L / 2, y, 1.55), 0.06, 'holz')
    for i in range(7):
        u = -L / 2 + 0.2 + i * (L - 0.4) / 6
        for s in (-1, 1): box(M, x + u, y + s * 0.08, 0.85, 0.07, 0.03, 0.65, 'stockfisch')
    M.done()


def giebelbau(cx, w, d, h, pitch, wand, dach, over=0.3, thick=0.14, y0=None):
    """Haus mit dem First längs y (Giebel vorn und hinten), Mitte bei cx; gibt die Firsthöhe zurück."""
    t = math.tan(math.radians(pitch)); zr = h + (w / 2) * t
    x0, x1 = cx - w / 2, cx + w / 2
    ya, yb = (-d / 2, d / 2) if y0 is None else (y0, y0 + d)
    W = Mesh('wand')
    for a, b, g in (((x0, ya), (x1, ya), True), ((x1, ya), (x1, yb), False), ((x1, yb), (x0, yb), True), ((x0, yb), (x0, ya), False)):
        wall(W, a, b, 0, h, wand, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zr) if g else None)
    W.done()
    R = Mesh('dach'); ze = h - over * t; sl = math.hypot(w / 2 + over, (w / 2 + over) * t)
    for sg in (-1, 1):
        q = [(cx + sg * (w / 2 + over), ya - over, ze), (cx + sg * (w / 2 + over), yb + over, ze), (cx, yb + over, zr), (cx, ya - over, zr)]
        if sg < 0: q = [q[1], q[0], q[3], q[2]]
        R.quad(q, [(0, sl), (d + 2 * over, sl), (d + 2 * over, 0), (0, 0)], dach)
    R.done(solid=thick)
    return zr


def satteldach_x(x0, x1, y0, y1, h, pitch, dach, over=0.3, thick=0.14):
    """Freies Satteldach (First längs x) über dem Rechteck, ab Traufhöhe h (für offene Schuppen)."""
    t = math.tan(math.radians(pitch)); D = y1 - y0; zr = h + (D / 2) * t; ym = (y0 + y1) / 2
    ze = h - over * t; sl = math.hypot(D / 2 + over, (D / 2 + over) * t)
    R = Mesh('dach')
    for sg in (-1, 1):
        ye = y0 - over if sg < 0 else y1 + over
        q = [(x0 - over, ye, ze), (x1 + over, ye, ze), (x1 + over, ym, zr), (x0 - over, ym, zr)]
        if sg > 0: q = [q[1], q[0], q[3], q[2]]
        R.quad(q, [(0, sl), (x1 - x0 + 2 * over, sl), (x1 - x0 + 2 * over, 0), (0, 0)], dach)
    R.done(solid=thick)
    return zr


def mit_stil(bogen, fn):
    """Bögen in einer bestimmten Form (rund, hufeisen) zeichnen."""
    alt = B.STY.get('bogen'); B.STY['bogen'] = bogen
    try: return fn()
    finally: B.STY['bogen'] = alt


# ---------------------------------------------------------------- Speicher
def nord_speicher():
    L, D, Hh = 6.4, 4.0, 5.4
    top = H.house(dict(L=L, D=D, H=Hh, wall='putz', roof='schindel', form='sattel', pitch=55, over=0.3, thick=0.14, sockel='granit',
                       fachwerk=True, tuerbreite=1.6, tuerhoehe=2.1, tuerx=-1.5, fenster=[1.6], fensterz=1.2, fenster_seite=[], kram=False))
    M = Mesh('luken')
    for z in (2.6, 4.0): luke_v(M, -1.5, -D / 2, z, 1.0, 1.0)
    luke_r(M, L / 2, 0.0, Hh + 0.4, 0.9, 1.0)
    M.done()
    winde((-1.5, -D / 2, Hh - 0.15), (0, -1), 1.2)
    winde((L / 2, 0.0, Hh + 1.9), (1, 0), 1.0, last=False)
    for x, y in ((0.6, -D / 2 - 0.6), (1.3, -D / 2 - 0.75)): fass(x, y)
    fass_liegend(2.4, -D / 2 - 0.7, 0, 15)
    ballen(-3.0, -D / 2 - 0.7, 0, 'wolle'); kiste(0.2, -D / 2 - 1.3)
    return top, -L / 2, L / 2, D / 2


def atlantik_speicher():
    L, D, Hh = 6.6, 4.2, 5.2
    top = H.house(dict(L=L, D=D, H=Hh, wall='quader', roof='schiefer', form='sattel', pitch=45, over=0.22, thick=0.14,
                       tuer=False, fenster=[], fenster2=[-2.4], fensterz2=3.4, fenster_seite=[], kram=False))
    T = Mesh('tor')
    # Gewölbter Keller: Rundbogentor zum Kai
    B.bogen(T, (-L / 2, -D / 2), (1, 0), (0, -1), 1.6, 1.8, 0, 2.4, 'tuer', 0.06, rand='kalkstein')
    # Außentreppe zum Saal im Obergeschoss, mit Podest vor der Tür
    for i in range(9):
        box(T, -0.6 + i * 0.27, -D / 2 - 0.55, 0, 0.3, 0.95, 0.27 * (i + 1), 'quader')
    box(T, 2.3, -D / 2 - 0.55, 0, 1.4, 0.95, 2.55, 'quader')
    flaeche_v(T, 2.0, 3.0, -D / 2, 2.55, 4.3, 'tuer')
    for dx in (1.92, 3.08): box(T, dx, -D / 2 - 0.09, 2.55, 0.14, 0.1, 1.85, 'kalkstein')
    box(T, 2.5, -D / 2 - 0.09, 4.3, 1.3, 0.12, 0.22, 'kalkstein')
    luke_r(T, L / 2, 0.0, 3.0, 1.0, 1.2, 'kalkstein')
    T.done()
    winde((L / 2, 0.0, Hh + 0.6), (1, 0), 1.2)
    for x, y in ((-2.8, -D / 2 - 0.6), (-2.2, -D / 2 - 0.9)): fass(x, y)
    ballen(0.3, -D / 2 - 1.6, 0, 'wolle'); ballen(-0.5, -D / 2 - 1.7, 0, 'wolle'); ballen(-0.1, -D / 2 - 1.65, 0.5, 'wolle', 0.7, 0.5, 0.45)
    return top, -L / 2, L / 2, D / 2


def skandinavien_speicher():
    w, d, Hh = 3.1, 4.6, 4.4
    tops = []
    for cx in (-1.65, 1.65):
        tops.append(giebelbau(cx, w, d, Hh, 48, 'brett', 'schindel', over=0.35))
        M = Mesh('giebel')
        flaeche_v(M, cx - 0.5, cx + 0.5, -d / 2, 0, 2.0, 'tuer')
        for dx in (-0.56, 0.56): box(M, cx + dx, -d / 2 - 0.09, 0, 0.12, 0.08, 2.1, 'balken')
        box(M, cx, -d / 2 - 0.09, 2.0, 1.25, 0.08, 0.12, 'balken')
        luke_v(M, cx, -d / 2, 2.8, 0.9, 1.0)
        # Eckständer
        for dx in (-w / 2, w / 2): box(M, cx + dx, -d / 2 - 0.04, 0, 0.18, 0.12, Hh, 'balken')
        M.done()
        winde((cx, -d / 2, Hh + 1.0), (0, -1), 1.0, last=cx < 0)
    # Galerie (svalgang) an der rechten Seite im Obergeschoss: Bohlenboden, Pfosten, Geländer, Treppe
    G = Mesh('galerie'); xg0, xg1 = 1.65 + w / 2, 1.65 + w / 2 + 1.0
    box(G, (xg0 + xg1) / 2, 0, 2.2, xg1 - xg0, d, 0.12, 'brett')
    for y in (-d / 2 + 0.1, 0, d / 2 - 0.1):
        box(G, xg1 - 0.08, y, 0, 0.14, 0.14, 3.5, 'balken')
    box(G, xg1 - 0.08, 0, 3.2, 0.12, d, 0.1, 'balken')
    box(G, xg1 - 0.08, 0, 2.8, 0.08, d, 0.08, 'balken')
    for i in range(9): box(G, xg1 - 0.08, -d / 2 + 0.25 + i * (d - 0.5) / 8, 2.32, 0.05, 0.05, 0.5, 'balken')
    # Pultdach über der Galerie
    t = math.tan(math.radians(25))
    G.quad([(xg0, -d / 2 - 0.3, Hh - 0.1), (xg1 + 0.25, -d / 2 - 0.3, Hh - 0.1 - (xg1 + 0.25 - xg0) * t), (xg1 + 0.25, d / 2 + 0.3, Hh - 0.1 - (xg1 + 0.25 - xg0) * t), (xg0, d / 2 + 0.3, Hh - 0.1)],
           [(0, 0), (1.3, 0), (1.3, d), (0, d)], 'schindel')
    G.done()
    # Waren vor den Giebeln: Stockfisch in Bündeln, Fässer
    for x, y in ((-2.6, -d / 2 - 0.6), (0.0, -d / 2 - 0.7)): fass(x, y)
    for i in range(3): ballen(-1.0 + i * 0.35, -d / 2 - 0.8, 0, 'stockfisch', 0.3, 0.6, 0.45)
    return max(tops), -1.65 - w / 2, 1.65 + w / 2, d / 2


def keltisch_speicher():
    L, D, Hh = 6.2, 3.8, 2.5
    top = H.house(dict(L=L, D=D, H=Hh, wall='bruchstein', roof='stroh', form='walm', pitch=46, over=0.3, thick=0.3, steine=True,
                       tuerbreite=1.3, tuerx=-1.2, fenster=[1.4], fensterz=1.3, fenster_seite=[], kram=False))
    for x, y in ((0.0, -D / 2 - 0.6), (0.6, -D / 2 - 0.8)): fass(x, y)
    korb(-2.6, -D / 2 - 0.5); korb(-2.2, -D / 2 - 0.75)
    fischgestell(L / 2 + 1.0, 0.2, 1.8)
    return top, -L / 2, L / 2, D / 2


def mittelmeer_speicher():
    L, D, Hh = 6.8, 4.2, 5.6
    top = H.house(dict(L=L, D=D, H=Hh, wall='kalkstein', roof='rundziegel', form='sattel', pitch=18, over=0.35, thick=0.12,
                       tuer=False, fenster=[], fenster2=[-2.3, -0.8, 0.8, 2.3], fensterz2=3.9, fenster_seite=[], laeden=True, kram=False))
    T = Mesh('bogen')
    # Drei offene Bögen im Erdgeschoss (Lager und Verkauf), Gesims darüber
    for u in (L / 6, L / 2, 5 * L / 6):
        B.bogen(T, (-L / 2, -D / 2), (1, 0), (0, -1), u, 1.7, 0, 3.0, 'dunkel', 0.05, rand='quader')
    box(T, 0, -D / 2 - 0.08, 3.25, L + 0.1, 0.16, 0.16, 'quader')
    B.bogen(T, (L / 2, -D / 2), (0, 1), (1, 0), D / 2, 1.5, 0, 2.6, 'dunkel', 0.05, rand='quader')
    T.done()
    # Waren in den Bögen und davor: Ballen, Fässer, Krüge
    ballen(-L / 2 + L / 6, -D / 2 + 0.4, 0, 'tuch_rot', 0.7, 0.5, 0.5); ballen(-L / 2 + L / 6 + 0.1, -D / 2 + 0.4, 0.5, 'leinen', 0.6, 0.45, 0.4)
    fass(-0.2, -D / 2 - 0.4); fass(0.35, -D / 2 - 0.5)
    for i in range(4): krug(L / 2 - L / 6 - 0.6 + i * 0.4, -D / 2 - 0.35 - (i % 2) * 0.25)
    kiste(-L / 2 + 0.4, -D / 2 - 0.9)
    return top, -L / 2, L / 2, D / 2


def andalus_speicher():
    L, D, Hh = 6.8, 4.2, 4.6
    top = H.house(dict(L=L, D=D, H=Hh, wall='kalk', roof='kalk', form='flach', over=0.0, thick=0.15, bruestung=0.5,
                       tuer=False, fenster=[], fenster2=[-2.6, 2.6], fensterz2=3.0, fenster_seite=[], laeden=False, kram=False))
    T = Mesh('tor')
    # Hufeisentor mit Rahmen (Alfiz) aus Backstein, kleine vergitterte Fenster
    mit_stil('hufeisen', lambda: B.bogen(T, (-L / 2, -D / 2), (1, 0), (0, -1), L / 2, 1.8, 0, 3.1, 'tuer', 0.06, rand='backstein'))
    for x0_, x1_, z0_, z1_ in ((-1.35, -1.15, 0, 3.6), (1.15, 1.35, 0, 3.6), (-1.35, 1.35, 3.45, 3.65)):
        flaeche_v(T, x0_, x1_, -D / 2, z0_, z1_, 'backstein', 0.08)
    for x in (-2.2, -1.7, 1.7, 2.2): flaeche_v(T, x - 0.12, x + 0.12, -D / 2, 1.5, 2.1, 'dunkel')
    # Zinnenkranz (Merlonen) auf der Brüstung
    for i in range(12):
        x = -L / 2 + 0.3 + i * (L - 0.6) / 11
        box(T, x, -D / 2 + 0.1, Hh + 0.7, 0.3, 0.2, 0.35, 'kalk')
    T.done()
    for i in range(6): krug(-3.0 + i * 0.42, -D / 2 - 0.45 - (i % 2) * 0.3, 0, 0.9)
    ballen(2.6, -D / 2 - 0.7, 0, 'leinen', 0.7, 0.5, 0.45); ballen(2.0, -D / 2 - 0.8, 0, 'tuch_gruen', 0.6, 0.45, 0.4)
    return top, -L / 2, L / 2, D / 2


# ---------------------------------------------------------------- Bootshäuser
def nord_bootshaus():
    L, D, Hh = 5.2, 3.2, 1.9
    top = H.house(dict(L=L, D=D, H=Hh, wall='holz', roof='reet', form='sattel', pitch=50, over=0.35, thick=0.35, tuer=True, tuerx=-1.4,
                       tuerbreite=0.9, tor_giebel=(1.8, 1.7), fenster=[], fenster_seite=[], kram=False))
    netzgestell(0.6, -D / 2 - 1.1, 2.4)
    boot(-1.0, D / 2 + 1.2, 0.0, 3.4, 1.15, kiel_oben=True)
    korb(-2.4, -D / 2 - 0.5); korb(1.9, -D / 2 - 0.4)
    return top, -L / 2, L / 2, D / 2


def atlantik_bootshaus():
    L, D, Hh = 5.4, 3.4, 2.3
    top = H.house(dict(L=L, D=D, H=Hh, wall='holz', roof='schindel', form='sattel', pitch=45, over=0.3, thick=0.12, sockel='bruchstein',
                       tuerx=-1.6, tuerbreite=0.9, tor_giebel=(2.0, 2.0), fenster=[0.6], fensterz=1.3, fenster_seite=[], kram=False))
    boecke(0.3, -D / 2 - 1.3, 3.4)
    boot(0.3, -D / 2 - 1.3, 0.55, 3.6, 1.2)
    netzgestell(-2.2, -D / 2 - 1.2, 1.6)
    return top, -L / 2, L / 2, D / 2


def skandinavien_bootshaus():
    L, D, Hh = 6.2, 3.4, 1.3
    top = H.house(dict(L=L, D=D, H=Hh, wall='bruchstein', roof='grassode', form='sattel', pitch=36, over=0.3, thick=0.3,
                       tuer=False, tor_giebel=(2.0, 2.1), fenster=[], fenster_seite=[], kram=False))
    # Hölzerne Giebelwand über der Mauer, Boot kieloben vor der Längsseite
    G = Mesh('giebelholz'); t = math.tan(math.radians(36)); zr = Hh + D / 2 * t
    for i in range(10):
        y = -D / 2 + (i + 0.5) * D / 10
        zt = zr - abs(y) * t
        G.quad([(L / 2 + 0.05, y - D / 20, 0.0), (L / 2 + 0.05, y + D / 20, 0.0), (L / 2 + 0.05, y + D / 20, zt), (L / 2 + 0.05, y - D / 20, zt)],
               [(0, 0), (0.3, 0), (0.3, zt), (0, zt)], 'brett')
    G.done()
    M = Mesh('tor')
    flaeche_r(M, L / 2 + 0.05, -1.0, 1.0, 0, 2.1, 'dunkel', 0.04)
    for dy in (-1.06, 1.06): box(M, L / 2 + 0.12, dy, 0, 0.1, 0.12, 2.2, 'balken')
    M.done()
    boot(-0.6, -D / 2 - 1.0, 0.0, 4.0, 1.2, kiel_oben=True)
    return top, -L / 2, L / 2, D / 2


def keltisch_bootshaus():
    L, D, Hh = 3.8, 3.0, 1.9
    top = H.house(dict(L=L, D=D, H=Hh, wall='bruchstein', roof='heide', form='walm', pitch=45, over=0.25, thick=0.35, steine=True,
                       tuerx=-0.6, fenster=[], fenster_seite=[], kram=False))
    # Currach kieloben auf zwei Steinen, daneben die Riemen
    S = Mesh('steine')
    for x in (L / 2 + 0.9, L / 2 + 2.6): box(S, x, -0.2, 0, 0.45, 0.4, 0.35, 'bruchstein')
    S.done()
    boot(L / 2 + 1.75, -0.2, 0.35, 3.6, 1.25, m='leder_teer', kiel_oben=True)
    R = Mesh('riemen')
    for k in range(2): liegend(R, (L / 2 + 0.6, -D / 2 - 0.5 - k * 0.2, 0.05), (L / 2 + 3.0, -D / 2 - 0.6 - k * 0.2, 0.05), 0.04, 'holz')
    R.done()
    korb(-L / 2 + 0.4, -D / 2 - 0.4)
    return top, -L / 2, L / 2 + 3.0, D / 2


def mittelmeer_bootshaus():
    """Schiffshaus des Arsenals: offener Schuppen auf Pfeilern, Rückwand gemauert, darin ein Schiffsgerippe auf der Helling."""
    L, D, Hh = 7.2, 4.4, 3.4
    x0, x1, y0, y1 = -L / 2, L / 2, -D / 2, D / 2
    W = Mesh('pfeiler')
    for x in (x0, 0.0, x1):
        for y in (y0,):
            box(W, x, y + 0.25, 0, 0.55, 0.55, Hh, 'kalkstein')
    wall(W, (x1, y1), (x0, y1), 0, Hh, 'kalkstein'); wall(W, (x0, y1), (x0, y0 + 0.5), 0, Hh, 'kalkstein')
    box(W, x1 - 0.25, y1 - 0.25, 0, 0.55, 0.55, Hh, 'kalkstein')
    # Rähm auf den Pfeilern
    box(W, 0, y0 + 0.25, Hh, L + 0.6, 0.35, 0.3, 'balken'); box(W, x1, 0, Hh, 0.35, D, 0.3, 'balken')
    W.done()
    top = satteldach_x(x0, x1, y0, y1, Hh + 0.3, 20, 'rundziegel', over=0.4)
    # Helling und Gerippe: Kiel auf Pallen, Spanten als U, Steven, zwei Plankengänge unten
    K = Mesh('gerippe'); kl = 6.0
    for x in (-2.4, -0.8, 0.8, 2.4): box(K, x, 0, 0, 0.3, 0.6, 0.4, 'balken')
    balken(K, (-kl / 2, 0, 0.5), (kl / 2, 0, 0.5), 0.2, 'balken')
    balken(K, (kl / 2, 0, 0.5), (kl / 2 + 0.6, 0, 2.2), 0.18, 'balken'); balken(K, (-kl / 2, 0, 0.5), (-kl / 2 - 0.4, 0, 2.0), 0.18, 'balken')
    for i in range(9):
        x = -kl / 2 + 0.6 + i * (kl - 1.2) / 8; t = x / (kl / 2)
        bw = 1.3 * (1 - abs(t) ** 2.2) ** 0.5 + 0.15
        pts = [(x, -bw, 1.9), (x, -bw * 0.9, 1.0), (x, -bw * 0.5, 0.6), (x, 0, 0.55), (x, bw * 0.5, 0.6), (x, bw * 0.9, 1.0), (x, bw, 1.9)]
        for a, b in zip(pts, pts[1:]): balken(K, a, b, 0.1, 'holz')
    for z, f in ((0.7, 0.62), (0.95, 0.85)):
        for sg in (-1, 1):
            ps = []
            for i in range(11):
                x = -kl / 2 + i * kl / 10; t = x / (kl / 2)
                ps.append((x, sg * (1.3 * (1 - abs(t) ** 2.2) ** 0.5 + 0.15) * f, z))
            for a, b in zip(ps, ps[1:]): balken(K, a, b, 0.12, 'holz')
    K.done()
    balkenstapel = Mesh('stapel')
    for k in range(4): liegend(balkenstapel, (x0 - 0.2, y0 - 1.0 - k * 0.28, 0.14), (x0 + 2.6, y0 - 1.0 - k * 0.28, 0.14), 0.13, 'holz')
    balkenstapel.done()
    return top, x0, x1, D / 2


def andalus_bootshaus():
    """Atarazana: zwei Schiffshallen nebeneinander, Bögen zum Strand, ein Boot davor."""
    w, d, Hh = 3.4, 5.0, 3.6
    tops = []
    T = Mesh('boegen')
    for cx in (-1.75, 1.75):
        tops.append(giebelbau(cx, w, d, Hh, 22, 'kalk', 'rundziegel', over=0.25, thick=0.12))
        mit_stil('hufeisen', lambda: B.bogen(T, (cx - w / 2, -d / 2), (1, 0), (0, -1), w / 2, 2.4, 0, 3.0, 'dunkel', 0.06, rand='backstein'))
    T.done()
    boot(0.0, -d / 2 - 1.4, 0.0, 4.2, 1.4, rot=8)
    for i in range(3): krug(2.6 + i * 0.4, -d / 2 - 0.5)
    return max(tops), -1.75 - w / 2, 1.75 + w / 2, d / 2


BAUTEN = {
    'nord_speicher': nord_speicher, 'atlantik_speicher': atlantik_speicher, 'skandinavien_speicher': skandinavien_speicher,
    'keltisch_speicher': keltisch_speicher, 'mittelmeer_speicher': mittelmeer_speicher, 'andalus_speicher': andalus_speicher,
    'nord_bootshaus': nord_bootshaus, 'atlantik_bootshaus': atlantik_bootshaus, 'skandinavien_bootshaus': skandinavien_bootshaus,
    'keltisch_bootshaus': keltisch_bootshaus, 'mittelmeer_bootshaus': mittelmeer_bootshaus, 'andalus_bootshaus': andalus_bootshaus,
}


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'haeuser.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    wahl = list(BAUTEN) if WAHL == 'alle' else WAHL.split(',')
    for name in wahl:
        if NUR and name not in NUR: continue
        fn = BAUTEN[name]
        for winter in ([False, True] if WINTER else [False]):
            key = 'hafen_' + name + ('_winter' if winter else '')
            if opt.get('weiter') and key in meta and os.path.exists(os.path.join(OUT, key + '.png')): continue
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            top, xmin, xmax, ymax = fn()
            bpy.context.view_layer.update()
            dx = -(xmin + xmax) / 2
            for o in bpy.context.scene.objects:
                if o.parent is None: o.location.x += dx
            obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
            if LEBEN:
                # Gebrauchsspuren, Unkraut, etwas Efeu und Möwen auf First und Kanten (tools/leben.py), vor dem Schnee
                import leben as LB
                LB.beleben(obs, name.split('_')[0], sum(map(ord, name)), winter, vogel='moewe', efeu_dichte=0.4, unkraut_dichte=1.0)
            if winter: B.schnee(obs)
            cell = 900
            sc, cam = B.szene(cell, top * 0.42)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            def px(v):
                fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
            L, Dd = xmax - xmin, 2 * ymax
            sc.render.filepath = os.path.join(OUT, key + '.png')
            if opt.get('probe'): print('gebaut', key, round(top, 1), round(L, 1), round(Dd, 1), flush=True); continue
            bpy.ops.render.render(write_still=True)
            meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': E.PXM, 'grund': [round(L, 2), round(Dd, 2)], 'hoehe': round(top, 2), 'rauch': None,
                         'ecken': [px((-L / 2, -Dd / 2, 0)), px((L / 2, -Dd / 2, 0)), px((L / 2, Dd / 2, 0)), px((-L / 2, Dd / 2, 0))]}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
