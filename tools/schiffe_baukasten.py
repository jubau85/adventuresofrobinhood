# Schiffe der Seegegenden um 1190 in Blender: je Gegend ein Handelsschiff, ein Fischerboot und ein Kriegsschiff, in acht
# Richtungen (wie die Fischerboote in tools/staetten_baukasten.py), mit denselben Materialien, derselben Kamera und Sonne
# wie Häuser und Burgen. Reines Magenta (Material „fahne“: Wimpel, Kreuz und Streifen im Segel, Schilde, Sonnendach)
# färbt das Spiel in die Farbe des Herrn.
#
# Um 1190:
#   nord       Nord- und Ostsee, Friesen, Flandern, Rhein, Pommern: die Kogge (flacher Boden, steile gerade Steven,
#              Klinkerwände, Heckruder, achtern ein Kastell), als Kriegskogge mit Vor- und Achterkastell und Zinnen;
#              Fischer im kleinen Klinkerboot mit lohbraunem Rahsegel.
#   atlantik   England, Wales, Normandie, Frankreich, Aquitanien, Kantabrien: die „Nef“ nordischer Bauart (Klinker,
#              Steven vorn und hinten, Seitenruder, gestreiftes Rahsegel, halb gedeckt mit offenem Laderaum); die
#              Galeere des Königs (wie Richards Flotte 1190 auf dem Kreuzzug: Riemen, Schilde, kleine Kastelle, Kreuz
#              im Segel); Fischerboot mit Rahsegel.
#   skandinavien  Knorr (hochbordig, offener Laderaum mit Stockfisch und Fässern, gestreiftes Segel), Langschiff des
#              Leidang mit Drachenkopf, Schildreihe und Riemen, Færing (Ruderboot mit hohen Steven).
#   keltisch   Irland und die schottischen Inseln: Birlinn (Westhochland-Galeere mit hohen geraden Steven und
#              Heckruder) und Currach (geteerte Haut über Weidengerippe); Handel wie atlantik.
#   mittelmeer Genua, Pisa, Venedig, Sizilien, Provence, Katalonien: Rundschiff (navis) mit zwei Masten und
#              Lateinersegeln, Achterkastell, zwei Seitenrudern, bemalten Barghölzern; Galeere (galea) mit Rammsporn,
#              Riemenausleger, Lateinersegel und Sonnendach achtern; Fischerbarke mit kleinem Lateiner.
#   andalus    al-Andalus und Portugal: Qarib mit großem Lateiner, langem Vorsteven und Deckshaus, Krüge als Ladung;
#              Shini (Galeere der Almohaden) mit grünem Band; Fischerboot mit Lateiner.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/schiffe_baukasten.py -- <ausgabe-ordner> alle [--nur nord_handel,..]
#     [--richtungen 0,1,...,7] [--samples 16] [--weiter 1]
# Ausgabe: <schiff>_d<richtung>.png (drei Bildpunkte je Weltpixel) und schiffe.json (Fußpunkt = Schiffsmitte auf der
# Wasserlinie im Bild, Zelle, Gruppe). Packen: python3 -I tools/schiffe_packen.py <ausgabe-ordner>
#
# Lage: gebaut mit dem Bug bei +x und der Wasserlinie bei z = 0 (die Fläche bei z = 0 fängt nur Schatten und verdeckt,
# was unter Wasser liegt), dann um MASS verkleinert (die Schiffe stehen kleiner da als in Wirklichkeit, damit sie an die
# Liegeplätze passen) und für Richtung d um 45° · d − 90° gedreht: d = 0 heißt Bug nach Spiel +y (Blender −y).
import bpy, bmesh, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E
from mathutils import Vector, Matrix

B, H = E.B, E.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
PXM = E.PXM
SAMPLES = int(opt.get('samples', 16))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
RICHTUNGEN = [int(d) for d in opt.get('richtungen', '0,1,2,3,4,5,6,7').split(',')]
Mesh, box, zyl, kuppel = E.Mesh, E.box, E.zyl, E.kuppel
balken, liegend = E.balken, E.liegend
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- Materialien
def _holz(kind, c0, c1, quer=False):
    """Planken: Maserung längs (u = Länge in Metern), feine dunkle Fugen zwischen den Gängen kommen vom Klinkerabsatz."""
    m, nt, bsdf, uv = H.node_mat(kind)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6
    nt.links.new(H.scaled_uv(nt, uv, 40 if quer else 1.6, 1.6 if quer else 40), n.inputs['Vector'])
    nt.links.new(H.ramp(nt, n.outputs['Fac'], [(0.3, c0), (0.7, c1)]), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.8
    H.bump(nt, bsdf, n.outputs['Fac'], 0.45, 0.02)
    return m


def _farbe(kind, c, rau=0.85, skala=10):
    return E._einfach(kind, c, rau=rau, skala=skala)


def _segel(kind, c):
    """Segeltuch: Leinen mit senkrechten Bahnen (dunklere Nähte alle 0,6 m) und leichtem Rauschen."""
    m, nt, bsdf, uv = H.node_mat(kind)
    b = nt.nodes.new('ShaderNodeTexBrick'); nt.links.new(uv.outputs['UV'], b.inputs['Vector'])
    b.inputs['Brick Width'].default_value = 0.6; b.inputs['Row Height'].default_value = 40; b.inputs['Mortar Size'].default_value = 0.012
    b.offset = 0.0
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 4
    nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
    tuch = H.ramp(nt, n.outputs['Fac'], [(0.3, tuple(x * 0.86 for x in c)), (0.7, c)])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(b.outputs['Fac'], mix.inputs['Factor'])
    nt.links.new(tuch, mix.inputs[6]); mix.inputs[7].default_value = (*H.L(tuple(x * 0.7 for x in c)), 1)
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    return m


E.NEUE.update({
    'planken': lambda k: _holz(k, (0.30, 0.22, 0.14), (0.46, 0.35, 0.23)),
    'planken_teer': lambda k: _holz(k, (0.11, 0.085, 0.06), (0.21, 0.16, 0.11)),
    'planken_teer2': lambda k: _holz(k, (0.14, 0.105, 0.075), (0.25, 0.19, 0.13)),
    'planken2': lambda k: _holz(k, (0.34, 0.25, 0.16), (0.50, 0.38, 0.25)),
    'planken_hell': lambda k: _holz(k, (0.46, 0.36, 0.24), (0.62, 0.50, 0.35)),
    'planken_rot': lambda k: _holz(k, (0.26, 0.12, 0.08), (0.38, 0.19, 0.12)),
    'planken_schwarz': lambda k: _holz(k, (0.06, 0.05, 0.045), (0.13, 0.11, 0.09)),
    'deck': lambda k: _holz(k, (0.36, 0.28, 0.19), (0.52, 0.42, 0.29), quer=True),
    'segel': lambda k: _segel(k, (0.86, 0.82, 0.70)),
    'segel_rot': lambda k: _segel(k, (0.64, 0.22, 0.14)),
    'segel_lohe': lambda k: _segel(k, (0.58, 0.36, 0.22)),
    'segel_blau': lambda k: _segel(k, (0.26, 0.34, 0.52)),
    'farbe_rot': lambda k: _farbe(k, (0.62, 0.17, 0.11)),
    'farbe_ocker': lambda k: _farbe(k, (0.78, 0.58, 0.27)),
    'farbe_gruen': lambda k: _farbe(k, (0.16, 0.40, 0.26)),
    'farbe_blau': lambda k: _farbe(k, (0.18, 0.32, 0.55)),
    'farbe_weiss': lambda k: _farbe(k, (0.86, 0.84, 0.77)),
    'gold': lambda k: _farbe(k, (0.80, 0.60, 0.22), rau=0.45),
    'schild_gelb': lambda k: _farbe(k, (0.82, 0.64, 0.20)),
    'schild_schwarz': lambda k: _farbe(k, (0.10, 0.09, 0.08)),
    'schild_weiss': lambda k: _farbe(k, (0.85, 0.83, 0.76)),
    'haut': lambda k: _farbe(k, (0.80, 0.60, 0.46), rau=0.7),
    'tau': lambda k: _farbe(k, (0.46, 0.38, 0.26), skala=30),
    'leder_teer': lambda k: _farbe(k, (0.12, 0.10, 0.08), rau=0.45),
    'netz': lambda k: _farbe(k, (0.42, 0.38, 0.30), skala=30),
    'putz_weiss': lambda k: _farbe(k, (0.88, 0.85, 0.78), skala=6),
})


def V(*a): return Vector(a)


# ---------------------------------------------------------------- Rumpf
class Rumpf:
    """Rumpf mit dem Bug bei +x, mittschiffs bei x = 0, Wasserlinie z = 0, Kiel bei z = −tief.
    L Länge in der Wasserlinie, Bm größte Breite, Hf Freibord mittschiffs, sprung: so viel höher liegt das Schandeck an
    den Enden, voll: Völligkeit der Wasserlinie (2 schlank, 3,5 bauchig), fall: so weit lehnen die Steven oben nach
    außen, flach: senkrechte Seiten (Kogge), gaenge: Plankengänge, klinker: überlappende Gänge (sonst glatt)."""

    def __init__(self, L, Bm, Hf, sprung=0.6, voll=2.2, fall=1.0, tief=0.8, flach=False, gaenge=7, klinker=True,
                 m='planken', m2=None, baender=None, n=30, bug_hoeher=0.25):
        self.L, self.Bm, self.Hf, self.sprung, self.voll, self.fall, self.tief = L, Bm, Hf, sprung, voll, fall, tief
        self.flach, self.gaenge, self.klinker, self.m, self.m2 = flach, gaenge, klinker, m, m2 or m
        self.baender = baender or {}       # Gang -> Material (bemalte Barghölzer)
        self.n, self.bug_hoeher = n, bug_hoeher

    def b(self, t): return self.Bm / 2 * max(0.0, 1 - abs(t) ** self.voll) ** 0.55
    def zs(self, t): return self.Hf + self.sprung * t * t * (1 + self.bug_hoeher * max(0.0, t))
    def form(self, s):
        # Querschnitt: Anteil der Breite in Höhe s (0 Kiel … 1 Schandeck); die Kogge hat senkrechte Seiten über einer Kimm
        if self.flach: return min(1.0, 0.25 + s / 0.25 * 0.75) if s < 0.25 else 1.0
        return max(0.05, s) ** 0.4
    def P(self, t, s, sgn, aussen=0.0):
        z = -self.tief + (self.zs(t) + self.tief) * s
        return (t * (self.L / 2 + self.fall * s), sgn * (self.b(t) * self.form(s) + aussen), z)
    def t_von_x(self, x): return max(-1.0, min(1.0, x / (self.L / 2)))
    def breite(self, x, z):
        """Halbe Breite innen in Höhe z an der Stelle x (für Decks, Duchten, Riemen)."""
        t = self.t_von_x(x); s = min(1.0, max(0.0, (z + self.tief) / (self.zs(t) + self.tief)))
        return self.b(t) * self.form(s)
    def kante(self, x):
        """Schandeck an der Stelle x: (halbe Breite, Höhe)."""
        t = self.t_von_x(x); return self.b(t) * self.form(1.0), self.zs(t)

    def bauen(self, name='rumpf'):
        M = Mesh(name); n = self.n
        ts = [-1 + 2 * (i / n) for i in range(n + 1)]
        # Stationen an den Enden dichter (die Steven laufen spitz zu)
        ts = [math.copysign(abs(t) ** 0.8, t) for t in ts]
        e = 0.035 if self.klinker else 0.0
        for k in range(self.gaenge):
            s0, s1 = k / self.gaenge, (k + 1) / self.gaenge
            m = self.baender.get(k, self.m if k % 2 == 0 else self.m2)
            for i in range(n):
                ta, tb = ts[i], ts[i + 1]
                for sgn in (-1, 1):
                    q = [self.P(ta, s0, sgn, e), self.P(tb, s0, sgn, e), self.P(tb, s1, sgn), self.P(ta, s1, sgn)]
                    if sgn < 0: q = [q[1], q[0], q[3], q[2]]
                    M.quad(q, [(p[0], p[2]) for p in q], m)
        M.done(solid=0.07)
        # Schandeck (Dollbord) als Leiste oben auf den Wänden
        S = Mesh(name + '_dollbord')
        for i in range(n):
            ta, tb = ts[i], ts[i + 1]
            for sgn in (-1, 1):
                a, b = self.P(ta, 1.0, sgn, 0.02), self.P(tb, 1.0, sgn, 0.02)
                balken(S, a, b, 0.13, 'balken')
        S.done()

    def deck(self, z, x0=None, x1=None, m='deck', name='deck'):
        """Waagerechtes Deck in Höhe z zwischen x0 und x1 (innen an den Wänden)."""
        L2 = self.L / 2 + self.fall
        x0 = -L2 if x0 is None else x0; x1 = L2 if x1 is None else x1
        xs = [x0 + (x1 - x0) * i / 24 for i in range(25)]
        rechts = [(x, -max(0.02, self.breite(x, z) - 0.05), z) for x in xs]
        links = [(x, max(0.02, self.breite(x, z) - 0.05), z) for x in reversed(xs)]
        pts = rechts + links
        D = Mesh(name)
        D.quad(pts, [(p[0], p[1]) for p in pts], m)
        D.done(solid=0.06)

    def duchten(self, xs, z, m='holz'):
        D = Mesh('duchten')
        for x in xs:
            w = self.breite(x, z) * 2 - 0.08
            box(D, x, 0, z, 0.28, w, 0.06, m)
        D.done()


# ---------------------------------------------------------------- Steven, Ruder, Masten, Segel
def steven_gerade(R, vorn=True, ueber=0.7, w=0.32):
    """Gerader, schräg stehender Steven (Kogge, Galeere)."""
    sx = 1 if vorn else -1
    t = sx * 1.0
    M = Mesh('steven')
    a = (sx * (R.L / 2 - 0.2), 0, -R.tief); b = (sx * (R.L / 2 + R.fall + ueber * R.fall / max(0.1, R.zs(t) + R.tief) + 0.05), 0, R.zs(t) + ueber)
    balken(M, a, b, w, 'balken')
    M.done()
    return b


def steven_bogen(R, vorn=True, hoch=1.6, kringel=0.5, w=0.24, m='balken'):
    """Nordischer Steven: läuft über das Schandeck hinaus in einem Bogen nach oben und oben leicht nach innen."""
    sx = 1 if vorn else -1
    t = sx * 1.0
    x0, z0 = sx * (R.L / 2 + R.fall), R.zs(t)
    pts = [(sx * (R.L / 2 - 0.3), -R.tief)]
    # unterer Teil bis zum Schandeck: der Rumpfkante folgend
    for k in range(1, 6):
        s = k / 5
        pts.append((sx * (R.L / 2 + R.fall * s), -R.tief + (z0 + R.tief) * s))
    # oberer Bogen
    for k in range(1, 9):
        a = k / 8 * math.pi * 0.55
        pts.append((x0 + sx * math.sin(a) * hoch * 0.45, z0 + (1 - math.cos(a)) * 0 + math.sin(a * 0.9) * hoch))
    if kringel:
        xe, ze = pts[-1]
        for k in range(1, 5):
            a = k / 4 * math.pi * 0.9
            pts.append((xe - sx * (1 - math.cos(a)) * kringel * 0.6, ze + math.sin(a) * kringel * 0.5))
    M = Mesh('steven')
    for (xa, za), (xb, zb) in zip(pts, pts[1:]): balken(M, (xa, 0, za), (xb, 0, zb), w, m)
    M.done()
    return pts[-1]


def drachenkopf(x, z, vorn=True):
    """Geschnitzter Drachenkopf auf dem Vordersteven, bemalt (Gold, Rot)."""
    sx = 1 if vorn else -1
    M = Mesh('drache')
    liegend(M, (x, 0, z), (x + sx * 0.45, 0, z + 0.45), 0.16, 'gold')
    liegend(M, (x + sx * 0.45, 0, z + 0.45), (x + sx * 1.05, 0, z + 0.42), 0.2, 'gold')
    liegend(M, (x + sx * 0.6, 0, z + 0.32), (x + sx * 1.0, 0, z + 0.26), 0.08, 'farbe_rot')        # Unterkiefer
    for sy in (-1, 1):
        liegend(M, (x + sx * 0.55, sy * 0.1, z + 0.58), (x + sx * 0.4, sy * 0.18, z + 0.85), 0.05, 'gold')   # Ohren
        box(M, x + sx * 0.85, sy * 0.15, z + 0.5, 0.08, 0.04, 0.06, 'farbe_rot')                         # Augen
    M.done()


def ruder_seite(R, x=None):
    """Seitenruder an Steuerbord achtern (nordisch, Mittelmeer)."""
    x = -R.L * 0.38 if x is None else x
    bw, zg = R.kante(x)
    M = Mesh('ruder')
    liegend(M, (x + 0.2, bw + 0.2, zg + 0.7), (x - 0.35, bw + 0.3, -1.2), 0.09, 'holz')
    a = (x - 0.15, bw + 0.28, -1.0); box(M, x - 0.35, bw + 0.3, -1.4, 0.7, 0.08, 1.4, 'holz')
    balken(M, (x + 0.2, bw + 0.2, zg + 0.6), (x + 0.1, bw - 0.6, zg + 0.65), 0.07, 'holz')   # Pinne
    M.done()


def ruder_heck(R):
    """Heckruder am Achtersteven (Kogge, Birlinn) mit Pinne über das Achterdeck."""
    x = -(R.L / 2 + R.fall * 0.55)
    zt = R.zs(-1.0)
    M = Mesh('heckruder')
    box(M, x - 0.35, 0, -R.tief, 0.75, 0.14, zt + R.tief - 0.4, 'holz')
    balken(M, (x, 0, zt - 0.3), (x + 2.2, 0, zt - 0.1), 0.12, 'holz')
    M.done()


def mast(x, h, r=0.18, neig=0.0, z0=0.0):
    """Mast bei x, Höhe h über der Wasserlinie, um neig Grad nach vorn geneigt. Gibt den Topp zurück."""
    a = math.radians(neig)
    top = (x + math.sin(a) * h, 0, z0 + math.cos(a) * h)
    M = Mesh('mast'); liegend(M, (x, 0, z0 - 0.2), top, r, 'pfahl'); M.done()
    return top


def wimpel(top, L=2.4, h=0.5):
    """Wimpel am Masttopp (Magenta: Farbe des Herrn), weht nach achtern (−x)."""
    M = Mesh('wimpel'); n = 6
    x0, y0, z0 = top
    for k in range(n):
        u0, u1 = k / n, (k + 1) / n
        def p(u, oben):
            hw = h * (1 - u) * 0.5
            return (x0 - L * u, 0.12 * math.sin(u * 7), z0 + 0.25 + (hw if oben else -hw) - u * 0.25)
        M.quad([p(u0, False), p(u1, False), p(u1, True), p(u0, True)], [(u0, 0), (u1, 0), (u1, 1), (u0, 1)], 'fahne')
    M.done(solid=0.01)


def fahne(x, z, w=1.4, h=0.9, stock=1.6):
    """Rechteckige Fahne an einer Stange (Kastell), Magenta."""
    M = Mesh('fahne_stock'); liegend(M, (x, 0, z), (x, 0, z + stock), 0.04, 'holz'); M.done()
    F = Mesh('fahne'); n = 4
    for k in range(n):
        u0, u1 = k / n, (k + 1) / n
        p = lambda u, zz: (x - w * u, 0.1 * math.sin(u * 5), zz - u * 0.12)
        F.quad([p(u0, z + stock - h), p(u1, z + stock - h), p(u1, z + stock), p(u0, z + stock)], [(u0, 0), (u1, 0), (u1, 1), (u0, 1)], 'fahne')
    F.done(solid=0.01)


def rahsegel(x, z_rah, breite, hoehe, bauch=0.6, bahnen=None, kreuz=False, band=None, m='segel', brasse=22):
    """Rahsegel vor dem Mast (Wind von achtern, das Tuch wölbt sich nach vorn), die Rah um brasse Grad angebrasst (so
    sieht man das Tuch auch von der Seite und verdeckt es von vorn nicht das ganze Schiff). bahnen: Materialien
    senkrechter Bahnen im Wechsel; kreuz: großes Kreuz in Magenta; band: (Zeile von, bis, Material) waagerechtes Band."""
    ca, sa = math.cos(math.radians(brasse)), math.sin(math.radians(brasse))
    def rot(q):
        dx, dy = q[0] - x, q[1]
        return (x + dx * ca - dy * sa, dx * sa + dy * ca, q[2])
    R_ = Mesh('rah'); liegend(R_, rot((x + 0.15, -breite / 2 - 0.35, z_rah)), rot((x + 0.15, breite / 2 + 0.35, z_rah)), 0.1, 'balken'); R_.done()
    nu, nv = (len(bahnen) * 2 if bahnen else 8), 7
    S = Mesh('segel')
    def p(u, v):
        bu = math.sin(math.pi * u); bv = 0.35 + 0.65 * math.sin(math.pi * (0.15 + 0.75 * v))
        return rot((x + 0.3 + bauch * bu * bv, -breite / 2 + breite * u * (1 - 0.06 * v) + breite * 0.03 * v, z_rah - 0.12 - hoehe * v))
    for i in range(nu):
        for j in range(nv):
            u0, u1, v0, v1 = i / nu, (i + 1) / nu, j / nv, (j + 1) / nv
            mm = m
            if bahnen: mm = bahnen[(i // 2) % len(bahnen)]
            if band and band[0] <= j < band[1]: mm = band[2]
            if kreuz:
                uc, vc = abs((u0 + u1) / 2 - 0.5), (v0 + v1) / 2
                if uc < 0.08 or 0.28 < vc < 0.42: mm = 'fahne'
            q = [p(u0, v1), p(u1, v1), p(u1, v0), p(u0, v0)]
            S.quad(q, [(u0 * breite, (1 - v1) * hoehe), (u1 * breite, (1 - v1) * hoehe), (u1 * breite, (1 - v0) * hoehe), (u0 * breite, (1 - v0) * hoehe)], mm)
    S.done(solid=0.015)
    # Schoten zu den Bordwänden
    T_ = Mesh('schoten')
    for sy in (-1, 1): liegend(T_, p(0.0 if sy < 0 else 1.0, 1.0), (x - 2.0, sy * breite * 0.32, z_rah - hoehe - 1.6), 0.025, 'tau')
    T_.done()


def lateiner(top, Ly, winkel=28, seite=0.3, bauch=0.5, unten=1.0, achter=0.3, streifen=None, m='segel'):
    """Lateinersegel: lange Rute schräg am Masttopp (vorn tief, achtern hoch), dreieckiges Segel darunter auf einer Seite
    des Masts. top: Masttopp; Ly: Länge der Rute; unten: Höhe des Schothorns; streifen: Materialien waagerechter Bahnen."""
    a = math.radians(winkel)
    mx, _, mz = top
    d = Vector((math.cos(a), 0, -math.sin(a)))
    hals = Vector((mx, seite, mz - 0.4)) + d * (Ly * 0.42)          # vorn unten (Hals)
    piek = Vector((mx, seite, mz - 0.4)) - d * (Ly * 0.58)          # achtern oben (Piek)
    schot = Vector((mx - Ly * achter, seite, unten))                 # Schothorn achtern unten
    R_ = Mesh('rute'); liegend(R_, tuple(hals + d * 0.4), tuple(piek - d * 0.3), 0.08, 'balken'); R_.done()
    S = Mesh('segel'); nu, nv = 10, 6
    def p(u, v):
        oben = hals.lerp(piek, u); unten_ = hals.lerp(schot, u)
        q = oben.lerp(unten_, v)
        q.y += bauch * math.sin(math.pi * u) * math.sin(math.pi * min(1.0, v * 0.9 + 0.1)) * (1 if seite >= 0 else -1)
        return tuple(q)
    for i in range(nu):
        for j in range(nv):
            u0, u1, v0, v1 = i / nu, (i + 1) / nu, j / nv, (j + 1) / nv
            mm = streifen[j % len(streifen)] if streifen else m
            S.quad([p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)], [(u0 * Ly, v0 * 4), (u1 * Ly, v0 * 4), (u1 * Ly, v1 * 4), (u0 * Ly, v1 * 4)], mm)
    S.done(solid=0.015)


def riemen(R, xs, z=None, lang=4.2, aus=0.0, m='holz'):
    """Riemen zu beiden Seiten an den Stellen xs; aus: Abstand des Auslegers von der Bordwand (Galeere)."""
    M = Mesh('riemen')
    for x in xs:
        bw, zg = R.kante(x)
        zz = zg - 0.15 if z is None else z
        for sy in (-1, 1):
            a = (x + 0.25, sy * (bw * 0.6), zz + 0.35)
            b = (x - 0.55, sy * (bw + aus + lang * 0.92), -0.5)
            liegend(M, a, b, 0.045, m)
            box(M, b[0], b[1] - sy * 0.25, -0.6, 0.16, 0.75, 0.3, m)
    M.done()


def schilde(R, xs, mats, r=0.42, tiefer=0.28):
    """Rundschilde außen am Schandeck (nordisch)."""
    for i, x in enumerate(xs):
        bw, zg = R.kante(x)
        for sy in (-1, 1):
            o = zyl(x, sy * (bw + 0.06), zg - tiefer - 0.03, r, 0.06, mats[i % len(mats)], n=14)
            o.location = (x, sy * (bw + 0.06), zg - tiefer)
            o.rotation_euler = (math.radians(90), 0, 0)
            k = zyl(x, sy * (bw + 0.1), zg - tiefer, 0.1, 0.06, 'eisen', n=8)
            k.location = (x, sy * (bw + 0.11), zg - tiefer); k.rotation_euler = (math.radians(90), 0, 0)


def kastell(R, x0, x1, z, zinnen=True, hoch=1.0, m='brett', breit=None):
    """Kastell auf Pfosten über dem Deck: Plattform in Höhe z, Brüstung mit Zinnen oder Geländer."""
    xm, L = (x0 + x1) / 2, x1 - x0
    bw = breit if breit else min(R.breite(x0, R.kante(x0)[1]), R.breite(x1, R.kante(x1)[1])) + 0.15
    M = Mesh('kastell')
    box(M, xm, 0, z - 0.15, L, 2 * bw, 0.15, 'deck')
    for px in (x0 + 0.15, x1 - 0.15):
        for py in (-bw + 0.15, bw - 0.15):
            # Pfosten nur, wo sie auf dem Rumpf stehen (sonst stünden sie im Wasser)
            if abs(px) <= R.L / 2 + R.fall * 0.5 and R.breite(px, R.kante(px)[1]) >= abs(py) - 0.25:
                box(M, px, py, z - 2.2, 0.18, 0.18, 2.1, 'balken')
    if zinnen:
        for (ax, ay), (bx, by) in (((x0, -bw), (x1, -bw)), ((x1, -bw), (x1, bw)), ((x1, bw), (x0, bw)), ((x0, bw), (x0, -bw))):
            H.wall(M, (ax, ay), (bx, by), z, z + hoch * 0.6, m)
            n = max(2, int(math.hypot(bx - ax, by - ay) / 0.55))
            for k in range(n):
                if k % 2: continue
                f = (k + 0.5) / n
                cx, cy = ax + (bx - ax) * f, ay + (by - ay) * f
                box(M, cx, cy, z + hoch * 0.6, 0.3 if abs(bx - ax) > 0.1 else 0.1, 0.1 if abs(bx - ax) > 0.1 else 0.3, hoch * 0.4, m)
    else:
        for (ax, ay), (bx, by) in (((x0, -bw), (x1, -bw)), ((x1, -bw), (x1, bw)), ((x1, bw), (x0, bw)), ((x0, bw), (x0, -bw))):
            balken(M, (ax, ay, z + 0.9), (bx, by, z + 0.9), 0.08, 'holz')
            n = max(2, int(math.hypot(bx - ax, by - ay) / 0.7))
            for k in range(n + 1):
                f = k / n; balken(M, (ax + (bx - ax) * f, ay + (by - ay) * f, z), (ax + (bx - ax) * f, ay + (by - ay) * f, z + 0.9), 0.06, 'holz')
    M.done()


def mann(x, y, z, rock='tuch_blau', h=1.65, helm=False, speer=False):
    """Einfache Figur (Seemann, Krieger): Körper, Kopf, beim Krieger Helm und Speer."""
    zyl(x, y, z, 0.2, h * 0.62, rock, r1=0.15, n=10)
    kuppel(x, y, z + h * 0.62 + 0.13, 0.13, 0.15, 'haut')
    if helm: kuppel(x, y, z + h * 0.62 + 0.2, 0.15, 0.12, 'eisen')
    if speer:
        M = Mesh('speer'); liegend(M, (x + 0.2, y, z), (x + 0.25, y, z + h + 0.9), 0.025, 'holz'); M.done()


def fass(x, y, z, r=0.28, h=0.75):
    zyl(x, y, z, r * 0.88, h / 2, 'holz', r1=r, n=12); zyl(x, y, z + h / 2, r, h / 2, 'holz', r1=r * 0.88, n=12)


def ballen(x, y, z, m='wolle'):
    M = Mesh('ballen'); box(M, x, y, z, 0.75, 0.55, 0.5, m); M.done()


def krug(x, y, z):
    zyl(x, y, z, 0.12, 0.2, 'ton', r1=0.26, n=10); zyl(x, y, z + 0.2, 0.26, 0.4, 'ton', r1=0.12, n=10)


def netz(x0, x1, y, z0, z1):
    M = Mesh('netz')
    M.quad([(x0, y, z0), (x1, y, z0), (x1, y + 0.4, z1), (x0, y + 0.4, z1)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'netz')
    M.done(solid=0.01)


# ---------------------------------------------------------------- Schiffe
def nord_handel(krieg=False):
    """Kogge: flacher Boden, senkrechte Klinkerwände, gerade Steven, Heckruder, Kastell achtern."""
    R = Rumpf(17, 5.8, 3.0, sprung=0.5, voll=2.2, fall=2.2, tief=1.4, flach=True, gaenge=10, m='planken_teer', m2='planken_teer2')
    R.bauen()
    steven_gerade(R, True, 0.6); steven_gerade(R, False, 0.4)
    ruder_heck(R)
    zd = R.Hf - 0.35
    R.deck(zd)
    # Achterkastell
    za = R.zs(-1) + 1.5
    kastell(R, -R.L / 2 - 0.4, -R.L / 2 + 4.0, za, zinnen=krieg, hoch=1.1)
    if krieg:
        kastell(R, R.L / 2 - 3.2, R.L / 2 + 0.9, R.zs(1) + 1.4, zinnen=True, hoch=1.1)
    top = mast(0.6, 16.5, 0.24)
    rahsegel(0.6, 15.2, 10.0, 9.0, bauch=0.9, bahnen=['segel', 'fahne'] if krieg else None)
    wimpel(top, 3.0, 0.6)
    if krieg:
        fahne(-R.L / 2 + 0.2, za, 1.5, 1.0, 2.6)
        for x, y in ((-R.L / 2 + 1.0, -1.2), (-R.L / 2 + 2.4, 1.1), (R.L / 2 - 1.6, 0.6)):
            mann(x, y, za if x < 0 else R.zs(1) + 1.4, 'tuch_rot', helm=True, speer=True)
        for x, y in ((3.0, 1.8), (-3.0, -1.9), (5.0, -1.6)): mann(x, y, zd, 'tuch_blau', helm=True, speer=True)
    else:
        for x, y in ((3.2, 1.2), (4.2, -1.4), (-2.6, 1.6)): fass(x, y, zd)
        for x, y in ((2.0, -1.6), (-3.6, -1.4)): ballen(x, y, zd)
        for x, y, r in ((-R.L / 2 + 1.2, 0.4, 'tuch_blau'), (1.8, 1.9, 'leinen2'), (-5.0, -1.2, 'tuch_rot')):
            mann(x, y, za if x < -5.5 else zd, r)
    return R


def nord_krieg(): return nord_handel(True)


def nord_fischer():
    R = Rumpf(8, 2.7, 0.95, sprung=0.35, voll=2.4, fall=0.7, tief=0.6, gaenge=6, m='planken_teer', m2='planken_teer2')
    R.bauen(); steven_gerade(R, True, 0.3, 0.2); steven_gerade(R, False, 0.2, 0.2)
    R.deck(0.15, m='deck', name='boden'); R.duchten([1.4, -0.6], 0.5)
    ruder_heck(R)
    top = mast(1.3, 6.5, 0.1)
    rahsegel(1.3, 6.0, 3.6, 3.3, bauch=0.45, m='segel_lohe')
    wimpel(top, 1.2, 0.3)
    mann(-1.6, 0.2, 0.15, 'leinen2'); mann(0.2, -0.4, 0.15, 'tuch_blau')
    netz(-3.6, -2.4, 0.3, -0.3, 0.8)
    return R


def atlantik_handel():
    """Nef nordischer Bauart: Klinker, hohe Steven, Seitenruder, offener Laderaum mit Wolle und Wein."""
    R = Rumpf(16, 4.7, 1.45, sprung=0.95, voll=2.1, fall=1.1, tief=1.0, gaenge=8, m='planken', m2='planken2')
    R.bauen()
    steven_bogen(R, True, 1.3, 0.0); steven_bogen(R, False, 1.1, 0.0)
    ruder_seite(R)
    R.deck(0.2, -3.2, 3.2, name='boden')
    R.deck(R.Hf - 0.25, 3.2, None); R.deck(R.Hf - 0.2, None, -3.2)
    top = mast(0.4, 13.0, 0.2)
    rahsegel(0.4, 12.0, 8.4, 7.0, bauch=0.8, bahnen=['segel', 'segel_rot'])
    wimpel(top, 2.4, 0.5)
    for x, y in ((1.8, 0.9), (2.4, -0.8), (-1.6, 0.4)): fass(x, y, 0.2)
    for x, y in ((0.9, -0.9), (-0.6, 1.0), (-2.4, -0.6)): ballen(x, y, 0.2)
    mann(-5.6, 0.8, R.Hf - 0.2, 'tuch_blau'); mann(4.6, -0.3, R.Hf - 0.25, 'leinen2')
    return R


def atlantik_krieg():
    """Galeere des Königs (Kreuzzugsflotte 1190): Riemen, Schildreihe, kleine Kastelle, Kreuz im Segel."""
    R = Rumpf(24, 4.2, 1.2, sprung=1.0, voll=1.8, fall=1.3, tief=0.9, gaenge=8, m='planken_teer', m2='planken_teer2')
    R.bauen()
    steven_bogen(R, True, 1.5, 0.0); steven_bogen(R, False, 1.3, 0.0)
    ruder_seite(R)
    R.deck(R.Hf - 0.35)
    kastell(R, R.L / 2 - 3.0, R.L / 2 + 0.6, R.zs(0.9) + 1.3, zinnen=True, hoch=1.0)
    kastell(R, -R.L / 2 - 0.4, -R.L / 2 + 3.2, R.zs(-0.9) + 1.3, zinnen=True, hoch=1.0)
    xs = [-8.5 + i * 1.1 for i in range(16)]
    riemen(R, xs, lang=4.6)
    schilde(R, [-8.0 + i * 1.1 for i in range(15)], ['fahne', 'schild_weiss'], r=0.4)
    top = mast(1.0, 13.5, 0.2)
    rahsegel(1.0, 12.6, 9.0, 7.2, bauch=0.8, kreuz=True)
    wimpel(top, 2.6, 0.5)
    fahne(-R.L / 2 + 0.6, R.zs(-0.9) + 1.3, 1.4, 0.9, 2.4)
    for x, y in ((R.L / 2 - 1.2, 0.5), (R.L / 2 - 2.2, -0.6)): mann(x, y, R.zs(0.9) + 1.3, 'tuch_rot', helm=True, speer=True)
    for x, y in ((-R.L / 2 + 1.4, 0.4), (-R.L / 2 + 2.4, -0.5)): mann(x, y, R.zs(-0.9) + 1.3, 'tuch_blau', helm=True, speer=True)
    return R


def atlantik_fischer():
    R = Rumpf(6.6, 2.0, 0.75, sprung=0.4, voll=2.2, fall=0.55, tief=0.5, gaenge=5, m='planken', m2='planken2')
    R.bauen(); steven_bogen(R, True, 0.45, 0.0, 0.16); steven_bogen(R, False, 0.35, 0.0, 0.16)
    R.deck(0.15, name='boden'); R.duchten([1.1, -0.5], 0.42)
    ruder_seite(R, -2.4)
    top = mast(1.1, 5.2, 0.09)
    rahsegel(1.1, 4.8, 2.8, 2.6, bauch=0.4, m='segel')
    wimpel(top, 1.0, 0.25)
    mann(-1.5, 0.2, 0.15, 'leinen2'); mann(0.0, -0.3, 0.15, 'tuch_rot')
    netz(-3.0, -2.0, 0.25, -0.3, 0.6)
    return R


def skandinavien_handel():
    """Knorr: hochbordig, offener Laderaum mit Stockfisch und Fässern, gestreiftes Segel, Seitenruder."""
    R = Rumpf(16, 4.8, 1.6, sprung=1.1, voll=2.2, fall=1.2, tief=1.0, gaenge=9, m='planken_teer', m2='planken_teer2')
    R.bauen()
    steven_bogen(R, True, 1.7, 0.35); steven_bogen(R, False, 1.5, 0.3)
    ruder_seite(R)
    R.deck(0.2, -3.6, 3.6, name='boden')
    R.deck(R.Hf - 0.25, 3.6, None); R.deck(R.Hf - 0.2, None, -3.6)
    top = mast(0.3, 13.0, 0.2)
    rahsegel(0.3, 12.0, 9.0, 7.0, bauch=0.85, bahnen=['segel', 'segel_rot'])
    wimpel(top, 2.4, 0.5)
    for x, y in ((2.6, 0.9), (2.2, -0.9), (-2.8, 0.6)): fass(x, y, 0.2)
    for x, y in ((1.0, 0.3), (-0.6, -0.8), (-1.8, 0.9), (0.2, -1.2)): ballen(x, y, 0.2, 'stockfisch')
    mann(-5.4, 0.7, R.Hf - 0.2, 'tuch_rot'); mann(4.8, 0.2, R.Hf - 0.25, 'leinen2')
    return R


def skandinavien_krieg():
    """Langschiff des Leidang: Drachenkopf, Schildreihe, Riemen, gestreiftes Segel in den Farben des Herrn."""
    R = Rumpf(26, 4.4, 1.15, sprung=1.2, voll=1.8, fall=1.6, tief=0.9, gaenge=8, m='planken_teer', m2='planken_teer2')
    R.bauen()
    sx, sz = steven_bogen(R, True, 2.2, 0.0)
    drachenkopf(sx, sz, True)
    steven_bogen(R, False, 2.0, 0.7)
    ruder_seite(R)
    R.deck(0.25, name='boden')
    R.duchten([-10 + i * 1.05 for i in range(20)], 0.55)
    riemen(R, [-9.4 + i * 1.05 for i in range(18)], lang=4.8)
    schilde(R, [-10.0 + i * 0.95 for i in range(22)], ['fahne', 'schild_gelb', 'schild_schwarz'], r=0.42, tiefer=0.22)
    top = mast(0.6, 14.0, 0.22)
    rahsegel(0.6, 13.0, 11.0, 7.8, bauch=0.9, bahnen=['segel', 'fahne'])
    wimpel(top, 2.8, 0.55)
    for x, y in ((-11.0, 0.4), (10.0, -0.3)): mann(x, y, 0.25, 'tuch_rot', helm=True, speer=True)
    return R


def skandinavien_fischer():
    """Færing: kleines Ruderboot mit hohen Steven, zwei Fischer an den Riemen."""
    R = Rumpf(6.0, 1.6, 0.7, sprung=0.5, voll=2.0, fall=0.6, tief=0.45, gaenge=5, m='planken', m2='planken2')
    R.bauen(); steven_bogen(R, True, 0.75, 0.0, 0.15); steven_bogen(R, False, 0.7, 0.0, 0.15)
    R.deck(0.12, name='boden'); R.duchten([0.9, -0.6], 0.38)
    riemen(R, [1.1, -0.4], lang=2.2)
    mann(0.75, 0.0, 0.12, 'tuch_rot', h=1.3); mann(-0.75, 0.0, 0.12, 'leinen2', h=1.3)
    netz(-2.9, -2.0, 0.2, -0.3, 0.55)
    return R


def keltisch_krieg():
    """Birlinn der Inseln: Klinker, hohe gerade Steven, Heckruder, Riemen, Segel mit Band in der Farbe des Herrn."""
    R = Rumpf(18, 3.7, 1.0, sprung=1.0, voll=1.9, fall=1.5, tief=0.8, gaenge=7, m='planken', m2='planken2')
    R.bauen()
    steven_gerade(R, True, 1.6, 0.24); steven_gerade(R, False, 1.3, 0.24)
    ruder_heck(R)
    R.deck(0.2, name='boden'); R.duchten([-6.5 + i * 1.05 for i in range(13)], 0.5)
    riemen(R, [-6.0 + i * 1.05 for i in range(12)], lang=4.0)
    schilde(R, [-5.5 + i * 1.6 for i in range(7)], ['fahne', 'schild_weiss'], r=0.38)
    top = mast(1.0, 11.0, 0.18)
    rahsegel(1.0, 10.2, 7.6, 6.2, bauch=0.75, band=(1, 3, 'fahne'))
    wimpel(top, 2.0, 0.45)
    mann(-8.0, 0.2, 0.6, 'tuch_gruen'); mann(7.5, 0.0, 0.6, 'tuch_rot', helm=True, speer=True)
    return R


def keltisch_fischer():
    """Currach: geteerte Rinds- oder Pferdehaut über einem Weidengerippe, drei Ruderer mit schlanken Riemen."""
    R = Rumpf(6.6, 1.6, 0.7, sprung=0.38, voll=2.4, fall=0.9, tief=0.35, gaenge=4, klinker=False, m='leder_teer', bug_hoeher=0.6)
    R.bauen()
    R.deck(0.1, name='boden', m='holz'); R.duchten([1.3, 0.0, -1.3], 0.4, 'holz')
    riemen(R, [1.5, 0.2, -1.1], lang=2.3, m='holz')
    for x in (1.3, 0.0, -1.3): mann(x - 0.35, 0.0, 0.1, ['leinen2', 'tuch_gruen', 'leinen'][int(x + 1.5) % 3], h=1.25)
    return R


def mittelmeer_handel():
    """Rundschiff (navis) der Genuesen und Venezianer: Kraweel, zwei Masten mit Lateinersegeln, Achterkastell,
    zwei Seitenruder, bemalte Barghölzer."""
    R = Rumpf(20, 6.4, 2.4, sprung=1.2, voll=2.7, fall=1.8, tief=1.4, gaenge=9, klinker=False, m='planken', m2='planken',
              baender={6: 'farbe_rot', 8: 'farbe_ocker'}, bug_hoeher=0.1)
    R.bauen()
    steven_gerade(R, True, 0.8); steven_gerade(R, False, 1.0)
    ruder_seite(R);
    zd = R.Hf - 0.35
    R.deck(zd)
    # Achterkastell als Aufbau mit Bretterwänden und Geländer, vorn ein kleines Kastell
    za = R.zs(-1) + 1.7
    kastell(R, -R.L / 2 - 0.6, -R.L / 2 + 4.8, za, zinnen=False)
    W = Mesh('aufbau'); box(W, -R.L / 2 + 2.2, 0, zd, 4.0, 3.6, za - zd - 0.15, 'brett'); W.done()
    kastell(R, R.L / 2 - 2.6, R.L / 2 + 1.0, R.zs(1) + 1.2, zinnen=False)
    t1 = mast(4.2, 17.5, 0.22, neig=7, z0=zd)
    lateiner(t1, 19.0, winkel=26, seite=0.45, bauch=1.0, unten=R.Hf + 0.8, achter=0.45)
    t2 = mast(-1.6, 14.0, 0.2, neig=4, z0=zd)
    lateiner(t2, 15.0, winkel=26, seite=-0.45, bauch=0.9, unten=R.Hf + 0.9, achter=0.45)
    wimpel(t1, 2.6, 0.5); wimpel(t2, 2.2, 0.45)
    for x, y in ((1.6, 1.6), (2.4, -1.4), (0.4, -1.7)): fass(x, y, zd)
    for x, y in ((-0.2, 1.4), (5.6, 1.0)): ballen(x, y, zd, 'leinen')
    for x, y, r in ((-R.L / 2 + 1.2, 0.5, 'tuch_rot'), (3.2, 0.2, 'leinen2'), (-4.0, -1.8, 'tuch_blau')): mann(x, y, za if x < -7 else zd, r)
    return R


def _galeere(L, m_rumpf, baender, segel, dach, sporn=4.0, n_riemen=22):
    R = Rumpf(L, 4.0, 1.1, sprung=0.5, voll=1.9, fall=1.0, tief=0.9, gaenge=7, klinker=False, m=m_rumpf, m2=m_rumpf,
              baender=baender, bug_hoeher=0.1)
    R.bauen()
    steven_gerade(R, True, 0.4); steven_gerade(R, False, 1.4)
    zd = R.Hf - 0.25
    R.deck(zd)
    # Riemenausleger (apostis): ein Rahmen außen an beiden Seiten, auf ihm die Dollen
    A = Mesh('ausleger')
    xa, xb = -L * 0.36, L * 0.34
    for sy in (-1, 1):
        balken(A, (xa, sy * 2.8, R.Hf + 0.15), (xb, sy * 2.8, R.Hf + 0.15), 0.16, 'balken')
        for x in (xa, (xa + xb) / 2, xb):
            balken(A, (x, 0, R.Hf + 0.1), (x, sy * 2.85, R.Hf + 0.15), 0.14, 'balken')
    # Rammsporn (sperone) über der Wasserlinie
    liegend(A, (L / 2 + 0.5, 0, R.Hf * 0.75), (L / 2 + sporn, 0, R.Hf * 0.55), 0.17, 'balken')
    box(A, L / 2 + sporn - 0.2, 0, R.Hf * 0.45, 0.5, 0.18, 0.25, 'eisen')
    # Mittelgang (corsia)
    box(A, 0, 0, zd + 0.05, L * 0.7, 0.7, 0.18, 'deck')
    A.done()
    xs = [xa + 0.5 + i * (xb - xa - 1.0) / (n_riemen - 1) for i in range(n_riemen)]
    riemen(R, xs, z=R.Hf - 0.05, lang=5.0, aus=0.6)
    ruder_seite(R, -L * 0.42)
    # Plattform achtern mit Sonnendach (Bogen aus Tuch)
    za = R.zs(-1) + 0.6
    kastell(R, -L / 2 + 0.2, -L / 2 + 4.4, za, zinnen=False, breit=1.9)
    D = Mesh('sonnendach'); n = 8
    for k in range(n):
        a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
        p = lambda a, x: (x, -math.cos(a) * 1.9, za + 1.1 + math.sin(a) * 1.0)
        D.quad([p(a0, -L / 2 + 0.5), p(a1, -L / 2 + 0.5), p(a1, -L / 2 + 4.1), p(a0, -L / 2 + 4.1)], [(0, k), (0, k + 1), (3, k + 1), (3, k)], dach)
    D.done(solid=0.02)
    top = mast(L * 0.1, 14.0, 0.2, neig=6, z0=zd)
    lateiner(top, L * 0.85, winkel=24, seite=0.4, bauch=1.0, unten=R.Hf + 0.9, achter=0.5, streifen=segel)
    wimpel(top, 2.6, 0.5)
    for x, y in ((L / 2 - 0.8, 0.3), (L / 2 - 1.6, -0.4)): mann(x, y, zd, 'tuch_rot', helm=True, speer=True)
    mann(-L / 2 + 2.0, 0.0, za, 'tuch_blau')
    return R


def mittelmeer_krieg():
    """Galeere (galea): niedriger, schwarzer Rumpf mit roten und weißen Bändern, Rammsporn, Riemenausleger, Lateiner
    mit Streifen in der Farbe des Herrn, Sonnendach achtern."""
    return _galeere(28, 'planken_schwarz', {5: 'farbe_rot', 6: 'farbe_weiss'}, ['segel', 'fahne'], 'fahne')


def mittelmeer_fischer():
    R = Rumpf(6.2, 2.1, 0.8, sprung=0.5, voll=2.3, fall=0.6, tief=0.5, gaenge=5, klinker=False, m='planken', m2='planken',
              baender={4: 'farbe_rot'})
    R.bauen(); steven_gerade(R, True, 0.5, 0.18); steven_gerade(R, False, 0.35, 0.18)
    R.deck(0.15, name='boden'); R.duchten([1.0, -0.6], 0.45)
    ruder_seite(R, -2.3)
    top = mast(1.3, 5.0, 0.09, neig=8)
    lateiner(top, 5.6, winkel=26, seite=0.2, bauch=0.35, unten=1.1, achter=0.4)
    mann(-1.6, 0.3, 0.15, 'leinen2'); mann(0.2, -0.3, 0.15, 'tuch_blau')
    netz(-3.0, -2.0, 0.3, -0.3, 0.6)
    return R


def andalus_handel():
    """Qarib: Kraweel, langer schräger Vorsteven, ein großes Lateinersegel, weißes Deckshaus achtern, Krüge."""
    R = Rumpf(18, 5.4, 1.9, sprung=1.3, voll=2.4, fall=2.4, tief=1.2, gaenge=8, klinker=False, m='planken_hell', m2='planken_hell',
              baender={6: 'farbe_gruen'}, bug_hoeher=0.5)
    R.bauen()
    steven_gerade(R, True, 1.4, 0.26); steven_gerade(R, False, 0.8, 0.26)
    ruder_seite(R)
    zd = R.Hf - 0.3
    R.deck(zd)
    W = Mesh('deckshaus'); box(W, -R.L / 2 + 2.4, 0, zd, 3.6, 3.0, 2.0, 'putz_weiss'); box(W, -R.L / 2 + 2.4, 0, zd + 2.0, 3.9, 3.3, 0.15, 'deck'); W.done()
    t = mast(2.6, 15.5, 0.22, neig=9, z0=zd)
    lateiner(t, 18.0, winkel=27, seite=0.45, bauch=1.1, unten=R.Hf + 0.9, achter=0.5)
    wimpel(t, 2.6, 0.5)
    for i in range(7): krug(-1.6 + (i % 4) * 0.8, -1.0 + (i // 4) * 1.6, zd)
    for x, y in ((4.2, 1.0), (4.8, -0.8)): ballen(x, y, zd, 'leinen')
    for x, y, r in ((-R.L / 2 + 2.4, 0.0, 'leinen2'), (1.0, 1.6, 'farbe_weiss'), (5.8, 0.1, 'tuch_blau')): mann(x, y, zd + (2.15 if x < -5 else 0), r)
    return R


def andalus_krieg():
    """Shini der Almohaden: dunkelroter Rumpf mit grünem Band, Lateiner mit Streifen, grünes Sonnendach."""
    return _galeere(26, 'planken_rot', {5: 'farbe_gruen', 6: 'farbe_weiss'}, ['segel', 'segel', 'fahne'], 'tuch_gruen', sporn=3.4, n_riemen=20)


def andalus_fischer():
    R = Rumpf(6.0, 2.0, 0.8, sprung=0.6, voll=2.2, fall=0.9, tief=0.5, gaenge=5, klinker=False, m='planken_hell', m2='planken_hell',
              baender={4: 'farbe_gruen'}, bug_hoeher=0.5)
    R.bauen(); steven_gerade(R, True, 0.6, 0.18); steven_gerade(R, False, 0.3, 0.18)
    R.deck(0.15, name='boden'); R.duchten([1.0, -0.6], 0.45)
    ruder_seite(R, -2.2)
    top = mast(1.2, 5.2, 0.09, neig=9)
    lateiner(top, 6.0, winkel=27, seite=0.2, bauch=0.35, unten=1.1, achter=0.4)
    mann(-1.5, 0.2, 0.15, 'farbe_weiss'); mann(0.3, -0.3, 0.15, 'leinen2')
    netz(-2.9, -1.9, 0.3, -0.3, 0.6)
    return R


# Name -> (Bauen, Maßstab im Spiel: kleiner als in Wirklichkeit, damit die Schiffe an die Liegeplätze passen, die vier
# Felder auseinander liegen; eine Kogge ist im Spiel gut 8 m lang)
SCHIFFE = {
    'nord_handel': (nord_handel, 0.48), 'nord_krieg': (nord_krieg, 0.48), 'nord_fischer': (nord_fischer, 0.55),
    'atlantik_handel': (atlantik_handel, 0.5), 'atlantik_krieg': (atlantik_krieg, 0.42), 'atlantik_fischer': (atlantik_fischer, 0.6),
    'skandinavien_handel': (skandinavien_handel, 0.5), 'skandinavien_krieg': (skandinavien_krieg, 0.4),
    'skandinavien_fischer': (skandinavien_fischer, 0.62),
    'keltisch_krieg': (keltisch_krieg, 0.45), 'keltisch_fischer': (keltisch_fischer, 0.62),
    'mittelmeer_handel': (mittelmeer_handel, 0.45), 'mittelmeer_krieg': (mittelmeer_krieg, 0.38), 'mittelmeer_fischer': (mittelmeer_fischer, 0.6),
    'andalus_handel': (andalus_handel, 0.46), 'andalus_krieg': (andalus_krieg, 0.4), 'andalus_fischer': (andalus_fischer, 0.6),
}


def _ausmass():
    """Bildausschnitt aus allen Punkten: (halbe Breite, unten, oben) in Metern der Kamera (az 45°, el 30°)."""
    sx_max, sy_min, sy_max = 0.0, 1e9, -1e9
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        mw = o.matrix_world
        for v in o.data.vertices:
            p = mw @ v.co
            sx = 0.70711 * (p.x + p.y); sy = -0.35355 * p.x + 0.35355 * p.y + 0.86603 * max(0.0, p.z)
            sx_max = max(sx_max, abs(sx)); sy_min = min(sy_min, sy); sy_max = max(sy_max, sy)
    return sx_max, sy_min, sy_max


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'schiffe.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    wahl = list(SCHIFFE) if WAHL == 'alle' else [n for n in SCHIFFE if n in WAHL.split(',')]
    for name in wahl:
        if NUR and name not in NUR: continue
        fn, mass = SCHIFFE[name]
        for d in RICHTUNGEN:
            # --weiter 1: schon gerenderte Bilder überspringen (nach einem Abbruch)
            if opt.get('weiter') and f'{name}_d{d}' in meta and os.path.exists(os.path.join(OUT, f'{name}_d{d}.png')): continue
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            random.seed(7)
            fn()
            bpy.context.view_layer.update()
            M = Matrix.Rotation(math.radians(45 * d - 90), 4, 'Z') @ Matrix.Scale(mass, 4)
            for o in bpy.context.scene.objects:
                if o.parent is None: o.matrix_world = M @ o.matrix_world
            bpy.context.view_layer.update()
            sx, s0, s1 = _ausmass()
            rand = 70 / PXM
            halb = max(sx, (s1 - s0) / 2) + rand
            cell = int(math.ceil(halb * 2 * PXM / 8)) * 8
            zm = ((s0 + s1) / 2) / 0.86603
            sc, cam = B.szene(cell, zm)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
            key = f'{name}_d{d}'
            sc.render.filepath = os.path.join(OUT, key + '.png')
            bpy.ops.render.render(write_still=True)
            meta[key] = {'fuss': [round(fx * cell, 1), round((1 - fy) * cell, 1)], 'zelle': cell, 'gruppe': name, 'mass': mass}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, cell, flush=True)


if __name__ == '__main__':
    main()
