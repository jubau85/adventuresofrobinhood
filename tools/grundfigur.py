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
import base64, bpy, json, math, os, sys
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

def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- Faust
# Die Meshy-Hand hat keine Fingerknochen. Wer etwas hält, zeigt darum eine zweite Fassung der Hand (Teil koerper_faust_r
# oder _l), deren Finger mit den MakeHuman-Fingergelenken und -gewichten um den Griff gelegt sind. Der Griff (ein Stab
# vom Halbmesser GRIFF_R) läuft entlang der Daumenachse DAUMEN wie die Dinge in der Hand (src/grund3d.js g3DingRaum) und
# liegt an der Handfläche unter den Grundgelenken. Jedes Fingerglied beugt sich um diese Achse zur Handfläche, bis sein
# Ende am Stab liegt; der Daumen legt sich von der anderen Seite darüber, die Spitze oben auf dem Stab gleich jenseits
# des Zeigefingers. Die Mitte des Griffs geht an das Spiel (Teil-Merkmal griff), damit das Ding durch die Faust läuft.
DAUMEN = {'R': Vector((-0.087, -0.626, 0.775)), 'L': Vector((0.076, -0.636, 0.768))}   # wie tools/grund_bewegungen.py
GRIFF_R = 0.015          # m: Halbmesser der Griffe (tools/waffen3d.py: Wicklung 14 × 12 mm, Schäfte 16 mm)
GRIFF_HINTER = 0.012     # m: so weit liegt der Stab hinter den Grundgelenken (zur Handwurzel)
FINGER_DICK = (0.0095, 0.0085, 0.0075)   # m: halbe Dicke der Glieder (Mann), mit der Handlänge umgerechnet
HAND_MANN = 0.112        # m: Handgelenk bis Grundgelenk des Mittelfingers beim Mann
EINSINKEN = 0.7          # Anteil der halben Gliedstärke, um den die Gliedmitte am Stab liegt (Haut gibt nach)

_FGW = None
def fingergewichte():
    """{MakeHuman-Knochen: (Ecken, Gewichte)} und die Summe aller Gewichte je Ecke (zum Normieren)."""
    global _FGW
    if _FGW is None:
        W = json.load(open(os.path.join(MH, 'default_weights.mhw'), encoding='utf8'))['weights']
        n = 1 + max(i for lst in W.values() for i, _ in lst); summe = np.zeros(n)
        out = {}
        for b, lst in W.items():
            idx = np.array([i for i, _ in lst], np.int64); w = np.array([x for _, x in lst]); out[b] = (idx, w)
            np.add.at(summe, idx, w)
        _FGW = (out, summe)
    return _FGW

def handraum(G, s):
    """Achsen der Hand s ('R', 'L') in der Ruhelage: t Daumenachse (Griff), X zu den Fingern, n zur Handfläche."""
    t = DAUMEN[s].normalized(); w = G[f'wrist.{s}'][0]
    h = (G[f'finger3-1.{s}'][0] - w).normalized(); X = (h - t * h.dot(t)).normalized()
    return t, X, -(X.cross(t)) if s == 'R' else X.cross(t)   # die linke Hand ist gespiegelt

def _stababstand(p, c0, t):
    q = p - c0; return (q - t * q.dot(t)).length

def faust(vb, G, s, kind=False):
    """Ecken vb (alle MakeHuman-Ecken, Blender-Raum) mit der Hand s zur Faust um den Griff geschlossen. Gibt die neuen
    Ecken, die Gelenke je Finger danach ({f: [Grund-, Mittel-, Endgelenk, Spitze]}, 'mitte': Mitte des Griffs unter den
    Grundgelenken), einen Punkt der Stabachse und eine Funktion zurück, die dieselbe Faust auf andere Ecken (Formschlüssel
    derselben Gruppe) legt."""
    W, summe = fingergewichte()
    t, X, n = handraum(G, s)
    w0 = G[f'wrist.{s}'][0]; k = (G[f'finger3-1.{s}'][0] - w0).length / HAND_MANN
    r = GRIFF_R * (k if kind else 1.0); dick = [d * k for d in FINGER_DICK]
    def anteil(namen):
        a = np.zeros(len(vb))
        for b in namen:
            idx, w = W[b]; a[idx] += w / np.maximum(summe[idx], 1e-9)
        return a
    # Die Daumenachse der Meshy-Hand liegt etwa 35° schräg zur Knöchelreihe der MakeHuman-Hand: die Hand vorher um X
    # (durch das Handgelenk) rollen, bis die Knöchelreihe in der Ebene aus X und t liegt; zum Unterarm hin auslaufend,
    # damit der Rand zum Unterarm bleibt, wo er ist
    K = G[f'finger2-1.{s}'][0] - G[f'finger5-1.{s}'][0]
    roll = -math.atan2(K.dot(n), K.dot(t))
    Rr = Matrix.Translation(w0) @ Matrix.Rotation(roll, 4, X) @ Matrix.Translation(-w0)
    if abs(math.atan2((Rr.to_3x3() @ K).dot(n), (Rr.to_3x3() @ K).dot(t))) > abs(roll) * 0.5:
        roll = -roll; Rr = Matrix.Translation(w0) @ Matrix.Rotation(roll, 4, X) @ Matrix.Translation(-w0)
    hw = anteil([f'wrist.{s}'] + [f'metacarpal{i}.{s}' for i in (1, 2, 3, 4)] + [f'finger{f}-{i}.{s}' for f in (1, 2, 3, 4, 5) for i in (1, 2, 3)])
    xw = (vb - np.array(w0)) @ np.array(X)
    ramp = smooth(hw, 0.6, 0.95) * smooth(xw, 0.005 * k, 0.035 * k)
    A = np.array(Rr); vr = vb @ A[:3, :3].T + A[:3, 3]
    vb = vb + (vr - vb) * ramp[:, None]
    G = dict(G)
    for b in [f'metacarpal{i}.{s}' for i in (1, 2, 3, 4)] + [f'finger{f}-{i}.{s}' for f in (1, 2, 3, 4, 5) for i in (1, 2, 3)]:
        G[b] = (Rr @ G[b][0], Rr @ G[b][1])
    # Lage des Stabs (senkrecht zu t): an der Handfläche ohne in sie einzusinken, so nah wie möglich an den Grundgelenken
    # (die Daumenachse liegt schräg zur Knöchelreihe: Zeigefinger näher, kleiner Finger ferner)
    J3 = G[f'finger3-1.{s}'][0]; Jv = np.array(J3); tt, XX, nn = np.array(t), np.array(X), np.array(n)
    flaeche = anteil([f'metacarpal{i}.{s}' for i in (1, 2, 3, 4)] + [f'wrist.{s}'] + [f'finger{f}-{i}.{s}' for f in (2, 3, 4, 5) for i in (1, 2, 3)])
    pv = vb[flaeche > 0.5] - Jv; pv = pv[np.abs(pv @ tt) < 0.06 * k]; pv = pv - np.outer(pv @ tt, tt)
    mcp = {f: np.array(G[f'finger{f}-1.{s}'][0]) - Jv for f in (2, 3, 4, 5)}
    mcp = {f: m - tt * (m @ tt) for f, m in mcp.items()}
    soll = r + 0.012 * k; best = None
    for x in np.arange(-0.04, -0.0039, 0.002) * k:
        for y in np.arange(0.0, 0.0801, 0.002) * k:
            c = XX * x + nn * y
            dv = np.sqrt(((pv - c) ** 2).sum(1)); ein = np.maximum(0.0, r - 0.002 - dv)
            wert = sum(g * (np.sqrt(((mcp[f] - c) ** 2).sum()) - soll) ** 2 for f, g in ((2, 0.5), (3, 1), (4, 1), (5, 0.5)))
            wert += 1000 * (ein ** 2).sum()
            if best is None or wert < best[0]: best = (wert, c)
    c0 = J3 + Vector(best[1])
    delta = np.zeros_like(vb); glieder = {}; zuege = []
    def bewegen(b, M):
        idx, w = W[b]; v = vb[idx]; zuege.append((b, np.array(M)))
        A = zuege[-1][1]; vm = v @ A[:3, :3].T + A[:3, 3]
        delta[idx] += (vm - v) * (w / np.maximum(summe[idx], 1e-9))[:, None]
    # Finger: Glied für Glied so weit gebeugt, dass sein Ende im Abstand R um den Stab liegt (die Mitte des Glieds dann
    # um EINSINKEN halbe Stärken über dem Stab), höchstens bis der Rest des Fingers den Stab berührt
    for f in (2, 3, 4, 5):
        d1 = (G[f'finger{f}-1.{s}'][1] - G[f'finger{f}-1.{s}'][0]).normalized()
        a = (t - d1 * d1.dot(t)).normalized()
        if a.cross(d1).dot(n) < 0: a = -a
        kp = [G[f'finger{f}-{i}.{s}'][0] for i in (1, 2, 3)] + [G[f'finger{f}-3.{s}'][1]]
        M = Matrix.Identity(4); pk = []
        for i in range(3):
            b = f'finger{f}-{i + 1}.{s}'; p, e = G[b]
            L = (e - p).length; R = math.sqrt((r + dick[i] * EINSINKEN) ** 2 + (L / 2) ** 2)
            rest = [((kp[j] + kp[j + 1]) / 2, dick[j]) for j in range(i, 3)] + [(kp[j], dick[min(j, 2)]) for j in range(i + 2, 4)]
            p1 = M @ p; best = None
            for gr in np.arange(0.0, 150.0, 0.5):
                Mi = M @ Matrix.Translation(p) @ Matrix.Rotation(math.radians(gr), 4, a) @ Matrix.Translation(-p)
                if min(_stababstand(Mi @ q, c0, t) - r - dk * EINSINKEN for q, dk in rest) < 0: break
                d = _stababstand(Mi @ e, c0, t); best = (gr, d, Mi)
                if d <= R: break
            if best: M = best[2]
            bewegen(b, M); pk.append(p1)
        pk.append(M @ kp[3]); glieder[f] = pk
    # Daumen: von der Handwurzel her um die andere Seite des Stabs; die Spitze liegt oben auf dem Stab (fern der
    # Handfläche), gleich jenseits des Zeigefingers (in Richtung t)
    tz = max((p - c0).dot(t) for p in glieder[2]) + dick[2]
    ziel = c0 + n * (r + dick[2] + 0.003 * k) + X * 0.004 * k + t * tz
    p0 = G[f'finger1-1.{s}'][0]; ps = [G[f'finger1-{i}.{s}'][0] for i in (1, 2, 3)] + [G[f'finger1-3.{s}'][1]]
    def kette(al, ga, b2, b3):
        Ms = []
        M = Matrix.Translation(p0) @ Matrix.Rotation(math.radians(ga), 4, t) @ Matrix.Rotation(math.radians(al), 4, X) @ Matrix.Translation(-p0)
        Ms.append(M)
        for i, gr in ((1, b2), (2, b3)):
            p = ps[i]; d = (M.to_3x3() @ (ps[i + 1] - p)).normalized(); pw = M @ p
            qq = pw - c0; zum = -(qq - t * qq.dot(t)).normalized()     # vom Glied zur Stabachse
            ax = d.cross(zum)
            if ax.length < 1e-6: ax = X
            ax = M.to_3x3().inverted() @ ax.normalized()
            M = M @ Matrix.Translation(p) @ Matrix.Rotation(math.radians(gr), 4, ax) @ Matrix.Translation(-p)
            Ms.append(M)
        return Ms
    best = None
    for al in range(-60, 61, 10):
        for ga in range(-90, 91, 10):
            for b2 in range(0, 61, 10):
                for b3 in range(0, 71, 10):
                    Ms = kette(al, ga, b2, b3)
                    pts = [Ms[0] @ ps[0], Ms[0] @ ps[1], Ms[1] @ ps[2], Ms[2] @ ps[3]]
                    straf = sum(max(0.0, r + dick[2] - _stababstand(pp, c0, t)) for pp in pts[1:])
                    for pp in pts[1:]:
                        for f in (2, 3):
                            for g in glieder[f][1:]:
                                straf += max(0.0, dick[1] + dick[2] - (pp - g).length) * 0.5
                    wert = (pts[3] - ziel).length + 3 * straf + 0.00004 * (abs(al) + abs(ga) + b2 + b3)
                    if best is None or wert < best[0]: best = (wert, Ms, pts, (al, ga, b2, b3))
    _, Ms, pts, wahl = best
    for i, M in enumerate(Ms): bewegen(f'finger1-{i + 1}.{s}', M)
    glieder[1] = pts; glieder['daumen'] = wahl
    glieder['roll'] = round(math.degrees(roll), 1)
    glieder['mitte'] = c0 + t * (sum((G[f'finger{f}-1.{s}'][0] - c0).dot(t) for f in (2, 3, 4, 5)) / 4)
    Ar = np.array(Rr)
    def anwenden(v):
        v = v + (v @ Ar[:3, :3].T + Ar[:3, 3] - v) * ramp[:, None]; d = np.zeros_like(v)
        for b, A in zuege:
            idx, w = W[b]; vv = v[idx]
            d[idx] += (vv @ A[:3, :3].T + A[:3, 3] - vv) * (w / np.maximum(summe[idx], 1e-9))[:, None]
        return v + d
    return vb + delta, glieder, c0, anwenden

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
    if 'KV' in T: out['KV'] = T['KV'][vs]
    return out

def koerper_ganz(gruppe, faeuste=False):
    """(Körper ohne Augen, Augäpfel) der Gruppe, voll aufgelöst. faeuste: dazu je Hand S ('R', 'L') und Form die Ecken mit
    geschlossener Faust als P['F_S:Form'] und die Mitte jedes Griffs (three.js-Achsen) im Körper unter 'faust_griff'."""
    D = gruppe_daten(gruppe); V, VT, F = grundnetz()
    used = D['used']; rm = {o: n for n, o in enumerate(used)}
    faces = [[rm[i] for i in vi] for _, vi, _ in D['flaechen']]
    uv = [[tuple(VT[t]) if t >= 0 else (0.0, 0.0) for t in ti] for _, _, ti in D['flaechen']]
    P = {'basis': D['P0'][used], **{n: a[used] for n, a in D['keys'].items()}}
    griff = {}
    if faeuste:
        for S in ('R', 'L'):
            vf, gl, c0, anwenden = faust(D['P0'], D['G'], S, kind=gruppe == 'kind')
            P[f'F_{S}:basis'] = vf[used]
            for n, a in D['keys'].items(): P[f'F_{S}:{n}'] = anwenden(a)[used]
            m = gl['mitte']; griff[S] = [round(m.x, 4), round(m.z, 4), round(-m.y, 4)]
            print('  Faust', gruppe, S, 'Daumen', gl['daumen'], 'Roll', gl['roll'], 'Griff', griff[S], flush=True)
    augen = np.zeros(len(used), bool)
    for (grp, vi, _), f in zip(D['flaechen'], faces):
        if grp != 'body': augen[f] = True
    W = gewichtsmatrix(used)
    T = dict(name='koerper', art='koerper', P=P, F=faces, UV=uv, W=W, C=merkmale(P['basis'], D['G'], augen), extras={})
    fa = [fi for fi, f in enumerate(faces) if augen[f[0]]]; fk = [fi for fi, f in enumerate(faces) if not augen[f[0]]]
    k = untermenge(T, fk, 'koerper'); a = untermenge(T, fa, 'koerper_augen', stueck='augen', kachel='auge')
    if faeuste: k['faust_griff'] = griff; a['P'] = {n: v for n, v in a['P'].items() if not n.startswith('F_')}
    return k, a

HAND = {'RightHand': 'r', 'LeftHand': 'l'}

def handflaechen(T):
    """{Seite: Flächen} der Hände (stärkster Knochen der Fläche ist die Hand)."""
    out = {}
    for fi, f in enumerate(T['F']):
        kn = KNOCHEN[int(T['W'][f].sum(0).argmax())]
        if kn in HAND: out.setdefault(HAND[kn], []).append(fi)
    return out

def aufteilen(T):
    """Körper in Stücke (kopf, rumpf, becken, oberarme …) nach dem stärksten Knochen je Fläche; die Ränder der Stücke
    teilen Lage und Normale, darum keine Nähte. Die Hände je Seite (Stück haende, Merkmal hand), damit das Spiel eine
    offene Hand gegen die Faust tauschen kann."""
    stuecke = {}
    for fi, f in enumerate(T['F']):
        kn = KNOCHEN[int(T['W'][f].sum(0).argmax())]
        stuecke.setdefault('hand_' + HAND[kn] if kn in HAND else STUECK[kn], []).append(fi)
    return [untermenge(T, fs, 'koerper_' + s, stueck=s, kachel='haut') if not s.startswith('hand_') else
            untermenge(T, fs, 'koerper_' + s, stueck='haende', kachel='haut', hand=s[5:]) for s, fs in stuecke.items()]

def faeuste(k, fk, Cf, Nf, griff):
    """Teile koerper_faust_r/_l: die Handflächen von k mit den Ecken der Faust (fk: {'F_S:Form': Ecken}), deren
    Umgebungsverdeckung Cf und Normalen Nf. Ecken am Rand zum Unterarm bleiben wie an der offenen Hand (keine Naht)."""
    out = []
    for s, fs in handflaechen(k).items():
        S = s.upper(); drin = np.zeros(len(k['F']), bool); drin[fs] = True
        ecken = np.zeros(len(k['P']['basis']), bool)
        for fi in fs: ecken[k['F'][fi]] = True
        draussen = np.zeros_like(ecken)
        for fi in np.nonzero(~drin)[0]: draussen[k['F'][fi]] = True
        rand = ecken & draussen
        P = {}
        for n, a in k['P'].items():
            b = fk[f'F_{S}:{n}'].copy(); b[rand] = a[rand]; P[n] = b
        C = Cf.copy(); C[rand] = k['C'][rand]; N = Nf.copy(); N[rand] = k['N'][rand]
        bew = np.linalg.norm(P['basis'][ecken] - k['P']['basis'][ecken], axis=1)
        print(f'  Faust {s}: {int(ecken.sum())} Ecken, {int((bew > 1e-4).sum())} bewegt, Rand {int(rand.sum())}', flush=True)
        out.append(untermenge(dict(k, P=P, C=C, N=N), fs, f'koerper_faust_{s}', stueck='haende', kachel='haut', faust=s, griff=griff[S]))
    return out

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
    if 'KV' in T:
        at = me.attributes.new('_KV', 'FLOAT', 'POINT'); at.data.foreach_set('value', T['KV'].astype(np.float32))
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

# ---------------------------------------------------------------- Deckung: was unter einem Kleid liegt, fällt weg
# Jede Ecke jedes Teils kennt ihre nächste Körperecke (Index KV im vereinfachten Körper) und ihren Abstand über der
# Haut (KD), gepackt in das Eckmerkmal _KV = KV + KD / KD_SKALA. Jedes Kleid speichert in extras 'deckt' je Körperecke,
# wie weit über der Haut es dort liegt (mm, 0 = deckt nicht), nur wo es sich mit denselben Knochen bewegt wie die Haut
# darunter (sonst gäbe es Löcher, z. B. am Arm unter dem Mantel). Das Spiel (und die Probe) lassen ein Dreieck eines
# Teils weg, wenn an allen drei Ecken ein anderes sichtbares Kleid weiter außen liegt: so sticht nichts durch.
KD_SKALA = 0.256
DECK_MAX = 0.15
DECK_TOL = 3.0  # mm: ein Kleid einer höheren Schicht verdeckt eine Ecke, wenn es dort höchstens so viel tiefer liegt
# (in Bewegung verschieben sich die Schichten gegeneinander; die Reihenfolge der Schichten ist sicherer als der Abstand).
# Nur für Haar, Bart und Hosen (Schicht < 2), die auch über einem Kleid liegen können (langes Haar auf dem Rücken);
# Haut und Kleider ab Schicht 2 verdeckt ein Teil höherer Schicht überall, wo es über ihnen liegt.

def kv_setzen(T, kd_baum, Pk, Nk, eigen=False, haut=None):
    """KV: nächste Körperecke; KD: Höhe über der Haut (Abstand zur Körperfläche, nicht zur Ecke: die Ecken des
    vereinfachten Körpers liegen weit auseinander, der Abstand zur Ecke wäre sonst seitlich um Millimeter zu groß)."""
    pb = T['P']['basis']
    if eigen: T['KV'] = np.arange(len(pb), dtype=np.float64); return
    idx = np.array([kd_baum.find(p.tolist())[1] for p in pb])
    if haut is not None:
        kd = np.zeros(len(pb))
        for i, p in enumerate(pb):
            loc, nrm, _, dist = haut.find_nearest(Vector(p))
            if loc is not None: kd[i] = dist if (Vector(p) - loc).dot(nrm) >= 0 else 0.0
    else:
        kd = np.linalg.norm(pb - Pk[idx], axis=1)
    T['KV'] = idx + np.clip(kd, 0, KD_SKALA * 0.999) / KD_SKALA

def deckt_kodieren(q):
    m = q > 0
    return f'{len(q)}:' + base64.b64encode(np.packbits(m, bitorder='little').tobytes() + q[m].astype(np.uint8).tobytes()).decode()

def deckt_lesen(s):
    n, b = s.split(':'); n = int(n); raw = base64.b64decode(b); nb = (n + 7) // 8
    m = np.unpackbits(np.frombuffer(raw[:nb], np.uint8), bitorder='little')[:n].astype(bool)
    q = np.zeros(n, np.uint8); q[m] = np.frombuffer(raw[nb:], np.uint8); return q

BEIN_RUMPF = ('Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg')
UMSCHLUSS = 0.35  # m: so weit dürfen die waagerechten Strahlen der Umschlussprobe reichen
RAND_SICHER = 0.025  # m: so weit vom Rand eines Kleides entfernt wird seine Deckung nicht mehr verkleinert
RUND = [Vector((np.cos(a), np.sin(a), 0.0)) for a in np.radians(np.arange(0, 360, 45))]

def deckung(k, Nk, T, kanten):
    """Abstand (mm) des Teils T über jeder Körperecke entlang ihrer Normale, um einen Ring nach innen verkleinert. An
    Becken und Beinen zählt auch der Strahl waagerecht von der Körpermitte nach außen: so liegen auch die Innenseiten der
    Schenkel unter einem Rock (sonst drücken sie bei breitem Stand vorn durch)."""
    from mathutils.bvhtree import BVHTree
    Pk = k['P']['basis']; Wk = k['W']; pt = T['P']['basis']; tri = dreiecke(T['F']); Wt = T['W']
    bvh = BVHTree.FromPolygons(pt.tolist(), tri.tolist())
    dmax = T['extras'].get('deck_max', DECK_MAX); h = np.zeros(len(Pk))
    dom = Wk.argmax(1); bein = np.isin(dom, [KI[b] for b in BEIN_RUMPF])
    oben = np.isin(dom, [KI[b] for b in ('Hips', 'LeftUpLeg', 'RightUpLeg')])
    yc = Pk[bein, 1].mean() if bein.any() else 0.0
    ort = np.full((len(Pk), 3), np.nan)   # wo der Strahl das Teil getroffen hat
    def treffer(i, o, n):
        loc, _, fi, dist = bvh.ray_cast(o - n * 0.003, n, dmax + 0.003)
        if loc is None: return 0.0
        t = tri[fi]; B = baryzentrisch(np.array([loc]), pt[t[0]][None], pt[t[1]][None], pt[t[2]][None])[0]
        wg = (Wt[t] * B[:, None]).sum(0)
        # gleiche Knochen: genug gemeinsames Gewicht, oder der Hauptknochen der Haut zieht auch das Kleid (Röcke vorn
        # zwischen den Beinen hängen an beiden Oberschenkeln)
        if np.minimum(wg, Wk[i]).sum() < 0.55 and wg[dom[i]] < 0.3: return 0.0
        ort[i] = loc
        return max(0.001, dist - 0.003)
    for i in range(len(Pk)):
        o = Vector(Pk[i]); h[i] = treffer(i, o, Vector(Nk[i]))
        if not h[i] and bein[i]:
            r = Vector((Pk[i][0], Pk[i][1] - yc, 0.0))
            if r.length > 1e-4: h[i] = treffer(i, o, r.normalized())
        if not h[i] and oben[i]:
            # ringsum umschlossen (Innenseite der Schenkel unter dem Rock): alle waagerechten Strahlen treffen das Teil
            ds = []
            for v in RUND:
                loc, _, _, dist = bvh.ray_cast(o, v, UMSCHLUSS)
                if loc is None: break
                ds.append((dist, loc))
            else:
                d0, l0 = min(ds, key=lambda x: x[0]); h[i] = max(0.001, d0); ort[i] = l0
    # Am Rand des Teils um einen Ring kleiner (kleinster Wert der Nachbarn), damit nichts knapp unter dem Saum fehlt;
    # wo der Treffer weiter als RAND_SICHER vom Rand des Teils liegt, bleibt der Wert (an den Schenkeln ist ein Ring
    # einige Zentimeter breit: sonst bliebe über dem Rocksaum ein Streifen Hose stehen, der in Bewegung durchsticht)
    e = np.zeros_like(h)
    e[:] = h; np.minimum.at(e, kanten[:, 0], h[kanten[:, 1]]); np.minimum.at(e, kanten[:, 1], h[kanten[:, 0]])
    tk = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1)
    _, inv, cnt = np.unique(tk, axis=0, return_inverse=True, return_counts=True)
    rand = np.unique(tk[cnt[inv.ravel()] == 1].ravel())
    getroffen = ~np.isnan(ort[:, 0]) & (h > 0)
    if len(rand) and getroffen.any():
        from mathutils.kdtree import KDTree
        rb = KDTree(len(rand))
        for k_, v in enumerate(rand): rb.insert(pt[v].tolist(), k_)
        rb.balance()
        for i in np.nonzero(getroffen)[0]:
            if rb.find(ort[i].tolist())[2] > RAND_SICHER: e[i] = h[i]
    elif not len(rand): e[:] = h
    return deckt_kodieren(np.clip(np.round(e * 1000), 0, 255).astype(np.uint8))

def kanten_von(F):
    t = dreiecke(F); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    return np.unique(np.sort(e, 1), axis=0)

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
    k, augen = koerper_ganz(gruppe, faeuste=True)
    griff = k.pop('faust_griff')
    P = k['P']['basis']; y0 = D['G']['head'][0].y; jz = D['G']['jaw'][1].z
    schutz = GESICHT_SCHUTZ * smooth(-(P[:, 1] - y0), 0.03, 0.07) * smooth(P[:, 2], jz - 0.02, jz)
    k = vereinfachen(k, KOERPER_VERH, schutz, GESICHT_STAERKE)
    # die Fäuste reisen als Formen durch das Vereinfachen und werden dann eigene Teile (siehe faeuste)
    fk = {n: k['P'].pop(n) for n in list(k['P']) if n.startswith('F_')}
    C0 = k['C'].copy()
    tf = dict(k, P={'basis': fk['F_R:basis'] + fk['F_L:basis'] - k['P']['basis']}, extras={})
    weitere = teile_fn(gruppe, k) if teile_fn else []
    weitere = [vereinfachen(T, T.get('extras', {}).get('verh', 1.0)) for T in weitere]
    alle = [k, augen] + weitere
    if ao:
        # Körper mit Augen, dann jedes weitere Teil einzeln über dem Körper (Kleider verdecken sich nicht gegenseitig)
        kobj = [teil_objekt(T, None, formen=False) for T in (k, augen)]
        for T, (ob, c) in zip((k, augen), ao_backen(kobj)): T['C'] = c.astype(np.float64)
        for T in weitere:
            ob = teil_objekt(T, None, formen=False)
            for _, c in ao_backen([ob], samples=32): T['C'] = c.astype(np.float64)
            bpy.data.objects.remove(ob, do_unlink=True)
        for ob in kobj: bpy.data.objects.remove(ob, do_unlink=True)
        # beide Fäuste an einem Körper (ohne Augen und Kleider): die Finger beschatten einander und die Handfläche
        ob = teil_objekt(dict(tf, C=C0), None, formen=False)
        for _, c in ao_backen([ob]): Cf = c.astype(np.float64)
        bpy.data.objects.remove(ob, do_unlink=True)
    else:
        Cf = k['C']
    for T in alle: T['N'] = normalen(T)
    Nf = normalen(tf)
    # Deckung (siehe oben): Körperecken, Zuordnung jeder Ecke, Abstand jedes Kleides über der Haut
    from mathutils.kdtree import KDTree
    Pk = k['P']['basis']; Nk = k['N'] / (np.linalg.norm(k['N'], axis=1, keepdims=True) + 1e-12)
    baum = KDTree(len(Pk))
    for i, p in enumerate(Pk): baum.insert(p.tolist(), i)
    baum.balance(); kanten = kanten_von(k['F'])
    from mathutils.bvhtree import BVHTree
    haut = BVHTree.FromPolygons(Pk.tolist(), dreiecke(k['F']).tolist())
    kv_setzen(k, baum, Pk, Nk, eigen=True); kv_setzen(augen, baum, Pk, Nk)
    for T in weitere:
        kv_setzen(T, baum, Pk, Nk, haut=haut)
        T['extras']['deckt'] = deckung(k, Nk, T, kanten)
    out = aufteilen(k) + faeuste(k, fk, Cf, Nf, griff) + [augen] + weitere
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
                              export_texcoords=False, export_def_bones=False, export_materials='EXPORT', export_attributes=True)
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
    # Was die Meshy-Bibliothek nicht hat, von Hand gesetzt (tools/grund_bewegungen.py): Armbrust, Speerstoß, Segnen ...
    import grund_bewegungen as GB
    GB.alle(B, acts)
    acts['_griff'] = GB.griff_ruhe(B)
    B.animation_data_create()
    erst = bpy.data.actions[next(k for k in acts if not k.startswith('_'))]; B.animation_data.action = erst
    if hasattr(B.animation_data, 'action_slot') and erst.slots: B.animation_data.action_slot = erst.slots[0]
    auswahl([B])
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                              export_optimize_animation_size=True, export_skins=True, export_morph=False, export_yup=True,
                              export_def_bones=False, export_reset_pose_bones=True, export_anim_slide_to_zero=False)
    json.dump(acts, open(ziel_json, 'w'), indent=1, ensure_ascii=False)
    print('BEWEGUNGEN', gruppe, len(acts) - 1, os.path.getsize(ziel) // 1024, 'KB', flush=True)

# ---------------------------------------------------------------- Probebogen
PROBE_FARBEN = dict(haut=(0.62, 0.42, 0.3), stoff=(0.42, 0.3, 0.17), stoff2=(0.17, 0.25, 0.16), leder=(0.26, 0.15, 0.08),
                    eisen=(0.42, 0.43, 0.45), livree=(0.55, 0.07, 0.05), weiss=(0.8, 0.77, 0.68), haar=(0.12, 0.07, 0.04))
KACHELN = ['haut', 'leinen', 'wolle', 'leder', 'kette', 'haar', 'fell', 'metall']

def probe_kacheln():
    img = bpy.data.images.load(os.path.join(WURZEL, 'assets', 'modelle', 'grund_kacheln.png'))
    w, h = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4); n = h // 2; out = {}
    for i, nm in enumerate(KACHELN):
        r, c = i // 4, i % 4
        blk = px[h - (r + 1) * n:h - r * n, c * n:(c + 1) * n]
        im = bpy.data.images.new('k_' + nm, n, n); im.pixels.foreach_set(blk.ravel()); im.colorspace_settings.name = 'Non-Color'
        out[nm] = im
    return out

def probe_stoff(ob, kacheln, haar):
    """Material für die Probe aus den extras des Teils: Farbfach, Masken (G Borte/Brauen, B Lippen/Dunkel), Kachel."""
    name = ob.name.split('.')[0]; ex = {k: ob.get(k) for k in ('farbe', 'farben', 'kachel', 'kachel_m', 'glanz')}
    farben = json.loads(ex['farben']) if isinstance(ex['farben'], str) else (ex['farben'] or {})
    if name.startswith('koerper_augen'): basis, zweit, dritt, kach = (0.85, 0.82, 0.78), (0.22, 0.15, 0.08), (0.02, 0.02, 0.02), None
    elif name.startswith('koerper'): basis, zweit, dritt, kach = PROBE_FARBEN['haut'], haar, (0.55, 0.22, 0.2), 'haut'
    else:
        slot = ex['farbe'] or 'stoff'
        basis = tuple(farben.get('haupt', PROBE_FARBEN['stoff'])) if slot == 'eigen' else (haar if slot == 'haar' else PROBE_FARBEN.get(slot, (0.5, 0.5, 0.5)))
        zweit = tuple(farben.get('zweit', (0.65, 0.47, 0.16))); dritt = tuple(farben.get('dritt', (0.04, 0.03, 0.03))); kach = ex['kachel']
    m = bpy.data.materials.new('p_' + ob.name); m.use_nodes = True; nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(vc.outputs['Color'], sep.inputs['Color'])
    def rgb(c):
        n = nt.nodes.new('ShaderNodeRGB'); n.outputs[0].default_value = (*c[:3], 1); return n.outputs[0]
    def mix(fac, a, b_, art='MIX'):
        n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = art
        if isinstance(fac, float): n.inputs['Factor'].default_value = fac
        else: nt.links.new(fac, n.inputs['Factor'])
        nt.links.new(a, n.inputs['A']); nt.links.new(b_, n.inputs['B']); return n.outputs['Result']
    c = mix(sep.outputs['Green'], rgb(basis), rgb(zweit)); c = mix(sep.outputs['Blue'], c, rgb(dritt))
    if kach in kacheln:
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1 / (ex['kachel_m'] or 0.15),) * 3; nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        it = nt.nodes.new('ShaderNodeTexImage'); it.image = kacheln[kach]; it.projection = 'BOX'; it.projection_blend = 0.3
        nt.links.new(mp.outputs['Vector'], it.inputs['Vector'])
        ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = 0.9; ma.inputs[2].default_value = 0.55
        nt.links.new(it.outputs['Color'], ma.inputs[0])
        k3 = nt.nodes.new('ShaderNodeCombineColor')
        for i in range(3): nt.links.new(ma.outputs[0], k3.inputs[i])
        c = mix(1.0, c, k3.outputs[0], 'MULTIPLY')
    sh = nt.nodes.new('ShaderNodeCombineColor')
    for i in range(3): nt.links.new(sep.outputs['Red'], sh.inputs[i])
    c = mix(1.0, c, sh.outputs[0], 'MULTIPLY')
    nt.links.new(c, b.inputs['Base Color'])
    gl = float(ex['glanz'] or (0.8 if ex['farbe'] == 'eisen' else 0))
    b.inputs['Metallic'].default_value = gl * 0.8; b.inputs['Roughness'].default_value = 0.45 if gl > 0.5 else 0.8
    ob.data.materials.clear(); ob.data.materials.append(m)

def verdeckte_weg(objs):
    """Wie im Spiel: Dreiecke, die an allen Ecken unter einem anderen sichtbaren Kleid liegen, unsichtbar machen."""
    deck = {o.name: (deckt_lesen(o['deckt']), o.get('schicht', 2)) for o in objs if o.get('deckt')}
    unsicht = bpy.data.materials.get('unsichtbar')
    if not unsicht:
        unsicht = bpy.data.materials.new('unsichtbar'); unsicht.use_nodes = True; nt = unsicht.node_tree
        for n in list(nt.nodes):
            if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); nt.links.new(tr.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    weg_sum = 0
    for o in objs:
        at = o.data.attributes.get('_KV')
        if at is None: continue
        x = np.zeros(len(o.data.vertices), np.float32); at.data.foreach_get('value', x)
        kv = np.floor(x + 1e-4).astype(np.int64); kd = np.clip(x - kv, 0, 1) * KD_SKALA * 1000
        weg = np.zeros(len(kv), bool); sch = o.get('schicht', 0)
        for nm, (q, sm) in deck.items():
            if nm != o.name and sm > sch:
                h = q[np.clip(kv, 0, len(q) - 1)].astype(float); weg |= (h > 0) & ((h > kd - DECK_TOL) | (sch >= 2))
        if not weg.any(): continue
        o.data.materials.append(unsicht); mi = len(o.data.materials) - 1
        idx = np.array([weg[list(p.vertices)].all() for p in o.data.polygons])
        m = np.zeros(len(idx), np.int32); m[idx] = mi; o.data.polygons.foreach_set('material_index', m); weg_sum += int(idx.sum())
    print('  verdeckt weg', weg_sum, 'Flächen', flush=True)

def probe(glb, bew_glb, ziel, formen, zeilen, farben=None):
    """Rendert die Gruppe aus glb in mehreren Figuren (Liste {Formschlüssel: Wert, '_teile': [Teilnamen], '_haar': rgb})
    und Bewegungen (Liste (Spielname, Anteil)) als Bogen. Ohne '_teile' nur der Körper."""
    leeren(); sc = bpy.context.scene
    kacheln = probe_kacheln(); figs = []
    for k, fw in enumerate(formen):
        vor = set(sc.objects)
        bpy.ops.import_scene.gltf(filepath=glb)
        neu = [o for o in sc.objects if o not in vor]
        arm = next(o for o in neu if o.type == 'ARMATURE')
        meshes = [o for o in neu if o.type == 'MESH']
        vis = set(fw.get('_teile') or [])
        sichtbar = [o for o in meshes if o.name.split('.')[0] in vis]
        verdeckt = set(); plaetze = set()
        for o in sichtbar:
            verdeckt |= set((o.get('verdeckt') or '').split(',')); plaetze |= set((o.get('verdeckt_plaetze') or '').split(','))
        gezeigt = []
        fz = fw.get('_faust', '')   # Hände, die zur Faust geschlossen sind ('r', 'l', 'rl')
        for o in meshes:
            nm = o.name.split('.')[0]
            if nm.startswith('koerper'):
                f, h = o.get('faust'), o.get('hand')
                zeigen = (o.get('stueck') or nm[8:]) not in verdeckt and (f in fz if f else not (h and h in fz))
            else: zeigen = o in sichtbar and (o.get('platz') not in plaetze)
            if not zeigen: o.hide_render = True; o.hide_viewport = True; continue
            gezeigt.append(o)
            if o.data.shape_keys:
                for kb in o.data.shape_keys.key_blocks[1:]:
                    kb.slider_max = 3.0; kb.value = fw.get(kb.name, 0.0)
            probe_stoff(o, kacheln, tuple(fw.get('_haar', PROBE_FARBEN['haar'])))
        if fw.get('_deckung', True): verdeckte_weg(gezeigt)
        figs.append(arm)
    vor = set(sc.objects); vor_act = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=bew_glb)
    for o in [o for o in sc.objects if o not in vor]: bpy.data.objects.remove(o, do_unlink=True)
    acts = {a.name.split('|')[-1] if '|' in a.name else a.name: a for a in bpy.data.actions if a not in vor_act}
    for k, arm in enumerate(figs): arm.location = ((k - (len(figs) - 1) / 2) * 0.95, 0, 0)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(2.2, len(figs) * 0.95 + 0.3)
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    el = math.radians(12); co.location = (0, -12 * math.cos(el), 0.88 + 12 * math.sin(el)); co.rotation_euler = (math.pi / 2 - el, 0, 0)
    sun = bpy.data.lights.new('sonne', 'SUN'); sun.energy = 3.0; sun.angle = math.radians(12); so = bpy.data.objects.new('sonne', sun)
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
    if argv[0] == 'gruppe':      # gruppe <mann|frau|kind> <ziel.glb> [nackt] [ohne_ao] [nur=a,b,…]: mit Kleiderschrank
        import kleider
        nur = next((set(a[4:].split(',')) for a in argv[3:] if a.startswith('nur=')), None)
        fn = None if 'nackt' in argv[3:] else (lambda g, k: kleider.alle(g, k, nur))
        teile = gruppe_bauen(argv[1], fn, ao='ohne_ao' not in argv[3:])
        gruppe_ausgeben(argv[1], teile, os.path.abspath(argv[2]))
    elif argv[0] == 'bewegungen':  # bewegungen <gruppe> <ziel.glb> <ziel.json>
        bewegungen_ausgeben(argv[1], os.path.abspath(argv[2]), os.path.abspath(argv[3]))
    elif argv[0] == 'probe':     # probe <glb> <bew.glb> <ziel.png> <formen-json> <zeilen-json>
        probe(os.path.abspath(argv[1]), os.path.abspath(argv[2]), os.path.abspath(argv[3]), json.loads(argv[4]), json.loads(argv[5]))
    elif argv[0] == 'netz':      # netz <gruppe> <ziel.glb>: nur der Grundkörper, ohne Skelett (Vorlage für Meshy)
        leeren(); T = koerper_teile(argv[1]); objs = [teil_objekt(t, None, formen=False) for t in T]
        auswahl(objs); bpy.ops.export_scene.gltf(filepath=os.path.abspath(argv[2]), export_format='GLB', use_selection=True)
