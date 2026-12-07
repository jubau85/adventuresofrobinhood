# Rendert eine Figur der Dorfleute (Bauer, Frau, Bürger) in einer regionalen Tracht um 1190 mit allen Bewegungen, die
# die Grundfigur im Spiel hat (FIG3D in src/figuren.js). Die Tracht kommt als Überzug aus tools/ruestung_teile.py
# (tracht_<volk>_<figur>), dazu Kopfbedeckung (tools/helme.py, quellen/helme) und umgefärbte Grundfarbe
# (tools/tracht_textur.py, z. B. das gelbe Leinenhemd der Iren).
# Aufruf: python3 -I tools/tracht_rendern.py <figur> <volk> <ziel-ordner sp_…> [--probe]
#   --probe: nur Stehen, Getroffen und Gehen mit je ein, zwei Bildern zum Prüfen
#   volk: gael, kymr, nord, polen, ungarn, maur (siehe tools/ruestung_teile.py)
# Danach: python3 -I tools/ruestung_packen.py <ziel-ordner> <figur>_<volk>
import subprocess, sys, os, time, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = os.path.join(R, 'quellen/meshy/figuren')
B = '/opt/blender-venv/bin/python'
FIGUR, VOLK, OUT = sys.argv[1], sys.argv[2], os.path.abspath(sys.argv[3])
PROBE = '--probe' in sys.argv[4:]
QUALI = ['--ss', '2', '--samples', '32', '--entrauschen', '0', '--linie', '1.2', '--schaerfe', '0.35',
         '--sonne', '4.6', '--umgebung', '0.8', '--gegenlicht', '2.5', '--ao', '0.8']
# Kopfbedeckung je Volk und Figur (Frauen behalten ihr Kopftuch)
# (der Bürger im Norden behält seine Gugel)
HELM = {('nord', 'bauer'): 'wollmuetze', ('polen', 'bauer'): 'kolpak', ('polen', 'buerger'): 'kolpak',
        ('ungarn', 'bauer'): 'sueveg', ('ungarn', 'buerger'): 'sueveg', ('maur', 'bauer'): 'kaeppchen',
        ('maur', 'buerger'): 'turban_zivil'}
# Umgefärbte Grundfarbe: das Cyan der Bemalung (sonst Gewandfarbe) wird fest
TEXTUR = {'gael': 'safran'}
# Bewegungen der Grundfiguren: Datei -> {Meshy-Name: (Bilder, Bereich)}
GEHEN = {'walking_man': (8, None)}
AKT = {
    'bauer': {'Idle': (4, None), 'Hit_Reaction': (4, None), 'Male_Bend_Over_Pick_Up': (6, None), 'Right_Hand_Sword_Slash': (6, None),
              'Charged_Axe_Chop': (6, None), 'Cheer_with_Both_Hands_Up': (6, None), 'Heavy_Hammer_Swing': (6, None), 'Pull_Radish': (6, None),
              'Sit_Cross_Legged_on_Floor': (2, '0.9:1'), 'Stand_and_Drink': (6, None), 'Talk_with_Hands_Open': (6, None)},
    'frau': {'Idle': (4, None), 'Hit_Reaction': (4, None), 'Walking_Woman': (8, None), 'Carry_Water_Bucket_Walk': (8, None),
             'Cheer_with_Both_Hands_Up': (6, None), 'Female_Crouch_Pick_Up_Place_Side': (6, None), 'Sit_Cross_Legged_on_Floor': (2, '0.9:1'),
             'Stand_and_Drink': (6, None), 'Talk_with_Hands_Open': (6, None)},
    'buerger': {'Idle': (4, None), 'Hit_Reaction': (4, None), 'Cheer_with_Both_Hands_Up': (6, None), 'Sit_Cross_Legged_on_Floor': (2, '0.9:1'),
                'Stand_and_Drink': (6, None), 'Talk_with_Hands_Open': (6, None)},
}[FIGUR]
# Der Bauer hat seine Arbeitsbewegungen in einer zweiten Datei (aktionen_arbeit.glb)
ARBEIT = {'Charged_Axe_Chop', 'Cheer_with_Both_Hands_Up', 'Heavy_Hammer_Swing', 'Pull_Radish', 'Sit_Cross_Legged_on_Floor', 'Stand_and_Drink', 'Talk_with_Hands_Open'}
AKT2 = {k: v for k, v in AKT.items() if FIGUR == 'bauer' and k in ARBEIT}
AKT = {k: v for k, v in AKT.items() if k not in AKT2}
LAEUFE = ([] if FIGUR == 'frau' else [('walking.glb', GEHEN)]) + [('running.glb', {'running': (8, None)}), ('aktionen.glb', AKT)] + \
         ([('aktionen_arbeit.glb', AKT2)] if AKT2 else []) + [
          ('aktionen_neu.glb', {'Fall_Dead_from_Abdominal_Injury': (6, None)})]
REITEN = FIGUR in ('bauer', 'buerger')
if PROBE:
    # Probe: Stehen in allen Richtungen, Gehen und Hacken mit zwei Bildern
    LAEUFE = [('aktionen.glb', {'Idle': (1, None), 'Hit_Reaction': (2, None)})] + ([('walking.glb', {'walking_man': (2, None)})] if FIGUR != 'frau' else [])
    REITEN = False
if os.path.isdir(OUT) and os.path.basename(OUT).startswith('sp_'): shutil.rmtree(OUT)
os.makedirs(OUT, exist_ok=True)
X = ['--meter', '1.8', '--zelle', '168', '--figur', '90', '--punkt', 'RightHand,LeftHand,Hips'] + QUALI + ['--ruestung', f'tracht_{VOLK}_{FIGUR}']
if (VOLK, FIGUR) in HELM: X += ['--helm', os.path.join(R, 'quellen/helme', HELM[(VOLK, FIGUR)] + '.glb'), '--helmweite', '1.0']
def textur(glb):
    # je Datei die eigene Bemalung umfärben (die zweite Meshy-Runde hat ein neues Skelett, aber dieselbe Abwicklung)
    if VOLK not in TEXTUR: return []
    t = os.path.join(OUT, '_textur_' + os.path.basename(glb).replace('.glb', '.png'))
    if not os.path.exists(t):
        subprocess.run(['python3', '-I', os.path.join(R, 'tools/tracht_textur.py'), glb, t, TEXTUR[VOLK]], check=True)
    return ['--textur', t]
def run(args):
    p = subprocess.run([B, os.path.join(R, 'tools/sprites.py'), '--'] + args, capture_output=True, text=True)
    out = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('fertig') or l.startswith('Rüstung') or l.startswith('Helm') or 'Error' in l or 'Traceback' in l]
    print('   ', ' | '.join(out)[:600], flush=True)
t0 = time.time()
for fn, A in LAEUFE:
    glb = os.path.join(Q, FIGUR, fn)
    args = [glb, OUT] + X + textur(glb) + ['--nur', ','.join(A), '--bilder', ','.join(f'{n}={v[0]}' for n, v in A.items())]
    rng = ','.join(f'{n}={v[1]}' for n, v in A.items() if v[1])
    if rng: args += ['--bereich', rng]
    print(fn, flush=True); run(args)
if REITEN:
    rig = os.path.join(Q, FIGUR, 'rig.glb')
    run([rig, OUT] + X + textur(rig) + ['--reitpose', '1', '--nur', 'reiten', '--bilder', 'reiten=1'])
    run([rig, OUT] + X + textur(rig) + ['--reitpose', '1', '--fernbein', '1', '--nur', 'reiten', '--bilder', 'reiten=1'])
for f in os.listdir(OUT):
    if f.startswith('_textur_'): os.remove(os.path.join(OUT, f))
print('RENDERN FERTIG', FIGUR, VOLK, round(time.time() - t0), 's', flush=True)
