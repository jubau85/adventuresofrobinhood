# Warenbilder für alle Waren, die keine Vorlage haben (assets/waren): je Ware ein kleines Stillleben in Blender,
# gerendert wie die Bilder aus den Vorlagen (schräg von vorn oben, weiches Licht von links, durchsichtiger Grund).
#
#   /opt/blender-venv/bin/python tools/waren_baukasten.py <ausgabe-ordner> [name ...] [--px 512] [--samples 32]
#
# Ausgabe: <ordner>/<ware>.png (Kennung aus data.js GOODS). Verkleinern und als webp ablegen:
#   python3 -I tools/waren.py --bilder <ordner> assets/waren
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix, Euler, noise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(argv[0]); os.makedirs(OUT, exist_ok=True)
opt, nur, k = {'px': '512', 'samples': '32'}, [], 1
while k < len(argv):
    if argv[k].startswith('--'): opt[argv[k][2:]] = argv[k + 1]; k += 2
    else: nur.append(argv[k]); k += 1
PX, SAMPLES = int(opt['px']), int(opt['samples'])
HIER = os.path.dirname(os.path.abspath(__file__))


# ---------------------------------------------------------------- Grundlagen
def lin(h):
    if not isinstance(h, str): return tuple(h)
    h = h.lstrip('#'); return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
def mischen(a, b, t):
    a, b = lin(a), lin(b); return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
def dunkel(h, f): c = lin(h); return tuple(x * f for x in c)

def szene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False; sc.cycles.device = 'CPU'
    sc.render.film_transparent = True
    try: sc.cycles.film_transparent_glass = True
    except Exception: pass
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = PX; sc.render.resolution_percentage = 100
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1.0, 0.97, 0.92, 1); bg.inputs[1].default_value = 0.85
    l = bpy.data.lights.new('sonne', 'SUN'); l.energy = 3.0; l.angle = math.radians(8)
    o = bpy.data.objects.new('sonne', l); sc.collection.objects.link(o)
    o.rotation_euler = Vector((-0.55, -0.7, 1.0)).to_track_quat('Z', 'Y').to_euler()
    return sc

def link(o): bpy.context.scene.collection.objects.link(o); return o

def M(col='#888888', col2=None, rough=0.6, metal=0.0, var=0.3, nscale=8.0, bump=0.0008, bscale=60.0, stretch=(1, 1, 1),
      bstretch=None, vc=False, trans=0.0, ior=1.45, sss=0.0, sheen=0.0, coat=0.0, maserung=None, ringe=None, flach=False):
    """Principled-Material mit gemalter Farbschwankung (Rauschen), feiner Oberfläche (Bump) und wahlweise
    Holzmaserung (maserung = Skala, Fasern längs z des Objekts) oder Jahresringen (ringe = Skala).
    vc: Grundfarbe aus dem Eckpunkt-Attribut „farbe“ (mal Rauschen)."""
    m = bpy.data.materials.new('m'); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['IOR'].default_value = ior
    if trans: b.inputs['Transmission Weight'].default_value = trans
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.02, 0.012, 0.006)
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if coat: b.inputs['Coat Weight'].default_value = coat
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = nscale; nz.inputs['Detail'].default_value = 6
    L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.3; ramp.color_ramp.elements[1].position = 0.7
    if vc:
        ramp.color_ramp.elements[0].color = (0.82, 0.82, 0.82, 1); ramp.color_ramp.elements[1].color = (1.08, 1.08, 1.08, 1)
    else:
        c2 = lin(col2) if col2 else dunkel(col, 1 - var)
        ramp.color_ramp.elements[0].color = (*c2, 1); ramp.color_ramp.elements[1].color = (*lin(col), 1)
    L.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    farbe = ramp.outputs['Color']
    if vc:
        a = N.new('ShaderNodeVertexColor'); a.layer_name = 'farbe'
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        L.new(a.outputs['Color'], mx.inputs[6]); L.new(farbe, mx.inputs[7]); farbe = mx.outputs[2]
    if maserung or ringe:
        wv = N.new('ShaderNodeTexWave')
        if ringe: wv.wave_type = 'RINGS'; wv.rings_direction = 'SPHERICAL'; wv.inputs['Scale'].default_value = ringe
        else: wv.wave_type = 'BANDS'; wv.bands_direction = 'X'; wv.inputs['Scale'].default_value = maserung
        wv.inputs['Distortion'].default_value = 4; wv.inputs['Detail'].default_value = 3
        mw = N.new('ShaderNodeMapping')
        if not ringe: mw.inputs['Scale'].default_value = (1, 1, 0.08)     # Fasern längs z
        L.new(tc.outputs['Object'], mw.inputs['Vector']); L.new(mw.outputs['Vector'], wv.inputs['Vector'])
        r2 = N.new('ShaderNodeMapRange'); r2.inputs['To Min'].default_value = 0.72; r2.inputs['To Max'].default_value = 1.0
        L.new(wv.outputs['Fac'], r2.inputs['Value'])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        cc = N.new('ShaderNodeCombineColor')
        for ch in ('Red', 'Green', 'Blue'): L.new(r2.outputs['Result'], cc.inputs[ch])
        L.new(farbe, mx.inputs[6]); L.new(cc.outputs['Color'], mx.inputs[7]); farbe = mx.outputs[2]
    L.new(farbe, b.inputs['Base Color'])
    if bump and not flach:
        mb = N.new('ShaderNodeMapping'); mb.inputs['Scale'].default_value = bstretch or (1, 1, 1)
        L.new(tc.outputs['Object'], mb.inputs['Vector'])
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = bscale; n2.inputs['Detail'].default_value = 4
        L.new(mb.outputs['Vector'], n2.inputs['Vector'])
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.inputs['Distance'].default_value = bump
        L.new(n2.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def mesh_obj(name, verts, faces, mat=None, glatt=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = link(bpy.data.objects.new(name, me))
    if mat: me.materials.append(mat)
    for p in me.polygons: p.use_smooth = glatt
    return o

def bm_obj(name, bm, mat=None, glatt=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me))
    if mat: me.materials.append(mat)
    for p in me.polygons: p.use_smooth = glatt
    return o

def ico(name, sub=4, mat=None, glatt=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0); return bm_obj(name, bm, mat, glatt)

def gitter(name, nx, ny, mat=None):
    """Ebenes Gitter in x/y von -1 bis 1."""
    vs = [(-1 + 2 * i / nx, -1 + 2 * j / ny, 0) for j in range(ny + 1) for i in range(nx + 1)]
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    return mesh_obj(name, vs, fs, mat)

def lathe(name, prof, mat=None, seg=48, zu=False, flach_kappen=True):
    """Drehkörper um z aus dem Profil [(r, z), ...]; r = 0 gibt einen Pol. zu: Profil geschlossen (Ring)."""
    vs, fs, idx = [], [], []
    for r, z in prof:
        if r <= 1e-6: idx.append([len(vs)]); vs.append((0, 0, z))
        else:
            ring = []
            for i in range(seg):
                a = 2 * math.pi * i / seg; ring.append(len(vs)); vs.append((r * math.cos(a), r * math.sin(a), z))
            idx.append(ring)
    paare = list(zip(idx, idx[1:])) + ([(idx[-1], idx[0])] if zu else [])
    for A, B in paare:
        if len(A) == 1 and len(B) == 1: continue
        if len(A) == 1: fs += [(A[0], B[i], B[(i + 1) % seg]) for i in range(seg)]
        elif len(B) == 1: fs += [(A[i], B[0], A[(i + 1) % seg]) for i in range(seg)]
        else: fs += [(A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]) for i in range(seg)]
    o = mesh_obj(name, vs, fs, mat)
    if flach_kappen:
        for p in o.data.polygons:
            if len(p.vertices) == 3: p.use_smooth = False
    return o

def quader(name, sx, sy, sz, mat=None, bev=0.0, seg=2, loc=(0, 0, 0), rot=(0, 0, 0)):
    x, y, z = sx / 2, sy / 2, sz / 2
    vs = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    fs = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh_obj(name, vs, fs, mat, glatt=False)
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.limit_method = 'NONE'
        b.harden_normals = False
        for p in o.data.polygons: p.use_smooth = True
        try: o.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception: pass
    setze(o, loc, rot); return o

def setze(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot], 'XYZ')
    if scale: o.scale = scale
    return o

def stab(name, p0, p1, r0, r1=None, mat=None, seg=16, kappen=True):
    """Kegelstumpf von p0 nach p1."""
    p0, p1 = Vector(p0), Vector(p1); r1 = r0 if r1 is None else r1
    d = p1 - p0; L = d.length
    prof = ([(0, 0)] if kappen else []) + [(r0, 0), (r1, L)] + ([(0, L)] if kappen else [])
    o = lathe(name, prof, mat, seg)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.location = p0; return o

def kugel(name, r, mat=None, loc=(0, 0, 0), scale=(1, 1, 1), sub=3):
    o = ico(name, sub, mat); o.scale = tuple(r * s for s in scale); o.location = loc; return o

def zug(name, pfad, prof, mat=None, zu=False, normale=(0, 0, 1), glatt=True):
    """Querschnitt prof [(u, v), ...] (geschlossen) entlang pfad; u quer in der Ebene, v längs normale."""
    P = [Vector(p) for p in pfad]; n = len(P); Nn = Vector(normale).normalized()
    vs, fs, m = [], [], len(prof)
    for i in range(n):
        if zu: t = (P[(i + 1) % n] - P[i - 1])
        else: t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)])
        t.normalize(); s = t.cross(Nn).normalized(); v = s.cross(t).normalized()
        for u, w in prof: vs.append(P[i] + s * u + v * w)
    for i in range(n if zu else n - 1):
        j = (i + 1) % n
        for a in range(m):
            b = (a + 1) % m
            fs.append((i * m + a, i * m + b, j * m + b, j * m + a))
    if not zu:
        fs.append(tuple(range(m))[::-1]); fs.append(tuple((n - 1) * m + a for a in range(m)))
    return mesh_obj(name, vs, fs, mat, glatt)

def kreis(r, n=48, z=0.0, a0=0.0, a1=2 * math.pi, ebene='xy'):
    pts = []
    for i in range(n):
        a = a0 + (a1 - a0) * i / (n if a1 - a0 >= 2 * math.pi - 1e-6 else n - 1)
        c, s = r * math.cos(a), r * math.sin(a)
        pts.append((c, s, z) if ebene == 'xy' else (c, z, s) if ebene == 'xz' else (z, c, s))
    return pts

def rund(r, n=8): return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def rechteck(w, h): return [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]

def seil(name, pfad, r, mat, zu=False, normale=(0, 0, 1)): return zug(name, pfad, rund(r, 8), mat, zu, normale)

def sub(o, n=2):
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = n; s.render_levels = n; return o

def disp(o, staerke, groesse=0.3, art='CLOUDS'):
    t = bpy.data.textures.new('t', art); t.noise_scale = groesse
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = staerke; d.texture_coords = 'GLOBAL'; return o

def biegen(o, winkel, achse='Z'):
    d = o.modifiers.new('bg', 'SIMPLE_DEFORM'); d.deform_method = 'BEND'; d.angle = math.radians(winkel); d.deform_axis = achse; return o

def dicke(o, t, off=0.0):
    s = o.modifiers.new('so', 'SOLIDIFY'); s.thickness = t; s.offset = off; return o

def formen(o, fn):
    """fn(co) -> neue Lage oder (Lage, Farbe); Farbe als Eckpunkt-Attribut „farbe“."""
    me = o.data; at = None
    for v in me.vertices:
        r = fn(v.co.copy())
        if isinstance(r, tuple) and len(r) == 2 and not isinstance(r[0], float):
            p, c = r
            if at is None: at = me.color_attributes.new(name='farbe', type='FLOAT_COLOR', domain='POINT')
            at.data[v.index].color = (*lin(c), 1)
        else: p = r
        v.co = Vector(p)
    me.update(); return o

def faerben(o, fn):
    me = o.data; at = me.color_attributes.new(name='farbe', type='FLOAT_COLOR', domain='POINT')
    for v in me.vertices: at.data[v.index].color = (*lin(fn(v.co.copy(), v.normal.copy())), 1)
    return o

def auf_boden(objs=None):
    """Alles so verschieben, dass der tiefste Punkt auf z = 0 liegt."""
    pts = punkte()
    zmin = min(p.z for p in pts)
    for o in (objs or [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE') and o.parent is None]):
        o.location.z -= zmin

def punkte():
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in bpy.context.scene.objects:
        if o.type not in ('MESH', 'CURVE'): continue
        oe = o.evaluated_get(dg); me = oe.to_mesh(); mw = oe.matrix_world
        pts += [mw @ v.co for v in me.vertices]; oe.to_mesh_clear()
    return pts

def kamera(sc, hoehe=22, dreh=-22):
    el, az = math.radians(hoehe), math.radians(dreh)
    c = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    f = -c; r = f.cross(Vector((0, 0, 1))).normalized(); u = r.cross(f)
    pts = punkte()
    xs = [p.dot(r) for p in pts]; ys = [p.dot(u) for p in pts]; ds = [p.dot(c) for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    gr = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.08
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = gr; cam.clip_end = 1000
    o = link(bpy.data.objects.new('cam', cam)); sc.camera = o
    o.location = r * cx + u * cy + c * (max(ds) + 5)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = f.to_track_quat('-Z', 'Y')

def rnd(seed): random.seed(seed); return random


# ---------------------------------------------------------------- Werkstoffe (je Bild neu, die Szene wird geleert)
def holz(col='#8a6236', grob=1.0): return M(col, rough=0.75, var=0.25, nscale=5, maserung=40 / grob, bump=0.0006, bscale=200, bstretch=(1, 1, 0.1))
def eisen(col='#4a4744', rost=0.0): return M(col, col2='#6a4a32' if rost else None, rough=0.55, metal=0.85, var=0.35, nscale=14, bump=0.0004, bscale=150)
def ton(col='#b5583a'): return M(col, rough=0.85, var=0.15, nscale=10, bump=0.0004, bscale=180)
def leder(col='#6b3f22'): return M(col, rough=0.55, var=0.3, nscale=9, bump=0.0003, bscale=400, coat=0.1)
def stoff(col, bs=700): return M(col, rough=0.9, var=0.2, nscale=6, bump=0.00025, bscale=bs, sheen=0.4)
def schnur(col='#b89a62'): return M(col, rough=0.9, var=0.2, nscale=30, bump=0.0002, bscale=600)


# ---------------------------------------------------------------- Bauteile
def fass(name, r, h, mat, reif, offen=False, fuellung=None, dauben=16):
    """Fass mit Bauch, Dauben (Eckpunktfarbe), drei Paar Reifen."""
    n = 14
    prof = [(0, 0), (r * 0.82, 0)] + [(r * (0.82 + 0.18 * math.sin(math.pi * i / n)), h * i / n) for i in range(n + 1)]
    if offen:
        prof += [(r * 0.82 - 0.012, h), (r * 0.82 - 0.012, h * 0.92)] + [(0, h * 0.92)]
    else:
        prof += [(r * 0.8, h - 0.004), (0, h - 0.004)]
    o = lathe(name, prof, mat, seg=96)
    def f(c, nrm):
        a = math.atan2(c.y, c.x) % (2 * math.pi); i = int(a / (2 * math.pi / dauben)); fr = a / (2 * math.pi / dauben) - i
        hell = 0.86 + 0.24 * ((i * 7919) % 13) / 13
        rand_ = 0.55 if (fr < 0.06 or fr > 0.94) and abs(c.z - h / 2) < h * 0.499 and math.hypot(c.x, c.y) > r * 0.75 else 1.0
        return tuple(x * hell * rand_ for x in (0.75, 0.75, 0.75))
    faerben(o, f)
    for z0 in (0.06, 0.2, 0.8, 0.94):
        z = h * z0; rr = r * (0.82 + 0.18 * math.sin(math.pi * z0)) + 0.002
        lathe(name + 'r', [(rr, z - 0.008), (rr + 0.004, z - 0.008), (rr + 0.004, z + 0.008), (rr, z + 0.008)], reif, seg=96, zu=True, flach_kappen=False)
    if offen and fuellung:
        lathe(name + 'f', [(0, h * 0.9), (r * 0.82 - 0.012, h * 0.9)], fuellung, seg=96)
    return o

def rolle(name, mat, laenge, r0, r1, windungen, zunge=0.0, dick_=0.002):
    """Gerollte Bahn (Leder, Pergament, Seide): Spirale um die x-Achse, außen als Zunge flach zum Betrachter (-y)."""
    n = int(48 * windungen); amax = 2 * math.pi * windungen
    pts = []
    for i in range(n + 1):
        t = i / n; a = amax * t - amax - math.pi / 2       # endet unten (Winkel -90°)
        r = r0 + (r1 - r0) * t
        pts.append((-r * math.cos(a), r * math.sin(a)))
    if zunge:
        ey, ez = pts[-1]
        for i in range(1, 9): pts.append((ey - zunge * i / 8, ez))
    vs, fs = [], []
    m = 12
    for j in range(m + 1):
        x = -laenge / 2 + laenge * j / m
        for y, z in pts: vs.append((x, y, z))
    w = len(pts)
    for j in range(m):
        for i in range(w - 1): fs.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    o = mesh_obj(name, vs, fs, mat); dicke(o, dick_); return o

def schale(name, r, h, mat, wand=0.008, seg=48):
    prof = [(0, 0), (r * 0.45, 0), (r * 0.45, 0.006)]
    n = 10
    for i in range(n + 1):
        t = i / n; prof.append((r * 0.45 + (r - r * 0.45) * math.sin(t * math.pi / 2), 0.006 + (h - 0.006) * (1 - math.cos(t * math.pi / 2))))
    prof += [(r - wand, h)]
    for i in range(n, -1, -1):
        t = i / n; prof.append((max(0.0, (r - wand) * math.sin(t * math.pi / 2) * 0.98), wand + (h - wand) * (1 - math.cos(t * math.pi / 2)) if t > 0 else wand))
    prof.append((0, wand))
    return lathe(name, prof, mat, seg, flach_kappen=False)

def haufen(name, n, mach, mitte, rx, ry, hz, rng, unten=0.0):
    """n Dinge zu einem Haufen (Kuppel) häufen; mach(i) baut ein Ding und gibt es zurück."""
    for i in range(n):
        while True:
            x, y = rng.uniform(-1, 1), rng.uniform(-1, 1)
            if x * x + y * y <= 1: break
        top = hz * max(0.0, 1 - (x * x + y * y)) ** 0.7
        o = mach(i)
        o.location = (mitte[0] + x * rx, mitte[1] + y * ry, mitte[2] + unten + rng.uniform(0, 1) * top)
        o.rotation_mode = 'XYZ'
        o.rotation_euler = (rng.uniform(0, 6.28), rng.uniform(0, 6.28), rng.uniform(0, 6.28))


# ---------------------------------------------------------------- Waren
def w_brot():
    m = M(vc=True, rough=0.75, nscale=9, bump=0.0018, bscale=110)
    def laib(name, sx, sy, sz, schnitte):
        o = ico(name, 6, m)
        def f(c):
            x, y, z = c.x, c.y, c.z
            u = z
            if z < -0.3: z = -0.3 + (z + 0.3) * 0.25
            farbe = mischen('#c98d48', '#9a5424', max(0.0, u) ** 0.8)
            if u < -0.2: farbe = mischen('#c98d48', '#d9b07a', min(1, (-0.2 - u) * 3))
            tief = 0.0
            for d, lang in schnitte(x, y):
                if d < 0.085 and lang and u > 0.35:
                    k = (1 - d / 0.085) ** 1.4; tief = max(tief, k)
            if tief > 0: z -= 0.16 * tief; farbe = mischen(farbe, '#ecd7a6', min(1, tief * 1.6))
            if noise.noise(Vector((x, y, z)) * 4.0) > 0.3 and u > 0.3: farbe = mischen(farbe, '#efe5d0', 0.35)
            return (Vector((x * sx, y * sy, z * sz)), farbe)
        formen(o, f); return o
    a = laib('rund', 0.125, 0.125, 0.075, lambda x, y: [(abs(x), abs(y) < 0.62), (abs(y), abs(x) < 0.62)])
    setze(a, (0.07, -0.07, 0), (0, 0, 20))
    b = laib('lang', 0.21, 0.085, 0.07, lambda x, y: [(abs((x - k) - 0.45 * y), abs(y) < 0.7) for k in (-0.5, 0.0, 0.5)])
    setze(b, (-0.07, 0.09, 0), (0, 0, 28))
    auf_boden()

def fisch(name, L=0.22, H=0.05, rueck='#33505e', bauch='#e4e8e6'):
    """Hering von der Seite (flach in x/z, Kopf bei -x)."""
    m = M(vc=True, rough=0.3, metal=0.45, nscale=20, bump=0.00015, bscale=500)
    o = ico(name, 4, m)
    def f(c):
        t = (c.x + 1) / 2
        h = max(0.07, math.sin(math.pi * min(1.0, 0.06 + t * 1.02)) ** 0.75) * H
        w = h * 0.36
        z = c.z * h - 0.15 * h * (t - 0.4) ** 2
        u = c.z
        col = mischen(bauch, '#9fb2ba', max(0.0, min(1, (u + 0.1) * 2)))
        if u > 0.4: col = mischen('#9fb2ba', rueck, min(1, (u - 0.4) * 2.5))
        if abs(t - 0.2) < 0.018 and abs(u) < 0.8: col = mischen(col, '#6a7a80', 0.6)
        return (Vector((c.x * L / 2, c.y * w, z)), col)
    formen(o, f)
    fm = M('#aab4b4', rough=0.4, metal=0.3)
    x1 = L / 2 - 0.004
    mesh_obj(name + 's', [(x1, 0, 0.006), (x1 + 0.045, 0, 0.03), (x1 + 0.03, 0, 0.0), (x1 + 0.045, 0, -0.03), (x1, 0, -0.006)], [(0, 1, 2, 3, 4)], fm).parent = o
    mesh_obj(name + 'r', [(-0.01, 0, H * 0.78), (0.03, 0, H * 0.8), (0.002, 0, H * 1.2)], [(0, 1, 2)], fm).parent = o
    for sg in (1, -1):
        e = kugel(name + 'a', 0.0065, M('#0c0c0e', rough=0.1), (-L / 2 + 0.024, sg * H * 0.2, H * 0.12), (1, 0.4, 1)); e.parent = o
        e2 = kugel(name + 'w', 0.0095, M('#d8dcd6', rough=0.3, metal=0.4), (-L / 2 + 0.024, sg * H * 0.17, H * 0.12), (1, 0.4, 1)); e2.parent = o
    return o

def w_hering():
    fass('fass', 0.13, 0.17, holz('#9a7448'), eisen('#3e3c3a'), offen=True, fuellung=M('#6e7a6c', rough=0.15, coat=0.6))
    rng = rnd(3)
    for i in range(7):
        a = 2 * math.pi * i / 7
        f_ = fisch('fo%d' % i, 0.2, 0.045)
        f_.location = (math.cos(a) * 0.05, math.sin(a) * 0.05, 0.17 * 0.9 + 0.012)
        f_.rotation_euler = (math.radians(90), 0, a + math.pi)
    for i, (x, rz, rx) in enumerate([(-0.06, 12, -18), (0.07, -8, -24)]):
        f_ = fisch('fv%d' % i, 0.24, 0.055)
        setze(f_, (x, -0.17 - i * 0.02, 0.03), (rx, 0, rz))
    auf_boden()

def krug(name, mat, h=0.26, r=0.09, hals=0.035, henkel=True, henkelmat=None):
    n = 16; prof = [(0, 0), (r * 0.62, 0), (r * 0.62, 0.006)]
    for i in range(1, n + 1):
        t = i / n; z = h * t
        if t < 0.62: rr = r * (0.62 + 0.38 * math.sin(math.pi * t / 0.62 * 0.62 / 0.62 * 0.85 + 0.25))
        else: s = (t - 0.62) / 0.38; rr = r * (0.95 - 0.95 * s) + hals * s * 1.0 + (0.012 if t > 0.96 else 0)
        prof.append((max(rr, hals), z))
    prof += [(hals - 0.006, h), (hals - 0.006, h - 0.03), (0, h - 0.03)]
    o = lathe(name, prof, mat, 64)
    if henkel:
        pts = [(r * 0.9 + 0.045 * math.sin(math.pi * t) , 0, h * (0.82 - 0.42 * t)) for t in [i / 14 for i in range(15)]]
        pts = [(hals + 0.005 + (x - hals) * 1.0, y, z) for x, y, z in pts]
        zug(name + 'h', pts, [(-0.007, -0.012), (0.007, -0.012), (0.007, 0.012), (-0.007, 0.012)], henkelmat or mat, normale=(0, 1, 0))
    return o

def w_met():
    glasur = M('#8a5226', col2='#5e3416', rough=0.25, coat=0.6, nscale=6, var=0.4)
    krug('krug', glasur, 0.3, 0.1, 0.034)
    stab('korken', (0, 0, 0.29), (0, 0, 0.325), 0.03, 0.033, M('#a8865a', rough=0.9, bump=0.0004, bscale=300))
    # Trinkhorn mit Silberbeschlag davor
    h = stab('horn', (0, 0, 0), (0, 0, 0.34), 0.046, 0.007, None, seg=32)
    faerben(h, lambda c, n: mischen('#e2cfa4', '#3a2616', min(1.0, c.z / 0.34) ** 0.8))
    h.data.materials.append(M(vc=True, rough=0.3, coat=0.5, nscale=3))
    h.rotation_mode = 'XYZ'; sub(h, 1); biegen(h, 75, 'X')
    s = lathe('beschlag', [(0.0465, 0.0), (0.0495, 0.0), (0.0495, 0.016), (0.0465, 0.016)], M('#cfcfd4', rough=0.22, metal=1), 32, zu=True)
    s.parent = h
    setze(h, (0.2, -0.12, 0.05), (0, 92, -25))
    auf_boden()

def w_honig():
    topf = M('#d4c08e', col2='#a88a58', rough=0.35, coat=0.4, nscale=7)
    prof = [(0, 0), (0.07, 0), (0.07, 0.004)] + [(0.07 + 0.035 * math.sin(math.pi * t), 0.004 + 0.15 * t) for t in [i / 12 for i in range(1, 13)]]
    prof += [(0.076, 0.165), (0.066, 0.165), (0.066, 0.135), (0, 0.135)]
    lathe('topf', prof, topf, 64)
    honig = M('#d98a12', col2='#a8560a', rough=0.08, coat=1.0, sss=0.3, nscale=4)
    lathe('honig', [(0, 0.14), (0.072, 0.14)], honig, 64)
    # Honiglöffel aus Holz, mit Honig benetzt
    d = holz('#b08350')
    stab('stiel', (0.02, 0.01, 0.12), (0.075, 0.06, 0.33), 0.006, 0.005, d)
    kopf = lathe('kopf', [(0, 0), (0.014, 0)] + sum(([(0.016, 0.006 * i + 0.002), (0.012, 0.006 * i + 0.004)] for i in range(6)), []) + [(0.014, 0.04), (0, 0.04)], honig, 32)
    kopf.rotation_mode = 'QUATERNION'; kopf.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((0.055, 0.05, 0.21)).normalized())
    kopf.location = (0.012, 0.0, 0.105)
    # Tropfen über den Rand
    for i, a in enumerate((-1.9, -1.4)):
        x, y = math.cos(a) * 0.072, math.sin(a) * 0.072
        kugel('tropfen%d' % i, 0.009, honig, (x, y, 0.155 - i * 0.02), (0.8, 0.8, 2.4))
    auf_boden()

def w_oel():
    tonm = ton('#b86a42')
    prof = [(0, 0), (0.03, 0), (0.035, 0.015), (0.05, 0.04)]
    for i in range(1, 15):
        t = i / 14; prof.append((0.05 + 0.1 * math.sin(math.pi * (0.1 + 0.85 * t)) ** 0.9 * (1 - 0.3 * t), 0.04 + 0.32 * t))
    prof += [(0.05, 0.38), (0.042, 0.43), (0.05, 0.445), (0.04, 0.445), (0.034, 0.42), (0, 0.42)]
    a = lathe('amphore', prof, tonm, 64)
    faerben(a, lambda c, n: mischen('#b86a42', '#5a3a22', 0.7) if c.z > 0.4 or (c.z > 0.33 and math.atan2(c.y, c.x) < -1.2 and math.atan2(c.y, c.x) > -1.9) else '#b86a42')
    a.data.materials.clear(); a.data.materials.append(M(vc=True, rough=0.85, nscale=10, bump=0.0004, bscale=180))
    for sg in (1, -1):
        pts = [(sg * (0.045 + 0.06 * math.sin(math.pi * t)), 0, 0.42 - 0.1 * t) for t in [i / 12 for i in range(13)]]
        zug('henkel', pts, [(-0.008, -0.012), (0.008, -0.012), (0.008, 0.012), (-0.008, 0.012)], tonm, normale=(0, 1, 0))
    oliv = M('#3e4a22', col2='#2a2016', rough=0.25, coat=0.5, nscale=8, var=0.5)
    for i, (x, y) in enumerate([(0.1, -0.12), (0.125, -0.1), (0.085, -0.095), (0.14, -0.13)]):
        kugel('olive%d' % i, 0.011, oliv, (x, y, 0.009), (1.35, 1, 1))
    zweig = M('#5a4a30', rough=0.8)
    stab('zweig', (0.02, -0.16, 0.004), (0.2, -0.17, 0.006), 0.003, 0.0015, zweig, seg=8)
    blatt = M('#7f8f62', col2='#5a6a42', rough=0.6)
    for i in range(7):
        x = 0.04 + i * 0.024; sg = 1 if i % 2 else -1
        b = kugel('blatt%d' % i, 1, blatt, (x + 0.01, -0.165 + sg * 0.018, 0.008), (0.024, 0.006, 0.002))
        b.rotation_euler = (0, 0, sg * 0.7)
    auf_boden()

def barren(name, l, b, h, mat, schraeg=0.25, loc=(0, 0, 0), rot=(0, 0, 0)):
    x, y, k = l / 2, b / 2, schraeg
    vs = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x * (1 - k), -y * (1 - k), h), (x * (1 - k), -y * (1 - k), h), (x * (1 - k), y * (1 - k), h), (-x * (1 - k), y * (1 - k), h)]
    fs = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh_obj(name, vs, fs, mat, glatt=False)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = min(l, b, h) * 0.12; bv.segments = 3; bv.limit_method = 'NONE'
    for p in o.data.polygons: p.use_smooth = True
    setze(o, loc, rot); return o

def w_zinn():
    m = M('#c4c6c2', col2='#8e918c', rough=0.32, metal=1.0, nscale=10, var=0.3, bump=0.0004, bscale=120)
    for i, (x, y, z, r) in enumerate([(-0.07, 0, 0, 4), (0.07, 0, 0, -3), (0, 0.0, 0.045, 88), (0.0, -0.13, 0, 12)]):
        barren('zinn%d' % i, 0.13, 0.065, 0.042, m, 0.18, (x, y, z), (0, 0, r))
    auf_boden()

def w_silber():
    m = M('#dcdce0', col2='#a8a8b0', rough=0.18, metal=1.0, nscale=10, var=0.25, bump=0.0002, bscale=160)
    barren('s1', 0.12, 0.05, 0.026, m, 0.15, (0, 0.03, 0), (0, 0, 8))
    barren('s2', 0.12, 0.05, 0.026, m, 0.15, (0.005, 0.03, 0.026), (0, 0, -6))
    rng = rnd(7)
    muenze = M('#d2d2d6', col2='#9a9aa2', rough=0.25, metal=1.0, nscale=30, var=0.3)
    for i in range(9):
        lathe('m%d' % i, [(0, 0), (0.0115, 0), (0.0115, 0.0018), (0, 0.0018)], muenze, 32)
        o = bpy.context.scene.objects[-1] if False else None
    obs = [o for o in bpy.context.scene.objects if o.name.startswith('m') and o.type == 'MESH']
    for i, o in enumerate(obs):
        if i < 5: o.location = (0.09 + rng.uniform(-0.002, 0.002), -0.06, 0.0019 * i)
        else: o.location = (rng.uniform(-0.08, 0.04), rng.uniform(-0.11, -0.07), 0.001); o.rotation_euler = (rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), 0)
    auf_boden()

def w_kupfer():
    m = M('#c06a3c', col2='#8a4a2a', rough=0.35, metal=0.95, nscale=7, var=0.0, bump=0.001, bscale=40)
    m2 = M('#a65a34', col2='#6a3a24', rough=0.5, metal=0.85, nscale=9, bump=0.0012, bscale=45)
    for i, (loc, rot, mm) in enumerate([((0.0, 0.03, 0), (0, 0, 0), m2), ((-0.02, 0.02, 0.03), (8, -6, 0), m), ((0.06, -0.08, 0.07), (72, 0, 18), m2)]):
        o = lathe('k%d' % i, [(0, 0)] + [(0.085 * math.sin(math.pi / 2 * t), 0.035 * (1 - math.cos(math.pi / 2 * t))) for t in [j / 8 for j in range(1, 9)]] + [(0.082, 0.04), (0, 0.042)], mm, 48)
        disp(sub(o, 1), 0.006, 0.02)
        for p in o.data.polygons: p.use_smooth = True
        setze(o, loc, rot)
    auf_boden()

def w_stahl():
    m = M('#7c8794', col2='#4e5560', rough=0.22, metal=1.0, nscale=12, var=0.3, bump=0.0002, bscale=200)
    for i, (y, z) in enumerate([(-0.022, 0), (0, 0), (0.022, 0), (-0.011, 0.02), (0.011, 0.02), (0, 0.04)]):
        quader('s%d' % i, 0.5, 0.019, 0.019, m, 0.002, 2, (0.01 * (i % 3) - 0.01, y, z + 0.0095))
    draht = eisen('#3a3836')
    for x in (-0.15, 0.15):
        zug('d', [(x, 0.036 * math.cos(a), 0.025 + 0.034 * math.sin(a)) for a in [2 * math.pi * i / 32 for i in range(32)]], rund(0.0022, 6), draht, zu=True, normale=(1, 0, 0))
    auf_boden()

def w_flachs():
    rng = rnd(11)
    farben = [M(c, rough=0.8, var=0.15, nscale=40, bump=0.0001, bscale=400) for c in ('#c9ab62', '#b8964e', '#d6bd7a')]
    alle = []
    for i in range(150):
        a, r = rng.uniform(0, 6.28), 0.045 * math.sqrt(rng.uniform(0, 1))
        bx, by = math.cos(a) * r, math.sin(a) * r
        unten = (bx * 1.3, by * 1.3, 0)
        mitte = (bx * 0.55, by * 0.55, 0.28)
        oben = (bx * 2.4 + rng.uniform(-0.02, 0.02), by * 2.4 + rng.uniform(-0.02, 0.02), 0.62 + rng.uniform(-0.04, 0.03))
        mm = farben[i % 3]
        alle.append(stab('h', unten, mitte, 0.0022, 0.0022, mm, 5, False))
        alle.append(stab('h', mitte, oben, 0.0022, 0.0014, mm, 5, False))
        if i % 3 == 0: alle.append(kugel('k', 0.0045, farben[1], oben, (1, 1, 1.2), 1))
    band = schnur('#a88a52')
    for z in (0.26, 0.3):
        seil('band', kreis(0.027, 24, z), 0.004, band, zu=True)
    auf_boden()

def w_haeute():
    holz_ = holz('#7a5a38')
    stab('stange', (-0.32, 0, 0.5), (0.32, 0, 0.5), 0.018, 0.018, holz_)
    for x in (-0.3, 0.3):
        stab('bein1', (x, -0.12, 0), (x, 0, 0.52), 0.014, 0.012, holz_)
        stab('bein2', (x, 0.12, 0), (x, 0, 0.52), 0.014, 0.012, holz_)
    for k, (x0, col, col2) in enumerate([(-0.11, '#c9a47a', '#a07a52'), (0.12, '#9a6e46', '#6e4a2c')]):
        o = gitter('haut%d' % k, 30, 50)
        def f(c, x0=x0, k=k, col=col, col2=col2):
            u, s = c.x, (c.y + 1) / 2                  # s = 0 vorn unten, 1 hinten unten
            breite = 0.15 * (1 + 0.12 * math.sin(s * 9 + k)) + 0.03 * noise.noise(Vector((0, s * 6, k)))
            # Beine an den Ecken der Haut
            bein = max(0.0, 1 - abs(s - 0.08) / 0.08) + max(0.0, 1 - abs(s - 0.92) / 0.08)
            breite *= (1 + 0.35 * bein * (abs(u) > 0.6))
            x = x0 + u * breite
            lang = 0.92
            if s < 0.5:
                d = (0.5 - s) * lang; y, z = -0.024 - 0.01 * d, 0.5 + 0.02 - d * 0.95
            else:
                d = (s - 0.5) * lang; y, z = 0.024 + 0.01 * d, 0.5 + 0.02 - d * 0.95
            if abs(s - 0.5) < 0.04: a = (s - 0.5) / 0.04 * math.pi / 2; y, z = 0.024 * math.sin(a), 0.5 + 0.02 * math.cos(a)
            z += 0.01 * math.sin(u * 7 + s * 13)
            fl = noise.noise(Vector((u * 2, s * 4, k * 3)))
            return (Vector((x, y, z)), mischen(col, col2, max(0.0, min(1, 0.5 + fl))))
        formen(o, f); dicke(o, 0.006)
        o.data.materials.append(M(vc=True, rough=0.8, nscale=12, bump=0.0004, bscale=200))
    auf_boden()

def w_farbstoff():
    schale('schale', 0.14, 0.065, holz('#9c7448'))
    blau = M('#2f56a0', col2='#1e3a78', rough=0.95, nscale=20, bump=0.001, bscale=90)
    o = ico('pulver', 4, blau); o.scale = (0.125, 0.125, 0.045); o.location = (0, 0, 0.055); disp(o, 0.004, 0.02)
    ball = M('#3c5068', col2='#24303e', rough=0.9, nscale=14, bump=0.002, bscale=60)
    for i, (x, y) in enumerate([(0.17, -0.08), (0.21, -0.02), (0.13, -0.15)]):
        b = kugel('ball%d' % i, 0.036, ball, (x, y, 0.034), (1, 1, 0.92)); disp(b, 0.004, 0.015)
    rot = M('#9a3220', col2='#5e1a10', rough=0.7, nscale=20, bump=0.0004, bscale=200)
    rng = rnd(5)
    for i in range(5):
        x0, y0 = rng.uniform(-0.2, -0.07), rng.uniform(-0.17, -0.09)
        pts = []
        for j in range(9):
            t = j / 8; pts.append((x0 + 0.13 * t * math.cos(i), y0 + 0.13 * t * math.sin(i) * 0.4 + 0.01 * math.sin(t * 9 + i), 0.006 + 0.004 * math.sin(t * 5 + i)))
        seil('wurzel%d' % i, pts, 0.006 - 0.0008 * (i % 3), rot)
    auf_boden()

def w_leder():
    l = leder('#7a4a26')
    rolle('rolle', l, 0.34, 0.01, 0.065, 5, 0.17, 0.003)
    riemen = leder('#3e2414')
    for x in (-0.1, 0.1):
        zug('riemen', [(x, 0.069 * math.cos(a), 0.069 * math.sin(a)) for a in [2 * math.pi * i / 40 for i in range(40)]], rechteck(0.022, 0.003), riemen, zu=True, normale=(1, 0, 0))
    auf_boden()

def w_seide():
    s = M('#6a2a7c', col2='#3e1448', rough=0.22, var=0.0, nscale=4, sheen=1.0, coat=0.3, bump=0.0001, bscale=900)
    rolle('rolle', s, 0.36, 0.012, 0.055, 6, 0.2, 0.0016)
    gold = M('#d6a64a', rough=0.3, metal=1.0)
    for x in (-0.13, 0.13):
        zug('borte', [(x, 0.0565 * math.cos(a), 0.0565 * math.sin(a)) for a in [2 * math.pi * i / 48 for i in range(48)]], rechteck(0.018, 0.002), gold, zu=True, normale=(1, 0, 0))
    auf_boden()

def w_leinen():
    # Gebleichte Leinenbahnen, gefaltet und gestapelt, kreuzweise verschnürt; daneben eine angefangene Rolle
    farben = ['#ebe4d2', '#ddd3bb', '#f1ebdb', '#e2d9c3']
    for i, w in enumerate((0, 3, -2, 4)):
        quader('lage%d' % i, 0.25, 0.16, 0.026, stoff(farben[i], 1100), bev=0.011, seg=4, loc=(0.0, 0.0, 0.013 + i * 0.027), rot=(0, 0, w))
    sch = schnur('#9a7a48')
    hz = 0.013 + 1.5 * 0.027
    zug('s1', [(0.128 * math.cos(a), 0, hz + 0.058 * math.sin(a)) for a in [2 * math.pi * i / 48 for i in range(48)]], rund(0.0022, 6), sch, zu=True, normale=(0, 1, 0))
    zug('s2', [(0, 0.083 * math.cos(a), hz + 0.058 * math.sin(a)) for a in [2 * math.pi * i / 48 for i in range(48)]], rund(0.0022, 6), sch, zu=True, normale=(1, 0, 0))
    r = rolle('rolle', stoff('#e6dec9', 1100), 0.3, 0.012, 0.045, 5, 0.16, 0.0016)
    setze(r, (0.03, -0.15, 0.046), (0, 0, 6))
    auf_boden()

def w_pergament():
    p = M('#ead7a8', col2='#c4a46a', rough=0.7, nscale=6, var=0.0, bump=0.0003, bscale=120)
    a = rolle('r1', p, 0.3, 0.006, 0.03, 3, 0.0, 0.0012); setze(a, (0, 0.03, 0), (0, 0, 8))
    b = rolle('r2', p, 0.26, 0.006, 0.026, 3, 0.0, 0.0012); setze(b, (0.02, -0.02, 0.05), (0, 0, -14))
    blatt = gitter('blatt', 20, 20, p); blatt.scale = (0.16, 0.11, 1); blatt.location = (0.05, -0.12, -0.03)
    formen(blatt, lambda c: Vector((c.x, c.y, 0.02 * (c.y + 1) ** 2 * 0.2 + 0.006 * (c.x ** 2))))
    dicke(blatt, 0.001)
    rot = M('#9a1e18', rough=0.4, coat=0.5)
    zug('band', [(0.0, 0.03 + 0.0315 * math.cos(a), 0.0315 * math.sin(a)) for a in [2 * math.pi * i / 40 for i in range(40)]], rechteck(0.012, 0.0015), rot, zu=True, normale=(1, 0, 0))
    sg = lathe('siegel', [(0, 0), (0.02, 0), (0.021, 0.004), (0.017, 0.007), (0, 0.007)], rot, 32)
    setze(sg, (0.1, -0.12, -0.025), (0, 0, 0)); disp(sub(sg, 1), 0.001, 0.005)
    auf_boden()

def w_papier():
    rng = rnd(9)
    for i in range(18):
        p = M(['#f1ead6', '#ece3cc', '#f4eedf'][i % 3], rough=0.85, nscale=10, var=0.06, bump=0.0001, bscale=300)
        b = gitter('b%d' % i, 6, 6, p); b.scale = (0.15, 0.105, 1)
        b.location = (rng.uniform(-0.004, 0.004), rng.uniform(-0.004, 0.004), i * 0.0024)
        b.rotation_euler = (0, 0, rng.uniform(-0.04, 0.04))
        formen(b, lambda c: Vector((c.x, c.y, 0.002 * noise.noise(Vector((c.x * 3, c.y * 3, i))))))
        dicke(b, 0.0016)
    sch = schnur('#a07c4a')
    zug('s1', [(0.16 * math.cos(a), 0, 0.022 + 0.025 * math.sin(a)) for a in [2 * math.pi * i / 40 for i in range(40)]], rund(0.002, 6), sch, zu=True, normale=(0, 1, 0))
    zug('s2', [(0, 0.115 * math.cos(a), 0.022 + 0.025 * math.sin(a)) for a in [2 * math.pi * i / 40 for i in range(40)]], rund(0.002, 6), sch, zu=True, normale=(1, 0, 0))
    auf_boden()

def w_kerzen():
    w = M('#e6c46a', col2='#cfa648', rough=0.4, sss=0.5, nscale=6, bump=0.0002, bscale=200)
    docht = M('#1c1816', rough=0.9)
    for i in range(7):
        if i < 6: a = 2 * math.pi * i / 6; x, y = math.cos(a) * 0.024, math.sin(a) * 0.024
        else: x, y = 0, 0
        stab('k%d' % i, (x, y, 0), (x * 1.08, y * 1.08, 0.3), 0.0125, 0.0105, w, 24)
        stab('d%d' % i, (x * 1.08, y * 1.08, 0.299), (x * 1.08 + 0.002, y * 1.08, 0.315), 0.0016, 0.0012, docht, 6)
    sch = schnur('#8a6a3e')
    seil('band', kreis(0.0385, 32, 0.15), 0.003, sch, zu=True)
    k = stab('liegend', (0, 0, 0), (0.3, 0, 0), 0.012, 0.01, w, 24); setze(k, (-0.1, -0.07, 0.012), (0, 0, 12))
    auf_boden()

def w_glas():
    g = M('#8fbf8e', rough=0.06, trans=1.0, ior=1.5, var=0.0)
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin('#c4e4bc'), 1)
    prof = [(0, 0.004), (0.035, 0), (0.04, 0.004)]
    for i in range(1, 11):
        t = i / 10; prof.append((0.04 + 0.045 * math.sin(math.pi * t * 0.8), 0.004 + 0.12 * t))
    prof += [(0.03, 0.15), (0.016, 0.2), (0.015, 0.29), (0.02, 0.3), (0.013, 0.3), (0.012, 0.29), (0.012, 0.2), (0.026, 0.15)]
    for i in range(10, 0, -1):
        t = i / 10; prof.append((0.036 + 0.045 * math.sin(math.pi * t * 0.8), 0.008 + 0.12 * t))
    prof += [(0.03, 0.01), (0, 0.016)]
    lathe('flasche', prof, g, 64, flach_kappen=False)
    bp = [(0, 0), (0.03, 0), (0.033, 0.006)] + [(0.033 + 0.012 * t, 0.006 + 0.13 * t) for t in [i / 6 for i in range(1, 7)]]
    bp += [(0.041, 0.136)] + [(0.029 + 0.012 * t, 0.012 + 0.124 * t) for t in [i / 6 for i in range(6, -1, -1)]] + [(0, 0.012)]
    b = lathe('becher', bp, g, 64, flach_kappen=False); b.location = (0.1, -0.06, 0)
    for j in range(3):
        for i in range(6):
            a = 2 * math.pi * (i + j * 0.5) / 6
            r = 0.035 + 0.012 * (0.03 + 0.035 * j) / 0.136
            kugel('nuppe', 0.0055, g, (0.1 + math.cos(a) * (r + 0.006), -0.06 + math.sin(a) * (r + 0.006), 0.03 + 0.035 * j), (1, 1, 1.1), 2)
    auf_boden()

def w_alaun():
    kiste = holz('#8a6a44')
    quader('boden', 0.26, 0.18, 0.012, kiste, 0.002, 1, (0, 0, 0.006))
    for x, y, sx, sy in [(0, -0.084, 0.26, 0.012), (0, 0.084, 0.26, 0.012), (-0.124, 0, 0.012, 0.18), (0.124, 0, 0.012, 0.18)]:
        quader('wand', sx, sy, 0.05, kiste, 0.002, 1, (x, y, 0.025))
    kr = M('#f6f8f8', col2='#dfe6e6', rough=0.2, trans=0.3, ior=1.46, nscale=5, sss=0.5)
    rng = rnd(4)
    def stein(i):
        o = ico('s%d' % i, 1, kr, glatt=False)
        for v in o.data.vertices: v.co *= rng.uniform(0.75, 1.15)
        s = rng.uniform(0.018, 0.03); o.scale = (s * rng.uniform(0.8, 1.3), s, s * rng.uniform(0.7, 1.1)); return o
    haufen('h', 40, stein, (0, 0, 0.02), 0.1, 0.06, 0.06, rng)
    for i, (x, y) in enumerate([(-0.04, -0.14), (0.05, -0.13)]):
        o = stein(100 + i); o.location = (x, y, 0.015)
    auf_boden()

def w_buecher():
    rot_ = leder('#6a2418'); braun = leder('#5a3a22')
    seiten = M('#eadfc2', col2='#c8b88e', rough=0.8, var=0.0, nscale=30)
    messing = M('#c9a24a', rough=0.3, metal=1.0)
    def buch(name, b, h, d, mat, loc, rot):
        teile = [quader(name + 'v', b, 0.007, h, mat, 0.002, 2, (0, -d / 2, 0)), quader(name + 'h', b, 0.007, h, mat, 0.002, 2, (0, d / 2, 0)),
                 quader(name + 's', b - 0.012, d - 0.004, h - 0.012, seiten, 0.001, 1, (0.006, 0, 0))]
        r = lathe(name + 'r', [(0, -h / 2), (d / 2 + 0.003, -h / 2), (d / 2 + 0.003, h / 2), (0, h / 2)], mat, 24)
        r.scale = (0.45, 1, 1); r.location = (-b / 2, 0, 0); teile.append(r)
        for x, z in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            teile.append(quader(name + 'e', 0.03, 0.004, 0.03, messing, 0.001, 1, (x * (b / 2 - 0.014), -d / 2 - 0.004, z * (h / 2 - 0.014))))
        k = lathe(name + 'b', [(0, 0), (0.016, 0), (0.014, 0.004), (0.008, 0.008), (0, 0.009)], messing, 24)
        k.rotation_euler = (math.radians(90), 0, 0); k.location = (0, -d / 2 - 0.003, 0); teile.append(k)
        for z in (-h / 4, h / 4):
            teile.append(quader(name + 'sch', 0.03, d + 0.02, 0.012, braun, 0.001, 1, (b / 2 + 0.008, 0, z)))
        for z in (-h / 3, 0, h / 3):
            teile.append(quader(name + 'bund', 0.008, d + 0.006, 0.006, mat, 0.002, 1, (-b / 2 - 0.004, 0, z)))
        for t in teile:
            t.location = Matrix.Rotation(0, 3, 'Z') @ t.location
            t.parent = None
        leer = link(bpy.data.objects.new(name, None))
        for t in teile: t.parent = leer
        leer.location = loc; leer.rotation_euler = Euler([math.radians(a) for a in rot])
    buch('a', 0.2, 0.27, 0.06, rot_, (0, 0.04, 0.135 + 0.0), (8, 0, 18))
    buch('b', 0.24, 0.3, 0.07, braun, (0.0, 0.05, 0.0), (90, 0, -6))
    auf_boden([o for o in bpy.context.scene.objects if o.parent is None and o.type in ('MESH', 'EMPTY')])

def w_zucker():
    z = M('#f4f2ec', col2='#d8d4c8', rough=0.6, nscale=30, var=0.0, bump=0.0008, bscale=400, sss=0.15)
    prof = [(0, 0), (0.075, 0)] + [(0.075 * (1 - t) ** 0.85 + 0.004, 0.31 * t) for t in [i / 16 for i in range(1, 16)]] + [(0.012, 0.31), (0, 0.32)]
    lathe('hut', prof, z, 64)
    blau = M('#30508e', col2='#203a6a', rough=0.8, nscale=6, bump=0.0003, bscale=200)
    hl = lathe('huelle', [(0.079, -0.002), (0.0795, 0.06)] + [(0.08 - 0.02 * t, 0.06 + 0.04 * t) for t in (0.5, 1.0)], blau, 64, flach_kappen=False)
    formen(hl, lambda c: Vector((c.x, c.y, c.z + (0.012 * noise.noise(Vector((c.x * 40, c.y * 40, 0))) if c.z > 0.07 else 0))))
    dicke(hl, 0.0015)
    seil('schnur', kreis(0.078, 48, 0.05), 0.0022, schnur('#c8b07a'), zu=True)
    rng = rnd(2)
    for i in range(4):
        o = ico('brocken%d' % i, 1, z, glatt=False); s = rng.uniform(0.012, 0.02); o.scale = (s, s * 1.2, s)
        o.location = (0.1 + rng.uniform(-0.03, 0.04), -0.09 + rng.uniform(-0.03, 0.03), s * 0.7)
    auf_boden()

def w_gewuerze():
    schale('schale', 0.11, 0.055, holz('#9c7448'))
    pf = M('#2c2420', col2='#4a3a2c', rough=0.75, nscale=40, var=0.0, bump=0.0006, bscale=600)
    rng = rnd(6)
    def korn(i):
        return kugel('p%d' % i, 0.0055, pf, sub=1)
    haufen('pf', 260, korn, (0, 0, 0.04), 0.095, 0.095, 0.035, rng)
    for i in range(14):
        kugel('lose%d' % i, 0.0055, pf, (rng.uniform(-0.08, 0.12), rng.uniform(-0.17, -0.12), 0.005), sub=1)
    zimt = M('#9a5a2e', col2='#6e3a1a', rough=0.8, nscale=20, bump=0.0005, bscale=200, stretch=(8, 1, 1))
    for i, (y, z, rz) in enumerate([(-0.13, 0.008, 4), (-0.125, 0.023, -6), (-0.15, 0.008, 12)]):
        o = rolle('zimt%d' % i, zimt, 0.13, 0.002, 0.008, 1.6, 0.0, 0.0012)
        setze(o, (0.12 + 0.01 * i, y, z), (0, 0, 60 + rz))
    auf_boden()

def w_werkzeug():
    e = eisen('#4c4a48'); h = holz('#9a7244')
    stab('stiel', (-0.18, 0.02, 0.016), (0.14, 0.02, 0.016), 0.012, 0.014, h)
    kopf = quader('kopf', 0.036, 0.04, 0.11, e, 0.004, 2, (0.13, 0.02, 0.03))
    stab('bahn', (0.13, 0.02, 0.07), (0.13, 0.02, 0.095), 0.02, 0.018, e, 24)
    pts = []
    for i in range(33):
        a = math.radians(-40 + 260 * i / 32)
        pts.append((0.06 * math.cos(a), 0, 0.065 * math.sin(a) + 0.065))
    hf = zug('hufeisen', pts, rechteck(0.024, 0.009), e, normale=(0, 1, 0), glatt=False)
    setze(hf, (-0.05, -0.08, 0.0), (-8, 90, 20))
    hf.rotation_euler = (math.radians(-10), 0, math.radians(15))
    hf.location = (-0.04, -0.08, 0.0)
    auf_boden()

def nagel(name, mat, l=0.07):
    o = stab(name, (0, 0, 0), (0, 0, l), 0.0035, 0.0005, mat, 4)
    k = lathe(name + 'k', [(0, l), (0.0065, l), (0.006, l + 0.0025), (0, l + 0.003)], mat, 10)
    k.parent = o; k.location = (0, 0, 0)
    return o

def w_naegel():
    kiste = holz('#8a6a44')
    quader('boden', 0.24, 0.16, 0.01, kiste, 0.002, 1, (0, 0, 0.005))
    for x, y, sx, sy in [(0, -0.075, 0.24, 0.01), (0, 0.075, 0.24, 0.01), (-0.115, 0, 0.01, 0.16), (0.115, 0, 0.01, 0.16)]:
        quader('wand', sx, sy, 0.045, kiste, 0.002, 1, (x, y, 0.0225))
    e = eisen('#4a4642', rost=1)
    rng = rnd(8)
    def n(i):
        o = nagel('n%d' % i, e, rng.uniform(0.055, 0.075)); return o
    haufen('h', 70, n, (0, 0, 0.015), 0.09, 0.055, 0.04, rng)
    for i, (x, y, rz) in enumerate([(-0.05, -0.13, 20), (0.03, -0.12, -30), (0.09, -0.14, 75)]):
        o = nagel('v%d' % i, e); o.location = (x, y, 0.004); o.rotation_mode = 'XYZ'; o.rotation_euler = (math.radians(90), 0, math.radians(rz))
    auf_boden()

def w_waffen():
    stahl = M('#b8bec6', col2='#7c848e', rough=0.2, metal=1.0, nscale=10, var=0.2, bump=0.0001, bscale=300)
    e = eisen('#3a3836'); g = leder('#4a2a18'); h = holz('#8a6236')
    # Schwert: Klinge mit Rautenquerschnitt
    L, B = 0.78, 0.05
    vs, fs = [], []
    n = 12
    for i in range(n + 1):
        t = i / n; b = B / 2 * (1 - 0.35 * t) if t < 0.88 else B / 2 * 0.65 * (1 - (t - 0.88) / 0.12)
        z = L * t; d = 0.006 * (1 - 0.6 * t)
        vs += [(-b, 0, z), (0, -d, z), (b, 0, z), (0, d, z)]
    for i in range(n):
        for a in range(4): fs.append((i * 4 + a, i * 4 + (a + 1) % 4, (i + 1) * 4 + (a + 1) % 4, (i + 1) * 4 + a))
    fs.append((3, 2, 1, 0))
    klinge = mesh_obj('klinge', vs, fs, stahl, glatt=False)
    teile = [klinge, quader('parier', 0.2, 0.022, 0.022, e, 0.004, 2, (0, 0, -0.011)),
             stab('griff', (0, 0, -0.022), (0, 0, -0.13), 0.014, 0.016, g, 16)]
    kn = lathe('knauf', [(0, 0), (0.024, 0.004), (0.03, 0.014), (0.024, 0.024), (0, 0.028)], e, 24)
    kn.rotation_euler = (math.radians(90), 0, 0); kn.location = (0, 0.014, -0.15); kn.scale = (1, 1, 1)
    teile.append(kn)
    leer = link(bpy.data.objects.new('schwert', None))
    for t in teile: t.parent = leer
    leer.location = (0, 0, 0.16); leer.rotation_euler = (0, math.radians(28), 0)
    # Bartaxt
    leer2 = link(bpy.data.objects.new('axt', None))
    stiel = stab('stiel', (0, 0, -0.1), (0, 0, 0.6), 0.014, 0.012, h); stiel.parent = leer2
    umriss = [(0.0, 0.47), (0.03, 0.47), (0.05, 0.5), (0.12, 0.56), (0.15, 0.55), (0.16, 0.48), (0.15, 0.38), (0.12, 0.34), (0.06, 0.42), (0.03, 0.43), (0.0, 0.43)]
    umriss = [(x * 1.6, 0.47 + (z - 0.47) * 1.6) for x, z in umriss]
    vs = [(x, -0.009, z) for x, z in umriss] + [(x, 0.009, z) for x, z in umriss]
    m_ = len(umriss)
    fs = [tuple(range(m_))[::-1], tuple(range(m_, 2 * m_))] + [(i, (i + 1) % m_, m_ + (i + 1) % m_, m_ + i) for i in range(m_)]
    kopf = mesh_obj('axtkopf', vs, fs, stahl, glatt=False); kopf.parent = leer2
    bv = kopf.modifiers.new('b', 'BEVEL'); bv.width = 0.003; bv.segments = 2; bv.limit_method = 'NONE'
    leer2.location = (0, 0.03, 0.12); leer2.rotation_euler = (0, math.radians(-30), 0)
    auf_boden([o for o in bpy.context.scene.objects if o.parent is None and o.type in ('MESH', 'EMPTY')])

def w_balken():
    h = M('#a87e4c', rough=0.8, var=0.25, nscale=6, maserung=30, bump=0.0008, bscale=40, bstretch=(1, 0.1, 1))
    hirn = M('#c49a62', col2='#8a6a40', rough=0.85, ringe=60, nscale=12, var=0.3)
    lagen = [(-0.11, 0.0), (0.0, 0.0), (0.11, 0.0), (-0.055, 0.1), (0.055, 0.1)]
    for i, (x, z) in enumerate(lagen):
        o = quader('b%d' % i, 0.1, 0.7, 0.1, h, 0.004, 2, (x, 0, z + 0.05), (0, 0, (i - 2) * 1.5))
        o.data.materials.append(hirn)
        for p in o.data.polygons:
            if abs(p.normal.y) > 0.9: p.material_index = 1
        disp(sub(o, 1), 0.002, 0.03)
    auf_boden()

def w_truhen():
    h = M('#5e3e24', rough=0.7, var=0.3, nscale=5, maserung=35, bump=0.0006, bscale=200)
    e = eisen('#2e2c2a')
    quader('kasten', 0.5, 0.3, 0.24, h, 0.006, 2, (0, 0, 0.14))
    quader('deckel', 0.52, 0.32, 0.05, h, 0.008, 3, (0, 0, 0.285))
    for x in (-0.23, 0.23):
        for y in (-0.13, 0.13): quader('fuss', 0.04, 0.04, 0.03, h, 0.004, 1, (x, y, 0.015))
    for x in (-0.16, 0.16):
        quader('band', 0.04, 0.006, 0.24, e, 0.002, 1, (x, -0.152, 0.14))
        quader('dband', 0.04, 0.33, 0.006, e, 0.002, 1, (x, 0, 0.312))
        quader('dband2', 0.04, 0.006, 0.05, e, 0.002, 1, (x, -0.162, 0.285))
    quader('schloss', 0.08, 0.008, 0.07, e, 0.003, 1, (0, -0.154, 0.2))
    quader('lasche', 0.025, 0.008, 0.07, e, 0.002, 1, (0, -0.164, 0.255))
    k = lathe('loch', [(0, 0), (0.006, 0), (0.006, 0.002), (0, 0.002)], M('#0c0a08'), 12); k.rotation_euler = (math.radians(90), 0, 0); k.location = (0, -0.158, 0.19)
    for x in (-0.27, 0.27):
        zug('griff', [(x, 0.06 * math.cos(a), 0.17 + 0.03 * math.sin(a)) for a in [math.pi + math.pi * i / 12 for i in range(13)]], rund(0.005, 6), e, normale=(1, 0, 0))
    auf_boden()

def w_faesser():
    h = holz('#b08a58'); r = eisen('#3e3c3a')
    fass('f1', 0.14, 0.36, h, r)
    b = fass('f2', 0.1, 0.24, h, r)
    obs = [o for o in bpy.context.scene.objects if o.name.startswith('f2')]
    leer = link(bpy.data.objects.new('liegend', None))
    for o in obs: o.parent = leer
    leer.location = (0.24, -0.12, 0.1); leer.rotation_euler = (0, math.radians(90), math.radians(-35))
    auf_boden([o for o in bpy.context.scene.objects if o.parent is None and o.type in ('MESH', 'EMPTY')])

def w_holzgeschirr():
    h = M('#b88a54', col2='#8a6038', rough=0.6, ringe=80, nscale=6, var=0.3, coat=0.15)
    schale('schale', 0.13, 0.07, h)
    for i, (x, y) in enumerate([(0.17, -0.02), (0.13, -0.13)]):
        prof = [(0, 0), (0.03, 0), (0.033, 0.005), (0.04, 0.09), (0.034, 0.09), (0.028, 0.012), (0, 0.012)]
        b = lathe('becher%d' % i, prof, h, 48, flach_kappen=False); b.location = (x, y, 0)
    l = ico('loeffel', 3, h); l.scale = (0.03, 0.022, 0.008); l.location = (-0.07, -0.14, 0.006)
    stab('lstiel', (-0.04, -0.14, 0.006), (0.09, -0.19, 0.01), 0.004, 0.003, h, 8)
    auf_boden()

def w_raeder():
    h = holz('#8e6638'); e = eisen('#3a3836')
    leer = link(bpy.data.objects.new('rad', None))
    nabe = lathe('nabe', [(0, -0.08), (0.04, -0.08), (0.055, -0.04), (0.06, 0), (0.055, 0.04), (0.04, 0.08), (0, 0.08)], h, 32)
    nabe.rotation_euler = (math.radians(90), 0, 0); nabe.parent = leer
    for i in range(10):
        a = 2 * math.pi * i / 10
        s = stab('speiche%d' % i, (0.05 * math.cos(a), 0, 0.05 * math.sin(a)), (0.37 * math.cos(a), 0, 0.37 * math.sin(a)), 0.013, 0.01, h, 10)
        s.parent = leer
    f = zug('felge', kreis(0.4, 72, 0, ebene='xz'), rechteck(0.06, 0.05), h, zu=True, normale=(0, 1, 0), glatt=False); f.parent = leer
    r = zug('reif', kreis(0.432, 72, 0, ebene='xz'), rechteck(0.064, 0.008), e, zu=True, normale=(0, 1, 0), glatt=False); r.parent = leer
    leer.location = (0, 0, 0.44); leer.rotation_euler = (0, 0, math.radians(28))
    auf_boden([leer])

def w_kleider():
    o = gitter('kittel', 60, 70)
    keep = []
    def innen(x, z):
        rumpf = abs(x) < 0.42 + 0.12 * max(0.0, -z) and z < 0.6
        aermel = 0.2 < z - 0.25 * max(0.0, abs(x) - 0.42) < 0.58 and abs(x) < 0.95
        hals = x * x / 0.03 + (z - 0.62) ** 2 / 0.02 < 1
        return (rumpf or aermel) and not hals
    me = o.data
    bm = bmesh.new(); bm.from_mesh(me)
    weg = [f for f in bm.faces if not all(innen(v.co.x, v.co.y) for v in f.verts)]
    bmesh.ops.delete(bm, geom=weg, context='FACES')
    bm.to_mesh(me); bm.free()
    def f(c):
        x, z = c.x, c.y
        y = 0.012 * math.sin(x * 22 + z * 3) * max(0.0, 0.5 - z) + 0.03 * x * x
        col = '#3e6a8c'
        if z < -0.86 or (abs(x) > 0.86 and z > 0.1): col = '#b8862e'
        if abs(z + 0.05) < 0.03 and abs(x) < 0.5: col = '#4a2e1a'
        if x * x / 0.05 + (z - 0.62) ** 2 / 0.035 < 1: col = '#b8862e'
        return (Vector((x * 0.32, y, z * 0.36)), col)
    formen(o, f)
    me.materials.append(M(vc=True, rough=0.9, nscale=8, bump=0.0002, bscale=800, sheen=0.4))
    for p in me.polygons: p.use_smooth = True
    dicke(o, 0.012); sub(o, 1)
    o.rotation_euler = (0, 0, math.radians(14))
    auf_boden()

def w_schuhe():
    l = leder('#5a3820')
    for k, (x, y, rz) in enumerate([(-0.05, 0.02, 8), (0.06, -0.06, 22)]):
        o = ico('schuh%d' % k, 5)
        def f(c):
            t = (c.x + 1) / 2                         # 0 Ferse, 1 Spitze
            hoehe = 0.075 - 0.045 * t ** 1.3
            breite = 0.042 * (0.85 + 0.3 * math.sin(math.pi * min(1, t * 1.1))) * (1 - 0.55 * max(0.0, t - 0.8) / 0.2)
            z = c.z
            col = '#5a3820'
            if z < -0.55: z = -0.55 + (z + 0.55) * 0.15; col = '#2e1c10'
            zz = (z + 0.6) / 1.6 * hoehe
            # Öffnung oben an der Ferse
            if t < 0.48 and c.z > 0.55:
                k_ = (c.z - 0.55) / 0.45; zz -= 0.045 * k_; col = mischen('#5a3820', '#1e120a', min(1, k_ * 2))
            return (Vector(((t - 0.5) * 0.27, c.y * breite, zz)), col)
        formen(o, f)
        o.data.materials.append(M(vc=True, rough=0.5, nscale=9, bump=0.0003, bscale=400, coat=0.1))
        seil('riemen%d' % k, [(-0.06 + 0.04 * math.cos(a) * 0.3, 0.046 * math.sin(a), 0.055) for a in [2 * math.pi * i / 24 for i in range(24)]], 0.0035, leder('#3a2414'), zu=True).parent = o
        o.location = (x, y, 0); o.rotation_euler = (0, 0, math.radians(rz))
    auf_boden()

def w_saettel():
    h = holz('#7a5a38')
    stab('bock', (-0.35, 0, 0.42), (0.35, 0, 0.42), 0.05, 0.05, h, 24)
    for x in (-0.28, 0.28):
        for y in (-0.15, 0.15): stab('bein', (x, y, 0), (x * 0.95, 0, 0.42), 0.02, 0.018, h, 10)
    l = leder('#6a3c20'); d = leder('#4a2814')
    s = gitter('sitz', 40, 30)
    def f(c):
        x, y = c.x * 0.28, c.y * 0.24
        z = 0.47 + 0.08 * (abs(c.x) ** 2.4) * (1.4 if c.x > 0 else 1.0) - 0.22 * max(0.0, abs(c.y) - 0.25) ** 1.6
        yy = y * (1 - 0.15 * max(0.0, abs(c.y) - 0.3))
        return Vector((x, yy, z))
    formen(s, f); s.data.materials.append(l); dicke(s, 0.02); sub(s, 1)
    for x, hh in ((-0.27, 0.11), (0.28, 0.16)):
        zug('bogen', [(x, 0.1 * math.cos(a), 0.47 + 0.08 * 1.3 + (hh - 0.03) * math.sin(a)) for a in [math.pi * i / 16 for i in range(17)]], rechteck(0.04, 0.028), d, normale=(1, 0, 0))
    for sg in (-1, 1):
        lp = gitter('blatt', 6, 6, d); lp.scale = (0.14, 0.12, 1)
        formen(lp, lambda c, sg=sg: Vector((c.x, sg * (0.215 + 0.01 * c.y), 0.33 + 0.12 * c.y)))
        dicke(lp, 0.008)
    quader('riemen', 0.025, 0.006, 0.2, d, 0.002, 1, (0.0, -0.24, 0.27))
    st = eisen('#4a4844')
    zug('buegel', [(0.06 * math.cos(a), -0.245, 0.13 + 0.05 * math.sin(a) * (1.2 if math.sin(a) > 0 else 0.4)) for a in [2 * math.pi * i / 24 for i in range(24)]], rechteck(0.012, 0.012), st, zu=True, normale=(0, 1, 0))
    auf_boden()

def w_toepferware():
    t = ton('#b65a3c'); t2 = ton('#a24e34')
    krug('krug', t, 0.28, 0.095, 0.034)
    b = schale('schale', 0.1, 0.055, t2); b.location = (0.17, -0.06, 0)
    prof = [(0, 0), (0.045, 0), (0.05, 0.005)] + [(0.05 + 0.02 * math.sin(math.pi * u), 0.005 + 0.1 * u) for u in [i / 8 for i in range(1, 9)]]
    prof += [(0.056, 0.11), (0.05, 0.11), (0.046, 0.1), (0, 0.1)]
    p = lathe('topf', prof, t, 48); p.location = (-0.15, -0.08, 0)
    auf_boden()

def w_schmuck():
    s = M('#d8d8dc', col2='#a0a0a8', rough=0.15, metal=1.0, nscale=8, var=0.2)
    gold = M('#d9a84a', col2='#b0802a', rough=0.2, metal=1.0, nscale=8, var=0.2)
    prof = [(0, 0), (0.05, 0), (0.05, 0.006), (0.02, 0.02), (0.012, 0.05), (0.02, 0.07), (0.012, 0.085), (0.012, 0.1)]
    prof += [(0.05 * math.sin(math.pi / 2 * u) + 0.012, 0.1 + 0.08 * u) for u in [i / 8 for i in range(1, 9)]]
    prof += [(0.058, 0.18), (0.056, 0.176), (0.054 * 0.9, 0.12), (0, 0.11)]
    lathe('pokal', prof, s, 64, flach_kappen=False)
    lathe('rand', [(0.0605, 0.165), (0.064, 0.165), (0.064, 0.181), (0.0605, 0.181)], gold, 64, zu=True)
    lathe('knauf', [(0.0, 0.06), (0.024, 0.06), (0.026, 0.07), (0.024, 0.08), (0, 0.08)], gold, 32)
    f = zug('fibel', kreis(0.032, 40, 0), rund(0.0055, 8), gold, zu=True); f.location = (0.12, -0.08, 0.006)
    stab('nadel', (0.09, -0.08, 0.009), (0.16, -0.075, 0.009), 0.0025, 0.001, s, 8)
    r = zug('ring', kreis(0.012, 24, 0, ebene='xz'), rund(0.0028, 6), gold, zu=True, normale=(0, 1, 0)); r.location = (-0.09, -0.08, 0.015)
    kugel('stein', 0.006, M('#a8141e', rough=0.05, trans=0.6, ior=1.7), (-0.09, -0.08, 0.03))
    auf_boden()

def w_stockfisch():
    """Je zwei Stockfische am Schwanz zusammengebunden über der Stange (so trocknen sie auf den Gestellen)."""
    h = holz('#7a5a38')
    stab('stange', (-0.32, 0, 0.66), (0.32, 0, 0.66), 0.016, 0.016, h)
    fm = M(vc=True, rough=0.75, nscale=14, bump=0.0009, bscale=140)
    for k, (x0, sg) in enumerate([(-0.16, -1), (-0.05, 1), (0.06, -1), (0.17, 1)]):
        o = gitter('fisch%d' % k, 12, 48)
        def f(c, x0=x0, sg=sg, k=k):
            s = (c.y + 1) / 2                         # 0 Schwanzflosse oben, 1 Schnittende unten
            if s < 0.1: b = 0.045 * (1 - s / 0.1) + 0.012       # Schwanzflosse
            else: b = 0.012 + 0.048 * math.sin(math.pi / 2 * min(1.0, (s - 0.1) / 0.55)) ** 0.9
            b *= 1 - 0.25 * max(0.0, s - 0.85) / 0.15
            x = x0 + c.x * b
            z = 0.62 - 0.46 * s
            if s < 0.035 and abs(c.x) < 0.5: z -= 0.012 * (1 - abs(c.x) / 0.5)   # Gabel
            y = sg * (0.018 + 0.05 * s) + 0.006 * math.sin(c.x * 3 + k)
            fl = noise.noise(Vector((c.x * 2.5, s * 7, k * 1.7)))
            col = mischen('#c9bea2', '#8a7c62', max(0.0, min(1, 0.45 + fl)))
            if s < 0.1: col = mischen(col, '#5e5444', 0.55)
            if abs(c.x) > 0.75: col = mischen(col, '#6a5c48', 0.5 * (abs(c.x) - 0.75) / 0.25 + 0.2)
            if abs(c.x) < 0.08 and s > 0.15: col = mischen(col, '#e2dccb', 0.5)
            return (Vector((x, y, z)), col)
        formen(o, f); dicke(o, 0.014); sub(o, 1); o.data.materials.append(fm)
    sch = schnur('#b89a62')
    for x in (-0.105, 0.115):
        seil('schnur', [(x - 0.05, -0.02, 0.6), (x - 0.02, -0.02, 0.65), (x, 0, 0.685), (x + 0.02, 0.02, 0.65), (x + 0.05, 0.02, 0.6)], 0.0035, sch)
    auf_boden()

def w_teer():
    fass('fass', 0.13, 0.26, holz('#5a4028'), eisen('#2e2c2a'), offen=True, fuellung=M('#060505', rough=0.08, coat=1.0))
    teer = M('#080606', rough=0.06, coat=1.0)
    for i, a in enumerate((-1.7, -1.25, -2.2)):
        r = 0.13 * 0.82 + 0.002
        x, y = math.cos(a) * r, math.sin(a) * r
        kugel('lauf%d' % i, 0.012, teer, (x, y, 0.26 - 0.03 - i * 0.012), (0.8, 0.5, 2.6 + i))
        kugel('wulst%d' % i, 0.013, teer, (x, y, 0.26 - 0.002), (1.4, 0.8, 0.6))
    stab('stock', (0.02, 0.02, 0.2), (-0.09, 0.07, 0.42), 0.008, 0.008, holz('#8a6a44'))
    auf_boden()

def w_wachs():
    w = M('#d9a23a', col2='#b07a20', rough=0.45, sss=0.5, nscale=5, var=0.0, bump=0.0004, bscale=150)
    prof = [(0, 0), (0.07, 0), (0.08, 0.006), (0.084, 0.018), (0.08, 0.03), (0.072, 0.034), (0, 0.032)]
    for i, (x, y, z, rx) in enumerate([(0, 0.02, 0, 0), (0.01, 0.025, 0.034, 3), (-0.005, 0.02, 0.068, -2), (0.11, -0.09, 0.06, 70)]):
        o = lathe('k%d' % i, prof, w, 64); disp(sub(o, 1), 0.002, 0.02)
        for p in o.data.polygons: p.use_smooth = True
        setze(o, (x, y, z), (rx, 0, 0))
    auf_boden()

def w_bernstein():
    schale('schale', 0.11, 0.05, holz('#8a6440'))
    am = M('#f2a634', col2='#d07a14', rough=0.12, trans=0.45, ior=1.54, nscale=6, var=0.0, sss=0.5)
    rng = rnd(12)
    def klumpen(i):
        o = ico('a%d' % i, 2, am)
        for v in o.data.vertices: v.co *= 1 + 0.25 * noise.noise(v.co * 2 + Vector((i, 0, 0)))
        s = rng.uniform(0.015, 0.026); o.scale = (s * 1.3, s, s * 0.9); return o
    haufen('h', 30, klumpen, (0, 0, 0.03), 0.085, 0.085, 0.04, rng)
    for i in range(22):
        a = math.pi * i / 21
        kugel('perle%d' % i, 0.0085, am, (0.05 + 0.1 * math.cos(a) * 0.9, -0.13 - 0.05 * math.sin(a), 0.008), sub=2)
    auf_boden()

def w_pelze():
    """Ein Bund Marderfelle (ganz abgezogen, mit Schwanz), an der Schnauze an die Stange gebunden."""
    h = holz('#7a5a38')
    stab('stange', (-0.3, 0, 0.74), (0.3, 0, 0.74), 0.014, 0.014, h)
    fell = M(vc=True, rough=0.85, nscale=40, bump=0.0022, bscale=320, bstretch=(1, 1, 0.1), sheen=0.8)
    farben = [('#5a3a22', '#3a2214', '#d8a850'), ('#6a4428', '#42281a', '#e0b45a'), ('#4a3020', '#2e1c12', '#d0a048')]
    for k, x0 in enumerate((-0.17, -0.06, 0.06, 0.17)):
        hell, dunkel_, kehle = farben[k % 3]
        o = ico('pelz%d' % k, 5)
        def f(c, x0=x0, k=k, hell=hell, dunkel_=dunkel_, kehle=kehle):
            t = (c.z + 1) / 2                         # 1 Schnauze oben, 0 Hinterende unten
            # Umriss: spitze Schnauze, Kopf, Hals, breiter Leib, Beinstummel vorn und hinten
            if t > 0.86: b = 0.012 + 0.03 * (1 - t) / 0.14
            elif t > 0.74: b = 0.042 - 0.008 * math.sin(math.pi * (t - 0.74) / 0.12)
            else: b = 0.046 + 0.012 * math.sin(math.pi * t / 0.74)
            for tb in (0.66, 0.1):                   # Beine
                if abs(t - tb) < 0.05 and abs(c.x) > 0.5: b *= 1 + 0.55 * (1 - abs(t - tb) / 0.05)
            fl = noise.noise(Vector((c.x * 3, c.z * 6, k)))
            col = mischen(hell, dunkel_, max(0.0, min(1, 0.5 + fl * 0.8 + 0.35 * abs(c.x))))
            if 0.6 < t < 0.82 and abs(c.x) < 0.45 and c.y < 0: col = mischen(col, kehle, 0.8)
            if t > 0.93: col = mischen(col, '#20140c', 0.6)
            return (Vector((x0 + c.x * b, c.y * b * 0.28, 0.27 + 0.44 * t)), col)
        formen(o, f); o.data.materials.append(fell)
        # buschiger Schwanz
        sw = ico('schwanz%d' % k, 3)
        def g(c, x0=x0, k=k, dunkel_=dunkel_):
            t = (1 - c.z) / 2                         # 0 Ansatz, 1 Spitze
            r = 0.022 * (0.7 + 0.5 * math.sin(math.pi * min(1, t * 1.2)))
            return (Vector((x0 + c.x * r + 0.012 * t * (k - 1.5), c.y * r * 0.7 - 0.01 * t, 0.29 - 0.2 * t)), mischen(dunkel_, '#1a100a', t))
        formen(sw, g); sw.data.materials.append(fell)
        for sg in (-1, 1):
            kugel('ohr', 0.01, fell, (x0 + sg * 0.03, 0.0, 0.645), (1, 0.45, 1.1))
        seil('schnur%d' % k, [(x0, 0, 0.7), (x0, 0, 0.75)], 0.0025, schnur('#8a6a3e'))
    auf_boden()

def w_walrosszahn():
    elf = M('#efe5ca', col2='#c8b48a', rough=0.35, nscale=4, var=0.0, coat=0.3, maserung=60, bump=0.0002, bscale=300, bstretch=(1, 1, 0.1))
    braun = M('#8a6a44', rough=0.6)
    for i, (x, ry, rz) in enumerate([(-0.06, 18, 10), (0.08, -22, -14)]):
        o = stab('zahn%d' % i, (0, 0, 0), (0, 0, 0.55), 0.034, 0.004, elf, 32)
        o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, 0)
        sub(o, 1); biegen(o, 38 if i == 0 else -38, 'Y')
        faerben(o, lambda c, n: mischen('#efe5ca', '#9a7a4a', max(0.0, 1 - c.z / 0.06)))
        o.data.materials.clear(); o.data.materials.append(M(vc=True, rough=0.35, nscale=4, coat=0.3, maserung=60, bump=0.0002, bscale=300, bstretch=(1, 1, 0.1)))
        o.location = (x, 0, 0); o.rotation_euler = (0, math.radians(ry), math.radians(rz))
    auf_boden()

def w_gerfalke():
    """Weißer Gerfalke auf dem Block, gebaut mit dem Greifvogel-Baukasten (tools/greifvoegel.py)."""
    import tempfile
    q = open(os.path.join(HIER, 'greifvoegel.py')).read()
    q = q[:q.index("\nnur = opt.get('nur')")]
    alt = sys.argv; sys.argv = ['x', '--', tempfile.mkdtemp()]
    ns = {'__name__': 'greifvoegel'}
    try: exec(compile(q, 'greifvoegel.py', 'exec'), ns)
    finally: sys.argv = alt
    A = dict(ns['VOGELARTEN']['habicht'])
    A['name'] = 'Gerfalke'
    A['farben'] = dict(oben='#e9e6de', oben2='#d6d1c6', unten='#f6f4ee', binde='#3e3a36', kopf='#eeebe4', braue='#f6f4ee',
                       schwinge='#dedad0', schwinge_unten='#efebe2', schwanz='#e6e2d8', schwanz_binde='#8a8478', schwanz_spitze='#f2efe8')
    A['auge'] = (0.026, -0.188, 0.036, 0.0085, '#1a1210')
    A['muster'] = 'quer'
    ns['baue'](A, 'sitzen')
    vogel = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in vogel: o.location.z += 0.16; o.rotation_euler.z += math.radians(-30)
    stein = M('#8a7f70', col2='#5e564c', rough=0.85, nscale=8, bump=0.0008, bscale=60)
    lathe('block', [(0, 0), (0.07, 0), (0.075, 0.01), (0.07, 0.15), (0.065, 0.16), (0, 0.16)], stein, 48)
    auf_boden()


WAREN = {k[2:]: v for k, v in list(globals().items()) if k.startswith('w_') and callable(v)}

if __name__ == '__main__':
    namen = nur or sorted(WAREN)
    for n in namen:
        sc = szene()
        WAREN[n]()
        kamera(sc)
        sc.render.filepath = os.path.join(OUT, n + '.png')
        bpy.ops.render.render(write_still=True)
        print('fertig', n, flush=True)
