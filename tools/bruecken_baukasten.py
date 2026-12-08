# Breite Brücken für Wege und Straßen in Blender (statt der schmalen gemalten Holzstege): eine Kachel (3,3 m) im Bild
# deckt genau eine Kachel im Spiel, Kamera, Sonne und Maßstab wie bei den Häusern und Kais (tools/kai_baukasten.py).
# Die Fahrbahn ist so breit wie die Landstraßen des Spiels (gut 2,5 m), sodass ein Karren darüber passt.
#
#   holz   Jochbrücke um 1190: in der Mitte jeder Kachel ein Joch aus vier Rammpfählen mit Holm und Kreuzstreben,
#          darüber Streckbalken und quer gelegte Bohlen, ein Geländer aus Pfosten, Holm und Knieholz
#   stein  Bogenbrücke: je Kachel ein Rundbogen aus Keilsteinen zwischen zwei halben Pfeilern mit Vorkopf gegen die
#          Strömung, Brüstung mit Deckplatten, Fahrbahn gepflastert
#
# Teile je Art a, jedes mit Winterbild:
#   bruecke_<a>_x, _y                 gerade, längs Spiel x oder y
#   bruecke_<a>_ecke_nw_no, _nw_sw, _so_no, _so_sw   Ecke mit Anschlüssen nach Spiel −x (nw), −y (no), +x (so), +y (sw)
#
#   /opt/blender-venv/bin/python tools/bruecken_baukasten.py -- <ausgabe-ordner> alle [--nur holz_x] [--samples 20]
#     [--winter 1] [--leben 1] [--weiter 1] [--probe 1]
# Packen wie die Häuser (P5 'haus_bruecke_<a>_<teil>'):
#   python3 -I tools/haus_packen.py <ausgabe-ordner> assets/baukasten --render src/render.js
# Ursprung: Mitte der Kachel, Boden der Ufer z = 0; die Fahrbahn liegt ein wenig höher (DECK), das Wasser bei z = −D.
# Spiel +x ist Blender +x, Spiel +y ist Blender −y.
import bpy, sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eigen_baukasten as E
import leben as LB
import kai_baukasten as KB
from mathutils import Vector

B, H = E.B, E.H
OUT, WAHL, opt = H.OUT, H.WHICH, H.opt
SAMPLES = int(opt.get('samples', 20))
NUR = set(opt['nur'].split(',')) if opt.get('nur') else None
WINTER = opt.get('winter', '1') != '0'
LEBEN = opt.get('leben', '1') != '0'
HELL = float(opt.get('hell', 1.0))
PATINA = float(opt.get('patina', 0.55))
Mesh, box, zyl = H.Mesh, H.box, H.zyl
balken = B.balken
os.makedirs(OUT, exist_ok=True)
h = 1.65          # halbe Kachel
D = 1.6           # vom Ufer bis zur Wasserlinie
DECK = 0.28       # Oberkante der Fahrbahn über dem Ufer (im Spiel liegt der Weg auf der Brücke 4 Weltpixel höher)

ARTEN = ('holz', 'stein')
# Teil -> Anschlüsse in Blender-Richtungen
TEILE = {'x': ('-x', '+x'), 'y': ('+y', '-y'), 'ecke_nw_no': ('-x', '+y'), 'ecke_nw_sw': ('-x', '-y'),
         'ecke_so_no': ('+x', '+y'), 'ecke_so_sw': ('+x', '-y')}
RICHT = {'+x': (1, 0), '-x': (-1, 0), '+y': (0, 1), '-y': (0, -1)}


# ---------------------------------------------------------------- Grundriss: Fahrbahn und Geländerlinien
def flaechen(arme, c):
    """Rechtecke der Fahrbahn (x0, x1, y0, y1): das Mittelstück ±c und je Anschluss ein Arm bis zum Kachelrand."""
    r = [(-c, c, -c, c)]
    for a in arme:
        dx, dy = RICHT[a]
        if dx: r.append((c, h, -c, c) if dx > 0 else (-h, -c, -c, c))
        else: r.append((-c, c, c, h) if dy > 0 else (-c, c, -h, -c))
    return r


def gelaender(arme, c):
    """Geländerlinien als Strecken ((x0, y0), (x1, y1), außen); zusammenhängende Stücke einer Linie werden verbunden."""
    seg = {}
    def add(achse, wert, a, b, aussen):
        seg.setdefault((achse, round(wert, 4), aussen), []).append((min(a, b), max(a, b)))
    for d in ('+x', '-x', '+y', '-y'):
        dx, dy = RICHT[d]
        if d in arme:
            # die beiden Längskanten des Arms
            for s in (-1, 1):
                if dx: add('x', s * c, c * dx, h * dx, (0, s))
                else: add('y', s * c, c * dy, h * dy, (s, 0))
        else:
            # die offene Seite des Mittelstücks
            if dx: add('y', dx * c, -c, c, (dx, 0))
            else: add('x', dy * c, -c, c, (0, dy))
    linien = []
    for (achse, wert, aussen), iv in seg.items():
        iv.sort(); cur = list(iv[0])
        for a, b in iv[1:]:
            if a <= cur[1] + 1e-3: cur[1] = max(cur[1], b)
            else: linien.append((achse, wert, cur[0], cur[1], aussen)); cur = [a, b]
        linien.append((achse, wert, cur[0], cur[1], aussen))
    return linien


def punkt(achse, wert, t):
    return (t, wert) if achse == 'x' else (wert, t)


# ---------------------------------------------------------------- Flächen mit Außenseite
def flaeche(M, pts, m, aussen, uv=None):
    """Vieleck; die Reihenfolge wird so gewählt, dass die Fläche nach aussen (Vektor) zeigt (wichtig für Schnee und
    Patina, die nach der Flächenrichtung gehen)."""
    a, b_, c_ = (Vector(p) for p in pts[:3])
    n = (b_ - a).cross(c_ - a)
    if n.dot(Vector(aussen)) < 0: pts = list(reversed(pts)); uv = list(reversed(uv)) if uv else None
    if uv is None:
        senk = abs(n.z) < 0.5 * n.length
        uv = [((p[0] + p[1]) * 0.7, p[2]) if senk else (p[0], p[1]) for p in pts]
    M.quad([tuple(p) for p in pts], uv, m)


# ---------------------------------------------------------------- Holzbrücke
def deckrechtecke(arme, c, gerade):
    """Bohlenfelder (x0, x1, y0, y1, Laufrichtung): gerade ein Feld über die ganze Kachel, bei der Ecke Mitte und Arme."""
    if gerade: return [(-h, h, -c, c, 'x')]
    r = [(-c, c, -c, c, 'x')]
    for a in arme:
        dx, dy = RICHT[a]
        if dx: r.append((c, h, -c, c, 'x') if dx > 0 else (-h, -c, -c, c, 'x'))
        else: r.append((-c, c, c, h, 'y') if dy > 0 else (-c, c, -h, -c, 'y'))
    return r


def holz(arme, rng, gerade):
    c = 1.32
    M = Mesh('bruecke')
    # Bohlen quer zur Fahrtrichtung
    for (x0, x1, y0, y1, lauf) in deckrechtecke(arme, c + 0.08, gerade):
        a0, a1, b0, b1 = (x0, x1, y0, y1) if lauf == 'x' else (y0, y1, x0, x1)
        t = a0
        while t < a1 - 0.02:
            w = min(rng.uniform(0.24, 0.31), a1 - t)
            dz = rng.uniform(-0.012, 0.012)
            lang = (b1 - b0) + rng.uniform(-0.05, 0.03)
            mb = (b0 + b1) / 2 + rng.uniform(-0.03, 0.03)
            if lauf == 'x': box(M, t + w / 2, mb, DECK - 0.075 + dz, w - 0.022, lang, 0.075, 'brett')
            else: box(M, mb, t + w / 2, DECK - 0.075 + dz, lang, w - 0.022, 0.075, 'brett')
            t += w
    # Streckbalken unter den Bohlen: längs x über Mitte und x-Arme, längs y nur unter den y-Armen
    xa = -h if ('-x' in arme or gerade) else -c
    xb = h if ('+x' in arme or gerade) else c
    for y in (-1.12, -0.38, 0.38, 1.12): balken(M, (xa, y, DECK - 0.17), (xb, y, DECK - 0.17), 0.18, 'balken')
    if not gerade:
        for a in arme:
            dy = RICHT[a][1]
            if dy:
                for x in (-1.12, -0.38, 0.38, 1.12): balken(M, (x, dy * c, DECK - 0.17), (x, dy * h, DECK - 0.17), 0.18, 'balken')
    # Joche: in der Mitte der Kachel quer zur Fahrtrichtung (bei der Ecke zwei über Kreuz)
    for quer in (('y',) if gerade else ('y', 'x')):
        q = (lambda s: (0.0, s)) if quer == 'y' else (lambda s: (s, 0.0))
        a, b = q(-1.48), q(1.48)
        balken(M, (a[0], a[1], DECK - 0.37), (b[0], b[1], DECK - 0.37), 0.22, 'balken')
        for s in (-1.25, -0.45, 0.45, 1.25):
            p = q(s)
            zyl(p[0] + rng.uniform(-0.03, 0.03), p[1], -D - 0.35, 0.13, D + 0.35 + DECK - 0.48, 'pfahl', n=10)
        # Kreuzstreben zwischen den Pfählen
        for s0, s1 in ((-1.25, -0.45), (0.45, 1.25), (-0.45, 0.45)):
            p0, p1 = q(s0), q(s1)
            balken(M, (p0[0], p0[1], -D + 0.15), (p1[0], p1[1], DECK - 0.52), 0.09, 'balken')
        # Eisbrecher: schräger Pfahl stromauf vor dem Joch
        p = q(-1.25)
        o = (0.0, -0.75) if quer == 'y' else (-0.75, 0.0)
        balken(M, (p[0] + o[0], p[1] + o[1], -D - 0.1), (p[0], p[1], DECK - 0.55), 0.14, 'pfahl')
    # Geländer: Saumbalken, Pfosten, Holm und Mittelriegel (wo zwei Linien sich treffen, nur ein Pfosten)
    pfosten = set()
    for achse, wert, t0, t1, aussen in gelaender(arme, c):
        L = t1 - t0
        n = max(1, math.ceil(L / 1.15 - 0.05))
        a, b = punkt(achse, wert, t0), punkt(achse, wert, t1)
        balken(M, (a[0], a[1], DECK + 0.07), (b[0], b[1], DECK + 0.07), 0.14, 'balken')
        balken(M, (a[0], a[1], DECK + 0.98), (b[0], b[1], DECK + 0.98), 0.12, 'balken')
        balken(M, (a[0], a[1], DECK + 0.56), (b[0], b[1], DECK + 0.56), 0.075, 'balken')
        for k in range(n + 1):
            p = punkt(achse, wert, t0 + L * k / n)
            if (round(p[0], 2), round(p[1], 2)) in pfosten: continue
            pfosten.add((round(p[0], 2), round(p[1], 2)))
            box(M, p[0], p[1], DECK, 0.15, 0.15, 1.06, 'balken')
    M.done()


# ---------------------------------------------------------------- Steinbrücke
def stein(arme, rng, gerade):
    c = 1.31            # Innenkante der Brüstung
    b = h               # Außenkante
    r, zs = 1.12, -1.22
    ztop = DECK - 0.12
    zu = -D - 0.2
    n = 14
    bogen = [(r * math.cos(math.pi - math.pi * k / n), zs + r * math.sin(math.pi * k / n)) for k in range(n + 1)]
    M = Mesh('bruecke')
    if gerade:
        # gebaut längs x: Stirnwände vorn (y = −b) und hinten (y = +b), je mit Rundbogen
        for y, sy in ((-b, -1), (b, 1)):
            au = (0, sy, 0)
            flaeche(M, [(-h, y, zu), (-r, y, zu), (-r, y, ztop), (-h, y, ztop)], 'bruchstein', au)
            flaeche(M, [(r, y, zu), (h, y, zu), (h, y, ztop), (r, y, ztop)], 'bruchstein', au)
            for k in range(n):
                (ax, az), (bx, bz) = bogen[k], bogen[k + 1]
                flaeche(M, [(ax, y, az), (bx, y, bz), (bx, y, ztop), (ax, y, ztop)], 'bruchstein', au)
            # Keilsteine um den Bogen, ein wenig vor der Wand
            yv = y + sy * 0.035
            for k in range(15):
                a0, a1 = math.pi - math.pi * k / 15, math.pi - math.pi * (k + 1) / 15
                ra = r + 0.3 + (0.04 if k % 2 else 0)
                pts = [(r * math.cos(a0), yv, zs + r * math.sin(a0)), (r * math.cos(a1), yv, zs + r * math.sin(a1)),
                       (ra * math.cos(a1), yv, zs + ra * math.sin(a1)), (ra * math.cos(a0), yv, zs + ra * math.sin(a0))]
                flaeche(M, pts, 'quader', au)
        # Leibung des Bogens, nach innen zur Bogenmitte
        for k in range(n):
            (ax, az), (bx, bz) = bogen[k], bogen[k + 1]
            mx, mz = (ax + bx) / 2, (az + bz) / 2
            flaeche(M, [(ax, -b, az), (ax, b, az), (bx, b, bz), (bx, -b, bz)], 'quader', (-mx, 0, zs - mz))
        # Pfeiler innen (unter dem Bogen sichtbar)
        for s in (-1, 1):
            xs = s * r
            flaeche(M, [(xs, -b, zu), (xs, b, zu), (xs, b, zs), (xs, -b, zs)], 'bruchstein', (-s, 0, 0))
        # Pfeilervorköpfe gegen die Strömung (halb je Kachel, der Nachbar ergänzt die andere Hälfte)
        z1 = zs + 0.2
        for s in (-1, 1):
            xe = s * h
            for yy, sy in ((-b, -1), (b, 1)):
                sp = (xe, yy + sy * 0.62)
                fu = (xe - s * 0.5, yy)
                flaeche(M, [(fu[0], fu[1], zu), (sp[0], sp[1], zu), (sp[0], sp[1], z1), (fu[0], fu[1], z1)], 'quader', (-s * 0.6, sy, 0))
                flaeche(M, [(xe, yy, zu), (xe, sp[1], zu), (xe, sp[1], z1), (xe, yy, z1 + 0.42)], 'quader', (s, 0, 0))
                flaeche(M, [(fu[0], fu[1], z1), (sp[0], sp[1], z1), (xe, yy, z1 + 0.42)], 'quader', (0, 0, 1))
    else:
        # Ecke: ein voller Pfeiler unter der Fahrbahn, ohne Bogen
        for (x0, x1, y0, y1) in flaechen(arme, b):
            if x1 - x0 > 1e-3 and y1 - y0 > 1e-3: box(M, (x0 + x1) / 2, (y0 + y1) / 2, zu, x1 - x0, y1 - y0, ztop - zu, 'bruchstein')
    # Fahrbahn: Pflaster aus Feldsteinen zwischen den Brüstungen
    for (x0, x1, y0, y1) in flaechen(arme, c):
        box(M, (x0 + x1) / 2, (y0 + y1) / 2, ztop, x1 - x0, y1 - y0, DECK - ztop, 'granit')
    # Brüstung mit Deckplatten
    t = b - c
    for achse, wert, t0, t1, aussen in gelaender(arme, c):
        ox, oy = aussen
        mx, my = punkt(achse, wert, (t0 + t1) / 2)
        mx, my = mx + ox * t / 2, my + oy * t / 2
        L = t1 - t0
        # an den Enden um die halbe Mauerstärke verlängern, damit sich die Brüstungen an den Ecken treffen
        lx, ly = (L + t, t) if achse == 'x' else (t, L + t)
        box(M, mx, my, ztop, lx, ly, DECK - ztop + 0.62, 'bruchstein')
        tt = t0 - t / 2
        while tt < t1 + t / 2 - 0.05:
            l = min(rng.uniform(0.7, 1.0), t1 + t / 2 - tt)
            p = punkt(achse, wert, tt + l / 2)
            px_, py_ = p[0] + ox * t / 2, p[1] + oy * t / 2
            sx, sy = (l - 0.02, t + 0.08) if achse == 'x' else (t + 0.08, l - 0.02)
            box(M, px_, py_, DECK + 0.62, sx, sy, 0.12 + rng.uniform(-0.01, 0.01), 'kalkstein')
            tt += l
    M.done()


# ---------------------------------------------------------------- Bau und Bild
def bauen(art, teil, rng):
    vor = set(bpy.data.objects.keys())
    arme = TEILE[teil]
    gerade = teil in ('x', 'y')
    # die gerade Brücke längs y ist die längs x um 90° gedreht
    (holz if art == 'holz' else stein)(('-x', '+x') if teil == 'y' else arme, rng, gerade)
    obs = KB.neu_seit(vor)
    if teil == 'y': KB.drehen(obs, 90)
    return obs


def main():
    from bpy_extras.object_utils import world_to_camera_view
    jp = os.path.join(OUT, 'haeuser.json')
    meta = json.load(open(jp)) if os.path.exists(jp) else {}
    arten = list(ARTEN) if WAHL == 'alle' else WAHL.split(',')
    for art in arten:
        for teil in TEILE:
            name = f'{art}_{teil}'
            if NUR and name not in NUR: continue
            for winter in ([False, True] if WINTER else [False]):
                key = 'bruecke_' + name + ('_winter' if winter else '')
                if opt.get('weiter') and key in meta and os.path.exists(os.path.join(OUT, key + '.png')): continue
                bpy.ops.wm.read_factory_settings(use_empty=True); H.MATS.clear()
                H.TINT[0] = H.TINT[1] = H.TINT[2] = 1.0
                rng = random.Random(sum(map(ord, name)) * 11 + 5)
                obs = bauen(art, teil, rng)
                bau = [o for o in obs if o.type == 'MESH']
                if LEBEN:
                    LB.patina(bau, 'atlantik' if art == 'stein' else 'nord', boden=-D, staerke=PATINA, seed=sum(map(ord, name)))
                    KB.nass(bau, -D)
                if winter: B.schnee(bau)
                cell = 360
                sc, cam = B.szene(cell, -0.45)
                # Kein Schattenfänger: Boden und Wasser kommen vom Spiel
                for o in list(sc.objects):
                    if getattr(o, 'is_shadow_catcher', False): bpy.data.objects.remove(o, do_unlink=True)
                sc.cycles.samples = SAMPLES
                sc.view_settings.exposure = HELL
                bpy.context.view_layer.update()
                def px(v):
                    fx, fy, _ = world_to_camera_view(sc, cam, Vector(v))
                    return [round(fx * cell, 1), round((1 - fy) * cell, 1)]
                sc.render.filepath = os.path.join(OUT, key + '.png')
                if opt.get('probe'): print('gebaut', key, len(bau), flush=True); continue
                bpy.ops.render.render(write_still=True)
                meta[key] = {'fusspunkt': px((0, 0, 0)), 'zelle': cell, 'pxm': E.PXM, 'grund': [2 * h, 2 * h], 'hoehe': 0.8, 'rauch': None,
                             'ecken': [px((-h, -h, 0)), px((h, -h, 0)), px((h, h, 0)), px((-h, h, 0))]}
                json.dump(meta, open(jp, 'w'), indent=1)
                print('fertig', key, flush=True)


if __name__ == '__main__':
    main()
