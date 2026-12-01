# Flatternder Lanzenwimpel für die Kriegslanze: ein gespaltener Wimpel (Schwalbenschwanz) aus Tuch, in Blender als
# gewellte Fläche gebaut und in mehreren Bildern einer Wellenbewegung gerendert. Farbe Magenta, damit das Spiel ihn in der
# Wappenfarbe des Reiters einfärbt (figSprite). Danach tools/wimpel_nach.py (verkleinern, zuschneiden, Ankerpunkt).
# Aufruf: /opt/blender-venv/bin/python tools/wimpel.py -- <ziel-ordner> [bilder=6]
# Der Wimpel liegt in der Bildebene: Liek (am Schaft) links senkrecht, die Spitzen wehen nach rechts. Ankerpunkt ist die
# Mitte des Lieks; das Spiel dreht das Bild um diesen Punkt passend zur Lanze und zum Wind.
import bpy, bmesh, sys, os, math, json
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
DST = args[0]
N = int(args[1]) if len(args) > 1 else 6
os.makedirs(DST, exist_ok=True)
PPM, SS = 128, 4
LP, HP, KERBE = 0.9, 0.32, 0.3      # Länge, Höhe am Liek, Tiefe des Schwalbenschwanzes (Anteil der Länge)
NX, NZ = 36, 8                       # Unterteilung längs und quer

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = False; sc.cycles.device = 'CPU'
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    return sc

def stoff():
    m = bpy.data.materials.new('wimpel'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (1.0, 0.0, 1.0, 1.0)
    b.inputs['Roughness'].default_value = 0.85
    # Tuch scheint ein wenig durch: Rückseite nicht ganz schwarz
    try: b.inputs['Subsurface Weight'].default_value = 0.0
    except KeyError: pass
    return m

def wimpel(phase):
    # Gitter über die Fläche; der Umriss (Schwalbenschwanz) schneidet die Spitze in zwei Zipfel
    bm = bmesh.new()
    vs = [[None] * (NZ + 1) for _ in range(NX + 1)]
    for i in range(NX + 1):
        u = i / NX
        # Breite nimmt zur Spitze ab (leicht keilförmig), Kerbe in der Mitte am Ende
        half = HP / 2 * (1 - 0.35 * u)
        for j in range(NZ + 1):
            v = j / NZ * 2 - 1                       # -1 unten … 1 oben
            x = u * LP
            # Kerbe: in der Mitte endet das Tuch früher
            x_end = LP * (1 - KERBE * max(0.0, 1 - abs(v) * 1.15))
            x = min(x, x_end)
            uu = x / LP
            # Welle läuft vom Schaft zur Spitze, wird zur Spitze hin größer; dazu eine kleine Querwelle
            amp = 0.15 * uu ** 1.1
            y = amp * math.sin(2 * math.pi * (uu * 1.35 - phase)) + 0.02 * uu * math.sin(2 * math.pi * (v * 0.5 + uu - phase * 2))
            z = v * half - 0.05 * uu ** 2 + 0.035 * uu * math.sin(2 * math.pi * (uu * 1.35 - phase) + 1.2)
            vs[i][j] = bm.verts.new((x, y, z))
    for i in range(NX):
        for j in range(NZ):
            a, b, c, d = vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]
            if len({a.co.to_tuple(5), b.co.to_tuple(5), c.co.to_tuple(5), d.co.to_tuple(5)}) < 3: continue
            try: bm.faces.new([a, b, c, d])
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new('wimpel'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new('wimpel', me); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(stoff())
    # Dicke, damit die Ränder nicht verschwinden
    so = ob.modifiers.new('dicke', 'SOLIDIFY'); so.thickness = 0.006
    return ob

meta = {'ppm': PPM, 'ss': SS, 'bilder': N, 'laenge': LP, 'hoehe': HP}
for f in range(N):
    sc = reset()
    wimpel(f / N)
    # Sonne flach von links vorn, damit die Wellen im Tuch hell und dunkel werden; schwaches Fülllicht von hinten
    for name, d, e in (('sonne', (-1.0, -0.55, 0.55), 3.4), ('fuell', (0.6, 1.0, 0.3), 1.1)):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = e
        o = bpy.data.objects.new(name, l); sc.collection.objects.link(o)
        o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    # Orthografische Kamera von vorn (-y), Bildmitte so, dass der Ankerpunkt (0, 0, 0) fest an derselben Stelle liegt
    W, H = 1.0, 0.5
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = W
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    cx, cz = W / 2 - 0.04, -0.06
    co.location = (cx, -4, cz); co.rotation_euler = (math.pi / 2, 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = int(W * PPM * SS), int(H * PPM * SS)
    sc.render.filepath = os.path.join(DST, f'_wimpel_{f}.png')
    bpy.ops.render.render(write_still=True)
    # Ankerpunkt (Liek-Mitte) im großen Bild
    meta['anker'] = [(0 - (cx - W / 2)) * PPM * SS, (H / 2 - (0 - cz)) * PPM * SS]
    print('fertig wimpel', f, flush=True)
json.dump(meta, open(os.path.join(DST, '_wimpel.json'), 'w'), indent=1)
