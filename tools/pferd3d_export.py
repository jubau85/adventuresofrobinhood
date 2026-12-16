# Pferd als Spielmodell für die 3D-Ansicht (nah3d.js): aus dem gerigten Meshy-Pferd (tools/pferd.py --meshy, in
# quellen/meshy/pferd/) ein Gitter mit einer Textur und den Gangarten.
#
#   /opt/blender-venv/bin/python -I tools/pferd3d_export.py -- <pferd.glb> <ziel.glb> [--dreiecke 7000] [--textur 1024]
#
# - Rumpf (30 000 Dreiecke) auf rund --dreiecke Dreiecke verdichtet (Kollaps je Texturinsel, Gewichte bleiben),
#   Steigbügelringe ebenso; Decke und Schabracke einmal unterteilt; Sattel, Knauf und Riemen bleiben.
# - Alles zu einem Gitter an einem Skelett (17 Knochen, darunter 'sattel': tiefster Punkt der Sitzfläche, und
#   'kopfmitte' für die Zügel).
# - Eine Textur (--textur Bildpunkte im Quadrat): oben das Fell der Meshy-Bemalung, unten ein Streifen Farbfelder für
#   Leder, Decke, Metall und Schabracke; deren Flächen zeigen auf die Mitte ihres Felds. Cyan (Fell des Reitpferds,
#   Schabracke des Rosses) färbt das Spiel wie die Wappenfarbe der Figuren (nah3d.js N3_KOPF).
# - Bewegungen wie in tools/pferd.py: stehen, schritt, galopp (und grasen beim Reitpferd), 24 Bilder je Sekunde.
# Schaut nach -y (in three.js +z), Ursprung am Boden unter der Rumpfmitte, Meter.
import bpy, sys, os
from mathutils import Vector
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
EIN, AUS = argv[0], argv[1]
DREIECKE = int(argv[argv.index('--dreiecke') + 1]) if '--dreiecke' in argv else 7000
TEX = int(argv[argv.index('--textur') + 1]) if '--textur' in argv else 1024
STREIFEN = TEX // 16   # Höhe des Farbfeld-Streifens unten

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=EIN)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
# Reste ohne Skelett (Hilfskugel) weg
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.parent is not arm:
        bpy.data.objects.remove(o, do_unlink=True)
teile = [o for o in bpy.data.objects if o.type == 'MESH']
for o in [arm] + teile:
    assert all(abs(x - y) < 1e-5 for r0, r1 in zip(o.matrix_world, np.eye(4)) for x, y in zip(r0, r1)), f'{o.name}: nicht im Ursprung'


def verdichten(o, ziel):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    # Nicht verschweißen: Die Meshy-Inseln liegen getrennt, verschweißt kippen beim Kollaps ein Fünftel der Flächen
    # (Normalen gegen die Windung). Getrennt verdichtet bleiben Normalen und Texturkoordinaten jeder Insel heil.
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for p in o.data.polygons: p.use_smooth = True
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n <= ziel: return
    m = o.modifiers.new('dicht', 'DECIMATE')
    m.decimate_type = 'COLLAPSE'; m.ratio = ziel / n; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_move_to_index(modifier='dicht', index=0)
    bpy.ops.object.modifier_apply(modifier='dicht')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
    print(o.name, n, '->', sum(len(p.vertices) - 2 for p in o.data.polygons), 'Dreiecke')


def glaetten(o):
    # Grob gebaute Tücher (Schabracke 224 Flächen, Decke): einmal unterteilt, sonst zeigt das Licht jede Kante
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for p in o.data.polygons: p.use_smooth = True
    m = o.modifiers.new('glatt', 'SUBSURF')
    m.levels = 1; m.render_levels = 1
    bpy.ops.object.modifier_move_to_index(modifier='glatt', index=0)
    bpy.ops.object.modifier_apply(modifier='glatt')
    # 2 cm von der Rumpfachse weg (Linie längs in 1,1 m Höhe): der verdichtete Leib stäche sonst stellenweise durch
    for v in o.data.vertices:
        d = Vector((v.co.x, 0.0, v.co.z - 1.1))
        if d.length > 1e-6: v.co += d.normalized() * 0.02
    print(o.name, 'unterteilt', len(o.data.polygons), 'Flächen')


for o in teile:
    if o.name == 'pferd': verdichten(o, DREIECKE)
    elif o.name.startswith('Torus'): verdichten(o, 96)
    elif o.name in ('schabracke', 'decke'): glaetten(o)

# Farbfelder: je Werkstoff ohne Bild seine Grundfarbe (linear -> sRGB)
fell_mat = next(m for m in bpy.data.materials if m.node_tree and any(n.type == 'TEX_IMAGE' for n in m.node_tree.nodes))
fell_img = next(n.image for n in fell_mat.node_tree.nodes if n.type == 'TEX_IMAGE')
flach = []
for o in teile:
    for m in o.data.materials:
        if m and m is not fell_mat and m not in flach: flach.append(m)
def srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)
farben = []
for m in flach:
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    farben.append(srgb(np.array(bsdf.inputs['Base Color'].default_value[:3])))
    print('Farbfeld', m.name, np.round(farben[-1] * 255).astype(int))

# Textur: Fell auf TEX × (TEX - STREIFEN) gestaucht, darunter die Felder (Blender zählt Zeilen von unten)
FH = TEX - STREIFEN
klein = fell_img.copy()
klein.scale(TEX, FH)
neu = np.array(klein.pixels[:], dtype=np.float32).reshape(FH, TEX, 4)


def wappen_maske(c):
    # Wie nah3d.js nahGewicht (Farbanpassung nahGrade, dann Farbton um 182°, Sättigung ab 0,18, Helligkeit ab 0,12)
    c = np.clip(c * 1.25, 0, 1) ** 0.92
    c = np.clip((c - 0.5) * 1.08 + 0.5, 0, 1)
    l = (c * [0.299, 0.587, 0.114]).sum(-1, keepdims=True)
    c = np.clip(np.clip(l + (c - l) * 1.35, 0, 1) * [1.05, 1.015, 0.95], 0, 1)
    mx, mn = c.max(-1), c.min(-1)
    d = np.maximum(mx - mn, 1e-6)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(mx == r, np.mod((g - b) / d, 6), np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = (mx - mn) / np.maximum(mx, 1e-6)
    return np.clip(1 - abs(h - 182) / 26, 0, 1) * np.clip((s - 0.18) / 0.2, 0, 1) * (mx >= 0.12)


def fenster(x, k, f):
    # f über ein k × k-Fenster, getrennt nach Zeilen und Spalten, am Rand fortgesetzt
    r = k // 2
    for ax in (0, 1):
        p = np.pad(x, [(r, r) if i == ax else (0, 0) for i in range(2)], mode='edge')
        x = f(np.lib.stride_tricks.sliding_window_view(p, k, axis=ax), axis=-1)
    return x


def weich(x, s):
    # Gaußsche Unschärfe mit Breite s Bildpunkten
    r = int(3 * s); t = np.arange(-r, r + 1); g = np.exp(-t * t / (2.0 * s * s)); g /= g.sum()
    for ax in (0, 1):
        x = np.apply_along_axis(lambda m: np.convolve(np.pad(m, r, mode='edge'), g, mode='valid'), ax, x)
    return x


# Ross: Meshy hat die Schabracke auch ins Fell gemalt, in dunklem Cyan. Wo die Maske des Spiels es findet, auf die
# Helligkeit des Schabracken-Felds gehoben; die gemalten Falten bleiben als Unterschied der Helligkeit
namen = [m.name for m in flach]
if 'schabracke' in namen:
    cs, c = farben[namen.index('schabracke')], neu[..., :3]
    w = wappen_maske(c)
    v = c.max(-1)
    vm = float(np.median(v[w > 0.5])) if (w > 0.5).any() else 1.0
    # Die dunklen Faltenlinien fallen aus der Maske: schließen (erst weiten, dann schrumpfen), Licht weich gemittelt
    a = fenster(fenster(np.clip(w * 1.5, 0, 1), 7, np.max), 7, np.min)[..., None]
    innen = (w > 0.2).astype(np.float32)
    rel = np.clip(weich(v * innen, 4) / np.maximum(weich(innen, 4), 1e-3) / max(vm, 1e-3), 0.75, 1.15)[..., None]
    neu[..., :3] = c * (1 - a) + np.clip(cs * rel, 0, 1) * a
    print('Schabracke im Fell angehoben: Anteil %.3f, Mitte vorher %.3f' % ((a > 0.05).mean(), vm))
bild = np.ones((TEX, TEX, 4), np.float32)
bild[STREIFEN:] = neu
feld = TEX // max(4, len(flach))
for i, c in enumerate(farben):
    bild[:STREIFEN, i * feld:(i + 1) * feld, :3] = c
    bild[:STREIFEN, i * feld:(i + 1) * feld, 3] = 1
img = bpy.data.images.new('pferd3d', TEX, TEX, alpha=False)
img.pixels[:] = bild.ravel()
img.file_format = 'JPEG'

# Texturkoordinaten: Fell in den oberen Teil, flache Werkstoffe auf die Mitte ihres Felds
for o in teile:
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    mats = list(me.materials)
    for p in me.polygons:
        m = mats[p.material_index] if p.material_index < len(mats) else None
        for li in p.loop_indices:
            if m is fell_mat:
                u, v = uv[li].uv
                uv[li].uv = (u, STREIFEN / TEX + v * FH / TEX)
            else:
                i = flach.index(m) if m in flach else 0
                uv[li].uv = ((i + 0.5) * feld / TEX, 0.5 * STREIFEN / TEX)

stoff = bpy.data.materials.new('pferd3d')
stoff.use_nodes = True
nt = stoff.node_tree
bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.7
bsdf.inputs['Metallic'].default_value = 0.0
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
nt.links.new(tx.outputs['Color'], bsdf.inputs['Base Color'])
for o in teile:
    o.data.materials.clear(); o.data.materials.append(stoff)

# Zusammenfügen
bpy.ops.object.select_all(action='DESELECT')
for o in teile: o.select_set(True)
haupt = next(o for o in teile if o.name == 'pferd')
bpy.context.view_layer.objects.active = haupt
bpy.ops.object.join()
haupt.name = 'pferd3d'
me = haupt.data
me.validate(clean_customdata=False)
print('Gitter', len(me.vertices), 'Ecken', sum(len(p.vertices) - 2 for p in me.polygons), 'Dreiecke', 'Gruppen', len(haupt.vertex_groups))
lo = np.min([v.co[:] for v in me.vertices], axis=0); hi = np.max([v.co[:] for v in me.vertices], axis=0)
print('Ausdehnung (Blender x y z)', np.round(lo, 3), np.round(hi, 3))
for b in arm.data.bones:
    print('Knochen', b.name, np.round(b.head_local[:], 3))

os.makedirs(os.path.dirname(os.path.abspath(AUS)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=AUS, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
                          export_force_sampling=True, export_frame_range=False, export_apply=False,
                          export_image_format='JPEG', export_jpeg_quality=86, export_texcoords=True, export_normals=True,
                          export_tangents=False, export_materials='EXPORT', export_yup=True, export_skins=True,
                          export_morph=False, export_lights=False, export_cameras=False)
print('geschrieben', AUS, os.path.getsize(AUS))
