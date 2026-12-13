# Weitere Waffen der Zeit um 1190 als einfache 3D-Modelle (Blender), für die Handdinge-Strecke
# (tools/gegenstaende_render.py, tools/gegenstaende_nach.py): Dolch, Handbeil, Falchion, Streitkolben, Dänenaxt,
# Wurfspeer, Schleuder. Jedes Modell steht aufrecht, Griffende unten bei z = 0, Kopf oder Spitze oben.
# Aufruf: /opt/blender-venv/bin/python tools/waffen_neu.py -- <ausgabe-ordner> [name ...]
import bpy, bmesh, sys, os, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = args[0]; WANT = set(args[1:])
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, rough=0.6, metal=0.0, noise=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    # Nur Grundfarbe, Rauheit und Metall: Das GLB nimmt keine Knotenmuster mit (sonst kommt alles weiß an)
    b.inputs['Base Color'].default_value = (*rgb, 1)
    return m

STAHL = lambda: mat('stahl', (0.70, 0.72, 0.75), 0.32, 0.75, 0.08)
EISEN = lambda: mat('eisen', (0.28, 0.28, 0.30), 0.55, 0.6, 0.15)
LEDER = lambda: mat('leder', (0.30, 0.18, 0.10), 0.8, 0.0, 0.2)
HOLZ = lambda: mat('holz', (0.42, 0.28, 0.16), 0.75, 0.0, 0.25)
SEIL = lambda: mat('seil', (0.55, 0.47, 0.33), 0.9, 0.0, 0.2)
MESSING = lambda: mat('messing', (0.72, 0.55, 0.25), 0.35, 0.8, 0.05)

def add(bm_fn, m, name='teil'):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bm_fn(bm); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o

def cyl(r, z0, z1, m, n=12, r1=None, x=0.0, y=0.0):
    r1 = r if r1 is None else r1
    def f(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r1, depth=z1 - z0,
                              matrix=__import__('mathutils').Matrix.Translation((x, y, (z0 + z1) / 2)))
    return add(f, m, 'zyl')

def box(sx, sy, sz, cx, cy, cz, m):
    def f(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts: v.co = Vector((v.co.x * sx + cx, v.co.y * sy + cy, v.co.z * sz + cz))
    return add(f, m, 'kasten')

def platte(pts, dicke, m, y=0.0):
    # Flache Form (Klinge, Axtblatt) aus einem Umriss in der x-z-Ebene, dicke in y; Kanten zur Schneide hin dünner
    def f(bm):
        top = [bm.verts.new((x, y - dicke / 2, z)) for x, z in pts]
        bot = [bm.verts.new((x, y + dicke / 2, z)) for x, z in pts]
        bm.faces.new(top[::-1]); bm.faces.new(bot)
        n = len(pts)
        for i in range(n): bm.faces.new([top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]])
    return add(f, m, 'platte')

def griff(z0, z1, knauf=True, parier=0.0, r=0.014):
    teile = [cyl(r, z0, z1, LEDER())]
    if knauf: teile.append(cyl(r * 1.9, z0 - 0.03, z0, EISEN(), n=10, r1=r * 1.5))
    if parier: teile.append(box(parier, 0.018, 0.016, 0, 0, z1 + 0.008, EISEN()))
    return teile

def speichern(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{name}.glb'), export_format='GLB', export_apply=True)
    print('fertig', name, flush=True)

WAFFEN = {}
def waffe(f): WAFFEN[f.__name__] = f; return f

@waffe
def dolch():
    # Dolch mit kurzer Parierstange, zweischneidige Klinge 24 cm
    griff(0.03, 0.12, parier=0.07, r=0.012)
    platte([(-0.015, 0.13), (0.015, 0.13), (0.011, 0.31), (0, 0.37), (-0.011, 0.31)], 0.006, STAHL())

@waffe
def beil():
    # Handbeil: Eschenstiel, Bartaxtkopf mit Tülle oben
    cyl(0.016, 0, 0.6, HOLZ(), r1=0.014)
    cyl(0.024, 0.52, 0.59, EISEN(), n=10)
    platte([(0.02, 0.585), (0.11, 0.62), (0.135, 0.55), (0.12, 0.47), (0.08, 0.5), (0.02, 0.525)], 0.012, EISEN())

@waffe
def falchion():
    # Falchion: einschneidige Klinge, zur Spitze breiter werdend, gerader Rücken, kurze Parierstange
    griff(0.03, 0.13, parier=0.11)
    platte([(-0.012, 0.14), (0.02, 0.14), (0.045, 0.6), (0.055, 0.8), (0.0, 0.9), (-0.012, 0.86)], 0.007, STAHL())

@waffe
def streitkolben():
    # Streitkolben: Stiel mit Lederwicklung, eiserner Kopf mit sechs Schlagblättern
    cyl(0.016, 0, 0.55, HOLZ())
    cyl(0.018, 0.02, 0.16, LEDER())
    cyl(0.028, 0.52, 0.64, EISEN(), n=12)
    for k in range(6):
        a = k * math.pi / 3
        o = platte([(0.0, 0.52), (0.05, 0.545), (0.055, 0.6), (0.0, 0.645)], 0.01, EISEN())
        o.rotation_euler = (0, 0, a); o.location = (0, 0, 0)
    cyl(0.012, 0.64, 0.665, EISEN(), r1=0.004)

@waffe
def daenenaxt():
    # Dänenaxt: langer Stiel (1,6 m), breites halbmondförmiges Blatt
    cyl(0.02, 0, 1.6, HOLZ(), r1=0.017)
    cyl(0.028, 1.44, 1.56, EISEN(), n=10)
    platte([(0.025, 1.555), (0.12, 1.6), (0.2, 1.62), (0.235, 1.5), (0.22, 1.36), (0.15, 1.38), (0.08, 1.45), (0.025, 1.47)], 0.012, EISEN())

@waffe
def wurfspeer():
    # Wurfspeer: dünner Schaft (1,4 m), schmale Widerhakenspitze mit Tülle
    cyl(0.011, 0, 1.3, HOLZ(), r1=0.010)
    cyl(0.013, 1.22, 1.3, EISEN(), n=8)
    platte([(-0.012, 1.3), (0.012, 1.3), (0.02, 1.33), (0.008, 1.33), (0.006, 1.42), (0, 1.48), (-0.006, 1.42), (-0.008, 1.33), (-0.02, 1.33)], 0.006, STAHL())

@waffe
def schleuder():
    # Schleuder: zwei Schnüre, unten die lederne Tasche mit einem Stein, oben die Schlaufe für die Hand
    # Schnüre und Tasche dicker als echt (8 statt 4 mm), sonst sind sie im Spiel unter einem Bildpunkt breit
    for x in (-0.016, 0.016):
        cyl(0.008, 0.12, 0.9, SEIL(), n=6, x=x)
    cyl(0.045, 0.04, 0.14, LEDER(), n=10, r1=0.016)
    s = cyl(0.03, 0.07, 0.12, mat('stein', (0.5, 0.48, 0.44), 0.9, 0.0, 0.3), n=8)
    cyl(0.018, 0.87, 0.9, SEIL(), n=8)

@waffe
def pilgerstab():
    # Pilgerstab (W39): mannshoher Eschenstab (1,75 m) mit eiserner Spitze unten, gedrechseltem Knauf oben, einem
    # zweiten Knauf eine Handbreit darunter, Lederband am Griff und der Jakobsmuschel. Pilger stützen sich darauf und
    # wehren sich damit, statt eine Keule zu tragen.
    cyl(0.017, 0.06, 1.66, HOLZ(), r1=0.015)
    cyl(0.017, 0.0, 0.07, EISEN(), n=10, r1=0.004)            # Spitze (Zwinge) für den Weg
    cyl(0.019, 0.06, 0.09, EISEN(), n=10)                      # Ring über der Spitze
    cyl(0.028, 1.64, 1.70, HOLZ(), n=12, r1=0.032)             # Knauf, unten schmal
    cyl(0.032, 1.70, 1.75, HOLZ(), n=12, r1=0.012)             # Knauf, oben gerundet
    cyl(0.024, 1.46, 1.50, HOLZ(), n=12, r1=0.017)             # zweiter Knauf
    cyl(0.020, 0.92, 1.06, LEDER(), n=10)                      # Lederband, wo die Hand greift
    # Jakobsmuschel unter dem zweiten Knauf (Fächer, etwas größer als echt, damit sie im Spiel noch zu sehen ist)
    muschel = mat('muschel', (0.86, 0.78, 0.62), 0.7, 0.0, 0.1)
    pts = [(0.0, 1.34)] + [(0.05 * math.sin(a), 1.34 + 0.075 * math.cos(a)) for a in [(-1.25 + 0.25 * k) for k in range(11)]]
    platte(pts, 0.008, muschel, y=-0.022)
    cyl(0.004, 1.40, 1.46, SEIL(), n=6, y=-0.02)               # Schnur der Muschel

for name, f in WAFFEN.items():
    if WANT and name not in WANT: continue
    reset(); f(); speichern(name)
