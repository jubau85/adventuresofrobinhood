# Greifvögel in Blender: Habicht und Waldkauz als Bildbögen für das Spiel (src/greifvoegel.js).
#
#   /opt/blender-venv/bin/python tools/greifvoegel.py <ausgabe-ordner> [--nur habicht] [--samples 24] [--probe] [--posen sitzen]
# (--probe rendert nur Zeile 0, --posen nur diese Haltungen; beides nur zum Ansehen)
#
# Der Vogel wird für jede Haltung neu gebaut (kein Skelett nötig): Leib aus einer Hautkette, Flügel als Gitter vom
# Schultergelenk bis zum Handgelenk und davor die Handschwingen als einzelne, gefächerte Federn, Schwanz als Fächer,
# dazu Kopf mit Hakenschnabel und Augen, beim Kauz der Gesichtsschleier. Die Farben sitzen je Eckpunkt (Bänderung,
# Längsflecken, Überaugenstreif) und werden mit einem leichten Rauschen gemalt.
#
# Bogen: 8 Zeilen (Flugrichtungen in 45°-Schritten; Zeile 0 schaut wie bei den Tieren nach links unten, die Zeilen
# drehen im Uhrzeigersinn, von oben gesehen) und 8 Spalten (POSEN). Der Fußpunkt jeder Zelle ist der Boden unter der
# Leibesmitte; im Spiel wird der fliegende Vogel um seine Flughöhe nach oben versetzt gezeichnet.
# Ausgabe: <ordner>/<vogel>.png und <ordner>/greifvoegel.json mit Zelle, Fußpunkt und Maßstab (15,5 Spieleinheiten
# je Meter wie bei den Tieren). Kamera und Licht wie tools/tiere.py (orthografisch, 30° von oben, um 45° gedreht).

import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector, Matrix, noise
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(argv[0]); os.makedirs(OUT, exist_ok=True)
opt = {}
k = 1
while k < len(argv):
    if argv[k] in ('--probe',): opt[argv[k][2:]] = True; k += 1; continue
    opt[argv[k].lstrip('-')] = argv[k + 1]; k += 2
EINHEIT = 15.5
POSEN = ['gleiten', 'schlag_oben', 'schlag_mitte', 'schlag_unten', 'stoss', 'tragen', 'sitzen', 'sitzen_blick']


def hex3(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return Vector([x ** 2.2 for x in c])   # sRGB -> linear


# ---------------------------------------------------------------- Arten
# Maße in Metern; der Vogel schaut nach -y. leib: Knoten (y, z, Breite, Höhe) von hinten nach vorn (Mitte bei y = 0).
# fluegel: Spannweite (beide Flügel), Armtiefe am Leib und am Handgelenk, Zahl und Länge der Handschwingen.
VOGELARTEN = {
    'habicht': dict(
        name='Habicht', px_m=118,
        leib=[(0.15, 0.0, 0.030, 0.026), (0.09, 0.0, 0.050, 0.044), (0.02, 0.0, 0.066, 0.058), (-0.05, 0.006, 0.066, 0.060),
              (-0.11, 0.016, 0.046, 0.044), (-0.15, 0.022, 0.044, 0.042)],
        kopf=(-0.165, 0.026, 0.043), schnabel=dict(l=0.034, r=0.012, haken=0.016),
        auge=(0.026, -0.188, 0.036, 0.0085, '#e88a1a'), wachshaut='#e8c23a',
        spann=1.04, arm_tiefe=(0.16, 0.15), hand=dict(n=6, laenge=0.21, breite=0.042, faecher=34),
        schwanz=dict(l=0.25, b0=0.05, b1=0.11, b1_offen=0.17, binden=4),
        sitz_neigung=62, beine='#e8c23a', bein_l=0.09,
        farben=dict(oben='#5d5a55', oben2='#4a4844', unten='#f2efe6', binde='#4e4a46', kopf='#3c3a38', braue='#f4f2ec',
                    schwinge='#57524c', schwinge_unten='#d9d4c8', schwanz='#6a645c', schwanz_binde='#3a3632', schwanz_spitze='#ece8de'),
        muster='quer', fingerig=True),
    'eule': dict(
        name='Waldkauz', px_m=118,
        leib=[(0.10, 0.0, 0.040, 0.034), (0.05, 0.0, 0.074, 0.064), (-0.01, 0.002, 0.088, 0.078), (-0.06, 0.008, 0.084, 0.076),
              (-0.10, 0.016, 0.066, 0.062)],
        kopf=(-0.125, 0.03, 0.072), schnabel=dict(l=0.022, r=0.010, haken=0.010),
        auge=(0.026, -0.188, 0.04, 0.0125, '#0e0a08'), wachshaut='#c8b48a',
        spann=0.96, arm_tiefe=(0.19, 0.18), hand=dict(n=6, laenge=0.17, breite=0.05, faecher=24),
        schwanz=dict(l=0.15, b0=0.06, b1=0.10, b1_offen=0.14, binden=5),
        sitz_neigung=78, beine='#cbb48c', bein_l=0.07,
        farben=dict(oben='#7a5434', oben2='#5c3c24', unten='#c49a68', binde='#4a2e1a', kopf='#7a5434', braue='#d8c29a',
                    schwinge='#6e4c30', schwinge_unten='#d6bf98', schwanz='#7a5636', schwanz_binde='#3e2818', schwanz_spitze='#c9a77a',
                    schleier='#b0895c', schleier_rand='#3a2616'),
        muster='laengs', fingerig=False),
}


# ---------------------------------------------------------------- Bauteile
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def link(o):
    bpy.context.scene.collection.objects.link(o); return o

MATERIAL = {}
def farb_material():
    """Grundfarbe aus dem Farbattribut „farbe“, darüber ein feines Rauschen als gemalte Federstruktur."""
    if 'm' in MATERIAL: return MATERIAL['m']
    m = bpy.data.materials.new('gefieder'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'farbe'
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (90, 90, 90)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Detail'].default_value = 4
    rmp = nt.nodes.new('ShaderNodeMapRange')
    rmp.inputs['From Min'].default_value = 0.3; rmp.inputs['From Max'].default_value = 0.7
    rmp.inputs['To Min'].default_value = 0.82; rmp.inputs['To Max'].default_value = 1.1
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
    comb = nt.nodes.new('ShaderNodeCombineColor')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    nt.links.new(nz.outputs['Fac'], rmp.inputs['Value'])
    for ch in ('Red', 'Green', 'Blue'): nt.links.new(rmp.outputs['Result'], comb.inputs[ch])
    nt.links.new(ca.outputs['Color'], mix.inputs[6]); nt.links.new(comb.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    MATERIAL['m'] = m
    return m

def faerben(o, fn):
    """fn(p, n) -> Farbe (linear) je Eckpunkt in Weltlage."""
    at = o.data.color_attributes.new(name='farbe', type='FLOAT_COLOR', domain='POINT')
    mw = o.matrix_world
    for v in o.data.vertices:
        p = mw @ v.co; nrm = (mw.to_3x3() @ v.normal).normalized()
        c = fn(p, nrm)
        at.data[v.index].color = (c.x, c.y, c.z, 1)
    o.data.materials.append(farb_material())
    for f in o.data.polygons: f.use_smooth = True

def gitter(name, pts):
    """pts[i][j]: Gitter aus Punkten (i längs, j quer) als Fläche mit leichter Dicke."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in row] for row in pts]
    for i in range(len(vs) - 1):
        for j in range(len(vs[0]) - 1):
            bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me))
    s = o.modifiers.new('dicke', 'SOLIDIFY'); s.thickness = 0.006; s.offset = 0
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='dicke')
    return o

def skin_kette(name, knoten):
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector((0, y, z)) for (y, z, _, _) in knoten], [(i, i + 1) for i in range(len(knoten) - 1)], [])
    o = link(bpy.data.objects.new(name, me))
    mod = o.modifiers.new('haut', 'SKIN')
    sv = me.skin_vertices[0].data
    for i, (_, _, b, h) in enumerate(knoten): sv[i].radius = (b, h)
    sv[0].use_root = True
    sub = o.modifiers.new('glatt', 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return o

def kugel(loc, r, scale=(1, 1, 1), seg=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.active_object; o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return o

def smooth(t): return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- Muster
def muster(A):
    F = {k: hex3(v) for k, v in A['farben'].items()}
    quer = A['muster'] == 'quer'
    def rausch(p, s=60): return 0.5 + 0.5 * noise.noise(p * s)
    def leib(p, n):
        # oben (Rücken) dunkel, unten hell mit Querbänderung (Habicht) oder Längsflecken (Kauz)
        oben = smooth(max(0.0, min(1.0, (n.z + 0.15) / 0.6)))
        u = F['unten'].copy()
        if quer:
            b = 0.5 + 0.5 * math.sin(p.y * 2 * math.pi / 0.013 + 0.6 * math.sin(p.x * 90))
            if b > 0.72: u = u.lerp(F['binde'], 0.75)
        else:
            st = abs(math.sin(p.x * 2 * math.pi / 0.03 + 3 * noise.noise(p * 20)))
            if st < 0.22 and rausch(p, 30) > 0.45: u = u.lerp(F['binde'], 0.8)
        c = u.lerp(F['oben'].lerp(F['oben2'], rausch(p)), oben)
        if not quer and oben > 0.5 and rausch(p, 45) > 0.8: c = c.lerp(F['braue'], 0.6)   # helle Flecken auf den Schultern
        return c
    def kopf(p, n, ky, kz):
        if 'schleier' in F:
            # Gesichtsschleier: vorn eine helle Scheibe mit dunklem Rand, darüber der braune Scheitel
            vorn = -n.y
            if vorn > 0.55: return F['schleier'].lerp(F['braue'], 0.25 if abs(p.x) < 0.012 else 0)
            if vorn > 0.42: return F['schleier_rand']
            return F['kopf'].lerp(F['oben2'], rausch(p, 70) * 0.6)
        # Habicht: dunkle Kappe, heller Überaugenstreif, Wange grau, Kehle hell gestrichelt
        rel = p.z - kz
        if abs(p.x) > 0.02 and 0.006 < rel < 0.016 and n.y < 0.3: return F['braue']
        if rel > 0.006: return F['kopf']
        if n.z < -0.3 or (n.y < -0.5 and rel < -0.01): return F['unten'].lerp(F['binde'], 0.25 if rausch(p, 90) > 0.6 else 0)
        return F['kopf'].lerp(F['oben'], 0.5)
    def fluegel(p, n, u, v, hand):
        # u: 0 am Leib, 1 an der Spitze; v: 0 Vorderkante, 1 Hinterkante. Oberseite wie der Rücken, Unterseite hell,
        # Schwingen gebändert
        unten = n.z < 0
        if unten:
            c = F['schwinge_unten'].copy()
            if v > 0.35 or hand:
                b = 0.5 + 0.5 * math.sin((u * 7 + v * 11) * math.pi * (1.4 if quer else 1.0))
                if b > 0.68: c = c.lerp(F['binde'], 0.55)
            elif quer:
                b = 0.5 + 0.5 * math.sin(p.y * 2 * math.pi / 0.012)
                if b > 0.75: c = c.lerp(F['binde'], 0.45)
            return c
        c = F['oben'].lerp(F['oben2'], rausch(p))
        if v > 0.45 or hand:
            c = F['schwinge'].copy()
            b = 0.5 + 0.5 * math.sin((u * 6 + v * 9) * math.pi)
            if b > 0.75: c = c.lerp(F['oben2'] * 0.7, 0.5)
            if not quer and b < 0.12: c = c.lerp(F['braue'], 0.4)
        elif not quer and rausch(p, 50) > 0.78: c = c.lerp(F['braue'], 0.55)
        return c
    def schwanz(p, n, t):
        unten = n.z < 0
        c = (F['schwinge_unten'] if unten else F['schwanz']).copy()
        if t > 0.93: return F['schwanz_spitze']
        b = (t * A['schwanz']['binden']) % 1.0
        if b > 0.72: c = c.lerp(F['schwanz_binde'], 0.45 if unten else 0.8)
        return c
    return leib, kopf, fluegel, schwanz


# ---------------------------------------------------------------- Bau je Haltung
# Haltung: Flügel (Schulterwinkel aufwärts in Grad, Handwinkel, Rückschwung, Anlegen 0..1), Schwanz (gespreizt 0..1),
# Neigung des Leibes (Grad, Kopf nach unten positiv), Beine (eingezogen, Beute, sitzen), Kopfdrehung
HALTUNG = {
    'gleiten': dict(schulter=6, hand=4, zurueck=0, anlegen=0, faecher=1.0, spreiz=0.55, neig=0, beine='ein'),
    'schlag_oben': dict(schulter=48, hand=22, zurueck=6, anlegen=0.15, faecher=0.8, spreiz=0.4, neig=-4, beine='ein'),
    'schlag_mitte': dict(schulter=4, hand=-6, zurueck=-4, anlegen=0, faecher=1.0, spreiz=0.45, neig=0, beine='ein'),
    'schlag_unten': dict(schulter=-38, hand=-18, zurueck=-14, anlegen=0.1, faecher=0.9, spreiz=0.5, neig=3, beine='ein'),
    'stoss': dict(schulter=14, hand=-10, zurueck=48, anlegen=0.55, faecher=0.35, spreiz=0.1, neig=32, beine='vor'),
    'tragen': dict(schulter=10, hand=2, zurueck=2, anlegen=0, faecher=0.95, spreiz=0.7, neig=-6, beine='beute'),
    'sitzen': dict(sitzt=True, blick=0),
    'sitzen_blick': dict(sitzt=True, blick=55),
}
Z0 = 0.0   # Leibesmitte; beim Sitzen steht der Vogel auf dem Boden


def baue(A, pose):
    H = HALTUNG[pose]
    leib_f, kopf_f, fluegel_f, schwanz_f = muster(A)
    teile = []
    sitzt = H.get('sitzt', False)
    ky, kz, kr = A['kopf']
    # Leib
    leib = skin_kette('leib', A['leib'])
    faerben(leib, leib_f); teile.append(leib)
    # Kopf
    if A['farben'].get('schleier'):
        k_ = kugel((0, ky, kz), kr, (1.0, 0.92, 0.9), 20)
    else:
        k_ = kugel((0, ky, kz), kr, (0.95, 1.12, 0.92), 18)
    faerben(k_, lambda p, n: kopf_f(p, n, ky, kz)); teile.append(k_)
    kopfteile = [k_]
    # Schnabel: Kegel nach vorn, die Spitze nach unten gebogen
    sb = A['schnabel']
    bx0 = ky - kr * (0.92 if not A['farben'].get('schleier') else 0.9)
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=sb['r'], radius2=0.0015, depth=sb['l'],
                                    location=(0, bx0 - sb['l'] * 0.45, kz - kr * 0.18), rotation=(math.radians(90), 0, 0))
    sn = bpy.context.active_object
    for v in sn.data.vertices:
        t = max(0.0, (-(v.co.z) / sb['l'] + 0.5))   # 0 an der Wurzel, 1 an der Spitze (lokal z zeigt nach -y)
        v.co.y -= sb['haken'] * t * t * 1.0
    bpy.ops.object.transform_apply(rotation=True)
    faerben(sn, lambda p, n: hex3('#2c2a2a') if (bx0 - p.y) > sb['l'] * 0.35 else hex3(A['wachshaut'])); teile.append(sn)
    kopfteile.append(sn)
    # Augen
    ax, ay, az, ar, ac = A['auge']
    ay = ky - kr * 0.72; az = kz + kr * (0.12 if not A['farben'].get('schleier') else 0.08)
    axx = kr * (0.48 if not A['farben'].get('schleier') else 0.36)
    for sgn in (1, -1):
        e = kugel((sgn * axx, ay, az), ar, (1, 1, 1), 10)
        faerben(e, lambda p, n, c=ac: hex3(c) if n.y < -0.5 else hex3('#100c0a')); teile.append(e); kopfteile.append(e)
    # Schwanz: Fächer vom Bürzel nach hinten
    S = A['schwanz']
    y0 = A['leib'][0][0] - 0.01
    b1 = S['b1'] + (S['b1_offen'] - S['b1']) * (H.get('spreiz', 0.2) if not sitzt else 0.0)
    rows = []
    for i in range(9):
        t = i / 8
        y = y0 + S['l'] * t
        b = S['b0'] + (b1 - S['b0']) * smooth(t)
        # gerundetes (Kauz) oder gerades Ende (Habicht)
        row = []
        for j in range(7):
            s = j / 6 * 2 - 1
            yy = y + (0.0 if A['fingerig'] else -0.025 * s * s * t)
            row.append(Vector((s * b / 2, yy, -0.004 * (1 - s * s))))
        rows.append(row)
    sw = gitter('schwanz', rows)
    faerben(sw, lambda p, n: schwanz_f(p, n, max(0.0, min(1.0, (p.y - y0) / S['l'])) if not sitzt else 0.5))
    teile.append(sw)
    schwanzteile = [sw]
    fluegelteile = []
    if not sitzt:
        fluegelteile = baue_fluegel(A, H, fluegel_f)
        teile += fluegelteile
    else:
        # angelegte Flügel: lange flache Ovale an den Seiten bis über den Schwanzansatz
        lr = A['leib'][2][2]
        for sgn in (1, -1):
            f = kugel((sgn * lr * 0.78, 0.04, 0.012), 1, (0.03, A['arm_tiefe'][0] * 1.05, 0.05), 16)
            f.rotation_euler = (math.radians(-6), math.radians(-sgn * 8), 0)
            bpy.ops.object.transform_apply(rotation=True)
            faerben(f, lambda p, n: fluegel_f(p, n, 0.3, max(0.0, min(1.0, (p.y + 0.05) / 0.2)), False))
            teile.append(f); fluegelteile.append(f)
    # Beine und Fänge
    beine = []
    bm_ = A['beine']
    if sitzt or H.get('beine') in ('beute', 'vor'):
        bl = A['bein_l']
        for sgn in (1, -1):
            x = sgn * 0.022
            top = Vector((x, -0.01, -0.03))
            fuss = Vector((x, -0.02, -0.03 - bl)) if (sitzt or H['beine'] == 'beute') else Vector((x, -0.08, -0.04))
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.008, depth=(fuss - top).length, location=(top + fuss) / 2)
            c = bpy.context.active_object
            c.rotation_euler = (fuss - top).to_track_quat('Z', 'Y').to_euler()
            bpy.ops.object.transform_apply(rotation=True)
            gefiedert = A['farben'].get('schleier')
            faerben(c, lambda p, n: hex3(A['farben']['unten'] if gefiedert else bm_)); beine.append(c)
            for z_, (dx, dy) in enumerate(((0, -0.03), (0.012, -0.022), (-0.012, -0.022), (0, 0.02))):
                bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.004, radius2=0.0008, depth=0.03,
                                                location=(fuss.x + dx * 0.6, fuss.y + dy * 0.5, fuss.z - 0.002))
                z = bpy.context.active_object
                z.rotation_euler = Vector((dx, dy, -0.004)).to_track_quat('Z', 'Y').to_euler()
                bpy.ops.object.transform_apply(rotation=True)
                faerben(z, lambda p, n: hex3('#1a1614')); beine.append(z)
        teile += beine
    beute = []
    if not sitzt and H.get('beine') == 'beute':
        # kleine Beute in den Fängen: beim Habicht ein Junghase oder Rebhuhn, beim Kauz eine Maus
        gross = 0.06 if A['fingerig'] else 0.03
        b = kugel((0, 0.0, -0.035 - A['bein_l'] - gross * 0.5), 1, (gross * 0.55, gross * 1.4, gross * 0.6), 12)
        faerben(b, lambda p, n: hex3('#8a7056').lerp(hex3('#c8b090'), max(0.0, -n.z)))
        teile.append(b); beute.append(b)
    # Haltung: Leib neigen (um x), beim Sitzen aufrichten und auf die Beine stellen, Kopf drehen
    welt = []
    if sitzt:
        neig = A['sitz_neigung']
        for o in teile:
            if o in beine: continue
            o.data.transform(Matrix.Rotation(math.radians(-neig), 4, 'X'))
        # Kopf wieder waagerecht: um seine Mitte zurückdrehen und drehen (Blick)
        kmitte = Matrix.Rotation(math.radians(-neig), 4, 'X') @ Vector((0, ky, kz))
        for o in kopfteile:
            o.data.transform(Matrix.Translation(-kmitte))
            o.data.transform(Matrix.Rotation(math.radians(H['blick']), 4, 'Z') @ Matrix.Rotation(math.radians(neig - 8), 4, 'X'))
            o.data.transform(Matrix.Translation(kmitte))
        # Beine am Unterbauch ansetzen (knapp vor dem tiefsten Punkt des Leibes), die Füße stehen auf z = 0; der
        # Schwanz hängt wie beim echten Vogel hinter dem Ast nach unten (das Spiel hebt den Vogel am Boden um so viel)
        tv = min((leib.matrix_world @ v.co for v in leib.data.vertices), key=lambda c: c.z)
        for o in beine:
            o.data.transform(Matrix.Translation(Vector((0, tv.y - 0.02 + 0.01, tv.z + 0.016 + 0.03))))
        boden = min((o.matrix_world @ v.co).z for o in beine for v in o.data.vertices)
        for o in teile: o.data.transform(Matrix.Translation(Vector((0, 0, -boden))))
        A['_unter'] = min(0.0, min((o.matrix_world @ v.co).z for o in teile for v in o.data.vertices))
    else:
        R = Matrix.Rotation(math.radians(-H['neig']), 4, 'X')
        for o in teile: o.data.transform(R)
        # Flughöhe im Bogen: Leibesmitte auf Höhe der halben Spannweite über dem Fußpunkt, damit nichts unter den
        # Boden ragt; das Spiel rechnet diese Höhe heraus (FLUG_Z)
        for o in teile: o.data.transform(Matrix.Translation(Vector((0, 0, FLUG_Z))))
    for o in teile: o.data.update()
    return teile

FLUG_Z = 0.55


def baue_fluegel(A, H, fluegel_f):
    """Flügel je Seite: der Arm als Gitter vom Leib bis zum Handgelenk, die Hand als einzelne Handschwingen, die vom
    Handgelenk fächerförmig nach außen gehen (beim Habicht deutlich gespreizt, beim Kauz eng und rund)."""
    out = []
    half = A['spann'] / 2
    tief0, tief1 = A['arm_tiefe']
    hand = A['hand']
    arm_len = half - hand['laenge'] * 0.82 - 0.03
    s1, s2 = math.radians(H['schulter']), math.radians(H['hand'])
    zur = math.radians(H['zurueck'])
    anl = H['anlegen']
    for sgn in (1, -1):
        # Lage eines Punktes: u entlang der Spannweite (Meter vom Schultergelenk), v quer (Meter nach hinten)
        schulter = Vector((sgn * 0.035, -0.035, 0.012))
        def arm_punkt(u, v):
            # im Arm zunächst flach, dann um die Schulter gehoben und zurückgeschwungen
            p = Vector((u * (1 - 0.35 * anl), v, 0))
            p = Matrix.Rotation(-zur * u / max(arm_len, 0.01) * 0.6, 3, 'Z') @ p if sgn > 0 else Matrix.Rotation(zur * u / max(arm_len, 0.01) * 0.6, 3, 'Z') @ Vector((-p.x, p.y, p.z))
            if sgn < 0: p = Vector((-p.x, p.y, p.z))
            return p
        rows = []
        nu, nv = 10, 6
        for i in range(nu + 1):
            t = i / nu
            u = arm_len * t
            tief = tief0 + (tief1 - tief0) * t
            # Vorderkante leicht nach vorn gewölbt (Bug), Hinterkante gerade
            vorn = -0.03 - 0.02 * math.sin(math.pi * t)
            row = []
            for j in range(nv + 1):
                s = j / nv
                v = vorn + (tief) * s
                z = 0.010 * math.sin(math.pi * s) * (1 - 0.5 * t)    # Wölbung des Profils
                p = Vector((u * (1 - 0.35 * anl), v + zur * 0.35 * u, z))
                row.append(p)
            rows.append(row)
        g = gitter('arm', [[Vector((p.x, p.y, p.z)) for p in row] for row in rows])
        # Handgelenk: Lage am Ende des Arms (vorn)
        wrist = Vector((arm_len * (1 - 0.35 * anl), -0.03 + zur * 0.35 * arm_len, 0))
        federn = []
        n = hand['n']
        for f in range(n):
            # Fächer: die äußeren Federn zeigen nach außen-vorn, die inneren nach außen-hinten
            q = f / (n - 1)
            ang = math.radians(hand['faecher'] * (0.5 - q) * (1 - 0.6 * anl)) - zur * 0.9
            lang = hand['laenge'] * (0.78 + 0.22 * math.sin(math.pi * (0.25 + 0.6 * q)))
            if not A['fingerig']: lang = hand['laenge'] * (0.85 + 0.15 * math.sin(math.pi * q))
            breit = hand['breite'] * (0.8 if A['fingerig'] else 1.0)
            ansatz = wrist + Vector((0, 0.012 + q * (tief1 - 0.04), 0))
            richt = Vector((math.cos(ang), -math.sin(ang), 0))
            quer = Vector((math.sin(ang), math.cos(ang), 0))
            pts = []
            for i in range(7):
                t = i / 6
                w = breit * (1 - 0.55 * t * t) * (0.9 if t < 0.5 else 1.0)
                if A['fingerig'] and t > 0.55: w *= 0.75   # schmale „Finger“
                mitte = ansatz + richt * (lang * t) + Vector((0, 0, -0.012 * t * t))
                pts.append([mitte - quer * w * 0.5, mitte, mitte + quer * w * 0.5])
            fe = gitter('feder', pts)
            fe['u'] = 0.7 + 0.3 * q
            federn.append(fe)
        teile = [g] + federn
        # Biegen: Hand um das Handgelenk (Achse y) heben oder senken, dann alles um die Schulter
        for fe in federn:
            fe.data.transform(Matrix.Translation(wrist) @ Matrix.Rotation(s2, 4, 'Y' if False else Vector((0, 1, 0))).inverted() @ Matrix.Translation(-wrist))
        # Schulterhebung (positiv: Flügel nach oben); an der rechten Seite gespiegelt
        for o in teile:
            o.data.transform(Matrix.Rotation(-s1, 4, Vector((0, 1, 0))))
            if sgn < 0:
                o.data.transform(Matrix.Scale(-1, 4, Vector((1, 0, 0))))
                o.data.flip_normals()
            o.data.transform(Matrix.Translation(schulter))
        bpy.context.view_layer.update()
        faerben(g, lambda p, n, sg=sgn: fluegel_f(p, n, min(1.0, abs(p.x) / max(half, 0.01)), max(0.0, min(1.0, (p.y + 0.05) / tief0)), False))
        for fe in federn:
            faerben(fe, lambda p, n, fe=fe: fluegel_f(p, n, fe['u'], 0.6, True))
        out += teile
    return out


# ---------------------------------------------------------------- Rendern
LINE = 3
SS = 2
def render_setup(sc, px_m, cell, ziel_z):
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    el, az = math.radians(30), math.radians(45)
    target = Vector((0, 0, ziel_z))
    cam.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * 20
    cam.rotation_euler = (math.radians(90) - el, 0, az)
    cam.data.ortho_scale = math.cos(el) * cell / px_m
    cam.data.clip_start, cam.data.clip_end = 0.1, 100
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 3.4; sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
    world = bpy.data.worlds.new('welt'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1.5
    r = sc.render
    r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(opt.get('samples', 24)); sc.cycles.use_denoising = True
    r.resolution_x = r.resolution_y = cell * SS; r.film_transparent = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return cam

def outline(a, cell):
    m = a[..., 3] > 0.35
    d = m.copy()
    for _ in range(LINE * SS // 2):
        e = d.copy(); e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]; d = e
    edge = d & ~m
    a[edge] = (0.16, 0.11, 0.08, 0.85)
    soft = (a[..., 3] > 0.02) & ~m & ~edge
    a[soft] = (0.16, 0.11, 0.08, 0.85)
    pm = a.copy(); pm[..., :3] *= pm[..., 3:4]
    pm = pm.reshape(cell, SS, cell, SS, 4).mean((1, 3))
    al = pm[..., 3:4]
    pm[..., :3] = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
    return pm

def render_cell(sc, path, cell):
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False)
    a = np.empty(cell * SS * cell * SS * 4, np.float32); im.pixels.foreach_get(a)
    a = a.reshape(cell * SS, cell * SS, 4)[::-1].copy()
    bpy.data.images.remove(im)
    return outline(a, cell)


def make(key):
    A = dict(VOGELARTEN[key], key=key)
    px_m = float(A['px_m'])
    cell = int(math.ceil(A['spann'] * 1.4 * px_m / 8) * 8)
    tmp = os.path.join(OUT, f'_{key}.png')
    rows = [0] if opt.get('probe') else list(range(8))
    posen = opt['posen'].split(',') if opt.get('posen') else POSEN
    cells = []
    anchor = None
    for pose in posen:
        sc = reset_scene(); MATERIAL.clear()
        teile = baue(A, pose)
        wurzel = link(bpy.data.objects.new('wurzel', None))
        for o in teile: o.parent = wurzel
        cam = render_setup(sc, px_m, cell, FLUG_Z * 0.6)
        bpy.context.view_layer.update()
        if anchor is None:
            fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
            anchor = (fx * cell, (1 - fy) * cell)
        for row in rows:
            # Zeile r: im Uhrzeigersinn (von oben) um r · 45° gedreht
            wurzel.rotation_euler = (0, 0, -math.radians(45 * row))
            bpy.context.view_layer.update()
            print(key, pose, row, flush=True)
            cells.append((row, pose, render_cell(sc, tmp, cell)))
    os.remove(tmp)
    al = np.zeros((cell, cell), bool)
    for _, _, a in cells: al |= a[..., 3] > 0.02
    ys, xs = np.where(al)
    x0, x1, y0, y1 = max(0, xs.min() - 2), min(cell, xs.max() + 3), max(0, ys.min() - 2), min(cell, ys.max() + 3)
    cw, ch = x1 - x0, y1 - y0
    ncol, nrow = len(posen), len(rows)
    sheet = np.zeros((ch * nrow, cw * ncol, 4), np.float32)
    for row, pose, a in cells:
        c = posen.index(pose); r = rows.index(row)
        sheet[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] = a[y0:y1, x0:x1]
    img = bpy.data.images.new(key, cw * ncol, ch * nrow, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(sheet[::-1]).ravel())
    img.filepath_raw = os.path.join(OUT, f'{key}.png'); img.file_format = 'PNG'; img.save()
    # Flughöhe des Bogens in Bildpunkten (senkrecht, in der Blickebene · cos 30°)
    info = {'zelle': [int(cw), int(ch), round(anchor[0] - x0, 1), round(anchor[1] - y0, 1)], 'k': round(EINHEIT / px_m, 4),
            'px_m': px_m, 'flug_px': round(FLUG_Z * px_m, 1), 'unter_px': round(-A.get('_unter', 0.0) * px_m * math.cos(math.radians(30)), 1),
            'posen': posen, 'name': A['name']}
    print('fertig', key, info, flush=True)
    return info


nur = opt.get('nur')
keys = nur.split(',') if nur else list(VOGELARTEN)
info_p = os.path.join(OUT, 'greifvoegel.json')
info = json.load(open(info_p)) if os.path.exists(info_p) else {}
for key in keys:
    info[key] = make(key)
    json.dump(info, open(info_p, 'w'), indent=1, ensure_ascii=False)
print('alle fertig', flush=True)
