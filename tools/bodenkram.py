# Kleinkram am Boden in Blender: Äste, Zweige, Laub, Nadelstreu mit Zapfen, Kiesel, Feldsteine (auch bemoost),
# Grasbüschel, Wildblumen, Farn, Pilze, Disteln und Maulwurfshügel. Dieselbe Kamera, Sonne und Schattenebene wie die
# Häuser und Stätten (tools/haus_baukasten.py, tools/burg_baukasten.py), damit es zum Rest passt. Je nach Ding in den
# Fassungen Sommer, Herbst (_herbst), kahler Winter (_kahl) und Schnee (_winter).
#
# Um 1190 in Wald und Flur: Fallholz und Reisig liegen nur dort, wo niemand sammelt (fern der Dörfer), Laubstreu unter
# Eichen und Buchen, Nadeln und Zapfen unter Kiefern und Fichten; auf den Wiesen Gänseblümchen, Hahnenfuß, Kornblume
# und Mohn, Maulwurfshügel und Lesesteine; im Süden trockene Horste und Disteln.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/bodenkram.py -- <ausgabe-ordner> alle [--nur ast_1,laub_1] [--samples 24]
# Ausgabe: <ding>[_herbst|_kahl|_winter].png mit drei Bildpunkten je Weltpixel und bodenkram.json (Fußpunkt = Mitte
# des Dings im Bild, Zelle). Packen: python3 -I tools/bodenkram_packen.py <ausgabe-ordner>
import bpy, bmesh, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import burg_baukasten as B
from mathutils import Vector, Matrix, noise

H = B.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
T = 3.3
K = 3                                        # Bildpunkte je Weltpixel
PXM = 64 * K / (T * math.sqrt(2))            # Bildpunkte je Meter waagerecht (≈ 41,1)
B.PXM = PXM
SAMPLES = int(opt.get('samples', 24))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
ZELLE = 192
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- Materialien
def _mat(name, c0, c1, skala=20.0, bump=0.3, rau=0.9, detail=6, oben=None):
    """Zwei Farben im Rauschen (Weltkoordinaten), wahlweise eine dritte Farbe auf allem, was nach oben zeigt (Moos)."""
    if name in H.MATS: return H.MATS[name]
    m, nt, bsdf, uv = H.node_mat(name)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = skala; n.inputs['Detail'].default_value = detail
    nt.links.new(geo.outputs['Position'], n.inputs['Vector'])
    col = H.ramp(nt, n.outputs['Fac'], [(0.3, c0), (0.7, c1)])
    if oben:
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sep.inputs[0])
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 6; n2.inputs['Detail'].default_value = 4
        nt.links.new(geo.outputs['Position'], n2.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMath'); mr.operation = 'MULTIPLY_ADD'
        nt.links.new(sep.outputs['Z'], mr.inputs[0]); mr.inputs[1].default_value = 1.6; nt.links.new(n2.outputs['Fac'], mr.inputs[2])
        f = nt.nodes.new('ShaderNodeMapRange'); f.inputs['From Min'].default_value = 1.35; f.inputs['From Max'].default_value = 1.75
        nt.links.new(mr.outputs[0], f.inputs['Value'])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        nt.links.new(f.outputs[0], mix.inputs['Factor']); nt.links.new(col, mix.inputs[6]); mix.inputs[7].default_value = (*H.L(oben), 1)
        col = mix.outputs[2]
    nt.links.new(col, bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rau
    if bump: H.bump(nt, bsdf, n.outputs['Fac'], bump, 0.01)
    H.MATS[name] = m
    return m


def _glatt(name, farbe, rau=0.75):
    if name in H.MATS: return H.MATS[name]
    m, nt, bsdf, uv = H.node_mat(name)
    bsdf.inputs['Base Color'].default_value = (*H.L(farbe), 1); bsdf.inputs['Roughness'].default_value = rau
    H.MATS[name] = m
    return m


def _halm(name, unten, oben):
    """Grashalme: unten dunkler, zur Spitze heller (nach der Höhe über dem Boden)."""
    if name in H.MATS: return H.MATS[name]
    m, nt, bsdf, uv = H.node_mat(name)
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = 0.3
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(H.ramp(nt, mr.outputs[0], [(0.0, unten), (1.0, oben)]), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.7
    try: bsdf.inputs['Subsurface Weight'].default_value = 0.0
    except KeyError: pass
    H.MATS[name] = m
    return m


RINDE = lambda: _mat('rinde', (0.20, 0.16, 0.12), (0.38, 0.32, 0.25), 28, 0.6)
RINDE_HELL = lambda: _mat('rinde_hell', (0.30, 0.26, 0.21), (0.50, 0.45, 0.38), 28, 0.5)     # trocken, ausgebleicht
HOLZ_INNEN = lambda: _mat('holz_innen', (0.55, 0.42, 0.28), (0.70, 0.58, 0.40), 40, 0.2)
STEIN = lambda: _mat('stein', (0.36, 0.35, 0.33), (0.60, 0.58, 0.54), 14, 0.5)
STEIN_BRAUN = lambda: _mat('stein_braun', (0.40, 0.34, 0.27), (0.62, 0.55, 0.45), 14, 0.5)
STEIN_MOOS = lambda: _mat('stein_moos', (0.34, 0.34, 0.31), (0.56, 0.55, 0.50), 12, 0.5, oben=(0.24, 0.34, 0.12))
ERDE = lambda: _mat('erde', (0.17, 0.12, 0.08), (0.32, 0.24, 0.16), 45, 0.8)
STREU = lambda: _mat('nadelstreu', (0.24, 0.17, 0.10), (0.42, 0.31, 0.18), 60, 0.4, detail=8)
ZAPFEN = lambda: _mat('zapfen', (0.26, 0.16, 0.08), (0.46, 0.30, 0.16), 70, 0.9)


# ---------------------------------------------------------------- Formen
class Netz:
    """Ein Mesh aus vielen Teilen, je Teil ein Material."""
    def __init__(self, name):
        self.name = name; self.bm = bmesh.new(); self.mats = []
    def mat(self, m):
        if m.name not in [x.name for x in self.mats]: self.mats.append(m)
        return [x.name for x in self.mats].index(m.name)
    def poly(self, pts, m, glatt=False):
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs); f.material_index = self.mat(m); f.smooth = glatt
        return f
    def fertig(self, glatt=False):
        me = bpy.data.meshes.new(self.name); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(m)
        o = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(o)
        return o


def stange(N, a, b, r0, r1, m, seg=6):
    """Kegelstumpf von a nach b (Ast, Zweig, Stiel)."""
    a, b = Vector(a), Vector(b); d = (b - a)
    if d.length < 1e-5: return
    z = d.normalized(); x = z.cross(Vector((0, 0, 1)))
    if x.length < 1e-4: x = Vector((1, 0, 0))
    x.normalize(); y = z.cross(x)
    mi = N.mat(m); ring = []
    for p, r in ((a, r0), (b, r1)):
        ring.append([N.bm.verts.new(p + (x * math.cos(t) + y * math.sin(t)) * r) for t in (2 * math.pi * k / seg for k in range(seg))])
    for k in range(seg):
        f = N.bm.faces.new((ring[0][k], ring[0][(k + 1) % seg], ring[1][(k + 1) % seg], ring[1][k])); f.material_index = mi; f.smooth = True
    for rr, flip in ((ring[0], True), (ring[1], False)):
        f = N.bm.faces.new(list(reversed(rr)) if flip else rr); f.material_index = mi


def knolle(N, c, rx, ry, rz, m, seed=1, rauh=0.25, sub=2, flach=True, rot=0.0):
    """Unregelmäßiger Klumpen (Stein, Erde, Hut): Ikosaeder, nach Rauschen eingedellt."""
    tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3)); R = Matrix.Rotation(rot, 3, 'Z')
    mi = N.mat(m); vmap = {}
    for v in tmp.verts:
        p = v.co.copy(); k = 1 + rauh * noise.noise(p * 1.6 + off)
        q = Vector((p.x * rx * k, p.y * ry * k, p.z * rz * k))
        if q.z < -rz * 0.3: q.z = -rz * 0.3
        vmap[v] = N.bm.verts.new(Vector(c) + R @ q)
    for f in tmp.faces:
        nf = N.bm.faces.new([vmap[v] for v in f.verts]); nf.material_index = mi; nf.smooth = not flach
    tmp.free()


def blatt(N, c, laenge, breite, winkel, neigung, m, spitz=True):
    """Ein Blatt als flache Ellipse mit Spitze, leicht gewölbt, gekippt."""
    n = 10; pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        x = math.cos(t) * laenge / 2; y = math.sin(t) * breite / 2
        if spitz and abs(t) < 0.5: x *= 1.15
        z = 0.15 * breite * (1 - (math.sin(t)) ** 2)
        pts.append(Vector((x, y, z)))
    R = Matrix.Rotation(winkel, 3, 'Z') @ Matrix.Rotation(neigung[0], 3, 'X') @ Matrix.Rotation(neigung[1], 3, 'Y')
    N.poly([Vector(c) + R @ p for p in pts], m)


def halm(N, base, hoehe, breite, richtung, kruemmung, m, seg=4):
    """Grashalm: schmaler Streifen, nach außen gebogen, spitz."""
    d = Vector((math.cos(richtung), math.sin(richtung), 0)); q = Vector((-d.y, d.x, 0))
    left, right = [], []
    for k in range(seg + 1):
        t = k / seg
        p = Vector(base) + d * (kruemmung * hoehe * t * t) + Vector((0, 0, hoehe * t * (1 - 0.25 * kruemmung * t)))
        w = breite * (1 - t) * 0.5
        left.append(p - q * w); right.append(p + q * w)
    mi = N.mat(m)
    vl = [N.bm.verts.new(p) for p in left]; vr = [N.bm.verts.new(p) for p in right]
    for k in range(seg):
        f = N.bm.faces.new((vl[k], vr[k], vr[k + 1], vl[k + 1]) if k < seg - 1 else (vl[k], vr[k], vl[k + 1])); f.material_index = mi; f.smooth = True


def zweig(N, rng, a, laenge, richtung, r, m, aeste=2, tiefe=0, hebung=0.0):
    """Ein Zweig, der flach am Boden liegt, mit Seitentrieben; leicht gekrümmt."""
    seg = 4; p = Vector(a); ang = richtung; pts = [p.copy()]
    for k in range(seg):
        ang += rng.uniform(-0.25, 0.25)
        p = p + Vector((math.cos(ang), math.sin(ang), 0)) * (laenge / seg)
        p.z = r + hebung * math.sin(math.pi * (k + 1) / seg)
        pts.append(p.copy())
    pts[0].z = r
    for k in range(seg):
        stange(N, pts[k], pts[k + 1], r * (1 - 0.18 * k), r * (1 - 0.18 * (k + 1)), m, 6 if tiefe == 0 else 4)
    if tiefe < 2:
        for _ in range(aeste):
            k = rng.randint(1, seg - 1); s = rng.choice((-1, 1))
            zweig(N, rng, pts[k], laenge * rng.uniform(0.3, 0.5), richtung + s * rng.uniform(0.5, 1.0), r * 0.5, m,
                  aeste=1 if tiefe == 0 else 0, tiefe=tiefe + 1, hebung=rng.uniform(0.0, 0.04))


# ---------------------------------------------------------------- Dinge
def ast(seed, laenge, var):
    rng = random.Random(seed); N = Netz('ast')
    m = RINDE_HELL() if var == 'kahl' else RINDE()
    r = 0.035 + 0.01 * rng.random()
    zweig(N, rng, (-laenge / 2, 0, 0), laenge, rng.uniform(-0.2, 0.2), r, m, aeste=3)
    # Bruchstelle hell
    knolle(N, (-laenge / 2, 0, r), r * 0.9, r * 1.0, r * 1.0, HOLZ_INNEN(), seed, 0.2, 1)
    return [N.fertig()]


def zweige(seed, var):
    rng = random.Random(seed); N = Netz('zweige')
    m = RINDE_HELL() if var == 'kahl' else RINDE()
    for k in range(rng.randint(6, 9)):
        a = Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.25, 0.25), 0))
        zweig(N, rng, a, rng.uniform(0.25, 0.5), rng.uniform(0, 2 * math.pi), rng.uniform(0.007, 0.012), m, aeste=1, tiefe=1,
              hebung=rng.uniform(0.0, 0.02))
    return [N.fertig()]


LAUB_FARBEN = {
    'sommer': [((0.40, 0.29, 0.15), 3), ((0.31, 0.22, 0.12), 3), ((0.33, 0.38, 0.14), 1), ((0.48, 0.38, 0.20), 2)],
    'herbst': [((0.78, 0.40, 0.10), 3), ((0.84, 0.62, 0.16), 3), ((0.62, 0.18, 0.07), 2), ((0.50, 0.31, 0.13), 3)],
    'kahl': [((0.33, 0.24, 0.15), 3), ((0.26, 0.20, 0.13), 3), ((0.40, 0.33, 0.24), 2), ((0.22, 0.17, 0.12), 2)],
}


def laub(seed, var, radius=0.6, anzahl=110):
    rng = random.Random(seed); N = Netz('laub')
    farben = LAUB_FARBEN[var]
    mats = [_mat(f'laub_{var}_{k}', tuple(c * 0.82 for c in f), f, 90, 0.2, 0.8) for k, (f, _) in enumerate(farben)]
    gew = [w for _, w in farben]
    for k in range(anzahl):
        rr = radius * math.sqrt(rng.random()) * (0.75 + 0.25 * math.sin(3 * math.atan2(1, 1) + k))
        t = rng.uniform(0, 2 * math.pi)
        c = Vector((math.cos(t) * rr * 1.25, math.sin(t) * rr * 0.85, 0.006 + 0.0015 * k / anzahl * 8))
        L = rng.uniform(0.07, 0.11)
        blatt(N, c, L, L * rng.uniform(0.5, 0.65), rng.uniform(0, 2 * math.pi), (rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35)),
              rng.choices(mats, gew)[0])
    # ein paar Zweiglein dazwischen
    for k in range(3):
        zweig(N, rng, Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.2, 0.2), 0)), rng.uniform(0.2, 0.35), rng.uniform(0, 6.3), 0.006,
              RINDE(), aeste=1, tiefe=1)
    return [N.fertig()]


def nadelstreu(seed, var):
    """Zapfen und dürre Zweiglein unter Nadelbäumen (eine Nadelfläche wirkte auf dem gemalten Waldboden wie ein Teppich)."""
    rng = random.Random(seed); N = Netz('nadelstreu')
    for k in range(rng.randint(5, 7)):
        c = Vector((rng.uniform(-0.4, 0.4), rng.uniform(-0.28, 0.28), 0.025))
        knolle(N, c, 0.045, 0.025, 0.025, ZAPFEN(), seed + k, 0.35, 2, True, rng.uniform(0, 6.3))
    for k in range(5):
        zweig(N, rng, Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.25, 0.25), 0)), rng.uniform(0.2, 0.4), rng.uniform(0, 6.3), 0.007,
              RINDE_HELL() if k % 2 else RINDE(), aeste=1, tiefe=1)
    return [N.fertig()]


def steine(seed, var, anzahl=(5, 8), gross=(0.05, 0.13)):
    rng = random.Random(seed); N = Netz('steine')
    for k in range(rng.randint(*anzahl)):
        r = rng.uniform(*gross)
        c = Vector((rng.uniform(-0.4, 0.4), rng.uniform(-0.3, 0.3), r * 0.3))
        knolle(N, c, r, r * rng.uniform(0.7, 0.95), r * rng.uniform(0.45, 0.65), rng.choice((STEIN(), STEIN(), STEIN_BRAUN())),
               seed * 7 + k, 0.3, 2, True, rng.uniform(0, 6.3))
    return [N.fertig()]


def fels(seed, var, moos=False):
    rng = random.Random(seed); N = Netz('fels')
    r = rng.uniform(0.32, 0.42)
    knolle(N, (0, 0, r * 0.25), r * 1.2, r, r * 0.75, STEIN_MOOS() if moos else STEIN(), seed, 0.32, 3, True, rng.uniform(0, 6.3))
    for k in range(rng.randint(1, 3)):
        rr = rng.uniform(0.06, 0.12); t = rng.uniform(0, 6.3)
        knolle(N, (math.cos(t) * r * 1.4, math.sin(t) * r * 1.2, rr * 0.3), rr, rr * 0.8, rr * 0.55, STEIN(), seed + k, 0.3, 2, True)
    obs = [N.fertig()]
    if var != 'winter': obs += gras(seed + 5, var, radius=r * 1.3, anzahl=14, ring=True)
    return obs


GRAS = {
    'sommer': ((0.12, 0.22, 0.06), (0.36, 0.52, 0.18)),
    'herbst': ((0.26, 0.24, 0.12), (0.62, 0.54, 0.30)),
    'trocken': ((0.36, 0.31, 0.17), (0.74, 0.66, 0.42)),
    'kahl': ((0.24, 0.22, 0.14), (0.56, 0.50, 0.34)),
    'winter': ((0.30, 0.27, 0.18), (0.66, 0.60, 0.42)),
}


def gras(seed, var, radius=0.12, anzahl=34, hoehe=(0.16, 0.34), ring=False):
    rng = random.Random(seed); N = Netz('gras')
    u, o = GRAS[var]
    mats = [_halm(f'halm_{var}_{k}', tuple(c * f for c in u), tuple(c * f for c in o)) for k, f in enumerate((0.85, 1.0, 1.12))]
    for k in range(anzahl):
        t = rng.uniform(0, 2 * math.pi)
        r = radius * (rng.uniform(0.85, 1.0) if ring else math.sqrt(rng.random()))
        base = Vector((math.cos(t) * r, math.sin(t) * r, 0))
        halm(N, base, rng.uniform(*hoehe), rng.uniform(0.012, 0.02), t + rng.uniform(-0.6, 0.6), rng.uniform(0.25, 0.7), rng.choice(mats))
    return [N.fertig()]


BLUMEN = {
    'weiss': dict(blatt=(0.95, 0.94, 0.90), mitte=(0.92, 0.72, 0.10), form='stern', r=0.024, n=(7, 10)),     # Gänseblümchen, Margerite
    'gelb': dict(blatt=(0.96, 0.80, 0.08), mitte=(0.85, 0.62, 0.05), form='schale', r=0.02, n=(7, 11)),      # Hahnenfuß
    'blau': dict(blatt=(0.24, 0.38, 0.86), mitte=(0.18, 0.22, 0.55), form='stern', r=0.024, n=(5, 8)),       # Kornblume, Wegwarte
    'rot': dict(blatt=(0.84, 0.14, 0.06), mitte=(0.10, 0.06, 0.05), form='schale', r=0.032, n=(4, 6)),       # Klatschmohn
}


def blumen(seed, art):
    rng = random.Random(seed); b = BLUMEN[art]
    obs = gras(seed, 'sommer', radius=0.16, anzahl=26, hoehe=(0.12, 0.26))
    N = Netz('blumen')
    stiel = _glatt('stiel', (0.22, 0.36, 0.10), 0.7); bl = _glatt(f'bluete_{art}', b['blatt'], 0.6); mi = _glatt(f'mitte_{art}', b['mitte'], 0.6)
    for k in range(rng.randint(*b['n'])):
        t = rng.uniform(0, 2 * math.pi); r = 0.22 * math.sqrt(rng.random())
        h = rng.uniform(0.18, 0.32)
        base = Vector((math.cos(t) * r, math.sin(t) * r, 0)); top = base + Vector((rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), h))
        stange(N, base, top, 0.004, 0.003, stiel, 4)
        R = b['r'] * rng.uniform(0.85, 1.15)
        if b['form'] == 'stern':
            pts = [top + Vector((math.cos(2 * math.pi * j / 12) * R * (1.0 if j % 2 == 0 else 0.55),
                                 math.sin(2 * math.pi * j / 12) * R * (1.0 if j % 2 == 0 else 0.55), 0.003)) for j in range(12)]
            N.poly(pts, bl)
            knolle(N, top + Vector((0, 0, 0.006)), R * 0.32, R * 0.32, R * 0.22, mi, seed + k, 0.0, 1, False)
        else:
            knolle(N, top + Vector((0, 0, R * 0.25)), R, R, R * 0.55, bl, seed + k, 0.12, 2, False)
            knolle(N, top + Vector((0, 0, R * 0.75)), R * 0.3, R * 0.3, R * 0.2, mi, seed + k, 0.0, 1, False)
    return obs + [N.fertig()]


def farn(seed, var):
    rng = random.Random(seed); N = Netz('farn')
    c0, c1 = ((0.12, 0.26, 0.06), (0.30, 0.48, 0.14)) if var == 'sommer' else ((0.36, 0.18, 0.07), (0.62, 0.36, 0.14))
    mats = [_mat(f'farn_{var}_{k}', tuple(c * f for c in c0), tuple(c * f for c in c1), 30, 0.2, 0.7) for k, f in enumerate((0.9, 1.05))]
    stiel = _glatt(f'farnstiel_{var}', c0, 0.7)
    for w in range(rng.randint(7, 9)):
        ang = 2 * math.pi * w / 8 + rng.uniform(-0.25, 0.25); L = rng.uniform(0.45, 0.65); hoch = rng.uniform(0.25, 0.36)
        d = Vector((math.cos(ang), math.sin(ang), 0)); q = Vector((-d.y, d.x, 0))
        m = rng.choice(mats); prev = None; n = 12
        for k in range(n + 1):
            t = k / n
            p = d * (L * t) + Vector((0, 0, hoch * math.sin(math.pi * min(1.0, t * 0.85)) * (1 - 0.35 * t)))
            if prev is not None: stange(N, prev, p, 0.004, 0.003, stiel, 3)
            prev = p
            if 0 < k < n:
                s = 0.11 * math.sin(math.pi * t) * (1.1 - 0.4 * t)
                for side in (-1, 1):
                    tip = p + q * side * s + d * 0.02 - Vector((0, 0, 0.03 * t))
                    N.poly([p - d * 0.018, tip, p + d * 0.022], m)
    return [N.fertig()]


def pilze(seed, var, rot=False):
    rng = random.Random(seed); N = Netz('pilze')
    hut = _mat('hut_rot', (0.62, 0.06, 0.03), (0.80, 0.12, 0.05), 20, 0.1, 0.45) if rot else _mat('hut_braun', (0.38, 0.24, 0.12), (0.58, 0.40, 0.22), 20, 0.15, 0.6)
    stiel = _glatt('pilzstiel', (0.86, 0.82, 0.72), 0.7); punkt = _glatt('pilzpunkt', (0.95, 0.94, 0.90), 0.7)
    for k in range(rng.randint(2, 3) if rot else rng.randint(3, 6)):
        c = Vector((rng.uniform(-0.18, 0.18), rng.uniform(-0.14, 0.14), 0))
        h = rng.uniform(0.07, 0.12) * (1.4 if rot else 1); R = rng.uniform(0.03, 0.05) * (1.5 if rot else 1)
        stange(N, c, c + Vector((0, 0, h)), R * 0.32, R * 0.26, stiel, 6)
        knolle(N, c + Vector((0, 0, h)), R, R, R * 0.6, hut, seed + k, 0.06, 2, False)
        if rot:
            for j in range(9):
                t = rng.uniform(0, 2 * math.pi); rr = R * rng.uniform(0.2, 0.8)
                z = h + R * 0.6 * math.sqrt(max(0.0, 1 - (rr / R) ** 2)) + 0.002
                knolle(N, c + Vector((math.cos(t) * rr, math.sin(t) * rr, z)), 0.006, 0.006, 0.003, punkt, j, 0.0, 1, False)
    obs = [N.fertig()]
    return obs + gras(seed + 3, 'sommer', radius=0.2, anzahl=10, hoehe=(0.08, 0.16), ring=True)


def maulwurf(seed, var):
    N = Netz('maulwurf')
    knolle(N, (0, 0, 0.0), 0.26, 0.22, 0.13, ERDE(), seed, 0.25, 3, False)
    rng = random.Random(seed)
    for k in range(6):
        t = rng.uniform(0, 6.3); r = rng.uniform(0.25, 0.34)
        knolle(N, (math.cos(t) * r, math.sin(t) * r * 0.85, 0.0), 0.03, 0.03, 0.02, ERDE(), seed + k, 0.3, 1, False)
    return [N.fertig()]


def distel(seed, var):
    rng = random.Random(seed)
    obs = gras(seed, 'trocken', radius=0.1, anzahl=16, hoehe=(0.1, 0.2))
    N = Netz('distel')
    blatt_m = _mat('distelblatt', (0.36, 0.42, 0.30), (0.56, 0.62, 0.48), 30, 0.2, 0.75)
    kopf = _mat('distelkopf', (0.48, 0.22, 0.52), (0.66, 0.34, 0.70), 40, 0.4, 0.6)
    stiel = _glatt('distelstiel', (0.42, 0.46, 0.34), 0.7)
    for k in range(rng.randint(2, 4)):
        t = rng.uniform(0, 6.3); base = Vector((math.cos(t) * 0.06, math.sin(t) * 0.06, 0)); h = rng.uniform(0.3, 0.5)
        top = base + Vector((rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), h))
        stange(N, base, top, 0.008, 0.005, stiel, 5)
        knolle(N, top, 0.03, 0.03, 0.035, kopf, seed + k, 0.4, 1, True)
        for j in range(3):
            z = h * (0.25 + 0.2 * j); a = rng.uniform(0, 6.3); p = base + (top - base) * (z / h)
            d = Vector((math.cos(a), math.sin(a), 0.3))
            N.poly([p, p + d * 0.12 + Vector((0, 0, 0.02)), p + d * 0.07 + Vector((-d.y, d.x, 0)) * 0.04], blatt_m)
    return obs + [N.fertig()]


def schnee(obs):
    """Schnee auf kleinen Dingen: nur oben und fleckig (B.schnee färbt bei dünnen Ästen alles weiß)."""
    for o in obs:
        for slot in o.material_slots:
            m = slot.material
            if not m or m.get('schnee'): continue
            m['schnee'] = 1
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
            nt.links.new(geo.outputs['Normal'], sep.inputs[0])
            n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; n.inputs['Detail'].default_value = 3
            nt.links.new(geo.outputs['Position'], n.inputs['Vector'])
            mr = nt.nodes.new('ShaderNodeMath'); mr.operation = 'MULTIPLY_ADD'
            nt.links.new(n.outputs['Fac'], mr.inputs[0]); mr.inputs[1].default_value = 0.5; nt.links.new(sep.outputs['Z'], mr.inputs[2])
            f = nt.nodes.new('ShaderNodeMapRange'); f.inputs['From Min'].default_value = 0.98; f.inputs['From Max'].default_value = 1.18
            nt.links.new(mr.outputs[0], f.inputs['Value'])
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
            nt.links.new(f.outputs[0], mix.inputs['Factor'])
            if src: nt.links.new(src, mix.inputs[6])
            else: mix.inputs[6].default_value = b.inputs['Base Color'].default_value
            mix.inputs[7].default_value = (0.86, 0.89, 0.94, 1)
            nt.links.new(mix.outputs[2], b.inputs['Base Color'])


# Im Spiel misst ein Meter knapp 14 Bildpunkte; in echter Größe wären Halme und Blüten nur Punkte. Darum etwas größer
# als in Wirklichkeit, wie die Figuren auch.
GROESSE = {'ast': 1.25, 'zweige': 1.4, 'laub': 1.25, 'nadelstreu': 1.25, 'steine': 1.5, 'fels': 1.2, 'gras': 1.7,
           'blumen': 1.7, 'farn': 1.4, 'pilze': 1.9, 'fliegenpilz': 1.9, 'maulwurf': 1.5, 'distel': 1.6}


# Name -> (Bauer, Fassungen). Fassungen: sommer (Grundbild), herbst, kahl (Winter ohne Schnee), winter (im Schnee)
DINGE = {
    'ast_1': (lambda v: ast(11, 1.4, v), ('sommer', 'kahl', 'winter')),
    'ast_2': (lambda v: ast(23, 1.0, v), ('sommer', 'kahl', 'winter')),
    'ast_3': (lambda v: ast(37, 0.75, v), ('sommer', 'kahl', 'winter')),
    'zweige_1': (lambda v: zweige(41, v), ('sommer', 'kahl')),
    'zweige_2': (lambda v: zweige(53, v), ('sommer', 'kahl')),
    'laub_1': (lambda v: laub(61, v), ('sommer', 'herbst', 'kahl')),
    'laub_2': (lambda v: laub(67, v, 0.45, 80), ('sommer', 'herbst', 'kahl')),
    'nadelstreu': (lambda v: nadelstreu(71, v), ('sommer',)),
    'steine_1': (lambda v: steine(81, v), ('sommer', 'winter')),
    'steine_2': (lambda v: steine(83, v, (3, 5), (0.08, 0.16)), ('sommer', 'winter')),
    'steine_3': (lambda v: steine(89, v, (8, 12), (0.03, 0.08)), ('sommer', 'winter')),
    'fels_1': (lambda v: fels(91, v), ('sommer', 'herbst', 'winter')),
    'fels_2': (lambda v: fels(97, v), ('sommer', 'herbst', 'winter')),
    'fels_moos': (lambda v: fels(101, v, moos=True), ('sommer', 'herbst', 'winter')),
    'gras_1': (lambda v: gras(111, v), ('sommer', 'herbst', 'kahl', 'winter')),
    'gras_2': (lambda v: gras(113, v, 0.16, 46, (0.2, 0.4)), ('sommer', 'herbst', 'kahl', 'winter')),
    'gras_trocken': (lambda v: gras(117, 'trocken', 0.14, 40, (0.18, 0.38)), ('sommer',)),
    'blumen_weiss': (lambda v: blumen(121, 'weiss'), ('sommer',)),
    'blumen_gelb': (lambda v: blumen(127, 'gelb'), ('sommer',)),
    'blumen_blau': (lambda v: blumen(131, 'blau'), ('sommer',)),
    'blumen_rot': (lambda v: blumen(137, 'rot'), ('sommer',)),
    'farn': (lambda v: farn(141, v), ('sommer', 'herbst')),
    'pilze': (lambda v: pilze(151, v), ('sommer',)),
    'fliegenpilz': (lambda v: pilze(157, v, rot=True), ('sommer',)),
    'maulwurf': (lambda v: maulwurf(161, v), ('sommer',)),
    'distel': (lambda v: distel(171, v), ('sommer',)),
}


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'bodenkram.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    for name, (bau, fassungen) in DINGE.items():
        if NUR and name not in NUR: continue
        for var in fassungen:
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            # Grasbüschel im Schnee: dürre Halme ragen heraus
            obs = bau('winter' if var == 'winter' and name.startswith('gras') else ('sommer' if var == 'winter' else var))
            if var == 'winter': schnee(obs)
            g = GROESSE.get(name.split('_')[0], 1.0)
            for o in obs: o.scale = (g, g, g); o.location = o.location * g
            sc, cam = B.szene(ZELLE, 0.05)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
            key = name + ('' if var == 'sommer' else '_' + var)
            sc.render.filepath = os.path.join(OUT, key + '.png')
            bpy.ops.render.render(write_still=True)
            meta[key] = {'fuss': [round(fx * ZELLE, 1), round((1 - fy) * ZELLE, 1)], 'zelle': ZELLE}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
