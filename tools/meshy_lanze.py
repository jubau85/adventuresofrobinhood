# Kriegslanze bei Meshy: Vorschau (Form) -> Bemalung. Nur Schaft und Eisen; den Wimpel setzt tools/lanze.py in Blender
# dazu (flattert in Bildern, Magenta für die Farbe des Reiters).
# Aufruf: python3 -I tools/meshy_lanze.py <arbeitsordner> [teil ...]
# Zustand in <arbeitsordner>/auftraege.json (ein zweiter Aufruf setzt fort, ohne erneut zu bezahlen),
# Ergebnis <arbeitsordner>/<teil>.glb und <teil>_bild.png.
# Der API-Schlüssel kommt nicht aus diesem Skript, sondern über den Netzwerk-Proxy der Umgebung.
import json, os, sys, time, urllib.request, urllib.error
D = os.path.abspath(sys.argv[1]); os.makedirs(D, exist_ok=True)
STATE = os.path.join(D, 'auftraege.json')
st = json.load(open(STATE)) if os.path.exists(STATE) else {}
def save(): json.dump(st, open(STATE, 'w'), indent=1)
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def req(path, body=None):
    for k in range(4):
        try:
            r = urllib.request.Request('https://api.meshy.ai' + path, data=json.dumps(body).encode() if body is not None else None,
                                       headers={'Content-Type': 'application/json'}, method='POST' if body is not None else 'GET')
            with urllib.request.urlopen(r, timeout=90) as rr: return json.loads(rr.read())
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:400]; log('HTTP', e.code, path, msg)
            if e.code in (400, 401, 402, 403, 404, 422): raise
        except Exception as e: log('Netz', path, e)
        time.sleep(5 * (k + 1))
    raise RuntimeError('keine Antwort ' + path)
def get(url, out):
    for k in range(4):
        try: urllib.request.urlretrieve(url, out); return
        except Exception as e: log('Laden', out, e); time.sleep(5)
    raise RuntimeError('Laden fehlgeschlagen ' + out)

STYLE = 'hand-painted medieval game texture, painterly shading, weathered and used, '
PARTS = {
    'kriegslanze': (
        'a single medieval cavalry war lance around the year 1190, lying perfectly straight and horizontal: a long slender round '
        'shaft of ash wood about twelve feet long, thickest at the hand grip a third from the rear end and tapering to the front, '
        'a narrow leaf-shaped iron spearhead with a socket at the front tip, a leather-wrapped grip, a small iron butt cap at the '
        'rear end, no flag, no pennant, no hand guard, no people, no horse, no ground, isolated object, game asset',
        STYLE + 'light brown ash wood with fine grain, dark brown leather grip wrapped with cord, polished grey iron spearhead '
        'with a sharp edge, dark iron butt cap'),
}
only = sys.argv[2:] or list(PARTS)

def stage(kind, path, body_for):
    for n in only:
        s = st.setdefault(n, {})
        k = s.get(kind)
        if k and k.get('status') not in ('FAILED', 'CANCELED', 'EXPIRED'): continue
        if kind == 'refine' and (s.get('preview') or {}).get('status') != 'SUCCEEDED': continue
        r = req(path, body_for(n, s)); s[kind] = {'id': r['result'], 'status': 'PENDING'}; save(); log(n, kind, 'gestartet', r['result'])
def poll(kind, path):
    while True:
        pend = [n for n in only if (st[n].get(kind) or {}).get('status') not in ('SUCCEEDED', 'FAILED', 'CANCELED', 'EXPIRED', None)]
        if not pend: return
        for n in pend:
            k = st[n][kind]; d = req(f'{path}/{k["id"]}')
            if d.get('status') != k.get('status'): log(n, kind, d.get('status'), d.get('progress'), d.get('task_error') or '')
            st[n][kind] = {'id': k['id'], 'status': d.get('status'), 'progress': d.get('progress'), 'd': d}
        save(); time.sleep(15)

sym = lambda n: 'auto'
stage('preview', '/openapi/v2/text-to-3d', lambda n, s: dict(mode='preview', prompt=PARTS[n][0], ai_model='meshy-6', should_remesh=True,
                                                            target_polycount=16000, topology='triangle', symmetry_mode=sym(n)))
poll('preview', '/openapi/v2/text-to-3d')
stage('refine', '/openapi/v2/text-to-3d', lambda n, s: dict(mode='refine', preview_task_id=s['preview']['id'], enable_pbr=False, texture_prompt=PARTS[n][1]))
poll('refine', '/openapi/v2/text-to-3d')
for n in only:
    r = (st[n].get('refine') or {})
    if r.get('status') != 'SUCCEEDED': log(n, 'nicht fertig', r.get('status'), (st[n].get('preview') or {}).get('status')); continue
    out = os.path.join(D, f'{n}.glb')
    if not os.path.exists(out):
        get(r['d']['model_urls']['glb'], out)
        if r['d'].get('thumbnail_url'): get(r['d']['thumbnail_url'], os.path.join(D, f'{n}_bild.png'))
        log(n, 'geladen')
log('fertig')
