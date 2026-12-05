# Packt die Handmessungen aus tools/griffe_messen.py nach src/griffe_daten.js (GRIFFE).
# Aufruf: python3 -I tools/griffe_packen.py <arbeitsordner>
# Je Körper: s = Figurhöhe in Bildpunkten der Messung (wie figur_px der gerenderten Bögen), b = je Bewegung (Spielname) und
# Richtung und Bild sechs ganze Zahlen für die rechte Hand:
#   dx, dy  Handfläche gegenüber dem Handgelenk (Punkt RightHand der Bögen), in halben Bildpunkten
#   vx, vy  Richtung der Klinge im Bild (Z-Achse des Handknochens, aus dem Daumen heraus), in Hundertsteln der vollen Länge:
#           eine Klinge quer zum Blick hat die Länge 100, eine zur Kamera hin oder von ihr weg ist kürzer
#   zp, zm  Tiefe der Handfläche und der Klingenmitte (0,4 m) gegenüber der Körpermitte, in Zentimetern (+ = hinter dem Körper)
# Die Messung (tools/sprites.py --griffe) hat je Bild 13 Werte: Handgelenk, Handfläche, X, Y, Z (je x, y), Tiefen Handfläche, Z, Y
import json, math, os, sys
D = sys.argv[1]
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAMEN = {'walking_man': 'gehen', 'running': 'laufen', 'Idle': 'stehen', 'Hit_Reaction': 'getroffen', 'Right_Hand_Sword_Slash': 'schlag',
         'Thrust_Slash': 'stich', 'Charged_Axe_Chop': 'hacken', 'Combat_Stance': 'kampfhaltung', 'Block1': 'abwehr', 'Sword_Parry': 'parade',
         'Shield_Push_Left': 'schildstoss', 'Charged_Slash': 'wuchthieb', 'Shot_and_Fall_Forward': 'fallen_vor', 'dying_backwards': 'fallen_rueck',
         'Sneaky_Walk': 'schleichen', 'Heavy_Hammer_Swing': 'haemmern', 'Pull_Radish': 'jaeten', 'Male_Bend_Over_Pick_Up': 'aufheben',
         'reiten': 'reiten', 'reiten_schlag': 'reiten_schlag', 'reiten_stich': 'reiten_stich'}
FIGUR_PX = {'held': 120}
# Wo die Meshy-Bewegung mit leerer Hand aufgenommen ist, zeigt der Daumen nicht dorthin, wo eine Waffe hinge (beim
# Hacken etwa nach dem Schlag senkrecht nach oben). Dort die Klinge je Bild um die Querachse der Hand zum Unterarm hin
# kippen: Winkel in Grad, 0 = aus dem Daumen (Z), 90 = in Verlängerung der Hand (Y), 135 = schräg dazwischen nach unten.
# (Körper, Bewegung) -> Winkel je Bild; '*' gilt für alle Kämpfer (gleiche Bewegungen und Schnitte)
KAEMPFER = {'held', 'ritterin', 'soldat', 'jaeger'}
KIPP = {
    # Hacken der Kämpfer (Charged_Axe_Chop 0,44 … 0,8): ausholen und über dem Kopf wie gemessen; der Schlag fällt zwischen
    # Bild 1 und 2, danach hielt die leere Hand den Daumen nach oben. Die Axt geht nach vorn durch und bleibt unten vorn.
    ('*', 'hacken'): [0, 0, 110, 135, 135, 135],
    # Stoß zu Pferd (tools/sprites.py REITKAMPF, nur Knochenrichtungen gesetzt): die Waffe in Verlängerung des Unterarms
    # nach vorn, zuletzt zurück in die Ruhe wie beim Reiten
    ('*', 'reiten_stich'): [80, 80, 90, 90, 0],
    # Hacken der Dorfleute (ganze Bewegung): ducken, hochreißen, dann wie bei den Kämpfern nach vorn unten
    ('bauer', 'hacken'): [0, 0, 0, 100, 135, 135],
    ('handwerker', 'hacken'): [0, 0, 0, 100, 135, 135],
}
out = {}
for f in ['held', 'ritterin', 'soldat', 'jaeger', 'bauer', 'handwerker']:
    p = os.path.join(D, f'{f}.json')
    if not os.path.exists(p): continue
    d = json.load(open(p))
    m = d['_meter_px']
    b = {}
    for k, v in d.items():
        name, _, hand = k.partition('|')
        if hand != 'RightHand' or name not in NAMEN: continue
        a, game = [], NAMEN[name]
        kipp = KIPP.get((f, game)) or KIPP.get(('*', game)) if f in KAEMPFER else KIPP.get((f, game))
        n = len(v) // 13 // 8
        for j, i in enumerate(range(0, len(v), 13)):
            hx, hy, px, py, _, _, yx, yy, zx, zy, zp, zmz, zmy = v[i:i + 13]
            # Klinge: Z, wo nötig um die Querachse der Hand zum Unterarm (Y) hin gekippt
            be = math.radians(kipp[j % n]) if kipp else 0
            cz, sy = math.cos(be), math.sin(be)
            vx, vy = cz * (zx - px) + sy * (yx - px), cz * (zy - py) + sy * (yy - py)
            zm = zp + cz * (zmz - zp) + sy * (zmy - zp)
            a += [round((px - hx) * 2), round((py - hy) * 2), round(vx / m * 100), round(vy / m * 100), round(zp * 100), round(zm * 100)]
        b[game] = a
    out[f] = {'s': FIGUR_PX.get(f, 90), 'b': b}
js = os.path.join(R, 'src/griffe_daten.js')
with open(js, 'w') as fh:
    fh.write('// Griffe der 3D-Figuren (tools/griffe_messen.py, tools/griffe_packen.py): wo die rechte Faust die Waffe hält und wohin\n'
             '// die Klinge zeigt, je Körper, Bewegung, Richtung und Bild; Aufbau in tools/griffe_packen.py.\n')
    fh.write('export const GRIFFE = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('geschrieben', js, os.path.getsize(js) // 1024, 'KB', {f: len(v['b']) for f, v in out.items()})
