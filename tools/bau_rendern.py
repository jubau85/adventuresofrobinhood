# Besondere Gebäude aus Meshy (tools/meshy_bauten.py) mit derselben Kamera, Sonne und demselben Maßstab wie die Häuser
# aus dem Baukasten (tools/haus_baukasten.py) rendern, dazu ein Winterbild mit Schnee auf allem, was nach oben zeigt.
# Die Ausgabe hat das Format des Baukastens (haeuser.json, <schluessel>.png), tools/haus_packen.py packt sie fürs Spiel.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/bau_rendern.py -- <ausgabe-ordner> <glb> <schluessel> --laenge 11
#     [--drehen 0] [--rauch x,y,z] [--samples 24] [--winter 1] [--zelle 448]
#   laenge: Länge der längeren Seite in Metern (das Modell wird gleichmäßig darauf skaliert)
#   drehen: Grad um die Hochachse, bis die Tür auf der Seite links vorn liegt (Meshy schaut meist nach -y, das passt)
#   boden:  Meter über dem Boden; Flächen, die ganz darunter liegen, fallen weg (Bodenplatten, die Meshy trotz der
#           Vorgabe mitmacht)
#   rauch:  Schornstein in Metern nach Drehen und Skalieren (Mitte der Grundfläche = 0, 0; Boden = 0), oder auto: der
#           höchste Punkt des Modells (Schornstein über dem First)
# Der Schlüssel heißt wie im Baukasten <gegend>_<haus>, für Meshy-Bauten meshy_<bau>.
import bpy, bmesh, sys, os, json, math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT, GLB, KEY = argv[0], argv[1], argv[2]
opt = {}
k = 3
while k < len(argv):
    opt[argv[k].lstrip('-')] = argv[k + 1]; k += 2
PX_M = 41.0                                    # wie tools/haus_baukasten.py
LAENGE = float(opt.get('laenge', 10))
DREHEN = math.radians(float(opt.get('drehen', 0)))
SAMPLES = int(opt.get('samples', 24))
BODEN = float(opt.get('boden', 0))
WINTER = opt.get('winter', '1') != '0'
RAUCH = opt.get('rauch')
if RAUCH and RAUCH != 'auto': RAUCH = [float(v) for v in RAUCH.split(',')]
os.makedirs(OUT, exist_ok=True)


def laden():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=GLB)
    obs = [o for o in sc.objects if o.type == 'MESH']
    # Drehen, auf Länge bringen, Grundfläche mittig auf den Boden stellen
    rot = Matrix.Rotation(DREHEN, 4, 'Z')
    for o in obs: o.matrix_world = rot @ o.matrix_world
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    s = LAENGE / max(hi.x - lo.x, hi.y - lo.y)
    mid = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    M = Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation(-mid)
    for o in obs: o.matrix_world = M @ o.matrix_world
    bpy.context.view_layer.update()
    if BODEN > 0:
        # Bodenplatte entfernen: Flächen, deren Ecken alle unter BODEN liegen
        for o in obs:
            bm = bmesh.new(); bm.from_mesh(o.data); mw = o.matrix_world
            weg = [f for f in bm.faces if all((mw @ v.co).z < BODEN for v in f.verts)]
            bmesh.ops.delete(bm, geom=weg, context='FACES'); bm.to_mesh(o.data); bm.free()
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), 0)); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        # Wieder mittig auf die übrig gebliebene Grundfläche stellen
        mid = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0))
        for o in obs: o.matrix_world = Matrix.Translation(-mid) @ o.matrix_world
        bpy.context.view_layer.update()
        s = 1.0
    L, D, H = (hi.x - lo.x) * s, (hi.y - lo.y) * s, (hi.z - lo.z) * s
    top = max(((o.matrix_world @ v.co) for o in obs for v in o.data.vertices), key=lambda p: p.z)
    return sc, obs, L, D, H, (top.x, top.y, top.z + 0.2)


def schnee(obs):
    # Schnee: Was nach oben zeigt (Dach, Simse, Fässer), wird weiß; steile Flächen bleiben frei
    for o in obs:
        for slot in o.material_slots:
            m = slot.material
            if not m or not m.use_nodes or m.get('schnee'): continue
            m['schnee'] = 1
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
            nt.links.new(geo.outputs['Normal'], sep.inputs[0])
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.42; mr.inputs['From Max'].default_value = 0.62
            nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
            nt.links.new(mr.outputs['Result'], mix.inputs['Factor'])
            if src: nt.links.new(src, mix.inputs[6])
            else: mix.inputs[6].default_value = b.inputs['Base Color'].default_value
            mix.inputs[7].default_value = (0.86, 0.89, 0.94, 1)
            nt.links.new(mix.outputs[2], b.inputs['Base Color'])


def szene(sc):
    # Wie scene_for in tools/haus_baukasten.py: Schattenfänger, Kamera schräg von vorn rechts, Sonne, Gegenlicht
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0)); g = bpy.context.active_object; g.is_shadow_catcher = True
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    el, az = math.radians(30), math.radians(45)
    cam.location = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * 80
    cam.rotation_euler = (math.radians(90) - el, 0, az)
    cell = int(opt.get('zelle', 448))
    cam.data.ortho_scale = cell / PX_M
    cam.data.clip_start, cam.data.clip_end = 0.1, 300
    cam.data.shift_y = float(opt.get('shift', 0.2))
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = float(opt.get('sonne', 4.6)); sun.data.angle = math.radians(6)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
    rim = bpy.data.objects.new('gegenlicht', bpy.data.lights.new('gegenlicht', 'SUN')); sc.collection.objects.link(rim)
    rim.data.energy = float(opt.get('gegenlicht', 1.2)); rim.data.angle = math.radians(20); rim.rotation_euler = (math.radians(-55), 0, math.radians(45))
    world = bpy.data.worlds.new('welt'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = float(opt.get('umgebung', 0.8))
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    r.resolution_x = r.resolution_y = cell; r.film_transparent = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return cam, cell


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'haeuser.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    for winter in ([False, True] if WINTER else [False]):
        sc, obs, L, D, H, top = laden()
        if winter: schnee(obs)
        cam, cell = szene(sc)
        bpy.context.view_layer.update()

        def px(v):
            fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
            return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
        key = KEY + ('_winter' if winter else '')
        sc.render.filepath = os.path.join(OUT, key + '.png')
        bpy.ops.render.render(write_still=True)
        meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': PX_M, 'grund': [round(L, 2), round(D, 2)], 'hoehe': round(H, 2),
                     'rauch': px(top if RAUCH == 'auto' else RAUCH) if RAUCH else None,
                     'ecken': [px((-L / 2, -D / 2, 0)), px((L / 2, -D / 2, 0)), px((L / 2, D / 2, 0)), px((-L / 2, D / 2, 0))]}
        print('fertig', key, f'{L:.1f} x {D:.1f} x {H:.1f} m', flush=True)
    json.dump(meta, open(jp, 'w'), indent=1)


main()
