# Meshy-Skelett und Bewegungen für die Grundfigur (tools/grundfigur.py): Der Grundkörper (Mann, mittlere Form) wird bei
# Meshy mit einem Skelett versehen, dann kommen die Bewegungen aus der Meshy-Bibliothek in Bündeln auf genau diesen
# Körper. tools/grundfigur.py überträgt sie danach richtungstreu auf das eigene Skelett aller Körperformen.
# Aufruf: python3 -I tools/meshy_grundfigur.py [pruefen|skelett|bewegungen|warten|laden]
# Zustand (nur Nummern, Status, Kosten) in quellen/meshy/grundfigur/auftraege.json. Der API-Schlüssel kommt nicht aus
# diesem Skript, sondern über den Netzwerk-Proxy der Umgebung.
import base64, json, os, sys, time, urllib.request, urllib.error
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(R, 'quellen', 'meshy', 'grundfigur')
STATE = os.path.join(D, 'auftraege.json')
MODE = sys.argv[1] if len(sys.argv) > 1 else 'pruefen'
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

# Meshy-Bibliothek: Nummer -> Spielname. Bündel zu höchstens 10 Bewegungen je Auftrag (mehr nimmt Meshy nicht) (3 Credits je Bewegung).
BEW = {
    # Stehen und Gehen
    0: 'stehen', 11: 'stehen2', 89: 'kampfhaltung', 30: 'gehen', 1: 'gehen_frau', 14: 'laufen', 510: 'sturmlauf',
    21: 'vorruecken', 20: 'kampf_zurueck', 544: 'rueckwaerts', 548: 'rueckzug_schild', 559: 'schleichen',
    553: 'gehen_alt', 555: 'humpeln', 560: 'speer_gehen', 551: 'tragen', 552: 'eimer', 524: 'pirschen', 228: 'bogen_gehen',
    # Waffen
    219: 'schlag', 97: 'schlag_links', 240: 'stich', 242: 'wuchthieb', 221: 'aufwaertshieb', 105: 'kombination', 4: 'angriff',
    237: 'hacken', 128: 'haemmern', 99: 'maehen', 147: 'parade', 149: 'parade_beid', 138: 'abwehr', 220: 'schildstoss',
    239: 'werfen', 224: 'bogen', 222: 'bogen_koecher', 231: 'bogen_zielen', 170: 'nachladen', 165: 'nachladen_knie',
    # Treffer, Fallen, Aufstehen
    178: 'getroffen', 179: 'getroffen2', 171: 'getroffen_bauch', 184: 'fallen_vor', 189: 'fallen_rueck', 188: 'sterben',
    187: 'niederschlag', 344: 'aufstehen',
    # Alltag
    276: 'aufheben', 274: 'aufheben_frau', 283: 'jaeten', 284: 'sammeln', 342: 'trinken', 343: 'sitzen_trinken',
    33: 'sitzen_bank', 32: 'sitzen_bank_frau', 363: 'sitzen', 56: 'plaudern', 313: 'reden', 308: 'reden_eifrig',
    311: 'schimpfen', 41: 'verbeugen', 365: 'knien', 298: 'jubeln', 412: 'sieg', 290: 'winken', 269: 'schlafen',
    266: 'liegen', 261: 'schieben', 437: 'leiter', 441: 'treppe', 31: 'verschnaufen', 391: 'schmerz', 336: 'umsehen',
}
BUENDEL = 10
def buendel():
    ids = list(BEW); return [ids[i:i + BUENDEL] for i in range(0, len(ids), BUENDEL)]
def done(s): return s.get('status') in ('SUCCEEDED', 'FAILED', 'CANCELED', 'EXPIRED')

if MODE == 'pruefen':
    print(req('/openapi/v1/balance')); print(json.dumps(st, indent=1)); print(len(BEW), 'Bewegungen,', len(buendel()), 'Bündel')
elif MODE == 'skelett':
    if st.get('rig') and st['rig'].get('status') not in ('FAILED', 'CANCELED', 'EXPIRED'): log('Skelett schon da/unterwegs')
    else:
        data = 'data:application/octet-stream;base64,' + base64.b64encode(open(os.path.join(D, 'koerper_mann.glb'), 'rb').read()).decode()
        r = req('/openapi/v1/rigging', dict(model_url=data, height_meters=1.75))
        st['rig'] = {'id': r['result'], 'status': 'PENDING'}; save(); log('Skelett gestartet', r['result'])
elif MODE == 'bewegungen':
    if st.get('rig', {}).get('status') != 'SUCCEEDED': log('kein Skelett'); sys.exit(1)
    an = st.setdefault('anim', [])
    for i, ids in enumerate(buendel()):
        if i < len(an) and an[i].get('status') not in ('FAILED', 'CANCELED', 'EXPIRED'): continue
        r = req('/openapi/v1/animations', dict(rig_task_id=st['rig']['id'], action_ids=ids))
        e = {'id': r['result'], 'status': 'PENDING', 'actions': ids}
        if i < len(an): an[i] = e
        else: an.append(e)
        save(); log('Bündel', i, 'gestartet', r['result'], len(ids))
elif MODE == 'warten':
    while True:
        offen = ([('rigging', st['rig'])] if st.get('rig') and not done(st['rig']) else []) + \
                [('animations', a) for a in st.get('anim', []) if not done(a)]
        if not offen: break
        for art, s in offen:
            d = req(f"/openapi/v1/{art}/{s['id']}")
            if d.get('status') != s.get('status'):
                te = d.get('task_error'); te = te.get('message', '') if isinstance(te, dict) else (te or '')
                log(art, s['id'][:8], d.get('status'), d.get('progress'), te)
            s.update(status=d.get('status'), credits=d.get('consumed_credits'))
        save(); time.sleep(15)
    log('fertig', st.get('rig', {}).get('status'), [a.get('status') for a in st.get('anim', [])])
elif MODE == 'laden':
    if st.get('rig', {}).get('status') == 'SUCCEEDED' and not os.path.exists(os.path.join(D, 'rig.glb')):
        d = req(f"/openapi/v1/rigging/{st['rig']['id']}")
        urllib.request.urlretrieve(d['result']['rigged_character_glb_url'], os.path.join(D, 'rig.glb')); log('rig.glb')
    for i, a in enumerate(st.get('anim', [])):
        out = os.path.join(D, f'bewegungen_{i}.glb')
        if a.get('status') != 'SUCCEEDED' or os.path.exists(out): continue
        d = req(f"/openapi/v1/animations/{a['id']}")
        url = (d.get('result') or {}).get('animation_glb_url')
        if not url: log('Bündel', i, 'ohne Ergebnis', list((d.get('result') or {}).keys())); continue
        for t in range(4):
            try: urllib.request.urlretrieve(url, out); break
            except Exception as e: log('Laden', i, e); time.sleep(5)
        log(f'bewegungen_{i}.glb', os.path.getsize(out) // 1024, 'KB')
    json.dump({str(k): v for k, v in BEW.items()}, open(os.path.join(D, 'bewegungen.json'), 'w'), ensure_ascii=False, indent=0)
