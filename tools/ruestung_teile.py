# Rüstungen um 1190 als Überzug auf einer Figur mit Meshy-Skelett (für tools/sprites.py --ruestung).
# Statt eigener Meshy-Modelle (die gern Fantasy-Teile wie Kammhelme und Schulterplatten erfinden) wird die Körperfläche
# der Figur kopiert, ein Stück nach außen geschoben und mit Kettengeflecht, Steppstoff, Leder oder Schuppen bemalt. Die
# Kopie hängt mit denselben Gewichten am Skelett, bewegt sich also mit jeder Bewegung mit.
#   kette     Kettenhemd (Haubert) bis zu den Knien mit langen Ärmeln und Kettenhaube mit offenem Gesicht
#   gambeson  gesteppter Waffenrock bis zu den Knien, lange Ärmel (in der Wappenfarbe)
#   leder     Lederkoller ohne Ärmel über dem Rock
#   schuppe   Schuppenhemd aus Eisen bis zur Hüfte mit halben Ärmeln, darunter Kettenhaube
#   ritter    Kettenhemd mit Fäustlingen, Kettenbeinlinge, Kettenhaube und ärmelloser Waffenrock (Wappenfarbe)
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

def anlegen(body, art):
    """Legt die Rüstung art an und gibt die neuen Netze zurück."""
    neu = []
    if art == 'kette':
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM | OBERSCHENKEL | HALS, 0.012, 'kette'))
        neu.append(ueberzug(body, KOPF | HALS, 0.014, 'kette', ohne=gesicht(body)))
        neu.append(guertel(body, 0.022))
    elif art == 'gambeson':
        neu.append(ueberzug(body, RUMPF | SCHULTER | OBERARM | UNTERARM | OBERSCHENKEL, 0.02, 'gambeson'))
        neu.append(guertel(body, 0.03))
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
        neu.append(ueberzug(body, RUMPF | OBERSCHENKEL, 0.03, 'waffenrock', schwelle=0.35))
        neu.append(guertel(body, 0.04))
    return neu
