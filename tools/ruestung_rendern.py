# Rendert ein Rüstungsmodell aus Meshy (tools/meshy_ruestung.py) mit allen Bewegungen einer Figur: tools/sprites.py
# überträgt sie mit --koerper richtungstreu vom Skelett der bisherigen Figur auf das neue (gleiche Meshy-Knochen).
# Wie tools/ritter_rendern.py, aber für jede Figur mit eigenem Satz Bewegungen und eigener Größe:
#   held     Held (Zelle 224, Figur 120 px), Bewegungen des Edelmanns
#   ritterin Ritterin (Zelle 168, Figur 90 px), ihre Bewegungen, dazu Jubeln
#   soldat   Fußsoldat (Zelle 168, Figur 90 px), seine Bewegungen, dazu Jubeln und Trinken
# Aufruf: python3 -I tools/ruestung_rendern.py <figur> <rig.glb des neuen Modells | -> <ziel-ordner> [weitere Optionen für sprites.py]
#   Mit - statt eines Modells trägt die Figur selbst (Held, Ritterin, Soldat) die Bewegungen; die weiteren Optionen
#   (z. B. --ruestung kette --helm helme/nasal.glb --textur …) gehen an tools/sprites.py.
# Danach: tools/ruestung_packen.py
import subprocess, sys, os, time, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = os.path.join(R, 'quellen/meshy')
B = '/opt/blender-venv/bin/python'
FIGUR, RIG, OUT = sys.argv[1], sys.argv[2], os.path.abspath(sys.argv[3])
EXTRA = sys.argv[4:]
EIGEN = RIG == '-'
if not EIGEN: RIG = os.path.abspath(RIG)
else: RIG = os.path.join(Q, 'held/rig.glb' if FIGUR == 'held' else f'figuren/{FIGUR}/rig.glb')
QUALI = ['--ss', '2', '--samples', '32', '--entrauschen', '0', '--linie', '1.2', '--schaerfe', '0.35',
         '--sonne', '4.6', '--umgebung', '0.8', '--gegenlicht', '2.5', '--ao', '0.8']
GROESSE = {'held': ('224', '120', '1.8'), 'ritterin': ('168', '90', '1.7'), 'soldat': ('168', '90', '1.8')}[FIGUR]
X = ['--meter', GROESSE[2], '--zelle', GROESSE[0], '--figur', GROESSE[1], '--punkt', 'RightHand,LeftHand,Hips'] + QUALI + EXTRA
# Kampf- und Sterbebewegungen der zweiten Meshy-Runde: gleiche Bildzahlen und Schnittbereiche für alle Figuren
NEU = {'Combat_Stance': (4, None), 'Block1': (3, '0.05:0.5'), 'Sword_Parry': (4, '0.1:0.8'), 'Shield_Push_Left': (4, '0.2:0.8'),
       'Charged_Slash': (5, '0.2:0.8'), 'Shot_and_Fall_Forward': (5, '0.4:0.95'), 'dying_backwards': (5, '0.15:0.75')}
KAMPF = {'Thrust_Slash': (6, '0.58:0.86'), 'Charged_Axe_Chop': (6, '0.44:0.8'), 'Standing_Reload': (8, None)}
# Datei mit Bewegungen -> {Bewegung: (Bilder, Bereich oder None)}
if FIGUR == 'held':
    LAEUFE = [
        ('held/walking.glb', {'walking_man': (8, None)}),
        ('held/running.glb', {'running': (8, None)}),
        ('held/aktionen.glb', {'Idle': (4, None), 'Right_Hand_Sword_Slash': (6, None), 'Hit_Reaction': (4, None)}),
        ('kampf/held_kampf.glb', dict(KAMPF, Archery_Shot=(6, None))),
        ('held/aktionen_neu.glb', NEU),
    ]
else:
    f = FIGUR
    akt = {'Idle': (4, None), 'Right_Hand_Sword_Slash': (6, None), 'Hit_Reaction': (4, None), 'Cheer_with_Both_Hands_Up': (6, None)}
    kampf = dict(KAMPF)
    if f == 'soldat': akt.update({'Stand_and_Drink': (6, None), 'Archery_Shot': (6, None)})
    else: kampf['Archery_Shot'] = (6, None)
    LAEUFE = [
        (f'figuren/{f}/walking.glb', {'walking_man': (8, None)}),
        (f'figuren/{f}/running.glb', {'running': (8, None)}),
        (f'figuren/{f}/aktionen.glb', akt),
        (f'kampf/{f}_kampf.glb', kampf),
        (f'figuren/{f}/aktionen_neu.glb', NEU),
    ]
def run(args):
    p = subprocess.run([B, os.path.join(R, 'tools/sprites.py'), '--'] + args, capture_output=True, text=True)
    out = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('fertig') or 'Error' in l or 'Traceback' in l]
    print('   ', ' | '.join(out)[:500], flush=True)
if os.path.isdir(OUT) and os.path.basename(OUT).startswith('sp_'): shutil.rmtree(OUT)
os.makedirs(OUT, exist_ok=True)
t0 = time.time()
for fn, A in LAEUFE:
    args = [os.path.join(Q, fn), OUT] + X + ([] if EIGEN else ['--koerper', RIG]) + ['--nur', ','.join(A), '--bilder', ','.join(f'{n}={v[0]}' for n, v in A.items())]
    rng = ','.join(f'{n}={v[1]}' for n, v in A.items() if v[1])
    if rng: args += ['--bereich', rng]
    print(fn, flush=True); run(args)
# Reiten: Haltung am eigenen Skelett, dazu die Fassung ohne das abgewandte Bein
run([RIG, OUT] + X + ['--reitpose', '1', '--nur', 'reiten', '--bilder', 'reiten=1'])
run([RIG, OUT] + X + ['--reitpose', '1', '--fernbein', '1', '--nur', 'reiten', '--bilder', 'reiten=1'])
print('RENDERN FERTIG', round(time.time() - t0), 's', flush=True)
