# Rüstungen als eigene Meshy-Modelle (statt nur umbemalter Grundfiguren): Vorschau in A-Haltung -> Bemalung -> Skelett.
# Die Bewegungen kauft das Skript nicht: tools/sprites.py überträgt sie mit --koerper von der bisherigen Figur auf das
# neue Skelett (gleiche Meshy-Knochen).
# Aufruf: python3 -I tools/meshy_ruestung.py <arbeitsordner> [modell ...] [vorschau]
#   vorschau: nur die ungefärbte Form erzeugen und ihr Bild laden (etwa 20 Credits), Bemalung und Skelett beim nächsten Lauf
# Zustand in <arbeitsordner>/auftraege.json, Dateien in <arbeitsordner>/<modell>/ (bemalt.png, farbe.png, rig.glb,
# walking.glb, running.glb). Wiederholbar: fertige Schritte werden übersprungen. Der API-Schlüssel kommt nicht aus diesem
# Skript, sondern über den Netzwerk-Proxy der Umgebung. Kosten je Modell etwa 30 (Modell und Bemalung) + 5 (Skelett).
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

# Wie die übrigen Figuren (tools/meshy_figuren.py), aber ohne großen Kopf: unter dem Helm soll er nicht aufgebläht wirken
GEO = 'realistic proportions, normal-sized head, empty open hands, A-pose, full body game character, no weapon, no shield'
TEX = 'hand-painted stylized game texture, clear flat colour areas, soft painterly shading, no dirt'
# Topfhelm um 1195: flacher Deckel, nahezu zylindrisch, eng um den Kopf (nicht breiter als der Hals plus Kettenhaube),
# zwei schmale Sehschlitze, Luftlöcher, ein senkrechtes Kreuzband vorn; darunter die Kettenhaube bis auf die Schultern
HELM = ('close-fitting flat-topped great helm of riveted dark iron, barely wider than the head, two narrow eye slits, '
        'small breathing holes, vertical strip down the face, worn over a mail coif falling onto the shoulders')
M = {
    'ritter': dict(h=1.8, p=('Anglo-Norman knight of 1195, broad-shouldered man, ' + HELM + ', knee-length chainmail hauberk, '
                             'mail mittens, mail chausses, sleeveless knee-length surcoat in flat cyan, brown leather belt, ' + GEO),
                   t=(TEX + ', dark grey iron great helm with a thin brass edge around the eye slits, the coif, sleeves, mittens '
                      'and leg mail are grey steel chainmail drawn as a fine ring pattern, the sleeveless knee-length surcoat '
                      'is pure flat cyan without any pattern, brown leather belt')),
    'ritterin': dict(h=1.7, p=('Anglo-Norman woman knight of 1195, slender female build, ' + HELM + ', knee-length chainmail '
                               'hauberk, mail mittens, mail chausses, sleeveless knee-length surcoat in flat cyan, brown leather belt, ' + GEO),
                     t=(TEX + ', dark grey iron great helm with a thin brass edge around the eye slits, the coif, sleeves, '
                        'mittens and leg mail are grey steel chainmail drawn as a fine ring pattern, the sleeveless knee-length '
                        'surcoat is pure flat cyan without any pattern, brown leather belt')),
}
# Zweiter Versuch für den Ritter: Meshy macht aus „Ritter“ gern Plattenrüstung des 14. Jahrhunderts; hier ausdrücklich nur Kette
M['ritter2'] = dict(h=1.8, p=('knight of the Third Crusade 1190, broad-shouldered man, flat-topped cylindrical great helm of dark iron '
                              'with eye slits and breathing holes, the whole body covered only in grey chainmail: mail hauberk to the '
                              'knees, mail mittens, mail leggings, no plate armour, no pauldrons, no greaves, no cloak, over the mail '
                              'a plain sleeveless knee-length cloth surcoat in flat cyan, brown leather belt, ' + GEO),
                    t=M['ritter']['t'] + ', no white plate parts', h_=None)
del M['ritter2']['h_']
args = [a for a in sys.argv[2:] if a != 'vorschau']
NUR_VORSCHAU = 'vorschau' in sys.argv[2:]
only = args or ['ritter', 'ritterin']

def stage(kind, path, body_for):
    for n in only:
        s = st.setdefault(n, {})
        k = s.get(kind)
        if k and k.get('status') not in ('FAILED', 'CANCELED', 'EXPIRED'): continue
        if kind == 'refine' and (s.get('preview') or {}).get('status') != 'SUCCEEDED': continue
        if kind == 'rig' and (s.get('refine') or {}).get('status') != 'SUCCEEDED': continue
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

stage('preview', '/openapi/v2/text-to-3d', lambda n, s: dict(mode='preview', prompt=M[n]['p'], ai_model='meshy-6', pose_mode='a-pose',
                                                            should_remesh=True, target_polycount=14000, topology='triangle'))
poll('preview', '/openapi/v2/text-to-3d')
if NUR_VORSCHAU:
    # Nur die Form ansehen (ungefärbtes Vorschaubild), bevor Bemalung und Skelett Credits kosten
    for n in only:
        r = st[n].get('preview') or {}
        if r.get('status') == 'SUCCEEDED' and r['d'].get('thumbnail_url'):
            os.makedirs(os.path.join(D, n), exist_ok=True); get(r['d']['thumbnail_url'], os.path.join(D, n, 'vorschau.png')); log(n, 'Vorschau geladen')
    sys.exit(0)
stage('refine', '/openapi/v2/text-to-3d', lambda n, s: dict(mode='refine', preview_task_id=s['preview']['id'], enable_pbr=False, texture_prompt=M[n]['t']))
poll('refine', '/openapi/v2/text-to-3d')
for n in only:
    r = st[n].get('refine') or {}
    if r.get('status') != 'SUCCEEDED': continue
    os.makedirs(os.path.join(D, n), exist_ok=True)
    if not os.path.exists(os.path.join(D, n, 'bemalt.png')):
        get(r['d']['thumbnail_url'], os.path.join(D, n, 'bemalt.png'))
        tex = (r['d'].get('texture_urls') or [{}])[0].get('base_color')
        if tex: get(tex, os.path.join(D, n, 'farbe.png'))
        get(r['d']['model_urls']['glb'], os.path.join(D, n, 'bemalt.glb'))
        log(n, 'Bemalung geladen')
stage('rig', '/openapi/v1/rigging', lambda n, s: dict(input_task_id=s['refine']['id'], height_meters=M[n]['h']))
poll('rig', '/openapi/v1/rigging')
for n in only:
    s = st[n]
    if (s.get('rig') or {}).get('status') == 'SUCCEEDED' and not os.path.exists(os.path.join(D, n, 'rig.glb')):
        r = s['rig']['d']['result']; get(r['rigged_character_glb_url'], os.path.join(D, n, 'rig.glb'))
        ba = r.get('basic_animations', {})
        for k in ('walking', 'running'):
            if ba.get(f'{k}_glb_url'): get(ba[f'{k}_glb_url'], os.path.join(D, n, f'{k}.glb'))
        log(n, 'Skelett geladen')
    elif (s.get('rig') or {}).get('status') not in (None, 'SUCCEEDED'):
        log(n, 'Skelett', (s.get('rig') or {}).get('status'), ((s.get('rig') or {}).get('d') or {}).get('task_error'))
log('fertig')
