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
#
# Trachten um 1190 (tracht_<volk>_<figur>, für tools/tracht_rendern.py): Mantel (mantel) über Schultern und Rücken,
# langer Rock (rock), Mantelrock oder Gewand mit Ärmeln (ueberzug), dazu Kopfbedeckungen aus tools/helme.py.
#   gael  Iren und Gälen in Schottland: gelbes Leinenhemd (léine, Grundfarbe umgefärbt), karierter Mantel (brat)
#   kymr  Waliser: Kittel und kurzer Mantel aus ungefärbter Wolle
#   nord  Skandinavien und Dänemark: Kittel, dunkler Wollmantel, Wollmütze
#   polen   Polen, Pommern, Preußen: knielanger gegürteter Wollrock (Bürger wadenlang mit Pelzsaum), Filzkappe mit
#           Pelzrand (kolpak); Frauen mit kurzer Schafpelzjacke (Leder außen, Wolle an Saum und Ärmeln) über dem Kleid
#   ungarn  Ungarn: knielanger Wickelkaftan mit schräger Borte über der Brust, Borte an Saum und Ärmeln, Gürtel,
#           hohe Filzmütze (sueveg); Frauen mit Filzumhang, Borte an Saum und Vorderkanten
#   maur  al-Andalus und muslimisches Sizilien: langes Gewand (jubba), Käppchen oder Turban; Frauen im weißen Umhang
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
# Meter je Einheit des Körpernetzes (Meshy-Figuren sind oft in Zentimetern mit Maßstab 0,01): die Muster der Trachten
# sind in Metern angegeben
MASS = 1.0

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
    elif art == 'brat':
        # karierter Wollmantel: breite Streifen längs und quer (Abwicklung des Mantels in Metern), wo sie sich kreuzen
        # hell, dazwischen dunkel; alles in Cyan, das Spiel färbt ihn in der Farbe des Gewands
        uv = nt.nodes.new('ShaderNodeTexCoord')
        stufe = []
        for achse, k in (('X', 2.7), ('Y', 2.2)):
            w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = achse
            w.inputs['Scale'].default_value = k; w.inputs['Distortion'].default_value = 0
            nt.links.new(uv.outputs['UV'], w.inputs['Vector'])
            gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.55
            nt.links.new(w.outputs['Fac'], gt.inputs[0]); stufe.append(gt.outputs[0])
        ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 0.55
        nt.links.new(stufe[0], ad.inputs[0]); nt.links.new(stufe[1], ad.inputs[2])
        r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        e[0].position, e[0].color = 0.0, (*srgb((0.07, 0.44, 0.48)), 1); e[1].position, e[1].color = 1.0, (*srgb((0.14, 0.67, 0.71)), 1)
        nt.links.new(ad.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.95
    elif art in ('leine', 'wollmantel', 'nordmantel', 'pelz', 'schafpelz', 'schleier', 'kaftan', 'jubba', 'schaerpe',
                 'borte', 'kozuch', 'schafwolle', 'filzmantel'):
        # Stoffe ohne Muster: leichtes Rauschen in Metern, damit der Stoff nicht wie Kunststoff wirkt
        c0, c1, sc_, rau = {
            'leine': ((0.62, 0.40, 0.09), (0.80, 0.55, 0.15), 30, 0.9),           # Safran
            'wollmantel': ((0.40, 0.36, 0.29), (0.52, 0.47, 0.38), 40, 0.95),     # ungefärbte Wolle, hell
            'nordmantel': ((0.17, 0.21, 0.27), (0.25, 0.30, 0.37), 40, 0.95),     # Wolle, mit Waid blaugrau gefärbt
            'pelz': ((0.26, 0.17, 0.09), (0.50, 0.37, 0.22), 160, 1.0),
            'schafpelz': ((0.46, 0.37, 0.25), (0.62, 0.52, 0.37), 120, 1.0),     # Schafpelz (gegerbt, Wolle innen)
            'schleier': ((0.80, 0.78, 0.71), (0.90, 0.88, 0.82), 25, 0.9),        # weißes Leinen
            'schaerpe': ((0.62, 0.52, 0.36), (0.74, 0.64, 0.46), 30, 0.9),
            'borte': ((0.36, 0.05, 0.035), (0.46, 0.08, 0.05), 60, 0.85),         # gewebte Borte, krapprot
            'kozuch': ((0.38, 0.25, 0.14), (0.47, 0.32, 0.18), 50, 0.75),         # Schafpelz, gegerbte Seite außen
            'schafwolle': ((0.70, 0.65, 0.54), (0.82, 0.77, 0.66), 140, 1.0),     # die Wolle, an Saum und Ärmeln
            'filzmantel': ((0.11, 0.095, 0.08), (0.16, 0.14, 0.12), 40, 0.95),   # dunkler Walkfilz
            'kaftan': ((0.11, 0.62, 0.67), (0.15, 0.68, 0.72), 40, 0.9),          # Wappenfarbe
            'jubba': ((0.11, 0.62, 0.67), (0.15, 0.68, 0.72), 40, 0.9),          # dazu feine helle Streifen
        }[art]
        n = tex(nt.nodes.new('ShaderNodeTexNoise'), (MASS, MASS, MASS)); n.inputs['Scale'].default_value = sc_
        n.inputs['Detail'].default_value = 8 if art == 'pelz' else 3
        farbe = ramp(n.outputs['Fac'], c0, c1)
        if art == 'jubba':
            # Gewand aus gestreiftem Stoff (wie auf den Bildern der Mauren um 1200): schmale helle Längsstreifen, nach
            # dem Winkel um die Körperachse, damit sie rundum senkrecht laufen
            sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sx.inputs[0])
            at = nt.nodes.new('ShaderNodeMath'); at.operation = 'ARCTAN2'
            nt.links.new(sx.outputs['Y'], at.inputs[0]); nt.links.new(sx.outputs['X'], at.inputs[1])
            ml = nt.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = 15
            nt.links.new(at.outputs[0], ml.inputs[0])
            sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'; nt.links.new(ml.outputs[0], sn.inputs[0])
            gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.9
            nt.links.new(sn.outputs[0], gt.inputs[0])
            mx = nt.nodes.new('ShaderNodeMixRGB'); mx.inputs['Color2'].default_value = (*srgb((0.80, 0.80, 0.74)), 1)
            gm = nt.nodes.new('ShaderNodeMath'); gm.operation = 'MULTIPLY'; gm.inputs[1].default_value = 0.7
            nt.links.new(gt.outputs[0], gm.inputs[0]); nt.links.new(gm.outputs[0], mx.inputs['Fac']); nt.links.new(farbe, mx.inputs['Color1']); farbe = mx.outputs['Color']
        nt.links.new(farbe, b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = rau
        if art in ('pelz', 'schafpelz', 'schafwolle'): bump(n.outputs['Fac'], 0.9 if art == 'pelz' else 0.5, 0.01)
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

def guertel(body, dicke, art='leder', breit=0.03):
    # Ledergürtel um die Hüfte: ein schmales Band des Rumpfes knapp über der Hüfte (Schärpe: breiter, aus Stoff)
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    lo = min(p.z for p in pts); hi = max(p.z for p in pts); h = hi - lo
    z0, z1 = lo + h * (0.55 - breit / 2), lo + h * (0.55 + breit / 2)
    return ueberzug(body, RUMPF, dicke, art, ohne=lambda p: not (z0 < p.z < z1), schwelle=0.3)

def rock(body, art, oben=0.555, unten=0.275, dicke=0.04, weite=1.08, saum=None, saum_h=0.04, beine=0.7, bexp=1.2):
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
        cx, cy, rx, ry = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
        # die Ellipse so weit, dass sie alle Punkte umschließt (zwei Beine nebeneinander füllen die Ecken des Kastens)
        k = max(math.hypot((p.x - cx) / max(rx, 1e-6), (p.y - cy) / max(ry, 1e-6)) for p in sel)
        k = min(1.25, max(1.0, k))
        return cx, cy, rx * k, ry * k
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
    # Saum (z. B. Pelz am Mantelrock): ein schmales Band unten in eigenem Stoff, etwas dicker
    if saum:
        zb, cxb, cyb, rxb, ryb = ringe[-1]; za, cxa, cya, rxa, rya = ringe[-2]
        t = saum_h / max(1e-6, za - zb)
        ringe.insert(-1, (zb + saum_h, cxb + (cxa - cxb) * t, cyb + (cya - cyb) * t, rxb + (rxa - rxb) * t + 0.012, ryb + (rya - ryb) * t + 0.012))
        ringe[-1] = (zb, cxb, cyb, rxb + 0.014, ryb + 0.014)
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
        bein = beine * t ** bexp
        seite = max(0.0, min(1.0, 0.5 + 0.9 * (p.x - cx_b) / rx_b * (1 if links_plus else -1)))
        gh.add([i], 1.0 - bein, 'REPLACE')
        if gl: gl.add([i], bein * seite, 'REPLACE')
        if gr: gr.add([i], bein * (1 - seite), 'REPLACE')
    neu.data.materials.clear(); neu.data.materials.append(material(art))
    if saum:
        neu.data.materials.append(material(saum))
        for p in list(neu.data.polygons)[-n:]: p.material_index = 1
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

def knochen_lage(body, name):
    arm = body.find_armature()
    b = arm.data.bones.get(name) if arm else None
    return (arm.matrix_world @ b.head_local) if b else None

def mantel(body, art, unten=0.42, dicke=0.035, weite=1.12, arme=0.3, n=26, saum=None):
    """Mantel über Schultern und Rücken, vorn offen (am Hals mit einer Fibel geschlossen gedacht): ein eigenes Tuch aus
    Ringen, oben eng um den Hals, über die Schultern bis außen über die Oberarme, dann gerade hinab bis zum Saum (unten,
    Anteil der Körperhöhe), nach unten etwas weiter. Vorn bleibt eine Öffnung, oben schmal, unten breit, durch die Arme
    und Beine frei arbeiten. Am Rücken nach der Höhe an den Rückenknochen gewichtet, an den Seiten ein wenig an den
    Oberarmen (der Stoff geht mit, wenn sie sich heben), unten wie der Rock ein wenig an den Beinen."""
    sc = bpy.context.scene
    mw = body.matrix_world; inv = mw.inverted(); me = body.data
    def anteil(v, ix): return sum(g.weight for g in v.groups if g.group in ix)
    pts = [(mw @ v.co, v) for v in me.vertices]
    zs = [p.z for p, _ in pts]; lo, hi = min(zs), max(zs); h = hi - lo
    ix_r, ix_h = gruppen(body, RUMPF), gruppen(body, HALS)
    ix_b = gruppen(body, RUMPF | OBERSCHENKEL | UNTERSCHENKEL)
    rumpf = [p for p, v in pts if anteil(v, ix_r) > 0.6]
    hals = [p for p, v in pts if anteil(v, ix_h) > 0.5] or rumpf
    beine = [p for p, v in pts if anteil(v, ix_b) > 0.5]
    def schnitt(z, menge, band=0.02):
        sel = [p for p in menge if abs(p.z - z) < h * band] or menge
        xs, ys = [p.x for p in sel], [p.y for p in sel]
        return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
    la, ra = knochen_lage(body, 'LeftArm'), knochen_lage(body, 'RightArm')
    nk = knochen_lage(body, 'neck')
    zs_ = (la.z + ra.z) / 2                                   # Schultergelenk
    cx0 = (la.x + ra.x) / 2; xa = abs(la.x - ra.x) / 2         # halbe Schulterbreite (Gelenk)
    zh = nk.z if nk else zs_ + 0.05
    hx, hy, hrx, hry = schnitt(zh + 0.02, hals, 0.015)
    tx, ty, trx, try_ = schnitt(zs_ - 0.12, rumpf)
    # (z, cx, cy, rx, ry, halbe Öffnung vorn in Grad)
    ringe = [(zh + 0.03, hx, hy, hrx + 0.035, hry + 0.035, 28),
             (zs_ + 0.045, cx0, (hy + ty) / 2, xa * 0.7 + dicke, try_ * 0.95 + dicke, 34),
             (zs_ + 0.0, cx0, ty, xa + 0.05 + dicke, try_ + dicke, 44),
             (zs_ - 0.1, cx0, ty, xa + 0.06 + dicke, try_ * 1.05 + dicke, 56)]
    z_end = lo + h * unten
    stufen = 6
    rx0, ry0 = ringe[-1][3], ringe[-1][4]
    for k in range(1, stufen + 1):
        z = ringe[3][0] + (z_end - ringe[3][0]) * k / stufen
        cx, cy, rx, ry = schnitt(z, rumpf if z > lo + h * 0.53 else beine)
        f = 1.0 + (weite - 1.0) * k / stufen
        rx0, ry0 = max(rx * f + dicke, rx0 * (1 + (weite - 1) / stufen)), max(ry * f + dicke * 1.5, ry0)
        ringe.append((z, cx0, cy, rx0, ry0, 62))
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); vs = []; uvs = []
    for z, cx, cy, rx, ry, off in ringe:
        phi = 180 - off                                       # halbe Weite um den Rücken (+y)
        row, urow = [], []
        for k in range(n):
            t = math.radians(90 - phi + 2 * phi * k / (n - 1))
            row.append(bm.verts.new(inv @ Vector((cx + rx * math.cos(t), cy + ry * math.sin(t), z))))
            urow.append(((t - math.pi / 2) * (rx + ry) / 2, z))
        vs.append(row); uvs.append(urow)
    for j in range(len(vs) - 1):
        for k in range(n - 1):
            f_ = bm.faces.new([vs[j][k], vs[j][k + 1], vs[j + 1][k + 1], vs[j + 1][k]])
            for lp, (jj, kk) in zip(f_.loops, ((j, k), (j, k + 1), (j + 1, k + 1), (j + 1, k))):
                lp[uvl].uv = uvs[jj][kk]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    neu = body.copy(); neu.data = bpy.data.meshes.new('mantel'); bm.to_mesh(neu.data); bm.free()
    sc.collection.objects.link(neu)
    # Gewichte: Rückenknochen nach Höhe (wie leib), Hals oben; Schultern und Oberarme an den Seiten; Beine unten
    knochen = []
    for name in ('Hips', 'Spine02', 'Spine01', 'Spine', 'neck'):
        p_ = knochen_lage(body, name)
        if p_ is not None and body.vertex_groups.get(name): knochen.append((p_.z, name))
    knochen.sort()
    z_hip = knochen[0][0]
    links_plus = la.x > ra.x
    for i, v in enumerate(neu.data.vertices):
        p = mw @ v.co
        w = {}
        if p.z <= knochen[0][0]: w[knochen[0][1]] = 1.0
        elif p.z >= knochen[-1][0]: w[knochen[-1][1]] = 1.0
        else:
            for (z0, n0), (z1, n1) in zip(knochen, knochen[1:]):
                if z0 <= p.z <= z1:
                    t = (p.z - z0) / max(1e-6, z1 - z0); w[n0] = 1 - t; w[n1] = t; break
        seite = (p.x - cx0) / max(1e-6, xa + 0.1)              # −1 … 1, + = links, wenn links bei +x liegt
        if not links_plus: seite = -seite
        lat = max(0.0, min(1.0, (abs(seite) - 0.45) / 0.5))
        sname, aname = ('LeftShoulder', 'LeftArm') if seite > 0 else ('RightShoulder', 'RightArm')
        if p.z > zs_ - 0.15 and lat > 0:
            w[sname] = w.get(sname, 0) + 0.6 * lat
        fade = max(0.0, min(1.0, 1 - (zs_ - p.z) / 0.45)) if p.z < zs_ else 1.0
        if arme and lat > 0 and fade > 0:
            w[aname] = w.get(aname, 0) + arme * lat * fade
        if p.z < z_hip:
            t = max(0.0, min(1.0, (z_hip - p.z) / max(1e-6, z_hip - z_end)))
            bein = 0.45 * t ** 1.2
            s_ = max(0.0, min(1.0, 0.5 + 0.9 * seite))
            for k_ in list(w): w[k_] *= (1 - bein)
            w['LeftUpLeg'] = bein * s_; w['RightUpLeg'] = bein * (1 - s_)
        for name, ww in w.items():
            if ww > 0: (neu.vertex_groups.get(name) or neu.vertex_groups.new(name=name)).add([i], ww, 'REPLACE')
    neu.data.materials.clear(); neu.data.materials.append(material(art))
    if saum:
        # Borte an der untersten Reihe und an beiden Vorderkanten (die Flächen liegen Reihe für Reihe, je n - 1)
        neu.data.materials.append(material(saum))
        reihen = len(neu.data.polygons) // (n - 1)
        for i, p in enumerate(neu.data.polygons):
            j, k = divmod(i, n - 1)
            if j == reihen - 1 or (k in (0, n - 2) and j >= 2): p.material_index = 1
    for p in neu.data.polygons: p.use_smooth = True
    neu.name = 'ruestung_mantel_' + art
    return neu

def gewand(body, art, unten, dicke=0.02, weite=1.14, saum=None, guert=None, rock_dicke=0.045):
    # Gewand mit langen Ärmeln: Rumpf und Arme nachgezeichnet, unten als weiter Rock bis unten, dazu ein Gürtel. Der lange
    # Rock hängt stärker an den Beinen und ist etwas weiter, sonst stoßen beim Gehen die Knie vorn durch
    teile = [ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM, dicke, art),
             rock(body, art, unten=unten, dicke=dicke + rock_dicke, weite=weite, saum=saum, saum_h=0.07, beine=0.9, bexp=0.9)]
    if guert: teile.append(guertel(body, dicke + 0.028, guert, 0.04 if guert == 'schaerpe' else 0.03))
    return teile

def flaechen_stoff(neu, art, wahl):
    # Flächen, deren Mitte (Weltlage in der Grundhaltung) wahl(p) erfüllt, bekommen den Stoff art. Eigener Stoff statt
    # Muster im Shader: bleibt beim Bewegen fest auf dem Stoff und geht unverändert ins GLB der Nahansicht
    mw = neu.matrix_world
    neu.data.materials.append(material(art)); mi = len(neu.data.materials) - 1
    for p in neu.data.polygons:
        if wahl(mw @ p.center): p.material_index = mi
    return neu

def buendchen(body, breit=0.045):
    # nahe an den Handgelenken: das Ende der Ärmel
    hs = [h for h in (knochen_lage(body, 'LeftHand'), knochen_lage(body, 'RightHand')) if h is not None]
    return lambda p: any((p - h).length < breit for h in hs)

def borte_schraeg(body, breit=0.042):
    # Wickelkaftan: der rechte Vorderteil liegt über dem linken; seine Kante läuft vorn vom Halsansatz schräg hinab bis
    # unter die rechte Achsel
    mw = body.matrix_world
    la, ra, nk = knochen_lage(body, 'LeftArm'), knochen_lage(body, 'RightArm'), knochen_lage(body, 'neck')
    cx = (la.x + ra.x) / 2; zs_ = (la.z + ra.z) / 2
    z0 = (nk.z if nk else zs_ + 0.06) - 0.015; z1 = zs_ - 0.2
    x1 = ra.x + (cx - ra.x) * 0.2
    ix = gruppen(body, RUMPF)
    rumpf = [mw @ v.co for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in ix) > 0.6]
    cy = sum(p.y for p in rumpf) / max(1, len(rumpf))
    hb = breit * math.hypot(x1 - cx, z0 - z1) / (z0 - z1)        # waagerechte halbe Breite des schrägen Bands
    def wahl(p):
        if p.y > cy or not (z1 - 0.01 <= p.z <= z0 + 0.01): return False
        if abs(p.x - cx) > abs(x1 - cx) + hb: return False
        t = (z0 - p.z) / (z0 - z1)
        return abs(p.x - (cx + (x1 - cx) * t)) < hb
    return wahl

def tracht(body, volk, figur):
    mann = figur != 'frau'
    if volk == 'gael':
        # léine (der Kittel, gelb umgefärbt), darüber der karierte Mantel (brat)
        return [mantel(body, 'brat', unten={'bauer': 0.36, 'frau': 0.32, 'buerger': 0.26}[figur])]
    if volk == 'kymr':
        return [mantel(body, 'wollmantel', unten=0.46 if mann else 0.40, weite=1.08)]
    if volk == 'nord':
        return [mantel(body, 'nordmantel', unten={'bauer': 0.40, 'frau': 0.34, 'buerger': 0.26}[figur])]
    if volk == 'polen':
        if figur == 'frau':
            # kurze Schafpelzjacke bis über die Hüfte: Rumpf und Ärmel nachgezeichnet, unten abgeschnitten, Saum und
            # Ärmelenden in der Wolle der Innenseite
            pts = [body.matrix_world @ v.co for v in body.data.vertices]
            lo = min(p.z for p in pts); h = max(p.z for p in pts) - lo
            z_s = lo + h * 0.47
            j = ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM, 0.028, 'kozuch', ohne=lambda p: p.z < z_s, weiten=1)
            wb = buendchen(body, 0.06)
            return [flaechen_stoff(j, 'schafwolle', lambda p: p.z < z_s + 0.05 or wb(p))]
        # knielanger Wollrock mit Gürtel, die Unterschenkel bleiben frei; der Bürger wadenlang mit Pelzsaum
        if figur == 'bauer': return gewand(body, 'kaftan', unten=0.29, weite=1.03, guert='leder', rock_dicke=0.022)
        return gewand(body, 'kaftan', unten=0.2, weite=1.06, saum='pelz', guert='leder', rock_dicke=0.035)
    if volk == 'ungarn':
        if figur == 'frau':
            return [mantel(body, 'filzmantel', unten=0.42, weite=1.06, saum='borte')]
        teile = gewand(body, 'kaftan', unten=0.28 if figur == 'bauer' else 0.2, weite=1.03, saum='borte', guert='leder',
                       rock_dicke=0.022 if figur == 'bauer' else 0.035)
        sb, bb = borte_schraeg(body), buendchen(body)
        flaechen_stoff(teile[0], 'borte', lambda p: sb(p) or bb(p))
        return teile
    if volk == 'maur':
        if figur == 'frau':
            return [mantel(body, 'schleier', unten=0.10, weite=1.16, arme=0.4),
                    ueberzug(body, KOPF | HALS, 0.016, 'schleier', ohne=gesicht(body))]
        return gewand(body, 'jubba', unten=0.14 if figur == 'bauer' else 0.07, weite=1.18, guert='schaerpe')
    raise ValueError('Tracht unbekannt: ' + volk)

def anlegen(body, art):
    """Legt die Rüstung art an und gibt die neuen Netze zurück."""
    global MASS
    MASS = sum(body.matrix_world.to_scale()) / 3
    neu = []
    if art.startswith('tracht_'):
        _, volk, figur = art.split('_')
        neu += tracht(body, volk, figur)
    elif art == 'kette':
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
