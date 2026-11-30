# Neue Bewegungen bei Meshy für die Figuren aus dem Archiv (quellen/meshy): neues Skelett aus dem gesicherten Modell,
# dann Bewegungen aus der Meshy-Bibliothek; was herauskommt, landet gleich wieder im Archiv.
# Aufruf: python3 -I tools/meshy_animationen.py <archiv> [pruefen|skelett|bewegungen|warten|laden] [figur ...]
# Zustand (nur Nummern, Status und Kosten) in <archiv>/auftraege_neu.json. Der API-Schlüssel kommt nicht aus diesem
# Skript, sondern über den Netzwerk-Proxy der Umgebung.
import base64, json, os, sys, time, urllib.request, urllib.error
Q = os.path.abspath(sys.argv[1]); MODE = sys.argv[2] if len(sys.argv) > 2 else 'pruefen'
STATE = os.path.join(Q, 'auftraege_neu.json')
st = json.load(open(STATE)) if os.path.exists(STATE) else {}
def save(): json.dump(st, open(STATE, 'w'), indent=1, ensure_ascii=False)
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def req(path, body=None):
    for k in range(4):
        try:
            r = urllib.request.Request('https://api.meshy.ai' + path, data=json.dumps(body).encode() if body is not None else None,
                                       headers={'Content-Type': 'application/json'}, method='POST' if body is not None else 'GET')
            with urllib.request.urlopen(r, timeout=180) as rr: return json.loads(rr.read())
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:400]; log('HTTP', e.code, path, msg)
            if e.code in (400, 401, 402, 403, 404, 422): raise
        except Exception as e: log('Netz', path, e)
        time.sleep(5 * (k + 1))
    raise RuntimeError('keine Antwort ' + path)

# Kampf: Kampfhaltung, Schild hoch, Parade, Schildstoß, wuchtiger Hieb, Sturmlauf, vornüber und rücklings fallen
KAMPF = {89: 'kampfhaltung', 138: 'abwehr', 147: 'parade', 220: 'schildstoss', 242: 'wuchthieb', 9: 'sturmlauf', 184: 'fallen_vor', 189: 'fallen_rueck'}
# Leute: tödlich getroffen zusammensinken, verwundet humpeln, geduckt zurückweichen
ZIVIL = {188: 'sterben', 111: 'humpeln', 404: 'zurueckweichen'}
FIG = {
    'held': ('held/bemalt.glb', 1.8, KAMPF), 'soldat': ('figuren/soldat/rig.glb', 1.8, KAMPF),
    'ritterin': ('figuren/ritterin/rig.glb', 1.7, KAMPF), 'jaeger': ('figuren/jaeger/rig.glb', 1.78, KAMPF),
    'bauer': ('figuren/bauer/bemalt.glb', 1.75, ZIVIL), 'frau': ('figuren/frau/rig.glb', 1.65, ZIVIL), 'kind': ('figuren/kind/rig.glb', 1.25, ZIVIL),
    'buerger': ('figuren/buerger/rig.glb', 1.76, ZIVIL), 'handwerker': ('figuren/handwerker/rig.glb', 1.78, ZIVIL),
    'geistlicher': ('figuren/geistlicher/rig.glb', 1.72, ZIVIL), 'bettler': ('figuren/bettler/rig.glb', 1.7, ZIVIL),
}
only = sys.argv[3:] or list(FIG)
def folder(n): return os.path.join(Q, 'held' if n == 'held' else f'figuren/{n}')
def done(s): return s.get('status') in ('SUCCEEDED', 'FAILED', 'CANCELED', 'EXPIRED')

if MODE == 'pruefen':
    print(req('/openapi/v1/balance'))
    for n in only: s = st.get(n, {}); log(n, {k: (v.get('status'), v.get('credits')) for k, v in s.items() if isinstance(v, dict)})
elif MODE == 'skelett':
    for n in only:
        s = st.setdefault(n, {})
        if s.get('rig') and s['rig'].get('status') not in ('FAILED', 'CANCELED', 'EXPIRED'): log(n, 'Skelett schon da/unterwegs'); continue
        path, h, _ = FIG[n]
        data = 'data:application/octet-stream;base64,' + base64.b64encode(open(os.path.join(Q, path), 'rb').read()).decode()
        r = req('/openapi/v1/rigging', dict(model_url=data, height_meters=h))
        s['rig'] = {'id': r['result'], 'status': 'PENDING'}; save(); log(n, 'Skelett gestartet', r['result'])
elif MODE == 'bewegungen':
    for n in only:
        s = st.get(n, {})
        if s.get('rig', {}).get('status') != 'SUCCEEDED': log(n, 'kein Skelett'); continue
        if s.get('anim') and s['anim'].get('status') not in ('FAILED', 'CANCELED', 'EXPIRED'): log(n, 'Bewegungen schon unterwegs'); continue
        acts = list(FIG[n][2])
        r = req('/openapi/v1/animations', dict(rig_task_id=s['rig']['id'], action_ids=acts))
        s['anim'] = {'id': r['result'], 'status': 'PENDING', 'actions': acts}; save(); log(n, 'Bewegungen gestartet', r['result'])
elif MODE == 'warten':
    while True:
        open_ = [(n, k) for n in only for k in ('rig', 'anim') if st.get(n, {}).get(k) and not done(st[n][k])]
        if not open_: break
        for n, k in open_:
            d = req(f"/openapi/v1/{'rigging' if k == 'rig' else 'animations'}/{st[n][k]['id']}")
            if d.get('status') != st[n][k].get('status'): log(n, k, d.get('status'), d.get('progress'), (d.get('task_error') or {}).get('message', '') if isinstance(d.get('task_error'), dict) else d.get('task_error') or '')
            st[n][k].update(status=d.get('status'), credits=d.get('consumed_credits'))
        save(); time.sleep(15)
    for n in only: log(n, {k: (st[n][k].get('status'), st[n][k].get('credits')) for k in ('rig', 'anim') if st.get(n, {}).get(k)})
elif MODE == 'laden':
    for n in only:
        s = st.get(n, {})
        for k, name, key in (('rig', 'rig_neu.glb', 'rigged_character_glb_url'), ('anim', 'aktionen_neu.glb', 'animation_glb_url')):
            if s.get(k, {}).get('status') != 'SUCCEEDED': continue
            out = os.path.join(folder(n), name)
            if os.path.exists(out): continue
            d = req(f"/openapi/v1/{'rigging' if k == 'rig' else 'animations'}/{s[k]['id']}")
            url = (d.get('result') or {}).get(key)
            if not url: log(n, k, 'ohne Ergebnis'); continue
            for t in range(4):
                try: urllib.request.urlretrieve(url, out); break
                except Exception as e: log('Laden', n, e); time.sleep(5)
            log(n, name, os.path.getsize(out) // 1024, 'KB')
        if s.get('anim', {}).get('status') == 'SUCCEEDED':
            json.dump({str(a): FIG[n][2][a] for a in FIG[n][2]}, open(os.path.join(folder(n), 'aktionen_neu.json'), 'w'), ensure_ascii=False)
