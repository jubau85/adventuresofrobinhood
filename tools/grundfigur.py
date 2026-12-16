# Grundfigur: ein Körper für alle Menschen im Spiel (Mann, Frau, Kind in Körperformen), gebaut aus den MakeHuman-
# Grunddaten (quellen/makehuman, CC0: Grundnetz, Formziele, Gelenke, Gewichte; eigener Code, keine MakeHuman-
# Programmteile). Das Skelett hat die 24 Knochen und Namen der Meshy-Figuren (Hips, Spine02 … RightToeBase), darum
# passen alle Meshy-Bewegungen (quellen/meshy) und das Spiel (src/nah3d.js sucht RightHand, LeftHand, Hips, Head).
#
# Aufruf (Blender-Python):
#   /opt/blender-venv/bin/python -I tools/grundfigur.py -- gruppe <mann|frau|kind> <ziel.glb>
#   /opt/blender-venv/bin/python -I tools/grundfigur.py -- bewegungen <gruppe> <ziel.glb> <ziel.json>
#   /opt/blender-venv/bin/python -I tools/grundfigur.py -- probe <glb> <bew.glb> <ziel.png> <formen> <zeilen>
# Gruppen: mann, frau, kind (GRUPPEN); Muskeln, Gewicht, Alter als Formschlüssel.
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector, Matrix

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MH = os.path.join(WURZEL, 'quellen', 'makehuman')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- Körperformen
# geschlecht 1 = Mann, 0 = Frau; alter in Jahren; muskel und gewicht 0..1 (0.5 = mittel); groesse in Metern;
# herkunft: Anteile der MakeHuman-Grundformen (caucasian, african, asian)
VARIANTEN = {
    'mann':          dict(geschlecht=1.0, alter=30, muskel=0.55, gewicht=0.5,  groesse=1.75),
    'mann_kraeftig': dict(geschlecht=1.0, alter=32, muskel=0.85, gewicht=0.62, groesse=1.79),
    'mann_schwer':   dict(geschlecht=1.0, alter=45, muskel=0.5,  gewicht=0.88, groesse=1.73),
    'mann_hager':    dict(geschlecht=1.0, alter=62, muskel=0.3,  gewicht=0.18, groesse=1.71),
    'frau':          dict(geschlecht=0.0, alter=27, muskel=0.45, gewicht=0.5,  groesse=1.63),
    'frau_voll':     dict(geschlecht=0.0, alter=40, muskel=0.45, gewicht=0.8,  groesse=1.61),
    'kind':          dict(geschlecht=0.5, alter=10, muskel=0.5,  gewicht=0.5,  groesse=1.32),
}
# Skelett-Gruppe je Variante: Varianten einer Gruppe teilen sich die Bewegungsdatei
GRUPPE = {'mann': 'mann', 'mann_kraeftig': 'mann', 'mann_schwer': 'mann', 'mann_hager': 'mann',
          'frau': 'frau', 'frau_voll': 'frau', 'kind': 'kind'}

_NETZ = None
def grundnetz():
    """(Ecken N×3 in Dezimetern, Y oben, Blick +Z; UV-Punkte; Flächen [(Gruppe, Ecken, UV-Ecken)])"""
    global _NETZ
    if _NETZ is None:
        vs, vts, faces, grp = [], [], [], None
        for line in open(os.path.join(MH, 'base.obj'), encoding='utf8'):
            if line.startswith('v '): vs.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '): vts.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '): grp = line.split()[1]
            elif line.startswith('f '):
                vi, ti = [], []
                for t in line.split()[1:]:
                    p = t.split('/')
                    vi.append(int(p[0]) - 1); ti.append(int(p[1]) - 1 if len(p) > 1 and p[1] else -1)
                faces.append((grp, vi, ti))
        _NETZ = (np.array(vs, dtype=np.float64), np.array(vts, dtype=np.float64), faces)
    return _NETZ

_ZIELE = {}
def ziel(name):
    if name not in _ZIELE:
        path = os.path.join(MH, 'ziele', name + '.target')
        if not os.path.exists(path): _ZIELE[name] = None; return None
        idx, off = [], []
        for line in open(path, encoding='utf8'):
            if not line.strip() or line.startswith('#'): continue
            p = line.split(); idx.append(int(p[0])); off.append([float(p[1]), float(p[2]), float(p[3])])
        _ZIELE[name] = (np.array(idx, dtype=np.int64), np.array(off, dtype=np.float64))
    return _ZIELE[name]

def anteile(p):
    """Gewichte der Formziele nach Geschlecht, Alter, Herkunft, Muskeln und Gewicht."""
    g = p.get('geschlecht', 1.0)
    jahre = p.get('alter', 30)
    if jahre <= 11: aw = {'child': 1.0}
    elif jahre < 25: t = (jahre - 11) / 14; aw = {'child': 1 - t, 'young': t}
    else: t = min(1.0, (jahre - 25) / 65); aw = {'young': 1 - t, 'old': t}
    gw = {'male': g, 'female': 1 - g}
    rw = p.get('herkunft', {'caucasian': 1.0})
    m, f = p.get('muskel', 0.5), p.get('gewicht', 0.5)
    mw = {'minmuscle': max(0.0, (0.5 - m) * 2), 'maxmuscle': max(0.0, (m - 0.5) * 2)}; mw['averagemuscle'] = 1 - sum(mw.values())
    fw = {'minweight': max(0.0, (0.5 - f) * 2), 'maxweight': max(0.0, (f - 0.5) * 2)}; fw['averageweight'] = 1 - sum(fw.values())
    out = {}
    def add(n, w):
        if w > 1e-4: out[n] = out.get(n, 0) + w
    for r, a in rw.items():
        for gg, b in gw.items():
            for ag, c in aw.items():
                # Kinderformen gibt es nur für caucasian; die übrigen Herkünfte bekommen dort die caucasian-Form
                add(f'{r if ag != "child" else "caucasian"}-{gg}-{ag}', a * b * c)
    for gg, b in gw.items():
        for ag, c in aw.items():
            # Muskeln/Gewicht: für Kinder die Jugendform, schwächer
            agu, k = ('young', 0.5) if ag == 'child' else (ag, 1.0)
            for mk, x in mw.items():
                for fk, y in fw.items():
                    if mk == 'averagemuscle' and fk == 'averageweight': continue
                    add(f'universal-{gg}-{agu}-{mk}-{fk}', b * c * x * y * k)
    return out

def form(p):
    v = grundnetz()[0].copy()
    for n, w in anteile(p).items():
        z = ziel(n)
        if z is None: print('Formziel fehlt', n, flush=True); continue
        v[z[0]] += z[1] * w
    return v

def nach_blender(v):
    """Dezimeter, Y oben, Blick +Z  ->  Meter, Z oben, Blick -Y (wie die Meshy-Figuren)."""
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], axis=1) * 0.1

# ---------------------------------------------------------------- Gelenke und Skelett
_SKEL = None
def mh_skelett():
    global _SKEL
    if _SKEL is None: _SKEL = json.load(open(os.path.join(MH, 'default.mhskel'), encoding='utf8'))
    return _SKEL

def gelenke(vb):
    """Gelenklagen (Blender-Raum) je MakeHuman-Knochen: {'spine05': (Kopf, Schwanz)}"""
    s = mh_skelett(); J = s['joints']
    def P(j): return Vector(vb[J[j]].mean(axis=0))
    return {b: (P(d['head']), P(d['tail'])) for b, d in s['bones'].items()}

VOR = Vector((0, -1, 0)); OBEN = Vector((0, 0, 1))
def meshy_knochen(G):
    """[(Name, Eltern, Kopf, Schwanz)] im Aufbau der Meshy-Skelette, an den MakeHuman-Gelenken."""
    h = lambda b: G[b][0].copy(); t = lambda b: G[b][1].copy()
    K = [('Hips', None, h('spine05'), h('spine03')),
         ('Spine02', 'Hips', h('spine03'), h('spine02')),
         ('Spine01', 'Spine02', h('spine02'), h('spine01')),
         ('Spine', 'Spine01', h('spine01'), h('neck01')),
         ('neck', 'Spine', h('neck01'), h('head')),
         ('Head', 'neck', h('head'), t('head')),
         ('head_end', 'Head', t('head'), t('head') + OBEN * 0.05),
         ('headfront', 'Head', h('head') + VOR * 0.07, h('head') + VOR * 0.14)]
    for S, s in (('Left', 'L'), ('Right', 'R')):
        K += [(f'{S}Shoulder', 'Spine', h(f'clavicle.{s}'), h(f'upperarm01.{s}')),
              (f'{S}Arm', f'{S}Shoulder', h(f'upperarm01.{s}'), h(f'lowerarm01.{s}')),
              (f'{S}ForeArm', f'{S}Arm', h(f'lowerarm01.{s}'), h(f'wrist.{s}')),
              (f'{S}Hand', f'{S}ForeArm', h(f'wrist.{s}'), h(f'finger3-1.{s}')),
              (f'{S}UpLeg', 'Hips', h(f'upperleg01.{s}'), h(f'lowerleg01.{s}')),
              (f'{S}Leg', f'{S}UpLeg', h(f'lowerleg01.{s}'), h(f'foot.{s}')),
              (f'{S}Foot', f'{S}Leg', h(f'foot.{s}'), h(f'toe3-1.{s}')),
              (f'{S}ToeBase', f'{S}Foot', h(f'toe3-1.{s}'), t(f'toe3-3.{s}'))]
    return K

def meshy_name(b):
    """MakeHuman-Knochen -> [(Meshy-Knochen, Anteil)] für die Hautgewichte."""
    s = 'Left' if b.endswith('.L') else 'Right' if b.endswith('.R') else ''
    n = b[:-2] if s else b
    if n in ('root', 'spine05', 'spine04', 'pelvis'): return [('Hips', 1)]
    if n == 'spine03': return [('Spine02', 1)]
    if n == 'spine02': return [('Spine01', 1)]
    if n in ('spine01', 'breast'): return [('Spine', 1)]
    if n.startswith('neck'): return [('neck', 1)]
    if n == 'clavicle': return [(s + 'Shoulder', 1)]
    if n == 'shoulder01': return [(s + 'Shoulder', 0.5), (s + 'Arm', 0.5)]
    if n.startswith('upperarm'): return [(s + 'Arm', 1)]
    if n.startswith('lowerarm'): return [(s + 'ForeArm', 1)]
    if n in ('wrist',) or n.startswith('metacarpal') or n.startswith('finger'): return [(s + 'Hand', 1)]
    if n.startswith('upperleg'): return [(s + 'UpLeg', 1)]
    if n.startswith('lowerleg'): return [(s + 'Leg', 1)]
    if n == 'foot': return [(s + 'Foot', 1)]
    if n.startswith('toe'): return [(s + 'ToeBase', 1)]
    return [('Head', 1)]  # Kopf, Kiefer, Augen, Zunge und Gesichtsmuskeln

_GEW = None
def hautgewichte():
    """{Ecke: {Meshy-Knochen: Gewicht}} (normiert) aus den MakeHuman-Gewichten."""
    global _GEW
    if _GEW is None:
        W = json.load(open(os.path.join(MH, 'default_weights.mhw'), encoding='utf8'))['weights']
        acc = {}
        for b, lst in W.items():
            for mn, k in meshy_name(b):
                for vi, w in lst:
                    d = acc.setdefault(vi, {}); d[mn] = d.get(mn, 0) + w * k
        for vi, d in acc.items():
            # höchstens 4 Knochen je Ecke (glTF), dann normieren
            top = sorted(d.items(), key=lambda x: -x[1])[:4]; s = sum(w for _, w in top) or 1
            acc[vi] = {n: w / s for n, w in top}
        _GEW = acc
    return _GEW

# ---------------------------------------------------------------- Aufbau in Blender
TEILE = ('body', 'helper-l-eye', 'helper-r-eye')
KNOCHEN = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront'] + \
          [f'{s}{b}' for s in ('Left', 'Right') for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
KI = {n: i for i, n in enumerate(KNOCHEN)}

# Gruppen: je eine Grundform mit Skelett; Muskeln, Gewicht und Alter sind Formschlüssel (glTF-Morphziele), die das Spiel
# je Figur einmal einrechnet. Alle Formen einer Gruppe teilen Skelett und Bewegungen.
FORMEN = {'muskel': dict(muskel=1.0), 'dick': dict(gewicht=1.0), 'duenn': dict(gewicht=0.0), 'alt': dict(alter=72)}
GRUPPEN = {
    'mann': dict(basis=dict(geschlecht=1.0, alter=30, muskel=0.5, gewicht=0.5, groesse=1.75), formen=FORMEN),
    'frau': dict(basis=dict(geschlecht=0.0, alter=27, muskel=0.45, gewicht=0.5, groesse=1.63), formen=FORMEN),
    'kind': dict(basis=dict(geschlecht=0.5, alter=10, muskel=0.5, gewicht=0.5, groesse=1.32),
                 formen={'dick': dict(gewicht=1.0), 'duenn': dict(gewicht=0.0), 'junge': dict(geschlecht=1.0), 'maedchen': dict(geschlecht=0.0)}),
}

_GD = {}
def gruppe_daten(gruppe):
    """Grundform, Formschlüssel und Gelenke einer Gruppe (Blender-Raum, Meter, Boden 0)."""
    if gruppe in _GD: return _GD[gruppe]
    g = GRUPPEN[gruppe]; V, VT, F = grundnetz()
    flaechen = [(grp, vi, ti) for grp, vi, ti in F if grp in TEILE]
    used = sorted({i for _, vi, _ in flaechen for i in vi})
    body_idx = sorted({i for grp, vi, _ in flaechen if grp == 'body' for i in vi})
    vb = nach_blender(form(g['basis']))
    zmin, zmax = vb[body_idx, 2].min(), vb[body_idx, 2].max()
    k = g['basis']['groesse'] / (zmax - zmin)
    P0 = (vb - np.array([0, 0, zmin])) * k
    keys = {}
    for n, d in g['formen'].items():
        vk = nach_blender(form({**g['basis'], **d}))
        keys[n] = (vk - np.array([0, 0, vk[body_idx, 2].min()])) * k
    D = dict(P0=P0, keys=keys, G=gelenke(P0), flaechen=flaechen, used=used, k=k, gruppe=gruppe)
    _GD[gruppe] = D
    return D

def gewichtsmatrix(indices):
    W = hautgewichte(); M = np.zeros((len(indices), len(KNOCHEN)))
    for r, o in enumerate(indices):
        for bn, w in W.get(o, {'Head': 1.0}).items(): M[r, KI[bn]] = w
    return M

# ---------------------------------------------------------------- Teile (Körperstücke, Kleider, Haare …) als Daten
# Ein Teil: name, art, P {Form: N×3} ('basis' und die Formschlüssel), F [Ecken je Fläche], UV [je Fläche je Ecke (u, v)],
# W N×Knochen, C N×4 (R: Schatten, G: Maske zweite Farbe, B: Maske dritte Farbe, A: Stoppeln), extras {…}
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def merkmale(P, G, augen):
    """Gesichtsmerkmale je Ecke: G Brauen (Haarfarbe), B Lippen, A Bartschatten; Augäpfel: G Iris, B Pupille."""
    C = np.zeros((len(P), 4)); C[:, 0] = 1
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    ax, az = abs(x), z
    vorn = y < G['eye.L'][0].y - 0.012
    # Brauen: Linie über dem Auge (oculi-Gelenke), innen dicker
    br = [G['oculi01.L'][1], G['oculi01.L'][0], G['oculi02.L'][0]]
    pts = np.array([[b.x, b.z] for b in br]); d = np.full(len(P), 9.0); dick = np.full(len(P), 0.004)
    for i in range(2):
        a, b = pts[i], pts[i + 1]; ab = b - a
        t = np.clip(((ax - a[0]) * ab[0] + (az - a[1]) * ab[1]) / (ab @ ab), 0, 1)
        q = np.stack([a[0] + t * ab[0], a[1] + t * ab[1]], 1)
        di = np.hypot(ax - q[:, 0], az - q[:, 1]); w = 0.0045 - 0.0015 * (i + t) / 2
        sel = di < d; d[sel] = di[sel]; dick[sel] = w[sel] if np.ndim(w) else w
    C[:, 1] = np.where(vorn & ~augen, 1 - smooth(d / dick, 0.6, 1.2), 0)
    # Lippen: Ellipse um den Mund
    mz = (G['oris05'][0].z + G['oris01'][0].z) / 2 + 0.001; mw = abs(G['oris03.L'][1].x) + 0.004; mh = 0.0095
    e = (ax / mw) ** 2 + ((az - mz) / (mh * (1 - 0.5 * (ax / mw) ** 2))) ** 2
    C[:, 2] = np.where(vorn & (y < G['oris05'][0].y + 0.012), 1 - smooth(e, 0.6, 1.0), 0)
    # Bartschatten: Kinn, Kiefer, Oberlippe, vordere Wangen, nicht Lippen und Nase
    kz = G['jaw'][1].z; nase = G['levator05.L'][1].z
    unter_nase = az < nase - 0.002
    wange = (az > kz - 0.025) & unter_nase & (y < G['head'][0].y - 0.035)
    hals = (az > kz - 0.05) & (az <= kz - 0.025) & (y < G['head'][0].y - 0.06)
    C[:, 3] = np.where((wange | hals) & ~augen, (1 - C[:, 2]) * smooth(ax, 0.075, 0.055), 0)
    # Augäpfel: Iris und Pupille nach dem Winkel zur Blickrichtung
    for s in ('L', 'R'):
        m = G['eye.' + s][0]; f = (G['eye.' + s][1] - m).normalized()
        sel = augen & (np.sign(x) == (1 if s == 'L' else -1))
        r = P[sel] - np.array(m[:]); r /= np.linalg.norm(r, axis=1, keepdims=True) + 1e-9
        cosw = r @ np.array(f[:])
        C[sel, 1] = smooth(cosw, 0.86, 0.9); C[sel, 2] = smooth(cosw, 0.965, 0.975); C[sel, 3] = 0
    return C

STUECK = {'Head': 'kopf', 'neck': 'kopf', 'head_end': 'kopf', 'headfront': 'kopf', 'Spine': 'rumpf', 'Spine01': 'rumpf',
          'Spine02': 'rumpf', 'LeftShoulder': 'rumpf', 'RightShoulder': 'rumpf', 'Hips': 'becken'}
for _s in ('Left', 'Right'):
    STUECK.update({_s + 'Arm': 'oberarme', _s + 'ForeArm': 'unterarme', _s + 'Hand': 'haende', _s + 'UpLeg': 'oberschenkel',
                   _s + 'Leg': 'unterschenkel', _s + 'Foot': 'fuesse', _s + 'ToeBase': 'fuesse'})

def untermenge(T, fsel, name, **extra):
    """Teil aus den Flächen fsel (Liste von Indizes) von T, Ecken neu nummeriert."""
    vs = sorted({i for f in fsel for i in T['F'][f]}); rm = {o: n for n, o in enumerate(vs)}
    out = dict(name=name, art=T['art'], P={k: a[vs] for k, a in T['P'].items()}, F=[[rm[i] for i in T['F'][f]] for f in fsel],
               UV=[T['UV'][f] for f in fsel], W=T['W'][vs], C=T['C'][vs], extras={**T.get('extras', {}), **extra})
    if 'N' in T: out['N'] = T['N'][vs]
    return out

def koerper_ganz(gruppe):
    """(Körper ohne Augen, Augäpfel) der Gruppe, voll aufgelöst."""
    D = gruppe_daten(gruppe); V, VT, F = grundnetz()
    used = D['used']; rm = {o: n for n, o in enumerate(used)}
    faces = [[rm[i] for i in vi] for _, vi, _ in D['flaechen']]
    uv = [[tuple(VT[t]) if t >= 0 else (0.0, 0.0) for t in ti] for _, _, ti in D['flaechen']]
    P = {'basis': D['P0'][used], **{n: a[used] for n, a in D['keys'].items()}}
    augen = np.zeros(len(used), bool)
    for (grp, vi, _), f in zip(D['flaechen'], faces):
        if grp != 'body': augen[f] = True
    W = gewichtsmatrix(used)
    T = dict(name='koerper', art='koerper', P=P, F=faces, UV=uv, W=W, C=merkmale(P['basis'], D['G'], augen), extras={})
    fa = [fi for fi, f in enumerate(faces) if augen[f[0]]]; fk = [fi for fi, f in enumerate(faces) if not augen[f[0]]]
    return untermenge(T, fk, 'koerper'), untermenge(T, fa, 'koerper_augen', stueck='augen', kachel='auge')

def aufteilen(T):
    """Körper in Stücke (kopf, rumpf, becken, oberarme …) nach dem stärksten Knochen je Fläche; die Ränder der Stücke
    teilen Lage und Normale, darum keine Nähte."""
    stuecke = {}
    for fi, f in enumerate(T['F']):
        stuecke.setdefault(STUECK[KNOCHEN[int(T['W'][f].sum(0).argmax())]], []).append(fi)
    return [untermenge(T, fs, 'koerper_' + s, stueck=s, kachel='haut') for s, fs in stuecke.items()]

def koerper_teile(gruppe):
    k, a = koerper_ganz(gruppe)
    return aufteilen(k) + [a]

# ---------------------------------------------------------------- Blender: Skelett, Teile als Objekte, Vereinfachen
def leeren():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def auswahl(objs, aktiv=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = aktiv or objs[0]

def skelett(gruppe, name=None):
    G = gruppe_daten(gruppe)['G']; name = name or 'Armature'
    ad = bpy.data.armatures.new(name); arm = bpy.data.objects.new(name, ad); bpy.context.scene.collection.objects.link(arm)
    auswahl([arm]); bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for bn, par, hd, tl in meshy_knochen(G):
        e = ad.edit_bones.new(bn); e.head = hd; e.tail = tl
        if par: e.parent = eb[par]
        e.align_roll(VOR if abs((tl - hd).normalized().dot(VOR)) < 0.9 else OBEN)
        eb[bn] = e
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm

_MAT = {}
def figurstoff():
    m = bpy.data.materials.get('figur')
    if m: return m
    m = bpy.data.materials.new('figur'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.75
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'farbe'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m

def teil_objekt(T, arm=None, formen=True):
    me = bpy.data.meshes.new(T['name'])
    me.from_pydata(T['P']['basis'].tolist(), [], T['F']); me.update()
    uv = me.uv_layers.new(name='UVMap'); li = 0
    flat = [c for f in T['UV'] for c in f]
    uv.data.foreach_set('uv', np.array(flat, dtype=np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    ca = me.color_attributes.new('farbe', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', T['C'].astype(np.float32).ravel())
    me.color_attributes.active_color = ca
    if 'N' in T: me.normals_split_custom_set_from_vertices(T['N'].tolist())
    me.materials.append(figurstoff())
    ob = bpy.data.objects.new(T['name'], me); bpy.context.scene.collection.objects.link(ob)
    if formen and len(T['P']) > 1:
        ob.shape_key_add(name='Basis')
        for n, a in T['P'].items():
            if n == 'basis': continue
            sk = ob.shape_key_add(name=n); sk.data.foreach_set('co', a.astype(np.float32).ravel())
            sk.slider_max = 2.0; sk.value = 0.0   # glTF-Grundgewicht 0 (Blender legt sonst 1 an)
        me.shape_keys.use_relative = True
    W = T['W']
    for bi, bn in enumerate(KNOCHEN):
        nz = np.nonzero(W[:, bi] > 1e-4)[0]
        if not len(nz): continue
        vg = ob.vertex_groups.new(name=bn)
        for i in nz: vg.add([int(i)], float(W[i, bi]), 'REPLACE')
    for k, v in T.get('extras', {}).items():
        ob[k] = v if not isinstance(v, (list, dict)) else json.dumps(v)
    if arm:
        ob.parent = arm; mod = ob.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
    return ob

def dreiecke(F):
    t = []
    for f in F:
        for i in range(1, len(f) - 1): t.append((f[0], f[i], f[i + 1]))
    return np.array(t, dtype=np.int64)

def baryzentrisch(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
    den = d00 * d11 - d01 * d01; den[abs(den) < 1e-14] = 1e-14
    v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den
    B = np.clip(np.stack([1 - v - w, v, w], 1), 0, None)
    return B / (B.sum(1, keepdims=True) + 1e-12)

def vereinfachen(T, verh, schutz=None, staerke=4.0):
    """Teil T auf etwa verh der Flächen bringen (Blender Decimate, Nähte der UV bleiben). Formschlüssel, Gewichte und
    Farben werden von der vollen Fassung über die nächsten Dreiecke übernommen. schutz: Ecken-Gewichte 0..1 (1 = Fläche
    möglichst erhalten), z. B. für das Gesicht."""
    from mathutils.bvhtree import BVHTree
    if verh >= 0.999: return T
    ob = teil_objekt(dict(T, extras={}), None, formen=False)
    if schutz is not None:
        vg = ob.vertex_groups.new(name='schutz')
        for i in np.nonzero(schutz > 0)[0]: vg.add([int(i)], float(schutz[i]), 'REPLACE')
    md = ob.modifiers.new('dec', 'DECIMATE'); md.decimate_type = 'COLLAPSE'; md.ratio = verh; md.delimit = {'UV'}
    md.use_collapse_triangulate = False
    if schutz is not None: md.vertex_group = 'schutz'; md.invert_vertex_group = True; md.vertex_group_factor = staerke
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    n = len(me2.vertices); co = np.zeros(n * 3); me2.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    F2 = [list(p.vertices) for p in me2.polygons]
    uvl = np.zeros(len(me2.loops) * 2); me2.uv_layers[0].data.foreach_get('uv', uvl); uvl = uvl.reshape(-1, 2)
    UV2 = [[tuple(uvl[li]) for li in p.loop_indices] for p in me2.polygons]
    tri = dreiecke(T['F']); P0 = T['P']['basis']
    bvh = BVHTree.FromPolygons(P0.tolist(), tri.tolist())
    idx = np.zeros((n, 3), np.int64); loc = np.zeros((n, 3))
    for i in range(n):
        l, _, fi, _ = bvh.find_nearest(co[i]); idx[i] = tri[fi]; loc[i] = l
    B = baryzentrisch(loc, P0[idx[:, 0]], P0[idx[:, 1]], P0[idx[:, 2]])
    def m(A): return (A[idx] * B[:, :, None]).sum(1)
    P = {k: (co if k == 'basis' else co + (m(a) - m(P0))) for k, a in T['P'].items()}
    W = m(T['W']); W = top4(W)
    out = dict(T, P=P, F=F2, UV=UV2, W=W, C=m(T['C']))
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me2)
    return out

def normalen(T):
    """Glatte Eckennormalen des ganzen Teils (vor dem Aufteilen, damit die Stücke an den Rändern gleich schattiert sind)."""
    ob = teil_objekt(dict(T, extras={}), None, formen=False); me = ob.data
    N = np.zeros(len(me.vertices) * 3); me.vertex_normals.foreach_get('vector', N)
    bpy.data.objects.remove(ob, do_unlink=True)
    return N.reshape(-1, 3)

def top4(W):
    W = W.copy()
    if W.shape[1] > 4:
        k = np.argsort(-W, axis=1)[:, 4:]; np.put_along_axis(W, k, 0, axis=1)
    return W / (W.sum(1, keepdims=True) + 1e-12)

def ao_backen(objs, samples=48):
    """Umgebungsverdeckung je Ecke in den Rotkanal von 'farbe' (multipliziert), Licht von allen Objekten der Szene."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'
    sc.render.bake.target = 'VERTEX_COLORS'; sc.world = sc.world or bpy.data.worlds.new('w')
    for ob in objs:
        me = ob.data
        alt = me.color_attributes['farbe']; n = len(me.vertices)
        c = np.zeros(n * 4, np.float32); alt.data.foreach_get('color', c)
        ao = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ao
        auswahl([ob]); bpy.ops.object.bake(type='AO')
        a = np.zeros(n * 4, np.float32); ao.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, 0].astype(np.float64)
        # glätten (zwei Schritte über die Kanten), sonst zeichnen sich bei groben Netzen die Dreiecke ab
        e = np.zeros(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
        for _ in range(2):
            sm = np.zeros(n); cnt = np.zeros(n)
            np.add.at(sm, e[:, 0], a[e[:, 1]]); np.add.at(sm, e[:, 1], a[e[:, 0]])
            np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
            a = np.where(cnt > 0, 0.5 * a + 0.5 * sm / np.maximum(cnt, 1), a)
        c = c.reshape(-1, 4); c[:, 0] *= 0.45 + 0.55 * a
        alt.data.foreach_set('color', c.ravel()); me.color_attributes.remove(ao); me.color_attributes.active_color = alt
        yield ob, c

# ---------------------------------------------------------------- Ausgabe einer Gruppe
KOERPER_VERH = 0.36  # Anteil der Flächen des Körpers nach dem Vereinfachen
# Gesichtsschutz: Gewicht 0 sperrt Ecken ganz (Blender), darum höchstens 0.8; die Stärke wirkt gegen die (in Metern
# winzigen) Quadrikfehler, daher so klein
GESICHT_SCHUTZ, GESICHT_STAERKE = 0.8, 0.005

def gruppe_bauen(gruppe, teile_fn=None, ao=True):
    """Alle Teile der Gruppe: Körper (als Ganzes vereinfacht, dann in Stücke geteilt) und weitere Teile aus
    teile_fn(gruppe, koerper) (Kleider, Haare …), mit Umgebungsverdeckung und Normalen."""
    leeren()
    D = gruppe_daten(gruppe)
    k, augen = koerper_ganz(gruppe)
    P = k['P']['basis']; y0 = D['G']['head'][0].y; jz = D['G']['jaw'][1].z
    schutz = GESICHT_SCHUTZ * smooth(-(P[:, 1] - y0), 0.03, 0.07) * smooth(P[:, 2], jz - 0.02, jz)
    k = vereinfachen(k, KOERPER_VERH, schutz, GESICHT_STAERKE)
    weitere = teile_fn(gruppe, k) if teile_fn else []
    weitere = [vereinfachen(T, T.get('extras', {}).get('verh', 0.3)) for T in weitere]
    alle = [k, augen] + weitere
    if ao:
        objs = [teil_objekt(T, None, formen=False) for T in alle]
        for T, (ob, c) in zip(alle, ao_backen(objs)): T['C'] = c.astype(np.float64)
        for ob in objs: bpy.data.objects.remove(ob, do_unlink=True)
    for T in alle: T['N'] = normalen(T)
    out = aufteilen(k) + [augen] + weitere
    for T in out: print('  Teil', T['name'], len(T['P']['basis']), flush=True)
    return out

def gruppe_ausgeben(gruppe, teile, ziel):
    leeren()
    arm = skelett(gruppe)
    objs = [teil_objekt(T, arm) for T in teile]
    auswahl([arm] + objs, arm)
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_yup=True, export_animations=False,
                              export_skins=True, export_morph=True, export_morph_normal=False, export_extras=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True,
                              export_texcoords=True, export_def_bones=False, export_materials='EXPORT')
    print('GRUPPE', gruppe, len(teile), 'Teile', os.path.getsize(ziel) // 1024, 'KB', flush=True)
    return arm, objs

# ---------------------------------------------------------------- Bewegungen
# Spielname -> Schnittbereich (Anteile) wie bei den alten Figuren (tools/nah3d_export.py), sonst ganz
BEREICH = {'stich': '0.58:0.86', 'hacken': '0.44:0.8', 'parade': '0.1:0.8', 'abwehr': '0.05:0.5', 'schildstoss': '0.2:0.8',
           'wuchthieb': '0.2:0.8', 'fallen_vor': '0.4:0.95', 'fallen_rueck': '0.15:0.75', 'knien': '0.3:0.42', 'sitzen': '0.9:1'}
# auf der Stelle (Hüfte waagerecht über dem Ursprung) und Schleifen
STELLE = {'gehen', 'gehen_frau', 'laufen', 'sturmlauf', 'vorruecken', 'kampf_zurueck', 'rueckwaerts', 'rueckzug_schild',
          'schleichen', 'gehen_alt', 'humpeln', 'speer_gehen', 'tragen', 'eimer', 'pirschen', 'bogen_gehen', 'schieben'}
SCHLEIFE = STELLE | {'stehen', 'stehen2', 'kampfhaltung', 'sitzen', 'sitzen_bank', 'sitzen_bank_frau', 'schlafen', 'liegen',
                     'leiter', 'treppe', 'plaudern', 'reden', 'reden_eifrig', 'umsehen', 'verschnaufen'}
MG = os.path.join(WURZEL, 'quellen', 'meshy', 'grundfigur')

def meshy_namen():
    """Meshy-Name in den Bewegungsdateien -> Spielname (über die Bibliothek: Name mit _ statt Leerzeichen)."""
    bew = json.load(open(os.path.join(MG, 'bewegungen.json'), encoding='utf8'))
    bib = {str(e['action_id']): e for e in json.load(open(os.path.join(MG, 'bibliothek.json'), encoding='utf8'))}
    out = {}
    for i, spiel in bew.items():
        e = bib[i]
        for n in (e['name'], e.get('key', '')):
            out[n.replace(' ', '_').replace('-', '_')] = spiel; out[n] = spiel
    return out

def bewegungen_ausgeben(gruppe, ziel, ziel_json):
    import nah3d_export as NX
    leeren()
    B = skelett(gruppe)
    namen = meshy_namen(); acts = {}
    dateien = sorted(f for f in os.listdir(MG) if f.startswith('bewegungen_') and f.endswith('.glb'))
    for fn in dateien:
        vor_obj = set(bpy.context.scene.objects); vor_act = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=os.path.join(MG, fn))
        neu = [o for o in bpy.context.scene.objects if o not in vor_obj]
        A = next(o for o in neu if o.type == 'ARMATURE')
        for act in [a for a in bpy.data.actions if a not in vor_act]:
            parts = act.name.split('|'); mname = parts[1] if len(parts) >= 3 else parts[-1]
            spiel = namen.get(mname) or namen.get(mname.replace('_', ' '))
            if not spiel or spiel in acts:
                if not spiel: print('   ? unbekannt', fn, act.name, flush=True)
                continue
            rng = BEREICH.get(spiel); r_ = tuple(float(x) for x in rng.split(':')) if rng else None
            nb, dauer = NX.uebertragen(A, B, act, spiel, r_, spiel in STELLE, delta=True)
            acts[spiel] = {'dauer': round(dauer, 4), 'schleife': spiel in SCHLEIFE}
            print('   ', gruppe, spiel, '<-', mname, round(dauer, 2), 's', flush=True)
        for o in neu: bpy.data.objects.remove(o, do_unlink=True)
        for a in [a for a in bpy.data.actions if a not in vor_act and a.name not in acts]: bpy.data.actions.remove(a)
    B.animation_data_create()
    erst = bpy.data.actions[next(iter(acts))]; B.animation_data.action = erst
    if hasattr(B.animation_data, 'action_slot') and erst.slots: B.animation_data.action_slot = erst.slots[0]
    auswahl([B])
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                              export_optimize_animation_size=True, export_skins=True, export_morph=False, export_yup=True,
                              export_def_bones=False, export_reset_pose_bones=True, export_anim_slide_to_zero=False)
    json.dump(acts, open(ziel_json, 'w'), indent=1, ensure_ascii=False)
    print('BEWEGUNGEN', gruppe, len(acts), os.path.getsize(ziel) // 1024, 'KB', flush=True)

# ---------------------------------------------------------------- Probebogen
def probe(glb, bew_glb, ziel, formen, zeilen, farben=None):
    """Rendert die Gruppe aus glb (alle Teile) in mehreren Formen (Liste {Formschlüssel: Wert}) und Bewegungen
    (Liste (Spielname, Anteil)) als Bogen. farben: Teilname -> (r, g, b) für die Probe."""
    leeren(); sc = bpy.context.scene
    figs = []
    for k, fw in enumerate(formen):
        vor = set(sc.objects)
        bpy.ops.import_scene.gltf(filepath=glb)
        neu = [o for o in sc.objects if o not in vor]
        arm = next(o for o in neu if o.type == 'ARMATURE')
        for o in neu:
            if o.type != 'MESH': continue
            if o.data.shape_keys:
                for kb in o.data.shape_keys.key_blocks[1:]:
                    kb.slider_max = 3.0; kb.value = fw.get(kb.name, 0.0)
            vis = fw.get('_teile'); 
            if vis is not None and not any(o.name.startswith(t) for t in vis): o.hide_render = True
        figs.append(arm)
    vor = set(sc.objects); vor_act = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=bew_glb)
    for o in [o for o in sc.objects if o not in vor]: bpy.data.objects.remove(o, do_unlink=True)
    acts = {a.name.split('|')[-1] if '|' in a.name else a.name: a for a in bpy.data.actions if a not in vor_act}
    for k, arm in enumerate(figs): arm.location = ((k - (len(figs) - 1) / 2) * 0.95, 0, 0)
    # Material: Eckfarbe (Schatten im Rot, Masken) grob einfärben
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        for l in list(b.inputs['Base Color'].links): nt.links.remove(l)
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
        sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(a.outputs['Color'], sep.inputs['Color'])
        haut = nt.nodes.new('ShaderNodeRGB'); haut.outputs[0].default_value = (0.62, 0.42, 0.3, 1)
        haar = nt.nodes.new('ShaderNodeRGB'); haar.outputs[0].default_value = (0.12, 0.07, 0.04, 1)
        lip = nt.nodes.new('ShaderNodeRGB'); lip.outputs[0].default_value = (0.55, 0.22, 0.2, 1)
        m1 = nt.nodes.new('ShaderNodeMix'); m1.data_type = 'RGBA'; nt.links.new(sep.outputs['Green'], m1.inputs['Factor'])
        nt.links.new(haut.outputs[0], m1.inputs['A']); nt.links.new(haar.outputs[0], m1.inputs['B'])
        m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; nt.links.new(sep.outputs['Blue'], m2.inputs['Factor'])
        nt.links.new(m1.outputs['Result'], m2.inputs['A']); nt.links.new(lip.outputs[0], m2.inputs['B'])
        mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs['Factor'].default_value = 1
        nt.links.new(m2.outputs['Result'], mu.inputs['A']); nt.links.new(sep.outputs['Red'], mu.inputs['B'])
        nt.links.new(mu.outputs['Result'], b.inputs['Base Color'])
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(2.2, len(figs) * 0.95 + 0.3)
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    el = math.radians(12); co.location = (0, -12 * math.cos(el), 0.88 + 12 * math.sin(el)); co.rotation_euler = (math.pi / 2 - el, 0, 0)
    sun = bpy.data.lights.new('sonne', 'SUN'); sun.energy = 3.0; so = bpy.data.objects.new('sonne', sun)
    so.rotation_euler = (math.radians(50), 0, math.radians(-35)); sc.collection.objects.link(so)
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w
    try:
        w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.8, 0.77, 0.7, 1)
        w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    except Exception: pass
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.device = 'CPU'
    sc.render.resolution_x = int(250 * len(figs)); sc.render.resolution_y = 540
    bilder = []
    for i, (bw, t) in enumerate(zeilen):
        act = acts.get(bw)
        if not act: print('fehlt', bw, flush=True); continue
        for arm in figs:
            arm.animation_data_create(); arm.animation_data.action = act
            if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range; sc.frame_set(int(f0 + (f1 - f0) * t))
        out = ziel.replace('.png', f'_{i}.png'); sc.render.filepath = out
        bpy.ops.render.render(write_still=True); bilder.append((f'{bw} {t}', out))
    json.dump(bilder, open(ziel.replace('.png', '.json'), 'w'))
    print('PROBE', len(bilder), flush=True)

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if argv[0] == 'gruppe':      # gruppe <mann|frau|kind> <ziel.glb>
        teile = gruppe_bauen(argv[1]); gruppe_ausgeben(argv[1], teile, os.path.abspath(argv[2]))
    elif argv[0] == 'bewegungen':  # bewegungen <gruppe> <ziel.glb> <ziel.json>
        bewegungen_ausgeben(argv[1], os.path.abspath(argv[2]), os.path.abspath(argv[3]))
    elif argv[0] == 'probe':     # probe <glb> <bew.glb> <ziel.png> <formen-json> <zeilen-json>
        probe(os.path.abspath(argv[1]), os.path.abspath(argv[2]), os.path.abspath(argv[3]), json.loads(argv[4]), json.loads(argv[5]))
    elif argv[0] == 'netz':      # netz <gruppe> <ziel.glb>: nur der Grundkörper, ohne Skelett (Vorlage für Meshy)
        leeren(); T = koerper_teile(argv[1]); objs = [teil_objekt(t, None, formen=False) for t in T]
        auswahl(objs); bpy.ops.export_scene.gltf(filepath=os.path.abspath(argv[2]), export_format='GLB', use_selection=True)
