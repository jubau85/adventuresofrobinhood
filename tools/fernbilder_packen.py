# Packt die gebackenen Fernbilder der Grundfigur (tools/fernbilder_backen.cjs) für das Spiel:
#   python3 -I tools/fernbilder_packen.py <backordner> <arbeitsordner> [schlüssel ...]
# Je Figur (<backordner>/<key>/ mit <bewegung>.png in doppelter Größe und backen.json):
#   1. auf die einfache Größe verkleinern (2 × 2 Punkte gemittelt, mit vormultiplizierter Deckkraft) und leicht
#      nachschärfen; ohne Umriss, wie die Nahansicht (src/nah3d.js), damit beim Zoomen kein Wechsel zu sehen ist
#   2. tools/sprite_pack.py: Rand abschneiden, WebP, die Wappenfarbe (Cyan #008080 beim Backen) als Maske zum Umfärben
#   3. src/figuren.js (FIG3D, der Held in HERO3D bleibt), die Bildeinträge in src/assets.js und die Griffe in
#      src/griffe_daten.js (je Grundkörper: soldat, bauer, ritter, frau, kind …; held und ritterin bleiben Meshy)
# Gangarten (gehen, laufen …) haben einen Takt: ein Bogen zeigt einen Doppelschritt der Grundfigur, im Spiel läuft er
# takt-mal so schnell wie der zurückgelegte Weg (render.js, modelAnim loop).
import json, glob, os, subprocess, sys
import numpy as np
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B, W = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
NUR = sys.argv[3:]
# Wappenfarbe beim Backen #008080: Farbton 174° nach der Beleuchtung, Helligkeit des Stoffs im vollen Licht 0,50
# (die Maske trägt die Schattierung, das Spiel multipliziert die Livreefarbe darauf)
PACK = ['--zuschnitt', '1', '--zelle', '224', '--qualitaet', '76', '--maske-qualitaet', '60', '--alpha', '50',
        '--farbton', '174', '--breite', '16', '--hell', '0.5']
SCHAERFE = 0.3


def verkleinern(src, dst):
    a = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255
    h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
    a = a[:h, :w]
    pm = a.copy(); pm[..., :3] *= a[..., 3:4]
    pm = pm.reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3))
    al = pm[..., 3:4]
    rgb = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
    # Nachschärfen (wie tools/sprites.py): Mitte gegen das Mittel aus ihr und den vier Nachbarn, nur die Farbe
    if SCHAERFE:
        p = np.pad(rgb, ((1, 1), (1, 1), (0, 0)), mode='edge')
        bl = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 4 * rgb) / 8
        rgb = np.clip(rgb + SCHAERFE * (rgb - bl), 0, 1)
    out = np.concatenate([rgb, al], -1)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(dst)


def fuellen(arr, n, leer):
    # fehlende Werte (null) je Richtung vom nächsten Bild derselben Richtung, sonst leer
    out = list(arr)
    for d in range(len(out) // n):
        reihe = out[d * n:(d + 1) * n]
        for i in range(n):
            if reihe[i] is None:
                for k in range(1, n):
                    for j in (i - k, i + k):
                        if 0 <= j < n and reihe[j] is not None: reihe[i] = reihe[j]; break
                    if reihe[i] is not None: break
            if reihe[i] is None: reihe[i] = leer
        out[d * n:(d + 1) * n] = reihe
    return out


def tables():
    # vorhandene Tabellen aus src/figuren.js (je Zeile „  name: {…},“), Reihenfolge bleibt
    cur, tab = None, {'HERO3D': {}, 'FIG3D': {}}
    for line in open(os.path.join(R, 'src/figuren.js')).read().split('\n'):
        if line.startswith('export const '): cur = line.split()[2]; continue
        if cur and line.startswith('  ') and ': {' in line:
            k, v = line.strip().split(': ', 1); tab[cur][k] = json.loads(v.rstrip(',').replace("'", '"'))
    return tab


def entry(d, takt):
    fx, fy = d['fusspunkt']
    pts = {k: [c for p in arr for c in (round((p[0] - fx) * 2) / 2, round((p[1] - fy) * 2) / 2)] for k, arr in d.get('punkte', {}).items()}
    bew = {}
    for a, b in d['bewegungen'].items():
        bew[a] = {'bilder': b['bilder'], 'dauer': b['dauer']}
        t = takt.get(a)
        if t: bew[a]['takt'] = t
    return {'zelle': d['zelle'], 'breite': d.get('breite', d['zelle']), 'hoehe': d.get('hoehe', d['zelle']), 'figur_px': d['figur_px'],
            'fusspunkt': d['fusspunkt'], 'bewegungen': bew, 'punkte': pts}


tab = tables()
fig = tab['FIG3D']
griffe_neu = {}
ziel = os.path.join(R, 'assets/figuren3d')
for bd in sorted(glob.glob(os.path.join(B, '*', 'backen.json'))):
    meta = json.load(open(bd))
    key, src = meta['key'], os.path.dirname(bd)
    if NUR and key not in NUR: continue
    sp = os.path.join(W, f'sp_{key}')
    os.makedirs(sp, exist_ok=True)
    bew, punkte, takt = {}, {}, {}
    fx, fy = meta['fusspunkt']
    for anim, info in meta['bewegungen'].items():
        png = os.path.join(src, f'{anim}.png')
        if not os.path.exists(png): continue
        verkleinern(png, os.path.join(sp, f'{anim}.png'))
        n = info['bilder']
        bew[anim] = {'bilder': n, 'schleife': True, 'dauer': info['dauer']}
        if info.get('takt'): takt[anim] = info['takt']
        hips = meta['punkte'].get(f'{anim}|Hips') or [None] * (8 * n)
        hips = fuellen(hips, n, [fx, fy - meta['figur_px'] * 0.5])
        for pn in ('Hips', 'LeftHand', 'RightHand'):
            arr = meta['punkte'].get(f'{anim}|{pn}')
            if not arr: continue
            arr = fuellen(arr, n, None)
            punkte[f'{anim}|{pn}'] = [p if p is not None else hips[i] for i, p in enumerate(arr)]
    json.dump({'zelle': meta['zelle'], 'fusspunkt': meta['fusspunkt'], 'figur_px': meta['figur_px'], 'richtungen': meta['richtungen'],
               'bewegungen': bew, 'punkte': punkte}, open(os.path.join(sp, 'sprites.json'), 'w'))
    # alte Bögen dieser Figur weg (genaue Namen, die Trachten und Rüstungen mit gleichem Anfang bleiben)
    alt = set(fig.get(key, {}).get('bewegungen', {})) | set(bew)
    for a in alt:
        for f in (f'{key}_{a}.webp', f'{key}_{a}_maske.webp', f'{key}_{a}_lage.webp'):
            if os.path.exists(os.path.join(ziel, f)): os.remove(os.path.join(ziel, f))
    p = subprocess.run(['python3', '-I', os.path.join(R, 'tools/sprite_pack.py'), sp, ziel, key] + PACK, capture_output=True, text=True)
    if p.returncode: print(p.stderr[-800:]); raise SystemExit(1)
    groesse = sum(os.path.getsize(os.path.join(ziel, f)) for a in bew for f in (f'{key}_{a}.webp', f'{key}_{a}_maske.webp') if os.path.exists(os.path.join(ziel, f)))
    out = json.loads(p.stdout.strip().splitlines()[-1])
    fig[key] = entry(out, takt)
    print(key, len(bew), 'Bewegungen', groesse // 1024, 'KB', flush=True)
    # Griffe je Grundkörper aus der gleichnamigen Figur (soldat, bauer, ritter …): je Bewegung, Richtung und Bild 6 Zahlen
    if key == key.split('_')[0]:
        b = {}
        for anim, arr in meta.get('griffe', {}).items():
            if anim not in bew or not arr: continue
            arr = fuellen(arr, bew[anim]['bilder'], [0, 0, 0, 0, 0, 0])
            b[anim] = [int(v) for g in arr for v in g]
        griffe_neu[key] = {'s': meta['figur_px'], 'b': b}

js = lambda o: json.dumps(o, separators=(',', ':')).replace('"', "'")
lines = ['// 3D-Figuren gepackt mit tools/sprite_pack.py (Rand abgeschnitten): HERO3D, der Held je Rüstung (Bilder held_<stufe>_<bewegung>),',
         '// aus Meshy (tools/sprites.py); FIG3D, alle übrigen Figuren (fig3d_<modell>_<bewegung>), aus der Grundfigur gebacken',
         '// (tools/fernbilder_backen.cjs, tools/fernbilder_packen.py), die Ritterinnen aus Meshy. takt: Gangart, Bilder je Weg.',
         '// punkte: je Bewegung und Knochen (RightHand, LeftHand, Hips) die Lage je Richtung und Bild (x, y abwechselnd),',
         '// in Zellen-Pixeln relativ zum Fußpunkt.', 'export const HERO3D = {']
lines += [f'  {k}: {js(v)},' for k, v in tab['HERO3D'].items()] + ['};', 'export const FIG3D = {']
lines += [f'  {k}: {js(v)},' for k, v in fig.items()] + ['};']
open(os.path.join(R, 'src/figuren.js'), 'w').write('\n'.join(lines) + '\n')

# Bildeinträge in assets.js
s = open(os.path.join(R, 'src/assets.js')).read()
a, b = '  // Figuren 3D (tools/sprites.py)\n', '  // Ende Figuren 3D\n'
figs = sorted(glob.glob(os.path.join(ziel, '*.webp')))
ents = ''.join(f"  fig3d_{os.path.basename(f)[:-5]}: 'assets/figuren3d/{os.path.basename(f)}',\n" for f in figs)
s = s[:s.index(a)] + a + ents + b + s[s.index(b) + len(b):]
open(os.path.join(R, 'src/assets.js'), 'w').write(s)

# Griffe: neue Körper ersetzen die gleichnamigen, die übrigen (held, ritterin) bleiben
gp = os.path.join(R, 'src/griffe_daten.js')
gs = open(gp).read()
kopf, _, rumpf = gs.partition('export const GRIFFE = ')
griffe = json.loads(rumpf.strip().rstrip(';'))
griffe.update(griffe_neu)
open(gp, 'w').write(kopf + 'export const GRIFFE = ' + json.dumps(griffe, separators=(',', ':')) + ';\n')
tot = sum(os.path.getsize(f) for f in figs)
print(len(figs), 'Figurenbögen,', tot // 1024, 'KB; Griffe', {k: len(v['b']) for k, v in griffe.items()}, os.path.getsize(gp) // 1024, 'KB')
