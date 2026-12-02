# Bauplätze der eigenen Burg in Blender: Rittersaal, Unterkunft, Schmiede, Stall, Kapelle, Hospiz, Markt, Wachturm
# (im Hof 2 × 2 Felder und vor der Mauer 3 × 3), Holzfällerlager, Steinbruch, Felder und Schafzucht (nur vor der Mauer),
# je in drei Stufen, heil, ausgebessert (schaden_1) und abgebrannt (schaden_2), im Sommer und im Winter, die Felder dazu
# im Frühling und Herbst. Dieselben Materialien, Kamera und Sonne wie die Häuser und Burgteile (tools/haus_baukasten.py,
# tools/burg_baukasten.py), damit alles wie aus einem Guss wirkt.
#
# Um 1190: Hallen aus Holz (Pfosten, Lehmflechtwerk, Stroh), dann Fachwerk auf Steinsockel mit Schindeln, dann der
# steinerne Saal im Obergeschoss über einem Keller mit Außentreppe (wie Boothby Pagnell, um 1200); Kapellen erst aus
# Brettern mit Glockenstuhl, dann als Saal mit Apsis, zuletzt mit Westturm; Schmiede als offener Schuppen über der Esse;
# Pferche aus Flechthürden, Koppeln mit Pfosten und Riegeln; Übungspfähle, Strohscheiben auf dem Erdwall und die
# Quintana für die Lanze; Steinbruch mit abgetreppter Wand, Hebebaum und Bank des Steinmetzen.
#
# Aufruf (Blender als Python-Modul):
#   /opt/blender-venv/bin/python tools/eigen_baukasten.py -- <ausgabe-ordner> alle [--nur rittersaal_1,schmiede_hof_2]
#     [--varianten heil,winter,schaden_1,schaden_2,schaden_1_winter,schaden_2_winter] [--samples 24]
# Ausgabe: <platz>[_schaden_N][_winter|_fruehling|_herbst].png mit drei Bildpunkten je Weltpixel und eigen_neu.json:
#   bilder: je Bild der Fußpunkt (Mitte des Platzes) im Bild, die Feuerstellen (für Rauch über der Brandstätte) und ob es
#           ein Vordergrundbild <name>_vorn.png gibt (beim Wachturm die Brüstung vor dem Schützen)
#   plaetze: je Platz die festen Grundflächen (Spielfelder relativ zur Platzmitte [x, y, Breite, Tiefe]), die Pferche und
#            Koppeln und die Stellen für die Leute (Amboss, Übungspfahl, Tür, Bank, Wachturm oben mit Höhe in Weltpixeln).
# Packen: python3 -I tools/eigen_packen.py <ausgabe-ordner>
#
# Lage: Spielkoordinaten (gx, gy) in Feldern relativ zur Platzmitte liegen in Blender bei (gx · 3,3; −gy · 3,3). Die
# Kamera schaut von rechts vorn (Spiel +x, +y): vorn ist +x, +y, hinten (oben im Bild) −x, −y.
import bpy, bmesh, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import burg_baukasten as B
from mathutils import Vector, Matrix

H = B.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
T = 3.3
K = 3                                        # Bildpunkte je Weltpixel
PXM = 64 * K / (T * math.sqrt(2))            # Bildpunkte je Meter waagerecht (≈ 41,1)
B.PXM = PXM                                  # B.szene rechnet damit die Kamera
SAMPLES = int(opt.get('samples', 24))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
VARIANTEN = opt.get('varianten', 'heil,winter,schaden_1,schaden_2,schaden_1_winter,schaden_2_winter').split(',')
os.makedirs(OUT, exist_ok=True)


def L_(c): return H.L(c)


# ---------------------------------------------------------------- Materialien (zusätzlich)
def _fleck(kind, c1, c2, amax, rand=0.5):
    """Fleck am Boden (zertretene Erde, Ruß, Asche): weich auslaufender Rand, UV 0…1 über die Fläche."""
    m, nt, bsdf, uv = H.node_mat(kind)
    bsdf.inputs['Roughness'].default_value = 1.0
    sub = nt.nodes.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = (0.5, 0.5, 0)
    nt.links.new(uv.outputs['UV'], sub.inputs[0])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(sub.outputs[0], ln.inputs[0])
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 4; n.inputs['Detail'].default_value = 5
    nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
    d = nt.nodes.new('ShaderNodeMath'); d.operation = 'MULTIPLY_ADD'; d.inputs[1].default_value = rand
    nt.links.new(n.outputs['Fac'], d.inputs[0]); nt.links.new(ln.outputs['Value'], d.inputs[2])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.42; mr.inputs['From Max'].default_value = 0.74
    mr.inputs['To Min'].default_value = amax; mr.inputs['To Max'].default_value = 0.0; mr.clamp = True
    nt.links.new(d.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs[0], bsdf.inputs['Alpha'])
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 14; n2.inputs['Detail'].default_value = 4
    nt.links.new(uv.outputs['UV'], n2.inputs['Vector'])
    nt.links.new(H.ramp(nt, n2.outputs['Fac'], [(0.3, c1), (0.7, c2)]), bsdf.inputs['Base Color'])
    return m


def _korn(kind, h, unten, oben, dicht=0.32):
    """Getreide als senkrechte Karten: Halme (Streifen), oben die Ähren heller, oberer Rand unregelmäßig.
    UV: u längs der Reihe, v Höhe in Metern."""
    m, nt, bsdf, uv = H.node_mat(kind)
    bsdf.inputs['Roughness'].default_value = 0.85
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs['UV'], sep.inputs[0])
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1; n1.inputs['Detail'].default_value = 3
    nt.links.new(H.scaled_uv(nt, uv, 55, 0.5), n1.inputs['Vector'])
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1; n2.inputs['Detail'].default_value = 2
    nt.links.new(H.scaled_uv(nt, uv, 9, 0.0), n2.inputs['Vector'])
    thr = nt.nodes.new('ShaderNodeMath'); thr.operation = 'MULTIPLY_ADD'; thr.inputs[1].default_value = 0.42 * h; thr.inputs[2].default_value = 0.56 * h
    nt.links.new(n2.outputs['Fac'], thr.inputs[0])
    a = nt.nodes.new('ShaderNodeMath'); a.operation = 'LESS_THAN'; nt.links.new(sep.outputs['Y'], a.inputs[0]); nt.links.new(thr.outputs[0], a.inputs[1])
    g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = dicht; nt.links.new(n1.outputs['Fac'], g.inputs[0])
    gm = nt.nodes.new('ShaderNodeMath'); gm.operation = 'MULTIPLY_ADD'; gm.inputs[1].default_value = 0.5; gm.inputs[2].default_value = 0.5
    nt.links.new(g.outputs[0], gm.inputs[0])
    al = nt.nodes.new('ShaderNodeMath'); al.operation = 'MULTIPLY'; nt.links.new(a.outputs[0], al.inputs[0]); nt.links.new(gm.outputs[0], al.inputs[1])
    nt.links.new(al.outputs[0], bsdf.inputs['Alpha'])
    halm = H.ramp(nt, n1.outputs['Fac'], [(0.25, tuple(c * 0.7 for c in unten)), (0.7, unten)])
    hoch = nt.nodes.new('ShaderNodeMapRange'); hoch.inputs['From Min'].default_value = 0.45 * h; hoch.inputs['From Max'].default_value = 0.8 * h
    nt.links.new(sep.outputs['Y'], hoch.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(hoch.outputs[0], mix.inputs['Factor'])
    nt.links.new(halm, mix.inputs[6]); mix.inputs[7].default_value = (*L_(oben), 1)
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    return m


def _einfach(kind, farbe, rau=0.9, metall=0.0, skala=8, bump=0.0):
    m, nt, bsdf, uv = H.node_mat(kind)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = skala; n.inputs['Detail'].default_value = 4
    nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
    nt.links.new(H.ramp(nt, n.outputs['Fac'], [(0.3, tuple(c * 0.75 for c in farbe)), (0.7, farbe)]), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rau; bsdf.inputs['Metallic'].default_value = metall
    if bump: H.bump(nt, bsdf, n.outputs['Fac'], bump, 0.03)
    return m


def _glut(kind):
    m, nt, bsdf, uv = H.node_mat(kind)
    bsdf.inputs['Base Color'].default_value = (0.25, 0.05, 0.01, 1)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; nt.links.new(uv.outputs['UV'], n.inputs['Vector'])
    em = H.ramp(nt, n.outputs['Fac'], [(0.35, (0.35, 0.05, 0.0)), (0.6, (1.0, 0.42, 0.08)), (0.8, (1.0, 0.75, 0.3))])
    nt.links.new(em, bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 5.0
    return m


def _loch(kind):
    # Brandloch: schwarz, ohne Glanz
    m, nt, bsdf, uv = H.node_mat(kind)
    bsdf.inputs['Base Color'].default_value = (0.012, 0.010, 0.008, 1); bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Specular IOR Level'].default_value = 0.0
    return m


def _fels(kind, farben=((0.44, 0.42, 0.37), (0.58, 0.55, 0.48), (0.68, 0.65, 0.57)), flechten=False):
    # Kalkstein im Bruch: waagerechte Bänke, Risse; hell an den frischen Schnittflächen, der gewachsene Fels
    # (flechten=True) dunkler, grau-braun verwittert mit Flechten und Moos in den Fugen
    m, nt, bsdf, uv = H.node_mat(kind)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'Z'; w.inputs['Scale'].default_value = 0.45
    w.inputs['Distortion'].default_value = 6.0; w.inputs['Detail'].default_value = 4; nt.links.new(tc.outputs['Object'], w.inputs['Vector'])
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.2; n.inputs['Detail'].default_value = 10; nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs['Factor'].default_value = 0.8
    nt.links.new(w.outputs['Fac'], mx.inputs[2]); nt.links.new(n.outputs['Fac'], mx.inputs[3])
    c = H.ramp(nt, mx.outputs[0], [(0.3, farben[0]), (0.5, farben[1]), (0.72, farben[2])])
    if flechten:
        f = nt.nodes.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 3.5; f.inputs['Detail'].default_value = 8
        nt.links.new(tc.outputs['Object'], f.inputs['Vector'])
        fm = H.ramp(nt, f.outputs['Fac'], [(0.55, (0, 0, 0)), (0.68, (1, 1, 1))])
        mf = nt.nodes.new('ShaderNodeMix'); mf.data_type = 'RGBA'
        nt.links.new(fm, mf.inputs['Factor']); nt.links.new(c, mf.inputs[6]); mf.inputs[7].default_value = (*L_((0.30, 0.34, 0.20)), 1)
        c = mf.outputs[2]
    nt.links.new(H.grime(nt, uv, c, height=0.6), bsdf.inputs['Base Color']); H.bump(nt, bsdf, mx.outputs[0], 0.9, 0.06)
    bsdf.inputs['Roughness'].default_value = 0.95
    return m


NEUE = {
    'fleck': lambda k: _fleck(k, (0.34, 0.27, 0.19), (0.46, 0.38, 0.27), 0.8),
    'fleck_hell': lambda k: _fleck(k, (0.48, 0.42, 0.32), (0.58, 0.52, 0.40), 0.7),
    'russfleck': lambda k: _fleck(k, (0.04, 0.035, 0.03), (0.12, 0.10, 0.08), 0.92, 0.6),
    'asche': lambda k: _fleck(k, (0.20, 0.19, 0.18), (0.42, 0.40, 0.37), 0.95, 0.4),
    'staub': lambda k: _fleck(k, (0.62, 0.59, 0.52), (0.74, 0.71, 0.64), 0.7),
    'glut': _glut,
    'loch': lambda k: _loch(k),
    'fels': _fels,
    'fels_alt': lambda k: _fels(k, ((0.27, 0.26, 0.23), (0.38, 0.36, 0.32), (0.47, 0.45, 0.40)), flechten=True),
    'wasser': lambda k: _einfach(k, (0.10, 0.13, 0.14), rau=0.12, skala=3),
    'wolle': lambda k: _einfach(k, (0.86, 0.82, 0.70), skala=18, bump=0.6),
    'leder': lambda k: _einfach(k, (0.32, 0.21, 0.13), rau=0.7),
    'bronze': lambda k: _einfach(k, (0.62, 0.44, 0.22), rau=0.4, metall=0.8),
    'kohle': lambda k: _einfach(k, (0.08, 0.075, 0.07), skala=20, bump=0.8),
    'apfel': lambda k: _einfach(k, (0.66, 0.20, 0.12), rau=0.5, skala=12),
    'brot': lambda k: _einfach(k, (0.62, 0.42, 0.22), rau=0.8, skala=10),
    'tuch_blau': lambda k: _einfach(k, (0.22, 0.30, 0.48), skala=14),
    'tuch_gruen': lambda k: _einfach(k, (0.26, 0.40, 0.24), skala=14),
    'korn_jung': lambda k: _korn(k, 0.34, (0.28, 0.44, 0.16), (0.40, 0.56, 0.22), 0.4),
    'korn_sommer': lambda k: _korn(k, 0.95, (0.48, 0.50, 0.22), (0.70, 0.64, 0.30)),
    'korn_reif': lambda k: _korn(k, 1.0, (0.62, 0.50, 0.24), (0.82, 0.68, 0.34)),
    'stoppel': lambda k: _korn(k, 0.2, (0.56, 0.48, 0.28), (0.70, 0.60, 0.36), 0.45),
    'bohnen': lambda k: _korn(k, 0.6, (0.24, 0.36, 0.16), (0.30, 0.44, 0.20), 0.25),
}

_alt_mat = H.mat
def mat(kind):
    if kind in H.MATS: return H.MATS[kind]
    f = NEUE.get(kind)
    if not f: return _alt_mat(kind)
    m = f(kind); H.MATS[kind] = m
    return m
H.mat = mat


# ---------------------------------------------------------------- Grundwerkzeug
Mesh, box, wall, zyl, kuppel = H.Mesh, H.box, H.wall, H.zyl, H.kuppel
balken, liegend, pfahl = B.balken, B.liegend, B.pfahl


def Gp(gx, gy, z=0.0): return Vector((gx * T, -gy * T, z))


def setze(fn, gx=0.0, gy=0.0, rot=0.0):
    """fn baut am Ursprung; alles Neue wird an die Spielstelle (gx, gy) gesetzt und um rot Grad gedreht.
    Bei rot = 90 zeigt die Vorderseite (lokal −y) nach Spiel +x."""
    vor = set(o.name for o in bpy.data.objects)
    r = fn()
    neu = [o for o in bpy.data.objects if o.name not in vor]
    # Erst die Matrizen auffrischen: Maßstab und Drehung, die nach dem Anlegen gesetzt wurden (Kuppeln, Garben), stehen
    # sonst noch nicht in matrix_world und gingen beim Versetzen verloren
    bpy.context.view_layer.update()
    M = Matrix.Translation(Gp(gx, gy)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
    for o in neu:
        if o.parent is None: o.matrix_world = M @ o.matrix_world
    return neu, r, M


def lok(fn, x, y, rot=0.0):
    """Wie setze, aber mit Blender-Metern im lokalen Raum des gerade gebauten Teils."""
    return setze(fn, x / T, -y / T, rot)


def platte(cx, cy, sx, sy, z, m, rot=0.0):
    """Waagerechte Fläche mit UV 0…1 (Flecken am Boden)."""
    M = Mesh('fleck'); ca, sa = math.cos(rot), math.sin(rot)
    pts = []
    for ux, uy in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
        x, y = ux * sx, uy * sy
        pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca, z))
    M.quad(pts, [(0, 0), (1, 0), (1, 1), (0, 1)], m)
    return M.done()


def drehbox(M, cx, cy, z0, sx, sy, sz, ang, m): B.kasten_rot(M, cx, cy, z0, sx, sy, sz, ang, m)


# ---------------------------------------------------------------- Kleinzeug (am Ursprung, mit setze an den Platz)
def fass(x=0.0, y=0.0):
    zyl(x, y, 0, 0.27, 0.74, 'holz', r1=0.25, n=14)
    for zr in (0.14, 0.58): zyl(x, y, zr, 0.285, 0.05, 'eisen', n=14)


def faesser(n=2):
    for i in range(n): fass(i * 0.6 - (n - 1) * 0.3, (i % 2) * 0.25)


def kiste(s=0.55, h=0.45, m='holz'):
    M = Mesh('kiste'); box(M, 0, 0, 0, s, s * 0.8, h, m)
    for dx in (-s * 0.35, s * 0.35): box(M, dx, 0, 0, 0.06, s * 0.8 + 0.02, h + 0.01, 'balken')
    M.done()


def kisten():
    lok(lambda: kiste(0.6, 0.5), 0, 0, 5); lok(lambda: kiste(0.5, 0.4), 0.65, 0.1, -10)
    lok(lambda: kiste(0.45, 0.38), 0.2, -0.55, 20)


def sack(x=0.0, y=0.0):
    kuppel(x, y, 0.2, 0.2, 0.3, 'leinen'); kuppel(x, y, 0.48, 0.07, 0.08, 'leinen')


def korb(x=0.0, y=0.0, inhalt='apfel'):
    zyl(x, y, 0, 0.2, 0.3, 'korb', r1=0.24)
    if inhalt: kuppel(x, y, 0.28, 0.2, 0.08, inhalt)


def bank(L=1.4):
    M = Mesh('bank'); box(M, 0, 0, 0.42, L, 0.3, 0.06, 'holz')
    for dx in (-L / 2 + 0.15, L / 2 - 0.15): box(M, dx, 0, 0, 0.08, 0.26, 0.42, 'holz')
    M.done()


def tisch(L=1.6, D=0.7, h=0.8):
    M = Mesh('tisch'); box(M, 0, 0, h - 0.06, L, D, 0.06, 'holz')
    for dx in (-L / 2 + 0.2, L / 2 - 0.2):
        balken(M, (dx - 0.2, 0, 0), (dx, 0, h - 0.06), 0.06, 'holz'); balken(M, (dx + 0.2, 0, 0), (dx, 0, h - 0.06), 0.06, 'holz')
    M.done()


def trog(L=1.6, D=0.5, h=0.45):
    M = Mesh('trog')
    for a, b in (((-L / 2, -D / 2), (L / 2, -D / 2)), ((L / 2, -D / 2), (L / 2, D / 2)), ((L / 2, D / 2), (-L / 2, D / 2)), ((-L / 2, D / 2), (-L / 2, -D / 2))):
        wall(M, a, b, 0, h, 'holz')
    M.quad([(-L / 2 + 0.03, -D / 2 + 0.03, h - 0.08), (L / 2 - 0.03, -D / 2 + 0.03, h - 0.08), (L / 2 - 0.03, D / 2 - 0.03, h - 0.08), (-L / 2 + 0.03, D / 2 - 0.03, h - 0.08)],
           [(0, 0), (1, 0), (1, 1), (0, 1)], 'wasser')
    M.done(solid=0.05)


def scheitstapel(L=1.8, lagen=4, tief=0.6):
    # Scheite quer gestapelt zwischen zwei Pfosten, oben ein Brett gegen den Regen
    M = Mesh('stapel')
    n = int(L / 0.2)
    for lage in range(lagen):
        for i in range(n - (lage % 2)):
            y = -L / 2 + 0.1 + i * 0.2 + (lage % 2) * 0.1
            liegend(M, (-tief / 2, y, 0.1 + lage * 0.17), (tief / 2, y, 0.1 + lage * 0.17), 0.085, 'scheit')
    for y in (-L / 2 - 0.05, L / 2 + 0.05): box(M, 0, y, 0, 0.1, 0.1, lagen * 0.17 + 0.25, 'balken')
    box(M, 0, 0, lagen * 0.17 + 0.2, tief + 0.2, L + 0.3, 0.05, 'holz')
    M.done()


def stammpolter(L=3.2, n=6, r=0.2):
    # Gefällte Stämme, zur Pyramide aufgeschichtet, vorn ein Keil
    M = Mesh('polter'); k = 0; lage = 0; z = r
    while k < n:
        cnt = max(1, 3 - lage)
        for i in range(cnt):
            if k >= n: break
            y = (i - (cnt - 1) / 2) * 2 * r
            liegend(M, (-L / 2, y, z), (L / 2, y, z), r * (0.9 + 0.1 * math.sin(k * 3.1)), 'pfahl')
            k += 1
        lage += 1; z += r * 1.7
    box(M, L / 2 - 0.2, -2.2 * r, 0, 0.2, 0.2, 0.25, 'balken'); box(M, L / 2 - 0.2, 2.2 * r, 0, 0.2, 0.2, 0.25, 'balken')
    M.done()


def hackklotz(beil=True):
    zyl(0, 0, 0, 0.26, 0.46, 'holz', n=14)
    M = Mesh('beil')
    if beil:
        balken(M, (0.02, 0.0, 0.46), (0.25, 0.1, 0.9), 0.035, 'holz'); box(M, 0.03, 0.0, 0.44, 0.04, 0.16, 0.08, 'eisen')
    for i in range(4): liegend(M, (0.35 + i * 0.12, -0.3 + (i % 2) * 0.1, 0.06), (0.45 + i * 0.12, -0.05, 0.06), 0.06, 'scheit')
    M.done()


def saegebock(L=2.4):
    # Zwei Böcke, darauf ein Stamm (an ihm wird gesägt)
    M = Mesh('bock')
    for x in (-L / 2 + 0.3, L / 2 - 0.3):
        balken(M, (x - 0.35, -0.2, 0), (x, 0, 0.95), 0.08, 'balken'); balken(M, (x + 0.35, -0.2, 0), (x, 0, 0.95), 0.08, 'balken')
        balken(M, (x, 0.3, 0), (x, 0, 0.95), 0.08, 'balken')
    liegend(M, (-L / 2, 0, 1.08), (L / 2, 0, 1.08), 0.16, 'pfahl')
    M.done()


def saegegrube(L=3.6):
    # Sägegrube: zwei Querhölzer über einer Grube, darauf der Stamm, daneben die Bretter (Zweimannsäge, um 1190 üblich)
    M = Mesh('grube')
    box(M, 0, 0, -0.02, L * 0.85, 0.9, 0.04, 'dunkel')
    for x in (-L / 2 + 0.4, L / 2 - 0.4): liegend(M, (x, -0.8, 0.12), (x, 0.8, 0.12), 0.12, 'pfahl')
    liegend(M, (-L / 2, 0, 0.42), (L / 2, 0, 0.42), 0.2, 'pfahl')
    box(M, L * 0.2, 0.0, 0.62, 0.04, 0.5, 1.2, 'eisen')
    M.done()


def bretter(L=2.6, n=5):
    M = Mesh('bretter')
    for lage in range(n):
        for i in range(3):
            box(M, 0, (i - 1) * 0.3, 0.05 + lage * 0.06, L, 0.26, 0.05, 'holz')
        box(M, -L / 2 + 0.3, 0, 0.05 + lage * 0.06 + 0.05, 0.06, 0.95, 0.01, 'balken')
    M.done()


def leiter(a, b, w=0.45):
    M = Mesh('leiter')
    d = Vector(b) - Vector(a); Lg = d.length
    s = d.cross(Vector((0, 0, 1)))
    if s.length < 1e-3: s = Vector((1, 0, 0))
    s.normalize(); s *= w / 2
    pa, pb = Vector(a), Vector(b)
    balken(M, tuple(pa - s), tuple(pb - s), 0.06, 'holz'); balken(M, tuple(pa + s), tuple(pb + s), 0.06, 'holz')
    n = int(Lg / 0.32)
    for i in range(1, n):
        q = pa + d * (i / n)
        balken(M, tuple(q - s), tuple(q + s), 0.04, 'holz')
    M.done()


def karren():
    # Zweirädriger Handkarren mit Säcken
    M = Mesh('karren')
    box(M, 0, 0, 0.45, 1.3, 0.8, 0.06, 'holz')
    for sy in (-1, 1): box(M, 0, sy * 0.4, 0.5, 1.3, 0.05, 0.25, 'holz')
    for sy in (-1, 1): balken(M, (0.6, sy * 0.3, 0.48), (1.5, sy * 0.25, 0.35), 0.06, 'holz')
    M.done()
    for sy in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.45, depth=0.07, location=(-0.1, sy * 0.47, 0.45), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(mat('balken'))
    sack(-0.25, 0.1); sack(0.2, -0.1)


def brunnen(dach=True):
    # Ziehbrunnen: Brunnenring aus Bruchstein, Wasser tief unten, zwei Pfosten mit Welle und Eimer, kleines Schindeldach
    M = Mesh('brunnen')
    B.zylinder(M, 0, 0, 0.72, 0, 0.8, 'bruchstein', n=20)
    B.zylinder(M, 0, 0, 0.55, 0.3, 0.8, 'bruchstein', n=20)
    B.zylinder(M, 0, 0, 0.74, 0.78, 0.86, 'kalkstein', n=20, r1=0.7)
    M.quad([(-0.5, -0.5, 0.35), (0.5, -0.5, 0.35), (0.5, 0.5, 0.35), (-0.5, 0.5, 0.35)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    if dach:
        for sx in (-1, 1): box(M, sx * 0.68, 0, 0.6, 0.1, 0.1, 1.5, 'balken')
        liegend(M, (-0.7, 0, 1.75), (0.7, 0, 1.75), 0.06, 'holz')
        for sy in (-1, 1):
            M.quad([(-0.95, sy * 0.62, 1.95), (0.95, sy * 0.62, 1.95), (0.95, 0, 2.4), (-0.95, 0, 2.4)], [(0, 0), (1.9, 0), (1.9, 0.7), (0, 0.7)], 'schindel')
    M.done()
    if dach: zyl(0.15, 0, 1.2, 0.12, 0.22, 'holz', r1=0.14)


def steinkreuz():
    M = Mesh('kreuz')
    box(M, 0, 0, 0, 1.4, 1.4, 0.25, 'quader'); box(M, 0, 0, 0.25, 0.95, 0.95, 0.25, 'quader')
    box(M, 0, 0, 0.5, 0.22, 0.22, 2.0, 'kalkstein'); box(M, 0, 0, 2.05, 0.75, 0.18, 0.2, 'kalkstein')
    M.done()


def grab(holz=True):
    kuppel(0, 0, 0.0, 0.45, 0.14, 'erde')
    M = Mesh('grabkreuz')
    m = 'holz' if holz else 'kalkstein'
    box(M, 0, 0.32, 0, 0.07, 0.07, 0.85, m); box(M, 0, 0.32, 0.55, 0.4, 0.06, 0.07, m)
    M.done()


def amboss():
    # Amboss auf dem Klotz: Körper, Horn nach vorn, Schmiedehammer und Zange daneben
    zyl(0, 0, 0, 0.27, 0.52, 'holz', n=14)
    M = Mesh('amboss')
    box(M, 0, 0, 0.52, 0.34, 0.2, 0.12, 'eisen'); box(M, 0, 0, 0.64, 0.46, 0.17, 0.1, 'eisen')
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.07, radius2=0.01, depth=0.24, location=(0.34, 0, 0.69), rotation=(0, math.pi / 2, 0))
    bpy.context.active_object.data.materials.append(mat('eisen'))
    box(M, -0.05, 0.05, 0.75, 0.25, 0.05, 0.04, 'balken'); box(M, -0.17, 0.05, 0.74, 0.07, 0.07, 0.07, 'eisen')
    M.done()


def esse(L=1.4, D=1.0, kamin=3.2, glut=True):
    # Esse aus Bruchstein, oben die Glut, darüber der Rauchfang aus Lehm, hinten der Blasebalg
    M = Mesh('esse')
    box(M, 0, 0, 0, L, D, 0.8, 'bruchstein')
    box(M, 0, D / 2 - 0.15, 0.8, L, 0.3, 0.9, 'bruchstein')
    box(M, 0, 0.1, 1.7, L + 0.1, D * 0.8, 0.5, 'lehm')
    box(M, 0, 0.25, 2.2, 0.55, 0.5, kamin - 2.2, 'bruchstein')
    M.done()
    if glut: platte(0, -0.05, L * 0.6, D * 0.5, 0.81, 'glut')
    else: platte(0, -0.05, L * 0.6, D * 0.5, 0.81, 'asche')
    K_ = Mesh('balg')
    drehbox(K_, -L / 2 - 0.45, 0.1, 0.55, 0.9, 0.5, 0.18, 0.0, 'leder')
    balken(K_, (-L / 2 - 0.9, 0.1, 0.7), (-L / 2 - 1.2, 0.1, 1.3), 0.05, 'holz')
    K_.done()


def schleifstein():
    M = Mesh('schleif')
    for sy in (-1, 1): box(M, 0, sy * 0.18, 0, 0.12, 0.08, 0.55, 'holz')
    box(M, 0.35, 0, 0.0, 0.7, 0.5, 0.25, 'holz')
    M.done()
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.38, depth=0.12, location=(0, 0, 0.6), rotation=(math.pi / 2, 0, 0))
    bpy.context.active_object.data.materials.append(mat('granit'))


def uebungspfahl():
    # Pfahl für Schwerthiebe (Pell): Stamm mit Kerben, in der Mitte mit Stroh umwickelt
    M = Mesh('pell')
    pfahl(M, 0, 0, 0.11, 1.8, spitze=0, n=8, m='holz')
    M.done()
    zyl(0, 0, 0.85, 0.15, 0.55, 'stroh', n=12)
    for z in (0.85, 1.38): zyl(0, 0, z, 0.155, 0.04, 'leinen2', n=12)


def zielscheibe():
    # Schießstand: Erdwall, davor die Strohscheibe mit Leinenring und schwarzer Mitte (Blick nach lokal −y)
    o = kuppel(0, 0.25, 0.0, 0.9, 0.95, 'erde'); o.scale = (0.9, 0.45, 0.95)
    for r, d, y, m in ((0.4, 0.14, -0.08, 'stroh'), (0.27, 0.02, -0.16, 'leinen'), (0.1, 0.02, -0.175, 'dunkel')):
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=r, depth=d, location=(0, y, 0.75), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(mat(m))
    M = Mesh('pfeile')
    for i, (dx, dz) in enumerate(((0.12, 0.08), (-0.15, -0.05), (0.02, 0.2))):
        balken(M, (dx, -0.18, 0.75 + dz), (dx + 0.05, -0.75, 0.82 + dz), 0.015, 'holz')
    M.done()


def waffenstaender():
    # Gestell mit Speeren und zwei Schilden (Wappenfarbe)
    M = Mesh('staender')
    for x in (-0.7, 0.7): box(M, x, 0, 0, 0.1, 0.4, 1.3, 'balken')
    box(M, 0, 0, 1.15, 1.5, 0.08, 0.08, 'balken'); box(M, 0, 0, 0.35, 1.5, 0.3, 0.06, 'holz')
    for i in range(5):
        x = -0.5 + i * 0.25
        balken(M, (x, 0.05, 0.38), (x + 0.03, -0.05, 2.3), 0.035, 'holz')
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.04, radius2=0.0, depth=0.22, location=(x + 0.03, -0.05, 2.4))
        bpy.context.active_object.data.materials.append(mat('eisen'))
    M.done()
    for x in (-0.95, 0.95):
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.38, depth=0.05, location=(x, -0.25, 0.55), rotation=(math.pi / 2 - 0.25, 0, 0))
        bpy.context.active_object.data.materials.append(mat('fahne'))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.08, location=(x, -0.29, 0.56))
        bpy.context.active_object.data.materials.append(mat('eisen'))


def quintana():
    # Quintana für den Lanzenstoß: drehbarer Arm auf dem Pfahl, Schild an einem Ende, Sandsack am anderen
    M = Mesh('quintana')
    pfahl(M, 0, 0, 0.12, 2.1, spitze=0, n=8, m='holz')
    balken(M, (-1.1, 0, 2.0), (1.1, 0, 2.0), 0.09, 'balken')
    balken(M, (1.05, 0, 2.0), (1.05, 0, 1.4), 0.02, 'leinen2')
    M.done()
    o = kuppel(1.05, 0, 1.25, 0.18, 0.22, 'leinen2')
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.36, depth=0.05, location=(-1.05, -0.08, 1.7), rotation=(math.pi / 2, 0, 0))
    bpy.context.active_object.data.materials.append(mat('fahne'))


def zelt_first(L=2.8, W=2.2, h=1.9, m='leinen'):
    # Firstzelt (wie auf dem Teppich von Bayeux): zwei Bahnen, Giebel vorn mit Eingang, Firststange
    M = Mesh('zelt')
    for sy in (-1, 1):
        a = (-L / 2, sy * W / 2, 0.05); b = (L / 2, sy * W / 2, 0.05)
        M.quad([a, b, (L / 2, 0, h), (-L / 2, 0, h)] if sy < 0 else [b, a, (-L / 2, 0, h), (L / 2, 0, h)], [(0, 0), (L, 0), (L, 1.5), (0, 1.5)], m)
    for sx in (-1, 1):
        f = M.bm.faces.new([M.bm.verts.new((sx * L / 2, -W / 2, 0.05)), M.bm.verts.new((sx * L / 2, W / 2, 0.05)), M.bm.verts.new((sx * L / 2, 0, h))])
        if m not in M.mats: M.mats.append(m)
        f.material_index = M.mats.index(m)
        for l, t in zip(f.loops, [(0, 0), (W, 0), (W / 2, h)]): l[M.uv].uv = t
    # Eingang (rechte Giebelseite, lokal +x): dunkle Öffnung, Bahnen zurückgeschlagen
    f = M.bm.faces.new([M.bm.verts.new((L / 2 + 0.02, -0.45, 0.05)), M.bm.verts.new((L / 2 + 0.02, 0.45, 0.05)), M.bm.verts.new((L / 2 + 0.02, 0, h * 0.8))])
    if 'dunkel' not in M.mats: M.mats.append('dunkel')
    f.material_index = M.mats.index('dunkel')
    for sx in (-1, 1): box(M, sx * (L / 2 + 0.05), 0, 0, 0.07, 0.07, h + 0.25, 'balken')
    balken(M, (-L / 2 - 0.05, 0, h + 0.02), (L / 2 + 0.05, 0, h + 0.02), 0.06, 'balken')
    M.done()


def zelt_rund(r=1.4, h=2.7, m='leinen'):
    # Rundzelt (Pavillon) mit niedriger Wand, Kegeldach, Wimpel oben
    M = Mesh('rundzelt'); n = 16
    pts = [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n): wall(M, pts[k], pts[(k + 1) % n], 0, 1.0, m)
    B.kegeldach(M, 0, 0, r + 0.12, 1.0, h - 1.0, m, n=n)
    # Eingang vorn
    B.flaeche(M, (0, -r), (1, 0), (0, -1), -0.4, 0.4, 0.0, 0.95, 'dunkel', 0.03)
    M.done()
    B.fahne(0, 0, h - 0.05, 0.7, 0.6)


def feuerstelle(an=True):
    M = Mesh('feuer')
    for k in range(9):
        a = 2 * math.pi * k / 9
        drehbox(M, 0.48 * math.cos(a), 0.48 * math.sin(a), 0, 0.22, 0.18, 0.14, a, 'granit')
    for k in range(3):
        a = k * 2.1
        liegend(M, (0.3 * math.cos(a), 0.3 * math.sin(a), 0.06), (-0.1 * math.cos(a), -0.1 * math.sin(a), 0.2), 0.06, 'russ')
    M.done()
    platte(0, 0, 0.85, 0.85, 0.015, 'asche')


def latten(x0, y0, x1, y1, tor=None, h=1.15):
    """Koppelzaun aus Pfosten und zwei Riegeln um das Rechteck (Blender-Meter); tor: Seite ('v', 'r') mit Lücke."""
    M = Mesh('koppel')
    ecken = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for k in range(4):
        a, b = ecken[k], ecken[(k + 1) % 4]
        Lg = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(Lg / 1.5))
        luecke = (tor == 'v' and k == 0) or (tor == 'r' and k == 1)
        for i in range(n + 1):
            p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
            pfahl(M, p[0], p[1], 0.07, h, spitze=0.05, n=6, m='pfahl')
        for z in (0.55, h - 0.12):
            if luecke:
                m1 = (a[0] + (b[0] - a[0]) * 0.4, a[1] + (b[1] - a[1]) * 0.4); m2 = (a[0] + (b[0] - a[0]) * 0.62, a[1] + (b[1] - a[1]) * 0.62)
                liegend(M, (a[0], a[1], z), (m1[0], m1[1], z), 0.045, 'pfahl'); liegend(M, (m2[0], m2[1], z), (b[0], b[1], z), 0.045, 'pfahl')
            else:
                liegend(M, (a[0], a[1], z), (b[0], b[1], z), 0.045, 'pfahl')
    M.done()


def huerden(x0, y0, x1, y1, h=0.95, tor=None):
    """Pferch aus Flechthürden (Weidengeflecht zwischen Pfählen), wie man sie um 1190 für Schafe stellte."""
    M = Mesh('huerde')
    ecken = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for k in range(4):
        a, b = ecken[k], ecken[(k + 1) % 4]
        Lg = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(Lg / 1.6))
        for i in range(n):
            p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); q = (a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n)
            if (tor == 'v' and k == 0 or tor == 'r' and k == 1) and i == n // 2: continue
            wall(M, p, q, 0.05, h, 'flechtwerk')
            pfahl(M, p[0], p[1], 0.05, h + 0.12, spitze=0.06, n=6, m='pfahl')
        pfahl(M, b[0], b[1], 0.05, h + 0.12, spitze=0.06, n=6, m='pfahl')
    M.done()


def heuhaufen(r=1.0, h=1.6):
    kuppel(0, 0, 0.0, r, h, 'heu')
    M = Mesh('stange'); box(M, 0, 0, h * 0.8, 0.05, 0.05, 0.6, 'holz'); M.done()


def garben(n=4):
    # Hocken: Garben gegeneinander gestellt
    for i in range(n):
        a = 2 * math.pi * i / n
        o = zyl(0.16 * math.cos(a), 0.16 * math.sin(a), 0, 0.17, 0.95, 'stroh', r1=0.07, n=8)
        o.rotation_euler = (-0.18 * math.sin(a), 0.18 * math.cos(a), 0)
    kuppel(0, 0, 0.95, 0.12, 0.12, 'stroh')


def stand(waren=('apfel', 'kohl', 'brot'), dach=True):
    # Marktstand: Bock-Tisch, vier Pfosten, Sonnendach in der Wappenfarbe (Magenta), Waren in Körben und Kisten
    M = Mesh('stand')
    for x in (-0.9, 0.9):
        for y in (-0.45, 0.4): box(M, x, y, 0, 0.08, 0.08, 2.15 if y > 0 else 1.85, 'balken')
    box(M, 0, -0.05, 0.8, 2.0, 0.85, 0.06, 'holz')
    for x in (-0.7, 0.7):
        balken(M, (x - 0.25, -0.05, 0), (x, -0.05, 0.8), 0.06, 'holz'); balken(M, (x + 0.25, -0.05, 0), (x, -0.05, 0.8), 0.06, 'holz')
    if dach:
        M.quad([(-1.05, -0.75, 1.82), (1.05, -0.75, 1.82), (1.05, 0.5, 2.2), (-1.05, 0.5, 2.2)], [(0, 0), (2.1, 0), (2.1, 1.3), (0, 1.3)], 'fahne')
        M.quad([(-1.05, -0.76, 1.55), (1.05, -0.76, 1.55), (1.05, -0.76, 1.82), (-1.05, -0.76, 1.82)], [(0, 0), (2.1, 0), (2.1, 0.27), (0, 0.27)], 'fahne')
    M.done(solid=0.0)
    for i, w in enumerate(waren):
        x = -0.6 + i * 0.6
        o = zyl(x, -0.1, 0.86, 0.22, 0.14, 'korb', r1=0.25)
        kuppel(x, -0.1, 0.98, 0.21, 0.08, w)
    setze(lambda: kiste(0.5, 0.4), 0.7 / T, -0.75 / T, 8)
    sack(-1.2, -0.2)


def glocke(z):
    zyl(0, 0, z - 0.32, 0.17, 0.32, 'bronze', r1=0.08, n=14)


def kreuzlein(z, h=0.7, m='holz'):
    M = Mesh('kreuz'); box(M, 0, 0, z, 0.07, 0.07, h, m); box(M, 0, 0, z + h * 0.62, 0.07, 0.38, 0.07, m); M.done()


def banner_wand(x, y, z, w=0.7, h=1.6):
    """Hängende Fahne (Wappenfarbe) vor der Wand bei lokal y (Vorderseite), Stange oben, unten spitz."""
    M = Mesh('banner')
    M.quad([(x - w / 2, y, z - h + 0.3), (x + w / 2, y, z - h + 0.3), (x + w / 2, y, z), (x - w / 2, y, z)], [(0, 0), (w, 0), (w, h), (0, h)], 'fahne')
    f = M.bm.faces.new([M.bm.verts.new((x - w / 2, y, z - h + 0.3)), M.bm.verts.new((x, y, z - h)), M.bm.verts.new((x + w / 2, y, z - h + 0.3))])
    f.material_index = M.mats.index('fahne')
    for l, t in zip(f.loops, [(0, 0.3), (w / 2, 0), (w, 0.3)]): l[M.uv].uv = t
    balken(M, (x - w / 2 - 0.08, y - 0.03, z + 0.03), (x + w / 2 + 0.08, y - 0.03, z + 0.03), 0.05, 'balken')
    M.done()


def rundfenster(M, x, y, z, w=0.42, h=0.9, rahmen='quader'):
    """Romanisches Rundbogenfenster auf der Vorderwand (lokal y, Normale −y)."""
    B.bogen(M, (0, y), (1, 0), (0, -1), x, w, z, h, 'dunkel', 0.04, rand=rahmen)


def apsis(M, x, r, h, wandm, dachm):
    """Halbrunde Apsis an der Giebelseite bei lokal x (nach −x), Kegeldach halb."""
    n = 10
    for k in range(n):
        a0 = math.pi / 2 + math.pi * k / n; a1 = math.pi / 2 + math.pi * (k + 1) / n
        p = (x + r * math.cos(a0), r * math.sin(a0)); q = (x + r * math.cos(a1), r * math.sin(a1))
        wall(M, p, q, 0, h, wandm)
        f = M.bm.faces.new([M.bm.verts.new((p[0] + 0.1 * math.cos(a0), p[1] * 1.08, h)), M.bm.verts.new((q[0] + 0.1 * math.cos(a1), q[1] * 1.08, h)), M.bm.verts.new((x, 0, h + r * 0.9))])
        if dachm not in M.mats: M.mats.append(dachm)
        f.material_index = M.mats.index(dachm)
        for l, t in zip(f.loops, [(0, 0), (0.4, 0), (0.2, 1)]): l[M.uv].uv = t


# ---------------------------------------------------------------- Platz: Aufbau, Schäden, Wissen fürs Spiel
HAUS_DEF = dict(kram=False, garten=False)
DACHTEILE = ('dach', 'dachteile', 'rauch', 'steine', 'bruestung', 'glockenstuhl', 'dachreiter', 'turmdach')


class Platz:
    def __init__(self, name, size, L, st, winter, saison):
        self.name, self.size, self.L, self.st, self.winter, self.saison = name, size, L, st, winter, saison
        self.hof = size < 3
        self.rng = random.Random(sum(map(ord, name)) * 7 + L)
        self.srng = random.Random(sum(map(ord, name)) * 13 + st * 101 + L)
        self.rects, self.pens, self.spots, self.feuer, self.vorn, self.gruppen = [], [], {}, [], [], []
        self.richtung = name.rsplit('_', 1)[1] if name.startswith('hafen') else None

    # Feste Teile ---------------------------------------------------------
    def rect(self, gx, gy, wx, wy): self.rects.append([round(gx, 3), round(gy, 3), round(wx, 3), round(wy, 3)])
    def pen(self, gx, gy, wx, wy): self.pens.append([round(gx, 3), round(gy, 3), round(wx, 3), round(wy, 3)])
    def spot(self, k, gx, gy, z=0.0, **o): self.spots.setdefault(k, []).append(dict(x=round(gx, 3), y=round(gy, 3), zm=z, **o))

    def haus(self, spec, gx, gy, rot=0, extra=None, solid=True):
        """Haus aus dem Haus-Baukasten (tools/haus_baukasten.py), dazu extra(spec, first) im selben lokalen Raum."""
        sp = dict(HAUS_DEF); sp.update(spec)
        if self.winter: sp['winter'] = True
        def bau():
            r = H.house(sp)
            if extra: extra(sp, r)
            return r
        neu, ridge, M = setze(bau, gx, gy, rot)
        Lh, Dh = sp['L'], sp['D']
        if solid:
            if round(rot) % 180 == 90: self.rect(gx, gy, Dh / T, Lh / T)
            else: self.rect(gx, gy, Lh / T, Dh / T)
        self.gruppen.append(dict(objs=neu, spec=sp, M=M, hoehe=ridge, stein=sp['wall'] in H.STEINWAND, haus=True))
        for u in (-0.3, 0.0, 0.3): self.feuer.append(M @ Vector((u * Lh, 0, ridge - 0.2)))
        return neu, ridge, M

    def bau(self, fn, gx, gy, rot=0, hoehe=3.0, stein=False, rect=None, feuer=True):
        """Anderes Bauwerk (Schuppen, Zelt, Turm, Stand); rect: [wx, wy] in Feldern."""
        neu, r, M = setze(fn, gx, gy, rot)
        if rect: self.rect(gx, gy, *rect)
        self.gruppen.append(dict(objs=neu, spec=None, M=M, hoehe=hoehe, stein=stein, haus=False))
        if feuer: self.feuer.append(M @ Vector((0, 0, hoehe * 0.7)))
        return neu, r, M

    def ding(self, fn, gx=0.0, gy=0.0, rot=0, rect=None):
        neu, r, M = setze(fn, gx, gy, rot)
        if rect: self.rect(gx, gy, *rect)
        return neu

    def fleck(self, gx, gy, wx, wy, m='fleck', rot=0.0):
        p = Gp(gx, gy)
        return platte(p.x, p.y, wx * T, wy * T, 0.012, m, math.radians(rot))

    # Schäden -------------------------------------------------------------
    def schaden(self):
        if self.st == 1: self._ausbessern()
        elif self.st == 2: self._abgebrannt()

    def _ausbessern(self):
        """schaden_1: Brandlöcher im Dach mit verkohlten Sparren, Ruß an der Wand, Leiter, neues Holz liegt bereit."""
        rng = self.srng; erste = True
        for g in self.gruppen:
            M = g['M']
            if g['haus']:
                sp = g['spec']; Lh, Dh, Hh = sp['L'], sp['D'], sp['H']
                p = math.radians(sp.get('pitch', 45)); t = math.tan(p); over = sp.get('over', 0.4)
                ridge = Hh + Dh / 2 * t; ze = Hh - over * t; ey0 = -Dh / 2 - over
                form = sp.get('form', 'sattel')
                if form not in ('flach', 'pult'):
                    def pt(u, v, off): return M @ Vector((u, ey0 * (1 - v) - math.sin(p) * off, ze + (ridge - ze) * v + math.cos(p) * off))
                    rand = 0.6 + (Dh / 2 if form == 'walm' else 0)
                    for _ in range(1 if Lh < 6 else 2):
                        u0 = rng.uniform(-Lh / 2 + rand, Lh / 2 - rand - 1.2); u1 = u0 + rng.uniform(0.9, 1.3)
                        v0 = rng.uniform(0.3, 0.45); v1 = v0 + rng.uniform(0.25, 0.35)
                        S = Mesh('loch')
                        q = [pt(u0 - 0.5, v0 - 0.15, 0.025), pt(u1 + 0.5, v0 - 0.15, 0.025), pt(u1 + 0.5, v1 + 0.12, 0.025), pt(u0 - 0.5, v1 + 0.12, 0.025)]
                        S.quad([tuple(v) for v in q], [(0, 0), (1, 0), (1, 1), (0, 1)], 'russfleck')
                        q = [pt(u0, v0, 0.06), pt(u1, v0, 0.06), pt(u1, v1, 0.06), pt(u0, v1, 0.06)]
                        S.quad([tuple(v) for v in q], [(0, 0), (1, 0), (1, 1), (0, 1)], 'loch')
                        for k in range(3):
                            u = u0 + 0.15 + k * (u1 - u0 - 0.3) / 2
                            balken(S, tuple(pt(u, v0 - 0.06, 0.1)), tuple(pt(u, v1 + 0.06, 0.1)), 0.07, 'kohle')
                        S.done()
                # Ruß über einem Fenster oder der Tür (Vorderwand), mit weichem Rand
                u = rng.uniform(-Lh / 2 + 0.8, Lh / 2 - 0.8)
                W = Mesh('russ_wand')
                q = [M @ Vector((u - 0.8, -Dh / 2 - 0.1, Hh * 0.35)), M @ Vector((u + 0.8, -Dh / 2 - 0.1, Hh * 0.35)),
                     M @ Vector((u + 0.8, -Dh / 2 - 0.1, Hh + 0.2)), M @ Vector((u - 0.8, -Dh / 2 - 0.1, Hh + 0.2))]
                W.quad([tuple(v) for v in q], [(0, 0), (1, 0), (1, 1), (0, 1)], 'russfleck'); W.done()
                if erste:
                    # Leiter an der Traufe, daneben frische Bretter und Schindeln
                    ul = Lh / 2 - 0.7
                    leiter(tuple(M @ Vector((ul, -Dh / 2 - 1.3, 0))), tuple(M @ Vector((ul, -Dh / 2 - over - 0.05, ze + 0.25))))
                    pb = M @ Vector((ul - 1.6, -Dh / 2 - 1.4, 0))
                    setze(lambda: bretter(2.2, 3), pb.x / T, -pb.y / T, math.degrees(math.atan2(M[1][0], M[0][0])))
                    erste = False
            else:
                lo, hi = self._bbox(g['objs'])
                c = (lo + hi) / 2
                platte(c.x + 0.4, lo.y - 0.3, (hi.x - lo.x) * 0.8, 1.4, 0.013, 'russfleck', 0.2)
        if erste:
            setze(lambda: bretter(2.0, 3), 0.6 * (self.size - 2) + 0.3, 0.9 * (self.size - 2) + 0.4, 30)

    def _bbox(self, objs):
        lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
        for o in objs:
            if o.type != 'MESH': continue
            for c in o.bound_box:
                w = o.matrix_world @ Vector(c)
                lo = Vector((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z))); hi = Vector((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
        return lo, hi

    def _abgebrannt(self):
        """schaden_2: Dächer weg, Holz bis auf Stümpfe verbrannt (gezackt abgeschnitten), Stein bleibt rußgeschwärzt
        stehen, verkohlte Sparren und Balken, Asche am Boden, die Wappenfahnen verbrannt."""
        rng = self.srng
        self.feuer = []
        for g in self.gruppen:
            objs = [o for o in g['objs'] if lebt(o)]
            weg = [o for o in objs if o.name.split('.')[0] in DACHTEILE and not (g['stein'] and o.name.startswith('rauch'))]
            for o in weg: bpy.data.objects.remove(o, do_unlink=True)
            objs = [o for o in objs if lebt(o)]
            for o in [o for o in objs if any(s.material and s.material.name == 'fahne' for s in o.material_slots)]:
                bpy.data.objects.remove(o, do_unlink=True)
            objs = [o for o in objs if lebt(o)]
            lo, hi = self._bbox(objs)
            if lo.x > hi.x: continue
            hh = g['spec']['H'] if g['haus'] else g['hoehe']
            zc = hh * (rng.uniform(0.85, 1.0) if g['stein'] else rng.uniform(0.42, 0.62))
            c = (lo + hi) / 2
            ebenen = [(Vector((c.x - 0.6, c.y, zc)), Vector((0.16, 0.05, 1)).normalized()), (Vector((c.x + 0.8, c.y, zc + 0.3)), Vector((-0.2, 0.07, 1)).normalized())]
            if g['stein']: ebenen = [(Vector((c.x, c.y, zc + 0.6)), Vector((0.1, -0.04, 1)).normalized())]
            for o in objs: kappen(o, ebenen)
            # Asche und verkohlte Balken in und vor dem Bau
            platte(c.x, c.y, (hi.x - lo.x) * 0.9 + 0.8, (hi.y - lo.y) * 0.9 + 0.8, 0.014, 'asche', 0.1)
            S = Mesh('verkohlt')
            for k in range(4 if g['haus'] else 2):
                x = rng.uniform(lo.x + 0.4, hi.x - 0.4); y = rng.uniform(lo.y + 0.4, hi.y - 0.4)
                a = rng.uniform(0, math.pi)
                liegend(S, (x - 1.1 * math.cos(a), y - 1.1 * math.sin(a), 0.12), (x + 1.1 * math.cos(a), y + 1.1 * math.sin(a), 0.12 + rng.uniform(0, 0.9)), 0.11, 'russ')
            if g['haus']:
                for k in range(2):
                    x = rng.uniform(lo.x + 0.5, hi.x - 0.5)
                    balken(S, (x, c.y - 0.2, zc * 0.8), (x + rng.uniform(-0.8, 0.8), c.y + 0.4, zc + rng.uniform(0.4, 1.4)), 0.12, 'russ')
            if g['stein']: B.schutt(S, rng, c.x, c.y, min(hi.x - lo.x, hi.y - lo.y) * 0.35, 10)
            S.done()
            for u in (-0.3, 0.0, 0.3): self.feuer.append(Vector((c.x + u * (hi.x - lo.x), c.y, zc * 0.6)))
        verkohlen([s.material for o in bpy.context.scene.objects if o.type == 'MESH' for s in o.material_slots])


def lebt(o):
    try:
        o.name; return True
    except ReferenceError:
        return False


def kappen(o, ebenen):
    if o.type != 'MESH' or not o.data.polygons: return
    for mod in list(o.modifiers):
        if mod.type == 'BEVEL': o.modifiers.remove(mod)
    me = o.data; me.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    bm = bmesh.new(); bm.from_mesh(me)
    for co, no in ebenen:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(me); bm.free()


def verkohlen(mats):
    """Schwarz verrußt nach dem Brand (fleckig); Flecken am Boden bleiben, wie sie sind."""
    for m in set(m for m in mats if m):
        if not m.use_nodes or m.get('russ') or m.name in ('fahne', 'asche', 'russfleck', 'fleck', 'fleck_hell', 'staub', 'russ', 'glut'): continue
        m['russ'] = 1
        nt = m.node_tree
        b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
        tc = nt.nodes.new('ShaderNodeTexCoord')
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.9; n.inputs['Detail'].default_value = 5
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.35; mr.inputs['From Max'].default_value = 0.62
        mr.inputs['To Min'].default_value = 0.92; mr.inputs['To Max'].default_value = 0.45
        nt.links.new(n.outputs['Fac'], mr.inputs['Value'])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        nt.links.new(mr.outputs['Result'], mix.inputs['Factor'])
        if src: nt.links.new(src, mix.inputs[6])
        else: mix.inputs[6].default_value = b.inputs['Base Color'].default_value
        mix.inputs[7].default_value = (0.022, 0.018, 0.015, 1)
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])
        if 'Emission Strength' in b.inputs: b.inputs['Emission Strength'].default_value = 0.0


# ---------------------------------------------------------------- Bauwerke (am Ursprung, lokal: Länge x, vorn −y)
def satteldach(L, D, z, pitch=45, over=0.35, m='stroh', dicke=0.22, pult=False, name='dach'):
    t = math.tan(math.radians(pitch)); R = Mesh(name)
    ex0, ex1, ey0, ey1 = -L / 2 - over, L / 2 + over, -D / 2 - over, D / 2 + over
    ze = z - over * t
    if pult:
        zt = z + D * t
        sl = math.hypot(D + 2 * over, (D + 2 * over) * t)
        R.quad([(ex0, ey0, ze), (ex1, ey0, ze), (ex1, ey1, zt + over * t), (ex0, ey1, zt + over * t)], [(0, sl), (ex1 - ex0, sl), (ex1 - ex0, 0), (0, 0)], m)
        R.done(solid=dicke); return zt
    ridge = z + D / 2 * t; sl = math.hypot(D / 2 + over, (D / 2 + over) * t)
    R.quad([(ex0, ey0, ze), (ex1, ey0, ze), (ex1, 0, ridge), (ex0, 0, ridge)], [(0, sl), (ex1 - ex0, sl), (ex1 - ex0, 0), (0, 0)], m)
    R.quad([(ex1, ey1, ze), (ex0, ey1, ze), (ex0, 0, ridge), (ex1, 0, ridge)], [(0, sl), (ex1 - ex0, sl), (ex1 - ex0, 0), (0, 0)], m)
    R.done(solid=dicke)
    if m in H.STROHDACH:
        F = Mesh('dachteile'); box(F, 0, 0, ridge - 0.12, ex1 - ex0, 0.4, 0.24, m); F.done()
    return ridge


def schuppen(L, D, Hh, roof='stroh', pitch=45, wand='flechtwerk', seiten='hl', pfosten=0.16, over=0.4):
    """Offener Schuppen: Pfosten, Rähm, geschlossene Wände nur auf den Seiten in seiten (h hinten, l links, r rechts),
    Satteldach. Lokal: Länge x, offen nach vorn (−y)."""
    M = Mesh('wand'); P_ = Mesh('pfosten')
    t = math.tan(math.radians(pitch)); ridge = Hh + D / 2 * t
    nx = max(1, round(L / 2.2))
    for i in range(nx + 1):
        x = -L / 2 + L * i / nx
        for y in (-D / 2, D / 2): box(P_, x, y, 0, pfosten, pfosten, Hh, 'balken')
    for y in (-D / 2, D / 2): box(P_, 0, y, Hh - 0.12, L + 0.1, 0.14, 0.14, 'balken')
    for x in (-L / 2, L / 2): box(P_, x, 0, Hh - 0.12, 0.14, D + 0.1, 0.14, 'balken')
    if 'h' in seiten: wall(M, (L / 2, D / 2 - 0.02), (-L / 2, D / 2 - 0.02), 0, Hh - 0.1, wand)
    if 'l' in seiten: wall(M, (-L / 2 + 0.02, D / 2), (-L / 2 + 0.02, -D / 2), 0, Hh - 0.1, wand, (-L / 2 + 0.02, 0, ridge - 0.1))
    if 'r' in seiten: wall(M, (L / 2 - 0.02, -D / 2), (L / 2 - 0.02, D / 2), 0, Hh - 0.1, wand, (L / 2 - 0.02, 0, ridge - 0.1))
    if M.mats: M.done()
    else: M.bm.free()
    P_.done()
    return satteldach(L, D, Hh, pitch, over, roof)


def stalltueren(xs, D, w=1.0, h=1.7, n=0.07):
    """Stalltüren in der Vorderwand (lokal y = −D/2): untere Hälfte zu, obere offen (dunkel), Rahmen."""
    M = Mesh('stalltuer')
    for x in xs:
        M.quad([(x - w / 2, -D / 2 - n, 0), (x + w / 2, -D / 2 - n, 0), (x + w / 2, -D / 2 - n, h * 0.55), (x - w / 2, -D / 2 - n, h * 0.55)], [(0, 0), (w, 0), (w, h * 0.55), (0, h * 0.55)], 'tuer')
        M.quad([(x - w / 2, -D / 2 - n + 0.01, h * 0.55), (x + w / 2, -D / 2 - n + 0.01, h * 0.55), (x + w / 2, -D / 2 - n + 0.01, h), (x - w / 2, -D / 2 - n + 0.01, h)], [(0, 0), (w, 0), (w, 0.7), (0, 0.7)], 'dunkel')
        for dx in (-w / 2 - 0.06, w / 2 + 0.06): box(M, x + dx, -D / 2 - n, 0, 0.12, 0.1, h + 0.1, 'balken')
        box(M, x, -D / 2 - n, h, w + 0.24, 0.1, 0.12, 'balken')
    M.done()


def ladeluke(L, z, w=0.9, h=0.8, heu=True):
    """Ladeluke im rechten Giebel (lokal x = L/2), offen, mit Heu."""
    M = Mesh('luke')
    M.quad([(L / 2 + 0.07, -w / 2, z), (L / 2 + 0.07, w / 2, z), (L / 2 + 0.07, w / 2, z + h), (L / 2 + 0.07, -w / 2, z + h)], [(0, 0), (w, 0), (w, h), (0, h)], 'dunkel')
    for dy in (-w / 2 - 0.06, w / 2 + 0.06): box(M, L / 2 + 0.08, dy, z, 0.1, 0.1, h, 'balken')
    box(M, L / 2 + 0.08, 0, z + h, 0.1, w + 0.24, 0.1, 'balken'); box(M, L / 2 + 0.08, 0, z - 0.1, 0.12, w + 0.3, 0.1, 'balken')
    M.done()
    if heu: kuppel(L / 2 + 0.06, 0.05, z + 0.12, 0.26, 0.16, 'heu')


def feuerkorb(x, y, z, h=1.6, arm=None):
    """Feuerkorb auf einer Stange (das Feuer malt das Spiel darüber); arm: (dx, dy) Ausleger seitlich hinaus, damit das
    Feuer nicht unter dem Dach brennt."""
    M = Mesh('korbstange'); box(M, x, y, z, 0.06, 0.06, h, 'balken')
    if arm:
        balken(M, (x, y, z + h - 0.05), (x + arm[0], y + arm[1], z + h - 0.05), 0.06, 'balken')
        balken(M, (x, y, z + h * 0.45), (x + arm[0] * 0.95, y + arm[1] * 0.95, z + h - 0.08), 0.05, 'balken')
        x += arm[0]; y += arm[1]
    M.done()
    zyl(x, y, z + h - 0.05, 0.12, 0.25, 'eisen', r1=0.22, n=10)
    kuppel(x, y, z + h + 0.13, 0.15, 0.06, 'kohle')
    return (x, y, z + h + 0.25)


def wache_holz(L):
    """Wachturm aus Holz. Stufe 1: offenes Pfostengerüst mit Plattform, Geländer und Dach; Stufe 2: unten mit Brettern
    verschalt, mit Tür; oben jeweils offene Plattform mit Brüstung, damit der Schütze zu sehen ist.
    Gibt (vorn-Objekte, Schützenstelle, Feuerstelle, Plattformhöhe) zurück."""
    a = 1.15 if L == 1 else 1.3; zp = 4.6 if L == 1 else 5.2
    M = Mesh('turm'); W = Mesh('waende')
    for sx in (-1, 1):
        for sy in (-1, 1):
            pfahl(M, sx * a, sy * a, 0.15, zp + 1.0, spitze=0, n=8, m='pfahl')
    # Andreaskreuze auf allen Seiten, zwei Felder übereinander
    ecken = [(-a, -a), (a, -a), (a, a), (-a, a)]
    for k in range(4):
        p, q = ecken[k], ecken[(k + 1) % 4]
        nx_, ny_ = (q[1] - p[1]) / (2 * a), -(q[0] - p[0]) / (2 * a)
        o = 0.16
        for z0, z1 in ((0.3, zp / 2), (zp / 2, zp - 0.2)):
            balken(M, (p[0] + nx_ * o, p[1] + ny_ * o, z0), (q[0] + nx_ * o, q[1] + ny_ * o, z1), 0.1, 'balken')
            if L == 1: balken(M, (q[0] + nx_ * o, q[1] + ny_ * o, z0), (p[0] + nx_ * o, p[1] + ny_ * o, z1), 0.1, 'balken')
        balken(M, (p[0] + nx_ * o, p[1] + ny_ * o, zp / 2), (q[0] + nx_ * o, q[1] + ny_ * o, zp / 2), 0.12, 'balken')
        if L >= 2:
            # Bretterverschalung bis unter die Plattform, vorn eine Tür
            Lw = 2 * a
            def wq(u0, u1, z0, z1, mm='brett'):
                A = (p[0] + (q[0] - p[0]) * u0 / Lw + nx_ * 0.12, p[1] + (q[1] - p[1]) * u0 / Lw + ny_ * 0.12)
                Bb = (p[0] + (q[0] - p[0]) * u1 / Lw + nx_ * 0.12, p[1] + (q[1] - p[1]) * u1 / Lw + ny_ * 0.12)
                W.quad([(A[0], A[1], z0), (Bb[0], Bb[1], z0), (Bb[0], Bb[1], z1), (A[0], A[1], z1)], [(u0, z0), (u1, z0), (u1, z1), (u0, z1)], mm)
            if k == 0:
                wq(0, a - 0.5, 0, zp - 0.1); wq(a + 0.5, Lw, 0, zp - 0.1); wq(a - 0.5, a + 0.5, 1.9, zp - 0.1)
                A = (p[0] + nx_ * 0.16, p[1] + ny_ * 0.16)
                W.quad([(A[0] + a - 0.5, A[1], 0), (A[0] + a + 0.5, A[1], 0), (A[0] + a + 0.5, A[1], 1.9), (A[0] + a - 0.5, A[1], 1.9)], [(0, 0), (1, 0), (1, 1.9), (0, 1.9)], 'tuer')
            else:
                wq(0, Lw, 0, zp - 0.1)
            # Schießscharte
            A = (p[0] + (q[0] - p[0]) * 0.5 + nx_ * 0.14, p[1] + (q[1] - p[1]) * 0.5 + ny_ * 0.14)
            W.quad([(A[0] - 0.05 * (q[0] - p[0]) / Lw, A[1] - 0.05 * (q[1] - p[1]) / Lw, zp * 0.6), (A[0] + 0.05 * (q[0] - p[0]) / Lw, A[1] + 0.05 * (q[1] - p[1]) / Lw, zp * 0.6),
                    (A[0] + 0.05 * (q[0] - p[0]) / Lw, A[1] + 0.05 * (q[1] - p[1]) / Lw, zp * 0.6 + 0.7), (A[0] - 0.05 * (q[0] - p[0]) / Lw, A[1] - 0.05 * (q[1] - p[1]) / Lw, zp * 0.6 + 0.7)],
                   [(0, 0), (1, 0), (1, 1), (0, 1)], 'dunkel')
    # Plattform (kragt vor), Bohlen, Geländer: hinten und links in diesem Bild, vorn und rechts im Vordergrundbild
    ao = a + 0.35
    box(M, 0, 0, zp, 2 * ao, 2 * ao, 0.14, 'holz')
    for i in range(1, 4):
        u = -ao + 2 * ao * i / 4
        balken(M, (u, -a, zp - 0.7), (u, -ao + 0.05, zp - 0.02), 0.09, 'balken'); balken(M, (a, u, zp - 0.7), (ao - 0.05, u, zp - 0.02), 0.09, 'balken')
    V = Mesh('vorn')
    hb = 1.0
    for k, ((x0, y0), (x1, y1)) in enumerate((((-ao, -ao), (ao, -ao)), ((ao, -ao), (ao, ao)), ((ao, ao), (-ao, ao)), ((-ao, ao), (-ao, -ao)))):
        Z = V if k in (0, 1) else M
        wall(Z, (x0, y0), (x1, y1), zp + 0.14, zp + hb, 'brett')
        # Pfosten am Anfang und in der Mitte jeder Seite (das Ende ist der Anfang der nächsten: nichts doppelt)
        for i in range(2):
            t_ = i / 2
            box(Z, x0 + (x1 - x0) * t_, y0 + (y1 - y0) * t_, zp + 0.14, 0.12, 0.12, hb + 0.08, 'balken')
    # Dach auf vier Eckstielen
    zd = zp + 2.25
    for sx in (-1, 1):
        for sy in (-1, 1): box(M, sx * (ao - 0.08), sy * (ao - 0.08), zp + hb, 0.1, 0.1, zd - zp - hb, 'balken')
    M.done(); V.done()
    if W.mats: W.done()
    else: W.bm.free()
    Dd = Mesh('dach'); B.dach_pyramide(Dd, 0, 0, zd, ao, ao, 1.3, 'schindel', 0.3); Dd.done(solid=0.1)
    leiter((0.55, -a - 1.15, 0), (0.55, -ao - 0.02, zp + 0.3)) if L == 1 else None
    fk = feuerkorb(-ao + 0.1, 0.2, zp + 0.14, 0.9, arm=(-1.0, 0.0))
    return [o for o in bpy.data.objects if o.name.startswith('vorn')], (0.25, -0.3, zp + 0.14), fk, zp


def wache_stein():
    """Stufe 3: viereckiger Turm aus Kalkstein mit Zinnenkranz; hinten und links im Bild, vorn und rechts vorn."""
    a = 1.7; zp = 7.4
    M = Mesh('turm'); V = Mesh('vorn')
    box(M, 0, 0, 0, 2 * a, 2 * a, zp, 'kalkstein')
    box(M, 0, 0, -0.05, 2 * a + 0.3, 2 * a + 0.3, 0.5, 'bruchstein')
    # Gesims unter der Brüstung, Tür vorn, Schlitze
    box(M, 0, 0, zp - 0.24, 2 * a + 0.2, 2 * a + 0.2, 0.2, 'quader')   # Oberkante knapp unter der Turmdecke (sonst doppelt, schwarz)
    B.bogen(M, (-a, -a), (1, 0), (0, -1), a, 1.0, 0, 2.1, 'tuer', 0.03, rand='quader')
    for z in (2.9, 5.0):
        B.schlitz(M, (-a, -a), (1, 0), (0, -1), a, z, 0.8)
        B.schlitz(M, (a, -a), (0, 1), (1, 0), a, z, 0.8)
    d = 0.4
    # Brüstung: die Seiten links und rechts über die ganze Tiefe, vorn und hinten dazwischen (keine Überlappung, sonst
    # malt Cycles die doppelten Flächen schwarz); Zinnen mittig auf jeder Seite
    for k, (cx, cy, sx, sy) in enumerate(((0, -a + d / 2, 2 * a - 2 * d, d), (a - d / 2, 0, d, 2 * a), (0, a - d / 2, 2 * a - 2 * d, d), (-a + d / 2, 0, d, 2 * a))):
        Z = V if k in (0, 1) else M
        box(Z, cx, cy, zp, sx, sy, 0.95, 'kalkstein')
        n = 3
        for i in range(n):
            # Eckzinnen als L: die Seitenzinne reicht bis in die Ecke, die vordere/hintere endet an der Seitenbrüstung
            lo = -a + 2 * a * i / n + 0.225; hi = lo + 2 * a / n - 0.45
            if k in (0, 2):
                lo, hi = max(lo, -a + d), min(hi, a - d)
                box(Z, (lo + hi) / 2, cy, zp + 0.95, hi - lo, d, 0.7, 'kalkstein')
            else:
                if i == 0: lo = -a
                if i == n - 1: hi = a
                box(Z, cx, (lo + hi) / 2, zp + 0.95, d, hi - lo, 0.7, 'kalkstein')
    M.done(); V.done()
    fk = feuerkorb(-a + 0.55, a - 0.55, zp)
    return [o for o in bpy.data.objects if o.name.startswith('vorn')], (0.3, -0.35, zp), fk, zp


def steinbruchwand(L):
    """Abgetreppte Bruchwand im gewachsenen Kalkstein (hinten), die Schnittflächen zeigen nach vorn und rechts."""
    M = Mesh('fels')
    w = [3.4, 4.6, 5.8][L - 1]; d = [2.6, 3.2, 3.8][L - 1]; h = [2.6, 3.6, 4.6][L - 1]
    # Kern: Felsrücken (hinten höher), davor die Stufen
    box(M, 0, d * 0.25, 0, w, d * 0.5, h, 'fels_alt')
    stufen = L + 1
    for i in range(stufen):
        z1 = h * (1 - (i + 1) / (stufen + 1)); y = d * 0.25 - d * 0.5 * (i + 1) / stufen * 0.9
        box(M, -w * 0.05 * i, y, 0, w * (1 - 0.12 * i), d * 0.5 / stufen + 0.05, z1, 'fels')
    M.done()
    # Gewachsener Fels hinten und an den Seiten (rundlich), Moos
    # (die Buckel reichen vorn bis über die Kante des Felsrückens, sonst bleibt ein schwarzer Spalt; hinten ein runder
    # Rücken über der Bruchkante, damit der Fels nicht wie ein Kasten aussieht)
    buckel = ((-w / 2 - 0.2, d * 0.12, 1.3, h * 0.92), (w / 2 - 0.05, d * 0.12, 1.25, h * 0.9), (0, d * 0.55, w * 0.55, h * 1.2))
    for sx, sy, r, hh in buckel:
        o = kuppel(sx, sy, 0, r, hh, 'fels_alt'); o.scale = (r, r * 0.7, hh)
    def oben(x, y):
        z = h if abs(x) <= w / 2 and 0 <= y <= d * 0.5 else 0.0
        for sx, sy, r, hh in buckel:
            q = ((x - sx) / r) ** 2 + ((y - sy) / (0.7 * r)) ** 2
            if q < 1: z = max(z, hh * math.sqrt(1 - q))
        return z
    # Gras und Buschwerk auf dem gewachsenen Fels, Schutt und Splitt am Fuß der Wand
    rng = random.Random(L * 7)
    for i in range(11):
        x, y = rng.uniform(-w * 0.45, w * 0.45), d * rng.uniform(0.3, 0.75)
        kuppel(x, y, oben(x, y) - 0.06, rng.uniform(0.25, 0.5), rng.uniform(0.12, 0.25), 'grassode')
    S = Mesh('schutt')
    for i in range(10 + 4 * L):
        x = rng.uniform(-w * 0.45, w * 0.45); y = rng.uniform(-d * 0.35, -d * 0.1); g = rng.uniform(0.12, 0.3)
        drehbox(S, x, y, 0, g, g * 0.8, g * 0.6, rng.uniform(0, 3), 'kalkstein')
    S.done()
    return w, d, h


def hebebaum(h=4.6):
    """Hebezeug: zwei Schrägbeine (Scherenbein) mit Rolle, Seil und Stein, unten die Haspel."""
    M = Mesh('hebebaum')
    top = (0, -0.9, h)
    for sx in (-1, 1): balken(M, (sx * 1.0, 0.4, 0), top, 0.16, 'balken')
    balken(M, (0, 1.6, 0), (0, -0.7, h - 0.2), 0.12, 'balken')
    liegend(M, (-0.6, 0.9, 0.6), (0.6, 0.9, 0.6), 0.15, 'holz')
    for sx in (-1, 1):
        box(M, sx * 0.7, 0.9, 0, 0.12, 0.12, 0.8, 'balken'); balken(M, (sx * 0.75, 0.9, 0.6), (sx * 0.75, 0.6, 0.95), 0.05, 'holz')
    balken(M, top, (0, -0.9, 1.4), 0.025, 'leinen2')
    balken(M, (0, -0.9, h), (0, 0.9, 0.62), 0.025, 'leinen2')
    box(M, 0, -0.9, 0.85, 0.7, 0.5, 0.55, 'quader')
    M.done()


HALM = {  # Höhe, Halmfarbe, Ährenfarbe (None: ohne Ähre), Abstand längs der Reihe
    'korn_jung': (0.34, (0.30, 0.46, 0.16), None, 0.05),
    'korn_sommer': (1.0, (0.54, 0.58, 0.26), (0.76, 0.72, 0.38), 0.055),
    'korn_reif': (1.05, (0.66, 0.54, 0.26), (0.84, 0.70, 0.36), 0.055),
    'stoppel': (0.16, (0.64, 0.56, 0.34), None, 0.07),
}
for _k, (_h, _c, _a, _d) in HALM.items():
    NEUE['halm_' + _k] = (lambda c: (lambda k: _einfach(k, c, rau=0.8, skala=30)))(_c)
    if _a: NEUE['aehre_' + _k] = (lambda c: (lambda k: _einfach(k, c, rau=0.7, skala=40, bump=0.4)))(_a)


def halme(M, x0, x1, y, art, rng):
    """Eine Reihe Halme von x0 bis x1 (lokal), jeder ein schmales Blatt mit Neigung, darauf die Ähre."""
    h, _, aehre, d = HALM[art]
    x = x0 + rng.uniform(0, d)
    while x < x1:
        hh = h * rng.uniform(0.82, 1.08); dx = rng.uniform(-0.06, 0.06) * h; dy = rng.uniform(-0.05, 0.05) * h
        yy = y + rng.uniform(-0.05, 0.05); w = 0.018
        M.quad([(x - w, yy, 0.1), (x + w, yy, 0.1), (x + dx + w * 0.6, yy + dy, 0.1 + hh), (x + dx - w * 0.6, yy + dy, 0.1 + hh)],
               [(0, 0), (1, 0), (1, 1), (0, 1)], 'halm_' + art)
        if aehre:
            z = 0.1 + hh; L_ = 0.11
            M.quad([(x + dx - 0.022, yy + dy, z - 0.02), (x + dx + 0.022, yy + dy, z - 0.02), (x + dx * 1.15 + 0.016, yy + dy * 1.15, z + L_), (x + dx * 1.15 - 0.016, yy + dy * 1.15, z + L_)],
                   [(0, 0), (1, 0), (1, 1), (0, 1)], 'aehre_' + art)
            M.quad([(x + dx, yy + dy - 0.022, z - 0.02), (x + dx, yy + dy + 0.022, z - 0.02), (x + dx * 1.15, yy + dy * 1.15 + 0.016, z + L_), (x + dx * 1.15, yy + dy * 1.15 - 0.016, z + L_)],
                   [(0, 0), (1, 0), (1, 1), (0, 1)], 'aehre_' + art)
        x += d * rng.uniform(0.7, 1.3)


def acker(x0, y0, x1, y1, art, winter=False, garben_k=0.0, rng=None):
    """Acker in Hochäckern (Beete längs lokal x, je 1,5 m, dazwischen Furchen), darauf Getreide aus einzelnen Halmen.
    art: korn_jung, korn_sommer, korn_reif, stoppel, bohnen; im Winter nur die Beete (Schnee legt sich darauf)."""
    rng = rng or random.Random(3)
    S = Mesh('acker'); K_ = Mesh('korn')
    n = max(1, int((y1 - y0) / 1.5))
    bw = (y1 - y0) / n
    for i in range(n):
        yc = y0 + bw * (i + 0.5)
        S.quad([(x0, yc - bw / 2 + 0.12, 0.0), (x1, yc - bw / 2 + 0.12, 0.0), (x1, yc - bw / 2 + 0.4, 0.14), (x0, yc - bw / 2 + 0.4, 0.14)], [(0, 0), (1, 0), (1, 0.3), (0, 0.3)], 'erde')
        S.quad([(x0, yc - bw / 2 + 0.4, 0.14), (x1, yc - bw / 2 + 0.4, 0.14), (x1, yc + bw / 2 - 0.4, 0.14), (x0, yc + bw / 2 - 0.4, 0.14)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'erde')
        S.quad([(x0, yc + bw / 2 - 0.4, 0.14), (x1, yc + bw / 2 - 0.4, 0.14), (x1, yc + bw / 2 - 0.12, 0.0), (x0, yc + bw / 2 - 0.12, 0.0)], [(0, 0), (1, 0), (1, 0.3), (0, 0.3)], 'erde')
        if winter: continue
        a = art
        if garben_k and rng.random() < garben_k: a = 'stoppel'
        if a == 'bohnen':
            # Ackerbohnen: buschige Reihen
            for r in (-0.3, 0.0, 0.3):
                x = x0 + 0.25
                while x < x1 - 0.2:
                    kuppel(x, yc + r * bw / 1.5, 0.12, 0.17, 0.32, 'kraut'); x += 0.3
            continue
        for r in (-0.4, -0.2, 0.0, 0.2, 0.4):
            halme(K_, x0 + 0.1, x1 - 0.1, yc + r * bw / 1.5, a, rng)
        if a == 'stoppel' and garben_k:
            for xg in range(int((x1 - x0) / 2.2)):
                lok(lambda: garben(4), x0 + 1.1 + xg * 2.2, yc + (0.2 if xg % 2 else -0.2))
    S.done()
    if K_.mats: K_.done()
    else: K_.bm.free()


# ---------------------------------------------------------------- Die Plätze
def ort(M, x, y, z=0.0):
    w = M @ Vector((x, y, z)); return w.x / T, -w.y / T, w.z


def jahr(P, h):
    """Getreideart nach Jahreszeit."""
    return {'fruehling': 'korn_jung', 'herbst': 'korn_reif', 'winter': 'korn_sommer'}.get(P.saison, 'korn_sommer')


def rittersaal(P):
    L, hof = P.L, P.hof
    if L == 1:
        sp = dict(L=5.8 if hof else 7.4, D=4.0 if hof else 4.6, H=2.7, wall='lehm', fachwerk=True, roof='stroh', pitch=50, over=0.5, thick=0.3,
                  rauch='stroh', rauchx=0.0, fenster=[1.6] if hof else [-1.8, 1.9], tuerx=-0.6 if hof else -0.3, fensterz=1.3)
        def ex(s, r):
            if not hof: banner_wand(1.0, -s['D'] / 2 - 0.12, s['H'] - 0.25, 0.6, 1.3)
        gx, gy = (-0.12, -0.3) if hof else (-0.35, -0.65)
        P.haus(sp, gx, gy, 0, ex)
        if hof:
            P.ding(lambda: faesser(2), 0.62, 0.55); P.fleck(0.0, 0.45, 1.6, 0.9)
        else:
            P.ding(lambda: scheitstapel(1.8, 4, 0.6), 1.05, -0.75, 0)
            P.ding(lambda: bank(1.5), -0.15, 0.28, 0); P.ding(lambda: faesser(2), -1.05, 0.4)
            P.ding(lambda: B.fahne(0, 0, 0, 3.6, 1.0), 0.75, 0.55)
            P.ding(lambda: trog(1.4, 0.45, 0.42), 1.0, 1.0, 90)
            P.fleck(-0.15, 0.6, 2.7, 1.3)
    elif L == 2:
        sp = dict(L=6.2 if hof else 8.0, D=4.2 if hof else 5.0, H=3.3, wall='lehm', fachwerk=True, sockel='bruchstein', roof='schindel', pitch=52, over=0.45,
                  rauch='holz', rauchx=0.6, fenster=[-1.7, 1.7] if hof else [-2.6, -1.1, 1.5, 2.9], tuerx=0.1, tuerbreite=1.3, tuerhoehe=2.0, fensterz=1.5)
        def ex(s, r):
            banner_wand(-0.85 if not hof else -0.9, -s['D'] / 2 - 0.14, s['H'] - 0.25, 0.65, 1.5)
        gx, gy = (-0.1, -0.3) if hof else (-0.3, -0.65)
        P.haus(sp, gx, gy, 0, ex)
        if hof:
            P.ding(lambda: fass(), 0.7, 0.55); P.fleck(0.05, 0.5, 1.7, 0.9, 'fleck_hell')
        else:
            # Küche für sich (Feuer!), klein mit Strohdach und Rauchloch
            P.haus(dict(L=2.8, D=2.6, H=2.2, wall='flechtwerk', roof='stroh', pitch=50, over=0.4, rauch='stroh', fenster=[], tuerx=0.3, fenster_seite=[]), 1.08, 0.85, 90)
            P.ding(lambda: scheitstapel(1.4, 4, 0.55), 1.2, -0.45, 0)
            P.ding(lambda: bank(1.6), -0.6, 0.25, 0); P.ding(lambda: faesser(3), 0.25, 0.45)
            P.ding(lambda: B.fahne(0, 0, 0, 4.0, 1.1), -1.2, 0.6)
            P.fleck(-0.2, 0.6, 2.8, 1.3, 'fleck_hell')
    else:
        Lh, Dh, Hh = (6.4, 4.6, 5.2) if hof else (8.6, 5.4, 5.6)
        sp = dict(L=Lh, D=Dh, H=Hh, wall='kalkstein', roof='steinplatten', pitch=48, over=0.3, thick=0.18, rauch='kalkstein', rauchx=-Lh * 0.28,
                  fenster=[], tuer=True, tuerx=-Lh / 2 + 1.0, tuerhoehe=1.8, laeden=False, fenster_seite=[])
        def ex(s, r):
            M = Mesh('saal')
            xs = (-1.4, 1.0) if hof else (-1.6, 0.6, 3.1)
            for x in xs: rundfenster(M, x, -Dh / 2, 3.2, 0.5, 1.15)
            for x in ((0.2,) if hof else (-0.6, 1.8)): rundfenster(M, x, -Dh / 2, 0.9, 0.24, 0.6)
            B.bogen(M, (Lh / 2, -Dh / 2), (0, 1), (1, 0), Dh / 2, 0.5, 3.4, 1.15, 'dunkel', 0.04, rand='quader')
            # Außentreppe zum Saal im Obergeschoss, Podest, Tür mit Rundbogen
            x0s, x1s = (-0.9, 1.4) if hof else (-0.4, 2.4)
            n = 9; zt = 2.7
            for i in range(n):
                x = x0s + (x1s - x0s) * (i + 0.5) / n
                box(M, x, -Dh / 2 - 0.55, 0, (x1s - x0s) / n + 0.01, 1.0, zt * (i + 1) / n, 'kalkstein')
            box(M, x1s + 0.5, -Dh / 2 - 0.55, 0, 1.0, 1.0, zt, 'kalkstein')
            B.bogen(M, (-Lh / 2, -Dh / 2), (1, 0), (0, -1), x1s + 0.5 + Lh / 2, 1.0, zt, 2.1, 'tuer', 0.04, rand='quader')
            M.done()
            banner_wand(-0.3 if hof else -1.6 + 1.1, -Dh / 2 - 0.08, Hh - 0.3, 0.7, 1.7)
        gx, gy = (-0.05, -0.25) if hof else (-0.15, -0.6)
        P.haus(sp, gx, gy, 0, ex)
        if hof:
            P.fleck(0.1, 0.55, 1.7, 0.8, 'fleck_hell')
        else:
            P.ding(brunnen, 1.05, 0.95)
            P.ding(lambda: faesser(2), -1.1, 0.55); P.ding(lambda: bank(1.5), -0.35, 0.5, 0)
            P.ding(lambda: B.fahne(0, 0, 0, 4.4, 1.1), 0.55, 0.75)
            P.fleck(-0.1, 0.7, 2.8, 1.2, 'fleck_hell')


def unterkunft(P):
    L, hof = P.L, P.hof
    pells = []
    if L == 1:
        if hof:
            P.bau(lambda: zelt_first(2.6, 2.0, 1.8), -0.45, -0.45, 0, 1.9, rect=[0.8, 0.62])
            P.bau(lambda: zelt_rund(1.15, 2.5), 0.45, -0.5, 0, 2.5, rect=[0.7, 0.7])
            P.ding(lambda: feuerstelle(), -0.4, 0.4); pells = [(0.5, 0.55)]
        else:
            P.bau(lambda: zelt_first(2.8, 2.2, 1.9), -0.95, -0.85, 0, 1.9, rect=[0.85, 0.67])
            P.bau(lambda: zelt_first(2.8, 2.2, 1.9, 'leinen2'), 0.0, -1.0, 0, 1.9, rect=[0.85, 0.67])
            P.bau(lambda: zelt_rund(1.35, 2.7), 0.95, -0.7, 0, 2.7, rect=[0.82, 0.82])
            P.ding(lambda: feuerstelle(), -0.6, 0.35)
            P.ding(lambda: stammpolter(1.6, 1, 0.16), -0.6, 0.85, 0); P.ding(lambda: stammpolter(1.4, 1, 0.15), -1.2, 0.3, 90)
            P.ding(waffenstaender, 1.15, 0.15, 90)
            pells = [(0.45, 0.7)]
            P.fleck(-0.1, 0.45, 2.6, 1.4)
    elif L == 2:
        Lh, Dh = (6.0, 3.6) if hof else (8.2, 4.0)
        sp = dict(L=Lh, D=Dh, H=2.6, wall='lehm', fachwerk=True, roof='stroh', pitch=50, over=0.5, thick=0.3, rauch='stroh', rauchx=-1.0,
                  fenster=[-1.6, 1.4] if hof else [-2.5, -0.8, 1.0, 2.6], tuerx=0.0 if hof else 0.1)
        P.haus(sp, *((-0.1, -0.4) if hof else (-0.3, -0.85)), 0)
        if hof: pells = [(0.5, 0.6)]
        else:
            pells = [(-0.7, 0.6), (0.3, 0.6)]
            P.ding(zielscheibe, 1.1, -0.15, 0)
            P.ding(waffenstaender, -1.2, 0.2, 90)
            P.fleck(-0.05, 0.6, 2.8, 1.2)
    else:
        Lh, Dh, Hh = (6.0, 3.8, 4.6) if hof else (8.4, 4.2, 5.0)
        sp = dict(L=Lh, D=Dh, H=Hh, wall='bruchstein', roof='schindel', pitch=50, over=0.4, rauch='bruchstein', rauchx=-Lh * 0.3,
                  fenster=[-1.6, 1.4] if hof else [-2.6, -0.9, 0.9, 2.6], fensterz=3.1, tuerx=0.0, tuerhoehe=1.9)
        def ex(s, r):
            M = Mesh('unten')
            for x in ((-1.4, 1.4) if hof else (-2.4, -1.2, 1.2, 2.4)): B.schlitz(M, (-Lh / 2, -Dh / 2), (1, 0), (0, -1), x + Lh / 2, 1.0, 0.7)
            M.done()
            banner_wand(0.0, -Dh / 2 - 0.08, Hh - 0.2, 0.6, 1.2)
        P.haus(sp, *((-0.05, -0.38) if hof else (-0.2, -0.85)), 0, ex)
        if hof: pells = [(0.5, 0.6)]
        else:
            pells = [(-0.85, 0.5), (0.05, 0.55), (0.9, 0.45)]
            P.ding(quintana, 0.95, 1.12, 0); P.ding(zielscheibe, -1.15, 1.05, 0)
            P.ding(waffenstaender, 1.25, -0.2, 90)
            P.fleck(0.0, 0.7, 2.9, 1.5)
    for gx, gy in pells:
        P.ding(uebungspfahl, gx, gy); P.spot('pfahl', gx, gy)


def schmiede(P):
    L, hof = P.L, P.hof
    gl = P.st == 0
    if L == 1:
        Ls, Ds = (3.4, 2.8) if hof else (4.0, 3.2)
        def bau():
            r = schuppen(Ls, Ds, 2.3, 'stroh', 48, 'flechtwerk', 'hl')
            lok(lambda: esse(1.2, 0.9, 2.3, gl), Ls / 2 - 0.95, Ds / 2 - 0.65)
            return r
        gx, gy = (-0.25, -0.35) if hof else (-0.6, -0.7)
        P.bau(bau, gx, gy, 0, 2.3 + 1.5, rect=[Ls / T, Ds / T])
        an = (0.35, 0.45) if hof else (-0.05, 0.35)
    elif L == 2:
        Lh, Dh = (4.4, 3.6) if hof else (5.0, 4.0)
        sp = dict(L=Lh, D=Dh, H=2.7, wall='lehm', fachwerk=True, sockel='bruchstein', roof='schindel', pitch=50, over=0.4, fenster=[1.2], tuerx=-1.0, tuerbreite=1.2)
        def ex(s, r):
            # Esse an der rechten Giebelwand mit gemauertem Schlot, der Rauchfang ragt durch das Dach
            M = Mesh('schlot'); box(M, Lh / 2 + 0.45, 0.3, 0, 0.9, 1.1, r + 0.9, 'bruchstein'); box(M, Lh / 2 + 0.45, 0.3, r + 0.9, 1.0, 1.2, 0.1, 'steinplatten'); M.done()
            # Tor halb offen, darin die Glut
            platte(-1.0, -Dh / 2 + 0.6, 0.8, 0.6, 0.6, 'glut' if gl else 'asche')
        P.haus(sp, *((-0.2, -0.35) if hof else (-0.55, -0.7)), 0, ex)
        an = (0.45, 0.5) if hof else (0.1, 0.3)
    else:
        Lh, Dh = (4.8, 3.8) if hof else (6.0, 4.4)
        sp = dict(L=Lh, D=Dh, H=3.0, wall='bruchstein', roof='steinplatten', pitch=45, over=0.3, thick=0.18, fenster=[1.4] if hof else [1.2, 2.3],
                  tuerx=-1.0, tuerbreite=1.6, tuerhoehe=2.1)
        def ex(s, r):
            M = Mesh('schlot'); box(M, -Lh / 2 + 0.6, 0.6, r - 1.2, 0.9, 0.9, 2.3, 'bruchstein'); box(M, -Lh / 2 + 0.6, 0.6, r + 1.1, 1.0, 1.0, 0.1, 'steinplatten'); M.done()
            platte(-1.0, -Dh / 2 + 0.7, 1.0, 0.6, 0.7, 'glut' if gl else 'asche')
        P.haus(sp, *((-0.15, -0.35) if hof else (-0.45, -0.7)), 0, ex)
        an = (0.5, 0.5) if hof else (-0.55, 0.45)
    P.ding(amboss, an[0], an[1], 0); P.spot('amboss', an[0], an[1])
    if L == 3 and not hof:
        P.ding(amboss, 0.55, 0.4, 0); P.spot('amboss', 0.55, 0.4)
    # Abschrecktrog, Kohle, Holz, Eisen
    tg = (an[0] - 0.25, an[1] - 0.45) if not hof else (an[0] - 0.55, an[1] + 0.1)
    P.ding(lambda: trog(1.0, 0.45, 0.45), tg[0], tg[1], 90)
    if not hof:
        P.ding(lambda: (korb(0, 0, 'kohle'), korb(0.5, 0.15, 'kohle'), kuppel(0.2, 0.55, 0, 0.3, 0.2, 'kohle')), 0.95, -0.85)
        P.ding(lambda: scheitstapel(1.4, 3, 0.55), 1.15, 0.2, 0)
        if L >= 2: P.ding(schleifstein, 0.95, 0.95, 30)
        P.ding(lambda: faesser(2), -1.15, 0.5)
        P.fleck(an[0], an[1] + 0.05, 1.6, 1.1, 'fleck')
    else:
        P.fleck(an[0], an[1], 0.9, 0.7)


def stall(P):
    L, hof = P.L, P.hof
    if L == 1:
        Ls, Ds = (3.6, 2.6) if hof else (4.4, 3.0)
        def bau():
            r = schuppen(Ls, Ds, 2.2, 'stroh', 48, 'flechtwerk', 'hlr')
            M = Mesh('raufe'); box(M, 0, Ds / 2 - 0.35, 0.9, Ls - 0.6, 0.4, 0.5, 'heu'); box(M, 0, Ds / 2 - 0.6, 0, Ls - 0.8, 0.4, 0.45, 'holz'); M.done()
            return r
        P.bau(bau, *((-0.2, -0.4) if hof else (-0.75, -0.8)), 0, 3.4, rect=[Ls / T, Ds / T])
    elif L == 2:
        Lh, Dh = (4.4, 3.4) if hof else (5.4, 3.8)
        sp = dict(L=Lh, D=Dh, H=2.6, wall='brett', roof='schindel', pitch=50, over=0.4, tuer=False, fenster=[], fenster_seite=[])
        def ex(s, r):
            stalltueren([-Lh / 2 + 1.0, 0.1, Lh / 2 - 0.9] if not hof else [-1.0, 0.9], Dh); ladeluke(Lh, s['H'] + 0.2)
        P.haus(sp, *((-0.15, -0.35) if hof else (-0.68, -0.85)), 0, ex)
    else:
        Lh, Dh = (4.8, 3.6) if hof else (6.4, 3.8)
        sp = dict(L=Lh, D=Dh, H=2.8, wall='bruchstein', roof='schindel', pitch=48, over=0.4, tuer=False, fenster=[], fenster_seite=[])
        def ex(s, r):
            stalltueren([-Lh / 2 + 0.9 + i * (Lh - 1.8) / (2 if hof else 3) for i in range(3 if hof else 4)], Dh); ladeluke(Lh, s['H'] + 0.25)
        if hof: P.haus(sp, -0.1, -0.35, 0, ex)
        else: P.haus(sp, -0.85, -0.25, 90, ex)
    if hof:
        P.ding(lambda: trog(1.2, 0.45, 0.42), 0.6, 0.55, 90); P.fleck(0.2, 0.45, 1.4, 0.8)
        return
    pad = {1: (0.05, -0.95, 1.42, 1.38), 2: (0.1, -0.55, 1.42, 1.4), 3: (-0.1, -0.9, 1.42, 1.4)}[L]
    x0, y0, x1, y1 = pad
    P.ding(lambda: latten(x0 * T, -y1 * T, x1 * T, -y0 * T, tor='v'))
    P.pen((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0 - 0.3, y1 - y0 - 0.3)
    P.ding(lambda: trog(1.4, 0.45, 0.42), x1 - 0.3, y0 + 0.35, 90)
    P.ding(lambda: heuhaufen(0.9, 1.5), -1.0, 0.75 if L < 3 else 1.05)
    P.ding(lambda: faesser(2), -0.35 if L < 3 else -1.1, 0.95 if L < 3 else -1.15)
    P.fleck((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 'fleck')


def kapelle(P):
    L, hof = P.L, P.hof
    if L == 1:
        Lh, Dh = (4.0, 2.8) if hof else (4.6, 3.2)
        sp = dict(L=Lh, D=Dh, H=2.6, wall='brett', roof='schindel', pitch=55, over=0.35, tuer=False, tor_giebel=(0.9, 1.9), fenster=[0.0], fensterz=1.4, laeden=False)
        def ex(s, r):
            # Glockenstuhl über dem Westgiebel, Kreuz auf dem First
            M = Mesh('glockenstuhl'); xg = Lh / 2 - 0.35
            for dy in (-0.28, 0.28): box(M, xg, dy, r - 0.2, 0.09, 0.09, 1.25, 'balken')
            box(M, xg, 0, r + 1.0, 0.2, 0.75, 0.08, 'balken')
            for sy in (-1, 1): M.quad([(xg - 0.35, sy * 0.5, r + 1.05), (xg + 0.35, sy * 0.5, r + 1.05), (xg + 0.35, 0, r + 1.45), (xg - 0.35, 0, r + 1.45)], [(0, 0), (0.7, 0), (0.7, 0.6), (0, 0.6)], 'schindel')
            M.done()
            lok(lambda: glocke(r + 0.98), xg, 0)
            lok(lambda: kreuzlein(r + 1.42, 0.6), xg, 0)
            lok(lambda: kreuzlein(r - 0.05, 0.7), -Lh / 2 + 0.2, 0)
        gx, gy = (-0.15, -0.2) if hof else (-0.35, -0.5)
        _, ridge, M = P.haus(sp, gx, gy, 0, ex)
        tx, ty, _ = ort(M, Lh / 2 + 0.6, 0.2)
    elif L == 2:
        Lh, Dh, Hh = (4.6, 3.4, 3.2) if hof else (5.6, 3.8, 3.6)
        sp = dict(L=Lh, D=Dh, H=Hh, wall='kalkstein', roof='steinplatten', pitch=50, over=0.3, thick=0.18, tuer=False, fenster=[], fenster_seite=[], laeden=False)
        def ex(s, r):
            M = Mesh('kapelle')
            B.bogen(M, (Lh / 2, -Dh / 2), (0, 1), (1, 0), Dh / 2, 1.1, 0, 2.3, 'tuer', 0.04, rand='quader')
            for x in (-Lh / 4, Lh / 4): rundfenster(M, x, -Dh / 2, 1.7, 0.36, 0.95)
            apsis(M, -Lh / 2, min(Dh / 2 - 0.3, 1.5), Hh - 0.5, 'kalkstein', 'steinplatten')
            M.done()
            # Glockengiebel: die Westwand über den First hinaus hochgezogen, mit Rundbogen, darin die Glocke
            G_ = Mesh('dachreiter'); xg = Lh / 2 - 0.2
            zb = r - 0.4; zt = r + 1.25
            # Pfeiler, Sohlbank und Riegel stoßen nur aneinander (überlappende Außenflächen malt Cycles schwarz)
            box(G_, xg, -0.48, zb, 0.4, 0.3, zt - zb - 0.62, 'kalkstein'); box(G_, xg, 0.48, zb, 0.4, 0.3, zt - zb - 0.62, 'kalkstein')
            box(G_, xg, 0, zb, 0.4, 0.66, 0.35, 'kalkstein')
            box(G_, xg, 0, zt - 0.62, 0.4, 1.26, 0.32, 'kalkstein')
            # Giebeldreiecke zu (sonst schaut man in den dunklen Hohlraum unter der Abdeckung), Traufe über die Kante
            for sx in (-1, 1):
                G_.quad([(xg + sx * 0.2, -0.63, zt - 0.3), (xg + sx * 0.2, 0.63, zt - 0.3), (xg + sx * 0.2, 0, zt + 0.07)], [(0, 0), (1.26, 0), (0.63, 0.37)], 'kalkstein')
            for sy in (-1, 1):
                G_.quad([(xg - 0.23, sy * 0.74, zt - 0.39), (xg + 0.23, sy * 0.74, zt - 0.39), (xg + 0.23, 0, zt + 0.1), (xg - 0.23, 0, zt + 0.1)], [(0, 0), (0.46, 0), (0.46, 0.8), (0, 0.8)], 'steinplatten')
            G_.done()
            lok(lambda: glocke(zt - 0.66), xg, 0)
            lok(lambda: kreuzlein(zt + 0.05, 0.6, 'kalkstein'), xg, 0)
        gx, gy = (-0.15, -0.2) if hof else (-0.4, -0.45)
        _, ridge, M = P.haus(sp, gx, gy, 0, ex)
        tx, ty, _ = ort(M, Lh / 2 + 0.6, 0.25)
    else:
        Lh, Dh, Hh, tw, th, ar = (3.4, 3.4, 3.4, 2.4, 6.8, 1.0) if hof else (4.6, 4.0, 4.0, 2.8, 8.2, 1.3)
        sp = dict(L=Lh, D=Dh, H=Hh, wall='kalkstein', roof='steinplatten', pitch=50, over=0.3, thick=0.18, tuer=False, fenster=[], fenster_seite=[], laeden=False)
        def ex(s, r):
            M = Mesh('kapelle')
            for x in (-Lh / 4, Lh / 4): rundfenster(M, x, -Dh / 2, 1.9, 0.36, 1.0)
            apsis(M, -Lh / 2, ar, Hh - 0.6, 'kalkstein', 'steinplatten')
            M.done()
            # Westturm: gedrungen, oben zu zweit gekuppelte Schallöffnungen, Pyramidendach
            Tm = Mesh('turm'); xt = Lh / 2 + tw / 2
            box(Tm, xt, 0, 0, tw, tw, th, 'kalkstein'); box(Tm, xt, 0, th - 0.15, tw + 0.12, tw + 0.12, 0.15, 'quader')
            B.bogen(Tm, (xt + tw / 2, -tw / 2), (0, 1), (1, 0), tw / 2, 1.1, 0, 2.3, 'tuer', 0.04, rand='quader')
            for du in (-0.3, 0.3):
                B.bogen(Tm, (xt - tw / 2, -tw / 2), (1, 0), (0, -1), tw / 2 + du, 0.38, th - 1.6, 1.05, 'dunkel', 0.03)
                B.bogen(Tm, (xt + tw / 2, -tw / 2), (0, 1), (1, 0), tw / 2 + du, 0.38, th - 1.6, 1.05, 'dunkel', 0.03)
            B.schlitz(Tm, (xt - tw / 2, -tw / 2), (1, 0), (0, -1), tw / 2, th * 0.45, 0.8)
            Tm.done()
            Dd = Mesh('turmdach'); B.dach_pyramide(Dd, xt, 0, th, tw / 2, tw / 2, tw * 0.9, 'steinplatten', 0.2); Dd.done(solid=0.12)
            lok(lambda: kreuzlein(th + tw * 0.9 - 0.1, 0.7, 'eisen'), xt, 0)
        gx, gy = (-0.2, -0.2) if hof else (-0.23, -0.45)
        neu, ridge, M = P.haus(sp, gx, gy, 0, ex)
        a1 = ort(M, Lh / 2 + tw / 2, 0); P.rect(a1[0], a1[1], tw / T, tw / T)
        tx, ty, _ = ort(M, Lh / 2 + tw + 0.6, 0.2)
        P.feuer.append(M @ Vector((Lh / 2 + tw / 2, 0, th)))
    P.spot('tuer', tx, ty)
    if not hof:
        graeber = [(-1.15, 0.45), (-0.8, 0.72), (-1.2, 1.0)] + ([(-0.45, 1.0)] if L >= 2 else [])
        for gx, gy in graeber: P.ding(lambda: grab(L == 1), gx, gy, 0)
        if L >= 2: P.ding(steinkreuz, 0.75, 0.95)
        P.ding(lambda: bank(1.3), 0.85 if L < 3 else 0.2, 0.25 if L < 3 else 0.65, 90 if L < 3 else 0)
        P.fleck(tx - 0.1, ty + 0.2, 1.0, 0.9, 'fleck_hell')
    else:
        P.fleck(tx - 0.1, ty + 0.1, 0.8, 0.7, 'fleck_hell')


def hospiz(P):
    L, hof = P.L, P.hof
    zuf = lambda k: (math.sin(k * 12.9898 + L * 7.1) * 43758.5453) % 1.0
    if L == 1:
        Lh, Dh = (4.4, 3.4) if hof else (5.2, 3.8)
        sp = dict(L=Lh, D=Dh, H=2.6, wall='lehm', fachwerk=True, roof='stroh', pitch=50, over=0.5, thick=0.3, rauch='stroh', fenster=[1.2], tuerx=-0.9)
        P.haus(sp, *((-0.25, -0.35) if hof else (-0.6, -0.75)), 0)
        gar = (0.25, -0.6, 1.0, 0.0) if hof else (0.25, -0.6, 1.35, 0.55)
        mo = (0.15, 0.55) if hof else (-0.05, 0.62)
    elif L == 2:
        Lh, Dh = (5.6, 3.8) if hof else (7.0, 4.2)
        sp = dict(L=Lh, D=Dh, H=3.0, wall='lehm', fachwerk=True, sockel='bruchstein', roof='schindel', pitch=50, over=0.4, rauch='holz',
                  fenster=[-1.6, 1.5] if hof else [-2.2, -0.7, 0.8, 2.3], tuerx=0.0)
        P.haus(sp, *((-0.15, -0.38) if hof else (-0.35, -0.85)), 0)
        gar = (-1.0, 0.3, -0.15, 1.0) if hof else (-1.35, 0.2, -0.15, 1.3)
        mo = (0.35, 0.6) if hof else (0.2, 0.75)
        if not hof: P.ding(brunnen, 0.85, 0.75)
    else:
        Lh, Dh, Hh = (5.8, 4.0, 3.4) if hof else (7.6, 4.6, 3.6)
        sp = dict(L=Lh, D=Dh, H=Hh, wall='kalkstein', roof='steinplatten', pitch=48, over=0.3, thick=0.18, fenster=[], fenster_seite=[], laeden=False, tuerx=0.0, tuerhoehe=2.0)
        def ex(s, r):
            M = Mesh('saal')
            for x in ((-1.8, 1.6) if hof else (-2.6, -1.3, 1.3, 2.6)): rundfenster(M, x, -Dh / 2, 1.4, 0.4, 1.1)
            B.bogen(M, (Lh / 2, -Dh / 2), (0, 1), (1, 0), Dh / 2, 0.45, 1.6, 1.0, 'dunkel', 0.04, rand='quader')
            # Laubengang (Pultdach auf Pfosten) vor der Wand
            for i in range(5 if not hof else 4):
                x = -Lh / 2 + 0.4 + i * (Lh - 0.8) / (4 if not hof else 3)
                box(M, x, -Dh / 2 - 1.3, 0, 0.14, 0.14, 2.3, 'balken')
            box(M, 0, -Dh / 2 - 1.3, 2.25, Lh - 0.6, 0.16, 0.16, 'balken')
            M.done()
            Rr = Mesh('dach'); Rr.quad([(-Lh / 2 + 0.1, -Dh / 2 - 1.6, 2.25), (Lh / 2 - 0.1, -Dh / 2 - 1.6, 2.25), (Lh / 2 - 0.1, -Dh / 2 + 0.02, 3.1), (-Lh / 2 + 0.1, -Dh / 2 + 0.02, 3.1)],
                                       [(0, 0), (Lh, 0), (Lh, 1.8), (0, 1.8)], 'schindel'); Rr.done(solid=0.08)
        P.haus(sp, *((-0.15, -0.4) if hof else (-0.3, -0.8)), 0, ex)
        gar = (-1.0, 0.45, -0.1, 1.0) if hof else (-1.4, 0.4, 0.2, 1.35)
        mo = (0.4, 0.62) if hof else (0.5, 0.85)
        if not hof: P.ding(brunnen, 0.95, 0.65)
    xa, ya, xb, yb = gar
    P.ding(lambda: H.garten(xa * T, -yb * T, xb * T, -ya * T, zuf, P.winter))
    P.ding(lambda: bank(1.3), mo[0] - 0.35, mo[1] - 0.35, 0)
    P.spot('moench', mo[0], mo[1])
    P.fleck(mo[0], mo[1] - 0.1, 1.0, 0.8, 'fleck_hell')


def markt(P):
    L, hof = P.L, P.hof
    waren = [('apfel', 'kohl', 'brot'), ('zwiebel', 'apfel', 'traube'), ('brot', 'brot', 'zwiebel'), ('kohl', 'lauch', 'apfel')]
    def st(i, gx, gy, rot):
        P.bau(lambda: stand(waren[i % 4], P.st < 2), gx, gy, rot, 2.2, rect=[0.64, 0.3] if rot == 0 else [0.3, 0.64], feuer=False)
    if hof:
        if L == 1:
            st(0, -0.4, -0.35, 0); st(1, 0.4, -0.45, 90)
            haendler = [(0.05, -0.05), (0.75, -0.05)]
        elif L == 2:
            st(0, -0.5, -0.55, 0); st(1, 0.45, -0.55, 90); st(2, -0.6, 0.45, 90)
            P.ding(steinkreuz, 0.25, 0.3)
            haendler = [(-0.05, -0.25), (-0.15, 0.7)]
        else:
            P.bau(lambda: schuppen(4.2, 2.6, 2.4, 'schindel', 45, 'brett', ''), -0.25, -0.5, 0, 3.6, rect=[1.27, 0.79])
            st(0, 0.65, 0.3, 90)
            haendler = [(0.35, 0.05), (0.95, 0.6)]
            P.ding(lambda: tisch(2.6, 0.8), -0.25, -0.5, 0)
        P.fleck(0.0, 0.1, 1.8, 1.6, 'fleck_hell')
    else:
        if L == 1:
            st(0, -0.6, 0.15, 0); st(1, 0.35, -0.6, 90)
            haendler = [(-0.05, 0.45), (0.8, -0.3)]
            P.ding(kisten, -1.1, -0.7); P.ding(lambda: karren(), -0.3, -1.05, 15)
        elif L == 2:
            st(0, -0.9, -0.45, 90); st(1, 0.2, -1.0, 0); st(2, -0.6, 0.75, 0); st(3, 0.95, 0.05, 90)
            P.ding(steinkreuz, 0.0, -0.05)
            haendler = [(-0.05, 1.0), (1.3, 0.4)]
            P.ding(kisten, 1.1, -1.05); P.ding(lambda: faesser(2), -1.2, 0.3)
        else:
            def halle():
                r = schuppen(5.6, 3.4, 2.6, 'schindel', 45, 'brett', '')
                lok(lambda: tisch(4.6, 0.8), 0, 0.6); lok(lambda: tisch(4.6, 0.8), 0, -0.6)
                for x in (-1.6, -0.5, 0.6, 1.7):
                    lok(lambda: korb(0, 0, ('apfel', 'brot', 'kohl', 'zwiebel')[int(x * 7) % 4]), x, 0.6)
                return r
            P.bau(halle, -0.4, -0.75, 0, 3.8, rect=[1.7, 1.03])
            st(0, 1.0, -0.05, 90); st(1, -0.75, 0.85, 0)
            P.ding(steinkreuz, 0.25, 0.6)
            haendler = [(1.32, 0.3), (-0.15, 1.12), (0.45, -0.05)]
            P.ding(lambda: karren(), 1.0, -1.05, -20)
        P.fleck(0.0, 0.1, 2.8, 2.6, 'fleck_hell')
    for gx, gy in haendler: P.spot('haendler', gx, gy)


def wachturm(P):
    L, hof = P.L, P.hof
    gx, gy = (-0.05, -0.05) if hof else (-0.2, -0.25)
    if L < 3:
        neu, (vorn, sch, fk, zp), M = P.bau(lambda: wache_holz(L), gx, gy, 0, 4.6 if L == 1 else 5.2, stein=False,
                                             rect=[(2.3 if L == 1 else 2.6) / T, (2.3 if L == 1 else 2.6) / T])
    else:
        neu, (vorn, sch, fk, zp), M = P.bau(wache_stein, gx, gy, 0, 7.4, stein=True, rect=[3.4 / T, 3.4 / T])
    P.vorn = vorn
    s = ort(M, *sch); P.spot('oben', s[0], s[1], s[2])
    f = ort(M, *fk); P.spot('feuer', f[0], f[1], f[2])
    if not hof:
        P.ding(lambda: scheitstapel(1.6, 4, 0.6), 0.85, 0.55, 90)
        P.ding(lambda: fass(), 0.75, -0.75)
        if L >= 2: P.ding(waffenstaender, -1.05, 0.75, 0)
        P.fleck(0.3, 0.45, 2.2, 1.5)
    else:
        P.ding(lambda: fass(), 0.65, 0.6)
        P.fleck(0.3, 0.4, 1.4, 1.0)


def holzfaeller(P):
    L = P.L
    if L < 3:
        P.haus(dict(L=4.2, D=3.2, H=2.2, wall='block', roof='schindel', pitch=40, over=0.45, rauch='holz', fenster=[1.0], tuerx=-0.8), -0.8, -0.85, 0)
    else:
        P.haus(dict(L=5.4, D=3.6, H=2.4, wall='block', roof='schindel', pitch=40, over=0.45, rauch='holz', fenster=[-1.2, 1.4], tuerx=0.1), -0.65, -0.9, 0)
        def schuppen_bretter():
            r = schuppen(3.6, 2.4, 2.1, 'schindel', 35, 'brett', 'h')
            lok(lambda: bretter(3.0, 6), 0, 0.2)
            return r
        P.bau(schuppen_bretter, 0.85, -0.85, 90, 3.0, rect=[0.73, 1.09])
    P.ding(lambda: scheitstapel(2.0, 4, 0.6), -1.3, 0.15, 0)
    if L == 1:
        P.ding(lambda: stammpolter(3.2, 6, 0.2), 0.75, -0.7, 0)
        P.ding(hackklotz, 0.15, 0.55); P.spot('hackklotz', 0.15, 0.55)
        P.ding(lambda: saegebock(2.2), -0.55, 0.62, 0); P.spot('saege', -0.55, 0.62)
        P.ding(lambda: karren(), 0.95, 0.95, 40)
    elif L == 2:
        P.ding(lambda: stammpolter(3.2, 6, 0.2), 0.7, -0.85, 0)
        P.ding(lambda: saegegrube(3.6), 0.55, 0.3, 0); P.spot('grube', 0.55, 0.3)
        P.ding(lambda: bretter(2.6, 5), 1.15, -0.25, 90)
        P.ding(hackklotz, -0.35, 0.75); P.spot('hackklotz', -0.35, 0.75)
    else:
        P.ding(lambda: stammpolter(3.0, 6, 0.2), -1.05, 0.95, 90)
        P.ding(lambda: saegegrube(3.6), 0.3, 0.55, 0); P.spot('grube', 0.3, 0.55)
        P.ding(hackklotz, -0.5, 0.65); P.spot('hackklotz', -0.5, 0.65)
        P.ding(lambda: karren(), 1.05, 1.0, 40)
    P.fleck(0.0, 0.55, 2.8, 1.3, 'fleck_hell')


def steinbruch(P):
    L = P.L
    gx, gy = (-0.45, -0.75) if L == 1 else (-0.3, -0.75)
    neu, (w, d, h), M = P.bau(lambda: steinbruchwand(L), gx, gy, 0, h := [2.6, 3.6, 4.6][L - 1], stein=True,
                              rect=[[3.4, 4.6, 5.8][L - 1] / T * 0.95, [2.6, 3.2, 3.8][L - 1] / T * 0.9])
    vorne = gy + [2.6, 3.2, 3.8][L - 1] / T * 0.35
    P.spot('wand', gx + 0.35, vorne + 0.35)
    bank_ = (0.75, 0.55) if L < 3 else (-0.85, 0.75)
    P.ding(lambda: (tisch(1.4, 0.7, 0.75), lok(lambda: kiste(0.5, 0.35, 'quader'), 0, 0)), *bank_, 30)
    P.spot('bank', bank_[0] - 0.15, bank_[1] + 0.3)
    # Quader in Stapeln, Keile, Schutt
    def quader(n):
        Mq = Mesh('quader')
        for i in range(n):
            box(Mq, (i % 3) * 0.66 - 0.66, (i // 3 % 2) * 0.48, (i // 6) * 0.42, 0.62, 0.44, 0.4, 'quader')
        Mq.done()
    P.ding(lambda: quader([4, 8, 12][L - 1]), 1.0, -0.55 if L < 3 else -0.2, 0, rect=[0.6, 0.4])
    if L >= 2: P.ding(lambda: leiter((0.0, 0.0, 0), (0.0, 0.9, h * 0.8)), gx - 0.55, vorne - 0.05, 0)
    if L == 3: P.ding(hebebaum, 0.25, -0.3, 0)
    if L >= 2: P.ding(lambda: karren(), 0.6, 1.0, 30)
    P.fleck(0.1, 0.35, 2.8, 1.8, 'staub')


def felder(P):
    L = P.L
    wint = P.winter or P.saison == 'winter'
    art = 'stoppel' if P.st == 2 else jahr(P, 1)
    hk = 0.5 if P.saison == 'herbst' else 0.0
    bx, by = (-0.95, -1.0) if L < 3 else (-1.0, -0.95)
    if L == 1:
        P.haus(dict(L=3.6, D=3.0, H=2.2, wall='brett', roof='stroh', pitch=50, over=0.45, tuer=False, tor_giebel=(1.6, 1.9), fenster=[]), bx, by, 0)
        parz = [(-0.25, -0.9, 1.45, 1.42, art)]
    else:
        P.haus(dict(L=5.0, D=3.6, H=2.6, wall='brett', roof='stroh', pitch=50, over=0.45, tuer=False, tor_giebel=(2.0, 2.2), fenster=[]), -0.7, -1.0, 0)
        parz = [(-1.45, 0.05, 1.45, 1.42, art), (0.35, -1.45, 1.45, -0.05, 'bohnen' if P.saison in ('sommer',) and P.st < 2 else art)]
        if L == 3:
            def speicher():
                vor = set(o.name for o in bpy.data.objects)
                H.house(dict(L=2.6, D=2.2, H=1.9, wall='brett', roof='schindel', pitch=45, over=0.3, tuer=True, tuerx=0.4, tuerbreite=0.8, tuerhoehe=1.4, fenster=[], fenster_seite=[], kram=False))
                for o in bpy.data.objects:
                    if o.name not in vor: o.location.z += 0.95
                Ms = Mesh('stelzen')
                for px in (-1.0, 0.0, 1.0):
                    for py in (-0.8, 0.8):
                        box(Ms, px, py, 0, 0.2, 0.2, 0.72, 'granit'); box(Ms, px, py, 0.72, 0.42, 0.42, 0.14, 'granit')
                Ms.done()
                leiter((0.4, -1.9, 0), (0.4, -1.12, 0.98))
            P.bau(speicher, -1.2, 0.45 if False else -0.05, 90, 3.6, rect=[0.67, 0.79])
            parz = [(-0.7, 0.05, 1.45, 1.42, art), (0.35, -1.45, 1.45, -0.05, parz[1][4])]
            P.ding(lambda: heuhaufen(0.8, 1.5), -1.1, 1.0)
    for x0, y0, x1, y1, a in parz:
        P.ding(lambda: acker(x0 * T, -y1 * T, x1 * T, -y0 * T, a, wint, hk if a != 'bohnen' else 0, P.rng))
    if P.st == 2:
        for x0, y0, x1, y1, a in parz: P.fleck((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.9, (y1 - y0) * 0.9, 'russfleck')
    P.spot('bauer', 0.35, 0.75)
    P.ding(lambda: (hackklotz(False)), bx + 0.75, by + 0.6)


def schafzucht(P):
    L = P.L
    if L == 1:
        P.haus(dict(L=4.2, D=3.2, H=2.2, wall='flechtwerk', roof='stroh', pitch=50, over=0.45, thick=0.3, fenster=[], tuerx=0.6, tuerbreite=1.2), -0.85, -0.85, 0)
        pens = [(0.05, -0.75, 1.42, 1.35)]; hirte = (-0.2, 0.7)
    elif L == 2:
        P.haus(dict(L=5.4, D=3.6, H=2.4, wall='flechtwerk', sockel='bruchstein', roof='stroh', pitch=50, over=0.45, thick=0.3, fenster=[], tuerx=0.8, tuerbreite=1.4), -0.7, -0.85, 0)
        pens = [(-1.42, 0.2, -0.25, 1.42), (0.1, -0.6, 1.42, 1.42)]; hirte = (-0.08, 0.7)
    else:
        P.haus(dict(L=7.0, D=3.8, H=2.6, wall='bruchstein', roof='stroh', pitch=50, over=0.45, thick=0.3, fenster=[], tuerx=1.2, tuerbreite=1.5, fenster_seite=[]), -0.35, -0.92, 0)
        pens = [(-1.42, -0.15, -0.62, 1.42), (-0.4, -0.15, 0.38, 1.42), (0.62, -0.15, 1.42, 1.42)]; hirte = (0.5, 0.65)
        def ballen():
            Mb = Mesh('wolle')
            for i in range(5): box(Mb, (i % 3) * 0.62 - 0.6, 0, (i // 3) * 0.5, 0.58, 0.55, 0.48, 'wolle')
            Mb.done()
        P.ding(ballen, 1.1, -0.9, 90)
    for x0, y0, x1, y1 in pens:
        P.ding(lambda: huerden(x0 * T, -y1 * T, x1 * T, -y0 * T, tor='v'))
        P.pen((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0 - 0.25, y1 - y0 - 0.25)
        P.ding(lambda: trog(1.0, 0.4, 0.35), x1 - 0.3, y0 + 0.3, 90)
        P.fleck((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 'fleck')
    P.ding(lambda: heuhaufen(0.8, 1.3), -1.15, -0.15 if L == 1 else -0.0 if L == 2 else -1.25)
    P.spot('hirte', *hirte)


# ---------------------------------------------------------------- Hafen (am Ufer; vier Richtungen zum Wasser)
HROT = {'yp': 0, 'xp': 90, 'ym': 180, 'xm': 270}


def hg(P, u, v):
    """Hafen lokal (u längs des Ufers, v zum Wasser hin, je Felder ab Platzmitte) → Spielfelder für die Richtung."""
    r = HROT[P.richtung]
    return (u, v) if r == 0 else (v, -u) if r == 90 else (-u, -v) if r == 180 else (-v, u)


def boot(lang=3.2, breit=1.1, kiel_oben=False):
    """Kleines Fischerboot (Klinker), längs lokal x; kiel_oben: kieloben am Ufer."""
    M = Mesh('boot'); n = 8
    def sp(t): return (t * lang / 2, (1 - t * t) ** 0.6 * breit / 2)
    pts = [sp(-1 + 2 * k / n) for k in range(n + 1)]
    h = 0.55
    for sgn in (-1, 1):
        for k in range(n):
            (x0, y0), (x1, y1) = pts[k], pts[k + 1]
            q = [(x0, sgn * y0 * 0.6, 0.0), (x1, sgn * y1 * 0.6, 0.0), (x1, sgn * y1, h), (x0, sgn * y0, h)]
            if kiel_oben: q = [(x, y, h - z) for x, y, z in q]
            M.quad(q, [(0, 0), (1, 0), (1, 1), (0, 1)], 'holz')
    if not kiel_oben:
        box(M, 0, 0, 0.25, 0.25, breit * 0.8, 0.05, 'balken'); box(M, -lang * 0.25, 0, 0.25, 0.25, breit * 0.75, 0.05, 'balken')
    M.done(solid=0.04)


def steg(v0, v1, u=0.0, breit=1.3, z=0.65, pfahl_m='pfahl'):
    """Bootssteg (lokal: längs −y, also zum Wasser hin, von v0 bis v1 Metern): Pfähle, Joche, Bohlen."""
    M = Mesh('steg')
    n = max(2, int((v1 - v0) / 1.3))
    for i in range(n + 1):
        y = -(v0 + (v1 - v0) * i / n)
        for sx in (-1, 1):
            pfahl(M, u + sx * breit / 2, y, 0.11, z + 0.25, spitze=0, n=7, m=pfahl_m)
        box(M, u, y, z - 0.18, breit + 0.3, 0.14, 0.14, 'balken')
    k = 0; y = -v0
    while y > -v1:
        box(M, u, y - 0.12, z - 0.04, breit + 0.1, 0.22, 0.06, 'holz' if k % 3 else 'balken'); y -= 0.25; k += 1
    M.done()


def netzgestell(L=2.4):
    M = Mesh('netz')
    for x in (-L / 2, L / 2): box(M, x, 0, 0, 0.08, 0.08, 1.7, 'balken')
    balken(M, (-L / 2, 0, 1.65), (L / 2, 0, 1.65), 0.05, 'holz')
    for i in range(5):
        x = -L / 2 + 0.2 + i * (L - 0.4) / 4
        M.quad([(x - 0.22, 0.01, 1.62), (x + 0.22, 0.01, 1.62), (x + 0.26, 0.01, 0.55 + 0.1 * (i % 2)), (x - 0.26, 0.01, 0.55)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'leinen2')
    M.done()


def kran(h=4.2):
    """Hafenkran: drehbarer Mast mit Ausleger, Seil und Last (Fass), unten die Haspel."""
    M = Mesh('kran')
    box(M, 0, 0, 0, 0.3, 0.3, h, 'balken')
    for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1)): balken(M, (sx * 0.9, sy * 0.9, 0), (0, 0, 1.3), 0.12, 'balken')
    balken(M, (0, 0.6, h - 0.6), (0, -2.0, h + 0.2), 0.14, 'balken')
    balken(M, (0, 0, h), (0, -1.5, h + 0.05), 0.06, 'balken')
    balken(M, (0, -1.95, h + 0.15), (0, -1.95, 1.6), 0.025, 'leinen2')
    liegend(M, (-0.5, 0.45, 0.8), (0.5, 0.45, 0.8), 0.14, 'holz')
    M.done()
    zyl(0, -1.95, 1.0, 0.27, 0.6, 'holz', r1=0.25, n=12)


def hafen(P):
    """Hafen am Ufer. Lokal: u längs des Ufers, v zum Wasser (der Platz endet bei v = 1,5, dahinter Wasser)."""
    L = P.L; R0 = HROT[P.richtung]
    def at(u, v): return hg(P, u, v)
    def put(fn, u, v, rot=0, rect=None, haus=False, spec=None, extra=None):
        gx, gy = at(u, v)
        if haus: return P.haus(spec, gx, gy, (R0 + rot) % 360, extra)
        r = None
        if rect: r = rect if (R0 + rot) % 180 == 0 else [rect[1], rect[0]]
        return P.ding(fn, gx, gy, R0 + rot, rect=r)
    T_ = T
    # Ufer: Kies, Netze, Körbe
    P.fleck(*at(0.0, 1.05), *((2.9, 0.9) if R0 % 180 == 0 else (0.9, 2.9)), 'fleck_hell')
    if L == 1:
        put(None, -0.75, -0.65, 0, haus=True, spec=dict(L=3.2, D=2.6, H=2.0, wall='flechtwerk', roof='stroh', pitch=50, over=0.45, thick=0.3, rauch='stroh', fenster=[], tuerx=0.5, fenster_seite=[]))
        put(lambda: steg(1.5 * T_ - 0.6, 3.8 * T_, 0.0, 1.2, 0.55), 0.25, 0.0)
        put(lambda: boot(3.0, 1.0), 0.95, 2.2, 90)
        put(lambda: boot(2.8, 0.95, True), -0.9, 0.85, 10)
        put(lambda: netzgestell(2.2), 0.85, -0.7, 0)
        put(lambda: (korb(0, 0, 'stockfisch'), korb(0.5, 0.2, 'stockfisch'), fass(0.2, -0.5)), 0.6, 0.75)
        boote = [(-1.1, 3.4), (1.8, 4.2)]; kogge = None
    elif L == 2:
        put(None, -0.55, -0.75, 0, haus=True, spec=dict(L=4.8, D=3.2, H=2.6, wall='brett', roof='schindel', pitch=48, over=0.4, tuer=False, tor_giebel=None, fenster=[],
                                                         fenster_seite=[], kram=False), extra=lambda s_, r: stalltueren([0.6], s_['D'], 1.6, 2.1))
        put(None, 1.0, -0.95, 90, haus=True, spec=dict(L=2.6, D=2.4, H=2.0, wall='flechtwerk', roof='stroh', pitch=50, over=0.4, rauch='stroh', fenster=[], tuerx=0.3, fenster_seite=[]))
        # Kai aus Holz längs des Ufers und ein langer Steg
        def kai():
            M = Mesh('kai')
            for i in range(9):
                x = -4.6 + i * 1.15
                pfahl(M, x, -1.5 * T_ - 0.15, 0.12, 0.95, spitze=0, n=7, m='pfahl')
            box(M, 0, -1.5 * T_ + 0.55, 0.62, 9.6, 1.6, 0.12, 'holz')
            for i in range(20): box(M, -4.75 + i * 0.5, -1.5 * T_ + 0.55, 0.74, 0.04, 1.62, 0.02, 'balken')
            M.done()
        put(kai, 0.0, 0.0)
        put(lambda: steg(1.5 * T_ + 0.2, 4.2 * T_, 0.0, 1.5, 0.7), 0.05, 0.0)
        put(lambda: kran(4.0), 0.95, 1.3, 0)
        put(lambda: (fass(0, 0), fass(0.6, 0.1), fass(0.3, 0.55), kiste(0.6, 0.5)), -0.95, 1.1)
        put(lambda: boot(3.0, 1.0), -0.6, 2.6, 90)
        put(lambda: netzgestell(2.0), -1.25, 0.35, 90)
        boote = [(-1.4, 3.6), (1.9, 4.4)]; kogge = (1.05, 2.9)
    else:
        put(None, -0.45, -0.8, 0, haus=True, spec=dict(L=5.8, D=3.6, H=3.4, wall='bruchstein', roof='steinplatten', pitch=45, over=0.3, thick=0.18, tuer=False,
                                                        fenster=[], fenster_seite=[], kram=False), extra=lambda s_, r: (stalltueren([-1.2, 1.2], s_['D'], 1.7, 2.3), ladeluke(5.8, 2.4, 0.9, 0.9, False)))
        def kai():
            M = Mesh('kai')
            box(M, 0, -1.5 * T_ + 0.45, -0.3, 9.8, 1.5, 1.2, 'quader')
            box(M, 0, -1.5 * T_ - 0.25, 0.85, 9.8, 0.16, 0.12, 'kalkstein')
            for i in range(5):
                zyl(-4.0 + i * 2.0, -1.5 * T_ - 0.05, 0.9, 0.12, 0.35, 'balken', n=10)
            # Mole aus Stein ins Wasser
            box(M, 0.2, -(1.5 * T_ + 4.6), -0.3, 2.2, 8.0, 1.1, 'quader')
            box(M, 0.2, -(1.5 * T_ + 8.4), -0.3, 3.0, 1.6, 1.25, 'quader')
            M.done()
            for i in range(4): zyl(1.15, -(1.5 * T_ + 1.5 + i * 2.0), 0.8, 0.12, 0.35, 'balken', n=10)
        put(kai, 0.0, 0.0)
        put(lambda: kran(4.6), 1.05, 1.25, 0)
        put(lambda: (fass(0, 0), fass(0.6, 0.1), fass(0.3, 0.55), kiste(0.6, 0.5), sack(0.9, -0.3), sack(1.2, 0.1)), -1.0, 1.05)
        put(lambda: boot(3.0, 1.0), -0.75, 2.4, 90)
        put(lambda: boot(3.2, 1.0), -1.2, 2.9, 80)
        boote = [(-1.5, 3.8), (1.9, 4.6), (2.6, 3.4)]; kogge = (1.2, 3.1)
    for u, v in boote: P.spot('boot', *at(u, v))
    if kogge: P.spot('kogge', *at(*kogge))


SZENEN = {}
for _nm, _fn, _gr in (('rittersaal', rittersaal, (2, 3)), ('unterkunft', unterkunft, (2, 3)), ('schmiede', schmiede, (2, 3)), ('stall', stall, (2, 3)),
                      ('kapelle', kapelle, (2, 3)), ('hospiz', hospiz, (2, 3)), ('markt', markt, (2, 3)), ('wachturm', wachturm, (2, 3)),
                      ('holzfaeller', holzfaeller, (3,)), ('steinbruch', steinbruch, (3,)), ('felder', felder, (3,)), ('schafzucht', schafzucht, (3,))):
    for _s in _gr:
        for _L in (1, 2, 3):
            SZENEN[f"{_nm}{'_hof' if _s == 2 else ''}_{_L}"] = (_fn, _s, _L)
for _L in (1, 2, 3):
    for _r in HROT: SZENEN[f'hafen_{_L}_{_r}'] = (hafen, 3, _L)


# ---------------------------------------------------------------- Rendern
def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'eigen_neu.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {'bilder': {}, 'plaetze': {}}
    wahl = list(SZENEN) if WAHL == 'alle' else [n for n in SZENEN if any(n == w or n.startswith(w + '_') for w in WAHL.split(','))]
    for name in wahl:
        if NUR and name not in NUR: continue
        fn, size, L = SZENEN[name]
        vs = list(VARIANTEN)
        if name.startswith('felder') and 'heil' in vs: vs += ['fruehling', 'herbst']
        if name.startswith('hafen'): vs = [v for v in vs if not (v.startswith('schaden') and v.endswith('winter'))]
        for var in vs:
            winter = var.endswith('winter')
            st = 2 if 'schaden_2' in var else 1 if 'schaden_1' in var else 0
            saison = var if var in ('fruehling', 'herbst') else ('winter' if winter else 'sommer')
            bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
            H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
            P = Platz(name, size, L, st, winter, saison)
            fn(P)
            P.schaden()
            obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
            if winter: B.schnee(obs)
            cell = 760 if size == 3 else 560
            zm = (cell / 2 - (size * 48 + 40)) / (math.cos(math.radians(30)) * PXM)
            # Der Hafen reicht mit Steg und Mole weit ins Wasser (in jeder Richtung): größeres Bild, Platz in der Mitte
            if name.startswith('hafen'): cell, zm = 1200, 0.6
            sc, cam = B.szene(cell, zm)
            sc.cycles.samples = SAMPLES
            bpy.context.view_layer.update()
            def px(v):
                fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
            key = name + ('_schaden_%d' % st if st else '') + ('_winter' if winter else '') + (('_' + saison) if saison in ('fruehling', 'herbst') else '')
            sc.render.filepath = os.path.join(OUT, key + '.png')
            bpy.ops.render.render(write_still=True)
            vorn = [o for o in P.vorn if lebt(o)]
            if vorn:
                for o in sc.objects:
                    if o.type == 'MESH' and o not in vorn: o.is_holdout = True
                    if o.type == 'MESH' and o.is_shadow_catcher: o.hide_render = True
                sc.render.filepath = os.path.join(OUT, key + '_vorn.png')
                bpy.ops.render.render(write_still=True)
            fuss = px((0, 0, 0))
            meta['bilder'][key] = {'fuss': fuss, 'zelle': cell, 'vorn': bool(vorn), 'platz': name,
                                   'feuer': [[round((p_[0] - fuss[0]) / K, 1), round((p_[1] - fuss[1]) / K, 1)] for p_ in (px(tuple(f)) for f in P.feuer)]}
            if not st and not winter and saison == 'sommer':
                sp = {}
                for k_, lst in P.spots.items():
                    sp[k_] = []
                    for s_ in lst:
                        a = px(tuple(Gp(s_['x'], s_['y'], 0))); b = px(tuple(Gp(s_['x'], s_['y'], s_['zm'])))
                        sp[k_].append([s_['x'], s_['y'], round((a[1] - b[1]) / K, 1)])
                meta['plaetze'][name] = {'r': P.rects, 'p': P.pens, 's': sp}
            json.dump(meta, open(jp, 'w'), indent=1)
            print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
