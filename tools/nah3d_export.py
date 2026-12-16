# Figuren für die 3D-Nahansicht (src/nah3d.js): Modelle und Bewegungen aus Blender als glTF (GLB) für three.js.
# Die Figuren werden genau so zusammengesetzt wie für die Bögen (tools/sprites.py mit den Einstellungen aus
# tools/ruestung_rendern.py, tools/tracht_rendern.py, tools/figuren_rendern.py): Meshy-Körper mit Skelett, Bemalung
# (--textur), Rüstung oder Tracht als Überzug (tools/ruestung_teile.py) und Helm (quellen/helme). Die erzeugten Muster
# (Kettengeflecht, Schuppen, Steppnähte, Karo) gibt es in glTF nicht: Sie werden mit Cycles in Bilder gebrannt, zusammen
# mit der Umgebungsverdeckung (wie --ao 0.8 beim Rendern), und als JPEG ins GLB gelegt.
#
# Aufruf (Blender-Python):
#   /opt/blender-venv/bin/python tools/nah3d_export.py -- modell <schlüssel> <ziel.glb>
#   /opt/blender-venv/bin/python tools/nah3d_export.py -- bewegungen <grundfigur> <ziel.glb> <ziel.json>
# Schlüssel wie in src/figuren.js: held_edel … held_ritter, bauer, soldat_kette_nord, frau_gael …
# Grundfiguren: held, ritterin, soldat, jaeger, bauer, handwerker, frau, buerger, geistlicher, bettler, kind.
# Alle zusammen: python3 -I tools/nah3d_alle.py
#
# Bewegungen: je Grundfigur eine Datei nur mit dem Skelett und allen Bewegungen unter ihren Spielnamen (gehen, stehen,
# hacken …). Sie werden aus den Meshy-Dateien richtungstreu auf das Skelett von rig.glb übertragen (wie --koerper in
# tools/sprites.py), denn die zweite Meshy-Runde (aktionen_neu.glb) hat ein eigenes Skelett. Teilbereiche (--bereich)
# werden zugeschnitten, Gehen und Laufen auf der Stelle gehalten (die Hüfte bleibt waagerecht über dem Ursprung).
import bpy, sys, os, math, json
from mathutils import Vector, Matrix

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = os.path.join(R, 'quellen/meshy')
H = os.path.join(R, 'quellen/helme')
N = os.path.join(Q, 'neubemalung')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
FPS = 24

# ---------------------------------------------------------------- Figuren
# Schlüssel -> (Grundfigur, Körpergröße in Metern für den Maßstab, Bemalung oder None, Rüstung/Tracht oder None,
#               Helm oder None, Helmweite)
HT = os.path.join(Q, 'held/wams_farbe.webp')
WT = os.path.join(Q, 'figuren/ritterin/wams_farbe.webp')
ST = os.path.join(Q, 'figuren/soldat/gambeson_farbe.webp')
KEYS = {'held_edel': ('held', 1.8, os.path.join(N, 'edel_farbe.webp'), None, None, 1.08)}
for v, helm in [('gambeson', None), ('leder', None), ('kette', 'nasal'), ('schuppe', 'nasal'), ('ritter', 'topf')]:
    KEYS[f'held_{v}'] = ('held', 1.8, HT, v, helm, 1.0 if v == 'ritter' else 1.08)
    KEYS[f'ritterin_{v}'] = ('ritterin', 1.7, WT, v, helm, 1.0 if v == 'ritter' else 1.08)
KEYS['ritterin'] = ('ritterin', 1.7, os.path.join(N, 'ritterin_farbe.webp'), None, None, 1.08)
KEYS['soldat'] = ('soldat', 1.8, ST, None, None, 1.0)
for k, r_, helm in [('soldat_kette', 'kette', 'nasal'), ('soldat_leder', 'leder', 'nasal'), ('soldat_schuppe', 'schuppe', 'spitz'),
                    ('soldat_nord', None, 'spangen'), ('soldat_kette_nord', 'kette', 'spangen'), ('soldat_ungarn', None, 'spitz'),
                    ('soldat_kette_ungarn', 'kette', 'spitz'), ('soldat_sarazen', None, 'turban'), ('soldat_kette_sarazen', 'kette', 'turban')]:
    KEYS[k] = ('soldat', 1.8, ST, r_, helm, 1.0)
for f in ['bauer', 'bettler', 'buerger', 'frau', 'geistlicher', 'handwerker', 'jaeger', 'kind']:
    KEYS[f] = (f, 1.8, os.path.join(N, f'{f}_farbe.webp'), None, None, 1.08)
# Trachten (tools/tracht_rendern.py): eigene Bemalung des Meshy-Modells, bei den Gälen das Cyan safrangelb umgefärbt
THELM = {('nord', 'bauer'): 'wollmuetze', ('polen', 'bauer'): 'kolpak', ('polen', 'buerger'): 'kolpak',
         ('ungarn', 'bauer'): 'sueveg', ('ungarn', 'buerger'): 'sueveg',
         ('maur', 'bauer'): 'kaeppchen', ('maur', 'buerger'): 'turban_zivil'}
for f in ['bauer', 'frau', 'buerger']:
    for volk in ['gael', 'kymr', 'nord', 'polen', 'ungarn', 'maur']:
        if (f, volk) == ('buerger', 'kymr'): continue  # im Spiel nicht vorhanden (Bürger in Wales: Grundfigur)
        KEYS[f'{f}_{volk}'] = (f, 1.8, 'safran' if volk == 'gael' else None, f'tracht_{volk}_{f}', THELM.get((volk, f)), 1.0)

def rig_of(base):
    return os.path.join(Q, 'held/rig.glb' if base == 'held' else f'figuren/{base}/rig.glb')

# ---------------------------------------------------------------- Bewegungen je Grundfigur
# Datei -> {Meshy-Name: (Spielname, Bereich oder None)}; wie die Läufe beim Rendern (gleiche Schnittbereiche)
NEU = {'Combat_Stance': ('kampfhaltung', None), 'Block1': ('abwehr', '0.05:0.5'), 'Sword_Parry': ('parade', '0.1:0.8'),
       'Shield_Push_Left': ('schildstoss', '0.2:0.8'), 'Charged_Slash': ('wuchthieb', '0.2:0.8'),
       'Shot_and_Fall_Forward': ('fallen_vor', '0.4:0.95'), 'dying_backwards': ('fallen_rueck', '0.15:0.75')}
KAMPF = {'Thrust_Slash': ('stich', '0.58:0.86'), 'Charged_Axe_Chop': ('hacken', '0.44:0.8'), 'Standing_Reload': ('nachladen', None),
         'Archery_Shot': ('bogen', None)}
GEH = {'walking_man': ('gehen', None)}
LAUF = {'running': ('laufen', None)}
STERBEN = {'Fall_Dead_from_Abdominal_Injury': ('sterben', None)}
def kaempfer(f, akt):
    d = 'held' if f == 'held' else f'figuren/{f}'
    return [(f'{d}/walking.glb', GEH), (f'{d}/running.glb', LAUF), (f'{d}/aktionen.glb', akt),
            (f'kampf/{f}_kampf.glb', KAMPF), (f'{d}/aktionen_neu.glb', NEU)]
A0 = {'Idle': ('stehen', None), 'Right_Hand_Sword_Slash': ('schlag', None), 'Hit_Reaction': ('getroffen', None)}
JUBEL = {'Cheer_with_Both_Hands_Up': ('jubeln', None)}
TRINK = {'Stand_and_Drink': ('trinken', None)}
SITZ = {'Sit_Cross_Legged_on_Floor': ('sitzen', '0.9:1')}
REDE = {'Talk_with_Hands_Open': ('reden', None)}
def zivil(f, akt, extra=(), geh=True):
    d = f'figuren/{f}'
    return ([(f'{d}/walking.glb', GEH)] if geh else []) + [(f'{d}/running.glb', LAUF), (f'{d}/aktionen.glb', akt)] + \
           list(extra) + [(f'{d}/aktionen_neu.glb', STERBEN)]
BEW = {
    'held': kaempfer('held', A0),
    'ritterin': kaempfer('ritterin', dict(A0, **JUBEL)),
    'soldat': kaempfer('soldat', dict(A0, **JUBEL, **TRINK)),
    'jaeger': kaempfer('jaeger', dict(A0, Sneaky_Walk=('schleichen', None), **TRINK)),
    'bauer': zivil('bauer', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None), 'Male_Bend_Over_Pick_Up': ('aufheben', None),
                             'Right_Hand_Sword_Slash': ('schlag', None)},
                   [('figuren/bauer/aktionen_arbeit.glb', {'Charged_Axe_Chop': ('hacken', None), 'Heavy_Hammer_Swing': ('haemmern', None),
                     'Pull_Radish': ('jaeten', None), **JUBEL, **SITZ, **TRINK, **REDE})]),
    'handwerker': zivil('handwerker', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None), 'Charged_Axe_Chop': ('hacken', None),
                                       'Heavy_Hammer_Swing': ('haemmern', None), 'Male_Bend_Over_Pick_Up': ('aufheben', None), **JUBEL, **TRINK}),
    'frau': zivil('frau', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None), 'Walking_Woman': ('gehen', None),
                           'Carry_Water_Bucket_Walk': ('eimer', None), 'Female_Crouch_Pick_Up_Place_Side': ('aufheben', None),
                           **JUBEL, **SITZ, **TRINK, **REDE}, geh=False),
    'buerger': zivil('buerger', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None), **JUBEL, **SITZ, **TRINK, **REDE}),
    'geistlicher': zivil('geistlicher', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None),
                                         'Kneel_on_One_Knee_and_Stand': ('knien', '0.3:0.42'), 'Wave_One_Hand': ('segnen', None), **REDE}),
    'bettler': zivil('bettler', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None), 'Elderly_Shaky_Walk': ('gehen', None),
                                 **JUBEL, **SITZ}, geh=False),
    'kind': zivil('kind', {'Idle': ('stehen', None), 'Hit_Reaction': ('getroffen', None), 'Skip_Forward': ('huepfen', None),
                           'happy_jump_m': ('springen', None), **JUBEL}),
}
# Auf der Stelle (Hüfte waagerecht zum Ursprung): wie in tools/sprites.py alle Geh- und Laufbewegungen und --stelle
STELLE = {'gehen', 'laufen', 'schleichen', 'eimer', 'huepfen', 'springen'}
SCHLEIFE = {'gehen', 'laufen', 'schleichen', 'eimer', 'huepfen', 'stehen', 'kampfhaltung'}
REITER = {'held', 'ritterin'}
REITEN = ('reiten', 'reiten_waffe', 'reiten_schlag', 'reiten_stich')

# ---------------------------------------------------------------- Hilfen
def leeren():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def laden(path):
    vor = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    neu = [o for o in bpy.context.scene.objects if o not in vor]
    arm = next((o for o in neu if o.type == 'ARMATURE'), None)
    # Hilfsobjekte ohne Bezug zum Skelett (Meshy legt eine Kugel bei) weg
    for o in list(neu):
        if o.type == 'MESH' and arm and o.parent is not arm and o.find_armature() is not arm:
            bpy.data.objects.remove(o, do_unlink=True); neu.remove(o)
    return arm, [o for o in neu if o.type == 'MESH']

def auswahl(objs, aktiv=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = aktiv or objs[0]

def bemalung(meshes, path):
    img = bpy.data.images.load(path)
    for o in meshes:
        for m in o.data.materials:
            if m and m.use_nodes:
                for nd in m.node_tree.nodes:
                    if nd.type == 'TEX_IMAGE' and nd.image and any(l.to_socket.name == 'Base Color' for l in nd.outputs[0].links):
                        nd.image = img

def helm_setzen(arm, root, meshes, path, weite):
    # wie --helm in tools/sprites.py: Helm über den Kopf, am Kopfknochen
    sc = bpy.context.scene
    head = next(b.name for b in arm.data.bones if b.name.lower() == 'head')
    body = max(meshes, key=lambda o: len(o.data.vertices))
    gi = {g.index for g in body.vertex_groups if g.name.lower() in ('head', 'head_end', 'headfront')}
    pts = [body.matrix_world @ v.co for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in gi) > 0.5]
    hlo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hhi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    vor = set(sc.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    hobjs = [o for o in sc.objects if o not in vor and o.type == 'MESH']
    for o in hobjs: o.parent = None
    auswahl(hobjs)
    bpy.ops.object.join()
    hm = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    size = max(hhi.x - hlo.x, hhi.y - hlo.y)
    k = size * weite / 0.25
    top = hhi.z + 0.02
    bottom = min(hlo.z + (hhi.z - hlo.z) * 0.08, top - 0.32 * k)
    kz = (top - bottom) / 0.32
    for v in hm.data.vertices:
        v.co = Vector(((hlo.x + hhi.x) / 2 + v.co.x * k, (hlo.y + hhi.y) / 2 + v.co.y * k, bottom + v.co.z * kz))
    vg = hm.vertex_groups.new(name=head); vg.add(range(len(hm.data.vertices)), 1.0, 'REPLACE')
    mw = hm.matrix_world.copy()
    hm.parent = arm; hm.matrix_world = mw
    mod = hm.modifiers.new('skelett', 'ARMATURE'); mod.object = arm
    hm.name = 'helm'
    return hm

ZIEL_FLAECHEN = 6500

def vereinfachen(o, ziel):
    """Flächen zusammenlegen (Decimate, Collapse) vor dem Skelett-Modifikator; ziel: Anzahl Flächen oder Anteil."""
    n = len(o.data.polygons)
    r = ziel / n if ziel > 1 else ziel
    if r >= 0.95: return
    auswahl([o])
    mod = o.modifiers.new('vereinfachen', 'DECIMATE'); mod.ratio = r; mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    print('  vereinfacht', o.name, n, '->', len(o.data.polygons), flush=True)

# ---------------------------------------------------------------- Einbrennen
def abwickeln(objs):
    """Eigene Abwicklung 'bake' für die Überzüge und Helme, alle in einem Zug im Bearbeitungsmodus (zwischen dem
    Einbrennen in den Bearbeitungsmodus zu wechseln, bringt Blender 5 zum Absturz)."""
    if not objs: return
    for o in objs:
        uv = o.data.uv_layers.new(name='bake')
        o.data.uv_layers.active = uv
    auswahl(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')

def einbrennen(o, groesse):
    """Grundfarbe aller Materialien von o samt Umgebungsverdeckung in ein Bild brennen, Material durch ein einfaches
    mit diesem Bild ersetzen. Abwicklung: 'bake' (abwickeln), sonst die vorhandene (Körper)."""
    sc = bpy.context.scene
    me = o.data
    print('einbrennen', o.name, len(me.polygons), flush=True)
    uv = me.uv_layers.get('bake') or me.uv_layers.active
    alt = [u.name for u in me.uv_layers if u.name != uv.name] if uv.name == 'bake' else []
    img = bpy.data.images.new(f'{o.name}_farbe', groesse, groesse, alpha=False)
    glanz = []
    for m in [m for m in me.materials if m]:
        if not m.use_nodes: m.use_nodes = True
        nt = m.node_tree
        bsdf = next((nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
        out = next((nd for nd in nt.nodes if nd.type == 'OUTPUT_MATERIAL' and nd.is_active_output), None) or \
            next((nd for nd in nt.nodes if nd.type == 'OUTPUT_MATERIAL'), None)
        em = nt.nodes.new('ShaderNodeEmission')
        mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = 0.8
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = 0.08
        if bsdf:
            inp = bsdf.inputs['Base Color']
            if inp.links: nt.links.new(inp.links[0].from_socket, mix.inputs['Color1'])
            else: mix.inputs['Color1'].default_value = inp.default_value
            glanz.append((bsdf.inputs['Metallic'].default_value, bsdf.inputs['Roughness'].default_value))
            # Metall spiegelt beim Rendern der Bögen nur die gedämpfte Umgebung und wirkt dunkler als matte Teile
            # gleicher Grundfarbe; ohne Spiegelung in three.js daher hier abdunkeln
            if not bsdf.inputs['Metallic'].links:
                em.inputs['Strength'].default_value = 1 - 0.45 * bsdf.inputs['Metallic'].default_value
        else:
            mix.inputs['Color1'].default_value = (0.5, 0.5, 0.5, 1)
        nt.links.new(ao.outputs['AO'], mix.inputs['Color2'])
        nt.links.new(mix.outputs['Color'], em.inputs['Color'])
        nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
        un = nt.nodes.new('ShaderNodeUVMap'); un.uv_map = uv.name
        nt.links.new(un.outputs['UV'], tn.inputs['Vector'])
        for nd in nt.nodes: nd.select = False
        tn.select = True; nt.nodes.active = tn
    auswahl([o])
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
    print('  backen', flush=True)
    bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True)
    print('  gebacken', flush=True)
    img.pack()
    # Neues, schlichtes Material: Bild als Grundfarbe; Metall wirkt in three.js ohne Umgebungsbild schwarz, daher
    # bleibt es bei Metallic 0 und nur die Rauheit unterscheidet glänzende von stumpfen Teilen
    met = max((g[0] for g in glanz), default=0); rau = min((g[1] for g in glanz), default=0.8)
    m = bpy.data.materials.new(o.name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
    un = nt.nodes.new('ShaderNodeUVMap'); un.uv_map = uv.name
    nt.links.new(un.outputs['UV'], tn.inputs['Vector']); nt.links.new(tn.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = 0.0
    b.inputs['Roughness'].default_value = 0.42 if met > 0.5 else max(0.6, rau)
    me.materials.clear(); me.materials.append(m)
    for n_ in alt:
        if n_ in me.uv_layers: me.uv_layers.remove(me.uv_layers[n_])
    return img

def modell(key, ziel):
    base, meter, textur, ruestung, helm, weite = KEYS[key]
    leeren()
    arm, meshes = laden(rig_of(base))
    sc = bpy.context.scene
    body = max(meshes, key=lambda o: len(o.data.vertices))
    if textur == 'safran':
        import subprocess, tempfile
        t = os.path.join(tempfile.mkdtemp(), 'safran.png')
        subprocess.run(['python3', '-I', os.path.join(R, 'tools/tracht_textur.py'), rig_of(base), t, 'safran'], check=True)
        bemalung(meshes, t)
    elif textur:
        bemalung(meshes, textur)
    teile = []
    if ruestung:
        import ruestung_teile
        teile = ruestung_teile.anlegen(body, ruestung)
    if helm:
        teile.append(helm_setzen(arm, None, meshes, os.path.join(H, helm + '.glb'), weite))
    # Ruhehaltung: Höhe messen (Füße auf 0 legt erst das Spiel fest, hier nur für die Angaben)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in [body]:
        ev = o.evaluated_get(dg); m_ = ev.to_mesh()
        zs += [(ev.matrix_world @ v.co).z for v in m_.vertices]
        ev.to_mesh_clear()
    lo, hi = min(zs), max(zs)
    # Leere Teile (ein Überzug, von dem auf diesem Körper nichts übrig bleibt) weglassen
    for o in [o for o in teile if not len(o.data.polygons)]:
        teile.remove(o); bpy.data.objects.remove(o, do_unlink=True)
    # Gitter vereinfachen: Die Nahansicht zeigt eine Figur höchstens etwa 250 Pixel hoch, dafür reicht gut die Hälfte
    # der Meshy-Flächen; das halbiert die Datei (Draco fehlt im Blender-Python)
    for o in meshes + teile:
        o.data.name = o.name
        if len(o.data.polygons) > 1500:
            vereinfachen(o, ZIEL_FLAECHEN if o is body else 0.5)
    # Einbrennen: Körper in seiner Abwicklung (1024), Überzüge und Helm in einer eigenen (512)
    abwickeln(teile)
    bilder = [einbrennen(body, 1024)]
    for o in teile: bilder.append(einbrennen(o, 512 if len(o.data.polygons) > 400 else 256))
    for o in teile:
        for mod in list(o.modifiers):
            if mod.type != 'ARMATURE': o.modifiers.remove(mod)
    auswahl([arm] + meshes + teile, arm)
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_animations=False,
                              export_skins=True, export_morph=False, export_image_format='JPEG', export_jpeg_quality=86,
                              export_apply=False, export_yup=True, export_materials='EXPORT', export_extras=False)
    info = {'grund': base, 'meter': meter, 'fuss': round(lo, 4), 'hoehe': round(hi - lo, 4),
            'teile': [o.name for o in teile], 'flaechen': sum(len(o.data.polygons) for o in meshes + teile),
            'farbton': farbton_messen(bilder)}
    print('MODELL', key, json.dumps(info), flush=True)
    return info

def farbton_messen(bilder):
    """Farbton der cyanfarbenen Flächen (Meshy malt die Wappenfarbe-Stellen „flat cyan“) in den gebrannten Bildern nach
    der Farbanpassung der Bögen (FARBE in tools/ruestung_packen.py), wie dort farbton_messen; für die Maske im Shader."""
    import numpy as np
    hell, satt, kon, warm, gam = 1.25, 1.35, 1.08, 0.05, 0.92
    alle = []
    for img in bilder:
        px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px)
        alle.append(px.reshape(-1, 4)[:, :3])
    rgb = np.concatenate(alle)
    rgb = np.clip(rgb * hell, 0, 1) ** gam
    rgb = np.clip((rgb - 0.5) * kon + 0.5, 0, 1)
    lum = (rgb * np.array([0.299, 0.587, 0.114], np.float32)).sum(-1, keepdims=True)
    rgb = np.clip(lum + (rgb - lum) * satt, 0, 1)
    rgb = np.clip(rgb * np.array([1 + warm, 1 + warm * 0.3, 1 - warm], np.float32), 0, 1)
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]; mx, mn = rgb.max(1), rgb.min(1); d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    c = h[(sat > 0.2) & (h > 150) & (h < 235) & (mx > 0.12)]
    return round(float(np.median(c)) - 2) if len(c) > 500 else 182

# ---------------------------------------------------------------- Bewegungen übertragen
def uebertragen(A, B, act, name, rng, stelle, delta=False):
    """Bewegung act des Skeletts A richtungstreu auf B übertragen (wie umsetzen in tools/sprites.py), als neue Aktion
    name ab Bild 0, zugeschnitten auf rng (Anteile), auf der Stelle, wenn stelle. delta: jeder Knochen von B dreht sich
    wie der gleichnamige von A gegenüber der Ruhelage (für Skelette auf demselben Körper in derselben Ruhehaltung, z. B.
    Meshys Skelett auf unserer Grundfigur, deren Knochenrichtungen an Kopf, Brust und Füßen abweichen)."""
    from mathutils import Quaternion
    sc = bpy.context.scene
    names = [b.name for b in B.data.bones if b.name in A.data.bones]
    order = sorted(names, key=lambda n: len(B.data.bones[n].parent_recursive))
    root = order[0]
    hk = B.data.bones[root].head_local.length / max(1e-6, A.data.bones[root].head_local.length)
    swing = {}
    for n in names:
        da = A.data.bones[n].matrix_local.to_3x3().col[1].normalized(); db = B.data.bones[n].matrix_local.to_3x3().col[1].normalized()
        swing[n] = Matrix.Identity(3) if delta else db.rotation_difference(da).to_matrix()
    for pb in B.pose.bones: pb.rotation_mode = 'QUATERNION'
    A.animation_data_create(); A.animation_data.action = act
    if hasattr(A.animation_data, 'action_slot') and act.slots: A.animation_data.action_slot = act.slots[0]
    B.animation_data_create()
    nb = bpy.data.actions.new(name); B.animation_data.action = nb
    f0, f1 = act.frame_range
    if rng: a, b = rng; f0, f1 = f0 + (f1 - f0) * a, f0 + (f1 - f0) * b
    n = max(1, round(f1 - f0))
    for i in range(n + 1):
        f = f0 + (f1 - f0) * i / n
        sc.frame_set(int(f), subframe=f - int(f))
        pose = {}
        for bn in order:
            ab, bb = A.data.bones[bn], B.data.bones[bn]
            pa = A.pose.bones[bn].matrix
            q = (pa.to_3x3() @ ab.matrix_local.to_3x3().inverted() @ swing[bn] @ bb.matrix_local.to_3x3())
            if bb.parent and bb.parent.name in pose:
                rest_rel = bb.parent.matrix_local.inverted() @ bb.matrix_local
                t = (pose[bb.parent.name] @ rest_rel).to_translation()
            else:
                t = (bb.head_local + (pa.to_translation() - ab.head_local) * hk) if delta else pa.to_translation() * hk
                if stelle:
                    w = B.matrix_world @ t; w.x = 0; w.y = 0
                    t = B.matrix_world.inverted() @ w
            M = Matrix.Translation(t) @ q.to_4x4()
            pose[bn] = M
            parent = pose[bb.parent.name] if bb.parent and bb.parent.name in pose else Matrix.Identity(4)
            rest_rel = (bb.parent.matrix_local.inverted() @ bb.matrix_local) if bb.parent else bb.matrix_local
            basis = rest_rel.inverted() @ parent.inverted() @ M
            pbb = B.pose.bones[bn]
            loc, rot, _ = basis.decompose()
            pbb.rotation_quaternion = rot; pbb.keyframe_insert('rotation_quaternion', frame=i)
            if bn == root: pbb.location = loc; pbb.keyframe_insert('location', frame=i)
    B.animation_data.action = None
    nb.use_fake_user = True
    return nb, (f1 - f0) / FPS

def bewegungen(base, ziel, ziel_json):
    leeren()
    B, meshes = laden(rig_of(base))
    for o in meshes: bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    B.name = 'Armature'
    out = {}
    for fn, tab in BEW[base]:
        path = os.path.join(Q, fn)
        vor_obj = set(bpy.context.scene.objects); vor_act = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=path)
        neu = [o for o in bpy.context.scene.objects if o not in vor_obj]
        A = next(o for o in neu if o.type == 'ARMATURE')
        acts = [a for a in bpy.data.actions if a not in vor_act]
        for act in acts:
            parts = act.name.split('|')
            mname = parts[1] if len(parts) >= 3 else parts[-1]
            if mname not in tab: continue
            spiel, rng = tab[mname]
            if spiel in out: continue
            r_ = tuple(float(x) for x in rng.split(':')) if rng else None
            nb, dauer = uebertragen(A, B, act, spiel, r_, spiel in STELLE)
            out[spiel] = {'dauer': round(dauer, 4), 'schleife': spiel in SCHLEIFE}
            print('  ', base, spiel, '<-', mname, round(dauer, 2), 's', flush=True)
        for o in neu: bpy.data.objects.remove(o, do_unlink=True)
        for a in acts: bpy.data.actions.remove(a)
    # Der Held (Mann und Frau) reitet in 3D mit den Reit-Bewegungen der Grundfigur (tools/grund_bewegungen.py), auf sein
    # Skelett gerechnet: Zügel, erhobene Waffe, Hieb und Stoß vom Pferd
    if base in REITER:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import grund_bewegungen as GB
        GB.alle(B, out, nur=REITEN)
    # Ausfuhr aller Aktionen des Skeletts (Modus ACTIONS); NLA-Spuren wirken in Blender 5 nicht ohne Weiteres und
    # ergaben nur die Ruhehaltung. Eine Aktion zugewiesen, damit der Exporter das Skelett als Träger erkennt.
    B.animation_data_create()
    for tr in list(B.animation_data.nla_tracks): B.animation_data.nla_tracks.remove(tr)
    erst = bpy.data.actions[next(iter(out))]
    B.animation_data.action = erst
    if hasattr(B.animation_data, 'action_slot') and erst.slots: B.animation_data.action_slot = erst.slots[0]
    auswahl([B])
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                              export_optimize_animation_size=True, export_skins=True, export_morph=False, export_yup=True,
                              export_def_bones=False, export_reset_pose_bones=True, export_anim_slide_to_zero=False)
    json.dump(out, open(ziel_json, 'w'), indent=1, ensure_ascii=False)
    print('BEWEGUNGEN', base, len(out), flush=True)

if __name__ == '__main__':  # tools/grundfigur.py holt sich uebertragen() und laden() von hier
    argv = sys.argv[sys.argv.index('--') + 1:]
    if argv[0] == 'modell':
        info = modell(argv[1], os.path.abspath(argv[2]))
        if len(argv) > 3: json.dump(info, open(argv[3], 'w'))
    elif argv[0] == 'bewegungen':
        bewegungen(argv[1], os.path.abspath(argv[2]), os.path.abspath(argv[3]))
