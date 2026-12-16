# Kleiderschrank der Grundfigur (tools/grundfigur.py): Kleider, Rüstungen, Haare, Bärte, Hauben und Helme als Teile, die
# aus dem Körper der Gruppe selbst gebaut werden. Darum passen sie zu Mann, Frau und Kind und zu allen Formschlüsseln
# (Muskeln, Gewicht, Alter), und sie bewegen sich mit denselben Knochen.
#  - Schale: Flächen des Körpers, an glatten Feldern sauber geschnitten (Saum, Ärmel, Halsausschnitt, Haaransatz), um
#    eine Stoffdicke nach außen versetzt; am Rand schließt ein schmaler Streifen zur Haut.
#  - Röhre: Röcke, Mäntel, Kapuzen, Schleier und langes Haar als Ringe um die konvexe Hülle des Körpers je Höhe; Stoff
#    fällt nach unten (wird nicht enger), Gewichte zwischen Hüfte und Oberschenkeln oder vom nächsten Körperpunkt.
#  - Helme und Mützen aus quellen/helme (eigene Farben je Stoff), an den Kopf gesetzt.
# Eckfarbe: R Schatten, G Maske zweite Farbe (Borte, Saum), B Maske dritte Farbe, A frei. extras: platz (ein Teil je
# Platz), farbe (Farbfach: stoff, stoff2, leder, eisen, haar, livree, weiss, eigen), kachel und kachel_m (Musterkachel
# und ihre Größe in Metern), verdeckt (ganz bedeckte Körperstücke), verdeckt_plaetze (Plätze, die nicht mehr zu sehen
# sind), doppelseitig, deckt (von tools/grundfigur.py: wie weit das Teil über jeder Körperecke liegt).
import bpy, math, os
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
import grundfigur as GF

HELME = os.path.join(GF.WURZEL, 'quellen', 'helme')
KN, KI = GF.KNOCHEN, GF.KI
smooth = GF.smooth
SEITEN = ('Left', 'Right')
ARMK = {s: [s + b for b in ('Arm', 'ForeArm', 'Hand')] for s in SEITEN}
BEINK = {s: [s + b for b in ('UpLeg', 'Leg', 'Foot', 'ToeBase')] for s in SEITEN}
KACHEL_M = dict(haut=0.15, leinen=0.08, wolle=0.12, leder=0.25, kette=0.10, haar=0.12, fell=0.15, metall=0.3)

def kw(W, namen): return W[:, [KI[n] for n in namen]].sum(1)
def einheit(v): return v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-12)

def kette_param(P, pts):
    """Parameter des nächsten Punkts auf dem Linienzug pts: 0 am ersten Punkt, 1 am zweiten …; vor dem ersten Punkt und
    hinter dem letzten verlängert."""
    bd = np.full(len(P), np.inf); bt = np.zeros(len(P))
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; ab = b - a
        t = (P - a) @ ab / (ab @ ab)
        t = np.clip(t, -np.inf if i == 0 else 0, np.inf if i == len(pts) - 2 else 1)
        d = np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
        s = d < bd; bd[s] = d[s]; bt[s] = i + t[s]
    return bt

# ---------------------------------------------------------------- der Körper als Vorlage
class Koerper:
    def __init__(self, gruppe, k):
        self.gruppe = gruppe
        D = GF.gruppe_daten(gruppe); G = self.G = D['G']
        self.k = k; self.P = k['P']; P0 = self.P0 = k['P']['basis']; W = self.W = k['W']; self.C = k['C']
        self.N = einheit(GF.normalen(k)); self.tri = GF.dreiecke(k['F'])
        # Körperstücke wie GF.aufteilen (Ecken je Stück)
        st = {}
        for f in k['F']:
            st.setdefault(GF.STUECK[KN[int(W[f].sum(0).argmax())]], set()).update(f)
        self.stuecke = {n: np.array(sorted(v)) for n, v in st.items()}
        # volle Auflösung für die Hüllen
        v, _ = GF.koerper_ganz(gruppe); self.voll = v; self.vdom = np.array(KN)[v['W'].argmax(1)]
        h = lambda j: np.array(G[j][0][:]); t = lambda j: np.array(G[j][1][:])
        kopf = W[:, [KI['Head'], KI['head_end'], KI['headfront']]].sum(1) > 0.5
        hk = P0[kopf]
        L = self.L = dict(scheitel=P0[:, 2].max(), kinn=t('jaw')[2], auge=h('eye.L')[2], nase=t('levator05.L')[2],
                          mund=(h('oris05')[2] + h('oris01')[2]) / 2, hals=h('neck01')[2], schulter=h('upperarm01.L')[2],
                          taille=h('spine03')[2], huefte=h('spine05')[2], knie=h('lowerleg01.L')[2],
                          knoechel=h('foot.L')[2], kopf_y=(hk[:, 1].min() + hk[:, 1].max()) / 2 + 0.008)
        mitte = (abs(P0[:, 0]) < 0.008) & (P0[:, 2] < L['huefte']) & (P0[:, 2] > L['knie'])
        L['schritt'] = P0[mitte, 2].min() if mitte.any() else L['huefte'] - 0.09
        # Felder je Ecke
        f = self.f = {'z': P0[:, 2].copy(), 'x': P0[:, 0].copy(), 'y': P0[:, 1].copy()}
        arm = np.full(len(P0), -1.0); bein = np.full(len(P0), -1.0); aw = np.zeros(len(P0)); bw = np.zeros(len(P0))
        for S, s in (('Left', 'L'), ('Right', 'R')):
            seite = (P0[:, 0] > 0) if s == 'L' else (P0[:, 0] <= 0)
            pa = [h(f'upperarm01.{s}'), h(f'lowerarm01.{s}'), h(f'wrist.{s}'), h(f'finger3-1.{s}')]
            pb = [h(f'upperleg01.{s}'), h(f'lowerleg01.{s}'), h(f'foot.{s}'), h(f'toe3-1.{s}'), t(f'toe3-3.{s}')]
            wa = kw(W, ARMK[S]); wb = kw(W, BEINK[S])
            ta = kette_param(P0, pa); tb = kette_param(P0, pb)
            arm = np.where(seite, wa * ta + (1 - wa) * -1, arm); bein = np.where(seite, wb * tb + (1 - wb) * -1, bein)
            aw += wa; bw += wb
        f['arm'], f['bein'], f['armw'], f['beinw'] = arm, bein, aw, bw
        f['kopf'] = kw(W, ['Head', 'head_end', 'headfront', 'neck']); f['kopfw'] = kw(W, ['Head', 'head_end', 'headfront'])
        f['phia'] = np.degrees(np.abs(np.arctan2(P0[:, 0], -(P0[:, 1] - L['kopf_y']))))
        f['lippe'] = self.C[:, 2].copy()
        # Ohren: Mitte der äußersten Kopfpunkte um Augenhöhe
        xm = hk[:, 0].max(); ohr = np.full(len(P0), -10.0)
        for sg in (1, -1):
            q = hk[(sg * hk[:, 0] > xm - 0.014) & (abs(hk[:, 2] - L['auge'] + 0.012) < 0.035)]
            m = q.mean(0) if len(q) else np.array([sg * xm, L['kopf_y'], L['auge']])
            ohr = np.maximum(ohr, 1 - np.linalg.norm(P0 - m, axis=1) / 0.034)
        f['ohr'] = ohr
        krone = np.array([0, L['kopf_y'] + 0.012, L['scheitel']])
        f['krone'] = np.linalg.norm(P0 - krone, axis=1)
        # Grenzen, die ganze Körperstücke bedecken (dann kann das Spiel das Stück unter dem Kleid weglassen)
        mx = lambda feld, st: f[feld][self.stuecke[st]].max() if st in self.stuecke else 0
        mn = lambda feld, st: f[feld][self.stuecke[st]].min() if st in self.stuecke else 3
        self.arm_ende = dict(kurz=0.45, ellbogen=mx('arm', 'oberarme') + 0.03, lang=mx('arm', 'unterarme') + 0.02)
        self.bein_ende = dict(knie=mx('bein', 'oberschenkel') + 0.03, knoechel=mx('bein', 'unterschenkel') + 0.02,
                              schuh=mn('bein', 'fuesse') - 0.03)
        self.hals_w = min(0.72, mx('kopf', 'rumpf') + 0.01)
        print('  Körper', gruppe, {k_: round(float(v_), 3) for k_, v_ in L.items()}, 'Arm', {k_: round(v_, 2) for k_, v_ in self.arm_ende.items()},
              'Bein', {k_: round(v_, 2) for k_, v_ in self.bein_ende.items()}, 'Hals', round(self.hals_w, 2), flush=True)

# ---------------------------------------------------------------- Netz-Werkzeuge (Dreiecke, Merkmale je Ecke)
def netz_aus(K, felder):
    A = {'P:' + n: a for n, a in K.P.items()}
    A.update(N=K.N, W=K.W, C=K.C)
    for i, s in enumerate(felder): A[f's{i}'] = np.asarray(s, float)[:, None]
    for n, v in K.f.items(): A['f:' + n] = v[:, None]
    return dict(A=A, F=K.tri.copy())

def kompakt(M):
    used = np.unique(M['F']); n = len(next(iter(M['A'].values())))
    rm = np.full(n, -1); rm[used] = np.arange(len(used))
    return dict(A={k: v[used] for k, v in M['A'].items()}, F=rm[M['F']])

def schneiden(M, s):
    """Behält den Teil mit s <= 0; Dreiecke auf der Grenze werden genau an s = 0 geteilt (alle Merkmale linear)."""
    A, F = M['A'], M['F']; n = len(s)
    s = np.where(np.abs(s) < 1e-9, 1e-9, s); inn = s <= 0
    c = inn[F].sum(1)
    neu, cache, extra = [], {}, []
    def punkt(a, b):
        key = (a, b) if a < b else (b, a)
        if key not in cache:
            i, j = key; cache[key] = n + len(neu); neu.append((i, j, s[i] / (s[i] - s[j])))
        return cache[key]
    for tri in F[(c > 0) & (c < 3)]:
        poly = []
        for k in range(3):
            a, b = int(tri[k]), int(tri[(k + 1) % 3])
            if inn[a]: poly.append(a)
            if inn[a] != inn[b]: poly.append(punkt(a, b))
        for k in range(1, len(poly) - 1): extra.append((poly[0], poly[k], poly[k + 1]))
    if neu:
        ij = np.array([(i, j) for i, j, _ in neu]); t = np.array([t for _, _, t in neu])[:, None]
        A = {k: np.concatenate([v, v[ij[:, 0]] * (1 - t) + v[ij[:, 1]] * t]) for k, v in A.items()}
    F2 = np.concatenate([F[c == 3]] + ([np.array(extra, np.int64)] if extra else []))
    if not len(F2): raise ValueError('Schnitt lässt nichts übrig')
    return kompakt(dict(A=A, F=F2))

def raender(F):
    """Gerichtete Randkanten (a, b), wie sie in ihrem Dreieck laufen."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    key = np.minimum(e[:, 0], e[:, 1]) * 10_000_000 + np.maximum(e[:, 0], e[:, 1])
    _, inv, cnt = np.unique(key, return_inverse=True, return_counts=True)
    return e[cnt[inv] == 1]

# Schichten von innen nach außen (Körper 0): ein Teil verdeckt nur Teile tieferer Schichten (siehe deckt)
# Reihenfolge von innen nach außen (die Kettenhaube liegt mit ihrem Kragen über dem Waffenrock)
SCHICHT = dict(haar=1, bart=1, hose=1, schuhe=2, unter=2, polster=3, ruestung=4, ueber=5, unterhaube=6, guertel=6,
               mantel=7, haube=8, helm=9)

def teil(name, P, F, W, C, platz, art='kleid', **extras):
    W = GF.top4(np.asarray(W, float))
    F = [list(map(int, f)) for f in F]
    ex = dict(platz=platz, schicht=SCHICHT.get(platz, 2), **extras)
    if 'kachel' in ex and 'kachel_m' not in ex: ex['kachel_m'] = KACHEL_M.get(ex['kachel'], 0.12)
    return dict(name=name, art=art, P={k: np.asarray(v, float) for k, v in P.items()}, F=F, UV=[[(0.0, 0.0)] * len(f) for f in F],
                W=W, C=np.asarray(C, float), extras=ex)

def vereinen(name, teile, **extras):
    """Mehrere Teile (gleiche Formschlüssel) zu einem."""
    P, F, W, C, o = {k: [] for k in teile[0]['P']}, [], [], [], 0
    for T in teile:
        for k in P: P[k].append(T['P'][k])
        F += [[i + o for i in f] for f in T['F']]; W.append(T['W']); C.append(T['C']); o += len(T['W'])
    ex = {**teile[0]['extras'], **extras}
    vd = [set(T['extras'].get('verdeckt', '').split(',')) - {''} for T in teile]
    ex['verdeckt'] = ','.join(sorted(set.union(*vd))) if vd else ''
    return dict(name=name, art=teile[0]['art'], P={k: np.concatenate(v) for k, v in P.items()}, F=F,
                UV=[[(0.0, 0.0)] * len(f) for f in F], W=np.concatenate(W), C=np.concatenate(C), extras=ex)

# ---------------------------------------------------------------- Schale
def flaeche_glaetten(P, Pk, N, F, n, dmin, lam=0.5):
    """Laplace-Glättung (Randecken nur entlang des Rands), danach mindestens dmin über der Haut."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0)
    R = raender(F); rb = np.zeros(len(P), bool); rb[R.ravel()] = True
    rk = set(map(tuple, np.sort(R, 1).tolist()))
    istr = np.array([tuple(x) in rk for x in e.tolist()]) if len(rk) else np.zeros(len(e), bool)
    i = np.concatenate([e[:, 0], e[:, 1]]); j = np.concatenate([e[:, 1], e[:, 0]]); r2 = np.concatenate([istr, istr])
    ok = ~rb[i] | r2; i, j = i[ok], j[ok]
    cnt = np.bincount(i, minlength=len(P)).astype(float)[:, None]
    X = P.copy()
    for _ in range(n):
        sm = np.zeros_like(X); np.add.at(sm, i, X[j])
        X = np.where(cnt > 0, X + lam * (sm / np.maximum(cnt, 1) - X), X)
    s = ((X - Pk) * N).sum(1, keepdims=True)
    return X + N * np.maximum(0, dmin - s)

def schale(K, name, felder, d, platz, rand=True, verformen=None, borte=None, glatt=0, glatt_nach=0, runden=1, kappe=None,
           **extras):
    """Körperflächen mit allen felder(f) <= 0, um d (Zahl oder Feld) nach außen versetzt."""
    S = [fn(K.f) for fn in felder]
    dv = np.broadcast_to(np.asarray(d(K.f) if callable(d) else d, float), (len(K.P0),)).copy()
    M = netz_aus(K, S); M['A']['d'] = dv[:, None]
    if borte is not None: M['A']['g'] = np.asarray(borte(K.f), float)[:, None]
    for i in range(len(S)): M = schneiden(M, M['A'][f's{i}'][:, 0])
    A, F = M['A'], M['F']; N = einheit(A['N']); dd = A['d']
    P = {k: A['P:' + k] + N * dd for k in K.P}
    if glatt: P = {k: flaeche_glaetten(P[k], A['P:' + k], N, F, glatt, dd * 0.75) for k in P}
    if verformen:
        fv = {n[2:]: v[:, 0] for n, v in A.items() if n.startswith('f:')}
        for k in P: P[k] = P[k] + verformen(fv, P[k], N)
        # Glätten zieht gewölbte Flächen leicht nach innen: danach wieder verformen
        for _ in range(runden if glatt_nach else 0):
            P = {k: flaeche_glaetten(P[k], A['P:' + k], N, F, glatt_nach, dd * 0.75) for k in P}
            for k in P: P[k] = P[k] + verformen(fv, P[k], N)
    if kappe:  # offene Stellen schließen (z. B. Schuhspitzen), vor dem Rand
        A, F, P = kappe(K, A, F, P); N = einheit(A['N']); dd = A['d']
    W = A['W']; C = np.zeros((len(W), 4)); C[:, 0] = 1
    if 'g' in A: C[:, 1] = np.clip(A['g'][:, 0], 0, 1)
    if rand:
        R = raender(F)
        if len(R):
            vs = np.unique(R); m = len(W); oi = np.full(m, -1); ui = np.full(m, -1)
            oi[vs] = m + np.arange(len(vs)); ui[vs] = m + len(vs) + np.arange(len(vs))
            for k in P: P[k] = np.concatenate([P[k], P[k][vs], (A['P:' + k] + N * np.minimum(dd, 0.0012))[vs]])
            W = np.concatenate([W, W[vs], W[vs]])
            Cr = C[vs].copy(); Cu = C[vs].copy(); Cu[:, 0] = 0.55
            C = np.concatenate([C, Cr, Cu])
            a, b = R[:, 0], R[:, 1]
            F = np.concatenate([F, np.stack([oi[b], oi[a], ui[a]], 1), np.stack([oi[b], ui[a], ui[b]], 1)])
    # ganz bedeckte Körperstücke
    tol = 1e-3
    bedeckt = [n for n, vs in K.stuecke.items() if all((s[vs] <= tol).all() for s in S)]
    extras.setdefault('verdeckt', ','.join(sorted(bedeckt)))
    return teil(name, P, F, W, C, platz, **extras)

# ---------------------------------------------------------------- Röhre (Hülle je Höhe)
def huelle(pts):
    """Konvexe Hülle (gegen den Uhrzeigersinn), Andrew's monotone chain."""
    p = np.unique(np.round(pts, 6), axis=0)
    if len(p) < 3: return p
    p = p[np.lexsort((p[:, 1], p[:, 0]))]
    def kreuz(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for q in p:
        while len(lo) >= 2 and kreuz(lo[-2], lo[-1], q) <= 0: lo.pop()
        lo.append(q)
    for q in p[::-1]:
        while len(hi) >= 2 and kreuz(hi[-2], hi[-1], q) <= 0: hi.pop()
        hi.append(q)
    return np.array(lo[:-1] + hi[:-1])

def schwerpunkt(h):
    if len(h) < 3: return h.mean(0)
    x, y = h[:, 0], h[:, 1]; x1, y1 = np.roll(x, -1), np.roll(y, -1)
    a = x * y1 - x1 * y; A = a.sum() / 2
    if abs(A) < 1e-12: return h.mean(0)
    return np.array([((x + x1) * a).sum() / (6 * A), ((y + y1) * a).sum() / (6 * A)])

def strahl(h, c, u):
    """Abstand von c bis zur Hülle h in Richtung u (je Zeile)."""
    if len(h) < 3: return np.full(len(u), 0.02)
    p, q = h, np.roll(h, -1, axis=0); e = q - p        # Kanten
    r = np.zeros(len(u))
    for k in range(len(p)):
        # c + r u = p + s e  ->  [u, -e] [r, s]^T = p - c
        det = u[:, 0] * -e[k, 1] - u[:, 1] * -e[k, 0]
        ok = abs(det) > 1e-12
        dp = p[k] - c
        rr = np.where(ok, (dp[0] * -e[k, 1] - dp[1] * -e[k, 0]) / np.where(ok, det, 1), -1)
        ss = np.where(ok, (u[:, 0] * dp[1] - u[:, 1] * dp[0]) / np.where(ok, det, 1), -1)
        hit = ok & (rr > 0) & (ss >= -1e-9) & (ss <= 1 + 1e-9)
        r = np.where(hit, np.maximum(r, rr), r)
    return r

def glaetten1(a, n, ring):
    for _ in range(n):
        if ring: a = 0.25 * np.roll(a, 1, -1) + 0.5 * a + 0.25 * np.roll(a, -1, -1)
        else:
            b = a.copy(); b[..., 1:-1] = 0.25 * a[..., :-2] + 0.5 * a[..., 1:-1] + 0.25 * a[..., 2:]; a = b
    return a

def roehre(K, name, z_oben, z_unten, d, platz, *, n_winkel=32, schritt=0.03, aus=('Arm', 'ForeArm', 'Hand'), nur=None,
           bogen=None, weite=0.0, haengen=True, glatt_z=0, gewichte='rock', kappe=None, oeffnung=None, borte=0.0,
           extra_d=None, **extras):
    """Ringe zwischen z_oben und z_unten um die konvexe Hülle des Körpers (ohne die Knochen aus/nur die aus nur).
    bogen=(von, bis) in Grad (0 vorn, 90 links): nur dieser Teil des Umfangs. weite: zusätzliche Weite am Saum.
    haengen: nach unten nie enger. kappe: Höhe der Spitze über dem obersten Ring (geschlossen). oeffnung(phi, z): Feld,
    > 0 wird ausgeschnitten. gewichte: 'rock' (Hüfte/Oberschenkel) oder 'naechste' (nächster Körperpunkt)."""
    V = K.voll; nz = max(2, int(round((z_oben - z_unten) / schritt)) + 1); zs = np.linspace(z_oben, z_unten, nz)
    ring = bogen is None
    phi = np.radians(np.arange(n_winkel) * 360 / n_winkel if ring else np.linspace(bogen[0], bogen[1], n_winkel))
    u = np.stack([np.sin(phi), -np.cos(phi)], 1)
    knochen = [s + a for s in SEITEN for a in aus] + [a for a in aus if a in KI]
    maske = ~np.isin(K.vdom, knochen)
    if nur: maske &= np.isin(K.vdom, nur)
    tz = (z_oben - zs) / max(1e-6, z_oben - z_unten)
    h0 = V['P']['basis'][:, 2].max(); band = max(schritt * 0.6, 0.012)
    P = {}
    for key, Pk in V['P'].items():
        hk = Pk[:, 2].max() / h0; Q = Pk[maske]
        hs, cs = [], []
        for z in zs:
            sel = abs(Q[:, 2] - z * hk) < band
            hh = huelle(Q[sel, :2]) if sel.sum() >= 3 else None
            if hh is None or len(hh) < 3: hh = hs[-1] if hs else np.array([[0.02, 0], [0, 0.02], [-0.02, 0], [0, -0.02]]) + [0, K.L['kopf_y']]
            hs.append(hh); cs.append(schwerpunkt(hh))
        cs = glaetten1(np.array(cs).T, 2, False).T
        R0 = np.array([strahl(hh, c, u) for hh, c in zip(hs, cs)])
        # glätten, aber nie in die Hülle hinein (sonst schneidet z. B. der Kragen in die Schulterwölbung)
        R = R0
        for _ in range(3):
            R = glaetten1(R, 2, ring)
            if glatt_z: R = glaetten1(R.T, glatt_z, False).T
            R = np.maximum(R, R0)
        if haengen: R = np.maximum.accumulate(R, axis=0)
        R = R + d + weite * tz[:, None] ** 1.5
        if extra_d is not None: R = R + extra_d(np.degrees(phi)[None, :], zs[:, None])
        X = cs[:, 0:1] + R * u[None, :, 0]; Y = cs[:, 1:2] + R * u[None, :, 1]; Z = np.repeat(zs[:, None] * hk, len(phi), 1)
        pos = np.stack([X, Y, Z], -1).reshape(-1, 3)
        if kappe is not None: pos = np.concatenate([pos, [[cs[0, 0], cs[0, 1], zs[0] * hk + kappe]]])
        P[key] = pos
    nw = len(phi); F = []
    for i in range(nz - 1):
        for j in range(nw if ring else nw - 1):
            j1 = (j + 1) % nw; a, b, c, e = i * nw + j, (i + 1) * nw + j, (i + 1) * nw + j1, i * nw + j1
            F += [(a, b, c), (a, c, e)]
    if kappe is not None:
        top = nz * nw
        for j in range(nw if ring else nw - 1): F.append((top, j, (j + 1) % nw))
    F = np.array(F, np.int64)
    pb = P['basis']; n = len(pb)
    # Gewichte
    # Gewichte vom nächsten Körperpunkt (Röcke: nur Hüfte und Oberschenkel), entlang Ring und Höhe geglättet
    Vb = V['P']['basis']
    wm = maske & np.isin(K.vdom, ['Hips', 'LeftUpLeg', 'RightUpLeg']) if gewichte == 'rock' else maske
    idx = np.nonzero(wm)[0]; kd = KDTree(len(idx))
    for k_, i in enumerate(idx): kd.insert(Vb[i].tolist(), k_)
    kd.balance()
    W = np.array([V['W'][idx[kd.find(p.tolist())[1]]] for p in pb])
    if gewichte == 'kopf':
        kopf = smooth(pb[:, 2], K.L['kinn'] - 0.03, K.L['kinn'] + 0.01)[:, None]
        Wk = np.zeros_like(W); Wk[:, KI['Head']] = 1; W = kopf * Wk + (1 - kopf) * W
    g = W[:nz * nw].reshape(nz, nw, -1)
    for _ in range(6 if gewichte == 'rock' else 4):
        g = glaetten1(g.transpose(0, 2, 1), 1, ring).transpose(0, 2, 1)
        g = glaetten1(g.transpose(1, 2, 0), 1, False).transpose(2, 0, 1)
    W = np.concatenate([g.reshape(-1, len(KN)), W[nz * nw:]])
    if gewichte == 'rock':   # oben ganz an der Hüfte, darunter zu vier Fünfteln an den Beinen
        a = 0.8 * (1 - smooth(pb[:, 2], K.L['huefte'] - 0.06, K.L['huefte'] + 0.02))[:, None]
        Wh = np.zeros_like(W); Wh[:, KI['Hips']] = 1; W = a * W + (1 - a) * Wh
    C = np.zeros((n, 4)); C[:, 0] = 1
    if borte: C[:, 1] = smooth(pb[:, 2], zs[-1] + borte, zs[-1] + borte * 0.55)
    T = dict(A={'P:' + k: v for k, v in P.items()}, F=F)
    T['A'].update(W=W, C=C)
    if oeffnung is not None:
        ph = np.degrees(np.abs(np.arctan2(pb[:, 0] - cs[0, 0], -(pb[:, 1] - cs[0, 1]))))
        if kappe is not None: ph[-1] = 180
        T = schneiden(T, oeffnung(ph, pb[:, 2]))
    A = T['A']
    extras.setdefault('doppelseitig', True); extras.setdefault('verdeckt', '')
    return teil(name, {k[2:]: v for k, v in A.items() if k.startswith('P:')}, T['F'], A['W'], A['C'], platz, **extras)

def kopfhuelle(K, name, z_unten, d, platz, *, gesicht=(55, None, None), hinten=0.0, kragen=0.0, **kw):
    """Kapuze, Haube, Schleier: Röhre um Kopf und Hals (oben geschlossen), mit Gesichtsöffnung (halbe Breite in Grad,
    untere und obere Kante; None = Kinn bzw. Stirn)."""
    L = K.L; zo = L['scheitel'] - 0.012
    ug = L['kinn'] - 0.012 if gesicht[1] is None else gesicht[1]; og = L['auge'] + 0.045 if gesicht[2] is None else gesicht[2]
    zc, zh, pw = (ug + og) / 2, (og - ug) / 2, gesicht[0]
    def oeff(ph, z): return 1 - ((ph / pw) ** 4 + ((z - zc) / zh) ** 4)
    def mehr(ph, z):   # Hinterkopf: Stoff fällt weiter; Kragen über den Schultern weiter
        return hinten * smooth(ph, 90, 170) * smooth(z, L['kinn'], L['auge'] + 0.04) + kragen * smooth(z, L['hals'] - 0.02, z_unten)
    kw.setdefault('aus', ('ForeArm', 'Hand')); kw.setdefault('gewichte', 'kopf')
    return roehre(K, name, zo, z_unten, d, platz, kappe=d + 0.004, oeffnung=oeff, extra_d=mehr, haengen=False, glatt_z=3,
                  schritt=0.018, **kw)

# ---------------------------------------------------------------- Felder für Schnitte
def hals(K, w=None): w = K.hals_w if w is None else w; return lambda f: f['kopf'] - w
def aermel(K, stufe):
    if stufe == 'ohne': return lambda f: f['armw'] - 0.28
    e = K.arm_ende[stufe]; return lambda f: f['arm'] - e
def ab_z(z): return lambda f: z - f['z']          # behält z >= z
def bis_z(z): return lambda f: f['z'] - z         # behält z <= z
def kein_arm(w=0.3): return lambda f: f['armw'] - w
def bein_bis(K, stufe): e = K.bein_ende[stufe] if isinstance(stufe, str) else stufe; return lambda f: f['bein'] - e
def bein_ab(t): return lambda f: t - f['bein']

def haaransatz(K, vorn=0.05, seite=0.012, hinten=0.0, ohr=True):
    """Feld <= 0 auf dem behaarten Kopf: über dem Haaransatz (je Winkel um den Kopf), nicht auf den Ohren."""
    L = K.L
    kn = [0, 35, 70, 95, 125, 180]
    zz = [L['auge'] + vorn, L['auge'] + vorn - 0.012, L['auge'] + seite, L['auge'] - 0.008 + seite * 0.3,
          L['kinn'] + 0.035 + hinten, L['kinn'] + 0.005 + hinten]
    def fn(f):
        s = np.interp(f['phia'], kn, zz) - f['z']
        return np.maximum(s, f['ohr'] * 0.05) if ohr else s
    return fn

# ---------------------------------------------------------------- Kleider
def drapieren(z0, z1, s=0.5, nb=36, dz=0.015):
    """Für Oberteile: Stoff liegt nicht in jeder Mulde des Rumpfes, sondern spannt sich über Brust, Brustmuskeln und Rücken
    und fällt von dort nach unten. Je Höhe (von z0 nach z1) und Winkel um die Rumpfmitte der größte Abstand der Schale;
    nach unten wird er je Meter höchstens um s kleiner. Punkte darunter rücken nach außen, nie nach innen."""
    def fn(fv, P, N):
        D = np.zeros_like(P); aw = fv['armw']
        m = (aw < 0.5) & (P[:, 2] <= z0 + 0.02) & (P[:, 2] >= z1 - 0.02)
        if m.sum() < 30: return D
        idx = np.nonzero(m)[0]; Q = P[idx]; rumpf = aw[idx] < 0.2
        zs = np.arange(z0, z1 - 1e-9, -dz); nz = len(zs); cs = []; hs = []
        for z in zs:
            sel = rumpf & (abs(Q[:, 2] - z) < dz)
            hh = huelle(Q[sel, :2]) if sel.sum() >= 3 else None
            hs.append(hh if hh is not None and len(hh) >= 3 else None)
            cs.append(schwerpunkt(hh) if hs[-1] is not None else (cs[-1] if cs else Q[rumpf, :2].mean(0)))
        cs = glaetten1(np.array(cs).T, 2, False).T
        zi = np.clip((z0 - Q[:, 2]) / dz, 0, nz - 1); ii = np.arange(nz)
        c = np.stack([np.interp(zi, ii, cs[:, 0]), np.interp(zi, ii, cs[:, 1])], 1)
        v = Q[:, :2] - c; r = np.linalg.norm(v, axis=1) + 1e-9
        bi = ((np.arctan2(v[:, 1], v[:, 0]) + np.pi) / (2 * np.pi) * nb) % nb
        R = np.zeros((nz, nb))
        np.maximum.at(R, (np.round(zi).astype(int), np.floor(bi).astype(int) % nb), np.where(rumpf, r, 0))
        for i in range(nz):   # leere Fächer aus den Nachbarn füllen
            voll = R[i] > 0
            if voll.sum() >= 2 and not voll.all():
                k = np.nonzero(voll)[0]; R[i] = np.interp(np.arange(nb), k, R[i, k], period=nb)
        # Stoff spannt sich über Mulden (zwischen den Brüsten, am Rückgrat): Abstand bis zur konvexen Hülle der Scheibe
        dirs = np.stack([np.cos(np.arange(nb) * 2 * np.pi / nb - np.pi), np.sin(np.arange(nb) * 2 * np.pi / nb - np.pi)], 1)
        for i, hh in enumerate(hs):
            if hh is None: continue
            e = np.roll(hh, -1, 0) - hh; n = np.stack([e[:, 1], -e[:, 0]], 1)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            ab = ((hh - cs[i]) * n).sum(1); nd = dirs @ n.T
            if (ab <= 0).any(): continue   # Mitte liegt nicht in der Hülle
            t = np.where(nd > 1e-6, ab[None, :] / np.maximum(nd, 1e-6), np.inf).min(1)
            R[i] = np.maximum(R[i], np.where(np.isfinite(t), t, 0))
        for i in range(1, nz): R[i] = np.maximum(R[i], R[i - 1] - s * dz)   # fallen statt einsinken
        R = glaetten1(R, 1, True)
        b0 = np.floor(bi).astype(int) % nb; b1 = (b0 + 1) % nb; fb = bi - np.floor(bi)
        z0i = np.floor(zi).astype(int); z1i = np.minimum(z0i + 1, nz - 1); fz = zi - z0i
        Rt = ((R[z0i, b0] * (1 - fb) + R[z0i, b1] * fb) * (1 - fz) + (R[z1i, b0] * (1 - fb) + R[z1i, b1] * fb) * fz)
        w = (1 - smooth(aw[idx], 0.2, 0.5)) * smooth(Q[:, 2], z1 - 0.02, z1 + 0.02) * (1 - smooth(Q[:, 2], z0 - 0.02, z0 + 0.02))
        D[idx, :2] = (np.maximum(0, Rt - r) * w / r)[:, None] * v
        return D
    return fn

def oberteil(K, name, aermel_stufe, d, rock_bis, rock_d, platz, weite=0.03, hals_w=None, borte=0.0, aermel_d=None, glatt=3, **ex):
    L = K.L; zj = L['huefte']
    dd = d if aermel_d is None else (lambda f: d + aermel_d * smooth(f['arm'], 0.8, 1.9))
    oben = schale(K, name + '_oben', [hals(K, hals_w), aermel(K, aermel_stufe), ab_z(zj)], dd, platz,
                  borte=(lambda f: smooth(f['arm'], K.arm_ende[aermel_stufe] - 0.06, K.arm_ende[aermel_stufe] - 0.02))
                  if borte and aermel_stufe != 'ohne' else None, glatt=glatt,
                  verformen=drapieren(L['schulter'] - 0.03, zj), **ex)
    teile = [oben]
    if rock_bis is not None:
        teile.append(roehre(K, name + '_rock', zj + 0.04, rock_bis, rock_d, platz, weite=weite, borte=borte, **ex))
    return vereinen(name, teile)

def guertel(K, name, d, platz='guertel', **ex):
    z = K.L['huefte'] + 0.045
    return roehre(K, name, z + 0.017, z - 0.017, d, platz, schritt=0.017, haengen=False, farbe=ex.pop('farbe', 'leder'),
                  kachel=ex.pop('kachel', 'leder'), doppelseitig=False, **ex)

def hose(K, name, d, bis='knoechel', **ex):
    return schale(K, name, [bis_z(K.L['huefte'] + 0.06), bein_bis(K, bis), kein_arm()], d, 'hose', glatt=2, **ex)

def zehenkappe(schnitt, ringe=5, extra=0.0015):
    """Für Schuhe: schließt die vorderen Öffnungen der Schale (vor den Zehen bei bein = schnitt abgeschnitten) mit einer
    Kappe über die konvexe Hülle von Zehen und Vorderfuß, rund wie ein genähter Lederschuh. Jede Ecke der Kappe liegt dort,
    wo ein Strahl von der Fußachse die Hülle trifft: diese Zentralprojektion auf eine konvexe Fläche faltet nie (die Zehen
    selbst auf die Hülle zu heben dagegen schon, weil sie im Körpernetz getrennte Röhren sind)."""
    def fn(K, A, F, P):
        import bmesh
        from mathutils.bvhtree import BVHTree
        nxt = {}
        for a, b in raender(F): nxt.setdefault(int(a), int(b))
        schleifen, gesehen = [], set()
        for s0 in list(nxt):
            lp, c = [], s0
            while c not in gesehen and c in nxt: gesehen.add(c); lp.append(c); c = nxt[c]
            if len(lp) >= 3 and c == s0: schleifen.append(np.array(lp))
        bein = A['f:bein'][:, 0]; kb, kx = K.f['bein'], K.f['x']
        vorn = [lp for lp in schleifen if abs(bein[lp].mean() - schnitt) < 0.03]
        neuA = {key: [] for key in A}; neuP = {k: [] for k in P}; neuF = []; o = len(A['W']); fehl = 0
        for lp in vorn:
            nl = len(lp); sg = np.sign(A['f:x'][lp, 0].mean())
            zone = np.nonzero((sg * kx > 0) & (kb >= schnitt - 0.12))[0]; ti = zone[np.argmax(kb[zone])]
            dm = float(A['d'][lp, 0].mean()) + extra
            ts = [j / (ringe + 1) for j in range(1, ringe + 1)]
            for key, v in A.items():  # Merkmale: von der Öffnung zur Spitze überblenden
                lo = v[lp]
                if key.startswith('P:'): tv = K.P[key[2:]][ti][None]
                elif key == 'W': tv = K.W[ti][None]
                elif key.startswith('f:'): tv = np.array([[K.f[key[2:]][ti]]])
                else: tv = lo.mean(0, keepdims=True)
                neuA[key] += [(1 - t) * lo + t * tv for t in ts] + [tv]
            for k in P:
                Pk = K.P[k]; Lp = P[k][lp]; c0 = Lp.mean(0)
                r = Pk[ti] - c0; tip = Pk[ti] + r / np.linalg.norm(r) * dm
                pts = np.concatenate([Pk[zone] + K.N[zone] * dm, Lp, tip[None]])
                bm = bmesh.new()
                for p in pts: bm.verts.new(p.tolist())
                bmesh.ops.convex_hull(bm, input=bm.verts[:])
                for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
                bvh = BVHTree.FromBMesh(bm); bm.free()
                tin = c0 + (tip - c0) * 0.96; ring = []
                for t in ts:
                    c = c0 + (tin - c0) * t; g = (1 - t) * Lp + t * tip
                    for i in range(nl):
                        u = g[i] - c; L = np.linalg.norm(u)
                        hit = bvh.ray_cast(Vector(c.tolist()), Vector((u / L).tolist()), 1.0) if L > 1e-7 else (None,)
                        if hit[0] is None: fehl += 1
                        ring.append(np.array(hit[0]) if hit[0] is not None else g[i])
                neuP[k] += [np.array(ring), tip[None]]
            prev = lp
            for j in range(ringe):
                cur = o + j * nl + np.arange(nl)
                for i in range(nl):
                    i2 = (i + 1) % nl; neuF += [(prev[i2], prev[i], cur[i]), (prev[i2], cur[i], cur[i2])]
                prev = cur
            T = o + ringe * nl
            neuF += [(prev[(i + 1) % nl], prev[i], T) for i in range(nl)]
            o = T + 1
        if fehl: print('    Zehenkappe: Strahlen ohne Treffer', fehl, flush=True)
        if not vorn: return A, F, P
        A = {key: np.concatenate([A[key]] + neuA[key]) for key in A}
        P = {k: np.concatenate([P[k]] + neuP[k]) for k in P}
        return A, np.concatenate([F, np.array(neuF, np.int64)]), P
    return fn

def schuhe(K, name, ab, d, **ex):
    # Schale bis vor die Zehen, vorn eine runde Kappe (keine Zehen, wie ein genähter Lederschuh)
    schnitt = 2.75
    return schale(K, name, [bein_ab(ab), kein_arm(), lambda f: f['bein'] - schnitt], d, 'schuhe', glatt=6,
                  kappe=zehenkappe(schnitt), **ex)

def haar_schale(K, name, ansatz, volumen=0.007, extra=(), **ex):
    L = K.L; fa = ansatz
    def dicke(f):
        s = fa(f)
        return (0.0025 + volumen * smooth(f['z'], L['auge'] + 0.01, L['scheitel'] - 0.02)) * (0.3 + 0.7 * smooth(-s, 0, 0.022))
    return schale(K, name, [fa, *extra], dicke, 'haar', farbe='haar', kachel='haar', glatt=2, **ex)

def haar_vorhang(K, name, z_unten, d=0.012, bogen=(62, 298), **ex):
    L = K.L
    ex.setdefault('n_winkel', 24)
    return roehre(K, name, L['auge'] + 0.01, z_unten, d, 'haar', bogen=bogen, aus=('Arm', 'ForeArm', 'Hand'),
                  gewichte='kopf', schritt=0.02, farbe='haar', kachel='haar', **ex)

def bart(K, name, art):
    L = K.L
    if art == 'schnurrbart':
        unten = lambda f: L['mund'] + 0.004 - 0.016 * smooth(f['phia'], 18, 34) - f['z']
        felder = [lambda f: f['z'] - (L['nase'] - 0.003), unten, lambda f: (f['phia'] - 36) / 100, lambda f: f['lippe'] - 0.3]
        return schale(K, name, felder, 0.0035, 'bart', farbe='haar', kachel='haar', verdeckt='')
    oben = lambda f: f['z'] - np.interp(f['phia'], [0, 20, 45, 80, 100], [L['nase'] - 0.004, L['mund'] + 0.012, L['mund'] + 0.03,
                                                                        L['auge'] - 0.022, L['auge'] - 0.012])
    unten = lambda f: np.interp(f['phia'], [0, 50, 85, 100], [L['kinn'] - 0.032, L['kinn'] - 0.02, L['mund'] - 0.012,
                                                             L['auge'] - 0.035]) - f['z']
    felder = [oben, unten, lambda f: (f['phia'] - 100) / 100, lambda f: f['lippe'] - 0.3]
    if art == 'kurz':
        return schale(K, name, felder, 0.003, 'bart', farbe='haar', kachel='haar', verdeckt='', verh=0.5)
    lang = 0.03 if art == 'voll' else 0.06
    def dicke(f):
        kinn = smooth(L['mund'] - 0.005 - f['z'], 0, 0.03) * smooth(-f['phia'], -70, -20)
        return 0.004 + 0.009 * kinn
    def verformen(f, P, N):  # Kinnbart nach unten und etwas nach vorn
        w = smooth(L['mund'] - 0.008 - f['z'], 0, 0.028) * smooth(-f['phia'], -60, -15)
        return np.stack([np.zeros_like(w), -0.25 * lang * w, -lang * w], 1)
    return schale(K, name, felder, dicke, 'bart', verformen=verformen, farbe='haar', kachel='haar', verdeckt='', verh=0.5)

# ---------------------------------------------------------------- Helme und Mützen
def helm(K, name, weite=1.0, z_extra=0.0):
    path = os.path.join(HELME, name + '.glb')
    vor = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    neu = [o for o in bpy.context.scene.objects if o not in vor]
    hobjs = [o for o in neu if o.type == 'MESH']; andere = [o.name for o in neu if o.type != 'MESH']
    for o in hobjs: o.parent = None
    GF.auswahl(hobjs); bpy.ops.object.join(); hm = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = hm.data; n = len(me.vertices)
    co = np.zeros(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    F = [list(p.vertices) for p in me.polygons]; mi = [p.material_index for p in me.polygons]
    mats = []
    for m in me.materials:
        b = next((nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
        col = np.array(b.inputs['Base Color'].default_value[:3]) if b else np.array([0.3, 0.3, 0.3])
        met = float(b.inputs['Metallic'].default_value) if b else 0.0
        mats.append((m.name.split('.')[0] if m else 'x', col, met))
    for nm in andere:
        if nm in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[nm], do_unlink=True)
    bpy.data.objects.remove(hm, do_unlink=True)
    # Stoffe in Gruppen: Hauptstoff, zweiter (G), dunkel (B); innerhalb einer Familie Helligkeit im Schatten (R)
    zahl = {}
    for i in mi: zahl[i] = zahl.get(i, 0) + 1
    fam = {}
    for i, (nm, col, met) in enumerate(mats): fam.setdefault(nm.split('_')[0], []).append(i)
    lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] + 1e-4
    reihe = sorted((f for f in fam if f != 'dunkel'), key=lambda f: -sum(zahl.get(i, 0) for i in fam[f]))
    farben, gruppe_von, r_von = {}, {}, {}
    for rang, fm in enumerate(reihe):
        g = 'haupt' if rang == 0 else 'zweit'
        ref = max(fam[fm], key=lambda i: lum(mats[i][1]))
        if g not in farben: farben[g] = mats[ref][1]
        for i in fam[fm]: gruppe_von[i] = g; r_von[i] = lum(mats[i][1]) / lum(farben[g])
    for i in fam.get('dunkel', []): gruppe_von[i] = 'dritt'; r_von[i] = 1.0; farben['dritt'] = mats[i][1]
    C = np.zeros((n, 4)); C[:, 0] = 1
    for f, i in zip(F, mi):
        g = gruppe_von.get(i, 'haupt'); C[f, 0] = min(1.0, r_von.get(i, 1.0))
        C[f, 1] = 1.0 if g == 'zweit' else 0.0; C[f, 2] = 1.0 if g == 'dritt' else 0.0
    glanz = max((mats[i][2] for i in range(len(mats))), default=0)
    # an den Kopf: wie helm_setzen in tools/nah3d_export.py, für jede Form mit ihrem Kopf
    kopf = K.f['kopfw'] > 0.5; P = {}
    for key, Pk in K.P.items():
        q = Pk[kopf]; lo, hi = q.min(0), q.max(0)
        size = max(hi[0] - lo[0], hi[1] - lo[1]); k = size * weite / 0.25
        top = hi[2] + 0.02 + z_extra; bottom = lo[2] + (hi[2] - lo[2]) * 0.08; kz = (top - bottom) / 0.32
        P[key] = np.stack([(lo[0] + hi[0]) / 2 + co[:, 0] * k, (lo[1] + hi[1]) / 2 + co[:, 1] * k, bottom + co[:, 2] * kz], 1)
    W = np.zeros((n, len(KN))); W[:, KI['Head']] = 1
    ex = dict(farbe='eigen', farben={g: [round(float(x), 4) for x in c] for g, c in farben.items()}, glanz=round(glanz, 2),
              kachel='metall' if glanz > 0.5 else 'wolle', verdeckt='', verdeckt_plaetze='haube' if name != 'kaeppchen' else '')
    if n > 1400: ex['verh'] = 1200 / n
    return teil('helm_' + name, P, F, W, C, 'helm', art='helm', **ex)

HELM_WEITE = dict(nasal=1.12, spangen=1.12, spitz=1.12, topf=1.06, turban=1.04, kolpak=1.02, sueveg=1.02, kaeppchen=1.0,
                  turban_zivil=1.04, wollmuetze=1.02, pelzmuetze=1.02)

# ---------------------------------------------------------------- der ganze Schrank
def alle(gruppe, k, nur=None):
    """Alle Teile der Gruppe; nur: Menge von Teilnamen (zum Ausprobieren)."""
    K = Koerper(gruppe, k); L = K.L
    kind = gruppe == 'kind'; frau = gruppe == 'frau'
    out = []
    def neu(fn, *a, **kw):
        if nur is not None and (('helm_' + a[1]) if fn is helm else a[1]) not in nur: return
        try:
            T = fn(*a, **kw); out.append(T)
            print('   +', T['name'], len(T['W']), 'Ecken', T['extras'].get('verdeckt', ''), flush=True)
        except Exception as e:
            import traceback; traceback.print_exc(); print('   ! Fehler', a[1] if len(a) > 1 else fn.__name__, e, flush=True)
    knie, wade, knoechel = L['knie'] + 0.02, (L['knie'] + L['knoechel']) / 2, L['knoechel'] + 0.03
    # Unterkleidung und Kleider (Schicht 1)
    neu(oberteil, K, 'tunika', 'lang', 0.005, knie, 0.008, 'unter', farbe='stoff', kachel='leinen', borte=0.035)
    neu(oberteil, K, 'tunika_kurz', 'ellbogen', 0.005, knie + 0.06, 0.008, 'unter', farbe='stoff', kachel='leinen', borte=0.03)
    neu(oberteil, K, 'kittel', 'lang', 0.006, (L['huefte'] + knie) / 2 - 0.04, 0.009, 'unter', farbe='stoff', kachel='wolle', weite=0.02)
    neu(oberteil, K, 'kleid', 'lang', 0.005, L['knoechel'] + 0.015, 0.008, 'unter', weite=0.11, farbe='stoff', kachel='wolle', borte=0.05)
    neu(oberteil, K, 'kutte', 'lang', 0.008, L['knoechel'] + 0.02, 0.012, 'unter', weite=0.09, aermel_d=0.035,
        farbe='stoff', kachel='wolle', hals_w=K.hals_w)
    neu(hose, K, 'beinlinge', 0.003, farbe='stoff2', kachel='wolle')
    neu(hose, K, 'bruche', 0.003, bis='knie', farbe='weiss', kachel='leinen')
    neu(schuhe, K, 'schuhe', K.bein_ende['schuh'], 0.008, farbe='leder', kachel='leder')
    neu(schuhe, K, 'stiefel', 1.45, 0.011, farbe='leder', kachel='leder')
    # Rüstung (Schicht 2 und 3)
    neu(oberteil, K, 'gambeson', 'lang', 0.011, (L['huefte'] + knie) / 2 - 0.02, 0.016, 'polster', farbe='stoff', kachel='leinen', weite=0.01, glatt=4)
    neu(oberteil, K, 'kettenhemd', 'lang', 0.016, knie + 0.01, 0.022, 'ruestung', farbe='eisen', kachel='kette', weite=0.02, glatt=5)
    neu(oberteil, K, 'kettenhemd_kurz', 'ellbogen', 0.016, (L['huefte'] + knie) / 2, 0.022, 'ruestung', farbe='eisen', kachel='kette', weite=0.01, glatt=5)
    neu(hose, K, 'kettenbeinlinge', 0.006, bis=K.bein_ende['knoechel'], farbe='eisen', kachel='kette')
    neu(oberteil, K, 'waffenrock', 'ohne', 0.024, wade + 0.04, 0.03, 'ueber', farbe='livree', kachel='leinen', weite=0.06, borte=0.04, glatt=8)
    neu(oberteil, K, 'lederwams', 'kurz', 0.02, (L['huefte'] + knie) / 2 + 0.03, 0.026, 'ueber', farbe='leder', kachel='leder', weite=0.01, glatt=6)
    # Mantel über Schultern und Rücken, die Arme bleiben davor frei
    neu(roehre, K, 'mantel', L['hals'] - 0.012, knie - 0.08, 0.03, 'mantel', bogen=(98, 262), gewichte='naechste',
        weite=0.05, n_winkel=24, farbe='stoff2', kachel='wolle', borte=0.03)
    # weit genug, dass sie auch über einem weiten Kleid liegt
    neu(roehre, K, 'schuerze', L['huefte'] + 0.03, knie - 0.1, 0.025, 'ueber', bogen=(-62, 62), n_winkel=14,
        farbe='weiss', kachel='leinen', weite=0.08)
    neu(guertel, K, 'guertel', 0.016)
    neu(guertel, K, 'guertel_ruestung', 0.036)
    neu(guertel, K, 'strick', 0.018, farbe='weiss', kachel='leinen')
    # Kopfbedeckungen aus Stoff
    neu(kopfhuelle, K, 'gugel', L['schulter'] - 0.075, 0.013, 'haube', hinten=0.018, kragen=0.022, farbe='stoff2', kachel='wolle',
        verdeckt_plaetze='haar', borte=0.025)
    neu(kopfhuelle, K, 'kapuze', L['schulter'] - 0.05, 0.014, 'haube', hinten=0.02, kragen=0.02, farbe='stoff', kachel='wolle', verdeckt_plaetze='haar')
    # unter dem Helm getragen: eigener Platz, den Helme nicht verdecken
    neu(kopfhuelle, K, 'kettenhaube', L['schulter'] - 0.035, 0.009, 'unterhaube', gesicht=(48, L['kinn'] - 0.006, L['auge'] + 0.03),
        kragen=0.016, farbe='eisen', kachel='kette', verdeckt_plaetze='haar,haube')
    neu(kopfhuelle, K, 'schleier', L['schulter'] - 0.1, 0.011, 'haube', hinten=0.012, weite=0.03, farbe='weiss', kachel='leinen',
        verdeckt_plaetze='haar', gesicht=(52, L['kinn'] - 0.004, L['auge'] + 0.04))
    neu(kopfhuelle, K, 'bundhaube', L['kinn'] - 0.016, 0.007, 'unterhaube', farbe='weiss', kachel='leinen', verdeckt_plaetze='haar',
        gesicht=(58, L['kinn'] + 0.004, L['auge'] + 0.05))
    # Haare
    neu(haar_schale, K, 'haar_kurz', haaransatz(K))
    neu(haar_schale, K, 'haar_tonsur', haaransatz(K), extra=[lambda f: 0.058 - f['krone']])
    neu(haar_schale, K, 'haar_kranz', haaransatz(K), volumen=0.003,
        extra=[bis_z(L['auge'] + 0.05), lambda f: (55 - f['phia']) / 100])
    if nur is not None and not nur & {'haar_lang', 'haar_zopf'}: lang_s = None
    else: lang_s = haar_schale(K, 'haar_lang_s', haaransatz(K, hinten=-0.03), volumen=0.009)
    if lang_s is not None:
      try:
        out.append(vereinen('haar_lang', [lang_s, haar_vorhang(K, 'haar_lang_v', L['schulter'] - (0.16 if frau else 0.05))]))
        if frau or kind:
            out.append(vereinen('haar_zopf', [haar_schale(K, 'z_s', haaransatz(K, hinten=-0.03), volumen=0.004),
                                              haar_vorhang(K, 'z_v', L['taille'] + 0.05, d=0.008, bogen=(150, 210), n_winkel=8)]))
      except Exception as e:
        import traceback; traceback.print_exc(); print('   ! Fehler langes Haar', e, flush=True)
    if not kind:
        for art in ('kurz', 'voll', 'lang', 'schnurrbart'):
            if frau: break
            neu(bart, K, 'bart_' + art, art)
    for h, w in HELM_WEITE.items(): neu(helm, K, h, w)
    return out
