# Packt die Raumbilder aus tools/bergfried_innen.py für das Spiel:
#   <ordner>/<raum>_<stufe>.png  →  assets/bergfried/<raum>_<stufe>.webp
# und schreibt src/bergfried_bilder.js mit den Pfaden als feste Zeichenketten (der Build bettet nur Pfade ein, die so
# im Code stehen).
# Aufruf: python3 tools/bergfried_packen.py <ordner> [--breite 1000] [--q 82]
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REIHE = ['vorratskeller', 'brunnen', 'wachstube', 'waffenkammer', 'vorbau', 'saal', 'schreibstube', 'kapelle',
         'kemenate', 'kinderstube', 'gaeste', 'schatz', 'wehrgang']

def main():
    args = sys.argv[1:]
    src = args[0]
    breite = int(args[args.index('--breite') + 1]) if '--breite' in args else 1000
    q = int(args[args.index('--q') + 1]) if '--q' in args else 82
    out = os.path.join(ROOT, 'assets', 'bergfried')
    os.makedirs(out, exist_ok=True)
    zeilen, summe, fehlt = [], 0, []
    for rid in REIHE:
        pfade = []
        for lv in range(4):
            p = os.path.join(src, f'{rid}_{lv}.png')
            if not os.path.exists(p):
                fehlt.append(f'{rid}_{lv}'); pfade.append(None); continue
            im = Image.open(p).convert('RGB')
            if im.width > breite:
                im = im.resize((breite, round(im.height * breite / im.width)), Image.LANCZOS)
            ziel = os.path.join(out, f'{rid}_{lv}.webp')
            im.save(ziel, 'WEBP', quality=q, method=6)
            summe += os.path.getsize(ziel)
            pfade.append(f'assets/bergfried/{rid}_{lv}.webp')
        zeilen.append(f"  {rid}: [{', '.join(repr(x) if x else 'null' for x in pfade)}],")
    js = ('// Bilder der Räume im Bergfried, je Stufe 0 (Rohbau) bis 3 (prächtig); geschrieben von tools/bergfried_packen.py\n'
          'export const KEEP_BILD = {\n' + '\n'.join(zeilen) + '\n};\n')
    open(os.path.join(ROOT, 'src', 'bergfried_bilder.js'), 'w').write(js)
    print(f'{len(REIHE) * 4 - len(fehlt)} Bilder, {summe / 1e6:.1f} MB' + (f'; fehlen: {", ".join(fehlt)}' if fehlt else ''))

if __name__ == '__main__':
    main()
