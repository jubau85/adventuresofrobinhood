# Burg-Baukasten in Blender: die Teile der Holzburg (Palisade, Ecken, Ecktürme, Tortürme, Motte) mit denselben
# Materialien, derselben Kamera und Sonne wie die Häuser (tools/haus_baukasten.py), damit Burgen und Häuser zusammen
# wie aus einem Guss wirken. Gebaut nach Burgen um 1190: Palisade aus gespaltenen, oben angespitzten Stämmen mit Riegeln
# und Wehrgang innen, Türme aus Eckpfosten mit senkrechter Bretterwand, Streben und vorkragendem Obergeschoss mit
# Schießöffnungen unter einem Schindeldach, die Motte als Erdhügel mit Turm, Palisadenkranz und einer Holztreppe.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/burg_baukasten.py -- <ausgabe-ordner> holz [--nur palisade_x_innen,...]
#     [--samples 24] [--varianten heil,winter,schaden_1,schaden_2,schaden_1_winter,schaden_2_winter]
#     [--stil england|frankreich|reich|italien|sued|andalus|nord|skandinavien]   (nur stein und stadt, siehe STILE)
# Regionale Bauweisen packt tools/burgstil_packen.py nach assets/burgstile/<stil>_<kit>/ und src/burgstile.js.
# Ausgabe wie ein geliefertes Paket: <teil>[_schaden_N][_winter].png in vierfacher Größe (ein Feld 256 × 128 px) und
# holzburg.json mit dem Fußpunkt je Teil (untere Ecke des Feldes, bei der Motte die untere Ecke ihres unteren Feldes).
# Packen wie bisher: python3 -I tools/holzburg.py assets <ausgabe-ordner>
#
# Lage im Spiel: Jedes Teil steht auf einem Feld des Rings (3,3 m); die Palisade läuft durch die Feldmitte, ein Eckturm
# und ein Torturm füllen das ganze Feld (die Palisade der Nachbarfelder stößt an ihre Wände). Spielkoordinaten (gx, gy)
# liegen in Blender bei (gx · 3,3; −gy · 3,3), die Kamera schaut wie bei den Häusern von rechts vorn.
import bpy, bmesh, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import haus_baukasten as H
from mathutils import Vector

OUT, KIT = H.OUT, H.WHICH
opt = H.opt
T = 3.3                                   # Feld in Metern
SRC_K = 4                                 # Bildpunkte je Weltpixel (wie die gelieferten Pakete)
PXM = 64 * SRC_K / (T * math.sqrt(2))     # Bildpunkte je Meter waagerecht (≈ 54,9)
SAMPLES = int(opt.get('samples', 24))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
VARIANTEN = opt.get('varianten', 'heil,winter,schaden_1,schaden_2,schaden_1_winter,schaden_2_winter').split(',')
os.makedirs(OUT, exist_ok=True)

# Bauweise der Steinburg und der Stadtmauer (--stil), je Reich der Karte (Zuordnung im Spiel: BURG_REICH in render.js).
# england ist der bisherige Baukasten (Normannen: Bruchstein, eckige Türme, Bergfried nach Rochester); die anderen
# folgen Burgen um 1190:
#   frankreich   Philipp August (Louvre, ab 1190): runde Türme mit Kegeldach aus Schiefer, runder Donjon, Tor zwischen
#                zwei Rundtürmen
#   reich        Staufer (Trifels, Wildenberg, Gelnhausen): Bruchstein mit Buckelquadern aus rotem Sandstein, Bergfried
#                und Palas mit Arkadenfenstern, Türme mit steilem Zeltdach aus Schiefer
#   italien      Lombardei (Kommunen): Backstein mit Tuffstein an Ecken und Bögen, flache Türme mit Zinnen, Geschlechter-
#                turm und Palazzo unter Mönch-und-Nonne-Ziegeln
#   sued         Kastilien, León, Aragón, Portugal, Sizilien: ockerfarbener Bruchstein, Zinnen mit Pyramidenkappen,
#                Turm der Huldigung (torre del homenaje) mit flachem Wohnbau
#   andalus      Almohaden (Sevilla, Badajoz, Alcalá de Guadaíra): Stampflehm in Lagen, Zinnen mit Pyramidenkappen,
#                Hufeisenbögen aus Ziegel, Turm und flacher Hofbau
#   nord         Dänemark unter den Waldemaren (Valdemarsmuren, Søborg), Niederlande, Polen, Preußen: Backstein auf
#                Feldsteinsockel, steile Ziegeldächer, Bergfried und Palas
#   skandinavien Schweden und Norwegen (Sverresborg, Kalmar): Feldstein (Granit), steile Schindeldächer, Bergfried und
#                Palas
STILE = {
    'england': dict(wand='kalkstein', eck='quader', zinne='eckig', turm='eckig', dach=None, tor='eckig', tordach=None,
                    donjon='rochester', sturm='rund', fturm='rund', bogen='rund', palas=None),
    'frankreich': dict(wand='kalkstein', eck='quader', zinne='eckig', turm='rund', dach='schiefer', tor='eckig',
                       tordach='schiefer', donjon='rund', sturm='rund', fturm='rund', bogen='rund', palas=None),
    'reich': dict(wand='bruchstein', eck='sandstein_rot', zinne='eckig', turm='eckig', dach='schiefer', tor='eckig',
                  tordach='schiefer', donjon='bergfried', sturm='eckig', fturm='eckig', bogen='rund', palas='schiefer',
                  bergfried_dach=None),
    'italien': dict(wand='backstein', eck='tuff', zinne='eckig', turm='eckig', dach=None, tor='eckig', tordach=None,
                    donjon='torre', sturm='eckig', fturm='eckig', bogen='rund', palas='rundziegel'),
    'sued': dict(wand='ocker', eck='tuff', zinne='pyramide', turm='eckig', dach=None, tor='eckig', tordach=None,
                 donjon='torre', sturm='eckig', fturm='eckig', bogen='rund', palas=None),
    'andalus': dict(wand='stampflehm', eck='lehmziegel', zinne='pyramide', turm='eckig', dach=None, tor='eckig',
                    tordach=None, donjon='torre', sturm='eckig', fturm='eckig', bogen='hufeisen', palas=None),
    'nord': dict(wand='backstein', eck='granit', zinne='eckig', turm='eckig', dach='flachziegel', tor='eckig',
                 tordach='flachziegel', donjon='bergfried', sturm='eckig', fturm='eckig', bogen='rund',
                 palas='flachziegel', bergfried_dach='flachziegel'),
    'skandinavien': dict(wand='granit', eck='quader', zinne='eckig', turm='eckig', dach='schindel', tor='eckig',
                         tordach='schindel', donjon='bergfried', sturm='eckig', fturm='eckig', bogen='rund',
                         palas='schindel', bergfried_dach='schindel'),
}
STIL = opt.get('stil', 'england')
LEBEN = opt.get('leben', '1') != '0'
STY = STILE[STIL]
ECK = STY['eck']                            # Ecken, Bögen, Gesimse


def G(gx, gy, z=0.0):
    # Spielkoordinaten (Felder) -> Blender (Meter)
    return (gx * T, -gy * T, z)


# ---------------------------------------------------------------- eigene Materialien
def mat_eigen(kind):
    if kind in H.MATS: return H.MATS[kind]
    if kind == 'fahne':
        # reines Magenta: das Spiel färbt es in die Farbe des Herrn
        m = bpy.data.materials.new('fahne'); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.55, 0.0, 0.55, 1); b.inputs['Roughness'].default_value = 0.8
    elif kind == 'gras':
        m, nt, bsdf, uv = H.node_mat('gras')
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.8; n.inputs['Detail'].default_value = 8
        nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 9; n2.inputs['Detail'].default_value = 4
        nt.links.new(uv.outputs['UV'], n2.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = 0.5
        nt.links.new(n.outputs['Fac'], mx.inputs[0]); nt.links.new(n2.outputs['Fac'], mx.inputs[2])
        nt.links.new(H.ramp(nt, mx.outputs[0], [(0.45, (0.27, 0.36, 0.14)), (0.7, (0.36, 0.47, 0.19)), (0.95, (0.45, 0.53, 0.24))]), bsdf.inputs['Base Color'])
        H.bump(nt, bsdf, n2.outputs['Fac'], 0.4, 0.03)
    elif kind == 'pfahl':
        # Stämme: senkrechte Maserung, Rinde in Streifen, unten dunkler (Erde, Nässe)
        m, nt, bsdf, uv = H.node_mat('pfahl')
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6
        nt.links.new(H.scaled_uv(nt, uv, 14, 1.2), n.inputs['Vector'])
        c = H.ramp(nt, n.outputs['Fac'], [(0.3, (0.30, 0.22, 0.14)), (0.55, (0.44, 0.34, 0.22)), (0.75, (0.52, 0.42, 0.29))])
        nt.links.new(H.grime(nt, uv, c, height=0.8), bsdf.inputs['Base Color']); H.bump(nt, bsdf, n.outputs['Fac'], 0.7, 0.02)
    elif kind == 'brett':
        # senkrechte Bretter mit dunklen Fugen alle 0,28 m
        m, nt, bsdf, uv = H.node_mat('brett')
        b = nt.nodes.new('ShaderNodeTexBrick'); nt.links.new(uv.outputs['UV'], b.inputs['Vector'])
        b.inputs['Brick Width'].default_value = 0.28; b.inputs['Row Height'].default_value = 12; b.inputs['Mortar Size'].default_value = 0.012
        b.offset = 0.0
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6
        nt.links.new(H.scaled_uv(nt, uv, 20, 1.5), n.inputs['Vector'])
        wood = H.ramp(nt, n.outputs['Fac'], [(0.3, (0.33, 0.25, 0.16)), (0.7, (0.47, 0.37, 0.24))])
        fuge = nt.nodes.new('ShaderNodeMix'); fuge.data_type = 'RGBA'; nt.links.new(b.outputs['Fac'], fuge.inputs['Factor'])
        nt.links.new(wood, fuge.inputs[6]); fuge.inputs[7].default_value = (*H.L((0.10, 0.08, 0.05)), 1)
        nt.links.new(H.grime(nt, uv, fuge.outputs[2]), bsdf.inputs['Base Color']); H.bump(nt, bsdf, b.outputs['Fac'], 0.6, 0.02)
    elif kind == 'ocker':
        # Bruchstein in Ocker (Kastilien, Aragón, Sizilien): wie kalkstein im Hauskasten, wärmer und gelber
        m, nt, bsdf, uv = H.node_mat('ocker')
        v = nt.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 1
        nt.links.new(H.scaled_uv(nt, uv, 3.2, 4.2), v.inputs['Vector'])
        vc = nt.nodes.new('ShaderNodeTexVoronoi'); vc.inputs['Scale'].default_value = 1; nt.links.new(H.scaled_uv(nt, uv, 3.2, 4.2), vc.inputs['Vector'])
        stone = H.ramp(nt, vc.outputs['Color'], [(0.0, (0.58, 0.45, 0.30)), (0.5, (0.70, 0.57, 0.39)), (1.0, (0.78, 0.66, 0.47))])
        mortar = nt.nodes.new('ShaderNodeMath'); mortar.operation = 'LESS_THAN'; mortar.inputs[1].default_value = 0.06
        nt.links.new(v.outputs['Distance'], mortar.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(mortar.outputs[0], mix.inputs['Factor'])
        nt.links.new(stone, mix.inputs[6]); mix.inputs[7].default_value = (*H.L((0.52, 0.44, 0.33)), 1)
        nt.links.new(H.grime(nt, uv, mix.outputs[2]), bsdf.inputs['Base Color']); H.bump(nt, bsdf, v.outputs['Distance'], 0.8, 0.04)
    elif kind == 'russ':
        # verkohltes Holz (Brandpfeile)
        m, nt, bsdf, uv = H.node_mat('russ')
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
        nt.links.new(H.ramp(nt, n.outputs['Fac'], [(0.4, (0.05, 0.04, 0.03)), (0.7, (0.16, 0.12, 0.08))]), bsdf.inputs['Base Color'])
    else:
        return H.mat(kind)
    H.MATS[kind] = m
    return m


H_mat_alt = H.mat
def mat(kind):
    return mat_eigen(kind) if kind in ('fahne', 'gras', 'pfahl', 'brett', 'russ', 'ocker') else H_mat_alt(kind)
H.mat = mat                               # Mesh.done() holt die Materialien über H.mat


# ---------------------------------------------------------------- Bauteile
def pfahl(M, x, y, r, h, spitze=0.35, n=7, m='pfahl', bruch=0.0, rng=None):
    """Stamm als n-Eck mit Spitze; bruch > 0: oben abgebrochen (schräg, ohne Spitze)."""
    ring = []
    pts0 = [(x + r * math.cos(2 * math.pi * k / n + 0.3), y + r * math.sin(2 * math.pi * k / n + 0.3)) for k in range(n)]
    top = h - bruch
    for k in range(n):
        a, b = pts0[k], pts0[(k + 1) % n]
        za = top + (0.25 * math.sin(k * 1.7) if bruch else 0); zb = top + (0.25 * math.sin((k + 1) * 1.7) if bruch else 0)
        u0, u1 = k * 2 * math.pi * r / n, (k + 1) * 2 * math.pi * r / n
        M.quad([(a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], zb), (a[0], a[1], za)], [(u0, 0), (u1, 0), (u1, zb), (u0, za)], m)
        if not bruch and spitze:
            f = M.bm.faces.new([M.bm.verts.new((a[0], a[1], top)), M.bm.verts.new((b[0], b[1], top)), M.bm.verts.new((x, y, top + spitze))])
            if m not in M.mats: M.mats.append(m)
            f.material_index = M.mats.index(m)
            for l, t in zip(f.loops, [(u0, top), (u1, top), ((u0 + u1) / 2, top + spitze)]): l[M.uv].uv = t
    if bruch:
        f = M.bm.faces.new([M.bm.verts.new((p[0], p[1], top + 0.25 * math.sin(k * 1.7))) for k, p in enumerate(pts0)])
        if 'russ' not in M.mats: M.mats.append('russ')
        f.material_index = M.mats.index('russ')
        for k, l in enumerate(f.loops): l[M.uv].uv = (pts0[k][0], pts0[k][1])


def liegend(M, a, b, r, m='pfahl'):
    """Liegender Stamm von a nach b (je x, y, z), als Vierkant mit leicht gerundeten Ecken genügt hier."""
    ax, ay, az = a; bx, by, bz = b
    d = Vector((bx - ax, by - ay, bz - az)); Lg = d.length; d.normalize()
    s = d.cross(Vector((0, 0, 1)))
    if s.length < 1e-3: s = Vector((1, 0, 0))
    s.normalize(); u = s.cross(d)
    n = 6
    ring_a = [Vector(a) + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    ring_b = [Vector(b) + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    for k in range(n):
        M.quad([tuple(ring_a[k]), tuple(ring_a[(k + 1) % n]), tuple(ring_b[(k + 1) % n]), tuple(ring_b[k])],
               [(k * 0.1, 0), ((k + 1) * 0.1, 0), ((k + 1) * 0.1, Lg), (k * 0.1, Lg)], m)


def balken(M, a, b, w, m='balken'):
    """Kantholz von a nach b mit Querschnitt w × w (auch schräg: Streben)."""
    ax, ay, az = a; bx, by, bz = b
    d = Vector((bx - ax, by - ay, bz - az)); Lg = d.length; d.normalize()
    s = d.cross(Vector((0, 0, 1)))
    if s.length < 1e-3: s = Vector((1, 0, 0))
    s.normalize(); u = s.cross(d)
    h = w / 2
    ca = [Vector(a) + s * sx * h + u * sy * h for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    cb = [Vector(b) + s * sx * h + u * sy * h for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(4):
        M.quad([tuple(ca[k]), tuple(ca[(k + 1) % 4]), tuple(cb[(k + 1) % 4]), tuple(cb[k])], [(0, 0), (w, 0), (w, Lg), (0, Lg)], m)
    M.quad([tuple(cb[0]), tuple(cb[1]), tuple(cb[2]), tuple(cb[3])], [(0, 0), (w, 0), (w, w), (0, w)], m)
    M.quad([tuple(ca[3]), tuple(ca[2]), tuple(ca[1]), tuple(ca[0])], [(0, 0), (w, 0), (w, w), (0, w)], m)


def fahne(x, y, z0, hoehe=1.6, lang=0.9):
    """Fahnenstange mit Wimpel (Magenta), der Wimpel weht nach links (vom Betrachter aus nach hinten links)."""
    F = H.Mesh('fahne')
    balken(F, (x, y, z0), (x, y, z0 + hoehe), 0.05, 'balken')
    zt = z0 + hoehe - 0.05
    n = 8
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        w0, w1 = 0.42 * (1 - t0 * 0.75), 0.42 * (1 - t1 * 0.75)
        def p(t, dz): return (x - t * lang * 0.7 + 0.05 * math.sin(t * 7), y - t * lang * 0.7 - 0.05 * math.sin(t * 7), zt - dz)
        F.quad([p(t0, 0), p(t1, 0), p(t1, w1), p(t0, w0)], [(t0, 0), (t1, 0), (t1, w1), (t0, w0)], 'fahne')
    F.done()


def dach_pyramide(M, cx, cy, z0, a, b, h, m='schindel', ueber=0.35, nur=(0, 1, 2, 3)):
    """Pyramidendach über dem Rechteck (cx ± a, cy ± b) ab Höhe z0, Spitze h darüber, Traufe ueber vorstehend."""
    a += ueber; b += ueber
    ecken = [(cx - a, cy - b), (cx + a, cy - b), (cx + a, cy + b), (cx - a, cy + b)]
    sp = (cx, cy, z0 + h)
    for k in nur:
        p, q = ecken[k], ecken[(k + 1) % 4]
        Lk = math.hypot(q[0] - p[0], q[1] - p[1])
        f = M.bm.faces.new([M.bm.verts.new((p[0], p[1], z0)), M.bm.verts.new((q[0], q[1], z0)), M.bm.verts.new(sp)])
        if m not in M.mats: M.mats.append(m)
        f.material_index = M.mats.index(m)
        sl = math.hypot(h, (b if k % 2 == 0 else a))
        for l, t in zip(f.loops, [(0, 0), (Lk, 0), (Lk / 2, sl)]): l[M.uv].uv = t


# ---------------------------------------------------------------- Holzburg
PAL_H = 3.9          # Stämme
PAL_R = 0.155
WG_Z = 2.55          # Wehrgang
WG_B = 0.95


def palisade(arme, hof, st=0, rng=None, wg=True):
    """arme: Richtungen (Spiel) vom Feldmittelpunkt aus, z. B. [(-1, 0), (1, 0)]; hof: Richtung zum Hof (Spiel)."""
    rng = rng or random.Random(1)
    M = H.Mesh('palisade'); R_ = H.Mesh('wehrgang')
    stz = 0.3                                       # Abstand der Stämme
    punkte = {(0.0, 0.0)}
    for d in arme:
        for k in range(1, 6):
            punkte.add((d[0] * k * stz, d[1] * k * stz))
    # Bresche: in Stufe 2 fehlen mittlere Stämme des längsten Arms, in Stufe 1 sind ein paar abgebrochen
    punkte = sorted(punkte)
    weg = set()
    if st == 2:
        mitte = [p for p in punkte if abs(p[0]) + abs(p[1]) < 0.75]
        weg = set(mitte[:max(1, len(mitte) - 1)])
    for i, (gx, gy) in enumerate(punkte):
        x, y, _ = G(gx / T, gy / T)
        if (gx, gy) in weg: continue
        h = PAL_H + 0.18 * math.sin(i * 2.3) + rng.uniform(-0.05, 0.05)
        bruch = 0.0
        if st >= 1 and rng.random() < (0.22 if st == 1 else 0.45): bruch = rng.uniform(0.6, 1.6 if st == 1 else 2.4)
        pfahl(M, x, y, PAL_R + rng.uniform(-0.015, 0.02), h, spitze=0.42, bruch=bruch, rng=rng,
              m='russ' if st >= 1 and rng.random() < 0.18 * st else 'pfahl')
    # Riegel und Wehrgang auf der Hofseite je Arm
    for d in arme:
        ax_, ay_ = d
        sx, sy = (0, 1 if hof[1] > 0 else -1) if ax_ else (1 if hof[0] > 0 else -1, 0)
        o = PAL_R + 0.06                             # Riegel direkt an den Stämmen
        a0 = (sx * o, sy * o); a1 = (ax_ * T / 2 + sx * o, ay_ * T / 2 + sy * o)
        for zr in (0.9, 2.2):
            if st == 2 and zr == 0.9: continue
            balken(M, G(a0[0] / T, a0[1] / T, zr), G(a1[0] / T, a1[1] / T, zr), 0.12, 'balken')
        if not wg: continue
        # Wehrgang: Bohlen auf Querhölzern, außen Pfosten mit Kopfband, Leiter am Ende der langen Arme
        w0, w1 = o + 0.08, o + 0.08 + WG_B
        if st == 2:
            seg = [(0.62, 1.0)]
        else:
            seg = [(0.0, 1.0)]
        for f0, f1 in seg:
            pa, pb = f0 * T / 2, f1 * T / 2
            q = [(ax_ * pa + sx * w0, ay_ * pa + sy * w0), (ax_ * pb + sx * w0, ay_ * pb + sy * w0),
                 (ax_ * pb + sx * w1, ay_ * pb + sy * w1), (ax_ * pa + sx * w1, ay_ * pa + sy * w1)]
            vs = [G(px / T, py / T, WG_Z) for px, py in q]
            vs2 = [G(px / T, py / T, WG_Z + 0.07) for px, py in q]
            R_.quad(vs2, [(0, 0), (pb - pa, 0), (pb - pa, WG_B), (0, WG_B)], 'holz')
            for i in range(4):
                R_.quad([vs[i], vs[(i + 1) % 4], vs2[(i + 1) % 4], vs2[i]], [(0, 0), (1, 0), (1, 0.07), (0, 0.07)], 'holz')
        for t in ((0.25, 0.85) if len(arme) == 2 else (0.85,)):
            if st == 2 and t < 0.6: continue
            pt = t * T / 2
            fx, fy = ax_ * pt + sx * w1, ay_ * pt + sy * w1
            balken(R_, G(fx / T, fy / T, 0), G(fx / T, fy / T, WG_Z), 0.14, 'balken')
            # Kopfband vom Pfosten zur Unterseite der Bohlen
            mx_, my_ = ax_ * pt + sx * (w0 + 0.1), ay_ * pt + sy * (w0 + 0.1)
            balken(R_, G(fx / T, fy / T, WG_Z - 0.7), G(mx_ / T, my_ / T, WG_Z - 0.02), 0.09, 'balken')
            # Querholz unter den Bohlen
            balken(R_, G((ax_ * pt + sx * o) / T, (ay_ * pt + sy * o) / T, WG_Z - 0.06), G(fx / T, fy / T, WG_Z - 0.06), 0.12, 'balken')
    M.done(); R_.done()
    if st == 2:
        # umgestürzte Stämme vor der Bresche, Splitter
        L2 = H.Mesh('truemmer')
        d = arme[0]
        for k in range(3):
            a = (rng.uniform(-0.8, 0.8), rng.uniform(-0.8, 0.8))
            ang = rng.uniform(0, math.pi)
            b = (a[0] + math.cos(ang) * 2.2, a[1] + math.sin(ang) * 2.2)
            liegend(L2, (a[0], a[1], 0.16), (b[0], b[1], 0.16 + rng.uniform(0, 0.3)), 0.15, 'pfahl' if k else 'russ')
        L2.done()


def turm_holz(st=0, rng=None, tor=None, zu=False, a=1.5, hoehe=5.6, oben=1.3, flagge=True, dachh=2.1):
    """Holzturm über (fast) dem ganzen Feld: Eckpfosten, Bretterwände, Streben, vorkragendes Obergeschoss mit
    Schießöffnungen, Pyramidendach aus Schindeln. tor: None, 'x' (Durchfahrt in Spiel-y-Richtung) oder 'y'."""
    rng = rng or random.Random(2)
    M = H.Mesh('turm'); W = H.Mesh('waende')
    z1 = hoehe - oben            # Oberkante der unteren Wände
    # Eckpfosten
    for sx in (-1, 1):
        for sy in (-1, 1):
            balken(M, (sx * (a - 0.12), sy * (a - 0.12), 0), (sx * (a - 0.12), sy * (a - 0.12), z1 + 0.1), 0.3, 'balken')
    # Wände: Bretter (UV in Metern, Fugen senkrecht)
    ecken = [(-a, -a), (a, -a), (a, a), (-a, a)]
    breite_tor, hoehe_tor = 1.8, 2.5
    for k in range(4):
        p, q = ecken[k], ecken[(k + 1) % 4]
        Lw = 2 * a
        # Tor auf den beiden Seiten quer zur Durchfahrt: x-Tor = Durchfahrt entlang Spiel-y = Blender-Y, also in den Wänden
        # bei Y = ±a (k = 0: vorn, k = 2: hinten); y-Tor in den Wänden bei X = ±a (k = 1, 3)
        torwand = (tor == 'x' and k in (0, 2)) or (tor == 'y' and k in (1, 3))
        def wq(u0, u1, z0, z1_, mm='brett', n=0.0):
            # Fläche auf der Wand k von u0 bis u1 (Meter ab Ecke p), außen um n vorgerückt
            dx, dy = (q[0] - p[0]) / Lw, (q[1] - p[1]) / Lw
            nx, ny = dy, -dx                           # Außennormale (Ecken gegen den Uhrzeigersinn von oben)
            A = (p[0] + dx * u0 + nx * n, p[1] + dy * u0 + ny * n); B = (p[0] + dx * u1 + nx * n, p[1] + dy * u1 + ny * n)
            W.quad([(A[0], A[1], z0), (B[0], B[1], z0), (B[0], B[1], z1_), (A[0], A[1], z1_)], [(u0, z0), (u1, z0), (u1, z1_), (u0, z1_)], mm)
        if torwand:
            u0, u1 = a - breite_tor / 2, a + breite_tor / 2
            wq(0, u0, 0, z1); wq(u1, Lw, 0, z1); wq(u0, u1, hoehe_tor, z1)
            # Torbalken (Sturz und Pfosten)
            dx, dy = (q[0] - p[0]) / Lw, (q[1] - p[1]) / Lw; nx, ny = dy, -dx
            P_ = lambda u, z, n=0.08: (p[0] + dx * u + nx * n, p[1] + dy * u + ny * n, z)
            balken(M, P_(u0 - 0.1, 0), P_(u0 - 0.1, hoehe_tor + 0.1), 0.22, 'balken')
            balken(M, P_(u1 + 0.1, 0), P_(u1 + 0.1, hoehe_tor + 0.1), 0.22, 'balken')
            balken(M, P_(u0 - 0.3, hoehe_tor + 0.12), P_(u1 + 0.3, hoehe_tor + 0.12), 0.24, 'balken')
            # Durchfahrt innen dunkel (Wände der Durchfahrt)
            if k in (0, 1):
                for uu in (u0, u1):
                    A = (p[0] + dx * uu, p[1] + dy * uu); B = (A[0] - nx * 2 * a, A[1] - ny * 2 * a)
                    W.quad([(A[0], A[1], 0), (B[0], B[1], 0), (B[0], B[1], hoehe_tor), (A[0], A[1], hoehe_tor)], [(0, 0), (2 * a, 0), (2 * a, hoehe_tor), (0, hoehe_tor)], 'brett')
                A = (p[0] + dx * u0, p[1] + dy * u0); B = (p[0] + dx * u1, p[1] + dy * u1)
                A2 = (A[0] - nx * 2 * a, A[1] - ny * 2 * a); B2 = (B[0] - nx * 2 * a, B[1] - ny * 2 * a)
                W.quad([(A[0], A[1], hoehe_tor), (A2[0], A2[1], hoehe_tor), (B2[0], B2[1], hoehe_tor), (B[0], B[1], hoehe_tor)], [(0, 0), (2 * a, 0), (2 * a, 1), (0, 1)], 'dunkel')
                if zu:
                    # zwei geschlossene Torflügel mit Eisenbändern, bündig mit der Wand
                    wq(u0, u1, 0, hoehe_tor, 'tuer', 0.04)
                    for zb in (0.5, 1.4, 2.25): wq(u0 + 0.05, u1 - 0.05, zb, zb + 0.08, 'eisen', 0.07)
                    wq(a - 0.02, a + 0.02, 0, hoehe_tor, 'dunkel', 0.06)
        else:
            wq(0, Lw, 0, z1)
        # Streben (Andreaskreuz-Hälften) und Riegel außen
        dx, dy = (q[0] - p[0]) / Lw, (q[1] - p[1]) / Lw; nx, ny = dy, -dx
        P_ = lambda u, z, n=0.06: (p[0] + dx * u + nx * n, p[1] + dy * u + ny * n, z)
        balken(M, P_(0, z1 * 0.48), P_(Lw, z1 * 0.48), 0.16, 'balken')
        if not torwand:
            balken(M, P_(0.15, 0.1), P_(a - 0.1, z1 * 0.46), 0.14, 'balken')
            balken(M, P_(Lw - 0.15, 0.1), P_(a + 0.1, z1 * 0.46), 0.14, 'balken')
        balken(M, P_(0.15, z1 * 0.5), P_(a - 0.1, z1 - 0.1), 0.14, 'balken')
        balken(M, P_(Lw - 0.15, z1 * 0.5), P_(a + 0.1, z1 - 0.1), 0.14, 'balken')
        # Schießscharte (schmaler Schlitz) im unteren Geschoss, nicht über dem Tor
        if not torwand:
            for uu in (a * 0.55, Lw - a * 0.55):
                A = P_(uu - 0.06, 0, 0.02); B = P_(uu + 0.06, 0, 0.02)
                W.quad([(A[0], A[1], z1 * 0.62), (B[0], B[1], z1 * 0.62), (B[0], B[1], z1 * 0.62 + 0.7), (A[0], A[1], z1 * 0.62 + 0.7)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    # Obergeschoss: kragt 0,35 m vor, auf Kopfbändern; Brüstung aus Brettern mit Öffnungen
    ao = a + 0.35
    zo0, zo1 = z1, hoehe
    ecken_o = [(-ao, -ao), (ao, -ao), (ao, ao), (-ao, ao)]
    for k in range(4):
        p, q = ecken_o[k], ecken_o[(k + 1) % 4]
        Lw = 2 * ao; dx, dy = (q[0] - p[0]) / Lw, (q[1] - p[1]) / Lw; nx, ny = dy, -dx
        n_off = 4
        offen = [(Lw * (i + 0.5) / n_off - 0.28, Lw * (i + 0.5) / n_off + 0.28) for i in range(n_off)]
        zf0, zf1 = zo0 + 0.55, zo0 + 1.0
        def wq2(u0, u1, z0, z1_, mm='brett'):
            A = (p[0] + dx * u0, p[1] + dy * u0); B = (p[0] + dx * u1, p[1] + dy * u1)
            W.quad([(A[0], A[1], z0), (B[0], B[1], z0), (B[0], B[1], z1_), (A[0], A[1], z1_)], [(u0, z0), (u1, z0), (u1, z1_), (u0, z1_)], mm)
        wq2(0, Lw, zo0, zf0); wq2(0, Lw, zf1, zo1)
        u = 0
        for o0, o1 in offen:
            wq2(u, o0, zf0, zf1); wq2(o0, o1, zf0, zf1, 'dunkel'); u = o1
        wq2(u, Lw, zf0, zf1)
        # Boden des Überstands und Kopfbänder
        A = (p[0], p[1]); B = (q[0], q[1]); A2 = (p[0] - nx * 0.35, p[1] - ny * 0.35); B2 = (q[0] - nx * 0.35, q[1] - ny * 0.35)
        W.quad([(A2[0], A2[1], zo0), (B2[0], B2[1], zo0), (B[0], B[1], zo0), (A[0], A[1], zo0)], [(0, 0), (Lw, 0), (Lw, 0.35), (0, 0.35)], 'holz')
        for i in range(1, 4):
            uu = Lw * i / 4
            base = (p[0] + dx * uu - nx * 0.35, p[1] + dy * uu - ny * 0.35)
            balken(M, (base[0], base[1], zo0 - 0.7), (base[0] + nx * 0.3, base[1] + ny * 0.3, zo0 - 0.02), 0.1, 'balken')
        balken(M, (p[0] + nx * 0.02, p[1] + ny * 0.02, zo1 - 0.05), (q[0] + nx * 0.02, q[1] + ny * 0.02, zo1 - 0.05), 0.14, 'balken')
    D = H.Mesh('dach')
    if st == 2:
        # schwer beschädigt: die vorderen Dachflächen abgebrannt, nur verkohlte Sparren stehen
        dach_pyramide(D, 0, 0, hoehe, ao, ao, dachh, 'schindel', 0.3, nur=(2, 3))
        for k in range(5):
            u = -ao + k * ao / 2
            balken(M, (u, -ao - 0.3, hoehe), (0, 0, hoehe + dachh - 0.1), 0.1, 'russ')
            balken(M, (ao + 0.3, u, hoehe), (0, 0, hoehe + dachh - 0.1), 0.1, 'russ')
    else:
        dach_pyramide(D, 0, 0, hoehe, ao, ao, dachh, 'schindel', 0.3)
    D.done(solid=0.12)
    M.done(); W.done()
    if st >= 1:
        # Brandflecken und herausgebrochene Bretter
        S = H.Mesh('schaden')
        for i in range(3 if st == 1 else 6):
            k = rng.choice((0, 1)); p, q = ecken[k], ecken[(k + 1) % 4]; Lw = 2 * a
            dx, dy = (q[0] - p[0]) / Lw, (q[1] - p[1]) / Lw; nx, ny = dy, -dx
            u = rng.uniform(0.3, Lw - 0.9); z = rng.uniform(0.6, z1 - 1.2); w = rng.uniform(0.4, 0.8); hh = rng.uniform(0.5, 1.1)
            A = (p[0] + dx * u + nx * 0.03, p[1] + dy * u + ny * 0.03); B = (p[0] + dx * (u + w) + nx * 0.03, p[1] + dy * (u + w) + ny * 0.03)
            S.quad([(A[0], A[1], z), (B[0], B[1], z), (B[0], B[1], z + hh), (A[0], A[1], z + hh)], [(0, 0), (w, 0), (w, hh), (0, hh)], 'dunkel' if st == 2 and i % 2 else 'russ')
        S.done()
    if flagge and st < 2: fahne(0, 0, hoehe + dachh - 0.1, 1.4, 1.0)


def motte(treppe='sw', st=0, rng=None):
    """Erdhügel über 4 × 4 Felder (Mitte bei Spiel −1,5/−1,5 vom unteren Feld), oben Turm und Palisadenkranz,
    Holztreppe den Hang hinab nach sw (Spiel +y) oder so (Spiel +x)."""
    rng = rng or random.Random(3)
    cx, cy, _ = G(-1.5, -1.5)
    R0, R1, Hm = 6.3, 2.9, 4.6
    # Hügel als Drehkörper mit leicht gewölbter Flanke
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UV')
    prof = [(R0 + 0.4, 0.0), (R0, 0.25), (R0 * 0.82, Hm * 0.38), (R0 * 0.62, Hm * 0.72), (R1 + 0.3, Hm * 0.96), (R1, Hm), (0.0, Hm + 0.05)]
    n = 48
    ringe = [[bm.verts.new((cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n), z)) for k in range(n)] for r, z in prof]
    for i in range(len(ringe) - 1):
        for k in range(n):
            f = bm.faces.new([ringe[i][k], ringe[i][(k + 1) % n], ringe[i + 1][(k + 1) % n], ringe[i + 1][k]])
            for l in f.loops: l[uvl].uv = (l.vert.co.x * 0.6, l.vert.co.y * 0.6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('huegel'); bm.to_mesh(me); bm.free()
    me.materials.append(mat('gras'))
    o = bpy.data.objects.new('huegel', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    # Turm oben (kleiner, aber höher als die Ecktürme), etwas nach hinten versetzt
    vor = {o.name for o in bpy.context.scene.objects}
    turm_holz(st=st, rng=rng, a=1.75, hoehe=6.2, oben=1.4, flagge=True, dachh=2.5)
    for ob in bpy.context.scene.objects:
        if ob.name not in vor: ob.location.x += cx; ob.location.y += cy; ob.location.z += Hm
    # Palisadenkranz am Rand der Kuppe (hinten offen genug, dass der Turm frei steht)
    vor = {o.name for o in bpy.context.scene.objects}
    P = H.Mesh('kranz')
    nk = 30
    for k in range(nk):
        ang = 2 * math.pi * k / nk
        x, y = cx + (R1 - 0.15) * math.cos(ang), cy + (R1 - 0.15) * math.sin(ang)
        # vorn zur Treppe hin eine Lücke für das Tor
        richt = math.atan2(-1, 0) if treppe == 'sw' else math.atan2(0, 1)
        if abs(math.atan2(math.sin(ang - richt), math.cos(ang - richt))) < 0.28: continue
        bruch = rng.uniform(0.5, 1.2) if st >= 1 and rng.random() < 0.15 * st else 0
        pfahl(P, x, y, 0.12, 2.0 + 0.1 * math.sin(k * 2.1), spitze=0.3, bruch=bruch)
    P.done()
    for ob in bpy.context.scene.objects:
        if ob.name not in vor: ob.location.z += Hm - 0.05
    # Treppe: Wangen und Stufen vom Tor in der Kranzlücke den Hang hinab bis vor den Hügelfuß
    S = H.Mesh('treppe')
    if treppe == 'sw':
        d = Vector((0, -1, 0))           # Spiel +y = Blender −Y
    else:
        d = Vector((1, 0, 0))            # Spiel +x
    s = Vector((-d.y, d.x, 0))
    start = Vector((cx, cy, Hm)) + d * (R1 - 0.1)
    ende = Vector((cx, cy, 0.0)) + d * (R0 + 0.6)
    nst = 16
    for i in range(nst):
        t0, t1 = i / nst, (i + 1) / nst
        p0 = start.lerp(ende, t0); p1 = start.lerp(ende, t1)
        # Stufe als waagerechte Bohle auf Höhe p0.z
        q = [p0 - s * 0.6, p0 + s * 0.6, Vector((p1.x, p1.y, p0.z)) + s * 0.6, Vector((p1.x, p1.y, p0.z)) - s * 0.6]
        S.quad([tuple(v + Vector((0, 0, 0.08))) for v in q], [(0, 0), (1.2, 0), (1.2, 0.3), (0, 0.3)], 'holz')
        S.quad([tuple(Vector((p1.x, p1.y, p0.z)) - s * 0.6), tuple(Vector((p1.x, p1.y, p0.z)) + s * 0.6),
                tuple(Vector((p1.x, p1.y, p0.z + 0.08)) + s * 0.6), tuple(Vector((p1.x, p1.y, p0.z + 0.08)) - s * 0.6)], [(0, 0), (1.2, 0), (1.2, 0.08), (0, 0.08)], 'holz')
    for sg in (-1, 1):
        balken(S, tuple(start + s * 0.65 * sg + Vector((0, 0, 0.2))), tuple(ende + s * 0.65 * sg + Vector((0, 0, 0.2))), 0.16, 'balken')
        # Geländer auf Pfosten
        for i in range(0, 5):
            t = i / 4
            pp = start.lerp(ende, t) + s * 0.65 * sg
            balken(S, tuple(pp + Vector((0, 0, 0.2))), tuple(pp + Vector((0, 0, 1.15))), 0.1, 'balken')
        balken(S, tuple(start + s * 0.65 * sg + Vector((0, 0, 1.15))), tuple(ende + s * 0.65 * sg + Vector((0, 0, 1.15))), 0.08, 'holz')
    # Stützen unter der Treppe, wo sie über dem Hang schwebt
    for i in range(1, 6):
        t = i / 6
        pp = start.lerp(ende, t)
        rr = (pp - Vector((cx, cy, 0))).to_2d().length
        # Hanghöhe bei diesem Radius (aus dem Profil, linear)
        hz = 0.0
        for (r_a, z_a), (r_b, z_b) in zip(prof, prof[1:]):
            if r_b <= rr <= r_a: hz = z_a + (z_b - z_a) * (r_a - rr) / max(1e-6, r_a - r_b); break
        if pp.z - hz > 0.4:
            for sg in (-1, 1): balken(S, tuple(Vector((pp.x, pp.y, hz - 0.2)) + s * 0.55 * sg), tuple(pp + s * 0.55 * sg), 0.14, 'balken')
    S.done()
    if st == 2:
        # Graben am Fuß aufgewühlt: liegende Stämme
        L2 = H.Mesh('truemmer')
        for k in range(3):
            a = Vector((cx, cy, 0)) + Vector((math.cos(k * 2.1 + 0.4), math.sin(k * 2.1 + 0.4), 0)) * (R0 + 0.6)
            liegend(L2, (a.x, a.y, 0.15), (a.x + 1.8, a.y + 0.6, 0.2), 0.14, 'pfahl')
        L2.done()


# ---------------------------------------------------------------- Teile der Holzburg
# Hofrichtung je Teil (Spiel), Arme der Palisade
def _teile_holz():
    t = {}
    t['palisade_x_innen'] = ('pal', [(-1, 0), (1, 0)], (0, 1))
    t['palisade_x_aussen'] = ('pal', [(-1, 0), (1, 0)], (0, -1))
    t['palisade_y_innen'] = ('pal', [(0, -1), (0, 1)], (1, 0))
    t['palisade_y_aussen'] = ('pal', [(0, -1), (0, 1)], (-1, 0))
    t['palisade_ecke_nw_no_aussen_aussen'] = ('pal', [(-1, 0), (0, -1)], (-1, -1))
    t['palisade_ecke_nw_no_innen_innen'] = ('pal', [(-1, 0), (0, -1)], (1, 1))
    t['palisade_ecke_so_sw_innen_innen'] = ('pal', [(1, 0), (0, 1)], (1, 1))
    t['palisade_ecke_so_sw_aussen_aussen'] = ('pal', [(1, 0), (0, 1)], (-1, -1))
    t['palisade_ecke_nw_sw_innen_aussen'] = ('pal', [(-1, 0), (0, 1)], (-1, 1))
    t['palisade_ecke_nw_sw_aussen_innen'] = ('pal', [(-1, 0), (0, 1)], (1, -1))
    t['palisade_ecke_so_no_aussen_innen'] = ('pal', [(1, 0), (0, -1)], (1, -1))
    t['palisade_ecke_so_no_innen_aussen'] = ('pal', [(1, 0), (0, -1)], (-1, 1))
    t['palisadenturm'] = ('turm', None, None)
    t['palisadentor_x'] = ('tor', 'x', None)
    t['palisadentor_y'] = ('tor', 'y', None)
    t['palisadentor_x_zu'] = ('tor_zu', 'x', None)
    t['palisadentor_y_zu'] = ('tor_zu', 'y', None)
    t['motte_treppe_sw'] = ('motte', 'sw', None)
    t['motte_treppe_so'] = ('motte', 'so', None)
    return t


def bauen(art, a, b, st, rng):
    if art == 'pal': palisade(a, b, st, rng)
    elif art == 'turm': turm_holz(st, rng)
    elif art == 'tor': turm_holz(st, rng, tor=a)
    elif art == 'tor_zu': turm_holz(st, rng, tor=a, zu=True)
    elif art == 'motte': motte(a, st, rng)
    elif art == 'mauer': mauer_stein(a, b, st, rng)
    elif art == 'smauer': mauer_stein(a, b, st, rng, hoehe=SM_MAUER, dicke=1.6, beide=True)
    elif art == 'sturm':
        # Mauerturm der Burg: eckig wie bisher, in Frankreich rund mit Kegeldach (so dick wie der Festungsturm, damit
        # die Mauer der Nachbarfelder in ihn hineinläuft)
        if STY['turm'] == 'rund': turm_stein(st, rng, rund=True, dach=STY['dach'] or False, a=1.95, hoehe=8.6)
        else: turm_stein(st, rng, dach=STY['dach'] or False)
    elif art == 'stor': turm_stein(st, rng, tor=a, hoehe=SM_TOR if b else 8.8, dach=STY['tordach'] or False)
    elif art == 'stor_zu': turm_stein(st, rng, tor=a, zu=True, hoehe=SM_TOR if b else 8.8, dach=STY['tordach'] or False)
    elif art == 'rturm':
        # Turm der Stadtmauer (a: mit Dach): rund mit Kegeldach oder eckig mit Zeltdach; ohne Dach in der Bauweise
        # (Italien, Süden) ist die Fassung „mit Dach“ ein höherer Turm mit Zinnen
        if STY['sturm'] == 'rund': turm_stein(st, rng, rund=True, dach=(STY['dach'] or 'schiefer') if a else False, a=1.55, hoehe=SM_TURM)
        elif STY['dach']: turm_stein(st, rng, dach=STY['dach'] if a else False, a=1.62, hoehe=SM_TURM)
        else: turm_stein(st, rng, a=1.62, hoehe=SM_TURM_HOCH if a else SM_TURM)
    elif art == 'fturm':
        if STY['fturm'] == 'rund': turm_stein(st, rng, rund=True, dach=False, a=1.95, hoehe=10.2)
        else: turm_stein(st, rng, dach=STY['dach'] or False, a=1.85, hoehe=10.2)
    elif art == 'donjon': hauptbau(st, rng)



# ---------------------------------------------------------------- Steinburg und Stadtmauer
# Steinburg um 1190: Ringmauer aus Bruchstein (Kalkstein) mit Quaderecken, Zinnen außen und Wehrgang oben, eckige
# Mauertürme wie in Framlingham (um 1190), Torhaus mit Rundbogen und Fallgitter, Bergfried nach Rochester (1127) mit
# Lisenen, Ecktürmchen, Rundbogenfenstern und Vorbau mit Außentreppe. Stadtmauer: Zinnen auf beiden Seiten, runde
# Mauertürme wie an der Mauer Philipp Augusts (ab 1190), mit Zinnenkranz oder Kegeldach aus Schiefer.
WAND = STY['wand']


def kasten_rot(M, cx, cy, z0, sx, sy, sz, ang, m):
    """Quader sx × sy × sz um (cx, cy), um ang (Bogenmaß) um die Hochachse gedreht."""
    ca, sa = math.cos(ang), math.sin(ang)
    def r(px_, py_): return (cx + px_ * ca - py_ * sa, cy + px_ * sa + py_ * ca)
    e = [r(-sx / 2, -sy / 2), r(sx / 2, -sy / 2), r(sx / 2, sy / 2), r(-sx / 2, sy / 2)]
    z1 = z0 + sz
    for k in range(4):
        a, b = e[k], e[(k + 1) % 4]
        L_ = math.hypot(b[0] - a[0], b[1] - a[1])
        M.quad([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], [(0, z0), (L_, z0), (L_, z1), (0, z1)], m)
    M.quad([(e[0][0], e[0][1], z1), (e[1][0], e[1][1], z1), (e[2][0], e[2][1], z1), (e[3][0], e[3][1], z1)], [(0, 0), (sx, 0), (sx, sy), (0, sy)], m)


def kappe(M, cx, cy, z, sx, sy, ang=0.0, m=None, h=0.42):
    """Pyramidenkappe auf einer Zinne (Spanien, al-Andalus, Sizilien): nur bei STY['zinne'] == 'pyramide'."""
    if STY['zinne'] != 'pyramide': return
    m = m or WAND
    ca, sa = math.cos(ang), math.sin(ang)
    def r(px_, py_): return (cx + px_ * ca - py_ * sa, cy + px_ * sa + py_ * ca)
    e = [r(-sx / 2, -sy / 2), r(sx / 2, -sy / 2), r(sx / 2, sy / 2), r(-sx / 2, sy / 2)]
    sp = (cx, cy, z + h)
    if m not in M.mats: M.mats.append(m)
    for k in range(4):
        a_, b_ = e[k], e[(k + 1) % 4]
        f = M.bm.faces.new([M.bm.verts.new((a_[0], a_[1], z)), M.bm.verts.new((b_[0], b_[1], z)), M.bm.verts.new(sp)])
        f.material_index = M.mats.index(m)
        Lk = math.hypot(b_[0] - a_[0], b_[1] - a_[1])
        for l, t in zip(f.loops, [(0, 0), (Lk, 0), (Lk / 2, h)]): l[M.uv].uv = t


def flaeche(M, p, d, n, u0, u1, z0, z1, m, off=0.02):
    """Fläche auf einer Wand: p Punkt der Wand, d Richtung längs, n Außennormale (je 2D), u längs ab p."""
    A = (p[0] + d[0] * u0 + n[0] * off, p[1] + d[1] * u0 + n[1] * off); B = (p[0] + d[0] * u1 + n[0] * off, p[1] + d[1] * u1 + n[1] * off)
    M.quad([(A[0], A[1], z0), (B[0], B[1], z0), (B[0], B[1], z1), (A[0], A[1], z1)], [(u0, z0), (u1, z0), (u1, z1), (u0, z1)], m)


def bogen(M, p, d, n, u, b, z0, h, m='dunkel', off=0.03, rand=None):
    """Rundbogenöffnung (Tor, Fenster) der Breite b, Kämpfer bei z0 + h − b/2, als Fläche vor der Wand; rand: Bogensteine."""
    zk = z0 + h - b / 2; nseg = 10
    # Hufeisenbogen (al-Andalus): der Bogen läuft unten über den Halbkreis hinaus, die Öffnung darunter ist schmaler
    e = 0.42 if STY['bogen'] == 'hufeisen' else 0.0
    w0 = b / 2 * math.cos(e)
    ang = [-e + (math.pi + 2 * e) * i / nseg for i in range(nseg + 1)]
    pts = [(u - w0, z0), (u + w0, z0)] + [(u + b / 2 * math.cos(t), zk + b / 2 * math.sin(t)) for t in ang]
    P2 = lambda uu, zz, o=off: (p[0] + d[0] * uu + n[0] * o, p[1] + d[1] * uu + n[1] * o, zz)
    f = M.bm.faces.new([M.bm.verts.new(P2(uu, zz)) for uu, zz in pts])
    if m not in M.mats: M.mats.append(m)
    f.material_index = M.mats.index(m)
    for l, (uu, zz) in zip(f.loops, pts): l[M.uv].uv = (uu, zz)
    if rand:
        # Bogensteine: Ring aus Quadern um die Öffnung
        w = 0.28
        for i in range(nseg):
            a0, a1 = ang[i], ang[i + 1]
            q = [(u + b / 2 * math.cos(a0), zk + b / 2 * math.sin(a0)), (u + (b / 2 + w) * math.cos(a0), zk + (b / 2 + w) * math.sin(a0)),
                 (u + (b / 2 + w) * math.cos(a1), zk + (b / 2 + w) * math.sin(a1)), (u + b / 2 * math.cos(a1), zk + b / 2 * math.sin(a1))]
            M.quad([P2(uu, zz, off - 0.01) for uu, zz in q], [(0, 0), (w, 0), (w, 0.3), (0, 0.3)], rand)
        zs = zk - b / 2 * math.sin(e)
        for sg in (-1, 1):
            M.quad([P2(u + sg * w0, z0, off - 0.01), P2(u + sg * (w0 + w), z0, off - 0.01), P2(u + sg * (w0 + w), zs, off - 0.01), P2(u + sg * w0, zs, off - 0.01)],
                   [(0, 0), (w, 0), (w, zs - z0), (0, zs - z0)], rand)


def schlitz(M, p, d, n, u, z, h=0.9):
    flaeche(M, p, d, n, u - 0.06, u + 0.06, z, z + h, 'dunkel', 0.03)
    flaeche(M, p, d, n, u - 0.16, u + 0.16, z + h, z + h + 0.12, ECK, 0.025)
    flaeche(M, p, d, n, u - 0.16, u + 0.16, z - 0.1, z, ECK, 0.025)


def zinnenkranz_eckig(M, cx, cy, a, z, m=WAND, dicke=0.45, breit=0.75, luecke=0.5):
    """Zinnen auf einem quadratischen Turm (Halbseite a) ab Höhe z, Brüstung bis z + 0,5, Zinnen bis z + 1,25."""
    for k, ((x0, y0), (x1, y1)) in enumerate((((-a, -a), (a, -a)), ((a, -a), (a, a)), ((a, a), (-a, a)), ((-a, a), (-a, -a)))):
        L_ = 2 * a; dx, dy = (x1 - x0) / L_, (y1 - y0) / L_; nx, ny = dy, -dx
        mx, my = cx + (x0 + x1) / 2 - nx * dicke / 2, cy + (y0 + y1) / 2 - ny * dicke / 2
        ang = math.atan2(dy, dx)
        # Brüstung von dieser Ecke bis kurz vor die nächste (dort beginnt die der nächsten Seite)
        bx_, by_ = mx - dx * dicke / 2, my - dy * dicke / 2
        kasten_rot(M, bx_, by_, z, L_ - dicke, dicke, 0.5, ang, m)
        n = max(2, int(round(L_ / (breit + luecke))))
        pitch = L_ / n
        for i in range(n):
            u = -a + pitch * (i + 0.5)
            kasten_rot(M, cx + x0 + dx * (u + a) - nx * dicke / 2, cy + y0 + dy * (u + a) - ny * dicke / 2, z + 0.5, pitch - luecke, dicke, 0.75, ang, m)
            kappe(M, cx + x0 + dx * (u + a) - nx * dicke / 2, cy + y0 + dy * (u + a) - ny * dicke / 2, z + 1.25, pitch - luecke, dicke, ang, m)


def zinnenkranz_rund(M, cx, cy, r, z, m=WAND, dicke=0.42, n=12):
    nseg = n * 2
    for i in range(nseg):
        a0 = 2 * math.pi * i / nseg; am = a0 + math.pi / nseg
        mx, my = cx + (r - dicke / 2) * math.cos(am), cy + (r - dicke / 2) * math.sin(am)
        sl = 2 * math.pi * r / nseg + 0.02
        kasten_rot(M, mx, my, z, dicke, sl, 0.5, am, m)
        if i % 2 == 0: kasten_rot(M, mx, my, z + 0.5, dicke, sl, 0.75, am, m); kappe(M, mx, my, z + 1.25, dicke, sl, am, m)


def zylinder(M, cx, cy, r, z0, z1, m, n=28, r1=None):
    r1 = r if r1 is None else r1
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p = [(cx + r * math.cos(a0), cy + r * math.sin(a0), z0), (cx + r * math.cos(a1), cy + r * math.sin(a1), z0),
             (cx + r1 * math.cos(a1), cy + r1 * math.sin(a1), z1), (cx + r1 * math.cos(a0), cy + r1 * math.sin(a0), z1)]
        M.quad(p, [(a0 * r, z0), (a1 * r, z0), (a1 * r, z1), (a0 * r, z1)], m)


def kegeldach(M, cx, cy, r, z0, h, m='schiefer', n=28):
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        sl = math.hypot(r, h)
        f = M.bm.faces.new([M.bm.verts.new((cx + r * math.cos(a0), cy + r * math.sin(a0), z0)), M.bm.verts.new((cx + r * math.cos(a1), cy + r * math.sin(a1), z0)),
                            M.bm.verts.new((cx, cy, z0 + h))])
        if m not in M.mats: M.mats.append(m)
        f.material_index = M.mats.index(m)
        for l, t in zip(f.loops, [(a0 * r, 0), (a1 * r, 0), ((a0 + a1) / 2 * r, sl)]): l[M.uv].uv = t


def schutt(M, rng, cx, cy, rad, n=14):
    for i in range(n):
        ang = rng.uniform(0, 2 * math.pi); d = rad * math.sqrt(rng.random())
        w = rng.uniform(0.2, 0.5)
        kasten_rot(M, cx + d * math.cos(ang), cy + d * math.sin(ang), 0, w, w * rng.uniform(0.6, 1.0), w * rng.uniform(0.4, 0.8), ang, WAND if i % 3 else ECK)


def mauer_stein(arme, hof, st=0, rng=None, hoehe=5.2, dicke=1.5, beide=False):
    """Ringmauer: arme und hof wie bei der Palisade. Zinnen auf der Außenseite (beide: auf beiden Seiten, Stadtmauer).
    Die Blöcke überlappen sich nirgends flächengleich (das gäbe in Cycles schwarze Flecken)."""
    rng = rng or random.Random(4)
    M = H.Mesh('mauer'); Z = H.Mesh('zinnen'); S = H.Mesh('schaden')
    E = T / 2                                       # Feldkante
    hd, bp = dicke / 2, 0.42                        # halbe Dicke, Brüstungsdicke
    B = [(d[0], -d[1]) for d in arme]               # Arme in Blender
    gerade = len(B) == 2 and B[0][0] == -B[1][0] and B[0][1] == -B[1][1]
    def block(ax, ay, t0, t1, z0, z1, m, breit=dicke, quer=0.0):
        # Quader längs (ax, ay) von t0 bis t1, quer um quer verschoben (in der Normalen (−ay, ax)), Breite breit
        cx, cy = ax * (t0 + t1) / 2 - ay * quer, ay * (t0 + t1) / 2 + ax * quer
        sx, sy = abs(ax) * (t1 - t0) + abs(ay) * breit, abs(ay) * (t1 - t0) + abs(ax) * breit
        H.box(M if m != 'zinne' else Z, cx, cy, z0, sx, sy, z1 - z0, WAND if m == 'zinne' else m)
    bresche = (-1.1, 1.1) if st == 2 else None
    # Mauerkörper mit Sockel und Wehrgangplatten
    if gerade:
        ax, ay = B[1]
        abschn = [(-E, E)] if not bresche else [(-E, bresche[0]), (bresche[1], E)]
        for t0, t1 in abschn:
            block(ax, ay, t0, t1, 0, hoehe, WAND); block(ax, ay, t0, t1, hoehe, hoehe + 0.06, 'steinplatten', dicke - 0.02)
        block(ax, ay, -E + 0.02, E - 0.02, 0, 0.7, WAND, dicke + 0.3)
        if bresche:
            n = 7
            for k in range(n):
                t0 = bresche[0] + (bresche[1] - bresche[0]) * k / n; t1 = bresche[0] + (bresche[1] - bresche[0]) * (k + 1) / n
                hh = 0.9 + 2.6 * abs(k - (n - 1) / 2) / ((n - 1) / 2) * rng.uniform(0.6, 1.0)
                block(ax, ay, t0, t1, 0.7, min(hh, hoehe * 0.9), WAND, dicke - 0.02 * (k % 2))
    elif st == 2:
        # Bresche im Eckstück: Ecke und innere Teile der Arme eingestürzt, zur Feldkante hin wieder voll hoch
        H.box(M, 0, 0, 0, dicke, dicke, rng.uniform(0.9, 1.6), WAND)
        H.box(M, 0, 0, 0, dicke + 0.3, dicke + 0.3, 0.7, WAND)
        for ax, ay in B:
            for k, (t0, t1, hh) in enumerate(((hd, hd + 0.3, rng.uniform(1.0, 2.0)), (hd + 0.3, 1.3, rng.uniform(2.0, 3.6)), (1.3, E, hoehe))):
                block(ax, ay, t0, t1, 0, min(hh, hoehe), WAND, dicke - 0.02 * (k % 2))
            block(ax, ay, 1.3, E, hoehe, hoehe + 0.06, 'steinplatten', dicke - 0.02)
            block(ax, ay, hd + 0.15, E - 0.02, 0, 0.7, WAND, dicke + 0.3)
    else:
        H.box(M, 0, 0, 0, dicke, dicke, hoehe, WAND); H.box(M, 0, 0, hoehe, dicke - 0.02, dicke - 0.02, 0.06, 'steinplatten')
        H.box(M, 0, 0, 0, dicke + 0.3, dicke + 0.3, 0.7, WAND)
        for ax, ay in B:
            block(ax, ay, hd, E, 0, hoehe, WAND); block(ax, ay, hd, E, hoehe, hoehe + 0.06, 'steinplatten', dicke - 0.02)
            block(ax, ay, hd + 0.15, E - 0.02, 0, 0.7, WAND, dicke + 0.3)
    # Brüstung und Zinnen je Seite. Außen = weg vom Hof; bei der Stadtmauer beide Seiten
    def aussen(ax, ay):
        # Normale (−ay, ax) zeigt nach links; außen = die Seite, die vom Hof weg zeigt (Hof in Spielkoordinaten)
        hx, hy = (1 if hof[0] > 0 else -1 if hof[0] < 0 else 0), -(1 if hof[1] > 0 else -1 if hof[1] < 0 else 0)
        nx, ny = -ay, ax
        return -1 if nx * hx + ny * hy > 0 else 1
    seiten_arm = []
    if gerade:
        ax, ay = B[1]
        for sg in ((1, -1) if beide else (aussen(ax, ay),)):
            seiten_arm.append((ax, ay, sg, -E, E))
    else:
        for i_, (ax, ay) in enumerate(B):
            ox_, oy_ = B[1 - i_]
            for sg in ((1, -1) if beide else (aussen(ax, ay),)):
                nx, ny = -ay * sg, ax * sg
                innen = nx * ox_ + ny * oy_ > 0     # die Seite zum anderen Arm hin
                t0 = (hd if i_ == 0 else hd - bp) if innen else (-hd if i_ == 0 else -hd + bp)
                seiten_arm.append((ax, ay, sg, t0, E))
    for ax, ay, sg, t0, t1 in seiten_arm:
        q = sg * (hd - bp / 2)
        abschn = [(t0, t1)]
        if bresche and gerade: abschn = [(t0, bresche[0]), (bresche[1], t1)]
        elif st == 2: abschn = [(1.3, t1)]
        for a0, a1 in abschn:
            if a1 - a0 > 0.01: block(ax, ay, a0, a1, hoehe, hoehe + 0.55, 'zinne', bp, q)
        # Zinnen (Mitten im Abstand 1,1 m, passend über die Feldgrenze), auf der Brüstung
        for tc in (-1.1, 0.0, 1.1):
            if tc - 0.33 < t0 - 0.01 or tc + 0.33 > t1 + 0.01: continue
            if bresche and gerade and bresche[0] - 0.33 < tc < bresche[1] + 0.33: continue
            if st == 2 and not gerade and tc - 0.325 < 1.3: continue
            if st == 1 and rng.random() < 0.3: continue
            block(ax, ay, tc - 0.325, tc + 0.325, hoehe + 0.55, hoehe + 1.3, 'zinne', bp, q)
            # Kappe (nur im Süden): Mitte wie im Block, Breite längs 0,65, quer bp
            kappe(Z, ax * tc - ay * q, ay * tc + ax * q, hoehe + 1.3, abs(ax) * 0.65 + abs(ay) * bp, abs(ay) * 0.65 + abs(ax) * bp)
    # Schießscharte auf der Außenseite
    if st < 2:
        ax, ay = B[-1]
        sg = 1 if beide else aussen(ax, ay)
        nx, ny = -ay * sg, ax * sg
        schlitz(M, (ax * 0.55 + nx * hd, ay * 0.55 + ny * hd), (ax, ay), (nx, ny), 0, min(2.3, hoehe - 1.3), 1.0)
    if st >= 1:
        # Brandspuren und Risse auf beiden Seiten
        for sg in (1, -1):
            ax, ay = B[0]; nx, ny = -ay * sg, ax * sg
            t = rng.uniform(0.2, 1.2) if not gerade else rng.uniform(-1.2, 1.2)
            p0 = (ax * t + nx * hd, ay * t + ny * hd)
            zz = rng.uniform(1.0, 3.0)
            dz = 0.35
            if hoehe < 4: zz, dz = 0.4 + (zz - 1.0) * (hoehe - 2.2) / 2.0, 0.22   # niedrige Stadtmauer
            for k in range(5):
                flaeche(S, p0, (ax, ay), (nx, ny), k * 0.08, k * 0.08 + 0.05, zz + k * dz, zz + k * dz + 0.4, 'dunkel', 0.03)
    if st == 2:
        schutt(S, rng, 0.0, 0.0, 2.0, 22)
    M.done(); Z.done()
    if S.mats: S.done()
    else: S.bm.free()


def turm_stein(st=0, rng=None, tor=None, zu=False, a=1.6, hoehe=8.6, rund=False, dach=False, flagge=True):
    """Mauerturm (eckig oder rund) über das ganze Feld, Torhaus mit Durchfahrt (tor 'x' oder 'y')."""
    rng = rng or random.Random(5)
    M = H.Mesh('turm'); D = H.Mesh('deko')
    if rund:
        zylinder(M, 0, 0, a + 0.15, 0, 0.9, WAND, r1=a)          # Anlauf
        zylinder(M, 0, 0, a, 0.9, hoehe, WAND)
        bm_top = [(a * math.cos(2 * math.pi * k / 28), a * math.sin(2 * math.pi * k / 28), hoehe) for k in range(28)]
        f = M.bm.faces.new([M.bm.verts.new(v) for v in bm_top])
        if 'steinplatten' not in M.mats: M.mats.append('steinplatten')
        f.material_index = M.mats.index('steinplatten')
        for l in f.loops: l[M.uv].uv = (l.vert.co.x, l.vert.co.y)
        # Gesims und Schlitze auf der sichtbaren Seite
        zylinder(D, 0, 0, a + 0.08, hoehe * 0.55, hoehe * 0.55 + 0.18, ECK)
        kz = 1.0 if hoehe >= 8 else hoehe / 8.4      # niedrige Türme der Stadtmauer: Schlitze mit herunter
        for ang, z in ((-0.9, 2.2 * kz), (-0.2, 5.0 * kz), (0.5, 2.6 * kz), (-0.55, 6.6 * kz)):
            # Blickrichtung der Kamera: Winkel −π/4 (rechts vorn); Schlitze um diese Richtung
            aa = ang - math.pi / 4
            p = (a * math.cos(aa), a * math.sin(aa)); n = (math.cos(aa), math.sin(aa)); d = (-n[1], n[0])
            schlitz(D, p, d, n, 0, z, 0.85)
        if dach:
            kh = 4.2 if hoehe >= 8 else 3.2              # flacherer Kegel auf dem niedrigen Turm der Stadtmauer
            kegeldach(D, 0, 0, a + 0.3, hoehe - 0.1, kh if st < 2 else 2.0, (dach if isinstance(dach, str) else 'schiefer') if st < 2 else 'russ')
            if st < 2 and flagge: fahne(0, 0, hoehe + kh - 0.2, 1.3, 1.0)
        else:
            zinnenkranz_rund(D, 0, 0, a, hoehe)
            if st < 2 and flagge: fahne(0, 0, hoehe, 2.2, 1.0)
    else:
        H.box(M, 0, 0, 0, 2 * a + 0.3, 2 * a + 0.3, 0.9, WAND)    # Sockel
        H.box(M, 0, 0, 0, 2 * a, 2 * a, hoehe, WAND)
        H.box(M, 0, 0, hoehe, 2 * a - 0.9, 2 * a - 0.9, 0.06, 'steinplatten')
        # Eckquader an den drei sichtbaren Ecken, Gesims
        for (ex, ey) in ((a, -a), (-a, -a), (a, a)):
            # unter einem Dach enden die Eckquader unter der Traufe (sonst stechen sie durchs Dach)
            for i in range(int((hoehe - 0.9) / 0.55) if dach else int(hoehe / 0.55)):
                lang = 0.55 if i % 2 else 0.35
                H.box(D, ex - math.copysign(lang / 2 - 0.02, ex), ey + math.copysign(0.02, ey) * 0, i * 0.55, lang, 0.06, 0.5, ECK) if False else None
                for sx_, sy_ in ((math.copysign(1, ex), 0), (0, math.copysign(1, ey))):
                    if sx_:
                        H.box(D, ex + sx_ * 0.02, ey - math.copysign(lang / 2, ey), i * 0.55 + 0.9, 0.05, lang, 0.5, ECK)
                    else:
                        H.box(D, ex - math.copysign(lang / 2, ex), ey + sy_ * 0.02, i * 0.55 + 0.9, lang, 0.05, 0.5, ECK)
                    lang = 0.35 if lang == 0.55 else 0.55
        # Gesims; im niedrigen Torturm der Stadtmauer über dem Torbogen (3 m)
        H.box(D, 0, 0, max(hoehe * 0.55, 3.45) if tor and hoehe < 8 else hoehe * 0.55, 2 * a + 0.12, 2 * a + 0.12, 0.16, ECK)
        kz = 1.0 if hoehe >= 8 else hoehe / (9.4 if tor else 8.4)
        dh = (3.4 if tor is None else 3.8) if hoehe >= 8 else (2.7 if tor is None else 3.0)   # Zeltdach
        if dach:
            # Zeltdach (Reich, Norden, Frankreich): steil, mit Traufe über der Mauer; im Brand schwarz und eingesunken
            dach_pyramide(D, 0, 0, hoehe, a, a, dh if st < 2 else 1.5, dach if st < 2 else 'russ', ueber=0.3)
        else:
            zinnenkranz_eckig(D, 0, 0, a, hoehe)
        # Schlitze auf den beiden sichtbaren Seiten (vorn: y = −a, rechts: x = +a), nicht über dem Tor
        for (p, d, n, seite) in (((-a, -a), (1, 0), (0, -1), 'x'), ((a, -a), (0, 1), (1, 0), 'y')):
            for u, z in ((a * 0.6, 3.0 * kz), (a * 1.4, 5.6 * kz), (a, 6.8 * kz)):
                if tor == seite and z < 4: continue
                if z + 0.9 > hoehe - 0.2: continue
                schlitz(D, p, d, n, u, z, 0.9)
            if tor == seite:
                # Durchfahrt: Rundbogen mit Bogensteinen, oben das hochgezogene Fallgitter, sonst Torflügel
                bogen(D, p, d, n, a, 2.0, 0, 3.0, 'dunkel', 0.04, ECK)
                if zu:
                    bogen(D, p, d, n, a, 1.9, 0, 2.95, 'tuer', 0.05)
                    for zb in (0.5, 1.3, 2.1):
                        flaeche(D, p, d, n, a - 0.9, a + 0.9, zb, zb + 0.08, 'eisen', 0.07)
                    flaeche(D, p, d, n, a - 0.02, a + 0.02, 0, 2.9, 'dunkel', 0.07)
                else:
                    for i in range(7):
                        uu = a - 0.9 + i * 0.3
                        flaeche(D, p, d, n, uu - 0.025, uu + 0.025, 2.2, 2.95, 'eisen', 0.06)
                    for zz in (2.3, 2.6):
                        flaeche(D, p, d, n, a - 0.95, a + 0.95, zz, zz + 0.05, 'eisen', 0.06)
                    for i in range(7):
                        uu = a - 0.9 + i * 0.3
                        flaeche(D, p, d, n, uu - 0.03, uu + 0.03, 2.05, 2.2, 'eisen', 0.06)
        if st < 2 and flagge: fahne(0, 0, hoehe + (dh if dach else 0), 1.3 if dach else 2.2, 1.0)
    M.done(); D.done()
    if st >= 1:
        S = H.Mesh('schaden')
        for i in range(4 if st == 1 else 8):
            # Brandspuren und Risse auf den sichtbaren Seiten
            if rund:
                aa = -math.pi / 4 + rng.uniform(-0.8, 0.8); p = (a * math.cos(aa), a * math.sin(aa)); n = (math.cos(aa), math.sin(aa)); d = (-n[1], n[0])
            else:
                p, d, n = (((-a, -a), (1, 0), (0, -1)), ((a, -a), (0, 1), (1, 0)))[i % 2]
            u = 0 if rund else rng.uniform(0.4, 2 * a - 0.4); zz = rng.uniform(0.8, hoehe - 2.0)
            for k in range(5):
                flaeche(S, p, d, n, u + k * 0.07, u + k * 0.07 + 0.05, zz + k * 0.3, zz + k * 0.3 + 0.38, 'dunkel', 0.04)
        if st == 2:
            # Zinnen oben teils herabgestürzt: Schutt am Fuß; ein Loch in der Seite
            schutt(S, rng, a * 0.9, -a * 0.9, 1.4, 16)
            if not rund:
                flaeche(S, (a, -a), (0, 1), (1, 0), a - 0.5, a + 0.6, hoehe - 2.6, hoehe - 1.2, 'dunkel', 0.05)
        S.done()


def donjon(st=0, rng=None):
    """Bergfried über 3 × 3 Felder (Mitte bei Spiel −1/−1 vom unteren Feld), Vorbau mit Außentreppe nach sw (Spiel +y)."""
    rng = rng or random.Random(6)
    cx, cy, _ = G(-1, -1)
    a, hoehe = 3.6, 15.5
    M = H.Mesh('donjon'); D = H.Mesh('deko')
    H.box(M, cx, cy, 0, 2 * a + 0.5, 2 * a + 0.5, 1.2, WAND)
    H.box(M, cx, cy, 0, 2 * a, 2 * a, hoehe, WAND)
    H.box(M, cx, cy, hoehe, 2 * a - 0.9, 2 * a - 0.9, 0.06, 'steinplatten')
    # Lisenen (flache Wandpfeiler) an den Ecken und in der Mitte jeder Seite, Ecktürmchen oben
    for (ex, ey) in ((a, a), (a, -a), (-a, -a), (-a, a)):
        H.box(D, cx + ex - math.copysign(0.55, ex), cy + ey - math.copysign(0.55, ey), 0, 1.3, 1.3, hoehe, WAND)
        H.box(D, cx + ex - math.copysign(0.55, ex), cy + ey - math.copysign(0.55, ey), hoehe, 1.4, 1.4, 2.6, WAND)
        zinnenkranz_eckig(D, cx + ex - math.copysign(0.55, ex), cy + ey - math.copysign(0.55, ey), 0.7, hoehe + 2.6, WAND, 0.3, 0.5, 0.35)
    for (mx, my, sx, sy) in ((cx, cy - a - 0.08, 0.9, 0.2), (cx + a + 0.08, cy, 0.2, 0.9)):
        H.box(D, mx, my, 1.2, sx, sy, hoehe - 1.2, WAND)
    zinnenkranz_eckig(D, cx, cy, a, hoehe)
    # Gesimse
    for zz in (5.0, 10.0):
        H.box(D, cx, cy, zz, 2 * a + 0.14, 2 * a + 0.14, 0.16, ECK)
    # Fenster: unten Schlitze, darüber Rundbogenfenster, oben gekuppelte Fenster (Rittersaal)
    for (p, d, n) in (((cx - a, cy - a), (1, 0), (0, -1)), ((cx + a, cy - a), (0, 1), (1, 0))):
        for u in (a * 0.5, a * 1.5):
            schlitz(D, p, d, n, u, 2.5, 1.1)
            bogen(D, p, d, n, u, 0.55, 6.2, 1.4, 'dunkel', 0.11, ECK)
            bogen(D, p, d, n, u - 0.32, 0.45, 11.0, 1.5, 'dunkel', 0.11, ECK)
            bogen(D, p, d, n, u + 0.32, 0.45, 11.0, 1.5, 'dunkel', 0.11, ECK)
    # Vorbau vor der Seite y = −a (Spiel +y), niedriger, mit Zinnen; Treppe an seiner Front zur Tür im ersten Stock
    vx, vy = cx - 0.6, cy - a - 1.55
    H.box(M, vx, vy, 0, 4.2, 3.2, 7.4, WAND)
    zinnenkranz_eckig(D, vx, vy, 1.6, 7.4, WAND, 0.35, 0.55, 0.4) if False else None
    for i in range(5):
        H.box(D, vx - 1.8 + i * 0.9, vy - 1.45, 7.4, 0.55, 0.32, 0.9, WAND)
    bogen(D, (vx - 2.1, vy - 1.6), (1, 0), (0, -1), 2.9, 1.0, 4.0, 2.1, 'tuer', 0.03, ECK)
    # Treppe: aufsteigend an der Front des Vorbaus nach rechts bis zur Tür
    T_ = H.Mesh('treppe')
    # Stufen von links unten zum Podest vor der Tür (die Tür sitzt bei x = vx + 0,8 in 4 m Höhe)
    x_pod = vx + 0.1
    nst = 11; sw = (x_pod - (vx - 3.1)) / nst
    for i in range(nst):
        H.box(T_, vx - 3.1 + (i + 0.5) * sw, vy - 1.6 - 0.66, 0, sw, 1.28, 4.0 * (i + 1) / (nst + 1), WAND)
    H.box(T_, x_pod + 0.7, vy - 1.6 - 0.66, 0, 1.4, 1.32, 4.0, WAND)
    T_.done()
    M.done(); D.done()
    if st < 2: fahne(cx + a - 0.55, cy - a + 0.55, hoehe + 3.9, 2.4, 1.3)
    if st >= 1:
        S = H.Mesh('schaden')
        for i in range(6 if st == 1 else 12):
            p, d, n = (((cx - a, cy - a), (1, 0), (0, -1)), ((cx + a, cy - a), (0, 1), (1, 0)))[i % 2]
            u = rng.uniform(0.5, 2 * a - 0.5); zz = rng.uniform(1.0, hoehe - 3)
            for k in range(6):
                flaeche(S, p, d, n, u + k * 0.08, u + k * 0.08 + 0.06, zz + k * 0.4, zz + k * 0.4 + 0.45, 'dunkel', 0.13)
        if st == 2: schutt(S, rng, cx + a, cy - a, 2.5, 26)
        S.done()


# ---------------------------------------------------------------- regionale Hauptbauten (Donjon-Feld, 3 × 3 Felder)
def eckquader(D, cx, cy, a, z0, z1, b=None):
    """Eckquader an den drei sichtbaren Ecken eines Rechtecks (cx ± a, cy ± b) von z0 bis z1, abwechselnd lang und kurz."""
    b = a if b is None else b
    for (ex, ey) in ((a, -b), (-a, -b), (a, b)):
        lang = 0.55
        for i in range(int((z1 - z0) / 0.55)):
            for sx_ in (1, 0):
                if sx_:
                    H.box(D, cx + ex + math.copysign(0.02, ex), cy + ey - math.copysign(lang / 2, ey), z0 + i * 0.55, 0.05, lang, 0.5, ECK)
                else:
                    H.box(D, cx + ex - math.copysign(lang / 2, ex), cy + ey + math.copysign(0.02, ey), z0 + i * 0.55, lang, 0.05, 0.5, ECK)
                lang = 0.35 if lang == 0.55 else 0.55


def zinnen_rechteck(M, cx, cy, a, b, z, m=None, dicke=0.42, breit=0.7, luecke=0.5):
    """Brüstung und Zinnen um ein Rechteck (cx ± a, cy ± b) ab Höhe z (flache Dächer im Süden, Türme der Kommunen)."""
    m = m or WAND
    for (x0, y0), (x1, y1) in (((-a, -b), (a, -b)), ((a, -b), (a, b)), ((a, b), (-a, b)), ((-a, b), (-a, -b))):
        L_ = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / L_, (y1 - y0) / L_; nx, ny = dy, -dx
        ang = math.atan2(dy, dx)
        mx, my = cx + (x0 + x1) / 2 - nx * dicke / 2 - dx * dicke / 2, cy + (y0 + y1) / 2 - ny * dicke / 2 - dy * dicke / 2
        kasten_rot(M, mx, my, z, L_ - dicke, dicke, 0.5, ang, m)
        n = max(2, int(round(L_ / (breit + luecke)))); pitch = L_ / n
        for i in range(n):
            u = pitch * (i + 0.5)
            zx, zy = cx + x0 + dx * u - nx * dicke / 2, cy + y0 + dy * u - ny * dicke / 2
            kasten_rot(M, zx, zy, z + 0.5, pitch - luecke, dicke, 0.75, ang, m)
            kappe(M, zx, zy, z + 1.25, pitch - luecke, dicke, ang, m)


def satteldach(M, W, cx, cy, a, b, z0, h, m, ueber=0.35):
    """Satteldach, First längs Blender-Y über (cx ± a, cy ± b), Giebel aus Mauerwerk (W) an den Schmalseiten."""
    x0, x1, y0, y1 = cx - a - ueber, cx + a + ueber, cy - b - ueber, cy + b + ueber
    zt = z0 + h; zu = z0 - ueber * h / a
    for (xa, xb) in ((x1, cx), (x0, cx)):
        sl = math.hypot(a + ueber, h + ueber * h / a)
        M.quad([(xa, y0, zu), (xa, y1, zu), (xb, y1, zt), (xb, y0, zt)] if xa > cx else [(xa, y1, zu), (xa, y0, zu), (xb, y0, zt), (xb, y1, zt)],
               [(0, 0), (y1 - y0, 0), (y1 - y0, sl), (0, sl)], m)
    for yy in (cy - b, cy + b):
        f = W.bm.faces.new([W.bm.verts.new((cx - a, yy, z0)), W.bm.verts.new((cx + a, yy, z0)), W.bm.verts.new((cx, yy, zt))])
        if WAND not in W.mats: W.mats.append(WAND)
        f.material_index = W.mats.index(WAND)
        for l, t in zip(f.loops, [(0, z0), (2 * a, z0), (a, zt)]): l[W.uv].uv = t


def walmdach(M, cx, cy, a, b, z0, h, m, ueber=0.4):
    """Flaches Walmdach (Mönch und Nonne, Italien) über (cx ± a, cy ± b), First längs der längeren Seite."""
    a_, b_ = a + ueber, b + ueber
    zu = z0 - 0.15
    if b_ >= a_:
        r0, r1 = (cx, cy - (b_ - a_)), (cx, cy + (b_ - a_))
    else:
        r0, r1 = (cx - (a_ - b_), cy), (cx + (a_ - b_), cy)
    e = [(cx - a_, cy - b_), (cx + a_, cy - b_), (cx + a_, cy + b_), (cx - a_, cy + b_)]
    zt = z0 + h
    def tri(p_, q_, r_):
        f = M.bm.faces.new([M.bm.verts.new((p_[0], p_[1], zu)), M.bm.verts.new((q_[0], q_[1], zu)), M.bm.verts.new((r_[0], r_[1], zt))])
        if m not in M.mats: M.mats.append(m)
        f.material_index = M.mats.index(m)
        L_ = math.hypot(q_[0] - p_[0], q_[1] - p_[1])
        for l, t in zip(f.loops, [(0, 0), (L_, 0), (L_ / 2, h * 1.4)]): l[M.uv].uv = t
    def quad(p_, q_, r_, s_):
        L_ = math.hypot(q_[0] - p_[0], q_[1] - p_[1])
        M.quad([(p_[0], p_[1], zu), (q_[0], q_[1], zu), (r_[0], r_[1], zt), (s_[0], s_[1], zt)], [(0, 0), (L_, 0), (L_, h * 1.4), (0, h * 1.4)], m)
    if b_ >= a_:
        quad(e[1], e[2], r1, r0); quad(e[3], e[0], r0, r1); tri(e[0], e[1], r0); tri(e[2], e[3], r1)
    else:
        quad(e[0], e[1], r1, r0); quad(e[2], e[3], r0, r1); tri(e[1], e[2], r1); tri(e[3], e[0], r0)


def risse(S, rng, flaechen, n, z0, z1, off=0.05):
    """Brandspuren und Risse: flaechen = [(p, d, n, länge)], je Spur fünf schräg versetzte dunkle Striche."""
    for i in range(n):
        p, d, nn, L_ = flaechen[i % len(flaechen)]
        u = rng.uniform(0.4, L_ - 0.4); zz = rng.uniform(z0, z1)
        for k in range(5):
            flaeche(S, p, d, nn, u + k * 0.08, u + k * 0.08 + 0.06, zz + k * 0.4, zz + k * 0.4 + 0.45, 'dunkel', off)


def treppe_aussen(T_, x0, x1, y, tiefe, zbis, n=10):
    """Gerade Außentreppe längs Blender-X von x0 (unten) nach x1 (oben), vor der Wand bei y (nach −Y), aus Stein."""
    sw = (x1 - x0) / n
    for i in range(n):
        H.box(T_, x0 + (i + 0.5) * sw, y - tiefe / 2, 0, abs(sw), tiefe, zbis * (i + 1) / (n + 1), WAND)


def donjon_rund(st=0, rng=None):
    """Frankreich: runder Donjon wie der des Louvre (ab 1190), mit Anlauf, Gesimsen, Schlitzen, Hocheingang über eine
    Holztreppe und einem Kegeldach aus Schiefer."""
    rng = rng or random.Random(6)
    cx, cy, _ = G(-1, -1)
    r, hoehe = 3.5, 17.0
    M = H.Mesh('donjon'); D = H.Mesh('deko')
    zylinder(M, cx, cy, r + 0.45, 0, 1.8, WAND, n=40, r1=r)
    zylinder(M, cx, cy, r, 1.8, hoehe, WAND, n=40)
    for zz in (6.0, 11.5):
        zylinder(D, cx, cy, r + 0.09, zz, zz + 0.18, ECK, n=40)
    # Wehrgang mit Zinnen unter dem Dach (Traufe sitzt auf der Brüstung)
    zinnenkranz_rund(D, cx, cy, r, hoehe, WAND, 0.42, 16)
    if st < 2:
        kegeldach(D, cx, cy, r + 0.35, hoehe + 1.15, 7.5, STY['dach'] or 'schiefer', n=40)
        fahne(cx, cy, hoehe + 8.5, 2.0, 1.2)
    else:
        kegeldach(D, cx, cy, r - 0.3, hoehe + 0.5, 2.4, 'russ', n=40)
    def wand(aa):
        aa -= math.pi / 4
        return (cx + r * math.cos(aa), cy + r * math.sin(aa)), (-math.sin(aa), math.cos(aa)), (math.cos(aa), math.sin(aa))
    for ang, z, art in ((-0.8, 3.0, 's'), (0.35, 3.4, 's'), (-0.25, 8.0, 'f'), (0.6, 8.6, 's'), (-0.7, 13.0, 'f'), (0.3, 13.4, 'f')):
        p, d, n = wand(ang)
        if art == 's': schlitz(D, p, d, n, 0, z, 1.0)
        else: bogen(D, p, d, n, 0, 0.6, z, 1.5, 'dunkel', 0.06, ECK)
    # Hocheingang mit hölzerner Treppe auf der linken Seite (vom Betrachter aus)
    p, d, n = wand(-1.25)
    bogen(D, p, d, n, 0, 1.0, 5.0, 2.1, 'tuer', 0.06, ECK)
    T_ = H.Mesh('treppe')
    for i in range(12):
        t = (i + 0.5) / 12
        bx, by = p[0] + n[0] * 0.9 + d[0] * (3.2 - 3.0 * t), p[1] + n[1] * 0.9 + d[1] * (3.2 - 3.0 * t)
        H.box(T_, bx, by, 5.0 * t - 0.12, 0.5, 0.5, 0.14, 'balken')
        if i % 4 == 0: balken(T_, (bx, by, 0), (bx, by, 5.0 * t), 0.18, 'balken')
    T_.done()
    M.done(); D.done()
    if st >= 1:
        S = H.Mesh('schaden')
        fl = [wand(x) for x in (-0.6, 0.0, 0.5)]
        risse(S, rng, [((p_[0] - 0.4 * d_[0], p_[1] - 0.4 * d_[1]), d_, n_, 0.8) for p_, d_, n_ in fl], 6 if st == 1 else 12, 1.0, hoehe - 3, 0.08)
        if st == 2: schutt(S, rng, cx + r * 0.7, cy - r * 0.7, 2.6, 26)
        S.done()


def bergfried_palas(st=0, rng=None):
    """Reich und Norden: schlanker Bergfried mit Hocheingang hinten links, davor der Palas mit Arkadenfenstern im
    Saalgeschoss und Satteldach (Staufer: Gelnhausen, Wildenberg; Dänemark: Søborg, in Backstein)."""
    rng = rng or random.Random(6)
    M = H.Mesh('donjon'); D = H.Mesh('deko'); R = H.Mesh('dach')
    # Bergfried
    bx, by, _ = G(-1.75, -1.75)
    a, hoehe = 1.75, 19.0
    H.box(M, bx, by, 0, 2 * a + 0.4, 2 * a + 0.4, 1.4, WAND)
    H.box(M, bx, by, 0, 2 * a, 2 * a, hoehe, WAND)
    eckquader(D, bx, by, a, 1.4, hoehe - 0.2)
    for zz in (7.0, 13.5):
        H.box(D, bx, by, zz, 2 * a + 0.12, 2 * a + 0.12, 0.16, ECK)
    dm = STY.get('bergfried_dach')
    if dm:
        H.box(M, bx, by, hoehe, 2 * a - 0.02, 2 * a - 0.02, 0.06, 'steinplatten')
        dach_pyramide(R, bx, by, hoehe, a, a, 5.2 if st < 2 else 1.8, dm if st < 2 else 'russ', ueber=0.35)
        if st < 2: fahne(bx, by, hoehe + 5.2, 1.6, 1.1)
    else:
        H.box(M, bx, by, hoehe, 2 * a - 0.9, 2 * a - 0.9, 0.06, 'steinplatten')
        zinnenkranz_eckig(D, bx, by, a, hoehe)
        if st < 2: fahne(bx, by, hoehe, 2.4, 1.2)
    for (p, d, n) in (((bx - a, by - a), (1, 0), (0, -1)), ((bx + a, by - a), (0, 1), (1, 0))):
        schlitz(D, p, d, n, a * 0.6, 3.5, 1.0); schlitz(D, p, d, n, a * 1.3, 11.0, 1.0); schlitz(D, p, d, n, a, 16.0, 0.9)
    # Hocheingang auf der Vorderseite (−Y), ohne Treppe: man stieg über eine Leiter oder einen Steg vom Palas hinein
    bogen(D, (bx - a, by - a), (1, 0), (0, -1), a * 1.0, 0.95, 8.0, 1.9, 'tuer', 0.04, ECK)
    # Palas: längs Blender-Y vor dem Bergfried nach rechts, zwei Geschosse, Saal oben mit Arkaden
    px, py, _ = G(-0.4, -1.0)
    pa, pb, ph = 1.75, 4.2, 7.2
    H.box(M, px, py, 0, 2 * pa + 0.3, 2 * pb + 0.3, 0.8, WAND)
    H.box(M, px, py, 0, 2 * pa, 2 * pb, ph, WAND)
    eckquader(D, px, py, pa, 0.8, ph - 0.1, pb)
    H.box(D, px, py, 3.6, 2 * pa + 0.12, 2 * pb + 0.12, 0.16, ECK)
    pdach = STY.get('palas') or 'schiefer'
    satteldach(R, D, px, py, pa, pb, ph, 3.6 if st < 2 else 1.2, pdach if st < 2 else 'russ')
    # Langseite (+X): unten kleine Fenster, oben Arkaden aus Dreiergruppen
    p, d, n = (px + pa, py - pb), (0, 1), (1, 0)
    for u in (1.6, 4.25, 6.9):
        schlitz(D, p, d, n, u, 1.6, 0.9)
        for du in (-0.55, 0.0, 0.55):
            bogen(D, p, d, n, u + du, 0.46, 4.4, 1.7, 'dunkel', 0.05, ECK)
    # Giebelseite (−Y): Tür mit Treppe, darüber ein Fenster
    p, d, n = (px - pa, py - pb), (1, 0), (0, -1)
    bogen(D, p, d, n, pa + 0.5, 1.0, 1.6, 2.0, 'tuer', 0.04, ECK)
    bogen(D, p, d, n, pa, 0.5, 4.6, 1.5, 'dunkel', 0.05, ECK)
    T_ = H.Mesh('treppe')
    treppe_aussen(T_, px - pa - 0.2, px + 0.2, py - pb, 0.8, 1.6, 6)
    T_.done()
    M.done(); D.done(); R.done()
    if st >= 1:
        S = H.Mesh('schaden')
        risse(S, rng, [((bx - a, by - a), (1, 0), (0, -1), 2 * a), ((bx + a, by - a), (0, 1), (1, 0), 2 * a),
                       ((px + pa, py - pb), (0, 1), (1, 0), 2 * pb)], 6 if st == 1 else 12, 1.0, 12.0, 0.06)
        if st == 2: schutt(S, rng, px + pa, py - pb, 2.4, 24)
        S.done()


def torre_palazzo(st=0, rng=None):
    """Italien und der Süden: hoher Turm hinten links (Geschlechterturm der Kommunen, Turm der Huldigung in Spanien,
    Turm der Almohaden), davor der Wohnbau: in Italien mit flachem Walmdach aus Mönch und Nonne, im Süden flach mit
    Zinnen. Fenster mit Rund- oder (al-Andalus) Hufeisenbögen."""
    rng = rng or random.Random(6)
    M = H.Mesh('donjon'); D = H.Mesh('deko'); R = H.Mesh('dach')
    ital = STIL == 'italien'
    bx, by, _ = G(-1.7, -1.7)
    a, hoehe = (1.45, 22.0) if ital else (2.0, 16.5)
    H.box(M, bx, by, 0, 2 * a + 0.3, 2 * a + 0.3, 1.0, WAND)
    H.box(M, bx, by, 0, 2 * a, 2 * a, hoehe, WAND)
    H.box(M, bx, by, hoehe, 2 * a - 0.9, 2 * a - 0.9, 0.06, 'steinplatten')
    eckquader(D, bx, by, a, 1.0, hoehe - 0.2)
    if STIL != 'andalus':
        for zz in (8.0, 15.0) if ital else (6.5, 11.5):
            H.box(D, bx, by, zz, 2 * a + 0.12, 2 * a + 0.12, 0.16, ECK)
    zinnenkranz_eckig(D, bx, by, a, hoehe, WAND, 0.42, 0.7, 0.5)
    if st < 2: fahne(bx, by, hoehe + (1.7 if STY['zinne'] == 'pyramide' else 1.3), 2.0, 1.1)
    for (p, d, n) in (((bx - a, by - a), (1, 0), (0, -1)), ((bx + a, by - a), (0, 1), (1, 0))):
        schlitz(D, p, d, n, a * 0.6, 4.0, 1.0); schlitz(D, p, d, n, a * 1.4, 9.0, 1.0)
        if ital:
            # gekuppeltes Fenster (Bifore) oben
            bogen(D, p, d, n, a - 0.3, 0.42, hoehe - 4.5, 1.5, 'dunkel', 0.05, ECK); bogen(D, p, d, n, a + 0.3, 0.42, hoehe - 4.5, 1.5, 'dunkel', 0.05, ECK)
        else:
            bogen(D, p, d, n, a, 0.7, hoehe - 5.0, 1.7, 'dunkel', 0.05, ECK)
    bogen(D, (bx - a, by - a), (1, 0), (0, -1), a * 1.2, 0.95, 6.5, 1.9, 'tuer', 0.04, ECK)
    # Wohnbau
    px, py, _ = G(-0.45, -0.9)
    pa, pb, ph = 1.7, 4.2, 7.5 if ital else 6.8
    H.box(M, px, py, 0, 2 * pa, 2 * pb, ph, WAND)
    eckquader(D, px, py, pa, 0.0, ph - 0.1, pb)
    if ital:
        H.box(D, px, py, ph - 0.25, 2 * pa + 0.16, 2 * pb + 0.16, 0.22, ECK)
        walmdach(R, px, py, pa, pb, ph, 1.5 if st < 2 else 0.6, (STY.get('palas') or 'rundziegel') if st < 2 else 'russ')
    else:
        H.box(M, px, py, ph, 2 * pa - 0.02, 2 * pb - 0.02, 0.06, 'steinplatten')
        zinnen_rechteck(D, px, py, pa, pb, ph)
    p, d, n = (px + pa, py - pb), (0, 1), (1, 0)
    for u in (1.4, 4.2, 7.0):
        schlitz(D, p, d, n, u, 1.6, 0.8)
        if ital:
            bogen(D, p, d, n, u - 0.3, 0.42, 4.3, 1.5, 'dunkel', 0.05, ECK); bogen(D, p, d, n, u + 0.3, 0.42, 4.3, 1.5, 'dunkel', 0.05, ECK)
        else:
            bogen(D, p, d, n, u, 0.6, 4.0, 1.6, 'dunkel', 0.05, ECK)
    p, d, n = (px - pa, py - pb), (1, 0), (0, -1)
    bogen(D, p, d, n, pa, 1.2, 0, 2.6, 'tuer', 0.04, ECK)
    M.done(); D.done()
    if R.mats: R.done()
    else: R.bm.free()
    if st >= 1:
        S = H.Mesh('schaden')
        risse(S, rng, [((bx - a, by - a), (1, 0), (0, -1), 2 * a), ((bx + a, by - a), (0, 1), (1, 0), 2 * a),
                       ((px + pa, py - pb), (0, 1), (1, 0), 2 * pb)], 6 if st == 1 else 12, 1.0, 11.0, 0.06)
        if st == 2: schutt(S, rng, px + pa, py - pb, 2.4, 24)
        S.done()


def hauptbau(st=0, rng=None):
    """Der Hauptbau der Steinburg nach Bauweise: Bergfried nach Rochester, runder Donjon, Bergfried und Palas, Turm und
    Wohnbau."""
    {'rochester': donjon, 'rund': donjon_rund, 'bergfried': bergfried_palas, 'torre': torre_palazzo}[STY['donjon']](st, rng)


def _teile_stein():
    t = {}
    t['burgmauer_x_innen'] = ('mauer', [(-1, 0), (1, 0)], (0, 1))
    t['burgmauer_x_aussen'] = ('mauer', [(-1, 0), (1, 0)], (0, -1))
    t['burgmauer_y_innen'] = ('mauer', [(0, -1), (0, 1)], (1, 0))
    t['burgmauer_y_aussen'] = ('mauer', [(0, -1), (0, 1)], (-1, 0))
    t['burgturm'] = ('sturm', None, None)
    t['burgtor_x'] = ('stor', 'x', None)
    t['burgtor_y'] = ('stor', 'y', None)
    t['burgtor_x_zu'] = ('stor_zu', 'x', None)
    t['burgtor_y_zu'] = ('stor_zu', 'y', None)
    t['donjon'] = ('donjon', None, None)
    # Festung (Burgstufe 3, der Ausbau der Steinburg): runde Ecktürme wie in Château Gaillard (1196), höher als die
    # Mauer und so dick, dass die Mauer der Nachbarfelder in sie hineinläuft
    t['festungsturm'] = ('fturm', None, None)
    return t


# Stadtmauer seit 0.8.34 halb so hoch wie zuvor (Mauer 5,6 m, Türme 8,4 und 10,6 m, Tor 9,4 m): die Mauer überragte die
# Häuser der Stadt. Die Tordurchfahrt (3 m) bleibt, Zinnen und Brüstung behalten ihr Maß
SM_MAUER, SM_TURM, SM_TURM_HOCH, SM_TOR = 2.8, 4.6, 5.8, 5.0


def _teile_stadt():
    t = {}
    t['stadtmauer_x'] = ('smauer', [(-1, 0), (1, 0)], (0, 0))
    t['stadtmauer_y'] = ('smauer', [(0, -1), (0, 1)], (0, 0))
    t['stadtmauer_ecke_nw_no'] = ('smauer', [(-1, 0), (0, -1)], (0, 0))
    t['stadtmauer_ecke_so_sw'] = ('smauer', [(1, 0), (0, 1)], (0, 0))
    t['stadtmauer_ecke_nw_sw'] = ('smauer', [(-1, 0), (0, 1)], (0, 0))
    t['stadtmauer_ecke_so_no'] = ('smauer', [(1, 0), (0, -1)], (0, 0))
    t['stadtturm'] = ('rturm', False, None)
    t['stadtturm_dach'] = ('rturm', True, None)
    t['stadttor_x'] = ('stor', 'x', 'stadt')
    t['stadttor_y'] = ('stor', 'y', 'stadt')
    t['stadttor_x_zu'] = ('stor_zu', 'x', 'stadt')
    t['stadttor_y_zu'] = ('stor_zu', 'y', 'stadt')
    return t


# ---------------------------------------------------------------- Schnee, Szene, Rendern
DACHSTOFFE = {'schiefer', 'flachziegel', 'schindel', 'rundziegel', 'stroh', 'reet'}


def schnee(obs):
    # wie tools/bau_rendern.py: was nach oben zeigt, wird weiß (Normale z 0,42 … 0,62); auf Dächern bleibt der Schnee
    # auch an steilen Flächen liegen (Normale z 0,2 … 0,4: Turmhelme, Palas, Bergfried), sonst wirken sie wie im Sommer
    for o in obs:
        for slot in o.material_slots:
            m = slot.material
            if not m or not m.use_nodes or m.get('schnee') or m.name == 'fahne': continue
            m['schnee'] = 1
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
            nt.links.new(geo.outputs['Normal'], sep.inputs[0])
            dach = m.name.split('.')[0] in DACHSTOFFE
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.2 if dach else 0.42; mr.inputs['From Max'].default_value = 0.4 if dach else 0.62
            nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
            nt.links.new(mr.outputs['Result'], mix.inputs['Factor'])
            if src: nt.links.new(src, mix.inputs[6])
            else: mix.inputs[6].default_value = b.inputs['Base Color'].default_value
            mix.inputs[7].default_value = (0.86, 0.89, 0.94, 1)
            nt.links.new(mix.outputs[2], b.inputs['Base Color'])


def szene(cell, zmitte):
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, 0)); g = bpy.context.active_object; g.is_shadow_catcher = True
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    el, az = math.radians(30), math.radians(45)
    ziel = Vector((0, 0, zmitte))
    cam.location = ziel + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * 80
    cam.rotation_euler = (math.radians(90) - el, 0, az)
    cam.data.ortho_scale = cell / PXM
    cam.data.clip_start, cam.data.clip_end = 0.1, 300
    sun = bpy.data.objects.new('sonne', bpy.data.lights.new('sonne', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = float(opt.get('sonne', 4.6)); sun.data.angle = math.radians(6)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-60))
    rim = bpy.data.objects.new('gegenlicht', bpy.data.lights.new('gegenlicht', 'SUN')); sc.collection.objects.link(rim)
    rim.data.energy = float(opt.get('gegenlicht', 1.2)); rim.data.angle = math.radians(20); rim.rotation_euler = (math.radians(-55), 0, math.radians(45))
    world = bpy.data.worlds.new('welt'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.60, 0.56, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = float(opt.get('umgebung', 0.8))
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    if opt.get('threads'): r.threads_mode = 'FIXED'; r.threads = int(opt['threads'])
    r.resolution_x = r.resolution_y = cell; r.film_transparent = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return sc, cam


ZELLE = {'pal': (640, 1.6), 'turm': (1024, 4.2), 'tor': (1024, 4.2), 'tor_zu': (1024, 4.2), 'motte': (1600, 4.5),
         'mauer': (768, 2.6), 'smauer': (768, 2.8), 'sturm': (1100, 4.8), 'stor': (1100, 5.0), 'stor_zu': (1100, 5.0),
         'rturm': (1100, 5.4), 'fturm': (1200, 6.2), 'donjon': (1800, 8.0)}
KITS = {'holz': (_teile_holz, 'holzburg.json'), 'stein': (_teile_stein, 'steinburg.json'), 'stadt': (_teile_stadt, 'stadtmauer.json')}


def _leben(art, name, obs, winter):
    """Gebrauchsspuren, Unkraut, Efeu und Dohlen (tools/leben.py), vor dem Schnee. Gerade Mauerstücke wiederholen sich
    im Spiel Stück an Stück: dort nur Patina und etwas Gras, keine Ranken und Vögel; Holzburgen ohne Efeu."""
    import leben as LB
    seed = sum(map(ord, name))
    if KIT == 'holz':
        LB.beleben(obs, STIL, seed, winter, vogel='dohle', efeu_dichte=0.0, unkraut_dichte=0.8,
                   voegel_anzahl=None if art in ('turm', 'tor', 'motte') else 0, staerke=0.8)
    elif art in ('mauer', 'smauer'):
        LB.beleben(obs, STIL, seed, winter, vogel=None, efeu_dichte=0.0, unkraut_dichte=0.5)
    else:
        LB.beleben(obs, STIL, seed, winter, vogel='dohle', efeu_dichte=0.5, unkraut_dichte=0.8)


def main():
    from bpy_extras.object_utils import world_to_camera_view
    fn, jn = KITS[KIT]
    teile = fn()
    jp = os.path.join(OUT, jn)
    meta = json.load(open(jp)) if os.path.exists(jp) else {'teile': {}}
    for name, (art, a, b) in teile.items():
        if NUR and name not in NUR: continue
        for var in VARIANTEN:
            winter = var.endswith('winter')
            st = 2 if 'schaden_2' in var else 1 if 'schaden_1' in var else 0
            if art in ('tor_zu', 'stor_zu') and st: continue
            # --weiter 1: schon gerenderte Bilder (mit Fußpunkt) überspringen, z. B. nach einem Abbruch
            key0 = name + ('_schaden_%d' % st if st else '') + ('_winter' if winter else '')
            if opt.get('weiter') and key0 in meta['teile'] and os.path.exists(os.path.join(OUT, key0 + '.png')): continue
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            rng = random.Random(sum(map(ord, name)) + st * 17)
            bauen(art, a, b, st, rng)
            obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
            if LEBEN: _leben(art, name, obs, winter)
            if winter: schnee(obs)
            cell, zm = ZELLE[art]
            # die regionalen Hauptbauten sind höher (Bergfried, Turm, Kegeldach): Bild nach oben verschoben
            if art == 'donjon' and STY['donjon'] != 'rochester': cell, zm = 1900, 13.0
            sc, cam = szene(cell, zm)
            bpy.context.view_layer.update()
            def px(v):
                fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                return [fx * cell, (1 - fy) * cell]
            key = name + ('_schaden_%d' % st if st else '') + ('_winter' if winter else '')
            pfad = os.path.join(OUT, key + '.png')
            sc.render.filepath = pfad
            bpy.ops.render.render(write_still=True)
            # Fußpunkt: untere Ecke des (unteren) Feldes, d. h. Spiel (+0,5; +0,5) von der Feldmitte
            fuss = [round(v, 1) for v in px(G(0.5, 0.5))]
            # Fußpunkt im ungeschnittenen Bild; tools/holzburg.py schneidet auf den Inhalt zu
            meta['teile'][key] = {'fuss': fuss}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
