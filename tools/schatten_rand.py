# Einmalig für schon gepackte Hausbilder: abgeschnittene Schatten am Bildrand weich auslaufen lassen und den Schleier
# des Schattenfängers entfernen (wie tools/haus_packen.py es seither beim Packen tut). Ändert nur die Deckkraft, nicht
# Größe und Fußpunkt; ein Bild, dessen Rand schon weich ist, wird übersprungen.
#   python3 -I tools/schatten_rand.py assets/baukasten/*.webp
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from haus_packen import rand_weich


def hart(im):
    a = np.asarray(im)[..., 3].astype(int)
    rand = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    return ((rand > 25) & (rand < 235)).mean() > 0.02 or ((a > 0) & (a < 6)).mean() > 0.05


n = 0
for f in sys.argv[1:]:
    im = Image.open(f).convert('RGBA')
    if not hart(im): continue
    rand_weich(im).save(f, 'WEBP', quality=90, method=6); n += 1
print(n, 'Bilder geändert')
