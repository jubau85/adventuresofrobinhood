# Gelieferte Geräusche aufs Spielmaß bringen: Lautheit (EBU R128), Kanäle, Format.
# Art e (einmalig): Mono, Ziel -18 LUFS, höchstens 6 dB in den Begrenzer bei -1 dBFS, MP3.
# Art o (Schleife am Ort): Mono, Ziel -18 LUFS, wie e begrenzt, Ogg; nahtlos gemacht (siehe unten).
# Art b (Klangbett): Stereo, Ziel -22 LUFS, Spitze <= -1 dBFS, Ogg; nahtlos gemacht.
# Höchstens +20 dB Verstärkung; Dateien mit lauteste Stelle unter -40 dBFS gelten als leer und fallen weg.
# Bericht: <ausgang>/../normal_bericht.json
# Aufruf: python3 -I tools/geraeusche_normalisieren.py <pruefung.json> <eingang> <ausgang>; danach <ausgang>/* nach assets/sound/id/
import json, os, re, subprocess, sys, wave
import numpy as np

PR, IN, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
ZIEL = {'e': -18.0, 'o': -18.0, 'b': -22.0}
MAX_PLUS = 20.0
STUMM_PEAK = -40.0  # lauteste Stelle leiser als das: Datei gilt als leer

def messen(p, af):
    args = ['ffmpeg', '-hide_banner', '-nostats', '-i', p]
    f = (af + ',' if af else '') + 'ebur128=peak=true'
    r = subprocess.run(args + ['-af', f, '-f', 'null', '-'], capture_output=True, text=True).stderr
    i = re.findall(r'I:\s+(-?[\d.]+|-inf) LUFS', r)
    tp = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', r)
    fl = lambda s: -99.0 if s == '-inf' else float(s)
    return (fl(i[-1]) if i else -99.0), (fl(tp[-1]) if tp else -99.0)

rows = json.load(open(PR))
bericht = []
for r in rows:
    art = r['art']
    src = os.path.join(IN, r['paket'], r['datei'])
    mono = art in 'eo'
    down = 'pan=mono|c0=0.5*c0+0.5*c1' if (mono and r['ch'] == 2) else ''
    lufs, tp = messen(src, down)
    eintrag = dict(id=r['id'], art=art, s=r['s'], vorher=lufs, spitze_vorher=tp)
    if tp < STUMM_PEAK:
        eintrag['status'] = 'leer'
        bericht.append(eintrag)
        continue
    gain = ZIEL[art] - lufs
    gain = max(-30.0, min(MAX_PLUS, gain))
    if art in 'eo':
        gain = min(gain, -1.0 - tp + 6.0)  # höchstens 6 dB in den Begrenzer
    else:
        gain = min(gain, -1.0 - tp)
    lim = 'alimiter=limit=0.891:level=0:latency=1'
    ext = 'mp3' if art == 'e' else 'ogg'
    dst = os.path.join(OUT, f"{r['id']}.{ext}")
    enc = ['-c:a', 'libmp3lame', '-q:a', '4'] if ext == 'mp3' else ['-c:a', 'libvorbis', '-q:a', '4']
    base = ['ffmpeg', '-hide_banner', '-nostats', '-loglevel', 'error', '-y']
    if art in 'ob':
        # Schleife und Klangbett: Stille an den Enden weg, Ende über bis zu 1 s in den Anfang überblenden (gleiche Leistung),
        # dann dreimal hintereinander verstärken/begrenzen und das mittlere Stück nehmen: die Naht bleibt sauber.
        ch = 1 if art == 'o' else 2
        raw = subprocess.run(base + ['-i', src] + (['-af', down] if down else []) + ['-ar', '44100', '-ac', str(ch), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, dtype='<f4').reshape(-1, ch).astype(np.float64)
        laut = np.where(np.abs(x).max(axis=1) > 10 ** (-60 / 20))[0]
        x = x[laut[0]:laut[-1] + 1]
        L = int(min(44100 * 1.0, len(x) / 8))
        t = np.linspace(0, np.pi / 2, L)[:, None]
        mitte = x[L:len(x) - L]
        naht = x[len(x) - L:] * np.cos(t) + x[:L] * np.sin(t)
        y = np.concatenate([mitte, naht]).astype('<f4')
        tmp = os.path.join(OUT, '..', 'schleife_tmp.raw')
        y.tofile(tmp)
        n = len(y)
        eintrag['schleife_s'] = round(n / 44100, 2)
        filt = f'volume={gain:.2f}dB,{lim},' + f'atrim=start_sample={n}:end_sample={2 * n},asetpts=PTS-STARTPTS'
        cmd = base + ['-stream_loop', '2', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', tmp, '-af', filt] + enc + ['-map_metadata', '-1', dst]
    else:
        filt = ','.join(x for x in [down, f'volume={gain:.2f}dB'] + ([lim] if art == 'e' else []) if x)
        cmd = base + ['-i', src, '-af', filt, '-ar', '44100'] + enc + ['-map_metadata', '-1', dst]
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode:
        eintrag['status'] = 'fehler: ' + p.stderr[-200:]
        bericht.append(eintrag)
        continue
    l2, tp2 = messen(dst, '')
    eintrag.update(status='ok', gain=round(gain, 1), nachher=l2, spitze=tp2, bytes=os.path.getsize(dst), datei=os.path.basename(dst))
    bericht.append(eintrag)
    print(f"{r['id']:<8} {art} {lufs:7.1f} -> {l2:7.1f} LUFS  Spitze {tp2:6.1f}  {gain:+5.1f} dB")

json.dump(bericht, open(os.path.join(OUT, '..', 'normal_bericht.json'), 'w'), ensure_ascii=False, indent=0)
ok = [b for b in bericht if b['status'] == 'ok']
print('fertig', len(ok), 'von', len(bericht))
print('leer', [b['id'] for b in bericht if b['status'] == 'leer'])
print('fehler', [b['id'] for b in bericht if b['status'].startswith('fehler')])
for a in 'eob':
    xs = sorted(b['nachher'] for b in ok if b['art'] == a)
    if xs: print(a, 'LUFS nachher min/median/max', xs[0], xs[len(xs) // 2], xs[-1])
print('weit unter Ziel (> 4 dB)', [(b['id'], b['nachher']) for b in ok if b['nachher'] < ZIEL[b['art']] - 4])
print('Bytes gesamt', sum(b['bytes'] for b in ok))
