# MakeHuman-Grunddaten (CC0)

Quelle: https://github.com/makehumancommunity/makehuman (Zweig `master`, Ordner `makehuman/data`).

| Datei | Herkunft |
|---|---|
| base.obj | data/3dobjs/base.obj (Grundnetz, Dezimeter, Y oben, Blick nach +Z) |
| default.mhskel | data/rigs/default.mhskel (163 Knochen, Gelenke als Eckpunktlisten) |
| default_weights.mhw | data/rigs/default_weights.mhw (Hautgewichte) |
| ziele/*.target | data/targets/macrodetails (Herkunft-Geschlecht-Alter, universal-Muskel-Gewicht) |

Lizenz: Die Daten (Netz, Ziele, Skelett, Gewichte) stehen nach LICENSE.md Abschnitt C
unter CC0 1.0. Der MakeHuman-Programmcode (AGPL) wird **nicht** verwendet; das Einlesen
und Mischen der Ziele steht in eigenem Code in `tools/grundfigur.py`.

Verwendung: `tools/grundfigur.py` baut daraus die Grundkörper Mann, Frau und Kind
mit Formschlüsseln (muskel, dick, duenn, alt …), überträgt die Gewichte auf das
Meshy-Skelett (24 Knochen) und gibt GLB-Dateien fürs Spiel aus.
