# Leben am Bau: Gebrauchsspuren, Pflanzen und Vögel für die Blender-Baukästen (Kirchen, Hafen, Kai, Burg- und
# Stadtmauerstile). Die Häuser aus tools/haus_baukasten.py haben ihren Hausrat (kram) und Schmutz von unten schon;
# die großen Bauten wirkten daneben wie frisch geliefert. Hier kommt, nach dem Bauen und vor dem Schnee, dazu:
#
#   patina()   Material: Feuchte und Schmutz vom Boden (oder von der Wasserlinie) her, Regenspuren an den Wänden,
#              große helle und dunkle Flecken, Moos und Flechten auf allem, was nach oben zeigt, und Flechtenpunkte
#              auf den Wänden. Je Klima: nass (Moos, grünlich), kalt (gelbe Flechten), trocken (Staub, ausgeblichen).
#   efeu()     Efeu (heimisch, immergrün) rankt an den Wänden zur Kamera (vorn −y, rechts +x) vom Boden hinauf; die
#              Ranken suchen die Wand per Strahl, wachsen um Vorsprünge und hören an Fenstern und Türen auf.
#   unkraut()  Gras, Ampfer und ein paar Blüten am Mauerfuß, Grasbüschel auf Simsen und Mauerkronen.
#   voegel()   Tauben (in der Stadt), Möwen (am Hafen) oder Dohlen (Türme, Mauern) auf Firsten, Simsen und Zinnen,
#              mit etwas Kot darunter.
#
# Alles hängt an einer festen Zufallszahl je Bau, damit Sommer- und Winterbild zusammenpassen.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
import haus_baukasten as H

# Klima je Name (Seegegend, Kirchenstil, Burgstil)
KLIMA = {
    'nord': 'nass', 'atlantik': 'nass', 'keltisch': 'nass', 'england': 'nass', 'frankreich': 'nass', 'reich': 'nass',
    'normannisch': 'nass', 'franzoesisch': 'nass', 'rheinisch': 'nass', 'backstein': 'nass', 'polnisch': 'nass', 'aquitanisch': 'nass',
    'skandinavien': 'kalt', 'skandinavisch': 'kalt',
    'mittelmeer': 'trocken', 'andalus': 'trocken', 'italien': 'trocken', 'sued': 'trocken', 'italienisch': 'trocken',
    'pisanisch': 'trocken', 'iberisch': 'trocken', 'sizilianisch': 'trocken', 'tolosanisch': 'trocken', 'moschee': 'trocken',
    # Gegenden des Haus-Baukastens
    'wales': 'nass', 'schottland': 'nass', 'irland': 'nass', 'rheinland': 'nass', 'aquitanien': 'nass', 'osten': 'nass',
    'ungarn': 'nass', 'alpen': 'kalt', 'okzitanien': 'trocken', 'sizilien': 'trocken', 'kastilien': 'trocken',
    'aragon': 'trocken', 'portugal': 'trocken', 'korsika': 'trocken',
}
def klima(name): return KLIMA.get(name, 'nass')

# Stärken je Klima: Schmutz vom Boden (Farbe, Stärke, Höhe), Regenspuren, Moos oben (Farbe, Stärke), Flechtenpunkte
# (Farbe, Stärke), Efeu-Flecken je 10 m Wand, Unkraut am Fuß (Anteil); seit 0.8.35 dazu Schmutz in Fugen, Ecken und
# unter der Traufe (russ, nach der Verdeckung), vergrautes oder im Süden ausgeblichenes Holz (grau) und helle
# Kalkläufe auf Stein (kalk). Die Regenspuren sind kräftiger als in 0.8.34.
STIL = {
    'nass':    dict(dreck=(0.26, 0.24, 0.17), dreck_a=0.7, dreck_h=1.6, regen=0.68, moos=(0.30, 0.36, 0.16), moos_a=0.75,
                    flechte=(0.60, 0.63, 0.52), flechte_a=0.45, efeu=1.0, unkraut=0.6,
                    russ=(0.19, 0.17, 0.13), russ_a=0.6, grau=(0.50, 0.49, 0.46), grau_a=0.5, kalk=(0.80, 0.79, 0.74), kalk_a=0.22,
                    platz_a=0.9, wasser_a=0.55),
    'kalt':    dict(dreck=(0.27, 0.25, 0.20), dreck_a=0.6, dreck_h=1.3, regen=0.56, moos=(0.34, 0.38, 0.19), moos_a=0.6,
                    flechte=(0.80, 0.64, 0.24), flechte_a=0.6, efeu=0.35, unkraut=0.45,
                    russ=(0.20, 0.18, 0.15), russ_a=0.55, grau=(0.56, 0.55, 0.53), grau_a=0.6, kalk=(0.82, 0.81, 0.77), kalk_a=0.15,
                    platz_a=0.75, wasser_a=0.45),
    'trocken': dict(dreck=(0.64, 0.55, 0.40), dreck_a=0.55, dreck_h=1.1, regen=0.42, moos=(0.44, 0.44, 0.28), moos_a=0.25,
                    flechte=(0.66, 0.64, 0.54), flechte_a=0.22, efeu=0.3, unkraut=0.35,
                    russ=(0.33, 0.27, 0.20), russ_a=0.45, grau=(0.72, 0.66, 0.56), grau_a=0.45, kalk=(0.90, 0.88, 0.82), kalk_a=0.12,
                    platz_a=0.85, wasser_a=0.3),
}
# Holz (vergraut) und Stein (Kalkläufe) am Namen des Materials erkennen
HOLZ = ('holz', 'balken', 'brett', 'bohle', 'schindel', 'planke', 'tuer', 'tor', 'laden', 'palisade', 'pfahl', 'pfosten',
        'sparren', 'fass', 'karren', 'steg', 'block', 'stab', 'leiter', 'zaun', 'gitter_holz', 'fachwerk')
STEIN = ('stein', 'quader', 'kalk', 'putz', 'mauer', 'bruch', 'granit', 'tuff', 'backstein', 'ziegel', 'marmor', 'lehm',
         'sockel', 'fels', 'kiesel', 'mörtel', 'moertel')

# Materialien, die so bleiben, wie sie sind: Fahnen (Magenta wird im Spiel umgefärbt), Öffnungen, Pflanzen, Tiere,
# Stoffe, Wasser, Schnee und Bodenflecken
AUSLASSEN = ('fahne', 'dunkel', 'glas', 'leinen', 'efeu', 'gras', 'ampfer', 'bluete', 'vogel', 'kot', 'bl_', 'kraut',
             'zwiebel', 'traube', 'schnee', 'wasser', 'fleck', 'russfleck', 'staub', 'asche', 'loch', 'tuch', 'wolle',
             'netz', 'apfel', 'brot', 'korn', 'stoppel', 'bohnen', 'heu', 'stockfisch', 'glut', 'algen')


def _magenta(c): return c[0] > 0.35 and c[2] > 0.35 and c[1] < 0.12


def _mix(nt, fac, a, b, blend='MIX'):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend; m.clamp_result = True
    if isinstance(fac, float): m.inputs['Factor'].default_value = fac
    else: nt.links.new(fac, m.inputs['Factor'])
    for sock, v in ((m.inputs[6], a), (m.inputs[7], b)):
        if isinstance(v, tuple): sock.default_value = (*v, 1) if len(v) == 3 else v
        else: nt.links.new(v, sock)
    return m.outputs[2]


def _math(nt, op, a, b=None, c=None, clamp=False):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _range(nt, v, f0, f1, t0=0.0, t1=1.0):
    r = nt.nodes.new('ShaderNodeMapRange'); r.clamp = True
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = f0, f1
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = t0, t1
    nt.links.new(v, r.inputs['Value']); return r.outputs[0]


def _noise(nt, vec, scale, detail=3.0, rough=0.55, w=None):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rough
    if w is not None:
        n.noise_dimensions = '4D'; n.inputs['W'].default_value = w
    nt.links.new(vec, n.inputs['Vector']); return n.outputs['Fac']


def patina(obs, name, boden=0.0, staerke=1.0, seed=0, moos_f=1.0):
    """Gebrauchsspuren in alle Materialien der Objekte (vor B.schnee aufrufen). boden: Höhe, von der Feuchte und
    Schmutz aufsteigen (beim Kai die Wasserlinie). staerke skaliert alles, moos_f zusätzlich das Moos auf allem, was nach
    oben zeigt (auf großen Dächern wie denen der Kirchen sonst fleckig wie ein Tarnmuster)."""
    st = STIL[klima(name)]; w = (seed % 97) * 0.37
    for o in obs:
        for slot in o.material_slots:
            m = slot.material
            if not m or not m.use_nodes or m.get('patina'): continue
            nm = m.name.split('.')[0]
            if nm.startswith(AUSLASSEN): continue
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            if not b.inputs['Base Color'].links and _magenta(b.inputs['Base Color'].default_value): continue
            m['patina'] = 1
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else tuple(b.inputs['Base Color'].default_value)
            geo = nt.nodes.new('ShaderNodeNewGeometry')
            pos = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], pos.inputs[0])
            nor = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], nor.inputs[0])
            P = geo.outputs['Position']
            # 1) Feuchte und Schmutz vom Boden her, der Rand wolkig
            wolke = _noise(nt, P, 1.1, 3, w=w)
            h = _math(nt, 'SUBTRACT', pos.outputs['Z'], boden)
            h = _math(nt, 'MULTIPLY_ADD', wolke, -st['dreck_h'] * 0.7, h)       # h - wolke · 0,7 · H
            h = _math(nt, 'ADD', h, st['dreck_h'] * 0.35)
            f_dreck = _range(nt, h, 0.0, st['dreck_h'], st['dreck_a'] * staerke, 0.0)
            col = _mix(nt, f_dreck, src, H.L(st['dreck']))
            # 2) Regenspuren: senkrecht gestreckte Flecken, nur an Wänden
            mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5.0, 5.0, 0.35); nt.links.new(P, mp.inputs['Vector'])
            streif = _range(nt, _noise(nt, mp.outputs[0], 1.6, 2, 0.5, w=w + 3), 0.52, 0.72)
            wand = _range(nt, _math(nt, 'ABSOLUTE', nor.outputs['Z']), 0.25, 0.5, 1.0, 0.0)
            f_regen = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', streif, wand), st['regen'] * staerke)
            col = _mix(nt, f_regen, col, (0.54, 0.52, 0.48), 'MULTIPLY')
            # 3) große Flecken: hier dunkler, da ausgeblichen
            gross = _noise(nt, P, 0.28, 2, w=w + 7)
            hell = _range(nt, gross, 0.3, 0.7)
            ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(hell, ramp.inputs[0])
            ramp.color_ramp.elements[0].color = (0.72, 0.71, 0.68, 1); ramp.color_ramp.elements[1].color = (1.10, 1.08, 1.04, 1)
            col = _mix(nt, 0.85 * staerke, col, ramp.outputs[0], 'MULTIPLY')
            # 4) Moos und Flechten auf allem, was nach oben zeigt, in Flecken
            oben = _range(nt, nor.outputs['Z'], 0.35, 0.75)
            moos = _range(nt, _noise(nt, P, 1.9, 4, 0.6, w=w + 11), 0.48, 0.62)
            f_moos = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', oben, moos), st['moos_a'] * staerke * moos_f)
            col = _mix(nt, f_moos, col, H.L(st['moos']))
            # 5) Flechtenpunkte überall (klein)
            punkte = _range(nt, _noise(nt, P, 7.5, 2, 0.5, w=w + 17), 0.66, 0.74)
            col = _mix(nt, _math(nt, 'MULTIPLY', punkte, st['flechte_a'] * staerke), col, H.L(st['flechte']))
            holz = any(k in nm for k in HOLZ)
            # 6) Holz: vom Wetter vergraut (im Süden ausgeblichen), in Flecken und längs der Maserung ungleich
            if holz:
                hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0.35
                hs.inputs['Value'].default_value = 1.12; nt.links.new(col, hs.inputs['Color'])
                alt = _mix(nt, 0.55, hs.outputs['Color'], H.L(st['grau']))
                mpg = nt.nodes.new('ShaderNodeMapping'); mpg.inputs['Scale'].default_value = (1.2, 1.2, 0.4); nt.links.new(P, mpg.inputs['Vector'])
                f_grau = _range(nt, _noise(nt, mpg.outputs[0], 1.4, 3, 0.55, w=w + 31), 0.3, 0.7, st['grau_a'] * staerke * 0.55, st['grau_a'] * staerke)
                col = _mix(nt, f_grau, col, alt)
            # 7) Kalk- und Wasserläufe: helle, schmale Bahnen an Steinwänden (unter Simsen, Fugen, Fenstern)
            elif any(k in nm for k in STEIN):
                mpk = nt.nodes.new('ShaderNodeMapping'); mpk.inputs['Scale'].default_value = (7.0, 7.0, 0.22); nt.links.new(P, mpk.inputs['Vector'])
                streif2 = _range(nt, _noise(nt, mpk.outputs[0], 1.3, 2, 0.5, w=w + 29), 0.6, 0.76)
                f_kalk = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', streif2, wand), st['kalk_a'] * staerke)
                col = _mix(nt, f_kalk, col, H.L(st['kalk']))
            # 8) Schmutz, wo wenig Licht und Regen hinkommt: Fugen, Ecken, unter der Traufe und den Simsen, am Fuß
            ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = 0.9
            f_ao = _range(nt, ao.outputs['AO'], 0.4, 0.92, st['russ_a'] * staerke, 0.0)
            f_ao = _math(nt, 'MULTIPLY', f_ao, _range(nt, _noise(nt, P, 2.2, 3, w=w + 23), 0.3, 0.7, 0.55, 1.0))
            col = _mix(nt, f_ao, col, H.L(st['russ']))
            # 9) Putz, Lehm und Kalktünche: abgeplatzte Stellen (darunter Flechtwerk und Lehm oder Bruchstein), unten
            #    am Haus mehr, dazu große gelblich-braune Wasserränder. Die Flecken sind groß genug, dass sie im Spiel
            #    (Bild auf ein Drittel verkleinert) noch als Flecken zu sehen sind.
            if nm in ('putz', 'lehm', 'kalk'):
                unten = _range(nt, _math(nt, 'SUBTRACT', pos.outputs['Z'], boden), 0.3, 2.2, 1.0, 0.3)
                platz = _range(nt, _noise(nt, P, 1.5, 5, 0.7, w=w + 41), 0.575, 0.605)
                f_platz = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', platz, unten), _math(nt, 'MULTIPLY', wand, st['platz_a'] * staerke))
                unter = (0.47, 0.45, 0.41) if nm == 'kalk' else (0.36, 0.27, 0.17)
                col = _mix(nt, f_platz, col, H.L(unter))
                wf = _range(nt, _noise(nt, P, 0.6, 3, 0.6, w=w + 43), 0.5, 0.6)
                f_wf = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', wf, wand), st['wasser_a'] * staerke)
                col = _mix(nt, f_wf, col, (0.66, 0.58, 0.42), 'MULTIPLY')
            nt.links.new(col, b.inputs['Base Color'])


# ---------------------------------------------------------------- Strahlen
def _dg():
    bpy.context.view_layer.update(); return bpy.context.evaluated_depsgraph_get()


def _strahl(dg, o, d, dist=60.0):
    hit, loc, nor, idx, ob, mw = bpy.context.scene.ray_cast(dg, Vector(o), Vector(d).normalized(), distance=dist)
    if not hit: return None
    name = ''
    try:
        ev = ob.evaluated_get(dg); me = ev.data
        mi = me.polygons[idx].material_index
        if mi < len(me.materials) and me.materials[mi]: name = me.materials[mi].name.split('.')[0]
    except Exception: pass
    return loc, nor, name


def _grenzen(obs):
    pts = [o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]
    if not pts: return None
    return (min(p.x for p in pts), max(p.x for p in pts), min(p.y for p in pts), max(p.y for p in pts),
            min(p.z for p in pts), max(p.z for p in pts))


# ---------------------------------------------------------------- Pflanzen- und Vogelmaterialien
def _einfach(name, farbe, rau=0.7, var=0.0, skala=6.0):
    m = H.MATS.get(name)
    if m is not None:
        # Läuft der Baukasten als Hauptprogramm, ist H ein zweites Modul, dessen Zwischenspeicher
        # beim Szenenwechsel nicht geleert wird: entfernte Materialien hier verwerfen.
        try:
            m.name
            return m
        except ReferenceError:
            del H.MATS[name]
    m, nt, bsdf, uv = H.node_mat(name)
    bsdf.inputs['Roughness'].default_value = rau
    if var:
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        n = _noise(nt, geo.outputs['Position'], skala, 2)
        hell = tuple(min(1.0, c * (1 + var)) for c in farbe); dunkel = tuple(c * (1 - var) for c in farbe)
        nt.links.new(_mix(nt, n, H.L(dunkel), H.L(hell)), bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*H.L(farbe), 1)
    H.MATS[name] = m
    return m


def _mats():
    _einfach('efeu1', (0.13, 0.22, 0.09), 0.55, 0.25, 9); _einfach('efeu2', (0.18, 0.29, 0.11), 0.55, 0.25, 9)
    _einfach('efeu3', (0.10, 0.17, 0.08), 0.6, 0.2, 9); _einfach('efeu_holz', (0.25, 0.19, 0.13))
    _einfach('gras1', (0.34, 0.42, 0.17), 0.8, 0.25, 12); _einfach('gras2', (0.46, 0.48, 0.22), 0.8, 0.25, 12)
    _einfach('gras_welk', (0.52, 0.45, 0.30), 0.85, 0.2, 12); _einfach('ampfer', (0.20, 0.30, 0.12), 0.6, 0.2, 8)
    _einfach('bluete_gelb', (0.92, 0.78, 0.20), 0.6); _einfach('bluete_weiss', (0.90, 0.89, 0.84), 0.6)
    _einfach('bluete_rot', (0.78, 0.18, 0.14), 0.6)
    _einfach('vogel_taube', (0.55, 0.57, 0.63), 0.75, 0.08, 20); _einfach('vogel_taube_kopf', (0.40, 0.43, 0.48), 0.7)
    _einfach('vogel_taube_fluegel', (0.47, 0.49, 0.55), 0.75); _einfach('vogel_weiss', (0.88, 0.87, 0.84), 0.7)
    _einfach('vogel_braun', (0.52, 0.40, 0.31), 0.75); _einfach('vogel_moewe_fluegel', (0.60, 0.63, 0.68), 0.6)
    _einfach('vogel_schwarz', (0.10, 0.10, 0.11), 0.6); _einfach('vogel_dohle_kopf', (0.36, 0.37, 0.39), 0.7)
    _einfach('vogel_schnabel', (0.86, 0.70, 0.22), 0.5); _einfach('vogel_dunkel', (0.14, 0.13, 0.13), 0.5)
    _einfach('kot', (0.86, 0.86, 0.82), 0.8)


class _Netz:
    """Ein Mesh für viele kleine Teile (Blätter, Halme, Vögel)."""
    def __init__(self, name): self.bm = bmesh.new(); self.mats = []; self.name = name
    def _mi(self, m):
        if m not in self.mats: self.mats.append(m)
        return self.mats.index(m)
    def poly(self, pts, m):
        f = self.bm.faces.new([self.bm.verts.new(p) for p in pts]); f.material_index = self._mi(m); f.smooth = True; return f
    def kugel(self, mitte, r, M3, m, seg=(8, 6)):
        """Ellipsoid: Einheitskugel, mit M3 (3×3: Richtung und Halbachsen) gedreht und gestreckt, nach mitte."""
        M = Matrix.Translation(Vector(mitte)) @ M3.to_4x4()
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg[0], v_segments=seg[1], radius=r, matrix=M)
        mi = self._mi(m)
        for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = mi; f.smooth = True
    def fertig(self):
        if not self.bm.faces: self.bm.free(); return None
        me = bpy.data.meshes.new(self.name); self.bm.normal_update(); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(H.MATS[m])
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob)
        return ob


def _basis(n):
    """Zwei Richtungen in der Wand (waagerecht, aufwärts) zur Normalen n."""
    n = Vector(n).normalized(); auf = Vector((0, 0, 1))
    t = auf.cross(n)
    if t.length < 1e-3: t = Vector((1, 0, 0))
    t.normalize(); u = n.cross(t).normalized()
    return t, u, n


# ---------------------------------------------------------------- Efeu
SEITEN = {'v': (Vector((0, 1, 0)), Vector((0, -1, 0))), 'r': (Vector((-1, 0, 0)), Vector((1, 0, 0)))}
HALT = ('dunkel', 'glas', 'tuer', 'fahne', 'eisen')


def efeu(obs, name, seed, dichte=1.0, hmax=None, seiten=('v', 'r'), winter=False, bereich=None):
    """Efeuflecken an den sichtbaren Wänden. bereich: (x0, x1, y0, y1) statt der Grenzen aller Objekte."""
    st = STIL[klima(name)]; _mats(); rng = random.Random(seed * 7 + 1)
    g = _grenzen(obs)
    if not g: return
    x0, x1, y0, y1, z0, z1 = bereich + (g[4], g[5]) if bereich else g
    hmax = hmax or (z1 - 0.3)
    dg = _dg(); N = _Netz('efeu')
    for seite in seiten:
        d, n_soll = SEITEN[seite]
        laenge = (x1 - x0) if seite == 'v' else (y1 - y0)
        n_fl = st['efeu'] * dichte * laenge / 10.0
        n_fl = int(n_fl) + (1 if rng.random() < n_fl - int(n_fl) else 0)
        for _ in range(n_fl):
            u = rng.uniform(0.12, 0.88)
            hoch = min(hmax, rng.uniform(2.0, 7.5))
            for _r in range(rng.randint(4, 7)):
                uu = u + rng.gauss(0, 0.3) / max(1.0, laenge)
                z = 0.08; drift = rng.gauss(0, 0.6); top = hoch * rng.uniform(0.45, 1.0)
                schritt = 0
                while z < top:
                    if seite == 'v': o = (x0 + uu * (x1 - x0), y0 - 4.0, z)
                    else: o = (x1 + 4.0, y0 + uu * (y1 - y0), z)
                    hit = _strahl(dg, o, d, 30)
                    if not hit: break
                    loc, nor, mn = hit
                    # nur an Wänden: auf steilen Dächern (Stroh, Steinplatten) hält kein Efeu
                    if nor.dot(n_soll) < 0.6 or abs(nor.z) > 0.4 or mn.startswith(HALT) or mn.startswith(('efeu', 'gras')): break
                    _blaetter(N, loc, nor, rng, 3 if schritt < 2 else rng.randint(3, 6))
                    if rng.random() < 0.12:
                        # Seitentrieb
                        sv = rng.choice((-1, 1)); uu2, z2 = uu, z
                        for _s in range(rng.randint(3, 7)):
                            uu2 += sv * 0.16 / max(1.0, laenge); z2 += rng.uniform(-0.04, 0.1)
                            o2 = (x0 + uu2 * (x1 - x0), y0 - 4.0, z2) if seite == 'v' else (x1 + 4.0, y0 + uu2 * (y1 - y0), z2)
                            h2 = _strahl(dg, o2, d, 30)
                            if not h2 or h2[1].dot(n_soll) < 0.6 or abs(h2[1].z) > 0.4 or h2[2].startswith(HALT): break
                            _blaetter(N, h2[0], h2[1], rng, rng.randint(2, 4))
                    z += rng.uniform(0.11, 0.19); uu += (drift * 0.05 + rng.gauss(0, 0.04)) / max(1.0, laenge); schritt += 1
    N.fertig()


def _blaetter(N, loc, nor, rng, k):
    t, u, n = _basis(nor)
    for _ in range(k):
        s = rng.uniform(0.13, 0.22)
        c = loc + n * rng.uniform(0.03, 0.11) + t * rng.gauss(0, 0.1) + u * rng.gauss(0, 0.07)
        a = rng.uniform(0, math.tau); kipp = rng.uniform(-0.6, 0.6)
        ta = t * math.cos(a) + u * math.sin(a); ua = -t * math.sin(a) + u * math.cos(a)
        na = (n + ua * kipp).normalized(); ua = na.cross(ta).normalized()
        pts = [c - ua * 0.5 * s, c - ta * 0.45 * s + ua * 0.05 * s, c + ua * 0.55 * s, c + ta * 0.45 * s + ua * 0.05 * s]
        N.poly([tuple(p) for p in pts], rng.choice(('efeu1', 'efeu1', 'efeu2', 'efeu3')))


# ---------------------------------------------------------------- Unkraut
def _buesche(N, p, n_aus, rng, winter, hoch=(0.12, 0.42), dicht=7):
    """Grasbüschel bei p; n_aus: waagerechte Richtung von der Wand weg (oder None)."""
    m = 'gras_welk' if winter else rng.choice(('gras1', 'gras1', 'gras2'))
    for _ in range(rng.randint(dicht - 2, dicht + 2)):
        a = rng.uniform(0, math.tau); r = rng.uniform(0, 0.08)
        bx, by = p.x + math.cos(a) * r, p.y + math.sin(a) * r
        h = rng.uniform(*hoch); lx, ly = rng.gauss(0, 0.08), rng.gauss(0, 0.08)
        if n_aus is not None: lx += n_aus.x * 0.06; ly += n_aus.y * 0.06
        b = rng.uniform(0.012, 0.025); q = rng.uniform(0, math.tau)
        dx, dy = math.cos(q) * b, math.sin(q) * b
        N.poly([(bx - dx, by - dy, p.z), (bx + dx, by + dy, p.z), (bx + lx, by + ly, p.z + h)], m)


def unkraut(obs, name, seed, winter=False, fuss=True, oben=True, dichte=1.0, seiten=('v', 'r'), bereich=None, z_fuss=0.0):
    st = STIL[klima(name)]; _mats(); rng = random.Random(seed * 13 + 5)
    g = _grenzen(obs)
    if not g: return
    x0, x1, y0, y1, z0, z1 = bereich + (g[4], g[5]) if bereich else g
    dg = _dg(); N = _Netz('unkraut')
    if fuss:
        for seite in seiten:
            d, n_soll = SEITEN[seite]
            laenge = (x1 - x0) if seite == 'v' else (y1 - y0)
            for i in range(int(laenge / 0.22)):
                if rng.random() > st['unkraut'] * dichte: continue
                uu = (i + rng.random()) * 0.22 / laenge
                o = (x0 + uu * (x1 - x0), y0 - 4.0, z_fuss + 0.06) if seite == 'v' else (x1 + 4.0, y0 + uu * (y1 - y0), z_fuss + 0.06)
                hit = _strahl(dg, o, d, 30)
                if not hit or hit[1].dot(n_soll) < 0.5 or hit[2].startswith(('dunkel', 'tuer')): continue
                p = hit[0] + n_soll * rng.uniform(0.04, 0.3); p.z = z_fuss
                _buesche(N, p, n_soll, rng, winter, (0.1, 0.38) if winter else (0.12, 0.45))
                if not winter and rng.random() < 0.22:
                    # Ampfer: ein paar breite Blätter
                    for _ in range(rng.randint(3, 5)):
                        a = rng.uniform(0, math.tau); l = rng.uniform(0.18, 0.3)
                        e = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-e.y, e.x, 0)) * 0.06
                        N.poly([tuple(p + s), tuple(p - s), tuple(p + e * l + Vector((0, 0, l * 0.5)))], 'ampfer')
                if not winter and rng.random() < 0.18:
                    farbe = rng.choice(('bluete_gelb', 'bluete_weiss', 'bluete_weiss', 'bluete_rot'))
                    for _ in range(rng.randint(1, 3)):
                        q = p + Vector((rng.gauss(0, 0.07), rng.gauss(0, 0.07), rng.uniform(0.18, 0.4)))
                        N.kugel(tuple(q), 0.028, Matrix.Identity(3), farbe, (6, 4))
    if oben:
        # Grasbüschel auf Simsen, Zinnen und Mauerkronen (Stein, der nach oben zeigt)
        schritt = 0.45
        nx, ny = int((x1 - x0) / schritt) + 1, int((y1 - y0) / schritt) + 1
        p_oben = 0.05 * dichte * (1.6 if klima(name) == 'nass' else 0.8)
        for i in range(nx):
            for j in range(ny):
                if rng.random() > p_oben: continue
                hit = _strahl(dg, (x0 + i * schritt + rng.random() * schritt, y0 + j * schritt + rng.random() * schritt, z1 + 5), (0, 0, -1), z1 + 10)
                if not hit or hit[1].z < 0.85 or hit[0].z < 1.4: continue
                if hit[2].startswith(('holz', 'balken', 'brett', 'stroh', 'reet', 'schindel', 'tuer', 'dunkel', 'fahne', 'efeu', 'gras')): continue
                _buesche(N, hit[0], None, rng, winter, (0.08, 0.24), 6)
    N.fertig()


# ---------------------------------------------------------------- Vögel
def _vogel(N, p, gier, art, rng):
    """Vogel bei p (Füße), Blick in Richtung gier (rad). Etwas größer als echt, damit er im Spiel lesbar bleibt."""
    R = Matrix.Rotation(gier, 3, 'Z')
    def S(sx, sy, sz): return R @ Matrix.Diagonal(Vector((sx, sy, sz)))
    def P(x, y, z): return tuple(Vector(p) + R @ Vector((x, y, z)))
    if art == 'moewe':
        k = 1.45; leib, fl, kopf, sch = 'vogel_weiss', 'vogel_moewe_fluegel', 'vogel_weiss', 'vogel_schnabel'
    elif art == 'dohle':
        k = 1.25; leib, fl, kopf, sch = 'vogel_schwarz', 'vogel_schwarz', 'vogel_dohle_kopf', 'vogel_dunkel'
    else:
        k = 1.35; leib = rng.choice(('vogel_taube',) * 6 + ('vogel_weiss', 'vogel_braun'))
        fl = 'vogel_taube_fluegel' if leib == 'vogel_taube' else leib; kopf = 'vogel_taube_kopf' if leib == 'vogel_taube' else leib
        sch = 'vogel_dunkel'
    N.kugel(P(0, 0, 0.11 * k), 1.0, S(0.16 * k, 0.085 * k, 0.085 * k), leib)                       # Leib
    N.kugel(P(-0.02 * k, 0, 0.13 * k), 1.0, S(0.13 * k, 0.092 * k, 0.06 * k), fl)                  # Flügel
    N.kugel(P(-0.18 * k, 0, 0.1 * k), 1.0, S(0.1 * k, 0.045 * k, 0.018 * k), fl, (6, 4))          # Schwanz
    N.kugel(P(0.13 * k, 0, 0.21 * k), 0.052 * k, Matrix.Identity(3), kopf, (8, 6))                 # Kopf
    N.kugel(P(0.185 * k, 0, 0.205 * k), 1.0, S(0.03 * k, 0.012 * k, 0.012 * k), sch, (6, 4))      # Schnabel
    if art == 'moewe':
        N.kugel(P(-0.15 * k, 0, 0.14 * k), 1.0, S(0.06 * k, 0.09 * k, 0.03 * k), 'vogel_schwarz', (6, 4))  # Flügelspitzen


def sitzplaetze(obs, z_min=2.2, schritt=0.3):
    """Firste und Simse von oben: flache Stellen (Normale z > 0,85) und die höchsten Stellen der Dächer."""
    g = _grenzen(obs)
    if not g: return []
    x0, x1, y0, y1, z0, z1 = g; dg = _dg()
    nx, ny = int((x1 - x0) / schritt) + 1, int((y1 - y0) / schritt) + 1
    Z = {}
    for i in range(nx):
        for j in range(ny):
            hit = _strahl(dg, (x0 + i * schritt, y0 + j * schritt, z1 + 5), (0, 0, -1), z1 + 10)
            if hit and not hit[2].startswith(('fahne', 'efeu', 'gras', 'dunkel', 'glas')): Z[i, j] = hit
    plaetze = []
    for (i, j), (loc, nor, mn) in Z.items():
        if loc.z < z_min: continue
        if nor.z > 0.85: plaetze.append((loc, 'flach')); continue
        if nor.z < 0.3: continue
        nb = [Z[k][0].z for k in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)) if k in Z]
        if len(nb) >= 2 and loc.z >= max(nb) - 0.04: plaetze.append((loc, 'first'))
    return plaetze


def voegel(obs, name, seed, art='taube', anzahl=None, z_min=2.2, kot=True):
    _mats(); rng = random.Random(seed * 31 + 7)
    pl = sitzplaetze(obs, z_min)
    if not pl: return
    g = _grenzen(obs); flaeche = (g[1] - g[0]) * (g[3] - g[2])
    n = anzahl if anzahl is not None else max(1, min(9, int(flaeche / 18 + rng.random() * 2)))
    N = _Netz('voegel'); gesetzt = []
    for _ in range(n):
        # Tauben sitzen gern beieinander: jeder zweite neben einen, der schon sitzt
        if gesetzt and rng.random() < 0.5:
            ref = rng.choice(gesetzt)
            nah = [q for q in pl if 0.25 < (q[0] - ref).length < 0.75]
            if not nah: continue
            loc, typ = rng.choice(nah)
        else:
            loc, typ = rng.choice(pl)
        if any((loc - q).length < 0.25 for q in gesetzt): continue
        gesetzt.append(loc)
        _vogel(N, loc, rng.uniform(0, math.tau), art, rng)
        if kot and typ == 'flach' and art != 'moewe':
            for _k in range(rng.randint(1, 3)):
                q = loc + Vector((rng.gauss(0, 0.12), rng.gauss(0, 0.12), 0.005))
                N.kugel(tuple(q), 1.0, Matrix.Diagonal(Vector((0.03, 0.025, 0.006))), 'kot', (6, 3))
    N.fertig()


def beleben(obs, name, seed, winter=False, vogel='taube', efeu_dichte=1.0, unkraut_dichte=1.0, voegel_anzahl=None,
            boden=0.0, staerke=1.0, z_min=2.2, moos=1.0):
    """Alles zusammen in der richtigen Reihenfolge: erst Pflanzen und Vögel (sie suchen die Bauten per Strahl), dann
    die Patina in die Materialien der Bauten (nicht in die der Pflanzen). Vor B.schnee aufrufen."""
    bau = [o for o in obs if o.type == 'MESH']
    if efeu_dichte: efeu(bau, name, seed, efeu_dichte, winter=winter)
    if unkraut_dichte: unkraut(bau, name, seed, winter, dichte=unkraut_dichte)
    if vogel and voegel_anzahl != 0: voegel(bau, name, seed, vogel, voegel_anzahl, z_min)
    patina(bau, name, boden, staerke, seed, moos)
