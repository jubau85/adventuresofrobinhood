# Packt den neu gerenderten Ritter (tools/ritter_rendern.py) als Heldenstufe „ritter“: Bögen held_ritter_<bewegung> nach
# assets/held, den Eintrag ritter in HERO3D (src/figuren.js) und die Bildeinträge des Helden in src/assets.js.
# Die übrigen Stufen und Figuren bleiben, wie sie sind.
# Aufruf: python3 -I tools/ritter_packen.py <sp_ritter-ordner>
import json, glob, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.abspath(sys.argv[1])
# Wie tools/figuren_packen.py: Farbanpassung und Namen der Bewegungen; die Maske für den Waffenrock in der Wappenfarbe
# sucht den Farbton des neuen Modells (Türkis um 175°, der alte Ritter lag bei 190°)
FARBE = ['--farbe', '1.25,1.35,1.08,0.05,0.92']
NAMEN = ('walking_man=gehen,running=laufen,Idle=stehen,Hit_Reaction=getroffen,Right_Hand_Sword_Slash=schlag,Archery_Shot=bogen,'
         'Thrust_Slash=stich,Standing_Reload=nachladen,Charged_Axe_Chop=hacken,reiten=reiten,'
         'Combat_Stance=kampfhaltung,Block1=abwehr,Sword_Parry=parade,Shield_Push_Left=schildstoss,Charged_Slash=wuchthieb,'
         'Shot_and_Fall_Forward=fallen_vor,dying_backwards=fallen_rueck')
m = json.load(open(os.path.join(SRC, 'sprites.json')))
m['bewegungen'] = {k: v for k, v in m['bewegungen'].items() if os.path.exists(os.path.join(SRC, f'{k}.png'))}
json.dump(m, open(os.path.join(SRC, 'sprites.json'), 'w'))
for f in glob.glob(os.path.join(R, 'assets/held/held_ritter_*.webp')): os.remove(f)
p = subprocess.run(['python3', os.path.join(R, 'tools/sprite_pack.py'), SRC, os.path.join(R, 'assets/held'), 'held_ritter', '--zuschnitt', '1',
                    '--namen', NAMEN, '--zelle', '224', '--qualitaet', '84', '--farbton', '176', '--breite', '16', '--hell', '0.55'] + FARBE,
                   capture_output=True, text=True)
if p.returncode: print(p.stderr[-800:]); raise SystemExit(1)
d = json.loads(p.stdout.strip().splitlines()[-1])
fx, fy = d['fusspunkt']
pts = {k: [c for q in arr for c in (round((q[0] - fx) * 2) / 2, round((q[1] - fy) * 2) / 2)] for k, arr in d.get('punkte', {}).items()}
e = {'zelle': d['zelle'], 'breite': d.get('breite', d['zelle']), 'hoehe': d.get('hoehe', d['zelle']), 'figur_px': d['figur_px'],
     'fusspunkt': d['fusspunkt'], 'bewegungen': {a: {'bilder': b['bilder'], 'dauer': b['dauer']} for a, b in d['bewegungen'].items()}, 'punkte': pts}
js = lambda o: json.dumps(o, separators=(',', ':')).replace('"', "'")
fj = os.path.join(R, 'src/figuren.js')
lines = open(fj).read().split('\n')
i = next(k for k, l in enumerate(lines) if l.startswith('  ritter: '))
lines[i] = f'  ritter: {js(e)},'
open(fj, 'w').write('\n'.join(lines))
# Bildeinträge des Helden neu schreiben
s = open(os.path.join(R, 'src/assets.js')).read()
a, b = '  // Held (tools/sprites.py)\n', '  // Ende Held\n'
held = sorted(glob.glob(os.path.join(R, 'assets/held/*.webp')))
ents = ''.join(f"  {os.path.basename(f)[:-5]}: 'assets/held/{os.path.basename(f)}',\n" for f in held)
s = s[:s.index(a)] + a + ents + b + s[s.index(b) + len(b):]
open(os.path.join(R, 'src/assets.js'), 'w').write(s)
print('ritter:', ', '.join(f"{k} {v['bilder']}" for k, v in e['bewegungen'].items()))
print(len(glob.glob(os.path.join(R, 'assets/held/held_ritter_*.webp'))), 'Bögen')
