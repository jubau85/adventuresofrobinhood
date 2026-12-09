# Stätten der Welt in Blender, die bisher nur gezeichnet waren: Erzgrube (Stollen und Halde), Klause des Einsiedlers und
# die heiligen Orte (Quelle, Steinkreis, Hügelgrab, Höhle, alte Eibe). Dieselben Materialien, Kamera und Sonne wie die
# Häuser und Burggebäude (tools/haus_baukasten.py, tools/burg_baukasten.py, tools/eigen_baukasten.py), je im Sommer und
# im Winter.
#
# Um 1190: Erz wird im Stollen am Hang gebrochen, das Mundloch mit Türstock aus Eichenholz, davor ein Bohlenweg für
# Trog und Korb, daneben die Halde aus taubem Gestein (beim Eisen rostbraun, beim Salz hell, sonst grau). Der Einsiedler
# lebt in einer runden Hütte aus Feldsteinen mit Strohkegel, mit Kreuz, Bank, Holz und einem Beet. Heilige Quellen sind
# mit Steinen gefasst, mit einem Holzkreuz daneben und einem Weißdorn, an den die Leute Stofffetzen binden. Steinkreise
# und Hügelgräber aus der Vorzeit stehen verwittert im Gras, die Höhle im Fels hat ein Kreuz am Eingang, die Eibe ist
# uralt und hohl.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/staetten_baukasten.py -- <ausgabe-ordner> alle [--nur stollen,klause] [--samples 24]
# Ausgabe: <name>[_winter].png mit drei Bildpunkten je Weltpixel und staetten.json (Fußpunkt = Mitte der Grundfläche im
# Bild, Zelle). Packen: python3 -I tools/staetten_packen.py <ausgabe-ordner>
#
# Lage: wie in tools/eigen_baukasten.py; Spielkoordinaten (gx, gy) in Feldern liegen in Blender bei (gx · 3,3; −gy · 3,3),
# die Kamera schaut von rechts vorn: sichtbar sind die Seiten nach Blender +x (Spiel +x) und −y (Spiel +y).
import bpy, bmesh, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E
from mathutils import Vector, Matrix, noise

B, H = E.B, E.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
T, K, PXM = E.T, E.K, E.PXM
SAMPLES = int(opt.get('samples', 24))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
VARIANTEN = opt.get('varianten', 'sommer,winter').split(',')
Mesh, box, zyl, kuppel = E.Mesh, E.box, E.zyl, E.kuppel
balken, liegend, drehbox, platte = E.balken, E.liegend, E.drehbox, E.platte
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- Materialien
def _zwei(kind, c0, c1, skala=6, bump=0.5, rau=0.95, detail=8):
    """Zwei Farben im Rauschen, mit Relief (Geröll, Laub, Rinde)."""
    m, nt, bsdf, uv = H.node_mat(kind)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = skala; n.inputs['Detail'].default_value = detail
    nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
    nt.links.new(H.ramp(nt, n.outputs['Fac'], [(0.35, c0), (0.65, c1)]), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rau
    if bump: H.bump(nt, bsdf, n.outputs['Fac'], bump, 0.05)
    return m


def _wasser(kind):
    # stilles Wasser im Becken: dunkel, kaum Glanz (sonst spiegelt die Sonne weiß)
    m = E._einfach(kind, (0.06, 0.11, 0.12), rau=0.55, skala=4)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Specular IOR Level'].default_value = 0.08
    return m


E.NEUE.update({
    'abraum_eisen': lambda k: _zwei(k, (0.30, 0.18, 0.11), (0.50, 0.32, 0.20), 14, 0.9),
    'abraum_grau': lambda k: _zwei(k, (0.34, 0.33, 0.31), (0.54, 0.52, 0.48), 14, 0.9),
    'abraum_salz': lambda k: _zwei(k, (0.58, 0.56, 0.52), (0.80, 0.78, 0.74), 14, 0.9),
    'erz_eisen': lambda k: _zwei(k, (0.26, 0.12, 0.07), (0.46, 0.22, 0.12), 22, 1.0),
    'laub': lambda k: _zwei(k, (0.14, 0.24, 0.08), (0.30, 0.42, 0.16), 9, 0.8, detail=10),
    'eibenlaub': lambda k: _zwei(k, (0.05, 0.12, 0.05), (0.13, 0.22, 0.09), 11, 0.9, detail=10),
    'rinde_eibe': lambda k: _zwei(k, (0.24, 0.12, 0.08), (0.42, 0.24, 0.15), 5, 1.0),
    'farn': lambda k: _zwei(k, (0.20, 0.32, 0.10), (0.36, 0.50, 0.18), 16, 0.7),
    'quellwasser': lambda k: _wasser(k),
    'netz': lambda k: E._einfach(k, (0.42, 0.38, 0.30), skala=30),
    'huegelgras': lambda k: _zwei(k, (0.20, 0.30, 0.11), (0.30, 0.40, 0.16), 0.9, 0.25, detail=6),
    'fetzen_rot': lambda k: E._einfach(k, (0.55, 0.14, 0.10), skala=12),
    'fetzen_weiss': lambda k: E._einfach(k, (0.82, 0.80, 0.72), skala=12),
    'fetzen_blau': lambda k: E._einfach(k, (0.22, 0.30, 0.50), skala=12),
})


def Gp(gx, gy, z=0.0): return Vector((gx * T, -gy * T, z))


def felsblock(x, y, rx, ry, h, m='fels_alt', seed=1, rauh=0.15, rot=0.0, unten=-0.3):
    """Kantiger Fels: Ikosaeder, nach Rauschen eingedellt und flach schattiert (gebrochene Flächen statt Ei)."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    ca, sa = math.cos(rot), math.sin(rot)
    for v in bm.verts:
        d = 1.0 + rauh * noise.noise(v.co * 1.6 + off) + rauh * 0.5 * noise.noise(v.co * 3.7 + off)
        px, py, pz = v.co.x * rx * d, v.co.y * ry * d, max(unten, v.co.z) * h * d
        v.co = Vector((x + px * ca - py * sa, y + px * sa + py * ca, pz))
    me = bpy.data.meshes.new('fels'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = False
    me.materials.append(E.mat(m))
    ob = bpy.data.objects.new('fels', me); bpy.context.scene.collection.objects.link(ob)
    return ob


def fels_buckel(teile, m='fels_alt'):
    """Felsbuckel: (x, y, rx, ry, h), kantig gebrochen."""
    return [felsblock(x, y, rx, ry, h, m, seed=i + 1) for i, (x, y, rx, ry, h) in enumerate(teile)]


def hoehe_in(teile, x, y):
    z = 0.0
    for sx, sy, rx, ry, h in teile:
        q = ((x - sx) / rx) ** 2 + ((y - sy) / ry) ** 2
        if q < 1: z = max(z, h * math.sqrt(1 - q))
    return z


def grasbueschel(teile, rng, n, x0, x1, y0, y1):
    for i in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        z = hoehe_in(teile, x, y)
        kuppel(x, y, z - 0.05, rng.uniform(0.22, 0.45), rng.uniform(0.1, 0.22), 'grassode')


def kreuz_holz(x, y, h=1.6, w=0.7, s=0.09):
    M = Mesh('kreuz')
    box(M, x, y, 0, s, s, h, 'holz'); box(M, x, y, h * 0.68, w, s * 0.9, s, 'holz')
    M.done()


def busch(x, y, r=0.9, h=1.3, m='laub', rng=None):
    rng = rng or random.Random(3)
    zyl(x, y, 0, 0.07, h * 0.5, 'scheit', r1=0.05, n=6)
    for k in range(5):
        a = k * 1.3; d = r * 0.35
        kuppel(x + math.cos(a) * d, y + math.sin(a) * d, h * 0.45 + rng.uniform(0, 0.25), r * rng.uniform(0.55, 0.75), h * 0.45, m)


# ---------------------------------------------------------------- Erzgrube
def stollen(art):
    """Stollen im Hang (Grundfläche im Spiel 2,4 × 1,5 Felder): Felsrücken, vorn (−y) das Mundloch mit Türstock,
    Bohlenweg heraus, ein Haufen Erz, Korb und Stempelholz."""
    rng = random.Random(11)
    w, d = 2.4 * T, 1.5 * T
    # Felsrücken hinten, vorn links und rechts je ein Block: dazwischen die Nische mit dem Mundloch
    teile = [(0, d * 0.32, w * 0.48, d * 0.42, 3.4), (-w * 0.3, -d * 0.08, w * 0.2, d * 0.36, 2.6),
             (w * 0.3, -d * 0.05, w * 0.21, d * 0.38, 2.9), (w * 0.08, d * 0.5, w * 0.32, d * 0.3, 3.9)]
    fels_buckel(teile)
    felsblock(0.0, -d * 0.02, 1.6, 0.9, 0.8, seed=17, unten=-1.0).location.z = 2.35
    # Mundloch: ein dunkler Gang in den Fels, eingefasst vom Türstock (zwei Stempel, Kappe, Verzug darüber)
    yf = -d * 0.26
    M = Mesh('mundloch')
    M.quad([(-0.75, yf - 0.02, 0), (0.75, yf - 0.02, 0), (0.75, yf - 0.02, 1.95), (-0.75, yf - 0.02, 1.95)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    box(M, 0, yf + 1.4, 0, 1.6, 2.8, 2.05, 'dunkel')
    for sx in (-1, 1):
        box(M, sx * 0.86, yf - 0.12, 0, 0.24, 0.26, 2.1, 'balken')
        balken(M, (sx * 0.86, yf - 0.4, 0), (sx * 0.86, yf - 0.12, 0.9), 0.12, 'balken')
    box(M, 0, yf - 0.12, 2.1, 2.3, 0.3, 0.26, 'balken')
    for k in range(5): box(M, -0.9 + k * 0.45, yf + 0.2, 2.36, 0.4, 0.9, 0.08, 'holz')
    M.done()
    # Bohlenweg (zwei Bohlen nebeneinander, auf Querhölzern) vom Mundloch nach vorn
    W = Mesh('bohlen')
    for k in range(8): box(W, 0, yf - 0.5 - k * 0.55, 0, 1.3, 0.12, 0.06, 'balken')
    for sx in (-0.32, 0.32): box(W, sx, yf - 2.4, 0.06, 0.36, 3.9, 0.06, 'holz')
    W.done()
    # Haufen Erz neben dem Mundloch, Korb, Stempel zum Verbauen
    o = kuppel(-1.9, yf - 0.9, 0, 0.9, 0.55, 'erz_eisen' if art == 'eisen' else 'abraum_grau' if art != 'salz' else 'abraum_salz'); o.scale = (0.95, 0.75, 0.55)
    E.lok(lambda: E.korb(0, 0, 'erz_eisen' if art == 'eisen' else 'abraum_salz' if art == 'salz' else 'abraum_grau'), 1.5, yf - 1.1)
    S = Mesh('stempel')
    for k in range(5): liegend(S, (1.9, yf - 0.3 - k * 0.22, 0.1 + (k % 2) * 0.18), (3.4, yf - 0.4 - k * 0.22, 0.1 + (k % 2) * 0.18), 0.09, 'pfahl')
    S.done()
    E.platte(0, yf - 1.6, 3.6, 3.0, 0.012, 'fleck')
    grasbueschel(teile, rng, 14, -w * 0.45, w * 0.45, -d * 0.1, d * 0.5)
    return 3.6


def halde(art):
    """Abraumhalde (2,2 × 1,8 Felder): flacher Kegel aus taubem Gestein mit Brocken, eine zweite kleine Schüttung."""
    rng = random.Random(23 + len(art))
    m = {'eisen': 'abraum_eisen', 'salz': 'abraum_salz'}.get(art, 'abraum_grau')
    o = kuppel(-0.4, 0.3, 0, 1, 1, m); o.scale = (2.9, 2.4, 1.6)
    o = kuppel(1.9, -1.2, 0, 1, 1, m); o.scale = (1.3, 1.1, 0.7)
    S = Mesh('brocken')
    for i in range(26):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(1.6, 3.4)
        x, y = -0.4 + math.cos(a) * r * 1.05, 0.3 + math.sin(a) * r * 0.85
        g = rng.uniform(0.15, 0.38)
        drehbox(S, x, y, 0, g, g * 0.8, g * 0.6, rng.uniform(0, 3), 'bruchstein' if i % 3 else m)
    S.done()
    E.platte(-0.2, 0.0, 7.0, 6.0, 0.012, 'fleck_hell' if art == 'salz' else 'fleck')
    if art != 'salz':
        T_ = Mesh('trog'); box(T_, 2.2, 0.9, 0, 1.4, 0.55, 0.35, 'holz'); T_.done()
    return 1.7


# ---------------------------------------------------------------- Einsiedelei
def klause():
    """Klause (1,2 × 1,2 Felder): runde Hütte aus Feldsteinen mit Strohkegel, Tür nach vorn, Kreuz, Bank, Holz, Beet."""
    M = Mesh('klause')
    r = 1.45
    B.zylinder(M, 0, 0, r, 0, 1.75, 'bruchstein', n=24)
    M.done()
    D = Mesh('dach')
    B.kegeldach(D, 0, 0, r + 0.45, 1.6, 2.1, 'stroh', n=24)
    D.done()
    T_ = Mesh('tuer')
    T_.quad([(-0.42, -r - 0.03, 0), (0.42, -r - 0.03, 0), (0.42, -r - 0.03, 1.45), (-0.42, -r - 0.03, 1.45)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'tuer')
    box(T_, 0, -r - 0.06, 1.45, 1.1, 0.16, 0.16, 'balken')
    T_.done()
    kreuz_holz(-1.9, -1.0, 1.7)
    E.lok(lambda: E.bank(1.2), 1.6, -1.3, 20)
    E.lok(lambda: E.scheitstapel(1.3, 3, 0.5), 1.9, 0.4, 90)
    G_ = Mesh('beet')
    for k in range(3): box(G_, -1.9 + k * 0.5, 1.2, 0, 0.36, 1.4, 0.14, 'erde')
    G_.done()
    for k in range(3): kuppel(-1.9 + k * 0.5, 1.2 + (k - 1) * 0.3, 0.12, 0.17, 0.16, 'kohl')
    E.platte(0, -0.9, 4.0, 3.0, 0.012, 'fleck')
    return 3.9


def quelle():
    """Heilige Quelle (2,2 × 2,0 Felder): mit Steinen gefasstes Becken, Abfluss, Holzkreuz, Weißdorn mit Stofffetzen."""
    rng = random.Random(5)
    M = Mesh('fassung')
    B.zylinder(M, 0, 0, 1.25, 0, 0.42, 'bruchstein', n=26)
    B.zylinder(M, 0, 0, 1.0, 0.1, 0.42, 'bruchstein', n=26)
    B.zylinder(M, 0, 0, 1.3, 0.4, 0.5, 'kalkstein', n=26, r1=1.18)
    M.done()
    W = Mesh('wasser')
    B.kegeldach(W, 0, 0, 1.02, 0.3, 0.0, 'quellwasser', n=26)
    W.done()
    # Trittsteine zum Becken
    S = Mesh('steine')
    for k in range(5): drehbox(S, 0.7 + k * 0.42, -1.4 - k * 0.36, 0, 0.42, 0.36, 0.12, k * 0.7, 'bruchstein')
    S.done()
    kreuz_holz(-1.6, -1.2, 1.9, 0.8)
    # Weißdorn mit Fetzen
    busch(1.6, 1.4, 1.1, 2.0, 'laub', rng)
    F = Mesh('fetzen')
    for k, m in enumerate(['fetzen_rot', 'fetzen_weiss', 'fetzen_blau', 'fetzen_weiss', 'fetzen_rot']):
        a = k * 1.25; x, y, z = 1.6 + math.cos(a) * 0.85, 1.4 + math.sin(a) * 0.85, 1.2 + (k % 2) * 0.35
        F.quad([(x - 0.08, y, z), (x + 0.08, y, z), (x + 0.06, y - 0.02, z - 0.42), (x - 0.06, y - 0.02, z - 0.42)], [(0, 0), (1, 0), (1, 1), (0, 1)], m)
    F.done()
    for k in range(10):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(1.5, 3.0)
        kuppel(math.cos(a) * r, math.sin(a) * r, -0.05, rng.uniform(0.2, 0.4), rng.uniform(0.1, 0.2), 'grassode')
    return 2.4


def steine():
    """Steinkreis (2,2 × 2,0 Felder): neun verwitterte Steine im Kreis, mit Flechten, einer umgestürzt."""
    rng = random.Random(9)
    for k in range(10):
        a = k / 10 * 2 * math.pi + 0.2
        x, y = math.cos(a) * 2.9, math.sin(a) * 2.6
        if k == 6:
            felsblock(x, y, 1.1, 0.45, 0.4, seed=k + 3, rot=a); continue
        felsblock(x, y, rng.uniform(0.45, 0.62), rng.uniform(0.3, 0.4), rng.uniform(1.5, 2.4), seed=k + 3, rot=a + math.pi / 2, unten=-0.1)
    felsblock(0, 0, 0.9, 0.6, 0.35, seed=31)
    for k in range(12):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(0.5, 3.4)
        kuppel(math.cos(a) * r, math.sin(a) * r, -0.05, rng.uniform(0.2, 0.45), rng.uniform(0.08, 0.2), 'grassode')
    return 2.4


def grab():
    """Langes Hügelgrab (2,2 × 2,0 Felder): mit Gras bewachsener Rücken, vorn eine Front aus großen Steinen mit dem
    dunklen Eingang zur Kammer."""
    rng = random.Random(13)
    o = kuppel(0.4, 0.5, 0, 1, 1, 'grassode'); o.scale = (3.2, 1.6, 1.5); o.rotation_euler = (0, 0, math.radians(-30))
    # Front vorn (zum Betrachter, −y) leicht schräg
    M = Mesh('eingang')
    M.quad([(-0.5, -1.42, 0), (0.5, -1.42, 0), (0.5, -1.42, 1.2), (-0.5, -1.42, 1.2)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    box(M, 0, -0.8, 0, 1.0, 1.2, 1.2, 'dunkel')
    M.done()
    for k, (x, h) in enumerate(((-1.75, 1.9), (-0.85, 2.3), (0.85, 2.4), (1.8, 1.8))):
        felsblock(x, -1.55, 0.5, 0.28, h, seed=k + 40, unten=-0.1)
    felsblock(0, -1.45, 0.95, 0.34, 0.3, seed=47, unten=-1.0).location.z = 1.25
    for k in range(8):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(2.6, 3.6)
        kuppel(math.cos(a) * r, math.sin(a) * r, -0.05, rng.uniform(0.2, 0.4), rng.uniform(0.08, 0.2), 'grassode')
    return 2.4


def hoehle():
    """Höhle im Fels (2,2 × 2,0 Felder): Felsklippe, vorn das dunkle Höhlenmaul, Farn, ein Kreuz am Eingang."""
    rng = random.Random(17)
    # Klippe hinten, vorn links und rechts je ein Block, darüber ein Deckfels: dazwischen das Höhlenmaul
    teile = [(0, 1.3, 3.4, 1.6, 4.0), (-1.9, -0.3, 1.5, 1.3, 2.8), (1.9, -0.2, 1.4, 1.3, 3.1), (0.6, 2.0, 2.4, 1.2, 4.6),
             (-3.0, 0.6, 1.0, 1.1, 1.8)]
    fels_buckel(teile)
    felsblock(0.0, -0.35, 1.5, 1.0, 0.9, seed=9, unten=-1.0).location.z = 1.55
    M = Mesh('maul')
    box(M, 0, 0.0, 0, 1.6, 2.2, 1.75, 'dunkel')
    M.done()
    kreuz_holz(-1.0, -1.9, 1.6)
    for k in range(9):
        x = rng.uniform(-3.0, 3.0); y = rng.uniform(-1.9, -1.2)
        if abs(x) < 1.0: continue
        o = kuppel(x, y - 0.6, 0, rng.uniform(0.35, 0.55), rng.uniform(0.35, 0.6), 'farn')
    grasbueschel(teile, rng, 10, -3, 3, 0.2, 2.2)
    E.platte(0, -1.6, 3.0, 2.0, 0.012, 'fleck')
    return 4.4


def eibe():
    """Alte Eibe (2,2 × 2,0 Felder): mehrere verwachsene, rotbraune Stämme mit hohlem Kern, darüber eine dichte,
    dunkle Krone; ein Kranz aus Feldsteinen um den Fuß."""
    rng = random.Random(29)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        x, y = math.cos(a) * 0.45, math.sin(a) * 0.45
        o = zyl(x, y, 0, 0.42, 3.4, 'rinde_eibe', r1=0.22, n=10); o.rotation_euler = (math.sin(a) * 0.18, -math.cos(a) * 0.18, 0)
    zyl(0, 0, 0, 0.9, 1.0, 'rinde_eibe', r1=0.6, n=14)
    M = Mesh('hohl'); M.quad([(-0.28, -0.92, 0.05), (0.28, -0.92, 0.05), (0.18, -0.85, 1.0), (-0.18, -0.85, 1.0)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel'); M.done()
    for k in range(13):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(0.6, 2.2)
        kuppel(math.cos(a) * r, math.sin(a) * r * 0.9, rng.uniform(2.6, 4.4), rng.uniform(1.2, 1.9), rng.uniform(0.9, 1.5), 'eibenlaub')
    kuppel(0, 0, 4.6, 1.8, 1.4, 'eibenlaub')
    S = Mesh('kranz')
    for k in range(22):
        a = k / 22 * 2 * math.pi
        drehbox(S, math.cos(a) * 2.6, math.sin(a) * 2.3, 0, 0.42, 0.32, 0.28, a, 'bruchstein')
    S.done()
    E.platte(0, 0, 5.0, 4.6, 0.012, 'fleck')
    return 6.2


# ---------------------------------------------------------------- Wahrzeichen: Werkzeug
kr = B.kasten_rot


def zinnen_rechteck(M, cx, cy, a, b, z, m='quader', dicke=0.45, breit=0.7, luecke=0.5):
    """Brüstung mit Zinnen rings um ein Rechteck (Halbseiten a, b) ab Höhe z."""
    for (x0, y0), (x1, y1) in (((-a, -b), (a, -b)), ((a, -b), (a, b)), ((a, b), (-a, b)), ((-a, b), (-a, -b))):
        L_ = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / L_, (y1 - y0) / L_; nx, ny = dy, -dx
        ang = math.atan2(dy, dx)
        mx, my = cx + (x0 + x1) / 2 - nx * dicke / 2 - dx * dicke / 2, cy + (y0 + y1) / 2 - ny * dicke / 2 - dy * dicke / 2
        kr(M, mx, my, z, L_ - dicke, dicke, 0.5, ang, m)
        n = max(2, int(round(L_ / (breit + luecke)))); pitch = (L_ - dicke) / n
        for i in range(n):
            u = pitch * (i + 0.5)
            kr(M, cx + x0 + dx * u - nx * dicke / 2, cy + y0 + dy * u - ny * dicke / 2, z + 0.5, pitch - luecke, dicke, 0.7, ang, m)


def seiten(cx, cy, a, b):
    """Die zwei sichtbaren Seiten eines Rechtecks als (p, d, n, Länge): vorn (−y) und rechts (+x)."""
    return [((cx - a, cy - b), (1, 0), (0, -1), 2 * a), ((cx + a, cy - b), (0, 1), (1, 0), 2 * b)]


def fensterreihe(M, cx, cy, a, b, z, n=3, w=0.45, h=1.0, m='dunkel'):
    for p, d, nn, L_ in seiten(cx, cy, a, b):
        for i in range(n):
            B.bogen(M, p, d, nn, L_ * (i + 0.5) / n, w, z, h, m)


def lisenen(M, cx, cy, a, b, z1, n=3, m='quader'):
    """Flache Wandvorlagen (Lisenen) an den sichtbaren Seiten."""
    for p, d, nn, L_ in seiten(cx, cy, a, b):
        for i in range(1, n):
            u = L_ * i / n
            x, y = p[0] + d[0] * u + nn[0] * 0.12, p[1] + d[1] * u + nn[1] * 0.12
            box(M, x, y, 0, 0.45 if d[0] else 0.25, 0.25 if d[0] else 0.45, z1, m)


def geruest(x0, x1, y, z1, tief=1.0, achse='x'):
    """Baugerüst aus Stangen mit Riegeln, Laufbohlen in Stockwerkshöhe und einer Leiter (längs x bei y, oder längs y bei x=y)."""
    M = Mesh('geruest'); n = max(2, int((x1 - x0) / 2.0))
    P_ = (lambda u, v, z: (u, v, z)) if achse == 'x' else (lambda u, v, z: (v, u, z))
    for i in range(n + 1):
        u = x0 + (x1 - x0) * i / n
        for v in (y, y - tief if achse == 'x' else y + tief):
            a_ = P_(u, v, 0); b_ = P_(u, v, z1 + 0.8)
            balken(M, a_, b_, 0.09, 'pfahl')
    z = 2.0
    while z < z1 + 0.3:
        for v in (y, y - tief if achse == 'x' else y + tief):
            balken(M, P_(x0, v, z), P_(x1, v, z), 0.07, 'pfahl')
        vm = y - tief / 2 if achse == 'x' else y + tief / 2
        a_, b_ = P_(x0, vm, z + 0.05), P_(x1, vm, z + 0.05)
        box(M, (a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2, z + 0.02, abs(b_[0] - a_[0]) + 0.3 if achse == 'x' else tief, tief if achse == 'x' else abs(b_[1] - a_[1]) + 0.3, 0.05, 'holz')
        z += 2.0
    M.done()


def treppe_holz(x, y, z1, lang=2.6, breit=1.0):
    """Holztreppe zum Eingang im ersten Stock, von vorn (−y) hinauf."""
    M = Mesh('treppe')
    n = max(4, int(z1 / 0.3))
    for i in range(n):
        t = (i + 1) / n
        box(M, x, y - lang * (1 - t), z1 * t - 0.06, breit, lang / n + 0.05, 0.06, 'holz')
    for sx in (-1, 1): balken(M, (x + sx * breit / 2, y - lang, 0), (x + sx * breit / 2, y, z1), 0.1, 'balken')
    for k in range(3): box(M, x + (k - 1) * 0.0, y - lang * (k + 0.5) / 3, 0, 0.14, 0.14, z1 * (k + 0.5) / 3, 'balken')
    M.done()


def turm_rund(M, cx, cy, r, z1, m='kalkstein', zinnen=True, dach=None, fenster=3):
    B.zylinder(M, cx, cy, r, 0, z1, m, n=28)
    M.quad([(cx - r, cy - r, z1 - 0.3), (cx + r, cy - r, z1 - 0.3), (cx + r, cy + r, z1 - 0.3), (cx - r, cy + r, z1 - 0.3)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'steinplatten')
    if zinnen: B.zinnenkranz_rund(M, cx, cy, r, z1, m=m, n=max(8, int(r * 4)))
    if dach: B.kegeldach(M, cx, cy, r * 0.92, z1 + (1.2 if zinnen else 0), dach[1], dach[0], n=28)
    for i in range(fenster):
        z = z1 * (i + 1) / (fenster + 1)
        for a in (-0.9, -0.2):
            # schmale Fenster auf der sichtbaren Seite (−y, +x)
            ang = a; ux, uy = math.cos(ang), math.sin(ang)
            px, py = cx + ux * (r + 0.03), cy + uy * (r + 0.03)
            M.quad([(px - uy * 0.09, py + ux * 0.09, z), (px + uy * 0.09, py - ux * 0.09, z), (px + uy * 0.09, py - ux * 0.09, z + 0.8), (px - uy * 0.09, py + ux * 0.09, z + 0.8)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')


def quaderhaufen(x, y, n=6, m='quader'):
    M = Mesh('quader')
    for i in range(n): box(M, x + (i % 3) * 0.66 - 0.66, y + (i // 3 % 2) * 0.48, (i // 6) * 0.42, 0.62, 0.44, 0.4, m)
    M.done()


def treten_kran(x, y, rot=0):
    """Tretradkran der Bauleute: Rad, Mast, Ausleger, Seil mit Stein."""
    def bau():
        M = Mesh('tretkran')
        for sy in (-0.5, 0.5): B.zylinder(M, 0, 0, 1.3, 0, 0, 'holz', n=20)
        for k in range(10):
            a = 2 * math.pi * k / 10
            balken(M, (0, -0.45, 1.4), (math.cos(a) * 1.3, -0.45, 1.4 + math.sin(a) * 1.3), 0.06, 'holz')
            balken(M, (0, 0.45, 1.4), (math.cos(a) * 1.3, 0.45, 1.4 + math.sin(a) * 1.3), 0.06, 'holz')
            a1 = 2 * math.pi * (k + 1) / 10
            for sy in (-0.45, 0.45): balken(M, (math.cos(a) * 1.3, sy, 1.4 + math.sin(a) * 1.3), (math.cos(a1) * 1.3, sy, 1.4 + math.sin(a1) * 1.3), 0.08, 'holz')
        box(M, 0, 0, 0, 0.3, 0.3, 4.6, 'balken')
        balken(M, (0, 0, 4.2), (2.6, 0, 5.0), 0.14, 'balken'); balken(M, (0, 0, 2.6), (2.0, 0, 4.7), 0.1, 'balken')
        balken(M, (2.5, 0, 4.9), (2.5, 0, 1.4), 0.02, 'leinen2')
        box(M, 2.5, 0, 0.9, 0.6, 0.45, 0.45, 'quader')
        for sx in (-1, 1): balken(M, (sx * 1.2, 0, 0), (0, 0, 2.2), 0.12, 'balken')
        M.done()
    E.lok(bau, x, y, rot)


def kirche_klein(x, y, L, D, H, m='bruchstein', dach='steinplatten', pitch=50, rot=0):
    """Kleine Kirche oder Kapelle (lokal längs x): Mauern, steiles Dach, Tür im Westgiebel (−x), Fenster."""
    def bau():
        M = Mesh('kirche')
        box(M, 0, 0, 0, L, D, H, m)
        t = math.tan(math.radians(pitch)); hr = D / 2 * t
        for sx in (-1, 1):
            f = M.bm.faces.new([M.bm.verts.new((sx * L / 2, -D / 2, H)), M.bm.verts.new((sx * L / 2, D / 2, H)), M.bm.verts.new((sx * L / 2, 0, H + hr))])
            if m not in M.mats: M.mats.append(m)
            f.material_index = M.mats.index(m)
        for sy in (-1, 1):
            M.quad([(-L / 2 - 0.25, sy * (D / 2 + 0.2), H - 0.2 * t), (L / 2 + 0.25, sy * (D / 2 + 0.2), H - 0.2 * t), (L / 2 + 0.25, 0, H + hr + 0.05), (-L / 2 - 0.25, 0, H + hr + 0.05)],
                   [(0, 0), (L, 0), (L, D), (0, D)], dach)
        for i in range(max(1, int(L / 2.2))):
            B.bogen(M, (-L / 2, -D / 2), (1, 0), (0, -1), L * (i + 0.5) / max(1, int(L / 2.2)), 0.35, H * 0.45, H * 0.4, 'dunkel')
        B.bogen(M, (-L / 2, D / 2), (0, -1), (-1, 0), D / 2, 0.8, 0, 1.9, 'tuer')
        M.done()
    E.lok(bau, x, y, rot)


def hochkreuz(x, y, h=2.6):
    """Irisches Hochkreuz mit Ring."""
    M = Mesh('hochkreuz')
    box(M, x, y, 0, 0.9, 0.6, 0.5, 'kalkstein'); box(M, x, y, 0.5, 0.36, 0.2, h - 0.5, 'kalkstein')
    box(M, x, y, h * 0.68, 1.3, 0.2, 0.3, 'kalkstein')
    for k in range(12):
        a0, a1 = 2 * math.pi * k / 12, 2 * math.pi * (k + 1) / 12
        zc = h * 0.73
        M.quad([(x + math.cos(a0) * 0.45, y - 0.1, zc + math.sin(a0) * 0.45), (x + math.cos(a1) * 0.45, y - 0.1, zc + math.sin(a1) * 0.45),
                (x + math.cos(a1) * 0.33, y - 0.1, zc + math.sin(a1) * 0.33), (x + math.cos(a0) * 0.33, y - 0.1, zc + math.sin(a0) * 0.33)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'kalkstein')
    M.done()


# ---------------------------------------------------------------- Wahrzeichen
def white_tower():
    """Tower von London (Wahrzeichen 'tower', 3,7 × 3,4 Felder): großer Bergfried aus geweißtem Stein mit vier
    Ecktürmen (einer rund, über der Kapelle), Lisenen, kleinen Rundbogenfenstern, Zinnen, Holztreppe zum Eingang im
    ersten Stock; davor ein Stück Ringmauer."""
    M = Mesh('tower')
    a, b, Hh = 4.2, 3.6, 9.0
    box(M, 0, 0, 0, 2 * a, 2 * b, Hh, 'kalk')
    lisenen(M, 0, 0, a, b, Hh, 4, 'kalk')
    fensterreihe(M, 0, 0, a, b, 3.4, 4, 0.5, 1.2); fensterreihe(M, 0, 0, a, b, 6.2, 4, 0.55, 1.3)
    zinnen_rechteck(M, 0, 0, a, b, Hh, 'kalk')
    for sx, sy in ((-1, 1), (1, 1), (-1, -1)):
        box(M, sx * (a - 0.7), sy * (b - 0.7), 0, 1.6, 1.6, Hh + 2.2, 'kalk')
        zinnen_rechteck(M, sx * (a - 0.7), sy * (b - 0.7), 0.8, 0.8, Hh + 2.2, 'kalk', 0.3, 0.45, 0.35)
    turm_rund(M, a - 0.4, -b + 0.4, 1.35, Hh + 2.4, 'kalk', fenster=2)
    B.bogen(M, (-a, -b), (1, 0), (0, -1), 2.2, 0.9, 3.0, 2.0, 'tuer')
    M.done()
    treppe_holz(-a + 2.2, -b - 0.1, 3.0, 3.0, 1.1)
    R = Mesh('ringmauer')
    box(R, -5.4, 2.0, 0, 0.9, 9.5, 3.2, 'kalk'); zinnen_rechteck(R, -5.4, 2.0, 0.45, 4.75, 3.2, 'kalk', 0.3, 0.5, 0.4)
    R.done()
    B.fahne(a - 0.4, -b + 0.4, Hh + 2.4, 2.0, 1.0)
    E.platte(0, -1.0, 12.0, 11.0, 0.012, 'fleck')
    return Hh + 3.5


def felsenburg():
    """Burg auf dem Felsen (Edinburgh): Basaltklippe, darauf ein Turm aus grauem Bruchstein, die kleine Kapelle der
    heiligen Margareta (um 1130) und eine kurze Ringmauer, ein Weg hinauf."""
    rng = random.Random(41)
    teile = [(0, 0.5, 5.4, 4.6, 4.2), (-3.2, -0.8, 2.6, 2.4, 3.0), (3.0, -1.2, 2.6, 2.4, 3.3), (0.8, 2.8, 3.6, 2.6, 4.6)]
    for i, t in enumerate(teile): felsblock(*t, m='fels_alt', seed=60 + i, rauh=0.12)
    top = 4.0
    M = Mesh('burg')
    box(M, 1.2, 1.4, top - 0.6, 4.2, 4.2, 6.2, 'bruchstein')
    zinnen_rechteck(M, 1.2, 1.4, 2.1, 2.1, top + 5.6, 'bruchstein', 0.35)
    fensterreihe(M, 1.2, 1.4, 2.1, 2.1, top + 2.4, 2, 0.4, 0.9)
    for (x0, y0, x1, y1) in ((-3.5, -1.2, 0.0, -2.3), (0.0, -2.3, 3.6, -1.6), (-3.5, -1.2, -4.2, 1.8)):
        L_ = math.hypot(x1 - x0, y1 - y0); ang = math.atan2(y1 - y0, x1 - x0)
        kr(M, (x0 + x1) / 2, (y0 + y1) / 2, top - 0.9, L_, 0.6, 2.4, ang, 'bruchstein')
    M.done()
    kirche_klein(-1.8, 1.6, 3.6, 2.2, 2.4, 'bruchstein', 'steinplatten', rot=0)
    for o in list(bpy.context.scene.objects)[-1:]: o.location.z += top - 0.4
    W = Mesh('weg')
    for k in range(9): box(W, -4.8 + k * 0.5, -3.6 + k * 0.35, 0, 0.9, 0.7, 0.25 + k * 0.42, 'bruchstein')
    W.done()
    B.fahne(1.2 + 1.6, 1.4 - 1.6, top + 6.4, 2.0, 1.0)
    grasbueschel(teile, rng, 12, -5, 5, -2, 4)
    return top + 7.0


def hafenturm():
    """Hafenturm (La Rochelle): runder Turm aus hellem Kalkstein mit Zinnen und Kegeldach, an der Kaimauer ein
    Pfahl mit Kette, Fässer am Kai."""
    M = Mesh('hafenturm')
    turm_rund(M, 0, 0.6, 2.7, 10.5, 'kalkstein', dach=('flachziegel', 2.6), fenster=3)
    B.bogen(M, (-1.0, -2.05), (1, 0), (0, -1), 1.0, 1.0, 0, 2.1, 'tuer')
    box(M, 0, -2.8, 0, 9.0, 1.6, 0.9, 'quader')
    M.done()
    K = Mesh('kette')
    box(K, 3.2, -3.2, 0, 0.35, 0.35, 1.6, 'balken')
    for k in range(10): balken(K, (3.2 - k * 0.22, -3.2, 1.4 - math.sin(k / 9 * math.pi) * 0.4), (3.2 - (k + 1) * 0.22, -3.2, 1.4 - math.sin((k + 1) / 9 * math.pi) * 0.4), 0.05, 'eisen')
    K.done()
    E.lok(lambda: E.faesser(3), -3.0, -2.9)
    B.fahne(0, 0.6, 10.5 + 1.2 + 2.4, 1.6, 0.9)
    return 15.0


def brueckturm():
    """Brückturm (Regensburg, Steinerne Brücke 1135–1146): Torturm mit Durchfahrt, Pyramidendach, davor der Anfang der
    Brückenbahn auf einem Bogen."""
    M = Mesh('brueckturm')
    a, b, Hh = 2.6, 2.2, 11.0
    box(M, 0, 0, 0, 2 * a, 2 * b, Hh, 'quader')
    B.bogen(M, (-a, -b), (1, 0), (0, -1), a, 2.6, 0, 4.0, 'dunkel', rand='kalkstein')
    B.bogen(M, (a, -b), (0, 1), (1, 0), b, 1.0, 5.0, 1.4, 'dunkel')
    fensterreihe(M, 0, 0, a, b, 7.2, 2, 0.5, 1.2)
    B.dach_pyramide(M, 0, 0, Hh, a, b, 4.2, 'flachziegel', 0.3)
    # Brückenbahn nach vorn (−y): Brüstung und Bogen auf einem Pfeiler
    box(M, 0, -b - 3.0, 2.2, 2 * a - 0.6, 6.0, 0.6, 'quader')
    for sx in (-1, 1): box(M, sx * (a - 0.5), -b - 3.0, 2.8, 0.35, 6.0, 0.9, 'quader')
    box(M, 0, -b - 4.6, 0, 2 * a - 1.4, 1.6, 2.2, 'quader')
    M.done()
    B.fahne(a - 0.3, -b + 0.3, Hh + 0.4, 2.0, 1.0)
    return 15.5


def louvre_bau():
    """Der neue Louvre (Paris, 1190 begonnen): runder Donjon im Bau, halb hoch, mit Gerüst, Tretradkran, Quadern und
    dem Ansatz der Ringmauer."""
    M = Mesh('louvre')
    r, Hh = 3.1, 7.2
    B.zylinder(M, 0, 0, r, 0, Hh, 'kalkstein', n=32)
    B.zylinder(M, 0, 0, r - 1.0, Hh - 0.6, Hh, 'kalkstein', n=32)
    M.quad([(-r + 1, -r + 1, Hh - 0.6), (r - 1, -r + 1, Hh - 0.6), (r - 1, r - 1, Hh - 0.6), (-r + 1, r - 1, Hh - 0.6)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    # oben unfertig: unregelmäßige Lagen
    rng = random.Random(7)
    for k in range(18):
        a0 = 2 * math.pi * k / 18
        if rng.random() < 0.45: continue
        kr(M, math.cos(a0) * (r - 0.5), math.sin(a0) * (r - 0.5), Hh, 0.9, 1.0, 0.45, a0, 'kalkstein')
    for (x0, y0, x1, y1) in ((-4.2, -4.0, 1.0, -4.0), (-4.2, -4.0, -4.2, 2.0)):
        L_ = math.hypot(x1 - x0, y1 - y0); ang = math.atan2(y1 - y0, x1 - x0)
        kr(M, (x0 + x1) / 2, (y0 + y1) / 2, 0, L_, 1.0, 1.4, ang, 'kalkstein')
    M.done()
    geruest(-r - 0.2, r + 0.2, -r - 0.3, Hh, 1.0, 'x')
    geruest(-r - 0.2, r + 0.2, r + 0.3, Hh, 1.0, 'y')
    treten_kran(3.4, -3.6, 30)
    quaderhaufen(-2.6, -5.0, 8)
    E.platte(0, -2.0, 10.0, 9.0, 0.012, 'staub')
    return Hh + 3


def reginald():
    """Reginalds Turm (Waterford): runder Wehrturm aus Bruchstein mit Zinnen, Kegeldach und Tür, an der Stadtmauer."""
    M = Mesh('reginald')
    turm_rund(M, 0, 0.4, 2.9, 9.6, 'bruchstein', dach=('schiefer', 2.8), fenster=3)
    B.bogen(M, (-0.9, -2.55), (1, 0), (0, -1), 0.9, 1.0, 0, 2.0, 'tuer')
    for (x0, y0, x1, y1) in ((2.6, 1.6, 6.5, 2.8), (-2.6, 1.6, -6.5, 2.4)):
        L_ = math.hypot(x1 - x0, y1 - y0); ang = math.atan2(y1 - y0, x1 - x0)
        kr(M, (x0 + x1) / 2, (y0 + y1) / 2, 0, L_, 1.1, 5.0, ang, 'bruchstein')
    M.done()
    B.fahne(0, 0.4, 9.6 + 1.2 + 2.6, 1.6, 0.9)
    return 14.0


def rundturm_ir(cashel=False):
    """Irischer Rundturm (Armagh, Clonmacnoise): schlank, Kegelhaube aus Stein, Tür hoch über dem Boden mit Leiter;
    daneben eine kleine Steinkirche mit steilem Steindach und ein Hochkreuz. Cashel: auf dem Fels, mit Cormacs Kapelle."""
    z0 = 0.0
    if cashel:
        for i, t in enumerate([(0, 0, 4.2, 2.8, 1.6), (-2.5, 0.3, 2.4, 2.2, 1.3), (2.6, -0.2, 2.2, 2.0, 1.5)]):
            felsblock(*t, m='fels_alt', seed=80 + i, rauh=0.1, unten=-0.6)
        z0 = 1.35
    M = Mesh('rundturm')
    tx, ty, r, Hh = 2.3, -0.8, 1.15, 13.0
    B.zylinder(M, tx, ty, r, z0, z0 + Hh, 'kalkstein', n=24, r1=r * 0.88)
    B.kegeldach(M, tx, ty, r * 0.92, z0 + Hh, 2.6, 'kalkstein', n=24)
    for a, z in ((-1.2, 3.2), (-0.4, 7.0), (-1.5, 11.6), (-0.3, 11.6)):
        ux, uy = math.cos(a), math.sin(a); rr = r * (1 - 0.12 * (z / Hh)) + 0.03
        px, py = tx + ux * rr, ty + uy * rr; hz = 1.3 if z < 4 else 0.7
        M.quad([(px - uy * 0.18, py + ux * 0.18, z0 + z), (px + uy * 0.18, py - ux * 0.18, z0 + z), (px + uy * 0.18, py - ux * 0.18, z0 + z + hz), (px - uy * 0.18, py + ux * 0.18, z0 + z + hz)],
               [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    M.done()
    a = -1.2; px, py = tx + math.cos(a) * 1.6, ty + math.sin(a) * 1.6
    E.leiter((px, py - 0.9, z0), (tx + math.cos(a) * 1.15, ty + math.sin(a) * 1.15, z0 + 3.2))
    if cashel:
        # Cormacs Kapelle (1134): romanisch, steiles Steindach, zwei Türme an den Seiten
        def kap():
            K = Mesh('cormac')
            box(K, 0, 0, 0, 5.2, 2.8, 3.4, 'quader')
            for sy in (-1, 1):
                K.quad([(-2.85, sy * 1.6, 3.2), (2.85, sy * 1.6, 3.2), (2.85, 0, 5.8), (-2.85, 0, 5.8)], [(0, 0), (5.7, 0), (5.7, 2), (0, 2)], 'steinplatten')
            for sx in (-1, 1):
                f = K.bm.faces.new([K.bm.verts.new((sx * 2.6, -1.4, 3.4)), K.bm.verts.new((sx * 2.6, 1.4, 3.4)), K.bm.verts.new((sx * 2.6, 0, 5.75))])
                if 'quader' not in K.mats: K.mats.append('quader')
                f.material_index = K.mats.index('quader')
            box(K, 1.2, -1.75, 0, 1.0, 1.0, 5.6, 'quader'); B.dach_pyramide(K, 1.2, -1.75, 5.6, 0.5, 0.5, 1.2, 'steinplatten', 0.05)
            box(K, -1.6, 1.75, 0, 1.0, 1.0, 6.0, 'quader'); B.dach_pyramide(K, -1.6, 1.75, 6.0, 0.5, 0.5, 1.2, 'steinplatten', 0.05)
            for i in range(3): B.bogen(K, (-2.6, -1.4), (1, 0), (0, -1), 1.0 + i * 1.5, 0.35, 1.5, 1.2, 'dunkel')
            K.done()
        E.lok(kap, -1.4, 0.6)
        for o in [o for o in bpy.context.scene.objects if o.name.startswith('cormac')]: o.location.z += z0
    else:
        kirche_klein(-1.6, 0.7, 4.0, 2.6, 2.4, 'kalkstein', 'steinplatten', 55)
        hochkreuz(-0.2, -2.0, 2.6)
    E.platte(0, -0.6, 8.0, 5.4, 0.012, 'fleck')
    return z0 + Hh + 2.6


def messehalle():
    """Messehalle der Champagne (Troyes, Provins; Tuchhalle 3,4 × 1,8 Felder): zweigeschossige Steinhalle, unten offene
    Arkaden, oben kleine Fenster, steiles Ziegeldach."""
    M = Mesh('halle')
    a, b, Hh = 5.4, 2.6, 6.2
    box(M, 0, 0, 0, 2 * a, 2 * b, Hh, 'kalkstein')
    n = 6
    for i in range(n):
        B.bogen(M, (-a, -b), (1, 0), (0, -1), 2 * a * (i + 0.5) / n, 1.3, 0, 2.6, 'dunkel', rand='quader')
        B.bogen(M, (-a, -b), (1, 0), (0, -1), 2 * a * (i + 0.5) / n, 0.45, 3.8, 1.2, 'dunkel')
    for i in range(2):
        B.bogen(M, (a, -b), (0, 1), (1, 0), 2 * b * (i + 0.5) / 2, 1.3, 0, 2.6, 'dunkel', rand='quader')
    box(M, 0, -b - 0.05, 3.1, 2 * a + 0.1, 0.15, 0.2, 'quader')
    t = math.tan(math.radians(52)); hr = (b + 0.35) * t
    for sy in (-1, 1):
        M.quad([(-a - 0.35, sy * (b + 0.35), Hh - 0.25), (a + 0.35, sy * (b + 0.35), Hh - 0.25), (a + 0.35, 0, Hh + hr - 0.25), (-a - 0.35, 0, Hh + hr - 0.25)], [(0, 0), (2 * a, 0), (2 * a, b), (0, b)], 'flachziegel')
    for sx in (-1, 1):
        f = M.bm.faces.new([M.bm.verts.new((sx * a, -b, Hh)), M.bm.verts.new((sx * a, b, Hh)), M.bm.verts.new((sx * a, 0, Hh + b * t))])
        f.material_index = M.mats.index('kalkstein')
    M.done()
    E.lok(lambda: E.faesser(2), -a - 1.0, -b - 0.6); E.lok(lambda: E.kisten(), a + 0.8, -b - 0.8)
    E.platte(0, -b - 0.8, 2 * a + 2, 2.4, 0.012, 'fleck')
    return Hh + hr


def stonehenge():
    """Stonehenge (3 × 3 Felder): Ring aus Sarsensteinen mit Decksteinen (einige gefallen, Lücken), innen das Hufeisen
    der fünf Trilithen, kleine Blausteine, draußen der Fersenstein."""
    rng = random.Random(3)
    def stein(x, y, sx, sy, h, ang, tilt=0.0, z=0.0):
        S = Mesh('sarsen'); kr(S, x, y, z, sx, sy, h, ang, 'fels_alt'); o = S.done()
        bv = o.modifiers.new('rund', 'BEVEL'); bv.width = 0.12; bv.segments = 2
        if tilt: o.rotation_euler = (tilt, tilt * 0.5, 0)
        return o
    R, n = 4.6, 30
    stehen = [k for k in range(n) if k not in (3, 4, 12, 19, 20, 21, 26)]
    for k in stehen:
        a = 2 * math.pi * k / n
        stein(math.cos(a) * R, math.sin(a) * R, 0.5, 0.62, 2.6, a)
    for k in range(n):
        if k in stehen and (k + 1) % n in stehen and k % 2 == 0:
            a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; am = (a0 + a1) / 2
            stein(math.cos(am) * R, math.sin(am) * R, 0.45, 2 * R * math.sin(math.pi / n) + 0.55, 0.42, am, z=2.6)
    for k in (4, 20):
        a = 2 * math.pi * k / n
        stein(math.cos(a) * (R + 1.0), math.sin(a) * (R + 1.0), 2.6, 0.9, 0.5, a + 0.3)
    for i, (a, h) in enumerate(((-2.2, 3.0), (-1.2, 3.4), (0.0, 3.8), (1.2, 3.4), (2.2, 3.0))):
        if i == 3:
            stein(math.sin(a) * 2.4, math.cos(a) * 2.4 - 0.4, 3.2, 1.0, 0.6, a); continue
        cx, cy = math.sin(a) * 2.4, math.cos(a) * 2.4 - 0.4
        for sgn in (-1, 1): stein(cx + math.cos(a) * sgn * 0.55, cy - math.sin(a) * sgn * 0.55, 0.6, 0.9, h, -a)
        stein(cx, cy, 0.6, 2.2, 0.55, -a + math.pi / 2, z=h)
    for k in range(16):
        a = 2 * math.pi * k / 16 + 0.1; rr = 3.4
        if rng.random() < 0.3: continue
        stein(math.cos(a) * rr, math.sin(a) * rr, 0.3, 0.4, rng.uniform(0.9, 1.5), a)
    stein(1.0, -7.0, 0.9, 1.1, 2.6, 0.4)
    for k in range(14):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(1.0, 6.5)
        kuppel(math.cos(a) * r, math.sin(a) * r, -0.05, rng.uniform(0.25, 0.5), rng.uniform(0.08, 0.2), 'grassode')
    return 4.4


def tor_huegel():
    """Glastonbury Tor (5,5 × 5,5 Felder): kegelförmiger Hügel mit umlaufenden Terrassen, ein Pfad hinauf, oben die
    kleine Kirche des heiligen Michael (der Turm kam erst im 14. Jahrhundert)."""
    M = Mesh('tor'); n = 40; R0, Hh = 8.6, 7.2
    ringe = []
    for k in range(13):
        t = k / 12
        r = R0 * (1 - t) ** 0.85 + 1.6 * t
        z = Hh * (1 - (1 - t) ** 1.6)
        if 2 <= k <= 10 and k % 2 == 0: r += 0.6
        ringe.append((r, z))
    for (r0, z0_), (r1, z1_) in zip(ringe, ringe[1:]):
        for i in range(n):
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            M.quad([(math.cos(a0) * r0, math.sin(a0) * r0 * 0.92, z0_), (math.cos(a1) * r0, math.sin(a1) * r0 * 0.92, z0_),
                    (math.cos(a1) * r1, math.sin(a1) * r1 * 0.92, z1_), (math.cos(a0) * r1, math.sin(a0) * r1 * 0.92, z1_)],
                   [(a0 * r0, z0_), (a1 * r0, z0_), (a1 * r1, z1_), (a0 * r1, z1_)], 'huegelgras')
    rt, zt = ringe[-1]
    M.quad([(-rt, -rt, zt), (rt, -rt, zt), (rt, rt, zt), (-rt, rt, zt)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'huegelgras')
    M.done()
    kirche_klein(0.0, 0.0, 3.4, 2.0, 2.3, 'kalkstein', 'steinplatten', 50)
    for o in [o for o in bpy.context.scene.objects if o.name.startswith('kirche')]: o.location.z += zt - 0.05
    P_ = Mesh('pfad')
    for k in range(24):
        a = -1.6 + k * 0.22; t = k / 24; r = R0 * (1 - t) ** 0.85 + 1.6 * t + 0.05; z = Hh * (1 - (1 - t) ** 1.6) + 0.04
        P_.quad([(math.cos(a) * r, math.sin(a) * r * 0.92, z), (math.cos(a + 0.24) * r, math.sin(a + 0.24) * r * 0.92, z), (math.cos(a + 0.24) * (r - 0.5), math.sin(a + 0.24) * (r - 0.5) * 0.92, z + 0.1), (math.cos(a) * (r - 0.5), math.sin(a) * (r - 0.5) * 0.92, z + 0.1)],
                [(0, 0), (1, 0), (1, 1), (0, 1)], 'erde')
    P_.done()
    return Hh + 3.5


def abtei_brand():
    """Abtei Glastonbury nach dem Brand von 1184 (Kathedrale, 6,8 × 3,9 Felder): im Westen die neue Marienkapelle
    (1186 geweiht, reich verziert, gedeckt), dahinter das ausgebrannte Langhaus mit rußgeschwärzten Mauerresten, im
    Osten der Neubau mit Gerüsten, Tretradkran, Quadern und Mörtelgrube."""
    rng = random.Random(1184)
    # Marienkapelle (Westen, −x)
    def kap():
        K = Mesh('marienkapelle')
        a, b, Hh = 4.2, 2.6, 6.0
        box(K, 0, 0, 0, 2 * a, 2 * b, Hh, 'quader')
        lisenen(K, 0, 0, a, b, Hh, 4, 'quader')
        fensterreihe(K, 0, 0, a, b, 2.6, 4, 0.6, 1.9)
        t = math.tan(math.radians(48)); hr = (b + 0.3) * t
        for sy in (-1, 1): K.quad([(-a - 0.3, sy * (b + 0.3), Hh - 0.2), (a + 0.3, sy * (b + 0.3), Hh - 0.2), (a + 0.3, 0, Hh + hr - 0.2), (-a - 0.3, 0, Hh + hr - 0.2)], [(0, 0), (2 * a, 0), (2 * a, b), (0, b)], 'schiefer')
        for sx in (-1, 1):
            f = K.bm.faces.new([K.bm.verts.new((sx * a, -b, Hh)), K.bm.verts.new((sx * a, b, Hh)), K.bm.verts.new((sx * a, 0, Hh + b * t))]); f.material_index = K.mats.index('quader')
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            B.zylinder(K, sx * a, sy * b, 0.55, 0, Hh + 1.6, 'quader', n=12); B.kegeldach(K, sx * a, sy * b, 0.6, Hh + 1.6, 1.4, 'schiefer', n=12)
        B.bogen(K, (-a, -b), (0, 1), (-1, 0), b, 1.2, 0, 2.6, 'tuer', rand='quader')
        K.done()
    E.lok(kap, -6.8, 0)
    # ausgebranntes Langhaus und Neubau (Osten, +x); die Ruine in einem eigenen, rußgeschwärzten Stoff
    m0 = E.mat('quader'); mr = m0.copy(); mr.name = 'quader_russ'; H.MATS['quader_russ'] = mr; E.verkohlen([mr])
    M = Mesh('ruine')
    x0, x1, b = -2.2, 11.5, 3.0
    for sy in (-1, 1):
        x = x0
        while x < x1 - 0.2:
            # das letzte Stück endet an der Ostwand (überlappende Flächen malt Cycles schwarz)
            L_ = min(rng.uniform(1.4, 2.6), x1 - x); h = rng.uniform(1.2, 3.6) if x < 6 else rng.uniform(4.5, 6.5)
            box(M, x + L_ / 2, sy * b, 0, L_ + 0.05, 1.0, h, 'quader_russ' if x < 5.5 else 'quader')
            x += L_
    box(M, x1 + 0.5, 0, 0, 1.0, 2 * b + 1.3, 6.0, 'quader')
    for k in range(6): box(M, 1.0 + k * 1.8, 0, 0, 0.9, 0.9, rng.uniform(0.6, 2.8), 'quader_russ')
    M.done()
    R = Mesh('russ')
    for k in range(7):
        x = rng.uniform(x0, 5.0); sy = rng.choice((-1, 1))
        R.quad([(x - 0.8, sy * b - sy * 0.52, 0.2), (x + 0.8, sy * b - sy * 0.52, 0.2), (x + 0.8, sy * b - sy * 0.52, 2.6), (x - 0.8, sy * b - sy * 0.52, 2.6)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'russfleck')
    R.done()
    E.platte(1.5, 0, 9.0, 5.2, 0.013, 'asche')
    geruest(6.0, 11.2, -b - 0.6, 6.0, 1.0, 'x')
    geruest(6.0, 11.2, b + 0.6, 6.0, 1.0, 'x')
    treten_kran(8.6, -6.0, 20)
    quaderhaufen(3.0, -5.6, 9); quaderhaufen(10.5, 5.4, 6)
    B_ = Mesh('moertel'); box(B_, 5.0, -6.2, 0, 1.8, 1.2, 0.25, 'kalk'); B_.done()
    E.platte(4.0, -4.5, 12.0, 4.0, 0.012, 'staub')
    return 9.0


# ---------------------------------------------------------------- Zollstelle, Belagerungswerke, Kleinzeug
def zollhaus():
    """Zollhäuschen (0,9 × 0,9 Felder): Bretterbude mit Schindeldach, Bank, Truhe für das Zollgeld."""
    E.schuppen(2.6, 2.1, 2.1, roof='schindel', pitch=40, wand='holz', seiten='hlr')
    M = Mesh('zollvorn')
    box(M, -0.75, -1.05, 0, 1.1, 0.08, 0.95, 'holz'); box(M, 0.75, -1.05, 0, 1.1, 0.08, 0.95, 'holz')
    box(M, 0, -1.12, 0.95, 2.6, 0.35, 0.06, 'holz')
    M.done()
    E.lok(lambda: E.bank(1.2), -0.6, -1.7)
    E.lok(lambda: E.kiste(0.6, 0.42, 'holz'), 0.8, -1.6, 15)
    E.platte(0, -1.2, 3.6, 2.6, 0.012, 'fleck')
    return 3.6


def schranke(offen=False):
    """Schlagbaum über die Straße (vom Pfosten bei Spiel (−0,7; 0,7) zur Gabel bei (0,9; −0,9)): Pfosten, langer Baum
    mit zwei roten Ringen, Gegengewicht aus Stein, Gabel am Ende. Offen: der Baum steht um den Pfosten hochgeklappt
    (das Gegengewicht unten), die Gabel bleibt leer an der Straße."""
    a = (-0.7 * T, -0.7 * T); b = (0.9 * T, 0.9 * T)
    M = Mesh('schranke')
    box(M, a[0], a[1], 0, 0.3, 0.3, 1.35, 'balken')
    ux, uy = (b[0] - a[0]), (b[1] - a[1]); L_ = math.hypot(ux, uy); ux, uy = ux / L_, uy / L_
    za = 1.25; zb = 0.95
    if offen:
        th = math.radians(76)
        P = lambda s_: (a[0] + ux * s_ * math.cos(th), a[1] + uy * s_ * math.cos(th), za + s_ * math.sin(th))
    else:
        P = lambda s_: (a[0] + ux * s_, a[1] + uy * s_, za + (zb - za) * s_ / L_)
    p0 = P(-1.0); p0 = (p0[0], p0[1], p0[2] + 0.06)
    balken(M, p0, P(L_), 0.13, 'holz')
    for t0 in (0.35, 0.7):
        balken(M, P(L_ * t0), P(L_ * (t0 + 0.06)), 0.15, 'fetzen_rot')
    box(M, p0[0], p0[1], p0[2] - 0.31, 0.42, 0.42, 0.36, 'quader')
    for s_ in (-1, 1): balken(M, (b[0] + uy * 0.18 * s_, b[1] - ux * 0.18 * s_, 0), (b[0] + uy * 0.1 * s_, b[1] - ux * 0.1 * s_, zb + 0.1), 0.08, 'balken')
    M.done()
    return 7.6 if offen else 1.8


def ramme():
    """Rammbock unter einem Schutzdach (Katze): Rahmen auf vier Rädern, Satteldach mit Häuten, der Widder hängt an
    Seilen darunter, vorn (−y) der eiserne Kopf."""
    M = Mesh('ramme')
    L_, W, Hh = 4.2, 2.0, 2.0
    for sx in (-1, 1):
        for sy in (-1, 1): box(M, sx * W / 2, sy * L_ / 2 * 0.8, 0.3, 0.18, 0.18, Hh - 0.3, 'balken')
        box(M, sx * W / 2, 0, 0.35, 0.16, L_, 0.16, 'balken'); box(M, sx * W / 2, 0, Hh - 0.12, 0.16, L_, 0.16, 'balken')
    liegend(M, (0, -L_ / 2 - 0.6, 1.0), (0, L_ / 2 - 0.2, 1.0), 0.17, 'pfahl')
    for y in (-0.8, 0.8): balken(M, (0, y, Hh - 0.1), (0, y, 1.1), 0.03, 'leinen2')
    M.done()
    E.lok(lambda: E.satteldach(L_ + 0.3, W + 0.2, Hh, 42, 0.25, 'leder', 0.08), 0, 0, 90)
    zyl(0, -L_ / 2 - 0.6, 0.83, 0.2, 0.34, 'eisen', n=10).rotation_euler = (math.pi / 2, 0, 0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            o = zyl(sx * (W / 2 + 0.12), sy * L_ * 0.32, 0.0, 0.34, 0.14, 'holz', n=14); o.rotation_euler = (0, math.pi / 2, 0); o.location.z = 0.34
    return 3.2


def belagerungsturm(bruecke=False):
    """Belagerungsturm: drei Geschosse aus Balken, vorn (+y, zur Mauer) mit Brettern und nassen Häuten verkleidet,
    hinten offen mit Leitern, auf Rädern; oben die Fallbrücke (hochgezogen oder ausgelegt)."""
    M = Mesh('turm')
    a, Hh = 2.0, 9.0
    for sx in (-1, 1):
        for sy in (-1, 1): balken(M, (sx * a, sy * a, 0.4), (sx * a * 0.82, sy * a * 0.82, Hh), 0.22, 'balken')
    for z in (0.5, 3.3, 6.1, Hh - 0.1):
        f = 1 - 0.18 * (z / Hh)
        for (x0, y0, x1, y1) in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1)):
            balken(M, (x0 * a * f, y0 * a * f, z), (x1 * a * f, y1 * a * f, z), 0.16, 'balken')
        M.quad([(-a * f, -a * f, z + 0.08), (a * f, -a * f, z + 0.08), (a * f, a * f, z + 0.08), (-a * f, a * f, z + 0.08)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'holz')
    # Verkleidung vorn und an den Seiten (Häute über Brettern)
    for sx in (-1, 1):
        M.quad([(sx * a, -a, 0.5), (sx * a, a, 0.5), (sx * a * 0.82, a * 0.82, Hh), (sx * a * 0.82, -a * 0.82, Hh)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'leder')
    M.quad([(-a, a + 0.02, 0.5), (a, a + 0.02, 0.5), (a * 0.82, a * 0.82 + 0.02, Hh), (-a * 0.82, a * 0.82 + 0.02, Hh)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'leder')
    # Leitern innen (hinten offen sichtbar)
    for z0, z1, x in ((0.5, 3.3, -0.8), (3.3, 6.1, 0.6), (6.1, Hh - 0.1, -0.5)):
        for sx in (-0.25, 0.25): balken(M, (x + sx, -a * 0.6, z0), (x + sx, -a * 0.3, z1), 0.06, 'holz')
        for k in range(6): zz = z0 + (z1 - z0) * (k + 0.5) / 6; balken(M, (x - 0.25, -a * 0.6 + 0.3 * (k + 0.5) / 6, zz), (x + 0.25, -a * 0.6 + 0.3 * (k + 0.5) / 6, zz), 0.04, 'holz')
    # Fallbrücke
    if bruecke: box(M, 0, a * 0.82 + 1.7, Hh - 0.1, 1.6, 3.4, 0.14, 'holz')
    else: box(M, 0, a * 0.82 + 0.1, Hh, 1.6, 0.14, 3.0, 'holz')
    M.done()
    for sx in (-1, 1):
        for sy in (-1, 1):
            o = zyl(sx * (a + 0.12), sy * a * 0.7, 0.0, 0.42, 0.16, 'holz', n=14); o.rotation_euler = (0, math.pi / 2, 0); o.location.z = 0.42
    return Hh + 3


def leitern():
    """Sturmleitern, gestapelt auf zwei Böcken."""
    for k in range(3):
        E.leiter((-2.6 + k * 0.1, -0.3 + k * 0.55, 0.45 + k * 0.08), (2.6 + k * 0.1, -0.3 + k * 0.55, 0.45 + k * 0.08), 0.5)
    M = Mesh('boecke')
    for x in (-1.6, 1.6):
        for sy in (-1, 1): balken(M, (x - 0.3, 0.3 + sy * 0.9, 0), (x, 0.3 + sy * 0.9, 0.42), 0.08, 'balken'); balken(M, (x + 0.3, 0.3 + sy * 0.9, 0), (x, 0.3 + sy * 0.9, 0.42), 0.08, 'balken')
        balken(M, (x, -0.7, 0.42), (x, 1.3, 0.42), 0.1, 'balken')
    M.done()
    return 1.2


def leiter_steil():
    """Sturmleiter, an die Mauer gelehnt (nach hinten, +y)."""
    E.leiter((0, -1.0, 0), (0, 0.6, 4.6), 0.55)
    return 4.6


def mineneingang(st=2):
    """Stolleneingang der Mineure: Grube mit Türstock, darüber ein Schutzdach, daneben der Aushub (st 1: frisch, 2: groß)."""
    M = Mesh('mine')
    M.quad([(-0.9, -0.6, 0.02), (0.9, -0.6, 0.02), (0.9, 0.9, 0.02), (-0.9, 0.9, 0.02)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    for sx in (-1, 1): box(M, sx * 0.95, 0.15, 0, 0.18, 0.18, 1.4, 'balken')
    box(M, 0, 0.15, 1.4, 2.2, 0.2, 0.2, 'balken')
    M.done()
    E.lok(lambda: E.satteldach(2.2, 2.4, 1.5, 32, 0.2, 'holz', 0.06), 0, 0.1, 90)
    r = 1.2 if st == 1 else 2.0
    o = kuppel(2.2, -0.4, 0, 1, 1, 'erde'); o.scale = (r, r * 0.8, 0.5 * r)
    E.lok(lambda: E.korb(0, 0, 'erde'), -1.6, -1.2)
    return 2.0


def balkenstapel():
    M = Mesh('balken')
    for lage in range(3):
        for i in range(4 - lage):
            x = (i - (3 - lage) / 2) * 0.36
            box(M, x, 0, lage * 0.3, 0.3, 3.2, 0.3, 'balken')
    M.done()
    return 1.0


def pfaehle():
    """Drei angespitzte Pfähle des Belagerungsrings, nach außen (−y) geneigt, mit Querriegel."""
    M = Mesh('pfaehle')
    for k in (-1, 0, 1):
        B.pfahl(M, k * 0.95, 0.0, 0.11, 1.9 + (0.2 if k == 0 else 0), spitze=0.35, n=7, m='pfahl')
    M.done()
    for o in [o for o in bpy.context.scene.objects if o.name.startswith('pfaehle')]: o.rotation_euler = (math.radians(28), 0, 0)
    Q = Mesh('riegel'); liegend(Q, (-1.3, -0.25, 0.6), (1.3, -0.25, 0.6), 0.08, 'pfahl'); Q.done()
    return 2.0


def pferchzaun():
    """Pferch am Marktplatz (3 × 0,3 Felder): Flechthürden zwischen Pfählen, längs Spiel x."""
    L_ = 3.0 * T
    M = Mesh('huerde')
    n = 6
    for i in range(n):
        x0 = -L_ / 2 + L_ * i / n; x1 = -L_ / 2 + L_ * (i + 1) / n
        E.wall(M, (x0, 0), (x1, 0), 0.05, 0.95, 'flechtwerk')
        B.pfahl(M, x0, 0, 0.05, 1.07, spitze=0.06, n=6, m='pfahl')
    B.pfahl(M, L_ / 2, 0, 0.05, 1.07, spitze=0.06, n=6, m='pfahl')
    M.done()
    return 1.2


def fischerboot():
    """Fischerboot mit einem Fischer an den Riemen und dem Netz achtern; Bug nach vorn (−y)."""
    def bau():
        E.boot(2.8, 1.05)
        F = Mesh('fischer')
        box(F, -0.1, 0, 0.3, 0.32, 0.3, 0.6, 'leinen2')
        F.done()
        kuppel(-0.1, 0, 1.02, 0.12, 0.14, 'ton')
        kuppel(-0.1, 0, 1.08, 0.14, 0.08, 'leinen')
        R = Mesh('riemen')
        for sy in (-1, 1): balken(R, (0.0, sy * 0.2, 0.75), (0.15, sy * 1.35, 0.05), 0.04, 'holz')
        R.done()
        N = Mesh('netz')
        N.quad([(-1.35, -0.22, 0.3), (-1.35, 0.22, 0.3), (-1.9, 0.3, 0.02), (-1.9, -0.3, 0.02)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'netz')
        N.done()
    E.lok(bau, 0, 0, -90)
    return 1.4


# ---------------------------------------------------------------- Mühlen (um 1194)
# Wassermühlen standen an fast jedem Bach (das Domesday Book zählt in England an die 6000); unterschlächtiges Rad an der
# Giebelseite, die Welle läuft durch die Wand zum Mahlgang. Bockwindmühlen sind um 1194 neu (erste Nachrichten aus
# Yorkshire, der Normandie und Flandern um 1180–1190): ein Kasten aus Holz auf einem Hausbaum mit Kreuzschwellen und
# Streben, vier Gatterflügel mit Segeltuch, hinten der Steert und die Leiter zur Tür.
# Rad und Flügel drehen sich: je Mühle vier Bilder (Teil der Drehung bis zur nächsten gleichen Stellung).
MUEHLE_RAD = (2.95, 0.0, 1.55)  # Mitte des Wasserrads (Blender x, y, z), vor dem rechten Giebel (Spiel +x)


def welle(x0, x1, y, z, r, m='balken', achse='x', n=10):
    """Runde Welle von x0 bis x1 (oder längs y bei achse='y') in Höhe z."""
    o = zyl(0, 0, 0, r, abs(x1 - x0), m, n=n)
    o.rotation_euler = (0, math.pi / 2, 0) if achse == 'x' else (math.pi / 2, 0, 0)
    o.location = ((x0 + x1) / 2, y, z) if achse == 'x' else (y, (x0 + x1) / 2, z)
    return o


def wasserrad(phase, r=1.7, breit=0.7, n=12):
    """Unterschlächtiges Wasserrad in der y-z-Ebene, Welle längs x; phase 0…1 ist der Teil der Drehung bis zur nächsten
    Schaufel."""
    cx, cy, cz = MUEHLE_RAD
    M = Mesh('wasserrad')
    a0 = phase * 2 * math.pi / n
    pt = lambda x, rr, a: (x, cy + rr * math.cos(a), cz + rr * math.sin(a))
    for sx in (-breit / 2, breit / 2):
        # Felgen: Kranz aus kurzen Balken, je vier durchgehende Arme
        for k in range(2 * n):
            balken(M, pt(cx + sx, r * 0.9, a0 + k * math.pi / n), pt(cx + sx, r * 0.9, a0 + (k + 1) * math.pi / n), 0.1, 'balken')
        for k in range(4):
            a = a0 + k * math.pi / 4
            balken(M, pt(cx + sx, r * 0.88, a + math.pi), pt(cx + sx, r * 0.88, a), 0.08, 'balken')
    # Schaufeln zwischen den Felgen, radial nach außen
    for k in range(n):
        a = a0 + k * 2 * math.pi / n
        x0, x1 = cx - breit / 2 - 0.06, cx + breit / 2 + 0.06
        p0, p1 = pt(0, r * 0.74, a), pt(0, r * 1.02, a)
        M.quad([(x0, p0[1], p0[2]), (x1, p0[1], p0[2]), (x1, p1[1], p1[2]), (x0, p1[1], p1[2])], [(0, 0), (1, 0), (1, 1), (0, 1)], 'holz')
    M.done(solid=0.05)
    welle(cx - 0.75, cx + 0.55, cy, cz, 0.15)
    welle(cx - breit / 2 - 0.05, cx + breit / 2 + 0.05, cy, cz, 0.26, 'eisen', n=12)


def wassermuehle(phase=0.0, sued=False):
    """Wassermühle (1,6 × 1,3 Felder): Mühlenhaus mit Steinsockel, Rad am rechten Giebel (Spiel +x, dort fließt das
    Wasser), Mehlsäcke und ein alter Mühlstein an der Tür. Im Süden Bruchstein mit Mönch-und-Nonne-Ziegeln."""
    L, D = 5.0, 4.0
    spec = dict(L=L, D=D, H=3.4, wall='bruchstein' if sued else 'putz', roof='rundziegel' if sued else 'stroh', form='sattel',
                pitch=28 if sued else 50, over=0.4, thick=0.14 if sued else 0.3, sockel=None if sued else 'bruchstein',
                fachwerk=not sued, fenster=[1.3], fensterz=2.3, tuerx=-0.9, kram=False)
    H.house(spec)
    wasserrad(phase)
    # Lager der Welle außen: Steinpfeiler; Gerinne aus Bohlen unter dem Rad
    P_ = Mesh('radlager')
    box(P_, MUEHLE_RAD[0] + 0.7, 0, -0.2, 0.45, 0.6, MUEHLE_RAD[2] + 0.05, 'bruchstein')
    for sy in (-1, 1): box(P_, MUEHLE_RAD[0], sy * 2.0, -0.2, 1.1, 0.18, 0.35, 'balken')
    box(P_, MUEHLE_RAD[0], 0, -0.25, 1.1, 4.2, 0.1, 'holz')
    P_.done()
    for i in range(3): E.sack(-0.2 + i * 0.42, -D / 2 - 0.45 - (i % 2) * 0.14)
    o = zyl(0, 0, 0, 0.62, 0.22, 'kalkstein', n=20)
    o.rotation_euler = (math.radians(75), 0, math.radians(20)); o.location = (-2.15, -D / 2 - 0.35, 0.6)
    E.platte(0, -D / 2 - 0.6, 5.2, 1.6, 0.012, 'fleck')
    return 6.0


def bockwindmuehle(phase=0.0):
    """Bockwindmühle (1 × 1 Feld am Boden, Flügel 13 m weit): Kasten auf dem Hausbaum, Kreuzschwellen auf Steinen,
    vier Streben; Flügel vorn (Blender −y, zur Kamera), Steert und Leiter hinten."""
    M = Mesh('bock')
    for (dx, dy) in ((1, 0), (0, 1)):
        balken(M, (-2.2 * dx, -2.2 * dy, 0.4), (2.2 * dx, 2.2 * dy, 0.4), 0.26, 'balken')
        for s_ in (-1, 1):
            box(M, s_ * 2.0 * dx, s_ * 2.0 * dy, 0, 0.55, 0.55, 0.28, 'bruchstein')
            balken(M, (s_ * 1.8 * dx, s_ * 1.8 * dy, 0.5), (0, 0, 2.4), 0.2, 'balken')
    M.done()
    zyl(0, 0, 0.3, 0.28, 2.8, 'balken', n=10)
    # Mühlenkasten aus Brettern, Satteldach mit dem First von vorn nach hinten
    Lx, Ly, z0, Hk = 3.3, 3.8, 3.0, 4.4
    K_ = Mesh('kasten')
    box(K_, 0, 0, z0, Lx, Ly, Hk, 'holz')
    for x in (-Lx / 2, Lx / 2):
        for y in (-Ly / 2, Ly / 2): box(K_, x, y, z0 - 0.05, 0.16, 0.16, Hk + 0.1, 'balken')
    box(K_, 0, 0, z0 - 0.2, Lx + 0.12, Ly + 0.12, 0.22, 'balken')
    box(K_, 0, Ly / 2 + 0.03, z0 + 0.1, 0.8, 0.05, 1.7, 'tuer')
    box(K_, Lx / 2 + 0.03, -0.4, z0 + 2.2, 0.05, 0.5, 0.5, 'dunkel')
    K_.done()
    E.lok(lambda: E.satteldach(Ly, Lx, z0 + Hk, 42, 0.3, 'schindel', 0.1), 0, 0, 90)
    G_ = Mesh('giebel'); zf = z0 + Hk + Lx / 2 * math.tan(math.radians(42))
    for y in (-Ly / 2, Ly / 2):
        G_.quad([(-Lx / 2, y, z0 + Hk), (Lx / 2, y, z0 + Hk), (0.01, y, zf), (-0.01, y, zf)], [(0, 0), (Lx, 0), (Lx / 2, 1.3), (Lx / 2, 1.3)], 'holz')
    G_.done(solid=0.05)
    # Steert und Leiter hinten (+y)
    S_ = Mesh('steert')
    balken(S_, (0, Ly / 2 - 0.2, z0 + 0.2), (0, Ly / 2 + 4.4, 0.35), 0.18, 'balken')
    S_.done()
    E.leiter((-0.5, Ly / 2 + 3.0, 0.0), (-0.5, Ly / 2 + 0.05, z0 + 0.1), 0.6)
    # Flügel: Welle aus der Stirnseite, Nabe vorn, vier Gatterflügel mit Tuch
    hx, hy, hz = 0.0, -Ly / 2 - 0.75, z0 + Hk * 0.78
    welle(hy, -Ly / 2 + 0.3, hx, hz, 0.2, achse='y')
    F = Mesh('fluegel'); Tu = Mesh('tuch')
    a0 = phase * math.pi / 2 + math.radians(20)
    lang, innen, gb = 6.0, 1.0, 1.6
    for k in range(4):
        a = a0 + k * math.pi / 2
        ux, uz = math.cos(a), math.sin(a)
        vx, vz = -uz, ux  # quer zum Flügel (Gatterseite)
        q = lambda d, b, dy=-0.05: (hx + ux * d + vx * b, hy + dy, hz + uz * d + vz * b)
        balken(F, q(0, 0, 0), q(lang, 0, 0), 0.17, 'balken')
        for j in range(9): balken(F, q(innen + (lang - innen) * j / 8, 0), q(innen + (lang - innen) * j / 8, gb), 0.06, 'holz')
        balken(F, q(innen, gb), q(lang, gb), 0.07, 'holz')
        d0, d1 = innen + 0.25, lang - 0.35
        Tu.quad([q(d0, 0.1, -0.1), q(d1, 0.1, -0.1), q(d1, gb - 0.1, -0.1), q(d0, gb - 0.1, -0.1)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'leinen')
    F.done(); Tu.done(solid=0.02)
    kuppel(hx, hy - 0.1, hz, 0.32, 0.32, 'balken')
    E.platte(0, 0, 5.0, 5.0, 0.012, 'fleck')
    return 12.0


# Name -> (Bauen, Zelle in Bildpunkten)
SZENEN = {
    'stollen_eisen': (lambda: stollen('eisen'), 820), 'stollen': (lambda: stollen('grau'), 820), 'stollen_salz': (lambda: stollen('salz'), 820),
    'halde_eisen': (lambda: halde('eisen'), 760), 'halde': (lambda: halde('grau'), 760), 'halde_salz': (lambda: halde('salz'), 760),
    'klause': (klause, 560),
    'quelle': (quelle, 760), 'steine': (steine, 820), 'grab': (grab, 820), 'hoehle': (hoehle, 820), 'eibe': (eibe, 820),
    'white_tower': (white_tower, 1300), 'felsenburg': (felsenburg, 1300), 'hafenturm': (hafenturm, 1100), 'brueckturm': (brueckturm, 1150),
    'louvre_bau': (louvre_bau, 1100), 'reginald': (reginald, 1100), 'rundturm_ir': (lambda: rundturm_ir(False), 1200),
    'cashel': (lambda: rundturm_ir(True), 1200), 'messehalle': (messehalle, 1150), 'stonehenge': (stonehenge, 1100),
    'tor_huegel': (tor_huegel, 1500), 'abtei_brand': (abtei_brand, 1900),
    'zollhaus': (zollhaus, 560), 'schranke': (schranke, 760), 'schranke_offen': (lambda: schranke(True), 1000), 'belagerungsturm': (belagerungsturm, 820),
    'belagerungsturm_bruecke': (lambda: belagerungsturm(True), 900), 'leitern': (leitern, 560), 'leiter_steil': (leiter_steil, 560),
    'mineneingang_1': (lambda: mineneingang(1), 560), 'mineneingang_2': (lambda: mineneingang(2), 560), 'balkenstapel': (balkenstapel, 460),
    'pferchzaun': (pferchzaun, 760),
}
# In acht Richtungen (Spiel: dirIndex, Richtung 0 = Spiel +y, Blender −y): Name -> (Bauen, Zelle)
DREHBAR = {'ramme': (ramme, 640), 'pfaehle': (pfaehle, 460), 'fischerboot': (fischerboot, 420)}
for _n, (_f, _c) in DREHBAR.items():
    for _d in range(8): SZENEN[f'{_n}_d{_d}'] = (_f, _c, _d)
# In Bildern der Drehung (Rad, Flügel): Name -> (Bauen mit phase, Zelle, Bilder); Bögen nach dem Namen ohne _f<k>.
# Das Rad dreht sich in vier Bildern um eine Schaufel weiter (30°), die Flügel in sechs Bildern um einen Flügel (90°).
GEDREHT = {'wassermuehle': (lambda ph: wassermuehle(ph), 700, 4), 'wassermuehle_sued': (lambda ph: wassermuehle(ph, True), 700, 4),
           'bockwindmuehle': (bockwindmuehle, 900, 6)}
BOGEN = {}
for _n, (_f, _c, _b) in GEDREHT.items():
    for _k in range(_b):
        SZENEN[f'{_n}_f{_k}'] = ((lambda f=_f, k=_k, b=_b: f(k / b)), _c); BOGEN[f'{_n}_f{_k}'] = _n


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'staetten.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    wahl = list(SZENEN) if WAHL == 'alle' else [n for n in SZENEN if n in WAHL.split(',') or any(n.startswith(w + '_') for w in WAHL.split(','))]
    for name in wahl:
        if NUR and name not in NUR: continue
        fn, cell, *dreh = SZENEN[name]
        for var in VARIANTEN:
            winter = var == 'winter'
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            hoch = fn()
            if dreh:
                # Richtung d: um d · 45° um die Hochachse drehen (Blender −y -> (sin, −cos))
                bpy.context.view_layer.update()
                Rz = Matrix.Rotation(math.radians(45 * dreh[0]), 4, 'Z')
                for o in bpy.context.scene.objects:
                    if o.parent is None: o.matrix_world = Rz @ o.matrix_world
            obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
            if winter: B.schnee(obs)
            # Kamera auf halbe Höhe des Bauwerks, damit es mittig im Bild steht
            sc, cam = B.szene(cell, hoch * 0.45)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
            key = name + ('_winter' if winter else '')
            sc.render.filepath = os.path.join(OUT, key + '.png')
            bpy.ops.render.render(write_still=True)
            meta[key] = {'fuss': [round(fx * cell, 1), round((1 - fy) * cell, 1)], 'zelle': cell, 'gruppe': name.rsplit('_d', 1)[0] if dreh else BOGEN.get(name, name)}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
