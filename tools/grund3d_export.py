# Grundfigur fürs Spiel (src/grund3d.js): die Gruppen aus tools/grundfigur.py (gruppe … und bewegungen …) verdichtet
# nach assets/modelle/grund_<gruppe>.glb und bew_grund_<gruppe>.glb, dazu src/grund3d_daten.js mit Größe, Formen und
# den Bewegungen (Dauer, Schleife) je Gruppe.
# In den Bewegungen fallen Spuren weg, die sich nie ändern und der Ruhelage des Knochens gleichen (Größe, meist auch
# Lage): sie ändern nichts und kosten nur Platz.
# Aufruf: python3 -I tools/grund3d_export.py <ordner mit <g>_v.glb, bew_<g>.glb, bew_<g>.json> [gruppen …]
import json, os, struct, sys
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
sys.path.insert(0, HIER)
from glb_verdichten import lesen, accessor_daten, verdichten  # noqa: E402

def schreiben(pfad, j, bin_):
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    bin_ = bin_ + b'\0' * ((-len(bin_)) % 4)
    with open(pfad, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(bin_)))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(bin_)) + b'BIN\0' + bin_)

def ruhe(nd, pfad):
    if pfad == 'translation': return np.array(nd.get('translation', [0, 0, 0]), float)
    if pfad == 'rotation': return np.array(nd.get('rotation', [0, 0, 0, 1]), float)
    return np.array(nd.get('scale', [1, 1, 1]), float)

def bewegungen_ausduennen(ein, aus):
    j, bin_ = lesen(ein); weg = 0; alle = 0
    for an in j['animations']:
        bleiben = []
        for c in an['channels']:
            alle += 1
            d = accessor_daten(j, bin_, an['samplers'][c['sampler']]['output']).astype(float)
            r = ruhe(j['nodes'][c['target']['node']], c['target']['path'])
            fest = np.abs(d - d[0]).max() < 1e-5
            if fest and c['target']['path'] == 'rotation': fest = min(np.abs(d[0] - r).max(), np.abs(d[0] + r).max()) < 1e-4
            elif fest: fest = np.abs(d[0] - r).max() < 1e-5
            if fest: weg += 1; continue
            bleiben.append(c)
        # Sampler neu nummerieren
        alt = an['samplers']; an['samplers'] = []
        for c in bleiben:
            an['samplers'].append(alt[c['sampler']]); c['sampler'] = len(an['samplers']) - 1
        an['channels'] = bleiben
    schreiben(aus, j, bin_)
    return weg, alle

def hoehe(j, bin_):
    for nd in j['nodes']:
        if nd.get('name') == 'koerper_kopf':
            a = j['accessors'][j['meshes'][nd['mesh']]['primitives'][0]['attributes']['POSITION']]
            return round(a['max'][1], 3)
    return 1.75

def main():
    quelle = sys.argv[1]; gruppen = sys.argv[2:] or ['mann', 'frau', 'kind']
    daten = {}
    for g in gruppen:
        fig = os.path.join(WURZEL, 'assets', 'modelle', f'grund_{g}.glb')
        n = verdichten(os.path.join(quelle, f'{g}_v.glb'), fig)
        j, bin_ = lesen(fig)
        formen = (j['meshes'][0].get('extras') or {}).get('targetNames') or []
        tmp = os.path.join(quelle, f'bew_{g}_duenn.glb')
        weg, alle = bewegungen_ausduennen(os.path.join(quelle, f'bew_{g}.glb'), tmp)
        bew = os.path.join(WURZEL, 'assets', 'modelle', f'bew_grund_{g}.glb')
        m = verdichten(tmp, bew); os.remove(tmp)
        acts = json.load(open(os.path.join(quelle, f'bew_{g}.json')))
        griff = acts.pop('_griff', None)
        daten[g] = {'hoehe': hoehe(j, bin_), 'formen': formen,
                    'bew': {k: [round(v['dauer'], 4), 1 if v['schleife'] else 0] + ([v['stuetze']] if v.get('stuetze') else [])
                            for k, v in acts.items()}}
        if griff: daten[g]['griff'] = griff
        print(g, 'Figur', n // 1024, 'KB, Bewegungen', m // 1024, 'KB,', weg, 'von', alle, 'Spuren weg', flush=True)
    # Muster-Atlas (4 × 2 Kacheln) als acht Graustufen-Lagen hintereinander, für eine Textur mit Lagen im Spiel
    from PIL import Image
    im = np.asarray(Image.open(os.path.join(WURZEL, 'assets', 'modelle', 'grund_kacheln.png')).convert('RGB'), np.float32) / 255
    h, w = im.shape[:2]; n = h // 2
    hell = im[..., 0] * 0.2126 + im[..., 1] * 0.7152 + im[..., 2] * 0.0722
    lagen = [hell[(i // 4) * n:(i // 4 + 1) * n, (i % 4) * n:(i % 4 + 1) * n] for i in range(8)]
    roh = np.clip(np.round(np.stack(lagen) * 255), 0, 255).astype(np.uint8)
    roh.tofile(os.path.join(WURZEL, 'assets', 'modelle', 'grund_kacheln.bin'))
    print('Kacheln', roh.shape, flush=True)
    pfad = os.path.join(WURZEL, 'src', 'grund3d_daten.js')
    alt = {}
    if os.path.exists(pfad):
        s = open(pfad).read(); s = s[s.index('GRUND3D = ') + 10:]; alt = json.loads(s[:s.rindex('}') + 1])
    alt.update(daten)
    with open(pfad, 'w') as f:
        f.write('// Grundfigur (src/grund3d.js): erzeugt mit tools/grund3d_export.py, nicht von Hand ändern.\n')
        f.write('// Je Gruppe Scheitelhöhe in Metern, Körperformen (Reihenfolge der Morph-Ziele) und Bewegungen [Dauer, Schleife,\n')
        f.write('// [[ab Sekunde, Träger der Waffe], …] wo nicht die rechte Hand sie trägt (tools/grund_bewegungen.py, STUETZE)],\n')
        f.write('// griff: Handfläche und Daumenachse beider Hände in der Ruhelage (grund_bewegungen.griff_ruhe)\n')
        f.write('// (assets/modelle/grund_<gruppe>.glb, bew_grund_<gruppe>.glb).\n')
        f.write(f'export const GRUND3D_KACHEL = {n};\n')
        f.write('export const GRUND3D = ' + json.dumps(alt, ensure_ascii=False, separators=(',', ':')) + ';\n')

if __name__ == '__main__':
    main()
