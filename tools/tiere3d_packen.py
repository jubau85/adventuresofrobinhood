# Tiere für die 3D-Nahansicht packen: die GLB aus tools/tiere.py --glb verdichten (tools/glb_verdichten.py) und die
# Maße und Bewegungen aus assets/modelle/tiere3d.json nach src/nah3d_tiere.js schreiben.
#   python3 -I tools/tiere3d_packen.py
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Die Bögen sind beim Packen auf zwei Drittel verkleinert (tools/tiere_packen.py, BOGEN): Bildpunkte je Meter im Bogen
BOGEN = 0.66
M = os.path.join(R, 'assets/modelle')
meta = json.load(open(os.path.join(M, 'tiere3d.json')))
for key in sorted(meta):
    glb = os.path.join(M, f'tier_{key}.glb')
    if meta[key].get('verdichtet') == os.path.getsize(glb): continue
    tmp = glb + '.tmp'
    subprocess.run([sys.executable, '-I', os.path.join(R, 'tools/glb_verdichten.py'), glb, tmp], check=True)
    os.replace(tmp, glb)
    meta[key]['verdichtet'] = os.path.getsize(glb)
json.dump(meta, open(os.path.join(M, 'tiere3d.json'), 'w'), indent=1, ensure_ascii=False)
zeilen = ['// 3D-Nahansicht der Tiere (src/nah3d.js): erzeugt mit tools/tiere3d_packen.py aus tools/tiere.py --glb, nicht von Hand',
          '// ändern. Je Tier: px_m (Bildpunkte je Meter senkrecht im gepackten Bogen; mal TIER_K aus render.js sind es die',
          '// Spieleinheiten je Meter, so ist das 3D-Tier so groß wie sein Bogen), hoehe (Meter),',
          '// gehen und rennen (Doppelschritte je Sekunde), bew (Dauer der Bewegungen in Sekunden), vorlauf (Meter je',
          '// Doppelschritt beim Gehen und Rennen; wo es steht, setzt das Spiel den Takt nach der gelaufenen Strecke).',
          'export const NAH3D_TIER = {']
for key in sorted(meta):
    d = meta[key]
    vl = f", vorlauf: {json.dumps(d['vorlauf'], separators=(',', ':'))}" if d.get('vorlauf') else ''
    zeilen.append(f"  {key}: {{ px_m: {round(d['px_m'] * BOGEN, 2)}, hoehe: {d['hoehe']}, gehen: {d['gehen']}, rennen: {d['rennen']}, bew: {json.dumps(d['bew'], separators=(',', ':'))}{vl} }},")
zeilen.append('};')
open(os.path.join(R, 'src/nah3d_tiere.js'), 'w').write('\n'.join(zeilen) + '\n')
print('gepackt', len(meta))
