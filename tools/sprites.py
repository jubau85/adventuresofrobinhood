# Rendert eine animierte 3D-Figur (GLB mit Skelett und Bewegungen) zu Sprite-Bögen für die Schrägansicht.
#
# Aufruf (Blender als Python-Modul, siehe README):
#   /opt/blender-venv/bin/python tools/sprites.py <figur.glb> <ausgabe-ordner> [optionen]
# Optionen:
#   --waffe <glb>        Waffe in die rechte Hand setzen
#   --zelle <px>         Größe einer Zelle (Standard 224)
#   --figur <px>         Höhe der Figur in Pixeln (Standard 120, also 8× die 15 px im Spiel)
#   --richtungen <n>     Blickrichtungen (Standard 8)
#   --bilder name=n,...  Bilder je Bewegung, z. B. Idle=4,Casual_Walk=8 (Standard 6, Gehen 8)
#   --nur <name,...>     nur diese Bewegungen
#   --probe              nur ein Bild je Bewegung und Richtung 0, zum schnellen Prüfen
#   --schleife <name,...> diese Bewegungen laufen im Kreis (letztes Bild = erstes, wird nicht doppelt gerendert)
#   --punkt <knochen>    Lage dieses Knochens (Kopf) je Richtung und Bild mitschreiben, z. B. der Sattel für den Reiter
#   --textur <png>       Grundfarbe des Modells durch dieses Bild ersetzen (gleiche UV-Abwicklung, z. B. Meshy-Neubemalung)
#   --reitpose           zusätzliche Haltung „reiten“: Beine gespreizt nach vorn, Hände halten die Zügel
#   --reitkampf 1        zusätzliche Bewegungen zu Pferd: „reiten_schlag“ (Hieb von oben, 6 Bilder) und „reiten_stich“
#                        (Stoß nach vorn, 5 Bilder), Beine und linke Hand wie in der Reithaltung
#   --fernbein 1         die Reithaltung als „reiten_nah“: das vom Betrachter abgewandte Bein ausgeblendet (Holdout).
#                        Das Spiel malt erst den ganzen Reiter, dann das Pferd, dann diesen Bogen darüber.
#   --helm <glb>         Helm (Ursprung unten, Gesicht nach -Y) passend über den Kopf setzen, fest am Kopfknochen
#   --ruestung <art>     Rüstung als Überzug auf der Figur: kette, gambeson, leder, schuppe, ritter (tools/ruestung_teile.py)
#   --koerper <glb>      ein anderes Meshy-Modell mit gleichem Skelett (rig.glb) trägt die Bewegungen dieser Datei,
#                        richtungstreu übertragen (eigene Ruhehaltung, eigene Bemalung)
#   --punkt <a,b,...>    auch mehrere Knochen, je Name eine Liste
#   --bereich name=a:b,… nur diesen Teil der Bewegung (Anteile 0…1), z. B. die Endhaltung eines Hinsetzens (0.97:1)
#   --stelle <name,...>  diese Bewegungen auf der Stelle halten (Hüfte waagerecht zum Ursprung), auch ohne „walk“ im Namen
#   --ss <n>             n-fach größer rendern und flächig verkleinern (Überabtastung, schärfere Texturen)
#   --samples <n>        Cycles-Strahlen je Bildpunkt (Standard 24); --entrauschen 0 schaltet den Entrauscher ab
#   --sonne <w> --umgebung <w>  Stärke von Sonnen- und Umgebungslicht (Standard 3.6 und 1.25)
#   --gegenlicht <w>     zusätzliches Licht von hinten oben, das die Umrisse absetzt (Standard 0)
#   --ao <a>             Umgebungsverdeckung in die Grundfarbe (0 … 1), --ao_weite <m> ihre Reichweite (Standard 0,08 m)
#   --schaerfe <a>       nach dem Verkleinern leicht nachschärfen (0 … 1, Standard 0)
#   --meter <m>          Körpergröße, an der sich der Maßstab misst (Standard: Höhe des Modells); mit --figur
#                        zusammen bleibt der Maßstab über Modelle hinweg gleich (Mensch 1,75 m = 120 px)
#   --lage <mat,mat>     zusätzlich je Bewegung <name>_lage.png: wo auf diesen Materialien (z. B. schabracke und das
#                        Fell, auf das der obere Teil gemalt ist) jeder sichtbare Bildpunkt liegt, als Farbe: die Lage des
#                        Punktes am unverformten Modell (R = von vorn nach hinten, G = Höhe, B = von rechts nach links,
#                        je 0 … 1 im gemeinsamen Kasten aller Netze, der in lage.json steht), ohne Kantenglättung; alles
#                        andere ausgestanzt. Damit legt das Spiel ein Muster (das Wappen des Reiters) faltengetreu auf.
#   --nur-lage 1         nur die Lagebilder rendern (die Bögen und sprites.json bleiben, wie sie sind)
#   --griffe <json>      nichts rendern, nur die Hände messen: je Bewegung, Richtung und Bild Handgelenk, Handfläche
#                        (Handgelenk + --handflaeche entlang des Handknochens) und die drei Achsen des Handknochens
#                        (je 0,3 m ab der Handfläche), als Bildpunkte relativ zum Fußpunkt, dazu die Tiefe von Handfläche
#                        und der Punkte 0,4 m entlang Z und Y gegenüber der Körpermitte (Meter); in diese Datei (ergänzt sie)
#
# Ausgabe je Bewegung: <name>.png (Zeilen = Richtungen, Spalten = Bilder) und sprites.json mit Zellgröße,
# Fußpunkt, Bildzahl und Richtungen. Richtung 0 schaut nach links unten (zum Betrachter), jede weitere
# dreht sich um 45° gegen den Uhrzeigersinn, von oben gesehen.

import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, out = argv[0], argv[1]
opt = {}
k = 2
while k < len(argv):
    a = argv[k]
    if a == '--probe': opt['probe'] = True; k += 1; continue
    opt[a.lstrip('-')] = argv[k + 1]; k += 2
CELL = int(opt.get('zelle', 224))
SS = int(opt.get('ss', 1))
HI = CELL * SS
FIG_PX = float(opt.get('figur', 120))
DIRS = int(opt.get('richtungen', 8))
FRAMES = {}
for part in (opt.get('bilder') or '').split(','):
    if '=' in part: n, v = part.split('='); FRAMES[n.strip()] = int(v)
ONLY = set(x.strip() for x in opt['nur'].split(',')) if opt.get('nur') else None
LOOPS = set(x.strip() for x in opt['schleife'].split(',')) if opt.get('schleife') else set()
STELLE = set(x.strip() for x in opt['stelle'].split(',')) if opt.get('stelle') else set()
RANGE = {}
for part in (opt.get('bereich') or '').split(','):
    if '=' in part: n, v = part.split('='); a, b = v.split(':'); RANGE[n.strip()] = (float(a), float(b))
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def umsetzen(path):
    # --koerper: ein anderes Meshy-Modell mit demselben Skelett (gleiche Knochennamen) trägt die Bewegungen dieser Datei.
    # Richtungstreu übertragen: jeder Knochen des neuen Körpers zeigt in jedem Bild in dieselbe Richtung wie im Original
    # (Ruhehaltungen dürfen sich unterscheiden, etwa der Winkel der Arme in der A-Haltung). Die Hüfte folgt in der Höhe
    # nach dem Verhältnis der Hüfthöhen. Danach gibt es nur noch den neuen Körper und die neuen Bewegungen (gleiche Namen).
    from mathutils import Matrix, Quaternion
    alt = list(sc.objects)
    A = next(o for o in alt if o.type == 'ARMATURE')
    acts = [a for a in bpy.data.actions]
    bpy.ops.import_scene.gltf(filepath=path)
    for a in set(bpy.data.actions) - set(acts): bpy.data.actions.remove(a)
    B = next(o for o in sc.objects if o.type == 'ARMATURE' and o not in alt)
    names = [b.name for b in B.data.bones if b.name in A.data.bones]
    order = sorted(names, key=lambda n: len(B.data.bones[n].parent_recursive))
    root = order[0]
    hk = B.data.bones[root].head_local.length / max(1e-6, A.data.bones[root].head_local.length)
    swing = {}
    for n in names:
        da = A.data.bones[n].matrix_local.to_3x3().col[1].normalized(); db = B.data.bones[n].matrix_local.to_3x3().col[1].normalized()
        swing[n] = db.rotation_difference(da).to_matrix()      # dreht die Knochenrichtung von B in die von A (Ruhe)
    for pb in B.pose.bones: pb.rotation_mode = 'QUATERNION'
    B.animation_data_create()
    for act in acts:
        A.animation_data_create(); A.animation_data.action = act
        if hasattr(A.animation_data, 'action_slot') and act.slots: A.animation_data.action_slot = act.slots[0]
        nb = bpy.data.actions.new(act.name + '_neu'); B.animation_data.action = nb
        f0, f1 = (int(round(x)) for x in act.frame_range)
        for f in range(f0, f1 + 1):
            sc.frame_set(f)
            pose = {}
            for n in order:
                ab, bb = A.data.bones[n], B.data.bones[n]
                pa = A.pose.bones[n].matrix
                # Drehung: Abweichung von der Ruhe in A, angewandt auf die nach A ausgerichtete Ruhe von B
                q = (pa.to_3x3() @ ab.matrix_local.to_3x3().inverted() @ swing[n] @ bb.matrix_local.to_3x3())
                if bb.parent and bb.parent.name in pose:
                    rest_rel = bb.parent.matrix_local.inverted() @ bb.matrix_local
                    t = (pose[bb.parent.name] @ rest_rel).to_translation()
                else:
                    t = pa.to_translation() * hk
                M = Matrix.Translation(t) @ q.to_4x4()
                pose[n] = M
                parent = pose[bb.parent.name] if bb.parent and bb.parent.name in pose else Matrix.Identity(4)
                rest_rel = (bb.parent.matrix_local.inverted() @ bb.matrix_local) if bb.parent else bb.matrix_local
                basis = rest_rel.inverted() @ parent.inverted() @ M
                pbb = B.pose.bones[n]
                loc, rot, _ = basis.decompose()
                pbb.rotation_quaternion = rot; pbb.keyframe_insert('rotation_quaternion', frame=f)
                if n == root: pbb.location = loc; pbb.keyframe_insert('location', frame=f)
        B.animation_data.action = None
    for o in alt: bpy.data.objects.remove(o, do_unlink=True)
    for a in acts:
        nm = a.name; bpy.data.actions.remove(a)
        nb = bpy.data.actions.get(nm + '_neu')
        if nb: nb.name = nm
bpy.ops.import_scene.gltf(filepath=src)
if opt.get('koerper'): umsetzen(opt['koerper'])
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
meshes = [o for o in sc.objects if o.type == 'MESH']
# Hilfsobjekte ohne Bezug zum Skelett (Meshy legt manchmal eine Kugel bei) nicht rendern und nicht messen
if arm:
    for o in meshes:
        if o.parent is not arm and o.find_armature() is not arm: o.hide_render = True
    meshes = [o for o in meshes if not o.hide_render]
# Ohne Skelett: unbewegtes Modell (Figur in Ruhe, Gebäude, Gegenstand), ein Bild je Richtung

# Wurzel: alles unter ein Leerobjekt hängen, das wir drehen und verschieben
root = bpy.data.objects.new('wurzel', None); sc.collection.objects.link(root)
for o in sc.objects:
    if o is not root and o.parent is None: o.parent = root

# Größe aus der Ruhehaltung: Füße auf 0, Höhe messen
def bounds(objs):
    bpy.context.view_layer.update()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            w = ev.matrix_world @ v.co
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        ev.to_mesh_clear()
    return lo, hi
lo, hi = bounds(meshes)
HEIGHT = hi.z - lo.z
root.location.z -= lo.z

# Waffe in die rechte Hand
hand = None
for b in (arm.data.bones if arm else []):
    n = b.name.lower().replace('_', '').replace(':', '')
    if ('righthand' in n or 'handr' in n or n.endswith('rhand')) and 'thumb' not in n and 'index' not in n:
        hand = b.name; break
if opt.get('waffe'):
    before = set(sc.objects)
    bpy.ops.import_scene.gltf(filepath=opt['waffe'])
    wobjs = [o for o in sc.objects if o not in before]
    wm = [o for o in wobjs if o.type == 'MESH']
    wroot = bpy.data.objects.new('waffe', None); sc.collection.objects.link(wroot)
    for o in wobjs:
        if o.parent is None: o.parent = wroot
    wlo, whi = bounds(wm)
    size = whi - wlo
    axis = max(range(3), key=lambda i: size[i])
    # Klinge entlang der Längsachse, auf etwa 0,55 × Körpergröße bringen, Griff am Ursprung
    s = HEIGHT * float(opt.get('waffenlaenge', 0.55)) / size[axis]
    wroot.scale = (s, s, s)
    grip = (wlo + whi) / 2; grip[axis] = wlo[axis] + size[axis] * float(opt.get('griff', 0.12))
    for o in wobjs:
        if o.parent is wroot: o.location -= grip
    if hand:
        wroot.parent = arm; wroot.parent_type = 'BONE'; wroot.parent_bone = hand
        rot = [float(x) for x in opt.get('waffendreh', '0,0,0').split(',')]
        wroot.rotation_euler = [math.radians(r) for r in rot]
        # Das Skelett kann einen eigenen Maßstab haben (Meshy: 0,01), die Waffe soll trotzdem echte Größe haben
        asc = arm.matrix_world.to_scale()[0] or 1
        wroot.scale = (s / asc,) * 3
        # Angehängtes sitzt am Knochenende, das bei Händen ohne Finger weit draußen liegen kann:
        # zurück zum Handgelenk, dann ein Stück in die Handfläche
        palm = float(opt.get('handflaeche', 0.08)) / asc
        wroot.location = (0, -arm.data.bones[hand].length + palm, 0)
    meshes += wm

# Andere Bemalung, gleiche Form: Bild der Grundfarbe austauschen
if opt.get('textur'):
    img = bpy.data.images.load(opt['textur'])
    n = 0
    for o in meshes:
        for m in o.data.materials:
            if m and m.use_nodes:
                for nd in m.node_tree.nodes:
                    if nd.type == 'TEX_IMAGE' and nd.image and any(l.to_socket.name == 'Base Color' for l in nd.outputs[0].links):
                        nd.image = img; n += 1
    print('Textur getauscht', n)

# Rüstung als Überzug auf der Figur (tools/ruestung_teile.py): Kettenhemd, Gambeson, Lederkoller, Schuppen, Ritter.
# Vor der Umgebungsverdeckung, damit auch die Rüstung sie bekommt
if opt.get('ruestung') and arm:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import ruestung_teile
    koerper = max((o for o in meshes if o.find_armature() is arm), key=lambda o: len(o.data.vertices))
    teile = ruestung_teile.anlegen(koerper, opt['ruestung'])
    meshes += teile
    print('Rüstung', opt['ruestung'], len(teile), 'Teile')

# Umgebungsverdeckung in die Grundfarbe multiplizieren: Falten, Gürtel, Achseln und Übergänge werden dunkler und
# die Figur wirkt im kleinen Bild plastischer, ähnlich den gemalten Häusern
if float(opt.get('ao', 0)) > 0:
    for o in meshes:
        for m in o.data.materials:
            if not (m and m.use_nodes): continue
            nt = m.node_tree
            bsdf = next((nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
            if not bsdf: continue
            inp = bsdf.inputs['Base Color']
            ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 16
            ao.inputs['Distance'].default_value = float(opt.get('ao_weite', 0.08))
            mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = float(opt['ao'])
            if inp.links: nt.links.new(inp.links[0].from_socket, mix.inputs['Color1'])
            else: mix.inputs['Color1'].default_value = inp.default_value
            nt.links.new(ao.outputs['AO'], mix.inputs['Color2'])
            nt.links.new(mix.outputs['Color'], inp)

# Reithaltung als eigene Bewegung: Oberschenkel nach vorn und etwas nach außen, Unterschenkel hängen,
# Oberarme leicht vor, Unterarme nach vorn zu den Zügeln
if opt.get('reitpose') and arm:
    bpy.context.view_layer.objects.active = arm
    pbs = arm.pose.bones
    act = bpy.data.actions.new('reiten'); arm.animation_data_create(); arm.animation_data.action = act
    for p in pbs: p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (1, 0, 0, 0); p.location = (0, 0, 0)
    bpy.context.view_layer.update()
    def aim(name, d):
        pb = pbs[name]; rest = pb.bone.matrix_local
        cur = pb.matrix.copy()
        rdir = rest.to_3x3() @ Vector((0, 1, 0))
        q = rdir.rotation_difference(Vector(d).normalized())
        m = (q.to_matrix() @ rest.to_3x3()).to_4x4(); m.translation = cur.translation
        pb.matrix = m; bpy.context.view_layer.update()
    for side, sx in (('Left', 1), ('Right', -1)):
        aim(f'{side}UpLeg', (0.3 * sx, -0.42, -0.86))
        aim(f'{side}Leg', (0.05 * sx, 0.2, -1))
        aim(f'{side}Arm', (0.25 * sx, -0.45, -0.85))
        aim(f'{side}ForeArm', (-0.1 * sx, -1, -0.25))
    for f in (0, 1):
        for p in pbs: p.keyframe_insert('rotation_quaternion', frame=f); p.keyframe_insert('location', frame=f)
    arm.animation_data.action = None

# Kampf zu Pferd: Hieb von oben und Stoß nach vorn. Beine und linke Hand (Zügel) wie in der Reithaltung, der rechte Arm
# holt aus und schlägt zu, der Oberkörper geht mit (beim Ausholen zurück, im Treffer nach vorn). Ein Schlüsselbild je
# Bild, im Abstand von 10 Bildern; gerendert wird genau auf den Schlüsselbildern.
# Richtungen im Raum des Skeletts: vorn = −y, oben = +z, rechts = −x (wie in der Reithaltung)
REITKAMPF = {
    # Bild: (Oberarm, Unterarm, Neigung des Oberkörpers)
    'reiten_schlag': [((-0.30, 0.35, 0.89), (0.05, 0.75, 0.66), (0, 0.18, 0.98)),
                      ((-0.35, 0.05, 0.94), (-0.10, 0.25, 0.96), (0, 0.10, 0.99)),
                      ((-0.45, -0.55, 0.70), (-0.35, -0.85, 0.40), (0, -0.10, 0.99)),
                      ((-0.55, -0.75, -0.05), (-0.40, -0.75, -0.52), (0, -0.30, 0.95)),
                      ((-0.40, -0.35, -0.85), (-0.20, 0.10, -0.97), (0, -0.22, 0.97)),
                      ((-0.30, -0.45, -0.84), (0.10, -1.00, -0.25), (0, 0, 1))],
    'reiten_stich': [((-0.30, 0.60, -0.75), (0.00, -0.90, 0.40), (0, 0.12, 0.99)),
                     ((-0.30, 0.40, -0.85), (0.00, -0.95, 0.30), (0, 0.05, 1)),
                     ((-0.25, -0.75, -0.60), (-0.05, -1.00, 0.05), (0, -0.18, 0.98)),
                     ((-0.20, -0.90, -0.40), (-0.05, -1.00, 0.00), (0, -0.28, 0.96)),
                     ((-0.30, -0.45, -0.84), (0.10, -1.00, -0.25), (0, 0, 1))],
}
if opt.get('reitkampf') and arm:
    bpy.context.view_layer.objects.active = arm
    pbs = arm.pose.bones
    def aim2(name, d):
        if name not in pbs: return
        pb = pbs[name]; rest = pb.bone.matrix_local
        cur = pb.matrix.copy()
        rdir = rest.to_3x3() @ Vector((0, 1, 0))
        q = rdir.rotation_difference(Vector(d).normalized())
        m = (q.to_matrix() @ rest.to_3x3()).to_4x4(); m.translation = cur.translation
        pb.matrix = m; bpy.context.view_layer.update()
    spine = next((n for n in ('Spine2', 'Spine1', 'Spine') if n in pbs), None)
    for aname, keys in REITKAMPF.items():
        act = bpy.data.actions.new(aname); arm.animation_data_create(); arm.animation_data.action = act
        for i, (up, fore, lean) in enumerate(keys):
            for p in pbs: p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (1, 0, 0, 0); p.location = (0, 0, 0)
            bpy.context.view_layer.update()
            if spine: aim2(spine, lean)
            for side, sx in (('Left', 1), ('Right', -1)):
                aim2(f'{side}UpLeg', (0.3 * sx, -0.42, -0.86))
                aim2(f'{side}Leg', (0.05 * sx, 0.2, -1))
            aim2('LeftArm', (0.25, -0.45, -0.85))
            aim2('LeftForeArm', (-0.1, -1, -0.25))
            aim2('RightArm', up)
            aim2('RightForeArm', fore)
            for p in pbs: p.keyframe_insert('rotation_quaternion', frame=i * 10); p.keyframe_insert('location', frame=i * 10)
        arm.animation_data.action = None

# Helm über den Kopf: Kopf in der Ruhehaltung ausmessen (Punkte, die am Kopfknochen hängen), Helm darum,
# dann wie ein starres Teil mit voller Gewichtung am Kopfknochen
if opt.get('helm') and arm:
    head = next(b.name for b in arm.data.bones if b.name.lower() == 'head')
    body = max(meshes, key=lambda o: len(o.data.vertices))
    gi = {g.index for g in body.vertex_groups if g.name.lower() in ('head', 'head_end', 'headfront')}
    pts = [body.matrix_world @ v.co for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in gi) > 0.5]
    hlo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hhi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    before = set(sc.objects)
    bpy.ops.import_scene.gltf(filepath=opt['helm'])
    hobjs = [o for o in sc.objects if o not in before and o.type == 'MESH']
    for o in hobjs:
        o.parent = None
    bpy.ops.object.select_all(action='DESELECT')
    for o in hobjs: o.select_set(True)
    bpy.context.view_layer.objects.active = hobjs[0]
    bpy.ops.object.join()
    hm = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    size = max(hhi.x - hlo.x, hhi.y - hlo.y)
    k = size * float(opt.get('helmweite', 1.08)) / 0.25
    top = hhi.z + 0.02
    bottom = min(hlo.z + (hhi.z - hlo.z) * 0.08, top - 0.32 * k)
    kz = (top - bottom) / 0.32
    for v in hm.data.vertices:
        v.co = Vector(((hlo.x + hhi.x) / 2 + v.co.x * k, (hlo.y + hhi.y) / 2 + v.co.y * k, bottom + v.co.z * kz))
    hm.parent = root
    hm.matrix_parent_inverse = root.matrix_world.inverted()
    vg = hm.vertex_groups.new(name=head); vg.add(range(len(hm.data.vertices)), 1.0, 'REPLACE')
    hm.parent = arm; hm.matrix_parent_inverse = arm.matrix_world.inverted()
    mod = hm.modifiers.new('skelett', 'ARMATURE'); mod.object = arm
    meshes.append(hm)
    print('Helm', [round(x, 3) for x in hlo], [round(x, 3) for x in hhi], 'Maß', round(k, 2), round(kz, 2))

# Abgewandtes Bein: je Netz die Flächen, die überwiegend an den Beinknochen einer Seite hängen, und ein Holdout-Material,
# das sie im Bild durchsichtig macht (sie verdecken dabei weiter, was hinter ihnen liegt)
LEGS = {}
if opt.get('fernbein') and arm:
    hold = bpy.data.materials.new('fernbein'); hold.use_nodes = True
    nt = hold.node_tree; nt.nodes.clear()
    nt.links.new(nt.nodes.new('ShaderNodeHoldout').outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    for o in meshes:
        if o.type != 'MESH' or not o.vertex_groups: continue
        o.data.materials.append(hold)
        hi = len(o.data.materials) - 1
        orig = [p.material_index for p in o.data.polygons]
        for side in ('Left', 'Right'):
            gi = {g.index for g in o.vertex_groups if g.name.startswith(side) and any(t in g.name for t in ('UpLeg', 'Leg', 'Foot', 'Toe'))}
            if not gi: continue
            w = [sum(g.weight for g in v.groups if g.group in gi) for v in o.data.vertices]
            faces = [p.index for p in o.data.polygons if sum(w[i] for i in p.vertices) / len(p.vertices) > 0.5]
            LEGS.setdefault(side, []).append((o, faces, hi, orig))
    print('Beinflächen', {k: sum(len(f) for _, f, _, _ in v) for k, v in LEGS.items()})
def hide_far_leg():
    # Welche Hüfte liegt weiter weg von der Kamera? Deren Bein ausblenden, das andere zeigen
    bpy.context.view_layer.update()
    fwd = (cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
    depth = {s: fwd.dot(arm.matrix_world @ arm.pose.bones[f'{s}UpLeg'].head) for s in ('Left', 'Right')}
    far = max(depth, key=depth.get)
    for side, lst in LEGS.items():
        for o, faces, hi, orig in lst:
            for i in faces: o.data.polygons[i].material_index = hi if side == far else orig[i]

# Kamera: orthografisch, 30° von oben, um 45° gedreht – genau die 2:1-Schrägansicht des Spiels
cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'
el, az = math.radians(30), math.radians(45)
target = Vector((0, 0, HEIGHT * 0.45))
dist = 20
cam.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * dist
cam.rotation_euler = (math.radians(90) - el, 0, az)
# Bildhöhe der Figur: HEIGHT * cos(30°) Meter sollen FIG_PX Pixel sein
SCALE_H = float(opt['meter']) if opt.get('meter') else HEIGHT
cam.data.ortho_scale = SCALE_H * math.cos(el) * CELL / FIG_PX
cam.data.clip_start, cam.data.clip_end = 0.1, 100

# Licht von links oben, dazu weiches Umgebungslicht, damit die gemalten Farben stehen bleiben
sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.6; sun.data.angle = math.radians(8)
sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
world = bpy.data.worlds.new('welt'); sc.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 1.25
sun.data.energy = float(opt.get('sonne', 3.6))
world.node_tree.nodes['Background'].inputs[1].default_value = float(opt.get('umgebung', 1.25))
if float(opt.get('gegenlicht', 0)) > 0:
    rim = bpy.data.objects.new('gegenlicht', bpy.data.lights.new('gegenlicht', 'SUN')); sc.collection.objects.link(rim)
    rim.data.energy = float(opt['gegenlicht']); rim.data.angle = math.radians(20)
    # von hinten oben, gegenüber der Kamera (die Kamera schaut aus Süd-Ost nach Nord-West)
    rim.rotation_euler = (math.radians(-55), 0, math.radians(45))

r = sc.render
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(opt.get('samples', 24))
sc.cycles.use_denoising = opt.get('entrauschen', '1') != '0'
r.resolution_x = r.resolution_y = HI; r.film_transparent = True
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
# Umriss wie bei den gezeichneten Figuren: nach dem Rendern als dunkle Kante um die Figur gelegt.
# Breite in Pixeln der großen Fassung, im Spiel wird daraus etwa ein Pixel.
LINE = float(opt.get('linie', 3))
SHARP = float(opt.get('schaerfe', 0))
def shrink(a):
    # flächig verkleinern mit vormultipliziertem Alpha, damit keine hellen Säume entstehen
    if SS == 1: return a
    pm = a.copy(); pm[..., :3] *= pm[..., 3:4]
    pm = pm.reshape(CELL, SS, CELL, SS, 4).mean((1, 3))
    al = pm[..., 3:4]
    pm[..., :3] = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
    return pm
def sharpen(a):
    if SHARP <= 0: return a
    # unscharfe Maske nur auf die Farbe, Rand der Figur bleibt
    c = a[..., :3]
    b = c.copy()
    b[1:-1, 1:-1] = (c[:-2, 1:-1] + c[2:, 1:-1] + c[1:-1, :-2] + c[1:-1, 2:] + 4 * c[1:-1, 1:-1]) / 8
    a[..., :3] = np.clip(c + SHARP * (c - b), 0, 1)
    return a
def outline(px):
    a = np.array(px, dtype=np.float32).reshape(HI, HI, 4)
    m = a[..., 3] > 0.35
    d = m.copy()
    for _ in range(max(1, round(LINE * SS))):
        e = d.copy()
        e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]
        d = e
    edge = d & ~m
    a[edge] = (0.16, 0.11, 0.08, 0.92)
    # halbdurchsichtige Ränder der Figur selbst etwas abdunkeln, damit die Kante weich anschließt
    soft = (a[..., 3] > 0.02) & ~m & ~edge
    a[soft] = (0.16, 0.11, 0.08, 0.92)
    return sharpen(shrink(a)).ravel()

# Lagebild eines Stoffes (--lage): sein Material zeigt die Generated-Koordinaten als Licht, alles andere wird ausgestanzt
LAGE = opt.get('lage')
GRIFFE = opt.get('griffe')
NUR_LAGE = opt.get('nur-lage') == '1' or bool(GRIFFE)
if LAGE:
    LAGE_MATS = set(x for x in LAGE.split(',') if x)
    # Ruhe-Lage jedes Eckpunkts im Raum der Wurzel (alle Netze im selben Kasten), als Farbattribut „lage“
    bpy.context.view_layer.update()
    rinv = root.matrix_world.inverted()
    meshes = [o for o in sc.objects if o.type == 'MESH']
    pts = {o.name: [(rinv @ o.matrix_world) @ v.co for v in o.data.vertices] for o in meshes}
    # Kasten nur über die Netze mit einem der Stoffe (nicht über Sattelknauf und Hilfskörper)
    allp = [p for o in meshes if any(sl.material and sl.material.name.split('.')[0] in LAGE_MATS for sl in o.material_slots) for p in pts[o.name]] or [p for o in meshes for p in pts[o.name]]
    lage_lo = Vector((min(p.x for p in allp), min(p.y for p in allp), min(p.z for p in allp)))
    lage_hi = Vector((max(p.x for p in allp), max(p.y for p in allp), max(p.z for p in allp)))
    ext = lage_hi - lage_lo
    for o in meshes:
        at = o.data.color_attributes.get('lage') or o.data.color_attributes.new(name='lage', type='FLOAT_COLOR', domain='POINT')
        for i, p in enumerate(pts[o.name]):
            q = p - lage_lo
            # R: von vorn (Kopf, −y) nach hinten, G: Höhe, B: von +x nach −x
            at.data[i].color = (q.y / ext.y, q.z / ext.z, 1 - q.x / ext.x, 1.0)
    json.dump({'kasten': [list(lage_lo), list(lage_hi)], 'achsen': 'R = y (vorn -> hinten), G = z, B = 1 - x'}, open(os.path.join(out, 'lage.json'), 'w'), indent=1)
    lm = bpy.data.materials.new('lage_stoff'); lm.use_nodes = True
    nt = lm.node_tree; nt.nodes.clear()
    atn = nt.nodes.new('ShaderNodeAttribute'); atn.attribute_name = 'lage'
    emn = nt.nodes.new('ShaderNodeEmission'); on = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(atn.outputs['Color'], emn.inputs['Color']); emn.inputs['Strength'].default_value = 1.0
    nt.links.new(emn.outputs['Emission'], on.inputs['Surface'])
    hm = bpy.data.materials.new('lage_aus'); hm.use_nodes = True
    nt = hm.node_tree; nt.nodes.clear()
    hon = nt.nodes.new('ShaderNodeHoldout'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(hon.outputs[0], on.inputs['Surface'])
    lage_objs = [o for o in sc.objects if o.type == 'MESH']
    lage_orig = {o.name: [sl.material for sl in o.material_slots] for o in lage_objs}
    hits = sum(1 for o in lage_objs for m in lage_orig[o.name] if m and m.name.split('.')[0] in LAGE_MATS)
    print('Lage:', sorted(LAGE_MATS), 'in', hits, 'Materialplätzen, Kasten', [round(v, 3) for v in lage_lo], [round(v, 3) for v in lage_hi], flush=True)
    def lage_swap(on_):
        for o in lage_objs:
            for i, sl in enumerate(o.material_slots):
                m0 = lage_orig[o.name][i]
                sl.material = (lm if m0 and m0.name.split('.')[0] in LAGE_MATS else hm) if on_ else m0
    def lage_render(path):
        keep = (sc.cycles.samples, sc.cycles.filter_width, sc.cycles.use_denoising, r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth)
        lage_swap(True)
        sc.cycles.samples = 1; sc.cycles.filter_width = 0.01; sc.cycles.use_denoising = False
        r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'
        r.filepath = path
        bpy.ops.render.render(write_still=True)
        sc.cycles.samples, sc.cycles.filter_width, sc.cycles.use_denoising = keep[0], keep[1], keep[2]
        r.image_settings.file_format, r.image_settings.color_mode = keep[3], keep[4]
        if keep[3] != 'OPEN_EXR': r.image_settings.color_depth = keep[5]
        lage_swap(False)
        im = bpy.data.images.load(path, check_existing=False)
        a = np.array(im.pixels[:], dtype=np.float32).reshape(HI, HI, 4)
        bpy.data.images.remove(im)
        # ohne Mitteln verkleinern: je Block der mittlere Abtastpunkt; Deckkraft ganz oder gar nicht
        if SS > 1: a = a.reshape(CELL, SS, CELL, SS, 4)[:, SS // 2, :, SS // 2, :]
        on_ = a[..., 3] > 0.5
        a[..., :3] = np.clip(a[..., :3], 0, 1) * on_[..., None]; a[..., 3] = on_
        return a.ravel()

# Fußpunkt im Bild
bpy.context.view_layer.update()
fx, fy, _ = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
ANCHOR = (round(fx * CELL, 1), round((1 - fy) * CELL, 1))

# Bewegungen (ohne Skelett: nur „statisch“)
acts = list(bpy.data.actions) if arm else [None]
hips = next((b.name for b in arm.pose.bones if 'hip' in b.name.lower() or 'pelvis' in b.name.lower()), None) if arm else None
# Mehrere Durchläufe (eine Datei je Bewegung) schreiben in dieselbe sprites.json
mpath = os.path.join(out, 'sprites.json')
old = json.load(open(mpath)) if os.path.exists(mpath) else {}
meta = {'zelle': CELL, 'fusspunkt': ANCHOR, 'figur_px': FIG_PX, 'richtungen': DIRS, 'hand': hand, 'bewegungen': old.get('bewegungen', {}), 'punkte': old.get('punkte', {})}
tmp = os.path.join(out, '_tmp.png')
griffe = {}
for act in acts:
    parts = act.name.split('|') if act else ['statisch']
    name = parts[1] if len(parts) >= 3 else parts[-1]
    if act and ONLY and name not in ONLY and act.name not in ONLY: continue
    far_leg = bool(LEGS) and name in ('reiten', 'reiten_schlag', 'reiten_stich')
    if far_leg: base_ = name; name = name + '_nah'; FRAMES.setdefault(name, FRAMES.get(base_, 1))
    if opt.get('punkt'):
        for pn in opt['punkt'].split(','): meta.setdefault('punkte', {})[name if ',' not in opt['punkt'] else f'{name}|{pn}'] = []
    if act:
        arm.animation_data_create(); arm.animation_data.action = act
        if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range
        if name in RANGE: a, b = RANGE[name]; f0, f1 = f0 + (f1 - f0) * a, f0 + (f1 - f0) * b
    else:
        f0, f1 = 0, 0
    walk = 'walk' in name.lower() or 'run' in name.lower() or name in LOOPS or name in STELLE
    n = 1 if opt.get('probe') or not act else FRAMES.get(name, 8 if walk else 6)
    frames = [f0 + (f1 - f0) * i / (n if walk else max(1, n - 1)) for i in range(n)]
    dirs = [0] if opt.get('probe') else list(range(DIRS))
    sheet = bpy.data.images.new(f'bogen_{name}', CELL * n, CELL * len(dirs), alpha=True)
    px = [0.0] * (CELL * n * CELL * len(dirs) * 4)
    lpx = [0.0] * (CELL * n * CELL * len(dirs) * 4) if LAGE else None
    for di, d in enumerate(dirs):
        root.rotation_euler = (0, 0, math.radians(45 * d))
        for fi, f in enumerate(frames):
            sc.frame_set(int(f), subframe=f - int(f))
            # Gehen auf der Stelle: Hüfte waagerecht auf den Ursprung zurückziehen
            root.location.x = root.location.y = 0
            if walk and hips and (name not in LOOPS or name in STELLE):
                bpy.context.view_layer.update()
                hw = arm.matrix_world @ arm.pose.bones[hips].head
                root.location.x -= hw.x; root.location.y -= hw.y
            if opt.get('punkt'):
                bpy.context.view_layer.update()
                for pn in opt['punkt'].split(','):
                    pw = arm.matrix_world @ arm.pose.bones[pn].head
                    px_, py_, _ = world_to_camera_view(sc, cam, pw)
                    key = name if ',' not in opt['punkt'] else f'{name}|{pn}'
                    meta.setdefault('punkte', {}).setdefault(key, []).append([round(px_ * CELL, 1), round((1 - py_) * CELL, 1)])
            if GRIFFE:
                bpy.context.view_layer.update()
                def proj(w):
                    x_, y_, _ = world_to_camera_view(sc, cam, w)
                    return [round(x_ * CELL - ANCHOR[0], 2), round((1 - y_) * CELL - ANCHOR[1], 2)]
                for hn in ('RightHand', 'LeftHand'):
                    if hn not in arm.pose.bones: continue
                    mw = arm.matrix_world @ arm.pose.bones[hn].matrix
                    head = mw.translation; ax = [mw.to_3x3().col[i].normalized() for i in range(3)]
                    palm = head + ax[1] * float(opt.get('handflaeche', 0.08))
                    row = proj(head) + proj(palm) + sum((proj(palm + a_ * 0.3) for a_ in ax), [])
                    # Tiefe (Meter, + = weiter von der Kamera) der Handfläche und der Punkte 0,4 m entlang Z und entlang Y
                    # gegenüber der Körpermitte zwischen Hüfte und Hals
                    pbs_ = arm.pose.bones
                    mid = arm.matrix_world @ ((pbs_[hips].head + pbs_['neck'].head) / 2 if hips and 'neck' in pbs_ else pbs_[hips].head)
                    dz = lambda w: round(world_to_camera_view(sc, cam, w)[2] - world_to_camera_view(sc, cam, mid)[2], 3)
                    row += [dz(palm), dz(palm + ax[2] * 0.4), dz(palm + ax[1] * 0.4)]
                    griffe.setdefault(f'{name}|{hn}', []).append(row)
            if far_leg: hide_far_leg()
            rows = len(dirs)
            if not NUR_LAGE:
                r.filepath = tmp
                bpy.ops.render.render(write_still=True)
                im = bpy.data.images.load(tmp, check_existing=False)
                src_px = outline(im.pixels[:])
                bpy.data.images.remove(im)
                # Zelle in den Bogen kopieren (Blender-Bilder beginnen unten links)
                for y in range(CELL):
                    sy = y * CELL * 4
                    dy = ((rows - 1 - di) * CELL + y) * CELL * n * 4 + fi * CELL * 4
                    px[dy:dy + CELL * 4] = src_px[sy:sy + CELL * 4]
            if LAGE:
                lp = lage_render(os.path.join(out, '_lage.exr'))
                for y in range(CELL):
                    sy = y * CELL * 4
                    dy = ((rows - 1 - di) * CELL + y) * CELL * n * 4 + fi * CELL * 4
                    lpx[dy:dy + CELL * 4] = lp[sy:sy + CELL * 4]
    if LAGE:
        ls = bpy.data.images.new(f'lage_{name}', CELL * n, CELL * len(dirs), alpha=True)
        ls.colorspace_settings.name = 'Non-Color'
        ls.pixels[:] = lpx
        ls.filepath_raw = os.path.join(out, f'{name}_lage.png'); ls.file_format = 'PNG'; ls.save()
        if os.path.exists(os.path.join(out, '_lage.exr')): os.remove(os.path.join(out, '_lage.exr'))
        print('Lage', name, flush=True)
    if NUR_LAGE: continue
    sheet.pixels[:] = px
    sheet.filepath_raw = os.path.join(out, f'{name}.png'); sheet.file_format = 'PNG'; sheet.save()
    meta['bewegungen'][name] = {'bilder': n, 'schleife': walk or 'idle' in name.lower(), 'dauer': round((f1 - f0) / sc.render.fps, 3)}
    print('fertig', name, n, 'Bilder,', len(dirs), 'Richtungen', flush=True)
if os.path.exists(tmp): os.remove(tmp)
if GRIFFE:
    alt = json.load(open(GRIFFE)) if os.path.exists(GRIFFE) else {}
    alt.update({k_: sum(v_, []) for k_, v_ in griffe.items()}); alt['_meter_px'] = round(0.3 * CELL / cam.data.ortho_scale, 2)
    json.dump(alt, open(GRIFFE, 'w'))
if not NUR_LAGE: json.dump(meta, open(mpath, 'w'), indent=1, ensure_ascii=False)
print('Fußpunkt', ANCHOR, 'Hand', hand, 'Höhe', round(HEIGHT, 2))
