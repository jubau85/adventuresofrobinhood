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
    elif name.startswith(('dom_', 'pfarr_', 'kloster_')): stil = name.split('_')[1]
    else: stil = name
    bau = name.endswith('_bau')
    efeu = 0.0 if bau or stil == 'moschee' else 0.6 if name.startswith('dom_') else 1.0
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
            key = ('kirche_' if name not in ('moschee', 'masjid') and not name.startswith(('dom_', 'pfarr_', 'kloster_')) else '') + name + ('_winter' if winter else '')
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
            cell = 900 if klein else 1000 if name.startswith('kloster_') else 1700 if name.startswith('dom_') else 1400
            sc, cam = B.szene(cell, top * 0.42)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            def px(v):
                fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
            L, Dd = xmax - xmin, 2 * ymax
            key = ('kirche_' if name not in ('moschee', 'masjid') and not name.startswith(('dom_', 'pfarr_', 'kloster_')) else '') + name + ('_winter' if winter else '')
            sc.render.filepath = os.path.join(OUT, key + '.png')
            if opt.get('probe'): print('gebaut', key, round(top, 1), round(L, 1), round(Dd, 1), flush=True); continue
            bpy.ops.render.render(write_still=True)
            meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': E.PXM, 'grund': [round(L, 2), round(Dd, 2)], 'hoehe': round(top, 2), 'rauch': None,
                         'ecken': [px((-L / 2, -Dd / 2, 0)), px((L / 2, -Dd / 2, 0)), px((L / 2, Dd / 2, 0)), px((-L / 2, Dd / 2, 0))]}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
