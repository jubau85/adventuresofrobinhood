# Wagen und Blide bei Meshy: je Teil Vorschau (Form) -> Bemalung. Die Wagenkästen ohne Räder und ein einzelnes Rad, die
# Blide als Gestell und Wurfarm getrennt: So dreht tools/wagen.py in Blender die Räder um ihre Achse und schwingt den
# Arm um seinen Drehpunkt.
# Aufruf: python3 -I tools/meshy_wagen.py <arbeitsordner> [teil ...]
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

NO = 'no wheels, no horse, no people, no ground, isolated object, game asset'
STYLE = 'hand-painted medieval game texture, painterly shading, weathered and used, '
PARTS = {
    'kutsche': (
        'the body of a medieval enclosed tax collector coach around the year 1190: a heavy box carriage of painted oak planks with '
        'iron fittings, a small door with a barred window on each side, a flat roof with a large iron-bound treasure chest strapped '
        'on top, a driver bench in front, two short wooden shafts in front for one horse, resting on two axle beams, ' + NO,
        STYLE + 'dark red painted wood with brown oak edges, black iron bands and rivets, dark brown chest with iron straps and a padlock'),
    'post': (
        'the body of a medieval enclosed travel coach for messengers around the year 1190: a box carriage of wooden planks with a '
        'curved roof, a small window on each side, a driver bench in front with a hanging brass horn, leather straps and a mail '
        'bag tied on the roof, two short wooden shafts in front for one horse, resting on two axle beams, ' + NO,
        STYLE + 'dark green painted wood with golden trim, black iron fittings, brown leather straps, a brass horn'),
    'gaukler': (
        'the body of a medieval covered wagon of travelling jugglers: a low wooden wagon bed with a round canvas cover on wooden '
        'hoops, small pennants on the front hoop, a driver bench in front, two short wooden shafts for one horse, resting on two '
        'axle beams, ' + NO,
        STYLE + 'the canvas cover painted in broad stripes of red and cream, brown wooden bed, small colourful pennants'),
    'karren': (
        'the bed of a medieval farmer cart: a low open wooden cart bed with plank sides, loaded with burlap grain sacks, a small '
        'barrel and a bundle of hay, two long wooden shafts in front for one horse, resting on two axle beams, ' + NO,
        STYLE + 'light brown rough planks, beige burlap sacks, golden hay, dark brown barrel with iron hoops'),
    'handel': (
        'the bed of a medieval merchant wagon: an open wooden wagon bed with tall plank sides, loaded with wooden crates, bales of '
        'cloth tied with rope and wine barrels, a tied canvas tarp over the rear half, a driver bench in front, two wooden shafts '
        'for one horse, resting on two axle beams, ' + NO,
        STYLE + 'brown oak planks, light wooden crates, blue and red cloth bales, dark barrels with iron hoops, beige canvas tarp, ropes'),
    'rad': (
        'a single medieval wooden cart wheel standing upright, twelve straight spokes, a thick wooden hub, a wooden rim with an iron '
        'tire band, seen from the side, isolated object, game asset',
        STYLE + 'brown oak wood spokes and rim, dark iron tire band and hub ring with rivets'),
    'blide_gestell': (
        'the wooden frame of a large medieval counterweight trebuchet without the throwing arm: a heavy rectangular timber base '
        'with cross beams, two tall A-frame towers standing on the base and joined at the top by a thick horizontal axle, '
        'diagonal braces, iron fittings, no arm, no counterweight, no people, no ground, isolated object, game asset',
        STYLE + 'massive brown oak timbers, darker beam ends, black iron bands, pegs and bolts, rope bindings'),
    'blide_arm': (
        'the throwing arm of a medieval counterweight trebuchet, lying horizontal: a long tapered wooden beam with a thick axle '
        'block near one end, a large wooden box filled with stones hanging rigidly below the short end as counterweight, a rope '
        'sling with a leather pouch hanging from the tip of the long end, no frame, no people, isolated object, game asset',
        STYLE + 'brown oak beam with iron bands, grey stones in a dark wooden box, beige rope sling, brown leather pouch'),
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

sym = lambda n: 'on' if n in ('rad', 'blide_gestell') else 'auto'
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
