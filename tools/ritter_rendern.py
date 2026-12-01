# Rendert den Ritter (Kettenrüstung mit Helm) aus dem eigenen Meshy-Modell (tools/meshy_ruestung.py) mit allen Bewegungen
# des Helden: tools/sprites.py überträgt sie mit --koerper richtungstreu vom Helden-Skelett auf das neue. Gleiche Bildzahlen,
# Schnittbereiche und Bildgüte wie die übrigen Heldenstufen (tools/figuren_rendern.py und die Kampfbewegungen).
# Aufruf: python3 -I tools/ritter_rendern.py <rig.glb des neuen Modells> <ziel-ordner>
# Danach: tools/ritter_packen.py
import subprocess, sys, os, time, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = os.path.join(R, 'quellen/meshy')
B = '/opt/blender-venv/bin/python'
RIG, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
QUALI = ['--ss', '2', '--samples', '32', '--entrauschen', '0', '--linie', '1.2', '--schaerfe', '0.35',
         '--sonne', '4.6', '--umgebung', '0.8', '--gegenlicht', '2.5', '--ao', '0.8']
X = ['--meter', '1.8', '--zelle', '224', '--figur', '120', '--punkt', 'RightHand,LeftHand,Hips'] + QUALI
# Datei mit Bewegungen -> {Bewegung: (Bilder, Bereich oder None)}
LAEUFE = [
    ('held/walking.glb', {'walking_man': (8, None)}),
    ('held/running.glb', {'running': (8, None)}),
    ('held/aktionen.glb', {'Idle': (4, None), 'Right_Hand_Sword_Slash': (6, None), 'Hit_Reaction': (4, None)}),
    ('kampf/held_kampf.glb', {'Thrust_Slash': (6, '0.58:0.86'), 'Charged_Axe_Chop': (6, '0.44:0.8'), 'Archery_Shot': (6, None), 'Standing_Reload': (8, None)}),
    ('held/aktionen_neu.glb', {'Combat_Stance': (4, None), 'Block1': (3, '0.05:0.5'), 'Sword_Parry': (4, '0.1:0.8'), 'Shield_Push_Left': (4, '0.2:0.8'),
                               'Charged_Slash': (5, '0.2:0.8'), 'Shot_and_Fall_Forward': (5, '0.4:0.95'), 'dying_backwards': (5, '0.15:0.75')}),
]
def run(args):
    p = subprocess.run([B, os.path.join(R, 'tools/sprites.py'), '--'] + args, capture_output=True, text=True)
    out = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('fertig') or 'Error' in l or 'Traceback' in l]
    print('   ', ' | '.join(out)[:500], flush=True)
if os.path.isdir(OUT) and os.path.basename(OUT).startswith('sp_'): shutil.rmtree(OUT)
os.makedirs(OUT, exist_ok=True)
t0 = time.time()
for f, A in LAEUFE:
    args = [os.path.join(Q, f), OUT] + X + ['--koerper', RIG, '--nur', ','.join(A), '--bilder', ','.join(f'{n}={v[0]}' for n, v in A.items())]
    rng = ','.join(f'{n}={v[1]}' for n, v in A.items() if v[1])
    if rng: args += ['--bereich', rng]
    print(f, flush=True); run(args)
# Reiten: Haltung am eigenen Skelett, dazu die Fassung ohne das abgewandte Bein
run([RIG, OUT] + X + ['--reitpose', '1', '--nur', 'reiten', '--bilder', 'reiten=1'])
run([RIG, OUT] + X + ['--reitpose', '1', '--fernbein', '1', '--nur', 'reiten', '--bilder', 'reiten=1'])
print('RENDERN FERTIG', round(time.time() - t0), 's', flush=True)
