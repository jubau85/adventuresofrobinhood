# Alle Figuren und Bewegungen für die 3D-Nahansicht (src/nah3d.js) erzeugen:
#   assets/modelle/<schlüssel>.glb      Modell mit Skelett (tools/nah3d_export.py modell, dann tools/glb_verdichten.py)
#   assets/modelle/bew_<grundfigur>.glb nur Skelett und Bewegungen (… bewegungen)
#   src/nah3d_daten.js                  Angaben je Modell (Grundfigur, Maske für die Wappenfarbe) und je Bewegung (Dauer)
# Aufruf: python3 -I tools/nah3d_alle.py [schlüssel …]   (ohne Angabe alle; mit Angabe nur diese, die Tabelle wird ergänzt)
# Braucht Blender als Python-Modul (/opt/blender-venv/bin/python). Läuft mit drei Blender-Prozessen nebeneinander.
import json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BL = '/opt/blender-venv/bin/python'
EXP = os.path.join(R, 'tools/nah3d_export.py')
ZIEL = os.path.join(R, 'assets/modelle')
DATEN = os.path.join(R, 'src/nah3d_daten.js')
os.makedirs(ZIEL, exist_ok=True)
sys.path.insert(0, os.path.join(R, 'tools'))
import glb_verdichten

def schluessel():
    # Schlüssel und Grundfiguren aus nah3d_export.py lesen, ohne Blender zu laden
    src = open(EXP).read()
    ns = {'__file__': EXP}
    kopf = src[:src.index('def rig_of')]
    exec(compile(kopf.replace('import bpy, sys, os, math, json', 'import sys, os, math, json')
                 .replace('from mathutils import Vector, Matrix', ''), EXP, 'exec'), ns)
    ns2 = {}
    exec(compile(src[src.index('NEU = {'):src.index('# Auf der Stelle')], EXP, 'exec'), ns2)
    return ns['KEYS'], list(ns2['BEW'])

# Maske für die Wappenfarbe wie bei den Bögen (tools/figuren_packen.py, tools/ruestung_packen.py): (Farbton oder
# 'auto' = gemessen, Breite, Helligkeit, Sättigung ab, Sättigungsbreite); None = ohne Wappenfarbe (dort nahezu leer)
OHNE = {'held_kette', 'held_schuppe', 'ritterin_kette', 'ritterin_schuppe', 'soldat_kette', 'soldat_schuppe',
        'soldat_kette_nord', 'soldat_kette_ungarn', 'soldat_kette_sarazen'}
def maske(key, base, ruestung):
    if key in OHNE: return None
    if key in ('held_edel', 'ritterin', 'soldat'): return [188, 34, 0.82, 0.18, 0.2]
    if ruestung and ruestung.startswith('tracht_'): return ['auto', 26, 0.82, 0.18, 0.2]
    if key.startswith(('held_', 'ritterin_', 'soldat_')): return ['auto', 14, 0.55, 0.1, 0.12]
    return [182, 26, 0.82, 0.18, 0.2]

def lauf(args):
    p = subprocess.run([BL, EXP, '--'] + args, capture_output=True, text=True)
    if p.returncode: raise RuntimeError(' '.join(args) + '\n' + p.stdout[-1500:] + p.stderr[-1500:])
    return p.stdout

def sicher(f):
    # Fehler einer Figur melden, die übrigen trotzdem erzeugen
    def g(x):
        try: return f(x)
        except Exception as e:
            print('FEHLER', x, str(e)[-1200:], flush=True)
            return x, None
    return g

def modell(key):
    t = tempfile.mkdtemp()
    roh = os.path.join(t, f'{key}.glb'); info = os.path.join(t, f'{key}.json')
    lauf(['modell', key, roh, info])
    n = glb_verdichten.verdichten(roh, os.path.join(ZIEL, f'{key}.glb'))
    print('Modell', key, round(n / 1024), 'KB', flush=True)
    return key, json.load(open(info))

def bewegungen(base):
    t = tempfile.mkdtemp()
    roh = os.path.join(t, f'bew_{base}.glb'); js = os.path.join(t, f'bew_{base}.json')
    lauf(['bewegungen', base, roh, js])
    n = glb_verdichten.verdichten(roh, os.path.join(ZIEL, f'bew_{base}.glb'))
    print('Bewegungen', base, round(n / 1024), 'KB', flush=True)
    return base, json.load(open(js))

def alt_lesen():
    if not os.path.exists(DATEN): return {}, {}
    s = open(DATEN).read()
    f = json.loads(re.search(r'export const NAH3D_FIG = (\{.*?\});\n', s, re.S).group(1))
    b = json.loads(re.search(r'export const NAH3D_BEW = (\{.*?\});\n', s, re.S).group(1))
    return f, b

def main():
    KEYS, BASES = schluessel()
    wahl = sys.argv[1:]
    keys = [k for k in KEYS if not wahl or k in wahl]
    bases = [b for b in BASES if not wahl or b in wahl]
    fig, bew = alt_lesen()
    with ThreadPoolExecutor(3) as ex:
        for b, clips in ex.map(sicher(bewegungen), bases):
            if clips is None: continue
            bew[b] = {k: [v['dauer'], 1 if v['schleife'] else 0] for k, v in clips.items()}
        for k, info in ex.map(sicher(modell), keys):
            if info is None: continue
            base, meter, textur, ruestung, helm, weite = KEYS[k]
            m = maske(k, base, ruestung)
            if m and m[0] == 'auto': m = [info['farbton']] + m[1:]
            fig[k] = {'grund': base, 'hoehe': info['hoehe'], 'meter': meter, 'maske': m}
    zeilen = ['// 3D-Nahansicht (src/nah3d.js): erzeugt mit tools/nah3d_alle.py, nicht von Hand ändern.',
              '// NAH3D_FIG: je Figurenschlüssel (wie FIG3D/HERO3D) Grundfigur, Höhe in Metern und Maske für die Wappenfarbe',
              '// [Farbton, Breite, Helligkeit, Sättigung ab, Sättigungsbreite] oder null (Modell assets/modelle/<schlüssel>.glb).',
              '// NAH3D_BEW: je Grundfigur die Bewegungen [Dauer in Sekunden, Schleife] (assets/modelle/bew_<grundfigur>.glb).',
              'export const NAH3D_FIG = ' + json.dumps(dict(sorted(fig.items())), separators=(',', ':')) + ';',
              'export const NAH3D_BEW = ' + json.dumps(dict(sorted(bew.items())), separators=(',', ':')) + ';', '']
    open(DATEN, 'w').write('\n'.join(zeilen))
    print('Tabelle', DATEN, len(fig), 'Modelle', len(bew), 'Grundfiguren')

main()
