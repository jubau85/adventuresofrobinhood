# Wagen und Blide aus den Meshy-Modellen (tools/meshy_wagen.py) als Bildbögen fürs Spiel, in Blender:
# - Wagen: Die Räder, die Meshy trotz allem an den Kasten gesetzt hat, werden herausgeschnitten (Zylinder um die Achse,
#   nur außen und unter dem Wagenboden), an ihre Stelle kommen vier Meshy-Räder (rad.glb), die sich drehen.
#   4 Bilder je Richtung: eine Zwölftel-Umdrehung (12 Speichen), danach sieht das Rad wieder gleich aus.
# - Blide: Gestell und Wurfarm getrennt; der Arm hängt an der Achse oben im Gestell (Gegengewicht kurz, Schleuder lang).
#   12 Bilder: gespannt, Wurf (4 Bilder), Ausschwingen, Zurückwinden (6 Bilder).
# Ansicht wie tools/sprites.py: orthografisch, 30° von oben, 45° gedreht (2:1-Schrägansicht), 8 Richtungen; Richtung d
# dreht das Modell um 45° · d (vorn = −Y bei d = 0, wie die Figuren).
# Aufruf: /opt/blender-venv/bin/python tools/wagen.py <meshy-ordner> <ausgabe> [teil ...]
# Ausgabe: <ausgabe>/<teil>.png (Spalten = Bilder, Zeilen = Richtungen) und wagen.json (Zelle, Fußpunkt, Maßstab).
import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SRC, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1]); os.makedirs(OUT, exist_ok=True)
ONLY = argv[2:]
UPM = 16.68          # Spielpixel je Meter in der Bildebene (Figur 1,8 m = 26 px hoch, FIG3D_H in render.js)
SS = 2               # doppelt so groß rendern, dann verkleinern

# Wagen: Räder (x-Mitte, z-Mitte, Radius in Modell-Einheiten), Innenkante der Räder (|y|), Radebene, vorn (+1 = +X),
# echter Radradius in Metern; Faktor k: Bildpixel je Spielpixel
WAGEN = {
    'kutsche': dict(raeder=[(0.60, -0.533, 0.333), (-0.40, -0.533, 0.32)], yin=0.45, yw=0.55, vorn=-1, rm=0.5),
    'post': dict(raeder=[(0.667, -0.393, 0.263), (-0.627, -0.393, 0.263)], yin=0.35, yw=0.43, vorn=-1, rm=0.5),
    'gaukler': dict(raeder=[(0.64, -0.423, 0.27), (-0.467, -0.43, 0.297)], yin=0.36, yw=0.44, vorn=-1, rm=0.5),
    'karren': dict(raeder=[(0.39, -0.283, 0.185), (-0.35, -0.283, 0.19)], yin=0.34, yw=0.42, vorn=1, rm=0.42),
    'handel': dict(raeder=[(0.60, -0.467, 0.267), (-0.593, -0.467, 0.267)], yin=0.39, yw=0.48, vorn=1, rm=0.5),
}
WAGEN_K, WAGEN_CELL, WAGEN_BILDER = 3, 288, 4
BLIDE_K, BLIDE_CELL = 2, 448
# Blide: Gestell 4,5 m hoch, Achse oben (Modell z 0,52), Arm: Drehpunkt dort, wo der Balken auf den Kasten trifft
GESTELL_M = 4.5 / 1.4
ARM_M = 4.5
ARM_PIVOT = Vector((0.22, 0.0, -0.17))
# Arm-Neigung je Bild (Grad über der Waagerechten, zum Heck hin): gespannt, Wurf, Ausschwingen, Zurückwinden
# (gespannt liegt die Schleuderspitze am Boden: Achse 3,9 m, langer Arm 5,3 m)
BLIDE_WINKEL = [-46, -38, -12, 30, 93, 84, 62, 40, 18, -5, -26, -42]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 4.2; sun.data.angle = math.radians(8); sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
    rim = bpy.data.objects.new('gegenlicht', bpy.data.lights.new('gegenlicht', 'SUN')); sc.collection.objects.link(rim)
    rim.data.energy = 2.0; rim.data.angle = math.radians(20); rim.rotation_euler = (math.radians(-55), 0, math.radians(45))
    w = bpy.data.worlds.new('welt'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    return sc

def load(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f'{name}.glb'))
    obs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    o = obs[0]
    # Transformationen festschreiben: Ecken in Modell-Einheiten wie gemessen
    for x in [x for x in bpy.data.objects if x not in before and x.parent is None and x != o]: pass
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4)
    for x in [x for x in bpy.data.objects if x not in before and x != o]: bpy.data.objects.remove(x)
    return o

def delete_verts(o, pred):
    bm = bmesh.new(); bm.from_mesh(o.data)
    kill = [v for v in bm.verts if pred(v.co)]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(o.data); bm.free()
    return len(kill)

def camera(sc, cell, upm_img, target):
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    el, az = math.radians(30), math.radians(45)
    cam.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * 30
    cam.rotation_euler = (math.radians(90) - el, 0, az)
    cam.data.ortho_scale = cell / upm_img
    cam.data.clip_start, cam.data.clip_end = 0.1, 200
    sc.render.resolution_x = sc.render.resolution_y = cell * SS
    return cam

def render_cell(sc, tmp):
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(tmp, check_existing=False)
    w = im.size[0]
    px = np.empty(w * w * 4, dtype=np.float32); im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    if SS == 1: return px
    # flächig verkleinern (vormultipliziert, keine hellen Säume)
    c = w // SS
    a = px.reshape(w, w, 4)
    pm = a[:, :, :3] * a[:, :, 3:4]
    pm = pm.reshape(c, SS, c, SS, 3).sum(axis=(1, 3)); al = a[:, :, 3].reshape(c, SS, c, SS).sum(axis=(1, 3))
    out = np.zeros((c, c, 4), dtype=np.float32)
    ok = al > 0
    out[:, :, :3][ok] = pm[ok] / al[ok][:, None]
    out[:, :, 3] = al / (SS * SS)
    return out.reshape(-1)

def sheet(name, cells, cell, frames, dirs):
    img = bpy.data.images.new(f'bogen_{name}', cell * frames, cell * dirs, alpha=True)
    big = np.zeros((cell * dirs, cell * frames, 4), dtype=np.float32)
    # Blender-Bilder beginnen unten links: Richtung 0 in die oberste Zeile
    for (d, f), src in cells.items():
        r0 = (dirs - 1 - d) * cell
        big[r0:r0 + cell, f * cell:(f + 1) * cell] = src.reshape(cell, cell, 4)
    img.pixels.foreach_set(big.reshape(-1))
    img.filepath_raw = os.path.join(OUT, f'{name}.png'); img.file_format = 'PNG'; img.save()

meta_path = os.path.join(OUT, 'wagen.json')
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
tmp = os.path.join(OUT, '_tmp.png')

# ---------------------------------------------------------------- Wagen
for name, W in WAGEN.items():
    if ONLY and name not in ONLY: continue
    sc = reset()
    body = load(name)
    yin = W['yin']
    def wheel_vert(co):
        if abs(co.y) < yin: return False
        for cx, cz, r in W['raeder']:
            if (co.x - cx) ** 2 + (co.z - cz) ** 2 < (r * 1.07) ** 2 and co.z < cz + 0.8 * r: return True
        return False
    print('Räder entfernt', name, delete_verts(body, wheel_vert), flush=True)
    rad_src = load('rad')
    wheels = []
    for cx, cz, r in W['raeder']:
        for side in (1, -1):
            wo = rad_src.copy(); wo.data = rad_src.data; sc.collection.objects.link(wo)
            s = r / 0.949
            wo.scale = (s, s, s); wo.location = (cx, side * W['yw'], cz)
            wheels.append(wo)
    bpy.data.objects.remove(rad_src) if rad_src.users_collection else None
    # Wurzel: dreht den Wagen nach vorn = −Y, Maßstab in Meter, Räder unten auf den Boden
    root = bpy.data.objects.new('wurzel', None); sc.collection.objects.link(root)
    unit = W['rm'] / (sum(r for _, _, r in W['raeder']) / len(W['raeder']))
    zmin = min(cz - r for _, cz, r in W['raeder'])
    base = bpy.data.objects.new('modell', None); sc.collection.objects.link(base)
    base.parent = root
    base.rotation_euler = (0, 0, math.radians(90 if W['vorn'] < 0 else -90))
    base.scale = (unit, unit, unit)
    base.location = (0, 0, -zmin * unit)
    body.parent = base
    for wo in wheels: wo.parent = base
    upm_img = UPM * WAGEN_K
    cam = camera(sc, WAGEN_CELL, upm_img, Vector((0, 0, 1.1)))
    bpy.context.view_layer.update()
    fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
    cells = {}
    spin = -1 if W['vorn'] < 0 else 1
    for d in range(8):
        root.rotation_euler = (0, 0, math.radians(45 * d))
        for f in range(WAGEN_BILDER):
            for wo in wheels: wo.rotation_euler = (0, math.radians(spin * 30 * f / WAGEN_BILDER), 0)
            cells[(d, f)] = render_cell(sc, tmp)
        print(name, 'Richtung', d, flush=True)
    sheet(name, cells, WAGEN_CELL, WAGEN_BILDER, 8)
    meta[name] = {'zelle': WAGEN_CELL, 'k': 1 / WAGEN_K, 'fuss': [round(fx * WAGEN_CELL, 1), round((1 - fy) * WAGEN_CELL, 1)], 'bilder': WAGEN_BILDER, 'richtungen': 8}
    json.dump(meta, open(meta_path, 'w'), indent=1)

# ---------------------------------------------------------------- Blide
if not ONLY or 'blide' in ONLY:
    sc = reset()
    frame = load('blide_gestell')
    arm = load('blide_arm')
    # Stützbein unter dem Balken (Meshy hat den Arm auf einen Bock gestellt): weg
    def leg(co):
        if not (-0.82 < co.x < -0.36): return False
        mid = -0.18 + (0.27 - co.x) * 0.31
        return co.z < mid - 0.06
    print('Bein entfernt', delete_verts(arm, leg), flush=True)
    root = bpy.data.objects.new('wurzel', None); sc.collection.objects.link(root)
    fz = min(v.co.z for v in frame.data.vertices)
    fb = bpy.data.objects.new('gestell', None); sc.collection.objects.link(fb); fb.parent = root
    fb.scale = (GESTELL_M,) * 3; fb.location = (0, 0, -fz * GESTELL_M)
    frame.parent = fb
    axle_z = (0.52 - fz) * GESTELL_M
    pivot = bpy.data.objects.new('achse', None); sc.collection.objects.link(pivot); pivot.parent = root
    pivot.location = (0, 0, axle_z)
    ab = bpy.data.objects.new('arm', None); sc.collection.objects.link(ab); ab.parent = pivot
    # Arm um 90° gedreht: sein langes Ende (−X, Schleuder) zeigt bei Winkel 0 nach hinten (+Y), das Gegengewicht nach vorn
    ab.rotation_euler = (0, 0, math.radians(-90)); ab.scale = (ARM_M,) * 3
    arm.parent = ab
    arm.location = -ARM_PIVOT
    upm_img = UPM * BLIDE_K
    cam = camera(sc, BLIDE_CELL, upm_img, Vector((0, 0, 3.4)))
    bpy.context.view_layer.update()
    fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
    cells = {}
    base_tilt = 17   # der Balken steigt im Modell um 17° zum langen Ende
    for d in range(8):
        root.rotation_euler = (0, 0, math.radians(45 * d))
        for f, ang in enumerate(BLIDE_WINKEL):
            pivot.rotation_euler = (math.radians(ang - base_tilt), 0, 0)
            cells[(d, f)] = render_cell(sc, tmp)
        print('blide Richtung', d, flush=True)
    sheet('blide', cells, BLIDE_CELL, len(BLIDE_WINKEL), 8)
    meta['blide'] = {'zelle': BLIDE_CELL, 'k': 1 / BLIDE_K, 'fuss': [round(fx * BLIDE_CELL, 1), round((1 - fy) * BLIDE_CELL, 1)], 'bilder': len(BLIDE_WINKEL), 'richtungen': 8}
    json.dump(meta, open(meta_path, 'w'), indent=1)
if os.path.exists(tmp): os.remove(tmp)
print('fertig', flush=True)
