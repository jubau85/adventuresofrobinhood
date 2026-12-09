# Haus-Baukasten: Häuser des 12. Jahrhunderts aus Bauteilen (Wände, Dach, Tür, Läden, Balken, Sockel) mit erzeugten
# Materialien je Bauweise, gerendert mit derselben Kamera und Sonne wie die Figuren (tools/sprites.py), dazu der
# Schatten auf dem Boden (Schattenfänger), damit das Haus im Gelände steht statt aufgesetzt zu wirken.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/haus_baukasten.py -- <ausgabe-ordner> <gegend|alle> [--samples 24] [--winter 1]
#     [--nur kate,langhaus] [--leben 0] [--weiter 1]
# Ausgabe je Haus: <gegend>_<haus>.png (und <gegend>_<haus>_winter.png mit Schnee auf dem Dach), haeuser.json mit
# Fußpunkt (Mitte der Grundfläche), Rauchpunkt, Grundfläche und Höhe. tools/haus_packen.py schneidet zu und schreibt
# die Tabellen fürs Spiel. Die Länge L liegt längs der x-Achse des Spiels, die Tür auf der Seite zur Kamera links vorn.
# Maßstab wie im Spiel: ein Feld ist 3,3 m, 1,8 m Mensch = 64 Bildpunkte bei 3 Bildpunkten je Weltpixel.
# Die Gegenden (Bauregeln) stehen unten in GEGENDEN; die Liste der Bauweisen steht in DESIGN.md.

import bpy, bmesh, sys, os, json, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT, WHICH = argv[0], argv[1]
opt = {}
k = 2
while k < len(argv):
    opt[argv[k].lstrip('-')] = argv[k + 1]; k += 2
CELL = int(opt.get('zelle', 768))
PX_M = float(opt.get('pxm', 41.0))           # Bildpunkte je Meter (waagerecht im Bild der Kamera)
DIRS = [int(x) for x in opt.get('richtungen', '0').split(',')]
WINTER = opt.get('winter', '1') != '0'
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
SAMPLES = int(opt.get('samples', 24))
# Leben am Bau (tools/leben.py): Patina, Fugenschmutz, vergrautes Holz, Unkraut, Efeu; --leben 0 schaltet es ab
LEBEN = opt.get('leben', '1') != '0'
WEITER = opt.get('weiter', '0') != '0'          # --weiter 1: schon gerenderte Häuser (Bild und Eintrag in haeuser.json) überspringen
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- Materialien
def node_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    uv = nt.nodes.new('ShaderNodeTexCoord')
    return m, nt, bsdf, uv

# Farben stehen hier als sRGB (wie im Malprogramm); Blender rechnet linear
# Jedes Haus bekommt eine leichte eigene Tönung (scene_for setzt TINT nach Gegend und Haus), damit gleiche Häuser in
# einem Ort nicht wie gestempelt aussehen
TINT = [1.0, 1.0, 1.0]
def L(c): return tuple(max(0.0, x * k) ** 2.2 for x, k in zip(c, TINT))

def ramp(nt, fac, stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); cr = r.color_ramp
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*L(stops[0][1]), 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*L(stops[-1][1]), 1)
    for p, c in stops[1:-1]:
        e = cr.elements.new(p); e.color = (*L(c), 1)
    nt.links.new(fac, r.inputs[0])
    return r.outputs[0]

def scaled_uv(nt, uv, sx, sy):
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, sy, 1)
    nt.links.new(uv.outputs['UV'], mp.inputs['Vector']); return mp.outputs[0]

def bump(nt, bsdf, h, strength=0.4, dist=0.02):
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(h, b.inputs['Height']); nt.links.new(b.outputs[0], bsdf.inputs['Normal'])

def grime(nt, uv, col, dark=(0.34, 0.28, 0.20), height=0.9):
    # Schmutz und Feuchte von unten (v = Höhe in Metern an der Wand)
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs['UV'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0; mr.inputs['From Max'].default_value = height
    mr.inputs['To Min'].default_value = 0.75; mr.inputs['To Max'].default_value = 0
    nt.links.new(sep.outputs['Y'], mr.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    nt.links.new(mr.outputs[0], mix.inputs['Factor']); nt.links.new(col, mix.inputs[6]); mix.inputs[7].default_value = (*L(dark), 1)
    return mix.outputs[2]

STEINWAND = {'bruchstein', 'kalkstein', 'granit', 'quader', 'backstein', 'tuff', 'sandstein_rot', 'backstein_rosa', 'kalk', 'putz'}
ECKWAND = {'bruchstein', 'kalkstein', 'granit', 'putz', 'kalk'}
MATS = {}
def mat(kind):
    if kind in MATS: return MATS[kind]
    m, nt, bsdf, uv = node_mat(kind)
    bsdf.inputs['Roughness'].default_value = 0.9
    if kind in ('stroh', 'reet', 'heide', 'schilf'):
        # Halme laufen den Hang hinab (v), quer dazu fein gestreift
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 8
        nt.links.new(scaled_uv(nt, uv, 9, 0.7), n.inputs['Vector'])
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.35; n2.inputs['Detail'].default_value = 4; nt.links.new(uv.outputs['UV'], n2.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = 0.8
        nt.links.new(n.outputs['Fac'], mx.inputs[0]); nt.links.new(n2.outputs['Fac'], mx.inputs[2])
        stops = {'stroh': [(0.45, (0.28, 0.21, 0.11)), (0.75, (0.52, 0.41, 0.22)), (1.05, (0.68, 0.57, 0.33))],
                 'reet': [(0.45, (0.27, 0.25, 0.18)), (0.75, (0.45, 0.41, 0.30)), (1.05, (0.58, 0.53, 0.40))],
                 'heide': [(0.45, (0.20, 0.16, 0.12)), (0.75, (0.34, 0.27, 0.20)), (1.05, (0.44, 0.36, 0.28))],
                 'schilf': [(0.45, (0.33, 0.30, 0.19)), (0.75, (0.55, 0.50, 0.33)), (1.05, (0.66, 0.61, 0.43))]}[kind]
        straw = ramp(nt, mx.outputs[0], stops)
        # Moos und Wetterflecken (grünlich-grau), großflächig
        m3 = nt.nodes.new('ShaderNodeTexNoise'); m3.inputs['Scale'].default_value = 0.5; m3.inputs['Detail'].default_value = 3; nt.links.new(uv.outputs['UV'], m3.inputs['Vector'])
        moss = ramp(nt, m3.outputs['Fac'], [(0.55, (0, 0, 0)), (0.7, (1, 1, 1))])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(moss, mix.inputs['Factor'])
        nt.links.new(straw, mix.inputs[6]); mix.inputs[7].default_value = (*L((0.30, 0.32, 0.20)), 1)
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color']); bump(nt, bsdf, n.outputs['Fac'], 1.0, 0.06)
    elif kind == 'stampflehm':
        # Stampflehm: waagerechte Lagen aus Erde, ocker bis rötlich
        w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'Y'; w.inputs['Scale'].default_value = 1.4
        w.inputs['Distortion'].default_value = 0.8; w.inputs['Detail'].default_value = 2; nt.links.new(uv.outputs['UV'], w.inputs['Vector'])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 8; nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs['Factor'].default_value = 0.72
        nt.links.new(w.outputs['Fac'], mx.inputs[2]); nt.links.new(n.outputs['Fac'], mx.inputs[3])
        c = ramp(nt, mx.outputs[0], [(0.3, (0.60, 0.46, 0.31)), (0.7, (0.69, 0.54, 0.37))])
        nt.links.new(grime(nt, uv, c), bsdf.inputs['Base Color']); bump(nt, bsdf, mx.outputs[0], 0.4, 0.03)
    elif kind == 'flechtwerk':
        # Flechtwerk mit Lehm verschmiert: Ruten quer, Lehm darüber in Flecken
        w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'Y'; w.inputs['Scale'].default_value = 9
        w.inputs['Distortion'].default_value = 1.5; nt.links.new(uv.outputs['UV'], w.inputs['Vector'])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.5; n.inputs['Detail'].default_value = 6; nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        twig = ramp(nt, w.outputs['Fac'], [(0.2, (0.30, 0.22, 0.14)), (0.8, (0.46, 0.35, 0.22))])
        mud = ramp(nt, n.outputs['Fac'], [(0.45, (0, 0, 0)), (0.6, (1, 1, 1))])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(mud, mix.inputs['Factor'])
        nt.links.new(twig, mix.inputs[6]); mix.inputs[7].default_value = (*L((0.58, 0.48, 0.34)), 1)
        nt.links.new(grime(nt, uv, mix.outputs[2]), bsdf.inputs['Base Color']); bump(nt, bsdf, w.outputs['Fac'], 0.6, 0.03)
    elif kind == 'grassode':
        # Grassoden: grün mit braunen Stellen, struppig
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 10; nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.6; n2.inputs['Detail'].default_value = 3; nt.links.new(uv.outputs['UV'], n2.inputs['Vector'])
        g = ramp(nt, n.outputs['Fac'], [(0.35, (0.22, 0.30, 0.12)), (0.65, (0.36, 0.46, 0.20))])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        nt.links.new(ramp(nt, n2.outputs['Fac'], [(0.55, (0, 0, 0)), (0.7, (1, 1, 1))]), mix.inputs['Factor'])
        nt.links.new(g, mix.inputs[6]); mix.inputs[7].default_value = (*L((0.38, 0.32, 0.20)), 1)
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color']); bump(nt, bsdf, n.outputs['Fac'], 1.0, 0.06)
    elif kind in ('lehm', 'putz', 'kalk'):
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 10
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        base = {'lehm': [(0.3, (0.56, 0.47, 0.34)), (0.7, (0.68, 0.59, 0.45))], 'putz': [(0.3, (0.70, 0.65, 0.55)), (0.7, (0.80, 0.75, 0.64))],
                'kalk': [(0.3, (0.80, 0.78, 0.72)), (0.7, (0.88, 0.86, 0.80))]}[kind]
        c = ramp(nt, n.outputs['Fac'], base)
        nt.links.new(grime(nt, uv, c), bsdf.inputs['Base Color']); bump(nt, bsdf, n.outputs['Fac'], 0.25, 0.03)
    elif kind in ('bruchstein', 'kalkstein', 'granit'):
        v = nt.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 1
        nt.links.new(scaled_uv(nt, uv, 3.2, 4.2), v.inputs['Vector'])
        vc = nt.nodes.new('ShaderNodeTexVoronoi'); vc.inputs['Scale'].default_value = 1; nt.links.new(scaled_uv(nt, uv, 3.2, 4.2), vc.inputs['Vector'])
        tone = {'bruchstein': [(0.0, (0.36, 0.33, 0.28)), (0.5, (0.52, 0.48, 0.41)), (1.0, (0.62, 0.57, 0.48))],
                'kalkstein': [(0.0, (0.54, 0.49, 0.40)), (0.5, (0.64, 0.59, 0.49)), (1.0, (0.72, 0.68, 0.58))],
                'granit': [(0.0, (0.40, 0.40, 0.40)), (0.5, (0.55, 0.54, 0.52)), (1.0, (0.66, 0.64, 0.60))]}[kind]
        stone = ramp(nt, vc.outputs['Color'], tone)
        mortar = nt.nodes.new('ShaderNodeMath'); mortar.operation = 'LESS_THAN'; mortar.inputs[1].default_value = 0.06
        nt.links.new(v.outputs['Distance'], mortar.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(mortar.outputs[0], mix.inputs['Factor'])
        nt.links.new(stone, mix.inputs[6]); mix.inputs[7].default_value = (*L((0.42, 0.39, 0.33)), 1)
        nt.links.new(grime(nt, uv, mix.outputs[2]), bsdf.inputs['Base Color']); bump(nt, bsdf, v.outputs['Distance'], 0.8, 0.04)
    elif kind in ('quader', 'backstein', 'tuff', 'sandstein_rot', 'backstein_rosa', 'lehmziegel'):
        b = nt.nodes.new('ShaderNodeTexBrick'); nt.links.new(uv.outputs['UV'], b.inputs['Vector'])
        # Breite, Höhe der Steine, zwei Farben, Fuge
        w, h, c1, c2, mo = {
            'quader': (0.7, 0.35, (0.70, 0.65, 0.54), (0.62, 0.58, 0.48), (0.55, 0.51, 0.43)),
            'tuff': (0.6, 0.3, (0.86, 0.82, 0.70), (0.80, 0.76, 0.64), (0.70, 0.66, 0.56)),
            'sandstein_rot': (0.65, 0.32, (0.62, 0.36, 0.28), (0.54, 0.30, 0.24), (0.50, 0.40, 0.34)),
            'backstein': (0.3, 0.09, (0.58, 0.30, 0.20), (0.48, 0.24, 0.16), (0.66, 0.62, 0.54)),
            'backstein_rosa': (0.3, 0.08, (0.80, 0.52, 0.42), (0.72, 0.45, 0.36), (0.78, 0.72, 0.62)),
            'lehmziegel': (0.42, 0.14, (0.70, 0.56, 0.40), (0.64, 0.50, 0.35), (0.60, 0.50, 0.38)),
        }[kind]
        b.inputs['Scale'].default_value = 1; b.inputs['Brick Width'].default_value = w; b.inputs['Row Height'].default_value = h
        b.inputs['Mortar Size'].default_value = 0.012; b.inputs['Color1'].default_value = (*L(c1), 1); b.inputs['Color2'].default_value = (*L(c2), 1)
        b.inputs['Mortar'].default_value = (*L(mo), 1)
        nt.links.new(grime(nt, uv, b.outputs['Color']), bsdf.inputs['Base Color']); bump(nt, bsdf, b.outputs['Fac'], 0.5, 0.02)
    elif kind in ('schindel', 'schiefer', 'steinplatten', 'flachziegel'):
        b = nt.nodes.new('ShaderNodeTexBrick'); nt.links.new(uv.outputs['UV'], b.inputs['Vector'])
        w, h, c1, c2, mo = {'schindel': (0.16, 0.12, (0.36, 0.30, 0.23), (0.28, 0.23, 0.17), (0.12, 0.10, 0.08)),
                            'schiefer': (0.22, 0.13, (0.24, 0.26, 0.30), (0.18, 0.20, 0.24), (0.10, 0.10, 0.12)),
                            'steinplatten': (0.45, 0.28, (0.50, 0.49, 0.44), (0.40, 0.40, 0.36), (0.18, 0.17, 0.15)),
                            'flachziegel': (0.18, 0.11, (0.56, 0.30, 0.20), (0.48, 0.25, 0.17), (0.20, 0.12, 0.08))}[kind]
        b.inputs['Brick Width'].default_value = w; b.inputs['Row Height'].default_value = h; b.inputs['Mortar Size'].default_value = 0.008
        b.inputs['Color1'].default_value = (*L(c1), 1); b.inputs['Color2'].default_value = (*L(c2), 1); b.inputs['Mortar'].default_value = (*L(mo), 1)
        b.inputs['Bias'].default_value = 0.2
        nt.links.new(b.outputs['Color'], bsdf.inputs['Base Color']); bump(nt, bsdf, b.outputs['Fac'], 0.7, 0.02)
    elif kind == 'rundziegel':
        # Mönch und Nonne: Rinnen quer zur Traufe (u), Stoßkanten den Hang hinab (v)
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs['UV'], sep.inputs[0])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 6.2832 / 0.26; nt.links.new(sep.outputs['X'], mu.inputs[0])
        si = nt.nodes.new('ShaderNodeMath'); si.operation = 'SINE'; nt.links.new(mu.outputs[0], si.inputs[0])
        wv = nt.nodes.new('ShaderNodeMapRange'); wv.inputs['From Min'].default_value = -1; wv.inputs['From Max'].default_value = 1; nt.links.new(si.outputs[0], wv.inputs['Value'])
        st = nt.nodes.new('ShaderNodeTexBrick'); st.inputs['Brick Width'].default_value = 0.26; st.inputs['Row Height'].default_value = 0.42; st.inputs['Mortar Size'].default_value = 0.01
        nt.links.new(uv.outputs['UV'], st.inputs['Vector'])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        c = ramp(nt, n.outputs['Fac'], [(0.3, (0.58, 0.32, 0.20)), (0.7, (0.72, 0.44, 0.28))])
        shade = ramp(nt, wv.outputs[0], [(0.0, (0.55, 0.55, 0.55)), (0.6, (1, 1, 1)), (1.0, (1, 1, 1))])
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        nt.links.new(c, mul.inputs[6]); nt.links.new(shade, mul.inputs[7])
        nt.links.new(mul.outputs[2], bsdf.inputs['Base Color'])
        add = nt.nodes.new('ShaderNodeMath'); add.operation = 'ADD'; nt.links.new(wv.outputs[0], add.inputs[0]); nt.links.new(st.outputs['Fac'], add.inputs[1])
        bump(nt, bsdf, add.outputs[0], 1.0, 0.05)
    elif kind == 'block':
        # Blockbau: liegende Rundhölzer (je 0,26 m), Fugen dunkel, Maserung längs
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs['UV'], sep.inputs[0])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 3.1416 / 0.26; nt.links.new(sep.outputs['Y'], mu.inputs[0])
        si = nt.nodes.new('ShaderNodeMath'); si.operation = 'SINE'; nt.links.new(mu.outputs[0], si.inputs[0])
        ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(si.outputs[0], ab.inputs[0])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6; nt.links.new(scaled_uv(nt, uv, 1.5, 30), n.inputs['Vector'])
        wood = ramp(nt, n.outputs['Fac'], [(0.3, (0.32, 0.23, 0.15)), (0.7, (0.50, 0.38, 0.25))])
        sh = ramp(nt, ab.outputs[0], [(0.0, (0.25, 0.25, 0.25)), (0.35, (0.85, 0.85, 0.85)), (1.0, (1, 1, 1))])
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        nt.links.new(wood, mul.inputs[6]); nt.links.new(sh, mul.inputs[7])
        nt.links.new(grime(nt, uv, mul.outputs[2]), bsdf.inputs['Base Color']); bump(nt, bsdf, ab.outputs[0], 1.0, 0.05)
    elif kind in ('holz', 'balken', 'tuer'):
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6
        nt.links.new(scaled_uv(nt, uv, 2, 40), n.inputs['Vector'])
        tone = {'holz': [(0.3, (0.26, 0.19, 0.12)), (0.7, (0.42, 0.32, 0.21))], 'balken': [(0.3, (0.14, 0.10, 0.07)), (0.7, (0.24, 0.18, 0.12))],
                'tuer': [(0.3, (0.20, 0.14, 0.09)), (0.7, (0.32, 0.23, 0.15))]}[kind]
        nt.links.new(ramp(nt, n.outputs['Fac'], tone), bsdf.inputs['Base Color']); bump(nt, bsdf, n.outputs['Fac'], 0.5, 0.02)
    elif kind == 'dunkel':
        bsdf.inputs['Base Color'].default_value = (0.04, 0.03, 0.02, 1)
    elif kind == 'eisen':
        bsdf.inputs['Base Color'].default_value = (0.05, 0.05, 0.05, 1); bsdf.inputs['Metallic'].default_value = 0.6
        bsdf.inputs['Roughness'].default_value = 0.6
    elif kind in ('erde', 'kohl', 'lauch', 'kraut', 'bl_rot', 'bl_gelb', 'bl_weiss', 'bl_rosa', 'ton', 'leinen', 'leinen2', 'zwiebel', 'korb', 'torf', 'traube', 'stockfisch', 'heu',
                  'apfel', 'orange', 'brot', 'fisch', 'tuch_rot', 'tuch_blau', 'tuch_gelb', 'tuch_gruen', 'kaese', 'salz', 'leder'):
        # Garten und Hausrat: Erde, Gemüse, Blüten (Ringelblume, Rose, Malve, Kamille), Ton, Leinen, Zwiebeln, Weidenkorb
        farbe, rau = {'erde': ((0.28, 0.20, 0.13), 1.0), 'kohl': ((0.34, 0.50, 0.30), 0.7), 'lauch': ((0.45, 0.60, 0.32), 0.7),
                      'kraut': ((0.30, 0.42, 0.22), 0.8), 'bl_rot': ((0.72, 0.16, 0.14), 0.7), 'bl_gelb': ((0.92, 0.62, 0.12), 0.7),
                      'bl_weiss': ((0.90, 0.88, 0.80), 0.7), 'bl_rosa': ((0.85, 0.48, 0.62), 0.7), 'ton': ((0.58, 0.36, 0.22), 0.8),
                      'leinen': ((0.86, 0.83, 0.74), 0.9), 'leinen2': ((0.55, 0.42, 0.30), 0.9), 'zwiebel': ((0.62, 0.42, 0.20), 0.7),
                      'korb': ((0.55, 0.42, 0.25), 0.9), 'torf': ((0.22, 0.15, 0.10), 1.0), 'traube': ((0.30, 0.14, 0.28), 0.5),
                      'stockfisch': ((0.66, 0.60, 0.48), 0.8), 'heu': ((0.62, 0.55, 0.30), 1.0),
                      # Waren der Läden: Äpfel, Bitterorangen (Sizilien, al-Andalus), Brot, Hering, gefärbte Tuche, Käse, Salz, Leder
                      'apfel': ((0.66, 0.22, 0.12), 0.6), 'orange': ((0.88, 0.50, 0.10), 0.6), 'brot': ((0.64, 0.42, 0.20), 0.9),
                      'fisch': ((0.60, 0.63, 0.62), 0.4), 'tuch_rot': ((0.60, 0.15, 0.12), 0.9), 'tuch_blau': ((0.20, 0.28, 0.50), 0.9),
                      'tuch_gelb': ((0.80, 0.62, 0.20), 0.9), 'tuch_gruen': ((0.24, 0.42, 0.22), 0.9), 'kaese': ((0.86, 0.72, 0.38), 0.7),
                      'salz': ((0.92, 0.90, 0.86), 0.8), 'leder': ((0.42, 0.26, 0.14), 0.7)}[kind]
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 8; n.inputs['Detail'].default_value = 4
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        d = tuple(c * 0.72 for c in farbe)
        nt.links.new(ramp(nt, n.outputs['Fac'], [(0.3, d), (0.7, farbe)]), bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = rau
    elif kind == 'scheit':
        # Holzscheite: helle Schnittflächen, dunkle Rinde in Flecken
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; n.inputs['Detail'].default_value = 4
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        nt.links.new(ramp(nt, n.outputs['Fac'], [(0.35, (0.30, 0.22, 0.14)), (0.5, (0.55, 0.43, 0.28)), (0.65, (0.68, 0.56, 0.38))]), bsdf.inputs['Base Color'])
        bump(nt, bsdf, n.outputs['Fac'], 0.6, 0.02)
    elif kind == 'schnee':
        # Schnee auf dem Dach: weiß mit bläulichen Schatten in den Mulden, weich gewellt
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 6
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        nt.links.new(ramp(nt, n.outputs['Fac'], [(0.35, (0.80, 0.84, 0.90)), (0.65, (0.95, 0.96, 0.98))]), bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = 0.75; bump(nt, bsdf, n.outputs['Fac'], 0.35, 0.05)
    MATS[kind] = m
    return m

# ---------------------------------------------------------------- Geometrie
class Mesh:
    def __init__(self, name):
        self.bm = bmesh.new(); self.uv = self.bm.loops.layers.uv.new('UV'); self.mats = []; self.name = name
    def quad(self, pts, uvs, m):
        if m not in self.mats: self.mats.append(m)
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs); f.material_index = self.mats.index(m)
        for l, t in zip(f.loops, uvs): l[self.uv].uv = t
        return f
    def done(self, solid=0.0):
        me = bpy.data.meshes.new(self.name); self.bm.normal_update(); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(mat(m))
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob)
        if solid:
            s = ob.modifiers.new('dicke', 'SOLIDIFY'); s.thickness = solid; s.offset = -1
            bv = ob.modifiers.new('rund', 'BEVEL'); bv.width = min(0.08, solid * 0.4); bv.segments = 2
        return ob

def wall(M, a, b, z0, z1, m, top=None):
    # Wand von a nach b (Grundriss), außen nach links von a->b gesehen; top: Giebelspitze (Mitte, Höhe)
    ax, ay = a; bx, by = b; L = math.hypot(bx - ax, by - ay)
    if top is None:
        M.quad([(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], [(0, z0), (L, z0), (L, z1), (0, z1)], m)
    else:
        mx, my, zt = top
        M.quad([(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], [(0, z0), (L, z0), (L, z1), (0, z1)], m)
        f = M.bm.faces.new([M.bm.verts.new((ax, ay, z1)), M.bm.verts.new((bx, by, z1)), M.bm.verts.new((mx, my, zt))])
        f.material_index = M.mats.index(m)
        for l, t in zip(f.loops, [(0, z1), (L, z1), (L / 2, zt)]): l[M.uv].uv = t

def box(M, cx, cy, z0, sx, sy, sz, m):
    x0, x1, y0, y1, z1 = cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, z0 + sz
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))): wall(M, a, b, z0, z1, m)
    M.quad([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], [(0, 0), (sx, 0), (sx, sy), (0, sy)], m)

def strebe(M, a, b, z0, z1, off, w=0.13, m='balken'):
    # Schräger Balken vor der Wand von Punkt a (unten) nach b (oben), off = Versatz nach außen
    ax, ay = a[0] - off[0] * 2, a[1] - off[1] * 2; bx, by = b[0] - off[0] * 2, b[1] - off[1] * 2
    dx, dy = bx - ax, by - ay; Lh = math.hypot(dx, dy) or 1; ux, uy = dx / Lh, dy / Lh
    # Breite waagerecht gemessen, damit der Balken unten und oben bündig an den Riegeln sitzt
    hw = w / 2
    pts = [(ax - ux * hw, ay - uy * hw, z0), (ax + ux * hw, ay + uy * hw, z0), (bx + ux * hw, by + uy * hw, z1), (bx - ux * hw, by - uy * hw, z1)]
    M.quad(pts, [(0, 0), (w, 0), (w, Lh), (0, Lh)], m)

def house(spec):
    """spec: L (Länge, x), D (Tiefe, y), H (Traufhöhe), wall, roof (Material), form (sattel, walm, kruppelwalm, pult,
    flach), pitch (Grad), over (Überstand), thick (Dachdicke), sockel (Material oder None), fachwerk, tuer (Seite),
    fenster, rauch (Rauchloch), turm (Wohnturm)"""
    L, D, H = spec['L'], spec['D'], spec['H']
    x0, x1, y0, y1 = -L / 2, L / 2, -D / 2, D / 2
    pitch = math.radians(spec.get('pitch', 45)); t = math.tan(pitch); over = spec.get('over', 0.4)
    form = spec.get('form', 'sattel'); wm = spec['wall']; rm = spec['roof']
    W = Mesh('wand')
    ridge = H + (D / 2) * t
    gable = form in ('sattel', 'kruppelwalm')
    for a, b, g in (((x0, y0), (x1, y0), False), ((x1, y0), (x1, y1), gable), ((x1, y1), (x0, y1), False), ((x0, y1), (x0, y0), gable)):
        if g and form == 'kruppelwalm':
            # Giebelwand als Fünfeck bis unter den kleinen Walm
            zg = H + (D / 2) * t * 0.7; yo = (ridge - zg) / t
            wall(W, a, b, 0, H, wm)
            ax_, ay_ = a; bx_, by_ = b; sx = 1 if ay_ < by_ else -1
            pts = [(ax_, ay_, H), (bx_, by_, H), (bx_, sx * yo, zg), (ax_, -sx * yo, zg)]
            f = W.bm.faces.new([W.bm.verts.new(p) for p in pts]); f.material_index = W.mats.index(wm)
            for l, (px, py, pz) in zip(f.loops, pts): l[W.uv].uv = (abs(py - ay_), pz)
            continue
        zt = ridge if form == 'sattel' else H + (D / 2) * t * 0.7
        wall(W, a, b, 0, H, wm, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zt) if g else None)
    W.done()
    # Sockel aus Bruchstein
    if spec.get('sockel'):
        S = Mesh('sockel'); box(S, 0, 0, -0.1, L + 0.12, D + 0.12, 0.45, spec['sockel']); S.done()
    # Läden (Verkaufsöffnungen) und Tür können auf der Vorderseite (v) oder am rechten Giebel (r) liegen
    laeden = spec.get('laden') or []
    if isinstance(laeden, dict): laeden = [laeden]
    ts = spec.get('tuer_seite', 'v')
    # Fachwerk: Ständer, Riegel, Streben vor der Wand
    if spec.get('fachwerk'):
        F = Mesh('fachwerk'); e = 0.03
        ohne = {l.get('seite', 'v') for l in laeden}
        for (a, b) in (((x0, y0 - e), (x1, y0 - e)), ((x1 + e, y0), (x1 + e, y1)), ((x1, y1 + e), (x0, y1 + e)), ((x0 - e, y1), (x0 - e, y0))):
            Lw = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(2, round(Lw / 1.6))
            dx, dy = (b[0] - a[0]) / Lw, (b[1] - a[1]) / Lw
            for i in range(n + 1):
                px, py = a[0] + dx * Lw * i / n, a[1] + dy * Lw * i / n
                box(F, px, py, 0, 0.2 if abs(dx) > 0.5 else 0.08, 0.08 if abs(dx) > 0.5 else 0.2, H - 0.25, 'balken')
            # Streben im ersten und letzten Feld: von der Schwelle schräg hinauf zum Ständer an der Ecke (nur vorn und rechts,
            # nicht auf einer Seite mit Laden: dort steht die Verkaufsöffnung im Feld)
            vorn_, rechts_ = abs(a[1] - y0 + e) < 1e-6, abs(a[0] - x1 - e) < 1e-6
            if (vorn_ and 'v' not in ohne) or (rechts_ and 'r' not in ohne):
                pw = Lw / n; zt_ = min(H * 0.55, H - 0.4)
                for i0, i1 in ((0, 1), (n, n - 1)):
                    p0 = (a[0] + dx * Lw * i0 / n, a[1] + dy * Lw * i0 / n); p1 = (a[0] + dx * Lw * i1 / n, a[1] + dy * Lw * i1 / n)
                    strebe(F, p1, p0, 0.12, zt_ - 0.02, (-dy * 0.03, dx * 0.03))
            # Rähm knapp unter der Traufe, damit nichts durchs Dach sticht
            for z in (0.05, H * 0.55, H - 0.4):
                box(F, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, abs(b[0] - a[0]) + 0.1 if abs(dx) > 0.5 else 0.08, 0.08 if abs(dx) > 0.5 else abs(b[1] - a[1]) + 0.1, 0.14, 'balken')
        F.done()
    # Tür und Fenster auf der Vorderseite (y0, zur Kamera) und der rechten Seite (x1): Rahmen, Läden, Sims, Schwelle.
    # Vor der Wand; mit Sockel noch vor dessen Vorderfläche (die liegt 6 cm vor der Wand), sonst kämpfen beide ums Bild
    T = Mesh('tuer'); e = 0.09 if spec.get('sockel') else 0.06
    stein = wm in STEINWAND
    rahmen = 'quader' if stein and wm != 'quader' else 'kalkstein' if wm == 'quader' else 'balken'
    def sp(side, u, n, z):
        # Punkt vor der Wand: side v = vorn (y0), r = rechts (x1), h = hinten (y1); u längs der Wand, n Abstand davor
        return (u, y0 - n, z) if side == 'v' else (x1 + n, u, z) if side == 'r' else (-u, y1 + n, z)
    def wq(side, u0, u1, n, z0, z1, m):
        T.quad([sp(side, u0, n, z0), sp(side, u1, n, z0), sp(side, u1, n, z1), sp(side, u0, n, z1)], [(0, z0), (u1 - u0, z0), (u1 - u0, z1), (0, z1)], m)
    def wb(side, u, n, z0, su, sn, sz, m):
        if side == 'v': box(T, u, y0 - n, z0, su, sn, sz, m)
        elif side == 'r': box(T, x1 + n, u, z0, sn, su, sz, m)
        else: box(T, -u, y1 + n, z0, su, sn, sz, m)
    def fenster(side, u, fz, w=0.6, h=0.5):
        wq(side, u - w / 2, u + w / 2, e, fz, fz + h, 'dunkel')
        # Rahmen, Sims darunter, zwei offene Läden an der Wand
        for du in (-w / 2 - 0.04, w / 2 + 0.04): wb(side, u + du, e, fz - 0.04, 0.08, 0.06, h + 0.08, rahmen)
        wb(side, u, e, fz + h, w + 0.16, 0.06, 0.08, rahmen)
        wb(side, u, e + 0.02, fz - 0.1, w + 0.24, 0.12, 0.07, rahmen if stein else 'holz')
        if spec.get('laeden', True):
            wq(side, u - w - 0.09, u - w / 2 - 0.09, e * 1.5, fz, fz + h, 'holz')
            wq(side, u + w / 2 + 0.09, u + w + 0.09, e * 1.5, fz, fz + h, 'holz')
    dw, dh = spec.get('tuerbreite', 1.0), min(spec.get('tuerhoehe', 1.8), H - 0.15)
    tx = spec.get('tuerx', 0.0)
    if spec.get('tor_giebel'):
        gw, gh = spec['tor_giebel']
        wq('r', -gw / 2, gw / 2, e, 0, gh, 'tuer')
        for du in (-gw / 2 - 0.06, gw / 2 + 0.06): wb('r', du, e, 0, 0.12, 0.1, gh + 0.1, 'balken')
        wb('r', 0, e, gh, gw + 0.24, 0.1, 0.14, 'balken')
    if spec.get('tuer', True):
        wq(ts, tx - dw / 2, tx + dw / 2, e, 0, dh, 'tuer')
        # Eisenbänder, Rahmen (Pfosten und Sturz), Schwelle aus Stein
        for zb in (0.3, dh - 0.35): wb(ts, tx - dw * 0.08, e + 0.01, zb, dw * 0.72, 0.02, 0.05, 'eisen')
        for du in (-dw / 2 - 0.07, dw / 2 + 0.07): wb(ts, tx + du, e - 0.02, 0, 0.14, 0.1, dh + 0.12, rahmen)
        wb(ts, tx, e - 0.02, dh, dw + 0.3, 0.12, 0.16 if rahmen == 'balken' else 0.24, rahmen)
        wb(ts, tx, e + 0.2, -0.06, dw + 0.36, 0.42, 0.13, 'granit' if wm == 'granit' else 'kalkstein')
    for fx in spec.get('fenster', []): fenster('v', fx, spec.get('fensterz', H * 0.55))
    # Zweite Fensterreihe im Obergeschoss (Stadthäuser), vorn, rechts und hinten
    for fx in spec.get('fenster2', []): fenster('v', fx, spec['fensterz2'])
    for fy in spec.get('fenster_seite2', []): fenster('r', fy, spec['fensterz2'])
    for fx in spec.get('fenster_h', []): fenster('h', fx, spec.get('fensterz', H * 0.55))
    for fx in spec.get('fenster_h2', []): fenster('h', fx, spec['fensterz2'])
    # Ohne eigene Angabe bekommt die rechte Giebelseite ein Fenster (statt einer blanken Wand), hohe Häuser dazu eines
    # im Giebel
    seite = spec.get('fenster_seite')
    if seite is None and not spec.get('tor_giebel') and D >= 2.8 and ts != 'r': seite = [0.0]
    for fy in seite or []: fenster('r', fy, spec.get('fensterz', H * 0.55))
    if H >= 3.6 and form in ('sattel', 'kruppelwalm') and not spec.get('tor_giebel'):
        fenster('r', 0.0, H + 0.15, 0.44, 0.42)
    for lf in laeden: ladenfront(T, lf, sp, wq, wb, e, rahmen, stein, spec)
    if spec.get('vordach'): vordach(T, spec['vordach'], sp, wb, e, L if spec['vordach'].get('seite', 'v') == 'v' else D, spec)
    T.done()
    # Eckquader an verputzten und Bruchsteinhäusern (die drei sichtbaren Ecken), wechselnd lang und kurz
    if wm in ECKWAND and not spec.get('fachwerk') and spec.get('ecken', True):
        Q = Mesh('ecken'); z = 0.05 if not spec.get('sockel') else 0.38; k = 0
        while z + 0.3 < H - 0.1:
            # Ein Stein läuft lang auf der einen Seite und kurz auf der anderen, die nächste Lage umgekehrt
            for cx, cy, ax in ((x0, y0, 'x'), (x1, y0, 'x'), (x1, y0, 'y'), (x1, y1, 'y')):
                lang = (0.46 if (k + (ax == 'y')) % 2 == 0 else 0.28)
                sx_ = 1 if cx == x0 else -1; sy_ = 1 if cy == y0 else -1
                if ax == 'x': box(Q, cx + sx_ * lang / 2, cy - 0.025, z, lang, 0.06, 0.29, 'quader')
                else: box(Q, cx + 0.025, cy + sy_ * lang / 2, z, 0.06, lang, 0.29, 'quader')
            z += 0.31; k += 1
        Q.done()
    # Dach
    R = Mesh('dach')
    ex0, ex1, ey0, ey1 = x0 - over, x1 + over, y0 - over, y1 + over
    ze = H - over * t
    if form == 'flach':
        R.quad([(ex0, ey0, H + 0.2), (ex1, ey0, H + 0.2), (ex1, ey1, H + 0.2), (ex0, ey1, H + 0.2)], [(0, 0), (L, 0), (L, D), (0, D)], rm)
    elif form == 'pult':
        zt = H + D * t
        sl = math.hypot(D + 2 * over, (D + 2 * over) * t)
        R.quad([(ex0, ey0, ze), (ex1, ey0, ze), (ex1, ey1, zt + over * t), (ex0, ey1, zt + over * t)], [(0, sl), (L + 2 * over, sl), (L + 2 * over, 0), (0, 0)], rm)
    else:
        sl = math.hypot(D / 2 + over, (D / 2 + over) * t)
        if form == 'sattel':
            rx0, rx1 = ex0, ex1
        elif form == 'walm':
            rx0, rx1 = x0 + D / 2, x1 - D / 2
        else:  # Krüppelwalm: der Walm nur oben
            rx0, rx1 = x0 + D * 0.15, x1 - D * 0.15
        rx0, rx1 = min(rx0, 0), max(rx1, 0)
        top = (0, ridge)
        # vorn und hinten
        if form == 'kruppelwalm':
            zg = H + (D / 2) * t * 0.7; yoff = (ridge - zg) / t
            for sgn in (-1, 1):
                ys = ey0 if sgn < 0 else ey1
                pts = [(ex0, ys, ze), (ex1, ys, ze), (ex1, sgn * yoff, zg), (rx1, 0, ridge), (rx0, 0, ridge), (ex0, sgn * yoff, zg)]
                if sgn > 0: pts = pts[::-1]
                if rm not in R.mats: R.mats.append(rm)
                f = R.bm.faces.new([R.bm.verts.new(p) for p in pts]); f.material_index = R.mats.index(rm)
                for l, (px, py, pz) in zip(f.loops, pts): l[R.uv].uv = (px - ex0, (ridge - pz) / math.sin(pitch))
            for sgn, xe, rx in ((1, ex1, rx1), (-1, ex0, rx0)):
                pts = [(xe, -yoff, zg), (xe, yoff, zg), (rx, 0, ridge)] if sgn > 0 else [(xe, yoff, zg), (xe, -yoff, zg), (rx, 0, ridge)]
                f = R.bm.faces.new([R.bm.verts.new(p) for p in pts]); f.material_index = R.mats.index(rm)
                for l, (px, py, pz) in zip(f.loops, pts): l[R.uv].uv = (py, (ridge - pz) / math.sin(pitch))
        else:
            R.quad([(ex0, ey0, ze), (ex1, ey0, ze), (rx1, 0, ridge), (rx0, 0, ridge)], [(0, sl), (ex1 - ex0, sl), (rx1 - ex0, 0), (rx0 - ex0, 0)], rm)
            R.quad([(ex1, ey1, ze), (ex0, ey1, ze), (rx0, 0, ridge), (rx1, 0, ridge)], [(0, sl), (ex1 - ex0, sl), (ex1 - rx0, 0), (ex1 - rx1, 0)], rm)
        if form == 'walm':
            zh = ridge if form == 'walm' else H + (D / 2) * t * 0.7
            for sgn, xe, rx in ((1, ex1, rx1), (-1, ex0, rx0)):
                # Walmfläche als Dreieck (beim Krüppelwalm oben, die Giebelwand darunter)
                if form == 'walm':
                    pts = [(xe, ey0 if sgn > 0 else ey1, ze), (xe, ey1 if sgn > 0 else ey0, ze), (rx, 0, ridge)]
                else:
                    zg = zh
                    hx = x1 + 0.05 if sgn > 0 else x0 - 0.05
                    yoff = (ridge - zg) / t
                    pts = [(hx, -yoff, zg), (hx, yoff, zg), (rx, 0, ridge)]
                f = R.bm.faces.new([R.bm.verts.new(p) for p in (pts if sgn > 0 else pts)])
                if rm not in R.mats: R.mats.append(rm)
                f.material_index = R.mats.index(rm)
                for l, (px, py, pz) in zip(f.loops, pts): l[R.uv].uv = (py, (ridge - pz) / math.sin(pitch))
    R.done(solid=spec.get('thick', 0.25))
    dachdetails(spec, L, D, H, ridge, t, over, form, rm, x0, x1, y0, y1)
    # Flachdach mit Brüstung (Süden): ein niedriger Mauerkranz über der Traufe
    if form == 'flach' and spec.get('bruestung'):
        Bm = Mesh('bruestung'); hb = spec['bruestung']
        for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))): wall(Bm, a, b, H, H + hb, wm)
        Bm.done(solid=0.18)
    # Steine auf dem Dach (Legschindeln in den Alpen, Strohdächer im Hochland): Reihen kleiner Brocken auf beiden Hängen
    if spec.get('steine') and form in ('sattel', 'walm', 'kruppelwalm'):
        St = Mesh('steine'); seed = int(L * 1000 + D * 37)
        def zuf(k):
            # feste Pseudozufallszahl 0..1, damit jedes Haus bei jedem Lauf gleich aussieht
            v = math.sin(seed * 12.9898 + k * 78.233) * 43758.5453
            return v - math.floor(v)
        k = 0
        for sy in (-1, 1):
            for row in (0.3, 0.65):
                n = max(3, int(L / 0.8))
                for i in range(n):
                    k += 3
                    yy = sy * (row + (zuf(k + 1) - 0.5) * 0.08) * (D / 2); zz = ridge - abs(yy) * t + 0.05
                    # Beim Walm reicht die Langseite in der Höhe |yy| nur von x0 + (D/2 - |yy|) bis x1 - (D/2 - |yy|)
                    rand = 0.4 + (D / 2 - abs(yy) if form != 'sattel' else 0)
                    if L - 2 * rand < 0.3: continue
                    xx = x0 + rand + i * (L - 2 * rand) / max(1, n - 1) + (zuf(k) - 0.5) * 0.2
                    w = 0.2 + zuf(k + 2) * 0.14
                    box(St, xx, yy, zz - 0.05, w, w * 0.85, 0.09 + zuf(k + 1) * 0.04, 'granit')
        St.done()
    # Rauchloch bzw. kleiner Schornsteinaufsatz am First
    if spec.get('rauch') and form not in ('flach', 'pult'):
        C = Mesh('rauch'); rx_ = spec.get('rauchx', L * 0.2); rmat = spec['rauch']
        # Um 1190 hatten Bauernhäuser keinen Schornstein: der Rauch zog durch ein Loch im Dach unter einer Haube ab. Gemauerte
        # Schornsteine nur an zweigeschossigen Steinhäusern (wie das Jew's House in Lincoln, um 1170)
        if rmat not in ('stroh', 'reet', 'heide', 'schilf', 'holz') and not (wm in STEINWAND and H >= 3.8): rmat = 'holz'
        if rmat in ('stroh', 'reet', 'heide', 'schilf', 'holz'):
            # Rauchloch im First unter einem kleinen Satteldach aus Brettern (Rauchhaube), darunter dunkel die Öffnung
            hb, bb, lb = 0.32, 0.36, 0.7
            box(C, rx_, 0, ridge - 0.08, lb * 0.8, bb * 1.4, 0.2, 'dunkel')
            for sg in (-1, 1):
                C.quad([(rx_ - lb / 2, sg * (bb + 0.06), ridge + 0.04), (rx_ + lb / 2, sg * (bb + 0.06), ridge + 0.04), (rx_ + lb / 2, 0, ridge + hb), (rx_ - lb / 2, 0, ridge + hb)],
                       [(0, 0), (lb, 0), (lb, 0.4), (0, 0.4)], 'holz' if rmat == 'holz' else 'balken')
            for du in (-lb / 2 + 0.04, lb / 2 - 0.04): box(C, rx_ + du, 0, ridge - 0.05, 0.05, 0.05, hb, 'balken')
        else:
            # Gemauerter Schornstein mit Abdeckplatte
            box(C, rx_, 0, ridge - 0.4, 0.5, 0.5, 1.15, rmat)
            box(C, rx_, 0, ridge + 0.75, 0.64, 0.64, 0.08, 'steinplatten' if rmat != 'backstein' else 'quader')
        C.done()
    kram(spec, L, D, H, x0, x1, y0, y1)
    return ridge

# ---------------------------------------------------------------- Läden (Stadthäuser mit Verkauf)
# Um 1190 verkauften Handwerker und Krämer aus dem Erdgeschoss ihres Hauses zur Straße: ein Fensterladen in zwei Hälften,
# die untere heruntergeklappt als Tisch, die obere hochgeklappt als Dach (Nordeuropa); im Süden eine Bogenöffnung mit
# gemauertem Tresen (bottega), im Suq kleine Läden unter Schilf- oder Tuchdächern.
WAREN = {
    # Name: (Art, Stoffe)
    'gemuese': ('korb', ('kohl', 'zwiebel', 'lauch', 'kohl')), 'obst': ('korb', ('apfel', 'traube', 'apfel', 'zwiebel')),
    'suedfrucht': ('korb', ('orange', 'traube', 'orange', 'zwiebel')), 'brot': ('laib', ('brot',)),
    'toepfer': ('krug', ('ton',)), 'tuch': ('ballen', ('tuch_rot', 'tuch_blau', 'leinen', 'tuch_gelb', 'tuch_gruen')),
    'fisch': ('kiste', ('stockfisch', 'fisch')), 'wein': ('krug', ('ton',)), 'gewuerz': ('schale', ('bl_gelb', 'tuch_rot', 'kraut', 'zwiebel', 'salz')),
    'kaese': ('rad', ('kaese',)), 'salz': ('block', ('salz',)), 'leder': ('ballen', ('leder', 'leinen2', 'leder')),
}

def waren(name, sp, s, u0, u1, n, z, seed=1):
    """Waren auf dem Tisch von u0 bis u1 (Abstand n vor der Wand, Tischhöhe z)."""
    art, stoffe = WAREN[name]
    k = max(1, int((u1 - u0 - 0.1) / 0.42)); M = Mesh('waren')
    for i in range(k):
        u = u0 + (u1 - u0) * (i + 0.5) / k; x, y, _ = sp(s, u, n, z); m = stoffe[(i + seed) % len(stoffe)]
        if art == 'korb':
            zyl(x, y, z, 0.15, 0.13, 'korb', r1=0.18)
            for j in range(4): kuppel(x + 0.06 * math.cos(j * 1.7), y + 0.06 * math.sin(j * 1.7), z + 0.15, 0.08, 0.06, m)
        elif art == 'laib':
            zyl(x, y, z, 0.17, 0.05, 'korb', r1=0.19)
            for j in range(3): kuppel(x + 0.08 * math.cos(j * 2.1), y + 0.08 * math.sin(j * 2.1), z + 0.07, 0.08, 0.05, m)
        elif art == 'krug':
            zyl(x, y, z, 0.11, 0.2, m, r1=0.07); zyl(x, y, z + 0.2, 0.05, 0.08, m, r1=0.045)
            if i % 2: zyl(x + 0.15, y + 0.06, z, 0.09, 0.06, m, r1=0.13)
        elif art == 'ballen':
            for j in range(2 + (i % 2)): box(M, x, y, z + j * 0.1, 0.34, 0.26, 0.1, stoffe[(i + j + seed) % len(stoffe)])
        elif art == 'kiste':
            box(M, x, y, z, 0.36, 0.3, 0.12, 'holz')
            for j in range(2): box(M, x + (j - 0.5) * 0.14, y, z + 0.12, 0.1, 0.24, 0.04, stoffe[(i + j) % len(stoffe)])
        elif art == 'schale':
            zyl(x, y, z, 0.14, 0.06, 'holz', r1=0.17); kuppel(x, y, z + 0.06, 0.13, 0.07, m)
        elif art == 'rad':
            for j in range(2): zyl(x, y, z + j * 0.1, 0.15, 0.09, m)
        elif art == 'block':
            for j in range(2): box(M, x + (j - 0.5) * 0.18, y, z, 0.16, 0.22, 0.14 + 0.04 * j, m)
    if M.mats: M.done()
    else: M.bm.free()
    # Am Boden neben dem Tisch: Fass bei Wein, Fisch und Salz, sonst ein Korb oder eine Kiste
    x, y, _ = sp(s, u1 + 0.32, n, 0)
    if name in ('wein', 'fisch', 'salz'):
        zyl(x, y, 0, 0.24, 0.62, 'holz', r1=0.22)
        for zr in (0.12, 0.48): zyl(x, y, zr, 0.25, 0.04, 'eisen')
    elif name in ('gemuese', 'obst', 'suedfrucht', 'brot'):
        zyl(x, y, 0, 0.18, 0.3, 'korb', r1=0.22); kuppel(x, y, 0.3, 0.17, 0.08, WAREN[name][1][0])

def ladenfront(T, lf, sp, wq, wb, e, rahmen, stein, spec):
    """Verkaufsöffnung auf einer Seite: art 'klapp' (Fensterladen als Tisch und Dach), 'markise' (Tuch- oder Schilfdach
    auf zwei Stangen über einem Tisch), 'bogen' (Rund- oder Hufeisenbogen bis zum Boden mit gemauertem Tresen)."""
    s = lf.get('seite', 'v'); u0, u1 = lf['u0'], lf['u1']; um, w = (u0 + u1) / 2, u1 - u0
    art = lf.get('art', 'klapp'); z0, z1 = lf.get('z0', 0.85), lf.get('z1', 2.0)
    holz = 'balken' if rahmen == 'balken' else 'holz'
    if art == 'bogen':
        r = w / 2; zk = z1 + 0.15 - r
        ex = 0.38 if lf.get('hufeisen') else 0.0; w0 = r * math.cos(ex)
        ang = [-ex + (math.pi + 2 * ex) * i / 12 for i in range(13)]
        pts = [(um - w0, 0), (um + w0, 0)] + [(um + r * math.cos(t), zk + r * math.sin(t)) for t in ang]
        if 'dunkel' not in T.mats: T.mats.append('dunkel')
        f = T.bm.faces.new([T.bm.verts.new(sp(s, uu, e, zz)) for uu, zz in pts]); f.material_index = T.mats.index('dunkel')
        for l, (uu, zz) in zip(f.loops, pts): l[T.uv].uv = (uu, zz)
        # Bogensteine und Kämpfer
        rm_ = lf.get('rand', rahmen if stein else 'kalkstein')
        if rm_ not in T.mats: T.mats.append(rm_)
        for i in range(12):
            a0, a1 = ang[i], ang[i + 1]
            q = [(um + r * math.cos(a0), zk + r * math.sin(a0)), (um + (r + 0.22) * math.cos(a0), zk + (r + 0.22) * math.sin(a0)),
                 (um + (r + 0.22) * math.cos(a1), zk + (r + 0.22) * math.sin(a1)), (um + r * math.cos(a1), zk + r * math.sin(a1))]
            T.quad([sp(s, uu, e + 0.01, zz) for uu, zz in q], [(0, 0), (0.22, 0), (0.22, 0.3), (0, 0.3)], rm_)
        # Tresen in der Öffnung: gemauert, oben eine Holzplatte
        wb(s, um, e + 0.12, 0, w0 * 2 - 0.08, 0.26, z0 - 0.05, rm_)
        wb(s, um, e + 0.16, z0 - 0.05, w0 * 2, 0.36, 0.05, 'holz')
        waren(lf.get('ware', 'toepfer'), sp, s, um - w0 + 0.05, um + w0 - 0.05, e + 0.16, z0, lf.get('seed', 1))
        if lf.get('tuch'):
            # Tuchdach vor dem Bogen
            tm = 'schnee' if spec.get('winter') and lf['tuch'] == 'schilf' else lf['tuch']; zt = zk + r + 0.3
            T.quad([sp(s, u0 - 0.1, e, zt), sp(s, u1 + 0.1, e, zt), sp(s, u1 + 0.1, e + 1.0, zt - 0.4), sp(s, u0 - 0.1, e + 1.0, zt - 0.4)], [(0, 0), (w, 0), (w, 1), (0, 1)], tm)
            for uu in (u0 - 0.05, u1 + 0.05): wb(s, uu, e + 1.0, 0, 0.05, 0.05, zt - 0.4, 'holz')
        return
    # Rechteckige Öffnung mit Rahmen
    wq(s, u0, u1, e, z0, z1, 'dunkel')
    for du in (u0 - 0.05, u1 + 0.05): wb(s, du, e, z0 - 0.08, 0.1, 0.08, z1 - z0 + 0.16, holz)
    wb(s, um, e, z1, w + 0.3, 0.1, 0.14, holz)
    if art == 'klapp':
        # unterer Laden als Tisch auf zwei Stützen, oberer Laden hochgeklappt als kleines Dach
        wb(s, um, e + 0.3, z0 - 0.06, w + 0.04, 0.6, 0.06, 'holz')
        for uu in (u0 + 0.12, u1 - 0.12): wb(s, uu, e + 0.5, 0, 0.06, 0.06, z0 - 0.06, 'holz')
        T.quad([sp(s, u0 - 0.02, e + 0.02, z1 + 0.08), sp(s, u1 + 0.02, e + 0.02, z1 + 0.08), sp(s, u1 + 0.02, e + 0.62, z1 + 0.3), sp(s, u0 - 0.02, e + 0.62, z1 + 0.3)],
               [(0, 0), (w, 0), (w, 0.6), (0, 0.6)], 'holz')
        for uu in (u0 + 0.06, u1 - 0.06): wb(s, uu, e + 0.58, z0, 0.035, 0.035, z1 + 0.28 - z0, 'holz')
        waren(lf.get('ware', 'gemuese'), sp, s, u0 + 0.05, u1 - 0.05, e + 0.32, z0, lf.get('seed', 1))
    else:
        # Bocktisch vor der Öffnung, darüber ein Tuch- oder Schilfdach auf zwei Stangen
        tm = lf.get('tuch', 'leinen')
        if spec.get('winter') and tm == 'schilf': tm = 'schnee'
        wb(s, um, e + 0.45, z0 - 0.06, w + 0.1, 0.6, 0.06, 'holz')
        for uu in (u0 + 0.1, u1 - 0.1): wb(s, uu, e + 0.45, 0, 0.06, 0.5, z0 - 0.06, 'holz')
        zt = z1 + 0.35
        T.quad([sp(s, u0 - 0.15, e, zt), sp(s, u1 + 0.15, e, zt), sp(s, u1 + 0.15, e + 1.15, zt - 0.45), sp(s, u0 - 0.15, e + 1.15, zt - 0.45)], [(0, 0), (w, 0), (w, 1), (0, 1)], tm)
        T.quad([sp(s, u0 - 0.15, e + 1.15, zt - 0.45), sp(s, u1 + 0.15, e + 1.15, zt - 0.45), sp(s, u1 + 0.15, e + 1.15, zt - 0.68), sp(s, u0 - 0.15, e + 1.15, zt - 0.68)], [(0, 0), (w, 0), (w, 0.2), (0, 0.2)], tm)
        for uu in (u0 - 0.1, u1 + 0.1): wb(s, uu, e + 1.12, 0, 0.05, 0.05, zt - 0.42, 'holz')
        waren(lf.get('ware', 'tuch'), sp, s, u0 + 0.05, u1 - 0.05, e + 0.45, z0, lf.get('seed', 1))

def vordach(T, vd, sp, wb, e, laenge, spec=None):
    """Pultdach auf Holzpfosten vor einer Seite (Laubengang vor Läden, z. B. die Soportales in Kastilien)."""
    s = vd.get('seite', 'v'); t_ = vd.get('tiefe', 1.3); z = vd.get('z', 2.6); m = vd.get('m', 'schindel')
    if spec and spec.get('winter'): m = 'schnee'
    u0, u1 = -laenge / 2 - 0.1, laenge / 2 + 0.1
    T.quad([sp(s, u0, e, z + 0.1), sp(s, u1, e, z + 0.1), sp(s, u1, e + t_, z - 0.35), sp(s, u0, e + t_, z - 0.35)], [(0, 0), (laenge, 0), (laenge, t_), (0, t_)], m)
    wb(s, 0, e + t_ - 0.12, z - 0.62, laenge + 0.1, 0.14, 0.2, 'balken')
    n = max(2, int(laenge / 1.6))
    for i in range(n + 1): wb(s, u0 + 0.2 + (laenge - 0.2) * i / n, e + t_ - 0.12, 0, 0.14, 0.14, z - 0.6, 'balken')

DUNNDACH = {'schindel', 'schiefer', 'steinplatten', 'flachziegel', 'rundziegel'}
STROHDACH = {'stroh', 'reet', 'heide', 'schilf', 'grassode'}
def dachdetails(spec, L, D, H, ridge, t, over, form, rm, x0, x1, y0, y1):
    if form in ('flach', 'pult'): return
    K = Mesh('dachteile'); th = spec.get('thick', 0.25); ze = H - over * t
    ex0, ex1 = x0 - over, x1 + over
    if form == 'sattel': rx0, rx1 = ex0, ex1
    elif form == 'walm': rx0, rx1 = min(x0 + D / 2, 0), max(x1 - D / 2, 0)
    else: rx0, rx1 = min(x0 + D * 0.15, 0), max(x1 - D * 0.15, 0)
    # First: beim Stroh eine dicke gebundene Wulst, bei Ziegeln und Schiefer eine Reihe Firststeine
    if rm in STROHDACH:
        box(K, (rx0 + rx1) / 2, 0, ridge - 0.12, rx1 - rx0 + (0.1 if form == 'sattel' else 0.3), 0.42, 0.26, rm)
    elif rm in DUNNDACH:
        firstm = 'flachziegel' if rm in ('flachziegel', 'rundziegel') else 'schiefer' if rm == 'schiefer' else 'steinplatten' if rm == 'steinplatten' else 'holz'
        box(K, (rx0 + rx1) / 2, 0, ridge - 0.02, rx1 - rx0 + 0.05, 0.3, 0.12, firstm)
    # Sparrenköpfe unter der Traufe vorn (y0) und Windbretter am rechten Giebel, nur bei dünnen Dächern
    if rm in DUNNDACH:
        n = max(3, int(L / 0.62))
        for i in range(n + 1):
            xx = x0 + 0.1 + (L - 0.2) * i / n
            if form == 'walm' and (xx < rx0 - 0.3 or xx > rx1 + 0.3): continue
            ys = y0 - over * 0.45; zs = ze + over * 0.55 * t - th
            box(K, xx, ys, zs - 0.12, 0.09, over * 0.85, 0.12, 'balken')
        if form == 'sattel':
            # zwei schräge Bretter an der Giebelkante rechts, knapp unter dem Dachrand
            for sg in (-1, 1):
                ye = sg * (D / 2 + over); pts_e = (ex1 + 0.02, ye, ze); pts_r = (ex1 + 0.02, 0, ridge)
                K.quad([(pts_e[0], pts_e[1], pts_e[2] - th - 0.16), (pts_r[0], 0, ridge - th - 0.16), (pts_r[0], 0, ridge - th + 0.02), (pts_e[0], pts_e[1], pts_e[2] - th + 0.02)],
                       [(0, 0), (1, 0), (1, 0.2), (0, 0.2)], 'balken')
    K.done()

def kram(spec, L, D, H, x0, x1, y0, y1):
    # Kleinkram am Haus, mit ins Bild gerendert: Holzstapel an der rechten Wand, Fass neben der Tür, Bank unter dem
    # Fenster. Welche Dinge, entscheidet eine feste Zufallszahl des Hauses (immer gleich).
    # Speicher auf Stelzen bekommen keinen Hausrat (er würde mit angehoben)
    if spec.get('kram') is False or spec.get('stelzen'): return
    seed = int(L * 997 + D * 131 + H * 71)
    def zuf(k):
        v = math.sin(seed * 12.9898 + k * 78.233) * 43758.5453
        return v - math.floor(v)
    tx = spec.get('tuerx', 0.0); dw = spec.get('tuerbreite', 1.0)
    frei = lambda u, w: all(abs(u - f) > 0.6 + w / 2 for f in spec.get('fenster', [])) and abs(u - tx) > dw / 2 + 0.3 + w / 2
    K = Mesh('kram')
    # Holzstapel: Scheite quer zur rechten Wand, drei Lagen, mit einem kleinen Brett darüber
    gg = spec.get('gegend', ''); winter = spec.get('winter', False)
    if zuf(1) < 0.7 and not spec.get('tor_giebel') and D > 2.6 and gg in TORF:
        # Torfstapel: gestochene Soden, schräg gegeneinander zu einem Haufen gesetzt (Irland, Schottland, Wales)
        y_a = y0 + 0.5 + zuf(2) * max(0, D - 2.6)
        for lage in range(4):
            for i in range(5 - lage):
                box(K, x1 + 0.42, y_a + (i + lage * 0.5) * 0.24, lage * 0.12, 0.62 - lage * 0.1, 0.2, 0.12, 'torf')
    elif zuf(1) < 0.7 and not spec.get('tor_giebel') and D > 2.6:
        y_a = y0 + 0.35 + zuf(2) * max(0, D - 2.3); n = 5
        for lage in range(3):
            for i in range(n - lage):
                cy = y_a + (i + lage * 0.5) * 0.2
                bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.09, depth=0.6, location=(x1 + 0.38, cy, 0.09 + lage * 0.16), rotation=(0, math.pi / 2, 0))
                o = bpy.context.active_object; o.data.materials.append(mat('scheit'))
    # Fass neben der Tür
    if zuf(3) < 0.6:
        u = tx + (dw / 2 + 0.55) * (1 if zuf(4) < 0.5 else -1)
        if frei(u, 0.6) and x0 + 0.35 < u < x1 - 0.35:
            bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.26, depth=0.72, location=(u, y0 - 0.45, 0.36))
            o = bpy.context.active_object; o.data.materials.append(mat('holz'))
            for zr in (0.15, 0.57):
                bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.27, depth=0.05, location=(u, y0 - 0.45, zr))
                bpy.context.active_object.data.materials.append(mat('eisen'))
    # Bank unter einem Fenster, darauf Holzschalen, ein Tonkrug und ein Becher
    fe = spec.get('fenster', [])
    if fe and zuf(5) < 0.65:
        u = fe[int(zuf(6) * len(fe)) % len(fe)]
        if abs(u - tx) > dw / 2 + 0.8:
            box(K, u, y0 - 0.35, 0.4, 1.1, 0.3, 0.06, 'holz')
            for du in (-0.45, 0.45): box(K, u + du, y0 - 0.35, 0, 0.08, 0.25, 0.4, 'holz')
            zyl(u - 0.3, y0 - 0.35, 0.46, 0.1, 0.05, 'holz', r1=0.07)
            zyl(u + 0.05, y0 - 0.36, 0.46, 0.085, 0.26, 'ton', r1=0.05)
            zyl(u + 0.32, y0 - 0.33, 0.46, 0.045, 0.1, 'holz')
    # Bienenkörbe aus Stroh auf einem Brett (die Zeit kannte nur Strohkörbe)
    if zuf(7) < 0.3:
        u = x0 + 0.5 + zuf(8) * 0.4
        if frei(u, 1.0):
            box(K, u, y0 - 0.55, 0.35, 0.95, 0.35, 0.05, 'holz')
            for du in (-0.3, 0.0, 0.3): box(K, u + du, y0 - 0.55, 0, 0.06, 0.06, 0.35, 'holz')
            for du in (-0.28, 0.28): kuppel(u + du, y0 - 0.55, 0.4, 0.17, 0.32, 'stroh')
    # Hackklotz mit Beil und ein paar Scheiten, Eimer und Weidenkorb
    if zuf(9) < 0.55:
        u = x1 - 0.4 - zuf(10) * 0.5
        if frei(u, 0.7):
            zyl(u, y0 - 0.7, 0, 0.22, 0.45, 'holz')
            box(K, u + 0.05, y0 - 0.72, 0.45, 0.03, 0.03, 0.42, 'holz'); box(K, u + 0.05, y0 - 0.72, 0.78, 0.12, 0.03, 0.08, 'eisen')
            zyl(u + 0.45, y0 - 0.55, 0, 0.14, 0.3, 'holz', r1=0.16)
    if zuf(11) < 0.5:
        u = tx + (dw / 2 + 0.35) * (-1 if zuf(4) < 0.5 else 1)
        if x0 + 0.2 < u < x1 - 0.2: zyl(u, y0 - 0.3, 0, 0.17, 0.32, 'korb', r1=0.21)
    # Werkzeug an die Wand gelehnt: Rechen oder Gabel
    if zuf(12) < 0.45:
        u = x0 + 0.3 + zuf(13) * (L - 0.6)
        if frei(u, 0.3):
            lehne(K, u, y0 - 0.12, 1.6, 'holz')
            box(K, u, y0 - 0.2, 1.55, 0.36, 0.05, 0.05, 'holz')
    # Kräuter- und Zwiebelbündel unter der Traufe (vorn)
    if zuf(14) < 0.5 and spec.get('over', 0.3) >= 0.28:
        for i in range(3):
            u = x0 + 0.5 + i * 0.35 + zuf(15) * (L - 1.8)
            if frei(u, 0.2): box(K, u, y0 - 0.12, H - 0.55, 0.1, 0.08, 0.32, 'zwiebel' if i % 2 else 'kraut')
    # Wäscheleine zwischen zwei Pfählen rechts neben dem Haus, darauf Leinen (nicht neben dem Garten)
    if zuf(16) < 0.3 and zuf(1) < 0.7 and not spec.get('tor_giebel') and not winter:
        yy0, yy1 = y0 + 0.2, y1 - 0.2
        for yy in (yy0, yy1): box(K, x1 + 1.05, yy, 0, 0.06, 0.06, 1.7, 'holz')
        box(K, x1 + 1.05, (yy0 + yy1) / 2, 1.62, 0.015, yy1 - yy0, 0.015, 'holz')
        for i, m_ in enumerate(('leinen', 'leinen2', 'leinen')):
            cy = yy0 + (i + 1) * (yy1 - yy0) / 4
            box(K, x1 + 1.05, cy, 1.05, 0.02, 0.45, 0.55, m_)
    # Blumen an der Hauswand: Malven (hoch, rosa), Ringelblumen (gelb) und Rosen (rot)
    if zuf(17) < 0.6 and not winter:
        for i in range(3 + int(zuf(18) * 3)):
            u = x0 + 0.3 + zuf(19 + i) * (L - 0.6)
            if not frei(u, 0.25): continue
            farbe = ('bl_rosa', 'bl_gelb', 'bl_rot', 'bl_weiss')[int(zuf(40 + i) * 4) % 4]
            if farbe == 'bl_rosa' and zuf(30 + i) < 0.6:
                # Stockrose (Malve): hoher Stiel an der Wand, Blätter unten, Blüten den Stiel hinauf
                box(K, u, y0 - 0.14, 0, 0.025, 0.025, 1.1, 'kraut')
                kuppel(u, y0 - 0.2, 0.08, 0.16, 0.1, 'kraut')
                for k in range(5): kuppel(u + (k % 2 - 0.5) * 0.06, y0 - 0.17, 0.45 + k * 0.13, 0.045, 0.04, farbe)
            else:
                # niedriger Busch (Ringelblume, Rose, Kamille), oben voller Blüten
                kuppel(u, y0 - 0.22, 0.06, 0.17 + zuf(30 + i) * 0.08, 0.16, 'kraut')
                for k in range(5):
                    kuppel(u + (zuf(50 + i * 5 + k) - 0.5) * 0.26, y0 - 0.22 + (zuf(70 + k) - 0.5) * 0.18, 0.17 + 0.04 * zuf(60 + k), 0.04, 0.035, farbe)
    # Nach Gegend: Tonkrüge und Weinlaube im Süden, Stockfischgestell im Norden, Heuschober im Osten
    if gg in SUED and zuf(20) < 0.7:
        # große Vorratskrüge aus Ton (Öl, Wein, Getreide) neben der Tür
        u = tx - (dw / 2 + 0.5) * (1 if zuf(21) < 0.5 else -1)
        if frei(u, 0.6) and x0 + 0.3 < u < x1 - 0.3:
            for k_, du in enumerate((0.0, 0.42)):
                zyl(u + du * (1 if u < tx else -1), y0 - 0.4 - k_ * 0.2, 0, 0.2 - k_ * 0.03, 0.55 - k_ * 0.12, 'ton', r1=0.12)
    if gg in WEIN and zuf(22) < 0.55 and spec.get('tuer', True):
        # Weinlaube über der Tür: zwei Pfosten, Latten, darauf Laub mit Trauben
        for du in (-dw / 2 - 0.35, dw / 2 + 0.35): box(K, tx + du, y0 - 1.0, 0, 0.08, 0.08, 2.1, 'holz')
        box(K, tx, y0 - 1.0, 2.05, dw + 0.9, 0.08, 0.06, 'holz')
        for i in range(4): box(K, tx - dw / 2 - 0.3 + i * (dw + 0.6) / 3, y0 - 0.5, 2.1, 0.05, 1.05, 0.04, 'holz')
        for i in range(0 if winter else 9):
            kuppel(tx + (zuf(110 + i) - 0.5) * (dw + 0.8), y0 - 0.25 - zuf(120 + i) * 0.85, 2.18, 0.22, 0.1, 'kraut')
        for i in range(0 if winter else 3): kuppel(tx + (zuf(130 + i) - 0.5) * dw, y0 - 0.5 - zuf(140 + i) * 0.4, 1.95, 0.05, 0.09, 'traube')
    if gg == 'skandinavien' and zuf(23) < 0.5 and not spec.get('tor_giebel'):
        # Gestell mit Stockfisch zum Trocknen
        for yy in (y0 + 0.3, y1 - 0.3):
            box(K, x1 + 1.0, yy, 0, 0.08, 0.08, 1.9, 'holz')
        box(K, x1 + 1.0, (y0 + y1) / 2, 1.82, 0.06, y1 - y0 - 0.5, 0.06, 'holz')
        for i in range(int((y1 - y0 - 0.9) / 0.22)):
            box(K, x1 + 1.0, y0 + 0.55 + i * 0.22, 1.2, 0.05, 0.1, 0.6, 'stockfisch')
    if gg in ('osten', 'ungarn') and zuf(24) < 0.5 and not spec.get('tor_giebel'):
        # Heuschober um eine Stange
        kuppel(x1 + 1.3, y1 - 0.4, 0.0, 0.7, 1.5, 'heu'); box(K, x1 + 1.3, y1 - 0.4, 1.3, 0.05, 0.05, 0.5, 'holz')
    if K.mats: K.done()
    else: K.bm.free()
    # Garten hinter dem Haus rechts: Beet mit Flechtzaun, Kohl, Lauch und Kräutern (bei Häusern ohne Holzstapel dort)
    if zuf(1) >= 0.7 and not spec.get('tor_giebel') and D > 2.6 and spec.get('garten', True):
        garten(x1 + 0.25, y0 + 0.2, x1 + 1.45, y1 - 0.1, zuf, winter)

TORF = {'irland', 'schottland', 'wales'}
SUED = {'italien', 'okzitanien', 'sizilien', 'kastilien', 'aragon', 'portugal', 'andalus', 'korsika'}
WEIN = {'italien', 'okzitanien', 'aquitanien', 'sizilien', 'kastilien', 'aragon', 'portugal', 'korsika', 'rheinland'}

def zyl(x, y, z0, r, h, m, r1=None, n=12):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r1 is None else r1, depth=h, location=(x, y, z0 + h / 2))
    o = bpy.context.active_object; o.data.materials.append(mat(m))
    for p in o.data.polygons: p.use_smooth = True
    return o

def kuppel(x, y, z0, r, h, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=1, location=(x, y, z0))
    o = bpy.context.active_object; o.scale = (r, r, h); o.data.materials.append(mat(m))
    for p in o.data.polygons: p.use_smooth = True
    return o

def lehne(M, x, y, h, m):
    # schräg an die Wand gelehnter Stiel
    M.quad([(x - 0.02, y - 0.25, 0), (x + 0.02, y - 0.25, 0), (x + 0.02, y, h), (x - 0.02, y, h)], [(0, 0), (0.04, 0), (0.04, h), (0, h)], m)

def garten(xa, ya, xb, yb, zuf, winter=False):
    G = Mesh('garten')
    box(G, (xa + xb) / 2, (ya + yb) / 2, -0.02, xb - xa, yb - ya, 0.06, 'schnee' if winter else 'erde')
    # Flechtzaun ringsum: Pfosten und ein gewundenes Band aus Ruten
    for (pa, pb) in (((xa, ya), (xb, ya)), ((xb, ya), (xb, yb)), ((xb, yb), (xa, yb))):
        Lz = math.hypot(pb[0] - pa[0], pb[1] - pa[1]); n = max(2, int(Lz / 0.5))
        for i in range(n + 1):
            box(G, pa[0] + (pb[0] - pa[0]) * i / n, pa[1] + (pb[1] - pa[1]) * i / n, 0, 0.05, 0.05, 0.5, 'holz')
        wall(G, pa, pb, 0.08, 0.44, 'flechtwerk')
    G.done()
    if winter: return
    # Reihen: Kohl, Lauch, Kräuter; dazwischen ein paar Blumen
    reihen = int((yb - ya) / 0.4)
    for r_ in range(reihen):
        yy = ya + 0.25 + r_ * 0.4
        art = ('kohl', 'lauch', 'kraut', 'kohl')[r_ % 4]
        for i in range(int((xb - xa - 0.3) / 0.3)):
            xx = xa + 0.25 + i * 0.3 + (zuf(70 + r_ * 7 + i) - 0.5) * 0.06
            if art == 'kohl': kuppel(xx, yy, 0.08, 0.13, 0.1, 'kohl')
            elif art == 'lauch': zyl(xx, yy, 0.02, 0.03, 0.3, 'lauch', r1=0.005, n=6)
            else: kuppel(xx, yy, 0.06, 0.09, 0.12, 'kraut')
            if zuf(90 + r_ * 5 + i) < 0.15: kuppel(xx + 0.12, yy, 0.18, 0.05, 0.05, 'bl_gelb')

def rundhaus(spec):
    # Rundhaus (Irland, Wales): runde Wand aus Flechtwerk oder Stein, Kegeldach aus Stroh, Tür vorn links (-y)
    Rr, H = spec['R'], spec['H']; t = math.tan(math.radians(spec.get('pitch', 45))); over = spec.get('over', 0.35); n = 20
    W = Mesh('wand')
    pts = [(Rr * math.cos(2 * math.pi * k / n), Rr * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n): wall(W, pts[k], pts[(k + 1) % n], 0, H, spec['wall'])
    W.done()
    T = Mesh('tuer'); dh = min(1.75, H + 0.3)
    T.quad([(-0.45, -Rr - 0.05, 0), (0.45, -Rr - 0.05, 0), (0.45, -Rr - 0.05, dh), (-0.45, -Rr - 0.05, dh)], [(0, 0), (0.9, 0), (0.9, dh), (0, dh)], 'tuer')
    # Türrahmen aus zwei Pfosten und einem Sturz, davor ein flacher Trittstein
    for du in (-0.52, 0.52): box(T, du, -Rr - 0.06, 0, 0.13, 0.12, dh + 0.1, 'balken')
    box(T, 0, -Rr - 0.06, dh, 1.2, 0.14, 0.14, 'balken')
    box(T, 0, -Rr - 0.32, -0.06, 1.1, 0.42, 0.12, 'kalkstein')
    T.done()
    kram(dict(spec, tuerx=0.0, tuerbreite=0.9, fenster=[]), 2 * Rr, 2 * Rr, H, -Rr, Rr, -Rr, Rr)
    Rm = Mesh('dach'); ro = Rr + over; ze = H - over * t; apex = H + Rr * t
    sl = math.hypot(ro, ro * t)
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p0 = (ro * math.cos(a0), ro * math.sin(a0), ze); p1 = (ro * math.cos(a1), ro * math.sin(a1), ze)
        if spec['roof'] not in Rm.mats: Rm.mats.append(spec['roof'])
        f = Rm.bm.faces.new([Rm.bm.verts.new(p0), Rm.bm.verts.new(p1), Rm.bm.verts.new((0, 0, apex))])
        f.material_index = Rm.mats.index(spec['roof'])
        u0, u1 = a0 * ro, a1 * ro
        for l, uv in zip(f.loops, [(u0, sl), (u1, sl), ((u0 + u1) / 2, 0)]): l[Rm.uv].uv = uv
    Rm.done(solid=spec.get('thick', 0.3))
    return apex

def tower(spec):
    # Wohn- bzw. Geschlechterturm: hoher Steinschaft, Zeltdach oder flach mit Zinnen
    L, D, H = spec['L'], spec['D'], spec['H']
    T = Mesh('turm'); x0, x1, y0, y1 = -L / 2, L / 2, -D / 2, D / 2
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))): wall(T, a, b, 0, H, spec['wall'])
    T.done()
    O = Mesh('oeffnungen'); e = 0.05
    for z in spec.get('schlitze', []):
        O.quad([(-0.15, y0 - e, z), (0.15, y0 - e, z), (0.15, y0 - e, z + 0.9), (-0.15, y0 - e, z + 0.9)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
        O.quad([(x1 + e, -0.15, z + 1.5), (x1 + e, 0.15, z + 1.5), (x1 + e, 0.15, z + 2.4), (x1 + e, -0.15, z + 2.4)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    O.quad([(-0.5, y0 - e, 3.2), (0.5, y0 - e, 3.2), (0.5, y0 - e, 5.0), (-0.5, y0 - e, 5.0)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'tuer')
    O.done()
    R = Mesh('turmdach'); t = math.tan(math.radians(spec.get('pitch', 22))); o = 0.3
    ex0, ex1, ey0, ey1 = x0 - o, x1 + o, y0 - o, y1 + o
    apex = (0, 0, H + (D / 2 + o) * t)
    for p, q in (((ex0, ey0), (ex1, ey0)), ((ex1, ey0), (ex1, ey1)), ((ex1, ey1), (ex0, ey1)), ((ex0, ey1), (ex0, ey0))):
        f = R.bm.faces.new([R.bm.verts.new((p[0], p[1], H)), R.bm.verts.new((q[0], q[1], H)), R.bm.verts.new(apex)])
        if spec['roof'] not in R.mats: R.mats.append(spec['roof'])
        Lq = math.hypot(q[0] - p[0], q[1] - p[1])
        for l, uv in zip(f.loops, [(0, 2), (Lq, 2), (Lq / 2, 0)]): l[R.uv].uv = uv
    R.done(solid=0.15)
    return apex[2]

# ---------------------------------------------------------------- Gegenden (Bauregeln, Proben)
# L, D, H in Metern; ein Feld im Spiel sind 3,3 m. Die Häuser haben die Grundflächen der Häuser im Spiel (gut 2,5 bis
# 5,5 m), Türen und Traufen in Menschengröße.
GEGENDEN = {
    'england': {
        'kate': dict(L=4.4, D=3.3, H=2.3, wall='lehm', roof='stroh', form='walm', pitch=48, over=0.32, thick=0.3, sockel='bruchstein', tuerx=-0.7, fenster=[1.1], rauch='stroh', rauchx=0.5),
        'langhaus': dict(L=5.4, D=3.1, H=2.3, wall='bruchstein', roof='stroh', form='sattel', pitch=47, over=0.32, thick=0.3, tuerx=-1.2, fenster=[1.4], rauch='bruchstein', rauchx=-1.6),
        'fachwerkhaus': dict(L=4.6, D=3.6, H=2.6, wall='putz', roof='schindel', form='sattel', pitch=45, over=0.35, thick=0.12, sockel='bruchstein', fachwerk=True, tuerx=-0.2, fenster=[-1.5, 1.4], rauch='holz', rauchx=1.0),
        'steinhaus': dict(L=4.4, D=3.4, H=4.4, wall='quader', roof='steinplatten', form='sattel', pitch=40, over=0.22, thick=0.14, fenster=[-1.3, 1.3], fensterz=2.9, tuerx=0.0),
    },
    'nord': {
        'hallenhaus': dict(L=5.6, D=4.2, H=2.3, wall='lehm', roof='reet', form='kruppelwalm', pitch=48, over=0.35, thick=0.4, sockel='granit', fachwerk=True, tuerbreite=0.9, tuerx=-1.8, tor_giebel=(1.7, 1.9), fenster=[0.4, 1.9], fensterz=1.1),
        'kate': dict(L=4.2, D=3.3, H=2.3, wall='lehm', roof='reet', form='kruppelwalm', pitch=50, over=0.32, thick=0.35, sockel='granit', fachwerk=True, tuerx=-0.8, fenster=[1.0], fensterz=1.1),
        'speicher': dict(L=3.0, D=2.8, H=2.4, wall='holz', roof='reet', form='walm', pitch=50, over=0.3, thick=0.3, sockel='granit', tuerbreite=0.8),
        'backsteinhaus': dict(L=4.6, D=3.6, H=4.4, wall='backstein', roof='reet', form='sattel', pitch=50, over=0.3, thick=0.3, fenster=[-1.3, 1.3], fensterz=2.9),
    },
    'italien': {
        'casa': dict(L=4.6, D=3.4, H=4.0, wall='bruchstein', roof='rundziegel', form='sattel', pitch=20, over=0.3, thick=0.12, fenster=[-1.4, 1.4], fensterz=2.6),
        'casa_putz': dict(L=4.2, D=3.4, H=3.6, wall='kalk', roof='rundziegel', form='walm', pitch=20, over=0.35, thick=0.12, sockel='kalkstein', fenster=[-1.2, 1.2], fensterz=2.3),
        'backsteinhaus': dict(L=5.0, D=3.6, H=4.8, wall='backstein', roof='rundziegel', form='sattel', pitch=22, over=0.3, thick=0.12, fenster=[-1.6, 0.2, 1.7], fensterz=3.2, tuerx=-0.8),
        'turm': dict(turm=True, L=3.0, D=3.0, H=13.0, wall='kalkstein', roof='rundziegel', pitch=18, schlitze=[5.0, 8.0, 10.5]),
    },
    # Wales: kleine Häuser auf Steinsockel, Flechtwerk, Stroh und Grassoden
    'wales': {
        'kate': dict(L=4.2, D=3.2, H=2.2, wall='bruchstein', roof='stroh', form='walm', pitch=48, over=0.3, thick=0.3, tuerx=-0.6, fenster=[1.0], rauch='bruchstein', rauchx=0.4),
        'langhaus': dict(L=5.4, D=3.0, H=2.2, wall='bruchstein', roof='grassode', form='sattel', pitch=40, over=0.3, thick=0.3, tuerx=-1.3, fenster=[1.3]),
        'huette': dict(L=3.6, D=3.0, H=2.2, wall='flechtwerk', roof='stroh', form='walm', pitch=50, over=0.3, thick=0.3, sockel='bruchstein', tuerx=-0.4),
    },
    # Schottland: niedrige Steinhäuser mit dicken Mauern, Heidedach mit Steinen beschwert
    'schottland': {
        'blackhouse': dict(L=5.6, D=3.4, H=2.2, wall='bruchstein', roof='heide', form='walm', pitch=42, over=0.25, thick=0.45, steine=True, tuerx=-1.4, fenster=[1.6]),
        'kate': dict(L=4.2, D=3.2, H=2.2, wall='bruchstein', roof='heide', form='sattel', pitch=45, over=0.25, thick=0.4, steine=True, tuerx=-0.5, rauch='bruchstein', rauchx=1.6),
        'steinhaus': dict(L=4.4, D=3.4, H=4.2, wall='granit', roof='schiefer', form='sattel', pitch=45, over=0.22, thick=0.14, fenster=[-1.3, 1.3], fensterz=2.8),
    },
    # Irland: Rundhäuser aus Flechtwerk, Katen, steinerne Oratorien mit steilem Steindach
    'irland': {
        'rundhaus': dict(rund=True, R=1.9, L=3.8, D=3.8, H=2.0, wall='flechtwerk', roof='stroh', pitch=46, over=0.35, thick=0.35),
        'kate': dict(L=4.4, D=3.2, H=2.2, wall='lehm', roof='stroh', form='walm', pitch=48, over=0.32, thick=0.35, tuerx=-0.6, fenster=[1.1], rauch='stroh', rauchx=0.5),
        'oratorium': dict(L=3.6, D=2.8, H=1.2, wall='bruchstein', roof='steinplatten', form='sattel', pitch=62, over=0.1, thick=0.3, tuer=False, tor_giebel=(0.8, 1.6)),
    },
    # Normandie und Frankreich: Fachwerk mit steilem Stroh, Steinhäuser aus hellem Kalkstein mit Schiefer, Flachziegel
    'frankreich': {
        'fachwerkhaus': dict(L=4.8, D=3.6, H=2.6, wall='putz', roof='stroh', form='walm', pitch=55, over=0.35, thick=0.3, sockel='bruchstein', fachwerk=True, tuerx=-0.4, fenster=[-1.6, 1.4], rauch='bruchstein', rauchx=1.2),
        'steinhaus': dict(L=4.4, D=3.6, H=4.4, wall='quader', roof='schiefer', form='sattel', pitch=52, over=0.2, thick=0.14, fenster=[-1.3, 1.3], fensterz=2.9),
        'stadthaus': dict(L=4.2, D=3.4, H=4.6, wall='putz', roof='flachziegel', form='sattel', pitch=55, over=0.25, thick=0.14, sockel='kalkstein', fachwerk=True, fenster=[-1.2, 1.2], fensterz=3.0),
    },
    # Anjou, Poitou, Aquitanien: heller Tuffstein mit Schiefer an der Loire, im Süden gekalkt mit flachen Rundziegeln
    'aquitanien': {
        'tuffhaus': dict(L=4.6, D=3.6, H=3.6, wall='tuff', roof='schiefer', form='sattel', pitch=52, over=0.22, thick=0.14, fenster=[-1.3, 1.3], fensterz=2.3),
        'hof': dict(L=5.4, D=3.8, H=3.2, wall='kalk', roof='rundziegel', form='sattel', pitch=20, over=0.35, thick=0.12, sockel='kalkstein', tuerx=-1.2, fenster=[0.6, 1.9], fensterz=2.0),
        'bauernhaus': dict(L=4.4, D=3.4, H=3.0, wall='bruchstein', roof='rundziegel', form='walm', pitch=20, over=0.35, thick=0.12, tuerx=-0.5, fenster=[1.2], fensterz=1.8),
    },
    # Toulouse und Provence: rosa Backstein, heller Kalkstein, flache Dächer mit römischen Rundziegeln
    'okzitanien': {
        'backsteinhaus': dict(L=4.8, D=3.6, H=4.6, wall='backstein_rosa', roof='rundziegel', form='sattel', pitch=18, over=0.3, thick=0.12, fenster=[-1.5, 0.2, 1.6], fensterz=3.1, tuerx=-0.7),
        'kalksteinhaus': dict(L=4.4, D=3.4, H=4.0, wall='kalkstein', roof='rundziegel', form='pult', pitch=16, over=0.3, thick=0.12, fenster=[-1.3, 1.3], fensterz=2.6),
        'dorfhaus': dict(L=4.0, D=3.4, H=4.2, wall='bruchstein', roof='rundziegel', form='sattel', pitch=18, over=0.3, thick=0.12, fenster=[1.1], fensterz=2.8, tuerx=-0.6),
    },
    # Rheinland und Mosel: Fachwerk und Steinhäuser aus rotem Sandstein, Schiefer
    'rheinland': {
        'fachwerkhaus': dict(L=4.6, D=3.6, H=3.6, wall='putz', roof='schiefer', form='sattel', pitch=55, over=0.25, thick=0.14, sockel='sandstein_rot', fachwerk=True, fenster=[-1.4, 1.4], fensterz=2.3),
        'steinhaus': dict(L=4.4, D=3.6, H=4.6, wall='sandstein_rot', roof='schiefer', form='sattel', pitch=52, over=0.2, thick=0.14, fenster=[-1.3, 1.3], fensterz=3.0),
        'winzerhaus': dict(L=4.2, D=3.4, H=3.2, wall='kalk', roof='schiefer', form='kruppelwalm', pitch=52, over=0.25, thick=0.14, sockel='bruchstein', fenster=[1.2], fensterz=2.0, tuerx=-0.6),
    },
    # Süddeutschland, Österreich, Schweiz: Blockbau auf Steinsockel, flache Legschindeldächer mit Steinen, Ständerbau
    'alpen': {
        'blockhaus': dict(L=4.8, D=4.0, H=3.0, wall='block', roof='schindel', form='sattel', pitch=24, over=0.6, thick=0.14, sockel='bruchstein', steine=True, fenster=[-1.4, 1.4], fensterz=1.8, tuerx=-0.3),
        'staenderhaus': dict(L=4.6, D=3.6, H=2.8, wall='putz', roof='schindel', form='sattel', pitch=48, over=0.35, thick=0.14, sockel='bruchstein', fachwerk=True, fenster=[-1.5, 1.4], tuerx=-0.2),
        'steinhaus': dict(L=4.2, D=3.6, H=3.8, wall='bruchstein', roof='schindel', form='sattel', pitch=26, over=0.45, thick=0.14, steine=True, fenster=[-1.2, 1.2], fensterz=2.5),
    },
    # Osten (Elbe und Oder, Polen, Prußen): Blockhäuser mit Stroh oder Schindeln, Katen aus Flechtwerk
    'osten': {
        'blockhaus': dict(L=4.6, D=3.6, H=2.4, wall='block', roof='stroh', form='walm', pitch=48, over=0.35, thick=0.3, tuerx=-0.6, fenster=[1.2], fensterz=1.2),
        'blockhaus_schindel': dict(L=4.4, D=3.4, H=2.5, wall='block', roof='schindel', form='sattel', pitch=46, over=0.3, thick=0.12, tuerx=-0.4, fenster=[1.2], fensterz=1.3),
        'kate': dict(L=4.0, D=3.2, H=2.2, wall='flechtwerk', roof='stroh', form='walm', pitch=50, over=0.3, thick=0.3, sockel='bruchstein', tuerx=-0.5),
    },
    # Schweden und Norwegen: Blockhäuser mit Grassoden, Speicher auf Stelzen (Stabbur)
    'skandinavien': {
        'blockhaus': dict(L=4.8, D=3.8, H=2.4, wall='block', roof='grassode', form='sattel', pitch=30, over=0.4, thick=0.3, sockel='granit', tuerx=-0.6, fenster=[1.3], fensterz=1.2),
        'stabbur': dict(L=3.0, D=2.8, H=2.0, wall='block', roof='grassode', form='sattel', pitch=32, over=0.45, thick=0.3, stelzen=0.9, tuerbreite=0.8),
        'langhaus': dict(L=5.6, D=3.6, H=2.2, wall='holz', roof='grassode', form='sattel', pitch=30, over=0.35, thick=0.3, sockel='granit', tuerx=-1.6, fenster=[1.4], fensterz=1.2),
    },
    # Ungarn: halb eingetiefte Grubenhäuser, Lehmhäuser mit Schilfdach, gekalkte Häuser
    'ungarn': {
        'grubenhaus': dict(L=4.0, D=3.4, H=0.6, wall='lehm', roof='schilf', form='sattel', pitch=55, over=0.25, thick=0.3, tuer=False, tor_giebel=(1.0, 1.6)),
        'lehmhaus': dict(L=4.8, D=3.4, H=2.3, wall='lehm', roof='schilf', form='walm', pitch=48, over=0.35, thick=0.35, tuerx=-0.8, fenster=[1.2], fensterz=1.2),
        'steinhaus': dict(L=4.4, D=3.4, H=3.0, wall='kalk', roof='schindel', form='sattel', pitch=46, over=0.3, thick=0.14, sockel='bruchstein', fenster=[-1.3, 1.3], fensterz=1.8),
    },
    # Sizilien und Süditalien: gekalkt, flach mit Brüstung, Innenhof, flache Rundziegel
    'sizilien': {
        'kalkhaus': dict(L=4.6, D=3.6, H=3.4, wall='kalk', roof='kalk', form='flach', over=0.0, thick=0.15, bruestung=0.45, fenster=[-1.3, 1.3], fensterz=2.2),
        'steinhaus': dict(L=4.4, D=3.4, H=3.8, wall='kalkstein', roof='rundziegel', form='sattel', pitch=15, over=0.3, thick=0.12, fenster=[-1.3, 1.3], fensterz=2.6),
        'hofhaus': dict(L=5.2, D=3.8, H=3.6, wall='kalk', roof='rundziegel', form='pult', pitch=14, over=0.3, thick=0.12, sockel='kalkstein', fenster=[0.5, 1.8], fensterz=2.4, tuerx=-1.2),
    },
    # Kastilien und León: Stampflehm und Lehmziegel auf der Hochebene, rote Hohlziegel
    'kastilien': {
        'lehmhaus': dict(L=4.8, D=3.6, H=2.8, wall='stampflehm', roof='rundziegel', form='sattel', pitch=20, over=0.35, thick=0.12, sockel='bruchstein', tuerx=-0.6, fenster=[1.4], fensterz=1.7),
        'lehmziegelhaus': dict(L=4.4, D=3.4, H=3.0, wall='lehmziegel', roof='rundziegel', form='walm', pitch=20, over=0.35, thick=0.12, fenster=[-1.2, 1.2], fensterz=1.9),
        'steinhaus': dict(L=4.4, D=3.6, H=3.8, wall='bruchstein', roof='rundziegel', form='sattel', pitch=20, over=0.3, thick=0.12, fenster=[-1.3, 1.3], fensterz=2.5),
    },
    # Aragón und Navarra: Steinhäuser der Pyrenäen mit steilem Schiefer, im Tal Kalkstein mit Rundziegeln
    'aragon': {
        'pyrenaeenhaus': dict(L=4.6, D=3.8, H=3.6, wall='bruchstein', roof='schiefer', form='sattel', pitch=50, over=0.25, thick=0.14, fenster=[-1.3, 1.3], fensterz=2.4, rauch='bruchstein', rauchx=1.4),
        'steinhaus': dict(L=4.4, D=3.4, H=3.8, wall='kalkstein', roof='rundziegel', form='sattel', pitch=20, over=0.3, thick=0.12, fenster=[-1.3, 1.3], fensterz=2.5),
        'turmhaus': dict(L=3.6, D=3.4, H=5.6, wall='bruchstein', roof='schiefer', form='walm', pitch=45, over=0.2, thick=0.14, fenster=[-0.9, 0.9], fensterz=3.8),
    },
    # Portugal: Granit im Norden, gekalkte Häuser im Süden, Rundziegel
    'portugal': {
        'granithaus': dict(L=4.6, D=3.6, H=3.4, wall='granit', roof='rundziegel', form='sattel', pitch=22, over=0.3, thick=0.12, fenster=[-1.3, 1.3], fensterz=2.2),
        'kalkhaus': dict(L=4.4, D=3.4, H=3.0, wall='kalk', roof='rundziegel', form='walm', pitch=20, over=0.35, thick=0.12, sockel='granit', tuerx=-0.5, fenster=[1.2], fensterz=1.8),
    },
    # al-Andalus: weiß gekalkt, Stampflehm, flache Dächer mit Brüstung (Dachterrassen)
    'andalus': {
        'hofhaus': dict(L=5.2, D=4.0, H=3.6, wall='kalk', roof='kalk', form='flach', over=0.0, thick=0.15, bruestung=0.5, fenster=[-1.6, 1.6], fensterz=2.4),
        'lehmhaus': dict(L=4.4, D=3.6, H=3.2, wall='stampflehm', roof='stampflehm', form='flach', over=0.0, thick=0.15, bruestung=0.4, fenster=[1.3], fensterz=2.0, tuerx=-0.6),
        'ziegelhaus': dict(L=4.4, D=3.4, H=3.4, wall='kalk', roof='rundziegel', form='walm', pitch=18, over=0.3, thick=0.12, fenster=[-1.2, 1.2], fensterz=2.2),
    },
    # Korsika: Granit und Steinplatten, hohe schmale Häuser
    'korsika': {
        'granithaus': dict(L=4.0, D=3.4, H=4.8, wall='granit', roof='steinplatten', form='sattel', pitch=28, over=0.2, thick=0.14, fenster=[-1.1, 1.1], fensterz=3.2),
        'kate': dict(L=4.2, D=3.2, H=2.6, wall='granit', roof='steinplatten', form='sattel', pitch=26, over=0.25, thick=0.14, tuerx=-0.6, fenster=[1.2], fensterz=1.5),
    },
}

# Stadthäuser und Läden: zwei Geschosse an Markt und Hauptstraßen, im Erdgeschoss die Verkaufsöffnung zur Straße. Ohne
# Hausrat und Garten (die Häuser stehen Wand an Wand). Grundflächen fast quadratisch wie die Häuserzeilen im Spiel.
_S = dict(kram=False, garten=False)
_FW = dict(_S, wall='putz', fachwerk=True)
STADT = {
    # England: Fachwerk mit Schindeldach, zwei Läden beiderseits der Tür (Tuch, Leder)
    'england': {
        'stadthaus': dict(_FW, L=4.6, D=3.8, H=5.0, roof='schindel', form='sattel', pitch=50, over=0.3, thick=0.12, sockel='bruchstein', tuerx=-1.53, tuerbreite=0.95,
                          fenster=[0.0, 1.53], fensterz=1.1, fenster2=[-1.53, 0.0, 1.53], fensterz2=3.3, fenster_seite=[-0.95, 0.95], fenster_seite2=[-0.95, 0.95]),
        'laden': dict(_FW, L=4.6, D=3.8, H=4.8, roof='schindel', form='sattel', pitch=50, over=0.3, thick=0.12, sockel='bruchstein', tuerx=0.0, tuerbreite=0.9,
                      fenster2=[-1.53, 0.0, 1.53], fensterz2=3.2, fenster_seite=[-0.95, 0.95],
                      laden=[dict(u0=-2.14, u1=-0.93, ware='tuch'), dict(u0=0.93, u1=2.14, ware='leder', seed=2)]),
    },
    # Norden (Lübeck, Schleswig, Ripen): Dielenhaus mit dem Giebel zur Straße, großes Tor zur Diele
    'nord': {
        'stadthaus': dict(_FW, L=4.8, D=4.2, H=4.6, roof='reet', form='sattel', pitch=52, over=0.35, thick=0.35, sockel='granit', giebel_vorn=True,
                          tuer_seite='r', tuerx=0.0, tuerbreite=1.2, tuerhoehe=2.3, fenster_seite=[-1.4, 1.4], fensterz=1.2,
                          fenster_seite2=[-1.4, 0.0, 1.4], fensterz2=3.1, fenster_h=[-1.6, 0.0, 1.6], fenster_h2=[-1.6, 0.0, 1.6]),
        'laden': dict(_FW, L=4.8, D=4.2, H=4.6, roof='schindel', form='sattel', pitch=52, over=0.3, thick=0.12, sockel='granit', giebel_vorn=True,
                      tuer_seite='r', tuerx=0.0, tuerbreite=0.9, fenster_seite2=[-1.4, 0.0, 1.4], fensterz2=3.1, fenster_h=[-1.6, 1.6], fensterz=1.2,
                      fenster_h2=[-1.6, 0.0, 1.6], laden=[dict(seite='r', u0=-1.98, u1=-0.82, ware='fisch'), dict(seite='r', u0=0.82, u1=1.98, ware='tuch', seed=3)]),
    },
    # Oberitalien: Backsteinhaus mit drei Fensterachsen, Bottega aus Hausteinen mit zwei Bögen zur Straße
    'italien': {
        'stadthaus': dict(_S, L=4.4, D=3.8, H=6.0, wall='backstein', roof='rundziegel', form='sattel', pitch=20, over=0.35, thick=0.12, tuerx=-1.2,
                          fenster=[0.6], fensterz=1.4, fenster2=[-1.2, 0.0, 1.2], fensterz2=3.6, fenster_seite=[-0.8, 0.8], fenster_seite2=[-0.8, 0.8]),
        'laden': dict(_S, L=4.6, D=3.8, H=5.6, wall='quader', roof='rundziegel', form='sattel', pitch=20, over=0.35, thick=0.12, tuerx=0.0, tuerbreite=0.8,
                      fenster2=[-1.4, 0.0, 1.4], fensterz2=3.5, fenster_seite=[-0.8, 0.8],
                      laden=[dict(art='bogen', u0=-1.9, u1=-0.7, ware='toepfer'), dict(art='bogen', u0=0.7, u1=1.9, ware='tuch', seed=2)]),
    },
    'wales': {
        'laden': dict(_S, L=4.4, D=3.4, H=2.6, wall='bruchstein', roof='stroh', form='walm', pitch=48, over=0.3, thick=0.3, tuerx=1.3,
                      laden=dict(u0=-1.62, u1=0.2, ware='gemuese', z1=1.95)),
    },
    'schottland': {
        'laden': dict(_S, L=4.4, D=3.4, H=2.5, wall='bruchstein', roof='heide', form='sattel', pitch=45, over=0.25, thick=0.4, steine=True, tuerx=1.3,
                      laden=dict(u0=-1.62, u1=0.2, ware='fisch', z1=1.9)),
    },
    # Dublin: Pfostenhäuser mit Flechtwerk, Häute und Leder als Ware
    'irland': {
        'laden': dict(_S, L=4.4, D=3.4, H=2.4, wall='flechtwerk', roof='stroh', form='walm', pitch=48, over=0.32, thick=0.3, sockel='bruchstein', tuerx=1.3,
                      laden=dict(u0=-1.7, u1=0.2, ware='leder', z1=1.85)),
    },
    'frankreich': {
        'laden': dict(_FW, L=4.6, D=3.6, H=4.8, roof='flachziegel', form='sattel', pitch=55, over=0.25, thick=0.14, sockel='kalkstein', tuerx=0.0, tuerbreite=0.9,
                      fenster2=[-1.53, 0.0, 1.53], fensterz2=3.2, fenster_seite=[-0.9, 0.9],
                      laden=[dict(u0=-2.14, u1=-0.93, ware='brot'), dict(u0=0.93, u1=2.14, ware='tuch', seed=4)]),
    },
    # Poitou, Bordeaux: Tuffstein und Schiefer, Weinladen mit Bögen
    'aquitanien': {
        'stadthaus': dict(_S, L=4.6, D=3.8, H=5.2, wall='tuff', roof='schiefer', form='sattel', pitch=50, over=0.22, thick=0.14, tuerx=-1.4,
                          fenster=[0.4, 1.6], fensterz=1.3, fenster2=[-1.5, 0.0, 1.5], fensterz2=3.4, fenster_seite=[-0.8, 0.8], fenster_seite2=[-0.8, 0.8]),
        'laden': dict(_S, L=4.6, D=3.8, H=5.0, wall='tuff', roof='schiefer', form='sattel', pitch=50, over=0.22, thick=0.14, tuerx=1.65, tuerbreite=0.8,
                      fenster2=[-1.5, 0.0, 1.5], fensterz2=3.3, fenster_seite=[-0.8, 0.8],
                      laden=[dict(art='bogen', u0=-2.0, u1=-0.8, ware='wein'), dict(art='bogen', u0=-0.3, u1=0.9, ware='gemuese', seed=2)]),
    },
    # Toulouse, Montpellier: rosa Backstein mit hellen Bogensteinen, Gewürzhandel
    'okzitanien': {
        'stadthaus': dict(_S, L=4.6, D=3.8, H=5.6, wall='backstein_rosa', roof='rundziegel', form='sattel', pitch=18, over=0.3, thick=0.12, tuerx=-1.4,
                          fenster=[0.4, 1.5], fensterz=1.4, fenster2=[-1.5, 0.0, 1.5], fensterz2=3.6, fenster_seite=[-0.8, 0.8], fenster_seite2=[-0.8, 0.8]),
        'laden': dict(_S, L=4.6, D=3.8, H=5.2, wall='backstein_rosa', roof='rundziegel', form='sattel', pitch=18, over=0.3, thick=0.12, tuerx=1.65, tuerbreite=0.8,
                      fenster2=[-1.5, 0.0, 1.5], fensterz2=3.4, fenster_seite=[-0.8, 0.8],
                      laden=[dict(art='bogen', u0=-2.0, u1=-0.8, ware='gewuerz'), dict(art='bogen', u0=-0.3, u1=0.9, ware='tuch', seed=1)]),
    },
    # Köln, Mainz: romanisches Steinhaus aus rotem Sandstein mit Kamin, Fachwerkladen mit Wein
    'rheinland': {
        'stadthaus': dict(_S, L=4.6, D=3.8, H=5.6, wall='sandstein_rot', roof='schiefer', form='sattel', pitch=52, over=0.2, thick=0.14, tuerx=-1.4,
                          fenster=[0.4, 1.6], fensterz=1.3, fenster2=[-1.5, 0.0, 1.5], fensterz2=3.6, fenster_seite=[-0.8, 0.8], fenster_seite2=[-0.8, 0.8],
                          rauch='sandstein_rot', rauchx=1.3),
        'laden': dict(_FW, L=4.6, D=3.8, H=4.8, roof='schiefer', form='sattel', pitch=55, over=0.25, thick=0.14, sockel='sandstein_rot', tuerx=0.0, tuerbreite=0.9,
                      fenster2=[-1.53, 0.0, 1.53], fensterz2=3.2, fenster_seite=[-0.95, 0.95],
                      laden=[dict(u0=-2.14, u1=-0.93, ware='wein'), dict(u0=0.93, u1=2.14, ware='gemuese', seed=2)]),
    },
    'alpen': {
        'laden': dict(_S, L=4.6, D=3.8, H=4.2, wall='bruchstein', roof='schindel', form='sattel', pitch=26, over=0.45, thick=0.14, steine=True, tuerx=0.0, tuerbreite=0.9,
                      fenster2=[-1.5, 1.5], fensterz2=2.9, fenster_seite=[0.0],
                      laden=[dict(u0=-1.8, u1=-0.7, ware='kaese'), dict(u0=0.7, u1=1.8, ware='leder', seed=1)]),
    },
    # Krakau, Breslau: Blockbau, Salz aus Wieliczka
    'osten': {
        'laden': dict(_S, L=4.6, D=3.6, H=2.8, wall='block', roof='schindel', form='sattel', pitch=46, over=0.3, thick=0.12, tuerx=0.0, tuerbreite=0.9,
                      laden=[dict(u0=-1.9, u1=-0.7, ware='salz'), dict(u0=0.7, u1=1.9, ware='gemuese', seed=1)]),
    },
    # Bergen, Sigtuna: Blockbauten mit dem Giebel zur Gasse, Stockfisch
    'skandinavien': {
        'stadthaus': dict(_S, L=5.0, D=4.2, H=4.6, wall='block', roof='grassode', form='sattel', pitch=32, over=0.4, thick=0.3, sockel='granit', giebel_vorn=True,
                          tuer_seite='r', tuerx=-1.2, fenster_seite=[0.9], fensterz=1.2, fenster_seite2=[-1.0, 1.0], fensterz2=3.1,
                          fenster_h=[-1.5, 0.0, 1.5], fenster_h2=[-1.5, 0.0, 1.5]),
        'laden': dict(_S, L=4.6, D=4.0, H=2.8, wall='block', roof='grassode', form='sattel', pitch=32, over=0.4, thick=0.3, sockel='granit', giebel_vorn=True,
                      tuer_seite='r', tuerx=1.2, tuerbreite=0.9, fenster_h=[-1.2, 1.2], fensterz=1.2,
                      laden=dict(seite='r', u0=-1.8, u1=0.2, ware='fisch')),
    },
    'ungarn': {
        'laden': dict(_S, L=4.6, D=3.6, H=3.0, wall='kalk', roof='schindel', form='sattel', pitch=46, over=0.3, thick=0.14, sockel='bruchstein', tuerx=0.0, tuerbreite=0.9,
                      laden=[dict(u0=-1.8, u1=-0.7, ware='gemuese'), dict(u0=0.7, u1=1.8, ware='leder', seed=1)]),
    },
    # Palermo: Kalkstein mit flachem Dach, Läden im Suq mit Bögen, Bitterorangen und Gewürze
    'sizilien': {
        'stadthaus': dict(_S, L=4.6, D=3.8, H=5.4, wall='kalkstein', roof='kalk', form='flach', over=0.0, thick=0.15, bruestung=0.5, tuerx=-1.4,
                          fenster=[0.4, 1.6], fensterz=1.4, fenster2=[-1.5, 0.0, 1.5], fensterz2=3.5, fenster_seite=[-0.8, 0.8], fenster_seite2=[-0.8, 0.8]),
        'laden': dict(_S, L=4.6, D=3.6, H=3.4, wall='kalk', roof='kalk', form='flach', over=0.0, thick=0.15, bruestung=0.45, ecken=False, tuerx=0.0, tuerbreite=0.75,
                      laden=[dict(art='bogen', u0=-2.0, u1=-0.75, ware='suedfrucht', tuch='tuch_rot'), dict(art='bogen', u0=0.75, u1=2.0, ware='gewuerz', tuch='leinen', seed=2)]),
    },
    # Burgos, Toledo: Lehmziegel, Läden unter einem Vordach auf Holzpfosten
    'kastilien': {
        'stadthaus': dict(_S, L=4.6, D=3.8, H=5.0, wall='lehmziegel', roof='rundziegel', form='sattel', pitch=20, over=0.35, thick=0.12, sockel='bruchstein', tuerx=-1.4,
                          fenster=[0.5, 1.6], fensterz=1.3, fenster2=[-1.5, 0.0, 1.5], fensterz2=3.4, fenster_seite=[-0.8, 0.8], fenster_seite2=[-0.8, 0.8]),
        'laden': dict(_S, L=4.6, D=3.8, H=4.6, wall='lehmziegel', roof='rundziegel', form='sattel', pitch=20, over=0.35, thick=0.12, sockel='bruchstein', tuerx=0.0, tuerbreite=0.9,
                      fenster2=[-1.4, 1.4], fensterz2=3.4, vordach=dict(tiefe=1.4, z=2.75, m='rundziegel'),
                      laden=[dict(u0=-1.9, u1=-0.7, ware='toepfer'), dict(u0=0.7, u1=1.9, ware='gemuese', seed=1)]),
    },
    'aragon': {
        'laden': dict(_S, L=4.6, D=3.8, H=4.8, wall='kalkstein', roof='rundziegel', form='sattel', pitch=20, over=0.3, thick=0.12, ecken=False, tuerx=0.0, tuerbreite=0.75,
                      fenster2=[-1.5, 1.5], fensterz2=3.3, fenster_seite=[0.0],
                      laden=[dict(art='bogen', u0=-2.0, u1=-0.75, ware='wein'), dict(art='bogen', u0=0.75, u1=2.0, ware='gemuese', seed=3)]),
    },
    # Lissabon, Porto: gekalkt auf Granitsockel, Fisch und Salz
    'portugal': {
        'laden': dict(_S, L=4.6, D=3.6, H=3.4, wall='kalk', roof='rundziegel', form='walm', pitch=20, over=0.35, thick=0.12, sockel='granit', ecken=False, tuerx=0.0, tuerbreite=0.75,
                      laden=[dict(art='bogen', u0=-2.0, u1=-0.75, ware='fisch', rand='granit'), dict(art='bogen', u0=0.75, u1=2.0, ware='salz', rand='granit', seed=1)]),
    },
    # Suq in Sevilla und Córdoba: kleine Läden ohne Wohnung, Hufeisenbögen, Schilfmatten als Sonnendach
    'andalus': {
        'laden': dict(_S, L=4.8, D=3.2, H=3.0, wall='kalk', roof='kalk', form='flach', over=0.0, thick=0.15, bruestung=0.35, ecken=False, tuer=False, fenster_seite=[],
                      laden=[dict(art='bogen', hufeisen=True, u0=-2.15, u1=-1.0, ware='gewuerz', tuch='schilf', rand='lehmziegel'),
                             dict(art='bogen', hufeisen=True, u0=-0.58, u1=0.58, ware='tuch', tuch='schilf', rand='lehmziegel', seed=2),
                             dict(art='bogen', hufeisen=True, u0=1.0, u1=2.15, ware='toepfer', tuch='schilf', rand='lehmziegel')]),
    },
    'korsika': {
        'laden': dict(_S, L=4.4, D=3.6, H=4.6, wall='granit', roof='steinplatten', form='sattel', pitch=28, over=0.2, thick=0.14, ecken=False, tuerx=0.0, tuerbreite=0.75,
                      fenster2=[-1.3, 1.3], fensterz2=3.3,
                      laden=[dict(art='bogen', u0=-1.9, u1=-0.75, ware='kaese', rand='granit'), dict(art='bogen', u0=0.75, u1=1.9, ware='obst', rand='granit', seed=1)]),
    },
}
for _g, _d in STADT.items(): GEGENDEN[_g].update(_d)

# Wirtshaus und Schmiede je Gegend (seit 0.8.39, statt der Meshy-Taverne und -Schmiede): aus einem Haus der Gegend
# abgeleitet. Das Wirtshaus ist größer, hat ein Schild am eisernen Ausleger mit dem Bierbusch (Kranz aus Zweigen),
# davor Tisch und Bänke, am Giebel Fässer. Die Schmiede hat am rechten Giebel ein offenes Vordach mit Esse, Blasebalg,
# Amboss auf dem Block und Löschtrog.
WIRT = {'england': 'fachwerkhaus', 'nord': 'backsteinhaus', 'italien': 'casa', 'wales': 'langhaus', 'schottland': 'steinhaus',
        'irland': 'kate', 'frankreich': 'stadthaus', 'aquitanien': 'stadthaus', 'okzitanien': 'stadthaus', 'rheinland': 'fachwerkhaus',
        'alpen': 'staenderhaus', 'osten': 'blockhaus_schindel', 'skandinavien': 'blockhaus', 'ungarn': 'steinhaus', 'sizilien': 'kalkhaus',
        'kastilien': 'stadthaus', 'aragon': 'steinhaus', 'portugal': 'granithaus', 'andalus': 'ziegelhaus', 'korsika': 'granithaus'}
SCHMIED = {'england': 'langhaus', 'nord': 'kate', 'italien': 'casa', 'wales': 'kate', 'schottland': 'kate', 'irland': 'kate',
           'frankreich': 'fachwerkhaus', 'aquitanien': 'bauernhaus', 'okzitanien': 'dorfhaus', 'rheinland': 'winzerhaus',
           'alpen': 'blockhaus', 'osten': 'blockhaus', 'skandinavien': 'blockhaus', 'ungarn': 'lehmhaus', 'sizilien': 'steinhaus',
           'kastilien': 'lehmhaus', 'aragon': 'pyrenaeenhaus', 'portugal': 'granithaus', 'andalus': 'lehmhaus', 'korsika': 'kate'}
_OHNE = ('laden', 'laeden', 'vordach', 'giebel_vorn', 'stelzen', 'turm', 'rund', 'tor_giebel', 'rauch', 'rauchx')
for _g in GEGENDEN:
    _b = {k: v for k, v in GEGENDEN[_g][WIRT[_g]].items() if k not in _OHNE}
    _l = _b['L'] + 1.4
    GEGENDEN[_g]['taverne'] = dict(_b, L=_l, tuerx=-0.4, fenster=[-_l / 2 + 0.8, 1.2], wirtshaus=True, kram=False)
    _b = {k: v for k, v in GEGENDEN[_g][SCHMIED[_g]].items() if k not in _OHNE}
    _l = min(_b['L'], 4.4)
    GEGENDEN[_g]['schmiede'] = dict(_b, L=_l, tuerx=-0.6, fenster=[-_l / 2 + 0.7], schmiede=True, kram=False)

_mat_basis = mat
def mat(kind):
    """Zusätzliche Stoffe für Wirtshaus und Schmiede: Glut der Esse (leuchtend), Laub des Bierbuschs, bemaltes Schild."""
    if kind in MATS: return MATS[kind]
    if kind == 'glut':
        m, nt, bsdf, uv = node_mat(kind)
        bsdf.inputs['Base Color'].default_value = (0.9, 0.3, 0.05, 1)
        bsdf.inputs['Emission Color'].default_value = (1.0, 0.35, 0.05, 1); bsdf.inputs['Emission Strength'].default_value = 6.0
    elif kind == 'laub':
        m, nt, bsdf, uv = node_mat(kind)
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 18; n.inputs['Detail'].default_value = 4
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        nt.links.new(ramp(nt, n.outputs['Fac'], [(0.35, (0.16, 0.24, 0.09)), (0.7, (0.30, 0.42, 0.16))]), bsdf.inputs['Base Color'])
        bump(nt, bsdf, n.outputs['Fac'], 0.8, 0.03); bsdf.inputs['Roughness'].default_value = 0.85
    elif kind == 'schildfarbe':
        m, nt, bsdf, uv = node_mat(kind)
        bsdf.inputs['Base Color'].default_value = (*L((0.55, 0.12, 0.08)), 1); bsdf.inputs['Roughness'].default_value = 0.7
    else:
        return _mat_basis(kind)
    MATS[kind] = m
    return m

def fass(x, y, z=0.0, liegend=False):
    rot = (math.pi / 2, 0, 0) if liegend else (0, 0, 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.26, depth=0.72, location=(x, y, z + (0.27 if liegend else 0.36)), rotation=rot)
    bpy.context.active_object.data.materials.append(mat('holz'))
    for d in (-0.21, 0.21):
        loc = (x, y + d, z + 0.27) if liegend else (x, y, z + 0.36 + d)
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.272, depth=0.05, location=loc, rotation=rot)
        bpy.context.active_object.data.materials.append(mat('eisen'))

def wirtshaus(spec):
    L, D, H = spec['L'], spec['D'], spec['H']
    x0, x1, y0, y1 = -L / 2, L / 2, -D / 2, D / 2
    K = Mesh('wirtshaus')
    # Ausleger mit Schild und Bierbusch vorn rechts unter der Traufe
    sx, zb = x1 - 0.6, min(H - 0.25, 2.95)
    box(K, sx, y0 - 0.45, zb, 0.06, 0.9, 0.06, 'eisen')
    for o in (-0.02, 0.02):
        K.quad([(sx + o, y0, zb - 0.5), (sx + o, y0, zb - 0.44), (sx + o, y0 - 0.6, zb + 0.02), (sx + o, y0 - 0.6, zb - 0.04)], [(0, 0), (0.06, 0), (0.06, 0.8), (0, 0.8)], 'eisen')
    for dy in (-0.25, -0.8): box(K, sx, y0 + dy, zb - 0.16, 0.02, 0.02, 0.16, 'eisen')
    box(K, sx, y0 - 0.52, zb - 0.68, 0.05, 0.66, 0.52, 'holz')
    box(K, sx + 0.03, y0 - 0.52, zb - 0.6, 0.01, 0.42, 0.36, 'schildfarbe')
    box(K, sx - 0.03, y0 - 0.52, zb - 0.6, 0.01, 0.42, 0.36, 'schildfarbe')
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.2, location=(sx, y0 - 0.92, zb - 0.22))
    bpy.context.active_object.data.materials.append(mat('laub'))
    # Tisch mit zwei Bänken links vor der Tür
    tx = spec.get('tuerx', 0.0); u = max(x0 + 0.9, tx - 1.45)
    box(K, u, y0 - 0.95, 0.7, 1.2, 0.5, 0.06, 'holz')
    for du in (-0.45, 0.45): box(K, u + du, y0 - 0.95, 0, 0.08, 0.4, 0.7, 'holz')
    for yb in (y0 - 0.5, y0 - 1.4):
        box(K, u, yb, 0.42, 1.2, 0.22, 0.05, 'holz')
        for du in (-0.5, 0.5): box(K, u + du, yb, 0, 0.07, 0.18, 0.42, 'holz')
    # Krug und Becher auf dem Tisch
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.07, depth=0.2, location=(u - 0.2, y0 - 0.95, 0.86))
    bpy.context.active_object.data.materials.append(mat('dunkel'))
    K.done()
    # Fässer am rechten Giebel: zwei stehend, eines liegend darauf
    fass(x1 + 0.38, y0 + 0.55); fass(x1 + 0.38, y0 + 1.15); fass(x1 + 0.38, y0 + 0.85, 0.72, liegend=True)

def schmiede(spec):
    L, D, H = spec['L'], spec['D'], spec['H']
    x0, x1, y0, y1 = -L / 2, L / 2, -D / 2, D / 2
    stein = spec['wall'] if spec['wall'] in ('bruchstein', 'kalkstein', 'granit', 'quader', 'backstein', 'tuff', 'sandstein_rot', 'lehmziegel') else 'bruchstein'
    dach = 'schnee' if spec.get('winter') else ('schindel' if spec['roof'] in STROHDACH else spec['roof'])
    T = Mesh('vordach'); K = Mesh('schmiede')
    t_, zw, za = 1.9, min(2.6, H - 0.1), 2.0
    # offenes Vordach am rechten Giebel auf zwei Pfosten
    T.quad([(x1, y0 - 0.25, zw), (x1 + t_, y0 - 0.25, za), (x1 + t_, y1 + 0.25, za), (x1, y1 + 0.25, zw)], [(0, 0), (t_, 0), (t_, D + 0.5), (0, D + 0.5)], dach)
    for yy in (y0 + 0.12, y1 - 0.12): box(K, x1 + t_ - 0.15, yy, 0, 0.16, 0.16, za - 0.05, 'balken')
    box(K, x1 + t_ - 0.15, 0, za - 0.22, 0.16, D, 0.18, 'balken')
    # Esse aus Stein mit Glut, darüber der Schornstein durchs Vordach
    ex, ey = x1 + 0.5, 0.35
    box(K, ex, ey, 0, 0.9, 1.1, 0.78, stein)
    box(K, ex + 0.05, ey, 0.78, 0.55, 0.62, 0.03, 'glut')
    box(K, ex - 0.12, ey, 0.78, 0.62, 0.95, 0.9, stein)
    box(K, ex - 0.15, ey, 1.68, 0.5, 0.6, H + 1.3 - 1.68, stein)
    # Blasebalg hinter der Esse
    box(K, ex, ey + 0.82, 0.55, 0.45, 0.5, 0.16, 'dunkel'); box(K, ex, ey + 0.82, 0.35, 0.08, 0.08, 0.2, 'holz')
    # Amboss auf dem Holzblock und Löschtrog
    ax, ay = x1 + 1.25, y0 + 0.65
    box(K, ax, ay, 0, 0.34, 0.34, 0.45, 'holz')
    box(K, ax, ay, 0.45, 0.46, 0.17, 0.08, 'eisen'); box(K, ax, ay, 0.53, 0.26, 0.12, 0.08, 'eisen'); box(K, ax + 0.3, ay, 0.53, 0.18, 0.08, 0.06, 'eisen')
    box(K, ax + 0.05, y1 - 0.55, 0, 0.36, 0.85, 0.36, 'holz'); box(K, ax + 0.05, y1 - 0.55, 0.36, 0.28, 0.75, 0.01, 'dunkel')
    # Zange und Hammer am Pfosten, Kohlenhaufen
    box(K, x1 + t_ - 0.26, y0 + 0.2, 0.3, 0.03, 0.03, 0.8, 'eisen'); box(K, x1 + t_ - 0.3, y0 + 0.28, 0.3, 0.03, 0.03, 0.75, 'eisen')
    for i, (dx, dy) in enumerate(((0, 0), (0.18, 0.1), (-0.12, 0.16), (0.05, 0.25))):
        box(K, x1 + 0.45 + dx, y1 - 0.35 + dy * 0.5, 0, 0.3 - i * 0.05, 0.3 - i * 0.05, 0.12 + 0.05 * (3 - i), 'dunkel')
    T.done(); K.done()

# ---------------------------------------------------------------- Werkstätten der eigenen Betriebe (W8, 0.8.59)
# Ein Betrieb in der Stadt (src/betriebe.js) bekommt sein eigenes Werkhaus: ein Haus der Gegend, am rechten Giebel ein
# offenes Vordach mit dem Gerät seines Handwerks, wie die Schmiede. Backhaus mit gemauertem Kuppelofen, Brauhaus mit
# Kupferkessel über dem Herd und Maischbottich, Gerberei mit Lohgruben und Häuten auf dem Trockengestell, Färberei mit
# Farbbottichen und frisch gefärbten Tuchbahnen, Bleiche mit Webstuhl und Leinen, Zimmerei mit Hobelbank, Sägebock und
# Bauholz, Töpferei mit Brennofen und Drehscheibe, Salzerei mit Heringsfässern und Salztrog. Schmiede und Laden haben die
# Gegenden schon. Der Rauchpunkt (rauch_xyz) liegt über Ofen, Herd oder Esse.
_mat_werk = mat
def mat(kind):
    if kind in MATS: return MATS[kind]
    WF = {'kupfer': ((0.70, 0.36, 0.18), 0.35, 0.85), 'wuerze': ((0.20, 0.11, 0.04), 0.12, 0), 'lohe': ((0.26, 0.15, 0.07), 0.15, 0),
          'farbe_blau': ((0.10, 0.17, 0.42), 0.12, 0), 'farbe_rot': ((0.50, 0.08, 0.06), 0.12, 0), 'farbe_gelb': ((0.70, 0.55, 0.12), 0.12, 0),
          'haut': ((0.66, 0.52, 0.36), 0.8, 0), 'tonerde': ((0.48, 0.32, 0.22), 0.95, 0), 'span': ((0.80, 0.66, 0.44), 0.9, 0),
          'sack': ((0.70, 0.62, 0.46), 0.95, 0), 'ofenlehm': ((0.56, 0.44, 0.32), 0.95, 0), 'tuch_weiss': ((0.90, 0.88, 0.82), 0.9, 0)}
    if kind not in WF: return _mat_werk(kind)
    m, nt, bsdf, uv = node_mat(kind)
    farbe, rau, met = WF[kind]
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Detail'].default_value = 4
    nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
    d = tuple(c * 0.75 for c in farbe)
    nt.links.new(ramp(nt, n.outputs['Fac'], [(0.3, d), (0.7, farbe)]), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rau; bsdf.inputs['Metallic'].default_value = met
    if rau > 0.5: bump(nt, bsdf, n.outputs['Fac'], 0.4, 0.02)
    MATS[kind] = m
    return m

def werk_vordach(spec, t_=1.9, za=2.0, ya=None):
    """Offenes Pultdach am rechten Giebel auf Pfosten; ya: vordere Kante (sonst über die ganze Hausbreite)."""
    L, D, H = spec['L'], spec['D'], spec['H']
    x1, y0, y1 = L / 2, -D / 2, D / 2
    if ya is None: ya = y0 - 0.25
    dach = 'schnee' if spec.get('winter') else ('schindel' if spec['roof'] in STROHDACH else spec['roof'])
    zw = max(za + 0.15, min(2.6, H - 0.1))
    T = Mesh('werkdach'); K = Mesh('werkpfosten')
    T.quad([(x1, ya, zw), (x1 + t_, ya, za), (x1 + t_, y1 + 0.25, za), (x1, y1 + 0.25, zw)], [(0, 0), (t_, 0), (t_, y1 + 0.25 - ya), (0, y1 + 0.25 - ya)], dach)
    for yy in (ya + 0.37, y1 - 0.12): box(K, x1 + t_ - 0.15, yy, 0, 0.16, 0.16, za - 0.05, 'balken')
    box(K, x1 + t_ - 0.15, (ya + 0.25 + y1) / 2, za - 0.22, 0.16, y1 - ya - 0.25, 0.18, 'balken')
    T.done(); K.done()
    return x1, y0, y1

def bottich(x, y, r, h, fluessig, z=0.0):
    zyl(x, y, z, r, h, 'holz', r1=r * 1.08, n=16)
    for dz in (0.12, h - 0.1): zyl(x, y, z + dz, r * 1.02 + (dz / h) * r * 0.06, 0.04, 'eisen', n=16)
    zyl(x, y, z + h - 0.06, r * 1.0, 0.03, fluessig, n=16)

def werk_backhaus(spec):
    x1, y0, y1 = werk_vordach(spec, 2.0, 2.05, ya=0.0)
    K = Mesh('backhaus')
    # Kuppelofen aus Bruchstein und Lehm vorn im Freien, Mundloch nach vorn, darin Glut; Rauchabzug hinten
    ox, oy = x1 + 0.95, y0 + 0.95
    box(K, ox, oy, 0, 1.4, 1.7, 0.72, 'bruchstein')
    K.done()
    kuppel(ox, oy, 0.72, 0.66, 0.6, 'ofenlehm')
    K = Mesh('backhaus2')
    box(K, ox, oy - 0.83, 0.74, 0.44, 0.08, 0.3, 'dunkel'); box(K, ox, oy - 0.8, 0.75, 0.3, 0.04, 0.12, 'glut')
    box(K, ox, oy + 0.55, 1.1, 0.26, 0.26, 0.8, 'bruchstein')
    # Scheitholz hinten, Brotschieber am Pfosten, Tisch mit Laiben und Mehlsäcke vor der Tür
    box(K, x1 + 1.55, y1 - 0.25, 0, 0.55, 0.5, 0.75, 'scheit')
    lehne(K, x1 + 1.78, 0.62, 1.7, 'holz')
    box(K, x1 + 0.6, y1 - 0.45, 0, 0.7, 0.5, 0.8, 'holz')
    tx = spec.get('tuerx', 0.0) - 1.0
    box(K, tx, y0 - 0.55, 0.72, 1.1, 0.5, 0.05, 'holz')
    for du in (-0.45, 0.45): box(K, tx + du, y0 - 0.55, 0, 0.07, 0.4, 0.72, 'holz')
    K.done()
    for i in range(5): kuppel(tx - 0.38 + i * 0.19, y0 - 0.55 + (0.08 if i % 2 else -0.08), 0.8, 0.09, 0.06, 'brot')
    for i in range(2): kuppel(x1 - 0.8 + i * 0.34, y0 - 0.4 - i * 0.04, 0.22, 0.2, 0.26, 'sack')
    spec['rauch_xyz'] = (ox, oy + 0.55, 2.2)

def werk_brauhaus(spec):
    x1, y0, y1 = werk_vordach(spec, 2.2, 2.1)
    K = Mesh('brauhaus')
    # Herd mit Glut, darauf der Kupferkessel; Abzug aus Stein durchs Vordach
    hx, hy = x1 + 0.75, y0 + 0.95
    box(K, hx, hy, 0, 1.0, 1.0, 0.5, 'bruchstein'); box(K, hx, hy - 0.5, 0.08, 0.4, 0.04, 0.22, 'glut')
    box(K, hx - 0.2, hy + 0.6, 0.5, 0.45, 0.3, 2.3, 'bruchstein')
    K.done()
    zyl(hx, hy, 0.5, 0.42, 0.5, 'kupfer', r1=0.46, n=18); zyl(hx, hy, 0.96, 0.4, 0.03, 'wuerze', n=18)
    # Maischbottich und Kühlbottich, Fässer gestapelt, Malzsäcke
    bottich(x1 + 1.6, y0 + 0.55, 0.42, 0.75, 'wuerze')
    bottich(x1 + 1.65, y1 - 0.75, 0.34, 0.5, 'wuerze')
    fass(x1 + 0.55, y1 - 0.45); fass(x1 + 1.05, y1 - 0.45); fass(x1 + 0.8, y1 - 0.45, 0.72, liegend=True)
    fass(x1 - 0.1 - 1.2, y0 - 0.45)
    for i in range(3): kuppel(x1 + 2.0, y0 + 1.3 + i * 0.36, 0.22, 0.18, 0.25, 'sack')
    spec['rauch_xyz'] = (hx - 0.2, hy + 0.6, 2.9)

def werk_gerberei(spec):
    x1, y0, y1 = werk_vordach(spec, 2.1, 2.05, ya=-0.2)
    K = Mesh('gerberei')
    # Trockengestell unter dem Vordach: Stange, daran Häute
    sx = x1 + 1.0
    box(K, sx, (-0.05 + y1) / 2, 1.75, 0.07, y1 + 0.1, 0.07, 'holz')
    for i in range(4):
        yy = -0.05 + 0.25 + i * (y1 - 0.25) / 4
        box(K, sx, yy, 0.55, 0.02, 0.62 + (i % 2) * 0.14, 1.15, 'haut')
    # Schabebaum vorn: schräger Stamm auf zwei Beinen mit Haut darüber
    bx, by = x1 + 0.9, y0 - 0.1
    K.quad([(bx - 0.75, by - 0.12, 0.25), (bx + 0.55, by - 0.12, 0.95), (bx + 0.55, by + 0.12, 0.95), (bx - 0.75, by + 0.12, 0.25)], [(0, 0), (1.5, 0), (1.5, 0.24), (0, 0.24)], 'holz')
    K.quad([(bx - 0.35, by - 0.16, 0.48), (bx + 0.45, by - 0.16, 0.92), (bx + 0.45, by + 0.16, 0.92), (bx - 0.35, by + 0.16, 0.48)], [(0, 0), (0.9, 0), (0.9, 0.32), (0, 0.32)], 'haut')
    for dx in (0.15, 0.5): box(K, bx + dx, by, 0, 0.06, 0.3, 0.8 if dx > 0.3 else 0.65, 'holz')
    K.done()
    # Lohgruben (eingelassene Bottiche) vor dem Haus und am Giebel, Haufen Eichenlohe
    for (vx, vy) in ((x1 + 2.05, y0 + 0.35), (x1 + 2.05, y0 + 1.25), (x1 - 0.6, y0 - 0.65)):
        bottich(vx, vy, 0.38, 0.45, 'lohe')
    kuppel(x1 + 1.85, y1 - 0.25, 0.0, 0.45, 0.35, 'lohe')

def werk_faerberei(spec, tuecher=('tuch_blau', 'tuch_rot', 'tuch_gelb', 'tuch_gruen', 'tuch_blau'), baeder=('farbe_blau', 'farbe_rot', 'farbe_gelb')):
    x1, y0, y1 = werk_vordach(spec, 2.1, 2.1)
    K = Mesh('faerberei')
    # Färbebottiche, der mittlere über einer Feuerstelle
    for i, f in enumerate(baeder):
        vx, vy = x1 + 0.6, y0 + 0.55 + i * 0.95
        if i == 1:
            box(K, vx, vy, 0, 0.8, 0.8, 0.3, 'bruchstein'); box(K, vx - 0.41, vy, 0.06, 0.03, 0.3, 0.16, 'glut')
        bottich(vx, vy, 0.36, 0.55, f, z=0.3 if i == 1 else 0.0)
    # Stange unter der Dachkante, daran frisch gefärbte Tuchbahnen
    sx = x1 + 1.75
    box(K, sx, 0, 1.9, 0.07, y1 * 2 + 0.2, 0.07, 'holz')
    for i, t in enumerate(tuecher):
        yy = y0 + 0.35 + i * (y1 - y0 - 0.6) / max(1, len(tuecher) - 1)
        box(K, sx, yy, 0.35, 0.02, 0.42, 1.55, t)
    K.done()
    spec['rauch_xyz'] = (x1 + 0.6, y0 + 1.5, 1.4)

def werk_bleiche(spec):
    x1, y0, y1 = werk_vordach(spec, 1.9, 2.05)
    K = Mesh('bleiche')
    # Webstuhl unter dem Vordach: Rahmen, Kettfäden, Brustbaum
    wx, wy = x1 + 0.8, 0.2
    for dy in (-0.55, 0.55):
        box(K, wx - 0.35, wy + dy, 0, 0.08, 0.08, 1.6, 'balken'); box(K, wx + 0.35, wy + dy, 0, 0.08, 0.08, 1.0, 'balken')
    box(K, wx, wy, 1.55, 0.06, 1.2, 0.08, 'balken'); box(K, wx + 0.35, wy, 0.95, 0.08, 1.2, 0.08, 'balken')
    K.quad([(wx - 0.33, wy - 0.5, 1.52), (wx + 0.33, wy - 0.5, 0.98), (wx + 0.33, wy + 0.5, 0.98), (wx - 0.33, wy + 0.5, 1.52)], [(0, 0), (0.8, 0), (0.8, 1), (0, 1)], 'leinen')
    box(K, wx + 0.55, wy, 0, 0.3, 0.8, 0.45, 'holz')
    # Leinenbahnen auf der Leine und zum Bleichen auf dem Rasen
    sx = x1 + 1.65
    box(K, sx, 0, 1.85, 0.06, y1 * 2 + 0.2, 0.06, 'holz')
    for i in range(3): box(K, sx, y0 + 0.5 + i * 1.0, 0.45, 0.02, 0.5, 1.35, 'tuch_weiss')
    box(K, x1 - 1.0, y0 - 0.75, 0.0, 1.6, 0.6, 0.015, 'tuch_weiss')
    K.done()
    for i in range(3): kuppel(x1 + 1.3, y1 - 0.3 - i * 0.3, 0.12, 0.12, 0.14, 'heu')

def werk_zimmerei(spec):
    x1, y0, y1 = werk_vordach(spec, 2.2, 2.1)
    K = Mesh('zimmerei')
    # Hobelbank, Sägebock mit Stamm, Bauholz gestapelt, Späne
    hx, hy = x1 + 0.8, y0 + 0.75
    box(K, hx, hy, 0.78, 0.5, 1.5, 0.1, 'holz')
    for dy in (-0.6, 0.6): box(K, hx, hy + dy, 0, 0.4, 0.08, 0.78, 'holz')
    box(K, hx - 0.1, hy, 0.88, 0.12, 0.3, 0.1, 'span')
    K.done()
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.17, depth=1.9, location=(x1 + 1.7, y0 + 0.7, 0.62), rotation=(math.pi / 2, 0, 0))
    bpy.context.active_object.data.materials.append(mat('scheit'))
    K = Mesh('zimmerei2')
    for dy in (-0.7, 0.7):
        box(K, x1 + 1.7, y0 + 0.7 + dy, 0, 0.5, 0.06, 0.45, 'holz')
    for lage in range(4):
        for j in range(3 - lage // 2):
            box(K, x1 + 0.4 + j * 0.3, y1 - 0.45, lage * 0.2, 0.22, 1.9 if lage % 2 == 0 else 1.7, 0.2, 'balken')
    box(K, x1 + 1.2, y0 + 0.4, 0.0, 1.2, 1.1, 0.02, 'span')
    K.done()
    # Ein Fass in Arbeit und ein Rad am Pfosten
    fass(x1 + 2.05, y1 - 0.9)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.48, depth=0.07, location=(x1 + 2.15, y0 + 1.6, 0.5), rotation=(0, math.pi / 2, 0))
    bpy.context.active_object.data.materials.append(mat('holz'))
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.1, depth=0.2, location=(x1 + 2.15, y0 + 1.6, 0.5), rotation=(0, math.pi / 2, 0))
    bpy.context.active_object.data.materials.append(mat('eisen'))

def werk_toepferei(spec):
    x1, y0, y1 = werk_vordach(spec, 2.0, 2.05, ya=-0.15)
    # Stehender Brennofen vorn im Freien, unter dem Dach Drehscheibe und Bretter voll Töpfe, Tonhaufen
    kx, ky = x1 + 0.95, y0 + 0.5
    zyl(kx, ky, 0, 0.72, 1.15, 'ofenlehm', r1=0.62, n=18)
    kuppel(kx, ky, 1.15, 0.62, 0.42, 'ofenlehm')
    K = Mesh('toepferei')
    box(K, kx, ky - 0.7, 0.05, 0.36, 0.06, 0.3, 'dunkel'); box(K, kx, ky - 0.68, 0.07, 0.26, 0.04, 0.16, 'glut')
    box(K, x1 + 1.75, ky - 0.15, 0, 0.35, 0.35, 0.35, 'scheit')
    dx = x1 + 0.7
    zyl(dx, 0.75, 0, 0.06, 0.62, 'holz', n=8); zyl(dx, 0.75, 0.62, 0.3, 0.05, 'holz', n=16); zyl(dx, 0.75, 0.0, 0.42, 0.06, 'holz', n=16)
    zyl(dx, 0.75, 0.67, 0.11, 0.18, 'tonerde', r1=0.08, n=12)
    box(K, dx + 0.45, 0.75, 0, 0.4, 0.4, 0.42, 'holz')
    for lage in (0.45, 1.05):
        box(K, x1 + 1.85, (0.0 + y1) / 2, lage, 0.38, y1 - 0.1, 0.04, 'holz')
    K.done()
    for lage in (0.49, 1.09):
        for i in range(5):
            yy = 0.12 + i * (y1 - 0.3) / 5
            zyl(x1 + 1.85, yy, lage, 0.1, 0.22, 'ton', r1=0.07, n=12)
    kuppel(x1 + 0.3, y1 - 0.35, 0.0, 0.4, 0.3, 'tonerde')
    for i in range(4): zyl(x1 + 1.55 + (i % 2) * 0.25, y0 - 0.2 - (i // 2) * 0.25, 0, 0.13, 0.3, 'ton', r1=0.09, n=12)
    spec['rauch_xyz'] = (kx, ky, 1.75)

def werk_salzerei(spec):
    x1, y0, y1 = werk_vordach(spec, 2.1, 2.05)
    K = Mesh('salzerei')
    # Salztrog mit Hering, Salzhaufen, Fässer gestapelt
    tx, ty = x1 + 0.75, y0 + 0.8
    box(K, tx, ty, 0, 0.6, 1.4, 0.65, 'holz'); box(K, tx, ty, 0.65, 0.5, 1.3, 0.01, 'fisch')
    for dy in (-0.7, 0.7): box(K, tx, ty + dy, 0.0, 0.62, 0.04, 0.68, 'holz')
    K.done()
    kuppel(x1 + 1.75, y0 + 0.5, 0.0, 0.45, 0.4, 'salz')
    for i in range(3): fass(x1 + 0.45 + i * 0.55, y1 - 0.4)
    fass(x1 + 0.72, y1 - 0.4, 0.72, liegend=True); fass(x1 + 1.27, y1 - 0.4, 0.72, liegend=True)
    fass(x1 + 1.9, y0 + 1.4); fass(x1 + 1.9, y0 + 1.95)
    for i in range(2): kuppel(x1 - 0.5 - i * 0.4, y0 - 0.45, 0.2, 0.19, 0.24, 'sack')

WERKE = {'backhaus': werk_backhaus, 'brauhaus': werk_brauhaus, 'gerberei': werk_gerberei, 'faerberei': werk_faerberei,
         'bleiche': werk_bleiche, 'zimmerei': werk_zimmerei, 'toepferei': werk_toepferei, 'salzerei': werk_salzerei}
# In welchen Gegenden es das Werkhaus gibt (nach wirtschaft.js RECIPES: Bier und Met nur im Norden, Tuch und Leinen in den
# Tuchländern, Hering an Nord- und Ostsee)
WERK_GEGENDEN = {
    'brauhaus': ['england', 'wales', 'schottland', 'irland', 'nord', 'rheinland', 'alpen', 'skandinavien', 'osten', 'frankreich'],
    'faerberei': ['england', 'nord', 'frankreich', 'rheinland', 'alpen', 'italien'],
    'bleiche': ['nord', 'frankreich', 'rheinland', 'alpen'],
    'salzerei': ['nord', 'skandinavien'],
}
for _g in GEGENDEN:
    _b = {k: v for k, v in GEGENDEN[_g][WIRT[_g]].items() if k not in _OHNE}
    _l = min(_b['L'], 4.6); _d = min(_b['D'], 3.8)
    for _w in WERKE:
        if _w in WERK_GEGENDEN and _g not in WERK_GEGENDEN[_w]: continue
        GEGENDEN[_g][f'werk_{_w}'] = dict(_b, L=_l, D=_d, tuerx=-0.5, fenster=[-_l / 2 + 0.7], werk=_w, kram=False)

# ---------------------------------------------------------------- Bühne: Kamera, Sonne, Schattenfänger
def scene_for(spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Häuser in Spielgröße passen in eine kleinere Zelle (der Rand wird beim Packen ohnehin abgeschnitten)
    sc = bpy.context.scene; MATS.clear()
    # Tönung je Haus: etwas heller oder dunkler, wärmer oder kühler (fest nach der Grundfläche)
    sL, sD = spec.get('L', spec.get('R', 3)), spec.get('D', spec.get('R', 3))
    hv = math.sin(sL * 73.1 + sD * 19.7 + spec['H'] * 5.3) * 0.5 + 0.5
    hw = math.sin(sL * 11.3 + sD * 47.9) * 0.5 + 0.5
    br = 0.95 + 0.1 * hv; wa = (hw - 0.5) * 0.05
    TINT[0], TINT[1], TINT[2] = br * (1 + wa), br, br * (1 - wa)
    root = bpy.data.objects.new('wurzel', None); sc.collection.objects.link(root)
    # Eigener Bau (Kirchen-Baukasten), Turm, Rundhaus oder Haus
    top = spec['bau'](spec) if spec.get('bau') else tower(spec) if spec.get('turm') else rundhaus(spec) if spec.get('rund') else house(spec)
    if spec.get('wirtshaus'): wirtshaus(spec)
    if spec.get('schmiede'): schmiede(spec); top = max(top, spec['H'] + 1.3)
    if spec.get('werk'): WERKE[spec['werk']](spec); top = max(top, spec['H'] + 0.5)
    # Auf Stelzen (Speicher im Norden): alles anheben, darunter Pfosten mit Steinplatten
    if spec.get('stelzen'):
        hs = spec['stelzen']
        for o in list(sc.objects):
            if o is not root: o.location.z += hs
        P = Mesh('stelzen'); L2, D2 = spec['L'] / 2 - 0.25, spec['D'] / 2 - 0.25
        for px in (-L2, 0, L2):
            for py in (-D2, D2):
                box(P, px, py, 0, 0.22, 0.22, hs - 0.08, 'holz'); box(P, px, py, hs - 0.1, 0.36, 0.36, 0.1, 'granit')
        P.done(); top += hs
    for o in list(sc.objects):
        if o is not root and o.parent is None: o.parent = root
    # Giebel zur Straße (Dielenhäuser im Norden, Bergen): das Haus um 90° drehen, der rechte Giebel wird zur Vorderseite,
    # die hintere Traufseite zur rechten Seite
    if spec.get('giebel_vorn'): root.rotation_euler.z = -math.pi / 2
    # Boden, der nur den Schatten fängt
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); g = bpy.context.active_object; g.is_shadow_catcher = True
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    el, az = math.radians(30), math.radians(45)
    target = Vector((0, 0, 0))
    cam.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * 60
    cam.rotation_euler = (math.radians(90) - el, 0, az)
    tall = spec.get('turm')
    cell = spec.get('zelle') or (768 if tall else int(opt.get('zelle', 448)))
    cam.data.ortho_scale = cell / PX_M
    cam.data.clip_start, cam.data.clip_end = 0.1, 200
    # Der Fußpunkt (Mitte der Grundfläche) sitzt im unteren Drittel der Zelle (beim Turm noch tiefer)
    cam.data.shift_y = spec.get('shift', 0.34 if tall else 0.2)
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = float(opt.get('sonne', 4.6)); sun.data.angle = math.radians(6)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
    rim = bpy.data.objects.new('gegenlicht', bpy.data.lights.new('gegenlicht', 'SUN')); sc.collection.objects.link(rim)
    rim.data.energy = float(opt.get('gegenlicht', 1.2)); rim.data.angle = math.radians(20); rim.rotation_euler = (math.radians(-55), 0, math.radians(45))
    world = bpy.data.worlds.new('welt'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = float(opt.get('umgebung', 0.8))
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    if opt.get('threads'): r.threads_mode = 'FIXED'; r.threads = int(opt['threads'])
    r.resolution_x = r.resolution_y = cell; r.film_transparent = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return sc, root, cam, top

def main():
    from bpy_extras.object_utils import world_to_camera_view
    regions = list(GEGENDEN) if WHICH == 'alle' else WHICH.split(',')
    meta = {}
    mpfad = os.path.join(OUT, 'haeuser.json')
    if WEITER and os.path.exists(mpfad): meta = json.load(open(mpfad))
    for g in regions:
        for name, spec0 in GEGENDEN[g].items():
            if NUR and name not in NUR: continue
            for winter in ([False, True] if WINTER else [False]):
                key = f'{g}_{name}' + ('_winter' if winter else '')
                if WEITER and key in meta and os.path.exists(os.path.join(OUT, key + '.png')): continue
                spec = dict(spec0, gegend=g)
                if winter: spec['roof'] = 'schnee'; spec['winter'] = True
                sc, root, cam, top = scene_for(spec)
                if LEBEN:
                    # Gebrauchsspuren, Unkraut am Fuß und etwas Efeu (tools/leben.py), fest nach dem Haus, damit Sommer-
                    # und Winterbild zusammenpassen; keine Vögel (dieselben Häuser stehen im Ort zu Dutzenden)
                    import leben as LB
                    obs = [o for o in sc.objects if o.type == 'MESH' and not o.is_shadow_catcher]
                    LB.beleben(obs, g, sum(map(ord, f'{g}_{name}')), winter, vogel=None, efeu_dichte=0.3, unkraut_dichte=0.7)
                bpy.context.view_layer.update()
                cell = sc.render.resolution_x
                def px(v):
                    fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                    return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
                sc.render.filepath = os.path.join(OUT, key + '.png')
                bpy.ops.render.render(write_still=True)
                L, D = spec['L'], spec['D']
                dreh = (lambda v: (v[1], -v[0], v[2])) if spec.get('giebel_vorn') else (lambda v: v)
                rauch = None
                if spec.get('rauch') and spec.get('form', 'sattel') not in ('flach', 'pult'):
                    ridge = spec['H'] + (D / 2) * math.tan(math.radians(spec.get('pitch', 45)))
                    rauch = px(dreh((spec.get('rauchx', L * 0.2), 0, ridge + 0.4)))
                if spec.get('rauch_xyz'): rauch = px(dreh(spec['rauch_xyz']))
                if spec.get('giebel_vorn'): L, D = D, L
                meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': PX_M, 'grund': [L, D], 'hoehe': round(top, 2), 'rauch': rauch,
                             # Ecken der Grundfläche im Bild (zur Prüfung)
                             'ecken': [px((-L / 2, -D / 2, 0)), px((L / 2, -D / 2, 0)), px((L / 2, D / 2, 0)), px((-L / 2, D / 2, 0))]}
                json.dump(meta, open(mpfad, 'w'), indent=1)
                print('fertig', key, flush=True)
    json.dump(meta, open(mpfad, 'w'), indent=1)

# tools/burg_baukasten.py lädt diese Datei für Materialien und Bauteile, ohne Häuser zu rendern
if __name__ == '__main__':
    main()
