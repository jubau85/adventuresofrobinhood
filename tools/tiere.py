# Baut Tiere in Blender (Körper aus einem Skelett mit Hautmodifikator wie tools/pferd.py, Fell als Farbe je Eckpunkt
# mit Bauch hell, Rücken dunkel und gemalter Fellstruktur) und rendert sie gleich zu Bildbögen im Format der gemalten
# Tiere (assets/tiere, render.js TIER): 6 Spalten (stehen, gehen 1, gehen 2, grasen/schnüffeln, rennen, erlegt) und
# 2 Zeilen (von vorn, schaut nach links unten; von hinten, schaut nach rechts oben). Gespiegelt ergeben sich im Spiel
# vier Blickrichtungen.
#
#   /opt/blender-venv/bin/python tools/tiere.py <ausgabe-ordner> [--nur hund,wolf] [--samples 24] [--probe]
#
# Ausgabe: <ordner>/<tier>.png (der Bogen) und <ordner>/tiere.json mit Zelle, Fußpunkt und Maßstab je Tier
# (TIER und TIER_K in render.js). --probe rendert nur die erste Spalte von vorn, zum schnellen Ansehen.
#
# Kamera und Licht wie tools/sprites.py (orthografisch, 30° von oben, um 45° gedreht), Umriss wie bei den Figuren.
# Maßstab: Ein Meter senkrecht sind PX_M Bildpunkte; im Spiel sind es 15,5 Einheiten je Meter (Menschen 14,9, die
# gemalten Tiere 16,7), daraus TIER_K = 15,5 / PX_M.

import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector, Matrix, Quaternion, noise
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(argv[0]); os.makedirs(OUT, exist_ok=True)
opt = {}
k = 1
while k < len(argv):
    if argv[k] == '--probe': opt['probe'] = True; k += 1; continue
    opt[argv[k].lstrip('-')] = argv[k + 1]; k += 2
EINHEIT = 15.5
V = lambda *a: Vector(a)


def hex3(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x ** 2.2 for x in c)   # sRGB -> linear


# ---------------------------------------------------------------- Tierarten
# Alle Maße in Metern, das Tier schaut nach -y, Boden bei z = 0. Punkte (y, z) der linken Seite (x = +bx), rechts
# gespiegelt. rumpf: Knoten (y, z, Radius) von hinten nach vorn; hals und kopf weiter nach vorn; schwanz vom Ansatz.
# Beine: v = Schulter, Knie (Vorderfußwurzel), Pfote; h = Hüfte, Knie, Sprunggelenk, Pfote. r_bein: Radien oben,
# Mitte, Fuß. Farben: ruecken, bauch, beine (unten), schnauze, spitze (Schwanzspitze), nase.
def art(**k):
    k.setdefault('ohren', []); k.setdefault('extra', []); k.setdefault('px_m', 120); k.setdefault('gang', 'trab')
    return k

ARTEN = {
    # Hofhund: kräftiger, mittelgroßer Hund, braun mit hellem Bauch
    'hund': art(name='Hund', bx=0.085,
        rumpf=[(0.30, 0.47, 0.075), (0.22, 0.46, 0.105), (0.02, 0.44, 0.115), (-0.18, 0.43, 0.14), (-0.27, 0.47, 0.115)],
        hals=[(-0.33, 0.56, 0.072), (-0.39, 0.65, 0.06)],
        kopf=[(-0.42, 0.70, 0.088), (-0.48, 0.70, 0.082), (-0.57, 0.665, 0.05), (-0.63, 0.655, 0.036)],
        schwanz=[(0.33, 0.50, 0.035), (0.42, 0.53, 0.03), (0.50, 0.50, 0.022)],
        v=[(-0.24, 0.42), (-0.26, 0.17), (-0.28, 0.0)], h=[(0.24, 0.44), (0.20, 0.28), (0.30, 0.12), (0.28, 0.0)],
        r_bein=(0.05, 0.03, 0.03),
        ohren=[dict(at=(0.05, -0.43, 0.76), groesse=(0.04, 0.012, 0.08), kipp=(-20, 0, -30), haengen=True)],
        farben=dict(ruecken='#6b4426', bauch='#c9a77c', beine='#8a6038', schnauze='#3a2a1e', spitze='#6b4426', nase='#161210'),
        flecken=0.0, px_m=130),
    # Wolf: grau mit hellem Bauch und dunklem Rücken, aufgestellte Ohren, buschiger Schwanz hängend
    'wolf': art(name='Wolf', bx=0.09,
        rumpf=[(0.34, 0.55, 0.08), (0.26, 0.54, 0.11), (0.02, 0.53, 0.12), (-0.20, 0.52, 0.15), (-0.30, 0.57, 0.13)],
        hals=[(-0.37, 0.64, 0.10), (-0.44, 0.71, 0.08)],
        kopf=[(-0.47, 0.75, 0.08), (-0.53, 0.75, 0.078), (-0.62, 0.71, 0.046), (-0.69, 0.70, 0.032)],
        schwanz=[(0.37, 0.55, 0.05), (0.45, 0.45, 0.06), (0.50, 0.31, 0.05), (0.52, 0.22, 0.03)],
        v=[(-0.27, 0.50), (-0.29, 0.19), (-0.31, 0.0)], h=[(0.28, 0.52), (0.22, 0.33), (0.34, 0.14), (0.32, 0.0)],
        r_bein=(0.055, 0.032, 0.033),
        ohren=[dict(at=(0.045, -0.49, 0.83), groesse=(0.032, 0.014, 0.06), kipp=(-10, 0, -15))],
        farben=dict(ruecken='#5d5a54', bauch='#cfc8b8', beine='#a79e8c', schnauze='#d8d0c0', spitze='#2e2a26', nase='#141210'),
        sattel='#3e3a35', px_m=120),
    # Fuchs: rot, weiße Brust und Kehle, schwarze Beine, buschiger Schwanz mit weißer Spitze
    'fuchs': art(name='Fuchs', bx=0.055,
        rumpf=[(0.22, 0.30, 0.05), (0.16, 0.29, 0.07), (0.0, 0.28, 0.075), (-0.14, 0.28, 0.085), (-0.20, 0.31, 0.075)],
        hals=[(-0.24, 0.36, 0.06), (-0.28, 0.42, 0.05)],
        kopf=[(-0.30, 0.45, 0.055), (-0.34, 0.45, 0.052), (-0.41, 0.42, 0.028), (-0.46, 0.41, 0.018)],
        schwanz=[(0.24, 0.31, 0.04), (0.33, 0.25, 0.065), (0.42, 0.18, 0.06), (0.48, 0.14, 0.03)],
        v=[(-0.17, 0.27), (-0.18, 0.11), (-0.19, 0.0)], h=[(0.17, 0.28), (0.13, 0.18), (0.21, 0.08), (0.20, 0.0)],
        r_bein=(0.035, 0.018, 0.02),
        ohren=[dict(at=(0.032, -0.31, 0.51), groesse=(0.028, 0.01, 0.055), kipp=(-8, 0, -12))],
        farben=dict(ruecken='#b4541c', bauch='#efe6d6', beine='#1e1713', schnauze='#f0e8da', spitze='#f4efe6', nase='#111010'),
        weisse_kehle=True, px_m=200),
    # Braunbär: schwer, Schulterbuckel, kurzer Schwanz, runde Ohren
    'baer': art(name='Bär', bx=0.17,
        rumpf=[(0.50, 0.62, 0.12), (0.40, 0.66, 0.26), (0.05, 0.70, 0.30), (-0.30, 0.74, 0.30), (-0.45, 0.80, 0.24)],
        hals=[(-0.58, 0.80, 0.20), (-0.70, 0.78, 0.16)],
        kopf=[(-0.76, 0.78, 0.15), (-0.84, 0.76, 0.14), (-0.97, 0.70, 0.08), (-1.04, 0.69, 0.055)],
        schwanz=[(0.55, 0.62, 0.05), (0.60, 0.58, 0.03)],
        v=[(-0.40, 0.62), (-0.42, 0.25), (-0.46, 0.0)], h=[(0.40, 0.62), (0.32, 0.38), (0.44, 0.14), (0.40, 0.0)],
        r_bein=(0.13, 0.085, 0.09),
        ohren=[dict(at=(0.09, -0.78, 0.92), groesse=(0.05, 0.03, 0.05), kipp=(0, 0, -10), rund=True)],
        farben=dict(ruecken='#4a3120', bauch='#5e412a', beine='#2d1e14', schnauze='#7a5a3c', spitze='#4a3120', nase='#120e0c'),
        px_m=70, gang='pass'),
    # Wildschwein (Keiler): dunkelgrau-braun, borstiger Kamm, keilförmiger Kopf mit Hauern
    'wildschwein': art(name='Wildschwein', bx=0.10,
        rumpf=[(0.40, 0.52, 0.10), (0.32, 0.54, 0.18), (0.05, 0.58, 0.21), (-0.20, 0.62, 0.22), (-0.32, 0.64, 0.19)],
        hals=[(-0.42, 0.60, 0.16), (-0.50, 0.56, 0.13)],
        kopf=[(-0.55, 0.54, 0.12), (-0.64, 0.48, 0.09), (-0.76, 0.38, 0.055), (-0.82, 0.34, 0.05)],
        schwanz=[(0.43, 0.52, 0.02), (0.47, 0.42, 0.015)],
        v=[(-0.27, 0.48), (-0.29, 0.18), (-0.30, 0.0)], h=[(0.30, 0.48), (0.24, 0.30), (0.33, 0.12), (0.31, 0.0)],
        r_bein=(0.07, 0.035, 0.03),
        ohren=[dict(at=(0.06, -0.56, 0.64), groesse=(0.035, 0.015, 0.06), kipp=(-20, 0, -20))],
        extra=['hauer', 'kamm'],
        farben=dict(ruecken='#2f2822', bauch='#4f453b', beine='#221c17', schnauze='#3a312a', spitze='#2f2822', nase='#4a3a34'),
        hufe=True, px_m=110, gang='trab'),
    # Hausschwein: rosa-grau, gefleckt, Ringelschwanz, Schlappohren
    'schwein': art(name='Schwein', bx=0.11,
        rumpf=[(0.38, 0.48, 0.12), (0.30, 0.48, 0.19), (0.02, 0.49, 0.21), (-0.22, 0.50, 0.20), (-0.32, 0.50, 0.17)],
        hals=[(-0.40, 0.50, 0.15), (-0.47, 0.49, 0.13)],
        kopf=[(-0.52, 0.48, 0.12), (-0.60, 0.44, 0.09), (-0.69, 0.40, 0.065), (-0.73, 0.39, 0.06)],
        schwanz=[(0.47, 0.52, 0.015), (0.51, 0.56, 0.013), (0.53, 0.52, 0.011)],
        v=[(-0.25, 0.40), (-0.26, 0.15), (-0.27, 0.0)], h=[(0.28, 0.42), (0.24, 0.26), (0.31, 0.10), (0.29, 0.0)],
        r_bein=(0.065, 0.035, 0.032),
        ohren=[dict(at=(0.065, -0.53, 0.58), groesse=(0.05, 0.012, 0.06), kipp=(40, 0, -25), haengen=True)],
        farben=dict(ruecken='#c99a86', bauch='#d9b3a0', beine='#b8897a', schnauze='#d9a596', spitze='#c99a86', nase='#b07a72'),
        flecken=0.35, fleck='#4a3a34', hufe=True, px_m=120),
    # Ziege: hell braun mit dunklem Aalstrich, Hörner nach hinten, Bart
    'ziege': art(name='Ziege', bx=0.08,
        rumpf=[(0.30, 0.58, 0.07), (0.22, 0.58, 0.12), (0.0, 0.57, 0.13), (-0.18, 0.58, 0.13), (-0.26, 0.62, 0.10)],
        hals=[(-0.32, 0.70, 0.07), (-0.37, 0.80, 0.06)],
        kopf=[(-0.39, 0.85, 0.06), (-0.44, 0.84, 0.058), (-0.52, 0.76, 0.035), (-0.55, 0.73, 0.028)],
        schwanz=[(0.33, 0.62, 0.025), (0.37, 0.68, 0.02)],
        v=[(-0.22, 0.52), (-0.23, 0.22), (-0.24, 0.0)], h=[(0.24, 0.54), (0.18, 0.36), (0.28, 0.16), (0.26, 0.0)],
        r_bein=(0.045, 0.022, 0.022),
        ohren=[dict(at=(0.06, -0.40, 0.86), groesse=(0.025, 0.01, 0.06), kipp=(-30, 0, -70))],
        extra=['hoerner', 'bart'],
        farben=dict(ruecken='#8c6a48', bauch='#d2bea0', beine='#5a4430', schnauze='#3e3024', spitze='#3e3024', nase='#1a1512'),
        aalstrich='#3e3024', hufe=True, px_m=120),
    # Esel: grau, heller Bauch und Maul, lange Ohren, kurze Stehmähne, Quaste am Schwanz
    'esel': art(name='Esel', bx=0.12,
        rumpf=[(0.45, 0.90, 0.10), (0.36, 0.92, 0.19), (0.02, 0.90, 0.20), (-0.30, 0.92, 0.20), (-0.40, 0.98, 0.15)],
        hals=[(-0.50, 1.07, 0.12), (-0.58, 1.18, 0.10)],
        kopf=[(-0.62, 1.24, 0.09), (-0.70, 1.15, 0.085), (-0.79, 1.02, 0.07), (-0.83, 0.98, 0.065)],
        schwanz=[(0.48, 0.92, 0.025), (0.53, 0.75, 0.022), (0.55, 0.58, 0.035)],
        v=[(-0.33, 0.82), (-0.35, 0.36), (-0.36, 0.0)], h=[(0.36, 0.84), (0.30, 0.58), (0.42, 0.30), (0.40, 0.0)],
        r_bein=(0.095, 0.05, 0.045),
        ohren=[dict(at=(0.06, -0.62, 1.32), groesse=(0.04, 0.015, 0.16), kipp=(-15, 0, -20))],
        extra=['maehne'],
        farben=dict(ruecken='#7a736a', bauch='#cfc6b8', beine='#6a635a', schnauze='#ddd4c6', spitze='#2a2622', nase='#2a2622'),
        aalstrich='#3a3530', hufe=True, px_m=75),
    # Katze: grau getigert
    'katze': art(name='Katze', bx=0.04,
        rumpf=[(0.14, 0.20, 0.035), (0.10, 0.20, 0.05), (0.0, 0.19, 0.055), (-0.09, 0.19, 0.055), (-0.13, 0.21, 0.045)],
        hals=[(-0.16, 0.25, 0.04), (-0.18, 0.29, 0.036)],
        kopf=[(-0.19, 0.31, 0.045), (-0.22, 0.31, 0.043), (-0.26, 0.295, 0.022), (-0.275, 0.29, 0.015)],
        schwanz=[(0.15, 0.22, 0.016), (0.22, 0.30, 0.014), (0.26, 0.38, 0.012), (0.25, 0.43, 0.01)],
        v=[(-0.11, 0.18), (-0.115, 0.07), (-0.12, 0.0)], h=[(0.11, 0.19), (0.08, 0.12), (0.14, 0.05), (0.13, 0.0)],
        r_bein=(0.022, 0.012, 0.013),
        ohren=[dict(at=(0.025, -0.20, 0.35), groesse=(0.02, 0.008, 0.03), kipp=(0, 0, -15))],
        farben=dict(ruecken='#6f675e', bauch='#c8bfb0', beine='#80776c', schnauze='#d4ccbe', spitze='#2a2622', nase='#b07a72'),
        streifen='#38322c', px_m=260),
    # Feldhase: braun-grau, lange Ohren mit schwarzer Spitze, lange Hinterläufe, weiße Blume
    'hase': art(name='Hase', bx=0.045,
        rumpf=[(0.13, 0.18, 0.055), (0.08, 0.19, 0.08), (-0.02, 0.20, 0.075), (-0.10, 0.22, 0.068), (-0.14, 0.25, 0.055)],
        hals=[(-0.16, 0.30, 0.04)],
        kopf=[(-0.18, 0.33, 0.045), (-0.22, 0.33, 0.04), (-0.27, 0.31, 0.025), (-0.29, 0.30, 0.018)],
        schwanz=[(0.16, 0.21, 0.025), (0.18, 0.23, 0.02)],
        v=[(-0.11, 0.18), (-0.12, 0.07), (-0.13, 0.0)], h=[(0.07, 0.17), (0.02, 0.10), (0.12, 0.04), (0.06, 0.0)],
        r_bein=(0.036, 0.014, 0.016),
        ohren=[dict(at=(0.02, -0.17, 0.37), groesse=(0.02, 0.008, 0.12), kipp=(-42, 0, -14), spitze_dunkel=True)],
        farben=dict(ruecken='#8a6e4e', bauch='#ddd0b8', beine='#a08462', schnauze='#c8b08c', spitze='#f2efe8', nase='#3a2a24'),
        px_m=260, gang='hoppeln'),
    # Luchs: gelblich-grau, gefleckt, Pinselohren, Stummelschwanz mit schwarzer Spitze, hohe Beine
    'luchs': art(name='Luchs', bx=0.075,
        rumpf=[(0.26, 0.50, 0.07), (0.20, 0.50, 0.10), (0.0, 0.48, 0.105), (-0.18, 0.48, 0.11), (-0.25, 0.52, 0.095)],
        hals=[(-0.30, 0.58, 0.08), (-0.34, 0.64, 0.07)],
        kopf=[(-0.36, 0.67, 0.08), (-0.41, 0.67, 0.078), (-0.47, 0.64, 0.045), (-0.50, 0.63, 0.03)],
        schwanz=[(0.29, 0.53, 0.035), (0.35, 0.50, 0.03)],
        v=[(-0.21, 0.46), (-0.22, 0.18), (-0.23, 0.0)], h=[(0.22, 0.48), (0.16, 0.30), (0.26, 0.13), (0.24, 0.0)],
        r_bein=(0.05, 0.03, 0.035),
        ohren=[dict(at=(0.05, -0.37, 0.74), groesse=(0.028, 0.01, 0.06), kipp=(-5, 0, -10), pinsel=True)],
        farben=dict(ruecken='#a08660', bauch='#e4d8c0', beine='#b49a74', schnauze='#ece2cc', spitze='#1a1714', nase='#6a4a40'),
        flecken=0.5, fleck='#4e3e2c', px_m=150),
}

# Gans: eigener Bauplan (Vogel)
GANS = dict(name='Gans', farben=dict(koerper='#eceae4', fluegel='#d8d4cc', schnabel='#e08a2a', beine='#e08a2a'), px_m=220)

ALLE = list(ARTEN) + ['gans']
NUR = opt['nur'].split(',') if opt.get('nur') else ALLE


# ---------------------------------------------------------------- Hilfen
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    return sc

def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o

def fell_material(name, rauh=0.85, staerke=0.5, laenge=(16, 16, 48)):
    """Grundfarbe aus dem Farbattribut „fell“, darüber eine gestreckte Rauschstruktur als gemalte Fellstriche,
    an der Ruhelage festgemacht (rest_position), damit sie beim Gehen nicht schwimmt."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rauh
    ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'fell'
    rp = nt.nodes.new('ShaderNodeAttribute'); rp.attribute_type = 'GEOMETRY'; rp.attribute_name = 'rest_position'
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = laenge
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 6
    nz.inputs['Roughness'].default_value = 0.6
    rmp = nt.nodes.new('ShaderNodeMapRange')
    rmp.inputs['From Min'].default_value = 0.3; rmp.inputs['From Max'].default_value = 0.7
    rmp.inputs['To Min'].default_value = 1 - staerke; rmp.inputs['To Max'].default_value = 1 + staerke * 0.5
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    nt.links.new(rp.outputs['Vector'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    nt.links.new(nz.outputs['Fac'], rmp.inputs['Value'])
    comb = nt.nodes.new('ShaderNodeCombineColor')
    for ch in ('Red', 'Green', 'Blue'): nt.links.new(rmp.outputs['Result'], comb.inputs[ch])
    nt.links.new(ca.outputs['Color'], mix.inputs[6]); nt.links.new(comb.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m

def flat_material(name, hexc, rauh=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hex3(hexc), 1); b.inputs['Roughness'].default_value = rauh
    return m

def skin_object(name, nodes, edges, levels=2, smooth_branch=0.6):
    me = bpy.data.meshes.new(name)
    me.from_pydata([p for p, _ in nodes], edges, [])
    o = link(bpy.data.objects.new(name, me))
    mod = o.modifiers.new('haut', 'SKIN'); mod.branch_smoothing = smooth_branch
    if not me.skin_vertices: me.skin_vertices.new()
    sv = me.skin_vertices[0].data
    for i, (_, r) in enumerate(nodes):
        sv[i].radius = (r, r) if not isinstance(r, tuple) else r
    sv[0].use_root = True
    sub = o.modifiers.new('glatt', 'SUBSURF'); sub.levels = levels; sub.render_levels = levels
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    for p in o.data.polygons: p.use_smooth = True
    return o

def cone(name, loc, size, rot, mat, verts=8, rund=False):
    if rund:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=loc)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=1, radius2=0.08, depth=2, location=loc)
    o = bpy.context.active_object; o.name = name
    o.scale = size; o.rotation_euler = [math.radians(a) for a in rot]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if not rund:
        # Spitze nach oben: Kegel steht auf seiner Grundfläche, Ursprung am Fuß
        for v in o.data.vertices: pass
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(mat)
    return o

def smooth(t): return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- Vierbeiner bauen
# Rumpf mit Hals und Kopf ist eine einzige Kette ohne Abzweig; Beine und Schwanz sind eigene Ketten, die oben im Rumpf
# stecken. So gibt es an den Ansätzen keine Zacken, wie sie der Hautmodifikator an Verzweigungen bildet.
DICK = 1.3     # Unterteilung schrumpft die Haut: Rumpf etwas dicker anlegen
BEIN = 0.8     # Beine dünner als in den Maßen

def build_quad(A):
    F = A['farben']
    bx = A['bx']
    breit = A.get('breit', 0.82)
    chain = A['rumpf'] + A['hals'] + A['kopf']
    nodes = [(Vector((0, y, z)), r * DICK) for (y, z, r) in chain]
    body = skin_object('koerper', nodes, [(i, i + 1) for i in range(len(nodes) - 1)])
    body.scale = (breit, 1, 1); bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
    bpy.context.view_layer.objects.active = body; bpy.ops.object.transform_apply(scale=True)
    mats = {'fell': fell_material('fell')}
    body.data.materials.append(mats['fell'])
    legs = {}
    ru, rm, rf = (r * BEIN for r in A['r_bein'])
    for side, sgn in (('l', 1), ('r', -1)):
        (sy, sz), (ky, kz), (py, pz) = A['v']
        pts = [((sgn * bx * 0.45, sy + 0.01, sz + 0.09), ru * 1.35), ((sgn * bx, sy, sz), ru), ((sgn * bx, ky, kz), rm),
               ((sgn * bx, py - 0.005, pz + rf * 0.9), rf), ((sgn * bx, py - rf * 1.3, pz + rf * 0.55), rf * 0.8)]
        legs[f'v{side}'] = skin_object(f'bein_v{side}', [(Vector(q), r) for q, r in pts], [(i, i + 1) for i in range(len(pts) - 1)])
        (hy, hz), (ny, nz), (gy, gz), (fy, fz) = A['h']
        pts = [((sgn * bx * 0.45, hy - 0.02, hz + 0.08), ru * 1.6), ((sgn * bx, hy, hz), ru * 1.25), ((sgn * bx, ny, nz), rm * 1.2),
               ((sgn * bx, gy, gz), rm * 0.8), ((sgn * bx, fy - 0.005, fz + rf * 0.9), rf), ((sgn * bx, fy - rf * 1.3, fz + rf * 0.55), rf * 0.8)]
        legs[f'h{side}'] = skin_object(f'bein_h{side}', [(Vector(q), r) for q, r in pts], [(i, i + 1) for i in range(len(pts) - 1)])
    for o in legs.values(): o.data.materials.append(mats['fell'])
    tail = None
    if A['schwanz']:
        y0, z0, r0 = A['rumpf'][0]
        pts = [((0, y0 - 0.04, z0), A['schwanz'][0][2] * 1.2)] + [((0, y, z), r) for (y, z, r) in A['schwanz']]
        tail = skin_object('schwanz', [(Vector(q), r * 1.15) for q, r in pts], [(i, i + 1) for i in range(len(pts) - 1)], levels=2)
        tail.data.materials.append(mats['fell'])
    head_parts, body_parts = [], []
    nose = Vector((0, A['kopf'][-1][0], A['kopf'][-1][1]))
    # Ohren
    k0r = A['kopf'][0][2]
    for e in A['ohren']:
        for sgn in (1, -1):
            x, y, z = e['at']
            # Der Kopf ist um DICK größer angelegt als in den Maßen: Ohren auf die Oberfläche setzen
            z += k0r * (DICK - 1) * 0.9; x *= breit * DICK * 0.95
            rx, ry, rz = e['kipp']
            if e.get('rund'):
                o = cone('ohr', (sgn * x, y, z), e['groesse'], (rx, sgn * (ry - rz), 0), mats['fell'], rund=True)
            else:
                bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=1, radius2=0.05, depth=1, location=(0, 0, 0.5))
                o = bpy.context.active_object; o.name = 'ohr'
                bpy.ops.object.transform_apply(location=True)   # Fuß bei 0, Spitze bei z = 1
                gx, gy, gz = e['groesse']
                o.scale = (gx, gy, gz)
                o.rotation_euler = (math.radians(rx), math.radians(sgn * (ry - rz)), 0)
                o.location = (sgn * x, y, z)
                bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
                o.data.materials.append(mats['fell'])
                if e.get('haengen'):
                    # Schlappohr: Spitze nach außen unten
                    for v in o.data.vertices:
                        t = max(0.0, (v.co.z - z) / gz) if gz else 0
                        v.co.z -= t * t * gz * 1.4; v.co.x += sgn * t * gz * 0.5
            for p in o.data.polygons: p.use_smooth = True
            o['ohr'] = 1
            if e.get('pinsel'): o['pinsel'] = 1
            if e.get('spitze_dunkel'): o['spitze_dunkel'] = 1
            head_parts.append(o)
    # Augen und Nase
    dark = flat_material('auge', '#100c0a', 0.25)
    kz = A['kopf'][1]
    hr = kz[2] * DICK
    for sgn in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=kz[2] * 0.2,
                                             location=(sgn * hr * breit * 0.72, kz[0] - hr * 0.42, kz[1] + hr * 0.3))
        o = bpy.context.active_object; o.data.materials.append(dark); head_parts.append(o)
    nmat = flat_material('nase', F['nase'], 0.35)
    nr = A['kopf'][-1][2] * DICK
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=nr * 0.62, location=nose + Vector((0, -nr * 0.62, nr * 0.1)))
    o = bpy.context.active_object; o.scale = (1, 0.6, 0.8); bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(nmat); head_parts.append(o)
    extra = A.get('extra', [])
    horn = flat_material('horn', '#e9e0cc', 0.4)
    if 'hauer' in extra:
        for sgn in (1, -1):
            n2 = A['kopf'][-2]
            bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.012, radius2=0.002, depth=0.07,
                                            location=(sgn * n2[2] * DICK * breit * 0.85, n2[0] - 0.02, n2[1] + 0.0), rotation=(math.radians(-30), math.radians(sgn * 30), 0))
            o = bpy.context.active_object; o.data.materials.append(horn); head_parts.append(o)
    if 'hoerner' in extra:
        hmat = flat_material('hornz', '#4a4036', 0.5)
        for sgn in (1, -1):
            k0 = A['kopf'][0]
            pts = [(sgn * 0.025, k0[0] - 0.01, k0[1] + 0.05), (sgn * 0.035, k0[0] + 0.04, k0[1] + 0.12), (sgn * 0.045, k0[0] + 0.11, k0[1] + 0.15), (sgn * 0.05, k0[0] + 0.16, k0[1] + 0.12)]
            o = skin_object('horn', [(Vector(p), r) for p, r in zip(pts, (0.018, 0.014, 0.009, 0.004))], [(0, 1), (1, 2), (2, 3)], levels=1)
            o.data.materials.append(hmat); head_parts.append(o)
    if 'bart' in extra:
        k3 = A['kopf'][-2]
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.018, radius2=0.004, depth=0.08, location=(0, k3[0] + 0.01, k3[1] - k3[2] * DICK - 0.03), rotation=(math.radians(180), 0, 0))
        o = bpy.context.active_object; o.data.materials.append(flat_material('bart', F['schnauze'], 0.9)); head_parts.append(o)
    if 'maehne' in extra:
        # kurze Stehmähne vom Widerrist über den Hals bis zwischen die Ohren
        pts = [A['rumpf'][-1], *A['hals'], A['kopf'][0]]
        nodes2 = [(Vector((0, y + 0.01, z + r * DICK * 0.85)), (0.018, 0.045)) for (y, z, r) in pts]
        o = skin_object('maehne', nodes2, [(i, i + 1) for i in range(len(nodes2) - 1)], levels=1)
        o.data.materials.append(flat_material('maehnef', F['spitze'], 0.9)); body_parts.append(o)
    if 'kamm' in extra:
        # Borstenkamm auf dem Rücken des Keilers
        pts = [A['rumpf'][1], A['rumpf'][2], A['rumpf'][3], A['rumpf'][4], A['hals'][0]]
        nodes2 = [(Vector((0, y, z + r * DICK * 0.92)), (0.02, 0.035)) for (y, z, r) in pts]
        o = skin_object('kamm', nodes2, [(i, i + 1) for i in range(len(nodes2) - 1)], levels=1)
        o.data.materials.append(flat_material('kammf', '#1e1915', 0.95)); body_parts.append(o)
    return dict(koerper=body, beine=legs, schwanz=tail, kopf=head_parts, teile=body_parts, mats=mats)


# Farbe je Eckpunkt: Rücken dunkel, Bauch hell (nach der Richtung der Fläche in Ruhelage), Beine unten, Schnauze,
# Schwanzspitze, Flecken, Streifen. rolle: 'koerper', 'bein' oder 'schwanz'
def paint(o, A, rolle):
    F = {k: Vector(hex3(v)) for k, v in A['farben'].items() if isinstance(v, str)}
    me = o.data
    at = me.color_attributes.get('fell') or me.color_attributes.new(name='fell', type='FLOAT_COLOR', domain='POINT')
    rumpf_y = [p[0] for p in A['rumpf']]
    y_snout = A['kopf'][-2][0] + 0.25 * (A['kopf'][-3][0] - A['kopf'][-2][0])
    leg_top = min(A['v'][0][1], A['h'][0][1])
    knee_z = A['v'][1][1]
    tip_y = A['schwanz'][-1][0] - 0.35 * (A['schwanz'][-1][0] - A['schwanz'][0][0]) if A['schwanz'] else 99
    seed = sum(map(ord, A['name'])) % 100
    in_leg = rolle == 'bein'
    in_tail = rolle == 'schwanz'
    for v in me.vertices:
        p, n = v.co, v.normal
        up = max(-1.0, min(1.0, n.z))
        t = smooth(max(0.0, min(1.0, (up + 0.35) / 0.9)))
        c = F['bauch'].lerp(F['ruecken'], t)
        if in_leg:
            # Beine nach unten in die Beinfarbe
            c = F['ruecken'].lerp(F['bauch'], 0.35)
            u = smooth(max(0.0, min(1.0, (leg_top - p.z) / max(0.05, leg_top - knee_z * 0.6))))
            c = c.lerp(F['beine'], u)
            if A.get('hufe') and p.z < 0.035: c = Vector(hex3('#2a221c'))
        if not in_leg and not in_tail and p.y < y_snout and p.z > leg_top * 0.6:
            u = smooth(max(0.0, min(1.0, (y_snout - p.y) / 0.05)))
            c = c.lerp(F['schnauze'], u)
        if A.get('weisse_kehle') and not in_leg and p.y < A['rumpf'][-1][0] + 0.02 and n.z < 0.2 and p.z > leg_top * 0.7:
            c = c.lerp(F['bauch'], 0.85)
        if in_tail and p.y > tip_y:
            c = c.lerp(F['spitze'], smooth(min(1.0, (p.y - tip_y) / 0.05)))
        if A.get('sattel') and n.z > 0.35 and rumpf_y[1] > p.y > rumpf_y[-1] and not in_leg:
            c = c.lerp(Vector(hex3(A['sattel'])), 0.55 * smooth((n.z - 0.35) / 0.6))
        if A.get('aalstrich') and n.z > 0.85 and not in_leg and p.y > A['kopf'][0][0]:
            c = c.lerp(Vector(hex3(A['aalstrich'])), 0.7)
        if A.get('flecken', 0) > 0 and not in_leg:
            f = noise.noise(Vector((p.x * 9 + seed, p.y * 9, p.z * 9)))
            if f > 0.55 - A['flecken'] * 0.6: c = c.lerp(Vector(hex3(A.get('fleck', '#3a2a20'))), 0.75 if A['name'] != 'Luchs' else 0.55)
        if A.get('streifen') and not in_leg:
            s = math.sin(p.y * 70 + noise.noise(Vector((p.x * 6, p.y * 6, p.z * 6))) * 3)
            if s > 0.55 and n.z > -0.2: c = c.lerp(Vector(hex3(A['streifen'])), 0.6)
        j = 1 + 0.06 * noise.noise(Vector((p.x * 23 + seed, p.y * 23, p.z * 23)))
        at.data[v.index].color = (c.x * j, c.y * j, c.z * j, 1.0)

def paint_ears(head_parts, A):
    F = {k: Vector(hex3(v)) for k, v in A['farben'].items() if isinstance(v, str)}
    for o in head_parts:
        if not o.get('ohr'): continue
        mo = o.data
        a2 = mo.color_attributes.new(name='fell', type='FLOAT_COLOR', domain='POINT')
        zs = [v.co.z for v in mo.vertices]; z0, z1 = min(zs), max(zs)
        for v in mo.vertices:
            u = (v.co.z - z0) / max(1e-4, z1 - z0)
            c = F['ruecken'] * 0.85
            if o.get('pinsel') and u > 0.75: c = Vector(hex3('#141210'))
            if o.get('spitze_dunkel') and u > 0.8: c = Vector(hex3('#1a1612'))
            a2.data[v.index].color = (*c, 1.0)


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (a + ab * t - p).length

def weigh(o, names, bones, arm):
    """Gewichte nach dem Abstand zu den Knochen (die zwei nächsten, weich gemischt), statt der Wärmeverteilung von
    Blender, die bei getrennten Teilen auch fremde Beine greift."""
    vgs = {n: o.vertex_groups.new(name=n) for n in names}
    for v in o.data.vertices:
        p = o.matrix_world @ v.co
        ds = sorted((seg_dist(p, bones[n][0], bones[n][1]), n) for n in names)[:2]
        w = [1 / (d ** 4 + 1e-8) for d, _ in ds]
        s = sum(w)
        for (d, n), wi in zip(ds, w): vgs[n].add([v.index], wi / s, 'REPLACE')
    o.parent = arm
    m = o.modifiers.new('skelett', 'ARMATURE'); m.object = arm


# ---------------------------------------------------------------- Skelett und Haltungen
class Rig:
    def __init__(self, A, parts):
        self.A = A
        bx = A['bx']
        P = lambda yz, sgn=1: Vector((sgn * bx, yz[0], yz[1]))
        rumpf = A['rumpf']
        self.body_h = Vector((0, rumpf[1][0], rumpf[1][1])); self.body_v = Vector((0, rumpf[-1][0], rumpf[-1][1]))
        neck0 = Vector((0, A['hals'][0][0], A['hals'][0][1]))
        poll = Vector((0, A['kopf'][0][0], A['kopf'][0][1])); nose = Vector((0, A['kopf'][-1][0], A['kopf'][-1][1]))
        ad = bpy.data.armatures.new('skelett'); arm = link(bpy.data.objects.new('skelett', ad)); self.arm = arm
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode='EDIT')
        eb = ad.edit_bones
        def bone(name, h, t, parent=None, connect=False):
            b = eb.new(name); b.head = h; b.tail = t
            if parent: b.parent = eb[parent]; b.use_connect = connect
            return b
        bone('koerper', self.body_h, self.body_v)
        bone('hals', neck0, poll, 'koerper')
        bone('kopf', poll, nose, 'hals', True)
        if A['schwanz']:
            s = [Vector((0, rumpf[0][0], rumpf[0][1]))] + [Vector((0, y, z)) for (y, z, _) in A['schwanz']]
            mid = s[len(s) // 2]
            bone('schwanz1', s[0], mid, 'koerper')
            bone('schwanz2', mid, s[-1] if (s[-1] - mid).length > 1e-3 else mid + Vector((0, 0.02, 0)), 'schwanz1', True)
        for side, sgn in (('l', 1), ('r', -1)):
            (sy, sz), (ky, kz), (py, pz) = A['v']
            bone(f'v{side}_ober', P((sy, sz), sgn), P((ky, kz), sgn), 'koerper')
            bone(f'v{side}_unter', P((ky, kz), sgn), P((py, pz), sgn), f'v{side}_ober', True)
            (hy, hz), (ny, nz), (gy, gz), (fy, fz) = A['h']
            bone(f'h{side}_ober', P((hy, hz), sgn), P((ny, nz), sgn), 'koerper')
            bone(f'h{side}_mitte', P((ny, nz), sgn), P((gy, gz), sgn), f'h{side}_ober', True)
            bone(f'h{side}_unter', P((gy, gz), sgn), P((fy, fz), sgn), f'h{side}_mitte', True)
        bpy.ops.object.mode_set(mode='OBJECT')
        # Gewichte
        bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in ad.bones}
        weigh(parts['koerper'], ['koerper', 'hals', 'kopf'], bones, arm)
        for k, o in parts['beine'].items():
            weigh(o, ['koerper', f'{k}_ober', f'{k}_unter'] if k[0] == 'v' else ['koerper', f'{k}_ober', f'{k}_mitte', f'{k}_unter'], bones, arm)
        if parts['schwanz']: weigh(parts['schwanz'], ['koerper', 'schwanz1', 'schwanz2'], bones, arm)
        for o in parts['kopf']: weigh(o, ['kopf'], bones, arm)
        for o in parts['teile']: weigh(o, ['koerper', 'hals', 'kopf'], bones, arm)
        alle = [parts['koerper'], *parts['beine'].values(), *parts['kopf'], *parts['teile']] + ([parts['schwanz']] if parts['schwanz'] else [])
        for o in alle: o.add_rest_position_attribute = True
        self.pb = arm.pose.bones
        for p in self.pb: p.rotation_mode = 'QUATERNION'
        self.REST = {b.name: b.matrix_local.copy() for b in ad.bones}
        self.L = {}
        for side, sgn in (('l', 1), ('r', -1)):
            (sy, sz), (ky, kz), (py, pz) = A['v']
            self.L[f'v{side}'] = ((P((ky, kz)) - P((sy, sz))).length, (P((py, pz)) - P((ky, kz))).length)
            (hy, hz), (ny, nz), (gy, gz), (fy, fz) = A['h']
            self.L[f'h{side}'] = ((P((ny, nz)) - P((hy, hz))).length, (P((gy, gz)) - P((ny, nz))).length, (P((fy, fz)) - P((gy, gz))).length)
        self.FOOT0 = {'vl': P(A['v'][2], 1), 'vr': P(A['v'][2], -1), 'hl': P(A['h'][3], 1), 'hr': P(A['h'][3], -1)}
        self.leg_len = A['v'][0][1]

    def aim(self, name, head, target):
        rest = self.REST[name]
        rdir = rest.to_3x3() @ Vector((0, 1, 0))
        q = rdir.rotation_difference((target - head).normalized())
        m = (q.to_matrix() @ rest.to_3x3()).to_4x4(); m.translation = head
        self.pb[name].matrix = m
        bpy.context.view_layer.update()

    def two_bone(self, a, b, root, goal, l1, l2, bend):
        d = goal - root
        dist = min(d.length, l1 + l2 - 1e-4); dn = d.normalized(); goal = root + dn * dist
        x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist); h = math.sqrt(max(0.0, l1 * l1 - x * x))
        perp = (bend - dn * bend.dot(dn)).normalized()
        joint = root + dn * x + perp * h
        self.aim(a, root, joint); self.aim(b, joint, goal)

    def reset(self):
        for p in self.pb: p.rotation_quaternion = (1, 0, 0, 0); p.location = (0, 0, 0)
        self.arm.rotation_euler = (0, 0, 0); self.arm.location = (0, 0, 0)
        bpy.context.view_layer.update()

    def pose(self, body_dz=0.0, pitch=0.0, roll=0.0, neck=0.0, head=0.0, tail=(0.0, 0.0), feet=None, hock_tilt=None):
        pb, REST = self.pb, self.REST
        R = Matrix.Rotation(math.radians(pitch), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Y')
        pivot = Vector((0, (self.body_h.y + self.body_v.y) / 2, self.body_v.z))
        pb['koerper'].matrix = Matrix.Translation(pivot + Vector((0, 0, body_dz))) @ R @ Matrix.Translation(-pivot) @ REST['koerper']
        bpy.context.view_layer.update()
        pb['hals'].rotation_quaternion = Quaternion((1, 0, 0), math.radians(neck))
        pb['kopf'].rotation_quaternion = Quaternion((1, 0, 0), math.radians(head))
        if 'schwanz1' in pb:
            pb['schwanz1'].rotation_quaternion = Quaternion((0, 0, 1), math.radians(tail[0])) @ Quaternion((1, 0, 0), math.radians(tail[1]))
            pb['schwanz2'].rotation_quaternion = Quaternion((0, 0, 1), math.radians(tail[0] * 0.8)) @ Quaternion((1, 0, 0), math.radians(tail[1] * 0.6))
        bpy.context.view_layer.update()
        bm = pb['koerper'].matrix @ REST['koerper'].inverted()
        feet = feet or self.FOOT0
        for side in ('l', 'r'):
            sh = bm @ REST[f'v{side}_ober'].translation
            self.two_bone(f'v{side}_ober', f'v{side}_unter', sh, feet[f'v{side}'], *self.L[f'v{side}'], Vector((0, -1, 0.1)))
            hip = bm @ REST[f'h{side}_ober'].translation
            hg = feet[f'h{side}']
            lift = max(0.0, hg.z) / max(0.05, self.leg_len * 0.5)
            tilt = (hock_tilt or {}).get(f'h{side}', 0.0)
            cdir = Vector((0, 0.25 + 0.5 * lift + tilt, 1)).normalized()
            hock = hg + cdir * self.L[f'h{side}'][2]
            self.two_bone(f'h{side}_ober', f'h{side}_mitte', hip, hock, self.L[f'h{side}'][0], self.L[f'h{side}'][1], Vector((0, -1, 0)))
            self.aim(f'h{side}_unter', hock, hg)


def foot_path(p, beta, stride, lift, base):
    if p < beta:
        return base + Vector((0, -stride / 2 + stride * p / beta, 0))
    q = (p - beta) / (1 - beta)
    return base + Vector((0, stride / 2 - stride * smooth(q), lift * math.sin(math.pi * q) ** 0.9))


def set_pose(rig, A, name):
    """Die sechs Haltungen des Bogens."""
    rig.reset()
    L = rig.leg_len
    F0 = rig.FOOT0
    if name == 'stehen':
        rig.pose(neck=0, head=0, tail=(4, 0))
    elif name in ('gehen1', 'gehen2'):
        t = 0.2 if name == 'gehen1' else 0.7
        stride = L * 0.75
        if A['gang'] == 'hoppeln':
            # Hase: Hinterläufe zusammen weit vorn, Vorderläufe hinten (gesammelt) oder gestreckt
            if name == 'gehen1':
                feet = {k: F0[k] + Vector((0, (-0.08 if k[0] == 'h' else 0.05), 0)) for k in F0}
                rig.pose(pitch=-6, neck=-5, feet=feet)
            else:
                feet = {k: F0[k] + Vector((0, (0.06 if k[0] == 'h' else -0.06), 0.03 if k[0] == 'v' else 0)) for k in F0}
                rig.pose(pitch=8, body_dz=0.02, neck=-8, feet=feet)
            return
        phase = {'hl': 0.0, 'vl': 0.25, 'hr': 0.5, 'vr': 0.75} if A['gang'] != 'pass' else {'hl': 0.0, 'vl': 0.08, 'hr': 0.5, 'vr': 0.58}
        feet = {k: foot_path((t - ph) % 1.0, 0.6, stride, L * 0.22, F0[k]) for k, ph in phase.items()}
        nod = math.sin(4 * math.pi * t)
        rig.pose(body_dz=-0.01 * L, roll=1.5 * math.sin(2 * math.pi * t), neck=2 + 3 * nod, head=1.5 * nod, tail=(8 * math.sin(2 * math.pi * t), 2), feet=feet)
    elif name == 'grasen':
        feet = dict(F0); feet['vl'] = F0['vl'] + Vector((0, -0.05 * L / 0.5, 0))
        down = {'schwein': (40, 25), 'wildschwein': (35, 30), 'baer': (45, 20), 'katze': (40, 25), 'hase': (45, 25)}.get(A['key'], (58, 22))
        rig.pose(pitch=-3, neck=down[0], head=down[1], tail=(6, 0), feet=feet)
    elif name == 'rennen':
        st = L * 1.1
        feet = {'vl': F0['vl'] + Vector((0, -st * 0.55, L * 0.25)), 'vr': F0['vr'] + Vector((0, -st * 0.4, L * 0.12)),
                'hl': F0['hl'] + Vector((0, st * 0.55, L * 0.2)), 'hr': F0['hr'] + Vector((0, st * 0.4, L * 0.1))}
        rig.pose(body_dz=L * 0.12, pitch=0, neck=-6, head=4, tail=(0, 18), feet=feet, hock_tilt={'hl': 0.9, 'hr': 0.7})
    elif name == 'erlegt':
        feet = {'vl': F0['vl'] + Vector((0, -L * 0.35, L * 0.1)), 'vr': F0['vr'] + Vector((0, -L * 0.25, L * 0.05)),
                'hl': F0['hl'] + Vector((0, L * 0.35, L * 0.1)), 'hr': F0['hr'] + Vector((0, L * 0.25, L * 0.05))}
        rig.pose(neck=-25, head=-10, tail=(0, 30), feet=feet, hock_tilt={'hl': 0.8, 'hr': 0.8})
        # auf die Seite legen und auf den Boden setzen
        rig.arm.rotation_euler = (0, math.radians(84), 0)
        bpy.context.view_layer.update()
        lo = lowest_z()
        rig.arm.location = (0, 0, -lo)
        bpy.context.view_layer.update()


def lowest_z():
    dg = bpy.context.evaluated_depsgraph_get()
    z = 1e9
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        mw = o.matrix_world
        for v in m.vertices: z = min(z, (mw @ v.co).z)
        e.to_mesh_clear()
    return z


# ---------------------------------------------------------------- Gans
def build_goose(A):
    F = A['farben']
    nodes = [((0, 0.16, 0.32), 0.05), ((0, 0.08, 0.30), 0.12), ((0, -0.04, 0.30), 0.12), ((0, -0.12, 0.34), 0.08),
             ((0, -0.16, 0.44), 0.045), ((0, -0.17, 0.56), 0.035), ((0, -0.17, 0.66), 0.035), ((0, -0.20, 0.70), 0.04), ((0, -0.26, 0.69), 0.025)]
    edges = [(i, i + 1) for i in range(len(nodes) - 1)]
    nodes = [(Vector(p), r) for p, r in nodes]
    body = skin_object('koerper', nodes, edges)
    body.data.materials.append(fell_material('fell', 0.9, 0.18, (30, 30, 30)))
    # Farbe: weiß, Rücken leicht grau
    me = body.data
    at = me.color_attributes.new(name='fell', type='FLOAT_COLOR', domain='POINT')
    for v in me.vertices:
        c = Vector(hex3(F['koerper'])).lerp(Vector(hex3(F['fluegel'])), smooth(max(0, v.normal.z)))
        at.data[v.index].color = (*c, 1)
    head = []
    bm_ = flat_material('schnabel', F['schnabel'], 0.4)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.022, radius2=0.006, depth=0.09, location=(0, -0.31, 0.685), rotation=(math.radians(95), 0, 0))
    o = bpy.context.active_object; o.data.materials.append(bm_); head.append(o)
    dark = flat_material('auge', '#100c0a', 0.3)
    for sgn in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.007, location=(sgn * 0.028, -0.215, 0.71))
        o = bpy.context.active_object; o.data.materials.append(dark); head.append(o)
    # Flügel als flache Ellipsoide an den Seiten
    wings = []
    wm = fell_material('fluegel', 0.9, 0.25, (40, 10, 40))
    for sgn in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=(sgn * 0.10, 0.04, 0.34))
        o = bpy.context.active_object; o.scale = (0.035, 0.17, 0.07); o.rotation_euler = (math.radians(-8), 0, 0)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        o.data.materials.append(wm)
        a2 = o.data.color_attributes.new(name='fell', type='FLOAT_COLOR', domain='POINT')
        for v in o.data.vertices: a2.data[v.index].color = (*Vector(hex3(F['fluegel'])), 1)
        for p in o.data.polygons: p.use_smooth = True
        o['fluegel'] = sgn; wings.append(o)
    legs = []
    lm = flat_material('beine', F['beine'], 0.5)
    for sgn in (1, -1):
        o = skin_object('bein', [(Vector((sgn * 0.05, 0.0, 0.26)), 0.02), (Vector((sgn * 0.05, 0.0, 0.12)), 0.012), (Vector((sgn * 0.05, -0.01, 0.01)), 0.01)], [(0, 1), (1, 2)], levels=1)
        bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.04, radius2=0.01, depth=0.008, location=(sgn * 0.05, -0.03, 0.004))
        f = bpy.context.active_object
        for x in (o, f): x.data.materials.append(lm)
        legs.append((o, f, sgn))
    # Skelett
    ad = bpy.data.armatures.new('skelett'); arm = link(bpy.data.objects.new('skelett', ad))
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = ad.edit_bones
    def bone(n, h, t, p=None, c=False):
        b = eb.new(n); b.head = h; b.tail = t
        if p: b.parent = eb[p]; b.use_connect = c
    bone('koerper', (0, 0.14, 0.31), (0, -0.10, 0.33))
    bone('hals', (0, -0.12, 0.36), (0, -0.17, 0.62), 'koerper')
    bone('kopf', (0, -0.17, 0.62), (0, -0.30, 0.69), 'hals', True)
    for sgn, s in ((1, 'l'), (-1, 'r')):
        bone(f'bein_{s}', (sgn * 0.05, 0.0, 0.27), (sgn * 0.05, -0.01, 0.0), 'koerper')
        bone(f'fluegel_{s}', (sgn * 0.09, -0.08, 0.37), (sgn * 0.09, 0.18, 0.34), 'koerper')
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    def fix(o, bn):
        vg = o.vertex_groups.new(name=bn); vg.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
        o.parent = arm; m = o.modifiers.new('skelett', 'ARMATURE'); m.object = arm
    for o in head: fix(o, 'kopf')
    for o in wings: fix(o, f"fluegel_{'l' if o['fluegel'] > 0 else 'r'}")
    for o, f, sgn in legs: fix(o, f"bein_{'l' if sgn > 0 else 'r'}"); fix(f, f"bein_{'l' if sgn > 0 else 'r'}")
    for o in [body] + head + wings: o.add_rest_position_attribute = True
    for p in arm.pose.bones: p.rotation_mode = 'XYZ'
    return arm


def goose_pose(arm, name):
    pb = arm.pose.bones
    for p in pb: p.rotation_euler = (0, 0, 0); p.location = (0, 0, 0)
    arm.rotation_euler = (0, 0, 0); arm.location = (0, 0, 0)
    r = math.radians
    if name == 'stehen': pass
    elif name in ('gehen1', 'gehen2'):
        s = 1 if name == 'gehen1' else -1
        pb['bein_l'].rotation_euler = (r(22 * s), 0, 0); pb['bein_r'].rotation_euler = (r(-22 * s), 0, 0)
        pb['koerper'].rotation_euler = (0, r(5 * s), 0); pb['hals'].rotation_euler = (r(-6), 0, 0)
    elif name == 'grasen':
        pb['hals'].rotation_euler = (r(75), 0, 0); pb['kopf'].rotation_euler = (r(25), 0, 0); pb['koerper'].rotation_euler = (r(8), 0, 0)
    elif name == 'rennen':
        pb['bein_l'].rotation_euler = (r(30), 0, 0); pb['bein_r'].rotation_euler = (r(-30), 0, 0)
        pb['hals'].rotation_euler = (r(-25), 0, 0); pb['kopf'].rotation_euler = (r(10), 0, 0)
        # Flügel ausgebreitet
        pb['fluegel_l'].rotation_euler = (0, r(-70), r(-25)); pb['fluegel_r'].rotation_euler = (0, r(70), r(25))
    elif name == 'erlegt':
        pb['hals'].rotation_euler = (r(-60), r(30), 0); pb['bein_l'].rotation_euler = (r(-50), 0, 0); pb['bein_r'].rotation_euler = (r(-40), 0, 0)
        bpy.context.view_layer.update()
        arm.rotation_euler = (0, r(80), 0); bpy.context.view_layer.update()
        arm.location = (0, 0, -lowest_z())
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- Rendern
LINE = 3
SS = 2
def render_setup(sc, px_m, cell, height):
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    el, az = math.radians(30), math.radians(45)
    target = Vector((0, 0, height * 0.45))
    cam.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * 20
    cam.rotation_euler = (math.radians(90) - el, 0, az)
    # ein Meter senkrecht = px_m Bildpunkte: senkrechte Strecke h erscheint als h*cos(el) in der Bildebene
    cam.data.ortho_scale = math.cos(el) * cell / px_m
    cam.data.clip_start, cam.data.clip_end = 0.1, 100
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 3.4; sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
    world = bpy.data.worlds.new('welt'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1.3
    r = sc.render
    r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(opt.get('samples', 24)); sc.cycles.use_denoising = True
    r.resolution_x = r.resolution_y = cell * SS; r.film_transparent = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return cam

def outline(a, cell):
    m = a[..., 3] > 0.35
    d = m.copy()
    for _ in range(LINE * SS // 2 + 1):
        e = d.copy(); e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]; d = e
    edge = d & ~m
    a[edge] = (0.16, 0.11, 0.08, 0.9)
    soft = (a[..., 3] > 0.02) & ~m & ~edge
    a[soft] = (0.16, 0.11, 0.08, 0.9)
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
    a = a.reshape(cell * SS, cell * SS, 4)[::-1].copy()   # oben zuerst
    bpy.data.images.remove(im)
    return outline(a, cell)

POSEN = ['stehen', 'gehen1', 'gehen2', 'grasen', 'rennen', 'erlegt']

def make(key):
    sc = reset_scene()
    sc.render.fps = 24
    if key == 'gans':
        A = dict(GANS, key='gans')
        arm = build_goose(A)
        posefn = lambda n: goose_pose(arm, n)
        root = arm
        height = 0.72
    else:
        A = dict(ARTEN[key], key=key)
        parts = build_quad(A)
        paint(parts['koerper'], A, 'koerper')
        for o in parts['beine'].values(): paint(o, A, 'bein')
        if parts['schwanz']: paint(parts['schwanz'], A, 'schwanz')
        paint_ears(parts['kopf'], A)
        rig = Rig(A, parts)
        posefn = lambda n: set_pose(rig, A, n)
        root = rig.arm
        height = max(z for (_, z, r) in A['kopf']) + 0.1
    px_m = float(A['px_m'])
    if key == 'gans': length = 0.6
    else:
        ys = [p[0] for p in A['rumpf'] + A['kopf'] + A['schwanz']]
        length = max(ys) - min(ys) + 0.15
    cell = int(math.ceil(max(height * 1.5, length * 1.25) * px_m * 1.3 / 8) * 8)
    cam = render_setup(sc, px_m, cell, height)
    bpy.context.view_layer.update()
    fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
    anchor = (fx * cell, (1 - fy) * cell)
    tmp = os.path.join(OUT, f'_{key}.png')
    cells = []
    rows = [0] if opt.get('probe') else [0, 1]
    posen = POSEN[:1] if opt.get('probe') else POSEN
    for row in rows:
        for pose in posen:
            posefn(pose)
            # Zeile 1: von hinten (schaut nach +y, im Bild nach rechts oben)
            root.rotation_euler = (root.rotation_euler[0], root.rotation_euler[1], math.radians(180 * row))
            if pose == 'erlegt':
                # die Drehung um die Längsachse bleibt, gedreht wird um die Hochachse der Welt
                root.rotation_euler = (0, math.radians(84 if key != 'gans' else 80), math.radians(180 * row))
            bpy.context.view_layer.update()
            print(key, row, pose, flush=True)
            cells.append((row, pose, render_cell(sc, tmp, cell)))
    os.remove(tmp)
    # Gemeinsamer Ausschnitt aller Zellen, Fußpunkt fest
    al = np.zeros((cell, cell), bool)
    for _, _, a in cells: al |= a[..., 3] > 0.02
    ys, xs = np.where(al)
    x0, x1, y0, y1 = max(0, xs.min() - 2), min(cell, xs.max() + 3), max(0, ys.min() - 2), min(cell, ys.max() + 3)
    cw, ch = x1 - x0, y1 - y0
    ncol = len(posen)
    sheet = np.zeros((ch * len(rows), cw * ncol, 4), np.float32)
    for row, pose, a in cells:
        c = posen.index(pose)
        sheet[row * ch:(row + 1) * ch, c * cw:(c + 1) * cw] = a[y0:y1, x0:x1]
    # Höhe des stehenden Tiers im Bild
    st = cells[0][2][..., 3] > 0.3
    ys2 = np.where(st.any(1))[0]
    h_px = int(ys2.max() - ys2.min() + 1)
    img = bpy.data.images.new(key, cw * ncol, ch * len(rows), alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(sheet[::-1]).ravel())
    img.filepath_raw = os.path.join(OUT, f'{key}.png'); img.file_format = 'PNG'; img.save()
    info = {'zelle': [int(cw), int(ch), round(anchor[0] - x0, 1), round(anchor[1] - y0, 1)], 'k': round(EINHEIT / px_m, 4),
            'px_m': px_m, 'hoehe_px': h_px, 'name': A['name']}
    print('fertig', key, info, flush=True)
    return info

meta_path = os.path.join(OUT, 'tiere.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
for key in NUR:
    meta[key] = make(key)
    json.dump(meta, open(meta_path, 'w'), indent=1, ensure_ascii=False)
print('alle fertig')
