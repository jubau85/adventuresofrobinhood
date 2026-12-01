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
    # Kirchen nach Gegend (render.js churchSprite)
    'kirche_dorf': (
        'small Norman village parish church around 1190, rubble stone walls with dressed stone corners, rectangular nave with '
        'steep grey stone-slate roof, lower narrow chancel with its own roof at the east end, square stocky west tower with '
        'small round-arched belfry openings and a low pyramid roof, small round-arched windows, round-arched south doorway '
        'with carved zigzag moulding, flat buttresses' + ALONE,
        STYLE + 'warm grey-beige rubble limestone, lighter dressed stone corners and arches, dark grey stone slate roof with '
        'moss, dark oak door with iron straps'),
    'kirche_sued': (
        'Romanesque stone church in southern Europe around 1190, single nave with low-pitched roof of red curved clay tiles, '
        'semicircular apse at the east end, tall slender square bell tower beside the nave with stacked round-arched double '
        'windows and a shallow tiled roof, plain limestone walls, small round-arched windows, round-arched west portal' + ALONE,
        STYLE + 'warm ochre and cream limestone, terracotta red curved roof tiles, weathered dark wooden door'),
    'stabkirche': (
        'Norwegian wooden stave church around 1190, tall stacked roofs in several tiers covered with dark tarred wooden '
        'shingles, steep gables crowned with carved dragon heads, small roof turret with spire, open covered gallery around '
        'the base, dark tarred vertical plank walls, carved wooden portal' + ALONE,
        STYLE + 'dark brown and black tarred wood, reddish-brown shingles, weathered grey-brown planks, carved details'),
    'kirche_rhein': (
        'Romanesque German stone church around 1190, high nave with lower side aisles, red sandstone and grey stone walls with '
        'pilaster strips and small arched friezes under the eaves, one square west tower with a pointed rhomboid helm roof of '
        'grey slate, semicircular apse at the east end, round-arched windows, round-arched portal' + ALONE,
        STYLE + 'red-brown sandstone and pale grey stone, dark blue-grey slate roofs, dark wooden doors'),
    'kloster': (
        'compact medieval Benedictine abbey around 1190, Romanesque stone abbey church with a square crossing tower, attached '
        'square cloister with arcaded walkways around a small green garden, two-storey stone dormitory and refectory ranges '
        'with steep roofs, all joined as one building group' + ALONE,
        STYLE + 'pale limestone walls, grey stone slate and red tile roofs, green cloister garden, dark wooden doors'),
    # Werkstätten und Wahrzeichen im Dorf
    'schmiede': (
        'medieval village blacksmith workshop around 1190, small timber-framed house of oak posts with wattle-and-daub walls, '
        'steep thatched roof, open front under a lean-to roof sheltering a stone forge hearth with leather bellows, an anvil '
        'on a tree stump, a water trough, tools hanging on the wall, stack of firewood and iron bars' + ALONE,
        STYLE + 'dark oak, ochre daub, golden thatch with moss, soot-blackened stone forge with glowing embers, grey iron'),
    'windmuehle': (
        'medieval wooden post mill around 1190, the boxy timber mill body raised on a single great central post held by a '
        'cross-shaped trestle with diagonal braces, four large lattice sails with wooden frames, a long tail pole at the back '
        'and a steep ladder up to the door, clapboard walls, small gabled roof' + ALONE,
        STYLE + 'weathered grey-brown oak and planks, pale canvas sail cloth, dark iron fittings'),
    'langhalle': (
        'Anglo-Saxon timber longhall around 1190, very long rectangular hall of vertical oak plank walls on a low stone '
        'footing, steep hipped thatched roof reaching low down, carved crossed gable ends with animal heads, one large double '
        'door in the long side, small shuttered openings, smoke louvre on the ridge' + ALONE,
        STYLE + 'dark weathered oak planks, golden-brown thatch with moss, grey stones, carved details painted red and ochre'),
    # Zweite Versuche: die erste Dorfkirche hatte Löcher im Dach und keinen Turm, die Mühle stand ohne Bock auf dem Boden,
    # die Langhalle hatte ein weißes Schindeldach, die Stabkirche Halbmonde auf den Spitzen
    'kirche_dorf2': (
        'small Norman village parish church around 1190 with a square stone west tower: the tower stands at the west end of '
        'the nave, taller than the nave roof, with small round-arched belfry openings and a low pyramid roof; rectangular '
        'nave and lower chancel with intact steep roofs of grey stone slates, no dormers, no roof windows, no holes; rubble '
        'stone walls with dressed corners, small round-arched windows, round-arched south door' + ALONE,
        STYLE + 'warm grey-beige rubble limestone, lighter dressed stone corners, intact dark grey stone slate roofs, '
        'dark oak door with iron straps'),
    'windmuehle2': (
        'medieval post windmill around 1190 standing high on a wooden trestle: four diagonal wooden legs and two crossed '
        'beams on the ground carry one thick vertical post, on top of the post sits the small boxy wooden mill house raised '
        'two metres above the ground, four large lattice sails on its front face, a long tail pole and a steep ladder at '
        'the back, no platform, no base' + ALONE,
        STYLE + 'weathered brown oak, grey planks, pale canvas on the sails, dark iron fittings'),
    'langhalle2': (
        'Anglo-Saxon timber longhall around 1190, long rectangular hall of dark vertical oak planks, steep golden thatched '
        'roof with a straight ridge and hipped ends, crossed carved bargeboards at the gable tops, one wide double door in '
        'the middle of the long side, small shuttered window openings, low stone footing' + ALONE,
        STYLE + 'golden-brown straw thatch with moss, dark weathered oak, grey stones, plain wooden door, no paint'),
    'stabkirche2': (
        'Norwegian wooden stave church around 1190, dark tarred timber, steep roofs stacked in three tiers with dark '
        'shingles, a small central tower with a pointed spire topped by a simple cross, carved dragon heads at the gable '
        'ends, a low covered gallery around the base, round-topped carved wooden portal, no crescents, no metal ornaments' + ALONE,
        STYLE + 'dark brown and black tarred wood, dark brown shingles, weathered planks, simple wooden cross'),
}
for _n, (_p, _t) in BAU.items(): assert len(_p) <= 800 and len(_t) <= 600, (_n, len(_p), len(_t))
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
