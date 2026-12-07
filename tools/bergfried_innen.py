# Bergfried von innen: jeder Raum des Donjons (src/bergfried.js) als aufgeschnittene Puppenstube, je Ausbaustufe
# 0 (leer, roher Stein, Gerüst), 1 (eingerichtet), 2 (ausgebaut) und 3 (prächtig). Vorbild ist der normannische Donjon
# um 1130 bis 1190 (Rochester, Hedingham, Dover): dicke Bruchsteinmauern, kleine Rundbogenfenster in tiefen Laibungen,
# Kamine in der Mauer, Holzbalkendecken, im Keller ein Tonnengewölbe; in den besseren Räumen weiß gekalkte Wände, in
# den prächtigen das gemalte Quadermuster mit roten Fugenstrichen und ein gemalter Fries, Wandbehänge, Kerzen.
#
# Die Kamera blickt von vorn in den Raum, die vordere Wand ist weggeschnitten. Die Schnittkante (Boden, Decke,
# Seitenwände) liegt genau am Bildrand: Im Querschnitt (src/bergfriedbild.js) sitzt das Bild passgenau in seiner Zelle.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/bergfried_innen.py -- <ausgabe-ordner> [--nur saal,kemenate] [--stufen 0,1,2,3]
#     [--samples 48] [--breite 1200]
# Ausgabe: <raum>_<stufe>.png und raeume.json (Bildmaße je Raum). tools/bergfried_packen.py macht webp daraus.

import bpy, bmesh, sys, os, json, math, random
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = argv[0]
opt = {}
k = 1
while k < len(argv):
    opt[argv[k].lstrip('-')] = argv[k + 1]; k += 2
NUR = opt['nur'].split(',') if opt.get('nur') else None
STUFEN = [int(s) for s in opt.get('stufen', '0,1,2,3').split(',')]
SAMPLES = int(opt.get('samples', 48))
BREITE = int(opt.get('breite', 1200))
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- Grundwerkzeug
def L(c): return tuple(max(0.0, x) ** 2.2 for x in c)

def link(ob):
    bpy.context.scene.collection.objects.link(ob); return ob

def mesh_obj(name, bm, m=None, smooth=False):
    if smooth:
        for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if m: me.materials.append(m)
    return ob

def bevel(ob, w=0.015, seg=2):
    md = ob.modifiers.new('fase', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'
    return ob

def place(ob, loc, rot=(0, 0, 0)):
    ob.location = loc; ob.rotation_euler = Euler(rot); return ob

def kiste(cx, cy, cz, sx, sy, sz, m, rot=(0, 0, 0), bev=0.0, name='kiste'):
    """Quader um seinen Mittelpunkt (sx, sy, sz = volle Maße)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    ob = place(mesh_obj(name, bm, m), (cx, cy, cz), rot)
    if bev: bevel(ob, bev)
    return ob

def box(x0, x1, y0, y1, z0, z1, m, bev=0.0, name='box'):
    return kiste((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, bev=bev, name=name)

def zyl(x, y, z0, r, h, m, r2=None, n=20, rot=None, name='zyl', smooth=True):
    """Zylinder (oder Kegelstumpf) stehend ab z0; mit rot um seinen Fußpunkt gedreht."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    for v in bm.verts: v.co.z += h / 2
    if smooth:
        for f in bm.faces: f.smooth = abs(f.normal.z) < 0.5
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me)); me.materials.append(m)
    return place(ob, (x, y, z0), rot or (0, 0, 0))

def kugel(x, y, z, r, m, sz=1.0, sx=1.0, sy=1.0, name='kugel'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=10, radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    ob = mesh_obj(name, bm, m, smooth=True)
    return place(ob, (x, y, z))

def dreh(x, y, z0, prof, m, n=24, name='dreh', rot=None, kappen=True):
    """Drehkörper aus einem Umriss [(r, z), …] von unten nach oben (Fass, Krug, Becher, Leuchter)."""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])); f.smooth = True
    if kappen and prof[0][0] > 0.001: bm.faces.new(list(reversed(rings[0])))
    if kappen and prof[-1][0] > 0.001: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm, m)
    return place(ob, (x, y, z0), rot or (0, 0, 0))

def bogen_profil(w, h, n=16):
    """Umriss eines Rundbogens (Breite w, Scheitelhöhe h) ab 0: [(u, v), …] gegen den Uhrzeigersinn."""
    r = w / 2; pts = [(-r, 0.0), (r, 0.0)]
    for i in range(n + 1):
        a = math.pi * i / n
        pts.append((r * math.cos(a), h - r + r * math.sin(a)))
    pts = pts[:2] + pts[3:-1] + [(-r, h - r)]
    return pts

def prisma(pts, d0, d1, achse, m=None, name='prisma'):
    """Umriss [(u, v)] gezogen von d0 bis d1. achse 'y': u = x, v = z (Fenster in der Rückwand);
    achse 'x': u = y, v = z (Seitenwand); achse 'z': u = x, v = y (liegend, Gewölbe)."""
    bm = bmesh.new()
    def P(u, v, d):
        return (u, d, v) if achse == 'y' else (d, u, v) if achse == 'x' else (u, v, d)
    a = [bm.verts.new(P(u, v, d0)) for u, v in pts]; b = [bm.verts.new(P(u, v, d1)) for u, v in pts]
    n = len(pts)
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, m)

def schneide(ob, *cutters):
    for c in cutters:
        md = ob.modifiers.new('loch', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = c
        c.hide_render = True; c.hide_viewport = True
    return ob

def flaeche(pts, m, name='flaeche', smooth=False):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; bm.faces.new(vs)
    return mesh_obj(name, bm, m, smooth)

def tuchbahn(x0, x1, y, z0, z1, m, falten=6, tiefe=0.06, name='tuch', unten=None):
    """Hängendes Tuch mit Falten (Vorhang, Behang) in der Ebene y; unten: eigener Saum (z unten links/rechts)."""
    bm = bmesh.new(); nu, nv = falten * 8, 6; grid = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            u = i / nu; x = x0 + (x1 - x0) * u
            zb = z0 if unten is None else unten[0] + (unten[1] - unten[0]) * u
            z = zb + (z1 - zb) * j / nv
            yy = y - tiefe * (0.5 + 0.5 * math.sin(u * falten * 2 * math.pi)) * (0.35 + 0.65 * (1 - j / nv))
            row.append(bm.verts.new((x, yy, z)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    return mesh_obj(name, bm, m, smooth=True)

# ---------------------------------------------------------------- Materialien
MATS = {}
def neu(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0]); tc = nt.nodes.new('ShaderNodeTexCoord')
    return m, nt, b, tc

def achsen(nt, tc, ax, sk=(1, 1, 1)):
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    com = nt.nodes.new('ShaderNodeCombineXYZ'); A = {'x': 'X', 'y': 'Y', 'z': 'Z'}
    rest = ({'x', 'y', 'z'} - set(ax)).pop()
    for i, a in enumerate((ax[0], ax[1], rest)):
        mm = nt.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = sk[i]
        nt.links.new(sep.outputs[A[a]], mm.inputs[0]); nt.links.new(mm.outputs[0], com.inputs[i])
    return com.outputs[0]

def welt(nt):
    g = nt.nodes.new('ShaderNodeNewGeometry'); return g.outputs['Position']

def rampe(nt, fac, stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); cr = r.color_ramp
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*L(stops[0][1]), 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*L(stops[-1][1]), 1)
    for p, c in stops[1:-1]:
        e = cr.elements.new(p); e.color = (*L(c), 1)
    nt.links.new(fac, r.inputs[0]); return r.outputs[0]

def rauschen(nt, v, scale, detail=6, rough=0.55):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rough
    if v is not None: nt.links.new(v, n.inputs['Vector'])
    return n.outputs['Fac']

def mische(nt, fac, a, b):
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    if isinstance(fac, float): mx.inputs['Factor'].default_value = fac
    else: nt.links.new(fac, mx.inputs['Factor'])
    for idx, c in ((6, a), (7, b)):
        if isinstance(c, tuple): mx.inputs[idx].default_value = (*L(c), 1)
        else: nt.links.new(c, mx.inputs[idx])
    return mx.outputs[2]

def beule(nt, b, h, st=0.4, dist=0.02):
    bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = st; bu.inputs['Distance'].default_value = dist
    nt.links.new(h, bu.inputs['Height']); nt.links.new(bu.outputs[0], b.inputs['Normal'])

def schmutz(nt, col, hoch=1.0, dunkel=(0.25, 0.21, 0.16), st=0.55):
    """Fuß der Wand dunkler (Feuchte, Ruß, Abrieb), nach Welthöhe."""
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(welt(nt), sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0; mr.inputs['From Max'].default_value = hoch
    mr.inputs['To Min'].default_value = st; mr.inputs['To Max'].default_value = 0
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    return mische(nt, mr.outputs[0], col, dunkel)

def ziegel(nt, v, c1, c2, fuge, scale=1.0, fb=0.01, w=0.5, h=0.25, off=0.5):
    br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = off
    br.inputs['Scale'].default_value = scale; br.inputs['Mortar Size'].default_value = fb; br.inputs['Brick Width'].default_value = w
    br.inputs['Row Height'].default_value = h; br.inputs['Mortar Smooth'].default_value = 0.2
    for nm_, c in (('Color1', c1), ('Color2', c2), ('Mortar', fuge)):
        if isinstance(c, tuple): br.inputs[nm_].default_value = (*L(c), 1)
        else: nt.links.new(c, br.inputs[nm_])
    nt.links.new(v, br.inputs['Vector'])
    return br.outputs['Color'], br.outputs['Fac']

def mat(kind, ax='xz'):
    key = f'{kind}:{ax}'
    if key in MATS: return MATS[key]
    m, nt, b, tc = neu(key)
    b.inputs['Roughness'].default_value = 0.85
    if kind == 'bruch':
        # Bruchstein (Kentish Rag): unregelmäßige Steine in Lagen, Mörtelfugen, jeder Stein etwas anders getönt
        v = achsen(nt, tc, ax, (1, 1.9, 1))
        vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 3.2
        nt.links.new(v, vo.inputs['Vector'])
        vc = nt.nodes.new('ShaderNodeTexVoronoi'); vc.inputs['Scale'].default_value = 3.2; nt.links.new(v, vc.inputs['Vector'])
        sc = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(vc.outputs['Color'], sc.inputs[0])
        stein = rampe(nt, sc.outputs[0], [(0.0, (0.36, 0.34, 0.30)), (0.5, (0.50, 0.47, 0.41)), (1.0, (0.62, 0.58, 0.50))])
        nz = rauschen(nt, v, 9, 8)
        stein = mische(nt, nz, stein, (0.30, 0.28, 0.24)) if False else mische(nt, 0.25, stein, rampe(nt, nz, [(0.3, (0.32, 0.30, 0.26)), (0.7, (0.58, 0.55, 0.48))]))
        fuge = rampe(nt, vo.outputs['Distance'], [(0.0, (0, 0, 0)), (0.045, (0, 0, 0)), (0.07, (1, 1, 1))])
        col = mische(nt, fuge, (0.55, 0.52, 0.45), stein)
        nt.links.new(schmutz(nt, col, 1.2), b.inputs['Base Color'])
        h = nt.nodes.new('ShaderNodeMath'); h.operation = 'ADD'; nt.links.new(fuge, h.inputs[0]); nt.links.new(nz, h.inputs[1])
        beule(nt, b, h.outputs[0], 0.9, 0.05)
    elif kind in ('putz', 'putzrot'):
        # Kalkputz, weiß gekalkt, fleckig; „putzrot“: dazu das gemalte Quadermuster mit roten Doppelstrichen
        v = achsen(nt, tc, ax)
        n1 = rauschen(nt, v, 0.8, 4); n2 = rauschen(nt, v, 14, 10)
        base = rampe(nt, n1, [(0.3, (0.80, 0.76, 0.66)), (0.55, (0.88, 0.85, 0.77)), (0.8, (0.84, 0.80, 0.70))])
        base = mische(nt, rampe(nt, n2, [(0.4, (0, 0, 0)), (0.75, (0.3, 0.3, 0.3))]), base, (0.70, 0.64, 0.52))
        if kind == 'putzrot':
            c, f = ziegel(nt, v, (1, 1, 1), (1, 1, 1), (0.60, 0.18, 0.10), 1.0, 0.006, 1.15, 0.48)
            base = mische(nt, f, base, (0.66, 0.30, 0.20))
        nt.links.new(schmutz(nt, base, 0.9, (0.45, 0.40, 0.32), 0.45), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.95
        beule(nt, b, n2, 0.12, 0.01)
    elif kind == 'quader':
        v = achsen(nt, tc, ax)
        nz = rauschen(nt, v, 6, 8)
        c1 = rampe(nt, nz, [(0.3, (0.58, 0.52, 0.40)), (0.7, (0.70, 0.64, 0.50))])
        c, f = ziegel(nt, v, c1, (0.52, 0.46, 0.36), (0.40, 0.37, 0.32), 1.0, 0.014, 0.62, 0.34)
        c = mische(nt, rampe(nt, rauschen(nt, v, 1.3, 3), [(0.4, (0, 0, 0)), (0.7, (0.6, 0.6, 0.6))]), c, (0.36, 0.32, 0.26))
        nt.links.new(schmutz(nt, c, 1.0), b.inputs['Base Color'])
        h = nt.nodes.new('ShaderNodeMath'); h.operation = 'SUBTRACT'; nt.links.new(nz, h.inputs[0]); nt.links.new(f, h.inputs[1])
        beule(nt, b, h.outputs[0], 0.5, 0.02)
    elif kind in ('dielen', 'holz', 'holzhell', 'balken', 'holzalt'):
        # Bretter: Maserung längs der ersten Achse, Fugen zwischen den Brettern (Dielen)
        v = achsen(nt, tc, ax, (0.25, 4.0, 1) if kind != 'balken' else (0.3, 3.0, 1))
        wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'
        wv.inputs['Scale'].default_value = 3.5; wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 3
        nt.links.new(v, wv.inputs['Vector'])
        cols = {'dielen': [(0.0, (0.26, 0.18, 0.11)), (0.6, (0.40, 0.29, 0.18)), (1.0, (0.48, 0.36, 0.23))],
                'holz': [(0.0, (0.22, 0.14, 0.08)), (0.6, (0.34, 0.23, 0.13)), (1.0, (0.42, 0.29, 0.17))],
                'holzhell': [(0.0, (0.42, 0.31, 0.19)), (0.6, (0.56, 0.43, 0.28)), (1.0, (0.64, 0.50, 0.33))],
                'balken': [(0.0, (0.16, 0.11, 0.07)), (0.6, (0.26, 0.18, 0.11)), (1.0, (0.31, 0.22, 0.14))],
                'holzalt': [(0.0, (0.30, 0.27, 0.22)), (0.6, (0.42, 0.38, 0.31)), (1.0, (0.50, 0.46, 0.38))]}[kind]
        col = rampe(nt, wv.outputs['Fac'], cols)
        if kind == 'dielen':
            vb = achsen(nt, tc, ax)
            c, f = ziegel(nt, vb, (1, 1, 1), (0.85, 0.85, 0.85), (0.1, 0.1, 0.1), 1.0, 0.012, 2.6, 0.24, 0.37)
            col = mische(nt, f, nt.nodes.new('ShaderNodeMix').outputs[2] if False else col, (0.08, 0.06, 0.04))
            col2 = nt.nodes.new('ShaderNodeMix'); col2.data_type = 'RGBA'; col2.blend_type = 'MULTIPLY'; col2.inputs['Factor'].default_value = 0.35
            nt.links.new(col, col2.inputs[6]); nt.links.new(c, col2.inputs[7]); col = col2.outputs[2]
        nt.links.new(schmutz(nt, col, 0.6, (0.12, 0.09, 0.06), 0.3) if kind == 'dielen' else col, b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.7
        beule(nt, b, wv.outputs['Fac'], 0.25, 0.01)
    elif kind == 'platten':
        # Steinplatten am Boden
        v = achsen(nt, tc, ax)
        vc = nt.nodes.new('ShaderNodeTexVoronoi'); vc.inputs['Scale'].default_value = 1.6; nt.links.new(v, vc.inputs['Vector'])
        sc = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(vc.outputs['Color'], sc.inputs[0])
        cc = rampe(nt, sc.outputs[0], [(0.0, (0.40, 0.38, 0.34)), (1.0, (0.58, 0.55, 0.49))])
        c, f = ziegel(nt, v, cc, cc, (0.22, 0.20, 0.17), 1.0, 0.015, 0.75, 0.55)
        nz = rauschen(nt, v, 5, 8)
        c = mische(nt, nz, c, (0.33, 0.31, 0.27)) if False else c
        nt.links.new(c, b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.6
        h = nt.nodes.new('ShaderNodeMath'); h.operation = 'SUBTRACT'; nt.links.new(nz, h.inputs[0]); nt.links.new(f, h.inputs[1])
        beule(nt, b, h.outputs[0], 0.5, 0.02)
    elif kind == 'erde':
        v = achsen(nt, tc, ax); n1 = rauschen(nt, v, 3, 10); n2 = rauschen(nt, v, 25, 6)
        c = rampe(nt, n1, [(0.3, (0.26, 0.21, 0.15)), (0.7, (0.38, 0.31, 0.22))])
        c = mische(nt, rampe(nt, n2, [(0.55, (0, 0, 0)), (0.7, (1, 1, 1))]), c, (0.46, 0.41, 0.33))
        nt.links.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.95; beule(nt, b, n1, 0.6, 0.03)
    elif kind == 'binsen':
        # Binsen und Stroh auf dem Boden (Halle um 1150): gelbgrün, kreuz und quer
        v = achsen(nt, tc, ax, (8, 1, 1)); v2 = achsen(nt, tc, ax, (1, 8, 1))
        n1 = rauschen(nt, v, 3, 4); n2 = rauschen(nt, v2, 3, 4)
        mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; nt.links.new(n1, mx.inputs[0]); nt.links.new(n2, mx.inputs[1])
        c = rampe(nt, mx.outputs[0], [(0.4, (0.24, 0.20, 0.13)), (0.62, (0.40, 0.35, 0.22)), (0.8, (0.50, 0.45, 0.30))])
        nt.links.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1.0; beule(nt, b, mx.outputs[0], 0.8, 0.02)
    elif kind in ('eisen', 'gold', 'silber', 'messing', 'blei'):
        col = {'eisen': (0.22, 0.21, 0.20), 'gold': (0.95, 0.72, 0.30), 'silber': (0.85, 0.85, 0.82), 'messing': (0.82, 0.62, 0.32), 'blei': (0.42, 0.44, 0.46)}[kind]
        nz = rauschen(nt, welt(nt), 12, 6)
        c = rampe(nt, nz, [(0.3, tuple(x * 0.7 for x in col)), (0.7, col)])
        nt.links.new(c, b.inputs['Base Color'])
        b.inputs['Metallic'].default_value = 0.0 if kind == 'blei' else 1.0
        b.inputs['Roughness'].default_value = {'eisen': 0.55, 'gold': 0.28, 'silber': 0.25, 'messing': 0.32, 'blei': 0.7}[kind]
        beule(nt, b, nz, 0.15, 0.005)
    elif kind.startswith('stoff') or kind.startswith('teppich') or kind.startswith('behang'):
        # Tuch in einer Farbe; Teppich: Schachbrett mit Rand; Behang: Streifen und Muster
        name = kind.split('_', 1)[1] if '_' in kind else 'rot'
        FARBE = {'rot': (0.55, 0.10, 0.08), 'blau': (0.13, 0.20, 0.42), 'gruen': (0.18, 0.32, 0.16), 'gelb': (0.78, 0.58, 0.18),
                 'leinen': (0.82, 0.78, 0.68), 'braun': (0.36, 0.26, 0.17), 'grau': (0.42, 0.40, 0.36), 'wolle': (0.62, 0.56, 0.46),
                 'purpur': (0.36, 0.10, 0.26), 'weiss': (0.90, 0.88, 0.82)}
        c0 = FARBE.get(name, (0.5, 0.5, 0.5))
        v = achsen(nt, tc, ax)
        n = rauschen(nt, achsen(nt, tc, ax, (40, 40, 40)), 1, 2)
        col = rampe(nt, n, [(0.3, tuple(x * 0.82 for x in c0)), (0.7, c0)])
        if kind.startswith('teppich'):
            ch = nt.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = 5
            ch.inputs['Color1'].default_value = (*L(c0), 1); ch.inputs['Color2'].default_value = (*L((0.78, 0.62, 0.30)), 1)
            nt.links.new(v, ch.inputs['Vector'])
            col = mische(nt, 0.55, col, ch.outputs['Color'])
        elif kind.startswith('behang'):
            wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'; wv.inputs['Scale'].default_value = 1.4
            nt.links.new(v, wv.inputs['Vector'])
            st = rampe(nt, wv.outputs['Fac'], [(0.0, (0, 0, 0)), (0.12, (0, 0, 0)), (0.16, (1, 1, 1)), (0.24, (1, 1, 1)), (0.28, (0, 0, 0))])
            col = mische(nt, st, col, (0.80, 0.62, 0.26))
            ch = nt.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = 9
            ch.inputs['Color1'].default_value = (*L(c0), 1); ch.inputs['Color2'].default_value = (*L(tuple(x * 0.55 for x in c0)), 1)
            nt.links.new(v, ch.inputs['Vector'])
            col = mische(nt, 0.3, col, ch.outputs['Color'])
        nt.links.new(col, b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.95
        try: b.inputs['Sheen Weight'].default_value = 0.4
        except KeyError: pass
        beule(nt, b, n, 0.2, 0.004)
    elif kind in ('stroh', 'sack', 'leder', 'pergament', 'wachs', 'seil', 'kaese', 'schinken', 'ton', 'brot', 'wasser', 'kohle', 'buch_rot', 'buch_braun', 'buch_gruen', 'apfel', 'zwiebel'):
        col = {'stroh': (0.70, 0.58, 0.32), 'sack': (0.56, 0.47, 0.33), 'leder': (0.34, 0.20, 0.11), 'pergament': (0.86, 0.80, 0.64),
               'wachs': (0.90, 0.84, 0.66), 'seil': (0.60, 0.52, 0.38), 'kaese': (0.88, 0.68, 0.28), 'schinken': (0.45, 0.17, 0.10),
               'ton': (0.58, 0.34, 0.20), 'brot': (0.62, 0.42, 0.20), 'wasser': (0.05, 0.07, 0.07), 'kohle': (0.05, 0.05, 0.05),
               'buch_rot': (0.42, 0.10, 0.07), 'buch_braun': (0.30, 0.18, 0.10), 'buch_gruen': (0.14, 0.24, 0.14), 'apfel': (0.60, 0.20, 0.10),
               'zwiebel': (0.62, 0.40, 0.20)}[kind]
        nz = rauschen(nt, welt(nt), 30 if kind in ('sack', 'stroh', 'seil') else 8, 6)
        c = rampe(nt, nz, [(0.3, tuple(x * 0.75 for x in col)), (0.7, col)])
        nt.links.new(c, b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = {'wasser': 0.04, 'wachs': 0.5, 'leder': 0.55, 'ton': 0.6, 'apfel': 0.4}.get(kind, 0.9)
        if kind == 'wachs':
            try:
                b.inputs['Subsurface Weight'].default_value = 0.4; b.inputs['Subsurface Radius'].default_value = (0.05, 0.03, 0.02)
            except KeyError: pass
        beule(nt, b, nz, 0.5 if kind in ('sack', 'stroh') else 0.15, 0.01)
    elif kind.startswith('licht'):
        # Selbstleuchtend: Flamme, Glut, Himmel im Fenster, bunte Scheiben
        col, st = {'licht_flamme': ((1.0, 0.62, 0.22), 8), 'licht_glut': ((1.0, 0.30, 0.06), 6), 'licht_himmel': ((0.80, 0.88, 1.0), 2.2),
                   'licht_kerze': ((1.0, 0.75, 0.40), 18), 'licht_blau': ((0.25, 0.40, 1.0), 2.5), 'licht_rot': ((1.0, 0.20, 0.12), 2.5),
                   'licht_gelb': ((1.0, 0.80, 0.30), 2.5), 'licht_gruen': ((0.30, 0.80, 0.35), 2.5)}[kind]
        b.inputs['Base Color'].default_value = (*L(col), 1)
        b.inputs['Emission Color'].default_value = (*L(col), 1); b.inputs['Emission Strength'].default_value = st
    elif kind == 'sternblau':
        # Gemalte Apsis: tiefes Blau mit goldenen Sternen
        v = achsen(nt, tc, ax)
        vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 7; nt.links.new(v, vo.inputs['Vector'])
        st = rampe(nt, vo.outputs['Distance'], [(0.0, (1, 1, 1)), (0.08, (1, 1, 1)), (0.11, (0, 0, 0))])
        n1 = rauschen(nt, v, 1.5, 4)
        bl = rampe(nt, n1, [(0.3, (0.22, 0.32, 0.62)), (0.7, (0.30, 0.42, 0.72))])
        nt.links.new(mische(nt, st, bl, (0.90, 0.72, 0.30)), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.9
    elif kind == 'feld':
        # Land unter dem Turm: Felder, Wiesen, Wald in Flecken
        v = achsen(nt, tc, ax)
        n1 = rauschen(nt, v, 0.02, 6); n2 = rauschen(nt, v, 0.08, 4)
        c = rampe(nt, n1, [(0.35, (0.20, 0.30, 0.12)), (0.5, (0.42, 0.48, 0.22)), (0.65, (0.62, 0.56, 0.30))])
        c = mische(nt, rampe(nt, n2, [(0.55, (0, 0, 0)), (0.65, (1, 1, 1))]), c, (0.12, 0.20, 0.09))
        nt.links.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1.0
    else:
        raise ValueError(kind)
    MATS[key] = m
    return m

# ---------------------------------------------------------------- Licht und Kamera
def lampe(x, y, z, energie, farbe=(1.0, 0.62, 0.30), r=0.08, name='lampe'):
    li = bpy.data.lights.new(name, 'POINT'); li.energy = energie; li.color = farbe; li.shadow_soft_size = r
    ob = link(bpy.data.objects.new(name, li)); ob.location = (x, y, z); return ob

def flaechenlicht(loc, rot, energie, groesse, farbe=(1, 1, 1), name='flaeche'):
    li = bpy.data.lights.new(name, 'AREA'); li.energy = energie; li.size = groesse; li.color = farbe
    ob = link(bpy.data.objects.new(name, li)); ob.location = loc; ob.rotation_euler = Euler(rot); return ob

def sonne(rot, energie=3.5, farbe=(1.0, 0.93, 0.82)):
    li = bpy.data.lights.new('sonne', 'SUN'); li.energy = energie; li.color = farbe; li.angle = math.radians(2)
    ob = link(bpy.data.objects.new('sonne', li)); ob.rotation_euler = Euler(rot); return ob

def kamera(W, H, zc, xc=0.0, f=30.0):
    """Die Vorderkante des Raums (y = 0, x in ±W/2, z in 0..H) füllt das Bild genau."""
    cam = bpy.data.cameras.new('kamera'); cam.lens = f; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
    cam.clip_start = 0.05; cam.clip_end = 200
    d = W * f / 36
    big = max(W, H)
    cam.shift_y = (H / 2 - zc) / big; cam.shift_x = (0 - xc) / big
    ob = link(bpy.data.objects.new('kamera', cam)); ob.location = (xc, -d, zc); ob.rotation_euler = Euler((math.pi / 2, 0, 0))
    bpy.context.scene.camera = ob
    return ob

def welt_licht(farbe=(0.20, 0.18, 0.16), st=0.25):
    w = bpy.data.worlds.new('welt'); w.use_nodes = True
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (*farbe, 1); bg.inputs[1].default_value = st
    bpy.context.scene.world = w

def leeren():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.lights, bpy.data.cameras):
        for x in list(coll): coll.remove(x)
    MATS.clear()
    for x in list(bpy.data.materials): bpy.data.materials.remove(x)

# ---------------------------------------------------------------- Raumschale
D = 4.4      # Tiefe jedes Raums (von der Schnittkante bis zur Rückwand); der Saal ist tiefer (RAEUME)
WAND = {0: 'bruch', 1: 'bruch', 2: 'putz', 3: 'putzrot'}

def schale(W, H, lv, wand=None, boden=None, decke='balken', fenster=(), kamin=None, nische=None, gewoelbe=False, seiten_fenster=()):
    """Boden, Decke, Seitenwände und Rückwand; fenster: [(x, z0, breite, höhe)] in der Rückwand, kamin: x in der Rückwand,
    nische: (x, breite, höhe) halbrunde Apsis in der Rückwand. Gibt die Rückwand zurück."""
    w = wand or WAND[lv]
    b = boden or ('erde' if lv == 0 else 'binsen' if lv == 1 else 'dielen')
    box(-W / 2 - 0.5, W / 2 + 0.5, -0.5, D + 1.5, -0.4, 0, mat(b, 'xy'), name='boden')
    if b == 'binsen':
        box(-W / 2, W / 2, 0, D, -0.42, -0.01, mat('dielen', 'yx'), name='unterboden')
    # Seitenwände
    for s in (-1, 1):
        sw = box(s * W / 2 if s > 0 else -W / 2 - 1.4, W / 2 + 1.4 if s > 0 else -W / 2, -0.5, D + 1.5, -0.4, H + 1.2, mat(w, 'yz'), name='seite')
        cut = [prisma(bogen_profil(bw, bh), s * W / 2 - 2 * s, s * W / 2 + 2 * s, 'x', None, 'sfenster') for (yy, z0, bw, bh) in seiten_fenster if (yy > 0) == (s > 0)]
        for (yy, z0, bw, bh), c in zip([f for f in seiten_fenster if (f[0] > 0) == (s > 0)], cut):
            c.location = (0, abs(yy), z0)
        if cut: schneide(sw, *cut)
    # Rückwand mit Fenstern (Rundbogen, tiefe Laibung) und Himmel dahinter
    rw = box(-W / 2 - 1.4, W / 2 + 1.4, D, D + 1.3, -0.4, H + 1.2, mat(w, 'xz'), name='rueckwand')
    cutters = []
    for (x, z0, bw, bh) in fenster:
        # Laibung innen weiter als außen (Trichter): zwei Schnitte
        c1 = prisma(bogen_profil(bw * 1.6, bh * 1.15), D - 0.1, D + 0.65, 'y', None, 'laibung'); c1.location = (x, 0, z0 - 0.15)
        c2 = prisma(bogen_profil(bw, bh), D + 0.5, D + 1.5, 'y', None, 'fenster'); c2.location = (x, 0, z0)
        cutters += [c1, c2]
        box(x - bw * 0.8, x + bw * 0.8, D - 0.12, D + 0.65, z0 - 0.2, z0 - 0.12, mat('quader', 'xy'), name='bank')
    if kamin is not None:
        c = prisma(bogen_profil(1.9, 1.8), D - 0.1, D + 0.75, 'y', None, 'kamin'); c.location = (kamin, 0, 0)
        cutters.append(c)
    if nische:
        x, nb, nh = nische
        c = zyl(x, D, 0, nb / 2, nh, None, n=32, smooth=False); c.scale = (1, 0.82, 1)
        cutters.append(c)
    if cutters: schneide(rw, *cutters)
    if fenster:
        flaeche([(-40, D + 6, -10), (40, D + 6, -10), (40, D + 6, 40), (-40, D + 6, 40)], mat('licht_himmel'), 'himmel')
    # Decke
    if gewoelbe:
        # Tonnengewölbe (Segmentbogen) aus Bruchstein; davor die Schnittfläche bis zur Bildkante
        steig = min(2.2, H * 0.55); R = (W * W / 4 + steig * steig) / (2 * steig); zk = H - R
        pts = []
        for i in range(25):
            u = -W / 2 + W * i / 24; pts.append((u, zk + math.sqrt(max(0, R * R - u * u))))
        top = pts + [(W / 2 + 1, H + 1), (-W / 2 - 1, H + 1)]
        g = prisma(top, -0.02, D + 0.5, 'z' if False else 'y', mat('bruch', 'xy'), 'gewoelbe')
    else:
        box(-W / 2 - 0.5, W / 2 + 0.5, -0.5, D + 1.5, H + 0.2, H + 0.6, mat('dielen', 'xy'), name='decke')
        if decke == 'balken':
            n = int(D / 0.9)
            for i in range(n + 1):
                yy = 0.35 + i * (D - 0.5) / n
                box(-W / 2 - 0.3, W / 2 + 0.3, yy - 0.14, yy + 0.14, H - 0.08, H + 0.22, mat('balken', 'xy'), bev=0.02, name='balken')
            # Unterzug längs (auf Kragsteinen)
            box(-0.2, 0.2, -0.5, D + 0.2, H - 0.42, H - 0.08, mat('balken', 'yz'), bev=0.02, name='unterzug')
    return rw

def geruest(W, H):
    """Leerer Raum: Gerüst, Bretter, Mörtelkübel, Leiter."""
    mh = mat('holzalt', 'zx')
    for x in (-W / 2 + 1.0, -W / 2 + 2.6):
        box(x - 0.06, x + 0.06, D - 0.6, D - 0.48, 0, H - 0.3, mh)
        box(x - 0.06, x + 0.06, D - 1.6, D - 1.48, 0, H - 0.3, mh)
    for z in (1.4, 2.8):
        box(-W / 2 + 0.8, -W / 2 + 2.8, D - 1.65, D - 0.42, z, z + 0.05, mat('holzalt', 'xy'))
    dreh(0.8, 3.6, 0, [(0.0, 0), (0.22, 0), (0.25, 0.3), (0.22, 0.32), (0.0, 0.32)], mat('holz'))
    kugel(0.8, 3.6, 0.32, 0.2, mat('putz', 'xy'), sz=0.25)
    for i, (x, y) in enumerate(((1.5, 2.2), (2.3, 3.1), (-0.6, 2.6), (2.8, 4.5))):
        kiste(x, y, 0.12, 0.42, 0.3, 0.24, mat('bruch', 'xz'), rot=(0, 0, 0.4 * i), bev=0.03)
    # Leiter an der rechten Wand
    for s in (-0.22, 0.22):
        kiste(W / 2 - 0.45 + s, 4.0, 1.6, 0.06, 0.06, 3.4, mh, rot=(0.25, 0, 0))
    for i in range(7):
        kiste(W / 2 - 0.45, 4.0 - 0.15 - i * 0.07, 0.3 + i * 0.45, 0.5, 0.04, 0.04, mh, rot=(0.25, 0, 0))
    box(-0.6, 1.8, 4.6, 4.75, 0, 0.05, mat('holzalt', 'xy'))

# ---------------------------------------------------------------- Einrichtung
def tisch(x, y, l, b=0.8, h=0.76, m=None, decke=None, rot=0.0):
    m = m or mat('holz', 'xy')
    g = []
    g.append(kiste(x, y, h - 0.03, l, b, 0.06, m, bev=0.01))
    for s in (-1, 1):
        g.append(kiste(x + s * (l / 2 - 0.35), y, (h - 0.06) / 2, 0.08, b * 0.8, h - 0.06, mat('holz', 'zy'), bev=0.01))
        g.append(kiste(x + s * (l / 2 - 0.35), y, 0.04, 0.12, b * 0.85, 0.08, m, bev=0.01))
    g.append(kiste(x, y, 0.3, l - 0.7, 0.06, 0.06, m))
    if decke:
        g.append(kiste(x, y, h + 0.005, l + 0.04, b + 0.1, 0.012, mat(f'stoff_{decke}', 'xy')))
        g.append(kiste(x, y - b / 2 - 0.05, h - 0.12, l + 0.04, 0.01, 0.24, mat(f'stoff_{decke}', 'xz')))
    for o in g:
        if rot: o.rotation_euler.z = rot
    return g

def bank(x, y, l, h=0.45, m=None, rot=0.0):
    m = m or mat('holz', 'xy')
    kiste(x, y, h - 0.03, l, 0.3, 0.06, m, rot=(0, 0, rot), bev=0.01)
    for s in (-1, 1):
        dx, dy = math.cos(rot) * s * (l / 2 - 0.2), math.sin(rot) * s * (l / 2 - 0.2)
        kiste(x + dx, y + dy, (h - 0.06) / 2, 0.06, 0.26, h - 0.06, m, rot=(0, 0, rot))

def hocker(x, y, h=0.45, m=None):
    m = m or mat('holz', 'xy')
    zyl(x, y, h - 0.05, 0.18, 0.05, m)
    for i in range(3):
        a = i * 2 * math.pi / 3
        zyl(x + 0.11 * math.cos(a), y + 0.11 * math.sin(a), 0, 0.025, h - 0.05, m, rot=(0.12 * math.sin(a), -0.12 * math.cos(a), 0))

def stuhl(x, y, rot=0.0, hoch=1.3, m=None, kissen=None):
    """Lehnstuhl mit gedrechselten Pfosten (Faldstuhl wäre zu modern; so stehen sie in den Handschriften um 1150)."""
    m = m or mat('holz', 'xy')
    c, s = math.cos(rot), math.sin(rot)
    def P(dx, dy): return (x + c * dx - s * dy, y + s * dx + c * dy)
    kiste(*P(0, 0), 0.46, 0.52, 0.46, 0.05, m, rot=(0, 0, rot), bev=0.01)
    for dx in (-0.23, 0.23):
        for dy, hh in ((-0.2, 0.75), (0.2, hoch)):
            px, py = P(dx, dy)
            dreh(px, py, 0, [(0.035, 0), (0.035, hh - 0.08), (0.05, hh - 0.05), (0.0, hh)], m, n=10)
    px, py = P(0, 0.2)
    kiste(px, py, hoch - 0.3, 0.46, 0.04, 0.45, m, rot=(0, 0, rot))
    if kissen:
        kiste(*P(0, 0), 0.52, 0.44, 0.40, 0.07, mat(f'stoff_{kissen}', 'xy'), rot=(0, 0, rot), bev=0.03)

def truhe(x, y, l=1.1, b=0.55, h=0.6, rot=0.0, m=None, offen=False, inhalt=None):
    m = m or mat('holz', 'xz')
    kiste(x, y, h / 2, l, b, h, m, rot=(0, 0, rot), bev=0.015)
    c, s = math.cos(rot), math.sin(rot)
    for f in (-0.36, 0.0, 0.36):
        kiste(x + c * f * l, y + s * f * l, h / 2 + 0.005, 0.06, b + 0.02, h + 0.02, mat('eisen'), rot=(0, 0, rot))
    if offen:
        kiste(x - s * (b / 2 + 0.02), y + c * (b / 2 + 0.02), h + 0.28, l, 0.05, 0.55, m, rot=(0, 0, rot))
        if inhalt:
            kiste(x, y, h - 0.04, l - 0.08, b - 0.08, 0.03, mat(inhalt))
            for i in range(14):
                kugel(x + random.uniform(-l / 2 + 0.1, l / 2 - 0.1), y + random.uniform(-b / 2 + 0.1, b / 2 - 0.1), h - 0.02, 0.05, mat(inhalt), sz=0.3)
    else:
        kiste(x, y, h + 0.04, l, b, 0.08, m, rot=(0, 0, rot), bev=0.03)
        kiste(x - s * 0, y - c * (b / 2 + 0.01), h - 0.06, 0.12, 0.02, 0.16, mat('eisen'), rot=(0, 0, rot))

def fass(x, y, r=0.32, h=0.85, liegend=False, rot=0.0, z=0.0, m=None):
    m = m or mat('holzhell', 'zx')
    prof = [(r * 0.86, 0), (r * 0.95, h * 0.15), (r, h * 0.5), (r * 0.95, h * 0.85), (r * 0.86, h)]
    if liegend:
        ob = dreh(x, y, z + r, [(a, b - h / 2) for a, b in prof], m, n=20, rot=(0, math.pi / 2, rot))
    else:
        ob = dreh(x, y, z, prof, m, n=20)
    # Reifen
    for t in (0.12, 0.3, 0.7, 0.88):
        rr = r * (0.86 + 0.14 * math.sin(math.pi * t)) + 0.006
        zz = h * t
        pr = [(rr, zz - 0.025), (rr, zz + 0.025)]
        if liegend:
            dreh(x, y, z + r, [(a, b - h / 2) for a, b in pr], mat('eisen'), n=20, rot=(0, math.pi / 2, rot))
        else:
            dreh(x, y, z, pr, mat('eisen'), n=20)
    return ob

def sack(x, y, z=0.0, s=1.0, rot=0.0):
    ob = kugel(x, y, z + 0.28 * s, 0.3 * s, mat('sack'), sz=1.05, sx=0.85, sy=0.7)
    ob.rotation_euler.z = rot
    dreh(x, y, z + 0.52 * s, [(0.08 * s, 0), (0.05 * s, 0.08 * s), (0.1 * s, 0.14 * s), (0.0, 0.16 * s)], mat('sack'), n=10)

def regal(x0, x1, y, z0, z1, boeden=3, tiefe=0.35, m=None, an_seite=False):
    m = m or mat('holz', 'xy')
    for i in range(boeden):
        z = z0 + (z1 - z0) * (i + 0.5) / boeden
        if an_seite:
            box(x0, x0 + tiefe, y - (x1 - x0) / 2, y + (x1 - x0) / 2, z, z + 0.04, m)
        else:
            box(x0, x1, y - tiefe, y, z, z + 0.04, m)
    return [(z0 + (z1 - z0) * (i + 0.5) / boeden + 0.04) for i in range(boeden)]

def krug(x, y, z, s=1.0, m=None):
    dreh(x, y, z, [(0.0, 0), (0.06 * s, 0), (0.09 * s, 0.08 * s), (0.08 * s, 0.17 * s), (0.045 * s, 0.22 * s), (0.055 * s, 0.26 * s), (0.0, 0.26 * s)], m or mat('ton'), n=16)

def becher(x, y, z, m=None, s=1.0):
    dreh(x, y, z, [(0.0, 0), (0.035 * s, 0), (0.02 * s, 0.02 * s), (0.015 * s, 0.06 * s), (0.04 * s, 0.1 * s), (0.045 * s, 0.14 * s), (0.0, 0.135 * s)], m or mat('silber'), n=14)

def kerze(x, y, z, h=0.25, leuchter=True, licht=True, m=None):
    if leuchter:
        dreh(x, y, z, [(0.0, 0), (0.08, 0), (0.07, 0.02), (0.02, 0.05), (0.018, 0.22), (0.05, 0.24), (0.05, 0.26), (0.0, 0.26)], m or mat('messing'), n=14)
        z += 0.26
    zyl(x, y, z, 0.022, h, mat('wachs'), n=10)
    kugel(x, y, z + h + 0.035, 0.018, mat('licht_kerze'), sz=2.0)
    if licht: lampe(x, y, z + h + 0.08, 6, (1.0, 0.70, 0.40), 0.02)

def standleuchter(x, y, h=1.5, m=None):
    m = m or mat('eisen')
    for i in range(3):
        a = i * 2 * math.pi / 3
        kiste(x + 0.12 * math.cos(a), y + 0.12 * math.sin(a), 0.06, 0.28, 0.03, 0.03, m, rot=(0, 0.4, a))
    zyl(x, y, 0, 0.022, h, m, n=8)
    dreh(x, y, h, [(0.0, 0), (0.09, 0.0), (0.1, 0.03), (0.0, 0.03)], m, n=14)
    kerze(x, y, h + 0.03, 0.3, leuchter=False)

def fackel(x, y, z, an_seite=0):
    """Fackel im eisernen Halter an der Wand; an_seite: -1 linke Wand, 1 rechte, 0 Rückwand."""
    rot = (0.35, 0, 0) if an_seite == 0 else (0, -0.35 * an_seite, 0)
    kiste(x, y, z, 0.03, 0.03, 0.12, mat('eisen'))
    zyl(x, y, z - 0.25, 0.03, 0.55, mat('holz', 'xz'), rot=rot, n=8)
    ox = -0.12 * an_seite; oy = -0.12 if an_seite == 0 else 0
    kugel(x + ox, y + oy, z + 0.33, 0.06, mat('licht_flamme'), sz=2.2)
    lampe(x + ox * 1.4, y + oy * 1.4, z + 0.45, 60, (1.0, 0.58, 0.28), 0.06)

def kohlenbecken(x, y, s=1.0):
    for i in range(3):
        a = i * 2 * math.pi / 3 + 0.5
        zyl(x + 0.2 * s * math.cos(a), y + 0.2 * s * math.sin(a), 0, 0.02, 0.5 * s, mat('eisen'), rot=(0.25 * math.sin(a), -0.25 * math.cos(a), 0), n=6)
    dreh(x, y, 0.45 * s, [(0.0, 0), (0.15 * s, 0), (0.3 * s, 0.14 * s), (0.31 * s, 0.16 * s), (0.0, 0.16 * s)], mat('eisen'), n=18)
    kugel(x, y, 0.6 * s, 0.24 * s, mat('licht_glut'), sz=0.25)
    lampe(x, y, 0.9 * s, 70, (1.0, 0.42, 0.15), 0.15)

def feuer(x, y, z=0.0, s=1.0):
    for i, a in enumerate((0.2, 1.4, 2.6)):
        zyl(x - 0.25 * s, y, z + 0.08 * s, 0.06 * s, 0.6 * s, mat('holz', 'xz'), rot=(0, math.pi / 2, a), n=8)
    kugel(x, y, z + 0.08 * s, 0.25 * s, mat('licht_glut'), sz=0.3)
    for dx, h in ((-0.1, 0.45), (0.08, 0.6), (0.0, 0.38), (0.15, 0.32)):
        dreh(x + dx * s, y + 0.02 * dx, z + 0.1 * s, [(0.09 * s, 0), (0.07 * s, h * 0.4 * s), (0.0, h * s)], mat('licht_flamme'), n=10)
    lampe(x, y - 0.15, z + 0.45 * s, 110 * s, (1.0, 0.52, 0.20), 0.2)

def kamin_einbau(x, H, prunk=False):
    """Kamin in der Rückwand (Normannenkamin: Rundbogen mit Zickzack), Herdplatte, Rauchfang."""
    box(x - 1.15, x + 1.15, D - 0.55, D + 0.02, -0.02, 0.06, mat('platten', 'xy'))
    feuer(x, D + 0.35, 0.05, 1.0)
    # Bogenrahmen aus hellem Quader
    n = 13
    for i in range(n):
        a = math.pi * i / (n - 1)
        kiste(x + 1.08 * math.cos(a), D - 0.03, 1.8 - 0.95 + 1.08 * math.sin(a) - 0.05 + 0.0, 0.26, 0.14, 0.2, mat('quader', 'xz'), rot=(0, -a + math.pi / 2, 0), bev=0.01)
    for s in (-1, 1):
        box(x + s * 1.08 - 0.13, x + s * 1.08 + 0.13, D - 0.1, D + 0.04, 0, 0.85, mat('quader', 'xz'), bev=0.01)
    if prunk:
        # Zickzack über dem Bogen und Säulchen
        for i in range(10):
            kiste(x - 1.0 + i * 0.22, D - 0.05, 2.15, 0.16, 0.06, 0.16, mat('quader', 'xz'), rot=(0, math.pi / 4, 0))
        for s in (-1, 1):
            dreh(x + s * 1.3, D - 0.12, 0, [(0.1, 0), (0.07, 0.1), (0.06, 0.8), (0.1, 0.9), (0.0, 0.92)], mat('quader', 'xz'), n=12)

def wandbehang(x0, x1, z0, z1, art='rot', y=None, falten=4):
    y = D - 0.03 if y is None else y
    zyl(x0 - 0.1, y - 0.06, z1 + 0.02, 0.025, x1 - x0 + 0.2, mat('holz', 'xz'), rot=(0, math.pi / 2, 0), n=8)
    return tuchbahn(x0, x1, y - 0.04, z0, z1, mat(f'behang_{art}', 'xz'), falten, 0.05)

def fries(W, z, h=0.35):
    """Gemalter Fries unter der Decke: Bänder in Rot, Ocker und Blau."""
    for s, y0, y1, ax in ((0, D - 0.005, D, 'xz'),):
        box(-W / 2, W / 2, y0 - 0.002, y1, z, z + h, mat('behang_blau', ax))
    box(-W / 2, W / 2, D - 0.009, D - 0.004, z - 0.06, z, mat('stoff_rot', 'xz'))
    box(-W / 2, W / 2, D - 0.009, D - 0.004, z + h, z + h + 0.06, mat('stoff_gelb', 'xz'))
    for s in (-1, 1):
        box(s * W / 2 - (0.009 if s > 0 else -0.004), s * W / 2 - (0.004 if s > 0 else -0.009), 0, D, z, z + h, mat('behang_blau', 'yz'))

def teppich(x, y, l, b, art='rot', rot=0.0):
    kiste(x, y, 0.008, l, b, 0.012, mat(f'teppich_{art}', 'xy'), rot=(0, 0, rot))

def bett(x, y, l=2.0, b=1.4, rot=0.0, decke='rot', himmel=None, pracht=0, s_=1.0):
    """Bett mit Kopfteil (rot = 0: Kopf zur Rückwand, -pi/2: Kopf zur rechten Wand); himmel: Betthimmel mit Vorhängen."""
    c, s = math.cos(rot), math.sin(rot)
    def P(dx, dy): return (x + c * dx - s * dy, y + s * dx + c * dy)
    mh = mat('holz', 'xy')
    kiste(*P(0, 0), 0.3 * s_, b, l, 0.2 * s_, mh, rot=(0, 0, rot), bev=0.02)
    kiste(*P(0, 0), 0.47 * s_, b - 0.1, l - 0.1, 0.16 * s_, mat('stoff_leinen', 'xy'), rot=(0, 0, rot), bev=0.06)
    kiste(*P(0, -0.14 * l), 0.56 * s_, b - 0.02, l * 0.7, 0.07, mat(f'stoff_{decke}', 'xy'), rot=(0, 0, rot), bev=0.035)
    kiste(*P(0, -l / 2 + 0.02), 0.42 * s_, b - 0.02, 0.05, 0.3 * s_, mat(f'stoff_{decke}', 'xz'), rot=(0, 0, rot))
    for dx in (-b / 4, b / 4) if b > 1.1 else (0,):
        kiste(*P(dx, l / 2 - 0.3), 0.62 * s_, b * 0.36 if b > 1.1 else b * 0.7, 0.34, 0.13, mat('stoff_weiss', 'xy'), rot=(0, 0, rot), bev=0.055)
    kiste(*P(0, l / 2 + 0.03), (0.6 + 0.18 * pracht) * s_, b + 0.06, 0.08, (1.2 + 0.36 * pracht) * s_, mh, rot=(0, 0, rot), bev=0.02)
    for dx in (-b / 2, b / 2):
        dreh(*P(dx, -l / 2), 0, [(0.05, 0), (0.05, 0.6 * s_), (0.07, 0.65 * s_), (0.0, 0.72 * s_)], mh, n=10)
    if not himmel: return
    hh = 2.3
    tm = mat(f'stoff_{himmel}', 'xz')
    for dx in (-b / 2, b / 2):
        for dy in (-l / 2, l / 2):
            dreh(*P(dx, dy), 0, [(0.05, 0), (0.045, 0.1), (0.04, hh), (0.0, hh + 0.02)], mh, n=10)
    kiste(*P(0, 0), hh + 0.04, b + 0.14, l + 0.14, 0.08, mat(f'stoff_{himmel}', 'xy'), rot=(0, 0, rot))
    # Behang (Lambrequin) rundum
    for dx, dy, w, r2 in ((0, -l / 2 - 0.07, b + 0.14, 0), (0, l / 2 + 0.07, b + 0.14, 0), (-b / 2 - 0.07, 0, l + 0.14, math.pi / 2), (b / 2 + 0.07, 0, l + 0.14, math.pi / 2)):
        kiste(*P(dx, dy), hh - 0.14, w, 0.02, 0.28, tm, rot=(0, 0, rot + r2))
    # Rückwärtiger Vorhang und gerafft an den Pfosten
    o = tuchbahn(-b / 2, b / 2, 0, 0.05, hh - 0.2, tm, 5, 0.04); o.rotation_euler.z = rot; o.location = (*P(0, l / 2 + 0.04), 0)
    for dx in (-1, 1):
        for dy in (-1, 1):
            o = tuchbahn(-0.2, 0.2, 0, 0.05, hh - 0.2, tm, 3, 0.07)
            o.rotation_euler.z = rot + math.pi / 2
            o.location = (*P(dx * (b / 2 + 0.03), dy * (l / 2 - 0.22)), 0)

def schild_wand(x, y, z, farbe='rot', s=1.0, rot=0.0, art='drachen'):
    """Normannischer Langschild (oben rund, unten spitz) an der Wand, Fläche zur Kamera."""
    pts = []
    for i in range(13):
        a = math.pi * i / 12
        pts.append((0.32 * s * math.cos(a), 0.25 * s + 0.12 * s * math.sin(a)))
    pts = [(0.0, -0.75 * s)] + pts[::-1][::-1]
    pts = [(0.0, -0.75 * s), (0.32 * s, 0.25 * s)] + [(0.32 * s * math.cos(math.pi * i / 12), 0.25 * s + 0.12 * s * math.sin(math.pi * i / 12)) for i in range(1, 12)] + [(-0.32 * s, 0.25 * s)]
    if art == 'rund':
        pts = [(0.35 * s * math.cos(2 * math.pi * i / 20), 0.35 * s * math.sin(2 * math.pi * i / 20)) for i in range(20)]
    ob = prisma(pts, 0, 0.04, 'y', mat(f'stoff_{farbe}', 'xz'), 'schild')
    ob.location = (x, y, z); ob.rotation_euler.z = rot
    b = kugel(x, y - 0.03, z + (0.0 if art == 'rund' else 0.05 * s), 0.06 * s, mat('eisen'), sy=0.5)
    return ob

def speer(x, y, z0, h=2.6, rot=(0, 0, 0)):
    zyl(x, y, z0, 0.018, h, mat('holz', 'xz'), rot=rot, n=6)
    ob = dreh(x, y, z0 + h, [(0.025, 0), (0.035, 0.05), (0.0, 0.3)], mat('eisen'), n=6)
    ob.rotation_euler = Euler(rot)
    # Spitze an die Spitze des gedrehten Schafts
    v = Euler(rot).to_matrix() @ Vector((0, 0, h))
    ob.location = (x + v.x, y + v.y, z0 + v.z)

def armbrust(x, y, z, rot=0.0):
    kiste(x, y, z, 0.07, 0.07, 0.75, mat('holz', 'xz'), rot=(0, 0, rot))
    kiste(x, y - 0.03, z + 0.25, 0.7, 0.04, 0.05, mat('holz', 'xz'), rot=(0, 0, rot))
    kiste(x, y - 0.04, z + 0.22, 0.7, 0.01, 0.01, mat('seil'), rot=(0, 0, rot))

def kettenhemd(x, y, s=1.0):
    """Kettenhemd auf einem Ständer (Kreuz aus Holz)."""
    zyl(x, y, 0, 0.03, 1.55 * s, mat('holz', 'xz'), n=8)
    kiste(x, y, 1.45 * s, 0.55 * s, 0.05, 0.05, mat('holz', 'xz'))
    dreh(x, y, 0.5 * s, [(0.26 * s, 0), (0.24 * s, 0.4 * s), (0.22 * s, 0.75 * s), (0.25 * s, 0.9 * s), (0.08 * s, 1.0 * s), (0.0, 1.0 * s)], mat('eisen'), n=16).scale = (1, 0.6, 1)
    kugel(x, y, 1.62 * s, 0.13 * s, mat('eisen'), sz=1.1)

def buch(x, y, z, b=0.22, t=0.3, d=0.06, art='buch_rot', rot=0.0, offen=False):
    if offen:
        for s in (-1, 1):
            kiste(x + s * b / 2 * math.cos(rot), y + s * b / 2 * math.sin(rot), z + 0.012, b, t, 0.02, mat('pergament'), rot=(0, s * 0.08, rot))
        kiste(x, y, z + 0.003, 2 * b + 0.02, t + 0.02, 0.006, mat(art), rot=(0, 0, rot))
    else:
        kiste(x, y, z + d / 2, b, t, d, mat(art), rot=(0, 0, rot), bev=0.004)

def rolle(x, y, z, l=0.32, rot=0.0):
    zyl(x, y, z + 0.03, 0.03, l, mat('pergament'), rot=(math.pi / 2, 0, rot), n=10)

def muenzen(x, y, z, r=0.25, h=0.12, m='gold'):
    dreh(x, y, z, [(r, 0), (r * 0.7, h * 0.6), (0.0, h)], mat(m), n=24)

# ---------------------------------------------------------------- Räume
# Jeder Raum: Maße (W, H) und eine Funktion (lv) -> Kamerahöhe; lv 0 ist der leere Raum.
def r_vorratskeller(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, wand='bruch', boden='erde' if lv < 2 else 'platten', gewoelbe=True, fenster=[(2.2, 2.4, 0.35, 0.75)])
    grundlicht(4.0)
    if lv == 0:
        geruest(W, H); lampe(0, 3, 2.5, 60, (1, 0.75, 0.5), 0.3); return 2.1
    # Fässer an der Rückwand, Säcke, ein Regal mit Krügen
    for i, x in enumerate((-3.2, -2.5, -1.8)):
        fass(x, D - 0.55, 0.33, 0.9)
    for i, (x, y) in enumerate(((0.3, D - 0.5), (0.85, D - 0.6), (0.55, D - 1.1), (1.3, D - 0.45))):
        sack(x, y, 0, 1.0, i)
    zs = regal(W / 2 - 0.4, W / 2, 3.0, 0.3, 2.2, 3, 0.4, an_seite=True)
    for z in zs:
        for j in range(4): krug(W / 2 - 0.2, 2.2 + j * 0.42, z, 0.9 + 0.2 * (j % 2), mat('ton'))
    fackel(-W / 2 + 0.05, 2.5, 2.0, -1)
    if lv >= 2:
        # Fasslager (liegend auf Balken), Schinken und Würste unter dem Gewölbe, Käse auf dem Regal, Kisten
        box(-W / 2 + 0.3, -W / 2 + 1.3, 1.0, 4.2, 0, 0.18, mat('balken', 'yz'))
        for j in range(3):
            fass(-W / 2 + 0.8, 1.5 + j * 0.95, 0.38, 0.95, liegend=True, rot=math.pi / 2, z=0.18)
        box(-2.5, 2.5, D - 1.4, D - 1.3, 2.9, 3.0, mat('balken', 'xz'))
        for j in range(7):
            xx = -2.2 + j * 0.7
            zyl(xx, D - 1.35, 2.5, 0.006, 0.4, mat('seil'), n=4)
            kugel(xx, D - 1.35, 2.35, 0.13, mat('schinken'), sz=1.8 if j % 2 else 1.2)
        for z in zs[:2]:
            dreh(W / 2 - 0.2, 4.0, z, [(0.0, 0), (0.17, 0), (0.18, 0.04), (0.17, 0.1), (0.0, 0.1)], mat('kaese'), n=18)
        for (x, y) in ((1.8, D - 0.5), (2.5, D - 0.6)):
            kiste(x, y, 0.25, 0.6, 0.5, 0.5, mat('holzhell', 'xz'), rot=(0, 0, 0.2), bev=0.01)
        kiste(2.1, D - 0.55, 0.65, 0.5, 0.45, 0.3, mat('holzhell', 'xz'), rot=(0, 0, -0.1), bev=0.01)
    if lv >= 3:
        # Schreibpult des Kellermeisters mit Kerbhölzern und Kerze, mehr Fässer, zweite Fackel, Salzfass, Äpfel
        tisch(1.2, 2.2, 1.4, 0.7)
        hocker(1.2, 1.6)
        for j in range(5): kiste(0.8 + j * 0.1, 2.25, 0.79, 0.02, 0.35, 0.02, mat('holzhell', 'xy'), rot=(0, 0, 0.1 * j))
        kerze(1.7, 2.3, 0.76, 0.2, leuchter=False)
        for x in (-1.1, -0.4):
            fass(x, D - 0.5, 0.3, 0.8)
        fass(-0.75, D - 0.5, 0.28, 0.7, z=0.8)
        fackel(W / 2 - 0.05, 4.8, 2.0, 1)
        dreh(-1.6, 2.0, 0, [(0.0, 0), (0.32, 0), (0.36, 0.25), (0.0, 0.25)], mat('holzhell', 'xz'), n=18)
        for i in range(12): kugel(-1.6 + random.uniform(-0.2, 0.2), 2.0 + random.uniform(-0.2, 0.2), 0.27, 0.05, mat('apfel'))
    return 2.1

def r_saal(lv):
    W, H = 8.0, 8.7
    fen = [(-2.6, 2.2, 0.8, 1.7), (2.6, 2.2, 0.8, 1.7)]
    # Galerie in der Mauer: Bogenreihe im oberen Geschoss
    gal = [(-3.0 + i * 1.2, 5.4, 0.7, 1.6) for i in range(6)]
    rw = schale(W, H, lv, fenster=fen + [g for g in gal if lv > 0][:6:1] if lv > 0 else fen + gal, kamin=0.0 if lv > 0 else None)
    grundlicht(H)
    sonne((math.radians(60), 0, math.radians(195)), 2.5)
    if lv == 0:
        geruest(W, H); return 3.6
    kamin_einbau(0.0, H, prunk=lv >= 3)
    # Hohe Tafel auf dem Podest, lange Tafel quer davor, Bänke
    box(-3.4, 3.4, D - 2.4, D - 0.0, 0, 0.25 if lv >= 2 else 0.18, mat('dielen' if lv >= 2 else 'holz', 'xy'), bev=0.02)
    if lv == 1:
        tisch(0, D - 1.7, 4.4, 0.8, 0.76 + 0.18, decke=None)
        bank(0, D - 1.1, 4.0, 0.45 + 0.18)
        tisch(-2.0, 2.4, 3.0, 0.8, rot=math.pi / 2)
        bank(-2.6, 2.4, 2.8, rot=math.pi / 2); bank(-1.4, 2.4, 2.8, rot=math.pi / 2)
        for xx in (-2.0,):
            for j in range(3): becher(xx + 0.1 * (j % 2), 1.6 + j * 0.7, 0.76, mat('ton'))
        fackel(-W / 2 + 0.05, 3.0, 2.4, -1); fackel(W / 2 - 0.05, 3.0, 2.4, 1)
        return 3.6
    tisch(0, D - 1.7, 4.4, 0.8, 0.76 + 0.25, decke='leinen')
    for xx in (-1.4, 0, 1.4):
        stuhl(xx, D - 1.15, math.pi, 1.4 if xx == 0 else 1.15, kissen='rot' if lv >= 3 else None)
    for xx in (-2.2, 2.2):
        tisch(xx, 2.3, 2.8, 0.8, rot=math.pi / 2, decke='leinen')
        bank(xx - 0.6, 2.3, 2.6, rot=math.pi / 2); bank(xx + 0.6, 2.3, 2.6, rot=math.pi / 2)
        for j in range(3):
            becher(xx + 0.12 * (j % 2 * 2 - 1), 1.5 + j * 0.7, 0.77, mat('silber' if lv >= 3 else 'ton'))
    for xx in (-1.2, 0.4, 1.2):
        becher(xx, D - 1.8, 0.77 + 0.25, mat('gold' if lv >= 3 else 'silber'))
    krug(-0.4, D - 1.6, 0.77 + 0.25, 1.1, mat('silber' if lv >= 3 else 'ton'))
    dreh(0.8, D - 1.65, 0.77 + 0.25, [(0.0, 0), (0.22, 0.0), (0.26, 0.05), (0.0, 0.04)], mat('silber'), n=20)
    kugel(0.8, D - 1.65, 0.86 + 0.25, 0.12, mat('brot'), sz=0.6)
    # Wandbehänge zwischen den Fenstern, Radleuchter an der Decke
    wandbehang(-3.6, -1.5, 3.9, 5.0, 'rot'); wandbehang(1.5, 3.6, 3.9, 5.0, 'blau')
    for xx in (-2.6, 2.6):
        pass
    def radleuchter(x, y, z, r, n):
        dreh(x, y, z, [(r, 0), (r + 0.03, 0.03), (r, 0.06), (r - 0.03, 0.03), (r, 0)], mat('eisen'), n=32, kappen=False)
        for i in range(4):
            a = i * math.pi / 2 + 0.4
            zyl(x, y, z + 0.04, 0.008, math.hypot(r, H - z), mat('eisen'), n=4, rot=(math.atan2(r, H - z) * math.sin(a) * -1, math.atan2(r, H - z) * math.cos(a), 0))
        for i in range(n):
            a = i * 2 * math.pi / n
            kerze(x + r * math.cos(a), y + r * math.sin(a), z + 0.06, 0.18, leuchter=False, licht=(i % 2 == 0))
    radleuchter(0, 2.6, 5.6, 0.9, 10)
    fackel(-W / 2 + 0.05, 3.0, 2.6, -1); fackel(W / 2 - 0.05, 3.0, 2.6, 1)
    if lv >= 3:
        fries(W, 3.35, 0.32)
        radleuchter(0, 4.4, 5.8, 0.7, 8)
        teppich(0, 2.0, 1.8, 3.2, 'rot')
        # Fahnen mit Wappen hoch an den Seitenwänden
        for s in (-1, 1):
            o = tuchbahn(-0.5, 0.5, 0, 0.0, 1.6, mat('behang_gelb' if s < 0 else 'behang_rot', 'xz'), 2, 0.04)
            o.rotation_euler.z = s * math.pi / 2; o.location = (s * (W / 2 - 0.04), 3.0, 4.0)
        for (x, y) in ((-3.2, 1.0), (3.2, 1.0)):
            standleuchter(x, y, 1.6)
        # Spielmann: Harfe und Hocker
        hocker(3.0, 3.6)
        hp = [(0.0, 0.0), (0.12, 0.0), (0.42, 0.9), (0.36, 1.0), (0.04, 0.9)]
        ob = prisma(hp, 0, 0.04, 'y', mat('holz', 'xz'), 'harfe'); ob.location = (2.8, 3.4, 0.45)
    return 3.6

def kemenate_fenster(): return [(1.0, 1.2, 0.7, 1.4)]

def r_kemenate(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=kemenate_fenster(), kamin=-1.8 if lv > 0 else None)
    grundlicht(H)
    sonne((math.radians(58), 0, math.radians(200)), 3.0)
    if lv == 0:
        geruest(W, H); return 2.1
    kamin_einbau(-1.8, H, prunk=lv >= 3)
    bett(2.85, 2.9, 2.1, 1.5, rot=-math.pi / 2, decke='blau' if lv == 1 else 'rot', himmel='gruen' if lv == 2 else 'rot' if lv >= 3 else None, pracht=lv - 1)
    truhe(-3.3, D - 0.55, 1.0, 0.5, 0.55)
    hocker(-0.7, 2.6)
    kiste(-3.75, 3.0, 1.6, 0.06, 0.06, 0.06, mat('holz'))
    o = tuchbahn(-0.25, 0.25, 0, 0.9, 1.6, mat('stoff_braun', 'xz'), 2, 0.05); o.rotation_euler.z = math.pi / 2; o.location = (-3.93, 3.0, 0)
    if lv >= 2:
        teppich(0.6, 2.4, 2.4, 1.8, 'blau')
        stuhl(-0.6, 1.9, -2.4, 1.2, kissen='rot')
        tisch(-3.3, 1.9, 0.9, 0.55, 0.75, rot=math.pi / 2)
        dreh(-3.3, 1.7, 0.75, [(0.0, 0), (0.1, 0), (0.18, 0.08), (0.0, 0.07)], mat('messing'), n=18)
        krug(-3.3, 2.2, 0.75, 1.0, mat('messing'))
        standleuchter(1.6, 4.4, 1.4)
        wandbehang(-0.4, 0.4, 1.4, 3.0, 'rot', falten=2) if lv == 2 else None
    if lv >= 3:
        fries(W, 3.1, 0.3)
        stuhl(-2.0, 1.6, -1.4, 1.2, kissen='blau')
        box(0.55, 1.45, D - 0.15, D + 0.6, 1.0, 1.08, mat('stoff_rot', 'xy'), bev=0.02)
        kerze(-3.55, D - 0.55, 0.59, 0.22); kerze(-3.05, D - 0.55, 0.59, 0.18)
        wandbehang(-0.6, 0.4, 1.0, 2.9, 'gruen', falten=3)
        fp = [(0.0, -0.3), (0.12, -0.25), (0.13, 0.05), (0.08, 0.12), (0.03, 0.4), (-0.03, 0.4), (-0.08, 0.12), (-0.13, 0.05), (-0.12, -0.25)]
        ob = prisma(fp, 0, 0.06, 'y', mat('holzhell', 'xz'), 'fidel'); ob.location = (-3.2, D - 0.09, 1.6)
    return 2.1

def grundlicht(H, st=1.0, x=0.0):
    """Weiches Licht von vorn (der offene Schnitt), sonst wären die Räume schwarz."""
    flaechenlicht((x, -5, H * 0.65), (math.radians(90), 0, 0), 560 * st * (H / 4) ** 1.3, 7, (1.0, 0.92, 0.82))

# ---------------------------------------------------------------- weitere Einrichtung
def eimer(x, y, z=0.0, s=1.0, m=None):
    dreh(x, y, z, [(0.0, 0), (0.13 * s, 0), (0.16 * s, 0.3 * s), (0.15 * s, 0.3 * s), (0.12 * s, 0.02 * s), (0.0, 0.02 * s)], m or mat('holzhell', 'zx'), n=16)
    for t in (0.06, 0.24):
        dreh(x, y, z, [(0.132 * s + 0.03 * s * t / 0.3 + 0.004, t * s), (0.132 * s + 0.03 * s * t / 0.3 + 0.004, t * s + 0.025 * s)], mat('eisen'), n=16)

def brunnenkopf(x, y, lv):
    q = mat('quader', 'xz')
    dreh(x, y, -0.4, [(0.95, 0), (0.95, 1.15), (0.98, 1.2), (0.62, 1.2), (0.62, 0.4), (0.0, 0.4)], q, n=28)
    kugel(x, y, 0.45, 0.6, mat('wasser'), sz=0.02)
    mh = mat('balken', 'xz')
    for s in (-1, 1):
        box(x + s * 1.05 - 0.09, x + s * 1.05 + 0.09, y - 0.09, y + 0.09, 0, 2.0, mh, bev=0.02)
    zyl(x - 1.1, y, 1.65, 0.12, 2.2, mat('holz', 'xz'), rot=(0, math.pi / 2, 0), n=14)
    for i in range(6):
        zyl(x - 0.5 + i * 0.09, y, 1.65, 0.135, 0.08, mat('seil'), rot=(0, math.pi / 2, 0), n=14)
    # Kurbel
    kiste(x + 1.2, y - 0.0, 1.5, 0.05, 0.05, 0.4, mat('eisen'))
    kiste(x + 1.32, y, 1.32, 0.22, 0.04, 0.04, mat('eisen'))
    zyl(x - 0.2, y - 0.12, 0.95, 0.012, 0.75, mat('seil'), n=5)
    eimer(x - 0.2, y - 0.12, 0.6, 1.0)
    if lv >= 3:
        # Brunnenhaus: Dach aus Brettern auf den Pfosten, großes Rad
        for s in (-1, 1):
            kiste(x, y + s * 0.55, 2.35, 2.5, 1.3, 0.06, mat('holzalt', 'xy'), rot=(s * 0.55, 0, 0))
        box(x - 1.2, x + 1.2, y - 0.08, y + 0.08, 2.0, 2.15, mh)
        dreh(x + 1.4, y, 1.65, [(0.75, -0.04), (0.75, 0.04)], mat('holz', 'xz'), n=24, rot=(0, math.pi / 2, 0))
        for i in range(4):
            kiste(x + 1.4, y, 1.65, 0.05, 1.45, 0.06, mat('holz', 'xz'), rot=(i * math.pi / 4, 0, 0))

def trog(x, y, l=1.8, b=0.6, h=0.55):
    q = mat('quader', 'xz')
    box(x - l / 2, x + l / 2, y - b / 2, y + b / 2, 0, h, q, bev=0.02)
    box(x - l / 2 + 0.08, x + l / 2 - 0.08, y - b / 2 + 0.08, y + b / 2 - 0.08, h - 0.08, h + 0.002, mat('wasser', 'xy'))

def pritsche(x, y, l=1.9, b=0.8, rot=0.0, decke='braun', z=0.0):
    kiste(x, y, z + 0.14, b, l, 0.2, mat('holz', 'xy'), rot=(0, 0, rot), bev=0.01)
    kiste(x, y, z + 0.28, b - 0.08, l - 0.1, 0.1, mat('stroh', 'xy'), rot=(0, 0, rot), bev=0.04)
    c, s = math.cos(rot), math.sin(rot)
    kiste(x + s * 0.25, y - c * 0.25, z + 0.35, b - 0.04, l * 0.55, 0.05, mat(f'stoff_{decke}', 'xy'), rot=(0, 0, rot + 0.05), bev=0.02)

def etagenbett(x, y, l=1.9, b=0.8, rot=0.0):
    c, s = math.cos(rot), math.sin(rot)
    mh = mat('balken', 'xy')
    for dx in (-b / 2, b / 2):
        for dy in (-l / 2, l / 2):
            box(x + c * dx - s * dy - 0.05, x + c * dx - s * dy + 0.05, y + s * dx + c * dy - 0.05, y + s * dx + c * dy + 0.05, 0, 2.0, mh)
    pritsche(x, y, l, b, rot, 'braun', 0.1)
    pritsche(x, y, l, b, rot, 'grau', 1.15)

def waffenstaender(x, y, n=6, rot=0.0, l=1.6):
    """Gestell für Speere an der Rückwand (Querholz oben und unten)."""
    c, s = math.cos(rot), math.sin(rot)
    kiste(x, y, 0.35, l, 0.18, 0.08, mat('holz', 'xz'), rot=(0, 0, rot))
    kiste(x, y + 0.05, 1.7, l, 0.08, 0.08, mat('holz', 'xz'), rot=(0, 0, rot))
    for i in range(n):
        f = -l / 2 + 0.15 + i * (l - 0.3) / max(1, n - 1)
        speer(x + c * f, y + s * f - 0.02, 0.05, 2.55, (0.06, 0, 0))

def helm(x, y, z, s=1.0):
    """Normannischer Nasalhelm: Kegel mit Nasenschutz."""
    dreh(x, y, z, [(0.12 * s, 0), (0.125 * s, 0.08 * s), (0.08 * s, 0.2 * s), (0.0, 0.27 * s)], mat('eisen'), n=16)
    kiste(x, y - 0.12 * s, z - 0.02, 0.03 * s, 0.015, 0.16 * s, mat('eisen'))

def glocke(x, y, z):
    kiste(x, y + 0.2, z + 0.25, 0.06, 0.4, 0.06, mat('eisen'))
    dreh(x, y, z - 0.35, [(0.2, 0), (0.18, 0.05), (0.12, 0.22), (0.11, 0.3), (0.05, 0.35), (0.0, 0.36)], mat('messing'), n=20)

def schreibpult(x, y, rot=0.0, buch_art='buch_rot'):
    c, s = math.cos(rot), math.sin(rot)
    mh = mat('holz', 'xy')
    for dx in (-0.3, 0.3):
        kiste(x + c * dx, y + s * dx, 0.5, 0.06, 0.5, 1.0, mh, rot=(0, 0, rot))
    kiste(x, y, 1.08, 0.75, 0.55, 0.04, mh, rot=(-0.45, 0, rot), bev=0.01)
    buch(x, y - 0.02, 1.11, 0.2, 0.3, 0.02, buch_art, rot=rot, offen=True)
    dreh(x + c * 0.42, y + s * 0.42, 1.0, [(0.0, 0), (0.035, 0), (0.035, 0.05), (0.0, 0.05)], mat('ton'), n=10)
    kiste(x + c * 0.42, y + s * 0.42, 1.1, 0.005, 0.005, 0.22, mat('stoff_weiss'), rot=(0.3, 0.2, rot))

def rechentisch(x, y):
    """Schachbretttuch des Rechnungshofs (Exchequer) mit Rechenpfennigen."""
    tisch(x, y, 2.0, 1.1, 0.78)
    kiste(x, y, 0.79, 2.0, 1.1, 0.01, mat('teppich_gruen', 'xy'))
    for i in range(18):
        dreh(x + random.uniform(-0.9, 0.9), y + random.uniform(-0.45, 0.45), 0.8, [(0.025, 0), (0.025, 0.008), (0.0, 0.008)], mat(random.choice(('silber', 'messing'))), n=10)

def waage(x, y, z):
    zyl(x, y, z, 0.012, 0.4, mat('messing'), n=6)
    kiste(x, y, z + 0.4, 0.4, 0.012, 0.012, mat('messing'))
    for s in (-1, 1):
        zyl(x + s * 0.2, y, z + 0.2, 0.003, 0.2, mat('messing'), n=4)
        dreh(x + s * 0.2, y, z + 0.18, [(0.0, 0), (0.07, 0.02), (0.0, 0.02)], mat('messing'), n=12)

def armarium(x, y, w=1.6, h=2.0, rot=0.0, buecher=3):
    """Bücherschrank mit offenen Türen."""
    c, s = math.cos(rot), math.sin(rot)
    mh = mat('holz', 'xz')
    kiste(x, y, h / 2, w, 0.45, h, mh, rot=(0, 0, rot), bev=0.01)
    kiste(x - s * -0.23, y - c * 0.23, h / 2, w - 0.12, 0.02, h - 0.14, mat('balken', 'xz'), rot=(0, 0, rot))
    for i in range(buecher):
        z = 0.15 + i * (h - 0.3) / buecher
        kiste(x - s * -0.0, y - c * 0.02, z, w - 0.12, 0.4, 0.03, mh, rot=(0, 0, rot))
        xx = -w / 2 + 0.12
        while xx < w / 2 - 0.15:
            bw = random.uniform(0.05, 0.11); bh = random.uniform(0.22, 0.34)
            kiste(x + c * xx, y + s * xx - 0.05, z + 0.015 + bh / 2, bw, 0.26, bh, mat(random.choice(('buch_rot', 'buch_braun', 'buch_gruen', 'leder'))), rot=(0, 0, rot))
            xx += bw + 0.01
    for sd in (-1, 1):
        kiste(x + c * sd * (w / 2 + 0.33), y + s * sd * (w / 2 + 0.33) - 0.4, h / 2, 0.05, 0.75, h - 0.1, mh, rot=(0, 0, rot - sd * 0.5))

def holzpferd(x, y, rot=0.0):
    mh = mat('holzhell', 'xz')
    kiste(x, y, 0.28, 0.5, 0.15, 0.16, mh, rot=(0, 0, rot), bev=0.02)
    kiste(x + 0.26 * math.cos(rot), y + 0.26 * math.sin(rot), 0.45, 0.1, 0.1, 0.26, mh, rot=(0, -0.4, rot), bev=0.02)
    kiste(x + 0.33 * math.cos(rot), y + 0.33 * math.sin(rot), 0.56, 0.2, 0.09, 0.09, mh, rot=(0, 0.3, rot), bev=0.02)
    for dx in (-0.18, 0.18):
        for dy in (-0.06, 0.06):
            kiste(x + dx * math.cos(rot) - dy * math.sin(rot), y + dx * math.sin(rot) + dy * math.cos(rot), 0.12, 0.04, 0.04, 0.2, mh)
    kiste(x, y, 0.05, 0.6, 0.22, 0.04, mat('holz', 'xz'), rot=(0, 0, rot))
    for dx in (-0.24, 0.24):
        for dy in (-0.12, 0.12):
            zyl(x + dx * math.cos(rot) - dy * math.sin(rot), y + dx * math.sin(rot) + dy * math.cos(rot) - 0.02, 0.05, 0.05, 0.04, mat('holz'), rot=(math.pi / 2, 0, rot), n=12)

def wiege(x, y, rot=0.0):
    mh = mat('holz', 'xz')
    kiste(x, y, 0.35, 0.5, 0.9, 0.3, mh, rot=(0, 0, rot), bev=0.03)
    kiste(x, y, 0.42, 0.42, 0.82, 0.18, mat('stoff_weiss', 'xy'), rot=(0, 0, rot), bev=0.05)
    for dy in (-0.4, 0.4):
        kiste(x - math.sin(rot) * dy, y + math.cos(rot) * dy, 0.12, 0.6, 0.06, 0.24, mh, rot=(0, 0, rot))

def quintana(x, y):
    """Übungspuppe für den Lanzenstoß der Knappen."""
    zyl(x, y, 0, 0.07, 1.9, mat('balken', 'xz'), n=10)
    kiste(x, y, 1.6, 1.0, 0.08, 0.08, mat('holz', 'xz'))
    schild_wand(x - 0.35, y - 0.06, 1.25, 'gelb', 0.7)
    kiste(x + 0.45, y, 1.35, 0.06, 0.06, 0.5, mat('sack'))

def reliquiar(x, y, z, s=1.0):
    """Hausförmiger Reliquienschrein."""
    kiste(x, y, z + 0.12 * s, 0.42 * s, 0.2 * s, 0.24 * s, mat('gold'), bev=0.01)
    for sd in (-1, 1):
        kiste(x, y + sd * 0.06 * s, z + 0.29 * s, 0.44 * s, 0.14 * s, 0.02, mat('gold'), rot=(sd * 0.7, 0, 0))
    for i in range(5):
        kugel(x - 0.16 * s + i * 0.08 * s, y - 0.1 * s, z + 0.13 * s, 0.018 * s, mat('stoff_rot' if i % 2 else 'stoff_blau'))

def altar(x, y, lv):
    q = mat('quader', 'xz')
    box(x - 1.0, x + 1.0, y - 0.45, y + 0.45, 0, 1.0, q, bev=0.02)
    box(x - 1.08, x + 1.08, y - 0.5, y + 0.5, 1.0, 1.08, q, bev=0.02)
    box(x - 1.1, x + 1.1, y - 0.52, y + 0.52, 1.08, 1.1, mat('stoff_weiss', 'xy'))
    if lv >= 2:
        box(x - 0.98, x + 0.98, y - 0.47, y - 0.455, 0.05, 1.0, mat('behang_rot', 'xz'))
    cm = mat('gold' if lv >= 3 else 'messing' if lv >= 2 else 'holz', 'xz')
    kiste(x, y + 0.2, 1.1 + 0.4, 0.05, 0.05, 0.8, cm)
    kiste(x, y + 0.2, 1.1 + 0.6, 0.36, 0.05, 0.05, cm)
    for sd in ((-0.7, 0.7) if lv < 2 else (-0.8, -0.45, 0.45, 0.8)):
        kerze(x + sd, y, 1.1, 0.3, m=mat('messing' if lv >= 2 else 'eisen'))
    if lv >= 2:
        reliquiar(x, y - 0.18, 1.1, 0.9)
        dreh(x + 0.25, y - 0.15, 1.1, [(0.0, 0), (0.05, 0), (0.015, 0.04), (0.012, 0.1), (0.05, 0.16), (0.055, 0.2), (0.0, 0.19)], mat('gold'), n=16)

def apsis(x, nb, nh, art):
    """Innenschale der Apsis: halbrunde Wand mit Halbkuppel (gemalt)."""
    r = nb / 2; tief = 1.04; n = 24
    bm = bmesh.new(); ringe = []
    hz = nh - r
    stufen = [(0.0, 0.0)] + [(hz, 0.0)] + [(hz + r * math.sin(math.pi / 2 * k / 6), math.cos(math.pi / 2 * k / 6)) for k in range(1, 7)]
    for z, f in stufen:
        ring = []
        for i in range(n + 1):
            a = math.pi * i / n
            ring.append(bm.verts.new((x - r * f * math.cos(a), D + tief * f * math.sin(a) - 0.01, z)))
        ringe.append(ring)
    for a_, b_ in zip(ringe, ringe[1:]):
        for i in range(n):
            if a_[i] is b_[i]: continue
            try:
                f = bm.faces.new((a_[i], a_[i + 1], b_[i + 1], b_[i])); f.smooth = True
            except ValueError:
                pass
    ob = mesh_obj('apsis', bm, mat(art, 'xz'))
    return ob

def zinnen(x0, x1, y, z0, h=1.0, hz=1.0, breit=0.9, luecke=0.6, tiefe=0.9, m=None):
    """Brüstung mit Zinnen entlang x."""
    m = m or mat('bruch', 'xz')
    box(x0, x1, y, y + tiefe, z0, z0 + h, m)
    x = x0
    while x < x1 - 0.1:
        box(x, min(x1, x + breit), y, y + tiefe, z0 + h, z0 + h + hz, m, bev=0.02)
        x += breit + luecke

def fahne(x, y, z, farbe='rot', l=1.4, h=0.9):
    zyl(x, y, 0, 0.04, z + h + 0.2, mat('holz', 'xz'), n=8)
    bm = bmesh.new(); nu, nv = 14, 5; grid = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            u = i / nu
            row.append(bm.verts.new((x + 0.04 + l * u, y + 0.12 * math.sin(u * 5.0) * u, z + h * j / nv - 0.08 * u * u)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    return mesh_obj('fahne', bm, mat(f'behang_{farbe}', 'xz'), smooth=True)

def steinhaufen(x, y, n=12, r=0.5):
    for i in range(n):
        a = random.uniform(0, 2 * math.pi); d = random.uniform(0, r)
        kugel(x + d * math.cos(a), y + d * math.sin(a), 0.1 + 0.15 * (1 - d / r) * random.random(), random.uniform(0.1, 0.16), mat('bruch', 'xz'), sz=0.8)

def pechkessel(x, y):
    for i in range(3):
        a = i * 2 * math.pi / 3
        zyl(x + 0.35 * math.cos(a), y + 0.35 * math.sin(a), 0, 0.03, 1.0, mat('eisen'), rot=(0.3 * math.sin(a), -0.3 * math.cos(a), 0), n=6)
    dreh(x, y, 0.55, [(0.0, 0), (0.22, 0.02), (0.3, 0.2), (0.3, 0.36), (0.0, 0.36)], mat('eisen'), n=20)
    kugel(x, y, 0.9, 0.27, mat('kohle'), sz=0.05)
    feuer(x, y, 0.0, 0.7)

def tor(x, y, b, h, art='holz', bogen=True):
    """Tür in der Rückwand (Bretter, mit Eisenbändern)."""
    m = mat('holz' if art != 'alt' else 'holzalt', 'xz')
    pts = bogen_profil(b, h) if bogen else [(-b / 2, 0), (b / 2, 0), (b / 2, h), (-b / 2, h)]
    ob = prisma(pts, 0, 0.08, 'y', m, 'tuer'); ob.location = (x, y, 0)
    if art in ('eisen', 'prunk'):
        for z in (0.35, h * 0.45, h * 0.75):
            box(x - b / 2 + 0.05, x + b / 2 - 0.05, y - 0.015, y, z, z + 0.07, mat('eisen'))
        for z in (0.5, h * 0.6):
            for xx in (-b / 2 + 0.2, b / 2 - 0.2):
                kugel(x + xx, y - 0.02, z, 0.03, mat('eisen'))
    kugel(x + b / 2 - 0.25, y - 0.04, h * 0.45, 0.06, mat('eisen'), sy=0.5)

def fallgatter(x, y, b, h):
    for i in range(int(b / 0.25) + 1):
        box(x - b / 2 + i * 0.25 - 0.03, x - b / 2 + i * 0.25 + 0.03, y - 0.03, y + 0.03, 0.35, h, mat('eisen'))
    for j in range(int(h / 0.3)):
        box(x - b / 2, x + b / 2, y - 0.03, y + 0.03, 0.4 + j * 0.3, 0.45 + j * 0.3, mat('eisen'))

def kette(x0, y0, z0, x1, y1, z1, n=None):
    L_ = math.dist((x0, y0, z0), (x1, y1, z1)); n = n or int(L_ / 0.07)
    for i in range(n):
        t = (i + 0.5) / n
        kugel(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, 0.03, mat('eisen'), sx=0.6 if i % 2 else 1.0, sy=1.0 if i % 2 else 0.6)

# ---------------------------------------------------------------- weitere Räume
def r_brunnen(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, wand='bruch', boden='erde' if lv < 2 else 'platten', gewoelbe=True)
    grundlicht(H)
    lampe(0, 2.0, 3.0, 40, (0.8, 0.85, 1.0), 0.5)
    if lv == 0:
        geruest(W, H); return 2.1
    brunnenkopf(0.4, 3.0, lv)
    eimer(-1.4, 2.0); eimer(-1.0, 1.7, 0, 0.9)
    fackel(-W / 2 + 0.05, 2.8, 2.0, -1)
    if lv >= 2:
        trog(-2.6, D - 0.6, 2.0, 0.6)
        fass(2.6, D - 0.6, 0.34, 0.9); fass(3.3, D - 0.7, 0.34, 0.9); fass(2.95, D - 1.3, 0.3, 0.8)
        dreh(2.2, 1.8, 0, [(0.0, 0.0), (0.28, 0.0), (0.28, 0.1), (0.0, 0.1)], mat('seil'), n=20)
        fackel(W / 2 - 0.05, 2.8, 2.0, 1)
    if lv >= 3:
        # Bleirohr die Wand hinauf: Wasser für jedes Geschoss (wie in Rochester durch die Kreuzmauer)
        zyl(-3.4, D - 0.15, 0, 0.07, 4.2, mat('blei'), n=10)
        dreh(-3.4, D - 0.15, 0.9, [(0.0, 0), (0.1, 0), (0.1, 0.12), (0.0, 0.12)], mat('blei'), n=10)
        box(-3.9, -2.9, D - 1.0, D - 0.3, 0, 0.5, mat('quader', 'xz'), bev=0.02)
        box(-3.82, -2.98, D - 0.92, D - 0.38, 0.42, 0.5, mat('wasser', 'xy'))
        lampe(0.4, 1.5, 2.6, 25, (1.0, 0.75, 0.5), 0.2)
    return 2.1

def r_wachstube(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=[(-2.2, 1.6, 0.35, 0.9), (2.2, 1.6, 0.35, 0.9)], kamin=0.0 if lv >= 3 else None, wand={0: 'bruch', 1: 'bruch', 2: 'putz', 3: 'putz'}[lv])
    grundlicht(H)
    sonne((math.radians(55), 0, math.radians(190)), 2.5)
    if lv == 0:
        geruest(W, H); return 2.1
    tisch(-1.6, 2.4, 2.2, 0.8)
    bank(-1.6, 1.8, 2.0); bank(-1.6, 3.0, 2.0)
    for (x, y) in ((-2.2, 2.3), (-1.4, 2.5), (-0.9, 2.3)):
        becher(x, y, 0.76, mat('ton'))
    for i in range(3): kiste(-1.7 + i * 0.06, 2.35, 0.79, 0.03, 0.03, 0.03, mat('stoff_weiss'), rot=(0.3 * i, 0.5, i))
    if lv < 3: kohlenbecken(1.3, 2.4)
    pritsche(2.9, 1.8, 1.9, 0.8, math.pi / 2 * 0 + 0.02)
    for i in range(3): speer(-3.75, 3.6 + i * 0.25, 0.0, 2.5, (0.0, -0.2, 0))
    schild_wand(-1.0, D - 0.05, 2.2, 'rot')
    fackel(W / 2 - 0.05, 3.5, 2.2, 1)
    if lv >= 2:
        etagenbett(3.3, 3.3, 1.9, 0.8, 0.0)
        waffenstaender(0.6, D - 0.2, 5, 0.0, 1.4)
        truhe(-3.4, D - 0.5, 1.0, 0.5, 0.55)
        helm(-2.0, 2.6, 0.76)
        kiste(-3.9, 2.0, 1.8, 0.06, 0.06, 0.06, mat('holz'))
        o = tuchbahn(-0.3, 0.3, 0, 0.8, 1.8, mat('stoff_rot', 'xz'), 2, 0.05); o.rotation_euler.z = math.pi / 2; o.location = (-3.93, 2.0, 0)
        fackel(-W / 2 + 0.05, 1.5, 2.2, -1)
    if lv >= 3:
        kamin_einbau(0.0, H)
        etagenbett(3.3, 1.2, 1.9, 0.8, 0.0)
        glocke(2.2, D - 0.25, 3.3)
        o = tuchbahn(-0.55, 0.55, 0, 2.2, 3.6, mat('behang_rot', 'xz'), 2, 0.04); o.location = (-2.6, D - 0.05, 0)
        kiste(-1.2, 2.4, 0.795, 0.45, 0.45, 0.01, mat('holzhell', 'xy'))
        armbrust(-3.9, 2.8, 1.5, math.pi / 2)
    return 2.1

def r_waffenkammer(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=[(0.0, 2.0, 0.3, 0.8)], wand={0: 'bruch', 1: 'bruch', 2: 'bruch', 3: 'quader'}[lv], boden='dielen' if lv >= 2 else 'platten' if lv == 1 else 'erde')
    grundlicht(H)
    sonne((math.radians(55), 0, math.radians(190)), 2.5)
    if lv == 0:
        geruest(W, H); return 2.1
    waffenstaender(-2.4, D - 0.2, 6, 0.0, 1.8)
    for i, f in enumerate(('rot', 'blau', 'gelb')):
        schild_wand(1.0 + i * 0.85, D - 0.05, 2.2, f)
    truhe(1.8, D - 0.6, 1.2, 0.55, 0.6)
    armbrust(-3.93, 3.0, 1.6, math.pi / 2)
    fass(3.2, 2.4, 0.3, 0.7)
    for i in range(14):
        a = random.uniform(0, 2 * math.pi); d = random.uniform(0, 0.15)
        zyl(3.2 + d * math.cos(a), 2.4 + d * math.sin(a), 0.4, 0.008, 0.75, mat('holzhell', 'xz'), rot=(random.uniform(-0.12, 0.12), random.uniform(-0.12, 0.12), 0), n=4)
    fackel(-W / 2 + 0.05, 1.8, 2.2, -1)
    if lv >= 2:
        for i, f in enumerate(('gruen', 'rot', 'blau')):
            schild_wand(-3.2 + i * 0.85, D - 0.05, 3.1, f, 0.8)
        kettenhemd(-0.6, 3.6); kettenhemd(0.5, 3.6)
        zs = regal(W / 2 - 0.45, W / 2, 3.0, 0.4, 2.2, 3, 0.45, an_seite=True)
        for z in zs:
            for j in range(3): helm(W / 2 - 0.22, 2.5 + j * 0.45, z, 0.9)
        for i in range(3): armbrust(-3.93, 1.8 + i * 0.5, 1.2, math.pi / 2)
        fass(2.6, 1.6, 0.28, 0.65)
        fackel(W / 2 - 0.05, 1.4, 2.4, 1)
    if lv >= 3:
        kettenhemd(-1.6, 3.2); kettenhemd(1.5, 3.2)
        for i in range(5): speer(-3.8, 1.4 + i * 0.35, 0.0, 3.3, (0.0, -0.12, 0))
        # Schleifstein
        for s in (-1, 1): box(-0.5 + s * 0.25 - 0.04, -0.5 + s * 0.25 + 0.04, 1.6, 2.0, 0, 0.7, mat('holz', 'xz'))
        zyl(-0.75, 1.8, 0.75, 0.35, 0.12, mat('quader', 'xz'), rot=(0, math.pi / 2, 0), n=24)
        fahne(2.2, D - 0.4, 2.4, 'rot', 1.0, 0.7)
        truhe(3.2, D - 0.6, 1.0, 0.5, 0.55)
    return 2.1

def r_vorbau(lv):
    W, H = 6.4, 4.0
    q = mat('quader', 'xz')
    schale(W, H, lv, fenster=[] if lv < 3 else [(-2.5, 1.7, 0.18, 0.9)], wand={0: 'bruch', 1: 'bruch', 2: 'bruch', 3: 'quader'}[lv], boden='platten' if lv >= 2 else 'holzalt' if lv == 1 else 'erde')
    grundlicht(H, 0.9)
    lampe(1.6, D - 1.0, 3.2, 40, (1.0, 0.8, 0.6), 0.3)
    if lv == 0:
        geruest(W, H); return 2.1
    # Treppe die Rückwand entlang, oben ein Absatz vor dem Tor in den Bergfried
    stm = mat('quader' if lv >= 2 else 'holzalt', 'xy')
    for i in range(8):
        x = -2.9 + i * 0.36
        box(x, x + 0.38, D - 1.4, D, 0, 0.16 * (i + 1), stm, bev=0.01)
    box(0.0, 3.2, D - 1.6, D, 0, 1.3, stm, bev=0.01)
    tor(1.6, D - 0.02, 1.3, 2.4, 'holz' if lv == 1 else 'eisen' if lv == 2 else 'prunk')
    # Laibung um das Tor
    for i in range(11):
        a = math.pi * i / 10
        kiste(1.6 + 0.82 * math.cos(a), D - 0.05, 1.3 + 1.75 + 0.82 * math.sin(a), 0.22, 0.12, 0.2, q, rot=(0, -a + math.pi / 2, 0))
    fackel(0.3, D - 0.05, 2.4, 0)
    if lv >= 2:
        bank(-1.8, 1.6, 1.6)
        helm(-1.9, 1.6, 0.47)
        speer(-3.0, 1.0, 0, 2.3, (0.1, -0.1, 0))
        fackel(-W / 2 + 0.05, 2.0, 2.2, -1)
    if lv >= 3:
        fallgatter(1.6, D - 0.3, 1.5, 3.2)
        # Mordloch in der Decke über dem Absatz, Schießscharte, Rüstständer
        box(0.9, 1.5, D - 1.4, D - 0.8, H - 0.01, H + 0.3, mat('kohle', 'xy'))
        waffenstaender(-1.4, D - 0.2, 4, 0.0, 1.0)
        schild_wand(-2.6, D - 0.05, 2.4, 'rot', 0.8)
        fackel(W / 2 - 0.05, 2.0, 2.2, 1)
    return 2.1

def r_kapelle(lv):
    W, H = 8.0, 4.0
    nb, nh = 2.6, 3.4
    fen = [(-2.7, 1.5, 0.45, 1.3), (2.7, 1.5, 0.45, 1.3)]
    rw = schale(W, H, lv, fenster=fen, nische=(0.0, nb, nh) if lv > 0 else None, decke='balken')
    grundlicht(H)
    sonne((math.radians(50), 0, math.radians(185)), 3.0)
    if lv == 0:
        geruest(W, H); return 2.1
    if lv >= 3:
        # Bunte Scheiben in den Fenstern
        for (x, z0, bw, bh), f in zip(fen, ('licht_blau', 'licht_rot')):
            ob = prisma(bogen_profil(bw, bh), D + 1.0, D + 1.02, 'y', mat(f), 'glas'); ob.location = (x, 0, z0)
    apsis(0.0, nb, nh, {1: 'bruch', 2: 'sternblau', 3: 'sternblau'}[lv])
    if lv >= 2: lampe(0.0, D - 0.6, 2.6, 20, (1.0, 0.85, 0.65), 0.4)
    box(-1.6, 1.6, D - 0.8, D + 1.1, 0, 0.18, mat('quader', 'xy'), bev=0.02)
    altar(0.0, D + 0.15, lv)
    for i in range(2 if lv < 3 else 3):
        bank(-1.4 if i % 2 == 0 else 1.4, 2.6 - (i // 2) * 0.9, 1.8, 0.45)
    if lv >= 2:
        schreibpult(-2.2, D - 0.9, math.pi * 0.1)
        for x in (-1.1, 1.1): standleuchter(x, D - 0.9, 1.3)
        wandbehang(-3.7, -3.1, 0.8, 2.9, 'purpur', falten=2)
    if lv >= 3:
        fries(W, 3.2, 0.3)
        teppich(0.0, D - 1.6, 3.0, 1.4, 'rot')
        # Ewiges Licht: rote Lampe an der Kette
        zyl(0.6, D - 1.0, 2.6, 0.006, 1.4, mat('eisen'), n=4)
        dreh(0.6, D - 1.0, 2.4, [(0.0, 0), (0.08, 0.05), (0.1, 0.2), (0.0, 0.2)], mat('licht_rot'), n=14)
        lampe(0.6, D - 1.1, 2.5, 15, (1.0, 0.3, 0.2), 0.05)
    return 2.1

def r_schreibstube(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=[(-1.8, 1.3, 0.6, 1.3), (1.0, 1.3, 0.6, 1.3)])
    grundlicht(H)
    sonne((math.radians(52), 0, math.radians(195)), 3.2)
    if lv == 0:
        geruest(W, H); return 2.1
    schreibpult(-1.8, D - 1.2)
    hocker(-1.8, D - 1.8, 0.5)
    truhe(-3.3, D - 0.6, 1.0, 0.5, 0.55, offen=True)
    for i in range(5): rolle(-3.3 + random.uniform(-0.3, 0.3), D - 0.6, 0.48, 0.38, random.uniform(-0.3, 0.3))
    zs = regal(2.4, 3.8, D - 0.05, 0.5, 2.2, 3, 0.35)
    for z in zs[1:]:
        xx = 2.5
        while xx < 3.7:
            bw = random.uniform(0.06, 0.1); bh = random.uniform(0.22, 0.32)
            kiste(xx, D - 0.2, z + bh / 2, bw, 0.25, bh, mat(random.choice(('buch_rot', 'buch_braun', 'buch_gruen'))))
            xx += bw + 0.015
    kerze(-1.3, D - 1.5, 0.0, 1.0, leuchter=False) if False else standleuchter(-1.0, D - 1.6, 1.2)
    if lv >= 2:
        rechentisch(0.6, 2.4)
        hocker(0.0, 1.6); hocker(1.2, 1.6); stuhl(0.6, 3.25, math.pi, 1.2)
        armarium(-3.4, 2.6, 1.4, 2.0, -math.pi / 2)
        waage(1.4, 2.3, 0.79)
        for i in range(5): kiste(0.0 + i * 0.05, 2.7, 0.8, 0.02, 0.4, 0.02, mat('holzhell', 'xy'), rot=(0, 0, 0.15 * i))
    if lv >= 3:
        fries(W, 3.15, 0.3)
        # Weltkarte (Mappa mundi) an der Wand: Scheibe mit Wasser und Ländern
        dreh(-0.3, D - 0.01, 2.2, [(0.0, 0), (0.55, 0.0), (0.55, 0.02), (0.0, 0.02)], mat('pergament'), n=40, rot=(math.pi / 2, 0, 0))
        dreh(-0.3, D - 0.03, 2.2, [(0.0, 0), (0.42, 0.0), (0.42, 0.01), (0.0, 0.01)], mat('stoff_gruen'), n=40, rot=(math.pi / 2, 0, 0))
        kiste(-0.3, D - 0.045, 2.2, 0.84, 0.01, 0.04, mat('stoff_blau'))
        kiste(-0.3, D - 0.045, 2.0, 0.04, 0.01, 0.42, mat('stoff_blau'))
        truhe(3.2, 2.0, 0.9, 0.5, 0.5, rot=math.pi / 2, offen=True, inhalt='silber')
        teppich(0.6, 2.4, 3.0, 2.2, 'blau')
        standleuchter(2.0, 1.5, 1.3)
    return 2.1

def r_kinderstube(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=[(0.8, 1.2, 0.6, 1.2)])
    grundlicht(H)
    sonne((math.radians(55), 0, math.radians(200)), 3.0)
    if lv == 0:
        geruest(W, H); return 2.1
    bett(-3.05, 2.2, 1.5, 1.0, rot=math.pi / 2, decke='blau', s_=0.85)
    bett(-3.05, 4.0, 1.5, 1.0, rot=math.pi / 2, decke='gruen', s_=0.85)
    holzpferd(0.6, 2.2, 0.4)
    kugel(1.4, 1.6, 0.1, 0.1, mat('leder'))
    truhe(2.4, D - 0.5, 1.0, 0.5, 0.5)
    hocker(-1.2, 1.8, 0.38)
    if lv >= 2:
        teppich(0.6, 2.6, 2.4, 1.6, 'gruen')
        schreibpult(2.3, 2.4, -math.pi / 2 + 0.3)
        bank(1.7, 2.6, 1.0, 0.35, rot=math.pi / 2)
        for i in range(3):
            kiste(3.85, 3.0 + i * 0.25, 0.9, 0.04, 0.05, 0.8, mat('holzhell', 'yz'), rot=(0, -0.15, 0))
        kiste(3.93, 3.25, 1.32, 0.05, 0.9, 0.05, mat('holz', 'yz'))
        wiege(-1.4, D - 0.7, 0.0)
        zyl(1.0, 3.8, 0, 0.025, 1.1, mat('holz'), rot=(0.4, 0, 0), n=6)
        kiste(1.0, 3.45, 1.0, 0.12, 0.3, 0.14, mat('holzhell'), rot=(0.4, 0, 0), bev=0.03)
    if lv >= 3:
        fries(W, 3.1, 0.3)
        quintana(2.9, 3.6)
        stuhl(-1.9, 3.0, -2.6, 1.2, kissen='rot')
        wandbehang(-0.6, 0.0, 1.0, 2.8, 'blau', falten=2)
        standleuchter(-0.4, 4.3, 1.3)
    return 2.1

def r_gaeste(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=[(-2.0, 1.3, 0.6, 1.3)], kamin=1.6 if lv >= 3 else None)
    grundlicht(H)
    sonne((math.radians(55), 0, math.radians(195)), 3.0)
    if lv == 0:
        geruest(W, H); return 2.1
    bett(-2.85, 3.2, 2.0, 1.4, rot=math.pi / 2, decke='gruen' if lv < 3 else 'blau', himmel='blau' if lv >= 2 else None, pracht=max(0, lv - 1))
    tisch(0.6, 2.4, 1.2, 0.7, 0.75)
    hocker(0.0, 2.0); hocker(1.2, 2.0)
    truhe(-0.5, D - 0.5, 1.0, 0.5, 0.55)
    krug(0.4, 2.5, 0.75, 1.0, mat('ton' if lv < 3 else 'silber'))
    becher(0.8, 2.3, 0.75, mat('ton' if lv < 3 else 'silber'))
    kerze(1.0, 2.6, 0.75, 0.2)
    if lv >= 2:
        stuhl(3.0, 2.4, -2.0, 1.2, kissen='gruen')
        tisch(3.3, D - 0.6, 0.8, 0.5, 0.75)
        dreh(3.3, D - 0.6, 0.75, [(0.0, 0), (0.1, 0), (0.18, 0.08), (0.0, 0.07)], mat('messing'), n=18)
        teppich(0.6, 2.6, 2.2, 1.6, 'rot')
        wandbehang(-0.4, 0.4, 1.4, 3.0, 'gruen', falten=2)
    if lv >= 3:
        kamin_einbau(1.6, H)
        fries(W, 3.1, 0.3)
        bett(3.1, 3.0, 1.6, 1.0, rot=-math.pi / 2, decke='rot', s_=0.9)
        becher(0.2, 2.2, 0.75, mat('silber'))
        standleuchter(-1.4, 1.6, 1.3)
    return 2.1

def r_schatz(lv):
    W, H = 8.0, 4.0
    schale(W, H, lv, fenster=[(2.6, 2.2, 0.22, 0.6)], wand={0: 'bruch', 1: 'quader', 2: 'quader', 3: 'putzrot'}[lv], boden='platten' if lv >= 1 else 'erde')
    grundlicht(H, 0.85)
    lampe(0, 2.6, 3.4, 30, (1.0, 0.75, 0.45), 0.4)
    if lv == 0:
        geruest(W, H); return 2.1
    # Eisengitter im Fenster
    for i in range(3): box(2.6 - 0.12 + i * 0.12 - 0.015, 2.6 - 0.12 + i * 0.12 + 0.015, D + 0.3, D + 0.34, 2.0, 2.9, mat('eisen'))
    truhe(-2.6, D - 0.6, 1.2, 0.6, 0.65); truhe(-1.0, D - 0.6, 1.1, 0.55, 0.6)
    tisch(1.4, 2.4, 1.4, 0.7)
    muenzen(1.2, 2.4, 0.76, 0.15, 0.07, 'silber'); muenzen(1.6, 2.5, 0.76, 0.12, 0.05, 'gold')
    kerze(1.9, 2.2, 0.76, 0.2)
    tor(-3.95 + 0.0, 2.8, 1.1, 2.1, 'eisen').__class__ if False else None
    kiste(-3.95, 2.8, 1.05, 0.04, 1.1, 2.1, mat('holz', 'yz'))
    for z in (0.4, 1.0, 1.6):
        kiste(-3.92, 2.8, z, 0.03, 1.1, 0.08, mat('eisen'))
    if lv >= 2:
        truhe(0.6, D - 0.6, 1.0, 0.55, 0.6, offen=True, inhalt='gold')
        truhe(2.6, D - 0.6, 1.0, 0.55, 0.6)
        zs = regal(W / 2 - 0.45, W / 2, 2.6, 0.5, 2.1, 3, 0.45, an_seite=True)
        for z in zs:
            for j in range(3):
                dreh(W / 2 - 0.22, 2.0 + j * 0.42, z, [(0.0, 0), (0.15, 0.0), (0.17, 0.03), (0.0, 0.02)], mat('silber'), n=20)
                becher(W / 2 - 0.22, 2.0 + j * 0.42, z + 0.03, mat('silber'))
        waage(1.0, 2.6, 0.76)
        for (x, y) in ((-2.0, 2.0), (-1.6, 1.8)): sack(x, y, 0, 0.45)
    if lv >= 3:
        truhe(-2.6, 2.6, 1.0, 0.55, 0.6, rot=0.2, offen=True, inhalt='silber')
        reliquiar(1.5, 2.6, 0.76, 1.1)
        for i in range(3): becher(0.8 + i * 0.2, 2.2, 0.76, mat('gold'), 1.4)
        muenzen(0.2, 1.6, 0, 0.35, 0.18, 'gold'); muenzen(-0.4, 1.9, 0, 0.25, 0.12, 'silber')
        # Goldreif auf einem Kissen
        kiste(-0.5, D - 1.5, 0.75, 0.4, 0.4, 0.1, mat('stoff_rot', 'xy'), bev=0.04)
        dreh(-0.5, D - 1.5, 0.8, [(0.12, 0), (0.125, 0.0), (0.125, 0.06), (0.12, 0.06), (0.12, 0.0)], mat('gold'), n=24)
        kiste(-0.5, D - 1.5, 0.4, 0.3, 0.3, 0.7, mat('quader', 'xz'))
        standleuchter(-1.6, 1.4, 1.3); standleuchter(2.4, 1.4, 1.3)
    return 2.1

def r_wehrgang(lv):
    W, H = 8.0, 4.0
    bl = mat('blei', 'xy'); br = mat('bruch', 'xz')
    welt_licht((0.55, 0.68, 0.92), 1.1)
    # Land tief unten bis zum Horizont
    flaeche([(-900, 10, -30), (900, 10, -30), (900, 1500, -30), (-900, 1500, -30)], mat('feld', 'xy'), 'land')
    box(-W / 2 - 0.5, W / 2 + 0.5, -0.5, D + 0.4, -0.4, 0, bl if lv >= 1 else mat('holzalt', 'xy'), name='dach')
    # Linke Seite: Eckturm (geschnitten), rechts die Brüstung, hinten die Zinnen
    box(-W / 2 - 1.4, -W / 2, -0.5, D + 1.3, -0.4, H + 2.5, br)
    if lv >= 1:
        zinnen(-W / 2, W / 2 + 0.5, D, 0, 1.15, 0.95, 0.9, 0.65, 0.9, br)
        zinnen(W / 2, W / 2 + 0.9, -0.5, 0, 1.15, 0.95, 0.9, 0.65, D + 0.5, br) if False else box(W / 2, W / 2 + 0.9, -0.5, D, 0, 1.15, br)
    else:
        box(-W / 2, W / 2 + 0.5, D, D + 0.9, 0, 0.7, br)
        geruest(W, H)
    sonne((math.radians(50), 0, math.radians(160)), 4.0)
    flaechenlicht((0, -5, 2.6), (math.radians(90), 0, 0), 150, 7, (1.0, 0.95, 0.9))
    if lv == 0:
        steinhaufen(1.5, 3.8, 14, 0.6); return 2.0
    steinhaufen(2.6, 3.6, 16, 0.6)
    kohlenbecken(-1.6, 3.4)
    if lv >= 2:
        pechkessel(0.6, 3.9)
        for x in (-2.6, 3.4):
            kiste(x, D - 0.25, 0.75, 0.75, 0.08, 1.5, mat('holz', 'xz'), rot=(-0.15, 0, 0), bev=0.02)
        glocke(-3.7, 2.8, 3.2)
    if lv >= 3:
        fahne(-2.6, 1.6, 4.4, 'rot', 1.6, 1.0)
        # Feuerkorb für Leuchtfeuer auf dem Turm
        dreh(-W / 2 - 0.7, 2.2, H + 2.5, [(0.0, 0), (0.25, 0.0), (0.35, 0.4), (0.0, 0.4)], mat('eisen'), n=12)
        feuer(-W / 2 - 0.7, 2.2, H + 2.6, 0.8)
        steinhaufen(-0.4, 4.2, 10, 0.4)
        for i in range(3): speer(3.8, 1.2 + i * 0.3, 0.0, 2.4, (0.0, -0.18, 0))
    return 2.0

TIEFE = {'saal': 5.0}
RAEUME = {
    'vorratskeller': (8.0, 4.0, r_vorratskeller),
    'brunnen': (8.0, 4.0, r_brunnen),
    'wachstube': (8.0, 4.0, r_wachstube),
    'waffenkammer': (8.0, 4.0, r_waffenkammer),
    'vorbau': (6.4, 4.0, r_vorbau),
    'saal': (8.0, 8.7, r_saal),
    'kapelle': (8.0, 4.0, r_kapelle),
    'schreibstube': (8.0, 4.0, r_schreibstube),
    'kemenate': (8.0, 4.0, r_kemenate),
    'kinderstube': (8.0, 4.0, r_kinderstube),
    'gaeste': (8.0, 4.0, r_gaeste),
    'schatz': (8.0, 4.0, r_schatz),
    'wehrgang': (8.0, 4.0, r_wehrgang),
}

# ---------------------------------------------------------------- Rendern
def einstellen(W, H):
    sc = bpy.context.scene
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2
    if W >= H:
        r.resolution_x = BREITE; r.resolution_y = round(BREITE * H / W)
    else:
        r.resolution_y = round(BREITE * 0.9); r.resolution_x = round(BREITE * 0.9 * W / H)
    r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        try: sc.view_settings.look = 'Medium High Contrast'
        except Exception: pass
    sc.view_settings.exposure = 0.0
    return r.resolution_x, r.resolution_y

def main():
    info = {}
    jp = os.path.join(OUT, 'raeume.json')
    if os.path.exists(jp):
        info = json.load(open(jp))
    for rid, (W, H, fn) in RAEUME.items():
        if NUR and rid not in NUR: continue
        global D
        D = TIEFE.get(rid, 4.4)
        for lv in STUFEN:
            leeren(); random.seed(hash((rid, lv)) & 0xffff)
            welt_licht()
            zc = fn(lv)
            kamera(W, H, zc)
            rx, ry = einstellen(W, H)
            bpy.context.scene.render.filepath = os.path.join(OUT, f'{rid}_{lv}.png')
            bpy.ops.render.render(write_still=True)
            info[rid] = {'w': W, 'h': H, 'px': [rx, ry]}
            print('fertig', rid, lv, flush=True)
    json.dump(info, open(jp, 'w'), indent=1)

main()
