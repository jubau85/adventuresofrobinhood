# Strohpuppe für die Gefolge-Tafel (Taste I): statt der Spielfigur eine Übungspuppe aus Sackleinen und Stroh auf einem
# Pfahl mit Fußkreuz, von vorn, die die Rüstung beispielhaft trägt. Ein Bild je Rüstung des Spiels (data.js, ITEMS mit
# slot 'ruestung') und eines ohne. Waffe und Schild malt das Spiel selbst aus seinen Gegenstandsbildern an die Hände
# (render.js puppeGeraet), damit sie genauso aussehen wie in der Welt. Wappenfarbe (Gambeson, Waffenrock) ist Magenta,
# das Spiel färbt sie wie bei den Gegenständen in der Farbe des Trägers.
#   ohne            nur die Puppe
#   gambeson        gesteppter Rock mit langen Ärmeln bis zum Knie (Wappenfarbe), Gürtel
#   lederwams       Lederkoller ohne Ärmel bis zur Hüfte, Gürtel
#   kettenhemd      Haubert bis zum Knie mit langen Ärmeln, Kettenhaube, normannischer Nasalhelm
#   schuppenpanzer  Schuppenhemd bis zur Hüfte mit halben Ärmeln über einem Kettenhemd, Kettenhaube, Spangenhelm
#   kettenruestung  Haubert mit Fäustlingen, Kettenhaube, ärmelloser Waffenrock (Wappenfarbe), Topfhelm
# Rendern (Blender):  /opt/blender-venv/bin/python tools/strohpuppe.py -- <ordner> [art ...]
#   schreibt <ordner>/puppe_<art>.png (doppelte Größe) und <ordner>/puppe.json (Punkte in Bildpunkten der Endgröße)
# Packen (Pillow):    python3 -I tools/strohpuppe.py --packen <ordner> <ziel, z. B. assets/puppe>
#   verkleinert mit dunklem Umriss wie die Figurenbögen und speichert puppe_<art>.webp
import sys, os, json, math

ARTEN = ['ohne', 'gambeson', 'lederwams', 'kettenhemd', 'schuppenpanzer', 'kettenruestung']
W, H = 440, 480           # Endgröße in Bildpunkten
SS = 2                    # Überabtastung
PPM = 200                 # Bildpunkte je Meter in der Endgröße
MITTE_Z = 1.14            # Höhe (m), die in der Bildmitte liegt
EL = math.radians(8)      # leicht von oben


def packen(src, dst):
    import numpy as np
    from PIL import Image
    os.makedirs(dst, exist_ok=True)
    for art in ARTEN:
        p = os.path.join(src, f'puppe_{art}.png')
        if not os.path.exists(p): continue
        a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
        # Umriss: dunkle Kante (2 Bildpunkte der großen Fassung) um die Puppe, wie bei den Figuren
        m = a[..., 3] > 0.35
        d = m.copy()
        for _ in range(2 * SS):
            e = d.copy(); e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]; d = e
        edge = d & ~m
        a[edge] = (0.16, 0.11, 0.08, 0.9)
        # flächig verkleinern mit vormultipliziertem Alpha
        pm = a.copy(); pm[..., :3] *= pm[..., 3:4]
        pm = pm.reshape(H, SS, W, SS, 4).mean((1, 3))
        al = pm[..., 3:4]
        pm[..., :3] = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
        Image.fromarray((np.clip(pm, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(
            os.path.join(dst, f'puppe_{art}.webp'), quality=88, method=6)
        print('gepackt', art)


if '--packen' in sys.argv:
    i = sys.argv.index('--packen')
    packen(sys.argv[i + 1], sys.argv[i + 2])
    sys.exit(0)

import bpy, bmesh
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(R, 'tools'))
import ruestung_teile as RT   # Stoffe: Kettengeflecht, Schuppen, Leder

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = args[0]
WANT = [a for a in args[1:] if a in ARTEN] or ARTEN
os.makedirs(OUT, exist_ok=True)
HELME = os.path.join(R, 'quellen/helme')


def srgb(c): return tuple(x ** 2.2 for x in c)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- Stoffe
def stoff(name, c0, c1, scale=60.0, rough=0.9, bumpst=0.4, weben=0.0):
    """Stoff mit Rauschen; weben > 0: Leinwandbindung (Sackleinen) als feines Gitter"""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 4
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    fac = n.outputs['Fac']
    if weben:
        ws = []
        for achse in ('X', 'Z'):
            w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = achse
            w.inputs['Scale'].default_value = weben; w.inputs['Distortion'].default_value = 0.6
            nt.links.new(tc.outputs['Object'], w.inputs['Vector']); ws.append(w.outputs['Fac'])
        mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'
        nt.links.new(ws[0], mx.inputs[0]); nt.links.new(ws[1], mx.inputs[1])
        mi = nt.nodes.new('ShaderNodeMath'); mi.operation = 'MULTIPLY_ADD'; mi.inputs[1].default_value = 0.45
        nt.links.new(mx.outputs[0], mi.inputs[0]); nt.links.new(n.outputs['Fac'], mi.inputs[2])
        fac = mi.outputs[0]
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position, e[0].color = 0.3, (*srgb(c0), 1); e[1].position, e[1].color = 0.8, (*srgb(c1), 1)
    nt.links.new(fac, r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if bumpst:
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bumpst; bp.inputs['Distance'].default_value = 0.004
        nt.links.new(fac, bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m


def wappenstoff(name, steppen):
    """Wappenfarbe als Magenta (das Spiel färbt um); steppen: Gambeson mit Steppnähten im Abstand von 6 cm"""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    if steppen:
        # senkrechte Steppnähte im Abstand von gut 6 cm, dazu flache waagerechte Bahnen alle 20 cm
        w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'X'
        w.inputs['Scale'].default_value = 16; w.inputs['Distortion'].default_value = 0
        w2 = nt.nodes.new('ShaderNodeTexWave'); w2.wave_type = 'BANDS'; w2.bands_direction = 'Z'
        w2.inputs['Scale'].default_value = 5; w2.inputs['Distortion'].default_value = 0
        for x in (w, w2): nt.links.new(tc.outputs['Object'], x.inputs['Vector'])
        w2s = nt.nodes.new('ShaderNodeMath'); w2s.operation = 'MULTIPLY_ADD'; w2s.inputs[1].default_value = 0.5; w2s.inputs[2].default_value = 0.5
        nt.links.new(w2.outputs['Fac'], w2s.inputs[0])
        mn = nt.nodes.new('ShaderNodeMath'); mn.operation = 'MINIMUM'
        nt.links.new(w.outputs['Fac'], mn.inputs[0]); nt.links.new(w2s.outputs[0], mn.inputs[1])
        fac = mn.outputs[0]; lo, hi = 0.04, 0.16
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.inputs['Distance'].default_value = 0.012
        nt.links.new(fac, bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    else:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 40
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); fac = n.outputs['Fac']; lo, hi = 0.1, 0.9
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    c0 = (0.42, 0.06, 0.38) if steppen else (0.66, 0.10, 0.60)
    e[0].position, e[0].color = lo, (*srgb(c0), 1); e[1].position, e[1].color = hi, (*srgb((0.80, 0.12, 0.72)), 1)
    nt.links.new(fac, r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.9
    return m


def holz():
    return stoff('holz', (0.24, 0.15, 0.08), (0.42, 0.29, 0.17), 18, 0.8, 0.3)


def jute():
    return stoff('jute', (0.46, 0.36, 0.22), (0.68, 0.56, 0.37), 30, 0.95, 0.6, weben=160)


def stroh():
    return stoff('stroh', (0.62, 0.48, 0.18), (0.86, 0.73, 0.38), 90, 0.8, 0.2)


def seil():
    return stoff('seil', (0.40, 0.31, 0.19), (0.58, 0.47, 0.30), 120, 0.9, 0.5)


def lederstoff():
    return stoff('leder_dunkel', (0.16, 0.09, 0.05), (0.28, 0.17, 0.09), 50, 0.55, 0.3)


def kette(): return RT.material('kette')
def schuppe():
    """Schuppen aus Eisen: versetzte kleine Platten in Reihen übereinander, dunkle Fugen (Ziegelmuster in x und z)"""
    m = bpy.data.materials.get('schuppe_puppe')
    if m: return m
    m = bpy.data.materials.new('schuppe_puppe'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (math.radians(90), 0, 0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    k = nt.nodes.new('ShaderNodeTexBrick'); nt.links.new(mp.outputs[0], k.inputs['Vector'])
    k.inputs['Scale'].default_value = 1; k.offset = 0.5; k.squash = 1.0
    k.inputs['Brick Width'].default_value = 0.034; k.inputs['Row Height'].default_value = 0.026; k.inputs['Mortar Size'].default_value = 0.004
    k.inputs['Color1'].default_value = (*srgb((0.60, 0.60, 0.62)), 1); k.inputs['Color2'].default_value = (*srgb((0.42, 0.42, 0.44)), 1)
    k.inputs['Mortar'].default_value = (*srgb((0.12, 0.12, 0.13)), 1)
    nt.links.new(k.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.8; bp.inputs['Distance'].default_value = 0.004
    nt.links.new(k.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = 0.7; b.inputs['Roughness'].default_value = 0.45
    return m
def leder(): return RT.material('leder')


# ---------------------------------------------------------------- Formen
def objekt(bm, name, m, glatt=True, unterteilen=0):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    if glatt:
        for p in o.data.polygons: p.use_smooth = True
    if unterteilen:
        md = o.modifiers.new('glatt', 'SUBSURF'); md.levels = md.render_levels = unterteilen
    return o


def huelle(profil, m, name='huelle', n=40, unten_zu=False, oben_zu=False, dicke=0.0, schnitt=None, beulen=0.0, unterteilen=1):
    """Schlauch aus Ringen (z, rx, ry[, dy]); schnitt(x, y, z) -> True: diese Fläche weglassen (Gesichtsöffnung, Schlitz)"""
    bm = bmesh.new(); ringe = []
    for row in profil:
        z, rx, ry = row[:3]; dy = row[3] if len(row) > 3 else 0.0
        ringe.append([bm.verts.new((rx * math.cos(2 * math.pi * k / n), dy + ry * math.sin(2 * math.pi * k / n), z)) for k in range(n)])
    for a, b in zip(ringe, ringe[1:]):
        for k in range(n):
            q = (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
            if schnitt:
                c = sum((v.co for v in q), Vector()) / 4
                if schnitt(c.x, c.y, c.z): continue
            bm.faces.new(q)
    if unten_zu: bm.faces.new(list(reversed(ringe[0])))
    if oben_zu: bm.faces.new(ringe[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = objekt(bm, name, m, unterteilen=unterteilen)
    if dicke:
        sd = o.modifiers.new('dicke', 'SOLIDIFY'); sd.thickness = dicke; sd.offset = 1
    if beulen:
        tx = bpy.data.textures.new(name + '_beulen', 'CLOUDS'); tx.noise_scale = 0.08
        dp = o.modifiers.new('beulen', 'DISPLACE'); dp.texture = tx; dp.strength = beulen; dp.mid_level = 0.5
    return o


def rohr(p0, p1, r0, r1, m, name='rohr', n=20, zu=True, unterteilen=1, dicke=0.0):
    """Schlauch von p0 nach p1 (Ärmel, Stange); offen oder mit Deckeln"""
    p0, p1 = Vector(p0), Vector(p1)
    ax = (p1 - p0).normalized()
    u = ax.cross(Vector((0, 1, 0)))
    if u.length < 1e-3: u = ax.cross(Vector((1, 0, 0)))
    u.normalize(); v = ax.cross(u)
    bm = bmesh.new()
    ringe = [[bm.verts.new(p + (u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * r) for k in range(n)]
             for p, r in ((p0, r0), (p0.lerp(p1, 0.5), (r0 + r1) / 2), (p1, r1))]
    for a, b in zip(ringe, ringe[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if zu:
        bm.faces.new(list(reversed(ringe[0]))); bm.faces.new(ringe[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = objekt(bm, name, m, unterteilen=unterteilen)
    if dicke:
        sd = o.modifiers.new('dicke', 'SOLIDIFY'); sd.thickness = dicke; sd.offset = 1
    return o


def kasten(groesse, ort, m, name='kasten'):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * groesse[0], v.co.y * groesse[1], v.co.z * groesse[2])) + Vector(ort)
    return objekt(bm, name, m, glatt=False)


def ring(z, rx, ry, r, m, name='ring', dy=0.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=r, major_segments=40, minor_segments=8, location=(0, dy, z))
    o = bpy.context.object; o.name = name; o.scale = (rx, ry, 1)
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o


def halme(mitte, richtung, streuung, laenge, anzahl, seed, dicke=0.0035, name='halme'):
    """Strohhalme: dünne Stäbe vom Punkt mitte in die Richtung, gestreut"""
    import random
    rnd = random.Random(seed)
    bm = bmesh.new(); m0 = Vector(mitte); d0 = Vector(richtung).normalized()
    for i in range(anzahl):
        d = (d0 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * streuung).normalized()
        l = laenge * rnd.uniform(0.6, 1.15)
        a = m0 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.02
        u = d.cross(Vector((0, 0, 1)))
        if u.length < 1e-3: u = d.cross(Vector((1, 0, 0)))
        u.normalize(); v = d.cross(u)
        n = 4
        r0 = [bm.verts.new(a + (u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * dicke) for k in range(n)]
        r1 = [bm.verts.new(a + d * l + (u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * dicke * 0.5) for k in range(n)]
        for k in range(n): bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    return objekt(bm, name, stroh(), glatt=False)


# ---------------------------------------------------------------- Puppe
# Rumpf als Sack: (Höhe, halbe Breite, halbe Tiefe)
RUMPF = [(0.90, 0.150, 0.105), (0.95, 0.178, 0.125), (1.05, 0.180, 0.125), (1.13, 0.172, 0.118), (1.24, 0.186, 0.126),
         (1.34, 0.205, 0.134), (1.42, 0.210, 0.128), (1.47, 0.196, 0.114), (1.515, 0.150, 0.095), (1.545, 0.080, 0.066),
         (1.56, 0.060, 0.056)]
KOPF_Z, KOPF_R = 1.725, 0.112
SCHULTER = 0.165          # Ärmel beginnen hier (x)
HAND_X, HAND_Z = 0.625, 1.385
ARM_Z = 1.445


def arm_punkt(s, t):
    """Punkt auf der Armachse: s = Seite (-1 rechts der Puppe, +1 links), t = 0 Schulter … 1 Handgelenk"""
    x = s * (SCHULTER + (HAND_X - SCHULTER) * t)
    return (x, 0.0, ARM_Z + (HAND_Z - ARM_Z) * t)


def puppe():
    # Fußkreuz und Pfahl
    kasten((0.92, 0.09, 0.075), (0, 0.02, 0.038), holz(), 'fuss_quer')
    kasten((0.09, 0.62, 0.075), (0, 0.06, 0.038), holz(), 'fuss_laengs')
    for s in (-1, 1):
        # schräge Streben vom Fuß an den Pfahl
        rohr((s * 0.20, 0.02, 0.07), (s * 0.03, 0.02, 0.36), 0.022, 0.022, holz(), 'strebe', n=8, unterteilen=0)
    rohr((0, 0.02, 0.0), (0, 0.02, 1.62), 0.042, 0.040, holz(), 'pfahl', n=16, unterteilen=0)
    # Querstange für die Arme (verschwindet in den Ärmeln, ragt an den Händen ein Stück heraus)
    rohr(arm_punkt(-1, -0.2), (-HAND_X - 0.03, 0, HAND_Z - 0.005), 0.024, 0.024, holz(), 'stange_r', n=10, unterteilen=0)
    rohr(arm_punkt(1, -0.2), (HAND_X + 0.03, 0, HAND_Z - 0.005), 0.024, 0.024, holz(), 'stange_l', n=10, unterteilen=0)
    # Rumpf aus Sackleinen, ausgestopft (Beulen), unten zugebunden
    huelle(RUMPF, jute(), 'rumpf', unten_zu=True, oben_zu=True, beulen=0.018, unterteilen=2)
    ring(0.905, 0.150, 0.105, 0.011, seil(), 'band_unten')
    halme((0, 0.0, 0.90), (0, 0, -1), 0.55, 0.12, 70, 3, name='stroh_unten')
    # Ärmel aus Sackleinen über der Stange, an den Händen zugebunden, Stroh als Hände
    for s, nm in ((-1, 'r'), (1, 'l')):
        rohr(arm_punkt(s, -0.12), arm_punkt(s, 1.0), 0.072, 0.054, jute(), f'aermel_{nm}', n=24, unterteilen=1)
        p = Vector(arm_punkt(s, 0.985))
        ax = (Vector(arm_punkt(s, 1)) - Vector(arm_punkt(s, 0))).normalized()
        bpy.ops.mesh.primitive_torus_add(major_radius=0.056, minor_radius=0.009, location=p)
        t = bpy.context.object; t.name = f'band_hand_{nm}'
        t.rotation_euler = ax.to_track_quat('Z', 'Y').to_euler(); t.data.materials.append(seil())
        halme(arm_punkt(s, 1.0), (s * 1.0, 0, -0.18), 0.42, 0.11, 60, 10 + s, name=f'stroh_hand_{nm}')
    # Hals, Kopf (Sack, am Hals zugebunden), Stroh am Hals
    rohr((0, 0, 1.53), (0, 0, 1.64), 0.056, 0.050, jute(), 'hals', n=20)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=KOPF_R, segments=40, ring_count=24, location=(0, 0, KOPF_Z))
    k = bpy.context.object; k.name = 'kopf'; k.scale = (1.0, 0.94, 1.1)
    k.data.materials.append(jute())
    for p in k.data.polygons: p.use_smooth = True
    tx = bpy.data.textures.new('kopf_beulen', 'CLOUDS'); tx.noise_scale = 0.06
    dp = k.modifiers.new('beulen', 'DISPLACE'); dp.texture = tx; dp.strength = 0.012; dp.mid_level = 0.5
    ring(1.612, 0.054, 0.050, 0.010, seil(), 'band_hals')
    # Zipfel des zugebundenen Sacks unter dem Kinn und Stroh, das zwischen Kopf und Rumpf herausschaut
    halme((0, -0.01, 1.585), (0, -0.2, -0.3), 0.9, 0.07, 40, 21, name='stroh_hals')
    # Nähte: eine senkrechte Naht vorn am Kopf und am Rumpf (dunkler Faden)
    naht = stoff('naht', (0.20, 0.14, 0.08), (0.26, 0.18, 0.10), 10, 0.9, 0)
    for z0, z1, r in ((1.62, 1.84, KOPF_R * 0.985), ):
        pts = []
        for i in range(13):
            z = z0 + (z1 - z0) * i / 12
            dz = (z - KOPF_Z) / (KOPF_R * 1.1)
            y = -0.94 * r * math.sqrt(max(0.0, 1 - dz * dz)) - 0.003
            pts.append((0, y, z))
        for a, b in zip(pts, pts[1:]): rohr(a, b, 0.0035, 0.0035, naht, 'naht', n=6, unterteilen=0)


# ---------------------------------------------------------------- Rüstungen
def gross(profil, dx, dy=None, ab=None):
    """Rumpfprofil um dx (Breite) und dy (Tiefe) geweitet; ab: nur Ringe unter dieser Höhe"""
    dy = dx if dy is None else dy
    return [(z, rx + dx, ry + dy) for z, rx, ry in profil if ab is None or z <= ab]


def schoss(unten, weite, tiefe, oben=0.90, schritte=4):
    """Schoß unterhalb des Rumpfes bis zur Höhe unten, nach unten weiter werdend"""
    out = []
    for i in range(schritte, 0, -1):
        t = i / schritte
        out.append((oben - (oben - unten) * t, 0.165 + (weite - 0.165) * t, 0.12 + (tiefe - 0.12) * t))
    return out


def koerper(profil_dx, unten, weite, tiefe, m, name, hals=True, dicke=0.006):
    """Hemd oder Rock über dem Rumpf bis zur Höhe unten; oben am Hals offen"""
    top = gross(RUMPF, profil_dx)
    top = [r for r in top if r[0] < 1.55] + ([(1.56, 0.075 + profil_dx, 0.068 + profil_dx)] if hals else [])
    prof = schoss(unten, weite, tiefe) + [r for r in top if r[0] > 0.905]
    return huelle(prof, m, name, dicke=dicke)


def aermel(s, bis, r_add, m, name, dicke=0.004):
    return rohr(arm_punkt(s, -0.15), arm_punkt(s, bis), 0.072 + r_add + 0.01, 0.054 + r_add + (0.016 if bis < 0.8 else 0.004),
                m, name, n=24, zu=False, dicke=dicke)


def guertel(z, dx, m=None):
    m = m or lederstoff()
    # Breite und Tiefe des Rumpfes auf dieser Höhe
    lo = max((r for r in RUMPF if r[0] <= z), key=lambda r: r[0]); hi = min((r for r in RUMPF if r[0] >= z), key=lambda r: r[0])
    t = 0 if hi[0] == lo[0] else (z - lo[0]) / (hi[0] - lo[0])
    rx = lo[1] + (hi[1] - lo[1]) * t + dx; ry = lo[2] + (hi[2] - lo[2]) * t + dx
    huelle([(z - 0.022, rx, ry), (z + 0.022, rx, ry)], m, 'guertel', dicke=0.008, unterteilen=1)
    kasten((0.05, 0.012, 0.05), (0, -ry - 0.012, z), stoff('schnalle', (0.45, 0.36, 0.18), (0.62, 0.50, 0.26), 30, 0.4, 0), 'schnalle')


def haube(m, dicke=0.016):
    """Kettenhaube mit Kragen über die Schultern; vorn bleibt das Gesicht frei"""
    r = KOPF_R + dicke
    prof = [(1.43, 0.225, 0.150), (1.47, 0.205, 0.130), (1.515, 0.150, 0.105), (1.56, 0.090, 0.082), (1.61, 0.092, 0.090)]
    for i in range(1, 9):
        a = -0.25 * math.pi + i * (0.75 * math.pi) / 8
        z = KOPF_Z + math.sin(a) * r * 1.1
        rr = max(0.0, math.cos(a) * r)
        prof.append((z, rr, rr * 0.96))
    gesicht = lambda x, y, z: y < -0.04 and abs(x) < 0.062 and 1.645 < z < 1.80
    return huelle(prof, m, 'haube', oben_zu=False, schnitt=gesicht, dicke=0.006)


def helm(datei, weite=1.12):
    """Helm aus tools/helme.py: Ursprung unten (kurz über dem Kinn), Gesicht nach -Y, 0,25 breit"""
    vorher = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(HELME, datei))
    neu = [o for o in bpy.context.scene.objects if o not in vorher]
    k = (2 * KOPF_R) * weite / 0.25
    for o in neu:
        if o.parent is None:
            o.scale = (k, k, k)
            o.location = (0, 0, KOPF_Z - KOPF_R * 1.1 * 0.80)
    return neu


def anziehen(art):
    if art == 'ohne': return
    if art == 'gambeson':
        g = wappenstoff('gambeson', True)
        koerper(0.022, 0.60, 0.25, 0.185, g, 'gambeson', dicke=0.012)
        for s in (-1, 1): aermel(s, 1.0, 0.02, g, 'gambeson_aermel', dicke=0.01)
        guertel(1.06, 0.03)
    elif art == 'lederwams':
        L = leder()
        prof = [(0.86, 0.205, 0.150), (0.90, 0.190, 0.140)] + [r for r in gross(RUMPF, 0.022) if 0.91 < r[0] < 1.53]
        huelle(prof, L, 'wams', dicke=0.01)
        # Schulterstücke, damit der Koller über den Ärmelansatz reicht
        for s in (-1, 1): rohr(arm_punkt(s, -0.15), arm_punkt(s, 0.2), 0.098, 0.090, L, 'wams_schulter', n=24, zu=False, dicke=0.008)
        guertel(1.06, 0.034)
    elif art in ('kettenhemd', 'schuppenpanzer', 'kettenruestung'):
        K = kette()
        unten = 0.74 if art == 'schuppenpanzer' else 0.60
        koerper(0.014, unten, 0.235, 0.175, K, 'haubert')
        bis = 0.55 if art == 'schuppenpanzer' else 1.02
        for s in (-1, 1): aermel(s, bis, 0.012, K, 'haubert_aermel')
        haube(K)
        if art == 'kettenruestung':
            # Fäustlinge aus Kette über die Strohhände
            for s in (-1, 1):
                p0 = Vector(arm_punkt(s, 0.98)); p1 = p0 + Vector((s * 0.10, 0, -0.03))
                rohr(p0, p1, 0.062, 0.045, K, 'faeustling', n=20)
        if art == 'schuppenpanzer':
            S = schuppe()
            prof = [(0.88, 0.215, 0.160), (0.92, 0.205, 0.150)] + [r for r in gross(RUMPF, 0.034) if 0.93 < r[0] < 1.52]
            huelle(prof, S, 'schuppen', dicke=0.008)
            for s in (-1, 1): rohr(arm_punkt(s, -0.15), arm_punkt(s, 0.42), 0.112, 0.098, S, 'schuppen_aermel', n=24, zu=False, dicke=0.006)
            guertel(1.04, 0.046)
            helm('spangen.glb', 1.16)
        elif art == 'kettenhemd':
            guertel(1.05, 0.028)
            helm('nasal.glb', 1.16)
        else:
            # Waffenrock ohne Ärmel bis unters Knie, vorn geschlitzt
            Wr = wappenstoff('waffenrock', False)
            schlitz = lambda x, y, z: y < -0.05 and abs(x) < 0.03 and z < 0.80
            prof = schoss(0.52, 0.27, 0.20) + [(r[0], r[1] + 0.034, r[2] + 0.034) for r in RUMPF if 0.905 < r[0] < 1.50] + [(1.50, 0.175, 0.115)]
            huelle(prof, Wr, 'waffenrock', schnitt=schlitz, dicke=0.006)
            guertel(1.06, 0.050)
            helm('topf.glb', 1.18)


# ---------------------------------------------------------------- Szene
def szene():
    sc = bpy.context.scene
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(W, H) / PPM
    ziel = Vector((0, 0, MITTE_Z))
    cam.location = ziel + Vector((0, -math.cos(EL), math.sin(EL))) * 20
    cam.rotation_euler = (math.radians(90) - EL, 0, 0)
    cam.data.clip_start, cam.data.clip_end = 0.1, 100
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 5.4; sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(40), 0, math.radians(-35))
    rim = bpy.data.objects.new('gegenlicht', bpy.data.lights.new('gegenlicht', 'SUN')); sc.collection.objects.link(rim)
    rim.data.energy = 2.2; rim.data.angle = math.radians(20)
    rim.rotation_euler = (math.radians(-60), 0, math.radians(30))
    world = bpy.data.worlds.new('welt'); sc.world = world; world.use_nodes = True
    bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.60, 0.56, 1); bg.inputs[1].default_value = 0.7
    r = sc.render
    r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    r.resolution_x, r.resolution_y = W * SS, H * SS
    r.film_transparent = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return sc, cam


def punkt(sc, cam, p):
    v = world_to_camera_view(sc, cam, Vector(p))
    return [round(v.x * W, 1), round((1 - v.y) * H, 1)]


punkte = None
for art in WANT:
    reset()
    sc, cam = szene()
    puppe()
    anziehen(art)
    sc.render.filepath = os.path.join(OUT, f'puppe_{art}.png')
    bpy.ops.render.render(write_still=True)
    print('gerendert', art, flush=True)
    if punkte is None:
        # Hände (Mitte der Strohbüschel), Schild am linken Unterarm, Fußpunkt, Maßstab
        punkte = {
            'rechts': punkt(sc, cam, (-HAND_X - 0.02, -0.02, HAND_Z - 0.01)),
            'links': punkt(sc, cam, (HAND_X + 0.02, -0.02, HAND_Z - 0.01)),
            'schild': punkt(sc, cam, (0.47, -0.16, 1.30)),
            'fuss': punkt(sc, cam, (0, 0.02, 0.0)),
            'ppm': PPM, 'w': W, 'h': H,
        }
if punkte:
    with open(os.path.join(OUT, 'puppe.json'), 'w') as f: json.dump(punkte, f)
    print('punkte', json.dumps(punkte))
