# Helme um 1190 als einfache Modelle für tools/sprites.py --helm (Ursprung unten, Gesicht nach -Y, im Maß des Kopfes:
# 0,25 breit, 0,32 hoch; z = 0 liegt kurz über dem Kinn, z = 0,32 knapp über dem Scheitel, die Stirn bei z ≈ 0,19).
#   nasal       normannischer Kegelhelm mit Stirnreif und Nasenschutz (England, Normandie, Frankreich, Sizilien)
#   spangen     Spangenhelm: runde Glocke aus Segmenten, Spangen und Reif aus Messing, Nasenschutz (Norden, Reich, Polen)
#   topf        früher Topfhelm um 1190–1200: zylindrisch, flach gewölbter Deckel, Gesichtsplatte mit Sehschlitzen,
#               Verstärkungskreuz und Luftlöchern (Ritter)
#   spitz       hoher Spitzhelm mit Knauf und Nasenschutz (Ungarn, Osten)
#   turban      runder Helm mit kleiner Spitze, um den Rand ein Turban aus Leinen (Almohaden, Sarazenen)
# Kopfbedeckungen ohne Eisen für die Trachten (tools/ruestung_teile.py, Trachten):
#   wollmuetze  runde Filz- oder Wollmütze, die Spitze leicht nach vorn gekippt (Norden, Skandinavien)
#   pelzmuetze  Mütze mit breitem Pelzrand und Stoffkappe (früher Ungarn und Polen, nicht mehr im Spiel)
#   kolpak      Polen: runde Kappe aus sechs Tuchbahnen mit Knopf, hochgeschlagener Rand aus zottigem dunklem Pelz
#   sueveg      Ungarn: hohe Filzmütze, nach oben schmaler, die Kuppe leicht nach hinten, mit Filzrand
#   turban_zivil  Turban aus weißem Leinen, mehrfach gewickelt, ohne Helm darunter (al-Andalus, muslimisches Sizilien)
#   kaeppchen   kleines weißes Käppchen (al-Andalus: Turbane trugen dort vor allem Gelehrte und Richter)
# Aufruf: /opt/blender-venv/bin/python tools/helme.py -- <ausgabe-ordner> [name ...]
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = args[0]; WANT = set(args[1:])
os.makedirs(OUT, exist_ok=True)

def mat(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
EISEN = lambda: mat('eisen', (0.20, 0.20, 0.21), 0.42, 0.85)
STAHL = lambda: mat('stahl', (0.42, 0.43, 0.45), 0.38, 0.85)
MESSING = lambda: mat('messing', (0.55, 0.38, 0.16), 0.4, 0.9)
DUNKEL = lambda: mat('dunkel', (0.01, 0.01, 0.01), 1.0, 0.0)
LEINEN = lambda: mat('leinen', (0.78, 0.75, 0.66), 0.9, 0.0)
TOPF = lambda: mat('topfeisen', (0.13, 0.13, 0.14), 0.62, 0.6)
FILZ = lambda: mat('filz', (0.13, 0.11, 0.09), 0.95, 0.0)
PELZ = lambda: mat('pelz', (0.30, 0.20, 0.11), 1.0, 0.0)
WEISS = lambda: mat('weissleinen', (0.86, 0.84, 0.78), 0.9, 0.0)
KAPPE = lambda: mat('kappe', (0.26, 0.07, 0.05), 0.85, 0.0)
def lin(r, g, b): return tuple((c / 255) ** 2.2 for c in (r, g, b))   # sRGB 0…255 -> linear (Blender)
PELZ_DUNKEL = lambda: mat('pelz_dunkel', lin(96, 66, 40), 1.0, 0.0)
TUCH_ROT = lambda: mat('tuch_rot', lin(148, 38, 26), 0.85, 0.0)
FILZ_DUNKEL = lambda: mat('filz_dunkel', lin(52, 42, 34), 0.95, 0.0)
FILZ_RAND = lambda: mat('filz_rand', lin(36, 29, 24), 0.95, 0.0)
PELZ_TIEF = lambda: mat('pelz_tief', lin(52, 34, 20), 1.0, 0.0)
PELZ_SPITZE = lambda: mat('pelz_spitze', lin(128, 96, 62), 1.0, 0.0)
TUCH_NAHT = lambda: mat('tuch_naht', lin(78, 20, 16), 0.85, 0.0)

RX, RY = 0.122, 0.132          # Halbachsen des Kopfes am Stirnreif (breit, tief)

def obj(bm, m, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o

def drehkoerper(profil, m, name, n=40, dy=0.0, spitze=None, deckel=False):
    """profil: [(z, faktor)] von unten nach oben; Ringe als Ellipsen RX·f × RY·f; spitze: Punkt (y, z) für die Spitze."""
    bm = bmesh.new(); ringe = []
    for z, f in profil:
        ringe.append([bm.verts.new((RX * f * math.cos(2 * math.pi * i / n), RY * f * math.sin(2 * math.pi * i / n) + dy, z)) for i in range(n)])
    for a, b in zip(ringe, ringe[1:]):
        for i in range(n): bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    if spitze:
        t = bm.verts.new((0, spitze[0], spitze[1]))
        for i in range(n): bm.faces.new([ringe[-1][i], ringe[-1][(i + 1) % n], t])
    elif deckel:
        bm.faces.new(ringe[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(bm, m, name)

def ring(z0, z1, f, m, name, n=40, dy=0.0, dicke=1.04):
    return drehkoerper([(z0, f * dicke), (z1, f * dicke)], m, name, n, dy)

def kasten(sx, sy, sz, loc, m, name):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * sx + loc[0], v.co.y * sy + loc[1], v.co.z * sz + loc[2]))
    o = obj(bm, m, name)
    for p in o.data.polygons: p.use_smooth = False
    return o

def nase(z0, z1, m, breite=0.022):
    # Nasenschutz: schmaler Streifen vorn, unten etwas breiter
    y = -RY * 1.06
    return kasten(breite, 0.008, z1 - z0, (0, y, (z0 + z1) / 2), m, 'nase')

def niete(x, y, z, m):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=4, radius=0.006)
    for v in bm.verts: v.co += Vector((x, y, z))
    return obj(bm, m, 'niete')

def nieten_reif(z, f, m, k=10):
    for i in range(k):
        a = 2 * math.pi * (i + 0.5) / k
        niete(RX * f * 1.06 * math.cos(a), RY * f * 1.06 * math.sin(a), z, m)

def speichern(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{name}.glb'), export_format='GLB', export_apply=True)
    print('fertig', name, flush=True)

HELME = {}
def helm(f): HELME[f.__name__] = f; return f

@helm
def nasal():
    # Kegel aus einem Stück, leicht gewölbte Flanken, Spitze etwas nach vorn
    drehkoerper([(0.185, 1.03), (0.225, 0.98), (0.27, 0.8), (0.32, 0.52), (0.365, 0.26)], EISEN(), 'glocke', spitze=(-0.014, 0.43))
    ring(0.182, 0.215, 1.03, EISEN(), 'reif')
    nieten_reif(0.2, 1.03, STAHL())
    nase(0.105, 0.21, EISEN())

@helm
def spangen():
    # runde Glocke aus vier Segmenten, dazwischen Spangen aus Messing, Stirnreif, Nasenschutz
    drehkoerper([(0.185, 1.03), (0.24, 1.0), (0.29, 0.86), (0.325, 0.62), (0.345, 0.32), (0.352, 0.05)], EISEN(), 'glocke', deckel=True)
    ring(0.182, 0.218, 1.03, MESSING(), 'reif')
    for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
        # Spange: schmale Leiste auf der Glocke vom Reif bis zum Scheitel
        bm = bmesh.new(); pts = []
        for z, f in ((0.21, 1.01), (0.24, 1.0), (0.29, 0.86), (0.325, 0.62), (0.345, 0.32), (0.354, 0.05)):
            c = Vector((RX * f * 1.03 * math.cos(a), RY * f * 1.03 * math.sin(a), z + 0.003))
            s = Vector((-math.sin(a), math.cos(a), 0)) * 0.012
            pts.append((bm.verts.new(c - s), bm.verts.new(c + s)))
        for (a0, b0), (a1, b1) in zip(pts, pts[1:]): bm.faces.new([a0, b0, b1, a1])
        obj(bm, MESSING(), 'spange')
    niete(0, 0, 0.356, MESSING())
    nase(0.105, 0.215, MESSING())

@helm
def topf():
    # früher Topfhelm: Zylinder bis unters Kinn, flach gewölbter Deckel, Gesichtsplatte vorn
    # Deckel leicht gewölbt (runde Kuppe statt flachem Eimerboden), Eisen dunkel und matt
    drehkoerper([(0.0, 1.04), (0.12, 1.05), (0.24, 1.05), (0.29, 1.02), (0.32, 0.92), (0.343, 0.72), (0.356, 0.42), (0.36, 0.0)], TOPF(), 'topf', n=48, deckel=True)
    y = -RY * 1.065
    # Sehschlitze links und rechts der senkrechten Leiste, Verstärkungskreuz, Luftlöcher unten rechts
    for sx in (-0.05, 0.05): kasten(0.07, 0.012, 0.011, (sx, y, 0.2), DUNKEL(), 'schlitz')
    kasten(0.026, 0.012, 0.30, (0, y - 0.003, 0.15), TOPF(), 'leiste')
    kasten(0.25, 0.012, 0.024, (0, y - 0.002, 0.225), TOPF(), 'band')
    kasten(0.25, 0.012, 0.02, (0, y - 0.002, 0.175), TOPF(), 'band2')
    for i in range(6):
        kasten(0.009, 0.012, 0.009, (0.04 + (i % 2) * 0.022, y, 0.09 + (i // 2) * 0.026), DUNKEL(), 'loch')
    ring(0.0, 0.02, 1.05, TOPF(), 'saum', n=48, dicke=1.02)

@helm
def spitz():
    # hoher Spitzhelm mit Knauf, Stirnreif und Nasenschutz
    drehkoerper([(0.185, 1.03), (0.24, 0.98), (0.29, 0.78), (0.34, 0.5), (0.39, 0.22)], EISEN(), 'glocke', spitze=(0, 0.44))
    ring(0.182, 0.215, 1.03, STAHL(), 'reif')
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=0.012)
    for v in bm.verts: v.co += Vector((0, 0, 0.445))
    obj(bm, STAHL(), 'knauf')
    nase(0.11, 0.21, EISEN(), 0.018)

@helm
def turban():
    # runder Helm mit kleiner Spitze, um den unteren Rand ein Turban aus gewickeltem Leinen
    drehkoerper([(0.2, 1.0), (0.26, 0.92), (0.31, 0.7), (0.34, 0.4)], STAHL(), 'glocke', spitze=(0, 0.375))
    for i, (z, f) in enumerate(((0.175, 1.13), (0.205, 1.16), (0.235, 1.12), (0.258, 1.04))):
        bm = bmesh.new(); n = 40
        r1 = [bm.verts.new((RX * f * math.cos(2 * math.pi * k / n + i * 0.3), RY * f * math.sin(2 * math.pi * k / n + i * 0.3), z - 0.018)) for k in range(n)]
        r2 = [bm.verts.new((RX * (f + 0.06) * math.cos(2 * math.pi * k / n + i * 0.3), RY * (f + 0.06) * math.sin(2 * math.pi * k / n + i * 0.3), z)) for k in range(n)]
        r3 = [bm.verts.new((RX * f * math.cos(2 * math.pi * k / n + i * 0.3), RY * f * math.sin(2 * math.pi * k / n + i * 0.3), z + 0.018)) for k in range(n)]
        for a, b in ((r1, r2), (r2, r3)):
            for k in range(n): bm.faces.new([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]])
        obj(bm, LEINEN(), 'turban')

@helm
def wollmuetze():
    # runde Wollmütze, eng über Stirn und Ohren, oben weich gewölbt, die Kuppe leicht nach vorn
    drehkoerper([(0.165, 1.04), (0.19, 1.06), (0.24, 1.04), (0.29, 0.94), (0.33, 0.74), (0.355, 0.46)], FILZ(), 'muetze', spitze=(-0.03, 0.372))
    ring(0.162, 0.182, 1.06, FILZ(), 'saum', dicke=1.03)

@helm
def pelzmuetze():
    # breiter Pelzrand um Stirn und Ohren, darüber eine runde Stoffkappe
    drehkoerper([(0.15, 1.12), (0.17, 1.22), (0.22, 1.26), (0.27, 1.24), (0.30, 1.16), (0.31, 1.02)], PELZ(), 'pelz')
    drehkoerper([(0.29, 0.98), (0.32, 0.92), (0.35, 0.72), (0.37, 0.3)], KAPPE(), 'kappe', deckel=True)

def _rand(seed):
    import random
    return random.Random(seed)

def _profil(profil, z):
    # Faktor des Drehkörpers in der Höhe z (lineare Zwischenwerte)
    for (z0, f0), (z1, f1) in zip(profil, profil[1:]):
        if z0 <= z <= z1: return f0 + (f1 - f0) * (z - z0) / max(z1 - z0, 1e-9)
    return profil[-1][1] if z > profil[-1][0] else profil[0][1]

def mehrfarbig(o, mats, wahl):
    # Flächen auf mehrere Werkstoffe verteilen: wahl(i, mittelpunkt) -> Index in mats
    o.data.materials.clear()
    for m in mats: o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = wahl(p.index, p.center)

def pelzrand(profil, mats, n=96, seed=7):
    """Pelz als Wulst: Drehkörper mit buckeliger Oberfläche (Strähnen in Lagen) und vielen abstehenden Büscheln."""
    rnd = _rand(seed)
    ph = [rnd.uniform(0, 6.3) for _ in range(6)]
    bm = bmesh.new(); ringe = []
    for j, (z, f) in enumerate(profil):
        aussen = 0 < j < len(profil) - 1
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            # Strähnen: grobe Buckel und feine Rillen, an den Kanten weniger
            welle = 0.6 + 0.4 * math.sin(3 * a + ph[4])     # mal dichter, mal flacher
            d = (0.028 * math.sin(7 * a + ph[0] + j * 0.45) + 0.024 * math.sin(11 * a + ph[1] - j * 0.5) * welle
                 + 0.02 * math.sin(29 * a + ph[2] + j * 0.6) + 0.012 * math.sin(43 * a + ph[3] - j * 0.3)) * (1.0 if aussen else 0.45) \
                + rnd.uniform(-0.01, 0.01)
            ff = f * (1 + d)
            ring.append(bm.verts.new((RX * ff * math.cos(a), RY * ff * math.sin(a), z + rnd.uniform(-0.002, 0.002) * aussen)))
        ringe.append(ring)
    for a_, b_ in zip(ringe, ringe[1:]):
        for i in range(n): bm.faces.new([a_[i], a_[(i + 1) % n], b_[(i + 1) % n], b_[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(bm, mats[0], 'pelz')
    def ton(i, c):
        # Strähnen: in den Tälern dunkel, auf den Buckeln heller, die Oberkante am hellsten
        r = math.hypot(c.x / RX, c.y / RY) / max(_profil(profil, c.z), 1e-6) + (0.025 if c.z > profil[-2][0] else 0)
        return 0 if r < 0.995 else (1 if r < 1.045 else 2)
    mehrfarbig(o, mats, ton)
    # Büschel: kleine dreiseitige Spitzen, nach außen und oben gekämmt, in drei Tönen, kantig schattiert
    bm = bmesh.new(); farbe = []
    z0, z1 = profil[1][0], profil[-1][0]
    for k in range(int(n * 2.8)):
        a = 2 * math.pi * (k + rnd.uniform(-0.4, 0.4)) / (n * 2.8)
        z = rnd.uniform(z0, z1)
        f = _profil(profil, z) * 0.97
        c = Vector((RX * f * math.cos(a), RY * f * math.sin(a), z))
        nrm = Vector((math.cos(a) / RX, math.sin(a) / RY, 0)).normalized()
        oben = (z - z0) / max(z1 - z0, 1e-6)
        rich = (nrm * (0.55 - 0.3 * oben) + Vector((0, 0, 0.75 + 0.6 * oben)) + Vector((rnd.uniform(-.35, .35), rnd.uniform(-.35, .35), rnd.uniform(-.1, .2)))).normalized()
        L = rnd.uniform(0.009, 0.019); r = rnd.uniform(0.004, 0.0065)
        t1 = rich.cross(Vector((0, 0, 1)) if abs(rich.z) < 0.9 else Vector((1, 0, 0))).normalized(); t2 = rich.cross(t1)
        basis = [bm.verts.new(c + r * (t1 * math.cos(2 * math.pi * q / 3) + t2 * math.sin(2 * math.pi * q / 3))) for q in range(3)]
        spitze = bm.verts.new(c + rich * L)
        for q in range(3): bm.faces.new([basis[q], basis[(q + 1) % 3], spitze])
        farbe += [2 if rnd.random() < 0.22 else (1 if rnd.random() < 0.7 else 0)] * 3
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    b = obj(bm, mats[0], 'pelzbueschel')
    for p in b.data.polygons: p.use_smooth = False
    mehrfarbig(b, mats, lambda i, c: farbe[i])
    return o

def kappe_bahnen(profil, m, naht_m, bahnen=6, n=96, spitze=0.0):
    """Kappe aus genähten Tuchbahnen: zwischen den Nähten leicht aufgebauscht, die Nähte als feine Wülste."""
    bm = bmesh.new(); ringe = []
    zs = [z for z, f in profil]; zlo, zhi = zs[0], zs[-1]
    def punkt(a, z, f, aussen=0.0):
        h = (z - zlo) / (zhi - zlo)
        bausch = 1 + 0.05 * abs(math.sin(bahnen * a / 2)) ** 0.7 * math.sin(math.pi * min(1, h * 1.15))
        ff = f * bausch + aussen
        return Vector((RX * ff * math.cos(a), RY * ff * math.sin(a), z))
    for z, f in profil:
        ringe.append([bm.verts.new(punkt(2 * math.pi * i / n, z, f)) for i in range(n)])
    for a_, b_ in zip(ringe, ringe[1:]):
        for i in range(n): bm.faces.new([a_[i], a_[(i + 1) % n], b_[(i + 1) % n], b_[i]])
    top = bm.verts.new((0, 0, zhi + spitze))
    for i in range(n): bm.faces.new([ringe[-1][i], ringe[-1][(i + 1) % n], top])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    k = obj(bm, m, 'kappe')
    # Nähte: dünne Schnüre von der Pelzkante bis zum Knopf
    bm = bmesh.new()
    for s in range(bahnen):
        a = 2 * math.pi * s / bahnen
        pfad = [punkt(a, z, _profil(profil, z), 0.012) for z in [zlo + (zhi - zlo) * t / 14 for t in range(15)]]
        pfad.append(Vector((0, 0, zhi + spitze + 0.004)))
        ringe = []
        for j, p in enumerate(pfad):
            d = (pfad[min(j + 1, len(pfad) - 1)] - pfad[max(j - 1, 0)]).normalized()
            t1 = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized(); t2 = d.cross(t1)
            ringe.append([bm.verts.new(p + 0.0042 * (t1 * math.cos(2 * math.pi * q / 6) + t2 * math.sin(2 * math.pi * q / 6))) for q in range(6)])
        for a_, b_ in zip(ringe, ringe[1:]):
            for q in range(6): bm.faces.new([a_[q], a_[(q + 1) % 6], b_[(q + 1) % 6], b_[q]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj(bm, naht_m, 'naehte')
    return k

@helm
def kolpak():
    # Polen: hochgeschlagener Rand aus dunklem, zottigem Pelz (Strähnen und abstehende Büschel in drei Tönen), darüber
    # eine runde Kappe aus krapprotem Tuch, aus sechs Bahnen genäht (die Nähte als dunkle Schnüre), oben ein Knopf
    # aus gedrehter Schnur
    pelzrand([(0.138, 1.08), (0.15, 1.2), (0.18, 1.27), (0.215, 1.29), (0.25, 1.26), (0.268, 1.18), (0.276, 1.06)],
             [PELZ_TIEF(), PELZ_DUNKEL(), PELZ_SPITZE()])
    kappe_bahnen([(0.255, 1.0), (0.282, 0.995), (0.31, 0.95), (0.335, 0.84), (0.355, 0.66), (0.368, 0.44), (0.375, 0.2)],
                 TUCH_ROT(), TUCH_NAHT(), spitze=0.003)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.013)
    for v in bm.verts: v.co = Vector((v.co.x, v.co.y, v.co.z * 0.75 + 0.383))
    obj(bm, TUCH_NAHT(), 'knopf')

@helm
def sueveg():
    # Ungarn: hohe Mütze aus dunklem Filz, nach oben schmaler, die Kuppe rund und leicht nach hinten; unten ein
    # umgeschlagener Rand aus demselben Filz
    drehkoerper([(0.16, 1.05), (0.21, 1.03), (0.26, 0.94), (0.31, 0.8), (0.36, 0.63), (0.41, 0.45), (0.45, 0.28)],
                FILZ_DUNKEL(), 'muetze', spitze=(0.05, 0.475))
    drehkoerper([(0.15, 1.08), (0.16, 1.13), (0.195, 1.13), (0.205, 1.07)], FILZ_RAND(), 'rand')

@helm
def turban_zivil():
    # Turban aus Leinen: Bahnen schräg um den Kopf gewickelt, oben eine flache Kuppe aus demselben Stoff
    drehkoerper([(0.2, 1.08), (0.27, 1.08), (0.32, 0.92), (0.35, 0.6), (0.36, 0.25)], WEISS(), 'kuppe', deckel=True)
    for i, (z, f) in enumerate(((0.165, 1.14), (0.195, 1.2), (0.225, 1.22), (0.255, 1.19), (0.282, 1.12))):
        bm = bmesh.new(); n = 40
        r1 = [bm.verts.new((RX * f * math.cos(2 * math.pi * k / n + i * 0.4), RY * f * math.sin(2 * math.pi * k / n + i * 0.4), z - 0.02 + 0.012 * math.sin(2 * math.pi * k / n))) for k in range(n)]
        r2 = [bm.verts.new((RX * (f + 0.07) * math.cos(2 * math.pi * k / n + i * 0.4), RY * (f + 0.07) * math.sin(2 * math.pi * k / n + i * 0.4), z + 0.012 * math.sin(2 * math.pi * k / n))) for k in range(n)]
        r3 = [bm.verts.new((RX * f * math.cos(2 * math.pi * k / n + i * 0.4), RY * f * math.sin(2 * math.pi * k / n + i * 0.4), z + 0.02 + 0.012 * math.sin(2 * math.pi * k / n))) for k in range(n)]
        for a, b in ((r1, r2), (r2, r3)):
            for k in range(n): bm.faces.new([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]])
        obj(bm, WEISS(), 'bahn')

@helm
def kaeppchen():
    drehkoerper([(0.215, 1.05), (0.25, 1.04), (0.29, 0.94), (0.325, 0.72), (0.345, 0.38)], WEISS(), 'kaeppchen', spitze=(0.0, 0.352))

for name, f in HELME.items():
    if WANT and name not in WANT: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f(); speichern(name)
