# Misst die Hände der Grundkörper (Held, Ritterin, Soldat, Jäger, Bauer, Handwerker) in allen Bewegungen, Richtungen und
# Bildern, mit denselben Bildzahlen und Schnittbereichen wie beim Rendern (tools/ruestung_rendern.py, tools/tracht_rendern.py,
# tools/figuren_rendern.py): tools/sprites.py --griffe, ohne zu rendern. Die Rüstungen und Trachten tragen dieselben
# Bewegungen richtungstreu übertragen (--koerper), ihre Hände liegen gleich; darum reicht der Grundkörper.
# Aufruf: python3 -I tools/griffe_messen.py <arbeitsordner> [figur ...]   (je Figur <arbeitsordner>/<figur>.json)
# Danach: python3 -I tools/griffe_packen.py <arbeitsordner>
import subprocess, sys, os, time
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = os.path.join(R, 'quellen/meshy')
B = '/opt/blender-venv/bin/python'
OUT = os.path.abspath(sys.argv[1])
NEU = {'Combat_Stance': (4, None), 'Block1': (3, '0.05:0.5'), 'Sword_Parry': (4, '0.1:0.8'), 'Shield_Push_Left': (4, '0.2:0.8'),
       'Charged_Slash': (5, '0.2:0.8'), 'Shot_and_Fall_Forward': (5, '0.4:0.95'), 'dying_backwards': (5, '0.15:0.75')}
KAMPF = {'Thrust_Slash': (6, '0.58:0.86'), 'Charged_Axe_Chop': (6, '0.44:0.8'), 'Standing_Reload': (8, None), 'Archery_Shot': (6, None)}
AKT = {'Idle': (4, None), 'Right_Hand_Sword_Slash': (6, None), 'Hit_Reaction': (4, None)}
def kaempfer(f, extra):
    d = 'held' if f == 'held' else f'figuren/{f}'
    return [(f'{d}/walking.glb', {'walking_man': (8, None)}), (f'{d}/running.glb', {'running': (8, None)}),
            (f'{d}/aktionen.glb', dict(AKT, **extra)), (f'kampf/{f}_kampf.glb', KAMPF), (f'{d}/aktionen_neu.glb', NEU)]
ARBEIT = {'Charged_Axe_Chop': (6, None), 'Heavy_Hammer_Swing': (6, None), 'Pull_Radish': (6, None), 'Male_Bend_Over_Pick_Up': (6, None)}
# Figur -> (Größe in Metern, Zelle, Figur in Bildpunkten, Läufe, Reiten, Kampf zu Pferd)
FIG = {
    'held': ('1.8', '224', '120', kaempfer('held', {}), True, True),
    'ritterin': ('1.7', '168', '90', kaempfer('ritterin', {}), True, True),
    'soldat': ('1.8', '168', '90', kaempfer('soldat', {}), True, True),
    'jaeger': ('1.8', '168', '90', kaempfer('jaeger', {'Sneaky_Walk': (8, None)}), True, False),
    'bauer': ('1.8', '168', '90', [('figuren/bauer/walking.glb', {'walking_man': (8, None)}), ('figuren/bauer/running.glb', {'running': (8, None)}),
                                   ('figuren/bauer/aktionen.glb', {'Idle': (4, None), 'Hit_Reaction': (4, None), 'Right_Hand_Sword_Slash': (6, None)}),
                                   ('figuren/bauer/aktionen_arbeit.glb', ARBEIT)], True, False),
    'handwerker': ('1.8', '168', '90', [('figuren/handwerker/walking.glb', {'walking_man': (8, None)}), ('figuren/handwerker/running.glb', {'running': (8, None)}),
                                        ('figuren/handwerker/aktionen.glb', dict({'Idle': (4, None), 'Hit_Reaction': (4, None)}, **ARBEIT))], False, False),
}
want = sys.argv[2:] or list(FIG)
os.makedirs(OUT, exist_ok=True)
def run(args):
    p = subprocess.run([B, os.path.join(R, 'tools/sprites.py'), '--'] + args, capture_output=True, text=True)
    bad = [l for l in (p.stdout + p.stderr).splitlines() if 'Error' in l or 'Traceback' in l]
    return ' | '.join(bad)[:300]
def figur(f):
    meter, zelle, px, laeufe, reiten, reitkampf = FIG[f]
    js = os.path.join(OUT, f'{f}.json')
    if os.path.exists(js): os.remove(js)
    X = ['--meter', meter, '--zelle', zelle, '--figur', px, '--griffe', js]
    tmp = os.path.join(OUT, f'_{f}')
    t0 = time.time(); fehler = []
    for fn, A in laeufe:
        src = os.path.join(Q, fn)
        if not os.path.exists(src): fehler.append(f'fehlt {fn}'); continue
        args = [src, tmp] + X + ['--nur', ','.join(A), '--bilder', ','.join(f'{n}={v[0]}' for n, v in A.items())]
        rng = ','.join(f'{n}={v[1]}' for n, v in A.items() if v[1])
        if rng: args += ['--bereich', rng]
        fehler.append(run(args))
    rig = os.path.join(Q, 'held/rig.glb' if f == 'held' else f'figuren/{f}/rig.glb')
    if reiten: fehler.append(run([rig, tmp] + X + ['--reitpose', '1', '--nur', 'reiten', '--bilder', 'reiten=1']))
    if reitkampf: fehler.append(run([rig, tmp] + X + ['--reitkampf', '1', '--nur', 'reiten_schlag,reiten_stich', '--bilder', 'reiten_schlag=6,reiten_stich=5']))
    return f, round(time.time() - t0), [x for x in fehler if x]
with ThreadPoolExecutor(3) as ex:
    for f, t, fehler in ex.map(figur, want):
        print(f, t, 's', fehler, flush=True)
print('MESSEN FERTIG', flush=True)
