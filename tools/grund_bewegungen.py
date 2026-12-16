# Eigene Bewegungen der Grundfigur (tools/grundfigur.py), von Hand gesetzt: was die Meshy-Bibliothek nicht hat
# (Armbrust anlegen und schießen, Armbrust mit dem Steigbügel spannen, Speerstoß mit Schild, Segnen, kniend Beten,
# Sägen, Hacken auf dem Feld, Graben, ruhig Stehen, Reiten mit Hieb und Stoß vom Pferd).
#
# Jede Bewegung ist eine Folge von Schlüsselhaltungen über die Zeit. Eine Haltung nennt nur, was sich ändert:
#   huefte    Drehung des Beckens (Grad um die Weltachsen: x + = nach vorn neigen, y + = zur linken Seite der Figur
#             kippen, z + = nach links drehen), huefte_ort Verschiebung in Metern (x + = nach links, y + = nach hinten,
#             z + = nach oben)
#   ruecken   Drehung des Rückens (auf die drei Wirbelknochen verteilt), hals, kopf, lschulter, rschulter wie oben
#   rhand, lhand        Lage des Handgelenks in Metern, gemessen von der Brustmitte zwischen den Schultern, in den
#                       Achsen der Brust (dreht sich mit dem Rücken); rhand_w / lhand_w gemessen vom Boden unter der
#                       Figur in Weltachsen
#   rklinge, lklinge    Richtung, in die aus der Faust heraus eine Waffe zeigt (wie im Spiel: Achse aus dem Daumen)
#   rellbogen, lellbogen  wohin der Ellbogen zeigt (Brustachsen)
#   rfuss, lfuss        Verschiebung des Fußgelenks gegenüber dem Stand in Metern (Weltachsen) oder rfuss_w / lfuss_w
#                       Lage des Fußgelenks vom Boden unter der Figur (flach steht es 0,072 hoch), rfuss_neig /
#                       lfuss_neig Neigung des Fußes (Grad um x), rzehen / lzehen Beugung der Zehen, rknie / lknie
#                       wohin das Knie zeigt
# Maße gelten für den Mann (1,75 m) und werden für Frau und Kind mit der Körpergröße umgerechnet.
# Zwischen den Haltungen läuft jeder Wert für sich auf einer monotonen Kurve (kein Überschwingen); Arme und Beine
# folgen über zweigliedrige IK, die Hände richten sich nach der Klinge. Das Ergebnis wird Bild für Bild (24 je
# Sekunde) als Drehung jedes Knochens geschlüsselt, wie die übertragenen Meshy-Bewegungen.
import math
from mathutils import Vector, Matrix, Euler

FPS = 24
# Achse aus dem Daumen der Meshy-Hand in der Ruhelage (Weltachsen); die übertragenen Meshy-Bewegungen drehen die Hand
# der Grundfigur genauso, darum zeigt auch das Spiel (src/nah3d.js) die Waffe entlang dieser Achse
DAUMEN = {'Right': Vector((-0.087, -0.626, 0.775)), 'Left': Vector((0.076, -0.636, 0.768))}
VOR, HINTEN, OBEN = Vector((0, -1, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
BRUST_MANN = Vector((0, -0.02, 1.40))
HOEHE_MANN = 1.602   # Kopfgelenk des Mannes über dem Boden

def R(x=0.0, y=0.0, z=0.0):
    return Euler((math.radians(x), math.radians(y), math.radians(z)), 'XYZ').to_matrix()

def _rahmen(a, b):
    a = a.normalized(); b = (b - a * b.dot(a)).normalized()
    return Matrix((a, b, a.cross(b))).transposed()

def _abbild(a0, b0, a1, b1):
    """Drehung, die die Richtung a0 auf a1 bringt und b0 (senkrecht dazu genommen) auf b1."""
    return _rahmen(a1, b1) @ _rahmen(a0, b0).transposed()

class Koerper:
    """Ruhelage des Skeletts B (Meshy-Knochennamen) und die Rechnung von Haltung zu Knochenlagen."""
    def __init__(self, B):
        self.B = B
        bo = B.data.bones
        self.rest = {b.name: b.matrix_local.copy() for b in bo}
        self.kopf = {b.name: b.head_local.copy() for b in bo}
        self.eltern = {b.name: (b.parent.name if b.parent else None) for b in bo}
        self.folge = sorted(self.rest, key=lambda n: len(bo[n].parent_recursive))
        self.k = self.kopf['Head'].z / HOEHE_MANN
        self.brust0 = Vector((0, BRUST_MANN.y * self.k, (self.kopf['LeftArm'].z + self.kopf['RightArm'].z) / 2))
        self.glied = {}
        for S in ('Left', 'Right'):
            for oben_, mitte, ende, art in ((f'{S}Arm', f'{S}ForeArm', f'{S}Hand', 'arm'), (f'{S}UpLeg', f'{S}Leg', f'{S}Foot', 'bein')):
                u0 = (self.kopf[mitte] - self.kopf[oben_]); f0 = (self.kopf[ende] - self.kopf[mitte])
                if art == 'arm': n0u = n0f = u0.cross(f0).normalized()
                else: n0u = u0.cross(HINTEN).normalized(); n0f = f0.cross(HINTEN).normalized()
                self.glied[oben_] = dict(a=u0.length, b=f0.length, u0=u0.normalized(), f0=f0.normalized(), n0u=n0u, n0f=n0f)
        # Hand: Länge (wie weit die Faust vor dem Gelenk sitzt) und Ruhe-Achsen
        self.hand = {}
        for S in ('Left', 'Right'):
            y0 = self.rest[f'{S}Hand'].to_3x3().col[1].normalized()
            t0 = DAUMEN[S]
            self.hand[S] = dict(t0=t0, a0=(y0 - t0 * y0.dot(t0)).normalized())

    def stellen(self, P):
        """Haltung P (ausgewertete Kanäle) -> {Knochen: Matrix im Raum des Skeletts}"""
        k = self.k; D = {}; H = {}
        g = lambda n, d=(0, 0, 0): Vector(P.get(n, d))
        D['Hips'] = R(*g('huefte'))
        H['Hips'] = self.kopf['Hips'] + g('huefte_ort') * k
        lokal = {'Spine02': R(*(g('ruecken') * 0.25)), 'Spine01': R(*(g('ruecken') * 0.35)), 'Spine': R(*(g('ruecken') * 0.40)),
                 'neck': R(*g('hals')), 'Head': R(*g('kopf')), 'head_end': Matrix.Identity(3), 'headfront': Matrix.Identity(3),
                 'LeftShoulder': R(*g('lschulter')), 'RightShoulder': R(*g('rschulter'))}
        def fk(n):
            p = self.eltern[n]
            D[n] = D[p] @ lokal.get(n, Matrix.Identity(3))
            H[n] = H[p] + D[p] @ (self.kopf[n] - self.kopf[p])
        for n in ('Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront', 'LeftShoulder', 'RightShoulder'):
            fk(n)
        Db = D['Spine']
        brust = H['Spine'] + Db @ (self.brust0 - self.kopf['Spine'])
        for S, s, aus in (('Right', 'r', Vector((-1, 0, 0))), ('Left', 'l', Vector((1, 0, 0)))):
            # Arm
            p = f'{S}Shoulder'; n = f'{S}Arm'
            D[n] = D[p]; H[n] = H[p] + D[p] @ (self.kopf[n] - self.kopf[p])
            # Ziel an der Brust oder in der Welt; wechseln die Haltungen zwischen beiden, mischt _rw/_lw (0 Brust, 1 Welt)
            w = P.get(f'_{s}w', 1.0 if f'{s}hand_w' in P else 0.0)
            Wb = brust + Db @ (Vector(P[f'{s}hand']) * k) if f'{s}hand' in P else None
            Ww = Vector(P[f'{s}hand_w']) * k if f'{s}hand_w' in P else None
            W = Ww if Wb is None else Wb if Ww is None else Wb.lerp(Ww, w)
            if W is None:
                # ohne Ziel hängt der Arm wie in der Ruhelage (mit der Brust gedreht)
                for m in (f'{S}ForeArm', f'{S}Hand'):
                    pp = self.eltern[m]; D[m] = D[pp]; H[m] = H[pp] + D[pp] @ (self.kopf[m] - self.kopf[pp])
            else:
                pol = Db @ Vector(P.get(f'{s}ellbogen', tuple(aus * 0.3 + HINTEN * 0.5 - OBEN)))
                self._ik(D, H, n, f'{S}ForeArm', f'{S}Hand', W, pol)
                kl = P.get(f'{s}klinge')
                if kl is not None:
                    t1 = ((Db @ Vector(kl)).normalized().lerp(Vector(kl).normalized(), w)).normalized()
                    f1 = (D[f'{S}ForeArm'] @ self.glied[n]['f0']).normalized()
                    a1 = f1 - t1 * f1.dot(t1)
                    if a1.length < 1e-3: a1 = D[f'{S}ForeArm'] @ self.hand[S]['a0']
                    D[f'{S}Hand'] = _abbild(self.hand[S]['a0'], self.hand[S]['t0'], a1, t1)
                else:
                    D[f'{S}Hand'] = D[f'{S}ForeArm']
            # Bein
            n = f'{S}UpLeg'
            H[n] = H['Hips'] + D['Hips'] @ (self.kopf[n] - self.kopf['Hips'])
            # Fußgelenk: Verschiebung gegenüber dem Stand, (fuss_w) Lage vom Boden unter der Figur oder (fuss_b) vom Hüftgelenk
            # in der Ruhelage aus (Reiten: die Steigbügel hängen am Sattel, nicht am Boden), Weltachsen
            if f'{s}fuss_b' in P: A = self.kopf[n] + Vector(P[f'{s}fuss_b']) * k
            elif f'{s}fuss_w' in P: A = Vector(P[f'{s}fuss_w']) * k
            else: A = self.kopf[f'{S}Foot'] + g(f'{s}fuss') * k
            gier = R(0, 0, P.get(f'{s}fuss_dreh', 0.0))
            knie = gier @ Vector(P.get(f'{s}knie', tuple(VOR + aus * 0.12)))
            self._ik(D, H, n, f'{S}Leg', f'{S}Foot', A, knie)
            D[f'{S}Foot'] = gier @ R(P.get(f'{s}fuss_neig', 0.0))
            H[f'{S}ToeBase'] = H[f'{S}Foot'] + D[f'{S}Foot'] @ (self.kopf[f'{S}ToeBase'] - self.kopf[f'{S}Foot'])
            D[f'{S}ToeBase'] = D[f'{S}Foot'] @ R(P.get(f'{s}zehen', 0.0))
        M = {}
        for n in self.folge:
            M[n] = Matrix.Translation(H[n]) @ (D[n] @ self.rest[n].to_3x3()).to_4x4()
        return M

    def _ik(self, D, H, n1, n2, n3, W, pol):
        G = self.glied[n1]; a, b = G['a'], G['b']; S = H[n1]
        d = W - S; L = max(abs(a - b) + 1e-3, min((a + b) * 0.9995, d.length)); dn = d.normalized()
        x = (a * a - b * b + L * L) / (2 * L); h = math.sqrt(max(0.0, a * a - x * x))
        e = pol - dn * pol.dot(dn)
        if e.length < 1e-4: e = dn.orthogonal()
        e.normalize()
        E = S + dn * x + e * h; Wn = S + dn * L
        u1 = (E - S).normalized(); f1 = (Wn - E).normalized()
        nb = u1.cross(f1)
        n1v = nb.normalized() if nb.length > 0.05 else u1.cross(-e).normalized()
        n1f = nb.normalized() if nb.length > 0.05 else f1.cross(-e).normalized()
        D[n1] = _abbild(G['u0'], G['n0u'], u1, n1v)
        H[n2] = E; D[n2] = _abbild(G['f0'], G['n0f'], f1, n1f)
        H[n3] = Wn

# ---------------------------------------------------------------- Kurven
def _monoton(ts, ys, t):
    """Monotone kubische Kurve (Fritsch-Carlson) durch (ts, ys) an der Stelle t; ys Zahlen."""
    n = len(ts)
    if t <= ts[0]: return ys[0]
    if t >= ts[-1]: return ys[-1]
    i = max(j for j in range(n - 1) if ts[j] <= t)
    h = [ts[j + 1] - ts[j] for j in range(n - 1)]
    s = [(ys[j + 1] - ys[j]) / h[j] if h[j] > 0 else 0.0 for j in range(n - 1)]
    def m(j):
        if j == 0 or j == n - 1: return 0.0
        if s[j - 1] * s[j] <= 0: return 0.0
        w1, w2 = 2 * h[j] + h[j - 1], h[j] + 2 * h[j - 1]
        return (w1 + w2) / (w1 / s[j - 1] + w2 / s[j])
    x = (t - ts[i]) / h[i]; m0, m1 = m(i) * h[i], m(i + 1) * h[i]
    h00 = 2 * x ** 3 - 3 * x ** 2 + 1; h10 = x ** 3 - 2 * x ** 2 + x; h01 = -2 * x ** 3 + 3 * x ** 2; h11 = x ** 3 - x ** 2
    return h00 * ys[i] + h10 * m0 + h01 * ys[i + 1] + h11 * m1

def auswerten(keys, t, dauer, schleife):
    """keys: [(Zeit, {Kanal: Wert})]; Wert Zahl oder Tupel. Jeder Kanal läuft zwischen den Haltungen, die ihn nennen."""
    kan = {}
    for tk, P in keys:
        # Gewicht Brust/Welt der Handziele, Klinge im selben Bezug wie das Ziel derselben Haltung
        P = dict(P)
        for s in 'rl':
            if f'{s}hand_w' in P: P[f'_{s}w'] = 1.0
            elif f'{s}hand' in P: P[f'_{s}w'] = 0.0
        for c, v in P.items(): kan.setdefault(c, []).append((tk, v))
    out = {}
    for c, pts in kan.items():
        if schleife:
            # Schleife: die Haltung am Ende gleicht der am Anfang; links und rechts je zwei Haltungen herumführen
            pts = [p for p in pts if p[0] < dauer - 1e-6] or pts[:1]
            pts = [(tk - dauer, v) for tk, v in pts[-2:]] + pts + [(tk + dauer, v) for tk, v in pts[:2]]
            pts = [p for i, p in enumerate(pts) if i == 0 or p[0] > pts[i - 1][0] + 1e-6]
        ts = [p[0] for p in pts]
        if isinstance(pts[0][1], (int, float)): out[c] = _monoton(ts, [p[1] for p in pts], t)
        else: out[c] = tuple(_monoton(ts, [p[1][i] for p in pts], t) for i in range(len(pts[0][1])))
    return out

def schluesseln(K, name, keys, dauer, schleife, zusatz=None):
    """Bewegung als Aktion name auf das Skelett K.B: Bild für Bild Drehung jedes Knochens, Lage der Hüfte."""
    import bpy
    B = K.B
    for pb in B.pose.bones: pb.rotation_mode = 'QUATERNION'
    B.animation_data_create()
    act = bpy.data.actions.new(name); B.animation_data.action = act
    n = max(1, round(dauer * FPS))
    for i in range(n + 1):
        t = dauer * i / n
        P = auswerten(keys, t, dauer, schleife)
        if zusatz: zusatz(P, t)
        M = K.stellen(P)
        for bn in K.folge:
            par = K.eltern[bn]
            rest = K.rest[bn]
            rr = (K.rest[par].inverted() @ rest) if par else rest
            basis = rr.inverted() @ (M[par].inverted() if par else Matrix.Identity(4)) @ M[bn]
            loc, rot, _ = basis.decompose()
            pb = B.pose.bones[bn]
            pb.rotation_quaternion = rot; pb.keyframe_insert('rotation_quaternion', frame=i)
            if not par: pb.location = loc; pb.keyframe_insert('location', frame=i)
    B.animation_data.action = None
    act.use_fake_user = True
    return act

# ---------------------------------------------------------------- Bewegungen
# Grundstand: Füße schulterbreit, Knie locker; Werte, die alle Haltungen teilen, stehen in den Bewegungen selbst.
def _atem(amp=1.2, hz=0.25):
    def f(P, t):
        r = P.get('ruecken', (0.0, 0.0, 0.0)); w = math.sin(2 * math.pi * hz * t) * amp
        P['ruecken'] = (r[0] - w * 0.5, r[1], r[2]); P['kopf'] = tuple(P.get('kopf', (0.0, 0.0, 0.0)))
    return f

# Füße stehen in den Bewegungen mit fuss_w (Fußgelenk vom Boden unter der Figur; flach 0,072 hoch), Hände meist mit
# hand_w (Handgelenk in der Welt), damit eine Waffe genau nach vorn zeigt, auch wenn Hüfte und Brust gedreht sind.
FLACH = 0.072

def _stand(l=(0.12, -0.10), r=(-0.12, 0.10), ld=0, rd=0):
    return dict(lfuss_w=(l[0], l[1], FLACH), rfuss_w=(r[0], r[1], FLACH), lfuss_dreh=ld, rfuss_dreh=rd)

def armbrust_schuss():
    """Armbrust von der Hüfte an die Wange, zielen, abdrücken (Rückstoß), nachhalten und wieder senken. Schuss bei 0,55.
    Schräg gestellt (linker Fuß vor, rechte Schulter zurück), die Armbrust zeigt genau nach vorn."""
    stand = dict(_stand((0.11, -0.14), (-0.15, 0.13), ld=-10, rd=-40), huefte=(2, 0, -22), huefte_ort=(0, 0.01, -0.03))
    tief = dict(stand, ruecken=(4, 0, -10), hals=(0, 0, 8), kopf=(4, 0, 18),
                rhand_w=(-0.17, -0.06, 1.04), rklinge=(0, -1, 0.12), rellbogen=(-1, 0.6, -0.4),
                lhand_w=(-0.04, -0.40, 1.08), lklinge=(0, -1, 0.3), lellbogen=(0.6, 0.2, -1))
    ziel = dict(stand, ruecken=(6, 0, -14), hals=(2, 0, 10), kopf=(10, -10, 24),
                rhand_w=(-0.07, -0.22, 1.44), rklinge=(0, -1, 0.02), rellbogen=(-1, 0.3, -0.7),
                lhand_w=(-0.04, -0.50, 1.41), lklinge=(0, -1, 0.1), lellbogen=(0.3, 0, -1))
    knall = dict(ziel, ruecken=(3, 0, -14), kopf=(6, -10, 24), rhand_w=(-0.07, -0.19, 1.47), lhand_w=(-0.04, -0.47, 1.46))
    keys = [(0.0, tief), (0.30, ziel), (0.53, ziel), (0.57, knall), (0.74, ziel), (1.0, tief)]
    return keys, 1.0, False

def armbrust_spannen():
    """Steigbügel-Armbrust spannen: Bug vorn auf den Boden, rechter Fuß in den Bügel, bücken, Sehne mit beiden Händen
    fassen, mit dem Rücken hochziehen bis in die Nuss, aufrichten, die Linke hält die Armbrust, die Rechte holt einen
    Bolzen aus dem Köcher an der Hüfte und legt ihn auf, wieder in die Hüfte. Wer die Armbrust trägt: STUETZE."""
    stand = dict(_stand((0.11, -0.14), (-0.15, 0.13), ld=-10, rd=-40), huefte=(2, 0, -22), huefte_ort=(0, 0.01, -0.03))
    bereit = dict(stand, ruecken=(4, 0, -10), hals=(0, 0, 8), kopf=(4, 0, 18),
                  rhand_w=(-0.17, -0.06, 1.04), rklinge=(0, -1, 0.12), rellbogen=(-1, 0.6, -0.4),
                  lhand_w=(-0.04, -0.40, 1.08), lklinge=(0, -1, 0.3), lellbogen=(0.6, 0.2, -1))
    # Bug auf den Boden vor dem rechten Fuß: Kolben in der Rechten auf Hüfthöhe, die Linke weiter unten am Schaft
    senken = dict(_stand((0.12, -0.06), (-0.14, 0.06), ld=-5, rd=-10), huefte=(8, 0, -4), huefte_ort=(0, 0.02, -0.04),
                  ruecken=(12, 0, 0), hals=(0, 0, 0), kopf=(12, 0, 0),
                  rhand_w=(-0.08, -0.24, 0.86), rklinge=(0, -0.3, -1), rellbogen=(-1, 0.3, -0.5),
                  lhand_w=(0.0, -0.32, 0.66), lklinge=(0, -0.3, -1), lellbogen=(1, 0.3, -0.5))
    fuss_hoch = dict(senken, rfuss_w=(-0.08, -0.24, 0.22), rfuss_neig=-10, rfuss_dreh=0, huefte_ort=(0.03, 0.03, -0.04))
    # Fuß im Bügel (vorn vor dem Leib), das Gewicht auf dem linken Bein dahinter
    drin = dict(_stand((0.13, 0.12), (-0.08, -0.30), ld=-15, rd=0), huefte=(10, 0, 0), huefte_ort=(0.03, 0.06, -0.06),
                ruecken=(14, 0, 0), kopf=(10, 0, 0), rhand_w=(-0.10, -0.34, 0.80), rklinge=(0, 0.2, -1), rellbogen=(-1, 0.3, -0.5),
                lhand_w=(-0.02, -0.37, 0.64), lklinge=(0, 0.2, -1), lellbogen=(1, 0.3, -0.5), rknie=(-0.6, -1, 0.2))
    # tief gebückt, beide Hände an der Sehne gleich über dem Bogen
    gebueckt = dict(drin, huefte=(36, 0, 0), huefte_ort=(0.03, 0.16, -0.22), ruecken=(36, 0, 0), hals=(-8, 0, 0), kopf=(-8, 0, 0),
                    rhand_w=(-0.13, -0.40, 0.36), rklinge=(1, 0, -0.2), lhand_w=(-0.01, -0.40, 0.36), lklinge=(-1, 0, -0.2),
                    rellbogen=(-1, 0.2, 0.2), lellbogen=(1, 0.2, 0.2), lknie=(0.2, -1, 0))
    gefasst = dict(gebueckt, rhand_w=(-0.12, -0.40, 0.34), lhand_w=(-0.02, -0.40, 0.34))
    # mit geraden Armen aus dem Rücken hochgezogen bis in die Nuss
    gezogen = dict(gebueckt, huefte=(22, 0, 0), huefte_ort=(0.03, 0.10, -0.12), ruecken=(22, 0, 0), hals=(-4, 0, 0), kopf=(0, 0, 0),
                   rhand_w=(-0.12, -0.36, 0.62), lhand_w=(-0.02, -0.36, 0.62))
    greifen = dict(gezogen, huefte=(14, 0, 0), huefte_ort=(0.03, 0.08, -0.10), ruecken=(14, 0, 0), kopf=(4, 0, 0),
                   lhand_w=(-0.04, -0.37, 0.72), lklinge=(0, -0.15, -1), lellbogen=(1, 0.2, -0.6),
                   rhand_w=(-0.16, -0.20, 0.80), rklinge=(0, 0.2, -1), rellbogen=(-1, 0.4, -0.3))
    # aufgerichtet, die Linke hält die Armbrust waagerecht vor dem Leib, die Rechte am Köcher hinten an der rechten Hüfte
    koecher = dict(_stand((0.12, -0.10), (-0.14, 0.10), ld=-10, rd=-25), huefte=(2, 0, -10), huefte_ort=(0, 0.01, -0.03),
                   ruecken=(4, 0, -12), hals=(0, 0, 0), kopf=(14, 0, -6),
                   rhand_w=(-0.23, 0.08, 0.90), rklinge=(0, 0.3, -1), rellbogen=(-0.6, 1, -0.2),
                   lhand_w=(-0.02, -0.36, 1.04), lklinge=(-0.2, -1, 0.1), lellbogen=(0.6, 0.2, -1))
    auflegen = dict(koecher, kopf=(22, 0, 4), rhand_w=(-0.06, -0.30, 1.12), rklinge=(0, -1, 0.1), rellbogen=(-1, 0.3, -0.6))
    keys = [(0.0, bereit), (0.30, senken), (0.46, fuss_hoch), (0.62, drin), (0.95, gebueckt), (1.10, gefasst), (1.62, gezogen),
            (1.80, gezogen), (1.94, greifen), (2.12, koecher), (2.16, koecher), (2.26, auflegen), (2.36, auflegen), (2.6, bereit)]
    return keys, 2.6, False

def speer_stoss():
    """Speer unter dem Arm, Schild (die Linke) vor der Brust: ausholen, mit Ausfallschritt zustoßen, zurück in die
    Deckung. Die Spitze zeigt geradeaus nach vorn."""
    deckung = dict(_stand((0.10, -0.18), (-0.14, 0.14), ld=-5, rd=-30), huefte=(4, 0, -15), huefte_ort=(0, 0.0, -0.06),
                   ruecken=(6, 0, -6), hals=(0, 0, 8), kopf=(0, 0, 12),
                   rhand_w=(-0.17, -0.12, 1.00), rklinge=(0, -1, 0.22), rellbogen=(-1, 0.5, -0.3),
                   lhand_w=(0.10, -0.32, 1.18), lklinge=(0, -0.2, 1), lellbogen=(1, 0, -0.8))
    ausholen = dict(deckung, huefte=(2, 0, -24), ruecken=(4, 0, -12), hals=(0, 0, 12), kopf=(0, 0, 22), huefte_ort=(0, 0.04, -0.07),
                    rhand_w=(-0.19, 0.08, 1.02), rklinge=(0, -1, 0.16), rellbogen=(-0.8, 1, -0.2))
    stoss = dict(deckung, **_stand((0.10, -0.38), (-0.14, 0.14), ld=-5, rd=-30), huefte=(10, 0, 6), huefte_ort=(0, -0.16, -0.12),
                 ruecken=(12, 0, 16), hals=(0, 0, -8), kopf=(-6, 0, -12), rhand_w=(-0.08, -0.66, 1.10), rklinge=(0, -1, 0.04),
                 rellbogen=(-1, 0.2, -0.5), lhand_w=(0.16, -0.22, 1.14), rfuss_neig=-6, rzehen=10)
    keys = [(0.0, deckung), (0.22, ausholen), (0.28, ausholen), (0.42, stoss), (0.52, stoss), (0.90, deckung)]
    return keys, 0.9, False

def segnen():
    """Der Priester hebt die Rechte (Handfläche nach vorn, Finger nach oben) und schlägt das Kreuz über die Leute
    (oben, unten, links, rechts), die Linke liegt auf der Brust."""
    ruhe = dict(ruecken=(4, 0, 0), kopf=(8, 0, 0), lhand=(0.05, -0.17, -0.16), lklinge=(0, 0, 1), lellbogen=(1, 0.3, -0.5))
    hoch = dict(ruhe, rhand=(-0.12, -0.30, 0.20), rklinge=(1, 0, 0.3), rellbogen=(-0.5, 0, -1))
    unten = dict(hoch, rhand=(-0.12, -0.32, -0.06))
    mitte = dict(hoch, rhand=(-0.12, -0.32, 0.07))
    links = dict(hoch, rhand=(0.04, -0.32, 0.07), ruecken=(4, 0, 4))
    rechts = dict(hoch, rhand=(-0.27, -0.28, 0.07), ruecken=(4, 0, -4))
    sinken = dict(ruhe, rhand=(-0.14, -0.14, -0.40), rklinge=(1, 0, 0.3), rellbogen=(-0.5, 0.5, -1))
    keys = [(0.0, sinken), (0.6, hoch), (1.0, hoch), (1.45, unten), (1.75, mitte), (2.05, links), (2.45, rechts), (2.75, rechts),
            (3.3, sinken), (4.0, sinken)]
    return keys, 4.0, True

def beten():
    """Kniend auf beiden Knien, die Hände vor der Brust gefaltet, der Kopf gesenkt; ruhiger Atem."""
    k = dict(huefte=(2, 0, 0), huefte_ort=(0, 0.03, -0.45), lfuss_w=(0.12, 0.42, 0.09), rfuss_w=(-0.12, 0.42, 0.09),
             lfuss_neig=150, rfuss_neig=150, ruecken=(6, 0, 0), hals=(10, 0, 0), kopf=(14, 0, 0),
             rhand=(-0.025, -0.24, -0.10), lhand=(0.025, -0.24, -0.10), rklinge=(0, 0.5, 1), lklinge=(0, 0.5, 1),
             rellbogen=(-1, 0.2, -1), lellbogen=(1, 0.2, -1), lknie=(0.1, -1, -0.3), rknie=(-0.1, -1, -0.3))
    k2 = dict(k, kopf=(18, 0, 0), ruecken=(8, 0, 0))
    keys = [(0.0, k), (2.0, k2), (4.0, k)]
    return keys, 4.0, True

def saegen():
    """Vorgebeugt in breitem Stand, die Linke liegt auf dem Balken, die Rechte zieht die Säge vor und zurück."""
    basis = dict(_stand((0.14, -0.20), (-0.14, 0.14), ld=-5, rd=-20), huefte=(16, 0, -8), huefte_ort=(0, 0.06, -0.08),
                 ruecken=(20, 0, -6), hals=(-6, 0, 2), kopf=(-6, 0, 4),
                 lhand_w=(0.12, -0.46, 0.70), lklinge=(-1, 0, 0), lellbogen=(1, 0.3, -0.6), rellbogen=(-0.6, 1, -0.3))
    vor = dict(basis, rhand_w=(-0.12, -0.52, 0.68), rklinge=(0, -1, -0.45), ruecken=(22, 0, -2), huefte_ort=(0, 0.04, -0.08))
    zurueck = dict(basis, rhand_w=(-0.15, -0.18, 0.84), rklinge=(0, -1, -0.45), ruecken=(18, 0, -10), huefte_ort=(0, 0.08, -0.08))
    keys = [(0.0, zurueck), (0.5, vor), (1.0, zurueck)]
    return keys, 1.0, True

def hacken_feld():
    """Feldhacke (auch Spitzhacke): die Rechte am Stielende, die Linke weiter vorn am Stiel; über die rechte Schulter
    heben, vor den Füßen in die Erde schlagen, etwas zu sich ziehen. Die Klinge beider Hände zeigt zum Blatt."""
    stand = _stand((0.12, -0.16), (-0.13, 0.12), ld=-5, rd=-15)
    oben_ = dict(stand, huefte=(2, 0, -8), huefte_ort=(0, 0.02, -0.02), ruecken=(-4, 0, -10), hals=(0, 0, 4), kopf=(10, 0, 6),
                 rhand_w=(-0.14, -0.10, 1.22), rklinge=(-0.25, 0.45, 1), lhand_w=(-0.22, 0.04, 1.53), lklinge=(-0.25, 0.45, 1),
                 rellbogen=(-1, 0.3, -0.5), lellbogen=(1, -0.2, -0.3))
    schlag = dict(stand, huefte=(16, 0, 0), huefte_ort=(0, 0.06, -0.10), ruecken=(22, 0, 0), hals=(-6, 0, 0), kopf=(-6, 0, 0),
                  rhand_w=(-0.08, -0.32, 0.86), rklinge=(0, -0.75, -0.66), lhand_w=(-0.06, -0.58, 0.63), lklinge=(0, -0.75, -0.66),
                  rellbogen=(-1, 0.4, -0.6), lellbogen=(1, 0.3, -0.6))
    ziehen = dict(schlag, rhand_w=(-0.08, -0.20, 0.88), rklinge=(0, -0.70, -0.72), lhand_w=(-0.06, -0.45, 0.63),
                  lklinge=(0, -0.70, -0.72), ruecken=(18, 0, 0), huefte_ort=(0, 0.08, -0.08))
    keys = [(0.0, ziehen), (0.50, oben_), (0.66, oben_), (0.88, schlag), (1.02, schlag), (1.40, ziehen), (1.6, ziehen)]
    return keys, 1.6, True

def graben():
    """Spaten (oder Heugabel): die Rechte oben am Griff, die Linke unten am Stiel; einstechen und mit dem Fuß
    nachtreten, hebeln, anheben und nach links werfen. Die Klinge beider Hände zeigt zum Blatt."""
    stand = _stand((0.12, -0.10), (-0.13, 0.12), ld=-5, rd=-15)
    ansetzen = dict(stand, huefte=(8, 0, -4), huefte_ort=(0, 0.03, -0.04), ruecken=(12, 0, -4), kopf=(4, 0, 0),
                    rhand_w=(-0.06, -0.30, 0.98), rklinge=(0, -0.15, -1), lhand_w=(0.01, -0.35, 0.66), lklinge=(0, -0.15, -1),
                    rellbogen=(-1, 0.4, -0.5), lellbogen=(1, 0.3, -0.8))
    treten = dict(ansetzen, rfuss_w=(-0.04, -0.40, 0.26), rfuss_neig=-4, rfuss_dreh=0, huefte_ort=(0.03, 0.02, 0.0),
                  rhand_w=(-0.06, -0.30, 0.96), lhand_w=(0.01, -0.35, 0.64))
    drin = dict(ansetzen, rfuss_w=(-0.04, -0.40, 0.12), rfuss_dreh=0, huefte_ort=(0.02, 0.03, -0.06),
                rhand_w=(-0.06, -0.31, 0.84), lhand_w=(0.01, -0.36, 0.52))
    hebeln = dict(stand, huefte=(20, 0, -6), huefte_ort=(0, 0.08, -0.14), ruecken=(24, 0, -6), kopf=(-6, 0, 0),
                  rhand_w=(-0.07, -0.08, 0.74), rklinge=(0, -0.55, -0.83), lhand_w=(0.01, -0.27, 0.47), lklinge=(0, -0.55, -0.83),
                  rellbogen=(-1, 0.5, -0.5), lellbogen=(1, 0.2, -0.8))
    heben = dict(stand, huefte=(10, 0, -10), huefte_ort=(0, 0.05, -0.06), ruecken=(12, 0, -12), kopf=(4, 0, 0),
                 rhand_w=(-0.10, -0.12, 0.96), rklinge=(0, -0.85, -0.5), lhand_w=(0.0, -0.40, 0.80), lklinge=(0, -0.85, -0.5))
    werfen = dict(stand, huefte=(6, 0, 18), huefte_ort=(0.02, 0.03, -0.04), ruecken=(8, 0, 28), kopf=(0, 0, 8),
                  rhand_w=(0.04, -0.22, 1.00), rklinge=(0.6, -0.7, -0.2), lhand_w=(0.24, -0.40, 0.96), lklinge=(0.6, -0.7, -0.2))
    keys = [(0.0, ansetzen), (0.30, treten), (0.55, drin), (0.95, hebeln), (1.30, heben), (1.62, werfen), (1.78, werfen),
            (2.2, ansetzen)]
    return keys, 2.2, True

def stehen_ruhig():
    """Ruhig stehen (statt Meshy „Idle“, das sich umsieht und wegdreht): aufrecht, Füße hüftbreit, Knie locker, die Arme
    hängen, die Daumen vorn; das Gewicht wandert langsam von einem Bein aufs andere, der Kopf sieht ein wenig umher."""
    basis = dict(_stand((0.10, -0.03), (-0.10, 0.02), ld=8, rd=-8), huefte_ort=(0, 0, -0.012),
                 rhand=(-0.21, 0.01, -0.52), rklinge=(0, -1, -0.35), rellbogen=(-0.25, 1, 0),
                 lhand=(0.21, 0.01, -0.52), lklinge=(0, -1, -0.35), lellbogen=(0.25, 1, 0))
    # Gewicht links: Becken nach links, die rechte Seite sinkt, der Rücken gleicht aus
    links = dict(basis, huefte_ort=(0.012, 0, -0.014), huefte=(0, -1.5, 2), ruecken=(0, 1.5, -1), kopf=(0, 0, 6),
                 rhand=(-0.21, 0.0, -0.52), lhand=(0.20, 0.02, -0.52))
    rechts = dict(basis, huefte_ort=(-0.012, 0, -0.014), huefte=(0, 1.5, -2), ruecken=(0, -1.5, 1), kopf=(2, 0, -5),
                  rhand=(-0.20, 0.02, -0.52), lhand=(0.21, 0.0, -0.52))
    keys = [(0.0, links), (0.9, links), (2.0, rechts), (2.9, rechts), (4.0, links)]
    return keys, 4.0, True

# ---------------------------------------------------------------- Zu Pferd
# Das Spiel (src/render.js drawModel3d) setzt die Hüftgelenke auf den Sattelpunkt des Pferdes; die Hüfte bleibt hier in
# der Ruhelage. Oberschenkel nach vorn und außen um den Pferdeleib, Unterschenkel hängen am Bauch herab, die Fersen tief
# im Bügel, die Füße vom Hüftgelenk aus gesetzt (so passen auch Held und Heldin mit ihren anderen Maßen). Die Linke führt
# die Zügel vor dem Sattelknauf.
def _sitz(**w):
    s = dict(lfuss_b=(0.18, -0.124, -0.754), rfuss_b=(-0.18, -0.124, -0.754), lfuss_neig=-12, rfuss_neig=-12, lfuss_dreh=8, rfuss_dreh=-8,
             lknie=(0.45, -1, 0.25), rknie=(-0.45, -1, 0.25), huefte=(-2, 0, 0), ruecken=(4, 0, 0), hals=(0, 0, 0), kopf=(4, 0, 0),
             lhand_w=(0.07, -0.34, 1.10), lklinge=(0, -1, 0.6), lellbogen=(1, 0.6, -0.6))
    s.update(w)
    return s

def _wippen(a, b, dauer=1.0):
    """Schleife: a am Anfang und Ende, b in der Mitte (der Reiter federt einmal je halbem Pferdeschritt)."""
    return [(0.0, a), (dauer / 2, b), (dauer, a)], dauer, True

def reiten():
    """Im Sattel, beide Hände an den Zügeln, der Oberkörper federt leicht mit dem Pferd."""
    a = _sitz(rhand_w=(-0.07, -0.34, 1.10), rklinge=(0, -1, 0.6), rellbogen=(-1, 0.6, -0.6))
    b = dict(a, ruecken=(7, 0, 0), kopf=(1, 0, 0), huefte_ort=(0, 0.01, -0.012), lhand_w=(0.07, -0.33, 1.08), rhand_w=(-0.07, -0.33, 1.08))
    return _wippen(a, b)

# Mit der Waffe: die Rechte hält sie aufrecht neben dem Leib, die Linke die Zügel
WAFFE_HOCH = dict(rhand_w=(-0.25, -0.20, 1.12), rklinge=(-0.05, -0.35, 1), rellbogen=(-1, 0.4, -0.5))

def reiten_waffe():
    a = _sitz(**WAFFE_HOCH)
    b = dict(a, ruecken=(7, 0, 0), kopf=(1, 0, 0), huefte_ort=(0, 0.01, -0.012), lhand_w=(0.07, -0.33, 1.08), rhand_w=(-0.25, -0.19, 1.10))
    return _wippen(a, b)

def reiten_schlag():
    """Hieb vom Pferd: über die rechte Schulter ausholen, schräg nach vorn unten zur rechten Seite schlagen (wo der Feind
    zu Fuß steht), durchziehen und wieder aufrichten. Treffer bei 0,5."""
    ruhe = _sitz(**WAFFE_HOCH)
    aus = _sitz(ruecken=(-6, 4, -24), hals=(0, 0, 6), kopf=(4, 0, 18), huefte=(-4, 0, -6),
                rhand_w=(-0.20, 0.06, 1.74), rklinge=(-0.15, 0.75, 0.55), rellbogen=(-1, 0, 0.3))
    # erst seitlich hoch (nicht vor dem Gesicht vorbei), dann über die Schulter
    seite = _sitz(ruecken=(0, 2, -14), kopf=(4, 0, 10), huefte=(-3, 0, -3),
                  rhand_w=(-0.42, -0.10, 1.42), rklinge=(-0.35, 0.2, 1), rellbogen=(-1, 0.2, -0.3))
    hieb = _sitz(ruecken=(20, -12, 14), hals=(4, 0, -4), kopf=(10, -6, -10), huefte=(4, -6, 6),
                 rhand_w=(-0.46, -0.48, 0.98), rklinge=(-0.45, -0.65, -0.62), rellbogen=(-1, 0.3, -0.3))
    durch = _sitz(ruecken=(16, -10, 10), kopf=(8, -4, -6), huefte=(2, -4, 4),
                  rhand_w=(-0.36, -0.22, 0.86), rklinge=(-0.25, 0.25, -1), rellbogen=(-1, 0.5, -0.2))
    keys = [(0.0, ruhe), (0.15, seite), (0.30, aus), (0.38, aus), (0.50, hieb), (0.62, durch), (1.0, ruhe)]
    return keys, 1.0, False

def reiten_stich():
    """Stoß vom Pferd mit Speer oder Lanze: die Waffe unter dem Arm eingelegt, kurz zurück, dann mit dem ganzen Leib
    nach vorn unten stoßen. Treffer bei 0,55."""
    ein = _sitz(ruecken=(6, 0, -6), rhand_w=(-0.21, -0.04, 1.10), rklinge=(0, -1, 0.02), rellbogen=(-1, 0.6, -0.2))
    zurueck = dict(ein, ruecken=(0, 0, -12), huefte=(-5, 0, -4), rhand_w=(-0.21, 0.12, 1.14), rklinge=(0, -1, 0.06))
    stoss = _sitz(ruecken=(18, 0, 10), huefte=(4, 0, 4), kopf=(-2, 0, -4),
                  rhand_w=(-0.22, -0.62, 1.04), rklinge=(0, -1, -0.30), rellbogen=(-1, 0.3, -0.4))
    keys = [(0.0, ein), (0.30, zurueck), (0.40, zurueck), (0.55, stoss), (0.68, stoss), (1.0, ein)]
    return keys, 1.0, False

BEWEGUNGEN = {
    'armbrust_schuss': armbrust_schuss, 'armbrust_spannen': armbrust_spannen, 'speer_stoss': speer_stoss,
    'stehen_ruhig': stehen_ruhig, 'segnen': segnen, 'beten': beten, 'saegen': saegen, 'hacken_feld': hacken_feld, 'graben': graben,
    'reiten': reiten, 'reiten_waffe': reiten_waffe, 'reiten_schlag': reiten_schlag, 'reiten_stich': reiten_stich,
}
ZUSATZ = {'stehen_ruhig': _atem(1.0, 0.25), 'beten': _atem(1.5, 0.25), 'segnen': _atem(0.8, 0.25)}
# Wer die Waffe trägt, wo es nicht die rechte Hand ist: [(ab Sekunde, Träger)], Träger 'r' (rechte Faust, Klinge aus dem
# Daumen), 'l' (linke Faust) oder 'rfuss' (die Armbrust steht mit dem Bügel an den Zehen des rechten Fußes, Kolben nach oben zum
# Leib geneigt: Richtung STUETZE_AUF in den Achsen der Figur). Das Spiel (src/nah3d.js, n3Griff) zeichnet die Waffe dort.
STUETZE_AUF = (0.0, 0.15, 1.0)
STUETZE = {'armbrust_spannen': [(0.0, 'r'), (0.60, 'rfuss'), (1.94, 'l'), (2.40, 'r')]}

def griff_ruhe(B):
    """Für das Spiel (src/nah3d.js n3Griff): Handfläche (8 cm vor dem Handgelenk entlang der Hand) und Daumenachse beider
    Hände in der Ruhelage, in three.js-Achsen (Blender x, y, z als x, z, -y); k Größe gegenüber dem Mann."""
    K = Koerper(B); gl = lambda v: [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]
    out = {'k': round(K.k, 4)}
    for S, s in (('Right', 'r'), ('Left', 'l')):
        palm = K.kopf[f'{S}Hand'] + K.rest[f'{S}Hand'].to_3x3().col[1].normalized() * 0.08 * K.k
        out[s] = [gl(palm), gl(DAUMEN[S].normalized())]
    return out

def alle(B, acts, nur=None):
    """Alle eigenen Bewegungen auf das Skelett B; acts (Spielname -> {dauer, schleife}) wird ergänzt."""
    K = Koerper(B)
    for name, fn in BEWEGUNGEN.items():
        if nur and name not in nur: continue
        keys, dauer, schleife = fn()
        schluesseln(K, name, keys, dauer, schleife, ZUSATZ.get(name))
        acts[name] = {'dauer': round(dauer, 4), 'schleife': schleife}
        if name in STUETZE: acts[name]['stuetze'] = [[round(t, 3), w] for t, w in STUETZE[name]]
        print('    eigen', name, dauer, 's', flush=True)
    return acts
