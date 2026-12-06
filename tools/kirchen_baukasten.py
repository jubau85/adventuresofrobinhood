# Kirchen-Baukasten: die große Kirche am Markt jeder Stadt nach Landesart um 1190, mit denselben Materialien, derselben
# Kamera und Sonne wie die Häuser (tools/haus_baukasten.py) und die Burgen (tools/burg_baukasten.py).
#
#   normannisch   England, Wales, Schottland, Irland: Basilika mit Querhaus und Vierungsturm unter flachem Zeltdach,
#                 Westfassade zwischen zwei runden Treppentürmchen (Rochester, Norwich, Romsey)
#   franzoesisch  Île-de-France, Normandie, Champagne: hohe Basilika mit Strebebögen, Doppelturmfassade mit Zeltdächern
#                 (Saint-Denis, Saint-Étienne in Caen, Notre-Dame im Bau)
#   aquitanisch   Périgord, Angoumois: Saalkirche unter einer Reihe von Kuppeln, Glockenturm mit Kegelhaube
#                 (Saint-Front in Périgueux, Angoulême, Cahors)
#   tolosanisch   Toulouse: Backstein mit Haustein, flache Ziegeldächer, achteckiger Vierungsturm in drei Geschossen
#                 (Saint-Sernin)
#   rheinisch     Rheinland, Reich im Süden, Ungarn: Bruchstein mit Ecken aus rotem Sandstein, Doppelturmfassade mit
#                 steilen Helmen, achteckiger Vierungsturm, Bogenfries (Maria Laach, Worms, Speyer)
#   backstein     Norden: Backstein auf Granitsockel, Doppelturmfassade mit Ziegelhelmen (Dom zu Lübeck ab 1173, Roskilde)
#   polnisch      Polen: Kalkstein, Westbau mit zwei achteckigen Türmen und Schindelkegeln (St. Andreas in Krakau)
#   skandinavisch Schweden, Norwegen: Granit, Saalkirche mit Apsis und breitem Westturm unter Schindeldach (Husaby, Sigtuna)
#   italienisch   Oberitalien: Basilika aus Backstein mit Giebelfassade, Rundfenster und Bogenfries, frei stehender
#                 Campanile (Sant'Ambrogio, Modena)
#   pisanisch     Korsika: wie in Pisa, heller Kalkstein mit Lisenen, ohne Turm (La Canonica)
#   iberisch      Kastilien, León, Aragón, Portugal: ockerfarbener Haustein, Wehrtürme mit Zinnen an der Fassade,
#                 Vierungskuppel mit vier Ecktürmchen (Zamora, Salamanca, die Sé in Lissabon)
#   sizilianisch  Sizilien: arabisch-normannisch, kubische Baukörper mit Zinnenband und roten Kuppeln, Glockenturm in
#                 Geschossen (San Cataldo, San Giovanni degli Eremiti, Martorana)
#   moschee       al-Andalus: Freitagsmoschee der Almohaden, Betsaal mit parallelen Satteldächern, Hof mit Brunnen und
#                 Hufeisenbögen, Minarett aus Backstein mit Aufsatz (Sevilla, ab 1172)
#   masjid        al-Andalus: kleine Viertelmoschee mit Minarett (statt der Pfarrkirchen)
#
# Dazu je Bauweise (seit 0.8.34):
#   dom_<stil>      die Kathedrale der berühmten Städte (York Minster, Notre-Dame, Speyer, Lund …): länger und höher als
#                   die Kirche am Markt, immer mit Querhaus, Westtürmen nach Landesart und Vierungsturm
#   dom_<stil>_bau  dieselbe Kathedrale im Bau (Notre-Dame, Lincoln, Straßburg, Roskilde …): Westbau nur bis zur
#                   Traufe, mit Baugerüst und Tretradkran
#   pfarr_<stil>    die Pfarrkirche eines Stadtviertels: kleine Saalkirche mit Westturm nach Landesart
#   dorfkirche_<art>, kapelle_<art>  Kirche eines Dorfes und Kapelle eines Weilers nach Landesart (seit 0.8.47, siehe
#                   „Dorfkirchen und Kapellen“ weiter unten)
#   kloster_<stil>  die Klausur einer Abtei (seit 0.8.39): Kreuzgang mit Garten und Brunnen, Ostflügel (Kapitelsaal,
#                   Dormitorium), Refektorium mit Dachreiter, Westflügel (Cellarium); steht im Spiel neben der Abteikirche
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/kirchen_baukasten.py -- <ausgabe-ordner> alle [--nur normannisch,moschee]
#     [--samples 24] [--winter 1] [--leben 1] [--weiter 1]
# Ausgabe wie beim Haus-Baukasten: kirche_<stil>[_winter].png (dom_…, pfarr_… unter eigenem Namen) und haeuser.json (Fußpunkt = Mitte der Grundfläche,
# Grundfläche ohne Querhausarme und Campanile). Packen: python3 -I tools/haus_packen.py <ausgabe> assets/baukasten
#   --render src/render.js
# Lage: Langhaus längs x, die Westfassade bei +x (rechts, zur Kamera), der Chor mit Apsis bei −x; die Kamera schaut von
# rechts vorn auf −y und +x.
import bpy, sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E
from mathutils import Vector

B, H = E.B, E.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
SAMPLES = int(opt.get('samples', 24))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
WINTER = opt.get('winter', '1') != '0'
LEBEN = opt.get('leben', '1') != '0'
Mesh, box = H.Mesh, H.box
os.makedirs(OUT, exist_ok=True)


def _leben(name, obs, winter):
    """Gebrauchsspuren, Efeu, Unkraut und Tauben (tools/leben.py), vor dem Schnee. Baustellen ohne Efeu und mit weniger
    Patina, Kathedralen in der Stadt mit weniger Efeu als die Pfarrkirchen."""
    import leben as LB
    if name in ('moschee', 'masjid'): stil = 'moschee'
    elif name.startswith(('dorfkirche_', 'kapelle_')): stil = DORF_GEGEND[name.split('_')[1]]
    elif name.startswith(('dom_', 'pfarr_', 'kloster_')): stil = name.split('_')[1]
    else: stil = name
    bau = name.endswith('_bau')
    efeu = 0.0 if bau or stil == 'moschee' else 0.6 if name.startswith('dom_') else 0.5 if name.startswith(('dorfkirche_', 'kapelle_')) else 1.0
    LB.beleben(obs, stil, sum(map(ord, name)), winter, vogel='taube', efeu_dichte=efeu,
               unkraut_dichte=0.5 if bau else 0.8, staerke=0.55 if bau else 1.0, moos=0.45)

# ---------------------------------------------------------------- Stoffe: roter Putz der Kuppeln, Gold (Yamur)
_mat_alt = H.mat
def mat(kind):
    if kind in H.MATS: return H.MATS[kind]
    if kind == 'kuppelrot':
        m, nt, bsdf, uv = H.node_mat(kind)
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 6
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        nt.links.new(H.ramp(nt, n.outputs['Fac'], [(0.3, (0.58, 0.20, 0.13)), (0.7, (0.72, 0.30, 0.20))]), bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = 0.85
    elif kind == 'gold':
        m, nt, bsdf, uv = H.node_mat(kind)
        bsdf.inputs['Base Color'].default_value = (0.75, 0.55, 0.18, 1); bsdf.inputs['Metallic'].default_value = 0.8
        bsdf.inputs['Roughness'].default_value = 0.35
    elif kind in ('stab', 'stab_teer'):
        # Stabwand (Dorfkirchen): stehende, gespaltene Stämme oder Bohlen (je 0,25 m), die Rundung als Schatten zu den
        # Fugen hin, Maserung senkrecht; geteert (Stabkirchen im Norden) fast schwarzbraun
        m, nt, bsdf, uv = H.node_mat(kind)
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs['UV'], sep.inputs[0])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 3.1416 / 0.25; nt.links.new(sep.outputs['X'], mu.inputs[0])
        si = nt.nodes.new('ShaderNodeMath'); si.operation = 'SINE'; nt.links.new(mu.outputs[0], si.inputs[0])
        ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(si.outputs[0], ab.inputs[0])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6
        nt.links.new(H.scaled_uv(nt, uv, 30, 1.5), n.inputs['Vector'])
        ton = [(0.3, (0.36, 0.27, 0.18)), (0.7, (0.52, 0.40, 0.27))] if kind == 'stab' else [(0.3, (0.03, 0.02, 0.013)), (0.7, (0.07, 0.045, 0.028))]
        holz = H.ramp(nt, n.outputs['Fac'], ton)
        sh = H.ramp(nt, ab.outputs[0], [(0.0, (0.28, 0.28, 0.28)), (0.3, (0.85, 0.85, 0.85)), (1.0, (1, 1, 1))])
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        nt.links.new(holz, mul.inputs[6]); nt.links.new(sh, mul.inputs[7])
        nt.links.new(H.grime(nt, uv, mul.outputs[2]), bsdf.inputs['Base Color']); H.bump(nt, bsdf, ab.outputs[0], 1.0, 0.05)
        bsdf.inputs['Roughness'].default_value = 0.8 if kind == 'stab' else 0.55
    elif kind == 'bronze':
        m, nt, bsdf, uv = H.node_mat(kind)
        bsdf.inputs['Base Color'].default_value = (*H.L((0.46, 0.34, 0.18)), 1); bsdf.inputs['Metallic'].default_value = 0.7
        bsdf.inputs['Roughness'].default_value = 0.45
    else:
        return _mat_alt(kind)
    H.MATS[kind] = m
    return m
H.mat = mat
B.DACHSTOFFE |= {'steinplatten', 'kuppelrot'}

# ---------------------------------------------------------------- Bauteile
def tri(M, a, b, c, m):
    if m not in M.mats: M.mats.append(m)
    f = M.bm.faces.new([M.bm.verts.new(p) for p in (a, b, c)]); f.material_index = M.mats.index(m)
    # UV in Metern auf der Wandfläche (waagerecht längs der Wand, senkrecht die Höhe)
    ux = abs(b[0] - a[0]) > abs(b[1] - a[1])
    for l, p in zip(f.loops, (a, b, c)): l[M.uv].uv = (p[0] if ux else p[1], p[2])

def satteldach(R, Wm, x0, x1, b, h, pitch, m, wand, ueber=0.4, achse='x', mitte=0.0, giebel=(True, True)):
    """Satteldach über einem Rechteck: achse 'x' First längs x von x0 bis x1, halbe Breite b (um y = mitte);
    achse 'y' First längs y von x0 bis x1 (dann ist mitte die x-Lage). Giebeldreiecke aus Mauerwerk an den Enden."""
    t = math.tan(math.radians(pitch)); zr = h + b * t; ze = h - ueber * t
    P = (lambda u, v, z: (u, mitte + v, z)) if achse == 'x' else (lambda u, v, z: (mitte + v, u, z))
    e0, e1 = x0 - 0.25, x1 + 0.25
    for sg in (-1, 1):
        R.quad([P(e0, sg * (b + ueber), ze), P(e1, sg * (b + ueber), ze), P(e1, 0, zr), P(e0, 0, zr)],
               [(0, 0), (e1 - e0, 0), (e1 - e0, b + ueber), (0, b + ueber)], m)
    for gx, an in zip((x0, x1), giebel):
        if an: tri(Wm, P(gx, -b, h), P(gx, b, h), P(gx, 0, zr), wand)
    return zr

def pultdach(R, x0, x1, yi, yo, zi, zo, m):
    R.quad([(x0, yo, zo), (x1, yo, zo), (x1, yi, zi), (x0, yi, zi)], [(0, 0), (x1 - x0, 0), (x1 - x0, abs(yo - yi)), (0, abs(yo - yi))], m)

def fenster_x(D, x0, x1, y, z0, h, w, n, rand, m='dunkel'):
    """n Rundbogenfenster auf einer Wand längs x bei y (Normale −y), gleichmäßig von x0 bis x1."""
    for i in range(n): B.bogen(D, (x0, y), (1, 0), (0, -1), (x1 - x0) * (i + 0.5) / n, w, z0, h, m, 0.04, rand=rand)

def fenster_y(D, x, y0, y1, z0, h, w, n, rand, m='dunkel'):
    """n Fenster auf einer Wand längs y bei x (Normale +x)."""
    for i in range(n): B.bogen(D, (x, y0), (0, 1), (1, 0), (y1 - y0) * (i + 0.5) / n, w, z0, h, m, 0.04, rand=rand)

def rundfenster(D, p, d, n, u, z, r, m='dunkel', rand=None):
    """Rundes Fenster (Okulus) auf einer Wand."""
    k = 16; off = 0.05
    P2 = lambda uu, zz, o=off: (p[0] + d[0] * uu + n[0] * o, p[1] + d[1] * uu + n[1] * o, zz)
    pts = [P2(u + r * math.cos(2 * math.pi * i / k), z + r * math.sin(2 * math.pi * i / k)) for i in range(k)]
    if m not in D.mats: D.mats.append(m)
    f = D.bm.faces.new([D.bm.verts.new(q) for q in pts]); f.material_index = D.mats.index(m)
    if rand:
        for i in range(k):
            a0, a1 = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k
            D.quad([P2(u + r * math.cos(a0), z + r * math.sin(a0), off - 0.01), P2(u + (r + 0.25) * math.cos(a0), z + (r + 0.25) * math.sin(a0), off - 0.01),
                    P2(u + (r + 0.25) * math.cos(a1), z + (r + 0.25) * math.sin(a1), off - 0.01), P2(u + r * math.cos(a1), z + r * math.sin(a1), off - 0.01)],
                   [(0, 0), (0.25, 0), (0.25, 0.3), (0, 0.3)], rand)

def ecken(D, cx, cy, a, b, z0, z1, m):
    """Eckquader an den drei sichtbaren Ecken (Spiel vorn und rechts)."""
    B.ECK = m; B.eckquader(D, cx, cy, a, z0, z1, b)

def turmdach(M, cx, cy, a, z, art, m, b=None):
    """Dach eines viereckigen Turms (Halbseite a): helm (steiles Zeltdach), pyramide, flach (flaches Zeltdach), zinnen."""
    b = a if b is None else b
    if art == 'helm': B.dach_pyramide(M, cx, cy, z, a, b, a * 3.4, m, ueber=0.2); return z + a * 3.4
    if art == 'pyramide': B.dach_pyramide(M, cx, cy, z, a, b, a * 1.3, m, ueber=0.3); return z + a * 1.3
    if art == 'flach': B.dach_pyramide(M, cx, cy, z, a, b, a * 0.55, m, ueber=0.3); return z + a * 0.55
    if art == 'zinnen':
        B.zinnen_rechteck(M, cx, cy, a, b, z, m=B.WAND); return z + 1.25
    return z

def turm(W, D, cx, cy, a, z1, c, dach, schall=True, b=None):
    """Viereckiger Turm (Halbseiten a, b) bis z1 mit Eckquadern, Schallöffnungen oben (gekuppelte Bögen) und Dach."""
    b = a if b is None else b
    box(W, cx, cy, 0, 2 * a, 2 * b, z1, c['wand'])
    if c.get('eck') and c['eck'] != c['wand']: ecken(D, cx, cy, a, b, 0.0, z1 - 0.3, c['eck'])
    if schall:
        for zz, w in ((z1 - 2.6, 0.42), (z1 - 5.6, 0.3)):
            if zz < 3: continue
            for uu in (-0.42, 0.42) if w > 0.35 else (0.0,):
                B.bogen(D, (cx - a, cy - b), (1, 0), (0, -1), a + uu * a, w, zz, 1.5 if w > 0.35 else 1.1, 'dunkel', 0.04, rand=c.get('rand'))
                B.bogen(D, (cx + a, cy - b), (0, 1), (1, 0), b + uu * b, w, zz, 1.5 if w > 0.35 else 1.1, 'dunkel', 0.04, rand=c.get('rand'))
    return turmdach(D, cx, cy, a, z1, dach, c['turmdach'], b)

def achteck(W, D, cx, cy, r, z0, z1, m, rand=None, oeffnung=True):
    """Achteckiges Turmgeschoss mit Bogenöffnungen auf den sichtbaren Seiten."""
    B.zylinder(W, cx, cy, r, z0, z1, m, n=8)
    if oeffnung and z1 - z0 > 2.2:
        for k in range(8):
            a0, a1 = 2 * math.pi * k / 8, 2 * math.pi * (k + 1) / 8
            am = (a0 + a1) / 2; nx, ny = math.cos(am), math.sin(am)
            if not (nx > 0.2 or ny < -0.2): continue
            p0 = (cx + r * math.cos(a0), cy + r * math.sin(a0)); p1 = (cx + r * math.cos(a1), cy + r * math.sin(a1))
            L_ = math.hypot(p1[0] - p0[0], p1[1] - p0[1]); d = ((p1[0] - p0[0]) / L_, (p1[1] - p0[1]) / L_)
            B.bogen(D, p0, d, (nx, ny), L_ / 2, min(0.55, L_ * 0.4), z0 + 0.6, z1 - z0 - 1.2, 'dunkel', 0.04, rand=rand)

def kuppel(D, cx, cy, z, r, h, m, laterne=False):
    """Kuppel (Halbkugel, Höhe h) auf Höhe z; laterne: kleines Türmchen mit Kegelhaube oben."""
    H.kuppel(cx, cy, z, r, h, m)
    if laterne:
        B.zylinder(D, cx, cy, 0.35, z + h - 0.05, z + h + 0.7, B.WAND, n=10); B.kegeldach(D, cx, cy, 0.42, z + h + 0.7, 0.7, m, n=10)

def fries(D, x0, x1, y, z, m):
    """Bogenfries bzw. Gesims unter der Traufe (Wand längs x bei y, Normale −y)."""
    box(D, (x0 + x1) / 2, y - 0.06, z, x1 - x0, 0.14, 0.22, m)
    n = max(2, int((x1 - x0) / 0.7))
    for i in range(n): B.bogen(D, (x0, y), (1, 0), (0, -1), (x1 - x0) * (i + 0.5) / n, 0.42, z - 0.36, 0.36, m, 0.035)


# ---------------------------------------------------------------- Kirchen
KIRCHEN = {
    'normannisch': dict(wand='kalkstein', eck='quader', rand='quader', dach='schiefer', turmdach='schiefer', pitch=45, querhaus=True,
                        vierung='quadrat', vierung_dach='flach', west='tuermchen'),
    'franzoesisch': dict(wand='kalkstein', eck='quader', rand='quader', dach='schiefer', turmdach='schiefer', pitch=55, hn=11.0, querhaus=True,
                         west='zwei', west_dach='pyramide', turm_hoch=8.0, strebe=True, rose=True),
    'aquitanisch': dict(form='saal', wand='kalkstein', eck='quader', rand='quader', dach='steinplatten', turmdach='steinplatten', pitch=30,
                        kuppeln=3, west='einer', west_dach='kegel', turm_hoch=10.0),
    'tolosanisch': dict(wand='backstein_rosa', eck='kalkstein', rand='kalkstein', dach='rundziegel', turmdach='rundziegel', pitch=20, querhaus=True,
                        vierung='achteck_stufen', west='giebel', fries=True),
    'rheinisch': dict(wand='bruchstein', eck='sandstein_rot', rand='sandstein_rot', dach='schiefer', turmdach='schiefer', pitch=48, querhaus=True,
                      vierung='achteck', west='zwei', west_dach='helm', turm_hoch=7.5, fries=True),
    'backstein': dict(wand='backstein', eck='granit', rand='granit', sockel='granit', dach='flachziegel', turmdach='flachziegel', pitch=50, querhaus=True,
                      west='zwei', west_dach='helm', turm_hoch=8.5, fries=True),
    'polnisch': dict(wand='kalkstein', eck='quader', rand='quader', dach='schindel', turmdach='schindel', pitch=48, querhaus=False,
                     west='zwei_achteck', west_dach='kegel', turm_hoch=8.0),
    'skandinavisch': dict(form='saal', wand='granit', eck='quader', rand='quader', dach='schindel', turmdach='schindel', pitch=48,
                          west='einer', west_dach='pyramide', turm_hoch=7.0),
    'italienisch': dict(wand='backstein', eck='tuff', rand='tuff', dach='rundziegel', turmdach='rundziegel', pitch=22, querhaus=False,
                        west='giebel', campanile=True, fries=True, rose=True),
    'pisanisch': dict(wand='kalkstein', eck='kalkstein', rand='granit', dach='rundziegel', turmdach='rundziegel', pitch=22, querhaus=False,
                      west='giebel', fries=True, lisenen=True),
    'iberisch': dict(wand='ocker', eck='tuff', rand='tuff', dach='rundziegel', turmdach='rundziegel', pitch=20, querhaus=True,
                     vierung='kuppel', west='zwei', west_dach='zinnen', turm_hoch=5.0, zinne='pyramide'),
}

# Kathedralen je Bauweise: was sich gegenüber der Kirche am Markt ändert (Querhaus immer, damit die Grundfläche im Spiel
# für alle gleich ist; tools: world.js solidRects)
DOM = {
    'normannisch': dict(west='zwei', west_dach='pyramide', turm_hoch=6.5, vierung='quadrat', vierung_dach='pyramide'),   # Durham, Southwell
    'franzoesisch': dict(vierung='achteck'),                                   # Saint-Denis, Sens, Notre-Dame
    'aquitanisch': dict(querhaus=True, kuppeln=4),                             # Angoulême, Périgueux
    'tolosanisch': dict(),                                                     # Saint-Sernin
    'rheinisch': dict(),                                                       # Speyer, Worms, Mainz
    'backstein': dict(vierung='quadrat', vierung_dach='helm'),                 # Lübeck, Ratzeburg, Roskilde
    'polnisch': dict(querhaus=True),                                           # Wawel, Płock
    'skandinavisch': dict(form=None, querhaus=True, west='zwei', west_dach='pyramide', turm_hoch=7.5, vierung='quadrat', vierung_dach='pyramide'),   # Lund
    'italienisch': dict(querhaus=True, vierung='achteck'),                     # Parma, Piacenza (Tiburio)
    'pisanisch': dict(querhaus=True, vierung='kuppel_glatt', campanile='rund'),  # Pisa (Turm 1190 ein Stumpf)
    'iberisch': dict(),                                                        # Zamora, Salamanca, Lissabon
    'sizilianisch': dict(wand='kalkstein', eck='quader', rand='quader', dach='rundziegel', turmdach='rundziegel', pitch=22, querhaus=True,
                         west='zwei', west_dach='zinnen', turm_hoch=9.0, fries=True, zinne='eckig'),               # Cefalù, Monreale
}
# Pfarrkirchen: Saalkirche mit einem Westturm, das Dach des Turms nach Landesart (Italien und Pisa: Giebel mit Campanile)
PFARR = {
    'normannisch': dict(west_dach='pyramide'), 'franzoesisch': dict(west_dach='pyramide'), 'aquitanisch': dict(west_dach='kegel'),
    'tolosanisch': dict(west_dach='pyramide'), 'rheinisch': dict(west_dach='helm'), 'backstein': dict(west_dach='helm'),
    'polnisch': dict(west_dach='helm'), 'skandinavisch': dict(west_dach='pyramide'), 'italienisch': dict(west='giebel', campanile=True),
    'pisanisch': dict(west='giebel', campanile=True), 'iberisch': dict(west_dach='zinnen'),
}

def geruest(D, x0, x1, y0, y1, z1, schritt=1.8):
    """Baugerüst aus Stangen, Riegeln und Laufbrettern auf den sichtbaren Seiten (vorn y0, rechts x1) bis z1."""
    nx = max(1, round((x1 - x0) / schritt)); ny = max(1, round((y1 - y0) / schritt))
    pts = [(x0 + (x1 - x0) * i / nx, y0) for i in range(nx + 1)] + [(x1, y0 + (y1 - y0) * j / ny) for j in range(1, ny + 1)]
    for (x, y) in pts: B.balken(D, (x, y, 0), (x, y, z1 + 1.1), 0.09, 'pfahl')
    z = 2.0
    while z <= z1 + 0.1:
        B.balken(D, (x0, y0, z), (x1, y0, z), 0.07, 'balken'); B.balken(D, (x1, y0, z), (x1, y1, z), 0.07, 'balken')
        box(D, (x0 + x1) / 2, y0 + 0.38, z + 0.05, x1 - x0, 0.7, 0.06, 'brett')
        box(D, x1 - 0.38, (y0 + y1) / 2, z + 0.05, 0.7, y1 - y0 - 0.8, 0.06, 'brett')
        z += 2.0
    for i in range(nx):
        B.balken(D, (x0 + (x1 - x0) * i / nx, y0, 0.3), (x0 + (x1 - x0) * (i + 1) / nx, y0, min(z1, 4.2)), 0.05, 'balken')

def kran(D, x, y, z0, arm=3.0):
    """Tretradkran auf der Mauerkrone (so wuchs er mit dem Bau mit): Ständer mit Streben, Ausleger nach +x über die
    Westfassade, Seil mit Steinblock, daneben das Laufrad."""
    h = 4.0
    B.balken(D, (x, y, z0), (x, y, z0 + h), 0.14, 'balken')
    for dx_, dy_ in ((0.8, 0.0), (-0.6, 0.6), (-0.6, -0.6)): B.balken(D, (x + dx_, y + dy_, z0), (x, y, z0 + 1.8), 0.07, 'balken')
    B.balken(D, (x - 0.5, y, z0 + h - 0.5), (x + arm, y, z0 + h + 0.5), 0.11, 'balken')
    B.balken(D, (x, y, z0 + h - 1.5), (x + 1.4, y, z0 + h - 0.05), 0.06, 'balken')
    ze = max(0.8, z0 - 4.0)
    B.balken(D, (x + arm - 0.1, y, z0 + h + 0.45), (x + arm - 0.1, y, ze + 0.5), 0.025, 'balken')
    box(D, x + arm - 0.1, y, ze, 0.7, 0.5, 0.5, B.WAND)
    # Laufrad (Achse längs y) neben dem Ständer: zwei Kränze mit Trittlatten
    r, wx, wz = 0.95, x - 0.3, z0 + 1.0
    for k in range(12):
        a0, a1 = 2 * math.pi * k / 12, 2 * math.pi * (k + 1) / 12
        p0, p1 = (wx + r * math.cos(a0), wz + r * math.sin(a0)), (wx + r * math.cos(a1), wz + r * math.sin(a1))
        for yy in (y + 0.55, y + 1.25): B.balken(D, (p0[0], yy, p0[1]), (p1[0], yy, p1[1]), 0.05, 'holz')
        B.balken(D, (p0[0], y + 0.55, p0[1]), (p0[0], y + 1.25, p0[1]), 0.035, 'balken')
    B.balken(D, (wx, y + 0.3, wz), (wx, y + 1.5, wz), 0.08, 'balken')

def basilika(c):
    """Basilika (Mittelschiff, Seitenschiffe mit Pultdächern, Querhaus, Apsis) oder Saalkirche (form 'saal') mit
    Westbau nach c['west'] und Vierungsturm nach c['vierung']. Gibt (Höhe, Länge, Breite) der Grundfläche zurück."""
    B.STY = dict(B.STILE['england'], zinne=c.get('zinne', 'eckig'), bogen='rund'); B.WAND = c['wand']; B.ECK = c['eck']
    W, R, D = Mesh('wand'), Mesh('dach'), Mesh('teile')
    wand, dach, pitch, rand = c['wand'], c['dach'], c['pitch'], c.get('rand')
    dom, bau, pfarr = c.get('dom'), c.get('bau'), c.get('pfarr')
    saal = c.get('form') == 'saal' or pfarr
    bn = 3.2 if saal else 2.5                       # halbe Breite des Mittelschiffs
    ba = 0.0 if saal else 2.2                       # Breite eines Seitenschiffs
    Hn = c.get('hn', 8.0 if saal else 9.5); Ha = 5.2
    xe, xw = ((-6.5 if c.get('kuppeln') else -5.0), 6.5) if saal else (-7.5, 7.5)   # Ostende (Chor) und Westfassade
    quer = c.get('querhaus') and not saal
    xq0, xq1 = -5.0, 0.0                            # Vierung und Querhaus
    if dom:
        # Kathedrale: länger, höher, mit Querhaus (auch über dem Saal mit Kuppeln)
        Hn += 2.5; Ha = 6.4
        xe, xw = (-10.0, 10.5)
        quer = bool(c.get('querhaus'))
        xq0, xq1 = -7.0, -1.6
    if pfarr:
        bn, Hn, quer = 2.3, 6.2, False
        xe, xw = -4.2, 3.8
    D2 = bn + ba
    top = Hn
    wst = c.get('west')
    turmbau = wst in ('zwei', 'zwei_achteck', 'einer')
    # im Bau ohne Westtürme: das Westjoch steht erst bis unter die Traufe, das Dach endet davor
    xr = xw - 3.5 if bau and not turmbau else xw
    # Mittelschiff mit Chor, dazu der Sockel
    box(W, (xe + xr) / 2, 0, 0, xr - xe, 2 * bn, Hn, wand)
    if xr < xw: box(W, (xr + xw) / 2, 0, 0, xw - xr, 2 * bn, Hn - 1.6, wand)
    if c.get('sockel'): box(D, (xe + xw) / 2 + 0.6, 0, -0.1, xw - xe + 1.4, 2 * D2 + 0.14, 0.6, c['sockel'])
    zr = Hn + bn * math.tan(math.radians(pitch))
    if not c.get('kuppeln'):
        satteldach(R, W, xe, xr, bn, Hn, pitch, dach, wand)
        top = max(top, zr)
    else:
        # Saal unter Kuppeln: flaches Steindach mit Gesims, darauf die Kuppeln auf niedrigen Tambouren
        R.quad([(xe, -bn - 0.3, Hn + 0.2), (xw, -bn - 0.3, Hn + 0.2), (xw, bn + 0.3, Hn + 0.2), (xe, bn + 0.3, Hn + 0.2)], [(0, 0), (15, 0), (15, 6), (0, 6)], dach)
        for i in range(c['kuppeln']):
            kx = xe + 0.3 + (xw - xe - 0.8) * (i + 0.5) / c['kuppeln']
            B.zylinder(D, kx, 0, bn * 0.6, Hn + 0.2, Hn + 1.2, wand, n=24)
            kuppel(D, kx, 0, Hn + 1.2, bn * 0.62, bn * 0.6, dach, laterne=True)
        top = Hn + 1.2 + bn * 0.6 + 1.4
    # Seitenschiffe mit Pultdächern (vom Querhaus bis zur Fassade)
    xa0 = xq1 if quer else xe + 2.4
    if ba:
        for sg in (-1, 1):
            box(W, (xa0 + xw) / 2, sg * (bn + ba / 2), 0, xw - xa0, ba, Ha, wand)
            pultdach(R, xa0 - 0.1, xw + 0.25, sg * bn, sg * (D2 + 0.35), Ha + 1.5, Ha - 0.15, dach)
        # Fenster der Seitenschiffe und des Obergadens (sichtbare Seite vorn)
        n_ = max(2, int((xw - xa0) / 2.4))
        fenster_x(D, xa0, xw, -D2, 2.0, 2.0, 0.7, n_, rand)
        fenster_x(D, xa0, xw, -bn, Ha + 2.0, min(1.8, Hn - Ha - 2.6), 0.6, n_, rand)
        fenster_x(D, xe, xq0 if quer else xa0, -bn, Ha - 1.0, 2.2, 0.7, 1, rand)
        if c.get('strebe'):
            for i in range(n_ + 1):
                x = xa0 + 0.3 + (xw - xa0 - 0.6) * i / n_
                box(D, x, -D2 - 0.25, 0, 0.42, 0.5, Ha + 0.9, c['eck'])
                B.balken(D, (x, -D2 - 0.25, Ha + 0.7), (x, -bn - 0.1, Hn - 1.0), 0.22, c['eck'])
        if c.get('fries'): fries(D, xa0, xw, -D2, Ha - 0.3, c['eck'])
    else:
        fenster_x(D, xe + 0.6, xw - 0.4, -bn, 3.6, 2.4, 0.75, 4, rand)
    if c.get('fries'): fries(D, xe, xr, -bn, Hn - 0.3, c['eck'])
    if c.get('lisenen'):
        for x in (xe + 2.5, xe + 7.5, xe + 12.5):
            if x > xw - 0.6: continue               # kurze Pfarrkirche: keine Lisene vor der Fassade
            box(D, x, -D2 - 0.08, 0, 0.5, 0.18, (Ha if ba else Hn) - 0.4, c['eck'])
    # Querhaus mit Giebel zur Kamera (Rundfenster und Tür)
    if quer:
        yq = D2 + (2.4 if dom else 1.6)
        box(W, (xq0 + xq1) / 2, 0, 0, xq1 - xq0, 2 * yq, Hn, wand)
        satteldach(R, W, -yq, yq, (xq1 - xq0) / 2, Hn, pitch, dach, wand, achse='y', mitte=(xq0 + xq1) / 2)
        xm = (xq0 + xq1) / 2
        rundfenster(D, (xq0, -yq), (1, 0), (0, -1), (xq1 - xq0) / 2, Hn - 1.2, 0.8, rand=rand)
        B.bogen(D, (xq0, -yq), (1, 0), (0, -1), (xq1 - xq0) / 2, 1.4, 0, 2.8, 'tuer', 0.04, rand=rand)
        fenster_x(D, xq0, xq1, -yq, 3.6, 2.2, 0.7, 2, rand)
        if c.get('fries'): fries(D, xq0, xq1, -yq, Hn - 0.3, c['eck'])
    # Apsis im Osten
    E.apsis(D, xe, bn * 0.95, (Ha + 1.6) if ba else Hn - 1.4, wand, dach)
    xmin, xmax, ymax = xe - bn * 0.95, xw, D2
    if dom and quer: ymax = yq                      # die Kathedrale mit ihrem Querhaus in der Grundfläche
    # Westfassade: Portal, darüber Fenster oder Rundfenster
    pz = 3.6
    B.bogen(D, (xw, -bn), (0, 1), (1, 0), bn, 1.9, 0, pz, 'tuer', 0.04, rand=rand)
    for du in (-1.25, 1.25): box(D, xw + 0.12, du, 0, 0.24, 0.3, pz - 0.6, c['eck'])
    if c.get('rose') and xr == xw: rundfenster(D, (xw, -bn), (0, 1), (1, 0), bn, Hn - 2.0, 1.05, rand=rand)
    else: B.bogen(D, (xw, -bn), (0, 1), (1, 0), bn, 0.9, pz + 1.6, 2.3, 'dunkel', 0.04, rand=rand)
    if c.get('lisenen') or c.get('west') == 'giebel':
        for yy in (-bn + 0.25, bn - 0.25): box(D, xw + 0.09, yy, 0, 0.18, 0.5, Hn - 0.2, c['eck'])
    if c.get('fries') and c.get('west') == 'giebel' and xr == xw:
        # Bogenfries unter dem Giebel der Fassade
        n = 7
        for i in range(n): B.bogen(D, (xw, -bn), (0, 1), (1, 0), 2 * bn * (i + 0.5) / n, 0.5, Hn - 0.7, 0.45, c['eck'], 0.035)
    th = Hn + c.get('turm_hoch', 7.5) * (0.75 if pfarr else 1.0) + (3.0 if dom else 0.0)
    tb = Hn + 1.0                                   # im Bau: Westbau bis knapp über die Traufe
    if wst in ('zwei', 'zwei_achteck'):
        a = (ba + 0.9) / 2 if ba else 1.6
        for sg in (-1, 1):
            cy = sg * (bn + a - 0.1); cx = xw - a + 0.6
            if bau:
                box(W, cx, cy, 0, 2 * a, 2 * a, tb, wand); ecken(D, cx, cy, a, a, 0, tb - 0.3, c['eck'])
                box(D, cx, cy, tb, 2 * a - 0.5, 2 * a - 0.5, 0.06, 'steinplatten')
            elif wst == 'zwei':
                top = max(top, turm(W, D, cx, cy, a, th, c, c.get('west_dach', 'pyramide')))
            else:
                # Westbau bis über die Traufe, darauf achteckige Türme mit Schindelkegeln
                box(W, cx, cy, 0, 2 * a, 2 * a, Hn + 1.0, wand); ecken(D, cx, cy, a, a, 0, Hn + 0.7, c['eck'])
                achteck(W, D, cx, cy, a * 0.98, Hn + 1.0, th, wand, rand)
                B.kegeldach(D, cx, cy, a * 1.1, th, a * 2.6, c['turmdach'], n=8); top = max(top, th + a * 2.6)
            ymax = max(ymax, abs(cy) + a); xmax = max(xmax, cx + a)
        if wst == 'zwei_achteck':
            # Verbindungsbau zwischen den Türmen (Westbau) mit dem Portal und einem Fenster darüber
            box(W, xw - a + 0.6, 0, 0, 2 * a, 2 * bn, Hn + 1.0, wand)
            B.bogen(D, (xw + 0.6, -bn), (0, 1), (1, 0), bn, 1.9, 0, 3.6, 'tuer', 0.04, rand=rand)
            B.bogen(D, (xw + 0.6, -bn), (0, 1), (1, 0), bn, 0.9, 5.4, 2.3, 'dunkel', 0.04, rand=rand)
    elif wst == 'einer':
        a = 2.3 if saal else 2.2; cx = xw + a - 0.3
        art = c.get('west_dach', 'pyramide')
        # Portal im Turm (Turmvorhalle), die Westtür der Kirche liegt dahinter
        B.bogen(D, (cx + a, -a), (0, 1), (1, 0), a, 1.6, 0, 3.3, 'tuer', 0.04, rand=rand)
        if bau:
            box(W, cx, 0, 0, 2 * a, 2 * a, tb, wand); ecken(D, cx, 0, a, a, 0, tb - 0.3, c['eck'])
        elif art == 'kegel':
            # Glockenturm in Geschossen, oben ein Rundgeschoss mit Säulen und Kegelhaube aus Stein (Saint-Front)
            box(W, cx, 0, 0, 2 * a, 2 * a, th - 3.5, wand); ecken(D, cx, 0, a, a, 0, th - 3.8, c['eck'])
            for zz in (th - 7.0, th - 5.2):
                B.bogen(D, (cx - a, -a), (1, 0), (0, -1), a, 0.8, zz, 1.4, 'dunkel', 0.04, rand=rand)
                B.bogen(D, (cx + a, -a), (0, 1), (1, 0), a, 0.8, zz, 1.4, 'dunkel', 0.04, rand=rand)
            box(W, cx, 0, th - 3.5, 2 * a * 0.8, 2 * a * 0.8, 2.0, wand)
            B.zylinder(W, cx, 0, a * 0.62, th - 1.5, th + 0.5, wand, n=16)
            B.kegeldach(D, cx, 0, a * 0.7, th + 0.5, a * 2.2, c['turmdach'], n=16); top = max(top, th + 0.5 + a * 2.2)
        else:
            top = max(top, turm(W, D, cx, 0, a, th, c, art))
        xmax = max(xmax, cx + a)
    elif wst == 'tuermchen':
        for sg in (-1, 1):
            B.zylinder(W, xw + 0.2, sg * (bn + 0.25), 0.75, 0, Hn + 3.2, wand, n=16)
            B.kegeldach(D, xw + 0.2, sg * (bn + 0.25), 0.85, Hn + 3.2, 2.0, c['turmdach'], n=16)
            for zz in (3.0, 6.0, Hn + 0.8):
                B.bogen(D, (xw + 0.2 + 0.75, sg * (bn + 0.25) - 0.4), (0, 1), (1, 0), 0.4, 0.22, zz, 0.9, 'dunkel', 0.06)
        top = max(top, Hn + 5.2)
    # Vierungsturm
    vt = c.get('vierung')
    if vt and quer:
        vx = (xq0 + xq1) / 2
        if vt == 'quadrat':
            a = bn + 0.2; z1 = zr + 4.2
            box(W, vx, 0, Hn, 2 * a, 2 * a, z1 - Hn, wand); ecken(D, vx, 0, a, a, Hn, z1 - 0.3, c['eck'])
            for uu in (-0.9, 0.0, 0.9):
                B.bogen(D, (vx - a, -a), (1, 0), (0, -1), a + uu, 0.5, z1 - 2.8, 1.6, 'dunkel', 0.04, rand=rand)
                B.bogen(D, (vx + a, -a), (0, 1), (1, 0), a + uu, 0.5, z1 - 2.8, 1.6, 'dunkel', 0.04, rand=rand)
            top = max(top, turmdach(D, vx, 0, a, z1, c.get('vierung_dach', 'flach'), c['turmdach']))
        elif vt == 'achteck':
            r = bn * 1.02; z1 = zr + 3.6
            achteck(W, D, vx, 0, r, Hn, z1, wand, rand)
            B.kegeldach(D, vx, 0, r * 1.12, z1, r * 1.6, c['turmdach'], n=8); top = max(top, z1 + r * 1.6)
        elif vt == 'achteck_stufen':
            r = bn * 1.1; z = Hn
            for k, hk in enumerate((zr - Hn + 2.6, 3.0, 2.8)):
                rk = r * (1 - 0.14 * k)
                achteck(W, D, vx, 0, rk, z, z + hk, wand, rand)
                B.zylinder(D, vx, 0, rk + 0.12, z + hk - 0.05, z + hk + 0.15, c['eck'], n=8)
                z += hk
            B.kegeldach(D, vx, 0, r * 0.75, z + 0.1, 3.6, c['turmdach'], n=8); top = max(top, z + 3.7)
        elif vt == 'kuppel_glatt':
            # Pisa: Kuppel auf hohem Tambour über der Vierung, ohne Ecktürmchen
            r = bn * 0.95; z1 = zr + 1.8
            B.zylinder(W, vx, 0, r, Hn, z1, wand, n=16)
            kuppel(D, vx, 0, z1, r * 1.03, r * 0.9, c['turmdach'], laterne=True)
            top = max(top, z1 + r * 0.9 + 1.4)
        elif vt == 'kuppel':
            r = bn * 1.0; z1 = zr + 2.4
            B.zylinder(W, vx, 0, r, Hn, z1, wand, n=16)
            kuppel(D, vx, 0, z1, r * 1.03, r * 0.95, 'steinplatten')
            for ax, ay in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
                tx_, ty_ = vx + ax * r * 0.78, ay * r * 0.78
                B.zylinder(W, tx_, ty_, 0.55, Hn, z1 + 0.6, wand, n=10); B.kegeldach(D, tx_, ty_, 0.65, z1 + 0.6, 1.6, 'steinplatten', n=10)
            top = max(top, z1 + r * 0.95)
    # Campanile am Chor auf der abgewandten Seite (innerhalb der Grundfläche)
    if c.get('campanile') == 'rund':
        # frei stehend neben dem Chor auf der Seite zur Kamera (wie in Pisa östlich des Doms)
        a = 2.1; ch_ = 12.0; cx, cy = xe - 1.2, -(D2 + 0.6 + a)
        ymax = max(ymax, -cy + a); xmin = min(xmin, cx - a)
        B.zylinder(W, cx, cy, a, 0, ch_, wand, n=24)
        for zz in (3.6, 6.4, 9.2, ch_ - 0.15):
            B.zylinder(D, cx, cy, a + 0.14, zz - 0.15, zz + 0.1, c['eck'], n=24)
            if zz > ch_ - 1: continue
            for k in range(6):
                # Bogenöffnungen der Galerie als dunkle Schlitze
                w_ = 2 * math.pi * (k + 0.5) / 6
                box(D, cx + (a + 0.02) * math.cos(w_), cy + (a + 0.02) * math.sin(w_), zz + 0.45, 0.26, 0.26, 1.6, 'dunkel')
        top = max(top, ch_)
    elif c.get('campanile'):
        a = 1.25 if pfarr else 1.6; ch_ = 13.0 if pfarr else 25.0 if dom else 21.0
        cx, cy = xe - 0.2, D2 - a
        box(W, cx, cy, 0, 2 * a, 2 * a, ch_, wand); ecken(D, cx, cy, a, a, 0, ch_ - 0.3, c['eck'])
        stock = ((7.2, 1, 0.45), (9.8, 2, 0.36)) if pfarr else tuple((zz + ch_ - 21.0, n_, w_) for zz, n_, w_ in ((10.0, 1, 0.5), (13.4, 2, 0.42), (16.8, 3, 0.36)))
        for zz, n_, w_ in stock:
            for i in range(n_):
                uu = 2 * a * (i + 0.5) / n_
                B.bogen(D, (cx - a, cy - a), (1, 0), (0, -1), uu, w_, zz, 1.7, 'dunkel', 0.04, rand=rand)
                B.bogen(D, (cx + a, cy - a), (0, 1), (1, 0), uu, w_, zz, 1.7, 'dunkel', 0.04, rand=rand)
            box(D, cx, cy, zz - 0.35, 2 * a + 0.2, 2 * a + 0.2, 0.18, c['eck'])
        top = max(top, turmdach(D, cx, cy, a, ch_, 'flach', c['turmdach']))
    # im Bau: Gerüst um den Westbau, der Kran steht oben auf dem Mauerwerk
    if bau:
        if wst in ('zwei', 'zwei_achteck'):
            a = (ba + 0.9) / 2 if ba else 1.6
            wx0, wx1, wy, zg = xw - 2 * a + 0.6, xw + 0.6, bn + 2 * a - 0.1, tb
            kx, ky, kz = xw - a + 0.6, -(bn + a - 0.1), tb
        elif wst == 'einer':
            a = 2.3 if saal else 2.2
            wx0, wx1, wy, zg = xw - 0.3, xw + 2 * a - 0.3, max(a, D2 if not ba else 0), tb
            kx, ky, kz = xw + a - 0.3, -0.6, tb
        else:
            wx0, wx1, wy, zg = xr, xw, D2, Hn - 1.6
            kx, ky, kz = (xr + xw) / 2, -0.6, Hn - 1.6
        geruest(D, wx0 - 0.4, wx1 + 0.85, -(wy + 0.85), wy, zg)
        kran(D, kx, ky, kz); top = max(top, kz + 4.6)
        ymax = max(ymax, wy + 0.85)
    # Kreuz auf dem Westgiebel
    if (wst in ('giebel', 'tuermchen', None) or saal) and xr == xw and not (bau and turmbau):
        box(D, xw - 0.1, 0, zr - 0.2, 0.12, 0.12, 1.3, 'eisen'); box(D, xw - 0.1, 0, zr + 0.6, 0.12, 0.62, 0.12, 'eisen')
    W.done(); R.done(solid=0.18); D.done()
    return top, xmin, xmax, ymax


def sizilianisch(c):
    """Arabisch-normannisch: hoher kubischer Bau mit flachem Dach und durchbrochenem Zinnenband, drei rote Kuppeln auf
    Tambouren über dem Mittelschiff, Blendbögen an den Wänden, Glockenturm in drei Geschossen mit roter Kuppel."""
    B.STY = dict(B.STILE['england'], zinne='eckig', bogen='rund'); B.WAND = 'kalkstein'; B.ECK = 'quader'
    W, D = Mesh('wand'), Mesh('teile')
    xe, xw, b, Hk = -7.0, 5.5, 4.4, 8.0
    box(W, (xe + xw) / 2, 0, 0, xw - xe, 2 * b, Hk, 'kalkstein')
    # Zinnenband (kleine, dichte Zinnen wie an San Cataldo)
    B.zinnen_rechteck(D, (xe + xw) / 2, 0, (xw - xe) / 2, b, Hk, m='kalkstein', dicke=0.3, breit=0.35, luecke=0.3)
    # Blendbögen (hohe Spitzbögen) an der Vorder- und Westseite, darin kleine Fenster
    for i in range(5):
        B.bogen(D, (xe, -b), (1, 0), (0, -1), (xw - xe) * (i + 0.5) / 5, 1.8, 0.6, Hk - 1.6, 'ocker', 0.03)
        B.bogen(D, (xe, -b), (1, 0), (0, -1), (xw - xe) * (i + 0.5) / 5, 0.5, Hk - 4.0, 1.3, 'dunkel', 0.05)
    for i in range(3):
        B.bogen(D, (xw, -b), (0, 1), (1, 0), 2 * b * (i + 0.5) / 3, 1.9, 0.6, Hk - 1.6, 'ocker', 0.03)
    B.bogen(D, (xw, -b), (0, 1), (1, 0), b, 1.6, 0, 3.4, 'tuer', 0.06, rand='quader')
    # Kuppeln auf Tambouren
    for kx in (-4.4, -1.4, 1.6):
        B.zylinder(D, kx, 0, 1.45, Hk, Hk + 1.0, 'kalkstein', n=16)
        for k in range(4):
            a = math.pi * 0.25 + k * math.pi / 2
            B.bogen(D, (kx + 1.46 * math.cos(a - 0.3), 1.46 * math.sin(a - 0.3)), (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a)), 0.45, 0.3, Hk + 0.15, 0.7, 'dunkel', 0.04)
        H.kuppel(kx, 0, Hk + 1.0, 1.5, 1.45, 'kuppelrot')
    # Apsis im Osten und Glockenturm im Westen
    E.apsis(D, xe, 2.2, Hk - 2.5, 'kalkstein', 'kalk')
    a, cx = 1.8, xw + 1.6
    z = 0
    for k, (ak, hk) in enumerate(((a, 8.0), (a * 0.88, 3.6), (a * 0.76, 3.0))):
        box(W, cx, 0, z, 2 * ak, 2 * ak, hk, 'kalkstein')
        if k:
            for uu in (-0.45, 0.45):
                B.bogen(D, (cx - ak, -ak), (1, 0), (0, -1), ak + uu * ak, 0.5, z + 0.5, hk - 1.0, 'dunkel', 0.04, rand='quader')
                B.bogen(D, (cx + ak, -ak), (0, 1), (1, 0), ak + uu * ak, 0.5, z + 0.5, hk - 1.0, 'dunkel', 0.04, rand='quader')
        box(D, cx, 0, z + hk - 0.15, 2 * ak + 0.24, 2 * ak + 0.24, 0.2, 'quader')
        z += hk
    H.kuppel(cx, 0, z, a * 0.7, a * 0.7, 'kuppelrot')
    W.done(); D.done()
    return z + a * 0.7, xe - 2.2, cx + a, b


def moschee(c):
    """Freitagsmoschee der Almohaden: Betsaal mit Schiffen quer zur Qibla-Wand (im Osten, −x), jedes unter eigenem
    Satteldach, zum Hof eine Reihe Hufeisenbögen; Hof mit Mauer, Zinnen mit Pyramidenkappen und Brunnen; Minarett aus
    Backstein mit Blendbögen, Zinnen und einem Aufsatz mit Kuppel und vergoldeten Kugeln."""
    B.STY = dict(B.STILE['england'], zinne='pyramide', bogen='hufeisen'); B.WAND = 'kalk'; B.ECK = 'lehmziegel'
    W, R, D = Mesh('wand'), Mesh('dach'), Mesh('teile')
    klein = c.get('klein')
    if klein: xe, xh, xw, b, Hs = -4.2, 1.6, 1.6, 2.2, 4.2
    else: xe, xh, xw, b, Hs = -8.5, 0.0, 8.5, 4.7, 6.4
    # Betsaal
    box(W, (xe + xh) / 2, 0, 0, xh - xe, 2 * b, Hs, 'kalk')
    n = 2 if klein else 5; w = 2 * b / n
    for i in range(n):
        yc = -b + w * (i + 0.5)
        satteldach(R, W, xe, xh, w / 2, Hs, 24, 'rundziegel', 'kalk', ueber=0.12, mitte=yc)
    # Bögen zum Hof (Westseite des Saals)
    for i in range(n * 2):
        B.bogen(D, (xh, -b), (0, 1), (1, 0), 2 * b * (i + 0.5) / (n * 2), 0.95 * w / 2, 0, Hs - 1.6, 'dunkel', 0.05, rand='lehmziegel')
    # Fenster mit Gitter (dunkel) an der Langseite
    for i in range(3 if klein else 5):
        B.bogen(D, (xe, -b), (1, 0), (0, -1), (xh - xe) * (i + 0.5) / (3 if klein else 5), 0.5, Hs - 2.6, 1.3, 'dunkel', 0.05, rand='lehmziegel')
    B.zinnen_rechteck(D, (xe + xh) / 2, 0, (xh - xe) / 2, b, Hs, m='kalk', dicke=0.35, breit=0.5, luecke=0.45)
    top = Hs + b
    ymax = b
    if not klein:
        # Hof mit Mauer, Tor auf der Vorderseite, Brunnen in der Mitte, Boden mit Platten
        hz = 4.2
        for (x0, y0, x1, y1) in ((xh, -b, xw - 0.6, -b + 0.6), (xh, b - 0.6, xw - 0.6, b), (xw - 0.6, -b, xw, b)):
            box(W, (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, hz, 'kalk')
        for (x0, x1, yy) in ((xh, xw, -b + 0.3), (xh, xw, b - 0.3)):
            n_ = int((x1 - x0) / 1.0)
            for i in range(n_):
                xx = x0 + (x1 - x0) * (i + 0.5) / n_
                B.kasten_rot(D, xx, yy, hz, 0.55, 0.6, 0.6, 0.0, 'kalk'); B.kappe(D, xx, yy, hz + 0.6, 0.55, 0.6, 0.0, 'kalk', 0.35)
        n_ = int(2 * b / 1.0)
        for i in range(n_):
            yy = -b + 2 * b * (i + 0.5) / n_
            B.kasten_rot(D, xw - 0.3, yy, hz, 0.6, 0.55, 0.6, 0.0, 'kalk'); B.kappe(D, xw - 0.3, yy, hz + 0.6, 0.6, 0.55, 0.0, 'kalk', 0.35)
        B.bogen(D, (xh, -b), (1, 0), (0, -1), (xw - xh) * 0.5, 1.7, 0, 3.2, 'tuer', 0.05, rand='lehmziegel')
        B.bogen(D, (xw, -b), (0, 1), (1, 0), b, 1.7, 0, 3.2, 'tuer', 0.05, rand='lehmziegel')
        E.platte((xh + xw) / 2, 0, xw - xh - 0.6, 2 * b - 1.2, 0.02, 'kalkstein')
        B.zylinder(D, (xh + xw) / 2, 0, 1.1, 0, 0.5, 'kalkstein', n=16)
        B.zylinder(D, (xh + xw) / 2, 0, 0.95, 0.49, 0.5, 'dunkel', n=16)
        B.zylinder(D, (xh + xw) / 2, 0, 0.18, 0.5, 1.1, 'kalkstein', n=10)
        mx, my, a, hm = xw - 2.0, b - 1.4 + 0.2, 1.5, 17.0
    else:
        mx, my, a, hm = xw + 1.0, 0.0, 0.95, 9.0
    # Minarett
    box(W, mx, my, 0, 2 * a, 2 * a, hm, 'backstein')
    for zz in ((hm * 0.35, hm * 0.62) if klein else (4.5, 8.0, 11.5)):
        B.bogen(D, (mx - a, my - a), (1, 0), (0, -1), a, 0.35 if klein else 0.55, zz, 1.0 if klein else 1.5, 'dunkel', 0.05, rand='lehmziegel')
        B.bogen(D, (mx + a, my - a), (0, 1), (1, 0), a, 0.35 if klein else 0.55, zz, 1.0 if klein else 1.5, 'dunkel', 0.05, rand='lehmziegel')
    if not klein:
        # Blendbögen (Sebka) im oberen Drittel
        for uu in (-0.6, 0.0, 0.6):
            B.bogen(D, (mx - a, my - a), (1, 0), (0, -1), a + uu, 0.5, hm - 3.6, 2.4, 'lehmziegel', 0.035)
            B.bogen(D, (mx + a, my - a), (0, 1), (1, 0), a + uu, 0.5, hm - 3.6, 2.4, 'lehmziegel', 0.035)
    B.zinnen_rechteck(D, mx, my, a, a, hm, m='backstein', dicke=0.25, breit=0.4, luecke=0.3)
    a2, h2 = a * 0.5, (2.0 if klein else 3.2)
    box(W, mx, my, hm, 2 * a2, 2 * a2, h2, 'backstein')
    H.kuppel(mx, my, hm + h2, a2 * 1.05, a2 * 0.9, 'rundziegel')
    zk = hm + h2 + a2 * 0.9
    B.zylinder(D, mx, my, 0.03, zk, zk + 1.2, 'eisen', n=6)
    for k, rk in enumerate((0.22, 0.17, 0.12)): H.kuppel(mx, my, zk + 0.25 + k * 0.38, rk, rk, 'gold')
    top = max(top, zk + 1.3)
    W.done(); R.done(solid=0.12); D.done()
    xmax = max(xw, mx + a); ymax = max(b, abs(my) + a)
    return top, xe, xmax, ymax


# ---------------------------------------------------------------- Klausur einer Abtei (seit 0.8.39)
def kloster(c):
    """Klausur einer Abtei nach Landesart: Kreuzgang um einen Garten mit Brunnen; links hinten der Ostflügel mit
    Kapitelsaal und Dormitorium (zwei Geschosse), vorn das Refektorium (hoher Saal mit Dachreiter), rechts der niedrige
    Westflügel mit dem Cellarium und dem Tor der Laienbrüder, hinten (zur Kirche hin) nur der Kreuzgang.
    Stein, Eckquader und Dach wie bei der Kirche derselben Bauweise. Gibt (Höhe, xmin, xmax, ymax) zurück."""
    B.STY = dict(B.STILE['england'], zinne=c.get('zinne', 'eckig'), bogen='rund'); B.WAND = c['wand']; B.ECK = c['eck']
    W, R, D = Mesh('wand'), Mesh('dach'), Mesh('teile')
    wand, dach, rand, eck = c['wand'], c['dach'], c.get('rand'), c['eck']
    pitch = c['pitch']; tp = math.tan(math.radians(pitch))
    X0, X1, Y0, Y1 = -6.0, 6.0, -5.0, 5.0
    xo, xw, ys, yn = -2.8, 3.6, -2.2, 4.4            # Innenkanten der Flügel (Ost, West, Süd) und die Rückwand im Norden
    gx0, gx1, gy0, gy1 = xo + 1.4, xw - 1.4, ys + 1.4, yn - 1.4   # Garten (innerhalb der Kreuzgangarkaden)
    # Ostflügel: Kapitelsaal und Dormitorium
    Ho, bo, mo = 6.6, (xo - X0) / 2, (X0 + xo) / 2
    box(W, mo, 0, 0, 2 * bo, Y1 - Y0, Ho, wand)
    top = satteldach(R, W, Y0, Y1, bo, Ho, pitch, dach, wand, ueber=0.35, achse='y', mitte=mo)
    for u, z, h, w in ((0.9, 1.0, 1.6, 0.55), (2.3, 1.0, 1.6, 0.55), (0.9, 4.0, 1.3, 0.45), (2.3, 4.0, 1.3, 0.45), (1.6, Ho + 0.5, 0.9, 0.35)):
        B.bogen(D, (X0, Y0), (1, 0), (0, -1), u * (xo - X0) / 3.2, w, z, h, 'dunkel', 0.04, rand=rand)
    fenster_y(D, xo, ys + 0.3, yn, 4.3, 1.2, 0.45, 5, rand)          # Dormitorium über dem Kreuzgang
    # Südflügel: Refektorium
    Hs, bs, ms = 5.0, (ys - Y0) / 2, (Y0 + ys) / 2
    box(W, (xo + X1) / 2, ms, 0, X1 - xo, 2 * bs, Hs, wand)
    zs = satteldach(R, W, xo, X1, bs, Hs, pitch, dach, wand, ueber=0.35, achse='x', mitte=ms, giebel=(False, True))
    fenster_x(D, xo + 0.3, X1 - 0.3, Y0, 1.7, 2.5, 0.65, 4, rand)
    rundfenster(D, (X1, ms), (0, 1), (1, 0), 0, Hs + 0.75, 0.42, rand=rand)
    B.bogen(D, (X1, Y0), (0, 1), (1, 0), bs, 0.7, 1.7, 2.2, 'dunkel', 0.04, rand=rand)
    if c.get('fries'): fries(D, xo, X1, Y0, Hs - 0.3, eck)
    # Dachreiter mit der Glocke über dem Refektorium
    dx_ = X1 - 2.2
    box(W, dx_, ms, zs - 1.0, 0.8, 0.8, 1.9, wand)
    B.bogen(D, (dx_ - 0.4, ms - 0.4), (1, 0), (0, -1), 0.4, 0.34, zs + 0.15, 0.6, 'dunkel', 0.03)
    B.bogen(D, (dx_ + 0.4, ms - 0.4), (0, 1), (1, 0), 0.4, 0.34, zs + 0.15, 0.6, 'dunkel', 0.03)
    art = c.get('west_dach') if c.get('west_dach') in ('helm', 'pyramide') else 'pyramide'
    top = max(top, turmdach(R, dx_, ms, 0.4, zs + 0.9, art, c.get('turmdach', dach)))
    # Westflügel: Cellarium, Tor der Laienbrüder
    Hw, bw, mw = 3.6, (X1 - xw) / 2, (xw + X1) / 2
    box(W, mw, (ys + Y1) / 2, 0, 2 * bw, Y1 - ys, Hw, wand)
    satteldach(R, W, ys, Y1, bw, Hw, pitch, dach, wand, ueber=0.3, achse='y', mitte=mw, giebel=(False, True))
    Lw = Y1 - ys
    B.bogen(D, (X1, ys), (0, 1), (1, 0), Lw * 0.5, 1.3, 0, 2.3, 'dunkel', 0.04, rand=rand)
    for u in (0.18, 0.82): B.bogen(D, (X1, ys), (0, 1), (1, 0), Lw * u, 0.5, 1.4, 1.2, 'dunkel', 0.04, rand=rand)
    # Rückwand im Norden (zur Kirche) mit dem Kreuzgang davor
    box(W, (xo + xw) / 2, (yn + Y1) / 2, 0, xw - xo, Y1 - yn, 3.4, wand)
    # Kreuzgang: Pultdächer an den Flügeln, Arkaden zum Garten (sichtbar: Ost- und Nordgang)
    za, zh = 2.3, 3.2
    R.quad([(xo, ys, zh), (xo, yn, zh), (gx0, gy1, za), (gx0, gy0, za)], [(0, 0), (yn - ys, 0), (yn - ys, 1.6), (0, 1.6)], dach)
    R.quad([(xw, yn, zh - 0.2), (xw, ys, zh - 0.2), (gx1, gy0, za), (gx1, gy1, za)], [(0, 0), (yn - ys, 0), (yn - ys, 1.6), (0, 1.6)], dach)
    R.quad([(xo, ys, zh), (gx0, gy0, za), (gx1, gy0, za), (xw, ys, zh - 0.2)], [(0, 0), (0, 1.6), (gx1 - gx0, 1.6), (xw - xo, 0)], dach)
    R.quad([(xo, yn, zh), (xw, yn, zh - 0.2), (gx1, gy1, za), (gx0, gy1, za)], [(0, 0), (xw - xo, 0), (gx1 - gx0, 1.6), (0, 1.6)], dach)
    for (ax, ay), (bx, by) in (((gx0, gy0), (gx0, gy1)), ((gx0, gy1), (gx1, gy1)), ((gx1, gy1), (gx1, gy0)), ((gx1, gy0), (gx0, gy0))):
        box(W, (ax + bx) / 2, (ay + by) / 2, 0, abs(bx - ax) + 0.28, abs(by - ay) + 0.28, za, wand)
    n_ = 4
    for i in range(n_):
        B.bogen(D, (gx0 + 0.14, gy0), (0, 1), (1, 0), (gy1 - gy0) * (i + 0.5) / n_, 0.62, 0.55, 1.55, 'dunkel', 0.03, rand=rand)
        B.bogen(D, (gx0, gy1 - 0.14), (1, 0), (0, -1), (gx1 - gx0) * (i + 0.5) / n_, 0.62, 0.55, 1.55, 'dunkel', 0.03, rand=rand)
    # Brunnen im Garten
    B.zylinder(D, (gx0 + gx1) / 2, (gy0 + gy1) / 2, 0.45, 0, 0.6, eck, n=14)
    B.zylinder(D, (gx0 + gx1) / 2, (gy0 + gy1) / 2, 0.33, 0.58, 0.62, 'dunkel', n=14)
    # Eckquader nur an den drei Außenecken (vorn links am Ostflügel, vorn rechts am Refektorium, hinten rechts am
    # Westflügel), nicht an den Stößen der Flügel
    if eck != wand:
        for ex, ey, z1 in ((X0, Y0, Ho), (X1, Y0, Hs), (X1, Y1, Hw)):
            sx, sy = (1 if ex > 0 else -1), (1 if ey > 0 else -1); lang = 0.55
            for i in range(int((z1 - 0.2) / 0.55)):
                box(D, ex + sx * 0.02, ey - sy * lang / 2, i * 0.55, 0.05, lang, 0.5, eck)
                lang = 0.35 if lang == 0.55 else 0.55
                box(D, ex - sx * lang / 2, ey + sy * 0.02, i * 0.55, lang, 0.05, 0.5, eck)
    if c.get('sockel'): box(D, 0, 0, -0.1, X1 - X0 + 0.14, Y1 - Y0 + 0.14, 0.45, c['sockel'])
    W.done(); R.done(solid=0.12); D.done()
    return top, X0, X1, Y1


# ---------------------------------------------------------------- Dorfkirchen und Kapellen (seit 0.8.47)
# Die Kirche eines Dorfes, Marktfleckens oder Burgdorfes (dorfkirche_<art>) und die Kapelle eines Weilers (kapelle_<art>),
# nach Landesart um 1190. Holz, wo Dorfkirchen damals noch aus Holz standen (England, Norden, Skandinavien, Polen), Stein,
# wo das Dorf um 1190 längst eine Steinkirche hatte (Rheinland, Frankreich, Süden); die Weilerkapellen im Reich aus Fachwerk.
#   angel   England: Stabwandkirche wie in Greensted (gespaltene Eichenstämme auf der Schwelle), Strohdach, Glockenreiter
#   kelt    Irland, Schottland, Wales: Bruchstein, Anten an der Westwand, Tür mit Sturz, steiles Strohdach, Glockengiebel
#           und Ringkreuz; die Kapelle als Oratorium mit Steindach
#   reich   Rheinland, Alpen: Chorturmkirche (der Turm über dem Chor im Osten), verputzt, Schindeln; die Kapelle in Fachwerk
#   nord    Norddeutschland: Bohlenkirche auf Feldsteinen, Reetdach, frei stehender hölzerner Glockenstapel
#   skand   Skandinavien: Stabkirche, geteert, mit Laubengang (Svalgang), Dachreiter und Drachenköpfen
#   osten   Polen und der Osten: Blockbau mit vorstehenden Balkenköpfen, Schindeldach mit Schutzdach rundum (soboty) und
#           Dachreiter (sygnaturka)
#   ungarn  Ungarn: Rundkirche (Rotunde) mit Apsis und Kegeldach
#   frz     Nordfrankreich: Saal mit Chor und Apsis aus Kalkstein, Strebepfeiler, hölzerner Glockenturm mit Spitzhelm
#   sued    Süden (Okzitanien, Aquitanien, Italien, Iberien, Korsika, Sizilien): Kalkstein, flaches Ziegeldach, Apsis,
#           Glockengiebel (campanile a vela, espadaña) über der Westwand
# Lage wie bei den Kirchen: Schiff längs x, Westgiebel bei +x, Chor im Osten bei −x.

DORF_GEGEND = {'angel': 'england', 'kelt': 'irland', 'reich': 'rheinland', 'nord': 'nord', 'skand': 'skandinavien',
               'osten': 'osten', 'ungarn': 'ungarn', 'frz': 'frankreich', 'sued': 'italien'}


def schiff(W, R, x0, x1, b, h, wand, dach, pitch, ueber=0.45, giebel=(True, True)):
    """Saal (Schiff oder Chor) längs x von x0 bis x1, halbe Breite b, Traufe h, mit Satteldach; gibt die Firsthöhe."""
    box(W, (x0 + x1) / 2, 0, 0, x1 - x0, 2 * b, h, wand)
    return satteldach(R, W, x0, x1, b, h, pitch, dach, wand, ueber=ueber, giebel=giebel)


def kreuz(D, x, y, z, h=1.0, m='balken', w=0.09, ring=False):
    """Kreuz auf einem Giebel (Fuß bei z), der Querbalken längs y; ring: Ringkreuz (Irland)."""
    box(D, x, y, z, w, w, h, m)
    zq = z + h * 0.58
    box(D, x, y, zq, w, h * 0.62, w, m)
    if ring:
        r, zc = h * 0.19, zq + w / 2
        for i in range(12):
            a0, a1 = 2 * math.pi * i / 12, 2 * math.pi * (i + 1) / 12
            B.balken(D, (x, y + r * math.cos(a0), zc + r * math.sin(a0)), (x, y + r * math.cos(a1), zc + r * math.sin(a1)), w * 0.55, m)


def glocke(D, x, y, z, r=0.2):
    """Glocke, die mit der Krone bei z hängt."""
    B.zylinder(D, x, y, r, z - 1.2 * r, z - 0.1 * r, 'bronze', n=12, r1=0.55 * r)
    B.kegeldach(D, x, y, 0.56 * r, z - 0.1 * r, 0.2 * r, 'bronze', n=12)


def dachreiter(D, R2, x, a, zr, pitch, h, wand, dach, spitz, form='pyramide', y=0.0):
    """Dachreiter auf dem First bei x (halbe Seite a): Kasten mit Schallöffnungen, Pyramide oder achteckiger Helm."""
    z0 = zr - a * math.tan(math.radians(pitch)) - 0.08
    box(D, x, y, z0, 2 * a, 2 * a, zr + h - z0, wand)
    for p, d, n in (((x - a, y - a), (1, 0), (0, -1)), ((x + a, y - a), (0, 1), (1, 0))):
        B.bogen(D, p, d, n, a, a * 0.9, zr + h * 0.25, h * 0.6, 'dunkel', 0.03)
    zt = zr + h
    if form == 'pyramide': B.dach_pyramide(R2, x, y, zt, a, a, spitz, dach, ueber=0.14)
    else: B.kegeldach(R2, x, y, a * 1.3, zt, spitz, dach, n=8)
    return zt + spitz


def glockenstuhl(D, R2, x, zr, b=0.38, h=1.05, m='balken', dach='schindel'):
    """Offener Glockenstuhl auf dem Giebel bei x: zwei Pfosten, Riegel, ein Dächlein quer, darunter die Glocke."""
    for sy in (-1, 1): B.balken(D, (x, sy * b, zr - 0.45), (x, sy * b, zr + h), 0.11, m)
    B.balken(D, (x, -b - 0.08, zr + h - 0.08), (x, b + 0.08, zr + h - 0.08), 0.1, m)
    satteldach(R2, D, -b - 0.12, b + 0.12, 0.26, zr + h, 48, dach, m, ueber=0.08, achse='y', mitte=x, giebel=(False, False))
    glocke(D, x, 0, zr + h - 0.14, 0.19)
    return zr + h + 0.3


def glockengiebel(W, D, x, zr, hn, bn, pitch, wand, n=2, dicke=0.5):
    """Glockengiebel aus Stein über der Westwand (campanile a vela, espadaña): die Wand steigt über den Giebel, n offene
    Rundbögen mit Glocken, oben ein Giebelchen mit Kreuz. x ist die Außenseite der Westwand. Gibt die Höhe der Spitze."""
    t = math.tan(math.radians(pitch)); bw = 0.62; pf = 0.28; rr = bw / 2
    breite = n * bw + (n + 1) * pf; hb = breite / 2
    zb = zr + 0.05                                         # Fuß der Öffnungen
    zs = zb + 1.0                                          # Kämpfer
    zo = zs + rr + 0.12                                    # Oberkante der Bögen
    zf = hn + (bn - hb) * t - 0.1                          # Unterkante der Scheibe (unter dem Dach)
    xc, xh = x - dicke / 2, x - dicke
    box(W, xc, 0, zf, dicke, breite, zb - zf, wand)
    for i in range(n + 1):
        box(W, xc, -hb + pf / 2 + i * (bw + pf), zb, dicke, pf, zo - zb, wand)
    for i in range(n):
        yy = -hb + pf + rr + i * (bw + pf)
        # Zwickel über dem Bogen: senkrechte Streifen vom Halbkreis bis zur Oberkante, vorn und hinten, dazu die Laibung
        for k in range(10):
            a0, a1 = math.pi * k / 10, math.pi * (k + 1) / 10
            q0 = (yy + rr * math.cos(a0), zs + rr * math.sin(a0)); q1 = (yy + rr * math.cos(a1), zs + rr * math.sin(a1))
            for xx in (x, xh):
                W.quad([(xx, q0[0], q0[1]), (xx, q1[0], q1[1]), (xx, q1[0], zo), (xx, q0[0], zo)],
                       [(q0[0], q0[1]), (q1[0], q1[1]), (q1[0], zo), (q0[0], zo)], wand)
            W.quad([(x, q0[0], q0[1]), (xh, q0[0], q0[1]), (xh, q1[0], q1[1]), (x, q1[0], q1[1])],
                   [(0, 0), (dicke, 0), (dicke, rr * math.pi / 10), (0, rr * math.pi / 10)], wand)
        glocke(D, xc, yy, zs + rr * 0.55, 0.2)
        B.balken(D, (xc, yy - rr, zs + rr * 0.6), (xc, yy + rr, zs + rr * 0.6), 0.06, 'balken')
    box(W, xc, 0, zo, dicke + 0.06, breite + 0.06, 0.18, wand)
    zg = zo + 0.18; hg = hb * 0.5
    for xx in (x + 0.03, xh - 0.03):
        tri(W, (xx, -hb, zg), (xx, hb, zg), (xx, 0, zg + hg), wand)
    for sy in (-1, 1):
        W.quad([(x + 0.03, sy * hb, zg), (xh - 0.03, sy * hb, zg), (xh - 0.03, 0, zg + hg), (x + 0.03, 0, zg + hg)],
               [(0, 0), (dicke, 0), (dicke, hb), (0, hb)], wand)
    kreuz(D, xc, 0, zg + hg - 0.05, 0.75, 'eisen', 0.06)
    return zg + hg + 0.75


def apsis(W, R, x, r, h, wand, dach, kh, ueber=0.3, n=14):
    """Halbrunde Apsis östlich von x (Mitte auf der Ostwand bei x), mit Halbkegeldach."""
    for k in range(n):
        a0, a1 = math.pi / 2 + math.pi * k / n, math.pi / 2 + math.pi * (k + 1) / n
        W.quad([(x + r * math.cos(a0), r * math.sin(a0), 0), (x + r * math.cos(a1), r * math.sin(a1), 0),
                (x + r * math.cos(a1), r * math.sin(a1), h), (x + r * math.cos(a0), r * math.sin(a0), h)],
               [(a0 * r, 0), (a1 * r, 0), (a1 * r, h), (a0 * r, h)], wand)
    ru, zu = r + ueber, h - ueber * kh / r
    if dach not in R.mats: R.mats.append(dach)
    sl = math.hypot(ru, kh)
    for k in range(n):
        a0, a1 = math.pi / 2 + math.pi * k / n, math.pi / 2 + math.pi * (k + 1) / n
        f = R.bm.faces.new([R.bm.verts.new((x + ru * math.cos(a0), ru * math.sin(a0), zu)), R.bm.verts.new((x + ru * math.cos(a1), ru * math.sin(a1), zu)),
                            R.bm.verts.new((x, 0, h + kh))])
        f.material_index = R.mats.index(dach)
        for l, t in zip(f.loops, [(a0 * ru, 0), (a1 * ru, 0), ((a0 + a1) / 2 * ru, sl)]): l[R.uv].uv = t
    return x - r


def fachwerk_wand(D, p, d, n, L, h, m='balken', zr=None):
    """Fachwerk vor einer Wand (p Anfang, d Richtung, n außen, Länge L, Höhe h): Schwelle, Riegel, Rähm, Ständer, Streben
    an den Enden; zr: Giebelspitze (Giebelwand mit Mittelständer und Kehlbalken)."""
    e = 0.05
    P = lambda u, z: (p[0] + d[0] * u + n[0] * e, p[1] + d[1] * u + n[1] * e, z)
    k = max(2, round(L / 1.25))
    for i in range(k + 1): B.balken(D, P(L * i / k, 0.08), P(L * i / k, h), 0.15, m)
    for z in (0.1, h * 0.52, h - 0.08): B.balken(D, P(0, z), P(L, z), 0.14, m)
    B.balken(D, P(0.12, 0.18), P(L / k - 0.06, h * 0.5), 0.12, m)
    B.balken(D, P(L - 0.12, 0.18), P(L - L / k + 0.06, h * 0.5), 0.12, m)
    if zr is not None:
        B.balken(D, P(L / 2, h), P(L / 2, zr - 0.15), 0.14, m)
        zk = h + (zr - h) * 0.45; uk = L / 2 * (1 - 0.45)
        B.balken(D, P(uk, zk), P(L - uk, zk), 0.12, m)


def blockecken(D, ecken, h, aus=0.3):
    """Vorstehende Balkenköpfe des Blockbaus an den Ecken (x, y, sx, sy: Ecke und Richtung nach außen), je Lage 0,26 m."""
    z, i = 0.13, 0
    while z < h - 0.05:
        for (cx, cy, sx, sy) in ecken:
            if i % 2 == 0: B.balken(D, (cx + sx * aus, cy, z), (cx - sx * 0.04, cy, z), 0.22, 'holz')
            else: B.balken(D, (cx, cy + sy * aus, z), (cx, cy - sy * 0.04, z), 0.22, 'holz')
        z += 0.26; i += 1


def dorfkirche(c):
    """Dorfkirche oder Weilerkapelle (c['klein']) nach c['art']. Gibt (Höhe, xmin, xmax, halbe Breite) der Grundfläche."""
    art, k = c['art'], c.get('klein', False)
    B.STY = dict(B.STILE['england'], zinne='eckig', bogen='rund')
    W, R, R2, D, S = Mesh('wand'), Mesh('dach'), Mesh('dach2'), Mesh('teile'), Mesh('sockel')
    dicke = 0.12
    top = 0.0
    if art == 'angel':
        # Greensted: gespaltene Eichenstämme stehen auf einer Schwelle, Rähm oben, Strohdach; Chor ebenso, aber niedriger
        B.WAND = 'stab'; B.ECK = 'balken'
        Ln, bn, hn = (5.4, 2.0, 2.3) if k else (8.0, 2.6, 2.6)
        zr = schiff(W, R, 0, Ln, bn, hn, 'stab', 'stroh', 55, ueber=0.5); dicke = 0.35
        xmin = 0.0
        teile = [(0, Ln, bn, hn)]
        if not k:
            Lc, bc, hc = 3.4, 1.9, 2.3
            schiff(W, R, -Lc, 0, bc, hc, 'stab', 'stroh', 55, ueber=0.45, giebel=(True, False))
            teile.append((-Lc, 0, bc, hc)); xmin = -Lc
        for (x0, x1, b, h) in teile:
            # Schwelle ringsum, das Rähm nur am Giebel (an den Traufen steckt es im Stroh)
            box(S, (x0 + x1) / 2, 0, -0.1, x1 - x0 + 0.3, 2 * b + 0.3, 0.28, 'bruchstein')
            box(D, (x0 + x1) / 2, -b - 0.03, 0.16, x1 - x0 + 0.08, 0.16, 0.22, 'balken')
            box(D, x1 + 0.03, 0, 0.16, 0.16, 2 * b + 0.08, 0.22, 'balken')
            box(D, x1 + 0.03, 0, h - 0.2, 0.16, 2 * b + 0.08, 0.2, 'balken')
        # Die Traufe des Strohdachs reicht tief: Tür im Westgiebel, darüber ein kleines Fenster im Giebeldreieck
        B.bogen(D, (Ln, -bn), (0, 1), (1, 0), bn, 0.9, 0.38, 1.45 if k else 1.7, 'tuer', 0.06, rand='balken')
        B.bogen(D, (Ln, -bn), (0, 1), (1, 0), bn, 0.26, hn + 0.25, 0.55, 'dunkel', 0.06)
        if k: top = dachreiter(D, R2, Ln - 0.7, 0.4, zr, 55, 0.95, 'stab', 'schindel', 1.1)
        else: top = dachreiter(D, R2, Ln - 0.95, 0.52, zr, 55, 1.25, 'stab', 'schindel', 1.5)
        kreuz(D, 0.05, 0, zr - 0.15, 1.0, 'balken')
        ymax, xmax = bn, Ln
    elif art == 'kelt':
        B.WAND = 'bruchstein'; B.ECK = 'quader'
        Ln, bn, hn = (4.6, 1.9, 2.7) if k else (7.0, 2.6, 3.2)
        if k:
            zr = schiff(W, R, 0, Ln, bn, hn, 'bruchstein', 'steinplatten', 62, ueber=0.2); dicke = 0.25
            xmin = 0.0
        else:
            zr = schiff(W, R, 0, Ln, bn, hn, 'bruchstein', 'stroh', 58, ueber=0.45); dicke = 0.35
            Lc, bc, hc = 3.2, 1.8, 2.8
            schiff(W, R, -Lc, 0, bc, hc, 'bruchstein', 'stroh', 58, ueber=0.4, giebel=(True, False))
            xmin = -Lc
        # Anten: die Längswände laufen an der Westwand ein Stück weiter
        for sy in (-1, 1): box(W, Ln + 0.17, sy * (bn - 0.22), 0, 0.34, 0.44, hn, 'bruchstein')
        ecken(D, Ln / 2, 0, Ln / 2, bn, 0.0, hn - 0.2, 'quader')
        # Westtür mit schrägen Gewänden und Sturz
        D.quad([(Ln + 0.04, -0.48, 0), (Ln + 0.04, 0.48, 0), (Ln + 0.04, 0.38, 1.85), (Ln + 0.04, -0.38, 1.85)],
               [(0, 0), (0.96, 0), (0.86, 1.85), (0.1, 1.85)], 'tuer')
        box(D, Ln + 0.06, 0, 1.85, 0.14, 1.35, 0.32, 'quader')
        B.bogen(D, (Ln, -0.6), (0, 1), (1, 0), 0.6, 0.22, 2.6, 0.6, 'dunkel', 0.04, rand='quader')
        fenster_x(D, 1.2, Ln - 1.2, -bn, 1.6, 0.6, 0.24, 1 if k else 2, None)
        if k:
            kreuz(D, Ln + 0.05, 0, zr - 0.05, 0.85, 'kalkstein', 0.13, ring=True)
            kreuz(D, -0.05, 0, zr - 0.05, 0.7, 'kalkstein', 0.12)
            top = zr + 0.85
        else:
            # Glockengiebel aus Stein auf dem Westgiebel, Ringkreuz auf dem Ostgiebel des Schiffs
            top = glockengiebel(W, D, Ln, zr - 0.15, hn, bn, 58, 'bruchstein', n=1, dicke=0.45)
            kreuz(D, -0.05, 0, zr - 0.1, 0.95, 'kalkstein', 0.13, ring=True)
        ymax, xmax = bn, Ln + 0.34
    elif art == 'reich':
        if k:
            # Fachwerkkapelle: Lehm, weiß gekalkt, Eichenfachwerk, Schindeldach, Dachreiter mit Spitzhelm
            B.WAND = 'putz'
            Ln, bn, hn = 5.2, 2.0, 2.8
            zr = schiff(W, R, 0, Ln, bn, hn, 'putz', 'schindel', 50, ueber=0.4)
            box(S, Ln / 2, 0, -0.1, Ln + 0.14, 2 * bn + 0.14, 0.4, 'bruchstein')
            fachwerk_wand(D, (0, -bn), (1, 0), (0, -1), Ln, hn)
            fachwerk_wand(D, (Ln, -bn), (0, 1), (1, 0), 2 * bn, hn, zr=zr)
            B.bogen(D, (0, -bn), (1, 0), (0, -1), Ln - 1.25, 0.9, 0.3, 1.9, 'tuer', 0.06)
            B.bogen(D, (0, -bn), (1, 0), (0, -1), 1.6, 0.35, 1.3, 0.75, 'dunkel', 0.06)
            top = dachreiter(D, R2, Ln - 0.8, 0.4, zr, 50, 1.0, 'holz', 'schindel', 2.0, form='achteck')
            kreuz(D, Ln - 0.8, 0, top - 0.05, 0.6, 'eisen', 0.05)
            top += 0.6
            xmin, xmax, ymax = 0.0, Ln, bn
        else:
            # Chorturmkirche: der Turm steht über dem Chor im Osten
            B.WAND = 'putz'; B.ECK = 'quader'
            Ln, bn, hn = 7.6, 2.8, 4.4
            zr = schiff(W, R, 0, Ln, bn, hn, 'putz', 'schindel', 50, ueber=0.4)
            box(S, Ln / 2, 0, -0.1, Ln + 0.14, 2 * bn + 0.14, 0.45, 'bruchstein')
            a, ht = 1.95, 10.0
            box(W, -a, 0, 0, 2 * a, 2 * a, ht, 'putz')
            ecken(D, -a, 0, a, a, 0.0, ht - 0.3, 'quader')
            ecken(D, Ln / 2, 0, Ln / 2, bn, 0.0, hn - 0.3, 'quader')
            for uu in (-0.42, 0.42):
                B.bogen(D, (-2 * a, -a), (1, 0), (0, -1), a + uu * a, 0.42, ht - 2.2, 1.4, 'dunkel', 0.04, rand='quader')
                B.bogen(D, (0, -a), (0, 1), (1, 0), a + uu * a, 0.42, ht - 2.2, 1.4, 'dunkel', 0.04, rand='quader')
            B.bogen(D, (-2 * a, -a), (1, 0), (0, -1), a, 0.4, 2.0, 1.2, 'dunkel', 0.04, rand='quader')
            B.dach_pyramide(R2, -a, 0, ht, a, a, 3.6, 'schindel', ueber=0.25)
            kreuz(D, -a, 0, ht + 3.5, 0.9, 'eisen', 0.06)
            B.bogen(D, (0, -bn), (1, 0), (0, -1), Ln - 1.5, 1.1, 0, 2.5, 'tuer', 0.04, rand='quader')
            fenster_x(D, 0.6, Ln - 2.6, -bn, 2.4, 1.1, 0.42, 2, 'quader')
            B.bogen(D, (Ln, -0.5), (0, 1), (1, 0), 0.5, 0.36, 3.0, 0.9, 'dunkel', 0.04, rand='quader')
            top = ht + 4.4
            xmin, xmax, ymax = -2 * a, Ln, bn
    elif art == 'nord':
        # Bohlenkirche auf Feldsteinen, Reetdach; Glocke im frei stehenden Glockenstapel (Kapelle: Glockengalgen)
        B.WAND = 'stab'
        Ln, bn, hn = (5.0, 2.0, 2.5) if k else (8.4, 2.7, 2.9)
        zr = schiff(W, R, 0, Ln, bn, hn, 'stab', 'reet', 52, ueber=0.5); dicke = 0.4
        teile = [(0, Ln, bn, hn)]; xmin = 0.0
        if not k:
            Lc, bc, hc = 3.6, 2.0, 2.6
            schiff(W, R, -Lc, 0, bc, hc, 'stab', 'reet', 52, ueber=0.45, giebel=(True, False))
            teile.append((-Lc, 0, bc, hc)); xmin = -Lc
        for (x0, x1, b, h) in teile:
            box(S, (x0 + x1) / 2, 0, -0.1, x1 - x0 + 0.3, 2 * b + 0.3, 0.42, 'granit')
            for (px, py) in ((x0, -b), (x1, -b), (x1, b)): box(D, px, py, 0.3, 0.26, 0.26, h - 0.3, 'balken')
            box(D, x1 + 0.03, 0, h - 0.2, 0.16, 2 * b + 0.1, 0.2, 'balken')
        # Die Traufe des Reetdachs reicht tief: Tür im Westgiebel, darüber ein kleines Fenster im Giebeldreieck
        B.bogen(D, (Ln, -bn), (0, 1), (1, 0), bn, 0.95, 0.34, 1.6 if k else 1.85, 'tuer', 0.06, rand='balken')
        B.bogen(D, (Ln, -bn), (0, 1), (1, 0), bn, 0.28, hn + 0.25, 0.6, 'dunkel', 0.06)
        kreuz(D, Ln + 0.12, 0, zr - 0.25, 1.0, 'balken')
        top = zr + 0.8
        if k:
            # Glockengalgen neben der Westwand: zwei Pfosten, Querholz, Dächlein, Glocke
            gx, gy = Ln + 1.5, bn - 0.2
            for sy in (-1, 1):
                B.balken(D, (gx, gy + sy * 0.55, 0), (gx, gy + sy * 0.55, 3.1), 0.16, 'balken')
                B.balken(D, (gx - 0.55, gy + sy * 0.55, 0), (gx, gy + sy * 0.55, 1.3), 0.1, 'balken')
                B.balken(D, (gx + 0.55, gy + sy * 0.55, 0), (gx, gy + sy * 0.55, 1.3), 0.1, 'balken')
            B.balken(D, (gx, gy - 0.72, 2.85), (gx, gy + 0.72, 2.85), 0.14, 'balken')
            satteldach(R2, D, gy - 0.6, gy + 0.6, 0.42, 3.15, 40, 'schindel', 'holz', ueber=0.08, achse='y', mitte=gx, giebel=(True, True))
            glocke(D, gx, gy, 2.78, 0.28)
            top = max(top, 3.9)
        else:
            # Glockenstapel hinter dem Schiff: schräge Eckständer, verbretterte Glockenstube, Pyramidendach
            gx, gy, a0, a1, zs = Ln - 1.8, bn + 2.4, 1.25, 0.75, 4.0
            bein = lambda sx, sy, z: (gx + sx * (a0 + (a1 - a0) * z / (zs + 0.3)), gy + sy * (a0 + (a1 - a0) * z / (zs + 0.3)), z)
            for sx in (-1, 1):
                for sy in (-1, 1): B.balken(D, bein(sx, sy, 0), bein(sx, sy, zs + 0.3), 0.2, 'balken')
            # Andreaskreuze vorn und rechts, Riegel auf halber Höhe
            for (p0, p1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1))):
                B.balken(D, bein(*p0, 0.4), bein(*p1, zs * 0.62), 0.11, 'balken')
                B.balken(D, bein(*p1, 0.4), bein(*p0, zs * 0.62), 0.11, 'balken')
                B.balken(D, bein(*p0, zs * 0.66), bein(*p1, zs * 0.66), 0.12, 'balken')
            box(D, gx, gy, zs, 2 * a1 + 0.1, 2 * a1 + 0.1, 1.7, 'stab')
            for p, d, n in (((gx - a1 - 0.05, gy - a1 - 0.05), (1, 0), (0, -1)), ((gx + a1 + 0.05, gy - a1 - 0.05), (0, 1), (1, 0))):
                B.bogen(D, p, d, n, a1 + 0.05, 0.5, zs + 0.45, 0.95, 'dunkel', 0.03)
            B.dach_pyramide(R2, gx, gy, zs + 1.7, a1 + 0.05, a1 + 0.05, 2.0, 'schindel', ueber=0.25)
            kreuz(D, gx, gy, zs + 3.65, 0.7, 'eisen', 0.05)
            top = max(top, zs + 4.4)
        ymax, xmax = bn, Ln
    elif art == 'skand':
        # Stabkirche: geteerte Stabwände, steile Schindeldächer, Laubengang, Dachreiter, Drachenköpfe an den Giebeln
        B.WAND = 'stab_teer'
        Ln, bn, hn = (5.0, 2.0, 3.2) if k else (6.4, 2.4, 3.8)
        zr = schiff(W, R, 0, Ln, bn, hn, 'stab_teer', 'schindel', 60, ueber=0.35)
        box(S, Ln / 2, 0, -0.1, Ln + 0.2, 2 * bn + 0.2, 0.35, 'granit')
        xmin = 0.0; xe = 0.0
        if not k:
            Lc, bc, hc = 3.0, 1.7, 3.2
            zc = schiff(W, R, -Lc, 0, bc, hc, 'stab_teer', 'schindel', 60, ueber=0.3, giebel=(True, False))
            xe = -Lc; xmin = apsis(W, R, -Lc, 1.2, 2.8, 'stab_teer', 'schindel', 1.6)
            box(S, -Lc / 2, 0, -0.1, Lc + 0.2, 2 * bc + 0.2, 0.35, 'granit')
        # Eckpfosten (Stäbe) mit Kapitell
        for (px, py) in ((0, -bn), (Ln, -bn), (Ln, bn)): B.zylinder(D, px, py, 0.17, 0.2, hn, 'stab_teer', n=10)
        # Drachenköpfe an den Firstenden des Schiffs
        for xg, sg in ((Ln + 0.25, 1), (-0.25, -1)):
            B.balken(D, (xg, 0, zr - 0.1), (xg + sg * 0.5, 0, zr + 0.42), 0.1, 'stab_teer')
            B.balken(D, (xg + sg * 0.5, 0, zr + 0.42), (xg + sg * 0.85, 0, zr + 0.36), 0.08, 'stab_teer')
        if not k:
            # Laubengang (Svalgang) vorn und im Westen: Brüstung, Säulchen, Pultdach
            yo, xo, zb = -bn - 1.0, Ln + 1.0, 1.9
            for x in [xe - 0.2 + i * 1.0 for i in range(int((xo - xe + 0.2) / 1.0) + 1)]:
                B.balken(D, (x, yo, 0.2), (x, yo, zb), 0.1, 'stab_teer')
            for y in [yo + i * 1.0 for i in range(1, int((bn - yo) / 1.0) + 1)]:
                B.balken(D, (xo, y, 0.2), (xo, y, zb), 0.1, 'stab_teer')
            box(D, (xe - 0.2 + xo) / 2, yo, 0.2, xo - xe + 0.2, 0.08, 0.75, 'stab_teer')
            for (y0, y1) in ((yo, -0.55), (0.55, bn + 0.1)): box(D, xo, (y0 + y1) / 2, 0.2, 0.08, y1 - y0, 0.75, 'stab_teer')
            pultdach(R2, xe - 0.4, xo + 0.15, -bn, yo - 0.15, 2.55, zb, 'schindel')
            R2.quad([(xo + 0.15, yo - 0.15, zb), (xo + 0.15, bn + 0.3, zb), (Ln, bn + 0.3, 2.55), (Ln, -bn, 2.55)],
                    [(0, 0), (bn + 0.45 - yo, 0), (bn + 0.45 - yo, 1.2), (0, 1.2)], 'schindel')
            box(S, (xe - 0.2 + xo) / 2, (yo - 0.1 - bn) / 2, -0.1, xo - xe + 0.4, -bn - yo + 0.3, 0.25, 'granit')
        B.bogen(D, (Ln, -0.55), (0, 1), (1, 0), 0.55, 0.95, 0.25, 2.2, 'tuer', 0.04, rand='holz')
        B.bogen(D, (0, -bn), (1, 0), (0, -1), Ln * 0.45, 0.22, hn - 1.0, 0.5, 'dunkel', 0.03)
        # Dachreiter mitten auf dem Schiff
        top = dachreiter(D, R2, Ln * 0.5, 0.45 if k else 0.55, zr, 60, 1.1 if k else 1.4, 'stab_teer', 'schindel', 2.2 if k else 2.8)
        kreuz(D, Ln * 0.5, 0, top - 0.08, 0.55, 'eisen', 0.05)
        top += 0.55
        ymax, xmax = bn, Ln
    elif art == 'osten':
        # Blockbau mit Balkenköpfen, hohes Schindeldach, Schutzdach (soboty) rundum, Dachreiter (sygnaturka)
        B.WAND = 'block'
        Ln, bn, hn = (5.0, 2.0, 2.6) if k else (7.6, 2.8, 2.9)
        zr = schiff(W, R, 0, Ln, bn, hn, 'block', 'schindel', 58, ueber=0.45)
        teile = [(0, Ln, bn, hn)]; xmin = 0.0
        if not k:
            Lc, bc, hc = 3.4, 2.0, 2.7
            schiff(W, R, -Lc, 0, bc, hc, 'block', 'schindel', 58, ueber=0.4, giebel=(True, False))
            teile.append((-Lc, 0, bc, hc)); xmin = -Lc
        for (x0, x1, b, h) in teile:
            box(S, (x0 + x1) / 2, 0, -0.1, x1 - x0 + 0.2, 2 * b + 0.2, 0.3, 'bruchstein')
            blockecken(D, [(x0, -b, -1, -1), (x1, -b, 1, -1), (x1, b, 1, 1)], h)
        if not k:
            # Soboty: niedriges Schutzdach vorn und im Westen auf Kopfbändern
            zw, zs, aus = 1.85, 1.3, 1.0
            pultdach(R2, -0.3, Ln + aus, -bn, -bn - aus, zw, zs, 'schindel')
            R2.quad([(Ln + aus, -bn - aus, zs), (Ln + aus, bn + 0.3, zs), (Ln, bn + 0.3, zw), (Ln, -bn, zw)],
                    [(0, 0), (2 * bn + 1.3, 0), (2 * bn + 1.3, 1.1), (0, 1.1)], 'schindel')
            for x in (0.8, Ln / 2, Ln - 0.8): B.balken(D, (x, -bn, 0.7), (x, -bn - aus + 0.12, zs + 0.03), 0.1, 'balken')
            for y in (-bn + 0.8, 0.0, bn - 0.8): B.balken(D, (Ln, y, 0.7), (Ln + aus - 0.12, y, zs + 0.03), 0.1, 'balken')
        D.quad([(Ln - 1.85, -bn - 0.04, 0.3), (Ln - 0.85, -bn - 0.04, 0.3), (Ln - 0.85, -bn - 0.04, 1.72), (Ln - 1.85, -bn - 0.04, 1.72)],
               [(0, 0), (1, 0), (1, 1.42), (0, 1.42)], 'tuer')
        box(D, Ln - 1.35, -bn - 0.06, 1.72, 1.3, 0.12, 0.13, 'balken')
        fenster_x(D, 0.6, Ln - 2.4, -bn, 1.5, 0.5, 0.26, 1 if k else 2, None)
        top = dachreiter(D, R2, Ln - 1.0, 0.38 if k else 0.45, zr, 58, 0.9, 'holz', 'schindel', 1.5, form='achteck')
        kreuz(D, Ln - 1.0, 0, top - 0.05, 0.55, 'eisen', 0.05)
        kreuz(D, 0.05, 0, zr - 0.15, 0.8, 'balken')
        top += 0.55
        ymax, xmax = bn, Ln
    elif art == 'ungarn':
        # Rotunde mit Apsis, Kalkstein, Kegeldach aus Schindeln, Gesims unter der Traufe
        B.WAND = 'kalkstein'
        r, h, ra, ha = (2.3, 4.0, 1.2, 2.7) if k else (3.0, 5.2, 1.7, 3.6)
        B.zylinder(W, 0, 0, r, 0, h, 'kalkstein', n=32)
        B.zylinder(D, 0, 0, r + 0.07, h - 0.3, h, 'quader', n=32)
        B.zylinder(S, 0, 0, r + 0.1, -0.1, 0.4, 'quader', n=32)
        xa = -math.sqrt((r - 0.06) ** 2 - ra ** 2)
        xmin = apsis(W, R, xa, ra, ha, 'kalkstein', 'schindel', ha * 0.3 + 0.1 if k else 1.2)
        kh = r * 1.0
        B.kegeldach(R, 0, 0, r + 0.35, h - 0.35, kh + 0.35, 'schindel', n=32)
        # Fenster und Tür auf der sichtbaren Rundung (Normalen nach vorn und rechts)
        def auf(a, u, b, z0, hh, m, rnd=None):
            p = (r * math.cos(a), r * math.sin(a)); n = (math.cos(a), math.sin(a)); d = (-math.sin(a), math.cos(a))
            B.bogen(D, p, d, n, u, b, z0, hh, m, 0.07, rand=rnd)
        auf(math.radians(-55), 0, 1.0 if not k else 0.85, 0, 2.3 if not k else 2.0, 'tuer', 'quader')
        for a in ((-100, -15, 25) if not k else (-110, 10)):
            auf(math.radians(a), 0, 0.3, h * 0.55, 1.0 if not k else 0.8, 'dunkel', 'quader')
        kreuz(D, 0, 0, h - 0.35 + kh + 0.2, 0.9, 'eisen', 0.06)
        top = h + kh + 0.9
        ymax, xmax = r, r
    elif art == 'frz':
        # Kalksteinsaal mit Chor und Apsis, Strebepfeiler an den Westecken, Flachziegeldach, hölzerner Glockenturm mit Spitzhelm aus Schiefer (Kapelle: Glockengiebel aus Stein)
        B.WAND = 'kalkstein'; B.ECK = 'quader'
        Ln, bn, hn = (5.2, 2.1, 3.6) if k else (7.6, 2.7, 4.6)
        zr = schiff(W, R, 0, Ln, bn, hn, 'kalkstein', 'flachziegel', 50, ueber=0.35)
        box(S, Ln / 2, 0, -0.1, Ln + 0.14, 2 * bn + 0.14, 0.4, 'quader')
        ecken(D, Ln / 2, 0, Ln / 2, bn, 0.0, hn - 0.2, 'quader')
        if k:
            xmin = apsis(W, R, 0, 1.6, 3.0, 'kalkstein', 'flachziegel', 1.3)
        else:
            Lc, bc, hc = 2.4, 2.1, 4.0
            schiff(W, R, -Lc, 0, bc, hc, 'kalkstein', 'flachziegel', 50, ueber=0.3, giebel=(False, False))
            xmin = apsis(W, R, -Lc, 2.0, 3.8, 'kalkstein', 'flachziegel', 1.6)
            for sy in (-1, 1): box(W, Ln - 0.3, sy * (bn + 0.25), 0, 0.6, 0.5, 3.0, 'quader')
            for xx in (2.6, 5.0): box(W, xx, -bn - 0.2, 0, 0.5, 0.4, 2.6, 'quader')
        fries(D, 0.2, Ln - 0.2, -bn, hn - 0.62, 'quader')
        B.bogen(D, (Ln, -bn), (0, 1), (1, 0), bn, 1.2 if not k else 1.0, 0, 2.6 if not k else 2.3, 'tuer', 0.04, rand='quader')
        rundfenster(D, (Ln, -bn), (0, 1), (1, 0), bn, hn + 0.6 if not k else hn + 0.3, 0.32, 'dunkel', 'quader')
        fenster_x(D, 0.6, Ln - 1.4, -bn, 2.2 if not k else 1.8, 1.0, 0.36, 2 if not k else 1, 'quader')
        if k:
            top = glockengiebel(W, D, Ln, zr - 0.2, hn, bn, 50, 'kalkstein', n=1, dicke=0.45)
        else:
            top = dachreiter(D, R2, Ln - 1.0, 0.62, zr, 50, 1.7, 'holz', 'schiefer', 3.4, form='achteck')
            kreuz(D, Ln - 1.0, 0, top - 0.05, 0.7, 'eisen', 0.05); top += 0.7
        ymax, xmax = bn, Ln
    elif art == 'sued':
        # Kalkstein, flaches Hohlziegeldach, halbrunde Apsis, Glockengiebel über der Westwand
        B.WAND = 'kalkstein'; B.ECK = 'quader'
        Ln, bn, hn = (5.2, 2.1, 3.8) if k else (7.8, 2.9, 4.8)
        zr = schiff(W, R, 0, Ln, bn, hn, 'kalkstein', 'rundziegel', 22, ueber=0.3)
        box(S, Ln / 2, 0, -0.1, Ln + 0.14, 2 * bn + 0.14, 0.35, 'quader')
        ecken(D, Ln / 2, 0, Ln / 2, bn, 0.0, hn - 0.2, 'quader')
        xmin = apsis(W, R, 0, 1.5 if k else 2.1, 3.0 if k else 3.9, 'kalkstein', 'rundziegel', 0.8 if k else 1.0)
        fries(D, 0.2, Ln - 0.2, -bn, hn - 0.62, 'quader')
        B.bogen(D, (Ln, -bn), (0, 1), (1, 0), bn, 1.1 if not k else 0.95, 0, 2.5 if not k else 2.2, 'tuer', 0.04, rand='quader')
        rundfenster(D, (Ln, -bn), (0, 1), (1, 0), bn, hn - 0.2 if not k else hn - 0.6, 0.3, 'dunkel', 'quader')
        fenster_x(D, 0.8, Ln - 1.6, -bn, 2.4 if not k else 2.0, 1.0, 0.3, 2 if not k else 1, 'quader')
        top = glockengiebel(W, D, Ln, zr - 0.1, hn, bn, 22, 'kalkstein', n=1 if k else 2, dicke=0.55)
        ymax, xmax = bn, Ln
    else:
        raise ValueError(art)
    W.done(); R.done(solid=dicke); R2.done(solid=0.08); D.done()
    if S.bm.faces: S.done()
    else: S.bm.free()
    return max(top, 1.0), xmin, xmax, ymax


DORF_ARTEN = ('angel', 'kelt', 'reich', 'nord', 'skand', 'osten', 'ungarn', 'frz', 'sued')


BAUTEN = {**{k: (basilika, v) for k, v in KIRCHEN.items()},
          'sizilianisch': (sizilianisch, {}), 'moschee': (moschee, {}), 'masjid': (moschee, {'klein': True})}
for _k, _v in DOM.items():
    _c = {**KIRCHEN.get(_k, {}), **_v, 'dom': True}
    if _c.get('form') is None: _c.pop('form', None)
    BAUTEN[f'dom_{_k}'] = (basilika, _c)
    BAUTEN[f'dom_{_k}_bau'] = (basilika, {**_c, 'bau': True})
# Klausur je Bauweise (Sizilien mit dem Stein und den Ziegeln der Kathedrale von Cefalù)
for _k, _v in {**KIRCHEN, 'sizilianisch': DOM['sizilianisch']}.items():
    BAUTEN[f'kloster_{_k}'] = (kloster, dict(_v))
for _k, _v in PFARR.items():
    _c = {**KIRCHEN[_k], 'west': 'einer', **_v, 'pfarr': True, 'kuppeln': 0, 'querhaus': False, 'vierung': None, 'strebe': False, 'rose': False}
    if _v.get('west') != 'giebel': _c['campanile'] = False
    BAUTEN[f'pfarr_{_k}'] = (basilika, _c)
for _k in DORF_ARTEN:
    BAUTEN[f'dorfkirche_{_k}'] = (dorfkirche, {'art': _k})
    BAUTEN[f'kapelle_{_k}'] = (dorfkirche, {'art': _k, 'klein': True})


EIGENER_NAME = ('dom_', 'pfarr_', 'kloster_', 'dorfkirche_', 'kapelle_')


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'haeuser.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    wahl = list(BAUTEN) if WAHL == 'alle' else WAHL.split(',')
    for name in wahl:
        if NUR and name not in NUR: continue
        fn, c = BAUTEN[name]
        for winter in ([False, True] if WINTER else [False]):
            # --weiter 1: schon gerenderte Bilder überspringen (nach einem Abbruch)
            key = ('kirche_' if name not in ('moschee', 'masjid') and not name.startswith(EIGENER_NAME) else '') + name + ('_winter' if winter else '')
            if opt.get('weiter') and key in meta and os.path.exists(os.path.join(OUT, key + '.png')): continue
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            top, xmin, xmax, ymax = fn(c)
            # Auf die Mitte der Grundfläche schieben (Fußpunkt im Spiel)
            bpy.context.view_layer.update()
            dx = -(xmin + xmax) / 2
            for o in bpy.context.scene.objects:
                if o.parent is None: o.location.x += dx
            obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
            if LEBEN: _leben(name, obs, winter)
            if winter: B.schnee(obs)
            klein = name == 'masjid' or name.startswith('pfarr_')
            cell = (900 if klein or name.startswith('dorfkirche_') else 640 if name.startswith('kapelle_') else 1000 if name.startswith('kloster_')
                    else 1700 if name.startswith('dom_') else 1400)
            sc, cam = B.szene(cell, top * 0.42)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            def px(v):
                fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
            L, Dd = xmax - xmin, 2 * ymax
            key = ('kirche_' if name not in ('moschee', 'masjid') and not name.startswith(EIGENER_NAME) else '') + name + ('_winter' if winter else '')
            sc.render.filepath = os.path.join(OUT, key + '.png')
            if opt.get('probe'): print('gebaut', key, round(top, 1), round(L, 1), round(Dd, 1), flush=True); continue
            bpy.ops.render.render(write_still=True)
            meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': E.PXM, 'grund': [round(L, 2), round(Dd, 2)], 'hoehe': round(top, 2), 'rauch': None,
                         'ecken': [px((-L / 2, -Dd / 2, 0)), px((L / 2, -Dd / 2, 0)), px((L / 2, Dd / 2, 0)), px((-L / 2, Dd / 2, 0))]}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
