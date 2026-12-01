# Besondere Gebäude als Meshy-Modelle (Text zu 3D: Vorschau, dann Bemalung), danach in Blender mit der Spielkamera
# gerendert (tools/bau_rendern.py). Wohnhäuser bleiben im Blender-Baukasten (tools/haus_baukasten.py).
# Aufruf: python3 -I tools/meshy_bauten.py <arbeitsordner> [bau ...] [vorschau]
#   vorschau: nur die Form erzeugen und ihr Bild laden (etwa 20 Credits je Bau), Bemalung beim nächsten Lauf (10 Credits)
# Zustand in <arbeitsordner>/auftraege.json, Modelle als <bau>.glb. Der API-Schlüssel kommt nicht aus diesem Skript,
# sondern über den Netzwerk-Proxy der Umgebung.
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

# Gemeinsam: ein einzelnes Gebäude ohne Boden, Menschen und Tiere, damit es sich sauber freistellen und einpassen lässt
ALONE = ', a single building standing alone, no ground plane, no terrain, no people, no animals, game asset'
STYLE = 'hand-painted medieval game texture, painterly shading, weathered and lived-in, '
BAU = {
    'taverne': (
        'medieval English village alehouse around the year 1190, long two-storey timber-framed house with whitewashed '
        'wattle-and-daub walls between dark oak beams, steep thick thatched roof with a smoke hole, an ale-stake pole with '
        'a green bush hanging over the low wooden door, small shuttered windows, low stone plinth, wooden bench and two '
        'barrels beside the door' + ALONE,
        STYLE + 'dark weathered oak beams, off-white lime-washed daub with stains, golden-brown thatch with moss, grey '
        'stone plinth, worn wooden door with iron hinges, green leafy bush on the ale-stake'),
}
args = [a for a in sys.argv[2:] if a != 'vorschau']
NUR_VORSCHAU = 'vorschau' in sys.argv[2:]
only = args or list(BAU)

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

stage('preview', '/openapi/v2/text-to-3d', lambda n, s: dict(mode='preview', prompt=BAU[n][0], ai_model='meshy-6', should_remesh=True,
                                                            target_polycount=40000, topology='triangle'))
poll('preview', '/openapi/v2/text-to-3d')
if NUR_VORSCHAU:
    for n in only:
        r = st[n].get('preview') or {}
        if r.get('status') == 'SUCCEEDED' and r['d'].get('thumbnail_url'): get(r['d']['thumbnail_url'], os.path.join(D, f'{n}_vorschau.png')); log(n, 'Vorschau geladen')
    sys.exit(0)
stage('refine', '/openapi/v2/text-to-3d', lambda n, s: dict(mode='refine', preview_task_id=s['preview']['id'], enable_pbr=False, texture_prompt=BAU[n][1]))
poll('refine', '/openapi/v2/text-to-3d')
for n in only:
    r = st[n].get('refine') or {}
    if r.get('status') != 'SUCCEEDED': log(n, 'nicht fertig', r.get('status'), (st[n].get('preview') or {}).get('status')); continue
    out = os.path.join(D, f'{n}.glb')
    if not os.path.exists(out):
        get(r['d']['model_urls']['glb'], out)
        if r['d'].get('thumbnail_url'): get(r['d']['thumbnail_url'], os.path.join(D, f'{n}_bild.png'))
        log(n, 'geladen')
log('fertig')
