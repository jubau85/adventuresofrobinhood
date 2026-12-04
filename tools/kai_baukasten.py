# Kais der Seegegenden um 1190 in Blender: Kaimauer, Ecke, Kante und Steg je Gegend, mit Gebrauchsspuren
# (tools/leben.py), nasser Zone mit Algen an der Wasserlinie und Winterbild. Kamera, Sonne und Maßstab wie bei den
# Häusern (tools/haus_baukasten.py): eine Kachel (3,3 m) im Bild deckt genau eine Kachel im Spiel.
#
#   nord          Lübeck, Schleswig, Stade, Danzig: Bohlwerk – liegende Bohlen hinter einer Reihe Rammpfähle,
#                 Gurtholz, Holm und Bohlenbelag
#   keltisch      Dublin, Waterford, Galway: Uferwand aus Kantpfosten, unten Bohlen, oben Flechtwerk (wie am Wood Quay
#                 in Dublin), darüber Bruchsteinpflaster
#   skandinavien  Bergen, Trondheim, Ribe: Kasten aus liegenden Stämmen, die Köpfe der Querstämme schauen vor
#                 (Bryggen), Bohlenbelag aus grauem Holz
#   atlantik      Southampton, Bristol, Rouen, La Rochelle, Bordeaux: Bruchsteinmauer mit Holm aus Eiche und
#                 Reibpfählen davor
#   mittelmeer    Genua, Pisa, Venedig, Amalfi, Palermo, Marseille, Barcelona: Quadermauer, vorspringende Deckplatten
#                 mit Gesims, Eisenringe, Treppe zum Wasser, Steinpoller
#   andalus       Sevilla, Almería, Málaga, Lissabon: Quader mit Ziegelbändern, Deckschicht aus Ziegeln, Treppe
#
# Teile je Gegend g, jedes mit Winterbild:
#   kai_<g>_x, _x_2, _x_3   Wasser vorn links (Spiel +y)       kai_<g>_y, _y_2, _y_3   Wasser vorn rechts (Spiel +x)
#   kai_<g>_ecke            Wasser vorn links und rechts
#   kai_<g>_x_rand          Wasser hinten (Spiel −y): nur die Kante      kai_<g>_y_rand   Wasser hinten links (Spiel −x)
#   kai_<g>_steg_x, _steg_y Steg oder Mole vom Kai zum Liegeplatz, längs Spiel x oder y
# Variante 2: Leiter (Norden) oder Treppe (Süden) zum Wasser; Variante 3: Poller mit Tau und einer Möwe.
#
#   /opt/blender-venv/bin/python tools/kai_baukasten.py -- <ausgabe-ordner> alle [--nur nord_x,nord_ecke]
#     [--samples 24] [--winter 1] [--leben 1] [--weiter 1]
# Packen wie die Häuser (Bild je Teil, P5 'haus_kai_<g>_<teil>'):
#   python3 -I tools/haus_packen.py <ausgabe-ordner> assets/baukasten --render src/render.js
# Ursprung: Mitte der Kachel, Boden z = 0; die Mauer reicht bis zur Wasserlinie bei z = −1,6. Gebaut wird immer die
# Vorderkante (Wasser bei Blender −y); die anderen Lagen entstehen durch Drehen um die Kachelmitte.
import bpy, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E
import leben as LB
from mathutils import Vector, Matrix

B, H = E.B, E.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
SAMPLES = int(opt.get('samples', 20))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
WINTER = opt.get('winter', '1') != '0'
LEBEN = opt.get('leben', '1') != '0'
HELL = float(opt.get('hell', 1.0))        # Belichtung in Blendenstufen
PATINA = float(opt.get('patina', 0.5))
Mesh, box, wall, zyl = H.Mesh, H.box, H.wall, H.zyl
balken = B.balken
os.makedirs(OUT, exist_ok=True)
h = 1.65          # halbe Kachel
D = 1.6           # vom Boden bis zur Wasserlinie
E.NEUE.setdefault('tau', lambda k: E._einfach(k, (0.56, 0.48, 0.34), rau=0.9, skala=40, bump=0.5))
E.NEUE.setdefault('holz_grau', lambda k: E._einfach(k, (0.40, 0.37, 0.32), rau=0.85, skala=5, bump=0.4))
E.NEUE.setdefault('teer', lambda k: E._einfach(k, (0.12, 0.10, 0.08), rau=0.55, skala=10, bump=0.3))
GEGENDEN = ('nord', 'keltisch', 'skandinavien', 'atlantik', 'mittelmeer', 'andalus')
TEILE = ('x', 'x_2', 'x_3', 'y', 'y_2', 'y_3', 'ecke', 'x_rand', 'y_rand', 'steg_x', 'steg_y')
SUED = ('mittelmeer', 'andalus')


# ---------------------------------------------------------------- Grundformen
def flaeche(M, pts, m):
    """Vieleck mit UV aus x/z (senkrecht) oder x/y (waagerecht)."""
    senk = abs(pts[0][2] - pts[2][2]) > 1e-4
    M.quad(pts, [((p[0] + p[1]) if senk else p[0], p[2] if senk else p[1]) for p in pts], m)


def stamm(M, a, b, r, m='balken', n=8):
    """Liegender Stamm von a nach b, mit Stirnflächen."""
    a, b = Vector(a), Vector(b); d = b - a; Lg = d.length; d.normalize()
    s = d.cross(Vector((0, 0, 1)))
    if s.length < 1e-3: s = Vector((1, 0, 0))
    s.normalize(); u = s.cross(d)
    ra = [a + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    rb = [p + d * Lg for p in ra]
    for k in range(n):
        M.quad([tuple(ra[k]), tuple(rb[k]), tuple(rb[(k + 1) % n]), tuple(ra[(k + 1) % n])],
               [(k * 0.1, 0), (k * 0.1, Lg), ((k + 1) * 0.1, Lg), ((k + 1) * 0.1, 0)], m)
    M.quad([tuple(p) for p in ra], [(math.cos(k), math.sin(k)) for k in range(n)], m)
    M.quad([tuple(p) for p in reversed(rb)], [(math.cos(k), math.sin(k)) for k in range(n)], m)


def vorn(M, x0, x1, y, z0, z1, m):
    """Senkrechte Fläche mit der Normalen −y (zur Kamera links)."""
    wall(M, (x0, y), (x1, y), z0, z1, m)


def rechts(M, x, y0, y1, z0, z1, m):
    """Senkrechte Fläche mit der Normalen +x."""
    wall(M, (x, y0), (x, y1), z0, z1, m)


def ring(x, y, z, r=0.09, d=0.018, m='eisen', achse='y'):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=d, major_segments=16, minor_segments=6, location=(x, y, z),
                                     rotation=(math.radians(90), 0, 0) if achse == 'y' else (0, 0, 0))
    o = bpy.context.active_object; o.data.materials.append(H.mat(m))
    for p in o.data.polygons: p.use_smooth = True
    return o


def taurolle(x, y, z=0.0, r=0.24):
    """Aufgeschossenes Tau: drei Lagen übereinander."""
    for k in range(3):
        ring(x, y, z + 0.035 + k * 0.05, r - k * 0.035, 0.035, 'tau', achse='z')


def leiter(M, x, y, z0, z1, m='balken'):
    for dx in (-0.22, 0.22): balken(M, (x + dx, y, z0), (x + dx, y, z1), 0.08, m)
    z = z0 + 0.25
    while z < min(z1 - 0.2, 0.05):
        balken(M, (x - 0.24, y, z), (x + 0.24, y, z), 0.05, m); z += 0.3


def treppe(M, x0, n, breite, mat_stufe, mat_wand):
    """Kaitreppe quer zur Mauer ins Wasser hinab (bei x0 … x0 + breite): Stufen und Setzstufen liegen im Licht."""
    steig = D / (n + 0.4); w = 0.28
    xm = x0 + breite / 2
    for k in range(n):
        top = -steig * (k + 1)
        y = -h - (k + 0.5) * w
        box(M, xm, y, -D - 0.05, breite, w, top - 0.06 + D + 0.05, mat_wand)
        box(M, xm, y - 0.02, top - 0.07, breite + 0.04, w + 0.02, 0.07, mat_stufe)
    # Wange auf der Wasserseite rechts, oben mit einer Abdeckung
    L = n * w
    flaeche(M, [(x0 + breite + 0.02, -h - L, -D - 0.05), (x0 + breite + 0.02, -h, -D - 0.05), (x0 + breite + 0.02, -h, -0.1),
                (x0 + breite + 0.02, -h - L, -D + 0.1)], mat_wand)


def steinpoller(x, y, z0=0.0, m='kalkstein'):
    zyl(x, y, z0, 0.17, 0.42, m, r1=0.15, n=12)
    zyl(x, y, z0 + 0.42, 0.2, 0.08, m, n=12)
    ring(x, y, z0 + 0.32, 0.165, 0.03, 'tau', achse='z')


# ---------------------------------------------------------------- Kanten je Gegend (Wasser bei −y)
# xe: rechtes Ende der durchlaufenden Teile (in der Ecke etwas über die Kachel hinaus, unter die Seitenkante)
# Rückgabe: Tiefe des Belags hinter der Kante, Lage der vordersten Fläche (für Leiter und Poller)
def k_nord(M, rng, xe, oben):
    if not oben:
        z = -D - 0.05
        while z < -0.14:
            hh = rng.uniform(0.22, 0.29); fuge = rng.uniform(-0.9, 0.9)
            for x0, x1 in ((-h, fuge - 0.012), (fuge + 0.012, xe)):
                box(M, (x0 + x1) / 2, -h + 0.04 + rng.uniform(-0.015, 0.015), z, x1 - x0, 0.08, hh - 0.018, 'brett')
            z += hh
        for k in range(4):
            x = -h + 0.41 + k * 0.82 + rng.uniform(-0.05, 0.05)
            zyl(x, -h - 0.13, -D - 0.1, 0.13 + rng.uniform(-0.01, 0.02), D + 0.1 + rng.uniform(0.08, 0.16), 'pfahl', n=10)
        balken(M, (-h, -h - 0.35, -0.55), (xe, -h - 0.35, -0.55), 0.18, 'balken')
    box(M, (-h + xe) / 2, -h + 0.13, -0.13, xe + h, 0.3, 0.21, 'balken')
    x = -h
    while x < xe - 0.08:
        w = rng.uniform(0.24, 0.32); l = rng.uniform(0.95, 1.25)
        box(M, x + w / 2, -h + 0.28 + l / 2, -0.05 + rng.uniform(-0.012, 0.012), w - 0.022, l, 0.08, 'brett')
        x += w
    return 1.4, -h - 0.45


def k_keltisch(M, rng, xe, oben):
    if not oben:
        for k in range(3):
            x = -h + 0.55 + k * 1.1 + rng.uniform(-0.06, 0.06)
            box(M, x, -h - 0.1, -D - 0.1, 0.2, 0.2, D + 0.1 + rng.uniform(0.0, 0.1), 'balken')
        z = -D - 0.05
        while z < -0.75:
            hh = rng.uniform(0.2, 0.26)
            box(M, (-h + xe) / 2, -h + 0.02 + rng.uniform(-0.01, 0.01), z, xe + h, 0.05, hh - 0.03, 'holz')
            z += hh
        vorn(M, -h, xe, -h - 0.0, z, -0.05, 'flechtwerk')
        balken(M, (-h, -h - 0.06, z + 0.04), (xe, -h - 0.06, z + 0.04), 0.07, 'balken')
    box(M, (-h + xe) / 2, -h + 0.38, -0.1, xe + h, 0.76, 0.14, 'bruchstein')
    for _ in range(rng.randint(3, 5)):
        s = rng.uniform(0.16, 0.3)
        box(M, rng.uniform(-h + 0.2, h - 0.2), -h + rng.uniform(0.15, 0.7), 0.02, s, s * rng.uniform(0.7, 1.1), s * 0.5, 'bruchstein')
    return 0.78, -h - 0.22


def k_skandinavien(M, rng, xe, oben):
    r = 0.165
    if not oben:
        z = -D + r - 0.1; reihe = 0
        while z < -0.35:
            rr = r + rng.uniform(-0.015, 0.015)
            stamm(M, (-h - 0.02, -h - r, z), (xe, -h - r, z), rr, 'balken')
            if reihe % 2:
                for x in (-0.85, 0.85):
                    stamm(M, (x + rng.uniform(-0.05, 0.05), -h - 2 * r - 0.16, z + r), (x, -h + 0.5, z + r), r * 0.9, 'pfahl')
            z += 2 * r - 0.02; reihe += 1
    stamm(M, (-h - 0.02, -h - 0.15, -0.1), (xe, -h - 0.15, -0.1), 0.17, 'balken')
    x = -h
    while x < xe - 0.08:
        w = rng.uniform(0.26, 0.34); l = rng.uniform(1.0, 1.3)
        box(M, x + w / 2, -h + 0.02 + l / 2, -0.05 + rng.uniform(-0.012, 0.012), w - 0.025, l, 0.08, 'holz_grau')
        x += w
    return 1.3, -h - 0.5


def k_atlantik(M, rng, xe, oben):
    if not oben:
        vorn(M, -h, h, -h, -D - 0.05, -0.14, 'bruchstein')
        box(M, (-h + h) / 2, -h - 0.12, -D - 0.05, 2 * h, 0.24, 0.35, 'bruchstein')     # Fußabsatz an der Wasserlinie
        for x in (-0.82, 0.82):
            box(M, x + rng.uniform(-0.05, 0.05), -h - 0.12, -D + 0.1, 0.22, 0.22, D - 0.1 + 0.16, 'balken')
    box(M, (-h + xe) / 2, -h + 0.13, -0.14, xe + h, 0.34, 0.24, 'balken')
    box(M, (-h + xe) / 2, -h + 0.3 + 0.38, -0.06, xe + h, 0.76, 0.075, 'steinplatten')
    return 1.06, -h - 0.25


def _deckplatten(M, rng, xe, tiefe, ueber, hoch, m):
    x = -h
    while x < xe - 0.02:
        l = min(rng.uniform(0.75, 1.2), xe - x)
        box(M, x + l / 2, -h - ueber + tiefe / 2, -hoch + 0.04, l - 0.014, tiefe, hoch + rng.uniform(-0.008, 0.008), m)
        x += l


def k_mittelmeer(M, rng, xe, oben):
    if not oben:
        vorn(M, -h, h, -h, -D - 0.05, -0.24, 'quader')
        box(M, (-h + xe) / 2, -h - 0.02, -0.26, xe + h, 0.04, 0.06, 'kalkstein')         # Gesims unter den Platten
        for x in (-0.9, 0.75):
            ring(x + rng.uniform(-0.1, 0.1), -h - 0.04, -0.62, 0.1, 0.02, 'eisen')
            box(M, x, -h - 0.015, -0.56, 0.06, 0.03, 0.06, 'eisen')
    _deckplatten(M, rng, xe, 0.56, 0.08, 0.2, 'quader')
    box(M, (-h + xe) / 2, -h + 0.48 + 0.45, -0.06, xe + h, 0.9, 0.065, 'steinplatten')
    return 1.38, -h - 0.1


def k_andalus(M, rng, xe, oben):
    if not oben:
        vorn(M, -h, h, -h, -D - 0.05, -0.17, 'tuff')
        for z in (-1.25, -0.7):
            box(M, (-h + h) / 2, -h - 0.012, z, 2 * h, 0.03, 0.16, 'backstein')
        ring(0.4 + rng.uniform(-0.2, 0.2), -h - 0.04, -0.5, 0.1, 0.02, 'eisen')
    _deckplatten(M, rng, xe, 0.5, 0.04, 0.2, 'tuff')
    box(M, (-h + xe) / 2, -h + 0.46 + 0.4, -0.06, xe + h, 0.8, 0.065, 'steinplatten')
    return 1.27, -h - 0.06


KANTE = {'nord': k_nord, 'keltisch': k_keltisch, 'skandinavien': k_skandinavien, 'atlantik': k_atlantik,
         'mittelmeer': k_mittelmeer, 'andalus': k_andalus}
ECKE = {'nord': 0.3, 'keltisch': 0.2, 'skandinavien': 0.36, 'atlantik': 0.06, 'mittelmeer': 0.08, 'andalus': 0.04}
STEIN = {'atlantik': 'bruchstein', 'mittelmeer': 'quader', 'andalus': 'tuff', 'keltisch': 'bruchstein'}


def zubehoer(M, g, var, rng, front, voegel):
    """Variante 2: Leiter oder Treppe; Variante 3: Poller mit Tau, Taurolle, Möwe."""
    if var == 2:
        if g in SUED:
            treppe(M, 0.1, 6, 1.1, 'quader' if g == 'mittelmeer' else 'backstein', 'quader' if g == 'mittelmeer' else 'tuff')
        else:
            leiter(M, 0.35, front - 0.05, -D - 0.1, 0.55)
    elif var == 3:
        if g in SUED or g == 'atlantik':
            px, py = 0.55, -h + 0.28
            steinpoller(px, py, 0.04, 'granit' if g == 'atlantik' else STEIN[g])
            voegel.append(((px, py, 0.54), math.radians(rng.uniform(150, 210))))
            taurolle(-0.6, -h + 0.55, 0.0)
        else:
            px, py = 0.6, front + 0.25
            zyl(px, py, -D - 0.1, 0.17, D + 0.1 + 0.8, 'pfahl', r1=0.15, n=10)
            zyl(px + 0.32, py + 0.06, -D - 0.1, 0.15, D + 0.1 + 0.62, 'pfahl', r1=0.13, n=10)
            for z in (0.42, 0.5): ring(px + 0.16, py + 0.03, z, 0.3, 0.035, 'tau', achse='z')
            voegel.append(((px, py, 0.8), math.radians(rng.uniform(140, 220))))
            taurolle(-0.5, -h + 0.7, 0.03)


# ---------------------------------------------------------------- Stege (längs x)
def steg_holz(M, rng, g):
    deck = 'holz_grau' if g == 'skandinavien' else 'brett'
    x = -h
    while x < h - 0.05:
        w = min(rng.uniform(0.25, 0.31), h - x)
        box(M, x + w / 2, rng.uniform(-0.03, 0.03), -0.075 + rng.uniform(-0.01, 0.01), w - 0.024, 2.2 + rng.uniform(-0.08, 0.08), 0.075, deck)
        x += w
    for y in (-0.95, -0.32, 0.32, 0.95): balken(M, (-h, y, -0.17), (h, y, -0.17), 0.18, 'balken')
    if g == 'skandinavien':
        # Kasten aus Stämmen in der Mitte, mit Steinen gefüllt
        z, k = -D - 0.6, 0
        while z < -0.4:
            if k % 2: [stamm(M, (-0.8, y, z), (0.8, y, z), 0.15, 'balken') for y in (-0.9, 0.9)]
            else: [stamm(M, (x_, -1.05, z), (x_, 1.05, z), 0.15, 'pfahl') for x_ in (-0.65, 0.65)]
            z += 0.27; k += 1
        bents = (-1.35, 1.35)
    else:
        bents = (-0.85, 0.85)
    for xb in bents:
        balken(M, (xb, -1.18, -0.36), (xb, 1.18, -0.36), 0.2, 'balken')
        for y in (-1.0, 1.0): zyl(xb + rng.uniform(-0.03, 0.03), y, -D - 0.7, 0.13, D + 0.7 - 0.36, 'pfahl', n=10)
        if g != 'skandinavien': balken(M, (xb, -1.0, -D + 0.1), (xb, 1.0, -0.5), 0.1, 'balken')
    for y in (-1.08, 1.08): zyl(0.0 + rng.uniform(-0.1, 0.1), y, -D - 0.7, 0.15, D + 0.7 + 0.62, 'pfahl', r1=0.13, n=10)
    taurolle(0.75, 0.45, 0.0, 0.22)


def steg_stein(M, rng, g):
    wand = {'atlantik': 'bruchstein', 'mittelmeer': 'quader', 'andalus': 'tuff'}[g]
    b = 1.2
    vorn(M, -h, h, -b, -D - 0.05, -0.15, wand)
    for x in (-h, h):
        flaeche(M, [(x, -b, -D - 0.05), (x, b, -D - 0.05), (x, b, -0.15), (x, -b, -0.15)] if x > 0 else
                [(x, b, -D - 0.05), (x, -b, -D - 0.05), (x, -b, -0.15), (x, b, -0.15)], wand)
    if g == 'andalus':
        for z in (-1.25, -0.7): box(M, 0, -b - 0.012, z, 2 * h, 0.03, 0.16, 'backstein')
    if g == 'atlantik':
        for y in (-b + 0.15, b - 0.15): box(M, 0, y, -0.15, 2 * h, 0.32, 0.25, 'balken')
        box(M, 0, 0, -0.15, 2 * h, 2 * b - 0.6, 0.22, 'steinplatten')
        for x in (-0.9, 0.9): box(M, x, -b - 0.12, -D + 0.1, 0.22, 0.22, D - 0.1 + 0.18, 'balken')
        steinpoller(0.2, 0.62, 0.1, 'granit')
    else:
        deck = 'quader' if g == 'mittelmeer' else 'tuff'
        for s in (-1, 1):
            x = -h
            while x < h - 0.02:
                l = min(rng.uniform(0.75, 1.2), h - x)
                box(M, x + l / 2, s * (b - 0.22), -0.16, l - 0.014, 0.56, 0.2 + rng.uniform(-0.008, 0.008), deck)
                x += l
        box(M, 0, 0, -0.16, 2 * h, 2 * b - 0.9, 0.17, 'steinplatten')
        steinpoller(0.6, -b + 0.3, 0.04, STEIN[g])
        ring(-0.7, -b - 0.04, -0.6, 0.1, 0.02, 'eisen')


# ---------------------------------------------------------------- Leben: nasse Zone, Gras, Möwen
def nass(obs, z_w):
    """Feuchte Zone über der Wasserlinie dunkler, ganz unten Algen; der Rand wolkig."""
    for o in obs:
        for slot in o.material_slots:
            m = slot.material
            if not m or not m.use_nodes or m.get('nass'): continue
            nm = m.name.split('.')[0]
            if nm.startswith(LB.AUSLASSEN) or nm in ('tau', 'eisen'): continue
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            m['nass'] = 1
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else tuple(b.inputs['Base Color'].default_value)
            geo = nt.nodes.new('ShaderNodeNewGeometry')
            pos = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], pos.inputs[0])
            z = LB._math(nt, 'MULTIPLY_ADD', LB._noise(nt, geo.outputs['Position'], 2.4, 3), 0.32, pos.outputs['Z'])
            f_nass = LB._range(nt, z, z_w + 0.35, z_w + 0.85, 0.5, 0.0)
            col = LB._mix(nt, f_nass, src, (0.66, 0.64, 0.6), 'MULTIPLY')
            f_alg = LB._range(nt, z, z_w + 0.2, z_w + 0.42, 1.0, 0.0)
            col = LB._mix(nt, f_alg, col, H.L((0.07, 0.11, 0.05)))
            nt.links.new(col, b.inputs['Base Color'])
            r = LB._range(nt, z, z_w + 0.4, z_w + 1.1, 0.35, b.inputs['Roughness'].default_value)
            nt.links.new(r, b.inputs['Roughness'])


def gras(g, rng, winter, tiefe, stein, steg=False):
    """Büschel an der Hinterkante des Belags und in den Fugen der Mauer."""
    LB._mats()
    st = LB.STIL[LB.klima(g)]
    N = LB._Netz('gras')
    if steg:
        for _ in range(rng.randint(1, 3)):
            LB._buesche(N, Vector((rng.uniform(-1.4, 1.4), rng.choice((-1, 1)) * rng.uniform(0.9, 1.1), 0.01)), None, rng, winter, (0.06, 0.2), 5)
    else:
        x = -h + 0.1
        while x < h - 0.1:
            if rng.random() < 0.45 * st['unkraut']:
                LB._buesche(N, Vector((x, -h + tiefe + rng.uniform(-0.04, 0.02), 0.02)), Vector((0, -1, 0)), rng, winter, (0.08, 0.3), 6)
            x += 0.26
        if stein:
            for _ in range(rng.randint(1, 3)):
                p = Vector((rng.uniform(-1.4, 1.4), -h - 0.02, rng.uniform(-1.0, -0.35)))
                LB._buesche(N, p, Vector((0, -1, 0)), rng, winter, (0.06, 0.16), 4)
    return N.fertig()


def voegel_setzen(liste, rng):
    if not liste: return None
    LB._mats()
    N = LB._Netz('voegel')
    for p, gier in liste: LB._vogel(N, Vector(p), gier, 'moewe', rng)
    return N.fertig()


# ---------------------------------------------------------------- Zusammenbau
def neu_seit(vor): return [o for o in bpy.data.objects if o.name not in vor]


def drehen(obs, grad, dz=0.0):
    bpy.context.view_layer.update()
    R = Matrix.Translation((0, 0, dz)) @ Matrix.Rotation(math.radians(grad), 4, 'Z')
    for o in obs:
        if o.parent is None: o.matrix_world = R @ o.matrix_world


def kante(g, var, rng, voegel, ecke=False, oben=False):
    vor = set(bpy.data.objects.keys())
    M = Mesh('kai')
    tiefe, front = KANTE[g](M, rng, h + ECKE[g] if ecke else h, oben)
    if not oben: zubehoer(M, g, var, rng, front, voegel)
    M.done()
    return neu_seit(vor), tiefe


def bauen(g, teil, rng, winter):
    """Baut ein Teil; gibt die Bauobjekte (für Patina und Schnee) und die Lebewesen zurück."""
    voegel, extra = [], []
    if teil.startswith('steg'):
        vor = set(bpy.data.objects.keys())
        M = Mesh('steg')
        (steg_stein if g in ('atlantik',) + SUED else steg_holz)(M, rng, g)
        M.done()
        obs = neu_seit(vor)
        if LEBEN: extra.append(gras(g, rng, winter, 0, False, steg=True))
        if teil == 'steg_y': drehen(obs + [o for o in extra if o], 90)
        return obs, extra
    var = int(teil[-1]) if teil[-1] in '23' else 1
    lage = teil[0] if teil[0] in 'xy' else None
    stein = g in ('atlantik',) + SUED
    if teil == 'ecke':
        obs, tiefe = kante(g, 1, rng, voegel, ecke=True)
        if LEBEN: extra.append(gras(g, rng, winter, tiefe, stein))
        seite, _ = kante(g, 1, rng, voegel)
        gs = [gras(g, rng, winter, tiefe, stein)] if LEBEN else []
        drehen(seite + [o for o in gs if o], 90, -0.012)
        obs += seite; extra += gs
        # Eckstein oder Eckpfahl über der Fuge der beiden Kanten
        vor = set(bpy.data.objects.keys())
        if g in ('nord', 'keltisch'):
            zyl(h + 0.12, -h - 0.12, -D - 0.1, 0.2, D + 0.1 + 0.3, 'pfahl', r1=0.18, n=10)
        elif g == 'skandinavien':
            zyl(h + 0.16, -h - 0.16, -D - 0.1, 0.19, D + 0.1 + 0.12, 'pfahl', n=10)
        else:
            Mk = Mesh('eckstein')
            box(Mk, h - 0.22 + ECKE[g], -h + 0.22 - ECKE[g], -0.2, 0.62, 0.62, 0.26, STEIN[g])
            Mk.done()
        obs += neu_seit(vor)
    elif teil.endswith('rand'):
        obs, tiefe = kante(g, 1, rng, voegel, oben=True)
        if LEBEN: extra.append(gras(g, rng, winter, tiefe, False))
        drehen(obs + [o for o in extra if o], 180 if lage == 'x' else -90)
    else:
        obs, tiefe = kante(g, var, rng, voegel)
        if LEBEN: extra.append(gras(g, rng, winter, tiefe, stein))
        if LEBEN: extra.append(voegel_setzen(voegel, rng))
        if lage == 'y': drehen(obs + [o for o in extra if o], 90)
    return obs, [o for o in extra if o]


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'haeuser.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    gegenden = list(GEGENDEN) if WAHL == 'alle' else WAHL.split(',')
    for g in gegenden:
        for teil in TEILE:
            name = f'{g}_{teil}'
            if NUR and name not in NUR: continue
            for winter in ([False, True] if WINTER else [False]):
                key = 'kai_' + name + ('_winter' if winter else '')
                if opt.get('weiter') and key in meta and os.path.exists(os.path.join(OUT, key + '.png')): continue
                bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
                H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
                rng = random.Random(sum(map(ord, name)) * 7 + 3)
                obs, leben = bauen(g, teil, rng, winter)
                bau = [o for o in obs if o.type == 'MESH']
                if LEBEN:
                    LB.patina(bau, g, boden=-D, staerke=PATINA, seed=sum(map(ord, name)))
                    nass(bau, -D)
                if winter: B.schnee(bau)
                steg = teil.startswith('steg')
                cell = 360 if steg else 320
                sc, cam = B.szene(cell, -0.5 if steg else -0.45)
                # Kein Schattenfänger: der Boden kommt vom Spiel, und das Wasser liegt tiefer
                for o in list(sc.objects):
                    if getattr(o, 'is_shadow_catcher', False): bpy.data.objects.remove(o, do_unlink=True)
                sc.cycles.samples = SAMPLES
                # Die Mauern liegen fast ganz in senkrechten, schräg beleuchteten Flächen aus dunklem Stein und Holz:
                # heller belichtet, damit sie neben dem Boden und den Häusern des Spiels nicht schwarz wirken
                sc.view_settings.exposure = HELL
                bpy.context.view_layer.update()
                def px(v):
                    fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                    return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
                sc.render.filepath = os.path.join(OUT, key + '.png')
                if opt.get('probe'): print('gebaut', key, len(bau), len(leben), flush=True); continue
                bpy.ops.render.render(write_still=True)
                meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': E.PXM, 'grund': [2 * h, 2 * h], 'hoehe': 0.8, 'rauch': None,
                             'ecken': [px((-h, -h, 0)), px((h, -h, 0)), px((h, h, 0)), px((-h, h, 0))]}
                json.dump(meta, open(jp, 'w'), indent=1)
                print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
