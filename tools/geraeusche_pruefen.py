# Aufruf: python3 -I tools/geraeusche_pruefen.py <ordner mit Unterordnern je Paket>  (schreibt pruefung.json ins aktuelle Verzeichnis)
# Gelieferte Geräusche prüfen: Kennung bekannt? Format echt? Länge, Lautheit (EBU R128), Dubletten.
import os, re, sys, json, subprocess, collections
SRC = '/home/user/adventuresofrobinhood/src/geraeusche.js'
IN = sys.argv[1]
ids_spiel = {}
txt = open(SRC, encoding='utf8').read()
for m in re.finditer(r"'([A-Z]{2,3}-\d{3})':\s*\{\s*a:\s*'(\w)'", txt): ids_spiel[m.group(1)] = m.group(2)
rows = []
for paket in sorted(os.listdir(IN)):
    for f in sorted(os.listdir(os.path.join(IN, paket))):
        p = os.path.join(IN, paket, f)
        m = re.match(r'^([A-Z]{2,3}-\d{3})_(.*)\.(mp3|ogg)$', f)
        head = open(p, 'rb').read(4)
        echt = (f.endswith('.ogg') and head == b'OggS') or (f.endswith('.mp3') and (head[:3] == b'ID3' or (head[0] == 0xFF and head[1] & 0xE0 == 0xE0)))
        pr = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_name,sample_rate,channels', '-of', 'json', p], capture_output=True, text=True)
        info = json.loads(pr.stdout or '{}')
        st = (info.get('streams') or [{}])[0]
        dur = float((info.get('format') or {}).get('duration') or 0)
        lu = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        mi = re.findall(r'I:\s+(-?[\d.]+) LUFS', lu)
        pk = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', lu)
        rows.append(dict(paket=paket, datei=f, id=m.group(1) if m else None, name=m.group(2) if m else '', ext=f.rsplit('.', 1)[1],
                         echt=echt, codec=st.get('codec_name'), hz=st.get('sample_rate'), ch=st.get('channels'), s=round(dur, 2),
                         lufs=float(mi[-1]) if mi else None, art=ids_spiel.get(m.group(1)) if m else None))
json.dump(rows, open('pruefung.json', 'w'), ensure_ascii=False, indent=0)
print('Dateien', len(rows), '| Kennungen im Spiel', len(ids_spiel))
print('ohne Kennung', [r['datei'] for r in rows if not r['id']])
print('Kennung unbekannt', [r['datei'] for r in rows if r['id'] and not r['art']])
print('Format falsch', [r['datei'] for r in rows if not r['echt'] or not r['codec']])
c = collections.Counter(r['id'] for r in rows)
print('doppelt', {k: [r['paket'] + '/' + r['datei'] for r in rows if r['id'] == k] for k, v in c.items() if v > 1})
print('Arten', collections.Counter(r['art'] for r in rows), 'Endungen', collections.Counter((r['art'], r['ext']) for r in rows))
print('Codecs', collections.Counter((r['codec'], r['hz'], r['ch']) for r in rows))
L = sorted(r['lufs'] for r in rows if r['lufs'] is not None and r['lufs'] > -70)
print('LUFS min/median/max', L[0], L[len(L)//2], L[-1])
for a in 'eob':
    d = sorted(r['s'] for r in rows if r['art'] == a)
    if d: print('Länge', a, 'min', d[0], 'median', d[len(d)//2], 'max', d[-1])
print('leise/stumm', [(r['datei'], r['lufs']) for r in rows if r['lufs'] is None or r['lufs'] < -35][:20])
print('laut', [(r['datei'], r['lufs']) for r in rows if r['lufs'] is not None and r['lufs'] > -12][:20])
print('Klangbett kurz (<30 s)', [(r['datei'], r['s']) for r in rows if r['art'] == 'b' and r['s'] < 30][:20])
