# Packt eine neu gerenderte Rüstung (tools/ruestung_rendern.py) als Heldenstufe oder als Figur:
#   held_<stufe>  -> Bögen assets/held/held_<stufe>_<bewegung>, Eintrag <stufe> in HERO3D (src/figuren.js)
#   <figur>       -> Bögen assets/figuren3d/<figur>_<bewegung>, Eintrag <figur> in FIG3D (z. B. ritterin_kette, soldat_leder)
# Die Maske für die Wappenfarbe sucht den Farbton der cyanfarbenen Flächen (Meshy malt „flat cyan“ um 175°).
# Die übrigen Stufen und Figuren bleiben, wie sie sind; die Bildeinträge in src/assets.js werden neu geschrieben.
# Aufruf: python3 -I tools/ruestung_packen.py <sp-ordner> <schlüssel> [--farbton 176] [--breite 16] [--hell 0.55]
#   Trachten der Dorfleute wie ihre Grundfiguren: --breite 26 --hell 0.82 --satmin 0.18 --satbreite 0.2
import json, glob, os, re, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, KEY = os.path.abspath(sys.argv[1]), sys.argv[2]
opt = dict(zip(sys.argv[3::2], sys.argv[4::2]))
FARBTON, BREITE = opt.get('--farbton', 'auto'), opt.get('--breite', '14')
SATMIN, SATW = opt.get('--satmin', '0.1'), opt.get('--satbreite', '0.12')
HELL = opt.get('--hell', '0.55')
FARBE = ['--farbe', '1.25,1.35,1.08,0.05,0.92']
NAMEN = ('walking_man=gehen,running=laufen,Idle=stehen,Hit_Reaction=getroffen,Right_Hand_Sword_Slash=schlag,Archery_Shot=bogen,'
         'Thrust_Slash=stich,Standing_Reload=nachladen,Charged_Axe_Chop=hacken,reiten=reiten,Cheer_with_Both_Hands_Up=jubeln,'
         'Stand_and_Drink=trinken,Combat_Stance=kampfhaltung,Block1=abwehr,Sword_Parry=parade,Shield_Push_Left=schildstoss,'
         'Charged_Slash=wuchthieb,Shot_and_Fall_Forward=fallen_vor,dying_backwards=fallen_rueck,'
         # Dorfleute in Tracht (tools/tracht_rendern.py)
         'Walking_Woman=gehen,Male_Bend_Over_Pick_Up=aufheben,Female_Crouch_Pick_Up_Place_Side=aufheben,Heavy_Hammer_Swing=haemmern,'
         'Pull_Radish=jaeten,Sit_Cross_Legged_on_Floor=sitzen,Talk_with_Hands_Open=reden,Carry_Water_Bucket_Walk=eimer,'
         'Fall_Dead_from_Abdominal_Injury=sterben')
def farbton_messen(src):
    # Farbton der cyanfarbenen Flächen nach der Farbanpassung von sprite_pack.py (hell beschienenes Cyan wird dort durch
    # das Aufhellen und Sättigen fast reines 180°-Cyan); die Maske braucht ihn, nicht den der Bemalung
    import numpy as np
    from PIL import Image
    hell, satt, kon, warm, gam = [float(v) for v in FARBE[1].split(',')]
    a = np.asarray(Image.open(os.path.join(src, 'Idle.png')).convert('RGBA')).astype(np.float32) / 255
    al = a[..., 3].reshape(-1)
    rgb = np.clip(a[..., :3] * hell, 0, 1) ** gam
    rgb = np.clip((rgb - 0.5) * kon + 0.5, 0, 1)
    lum = (rgb * np.array([0.299, 0.587, 0.114], np.float32)).sum(-1, keepdims=True)
    rgb = np.clip(lum + (rgb - lum) * satt, 0, 1)
    rgb = np.clip(rgb * np.array([1 + warm, 1 + warm * 0.3, 1 - warm], np.float32), 0, 1).reshape(-1, 3)[al > 0.5]
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]; mx, mn = rgb.max(1), rgb.min(1); d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    c = h[(sat > 0.2) & (h > 150) & (h < 235) & (mx > 0.12)]
    return str(round(float(np.median(c)) - 2)) if len(c) > 500 else '182'
if FARBTON == 'auto':
    FARBTON = farbton_messen(SRC); print('Farbton', FARBTON)
held = KEY.startswith('held_')
name = KEY[5:] if held else KEY
dst = os.path.join(R, 'assets/held' if held else 'assets/figuren3d')
m = json.load(open(os.path.join(SRC, 'sprites.json')))
m['bewegungen'] = {k: v for k, v in m['bewegungen'].items() if os.path.exists(os.path.join(SRC, f'{k}.png'))}
json.dump(m, open(os.path.join(SRC, 'sprites.json'), 'w'))
# alte Bögen dieses Schlüssels weg (nicht die anderer Schlüssel, die mit demselben Namen anfangen)
pre = f'held_{name}_' if held else f'{name}_'
bew = set(NAMEN.replace('=', ',').split(',')) | {'reiten_nah', 'gehen', 'laufen', 'stehen', 'reiten_schlag', 'reiten_stich', 'reiten_schlag_nah', 'reiten_stich_nah'}
for f in glob.glob(os.path.join(dst, pre + '*.webp')):
    rest = os.path.basename(f)[len(pre):-5].replace('_maske', '')
    if rest in bew: os.remove(f)
x = ['--zelle', '224', '--qualitaet', '84'] if held else ['--zelle', '168', '--qualitaet', '76', '--maske-qualitaet', '60', '--alpha', '50']
p = subprocess.run(['python3', os.path.join(R, 'tools/sprite_pack.py'), SRC, dst, f'held_{name}' if held else name, '--zuschnitt', '1',
                    '--namen', NAMEN, '--farbton', FARBTON, '--breite', BREITE, '--hell', HELL, '--satmin', SATMIN, '--satbreite', SATW] + x + FARBE, capture_output=True, text=True)
if p.returncode: print(p.stderr[-800:]); raise SystemExit(1)
d = json.loads(p.stdout.strip().splitlines()[-1])
fx, fy = d['fusspunkt']
pts = {k: [c for q in arr for c in (round((q[0] - fx) * 2) / 2, round((q[1] - fy) * 2) / 2)] for k, arr in d.get('punkte', {}).items()}
e = {'zelle': d['zelle'], 'breite': d.get('breite', d['zelle']), 'hoehe': d.get('hoehe', d['zelle']), 'figur_px': d['figur_px'],
     'fusspunkt': d['fusspunkt'], 'bewegungen': {a: {'bilder': b['bilder'], 'dauer': b['dauer']} for a, b in d['bewegungen'].items()}, 'punkte': pts}
# Auf die Grundfigur ausrichten (Held: edel, sonst die Figur ohne Rüstung): Die Überzüge rendern am eigenen Skelett, dessen
# Ursprung einige Zentimeter anders zu den Füßen liegt; der gemalte Umhang und alle Anschlüsse sind aber an die Grundfigur
# angepasst. Gleicher Körper, gleiche Bewegung: die Hüfte im Stehen muss gleich hoch über dem Fußpunkt liegen.
fj0 = open(os.path.join(R, 'src/figuren.js')).read()
basis_tab, basis = ('HERO3D', 'edel') if KEY.startswith('held_') else ('FIG3D', KEY.split('_')[0])
m0 = re.search(r"^  %s: (\{.*\}),?$" % basis, fj0[fj0.index('export const ' + basis_tab):], re.M)
if m0 and 'stehen|Hips' in pts:
    b0 = json.loads(m0.group(1).replace("'", '"'))
    hb = (b0.get('punkte') or {}).get('stehen|Hips')
    if hb:
        dy = round((hb[1] - pts['stehen|Hips'][1]) * 2) / 2
        if abs(dy) >= 0.5:
            e['fusspunkt'] = [e['fusspunkt'][0], round(e['fusspunkt'][1] - dy, 1)]
            e['punkte'] = {k: [v + dy if i % 2 else v for i, v in enumerate(arr)] for k, arr in pts.items()}
            print('an', basis, 'ausgerichtet: Fußpunkt', -dy)
js = lambda o: json.dumps(o, separators=(',', ':')).replace('"', "'")
fj = os.path.join(R, 'src/figuren.js')
lines = open(fj).read().split('\n')
tab = 'HERO3D' if held else 'FIG3D'
start = next(k for k, l in enumerate(lines) if l.startswith(f'export const {tab}'))
i = next((k for k in range(start + 1, len(lines)) if lines[k].startswith(f'  {name}: ')), None)
if i is None:
    end = next(k for k in range(start + 1, len(lines)) if lines[k].startswith('};'))
    lines.insert(end, f'  {name}: {js(e)},')
else:
    lines[i] = f'  {name}: {js(e)},'
open(fj, 'w').write('\n'.join(lines))
# Bildeinträge neu schreiben
s = open(os.path.join(R, 'src/assets.js')).read()
if held:
    a, b, pfx, ordner = '  // Held (tools/sprites.py)\n', '  // Ende Held\n', '', 'held'
else:
    a, b, pfx, ordner = '  // Figuren 3D (tools/sprites.py)\n', '  // Ende Figuren 3D\n', 'fig3d_', 'figuren3d'
fs = sorted(glob.glob(os.path.join(R, f'assets/{ordner}/*.webp')))
ents = ''.join(f"  {pfx}{os.path.basename(f)[:-5]}: 'assets/{ordner}/{os.path.basename(f)}',\n" for f in fs)
s = s[:s.index(a)] + a + ents + b + s[s.index(b) + len(b):]
open(os.path.join(R, 'src/assets.js'), 'w').write(s)
print(KEY + ':', ', '.join(f"{k} {v['bilder']}" for k, v in e['bewegungen'].items()))
print(len(glob.glob(os.path.join(dst, pre + '*.webp'))), 'Bögen')
