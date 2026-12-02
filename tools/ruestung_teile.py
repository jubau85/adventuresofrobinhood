# Rüstungen um 1190 als Überzug auf einer Figur mit Meshy-Skelett (für tools/sprites.py --ruestung).
# Statt eigener Meshy-Modelle (die gern Fantasy-Teile wie Kammhelme und Schulterplatten erfinden) wird die Körperfläche
# der Figur kopiert, ein Stück nach außen geschoben und mit Kettengeflecht, Steppstoff, Leder oder Schuppen bemalt. Die
# Kopie hängt mit denselben Gewichten am Skelett, bewegt sich also mit jeder Bewegung mit.
#   kette     Kettenhemd (Haubert) bis zu den Knien mit langen Ärmeln und Kettenhaube mit offenem Gesicht
#   gambeson  gesteppter Waffenrock mit langen Ärmeln, Schoß bis zum Knie (in der Wappenfarbe)
#   leder     Lederkoller ohne Ärmel über dem Rock
#   schuppe   Schuppenhemd aus Eisen bis zur Hüfte mit halben Ärmeln, darunter Kettenhaube
#   ritter    Kettenhemd mit Fäustlingen, Kettenbeinlinge, Kettenhaube und ärmelloser Waffenrock (Wappenfarbe):
#             Leibrock (leib) und Rock (rock) als eigene Schläuche, die mit Rücken bzw. Beinen schwingen
# Die Wappenfarbe ist ein flaches Cyan, das tools/sprite_pack.py als Maske erkennt.
import bpy, bmesh, math
from mathutils import Vector

RUMPF = {'Hips', 'Spine', 'Spine01', 'Spine02'}
SCHULTER = {'LeftShoulder', 'RightShoulder'}
OBERARM = {'LeftArm', 'RightArm'}
UNTERARM = {'LeftForeArm', 'RightForeArm'}
HAND = {'LeftHand', 'RightHand'}
OBERSCHENKEL = {'LeftUpLeg', 'RightUpLeg'}
UNTERSCHENKEL = {'LeftLeg', 'RightLeg'}
FUSS = {'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'}
HALS = {'neck'}
KOPF = {'Head', 'head_end', 'headfront'}

NORMALEN_NEU = False

def srgb(c): return tuple(x ** 2.2 for x in c)

def material(art):
    m = bpy.data.materials.new('ruestung_' + art); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    def tex(node, scale):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], node.inputs['Vector'])
        return node
    def ramp(fac, c0, c1, p0=0.3, p1=0.7):
        r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        e[0].position, e[0].color = p0, (*srgb(c0), 1); e[1].position, e[1].color = p1, (*srgb(c1), 1)
        nt.links.new(fac, r.inputs[0]); return r.outputs[0]
    def bump(h, s, d=0.004):
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = s; bp.inputs['Distance'].default_value = d
        nt.links.new(h, bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    if art in ('kette',):
        # Kettengeflecht: feine Ringreihen (waagerecht), dunkel in den Zwischenräumen, matt glänzendes Eisen
        # Reihen im Abstand von gut 2 cm (im Spiel sonst nur noch Grau), dazu feines Rauschen und grobe Flecken
        w = tex(nt.nodes.new('ShaderNodeTexWave'), (1, 1, 1)); w.wave_type = 'BANDS'; w.bands_direction = 'Z'
        w.inputs['Scale'].default_value = 45; w.inputs['Distortion'].default_value = 2.0; w.inputs['Detail'].default_value = 1
        n = tex(nt.nodes.new('ShaderNodeTexNoise'), (1, 1, 1)); n.inputs['Scale'].default_value = 140
        g = tex(nt.nodes.new('ShaderNodeTexNoise'), (1, 1, 1)); g.inputs['Scale'].default_value = 6
        mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'
        nt.links.new(w.outputs['Fac'], mx.inputs[0]); nt.links.new(n.outputs['Fac'], mx.inputs[1])
        ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 0.5
        nt.links.new(g.outputs['Fac'], ad.inputs[0]); nt.links.new(mx.outputs[0], ad.inputs[2])
        nt.links.new(ramp(ad.outputs[0], (0.18, 0.19, 0.21), (0.74, 0.75, 0.77), 0.25, 0.75), b.inputs['Base Color'])
        b.inputs['Metallic'].default_value = 0.85; b.inputs['Roughness'].default_value = 0.32; bump(mx.outputs[0], 0.9)
    elif art == 'schuppe':
        # Schuppen aus Eisen: versetzte kleine Platten, unten gerundet wirkend durch Bump, dunkle Fugen
        k = tex(nt.nodes.new('ShaderNodeTexBrick'), (1, 1, 1)); k.inputs['Scale'].default_value = 1
        k.inputs['Brick Width'].default_value = 0.034; k.inputs['Row Height'].default_value = 0.032; k.inputs['Mortar Size'].default_value = 0.005
        k.inputs['Color1'].default_value = (*srgb((0.55, 0.55, 0.57)), 1); k.inputs['Color2'].default_value = (*srgb((0.38, 0.38, 0.40)), 1)
        k.inputs['Mortar'].default_value = (*srgb((0.10, 0.10, 0.11)), 1)
        nt.links.new(k.outputs['Color'], b.inputs['Base Color']); bump(k.outputs['Fac'], 0.8)
        b.inputs['Metallic'].default_value = 0.7; b.inputs['Roughness'].default_value = 0.45
    elif art in ('gambeson', 'waffenrock'):
        # Wappenfarbe (flaches Cyan); Gambeson mit senkrechten Steppnähten im Abstand von 5 cm
        if art == 'gambeson':
            w = tex(nt.nodes.new('ShaderNodeTexWave'), (1, 1, 1)); w.wave_type = 'BANDS'; w.bands_direction = 'X'
            w.inputs['Scale'].default_value = 16; w.inputs['Distortion'].default_value = 0
            w2 = tex(nt.nodes.new('ShaderNodeTexWave'), (1, 1, 1)); w2.wave_type = 'BANDS'; w2.bands_direction = 'Y'
            w2.inputs['Scale'].default_value = 16
            mn = nt.nodes.new('ShaderNodeMath'); mn.operation = 'MINIMUM'
            nt.links.new(w.outputs['Fac'], mn.inputs[0]); nt.links.new(w2.outputs['Fac'], mn.inputs[1])
            nt.links.new(ramp(mn.outputs[0], (0.03, 0.30, 0.33), (0.14, 0.66, 0.71), 0.04, 0.16), b.inputs['Base Color'])
            bump(mn.outputs[0], 1.0, 0.012)
        else:
            n = tex(nt.nodes.new('ShaderNodeTexNoise'), (1, 1, 1)); n.inputs['Scale'].default_value = 40
            nt.links.new(ramp(n.outputs['Fac'], (0.11, 0.62, 0.67), (0.15, 0.68, 0.72)), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.9
    elif art == 'leder':
        n = tex(nt.nodes.new('ShaderNodeTexNoise'), (1, 1, 1)); n.inputs['Scale'].default_value = 60; n.inputs['Detail'].default_value = 6
        nt.links.new(ramp(n.outputs['Fac'], (0.22, 0.13, 0.07), (0.38, 0.24, 0.13)), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.6; bump(n.outputs['Fac'], 0.3)
    return m

def gruppen(body, namen):
    ix = {g.index for g in body.vertex_groups if g.name in namen}
    return ix

def ueberzug(body, namen, dicke, art, ohne=None, schwelle=0.5, weiten=2):
    """Kopie der Flächen, deren Ecken überwiegend an den Knochen in namen hängen, um dicke (Meter) nach außen.
    weiten: so viele Kantenringe um die Auswahl kommen dazu (schließt Lücken an den Übergängen der Gewichte)."""
    sc = bpy.context.scene
    ix = gruppen(body, namen)
    me = body.data
    def anteil(v): return sum(g.weight for g in v.groups if g.group in ix)
    def aus(v): return ohne and ohne(body.matrix_world @ v.co)
    nimm = {v.index for v in me.vertices if anteil(v) >= schwelle and not aus(v)}
    if weiten:
        nach = {}
        for e in me.edges:
            a_, b_ = e.vertices; nach.setdefault(a_, []).append(b_); nach.setdefault(b_, []).append(a_)
        for _ in range(weiten):
            rand = {n for i in nimm for n in nach.get(i, ()) if n not in nimm and anteil(me.vertices[n]) > 0.15 and not aus(me.vertices[n])}
            nimm |= rand
    neu = body.copy(); neu.data = me.copy(); sc.collection.objects.link(neu)
    bm = bmesh.new(); bm.from_mesh(neu.data); bm.verts.ensure_lookup_table()
    weg = [f for f in bm.faces if not all(v.index in nimm for v in f.verts)]
    bmesh.ops.delete(bm, geom=weg, context='FACES')
    s = sum(body.matrix_world.to_scale()) / 3
    # Normalen einheitlich nach außen (Meshy-Netze haben stellenweise umgedrehte Flächen; die würden nach innen
    # geschoben und ließen das Darunterliegende durchscheinen)
    if NORMALEN_NEU: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * (dicke / s)
    bm.to_mesh(neu.data); bm.free()
    neu.data.materials.clear(); neu.data.materials.append(material(art))
    for p in neu.data.polygons: p.use_smooth = True
    neu.name = 'ruestung_' + art
    return neu

def kopfmass(body):
    ix = gruppen(body, KOPF)
    pts = [body.matrix_world @ v.co for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in ix) > 0.5]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi

def gesicht(body):
    # Bereich des Gesichts (vorn, -y): bleibt in der Kettenhaube offen
    lo, hi = kopfmass(body)
    H, T, B = hi.z - lo.z, hi.y - lo.y, hi.x - lo.x
    cx = (lo.x + hi.x) / 2
    def drin(p): return p.y < lo.y + T * 0.42 and lo.z + H * 0.12 < p.z < lo.z + H * 0.66 and abs(p.x - cx) < B * 0.36
    return drin

def guertel(body, dicke):
    # Ledergürtel um die Hüfte: ein schmales Band des Rumpfes knapp über der Hüfte
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    lo = min(p.z for p in pts); hi = max(p.z for p in pts); h = hi - lo
    z0, z1 = lo + h * 0.535, lo + h * 0.565
    return ueberzug(body, RUMPF, dicke, 'leder', ohne=lambda p: not (z0 < p.z < z1), schwelle=0.3)

def rock(body, art, oben=0.555, unten=0.275, dicke=0.04, weite=1.08):
    """Rock (Schoß des Waffenrocks) als eigener Schlauch von der Taille bis über das Knie, statt die Oberschenkel
    nachzuzeichnen (das sähe aus wie eine Hose). Oben hängt er an der Hüfte, nach unten mehr und mehr an den
    Oberschenkeln, vorn und hinten je zur Hälfte an beiden: so schwingt er mit den Schritten wie ein vorn und hinten
    geschlitzter Waffenrock."""
    sc = bpy.context.scene
    mw = body.matrix_world; inv = mw.inverted()
    me = body.data
    # Rumpf und ganze Beine (bei Figuren mit weitem Rocksaum hängt der an den Unterschenkeln), ohne Arme
    rumpf, links, rechts = gruppen(body, RUMPF | OBERSCHENKEL | UNTERSCHENKEL), gruppen(body, {'LeftUpLeg'}), gruppen(body, {'RightUpLeg'})
    def anteil(v, ix): return sum(g.weight for g in v.groups if g.group in ix)
    pts = [(mw @ v.co, v) for v in me.vertices]
    alle_z = [p.z for p, _ in pts]
    lo, hi = min(alle_z), max(alle_z); h = hi - lo
    koerper = [(p, v) for p, v in pts if anteil(v, rumpf) > 0.5]
    def schnitt(zf, band=0.025):
        z = lo + h * zf
        sel = [p for p, _ in koerper if abs(p.z - z) < h * band]
        xs, ys = [p.x for p in sel], [p.y for p in sel]
        return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
    lx = sum(p.x for p, v in pts if anteil(v, links) > 0.6) / max(1, sum(1 for p, v in pts if anteil(v, links) > 0.6))
    oben_ix = gruppen(body, RUMPF)
    nur_rumpf = [(p, v) for p, v in pts if anteil(v, oben_ix) > 0.5]
    def schnitt2(zf, menge, band=0.018):
        z = lo + h * zf
        sel = [p for p, _ in menge if abs(p.z - z) < h * band] or [p for p, _ in menge]
        xs, ys = [p.x for p in sel], [p.y for p in sel]
        return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
    # Ringe von der Taille bis zum Saum: oben am Rumpf gemessen, darunter an Rumpf und Beinen; nach unten nie enger als
    # darüber (Stoff hängt), dazu ein wenig Weite zum Saum hin
    ringe = []
    stufen = [oben - (oben - unten) * k / 6 for k in range(7)]
    rx0 = ry0 = 0.0
    for k, zf in enumerate(stufen):
        cx, cy, rx, ry = schnitt2(zf, nur_rumpf if zf > 0.53 else koerper)
        f = 1.0 + (weite - 1.0) * k / 6
        rx, ry = max(rx * f + dicke, rx0), max(ry * f + dicke, ry0)
        rx0, ry0 = rx, ry
        ringe.append((lo + h * zf, cx, cy, rx, ry))
    n = 28
    bm = bmesh.new(); vs = []
    for z, cx, cy, rx, ry in ringe:
        vs.append([bm.verts.new(inv @ Vector((cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n), z))) for k in range(n)])
    for a_, b_ in zip(vs, vs[1:]):
        for k in range(n): bm.faces.new([a_[k], a_[(k + 1) % n], b_[(k + 1) % n], b_[k]])
    bm.normal_update()
    # Normalen nach außen (vom Mittelpunkt weg)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    neu = body.copy(); neu.data = bpy.data.meshes.new('rock'); bm.to_mesh(neu.data); bm.free()
    sc.collection.objects.link(neu)
    z_top, z_bot = ringe[0][0], ringe[-1][0]
    cx_b, rx_b = ringe[-1][1], ringe[-1][3]
    gl, gr = neu.vertex_groups.get('LeftUpLeg'), neu.vertex_groups.get('RightUpLeg')
    gh = next((neu.vertex_groups.get(n_) for n_ in ('Hips', 'Spine', 'Spine01') if neu.vertex_groups.get(n_)), None)
    if gh is None: gh = neu.vertex_groups.new(name='Hips')
    links_plus = lx > cx_b
    for i, v in enumerate(neu.data.vertices):
        p = mw @ v.co
        t = max(0.0, min(1.0, (z_top - p.z) / (z_top - z_bot)))
        bein = 0.7 * t ** 1.2
        seite = max(0.0, min(1.0, 0.5 + 0.9 * (p.x - cx_b) / rx_b * (1 if links_plus else -1)))
        gh.add([i], 1.0 - bein, 'REPLACE')
        if gl: gl.add([i], bein * seite, 'REPLACE')
        if gr: gr.add([i], bein * (1 - seite), 'REPLACE')
    neu.data.materials.clear(); neu.data.materials.append(material(art))
    for p in neu.data.polygons: p.use_smooth = True
    neu.name = 'ruestung_rock_' + art
    return neu

def leib(body, art, unten=0.545, oben=0.805, dicke=0.04):
    """Oberteil des ärmellosen Waffenrocks als Schlauch um den Rumpf (Querschnitte der Rumpf-Ecken, ohne Arme), von der
    Taille bis unter die Achseln, an den Rückenknochen nach der Höhe gewichtet."""
    sc = bpy.context.scene
    mw = body.matrix_world; inv = mw.inverted(); me = body.data
    ix = gruppen(body, RUMPF)
    def anteil(v, i_): return sum(g.weight for g in v.groups if g.group in i_)
    pts = [(mw @ v.co, v) for v in me.vertices]
    zs = [p.z for p, _ in pts]; lo, hi = min(zs), max(zs); h = hi - lo
    rumpf = [p for p, v in pts if anteil(v, ix) > 0.6]
    def schnitt(zf, band=0.02):
        z = lo + h * zf
        sel = [p for p in rumpf if abs(p.z - z) < h * band] or rumpf
        xs, ys = [p.x for p in sel], [p.y for p in sel]
        return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
    n = 28; bm = bmesh.new(); vs = []
    stufen = [unten + (oben - unten) * k / 5 for k in range(6)]
    for zf in stufen:
        cx, cy, rx, ry = schnitt(zf)
        f = 1.0 if zf < oben - 0.03 else 0.97 if zf < oben - 0.01 else 0.82   # oben zum Hals hin eingezogen
        vs.append([bm.verts.new(inv @ Vector((cx + (rx * f + dicke) * math.cos(2 * math.pi * k / n), cy + (ry * f + dicke) * math.sin(2 * math.pi * k / n), lo + h * zf))) for k in range(n)])
    for a_, b_ in zip(vs, vs[1:]):
        for k in range(n): bm.faces.new([a_[k], a_[(k + 1) % n], b_[(k + 1) % n], b_[k]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    neu = body.copy(); neu.data = bpy.data.meshes.new('leib'); bm.to_mesh(neu.data); bm.free()
    sc.collection.objects.link(neu)
    # Rückenknochen nach Höhe: mittlere Höhe der Ecken, die überwiegend an ihm hängen
    knochen = []
    for name in ('Hips', 'Spine', 'Spine01', 'Spine02'):
        g = body.vertex_groups.get(name)
        if not g: continue
        zz = [p.z for p, v in pts if any(gg.group == g.index and gg.weight > 0.5 for gg in v.groups)]
        if zz: knochen.append((sum(zz) / len(zz), name))
    knochen.sort()
    for i, v in enumerate(neu.data.vertices):
        z = (mw @ v.co).z
        if z <= knochen[0][0]: paar = [(knochen[0][1], 1.0)]
        elif z >= knochen[-1][0]: paar = [(knochen[-1][1], 1.0)]
        else:
            for (z0, n0), (z1, n1) in zip(knochen, knochen[1:]):
                if z0 <= z <= z1:
                    t = (z - z0) / max(1e-6, z1 - z0); paar = [(n0, 1 - t), (n1, t)]; break
        for name, w in paar:
            (neu.vertex_groups.get(name) or neu.vertex_groups.new(name=name)).add([i], w, 'REPLACE')
    neu.data.materials.clear(); neu.data.materials.append(material(art))
    for p in neu.data.polygons: p.use_smooth = True
    neu.name = 'ruestung_leib_' + art
    return neu

def anlegen(body, art):
    """Legt die Rüstung art an und gibt die neuen Netze zurück."""
    neu = []
    if art == 'kette':
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM | OBERSCHENKEL | HALS, 0.012, 'kette'))
        neu.append(ueberzug(body, KOPF | HALS, 0.014, 'kette', ohne=gesicht(body)))
        neu.append(guertel(body, 0.022))
    elif art == 'gambeson':
        # gesteppter Rock mit langen Ärmeln, unten als Schoß bis zum Knie (nicht um die Schenkel gelegt)
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM, 0.02, 'gambeson'))
        neu.append(rock(body, 'gambeson', dicke=0.03, weite=1.05))
        neu.append(guertel(body, 0.05))
    elif art == 'leder':
        neu.append(ueberzug(body, RUMPF | SCHULTER, 0.022, 'leder', schwelle=0.35))
        neu.append(guertel(body, 0.03))
    elif art == 'schuppe':
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM | OBERSCHENKEL | HALS, 0.012, 'kette'))
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM, 0.024, 'schuppe', schwelle=0.35))
        neu.append(ueberzug(body, KOPF | HALS, 0.014, 'kette', ohne=gesicht(body)))
        neu.append(guertel(body, 0.034))
    elif art == 'ritter':
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM | HAND | OBERSCHENKEL | UNTERSCHENKEL | FUSS | HALS, 0.012, 'kette'))
        neu.append(ueberzug(body, KOPF | HALS, 0.014, 'kette', ohne=gesicht(body)))
        neu.append(leib(body, 'waffenrock'))
        neu.append(rock(body, 'waffenrock'))
        neu.append(guertel(body, 0.04))
    return neu
