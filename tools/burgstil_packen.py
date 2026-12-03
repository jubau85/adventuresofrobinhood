# Regionale Steinburgen und Stadtmauern (tools/burg_baukasten.py --stil <stil> stein|stadt) einlesen und packen wie
# tools/steinburg.py: Bilder in vierfacher Größe, je Teil der Fußpunkt aus steinburg.json bzw. stadtmauer.json.
#   python3 tools/burgstil_packen.py <assets-ordner> <stil> <kit> <render-ordner>
#   python3 tools/burgstil_packen.py <assets-ordner> --nur-code          (nur src/burgstile.js neu schreiben)
# Ausgabe: assets/burgstile/<stil>_<kit>/ mit den Bögen heil, heil_winter, schaden, schaden_winter (je nachdem, was
# gerendert ist) und meta.json; danach wird src/burgstile.js aus allen meta.json neu geschrieben: Bögen, Zellen und
# Anker der Bilder bs_<stil>_<teil>[_schaden_N][_winter].
import sys, os, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from steinburg import schatten_kuerzen, shelf

SRC_K, OUT_K = 4.0, 3.0
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def packen(assets, stil, kit, ordner):
    out = os.path.join(assets, 'burgstile', f'{stil}_{kit}'); os.makedirs(out, exist_ok=True)
    for f in glob.glob(os.path.join(out, '*.webp')): os.remove(f)
    jn = {'stein': 'steinburg.json', 'stadt': 'stadtmauer.json'}[kit]
    teile = json.load(open(os.path.join(ordner, jn)))['teile']
    k = OUT_K / SRC_K
    sheets, meta = {}, {}
    for p in sorted(glob.glob(os.path.join(ordner, '*.png'))):
        name = os.path.basename(p)[:-4]
        base = name
        for suf in ('_schaden_1_winter', '_schaden_2_winter', '_schaden_1', '_schaden_2', '_winter'):
            if base.endswith(suf): base = base[:-len(suf)]; break
        t = teile.get(name) or teile.get(base)
        if not t: print('ohne Anker:', name); continue
        fx, fy = t['fuss']
        im = schatten_kuerzen(Image.open(p).convert('RGBA'))
        bb = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox()
        if bb:
            x0, y0 = max(0, bb[0] - 2), max(0, bb[1] - 2)
            im = im.crop((x0, y0, min(im.width, bb[2] + 2), min(im.height, bb[3] + 2))); fx, fy = fx - x0, fy - y0
        w, h = im.size
        small = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
        sheet = ('schaden' if '_schaden_' in name else 'heil') + ('_winter' if name.endswith('_winter') else '')
        sheets.setdefault(sheet, []).append((name, small))
        meta[name] = {'anker': [round(fx / SRC_K, 2), round(fy / SRC_K - 16, 2), round(1 / OUT_K, 4)], 'bogen': sheet}
    for sheet, items in sheets.items():
        (W, H), pos = shelf(items)
        atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        for name, im in items:
            atlas.paste(im, pos[name]); meta[name]['zelle'] = [sheet, pos[name][0], pos[name][1], im.width, im.height]
        atlas.save(os.path.join(out, sheet + '.webp'), 'WEBP', quality=84, method=6)
        print(stil, kit, sheet, (W, H), len(items), 'Bilder')
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1, ensure_ascii=False, sort_keys=True)
    tot = sum(os.path.getsize(os.path.join(out, x)) for x in os.listdir(out) if x.endswith('.webp'))
    print(f'{stil} {kit}: {len(meta)} Bilder, zusammen {tot // 1024} KB')


def code(assets):
    bogen, zellen, p5 = {}, {}, {}
    for mj in sorted(glob.glob(os.path.join(assets, 'burgstile', '*', 'meta.json'))):
        d = os.path.basename(os.path.dirname(mj)); stil = d.rsplit('_', 1)[0]
        meta = json.load(open(mj))
        for sheet in sorted({m['bogen'] for m in meta.values()}):
            bogen[f'bsbogen_{d}_{sheet}'] = f'assets/burgstile/{d}/{sheet}.webp'
        for name, m in sorted(meta.items()):
            z = m['zelle']
            zellen[f'bs_{stil}_{name}'] = [f'bsbogen_{d}_{z[0]}', z[1], z[2], z[3], z[4]]
            p5[f'bs_{stil}_{name}'] = m['anker']
    js = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False, sort_keys=True).replace('"', "'")
    txt = ('// Regionale Steinburgen und Stadtmauern (tools/burg_baukasten.py --stil, gepackt mit tools/burgstil_packen.py):\n'
           '// Bögen, Zellen und Anker der Bilder bs_<stil>_<teil>[_schaden_N][_winter]. Erzeugt, nicht von Hand ändern.\n'
           f'export const BURGSTIL_BOGEN = {js(bogen)};\n'
           f'export const BURGSTIL_ZELLEN = {js(zellen)};\n'
           f'export const BURGSTIL_P5 = {js(p5)};\n')
    open(os.path.join(ROOT, 'src', 'burgstile.js'), 'w', encoding='utf-8').write(txt)
    print('src/burgstile.js:', len(bogen), 'Bögen,', len(zellen), 'Bilder')


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) == 2 and a[1] == '--nur-code': code(a[0])
    else: packen(a[0], a[1], a[2], a[3]); code(a[0])
