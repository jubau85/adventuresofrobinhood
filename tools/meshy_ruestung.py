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
# Alle übrigen Rüstungen als eigene Modelle (statt umbemalter Kittel): m_ für Held und Fußsoldaten, w_ für die Ritterin.
# Die Wappenfarbe sitzt jeweils auf einer cyanfarbenen Fläche (Gambeson, Wollrock, Überwurf), die sich einfärben lässt.
MANN = 'broad-shouldered man, '
FRAU = 'slender female build, '
def ruestung(wer, teile, farbe):
    return (wer + teile + ', ' + GEO, TEX + ', ' + farbe)
OHNE = 'bare head with short hair, '
OHNE_W = 'bare head with long hair in a braid, '
NASAL = 'conical iron helmet with a nose guard worn over a mail coif, '
TEILE = {
    'gambeson': (OHNE, 'knee-length quilted padded gambeson with vertical stitched quilting dyed flat cyan, long padded sleeves, '
                 'brown leather belt, dark woollen hose, leather boots',
                 'the quilted gambeson is pure flat cyan with slightly darker stitch lines, brown leather belt and boots, dark grey hose'),
    'leder': (OHNE, 'hip-length sleeveless jerkin of thick hardened brown leather laced at the sides, worn over a knee-length flat '
              'cyan wool tunic with long sleeves, leather bracers, brown belt, dark hose, leather boots',
              'dark brown hardened leather with worn edges, the tunic and sleeves underneath are pure flat cyan, brown boots'),
    'kette': (NASAL, 'knee-length grey chainmail hauberk with long mail sleeves, over the mail a short sleeveless flat cyan cloth '
              'tabard reaching the hips, brown leather belt, dark woollen hose and leather boots, no mail leggings, no plate armour',
              'grey steel chainmail drawn as a fine ring pattern, dark iron helmet, the tabard is pure flat cyan, brown belt and boots'),
    'schuppe': (NASAL, 'hip-length coat of small overlapping iron scales with short sleeves, under it a knee-length flat cyan wool '
                'tunic with long cyan sleeves visible below the scales, brown leather belt, dark hose, leather boots, no plate armour',
                'dark grey iron scales with bright edges, dark iron helmet, the tunic and sleeves are pure flat cyan, brown belt and boots'),
}
for v, (kopf, teile, farbe) in TEILE.items():
    p_, t_ = ruestung('man-at-arms of 1190, ' + MANN + kopf, teile, farbe); M[f'm_{v}'] = dict(h=1.8, p=p_, t=t_)
    p_, t_ = ruestung('woman-at-arms of 1190, ' + FRAU + (OHNE_W if kopf == OHNE else kopf), teile, farbe); M[f'w_{v}'] = dict(h=1.7, p=p_, t=t_)
# Ritterin: wie ritter2, nur Kette und Topfhelm, keine Platten
M['w_ritter'] = dict(h=1.7, p=M['ritter2']['p'].replace('knight of the Third Crusade 1190, broad-shouldered man',
                                                      'woman knight of the Third Crusade 1190, slender female build'), t=M['ritter2']['t'])
# Neue Bemalung auf derselben Form (nur Bemalung und Skelett, etwa 15 Credits): Der Held soll in jeder Stufe dasselbe
# Gesicht haben wie der Edelmann (helle Haut, kurzes dunkelbraunes Haar, kurzer Bart); die Schuppen sind Eisen, nicht cyan
GESICHT = ', fair skin, short dark brown hair and a short dark brown beard'
NEU_BEMALT = {
    'm_gambeson2': ('m_gambeson', TEX + ', the quilted gambeson including both long padded sleeves is pure flat cyan with slightly darker '
                    'stitch lines, brown leather belt and boots, dark grey hose' + GESICHT),
    'm_leder2': ('m_leder', TEX + ', dark brown hardened leather with worn edges, the tunic and sleeves underneath are pure flat cyan, '
                 'brown boots' + GESICHT),
    'm_schuppe2': ('m_schuppe', TEX + ', the scale coat is made of dark grey iron scales with bright metal edges, not coloured, dark iron '
                   'helmet, only the tunic skirt below the scales and the long sleeves are pure flat cyan, brown belt and boots'),
}
for _n, (_von, _t) in NEU_BEMALT.items(): M[_n] = dict(h=M[_von]['h'], p=M[_von]['p'], t=_t, von=_von)
for _n, _m in M.items(): assert len(_m['p']) <= 800 and len(_m['t']) <= 600, (_n, len(_m['p']), len(_m['t']))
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

for n in only:
    # Neue Bemalung: die Vorschau (Form) des Ausgangsmodells übernehmen statt eine neue zu bezahlen
    if M[n].get('von') and not (st.get(n) or {}).get('preview') and (st.get(M[n]['von']) or {}).get('preview', {}).get('status') == 'SUCCEEDED':
        st[n] = {'preview': st[M[n]['von']]['preview']}; save()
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
