# Langzeitläufe vergleichen: je Jahrzehnt die neuen Ereignisse (Zähler sind fortlaufend) und Stand am Jahrzehntende.
# Aufruf: python3 tools/welt_vergleich.py name=pfad/welt_x.json [name=pfad ...]   (Läufe: tools/welt_lauf.cjs)
import json, sys

LAGE = ['fehde', 'zug', 'genommen', 'gefallen', 'gescheitert', 'hochzeit', 'tod', 'aufstand', 'lossagen', 'bund', 'frieden', 'stiftet', 'rüstet']
CHRON = ['belagerung', 'schlacht', 'erobert', 'ueberfall', 'brand']
GRENZEN = [0, 10, 20, 30, 40, 50]

def lade(p):
    d = json.load(open(p))
    return {j['jahr']: j for j in d['jahre']}

def wert(j, k, quelle):
    return (j.get(quelle) or {}).get(k, 0)

laeufe = []
for a in sys.argv[1:]:
    n, p = a.split('=', 1)
    laeufe.append((n, lade(p)))

def zeile(titel, werte):
    print(f'{titel:<16}' + ''.join(f'{w:>9}' for w in werte))

for n, J in laeufe:
    letzte = max(J)
    print(f'\n=== {n} (bis Jahr {letzte})')
    spalten = [f'{a + 1}-{b}' for a, b in zip(GRENZEN, GRENZEN[1:]) if b <= letzte or a < letzte]
    zeile('Ereignisse', spalten)
    for quelle, keys in (('zaehl', LAGE), ('chron', CHRON)):
        for k in keys:
            werte = []
            for a, b in zip(GRENZEN, GRENZEN[1:]):
                if a >= letzte: break
                b = min(b, letzte)
                va = wert(J[a], k, quelle) if a in J else 0
                werte.append(wert(J[b], k, quelle) - va)
            zeile(f'{quelle[0]}:{k}', werte)
    print('Stand am Ende des Jahrzehnts')
    jahre = [b for b in GRENZEN[1:] if b <= letzte] + ([letzte] if letzte % 10 else [])
    zeile('Jahr', jahre)
    def reihe(titel, f):
        zeile(titel, [f(J[y]) for y in jahre])
    reihe('Herren', lambda j: j['herrenLebend'])
    reihe('Grafen', lambda j: j['grafen'])
    reihe('ohne Ort', lambda j: j['ohneOrt'])
    reihe('Fehden aktiv', lambda j: j['fehdenAktiv'])
    reihe('Ehen', lambda j: j['ehe'])
    reihe('Bünde', lambda j: j['bund'])
    reihe('Vasallen', lambda j: j['oben'])
    reihe('Gold Median', lambda j: j['gold'][1])
    reihe('Gold p90', lambda j: j['gold'][2])
    reihe('Gold Summe', lambda j: j['gold'][4])
    reihe('Mann Median', lambda j: j['men'][1])
    reihe('Mann Summe', lambda j: j['men'][4])
    reihe('Top10-Anteil', lambda j: round(j['top10'], 3))
    reihe('Heerf. Mann', lambda j: j.get('heerMann', 0))
    reihe('Häuser Schaden', lambda j: j['haeuser']['schaden'])
    reihe('Häuser kaputt', lambda j: j['haeuser']['kaputt'])
    reihe('Kronen <100', lambda j: sum(1 for v in j['krone'].values() if v < 100))
    reihe('Kronen leer', lambda j: len(j['kroneLeer']) if 'kroneLeer' in j else '-')
    reihe('Stand MB', lambda j: round(j['stand'] / 1e6, 2))
    reihe('Heap MB', lambda j: j['heapMB'])
    reihe('s/Jahr', lambda j: j['sJahr'])
    if 'gruende' in J[jahre[-1]]:
        for y in jahre:
            g = J[y]['gruende']
            print(f'  Gründe J{y}: tor {g.get("tor")} | nachbar {g.get("nachbar")} | rel {g.get("rel")}')
