# Design: Occidens – Europe 1194

(Arbeitstitel bis 0.8.46: „A Knight's Tale“.)

## Idee

Ein isometrisches Rollenspiel mit lebendiger Welt im Geist der Abenteuerspiele der frühen 90er. Größer und politischer angelegt, näher an *Ivanhoe* als an der Räuberromantik. Der Spieler ist ein enterbter Ritter, der 1194 vom Kreuzzug heimkehrt. Er macht aus einer Burgruine den Mittelpunkt seiner Macht und muss sich zwischen den Parteien in England und Frankreich entscheiden.

## Säulen

1. **Die Burg ist der Dreh- und Angelpunkt.** Alles, was man draußen tut (Handel, Aufträge, Beute, Bündnisse), fließt in den Ausbau von Ashcombe zurück. Jede Ausbaustufe ist auf der Karte sichtbar.
2. **Ein Gefolge anführen.** Gefährten anwerben, ausrüsten, verlieren und befördern. Scharmützel finden in Echtzeit direkt in der Welt statt, ohne eigenen Schlachtbildschirm.
3. **Politik mit Folgen.** Jede Hilfe für eine Fraktion verärgert ihre Rivalen. Wer Steuereintreiber überfällt, wird bei den Sachsen und Waldleuten beliebt und bei den Normannen gehasst, und die kommen dann vor die Burg.
4. **Eine Welt, die ohne dich weiterläuft.** Tageszeiten, Jahreszeiten, Händlerzüge, Patrouillen und Banden sind unterwegs, ob man hinsieht oder nicht.

## Spielschleife

```
Aufträge / Handel / Überfälle  →  Gold, Waren, Ruhm, Ansehen
            ↑                                  ↓
   stärkeres Gefolge  ←  Burg ausbauen, anwerben, ausrüsten
```

Langfristiges Ziel im Prototyp: Ashcombe zur **Festung** ausbauen und **zwei Verbündete** gewinnen.

## Fraktionen

| Fraktion | Will | Rivalen | Vorteil als Verbündete |
| --- | --- | --- | --- |
| Sächsische Thane | Alte Rechte zurück | Normannen | +20 Burgverteidigung, Anwerben 20 % billiger |
| Normannische Barone | Ordnung und Steuern | Sachsen, Waldleute | Keine Abgaben an den Vogt |
| Kirche & Orden | Frieden, Spenden, Einfluss | (keine) | Schnellere Heilung, Ruhm |
| Kaufmannsgilde | Sichere Straßen | Waldleute | Bessere Preise, Handelsanteile |
| Waldleute | Gerechtigkeit, Richards Rückkehr | Normannen, Gilde | Banden meiden dich, Langbogenschützen |
| Krone Frankreichs | Die Normandie | Normannen | Freie Überfahrt, Armbrustschützen |

Schwellen: ab **+50** verbündet, ab **−30** feindlich (Tore zu, Patrouillen greifen an, Überfälle auf die Burg).

## Stand des Prototyps (v0.2)

- Karte von England und Frankreich (1024 × 1024, gut 800 m je Feld) mit echten Küsten, Flüssen, Bergland und Wäldern, 69 Orten an historischen Stellen, Straßen, Brücken und Häfen
- Fähren über den Kanal und die Nordsee
- Große Städte mit Stadtmauer, Strahlen- und Ringgassen, Häuserzeilen, Pfarrkirchen und mehreren Gasthäusern (London mit rund 180 Häusern)
- Stufenloser Zoom von 0,45 bis 4, Standard nah am Geschehen
- Kreislauf aus Bauen und Verfall: Bauplätze, Baustellen, Brände mit Löschketten, Abriss und Neubau
- Überfälle auf Orte mit Plünderung und langer Brache, Stiften für den Wiederaufbau, Sühne
- Jäger, Fischer, Reisigsammler, Aussaat und Ernte
- Turniere mit Tribüne, Zelten, NPC-Tjosten und eigenem Tjost (Zielleiste)
- Bettler mit Almosen, Galgen mit Hinrichtung, Begräbnis und der Möglichkeit zu befreien
- Wetter (Wolken, Regen, Nebel, Schneefall) und eine Schneedecke, die nach und nach wächst und taut
- 69 gleichmäßig verteilte Orte, dazu 6 Erzgruben und 9 mystische Orte mit Einsiedlern (abseits der Straßen, mit Abstand zu allen Orten), 60 Lagerfeuer und kleine Hügel, Wahrzeichen (Kathedralen, Tower, Louvre, Tuchhallen), Stonehenge und Hadrianswall, Einzelhöfe
- Bewohner mit Rollen und Tagesablauf
- Hospiz, Schafzucht, Felder, Verpflegung; Fehden zwischen Fraktionen; Kampfbonus in der Burg
- Schlachten zweier Heere (bis 50 gegen 50), Belagerungen mit Trebuchet, Gebäudeschäden und Wiederaufbau, Friedhöfe mit Begräbnissen, Gasthäuser mit Übernachtung
- Belagerungen mit geschlossenen Toren, Garnison auf Posten hinter der Mauer, sichtbarem Mauerschaden und Bresche, durch die gestürmt wird; Pforte für Verbündete; auch die eigene Burg wird belagert, wenn Normannen oder Sachsen feindlich sind
- Seitenwahl bei Belagerungen: Verteidigern beistehen (durch die Pforte hinein, Dank der Stadt) oder den Belagerern dienen (Sturm auf dein Zeichen, Beuteanteil); Belagerungen, Schlachten und Turniere sind auf beiden Karten markiert und werden am Bildrand angezeigt
- Tag und Nacht mit Lichtern, vier Jahreszeiten (Schnee, Herbstlaub)
- Spieler und Gefolge mit Reiten, Ausrüstung, Stufen, Befehlen
- Sechs Gruppentypen mit eigener Route und eigenem Verhalten
- Märkte mit Angebot und Nachfrage, Handwerker nach Gewerk je Ort
- Fünf Auftragsarten (Lieferung, Banditen, Wilderer, Steuerkasse, Botengang)
- Neun Burggebäude mit je drei Stufen und Bauzeit, vier Burgstufen
- Überfälle auf die Burg, Garnison, Wachtürme
- Gebäudekollision: Häuser, Kirchen, Wahrzeichen, Bergfriede und Burggebäude sperren ihre Felder, die Tür bleibt frei; Orte ohne erreichbare Tür werden nicht gebaut (geprüft mit tools/wege.mjs)
- Eigene Burg: Klick auf Gebäude oder Bauplatz öffnet nur dieses Gebäude, der Boden ist begehbar
- Weitläufige Orte mit Gärten und Höfen zwischen den Häusern
- Speichern und Laden, Einzeldatei-Build

## Fahrplan: Grafschaften, Burgen, Krieg, Mehrspieler

Beschlossen im November 2026. Ziel ist eine strategische Ebene über dem Abenteuer: Grafschaften erobern und halten,
Burgen frei ausbauen, Gefolgsleute als Kastellane und Boten einsetzen, am Ende ein geeintes England oder die
zurückgewonnene Normandie, später mit mehreren Spielern.

### Phase 1: Grafschaften (umgesetzt)
- Jede Burg ist Sitz einer Grafschaft (Shire) mit historischem Namen: West Riding, Nottinghamshire, Kent, Cheshire,
  Bessin, Vexin, Île-de-France und andere. Orte gehören zu der Burg, die man über Land am schnellsten erreicht.
- Ashcombe liegt im West Riding; dessen Sitz Pontefract hält Prinz Johns Vogt. Es ist die einzige Grafschaft mit zwei
  Burgen. Wer Pontefract zurückerobert, beherrscht sie, und der Vogt verlangt keine Abgaben mehr.
- Der Herr einer Grafschaft bekommt die Abgaben ihrer Orte und einen Vorzug aus ihrer Geschichte (Wolle aus den
  Pennines, Caen-Stein, Salz aus Cheshire, halber Fährlohn in Kent, Grenzer in Cumberland …).
- Karte: Grenzen, Farbe des Herrn, Namen; Liste der Grafschaften in der Kartentafel.

### Phase 2: Burg mit freien Bauplätzen (umgesetzt)
- Der Bergfried bleibt der Kern: Ruine, Holzturm, normannischer Bergfried, Donjon.
- Ringsum Bauplätze, frei mit Gebäuden zu belegen, auch mehrfach dasselbe (nur Holzfäller ist erlaubt).
- Die Art der Burg legt die Plätze fest: Eine große Burg hat weniger Plätze, aber mehr davon innerhalb der Mauer;
  eine kleine hat mehr Plätze, die meisten davon ungeschützt außen. Vorschlag (25 sind eher zu viel):
  Turmburg 4 innen + 16 außen (Ring 4), Ringburg 8 + 10 (Ring 5, +15 Verteidigung), Festung 12 + 4 (Ring 6,
  +35 Verteidigung). Innen 2 × 2 Felder (kompakte Gebäude), außen 3 × 3. Im Hof von Ashcombe (plots.js `spreadInner`,
  seit 0.8.62) verteilen sich die Plätze über den ganzen Hof: je ein Feld Abstand zueinander und zum Lager der Ruine
  (Zelt, Feuer), das Feld an der Mauer frei für die Posten (an den beiden vorderen Mauern zwei Felder, sonst
  verdecken Mauer und Ecktürme die Gebäude), am Bergfried und am Torweg dürfen sie anliegen; jeder neue
  Platz liegt am weitesten von Bergfried, Lager und den Plätzen davor. Sitzburgen im Mehrspieler bleiben dicht um die
  Mitte. Ältere Stände ziehen beim Laden auf die neuen Plätze um (die Lage wird nicht gespeichert). Äcker, Weiden, Holzfäller und Steinbruch
  nur außen; mehrfach baubar sind sie und die Wachtürme. Umbau der Burgart kostet Gold und Baustoffe; was keinen
  Platz mehr findet, wird abgerissen.
- Bei einer Belagerung erzeugen Gebäude außerhalb der Mauer nichts, und die Belagerer brennen einige nieder;
  sie müssen wieder aufgebaut werden. Innen läuft alles weiter.
- Unterhalt je Gebäude und sinkende Marktpreise halten das Spezialisieren im Zaum.

### Phase 3: Erobern und Halten (umgesetzt)
- Eigene Belagerung jeder Grafschaftsburg (ab Ruhm 15): ein Aufgebot aus 12, 20 oder 30 Söldnern (je 25 Gold) und
  Belagerungsgerät (150 Gold), dazu das Gefolge und Hilfe von Verbündeten, die mit den Herren der Burg verfeindet
  sind (Sachsen, Waldleute, Franzosen). Sturm auf dein Zeichen im Feldlager, sonst nach vier Minuten. Ansehen bei den
  Herren −25 beim Aufbruch, −15 beim Fall; ihre Feinde +4 und +6. Die Burg wechselt samt Grafschaft, die
  überlebenden Söldner bleiben als Besatzung (4 bis 30).
- Eroberte Burgen führt ein Kastellan: ein eigener Gefolgsmann (100 % plus 10 % je Stufe, höchstens 180 %) oder ein
  gedungener Burgvogt (70 %, 6 Gold am Tag). Vorgaben und was der Kastellan von den Abgaben behält:
  ausgewogen (25 %, Besatzung bis 12), Burg ausbauen (70 %), Holz erzeugen (25 %, 12 Holz am Tag nach Hause),
  Verteidigung (50 %, Besatzung bis 30, +15). Ausbau in Stufen: Graben, Wehrgang, Torhaus und zuletzt ein Donjon,
  der eine Steinburg sichtbar zur Festung macht. Selbst Hand anlegen: Schäden sofort ausbessern, fünf Mann anwerben,
  einen Bauabschnitt bezahlen.
- Gegenangriffe der früheren Herren: frühestens sieben Tage nach dem letzten, etwa 7 % am Tag (13 %, wenn sie dich
  hassen). In deiner Nähe eine echte Belagerung mit deiner Besatzung in deinen Farben, sonst Verteidigung gegen
  45 + 2 je Tag. Fällt die Burg, geht die Grafschaft zurück, der Kastellan kommt verwundet heim. Der Ausbau bleibt.

### Phase 4: Gefolgsleute auf Reisen (umgesetzt)
- Aufträge an Gefährten abgeben: Botengänge, Lieferungen (aus Burglager oder Ladung, je nachdem, wo sie aufbrechen)
  und Kampfaufträge (Bande, Wilderer, Steuerkasse) mit bis zu zwei Begleitern als Geleit. Gold und Ansehen voll,
  Ruhm halb; Kampf nach Stärke (Angriff × 2 + Abwehr + Lebenskraft / 8) mit Zufall.
- Handelsfahrten: ein Wagen je Gefährte (40 Stück), Fracht am ersten Ziel verkaufen, dort mit allem Geld einkaufen,
  heimbringen oder am zweiten Ziel verkaufen (Zwischenhandel). Preise wie am Markt, jedes Stück verschiebt sie.
  „Wiederholen“ macht eine feste Route daraus.
- Reisen laufen in Spielzeit: zu Pferd 120, zu Fuß 90, mit dem Wagen 75 Felder am Tag, Umweg ein Viertel, übers Meer
  1,5 Tage mehr. Zehrgeld 3 Gold je Kopf und Tag, Fähre 12 Gold je Kopf. Wegelagerer: 5 % am Tag (Waldleute
  verbündet ×0,35, feindlich ×1,6, reiche Fracht ×1,3), Stärke 20 + 0,8 je Tag. Wer unterliegt, verliert die Hälfte
  von Ladung und Geld und kehrt verwundet heim. Zurückrufen jederzeit.
- Noch offen: Wagenzüge sichtbar in der Welt, die du begleiten kannst.

### Phase 5: Kriegskarte (umgesetzt)
- Zwei Kriegsschauplätze: England (Richards Getreue = Sachsen gegen Prinz Johns Barone = Normannen, alle Burgen
  Englands und Wales) und Normandie (das normannische Aufgebot gegen König Philipp, Ziel Caen, Falaise, Évreux, Gisors;
  Compiègne bleibt Philipps Krondomäne).
- Feldzüge: je Schauplatz höchstens einer, 25 % am Tag. Angreifer nach Stärke × Angriffslust (Richard 0,6 / Johann
  0,4, in der Normandie je 0,5), Ziel die nächste Burg der Gegenseite, Ausgang nach 1 bis 4 Tagen Anmarsch. In deiner
  Nähe (100 Felder × Kartenmaß) eine echte Belagerung, sonst 0,4 + 0,9 × (A − V) / (A + V), mindestens 15 %,
  höchstens 85 %; Verteidiger mit Mauern ×1,15, Festung ×1,35. Deine Burgen verteidigen nach ihrem Verteidigungswert.
- Stärke: Grundstärke (Richard 85, Johann 55, Aufgebot 60, Philipp 75), +3 je Grafschaft, Kriegsglück (Sieg +8,
  Niederlage −6, Feldschlacht +12/−8, verblasst um 10 % am Tag), Heerfolge +20 für eine Woche, dein Ruhm / 8
  (höchstens +30) für die Seite deines Treueids.
- Treueid und Heerfolge gehören dem einzelnen Spieler (G.s.oath, G.s.support; seit 0.8.10, ältere Stände werden
  übernommen). Im Mehrspieler meldet jeder Mensch dem Gastgeber mit seinem Gruß seinen Eid, seinen Ruhm-Bonus und seine
  Heerfolge; der Gastgeber führt sie je Platz in war().oaths ('p:<Grafschaft>'). Die Grafschaften der Menschen zählen so
  für ihre Seite, ihr Ruhm und ihre Heerfolge stärken sie. Vorher stand der Eid im gemeinsamen Kriegsstand und wurde beim
  Gast überschrieben: Er konnte immer wieder neu schwören.
- Zufällige Belagerungen treffen nur noch Städte, Hallen und Märkte; Grafschaftsburgen belagern die Heere im Krieg.
- Seit 0.8.8 führen die Heerführer (`heerfuehrer.js`) die Feldzüge; `dailyWar` beginnt keine Feldzüge mehr und bringt nur
  noch die aus älteren Spielständen ans Ziel. Zur Stärke einer Seite zählen die Männer ihrer Heerführer (je 12 ein Punkt).
- Ende: Eine Seite hält alle Burgen ihres Ziels (der Stand zu Spielbeginn zählt nicht). Die Siegtafel gibt es, wenn
  es deine Seite ist; für Johann musst du selbst mindestens zwei Grafschaften halten.

### Phase 6a: Schottland und ganz Irland (umgesetzt)
- Karte 1536 × 1536 Felder bei gleichem Maßstab (rund 800 m je Feld): Nordrand 59° (Orkney), Westrand 11,2° West
- **Ganz Frankreich (Karte 2448 × 2448, seit 0.8.9 2928):** Der Maßstab bleibt (11,1° Breite auf 1536 Felder, Längengrade mit cos 51,5° gestaucht), Nord- und Westrand bleiben, die Karte wächst nach Süden bis 41,3° (Korsika ganz, die Pyrenäen mit einem Streifen Spanien) und nach Osten bis 17,2°. Weil die Karte quadratisch ist, liegen am Rand die Nachbarn mit auf ihr: Nordspanien, Italien bis Rom, die Schweiz, das Reich, Dänemark, Südschweden. Sie haben echte Küsten, Flüsse, Seen und Gebirge, aber keine Orte und keine Straßen; Höfe entstehen nur an Straßen, also nicht dort. Neue Reiche: `aq` Anjou und Aquitanien (Richards Erbe, Partei Normannen), `ok` Toulouse und Provence (Burgen bei der Krone Frankreichs), `rh` Reichsland (Lyon, Dauphiné, Freigrafschaft, Lothringen, Elsass; nur Städte, Abteien, Gruben), `ko` Korsika. Der Kriegsschauplatz auf dem Festland (intern weiter `normandie`) heißt jetzt „Frankreich“ und umfasst `nd`, `fr` und `aq`; Ziel sind Caen, Falaise, Évreux, Gisors, Chinon und Loches. Toulouse, Provence und Reichsland führen keinen Krieg mit. Die Erzeugung braucht rund 7 Sekunden statt knapp 4 (ein Raster der Gebäude für die Platzsuche hält sie so kurz), Speicherstände der kleineren Karte (Version 6) passen nicht mehr.
- **Polen und das Baltikum (0.8.9):** `MAP` 2928 (Vielfaches von `CHUNK` 8): Ostrand 22,76° O, Südrand 37,84° N; der Nordwestwinkel und
  der Maßstab bleiben, also bleiben alle bisherigen Orte auf ihren Feldern. Das Festlandpolygon läuft an der Ostsee über
  Kap Kolka hinaus, außerhalb der Karte bei 23,4° O nach Süden, um den Thermaischen Golf und den Peloponnes herum und die
  Adria-Ostküste hinauf; Süditalien und Ostspanien ersetzen die alten Kanten bei 40,8° N (Punkte südlich der Karte sind
  erlaubt). Haffe und Seen sind Einträge mit `lake: true` in `RIVERS`. Neue Reiche `pl` (Polen, Schlesien, Pommerellen) und
  `pr` (Pruzzen, Kuren, Schamaiten, Gotland), Parteien `kleinpolen`, `grosspolen`, `balten` (Rivalen untereinander, die Balten
  auch der Dänen), Gruppen `krakauer`, `grosspolnische`, `pruzzen`, Heere `heer_kleinpolen`, `heer_grosspolen`,
  `heer_balten`, Hallen in `pr` heißen „Burgwall der Balten“. Heerführer: die beiden polnischen Parteien ziehen in `pl` und
  bis 160 Felder nach `pr` (dort nur plündern), die Balten in `pr` und bis 170 Felder nach `pl` (nur plündern). Ruf zu
  Beginn: Krakau 0, Großpolen 0, Balten −25. Verbündete: Krakau und Großpolen je +10 Verteidigung, Krakau Salz und Blei in
  `pl` −15 %, Balten Bernstein und Wachs in `pr` −15 %. Heerführer-Namen mit Artikel haben Fallformen (`acc`, `dat` in
  `leaders`, `cmdName(c, kasus)`). Erzeugung rund 10 s (Node), Spielstart im Browser rund 14 s, JS-Speicher rund 660 MB.
- **Das Reich und Dänemark (0.8.8):** Zwei neue Reiche, `de` (das Reich bis an Elbe, Oder und Donau mit Österreich, Böhmen und der Schweiz) und `dk` (Jütland, die Inseln, Schonen), 69 Orte, drei neue Parteien: `kaiser` (Staufer, Livree schwarz), `welfen` (Heinrich der Löwe, rosa) und `daenen` (weiß), mit eigenen Einheiten (Reichsritter, Reichsknecht, Welfischer Ritter, Dänischer Krieger, Bogner und Ritter), Streifen um die Burgen ihrer Herren und Heeren (`heer_kaiser`, `heer_welfen`, `heer_daenen`) für Belagerungen (Staufer und Welfen gegeneinander, der Kaiser gegen die Dänen) und Gegenangriffe. Kein Kriegsschauplatz: Feldschlachten der englischen und französischen Kriege gibt es dort nicht. Ribe und Lübeck sind keine Ziele in der Fremde mehr (`OVERSEAS` hat nur noch Bergen), sondern Häfen auf der Karte, deren `produces` Fernware enthält; `economy.js` gibt solchen Orten großen Vorrat (40) und billige Preise (0,7). Die Erzeugung bleibt bei gut 7 Sekunden, weil Grundflächenprüfung und Ortsabstand das Gebäuderaster und eine Vorauswahl naher Orte nutzen. Speicherstand-Version 8.
- **Marktplätze:** Die Zelte der Marktflecken standen an einer festen Stelle neben der Ortsmitte, ohne Rücksicht auf Wege. Die Wegsuche lässt Straßenfelder immer frei, die genaue Kollision aber nicht: Wer der Straße folgte, blieb an Zelt oder Zaun hängen. Jetzt sucht `genBuildings` rund um die Mitte (Abstand 3,4 bis 6,6, zwölf Richtungen) einen Platz, an dem mindestens vier Zelte im Halbkreis, die Stände und der Pferch mit Abstand zu Weg, Brücke und Wasser stehen.
  (Kerry), alles um 416 Felder nach Osten und 512 nach Süden verschoben. MAP_K bleibt 2, MAP_AREA = 4 × 1,5.
- Zwei neue Parteien: Schottische Krone (Grenzer, Heer König Wilhelms, +15 Verteidigung und bessere Preise in
  Schottland als Verbündete) und Gälische Könige (Kerne, Aufgebot der Könige, kein Fährlohn nach Irland, +10
  Verteidigung). In Irland halten Prinz Johns Barone Dublin, Meath, Ulster und Leinster.
- Schottische Grafschaften sind von den englischen durch die Grenze getrennt (Solway bis Tweed).

### Phase 6b: Computer-Barone (bis 0.8.42; seit 0.8.43 entfallen, siehe „Lehnswesen“)
- Sechs Barone mit eigener Burg: Gwilym ap Rhys (Wales, Kriegsherr, für Richard), Malcolm von Glenarden (Schottland,
  Kaufmann, für sich), Raoul de Montcabré (Normandie, Wendehals, für Philipp), Hugh de Ravensmere (Hampshire,
  Baumeister, für Johann), Geoffrey von Kirkwold (bei Leicester, frommer Ritter, für Richard), Fergal Ó Duibhne
  (Irland, Rebell, für sich). Mit dir sind es sieben Herren.
- Ihre Burgen sind Burgen auf der Karte (Ort type 'burg' mit baron), mit derselben Turmburg-Anlage und denselben
  gemalten Gebäuden auf denselben Bauplätzen wie deine. Burgstufe und Gebäude wachsen im Spiel.
- Tageslauf je Baron: Einkommen (Grund 22 + 18 je Burgstufe, Markt, Felder, Werkstätten, Grafschaften, mal
  Schwierigkeit) minus Sold (0,8 je Mann); dann ein bis zwei Vorhaben nach Gewichten seines Charakterzugs: bauen (auf die
  Burg sparen, höchstens 3 + 3 × Burgstufe Gebäude), anwerben (14 Gold je Mann bis zur Obergrenze), Aufträge (Gold,
  Ruhm), Handel (Gold; in deiner Nähe ziehen echte Handelszüge), Krieg (ab 30 Mann, alle 10 Tage: eine Grafschaft der
  Gegenseite; Verteidigung 60/80 plus ein Viertel der Stärke ihrer Seite). Überschuss geht in Söldner oder Stiftungen.
- Krieg: Barone mit Treueid stärken ihre Seite (12 % ihrer Kampfkraft, höchstens +25), ihre Grafschaften zählen für
  sie. Der Wendehals wechselt zur stärkeren Seite.
- Du und die Barone: Verhältnis −100 bis 100. Geschenk 120 Gold (+10), Bündnis ab 40 (Männer bei deinen Belagerungen,
  Hilfe bei Angriffen), Fehde (du darfst seine Burg belagern, er zieht gegen deine Burgen; echte Belagerung, wenn du in
  der Nähe bist), Frieden gegen Sühne. Fällt seine Burg, zahlt er Lösegeld, gibt dir seine Grafschaften und wird
  Vasall (ein Viertel seines Einkommens als Tribut). Überfälle auf seine Handelszüge kosten 30, auf sein Heer 12.
- Schwierigkeit beim neuen Spiel: Leicht (Einkommen ×0,62, Bauzeit ×1,5, Holzburg mit 2 Gebäuden, Fehde erst ab
  Verhältnis −60 und Tag 30), Mittel (×0,9, ×1,15, 3 Gebäude, −45, Tag 18), Schwer (×1,25, ×0,85, Steinburg mit 4
  Gebäuden, −25, Tag 10). Dazu „klug“: wie oft ein Baron das Vernünftigste tut (35 %, 60 %, 85 %).
- Mehrspieler (0.8.10): Die Mehrspieler-Welt hat keine festen Baronsburgen. Der Gastgeber legt in der Lobby die Zahl
  der Barone fest (0, 2, 4, 6, 8, 10 oder 12; Vorgabe 6; dazu sechs weitere Barone-Plätze: Konrad, Ermengarde, Esbern,
  Dobiesław, Richenza, Thibaut). Beim Start setzt er sie auf zufällige freie Grafschaftsburgen (die im Mehrspieler
  ohnehin Bauplätze haben): nicht auf die Burgen der Menschen (auch nicht der Lobby), erst mit 22 % der Kartenbreite
  Abstand untereinander und 110 Feldern zu den Menschen, nur wenn nichts frei ist, mit kleinerem Abstand. Name und
  Herkunft kommen aus Namen des Landes (de/d'/von/ap/Ó, „Burg“ fällt weg), dazu Herkunftstext nach Charakterzug und
  Seite im Krieg nach Kriegsschauplatz (England, Normandie/Frankreich, sonst für sich). Stand: b.seat, b.persona im
  gemeinsamen Stand (G.s.barons); die Grafschaft des Sitzes gehört dem Baron ('b:<id>'). Die Baronsburg ist sein Lehen:
  Heerführer und Feldzüge belagern sie nicht, sie zählt nicht zum Kriegsziel, und als Vasall behält er sie.

### Phase 7: Mehrspieler (2 bis 6) – Kern und Lobby umgesetzt (mp.js, lobby.js, net.js)
- Ziel: Jeder sitzt auf einer Burg, wächst, schließt Bündnisse, handelt und führt Feldschlachten; ausgeliefert über
  Steam (Desktop-App in `desktop/`, Lobbys und Verbindungen über Steam).
- **Lobby (`lobby.js`, Lobby-Teil in `mp.js`):** Vor dem Spiel treffen sich alle in einer Lobby. Der Gastgeber
  eröffnet sie unter einem Namen, Gäste klopfen mit `hallo` an (bis zu zwölfmal, falls das Relais oder der Gastgeber
  noch nicht so weit ist). Jeder stellt dort seinen Ritter ein (Name, Figur, Wappen) und wählt eine Grafschaft; der
  Gastgeber vergibt Wappenfarben und Grafschaften je nur einmal und führt die Liste (`lobby`, alle 1,5 s und bei jeder
  Änderung). Gäste schicken ihre Wahl (`wahl`: Grafschaft, Profil, bereit). „Spiel starten“ geht, wenn alle Gäste
  bereit sind (allein auch sofort); dann schickt er `start`, erschafft die Welt und begrüßt jeden Gast mit dem
  Weltstand und seiner Grafschaft. Wer nach dem Start dazukommt, bekommt eine freie Grafschaft.
- **Grafschaften statt Ashcombe:** Die Mehrspieler-Welt entsteht ohne Ashcombe (`generateWorld(seed, { mp: true,
  seats })`, für alle gleich). Um jede Grafschaftsburg ist Platz wie um eine Baronsburg (`plotSeat`: Lichtung,
  Häuser weit draußen, Abstand 26), damit dort Bauplätze liegen können. Jeder Mensch beginnt als Herr seiner
  Grafschaft, und ihre Burg ist seine Heimburg wie Ashcombe: `castleSite()` in `castle.js` ist Ashcombe oder, im
  Mehrspieler, die Burg von `G.s.seat`. Damit gilt alles aus Ashcombe auch dort: `G.s.castle` mit Bergfried-Stufe,
  Burgart, Bauplätzen (`plotLayout` um die Grafschaftsburg, gleich nach dem Erzeugen der Welt für alle festgelegt),
  Lager, Rittersaal, Tagesbilanz mit Pacht und Marktgeld (ohne Vogt), Überfällen und Belagerungen mit Tor, Pforte und
  Burgwache, aber ohne Eroberung (Krieg und Barone nehmen keine Heimburg eines Menschen). `grantSeat` (castle.js)
  stellt sie im Stand hin, den der Gastgeber in der Lobby für alle gewählt hat (`START_CASTLES`: Ruine, Holzburg,
  Steinburg; `G.s.startCastle` im gemeinsamen Stand, damit auch Spätere ihn bekommen), mit zwei Wochen Ruhe. Dieselbe
  Wahl gibt es im Startmenü für Ashcombe (`applyStartCastle`). Eroberte Burgen anderer Grafschaften bleiben Besitz mit
  Kastellan (Absicht, fürs Gleichgewicht). Mauern und Bergfried (eine Ruine ohne geschlossenen Ring, Bergfried je Stufe
  wie `CASTLE_KEEP`) zeichnet und sperrt `world.js` nach `castleLevel` und `ringR` der Grafschaftsburg, die `syncSeatSite` aus
  deiner Burg überträgt; Gebäude, Baustellen und freie Plätze zeichnet `render.js` wie in Ashcombe. Jeder schickt den
  Stand seiner Burg mit (`castleOut`: Stufe, Burgart, Gebäude, Baustelle, im Lebenszeichen `da`); der Gastgeber legt
  ihn in den gemeinsamen Stand (`mpCastles`), und alle zeichnen die Burgen der anderen danach (`applyPeerCastles`,
  `peerCastleParts`) samt Hindernissen. Alte Spielstände, in denen die Grafschaftsburg noch ein Besitz mit Kastellan
  war, ziehen beim Laden um (`migrateSeat`). Im gemeinsamen Stand heißen die Grafschaften eines Menschen
  `p:<seine Grafschaft>`; beim Senden und Empfangen wird übersetzt, so dass jeder die eigenen als `spieler` sieht.
  Gewinnt oder verliert ein Gast eine Grafschaft, meldet er es als Befehl `grafschaft`; schreibt der Gastgeber eine
  Grafschaft einem anderen zu, verliert der Gast dort eine eroberte Burg (nicht am Tag der Eroberung selbst); seine
  Heimburg verliert er nie. Burg, Lager, Abgaben, Sold und Verpflegung rechnet jeder selbst (`dailyCastle`,
  `dailyHoldings` ohne Angriffe beim Gast).
- **Gastgeber-Modell:** Ein Spieler ist Gastgeber und rechnet die gemeinsame Welt allein: Uhrzeit und Tage, Märkte,
  Barone, Krieg, Grafschaften, Schäden, Bauten, Wetter, Turniere, Hinrichtungen (`SHARED_KEYS` in `mp.js`). Er schickt
  den ganzen Stand (nicht nur Änderungen), alle 3 s, wenn sich etwas geändert hat, die Märkte alle 8 s, die Uhr zweimal
  je Sekunde und zusätzlich gleich vor jeder Welt (sonst läse der Gast ein Turnier „heute“ noch mit dem Vortag). Gäste rechnen täglich nur Persönliches (Sold, Aufträge, eigene Begegnungen; `guestDay` in `sim.js`).
  Alle Gruppen der Welt und die Belagerungen (`mpwelt.js`, siehe unten), seit 0.8.37 Dorfleben und Tiere
  (`mpdorf.js`) und seit 0.8.38 die Turniere (`mpturnier.js`) rechnet der Gastgeber. Noch bei jedem für sich laufen
  die Szene einer Hinrichtung (Ort und Tag sind gemeinsam) und Schmuck wie Wetterteilchen, Vögel und Boote im Hafen.
- **Befehle:** Was ein Gast an der gemeinsamen Welt ändert, geht als Befehl an den Gastgeber: Markt-Lager nach Kauf
  und Verkauf, gewonnene und verlorene Grafschaften, Diplomatie (`diplo`), angenommene und aufgegebene Aufträge
  (`auftrag`, `auftragWeg`), eigene Belagerungen (`belagern`) und Heere vor seiner Heimburg (`heimBelagerung`).
- **Helden der anderen:** jeder schickt 10-mal je Sekunde Position, Pferd, Ausrüstung und Farbe; die anderen zeigen ihn
  als 3D-Figur mit Namen und Ring in seiner Farbe, weich zwischen den Meldungen.
- **Gefolge der anderen (`pvp.js`):** jeder schickt viermal je Sekunde sein Gefolge (`trupp`: Kennung, Art, Klasse,
  Ort, Leben, Ausrüstung, Farben), dazu Schadenszahlen, Schüsse und Gefallene. Die anderen zeigen es als Figuren
  (`G.remoteUnits`), weich zwischen den Meldungen. Wer eine fremde Figur trifft, schickt den Schlag ihrem Besitzer
  (`treffer`: Angriff, Pferd, Ort, Fern, Ansturm); der rechnet den Schaden mit den echten Werten aus (`applyRemoteHit`
  in `units.js`). Helden und Gefolge zweier Spieler kämpfen nur in einer Fehde gegeneinander (`G.remoteFoe`).
- **Gemeinsame Welt (`mpwelt.js`):** Der Gastgeber rechnet alle Gruppen (Banden, Heere, Händler, Streifen, Züge der
  Barone, Söldner, Aufgebote, Burgwachen, die Banden aus Aufträgen) und die Belagerung; Gäste erzeugen selbst keine.
  Jeder Gast bekommt viermal je Sekunde, was im Umkreis von 100 Feldern um seinen Helden unterwegs ist (`gruppen`,
  dazu der Stand der Belagerung: Lager, Trebuchet, Steine, Tore, Bresche, Seiten), und zeigt es als Spiegel
  (`g.mirror`): Die Figuren laufen weich zwischen den Meldungen, rechnen aber nichts selbst. Ein Schlag eines Gastes
  auf einen Spiegel geht an den Gastgeber (Kennung `w<id>`). Gegen wen eine Gruppe kämpft, merkt sie sich (`foes`:
  `ich` für den Gastgeber, sonst Plätze der Gäste; `engageGroup`); sie greift von sich aus an, wen sie feindlich sieht
  (`worldFoe`: Banden jeden außer Freunden der Waldleute, Parteien die, mit denen sie verfeindet sind, Aufgebote und
  Burgwachen eines Menschen die, mit denen er in Fehde liegt, die Heere einer Belagerung die, die sich der anderen
  Seite angeschlossen haben). Das Lebenszeichen jedes Helden trägt dafür seine Feinde unter den Parteien (`fe`) und die
  Freundschaft der Waldleute (`wa`). Erfahrung (`erlegt`), Beute und Ehre (`sieg`) bekommt, wer den letzten Schlag
  führt; einen erledigten Auftrag (`auftragFertig`) der, der ihn angenommen hat. Belagerungen rechnet der Gastgeber
  ausführlich, solange irgendein Held in der Nähe ist (`humanDist`), sonst würfelt er sie aus. Geht der Gastgeber, rechnet
  der neue Gastgeber die Spiegel als eigene Gruppen weiter (`onBecomeHost`).
- **Krieg unter Menschen:** In einer Fehde lassen sich die eroberten Burgen eines Mitspielers belagern
  (`besiegeBlock` prüft die Fehde); ein Gast führt sein Aufgebot über den Gastgeber (`belagern`, Söldner in seiner
  Farbe, `leadSeat`). Der Herr der Burg steht von selbst auf der Seite der Verteidiger und bekommt eine Warnung
  (`angriff`); die Besatzung trägt seine Farbe und hält zu ihm (`ownerSeat`). Fällt die Burg, geht sie an den Anführer
  (`feldzug`), der andere verliert sie. Die Heimburg eines Menschen wird nicht erobert, sondern geplündert
  (`gepluendert`: ein Fünftel des Goldes und Vorräte, der Anführer bekommt Beute). Heere der Welt ziehen auch vor die
  Heimburgen der Gäste; der Gast bittet den Gastgeber darum (`heimBelagerung`), und alle sehen die Belagerung.
- **Farben:** Auf der Karte tragen die Grafschaften der Menschen ihre Farbe kräftiger als die der Parteien, mit dem
  Namen des Herrn darunter; die Helden der Mitspieler sind Punkte in ihrer Farbe mit Namen, die Legende nennt alle
  Spieler mit Diplomatie. Jeder Held trägt einen gemalten Umhang in seiner Wappenfarbe (`assets/umhang/`, `tools/umhang.py`):
  je Körper (Held, Heldin), Bewegung (stehen, gehen, laufen, reiten) und Richtung ein Bild pro Laufbild, in zwei
  Ebenen: hinten (vor der Figur gemalt, zu Pferd nach dem Pferd) und vorn (nach ihr). Der Stoff ist Magenta und wird
  umgefärbt (`tintMagenta`, für das dunkle Futter mit lockerer Schwelle). Ein Umhang passt auf alle sechs Rüstungen
  eines Körpers. Für Schlag und Treffer gibt es noch keine Bilder; dort zeichnet `drawCape` einen Umhang nach Hüfte
  und Blickrichtung.
- **Diplomatie zwischen Menschen (`pvp.js`):** Zwischen je zwei Plätzen gilt Frieden, Fehde oder Bündnis (`pvp` im
  gemeinsamen Stand, Befehl `diplo` an den Gastgeber). Eine Fehde gilt sofort; Frieden nach einer Fehde und ein Bündnis
  brauchen ein Angebot (`angebot`, der Gastgeber merkt es sich und reicht es weiter), das der andere annimmt (`diplo`)
  oder ablehnt (`absage`). Ein Bündnis kündigt man allein. Gold geht als `geschenk` direkt an den anderen. Tafel:
  Karte, Reiter „Mitspieler“; ein Klick auf einen fremden Helden öffnet sie (in einer Fehde greift er an).
- **Gastgeber-Wechsel:** Kommt vom Gastgeber 15 s nichts (oder verabschiedet er sich beim Schließen des Fensters),
  übernimmt der Gast mit der kleinsten Kennung mit dem zuletzt empfangenen Weltstand. Neu Beitretende haben eine
  Schonfrist, solange sie die Welt erzeugen. Hing ein Fenster selbst (Tageswechsel, Bilder laden), zählt die Pause
  nicht gegen die anderen; ein Gast, der nach einem Aussetzer wieder auftaucht, bekommt seine Burg zurück.
- **Verbindung (`net.js`):** Browser-Kanal (zwei Fenster auf einem Rechner), WebSocket-Relais (`desktop/relay.js`,
  in der Desktop-App beim Eröffnen eingebaut, sonst `node tools/relay.mjs`), später Steam. Chrome verlangt für Seiten
  aus dem Netz eine Freigabe für Verbindungen ins Heimnetz; die Desktop-App ist davon nicht betroffen.
- **Feldschlachten zwischen Menschen, Dorfleben und Tiere gemeinsam (0.8.37):** siehe „Feldschlacht zwischen Menschen
  und gemeinsames Dorfleben“ weiter unten.
- **Mehrspieler-Partie speichern und fortsetzen (0.8.37):** siehe „Mehrspieler-Partie speichern“ weiter unten.
- **Noch offen (7c):** Steam-Lobby und Verbindung über Steam.

## Burg in drei Ringen, Familie und Fahrende (0.8.4)
- **Drei Ringe:** Die Burg wächst nach dem Vorbild des Donjons von Rochester in drei Ringen: der **Donjon** mit Räumen
  (`bergfried.js`), die **Kernburg** (Bauplätze im Hof, `plots.js`) und die **Vorburg** (Bauplätze vor der Mauer;
  für die Festung ist ein zweiter Mauerring geplant). Das ausführliche Konzept mit Bilderliste steht im Dokument
  „Burgkonzept: Rochester als Vorbild“.
- **Bergfried von innen (`bergfried.js`):** 13 Räume auf fünf Ebenen (Keller, Eingangsgeschoss, Saalgeschoss,
  Obergeschoss, Wehrgang), je Burgstufe freigeschaltet (Holzturm 2, Bergfried 7, großer Donjon 13). Ein Raum zur Zeit
  (`G.s.castle.roomCon`), bezahlt mit Gold und Burglager, fertig nach Tagen (`dailyKeep`). Wirkungen über Haken:
  `G.keepDefense` (castleDefense), `G.keepFood` (Rationen), `G.keepIncome` (Schreibstube), `G.keepPlunder`
  (Schatzkammer), `G.keepSiegeMen` (Waffenkammer), `G.keepGift` (Großer Saal); Kemenate, Kinderstube und Hauskapelle
  wirken auf die Familie. Burgtafel, Reiter „Bergfried“ (Text); später zeigt ein Klick den gemalten Schnitt.
- **Familie (`familie.js`, `G.s.family`):** Heirat mit einem Kind eines Barons (Audienz, ab Verhältnis 25) oder mit
  einem Haus der Sachsen oder Normannen (ab Ansehen 20), Brautgabe und Mitgift. Kinder (ein Jahr = 24 Tage). Ein Kind
  als Pfand am Hof eines Barons (Verhältnis +20 und weiter steigend, er hält Frieden), Verlobung mit seinem Haus.
  Verschwägert (`kinWith`): keine Fehde vom Baron, Bündnis ab 25. Fehde trotz Pfand: das Kind wird Geisel
  (`G.familyFeud`), Frieden oder Eroberung bringen es heim (`G.familyFree`). Im Mehrspieler gehört die Familie dem
  eigenen Helden; die Barone rechnet weiter der Gastgeber.
- **Fahrende (`reisende.js`):** Gaukler (Planwagen, spielen auf, Fest auf der Burg über `g.forced`), Postkutsche
  (Nachrichten oder Überfall), Steuereintreiber in der Kutsche. Wagen als gezeichnete Platzhalter (`drawWagon`), im
  Mehrspieler über `wagon` in den Gruppenmeldungen gespiegelt. Ankunft einer Gruppe: `G.onGroupArrive`.
- **Nordseehandel (`nordsee.js`):** `NORTH_PORTS`, `OVERSEAS` (Bergen jenseits der Karte; Ribe und Lübeck sind seit 0.8.8 Häfen auf der Karte mit Fernware in `produces`) und `KOGGE` in
  `data.js`; Fernware in `GOODS` mit `fern: true` (`LAND_GOODS` ohne sie). Im Königreich liegt Fernware nur in den
  Nordseehäfen in kleiner Menge, im Land ist sie gefragt (`fernFactor` in `economy.js`, der Preis fällt beim Verkauf
  langsamer). Fahrt: `voyage(from, to)` lässt die Stunden vergehen (Luftlinie × Umweg ÷ 22 km/h) und öffnet die Tafel
  „see“ mit dem Markt der Fremde (`G.s.overseas`, erholt sich mit den Tagen); sie lässt sich nicht schließen, bis
  `sailHome(port)` heimkehrt (`G.s.abroad`). Eigene Kogge `G.s.kogge = { at, hold }`: kein Fahrgeld, Laderaum zählt im
  Hafen über `G.shipHold` in `buy`/`sell` mit, Küstenfahrt `sailCoast`, Unterhalt in `dailyNordsee`. Seewege für die
  Handelskoggen vor der Küste per Breitensuche über das Wasser vom Liegeplatz zum Kartenrand (`seaLanes`, nur fürs Bild,
  nicht im Spielstand).
- **Hafenviertel (`placeDocks` in `world.js`):** Bis zu `BERTHS[s.type]` Liegeplätze je Hafen (`s.berths = [{ dock, quay, dir }]`,
  `s.dock`/`s.quay` = der erste), mindestens 4 Felder Abstand zwischen den Stegen; Straßen vom Ort zum ersten Kai und von dort zu den
  übrigen, je Liegeplatz ein Gebäude `ship`. Speicher (`house` mit `speicher: true`, gemalt als `fl_speicher`) landeinwärts hinter
  den Kais, dazu Fässer und Kisten. `render.js` legt Ladung, Poller, Anker, Boote, Kran und zwei gemalte Waren aus dem Flandern-Paket
  je Liegeplatz und zieht die Kaimauer um alle Hafenzonen (`quayZones`). Häfen außerhalb der Nordsee bekommen in `seaLanes` zwei
  kurze Seewege (`LOCAL_LANE` = 110 Felder Breitensuche, Ziel das fernste Meeresfeld), damit auch dort Koggen fahren.
- **Heerführer (`heerfuehrer.js`):** `HOSTS` sind die neun Kriegsparteien (je `army`-Gruppentyp, `faction`, `th`/`side` im
  Krieg, `realms` zum Ziehen, `home` zum Anwerben, `border` für Länder, in die sie nur nahe den eigenen Orten ziehen,
  `plunder` für Länder, deren Burgen sie nur plündern, `rec` Anwerbetempo, `qual` Güte), je drei `leaders` mit `trait`
  (kuehn: zieht ab 100–140 Mann los und stellt Feinde bis 1,35 × der eigenen Stärke; bedacht: ab 160–200, Feinde bis 0,75 ×;
  raeuber: ab 120–160, Plünderung bevorzugt). `ENEMIES` legt fest, wer gegen wen kämpft (auch `groupsFeud` in
  `units.js` fragt das für zwei Heerführer-Gruppen ab). Spielstand `G.s.heer[id] = { host, x, y, men, want, st, at, stay,
  route, tgt, hunt, until, wins, losses, seen, peace, noMat, wounded }`, Zustände werben, zug, belagerung, jagd, rueckzug,
  gefangen. Wege: je Partei ein Graph aus den Orten ihrer Länder (ohne Lager, Gruben, Einsiedeleien) mit den Straßen
  (`W.roads`), Nachbarorten auf demselben Land unter 100 Feldern und den Fähren (×1,3); Dijkstra mit Halde, je Partei und
  Ausgangsort einmal gerechnet. Bewegung fern von allen Menschen 0,36 Felder je Sekunde Spielzeit (rund 85 am Tag), auf
  der Fähre 0,55; `passCommanders` zieht die Heere auch bei Rast und Reise weiter (Schritte zu 6 s). Täglich
  (`dailyCommanders`): Anwerben am Ort (Stadt 10–16, Burg 7–12, Halle 6–10, Markt 4–7, Dorf 2–4, Gildestädte halb,
  × `rec`, unterwegs 0–2), dann Entsatz (Feind belagert in 260 Feldern, höchstens zwei Retter), Jagd auf einen
  schwächeren Feind in 220 Feldern, sonst ein Ziel (`pickTarget`: Grafschaftsburg der Gegenseite im eigenen Krieg,
  außerhalb Sitz einer feindlichen Partei, sonst Burg, Stadt, Halle oder Markt zum Plündern; die drei nächsten nach
  Wegstrecke, höchstens zwei Feldzüge je Partei, jedes Ziel nur einmal), sonst weiter zum nächsten Ort zum Anwerben.
  Feldschlacht (`fieldBattle`, unter 7 Feldern): Männer × Güte × 0,8–1,25, Verlierer verliert 45–70 %, Sieger 6–16 %
  × (0,5 + Verhältnis); Kriegsglück +12/−8. Belagerung (`resolveSiege`) nach 2–3 Tagen: Angriff = Männer × Güte (bedacht ×1,1),
  Verteidigung Grafschaftsburg 100 (Festung 125) + 0,3 × Stärke der verteidigenden Seite im Krieg bzw. +35 außerhalb,
  Stadt mit Mauer 90, Burg 80, Palisade 60, sonst 40; Erfolg 0,45 + 0,9 × (A − V)/(A + V), 12–85 %. Geplünderte Orte
  (`G.s.sacked`) sind 25 Tage kein Ziel. Geschlagen: unter 12 Mann, verwundet oder mit 15 % gefangen (12–20 Tage, dann
  mit 20–35 Mann zurück), sonst Rückzug zum nächsten eigenen Ort. In der Nähe eines Menschen (unter 72 Feldern, ab 105
  wieder gerechnet) steht das Heer als Gruppe (`spawnGroup` mit bis zu 70 Figuren, `c.per` Männer je Figur, `g.cmd`); die
  vorderste Figur ist der Heerführer selbst (Name, 2,2 × Leben). `chooseDest` fragt `cmdDest` nach dem nächsten
  Lagerplatz (`campSpot`), Schlachten zweier Heerführer-Gruppen laufen über `checkFeuds`/`tactics.js`, das Ergebnis meldet
  `G.onArmyBattle`. Vor einem Ziel in deiner Nähe startet `realSiege` eine echte Belagerung (`G.siege.cmd`, `noTake` beim
  Plündern), ihr Ende meldet `cmdSiegeOver`. Im Mehrspieler rechnet der Gastgeber; die Gäste bekommen alle 2 s die Lage
  (`heerfuehrer`-Nachricht, `G.cmdMirror`); übernimmt ein Gast die Partie, baut `initCommanders` die Heerführer aus diesem
  Abbild. Unterwegs zieht die Gruppe jeweils auf ein freies Feld vor dem nächsten Ort auf ihrer Seite (`approach`), damit
  sie nicht wegen eines Lagerplatzes jenseits des Flusses einen weiten Umweg macht. `maybeBattle` und `maybeSiege` werden
  nicht mehr aufgerufen.
- **Flüsse, Furten, Flussschiffe (`carveRivers`, `placeFords`, `buildRiverRoutes` in `world.js`, `fluss.js`):** Flüsse in
  `SHIP_RIVERS` (`geo.js`) bekommen ab 8 % ihres Laufs bis 38 % einen Breitenfaktor von 1 auf 2. `carveRivers` legt für jeden
  Fluss die Mittellinie mit Breite und Anteil des Laufs nach `W.riverLines` (jeder dritte Schritt, rund 0,9 Felder Abstand).
  `placeFords` (eigener Zufall, nach `placeDocks`) sucht alle 60–110 Felder Flusslänge eine Stelle mit höchstens 5,5 Feldern
  Wasser quer zum Fluss, Ufer auf beiden Seiten, kein Ort näher als sein Radius + 10, keine Brücke in 22 und keine Furt in
  45 Feldern; die Felder dazwischen (zwei breit) werden `T.BRIDGE` mit `W.ford = 1` und +2,5 Wegkosten (`extraCost`).
  Brückenfelder gelten überall als Flussbett und begehbar; Straßennetz, Brückendeck und Stege (`isRoadish`, `roadNet`,
  `pierAt`) lassen Furten aus, `drawFords` malt Kiesbank, Trittsteine und Wellen, die große Karte einen hellen Strich.
  Durch die Furt geht man mit 40 % der Geschwindigkeit (`unitSpeed`, Gruppen). `buildRiverRoutes` verbindet je zwei
  benachbarte Städte, Märkte, Burgen oder Abteien am schiffbaren Lauf (ab 20 %, höchstens Radius + 6 vom Ufer, mindestens
  25 Punkte auseinander, keine Furt dazwischen): `W.riverRoutes = [{ a, b, river, ka, kb, cost, hours, ship: 'Flusskahn' }]`,
  Fahrgeld Strecke / 45 (mindestens 2), Stunden Strecke × 0,8 km / 7 km/h. `ferryRoutes` liefert Fähren und Flussschiffe,
  `harbourActions` zeigt die Flussschiffe als „Anlegestelle“ an jedem Ort mit Verbindung. `fluss.js`: Kähne (Koggenbild,
  Maßstab 0,72) entstehen 34–85 Felder vom Helden auf dem schiffbaren Lauf, höchstens drei je Fluss, flussab 1,05–1,35,
  flussauf 0,6–0,85 Felder je Sekunde, wenden vor einer Furt, sind unter Brücken fast unsichtbar und verschwinden ab
  110 Feldern. Wird ein Spielstand geladen und der Held steht nicht auf begehbarem Boden, kommt er aufs nächste freie Feld.
- **Hindernisse beim Tageswechsel (`updateBuildingBlock` in `world.js`):** `W.bcount` zählt je Feld die stehenden Gebäude,
  `W.dynBlock` merkt sich, was nur die beweglichen Hindernisse sperren (deine Burg, Barone, Mitspieler, Turnierplatz).
  Wechselt ein Haus zwischen stehend und Ruine/Bauplatz (`setCons` in `dynamics.js`), werden nur seine Felder in
  `blockStatic` und `block` nachgetragen. Vorher baute `refreshBuildingBlocks` jedes Mal beide Karten (2448² Felder) und
  alle Gebäude neu auf, mehrmals am Tag: gut 2 s je Tageswechsel, jetzt rund 0,15 s. Ein Test vergleicht nach 20 Tagen
  die schrittweise gepflegte mit einer neu aufgebauten Karte (keine Abweichung).
- **Reparaturstellen (`prefetchArt`, `preloadRepairArt`):** Der Bogen `eigenbogen_lose` (Steinquader, Bauholz) steht in der
  Liste der Bögen, die nie freigegeben werden; vorher fehlte er dort, wurde 1,5 s nach dem Laden wieder freigegeben und beim
  nächsten Gerüst neu angefordert, und solange lagen gezeichnete Steine da. Sechs Sekunden nach Spielbeginn (und beim Wechsel
  in den Winter) werden die Schadensbögen der Stadtmauer und der Holzburg vorgeladen; solange die Baustoffe laden, malt
  `drawPaintedDamage` keine Ersatzsteine.
- **Verkehr und Steuern (`verkehr.js`):** Gruppen `bauern` und `pilger` (Ochsenkarren `karren`) und Händler entstehen
  über `G.trafficTick` außer Sicht auf Straßen nahe jedem Helden (`g.local`) und verschwinden fern von allen;
  `wegAmbush` setzt ab und zu Wegelagerer neben Reisende. Klick: `G.onTravelerClick` (Ladung kaufen, Almosen, Überfall).
  Die Abgaben an den Vogt laufen als `G.s.taxOwed` auf (castle.js); am dritten Tag jeder Jahreszeit bricht sein
  Steuereintreiber (`taxRun: 'spieler'`) aus Pontefract auf, dazu bis zu fünf aus anderen normannischen Grafschaften
  (`taxRun: 'london'`). Etappen über Orte auf halbem Weg (`hopToward`), Truhe `g.chest` als Beute (`G.onGroupDestroyed`).
- **Kampftempo und Lanzen (`units.js`):** `COMBAT_PACE` halbiert den Schaden je Treffer. Ritter mit Lanze (`lance`) treffen
  im Ansturm ×2,6, die Lanze kann splittern, dann gilt `sidearm`.
- **Wappen-Schabracke (render.js `wappenSchabracke`):** `tools/sprites.py --lage schabracke,Material_0` rendert je Bild ein
  Lagebild (Ruhe-Lage jedes sichtbaren Punktes von Schabracke und bemaltem Fell im Kasten `ROSS_LAGE`, als Farbe, ohne
  Kantenglättung, verlustfrei gepackt: `ross_<gangart>_lage.webp`). Das Spiel malt je Wappen ein Tuch (`wappenTuch`,
  Stellen in `ROSS_TUCH`) und setzt es Punkt für Punkt mit dem Grauwert der Maske auf; `riderArms(u)` sucht das Wappen
  (Spieler, Gefolge, Mitspieler, Barone, Turnierritter mit `u.arms`).
- **Kampfbewegungen (Meshy):** Thrust Slash (stich), Charged Axe Chop (hacken, für den Kampf auf den Hieb gekürzt),
  Archery Shot (bogen), Standing Reload (nachladen) auf den Skeletten von Held, Ritterin, Soldat und Jäger. `modelAnim`
  wählt nach der Waffe; `swingTime` (units.js) bestimmt, wie lange die Bewegung läuft.
- **Arbeits- und Tierlaute:** Der Ersatz für fehlende Aufnahmen ist Synthese in `audio.js` (`SFX`, Tierstimmen über `voice` mit Vibrato und
  Formantfiltern). Der Schmied folgt `smithState` (life.js): hämmern, abschrecken (`zischen` einmal je Gang über einen
  `once`-Eintrag in `workSounds`, Dampf), Pause. Säge (`saege`), Fels (`stein`, `meissel`), Tiere in `animals.js`
  (`animalVoices`, je Art mit Mindestabstand; der Hahn kräht morgens öfter).
- **Geräuschliste (`geraeusche.js`, `klangbett.js`, `assets/sound/GERAEUSCHE.md`):** 589 Kennungen (z. B. `HOF-001`) mit
  Art (`e` einmalig, `o` Schleife am Ort, `b` Klangbett), erzeugtem Ersatz `s`, ferner Fassung `f`. `sfx`/`sfxAt` nehmen
  Kennungen wie die alten Namen: Liegt `assets/sound/id/<Kennung>.mp3` (Spielarten `_2`, `_3` …) vor, spielt sie, sonst
  der Ersatz, sonst nichts. `tools/build.mjs` schreibt die vorhandenen Dateien nach `geraeusch_dateien.js`; kurze laden
  beim Start vor, Schleifen und Betten erst bei Bedarf. `loopAt(key, id, x, y)` hält eine Schleife, solange sie alle
  0,2 s erneuert wird; `setBeds(liste)` überblendet bis zu drei Klangbetten. `klangbett.js` wählt einmal je Sekunde die
  Lage um die Kamera (Wald, Wasser, Meer, Hügel, Ort, Stadt, Stunde, Wetter, Schnee, Kampf) und daraus Betten, Rufe
  (Vögel, Hunde, Menschen in 6 bis 20 Feldern Abstand), Schleifen an Orten (Feuer, Lager, Wirtshaus, Markt, Brunnen,
  Schmiede, Schiffe, Frösche), Karren und Truppen unterwegs, Schritte und Hufe des Helden nach Boden und die Glocken zu
  den Gebetsstunden. Kampf (`units.js`: Waffe, Schuss, Treffer auf Luft, Schild, Rüstung, Fleisch, Stimmen, Salven),
  Belagerung, Turnier, Tiere, Tafeln, Speichern, Aufträge, Hochzeit, Geburt und Hinrichtung rufen ihre Kennungen
  direkt. Welche Kennungen ein Lauf ausgelöst hat, zeigt `audioDebug().versucht`.
- **Mehr Klänge an vorhandenen Orten (W10, 0.8.59):** 528 von 599 Kennungen sind gebunden. `klangbett.js` kennt
  dazu Bord (See nach Fahrt, Wind und Sturm, Rudern, Segelsetzen), Brücke, Gaukler, Aufruhr, Stall, Messe, Kerker,
  Burgtafel (Fest, Regen im Holzbau, Kaminfeuer), Belagerungslager (Schnarchen, Wecken, Stollen, brennende Werke),
  Baustelle der Burg, Werkstätten nach `b.werk`, Galgen, Stadttor, Hafen, Wildlager, Abtei und Turnierplatz.
  `klangNach(id, sek)` spielt einen Klang später (das Amen nach dem Segen), `klangSchlachtfeld(x, y)` legt nach
  einer Bannerschlacht eine Minute lang das Bett der Plünderer auf das Feld. Ereignisse rufen ihre Kennungen
  selbst: Tore nach Burgstufe (`sgTorStufe`), Blide spannen, Ramme, Bannerbefehle und Schlachtbeginn, Fehlschüsse
  nach Boden (`fehlKlang`), Pferde bei Treffern, Aufstieg, Beute, Feuer und Löschen, Messe und Begräbnis, Handel
  (`handelKlang`; `G.goldStill` hält dann das Münzklimpern zurück), Truhe des Burglagers, Kerkerschlüssel,
  Gesandte, Siegel bei Bündnis und Sühne, Buhrufe beim Turnierfoul, Jagdhorn bei Hochwild.
- **Mühlen (W11, 0.8.59):** Um 1194 hat fast jeder Ort am Fluss seine Wassermühle (Domesday: an die 6000 in
  England); die Bockwindmühle ist dagegen ganz neu (erste Nachrichten um 1185 aus Yorkshire, der Normandie und
  Flandern). `world.js placeMills` stellt nach allen nummerierten Gebäuden (eigener Zufall je Ort, Spielstände
  passen) an Dörfern, Marktflecken, Städten, Abteien und Burgen eine Wassermühle an einen schmalen Fluss (kein Meer,
  kein See; nur gut jeder zehnte Ort liegt an einem Fluss der Karte), das Rad über dem Wasser: am rechten Giebel (Spiel +x) oder gespiegelt nach +y (`b.flip`). Im Süden
  (Italien, Iberien, Okzitanien) aus Bruchstein mit Mönch-und-Nonne-Ziegeln (`wassermuehle_sued`). Bockwindmühlen
  stehen selten (4–5 % der Orte ohne Wassermühle) auf flachem Land im Osten Englands, in der Normandie und in den
  Niederlanden; Flandern behält seine gemalten. Die Bilder kommen aus `tools/staetten_baukasten.py` (`wassermuehle`,
  `wassermuehle_sued`, `bockwindmuehle`, je Bild `_f<k>` eine Drehstellung, ein Bogen je Mühle): das Rad in vier
  Stellungen bis zur nächsten Schaufel, die Flügel in sechs bis zum nächsten Flügel. `render.js muehleBild` hält das
  Rad an, wenn der Fluss davor zugefroren ist, und lässt die Flügel erst ab einer Brise gehen, schneller bei Wind;
  der Klang folgt dem Bild (`kbStaetten`: HWK-015 Wasserrad, HWK-016 Windmühle). Der Burgacker auf Stufe 3 zeigt
  dieselbe Bockwindmühle (`drawBockmuehle`).

## Ausbauplan

### Entwurf: Regionale Bauweisen (12. Jahrhundert)
Heute nimmt jedes Haus in ganz Europa eines von gut einem Dutzend gemalter Bilder (York, sächsisches Dorf; Flandern
hat eigene), gewählt nach Dach und Wand; dazu die Baukästen für Holzburg, Steinburg und Stadtmauer. Die Liste unten
sammelt (aus dem Gedächtnis, Jahreszahlen gerundet, vor dem Bauen noch einmal prüfen), wie um 1150 bis 1200 in den
Reichen des Spiels gebaut wurde: Alltagsbauten (die meisten Häuser waren Holz,
Lehm, Flechtwerk und Stroh, aber in jeder Gegend anders) und die Bauten, an denen man eine Gegend sofort erkennt.

| Gegend (Reiche im Spiel) | Häuser auf dem Land und in der Stadt | Dächer | Kennzeichen, Wahrzeichen |
| --- | --- | --- | --- |
| **England** (en) | Pfosten- und Firstsäulenbau (Cruck) mit Flechtwerk und Lehm; im Norden und in den Pennines Langhäuser aus Bruchstein (Mensch und Vieh unter einem Dach); in Städten Holzhäuser, reiche Kaufleute in Steinhäusern (Jew's House in Lincoln) | Stroh und Reet, Holzschindeln, Steinplatten im Bergland, Blei auf Kirchen | Normannische Kirchen mit Rundbogen und Zickzackfries, gedrungene Türme; Motte mit Holzturm, Steinkeeps (Rochester, Tower) |
| **Wales** (wa) | kleine Häuser auf Steinsockel, Flechtwerk, Grassoden; Hallen der Fürsten (llys) aus Holz | Stroh, Grassoden | walisische Burgen meist Erde und Holz, normannische Grenzburgen aus Stein |
| **Schottland** (sc) | Tiefland wie Nordengland; im Hochland niedrige Häuser aus Stein und Torf mit dicken Mauern, Seilnetz und Steinen auf dem Dach; Crannogs (Pfahlbauten in Seen) | Heide- und Strohdach, mit Steinen beschwert | kleine romanische Kapellen (St Margaret's), Motten der Anglonormannen, alte Brochs als Ruinen |
| **Irland** (ir) | Flechtwerkhäuser, rund und eckig; Ringwälle (Rath, aus Stein: Cashel), Crannogs; Dublin, Waterford, Limerick als Wikingerstädte aus Flechtwerk | Stroh, Reet | Klöster mit **Rundtürmen** und **Hochkreuzen**, steinerne Oratorien mit steilem Steindach, irische Romanik (Cormac's Chapel 1134); nach 1169 normannische Motten |
| **Normandie, Frankreich** (nd, fr) | Fachwerk mit Lehm, Stroh; in Kalksteingegenden Steinhäuser; in Paris Holz- und Steinhäuser | Stroh, Schindeln, flache Ziegel, Schiefer | heller Caen-Stein, große Abteien, rechteckige Donjons; um Paris die **frühe Gotik** (Saint-Denis 1144, Notre-Dame ab 1163), Spitzbogen |
| **Flandern** (fl) | Holz und Stroh, in Städten erste Steinhäuser mit Treppengiebel; Backstein erst gegen 1200 | Stroh, Ziegel | Tournai-Stein (blaugrau), Gravensteen in Gent (1180), Tuchhallen später |
| **Anjou, Aquitanien** (aq) | heller Tuffstein an der Loire, Steinhäuser; südlich der Loire Mauerwerk mit Kalkputz | **Schiefer** im Anjou; im Süden **flache Dächer mit Mönch-und-Nonne-Ziegeln** | Fassaden der Poitou-Romanik mit reichem Figurenschmuck, Fontevraud |
| **Toulouse, Provence** (ok) | Toulouse **Backstein** (rosa), Provence heller Kalkstein, Dörfer auf Hügeln, eng und befestigt | flach, römische Rundziegel | Saint-Sernin, Zisterzienser (Le Thoronet, Sénanque), Burgdörfer der Katharer |
| **Korsika** (ko) | Granit- und Schieferhäuser, Wohntürme | Steinplatten, Rundziegel | kleine pisanische Kirchen mit farbigem Stein |
| **Reichsland West, Rheinland** (rh) | Pfosten- und Ständerbau mit Lehm, erstes Fachwerk; in Köln, Trier, Mainz Steinhäuser | **Schiefer** an Rhein und Mosel, Stroh | Kaiserdome aus rotem Sandstein (Speyer, Worms, Mainz), Weinorte |
| **Norddeutschland** (de, Sachsen, Westfalen) | große **Hallenhäuser** (Wohnstallhaus) aus Pfosten und Flechtwerk unter einem riesigen Walmdach; Pfalzen (Goslar) | Stroh, Reet, tief heruntergezogen | **Backsteinromanik** beginnt: Jerichow (ab 1148), Ratzeburg, Lübecker Dom (1173) |
| **Süddeutschland, Bayern, Schwaben** (de) | Ständer- und Blockbau; im Voralpenland Blockhäuser | Legschindeln mit Steinen beschwert, flach; Stroh | romanische Klosterkirchen (Regensburg, Freising), Höhenburgen mit **rundem oder viereckigem Bergfried** |
| **Ostdeutschland, Elbe und Saale** (de) | slawische Blockhäuser, **Rundlinge** im Wendland; neue Siedlerdörfer (Straßen- und Angerdörfer) aus Holz | Stroh, Schindeln | slawische Burgwälle aus Holz und Erde; Wartburg mit steinernem Palas (um 1160) |
| **Dänemark** (dk) | Langhäuser aus Holz mit Stroh oder Grassoden | Stroh, Grassoden | ab 1160 **Backstein** (Ringsted, Waldemarsmauer am Danewerk, Roskilde ab etwa 1170); Granitquaderkirchen in Jütland; **Rundkirchen** auf Bornholm |
| **Schweden** (se) | **Blockhäuser** mit verkämmten Ecken | Grassoden, Holz | Steinkirchen auf Gotland und in Sigtuna, Rundkirchen |
| **Norwegen** (no) | Blockhäuser (Laftehus), Speicher auf Pfosten (Stabbur) | **Grassoden** | **Stabkirchen** (Urnes um 1130, Borgund um 1180) mit Drachenköpfen |
| **Niederlande** (nl) | Häuser auf **Wurten** (Hügeln) in Friesland, Langhäuser aus Holz, Plaggen und Lehm | Reet | Tuffsteinkirchen (Rheintuff), romanische Kirchen in Utrecht; Backstein ab etwa 1200 |
| **Österreich** (at) | Block- und Steinhäuser im Gebirge, Ständerbau im Donauland | Schindeln, Stroh | Stifte (Klosterneuburg, Heiligenkreuz 1133), Höhenburgen |
| **Hochburgund, Schweiz** (ch) | Blockhäuser auf Steinsockel in den Alpen, Steinhäuser im Jura | flache Schindeldächer mit Steinen | cluniazensische Kirchen (Payerne, Romainmôtier), Zähringerstädte (Freiburg 1157, Bern 1191) |
| **Polen** (pl) | **Blockhäuser** (zrąb), Flechtwerk; befestigte **Grody** mit Kastenwällen aus Holz und Erde | Stroh, Schindeln | erste romanische Steinkirchen (Tum 1161, Strzelno, Płock), Rotunden, Wawel in Krakau |
| **Prußen** (pr) | Blockhäuser, Burgberge aus Holz und Erde | Stroh, Rinde | heilige Haine, keine Steinbauten |
| **Ungarn** (hu) | **halb eingetiefte Grubenhäuser**, Lehm- und Flechtwerkhäuser, in der Tiefebene viel Schilf | Schilf, Stroh | Erdburgen der Gespane (Holz, Lehm, Stein), Steinkirchen und Abteien (Pannonhalma), Königssitze Esztergom und Székesfehérvár |
| **Italien Nord** (it) | Stein- und Backsteinhäuser; in den Städten **Geschlechtertürme** der Adelsfamilien | flach, Rundziegel | lombardische Romanik mit Backstein und Lisenen (Sant'Ambrogio), **Campanile**; Pisa mit weiß-grünem Marmor (Turm ab 1173), Florenz, Venedig byzantinisch auf Pfählen |
| **Sizilien, Süditalien** (si) | Steinhäuser, verputzt und gekalkt, Innenhöfe, flache Dächer | flach, Rundziegel, Terrassen | **normannisch-arabische** Bauten (Palermo: rote Kuppeln, Zisa 1165, Monreale 1174 mit Mosaiken), apulische Romanik aus weißem Kalkstein (Bari, Trani) |
| **Kastilien, León** (ka, le) | **Lehmziegel und Stampflehm** (Tapial) auf der Hochebene, Steinhäuser im Norden | rote Hohlziegel | Romanik am Jakobsweg (San Isidoro, Frómista), Grenzburgen, Stadtmauer von Ávila |
| **Aragón, Navarra** (ar, na) | Steinhäuser in den Pyrenäen | steil, Schiefer und Steinplatten | Kathedrale von Jaca, San Juan de la Peña, erste Backsteinbauten im Ebro-Tal |
| **Portugal** (pt) | Granit im Norden, gekalkte Häuser im Süden | Rundziegel | **Wehrkathedralen** (Lissabon 1147, Coimbra), Burg Guimarães |
| **al-Andalus** (an) | **Stampflehm**, gekalkte Häuser um einen Innenhof, Dachterrassen | flach, Terrassen, Ziegel | Hufeisenbogen, Minarette (Giralda in Sevilla ab 1184), Alcazaba, Moschee von Córdoba, **Schöpfräder** (Norias), Gärten |

Was durch ganz Europa geht und in jede Gegend gehört: Zisterzienserklöster (schlicht, ohne Türme), Pfarrkirchen der
Romanik, Holzkirchen auf dem Land, Wassermühlen, ab etwa 1180 die ersten **Bockwindmühlen** in England und der
Normandie, Backöfen, Speicher, Brunnen, Viehpferche, Flechtzäune.

**Warum die Häuser heute aufgesetzt wirken:** eingemaltes Licht, das nicht zur Sonne des Spiels passt, eigene
Perspektive, nur ein schwacher Kastenschatten und kein Übergang am Boden (das Gras läuft bis an die Wand), überall
dieselben Bilder.

**Vorschläge zur Umsetzung:**
1. **Bodenanschluss für alle Gebäude (sofort, ohne neue Bilder):** weicher Schlagschatten und Kontaktschatten nach der
   Sonne des Spiels, festgetretene Erde und Matsch um das Haus und vor der Tür, ein Trampelpfad zum Weg, Kleinzeug
   (Holzstoß, Zaun, Kräuterbeet, Mist), Farbe und Helligkeit an Tageszeit und Jahreszeit angeglichen. Das hilft jedem
   Bild, auch den künftigen.
2. **Blender-Baukasten für die Alltagshäuser (empfohlen):** Häuser als einfache 3D-Modelle, in Blender aus Bauteilen
   erzeugt (Grundriss, Wand, Dachform und Neigung, Überstand, Giebel oder Walm, Tür, Läden, Rauchloch oder Kamin,
   Anbau), mit Texturen je Bauweise: Stroh, Reet, Schindel, Steinplatte, Schiefer, Rundziegel, Flechtwerk mit Lehm,
   Fachwerk, Bruchstein, Quader, Backstein, Blockbalken, Stampflehm, Kalkputz. Gerendert mit **derselben Kamera und
   derselben Sonne wie die Figuren**, je Haus zwei Ansichten (gespiegelt vier), dazu ein Schattenbild für den Boden,
   Winterbild (Schnee auf dem Dach), Schadensstufen und Brand. Eine Gegend ist dann nur ein Satz Regeln (welche Wände,
   welche Dächer, welche Formen, wie oft); die Liste oben wird zu solchen Sätzen. So wie Stadtmauer und Steinburg schon
   entstanden sind. Kostet keine Meshy-Credits, nur Rechenzeit.
3. **Meshy nur für Wahrzeichen:** Stabkirche, Rundturm mit Hochkreuz, Campanile und Geschlechterturm, normannisch-
   arabische Kuppelkirche, Minarett, Rundkirche, Grubenhaus, Stabbur, Wassermühle, Bockwindmühle, Noria. Als
   unbewegte Modelle (Text-zu-3D mit Textur, etwa 20 bis 30 Credits je Stück), danach in Blender gerendert wie die
   Häuser. **Animiert** werden in Blender nur die Teile, die sich bewegen (Mühlrad, Flügel, Schöpfrad, Rauch, Fahnen),
   so wie bei Karren und Blide; ein Skelett wie bei den Figuren braucht kein Gebäude.
4. Reihenfolge: Bodenanschluss, dann der Baukasten mit drei Probegegenden (England, Norddeutschland, Italien Nord),
   Bilder zum Abnicken, dann alle Gegenden, zuletzt die Wahrzeichen mit Meshy (Credits vorher absprechen).

### KI-Grundmodelle nach vier Farbenergien (umgesetzt in 0.8.36)
Jede KI (Barone, Heerführer, Bannerführer und Gefährten, Burgherren und Kastellane, Stadtherren, später auch der
Ersatz für einen fehlenden Mitspieler) bekommt eine **Wesensart** aus vier Farben auf zwei Achsen: extrovertiert
(Rot, Gelb) gegen introvertiert (Blau, Grün) und analytisch (Rot, Blau) gegen gefühlsmäßig (Gelb, Grün). Die Art
bestimmt das Handeln in allen Lebenslagen: Kampf, Belagerung, Diplomatie, Wirtschaft, Ausbau, und wie sie auf dich
reagiert.

**Mischung statt Schublade:** Jede KI hat eine Hauptfarbe (60 bis 80 %) und eine Nebenfarbe, selten eine dritte.
Jeder Wert unten ist die nach diesen Anteilen gewichtete Summe; dazu ein kleiner fester Zufall je Person (aus ihrer
Kennung, wie heute `persRoll`), damit zwei Rote nicht gleich sind. Extrovertiert = Rot + Gelb, analytisch = Rot + Blau.

| | **Rot** (extrovertiert, analytisch) | **Gelb** (extrovertiert, gefühlsmäßig) | **Grün** (introvertiert, gefühlsmäßig) | **Blau** (introvertiert, analytisch) |
| --- | --- | --- | --- | --- |
| Kurz | der Draufgänger | der Diplomat | der Friedfertige | der Rechner |
| Angriff ab Kräfteverhältnis | 0,8 (auch unterlegen) | 1,0, mit gutem Omen 0,7 | 2,0 oder wenn angegriffen | 1,5 und sicherer Rückweg |
| Weicht bei Moral unter | 10 (hält bis zuletzt) | 18, mit gutem Omen 8 | 28 | 30, aber geordnet |
| Gewicht von Omen, Reliquien, Festtagen | 0,3 | 1,0 | 0,6 | 0,1 |
| Bündnistreue | 0,95 (verrät nie) | 0,75 (nur aus Kränkung) | 0,6 (unter Druck) | 0,45 (rechnet) |
| Nachgiebigkeit (kann nicht Nein sagen) | 0,1 | 0,5 | 0,9 | 0,2 |
| Geschick im Handel | 0,3 (alles für Waffen) | 0,5 (Feste, Geschenke) | 0,5 (spart, hortet) | 1,0 (kauft billig, verkauft teuer) |
| Belagerung | stürmt früh mit Leitern | stürmt nach Omen oder am Festtag | bietet Abzug oder Übergabe an | hungert aus, stürmt erst durch die Bresche |
| Ausbau zuerst | Kaserne, Mauern, Waffenkammer | Halle, Kapelle, Turnierplatz | Felder, Mühle, Kapelle, Spital | Markt, Speicher, Werkstätten |
| Diplomatie | Fehde schnell, Frieden erst nach Niederlage, hält sein Wort | viele Bündnisse, Gesandte, Heiraten, Feste | bietet Frieden und Tribut, gibt Forderungen nach | Verträge mit Preis, wechselt zur stärkeren Seite |
| Was ihn für dich gewinnt | Stärke: Ruhm, Siege, ein gewonnener Zweikampf | Ehre: Lob, Geschenke, Einladungen, Turniere | Sicherheit: Schutz, Freundlichkeit, Geduld | Vorteil: Gold, Handelsrechte, Land |

**Verrat**, nach Art verschieden (ersetzt die heutige Treue-Formel der Bannerführer und den `wendehals` der Barone):
- Rot verrät nicht. Er kann im Zorn eine Fehde ansagen, aber offen.
- Blau verrät, wenn es sich rechnet: Kräfteverhältnis gegen seine Seite und ein Angebot der anderen Seite (Gold, Land),
  höher als das, was er bei dir verliert. Mitten in der Schlacht, wenn sie kippt (wie heute Wulfric).
- Grün verrät unter Druck: wenn der Feind ihn bedrängt und anruft, wenn ein anderer ihn überredet, oder um Blutvergießen
  zu beenden. Er tut es zögernd, mit Vorzeichen (er zögert, bittet um Frieden, will verhandeln).
- Gelb verrät nur aus Kränkung (übergangen, beleidigt, ohne Anteil an Ruhm und Beute) und kommt manchmal reuig zurück.

**Als Bannerführer in der Schlacht:** Rot prescht ohne Befehl vor, sucht die feindlichen Ritter und hält aus; Gelb
greift beim guten Omen an und kämpft auch bei schlechter Lage weiter, bricht aber bei schlechtem Omen schneller; Grün
hält sich zurück, weicht früh und lässt sich vom Feind zum Aufgeben bewegen; Blau hält sich an deinen Plan, schont seine
Leute, weicht früh und geordnet und sammelt sich am schnellsten. Die heutigen Züge leiten sich daraus ab:
Ruhmsucht ≈ Rot + Gelb · 0,6, Kühnheit ≈ Rot + Gelb · 0,5 − Grün · 0,5, Gehorsam ≈ Blau + Grün · 0,5 − Gelb · 0,3.

**Zuordnung der bestehenden Figuren:** Barone: Kriegsherr Rot (+Blau), Rebell Rot (+Gelb), Kaufmann Blau (+Gelb),
Wendehals Blau (+Grün), Baumeister Grün (+Blau), frommer Ritter Gelb (+Grün). Heerführer: kühn Rot (+Gelb), bedacht
Blau (+Grün), Räuber Rot (+Blau). Gefährten und Hauptleute aus ihrer Kennung, Werber in Städten eher Blau, Sachsen
und Waldleute eher Rot und Gelb, Mönche und Bauernsöhne eher Grün.

**Was du davon siehst:** Erst nur ein Eindruck („wirkt hitzig“, „wägt jedes Wort“), nach einigen Begegnungen,
gemeinsamen Schlachten oder einem Kundschafter die Farbe als Punkt neben dem Namen, mit den Neigungen in Worten.
Wer die Art kennt, verhandelt besser: Dem Blauen bietest du Gold, dem Roten einen Zweikampf, dem Gelben ein Fest, dem
Grünen Schutz.

**Umsetzung (`src/wesen.js` und die KI-Module):**
- **Wesen** `{ rot, gelb, gruen, blau, seed }`, fest aus der Kennung (FNV-Hash) und einer Grundlage: fester Haupt- und
  Nebenfarbe (Barone, Heerführer) oder Gewichten (Gefährten nach Klasse, Söldner und Werber eher Blau, Banden eher
  Rot). Hauptfarbe 60–80 %, mit 15 % eine dritte Farbe (5–12 %). Gefährten und Truppen tragen es als `u.wesen` im
  Spielstand; alte Stände leiten es aus `pers` ab (`wesenAusPers`, nächster Farbtyp). `wesenWert(w, schlüssel)` ist die
  gewichtete Summe aus `WESEN_WERTE` mit ±5 % festem Zufall je Person. Die Züge der Bannerführer (`pers`: Ruhm, Mut,
  Zucht) kommen jetzt aus dem Wesen (`persAusWesen`).
- **Omen:** `omenLage()` von −1 bis +1 aus Aberglaube (`G.s.omen.mor`), Unglückstag −0,6, Festtag +0,5 (Ostern,
  Pfingsten, Johannistag, Michaelis, Martinstag, Weihnachten); wirkt mit dem Omen-Gewicht der Person.
- **Kennen:** `G.s.kennt[schlüssel]` 0–3. Gefährten im Dienst +0,2 am Tag, gemeinsame oder gegnerische Schlacht +1,
  Audienz beim Baron +0,75 (einmal am Tag), Kundschafter (60 Gold) sofort. Bei 3 erscheint der Farbpunkt neben dem Namen
  (Gefolge, Banner, Baronsliste, Audienz, Heerführer) mit den Neigungen in Worten, davor nur ein Eindruck.
- **Bannerschlacht** (`banner.js`): Weichgrenze `weicht − Omen · 10 − Blau · 18` (6–32); Angriff erst ab
  `angriff − Omen · 0,35` Kräfteverhältnis (Zaudern mit Meldung, höchstens 40 + Bedarf · 50 s); Gelb greift beim guten
  Omen an; Blau erholt Moral schneller und weicht geordnet, kehrt nach einer Flucht aber nur zurück, wenn seine Seite
  vorn liegt, sonst gibt es die Schlacht verloren und zieht ab; ein grüner Feind kann sich bei klarer Unterlegenheit
  ergeben. Treue `0,15 + treue · 0,7 …`; Verrat: Rot nie, Gelb nur ab Kränkung 2, Grün nur bedrängt,
  Blau wenn es sich rechnet. **Kränkung** (`sb.kraenk`): ohne Sold oder Brot +0,5 am Tag, Männer weggenommen +0,3,
  andere geehrt +0,5 + Gelb; klingt um 0,12 am Tag ab. Ein gelber Verräter kommt mit 60 % nach 6–14 Tagen reuig zurück.
- **Heerführer** (`heerfuehrer.js`): Entsatz ab `0,4 + Bedarf · 0,3 − (Schutz − 1) · 0,1` der Feindstärke, Jagd mit
  `hunt · (1/Bedarf)^0,35`, Lust zur Jagd `0,25 + (Rot + Gelb) · 0,7`; Rot und ein gutes Omen ziehen früher los, Grün
  sammelt länger und führt höchstens einen Feldzug je Partei. Blau und Grün weichen als klar Schwächere (unter 80 %)
  einer Feldschlacht aus (Meldung, 20 Friedenszeit). Verluste: Sieger ×(1 + Rot · 0,15), Verlierer ×(1 + Rot · 0,2 −
  Blau · 0,35). Belagerungsdauer + Blau · 6 − Rot · 3 Tage; Angriffswert × (1 + Blau · 0,15 + Rot · 0,05); Grün erreicht
  mit Grün · 0,35 · (0,5 + Nachgiebigkeit des Burgvogts) eine Übergabe gegen freien Abzug.
- **Belagerung** (`siege.js`, `belagerung.js`): Wesen der Angreifer (Heerführer, Baron, sonst ein Feldherr der Partei)
  und Verteidiger (Baron, dein Kastellan, sonst ein Burgvogt; deine eigene Burg nicht). Sturm ab `1,25 (Leitern 1,5 −
  Rot · 0,3) · (0,75 + angriff · 0,25 − Omen · 0,25)`; Blau wartet auf die Bresche (Meldung „will aushungern“) und
  bleibt bis Tag 45 + Blau · 20; Grün schickt den Herold ab Tag 2 jeden zweiten Tag und zieht früher ab. Übergabe ×
  (0,2 + Nachgiebigkeit · 1,2), Blau zusätzlich bei großer Übermacht, Omen dagegen; Abzug erkaufen × (0,4 + Gold · 0,6);
  Ausfall nach Mut; Grün gibt früher auf.
- **Barone** (`barons.js`): Fehde ab Verhältnis `feudAt + Rot · 10 − Grün · 15`, Blau nur als Stärkerer. Sühne ×
  (1 + Blau · 0,35 − Grün · 0,6 − Gelb · Ehre), Rot nimmt kein Gold, solange er nicht geschlagen ist. Eigene
  Friedensangebote: Grün mit Tribut, Blau gegen Gold (wenn er schwächer ist), Rot nach einer Niederlage, Gelb nach Fest
  oder Geschenk; in der Audienz anzunehmen (sechs Tage). Neu: **Fest** (200 Gold, wöchentlich, Gelb +16) und
  **Zweikampf** (alle 10 Tage, Aussicht nach Stufe; Rot achtet den Sieger, in der Fehde Gottesurteil). Geschenk ×
  Geschenk-Wert, Bündnis ab `40 − (Schutz − 1) · 15`, Kündigung unter `10 + (0,75 − Treue) · 40`, Hilfe nach Treue.
  Seitenwechsel: Rot nie, Blau ab Übermacht 1,15, Grün unter Druck (1,5), Gelb aus Kränkung (verlorene Feldzüge).
  Wirtschaft: Vorhaben als geometrisches Mittel aus Charakterzug und Wesen, Bauvorlieben je Farbe, Überschuss: Rot
  Söldner, Gelb Stiftungen, Grün hortet (1,6-fache Schwelle), Blau Anteile (+12 Gold am Tag je Anteil, höchstens 8).
- **Kastellane** (`holdings.js`): Verteidigung + Rot · 10 + Blau · 8 + Gelb · 4, Einkünfte × (1 + Blau · 0,15 + Grün ·
  0,05 − Rot · 0,1 − Gelb · 0,05), Ausbau × Bauneigung, Rot wirbt mehr Besatzung, Übergabe nach Wesen.
- **Messreihe** (Probe im Browser ohne Bild, Testheer 189 gegen Prinz Johns Heer 170, das ganze Feindheer auf ein Wesen
  festgelegt, je zwei Durchgänge): **Rot** 225–353 s, 51–162 Feinde gefallen, 40–49 Fluchten, auch die eigenen
  Verluste am höchsten (55–82); **Gelb** 73–102 s, 7–25 Feinde, bricht früh und oft (11–13 Fluchten); **Grün** 81–156 s,
  16 Feinde, 7–9 Banner strecken die Waffen; **Blau** 82–109 s, 15–32 Feinde, keine erneute Sammlung, ein Banner gibt
  die Schlacht verloren und zieht geordnet ab. Vor der Abzugsregel sammelte sich Blau bis zu 58-mal und verlor bis zu
  151 Mann (480 s), das passte nicht zum Entwurf. Die Feldzugs-, Belagerungs-, Diplomatie- und Wirtschaftsproben
  (80 bis 120 Tage) liefen ohne Seitenfehler.

### Nächste Schritte
- **Turniere ausbauen:** Buhurt (Gruppenkampf), Bogenschießen, eigene Turniere auf der Burg ausrichten.
- **Belagerungen ausbauen:** Leitern und Rammbock, Aushungern, eigene Belagerungen feindlicher Burgen mit dem Gefolge.
- **Gefährten mit Geschichte:** Benannte Figuren mit eigenen Quests und Loyalität, etwa ein Mönch, eine Bogenschützin oder ein abtrünniger Templer.
- **Diplomatie-Tafel:** Gesandte schicken, Tribute zahlen, Bündnisse förmlich schließen oder brechen.

### Mittelfristig
- **Gefangene und Lösegeld:** Raubritter gefangen nehmen statt erschlagen.
- **Eigene Dörfer:** Höfe und Weiler rund um Ashcombe, die wachsen, wenn die Burg sicher ist.
- **Hauptgeschichte:** Lösegeld für König Richard sammeln, Verschwörung Prinz Johns aufdecken, Ende abhängig von den Bündnissen.
- **Formationen und Gefolge-Befehle:** Keil, Schildwall, Schützen nach hinten.
- **Klang:** Musik und Umgebungsgeräusche (Wald, Markt, Schmiede).

### Später
- Hunger im Winter, Seuchen, Hochwasser nach der Schneeschmelze
- Mehrere Spielstände und Schwierigkeitsgrade
- Gamepad- und Touch-Steuerung ausbauen
- Eigene Grafiken statt gezeichneter Formen

## Technik

- Reines JavaScript mit Canvas 2D, ohne Abhängigkeiten
- Welt deterministisch aus einem Seed, deshalb kleine Spielstände
- Gelände in 8 × 8-Chunks vorgerendert (Auflösung passend zum Zoom), Objekte pro Bild nach Tiefe sortiert
- Ruhende Bauten (Häuser, Kirchen, Mauerstücke) werden einmal in Bildpuffer gezeichnet und danach nur noch kopiert; bei sehr nahem Zoom wird direkt gezeichnet
- `tools/build.mjs` bündelt die Module zu einer einzigen HTML-Datei und prüft dabei doppelte Namen

## Banner, Werben und Formationen (0.8.16, Probe)

Statt jede Einheit wie in einem Echtzeitstrategiespiel zu steuern, sammelt sich das Heer unter **Bannern** (banner.js). Der
Spieler führt nur sein eigenes; die übrigen führen Gefährten, die nach Plan und Charakter selbst entscheiden.

- **Werben** (`TROOPS` in data.js, `troopOffers`, `hireTroops`): Ortsart bestimmt, wer dient (Dorf, Marktflecken, Halle:
  Aufgebot und Bogner; Stadt: Söldner und Fachleute; Abtei: Feldgeistlicher; Burg: Sergeanten, selten Ritter mit
  Ansehen 10); einige Reiche haben Eigenes (Wales Langbogner, Norden Axtkämpfer); auf der eigenen Burg Aufgebot und Dorfbogner zu 80 %,
  ab Stufe 2 Speerknechte und Sergeanten, ab Stufe 3 Ritter. Vorrat je Ort und Woche
  (`G.s.towns[id].troops`), Preisnachlass bei gutem Ansehen. Sold täglich (`payTroopWages`, in `dailyBalance` als „Sold
  der Truppen“); fehlt das Geld, läuft ein Viertel davon. Wird der Held gefangen, zerstreuen sich die Truppen.
- **Banner** (`G.s.banners`: id, lead 'held' oder Kennung eines Gefährten, form, plan; `G.s.troops`: Einheiten der Art
  `soldat` mit tt und banner): höchstens 24 Mann; im Marsch Blöcke hinter dem Helden (`updateTroops`), fern (Fähre,
  Heimkehr) gleich wieder bei ihm. Gespeichert wird ohne Laufzeitdaten (`troopSaveData`, `bannerSaveData`).
- **Charakter** (`persOf`): ruhm, mut, zucht je 0 bis 1, fest aus der Kennung des Gefährten (alte Spielstände brauchen
  nichts). Ruhmsüchtig und eigensinnig: prescht vor (Wahrscheinlichkeit ruhm·(1−zucht)·0,12 je Entscheidung), sucht
  feindliche Ritter und nimmt sie öfter gefangen; zaghaft: weicht bei Moral unter 45 zurück und zögert; gehorsam: hält
  den Plan.
- **Schlacht** (`G.bb`): beginnt, wenn ein feindlicher Haufen ab sechs Mann auf 26 Felder herankommt oder dich angreift
  (nicht bei Belagerungen, Turnieren, im Mehrspieler). Feindliche Gruppen werden nach Fußvolk (je bis 20), Schützen (18)
  und Reitern (14) geteilt; wer mit ihnen im Kampf lag und dir nicht feind ist, kämpft als Verbündeter mit. Aufstellung:
  Fußvolk nebeneinander, Schützen dahinter, Reiter auf den Flügeln; deine Gefährten nach Plan neben, links, rechts oder
  hinter deinem Banner. Die Zeit steht still, bis der Spieler fortfährt (Q), Zeitlupe X (halbe Zeit).
- **Formationen** (`FORMS`): Abstand, Tempo, Angriff, Schutz, Schilddeckung, Pfeilschaden, Ausweichen, Ansturmwucht,
  Leine (wie weit einer seinen Platz verlässt). Wirksam nur bei Zusammenhalt (mindestens die Hälfte an ihren Plätzen,
  der Getroffene selbst an seinem Platz). Schildwall: Block ×1,8, Ansturm von vorn bricht (Wucht weg, Schaden ×0,6,
  Speerträger stoßen zurück), Pfeile ×0,75, aber Tempo 0,4 und Rücken ×1,25. Keil: Angriff ×1,25, hebt die gegenseitige
  Deckung eines Schildwalls auf, erster Aufprall −14 Moral (Schildwall) oder −9, aber Pfeile ×1,3, Flanke ×1,2. Locker:
  40 % der Pfeile gehen vorbei, Ansturm ×1,4, Schutz ×0,85. Speer und Lanze zu Fuß gegen Reiter ×1,5.
- **Schilde** (`block` in ITEMS): Wahrscheinlichkeit, einen Treffer von vorn abzufangen (von der Seite 45 %, von hinten
  nie): Pfeile bleiben stecken, Hiebe richten nur 30 % an. Gilt überall, nicht nur in der Bannerschlacht.
- **Moral**: Anfang 52 + 3 je Führerstufe + Güte der Leute + 15 mit Geistlichem, Aufgebot −10, Ritter +8. Je Gefallenem
  −48/Anfangsstärke (mit Geistlichem drei Viertel), Rücken −0,3, Flanke −0,08, Ansturm −1,1 (mal Wucht), Führer −20,
  fliehender Nachbar −8 (Feind +5). Erholung +1,2 je halbe Sekunde ohne Treffer, Held in der Nähe und Segen mehr.
  Unter 35 wankt (Schaden ±12 %), unter 18 Flucht; Sammeln, wenn sechs Sekunden kein Feind nah ist und der Führer lebt
  (beim eigenen Banner der Held).
- **Tempo**: Schaden ×0,36 zusätzlich zu COMBAT_PACE, Abklingzeit ×1,25. Ein Banner rückt im Schritt seines langsamsten
  Mannes vor und wartet, wenn die Reihen nicht folgen.
- **Ende**: Hat eine Seite kein Banner mehr im Feld, entscheidet sie sich (Sieg: Lösegeld der Gefangenen, Ruhm, Beute bei
  Verlusten ab 40 %, Überlebende steigen mit 30 % eine Stufe). Fern vom Helden wird ausgewürfelt.
- **Prüfung** (`bannerDuel`, je zwei Läufe, Spielzeit bis zur Entscheidung):
  - 12 Speerknechte halten gegen 6 Ritter im Ansturm: im Schildwall fallen 1 bis 3, die Ritter fliehen nach 37 bis
    51 s; in Linie fallen 5 bis 6 (Sieg nach gut einer Minute); in lockerer Ordnung einmal Flucht, einmal knapper Sieg.
  - 12 Schwertknechte greifen 12 Speerknechte im Schildwall an: im Keil gebrochen nach 34 bis 51 s, in Linie erst nach
    56 bis 67 s.
  - 12 Speerknechte halten unter dem Beschuss von 10 Armbrustern: Keil bricht nach 76 s, lockere Ordnung nach gut
    zwei Minuten, Schildwall erst nach knapp fünf Minuten.

## Erfahrung, Bannerträger, Verstärkung und Verrat (0.8.17)

Ausbau der Bannerschlacht nach dem Gespräch über das 12. Jahrhundert (Lehnsaufgebot, Söldner, Waffenverordnung 1181,
Standartenschlacht 1138, Legnano 1176, Arsuf 1191, Hastings 1066).

- **Heergröße**: bis 10 Banner (`BN_BANNERS`) zu 24 Mann. Führer: Gefährten oder Veteranen als Hauptmann
  (`lead: 'capt'`, `capt`: Kennung). Heerführer stehen leibhaftig mit 70 + eigene Truppen (bis 200) Figuren im Feld
  (`visCap` in heerfuehrer.js), wenn die Bildrate reicht.
- **Ausrüstung**: Truppen bringen ihre eigene mit (`TROOPS[...].eq`). Beförderung (`TROOPS[...].up`, `promoteTroops`):
  Ausrüstung aus der Truhe, sonst halber Händlerpreis; Ritterschlag 600 Gold. Gestellte Stücke (`u.issued`) kommen beim
  Entlassen zurück, nach einem Sieg zur Hälfte von den Gefallenen.
- **Ränge** (`RANKS`): Erfahrung 30, 90, 200; je Rang eine Stufe, Treffer ±4 % je Rang, Mut im Banner. Erfahrung: 12 je
  Schlacht, 12 für den Sieg, 6 für den Bannerträger, 5 je Niedergestreckten (12 bei Rittern), 8 fürs Aufheben, 15 fürs
  Erbeuten eines Banners. Exerzieren auf der Burg: 8 (mal 1 + Unterkunft/2) bis höchstens 50. Veteranen bekommen Namen
  (`NAMES_M` + `VET_EPITHETS`). Verwundet statt tot: 35 %, mit Feldgeistlichem im Banner 45 %, drei bis sechs Tage.
- **Waffenbrüder**: Anteil der Männer mit mindestens einer Schlacht im Banner; senkt den nötigen Zusammenhalt für die
  Formation (`cohNeed` 0,5 bis 0,32) und gibt bis +8 Mut.
- **Banner** (`G.s.banners`: xp, honors, bearer, battles, wins): Ruf (`BANNER_RANKS` 60, 160, 360) +4 Mut je Stufe,
  Ehren +2 je Ehre (höchstens +10). Ehren für Siege ab 12 Feinden oder gegen einen Heerführer, erbeutete Fahnen.
- **Bannerträger**: zweite Reihe Mitte. Fällt er: −15 Moral, Formation wirkungslos, Befehle an dein Banner kommen nicht an;
  nach 3 s hebt es einer der Seinen auf (+6), stehen dort nur Feinde, ist es verloren (−20, Moral höchstens 60, Ruf −25 %).
- **Führer**: Fall −20; ein Heerführer −12 für sein ganzes Heer. Gerücht vom Tod des Helden bei weniger als 35 %
  Lebenskraft (zur Hälfte, höchstens alle 45 s): −10 für deine Banner, keine Erholung, bis du dich zeigst (C: +18) oder
  40 s vergehen. Fällt der Held: −30, sein Banner kämpft als Gefolgsbanner weiter.
- **Charakter wächst**: Sieg +0,05 Kühnheit, Flucht −0,06; eigenmächtig und gesiegt +0,04 Ruhmsucht, eigenmächtig und
  verloren +0,06 Gehorsam; gespeichert mit dem Gefährten (`pers`).
- **Verstärkung** (`bnReinforce`, jede Sekunde): Gruppen bis 110 Felder vom Schlachtfeld entscheiden einmal, ob sie
  kommen (Feinde 70 %, Heerführer 85 %; Freunde 35 % + Ansehen), ziehen mit Wegsuche heran (`bbMarch`) und greifen auf
  32 Felder ein, mit vorrückenden Bannern. Seite: feindlich zu dir, gleiche Partei wie dein Gegner, in Fehde mit ihm,
  verbündet.
- **Seitenwechsel** (`bnTurncoats`, alle 5 s): Treue unter 0,4 (Verbündete nach Ansehen, Feinde nach Gewogenheit ihrer
  Partei; Heerführer 0,9, Banden 1), wenn die eigene Seite unter 70 % der Stärke der anderen liegt: Wahrscheinlichkeit
  0,45 − Treue. Danach Ansehen −15 (Verrat an dir) oder +10 (zu dir übergelaufen).
- **Umstehende**: Gruppen bis 70 Felder vom Schlachtfeld warten ab (keine Wegsuche, keine Fehden), kein neuer Verkehr,
  Dorfbewohner bis 60 Felder verkriechen sich.
- **Leistung**: Raster für die Feindsuche (ab 80 Kämpfenden), neue Gegner nur alle 0,15 bis 0,25 s, Wegsuchen beim
  Verfolgen höchstens 5 je Bild (2500 Schritte) in großen Schlachten, Auseinanderschieben über ein Feldraster, weniger
  Wegsuchen der übrigen Welt. 240 gegen 200 Mann: ein Rechenschritt rund 11 bis 15 ms im Testrechner (ohne Schlacht
  rund 9,5 ms).

## Burgen und lange Belagerungen (0.8.18)

Nach dem Gespräch über Belagerungen im Hochmittelalter: Gestürmt wurde selten, meist wurde ausgehungert oder verhandelt,
und Entsatzheere hatten Zeit zu kommen (Rochester 1215, Château Gaillard 1203/04, Kenilworth 1266).

- **Burg**: Start mit der Holzburg (`startCastleKind`, Ruine als harte Wahl). Ringe (`CASTLE_TYPES` in plots.js): Turm
  R 6, Mauerring 8, Festung 10; äußerer Ring (`BUILDINGS.aussenring`, `G.s.castle.outer` 1 Palisade, 2 Festungsring)
  liegt `RING2` = 7 Felder weiter draußen. Plätze im Band dazwischen sind Vorburg (`vorburg`), geschützt bis der Ring
  fällt. Tore nur, wo die Straße den Ring kreuzt (`ringCrossings` in world.js); daneben wird gemauert.
- **Garnison** (`b.garnison`, `BN_GARRISON` 3): zusätzlich zu den 10 Bannern im Feld; nur auf der Burg zu wechseln; ein
  führender Gefährte bleibt mit (`status 'garnison'`). Im Hof Wache (`gpost`), in der Belagerung Posten (`u.post`).
- **Belagerungsbuch** (`G.s.belag`, belagerung.js, gespeichert): Tag für Tag (`dailySiege` → `ledgerDay`):
  - Vorräte der Verteidiger: deine Burg aus dem Lager (Besatzung + Burgsiedlung essen), sonst 5 bis 26 Tage je Ort und
    Jahreszeit. Wasser: Brunnen (Brunnenschacht im Bergfried, Festung; andere Burgen 70 %, Städte 85 %) oder Zisterne
    7 bis 10 Tage, Regen füllt nach. Kein Zukauf, solange deine Burg eingeschlossen ist.
  - Angreifer: Brot 8 bis 12 Tage, Futtersuche wird mit jedem Tag weniger, im Winter kaum; dein Aufgebot isst (seit 0.8.19)
    je acht Mann eine Ration aus deiner Ladung, was fehlt, verkaufen Marketender für 5 Gold. Ohne Brot −7 Moral und 3 % Fahnenflucht am Tag.
  - Seuche: in der Burg ab Tag 8, mit Hunger und Durst schneller; im Lager ab Tag 5 (Ruhr), im Sommer schneller.
  - Moral beider Seiten; Verteidiger bei 3 → Übergabe gegen freien Abzug; Angreifer bei 8, unter 30 % der Männer oder
    nach 45 Tagen → Abzug.
- **Mauern** je Ring Ausdauer 1; Blide am Tag 0,15 (Holz), 0,08 (Stein), 0,055 (Festung), Ausbessern 0,03 je Nacht (aus
  Stein oder Holz des Lagers). Wer zusieht, sieht die Steine fliegen (`wallWear`), der Tag rechnet den Rest.
- **Werke** (`SIEGE_WORKS`): Blide (40 Holz, 6 Eisen, 2 Tage, bis 3), Belagerungsring (70 Holz, 3 Tage), Graben und Wall
  (25, 2), Sturmleitern (15, 1), Rammbock (35/8, 2), Belagerungsturm (110/12, 5), Stollen (30 Holz, 6 Fleisch als
  Schweinefett, 7 Tage, bringt den Abschnitt zum Einsturz, im Bergfried eine Ecke). Das Heer ohne dich baut nach Plan
  (`aiNextWork`) mit 12 Holz am Tag aus dem Umland; du zahlst aus der Ladung, was fehlt, mit Gold.
- **Gegenwehr**: Steinwurf zerschlägt eine Blide (8 % + 4 % je Wehrstufe am Tag, 6 Steine), Brandpfeile (Teer)
  verbrennen Turm oder Ramme (16 %), Gegenmine verschüttet den Stollen (10 % + 4 % je Wehrstufe), Ausfall bei Nacht
  (Chance aus Kopfzahl und Moral, ein Belagerungsring −35 %).
- **Mauervorteil** `MAUER`: offen 1,25, Palisade 2, Stein 2,5, Festung 3, Bergfried 4 (nach Einsturz 2,8). Durch die
  Bresche bleibt 1 + (F−1)·0,45, über den Turm ·0,55, durchs Tor mit Ramme ·0,6, über Leitern F·0,95; Pech +0,25,
  Steine +0,1. Vor Ort nimmt ein Verteidiger hinter der Mauer Schaden geteilt durch F^1,5 und teilt F^1,5 mal so viel
  aus, Pfeile von draußen halbiert (`G.siegeCover`). Gemessen: 40 gegen 20 Kriegsknechte hinter der Palisade mit
  Leitern: ohne Pech knapp für die Angreifer, mit Steinen und Pech abgeschlagen; durch eine Bresche klar für die
  Angreifer. Der Sturm ist genommen, wenn die Besatzung auf 30 % fällt, abgeschlagen bei 60 % der Angreifer.
- **Sturm-Entscheidung** des Heeres: Verhältnis `stormRatio` ≥ 1,25 (Leitern 1,5), verzweifelt (Hunger, Moral unter 25,
  Entsatz naht) schon ab 0,95. Sonst Herold alle vier Tage (Übergabe-Chance `yieldChance`).
- **Ring um Ring**: Fällt der äußere Ring, weicht die Besatzung hinter den inneren zurück (Vorburg brennt); fällt der
  letzte, rettet sich, wer Platz hat, in den Bergfried (`keepCap` 12/20/30, mit Vorratskeller 16 Tage Essen,
  Brunnenschacht Wasser). Du entkommst durch die Ausfallpforte. Sturm auf den Bergfried wird immer gerechnet.
- **Verhandlung**: Unterhändler (du greifst an, einmal am Tag), Abzug erkaufen (du verteidigst, `bribePrice` 9 Gold je
  Mann nach Moral), Herold an deiner Burg annehmen (weniger Plünderung, keine Brände) oder ablehnen (+4 Moral).
- **Entsatz**: Bote zu Verbündeten (am Belagerungsring 50 % gefasst), Heer kommt in 3 bis 6 Tagen; Orte ohne dich rufen
  ihre Partei (45 %, solange kein Ring steht). Vor Ort kämpft das Entsatzheer echt; fern wird gerechnet (Graben ×1,35).
  Heerführer, die einen Belagerer jagen, entsetzen vor der Burg (`G.cmdReliefNear`). Du selbst kannst das Lager von
  außen mit deinen Bannern angreifen (Bannerschlacht); siegst du, ist die Belagerung aufgehoben.
- **Fern**: Betrifft dich die Belagerung (deine Burg, deine Seite, du führst), läuft sie Tag für Tag weiter, mit Boten
  alle zwei Tage; sonst rechnet der Heerführer sie weiter (`G.cmdSiegeHandback`, 6 bis 12 Tage) oder sie wird gleich
  ausgewürfelt. Spielstand-Version 10.

## Wirtschaft, Messen und Zölle (0.8.19)

Ziel: Waren dort, wo sie im Hochmittelalter herkamen, ein Jahr mit Ernte und Vorsorge, und Preise, die aus Vorräten
entstehen. Einfach gehalten: nichts verdirbt, Handel zwischen Orten läuft ohne sichtbare Karren.

- **Waren** (`GOODS` in data.js, 42 Stück, `cat`: nahrung, rohstoff, ware, luxus): Fernwaren (`fern`) aus dem Norden
  kommen nur über die Nordseefahrt. `FOOD_GOODS` (Brot, Fleisch, Hering, Stockfisch) sättigen; Getreide nicht.
- **Was ein Ort hat** (`siteEco` in wirtschaft.js, im Ort zwischengespeichert): Rohstoffe aus `produces`, aus dem
  Landesteil (`REGION_RAW`, je Ort nach Namen gewürfelt) und aus besonderen Orten (`SPECIAL`: Lüneburger Salz, Xàtiva-
  Papier, Venedigs Glas und Gewürze …); Menge je Ortsart (`RAW_RATE`). Werkstätten (`RECIPES`: Bäcker, Brauer, Gerber,
  Weber, Hammerwerk, Skriptorium …) nach Ortsart, Landesteil oder festen Orten. Verbrauch je Ortsart (`CONSUME`).
- **Jeden Tag** (`dailyWirtschaft`): Rohstoffe × Jahreszeit (`SEASON_F`: Getreide und Wein nur im Herbst, viermal so
  viel; Wolle im Frühjahr und Sommer; Hering im Herbst), dann die Werkstätten (sie lassen 35 % des Rohstoffs übrig und
  hören auf, wenn das Ergebnis doppelt so hoch wie der Sollvorrat ist), dann Verbrauch, Obergrenze 4 × Soll. Danach
  gleicht sich der Vorrat entlang des Handelsnetzes (`tradeNet`: 4 Nachbarn zu Land bis 220 Felder, 3 Häfen bis 700)
  aus: zu Land 12 %, zur See 9 % (im Winter 3 %), höchstens 8 je Ware und Weg. Belagerte, geplünderte und von Seuche
  befallene Orte handeln nicht. Etwa 40 ms je Tag.
- **Preise** (economy.js): Grundpreis × 0,7, wenn die Ware hier entsteht; Knappheit unter dem Soll bis × 2,4, Überfluss
  bis × 0,45. Messen (`FAIRS`): Champagne (Troyes, Provins), Schonische Märkte, St. Giles; eine halbe Jahreszeit lang,
  mehr Ware und bessere Preise (`fairPriceF`, kaufen × 0,85, verkaufen × 1,12).
- **Brot**: Die Burgküche backt am Tag 6 Getreide (+4/8/16 mit dem Ausbau der Felder) zu je 3 Broten
  (`bakeCap`, `BREAD_PER_GRAIN` in castle.js). Eingeschlossen kann man nichts zukaufen.
- **Zölle** (`tollStations`): 48 Tore vor ummauerten Städten, 80 Brückenzölle bei Städten und Märkten; Schlagbaum,
  Hütte, zwei Wachen. 4 % (Tor) oder 5 % (Brücke) vom Grundwert der Ladung, einmal am Tag je Stelle, frei im eigenen
  Land und bei Verbündeten; ohne Gold nehmen die Wachen Ware.
- **Spitzenausrüstung** (`ITEM_NEEDS`): Ritterschwert, Kriegshammer, Eibenbogen, Kettenhemd, Wappenschild brauchen
  Stahl, Leder, Holz, Leinen, Tuch oder Farbstoff am Ort (bei dir: Lager und Ladung); der Kauf verbraucht sie.
- **Handwerker nach Gewerk** (0.8.52, `src/gewerke.js`): 22 Handwerke, streng um 1194 (kein Plattner, „Schreiner“
- **Leute deiner Herrschaften** (0.8.52, `src/stimmung.js`): Herrschaften sind `heim` (Burg und Pächter) und jede eigene Grafschaft (ihre Dörfer, Hallen, Märkte, Städte). Stimmung je Herrschaft (`G.s.leute.o`, Start 60) strebt täglich mit 15 % einem Zielwert zu: 55 + Abgaben (+12/0/−14/−30) + Fron (+6/0/−12) + Hunger (Brot und Korn auf den Märkten unter 50 %/25 % des Bedarfs: −6/−15) + Schutz (Burg +4) + Überfall in 20 Tagen (−10) + Besuch in 10 Tagen (+4, nie seit 60 Tagen −4) + Kastellan nach Wesen + Kapelle (+3) + Groll (`groll`, ×0,93 je Tag). Ereignisse über `G.leuteSchock(ort, n)`: eigene Plünderung −45, erschlagener Bewohner −8, Werbung −1 je 4 Mann, Stiftung +10, Bauauftrag +8, Fest Burg +8/+12, Grafschaften +3/+5; 30 % wirken sofort. Fleiß = 0,7 + 0,5·S/100 (bei 60 genau 1). Gold: `G.leuteAbgabe(k)` in `holdingIncome` und „Pacht der Bauern“; Waren: `G.leuteWaren(k)` in `shireGoods` und der Burgproduktion; Märkte: `G.fleissOrt(s)` in `dailyWirtschaft`. Aufstand nach 3 Tagen unter 20 (35 % je Tag, nicht in der Ruhezeit): keine Abgaben, Gruppe `aufstand` (count 0, wild, feindlich, Kirche −2) mit `aufruehrer*`, Kennung in `auf[k].gid`, nach dem Laden wiedergefunden oder neu gesetzt. Ende: zerschlagen (Haken `onGroupDestroyed`, 40 Tage Ruhe, Groll −10), nachgeben (Lasten mild/gering, Groll +20), beschwichtigen (40 + 15 je Ort Gold, Groll +15), nach 40 Tagen verlaufen; Ruhm −1 je Woche. Gäste im Mehrspieler bekommen keinen Haufen, sondern „Niederschlagen lassen“ ab 6 Mann.
  statt des jüngeren „Tischler“). Ausrüstung: Schwertfeger, Messerschmied, Speer- und Axtschmied, Sarwürker, Helmschmied,
  Schilter, Gambesonnäher (Wappner), Bogner, Pfeilschnitzer, Armbruster. Ware für den Markt (`RECIPES` mit `gewerk`):
  Grob- und Hufschmied (Werkzeug), Nagelschmied, Zimmermann (Bauholz), Schreiner (Truhen), Böttcher, Drechsler, Wagner
  (Räder), Schneider, Schuster, Sattler, Töpfer, Goldschmied; 13 neue Waren in `GOODS`, Verbrauch in `CONSUME`.
  `gewerkeAt(s)` gibt `{ gewerk: Stufe 1–3 }` (Meister allein, mit Gesellen, berühmte Werkstatt): Städte nach `cityR`
  (bis 11, 12–14, ab 15; Goldschmied und Helmschmied eine Stufe darunter, Sarwürker und Armbruster erst ab Mittelstadt),
  Märkte, Burgen, Hallen, Dörfer, Abteien und Waldlager nach `GW_ART`, manche Dorf- und Klosterhandwerker nur an manchen
  Orten (`GW_MANCHMAL`), ein fester Zufall je Ort und Gewerk (FNV aus `id:gewerk`, −1 zu 22 %, +1 zu 12 %, nie unter 1),
  keine Armbruster in Wales, Irland, Schottland, Skandinavien, Preußen, Polen und Ungarn, walisische Bogner mindestens 2
  oder 3, italienische Armbruster +1, berühmte Orte (`GW_BERUEHMT`: Köln Klingen und Goldschmiede, Mailand Brünnen und
  Helme, Genua Armbrüste, Limoges, London, Paris Goldschmiede, Córdoba Leder). Gecacht je Ortsobjekt (WeakMap).
- **Wer was macht** (`ITEM_GEWERK`, `itemMacher` in economy.js): das erste Gewerk ab Stufe max(1, tier); die übrigen
  (Grobschmied für Dolch, Speer, Beil; Zimmermann für Holz- und Rundschild; Schneider oder Hausarbeit für den Gambeson)
  nur bis tier 1. Helfer (`ITEM_HELFER`) ab tier 2 mit Stufe ≥ tier − 1: Helmschmied zur Kettenrüstung, Pfeilschnitzer zu
  Langbogen, Eibenbogen und Armbrust, Sattler zum Reitpferd ab dem Zelter. Wo ein Hammerwerk Stahl macht, arbeiten
  Schwertfeger, Messer- und Waffenschmied eine Stufe besser. Pferde wie bisher nach Ortsart (`PFERDE_ART`, Liste aus
  `SHOPS`). Abteien verkaufen keine Waffen. Bestellzeit aus `GEWERKE[g].tage[tier − 1]` (Sarwürker 2 und 3,5 Tage),
  berühmte Werkstatt und voll ausgebaute eigene Schmiede × 0,75; die Warteschlange je Gewerk und Ort (`order.g`). Die
  eigene Burg rechnet alle Gewerke mit der Schmiedestufe, Pferde und Sattler mit dem Stall. Reiter „Handwerker“ (früher
  „Ausrüster“): Gewerke nach Gruppen mit Sternen, je Stück „beim …“, darunter, was ein besserer Meister oder ein fehlender
  Helfer könnte (`shopBeyond`, `beyondText`). Übersicht des Ortes: Zeile „Handwerker“ (`handwerkerAt`).
- **Werkstätten der Handwerker** laufen nur, wo das Gewerk sitzt; Läufe je Tag × Stufe / 2. Als eigener Betrieb
  (betriebe.js) sind sie wie jede Werkstatt des Ortes wählbar. Alte Spielstände: neue Waren beginnen mit 0 und füllen
  sich über Werkstätten und Handel.

## Bannerzubehör, Reliquien, Aberglaube und Verpflegung (0.8.19)

In reliquien.js. Einfach gehalten: drei Plätze je Banner, ein Kaplan fürs Heer, Rationen statt Speisezettel.

- **Zubehör** (`EXTRAS`, Pool `G.s.extras`, Plätze `b.slots` mit drei uid): Wundarzt (150 Gold, 3 Sold; Stadt, Abtei)
  +20 % Verwundete statt Tote und 2 Tage schneller; Hornbläser (90, 2; Burg, Stadt) halbiert den Mutverlust beim Fall
  des Banners, +3 Mut; Prachtbanner (160 Gold, 1 Seide und 2 Tuch vom Markt der Stadt) +6 Mut, Feinde −2 je Stück
  (höchstens −8, `enemyDread`); Reliquie +7 bis +16 Mut (gefälscht unerkannt +2) und einmal je Schlacht +20 Mut, wenn
  das Banner unter 25 fällt (`canRally`). Feldkaplan (200, 3; Abtei; `G.s.kaplan`) +4 Mut für alle Banner, halbiert böse
  Vorzeichen. Der Sold der Leute zählt zum Truppensold.
- **Reliquien** (`RELICS`): je Abtei und Jahr eine (`relicOffer`), Preis 240 + 45 × Kraft (−20 % ab Kirchenansehen 20),
  geschenkt ab 40. Gefälscht 25 % (10 % ab Ansehen 20); nach jeder Schlacht fliegt eine Fälschung zur Hälfte auf. Nach
  einem Sieg über einen Heerführer liegt zu 25 % ein Schrein im Tross. In der Burgkapelle (`G.s.chapelRelic`):
  Opfergeld Kraft × (1 + Kapellenstufe) / 3 am Tag, alle vier Tage Ruhm +1.
- **Verluste** (`afterBattle` in bnEnd): aufgeriebenes Banner verliert jedes Stück zu 70 %, ein geflohenes bei einer
  Niederlage zu 35 %. Verlorene Reliquie: Kirche −8, Ruhm −5.
- **Aberglaube**: Vorzeichen (`OMENS`, 5 % am Tag: Komet −6, Sonnenfinsternis −8, Blutregen −5, Störche +4, Regenbogen
  +5, 3 bis 5 Tage), Unglückstage 3, 11 und 19 des Jahres (−5). Wochentage ab Tag 1 = Montag; Gottesfriede Donnerstag
  bis Sonntag: Wer eine Partei angreift (`provokeGroup`), verliert einmal am Tag 3 Ansehen bei der Kirche.
- **Verpflegung** (`dailySupply`, nach dem Essen der Burg): Wer in der Garnison oder bis 40 Felder an der Burg steht,
  isst aus dem Burglager (sonst Zukauf zu 3 Gold); im Feld je 8 Mann eine Ration aus der Ladung, sonst Kauf am nächsten
  Markt bis 40 Felder (4 Gold). Fehlt es, `G.s.troopHunger` +1: −6 Mut je Tag (höchstens −15), vom zweiten Tag an läuft
  jeden Tag ein Achtel davon. Der Tross trägt je drei Mann im Feld eine Ladung mehr (`trossCap`). Vor einer eigenen
  Belagerung isst das Aufgebot ebenso, Marketender zu 5 Gold. Spielstand-Version bleibt 10 (neue Felder haben
  Vorgaben); die Garnison eines Banners wird jetzt mitgespeichert.

## Schlacht flüssiger, Leisten, Frontwechsel, Verrat, Ausfall (0.8.20)

Nach dem ersten Spieltest der Schlachten auf einem Laptop.

- **Leistung** (gemessen mit dem Profiler in der Feldschlacht aus dem Testmodus, gut 110 Mann, 1366 × 768): 22 → 30
  Bilder je Sekunde im Testbrowser. Rechenschritt 11 → 9 ms, Anteil der Logik 31 → 16 %.
  - Wegsuche: In einer Bannerschlacht bekommen die übrigen Gruppen der Welt nur jedes dritte Bild eine Wegsuche
    (`G.pathBudget`); vorher 35 A*-Suchen je Sekunde zu je 3 ms von Reisenden in 150 Feldern Umkreis.
  - Wache Figuren (`G.awake`): Wer nah an einem Helden steht, kämpft oder zum Gefolge gehört, wird alle 0,3 s neu
    bestimmt; nur diese gehen Zeitgeber, Mauerprüfung und Gangart jedes Bild durch (über 20 000 Figuren in ganz Europa).
    Ferne Gruppen rücken ihre Aufstellung nur jedes zwölfte Bild nach; Gefallene sucht die ganze Liste alle 0,5 s ab.
  - Baumschatten als vorgezeichnetes Bild (`treeShadow`) statt einer Ellipse je Baum und Bild.
  - Schärfe nach Bildrate (`adaptResolution` in main.js): unter 36 Bildern je Sekunde ein Viertel weniger Pixeldichte
    (bis zur einfachen), über 56 nach 12 s wieder schärfer. Auf hochauflösenden Laptops die größte Hilfe.
- **Leisten**: Meldungen `alle | wichtig | aus` (V, `ritter-meldungen`; „wichtig“ ohne `chatter` aus `bnSay` und ohne
  bloße Hinweise, in der Schlacht höchstens fünf), Schlachtleiste `voll | klein | aus` (Tab, `ritter-schlachtleiste`), Ort `oben | links | rechts | unten | frei`
  (`ritter-schlachtleiste-ort`, freier Platz als Anteil der Fenstergröße in `ritter-schlachtleiste-xy`).
- **Frontwechsel**: `bannerHit` merkt bei Nahkampftreffern Angreifer je Mann (`hitBy`) und je Banner. Wer eben getroffen
  wurde, schlägt zurück, auch außerhalb seiner Leine; ein angegriffenes Banner (nicht Schützen) wechselt das Ziel auf den
  Angreifer und nimmt den Kampf an (`committed`). Vorher marschierte ein Banner, dessen Ziel woanders stand, weiter.
- **Verrat** (`bannerLoyalty`, `bnOwnTraitor`, `bnBetray`): Treue = 0,55 + Zucht · 0,35 − Ruhm · 0,3 (+0,12 Hauptmann,
  ±0,03 je Sieg/Niederlage bis 0,15, −0,12 je Hungertag, −0,1 ohne Gold). Unter 0,45 und bei Kräfteverhältnis unter 0,85
  erst die Warnung, nach 15 s je Prüfung (alle 5 s) mit (0,45 − Treue) · 1,2 der Übertritt; nicht, wenn du näher als 10
  Felder stehst; höchstens einer je Schlacht. Die Leute bekommen die Farben des Feindes (`traitor`; `isEnemy`: Verräter
  gegen dich, Gefolge und Seite 0). Nach der Schlacht sind Truppen, Gefährte, Banner und Zubehör fort.
- **Ausfall** (`sallyOut` in siege.js): Wer deine Burg belagert, ist angreifbar (`G.siegeVsMe`). Der Ausfall setzt dich,
  dein Gefolge und alle Truppen der Burg (auch die Garnison, `startBannerBattle({ sally })`) vor die Mauer zum Lager hin
  und beginnt die Bannerschlacht. Sieg: Belagerung aufgehoben; Niederlage: Moral der Burg −12; danach kehrt die
  Garnison auf ihre Posten zurück.
- **Sturm-KI** (nach dem Spieltest „Belagerung ausgesessen“): Vorher stürmte das Heer nach dem Fall der Vorburg jeden Tag
  mit dem Rammbock aufs Tor der Kernburg, wurde abgeschlagen (−15 Moral je Sturm) und zog nach vier Tagen ab; im Sturm
  liefen die Angreifer vor der Mauer hin und her, weil sie den Schützen auf der Mauer nachjagten, die sie nicht erreichen
  konnten, und das Sturmziel vor dem Tor blieb. Jetzt: `L.repelled` merkt Weg, Tag und Kräfteverhältnis; derselbe Weg erst
  nach 4 Tagen oder bei 25 % mehr Übergewicht, „verzweifelt“ nur noch bei Hunger im Lager oder nahendem Entsatz (nicht
  mehr bei schlechter Moral). Abgeschlagener Rammbock brennt zu 45 %. Ist der Einstieg offen, wird das Sturmziel der
  Punkt hinter Tor oder Bresche (`pushIn`); Nahkämpfer draußen greifen nur an, wer ihnen ganz nah ist, sonst drängen sie
  zum Einstieg (`G.siegeSkip`), Schützen schießen auf die Mauer. Nachgestellt (Holzburg mit Vorburg, nur Grundwache,
  du drinnen): Vorburg an Tag 6, Kernburg an Tag 11, Bergfried an Tag 16. Die Messreihe zum Mauervorteil (40 gegen 20
  mit Leitern knapp genommen, 30 gegen 20 abgeschlagen, Bresche klar) ist unverändert.
- **Dauer der Schlacht** (nach dem Spieltest „bricht nach 30 Sekunden“): Messung `dauer.cjs` (Heer aus dem Testmodus,
  52 Mann in drei Bannern, gegen Prinz Johns Heer ×1,2, 59 Mann). Vorher: erste Flucht 12–20 s nach Berührung, oft
  Ende nach 1–2 Minuten, weil der Held fiel und heimgetragen wurde (dann rechnet `bnAutoResolve` die ferne Schlacht ab)
  oder gefangen wurde. Jetzt 280–350 s, je Schlacht 9–19 Fluchten und 8–18 Sammlungen.
  - Ermüdung `b.fat` (0–100) steigt nur, solange das Banner in den letzten 3 s getroffen hat oder wurde (+1,1 je 0,5 s),
    sonst −1 bzw. −2,5 in Ruhe; Wucht des Erschöpften ×(1 − fat/320), Erschöpfte nehmen ×(1 + fat/500).
  - Atem holen (`bnThink`): Banner unter Moral 32 (Wahrscheinlichkeit 0,35 + Zucht · 0,3) oder über Ermüdung 90 weichen
    zurück (`b.resting`, „sammelt sich“), bis Moral ≥ min(55, Startmoral − 5) und Ermüdung < 35 oder sie in der Flanke
    gefasst werden; ist der Gegner ebenso erschöpft (über 55), holen beide Luft.
  - Schreck verteilt (`bnShock` → `b.mDebt`, höchstens 2,5 Moral je 0,5 s): Führer fällt 14, Fahne fällt 11 · Reliquie,
    Fahne verloren 16, Heerführer fällt 10 für die anderen, Keil trifft 8 (Schildwall 12), Nachbar flieht 6, Gerücht vom
    gefallenen Herrn 22. Moral je Gefallenem 34 / max(6, Start). Flucht ab Moral 14 (vorher 20). Geflohene ohne Führer
    sammeln sich mit 4 und mehr Mann nach 12 s mit 12 % je Prüfung. Ende erst, wenn eine Seite 22 s (eigene 18 s) lang
    kein sammelbares Banner mehr hat.
  - Held fällt in der Bannerschlacht: keine Gefangennahme (`G.onHeroDown` nicht bei `G.bb`), kein Heimweg;
    `bannerRearSpot` (Mitte der eigenen Banner, 16 Felder gegen ihre Blickrichtung), 30 % Leben, 8 s Schonung.
- **Testfeld** (Startmenü, `startTestfeld` in main.js): eigene Karte `testWorldSteps` in world.js (288 × 288 Felder,
  Seed 4711): Gras mit Waldsaum und Gehölzen im Norden, Ashcombe bei (0,24 N; 0,56 N), Nottingham bei (0,8 N; 0,44 N),
  danach dieselben Schritte wie die große Welt (Felder, Gebäude, Friedhöfe, Höhen, Bäume, Mauern). Gemessen bis zur
  Probe 2,3 bis 3 s statt 25 s über „Aufbrechen“. `G.s.testfeld` = Probe; ohne Barone, Krieg, Heerführer, Zollstellen,
  Aufträge, Weltgruppen und Verkehr; der Tageswechsel rechnet nur Burg, Belagerung, Reparaturen, Begräbnisse und Tiere
  (`testDay` in sim.js); `G.saveGame` speichert nicht, die große Karte (M) bleibt zu. Die Probe stellt der Testmodus auf
  (`cheatDo`: Heer, Feldschlacht, Belagerungen; `probeBattle('entsatz')`), bei „Deine Burg wird belagert“ geht das
  zweite Banner in die Garnison. „Entsatz und Verrat“ ohne das Testheer (sonst 90 gegen 35 und schon entschieden):
  46 gegen 35, nach etwa 20 s 46 gegen 47, Verrat 38 gegen 51, Entsatz 66 gegen 53. Wulfric zögert in der Probe
  jetzt auch erst (ab 25 s, sobald das zweite Heer da ist, spätestens ab 75 s) und läuft 12 s später über; stehst du
  näher als 10 Felder bei ihm, bleibt er. Große Rufe (`fx.big`) über dem Banner: „zögert …“, „Verrat!“, „Entsatz!“,
  „Neue Feinde!“.
- **Gedränge** (units.js `separate`, `massOf`, `braceOf`, `chargeImpact`; data.js `ITEMS.kg`): Masse 70 kg (Kinder
  40) + Waffe, Rüstung, Schild, zu Pferd das Pferd. Freunde weichen einander wie bisher je halb aus. Feinde (einer im
  Kampf): Wer in diesem Bild auf den anderen zugegangen ist (Lage gegen `_sx/_sy` vom letzten Bild), wird um sein
  Hineinlaufen zurückgesetzt; Restüberlappung nach Masse geteilt. Nahkämpfer näher als 1,3 Felder drücken mit
  (Masse + Kameraden dahinter) × Haltung; Kameraden: bis drei Freunde 0,75 Felder hinter einem, je ein Drittel ihrer
  Masse × Haltung. Haltung: Schildwall 1,4, Keil 1,15, locker 0,75, außer Ordnung ×0,85, Moral 0,8 … 1,0, Schild
  ×1,1, seitlich ×0,7, von hinten ×0,4, Flucht 0,25, am Boden 0,15. Patt bei |Fa − Fb| / (Fa + Fb) ≤ 0,08, sonst
  weicht der Schwächere mit bis zu 0,45 Feldern je Sekunde. Ansturm (`attack` mit `charge`, oder Zusammenprall im
  Galopp über 2,2 Felder/s): Wucht = Masse × Tempo gegen Masse × 1,6 × Haltung × 6 (Schildwall mit Speer oder Lanze
  nach vorn ×5). Abgefangen: Der Reiter verliert seinen Schwung und prallt zurück. Durchgebrochen: Der Fußkämpfer fliegt
  0,35 … 1,1 Felder zurück und liegt 1,3 s (`downBy`, `downT`, kann nicht schlagen), sein Banner −1 Moral; drei
  Umgerittene binnen 4 s: „Durchbruch!“, −(5 + Zahl) Moral (höchstens alle 10 s). Messung (Feldschlacht 52 gegen
  59, vier Läufe): 347 bis 600 s, erste Flucht nach 39 bis 44 s, 10 bis 17 Fluchten und fast ebenso viele Sammlungen.
  Probe gegen Ritter: in Linie 18 eigene umgeritten, im Schildwall 4.
- **Verräterfahne** (banner.js `bannerFlags`, render.js `drawBannerFlags`): `traitor` → Feld in der Feindfarbe,
  Wappenbild gestürzt, schwarzer Schrägbalken, Name rot.
- **Befehle an alle Banner** (banner.js `bannerSelected`, `bannerSelect`, `bannerSelectAll`, `bannerOrder`,
  `bannerForm`, `bnObeyChance`, `bnGiveOrder`, `bnRetryOrder`, `bnFollowOrder`; ui.js `renderBattleBar`; render.js
  `bannerFlagAtScreen`; main.js Tasten 0 und 8, Klick auf Fahnen): Befehlbar sind Banner der Seite 0 mit `key`
  'eigen' oder 'gefolge', nicht Verräter. `bb.sel` (Menge von Banner-Ids); leer → dein Banner, ohne eigenes alle.
  Gefolgsbanner bekommen `ord` (folgen, halten, angriff, verfolgen), der den Plan überstimmt, bis ein neuer Plan
  gewählt wird: halten → `mode` 'halten' an der Stelle des Befehls, nie `committed`; folgen → Planplatz „Mitte“, in den
  Kampf nur, wenn dein Banner kämpft oder es selbst angegriffen wird; angriff/verfolgen → Plan „Sturm“. Verfolgen
  (`pursue`): fliehende Banner zählen als Ziele (`bnTgtOk`, `bnPickTarget` −10), Fußvolk läuft (`sturm`), Reiter
  ohne Umweg; über 48 Felder vom Helden kehren sie um (Befehl wird „folgen“). Gehorsam (Wahrscheinlichkeit, mal 0,8
  ohne Führer): Angriff 0,5 + 0,3·Zucht + 0,25·Mut + 0,15·Ruhm + (Moral − 50)/120 − 0,8·Furcht (Verfolgen +0,15; wer
  schon kämpft oder eigenmächtig ist: 1). Halten/Folgen 0,88 + 0,15·Zucht − 1,3·Gier + 0,25·Furcht, Gier =
  (Ruhm, Ritter +0,12)·(1 − Zucht), nur wenn das Banner kämpft und überlegen ist. Formation 0,82 + 0,2·Zucht
  (Keil − 0,35·Furcht). Furcht (`bnFear`) = ((Güte Gegner − Güte eigen)·0,95 + (Stärke Gegner/eigen − 1)·0,3 +
  (50 − Moral)/90)·(1,25 − 0,6·Mut), Güte nach Klasse (Bauer 0,1 … Ritter 1, zu Pferd +0,25), Stärke `bnPow` =
  Leute·(0,5 + Moral/100)·(1,15 − Müdigkeit/300). Verweigert: Angriff → zögert (`pend`; alle 4 s neuer Versuch mit
  0,6·p + 0,06·n, höchstens viermal), bei Furcht > 0,45 und Moral < 40 Rückzug, bei Furcht > 0,6 und Moral < 24 in
  40 % Flucht; Halten/Folgen → mit Gier eigenmächtig weiter (`selfWill`), sonst zögert. Ein Banner mit Befehl
  „halten“/„folgen“ stürmt eigenmächtig mit halber Wahrscheinlichkeit des Planfalls los (Ritterbanner +0,12 Ruhm).
  Befohlene Formation `ordForm` gilt auch für Schützen und Reiter (kein Schildwall); Fußvolk mit Zucht < 0,45 bildet
  vor einem Reiteransturm trotzdem den Schildwall. Kurzwort über dem Banner (`bnTag`, höchstens alle 3 s,
  Befehle immer).
- **Schlachten mit 1000 Mann** (render.js `modelCell`, `horseCell`, `pxCache`, `cellLevel`, `getChunkLod`, `ringSprite`,
  `drawTreeObj`; units.js `buildCombatGrid`, `nearestEnemy`; main.js `perfTick`; optionen.js `battleScale`): Ursache des
  Einbruchs beim Herauszoomen war Speichermangel: Figurenbilder (224 × 224) lagen in einem Speicher für 1400 Bilder, den
  jedes neue Pferdebild auf 600 kürzte; beim Herauszoomen kamen verkleinerte Fassungen dazu (`lodOf`), die mit ihrem Bild
  verschwanden. Gemessen bei 470 sichtbaren Figuren: 400 bis 800 neue Figurenbilder und bis 1600 neue Verkleinerungen je
  Sekunde. Jetzt: Stufe nach Bildschirmmaßstab (≥ 0,62 voll, ≥ 0,31 halb, ≥ 0,16 Viertel, sonst Achtel), das Bild wird
  in dieser Größe gemalt; Speicher nach Bildpunkten (Figuren 40 Mio., Pferde 24 Mio., LRU); kleine Stufen der Pferde aus
  dem vollen Pferdebild (die Schabracke braucht `getImageData`); ab Stufe 1 ein Wundmuster, ab Stufe 3 nur eine
  Wundstufe. Bodenkacheln ab Maßstab < 0,62 halb, < 0,31 ein Viertel (aus der vollen Kachel verkleinert), Bäume über
  `lodAt`. Figur: Lage merken und zurücksetzen statt `save`/`restore`, Waffe und Schild durch Hin- und Rückdrehen,
  Schatten und Ring als Bildchen je Art und Farbe; ab Stufe 3 ohne Waffe und Schild (außer Lanzen). Raster der Kämpfenden
  in der Bannerschlacht je Seite (`side[0]`, `side[1]`, `rest` für Held und Verräter); wer im Banner steht, prüft die
  Gegenseite ohne `isEnemy`. Messung (Testbrowser ohne Grafikkarte, 1600 × 900): 1000 Mann 0,7 bis 2,3 → 12 bis 16 FPS,
  Rechnen 4,3 ms (760 Mann) → 3,0 ms (878 Mann). Schlachtgröße: `visCap` 100 × Faktor (2,5 groß, 5 riesig), `battleCap`
  200 × Faktor, beide kleiner bei FPS unter 30 bzw. 20. Bildrate (F3): je halbe Sekunde FPS, langsamstes Bild, Rechen- und
  Zeichenzeit je Bild, gezeigte Figuren, Dinge, neue Figuren-, Pferde- und Verkleinerungsbilder je Sekunde.
- **Zwölf Banner, Schlachtleiste** (banner.js `BN_BANNERS` 12; cheats.js `testArmy`, `testFieldBattle`; ui.js
  `renderBattleBar`; main.js Tab): Testheer mit zwölf Bannern (rund 190 Mann), Testschlacht mit einem Haufen Prinz Johns
  je 60 eigene Mann (höchstens sechs), Große Feldschlacht mit je fünf weiteren Heeren auf beiden Seiten. Leiste: Zeile
  Zeit (Weiter/Pause als `button.go`, bei Pause hervorgehoben), Zeile Befehle, Raster deiner Banner (`.brow.mine`,
  Spalten ab 196 px, Nummer, Name, Männer · Formation · Lage · Befehl, Planknopf mit Kurzname), Heere, Anmarsch. Klein:
  eine Zeile, Weiter ausgeschrieben. Aus: bei Pause Weiter-Knopf und der Knopf zum Zurückholen. Tab mit Alt, Strg oder
  Meta wird nicht ausgewertet.
- **Häuser nach Gegend** (tools/haus_baukasten.py, tools/haus_packen.py, assets/baukasten/; render.js `kitHouse`,
  `kitRegion`, `KIT`, `KIT_RAUCH`, `drawHouseGround`; optionen.js `houseStyle`): Häuser in Spielgröße (L × D 3 bis 5,6 m,
  Traufe ≥ 2,3 m, Türen 1,8 m), Kamera und Sonne wie die Figuren, Schattenfänger; je Haus ein Bild (Länge längs x des
  Spiels, Tür vorn links) und ein Winterbild (Dach aus Schnee). Gepackt: zugeschnitten, WebP, Maßstab 13,713 / 41
  Weltpixel je Bildpunkt, Fußpunkt und Rauchpunkt in Weltpixeln. Gegend nach dem Ort des Hauses: en, wa → England; dk,
  nl und de ab 51,3° Breite → Norddeutschland; it → Oberitalien. Wahl wie Flandern: Liste nach Stadt oder Land
  (Scheunen als Speicher), passender Grundriss (Seitenverhältnis), fester Zufall nach Ort; Türme nur in italienischen
  Städten (7 %, fast quadratisch). Bodenanschluss: vor allen Dingen ein weicher Erdfleck (Radialverlauf, in der
  Bodenebene verzerrt) um jedes Haus mit Bild und einer vor der Tür. Testfeld „Bauweisen“ (main.js `testHouseShow`).
- **Häuser aller Gegenden** (tools/haus_baukasten.py `GEGENDEN`, render.js `KIT_LISTEN`, `KIT_REICH`): 20 Gegenden, je
  zwei bis vier Häuser; neue Formen `rund` (Rundhaus mit Kegeldach), `stelzen` (Speicher auf Pfosten), `flach` mit
  `bruestung`, Grubenhaus (Traufe 0,6 m, Tür im Giebel), `steine` auf Sattel- und Walmdächern (nur über den Langseiten,
  feste Pseudozufallsgröße). Tür vor dem Sockel (9 cm statt 6 cm vor der Wand), sonst Z-Kampf mit der Sockelfläche.
  Reich → Gegend über `KIT_REICH`; de nach Breite (≥ 51,3 Nord, < 49 Alpen, sonst Rheinland); Flandern (`flemish`)
  ausgenommen. Seltene Häuser je Gegend (`selten`, `p`, `nurStadt`): Geschlechterturm in Oberitalien (nur Städte),
  Oratorium in Irland. tools/haus_packen.py `--render src/render.js` trägt die Tabellen zwischen `KIT-ANFANG`/`KIT-ENDE`
  ein und führt sie mit vorhandenen zusammen. Testfeld „Bauweisen“: `SCHAU_GEGENDEN`, vier Spalten zu fünf Reihen,
  `kitHousesOf`.
- **Kriegslanze und Wimpel** (tools/meshy_lanze.py, tools/gegenstaende_render.py mit Feld `achse`, tools/wimpel.py,
  tools/wimpel_nach.py; render.js `drawLance3d`, `WIMPEL`): Meshy legte die Lanze schräg hin, `achse` richtet das Modell
  an der Hauptachse der Punkte auf (breiteres Ende nach oben). Blicke 0/45/80 wie die übrigen langen Dinge, Griff bei
  11 % (Lederwicklung). Aufrecht: Winkel −90° + 0,1 rad, im Gehen und Laufen leichtes Pendeln. Eingelegt: Richtung der
  Reitrichtung im Bild (x = |dx − dy|, y = (dx + dy)/2), Länge × |Bildvektor|/√2 (0,5 … 1). Wimpel 0,9 m, Schwalbenschwanz,
  gewellte Fläche in sechs Phasen, Magenta → `lookObj.tunic`; aufrecht nach hinten (−x, im Stehen hängend), eingelegt
  längs des Schafts auf halbe Höhe gestaucht; ab Bildschirmmaßstab 0,3. Tjost (`u.lance`): Turnierlanze ohne Wimpel.
  Ohne Bild bleibt die gezeichnete Lanze; die gebrochene bleibt gezeichnet.
- **Ritter als eigenes Modell** (tools/meshy_ruestung.py, tools/sprites.py `--koerper`, tools/ritter_rendern.py,
  tools/ritter_packen.py): Text-zu-3D in A-Haltung, Bemalung, Skelett (≈ 35 Credits je Modell); der erste Versuch kam
  mit Plattenteilen, deshalb `ritter2` mit „nur Kette, keine Platten“. Bewegungen ohne Meshy-Kosten übertragen: gleiche
  24 Knochen, aber Ruhehaltungen bis 24° verschieden; je Bild und Knochen Ziel-Drehung
  `R_A,pose · R_A,ruhe⁻¹ · S · R_B,ruhe` mit S = kürzeste Drehung der Knochenrichtung von B in die von A, Hüfthöhe nach
  dem Verhältnis der Hüfthöhen, Grundlage (`basis`) aus der Elternlage gerechnet, ohne Neuberechnung der Szene je
  Knochen. Gleiche Bildzahlen und Schnittbereiche wie bisher (Block1 0,05–0,5, Sword_Parry 0,1–0,8, Shield_Push_Left
  und Charged_Slash 0,2–0,8, Shot_and_Fall_Forward 0,4–0,95, dying_backwards 0,15–0,75, Thrust_Slash 0,58–0,86,
  Charged_Axe_Chop 0,44–0,8). Gepackt als Heldenstufe `ritter` (Maske Farbton 176 ± 16 für den türkisen Waffenrock des neuen Modells, der alte lag bei 190).
- **Schneller Weg für kleine Figuren** (render.js `drawFigureSmall`, `drawSmallGear`, `pcTick`): Für Figuren zu Fuß ohne
  Umhang auf Stufe 2 und 3 (im Feld, `fast` aus der Figurenliste): Ring und Körper in Weltkoordinaten (`worldSS`,
  `worldE`, `worldF` = Kamera), Waffe und Schild je ein `setTransform` (Kamera · Hand · Spiegelung · Drehung), danach einmal
  zurück. Ausgenommen: Reiter, Lanzen, Bauern mit Werkzeug, Bogen am Rücken, Getragenes, Blitz, Fallende; fehlt ein
  Waffen- oder Schildbild, nimmt die Figur den vollen Weg. `u._mc` merkt sich das letzte Zellenbild (Modell, Bewegung,
  Bild, Richtung, Farbe, Wunden, Stufe). Bildspeicher: Zugriff setzt nur `_t = pcTick` (Bildnummer); erst über dem Budget
  werden die ältesten bis auf 85 % entfernt (`_gone` markiert sie für die Merker). Ein Versuch, kleine Figuren samt
  Waffe und Schild als fertige Bilder zu speichern, lief bei 1000 Mann über (über 1500 neue Bilder je Sekunde) und ist
  verworfen. Messung (gleiche angehaltene Szene, 1312 Figuren, abwechselnd `G.noFastFig`): Zeichnen bei Zoom 1,2 58 → 54
  ms, 0,9 56,9 → 49,9 ms, 0,55 43 → 40 ms; Bildabweichung 0,01 % der Bildpunkte.
- **Detailreichere Baukasten-Häuser** (tools/haus_baukasten.py): `house()` setzt Tür und Fenster mit Rahmen über `wq`/`wb`
  (Fläche bzw. Kasten vor der Wand, Seite `v` = vorn/y0, `r` = rechts/x1). Rahmen aus `quader` an Steinwänden (`kalkstein`
  bei Quaderwänden), sonst `balken`. Fenster 0,6 × 0,5 m mit Rahmen, Sturz, Sims und zwei offenen Läden; ohne Angabe ein
  Fenster in der Mitte der rechten Giebelwand (D ≥ 2,8 m, nicht bei Tor im Giebel), ab H ≥ 3,6 m eines im Giebel.
  Eckquader (`ECKWAND`, ohne Fachwerk) an den drei sichtbaren Ecken, je Lage lang/kurz wechselnd. Fachwerkstreben
  (`strebe`) im ersten und letzten Feld vorn und rechts. `dachdetails`: Strohfirst als Wulst (`STROHDACH`), Firststeine,
  Sparrenköpfe vorn und Windbretter am rechten Giebel nur bei dünnen Dächern (`DUNNDACH`). Rauch: gemauerter Schornstein
  (1,15 m, Abdeckplatte) nur an Steinwänden (`STEINWAND`) ab H ≥ 3,8 m (zweigeschossig wie das Jew's House in Lincoln, um
  1170), sonst Rauchloch im First (dunkle Öffnung) unter einem kleinen Satteldach aus Brettern auf zwei Stützen.
  `kram` (nicht bei Stelzen, `kram: False` schaltet ab): Holzstapel bzw. Torfstapel (`TORF`) an der rechten Wand, Fass neben
  der Tür, Bank unter einem Fenster mit Holzschale, Tonkrug und Becher, Bienenkörbe aus Stroh, Hackklotz mit Beil und Eimer,
  Weidenkorb neben der Tür, Rechen an der Wand, Kräuter-/Zwiebelbündel unter der Traufe, Wäscheleine rechts (nicht im
  Winter, nicht neben dem Garten), Blumen an der Wand (Stockrosen hoch, sonst Büsche mit Blüten; nicht im Winter);
  nach Gegend Tonkrüge (`SUED`), Weinlaube über der Tür (`WEIN`, im Winter ohne Laub), Stockfischgestell (Skandinavien),
  Heuschober (Osten, Ungarn). `garten`: Beet rechts neben dem Haus (wenn kein Holzstapel dort steht), Flechtzaun auf drei
  Seiten, Reihen Kohl/Lauch/Kräuter, im Winter nur Schnee. Alles nach einer festen Zufallszahl aus L, D, H (`zuf`), die
  Gegend kommt als `spec['gegend']`, der Winter als `spec['winter']`. `TINT` tönt je Haus Helligkeit ±5 % und Wärme
  ±2,5 % (in `L()`, also für alle Farben). Rundhaus mit Türrahmen und Trittstein.
- **Rüstungen als Überzug** (tools/ruestung_teile.py, tools/helme.py; tools/sprites.py `--ruestung`, `--helm`;
  tools/ruestung_rendern.py mit `-` statt Modell; tools/ruestung_packen.py; render.js `SOLD_REGION`, `soldRegion`):
  Die Meshy-Rüstungen (tools/meshy_ruestung.py) sahen zu sehr nach Fantasy aus und sind verworfen. Stattdessen kopiert
  `ruestung_teile.anlegen(körper, art)` die Flächen des Körpers, deren Gewichte zu bestimmten Knochen gehören (`RUMPF`,
  `OBERARM`, … ab einer Schwelle, um zwei Kantenringe erweitert), schiebt sie entlang der Normalen nach außen und gibt
  ihnen ein erzeugtes Material: `kette` (feine Wellenbänder und Rauschen, Metall 0,85), `schuppe` (Ziegelmuster
  0,034 × 0,032 aus Eisen), `gambeson` (cyan mit Steppgitter), `waffenrock` (cyan), `leder`. Arten: `kette` = Halsberge
  bis zum Knie mit Kettenhaube (Gesicht frei) und Gürtel, `gambeson`, `leder`, `schuppe` = Kette mit Schuppen darüber,
  `ritter` = Kette auch an Händen und Beinen, Kettenhaube, Waffenrock und Gürtel. Die Überzüge hängen am selben Skelett
  und bewegen sich in allen Bewegungen mit. Helme (`helme.py`, Maß des Kopfes 0,25 × 0,32, Stirn bei z ≈ 0,19): `nasal`
  (Kegelhelm, Stirnreif mit Nieten, Nasal), `spangen` (Glocke, vier Messingspangen, Reif, Nasal), `topf` (früher
  Topfhelm, dunkel und matt, gewölbter Deckel, Sehschlitze, Kreuzband, Luftlöcher), `spitz` (hoher Spitzhelm mit Knauf),
  `turban` (runder Helm mit Leinenwicklung). Held, Ritterin: kette/schuppe mit `nasal`, ritter mit `topf`; Soldaten:
  kette/leder `nasal`, schuppe `spitz`, dazu `soldat_nord`/`soldat_kette_nord` (`spangen`), `_ungarn` (`spitz`),
  `_sarazen` (`turban`). `modelFor` nimmt für `soldat`/`soldat_kette` die Fassung der Gegend, wenn `u.npcType` zu
  `SOLD_REGION` passt und die Bögen geladen sind. `ruestung_packen.py` misst den Farbton der Wappenfläche nach der
  Farbanpassung (Median − 2, Breite 14) und senkt die Sättigungsschwelle der Maske auf 0,1 (voll ab 0,22).
- **Burg-Baukasten in Blender** (tools/burg_baukasten.py, lädt tools/haus_baukasten.py für Materialien, `Mesh`, `box`;
  Packer tools/holzburg.py, tools/steinburg.py, tools/stadtmauer.py): `-- <ordner> holz|stein|stadt [--nur …]
  [--varianten heil,winter,schaden_1,schaden_2,schaden_1_winter,schaden_2_winter]`. Ausgabe wie ein geliefertes Paket
  (vierfache Größe, ein Feld 256 × 128 px, `holzburg.json`/`steinburg.json`/`stadtmauer.json` mit dem Fußpunkt je
  Fassung = untere Ecke des Feldes). Spiel (gx, gy) liegt in Blender bei (gx · 3,3; −gy · 3,3). Mauern laufen durch die
  Feldmitte (`palisade`, `mauer_stein`: Arme vom Mittelpunkt, Hof-Richtung bestimmt Wehrgang bzw. Zinnenseite), Türme
  und Tore füllen das ganze Feld (`turm_holz` a = 1,5 m, `turm_stein` a = 1,6 m, rund 1,55 m), Motte über 4 × 4 Felder
  (Mitte bei −1,5/−1,5), Donjon über 3 × 3 (Mitte −1/−1). Geschlossene Tore als eigene Teile `…_zu` (render.js nimmt sie
  statt der gezeichneten Flügel: `hbDraw(…_zu)`, `sbPick`, `smPick`). `HB_TURM = HB_TOR = 1` (kein Palisadenstück mehr
  unter Türmen). Wimpel aus reinem Magenta (`fahne`) für `tintMagenta`. Schnee wie bei `bau_rendern.py` über die
  Flächennormale. Wichtig in Cycles: keine flächengleich überlappenden Blöcke (gibt schwarze Flecken), daher Platten
  schmaler als die Mauer, Brüstung unter den Zinnen statt hindurch, Sockel 2 cm vor der Feldkante. Die Packer schneiden
  auf den Inhalt zu und lassen Schatten jenseits des Bauwerks auslaufen (`schatten_kuerzen`: halbdurchsichtige Punkte
  ab 40 px außerhalb des Bauwerks über 90 px auf null), sonst reichten die Turmschatten bis an den Bildrand. Holzburg
  106 Bilder (2,5 MB), Steinburg 52 (2,1 MB), Stadtmauer 64 (1,8 MB).
  Festung (Burgstufe 3): `festungsturm` (rund, a = 1,95 m, über die Feldkante hinaus, damit die Mauer der Nachbarfelder
  in den Turm läuft) an den Ecken; render.js `FESTUNG_KIT` setzt in `holzRing` dazu Flankentürme (`burgturm`) auf jeder
  Seite bei |k| durch 3 teilbar, nicht neben der Ecke und nicht neben einem Tor.
- **Burggebäude aus Blender** (tools/eigen_baukasten.py, lädt burg_baukasten.py und damit haus_baukasten.py; Packer
  tools/eigen_packen.py): `-- <ordner> alle|<platz,…> [--varianten …] [--samples 24]`. Je Platz eine Szene (`SZENEN`:
  `<name>[_hof]_<stufe>`, Hafen `hafen_<stufe>_<xp|xm|yp|ym>`) aus Häusern (`Platz.haus`, Haus-Baukasten), Bauwerken
  (`Platz.bau`: Schuppen, Zelte, Türme, Stände) und Kleinzeug (`Platz.ding`); alles am Ursprung gebaut und mit `setze`
  versetzt (vorher `view_layer.update()`, sonst gehen Maßstab und Drehung neuer Kuppeln verloren). Drei Bildpunkte je
  Weltpixel, Kamera wie Häuser. Schäden generisch: `schaden_1` Brandloch im Dach (schwarze Fläche, verkohlte Sparren,
  Rußring mit weichem Rand), Ruß an der Wand, Leiter, frische Bretter; `schaden_2` Dächer weg, Holz gezackt
  abgeschnitten (`bmesh.ops.bisect_plane`), Stein bleibt stehen, alles verrußt (`verkohlen`), Asche, Balken, Schutt,
  Fahnen verbrannt. Getreide aus einzelnen Halmen mit Ähren (Geometrie, nicht Karten: Karten sahen aus wie Bretterzäune).
  Der Wachturm hat ein Vordergrundbild `…_vorn` (Brüstung vorn und rechts, gerendert mit den übrigen Teilen als Holdout),
  das render.js nach dem Schützen malt. Aus der Szene kommen auch die Daten fürs Spiel (eigen_neu.json → `EIGEN_PLATZ`
  in castle.js): feste Grundflächen, Koppeln und Pferche (pen: Tiere dürfen hinein) und Stellen für die Leute (Amboss,
  Pfahl, Tür, Mönch, Händler, Hackklotz, Säge, Grube, Wand, Bank, Bauer, Hirte, oben mit Höhe, Feuer, Boot, Kogge).
  render.js `addCastleActors` stellt die Werkleute seitlich ans Werkstück und dreht sie dorthin (`dir`), malt sie mit
  einer Tiefe knapp hinter der Platzmitte (`at`), damit das Platzbild sie nicht verdeckt. `EIGEN_P5` (Fußpunkte),
  `EIGEN_FEUER` (Rauch über Abgebranntem) schreibt der Packer. Mehrere Render-Ordner lassen sich zusammen packen.
- **Hafen** (plots.js `harborPlot`, castle.js `dailyHarbor`, render.js `drawFishingBoat`): Liegt im Umkreis der
  äußeren Plätze (plus 4) ein freier Platz 3 × 3 an Land mit drei mal drei Feldern Wasser direkt vor einer Seite, hängt
  er als Hafenplatz (`harbor`, `water`: Richtung) hinten an der Platzliste (alte Spielstände bleiben gültig); nur der
  Hafen darf dorthin, der Hafen nur dorthin, Barone lassen ihn aus. Ertrag Hering 4/8/12 am Tag; ab Stufe 2 kommt mit
  16 % (Stufe 3: 30 %) am Tag eine Handelskogge für einen Tag (`G.s.castle.cogVisit`, Hafengeld 40/70), gemalt mit
  `drawShip` an der Stelle `kogge`.
- **Sondergebäude aus Meshy** (tools/meshy_bauten.py, tools/bau_rendern.py, tools/haus_packen.py; render.js `meshyBau`,
  `MESHY_KIRCHE`): Text zu 3D (meshy-6, 40 000 Dreiecke, Vorschau, dann Bemalung ohne PBR, je etwa 30 Credits). Gemeinsamer
  Zusatz „single building standing alone, no ground plane …“; trotzdem kommen manche mit Bodenplatte, `--boden` löscht
  Flächen, deren Ecken alle unter der Höhe liegen, und stellt das Modell neu mittig. `bau_rendern.py` nimmt Kamera, Sonne,
  Gegenlicht und 41 Bildpunkte je Meter von `haus_baukasten.py`, skaliert die längere Seite auf `--laenge` (etwa die
  Grundfläche im Spiel: Taverne 6,5 m, Kirchen 9 m, Kloster 10 m, Schmiede 6 m), Winter: Grundfarbe mit Weiß gemischt nach
  der Flächennormale (z 0,42 … 0,62), Rauch `auto` am höchsten Punkt. Ausgabe im Format des Baukastens unter
  `meshy_<bau>` in `KIT`, Bilder `haus_meshy_<bau>`. Eingesetzt nur mit Baukasten-Häusern: `houseSprite` (Taverne, Schmiede),
  `churchSprite` (Kloster für Abteien, sonst `MESHY_KIRCHE[kitRegion]`, nicht in Flandern). Eingepasst mit `fitTo`
  (Kirchen 0,6 … 1,3, Häuser 0,75 … 1,2), ohne zusätzlichen gezeichneten Schatten. Zweite Versuche (`…2`) für Dorfkirche
  (Löcher im Dach, kein Turm) und Stabkirche (Halbmonde auf den Spitzen) sind eingebaut; Windmühle (auch im zweiten
  Versuch ohne Bock) und Langhalle (weißes Dach, dann eher Herrenhaus als Halle) nicht: dort bleiben die gemalten Bilder.
- **Weitere Waffen** (tools/waffen_neu.py, tools/gegenstaende_render.py, data.js, units.js `shotKind`, render.js
  `weaponAngle`, `gearDir`): Dolch, Handbeil, Falchion, Streitkolben, Dänenaxt, Wurfspeer, Schleuder als einfache
  Blender-Modelle (aufrecht, Griffende bei z = 0; nur Grundfarben, weil glTF keine Knotenmuster mitnimmt), Blicke 0/45/80
  wie die übrigen langen Dinge. Sie gibt es nur als 3D-Blicke: `drawWeapon` und `drawFigureSmall` geben die Richtung der
  Figur mit (`gearDir`), ohne Richtung nimmt `geg3Name` für Dinge ohne gemaltes Bild den Blick 45°. Schleuder mit Griff an
  der Schlaufe (88 %), Schnüre 8 mm dick statt 4 mm, damit sie im Spiel sichtbar bleiben. `durch` (Streitkolben 3,
  Kriegshammer 4, Dänenaxt 2) zieht beim Nahkampftreffer bis zu so viel vom Rüstungsschutz des Ziels ab (`calcDamage`).
  Ruhehaltung der Dänenaxt (beidhändig) −1,05 rad (aufrecht vor der Schulter), Wurfspeer −0,9 und beim Wurf −0,35 − 0,9·sw,
  Schleuder −π/2 hängend und beim Schuss viermal im Kreis; geworfen wird mit der Bewegung `schlag`. Geschosse tragen
  `pk` (`bolzen`, `speer`, `stein`): Speer 18 Weltpixel mit heller Spitze, Bogenhöhe 2,6; Stein als Punkt; Fluggeschwindigkeit
  11 bzw. 13 Felder/s statt 15. Mehrspieler: das vierte Feld der Schüsse ist 0 Pfeil, 1 Bolzen, 2 Speer, 3 Stein
  (ältere Fassungen senden 0/1). Neue Truppen `schleuderer` (Stufe zu `dorfbogner`) und `speerwerfer` (Stufe zu
  `speerknecht`), `axtkaempfer` mit Dänenaxt ohne Schild.
- **Kein Rückzug mitten im Sieg** (banner.js `bnThink`): Vor Zagen, Wanken und Atemholen wird die Lage gegen das Ziel
  gerechnet, `adv` = `bnPow` eigen / `bnPow` Ziel. Überlegen (adv ≥ 1,25, oder ≥ 0,9 und das Ziel 12 Moral tiefer):
  kein Rückzug. Sonst Zagen nur bei adv < 1, Wanken bei adv ≥ 0,8 halb so oft, Atem holen nur bei adv < 1,1.
- **Optionen** (`src/optionen.js`, localStorage `ritter-optionen`): `aufloesung` 'auto' oder Breite in Bildpunkten
  (main.js `resize`: dpr = Breite / Fensterbreite, höchstens 16384 je Seite; `adaptResolution` regelt dann nicht nach),
  `lebensbalken` und `trefferzahlen` (Standard aus; Trefferzahlen = Texte aus Ziffern mit optionalem „!“, Rufe wie
  „Ansturm!“ bleiben). Wunden (render.js `paintWounds`): ab hp ≤ 50 % Stufe 1 (7 Flecken: Blut an Leib und Armen, Dreck
  an Beinen), ab ≤ 25 % Stufe 2 (14 Flecken, dunkler, dazu ein Schmutzschleier), in den Zellen-Cache eingebacken,
  Lage relativ zum Hüftpunkt des Bildes, drei Muster nach `id % 3`; Gefallene immer Stufe 2.
- **Neue Meshy-Bewegungen** (`tools/meshy_animationen.py`, 214 Credits: je Figur ein neues Skelett aus dem Archiv
  `quellen/meshy`, dann Bewegungen aus der Bibliothek): Kampf für Held, Ritterin, Soldat, Jäger (Combat_Stance →
  `kampfhaltung`, Block1 → `abwehr`, Sword_Parry → `parade`, Shield_Push_Left → `schildstoss`, Charged_Slash →
  `wuchthieb`, Shot_and_Fall_Forward → `fallen_vor`, dying_backwards → `fallen_rueck`), Zivil für die sieben Leute
  (Fall_Dead_from_Abdominal_Injury → `sterben`; `humpeln` und `zurueckweichen` liegen im Archiv, noch nicht gerendert;
  der Sturmlauf ist schräg seitwärts und passt nicht zu acht Blickrichtungen). Gerendert wie die übrigen Bögen
  (Zelle 168 bzw. 224, Abschnitte über `--bereich`). Im Spiel (render.js `modelAnim`): Kampfhaltung bei `combatT` oder in
  der Bannerschlacht; `guardK`/`guardAt` aus `applyHit` (Pfeil im Schild, parierter Hieb, Hieb auf den Schild) für
  0,45 s vor `getroffen`; `swingKind` aus `attack` (14 % Schildstoß bei Schildträgern, Wuchthieb bei kritischem Treffer
  oder Ansturm); Tote (`corpseOf` → `fig`) stürzen in 1 s rücklings, wenn der Stoß von vorn kam, sonst vornüber, und
  liegen im letzten Bild, solange der Gefallene liegt (sonst wie bisher die gemalten Toten).

## Bannerschlacht und Belagerung im Mehrspieler (0.8.29)

- **Zeit:** Im Mehrspieler hält die Bannerschlacht die Zeit nicht an (`bannerPaused`, `bannerTimeScale` gelten nur allein), Pause und Zeitlupe fehlen auf der Leiste. Befehle wirken ohnehin sofort; das Entrollen gibt jedem Banner acht Sekunden zum Aufstellen.
- **Wer rechnet was:** Jeder rechnet seine eigenen Banner (wie bisher seine Truppen). Beim Gastgeber ist alles wie allein: Gruppen der Welt werden zu feindlichen Bannern (`bnTakeGroup`). Beim Gast sind die Gruppen Spiegel des Gastgebers (`g.mirror`); sie stehen als **Schattenbanner** (`b.shadow`) in der Schlacht: Mitglieder, Fahnenträger, Mitte und Blickrichtung kommen aus der Meldung, Gefallene sind, wer aus ihr verschwindet, und das Banner gilt als geflohen, wenn die Gruppe beim Gastgeber vom Kampf ablässt und abzieht. Denken, Laufen und Moral der Schatten rechnet niemand beim Gast; Beute und Erfahrung schickt der Gastgeber (`sieg`, `erlegt`). Zieht sich der Held weit zurück, löst sich die Schlacht beim Gast ohne Entscheidung auf.
- **Treffer:** Schläge aus einer Bannerschlacht tragen die Gangart der Schlacht (`pm`, BN_PACE 0,3) über die Rechner; der Empfänger rechnet den Schaden damit. So wiegen Hiebe in beide Richtungen gleich.
- **Fahnen der Mitspieler:** In der Truppenmeldung (`trupp`) steht beim Fahnenträger eines Banners der Name seines Führers; die anderen zeichnen darüber die Fahne in Farbe und Wappen des Herrn.
- **Belagerung:** Befehl `belagerungTat` (Gast an Gastgeber, `siegeActFor`): `werk` (nur wer führt; bezahlt beim Gast, bei Ablehnung zurück), `sturm` (nur Angreifer, nur mit Weg hinein), `verhandeln` (je Spieler einmal am Tag), `abzug` (nur wer führt), `freikauf` (Verteidiger; bezahlt wird nur bei Annahme). Das Belagerungsbuch für die Tafel trägt dazu die Aussichten (Übermacht, Sturmfaktor, Übergabe, Freikauf und Preis) und den Bergfried (Wasser, Platz). Die KI des Lagers baut bei einer Gastbelagerung weiter mit, falls der Gast fern ist.

## Feldschlacht zwischen Menschen und gemeinsames Dorfleben (0.8.37)

- **Feldschlacht (`banner.js`, `pvp.js`):** Liegen zwei Spieler in Fehde und stehen ihre Banner nah beieinander (vier
  Mann oder mehr, einer davon in Reichweite), beginnt bei beiden eine Bannerschlacht. Jeder rechnet seine eigenen
  Banner; die des anderen stehen bei ihm als **Schattenbanner** (`b.remote = { peer, sid }`, Name „Banner von …“,
  Farbe und Wappen des Herrn, Fahnenträger aus der Meldung). Die Truppenmeldung (`trupp`) trägt dafür je Mann die
  Kennung seines Banners (`sid`) und je Banner Formation, Lage, Moral, Stufe, Führer, Fahne, Zusammenhalt und
  Müdigkeit (`bn`, aus `G.ownBannerMeta`). Wer aus der Meldung verschwindet, ist gefallen; ein Mann, der bei seinem
  Herrn nicht mehr gemeldet wird, gilt auch beim anderen als tot (`u.dead`), damit niemand auf sein Abbild einschlägt.
- **Treffer:** Ein Schlag auf einen Mann des anderen geht an dessen Rechner (`treffer`) mit Banner (`bs`) und ob der
  Angreifer in Formation steht (`fi`); der Empfänger rechnet ihn mit Formation, Flanke, Schildwall und Gangart wie
  einen eigenen (`bannerHit`), der Getroffene wendet sich gegen den Angreifer, wie er bei ihm zu sehen ist.
- **Ende:** Die Meldung sagt auch, gegen wen die eigene Schlacht gerade geht (`vs`). Endet sie beim anderen (er ist
  geschlagen oder bricht ab) oder sind seine Männer über 80 Felder fort, verlassen seine Banner das Feld („ist vom
  Feld geflohen“, „verlässt das Feld“). Am Ende: „Du hast … im Feld geschlagen“ (Ruhm) oder „… hat dich im Feld
  geschlagen“; 90 Sekunden lang beginnt zwischen beiden keine neue Feldschlacht (`G.pvpCalm`).
- **Probe (zwei Fenster, Relais):** je 16 Mann; eine Seite bricht, Verluste kommen bei beiden an (11 und 12 Mann
  übrig), Sieger und Verlierer erfahren den Ausgang, ihr Banner gilt beim Verlierer als verloren, keine neue Schlacht
  gleich danach.
- **Dorfleben und Tiere (`mpdorf.js`):** Der Gastgeber rechnet die Bewohner und Tiere um jeden Helden (auch um die der
  Gäste: Tagesablauf, Jagd der Dorfjäger, Begräbnisse, Flucht des Wildes). Jeder Gast bekommt zweimal je Sekunde,
  was um seinen Helden zu sehen ist (`dorf`): das Aussehen eines Bewohners einmal (Rolle, Ort, Kleider, Werkzeug),
  danach Platz, Blick, Gang, Tätigkeit und Last; Tiere mit Art, Platz, Gangart und Hof. Beim Gast gleiten sie
  gleichmäßig von Meldung zu Meldung und rechnen nichts selbst; wer im Haus ist, fehlt in der Meldung. Was ein
  Bewohner zu dir sagt, entsteht bei jedem selbst. Etwa 5 KB/s je Gast in einem Dorf.
- **Was der Gast tut:** Ein Schuss auf ein Tier geht an den Gastgeber (`tierSchuss`); der rechnet Treffer und Flucht,
  die Beute bekommt der Schütze (`tierErlegt`). Ein erschlagener Bewohner zählt beim Gastgeber für alle (`dorfTot`,
  die Folgen für das Ansehen trägt der Gast); eine Plünderung lässt die Leute auch beim Gastgeber fliehen und den Ort
  für alle leer stehen (`dorfPluendern`, Brand und Brache rechnet der Gastgeber).
- **Probe:** 21 Bewohner und 35 Tiere um den Gast, alle mit gleicher Kennung und Rolle, im Mittel 0,2 Felder
  auseinander; Jagd, Toter, Nacht (alle im Haus) und Plünderung gelten bei beiden.
- **Turniere (`mpturnier.js`, 0.8.38):** Die Liste (`G.s.tourney`) ist gemeinsam; ein Spieler steht darin mit seinem
  Sitz (`seat`), nicht mit `player` (das bleibt dem Einzelspiel). Anmelden ist ein Befehl an den Gastgeber
  (`turnierMelden`): Er streicht den schwächsten fremden Ritter, setzt den Spieler vorn ein und schickt die Welt
  gleich; das Startgeld zahlt der Spieler, wenn er zusagt. Wer sich zuletzt einträgt, steht vorn, so reiten zwei
  Spieler in der ersten Runde gegeneinander. Die Herolde rufen im Land irgendeines Helden aus, beim Gast kommt der Ruf
  mit der Welt. Der Gastgeber führt das Turnier, solange irgendein Held näher als 70 Felder ist: Er lost, startet und
  beendet jeden Gang und wertet jeden Durchgang. Jede Wendung geht als `turnier` an alle (`los`, `match`, `phase`,
  `gang` mit beiden Stößen und Punkten, `ende`, `krone`, `kampflos`), dazu jede Sekunde der ganze Stand (`st`), mit
  dem auch ein später Kommender gleich mitsieht. Der Gast spiegelt den Platz (`t.mirror`): eigene fremde Ritter an
  denselben Zelten, die er selbst reiten lässt; die Zuschauer kommen als Bewohner vom Gastgeber (`mpdorf.js`). Ein
  Mitspieler reitet mit seinem eigenen Helden: Zur Bahn reitet er selbst, im Anlauf setzt jeder ihn nach der Formel
  der Bahn (`u.tjHold` hält `moveHeroes` in `mp.js` so lange an), sonst hinkte er seinen Meldungen nach. Zielen tut
  jeder bei sich; ein Gast schickt die Güte seines Stoßes beim Senken (oder beim Zusammenprall: 0) als `lanze`, und
  der Gastgeber wartet am Zusammenprall bis zu 1,2 s darauf. Wer aus dem Sattel fällt, fällt bei allen am Ort des
  Zusammenpralls (die Wertung kommt beim Gast später an, der Reiter wäre sonst schon weitergeritten). Preis, Ruhm, Ansehen, Blessuren und Sturz bekommt jeder
  für seinen eigenen Helden aus denselben Meldungen. Wer nicht bei den Schranken ist, wenn der Herold ruft, verliert
  kampflos (auch ein Gast weit weg hört es). Meldungen tragen die Kennung der Liste (`s`), ältere gelten nicht.
- **Probe (zwei Fenster):** Beide melden sich an, die Liste ist bei beiden gleich, beide zahlen 25 Gold; Gastgeber
  gegen Gast in der ersten Runde, beide Reiter auf derselben Bahn (höchstens 0,26 Felder Abstand), ein Sieger und ein
  Besiegter, dieselben Ausgeschiedenen und derselbe Turniersieger bei beiden, der Preis geht an den richtigen.
  Senkt der Gast die Lanze nie, wartet der Gastgeber kurz und wertet den Stoß als verfehlt.

## Mehrspieler-Partie speichern (0.8.37)

- **Wer speichert (`mpsave.js`):** Der Gastgeber sichert die Partie unter eigenem Schlüssel (`a-knights-tale-mp`, in
  der Desktop-App als Datei im Benutzerordner); der Einzelspiel-Stand bleibt unberührt. Darin stehen die gemeinsame
  Welt mit seinem eigenen Stand (wie im Einzelspiel) und der Stand jedes Mitspielers: Held, Gefolge, Truppen und
  Banner, Burg, Gold, Waren, Aufträge, Ansehen, Familie (alles außer der gemeinsamen Welt, den Märkten und dem
  Belagerungsbuch, etwa 4 KB je Gast). Gespeichert wird jeden Morgen und auf Wunsch; dann bittet der Gastgeber alle
  Gäste um ihren Stand (`standBitte` → `stand`) und schreibt die Partie, sobald die Antworten da sind, noch einmal.
  „Speichern“ bei einem Gast schickt seinen Stand und bittet den Gastgeber, die ganze Partie zu sichern (`sichern`).
- **Wer geht:** Ein Gast lässt beim Gehen (auch beim Schließen des Fensters) seinen Stand beim Gastgeber. Geht der
  Gastgeber, schickt er allen die Stände samt seinem eigenen (`staende`): Wer nach ihm Gastgeber wird, sichert sie
  weiter, und der alte Gastgeber bekommt seinen Ritter zurück, wenn er wiederkommt.
- **Fortsetzen:** In der Lobby unter „Partie eröffnen“ steht die gespeicherte Partie (Name, Tag, Spieler) mit
  „Fortsetzen“. Schwierigkeit, Anfangsburg, Barone und der Ritter des Gastgebers kommen aus dem Spielstand. Wer unter
  seinem alten Namen beitritt (Groß- und Kleinschreibung gleich), bekommt Grafschaft, Farbe, Wappen und Stand zurück;
  sein Ritter ist in der Lobby fest. Neue wählen eine Grafschaft, die noch niemandem gehört (Grafschaften von
  Menschen und Baronen sind gesperrt). Beim Start lädt der Gastgeber die Welt, jeder Zurückgekehrte bekommt mit dem
  Willkommensgruß seinen Stand und steht, wo er beim Speichern stand.
- **Wiederkehr in eine laufende Partie:** Dasselbe gilt ohne Laden: Wer geht und unter seinem Namen wiederkommt,
  macht weiter, wo er war. Hängt sein alter Anschluss noch (Absturz), gilt er als fort.
- **Größe:** Eine Partie ist wie ein Einzelspiel-Stand etwa 3 MB groß, fast alles die Gruppen der Welt. Reicht im
  Browser der Speicher neben dem Einzelspiel nicht, bleiben davon nur die Gruppen der Aufträge (etwa 0,8 MB); die
  übrigen füllt die Welt neu auf.
- **Probe (drei Fenster):** speichern mit Gast, beide schließen, fortsetzen mit dem Gast unter seinem Namen und einem
  Neuen; Gold, Ruhm, Waren, Merkmale, Platz und Gefolge sind wieder da; Wiederkehr in die laufende Partie;
  Gastgeberwechsel mit Übergabe der Stände.

## Bedienung: Symbole, Erklärungen, Ratgeber (0.8.40)

Ziel: Wer das Spiel zum ersten Mal öffnet, soll ohne Handbuch verstehen, was die Zahlen bedeuten und was als Nächstes
zu tun ist. Erfahrene Spieler sollen davon nichts merken, wenn sie nicht wollen.

- **Symbole (`symbole.js`):** rund 75 eigene Strichzeichnungen (24er-Raster, `currentColor`), einmal als SVG-Sprite in
  die Seite gelegt. `sym(name, cls)` liefert ein `<svg><use>`; im HTML stehen Platzhalter `<i data-sym="…">`, die
  `symFill()` füllt. Sie sitzen in Kopfleiste, Befehlsleiste, Tafeltiteln, Reitern, Ausrüstungsplätzen, Kostenchips,
  Auftragschips, Meldungen und Chronik (Art der Meldung: gut, schlecht, Kampf, Handel …).
- **Erklärblasen (`erklaer.js`):** eine einzige Blase `#tip`, per Ereignisdelegation für das ganze Dokument. Quellen:
  `data-tip` (Schlüssel ins Lexikon `LEX`), `data-tipt`/`data-tipx`/`data-tips`/`data-tipk` (Titel, Text, Symbol,
  Taste) und vorhandene `title`-Attribute, die beim ersten Überfahren übernommen werden (der native Tooltip entfällt,
  `aria-label` bleibt). Anzeige nach 320 ms, beim Wechsel zwischen Zielen nach 60 ms; bei Tastaturfokus nur mit
  `:focus-visible`; auf Touch-Geräten heftet ein Tippen auf einen Begriff oder Kopfleistenwert die Blase an. Escape,
  Scrollen, Größenänderung und Schließen einer Tafel blenden sie aus; nach jedem Neuzeichnen prüft `tipCheck()`, ob
  das Ziel noch steht. Einige Einträge rechnen live: Gold zeigt die Tagesbilanz (`dailyBalance`), Gefolge die
  Obergrenze `partyCap`, Ladung `cargoCap` mit ihren Teilen, Verpflegung den Bedarf je 8 Mann.
- **Begriffe im Text:** `begriff(text, key)` setzt ein gepunktet unterstrichenes, fokussierbares Wort (LP, Angriff,
  Schutz, Reichweite, Stufe, EP, Sold, Burglager, Tagesbilanz, Verteidigung …). Tabellenköpfe im Markt, Ansehensstufen
  (Verbündet ab 50, Freundlich ab 20, Neutral, Misstrauisch, Feindlich ab −30) und Kostenchips haben eigene Blasen;
  fehlende Kosten sagen, wie viel noch fehlt.
- **Hilfe je Tafel:** `HILFE` hält für jede Tafel bzw. jeden Reiter (`kind:tab`, dann `tab`, dann `kind`) ein bis drei
  Sätze. Beim ersten Öffnen einer Tafelart steht der Kasten oben (gemerkt in `localStorage` 'ritter-tafelhilfe'), der
  Knopf **?** im Tafelkopf schaltet ihn um.
- **Ratgeber (`ratgeber.js`):** sieben Schritte, oben links über der Karte. Abgehakt wird beim Öffnen der Burg-,
  Gefolge- und Ortstafel, bei jeder Handelsaktion (`TRADE_ACTS`) und über Prüfungen am Spielstand (Bau läuft, Auftrag
  angenommen, 10 Ruhm). Stand in `G.s.ratgeber = { d, zu, aus }`, also im Spielstand. Alte Spielstände nach Tag 5
  bekommen ihn ausgeblendet; bis 720 px Breite beginnt er eingeklappt. Nicht sichtbar in Schlacht, Testfeld,
  Gefangenschaft und auf See.
- **Hilfe-Tafel:** Reiter „Erste Schritte“ (Ziel, Kopfleiste Wert für Wert, Befehlsleiste, Tafeln, die sieben
  Schritte), „Tasten“ (nach Bewegen, Kampf, Tafeln, Anzeige), „Tipps“ und „Lexikon“ (alle `LEX`-Einträge mit
  Suchfeld).
- **Befehlsleiste:** Symbol, Name und Taste; ab 1440 px Breite ohne Taste, ab 1100 px nur Symbole (Name und Taste dann
  in der Blase). Der Befehl an das Gefolge zeigt sein aktuelles Zeichen.
- **Optionen → Hilfen:** der Erklärkasten beim ersten Öffnen einer Tafel und der Ratgeber sind einzeln abschaltbar
  (die Blasen bleiben, sie erscheinen nur auf Wunsch); „Alle Erklärungen wieder zeigen“ vergisst die gesehenen Tafeln
  und setzt den Ratgeber zurück.

## Aufträge, Wege, Klosteranlagen, Wirtshaus und Schmiede (0.8.39)

- **Auftragsmischung je Ort (`politics.js` QUEST_MIX):** Burg, Abtei, Markt, Stadt, Dorf, Halle und Grube ziehen den Auftragstyp
  gewichtet. Waldleute geben Überfälle, die Normannen auch Jagden. Lieferungen gibt es nur noch selten in Städten und
  Märkten. Geleit fällt im Mehrspieler heraus.
- **Bote:** eilig (30 %, kurze Wege, 3 Tage, ×1,6 Gold, +1 Ruhm), mit Antwort (35 %, der Bote bringt sie zurück, +2 Tage,
  ×1,4 Gold) und mit Lauerern (`lauer`). Hat der Held 28 Felder hinter sich und noch mehr als ein Viertel des Wegs vor sich,
  wartet 20 Felder voraus eine Bande am Weg (`verkehr.js` lauerTick). Gefolgsleute übernehmen Antwortbriefe mit zwei
  Halten (`travels.js`).
- **Geleit (`verkehr.js` startEscort, escortTick):** Pilger (von Abteien) oder Händler warten 5 bis 13 Felder vom Ort
  entfernt am Weg. Sie gehen los, wenn der Held näher als 16 Felder ist, und bleiben stehen, wenn er zurückfällt. Ein bis
  zwei Überfälle liegen auf der Strecke (`ambushAt`). Kommt der Zug an, wird der Auftrag bezahlt, stirbt er, kostet es
  Ansehen. Die Gruppe speichert `escort`, `escortTo`, `escortLen`, `ambushAt`, `started` und `forced` mit.
- **Kopfgeld und Raubgut:** eine benannte Räuberbande (`q.chief`, Raubritter, vor Tag 4 Banditen) bzw. eine Bande mit Beute
  (`q.loot`). Ihr Ende meldet `onQuestGroupDestroyed` mit Namen und Beute.
- **Wege (`render.js` drawRoads):** Die Kette wird an `roadSamples` (alle 0,19 Felder) abgetastet. Darüber liegen Saum,
  dunkler Rand mit Ausbuchtungen und Decke (Breite ×1,75), dann `roadWear`: Schlammflecken, zwei Fahrspuren mit Glanz,
  Grasnarbe (Frühling, Sommer), Pfützen je nach Jahreszeit und Randsteine.
- **Klosteranlage (`world.js` genBuildings 'abtei', eigener Zufall je Abtei):** die Abteikirche als Basilika
  (`church` mit `basilika`, 4,6 × 2,5, Bild `kirche_<stil>`), wo eine Kathedrale steht, ist sie die Abteikirche. Die
  Klausur (`house` mit `kloster`, 3,6 × 3,0, Bild `kloster_<stil>` aus `tools/kirchen_baukasten.py`) steht südlich der
  Kirche, sonst westlich, nördlich oder östlich. Sie wird nie aus Platzgründen entfernt (pruneLockedHouses), höchstens
  weichen die Häuser vor ihrer Tür. Dazu kommen Zehntscheune und Gästehaus (`stein`: das Steinhaus der Gegend,
  `KIT_STEIN`), ein Kräutergarten aus Beeten mit Brunnen und ein Ring aus sechs Häusern.
- **Wirtshaus und Schmiede je Gegend (`tools/haus_baukasten.py` WIRT, SCHMIED):** abgeleitet aus einem Haus der Gegend.
  Das Wirtshaus hat ein Schild mit Bierbusch, Tisch und Bänke und Fässer, die Schmiede ein Vordach mit Esse, Glut,
  Blasebalg, Amboss und Trog. Im Spiel wählt `regionalBau` sie vor den Meshy-Bauten; solange das Bild lädt, bleibt
  die Stelle leer statt eines Platzhalters.
- **Burghof nach Landesart (`render.js` yardHouse):** Außerhalb von England, Wales, Schottland und Irland stehen auf den
  Hofplätzen der Burgen das Steinhaus (Rittersaal), das Stadthaus (Unterkunft), die Scheune (Stall) und die Schmiede der
  Gegend. Die Kapelle bleibt der Burgbau.

## Stätten statt gezeichneter Platzhalter (0.8.30)

- **Baukasten** (tools/staetten_baukasten.py, nutzt eigen_baukasten/burg_baukasten/haus_baukasten): Maßstab wie die
  Burggebäude (3,3 m je Feld, drei Bildpunkte je Weltpixel, Kamera von rechts vorn, Sonne, Schattenfänger), Ursprung =
  Mitte der Grundfläche im Spiel. Felsen als Ikosaeder mit Rauschen (kantig, flach schattiert, `felsblock`), Wasser matt
  (wenig Glanz, sonst spiegelt die Sonne weiß), Zinnen um Rechtecke mit um eine Dicke gekürzter Brüstung (überlappende
  Ecken malt Cycles schwarz). `DREHBAR` (Rammbock, Pfähle, Fischerboot) wird je Richtung d um d · 45° gedreht und heißt
  `<name>_d<d>` (d wie `dirIndex`, Richtung 0 = Spiel +y). Varianten sommer und winter (`B.schnee`).
- **Packen** (tools/staetten_packen.py): wie tools/eigen_packen.py (Schatten weich auslaufend, Zuschnitt, Bogen je
  Stätte), `assets/staetten/<stätte>.webp`, Tabelle `STAETTEN_ZELLEN` (Präfix `staette_`, Bogen `staettebogen_`, erst
  bei Bedarf geladen) und `STAETTEN_P5`.
- **Im Spiel** (render.js `staettePick`, `drawStaette`): Winterbild im Schnee; solange das Bild lädt, zeichnet die alte
  Funktion weiter, `onArt` baut die Teile neu. Erzgrube `stollen[_eisen|_salz]`, `halde[_eisen|_salz]`; Klause; heilige Orte
  nach `b.feature`; Wahrzeichen nach Ort (`STAETTE_LM`: London, Edinburgh, La Rochelle, Regensburg, Paris, Waterford,
  Cashel), sonst nach Art; Fahnen (Magenta im Bild) in der Farbe des Ortes (`siteColor`); die flämischen Bilder (Gravensteen,
  Tuchhallen) bleiben. Abtei Glastonbury (`burned` und `scaffold`), Stonehenge, Tor. Zollhaus und Schranke, Rammbock (zur
  Burg gedreht, im Sturm vor und zurück), Belagerungsturm mit ausgelegter Brücke an der Mauer, Leitern, Stolleneingang
  (Aushub ab halbem Bau groß), Balkenstapel, Pfahlreihe (nach außen geneigt), Pferchzaun, Fischerboot (schaukelt).

## Regionale Trachten (0.8.30)

- **Gegenden** (src/trachten.js `trachtOf(ort)`): `gael` (Irland; Schottland nördlich 56,1° oder westlich −4,0°, also
  Highlands und Galloway), `kymr` (Wales), `nord` (Dänemark, Schweden, Norwegen), `ost` (Ungarn, Polen, Pommern/Preußen),
  `maur` (al-Andalus; Sizilien westlich 14,2° und südlich 38,3°), `sued` (Italien, Kastilien, León, Aragón, Navarra,
  Portugal, Okzitanien, Korsika, Rest des Königreichs Sizilien: nur Farben). Sonst keine Tracht (Grundfiguren).
  `trachtAt(x, y)`: Tracht des nächsten Ortes bis 80 Felder.
- **Farben** (`TRACHT_FARBEN`): `dress()` (life.js) gibt Bauern, Hirten, Knechten, Bäuerinnen, Mägden, Bürgern und
  Kindern die Gewandfarbe aus der Liste ihrer Gegend und merkt sich `v.tracht`.
- **Bildwahl** (render.js `modelFor`, `trachtFor`): Für `bauer`, `frau`, `buerger` nimmt das Spiel `<figur>_<tracht>`,
  wenn es in FIG3D steht und geladen ist. `trachtFor(u)`: `u.tracht` aus dem Heimatort (`u.home`), sonst aus der Gegend,
  in der die Figur zuerst gezeichnet wird (Bauern auf dem Weg, angeworbenes Aufgebot), danach fest. Kerne: Krieger der
  Iren und Schotten ohne Panzer (Lederwams oder nichts, Schlüssel `soldat`/`soldat_leder`) in gälischer Gegend werden
  `bauer_gael` (Bogner bleiben Jäger, wegen der Bogenbewegung). Leichte Reiter im Lederwams (`cls` ritter) sind keine
  `held_ritter` mehr; `soldat_leder` bekommt die Fassung der Gegend für Ungarn und Sarazenen (`soldat_ungarn`,
  `soldat_sarazen`), nicht im Norden (die Sachsen behalten ihr Lederwams).
- **Bilder** (tools/tracht_rendern.py, tools/ruestung_teile.py `tracht()`, `mantel()`, `gewand()`): Mantel als eigenes
  Tuch aus Ringen (Hals, über die Schultern bis außen über die Oberarme, gerade hinab, vorn offen: oben 28°, unten 62°
  halbe Öffnung), Abwicklung in Metern (Karo des brat über UV: Wellenbänder 2,7 und 2,2 je Meter, über 0,55 hell),
  Gewichte nach Höhe an den Rückenknochen, an den Seiten 0,6 an der Schulter und bis 0,3 am Oberarm (nach unten
  ausblendend), unter der Hüfte wie der Rock bis 0,45 an den Beinen. `rock()` umschließt jetzt alle Punkte des Schnitts
  (Ellipse höchstens 1,25-fach), sonst stoßen bei langen Röcken die Knie durch; `saum` legt ein Band in eigenem Stoff
  unten an (Pelz am Mantelrock). Gestreiftes Gewand: Streifen nach dem Winkel um die Körperachse (15 je Umlauf). Die
  Grundfarbe der Gälen: `tracht_textur.py` färbt das Cyan der Meshy-Bemalung gelb (`safran`, 0,70/0,52/0,20) mit derselben
  Helligkeit. Kappen: `wollmuetze`, `kolpak`, `sueveg`, `kaeppchen`, `turban_zivil` (helme.py; Farben dort linear, mit
  `lin()` aus sRGB umgerechnet, sonst werden dunkle Töne grau). Der Bürger im Norden behält die
  Gugel, Frauen ihr Kopftuch (im Süden der weiße Umhang darüber). Gepackt mit tools/ruestung_packen.py wie die
  Grundfiguren (Breite 26, Helligkeit 0,82, Sättigung ab 0,18), am Hüftpunkt der Grundfigur ausgerichtet.
- **Polen und Ungarn getrennt (0.8.52):** Die gemeinsame Tracht `ost` (bodenlanger Mantelrock, glockig, die Beine
  verdeckt, wirkte wie ein Kleid) ist ersetzt durch `polen` (pl, pr) und `ungarn` (hu). Röcke knielang (`gewand(…,
  rock_dicke=0.022)`: weniger Abstand zu den Beinen, sonst steht der Saum wie ein Lampenschirm ab), Unterschenkel und
  Stiefel frei. Muster als eigene Stoffe je Fläche (`flaechen_stoff`: Flächenmitte in der Grundhaltung), nicht im Shader,
  damit sie beim Bewegen fest bleiben und unverändert ins GLB gehen: schräge Borte des Wickelkaftans vom Halsansatz bis
  unter die rechte Achsel (`borte_schraeg`), Bündchen an den Handgelenken (`buendchen`), Saum über `rock(saum=…)`, beim
  Mantel unterste Reihe und Vorderkanten (`mantel(saum=…)`). Polinnen: kurze Jacke (`ueberzug` Rumpf und Arme, unter
  47 % der Höhe abgeschnitten) in `kozuch`, Saum und Ärmelenden `schafwolle`. Ungarinnen: Filzumhang `filzmantel` mit
  `borte`. Alte Spielstände: `trachtFor` bestimmt `u.tracht === 'ost'` neu.
- **Quellen:** léine und brat nach den frühen irischen Rechtstexten (Senchas Már: Gelb, Schwarz, Weiß, Braun für die
  einfachen Leute) und Gerald von Wales (Topographia Hibernica, 1188: bunte Kapuzen, Wollmäntel statt Umhängen, Hosen);
  das Safrangelb der Bilder aus dem 16. Jahrhundert ist später, ebenso der Kilt (féileadh mór). Waliser nach Gerald (Descriptio Cambriae, 1194: dünner Mantel und Hemd).
  Mauren nach den Cantigas de Santa María (um 1280, gestreifte Gewänder) und Ibn Saʿīd al-Maghribī (13. Jh.: Turban in
  al-Andalus selten, außer bei Gelehrten).

## Regionaler Boden, Kolonne, Gesandtschaften (0.8.31)

- **Klimazonen** (src/boden.js): von Hand gezogene Umrisse in Länge und Breite für Mittelmeer (trocken), karge Hochebenen
  (darin), Steppe, Moor und Heide sowie Weideland. Auf einem Raster von 16 Kacheln wird gezählt, welche Zone dort liegt
  (Ränder um gut 0,2 Grad verwirbelt), zweimal weich gezeichnet (Kastenfilter 5 × 5 Zellen): Jede Kachel hat stetige
  Anteile. Die Zone einer Kachel entsteht aus Anteil und Rauschen in Weltkoordinaten, darum greifen die Zonen am Rand in
  Flecken ineinander. Moor mischt Moorgras mit Heideflecken, die Trockenzone karge Erde, das Grünland hier und da Weide.
- **Böden** (tools/boden_regional.py): aus den gemalten Böden abgeleitet, damit der Malstil bleibt: Gradient-Maps auf die
  Helligkeit der Herbstwiese (Stroh, Steppengras, Moorgras), Terra rossa aus dem brachen Acker und Sand, Büsche als runde
  Scheiben von oben mit Licht und Schatten (Zistrose, Rosmarin, Kermeseiche), alles mit kachelbarem Rauschen (FFT), daher
  nahtlos. Die weichen Übergänge (softGround) kennen die neuen Böden in fester Reihenfolge.
- **Farbe**: Die Farbe der Jahreszeit über dem Boden wird nach den Anteilen der Zonen gemischt; weil die Anteile stetig
  sind, zeichnen sich an den Grenzen keine Rauten ab. Die Minikarte mischt ebenso.
- **Kein Schnee im Süden**: Ist die Mittelmeerzone an einer Stelle in der Mehrheit, gilt dort der verschneite Winter als
  grüne Regenzeit (Boden, Wege, Flüsse, Bäume). Das Wetter selbst bleibt eines für die ganze Welt.
- **Durchblick** (render.js, treeSeeAlpha): Abstand der Baumkrone (Bildrechteck ohne den Rand) zur Mitte der Heldenfigur im
  Bild; innen 0,26 (vor dem Helden) bis 0,5 (hinter ihm) Deckkraft, nach außen weich auf 1.
- **Kolonne** (banner.js): Die Spur des Helden wird alle 0,3 Felder mitgeschrieben (so lang wie die Kolonne). Jeder Mann
  hat einen festen Platz: Abstand auf der Spur (Reihe × 0,9 Felder, Banner mit 1,4 Feldern Abstand) und quer dazu
  (Spalte × 0,8). Ist der Platz quer im Hindernis, geht er auf der Spur selbst.
- **Gesandtschaften** (src/gesandte.js): eine eigene Gruppe „gesandtschaft“ (Kutsche wie beim Steuereintreiber, Leibwache
  in deiner Farbe), die über die Straßen zum Ziel und zurück fährt (g.forced, Ankunft über G.onGesandtArrive). Am Hof
  zwei Tage. Täglich (G.dailyGesandte) 8 % Gefahr eines Überfalls, abgewehrt zu 72 % mit zwei, 93 % mit vier Mann.
  Ohne Gruppe (etwa nach dem Laden) kommt sie auf Umwegen heim. Das Modul wird von main.js zuletzt geladen (über G),
  damit die Ladereihenfolge der übrigen Module nicht kippt.
- **Burgtore** (world.js, ringCrossings): höchstens zwei Tore je Ring, die Kreuzungen mit der längsten Straße nach außen;
  dieselben Felder bleiben begehbar (blockRing), auch bei fremden Burgen.

## Gefechte und Hiebe vom Pferd (0.8.32)

- **Treffer** (units.js, spawnHitFx; render.js, drawHitFx): statt des weißen Ovals ein G.fx-Eintrag `treffer` mit 5 bis
  12 Teilchen (Geschwindigkeit in Feldern je Sekunde, Höhe in Bildpunkten, Schwerkraft), die Flugbahn wird beim Zeichnen
  aus der Zeit berechnet (keine Rechnung je Bild). Arten: `blut` (dunkelrote Tropfen, am Boden ein flacher Fleck bis zum
  Ende), `funken` (kurze Striche im Modus „lighter“, Aufblitzen am Treffpunkt), `splitter` (drehende Holzkeile), `staub`
  (flache Wolke am Boden bei Wuchttreffern). Welche Art: Parade mit der Klinge Funken, Schild Späne, schwere Rüstung
  (armorDef ≥ 6) meist Funken, sonst Blut. Höchstens etwa 90 je Sekunde (Kontingent), weit herausgezoomt nicht gezeichnet.
  Tiere (animals.js) und Treffer eines Mitspielers (pvp.js) über G.hitFx.
- **Aufprall** (units.js, attack/strikeLands): Der Nahkampftreffer wird in `u.strike` vorgemerkt und erst bei 45 % der
  Schlagdauer gerechnet (die Wucht wird beim Ausholen gewürfelt, damit der Wuchthieb zu sehen ist). Steht der Gegner dann
  weiter als Reichweite + 0,55 Felder weg, geht der Hieb ins Leere; wer fällt oder zu Boden geht, schlägt nicht mehr zu.
- **Rückstoß** (knockBack): gleitend über 0,16 s, 0,1 Felder (Wucht 0,2, Schild 0,05, Parade stößt den Angreifer 0,08
  zurück), nur auf begehbaren Feldern; nicht zu Pferd, auf Posten, in den Schranken, bei Figuren anderer Rechner.
- **Ausfallschritt** (render.js, drawFigure): Während des Hiebs liegt die Figur bis zu 0,13 Felder (zu Pferd 0,05) weiter
  vorn, als Sinusbogen über die Schlagdauer; nur im Bild.
- **Zweikampf** (units.js, duelStep, aus engage und bnStrike): In Reichweite weicht man nach dem eigenen Hieb (Abklingzeit
  über der Hälfte) auf 0,86 der Reichweite zurück, tritt vor dem nächsten (unter einem Viertel) auf 0,75 heran und umkreist
  den Gegner alle 1,4 bis 3,2 s neu gewählt links, rechts oder gar nicht, mit 0,14 bis 0,22 des Tempos; Schildwall ohne
  Umkreisen, Held, Schützen, Reiter und wer gerade schlägt oder gestoßen wird, ohne. render.js zeigt dabei „gehen“, beim
  Zurückweichen rückwärts (Bilder laufen rückwärts).
- **Gemessener**: SWING_T etwa 1,3-mal so lang (Schwert 0,55 s); im Gefecht und in der Bannerschlacht 0,82 des Tempos
  (FIGHT_STEP), nicht der Held und nicht für die Wucht des Ansturms (unitSpeed(u, true)).
- **Hiebe vom Pferd** (tools/sprites.py `--reitkampf 1`): Schlüsselbilder (REITKAMPF) für Oberarm, Unterarm und Rumpf je
  Bild, Beine wie in der Reitpose; `reiten_schlag` (6 Bilder) und `reiten_stich` (5), mit `--fernbein 1` jeweils auch
  `_nah` ohne das abgewandte Bein. Gerendert und gepackt für alle 22 Reiter-Schlüssel (tools/ruestung_packen.py kennt die
  neuen Bewegungen). render.js, modelAnim: zu Pferd mit Nahkampfwaffe beim Schlag `reiten_stich` (Speer, Lanze) oder
  `reiten_schlag`, wenn das Modell beide Lagen hat; drawModel3d nimmt die nahe Lage zur jeweiligen Bewegung
  (`${anim}_nah`). Waffenwinkel je Bild aus REIT_HIEB, zu Fuß beim Hacken aus FUSS_HACKEN (gearFrame).

## Burgen und Städte nach Landesart (ab 0.8.32)

- **Bauweisen** (tools/burg_baukasten.py `--stil`): Eine Tabelle `STILE` beschreibt je Bauweise Wand- und
  Eckmaterial, Zinnenform (eckig oder mit Pyramidenkappe), Turmform (rund oder eckig), Dach der Türme und des
  Torhauses, Bogen (Rund- oder Hufeisenbogen) und den Hauptbau im Hof. Es gibt `england` (bisher), `frankreich`
  (Kalkstein, Rundtürme mit Kegeldach aus Schiefer, runder Donjon mit Kegeldach und Holztreppe), `reich`
  (Bruchstein, Ecken aus rotem Sandstein, eckige Türme mit Schieferhelm, Bergfried neben Palas mit Arkaden und
  Satteldach), `italien` (Backstein, Tuffecken, hoher Turm und Palazzo mit Walmdach aus Rundziegeln), `sued`
  (Ocker, Pyramidenzinnen, Turm und Saalbau mit flachem Dach), `andalus` (Stampflehm, Lehmziegelecken,
  Pyramidenzinnen, Hufeisenbogen), `nord` (Backstein, Granitecken, Ziegeldächer) und `skandinavien` (Granit,
  Schindeldächer). Eckige Türme mit Dach bekommen statt des Zinnenkranzes ein Pyramidendach, die Eckquader enden
  unter der Traufe; der Wimpel sitzt auf der Spitze. Jede Bauweise rendert den Steinburg-Satz (Mauer innen/außen in
  beiden Richtungen, Mauerturm, Torhaus offen und zu, Donjon, Festungsturm) und den Stadtmauer-Satz (Mauer, vier
  Ecken, Turm, Turm mit Dach, Tortürme offen und zu), jeweils heil, im Winter und in zwei Schadensstufen (die
  geschlossenen Tore nur heil und im Winter). `--weiter 1` überspringt fertige Bilder, damit ein abgebrochener Lauf
  weitergeht. Frankreich nimmt für die Stadtmauer den englischen Satz, der schon die Mauer Philipp Augusts ist. Im Winter
  (schnee) werden Dachstoffe (Schiefer, Ziegel, Schindel, Stroh) schon ab Normale z 0,2 … 0,4 weiß, sonst blieben steile
  Helme und das Palasdach dunkel. 0.8.32 bringt die Bilder des Reichs (Steinburg und Stadtmauer), die übrigen folgen.
- **Packen** (tools/burgstil_packen.py `<assets> <stil> <kit> <render-ordner>`): wie die Steinburg zu vier Bögen
  (heil, heil_winter, schaden, schaden_winter) unter `assets/burgstile/<stil>_<kit>/`, Schatten gekürzt, dazu
  `meta.json`. `--nur-code` schreibt aus allen `meta.json` die Tabellen in `src/burgstile.js` (`BURGSTIL_BOGEN`,
  `BURGSTIL_ZELLEN`, `BURGSTIL_P5`); `src/assets.js` hängt die Bögen und Zellen an `ART_FILES` und `ZELLEN`, die
  Bögen `bsbogen_*` laden träge.
- **Im Spiel** (render.js): `burgStil(site)` wählt die Bauweise nach dem Reich des Orts (bei Spielerburg und
  Heimburgen nach dem Reich der Gegend): Frankreich und Okzitanien → frankreich; Reich, Rheinland, Österreich,
  Schweiz, Ungarn → reich; Italien, Korsika → italien; Kastilien, León, Aragón, Navarra, Portugal, Sizilien → sued;
  al-Andalus → andalus; Dänemark, Niederlande, Polen, Prußen → nord; Schweden, Norwegen → skandinavien; England,
  Wales, Schottland, Irland, Normandie, Aquitanien, Flandern → englisch. `smPick`/`sbPick` fragen erst das
  regionale Bild `bs_<stil>_<teil>` (im Schnee die Winterfassung, bei Schaden `_schaden_N`); fehlt es in der
  Bauweise, gilt das englische, lädt es noch, wartet das Teil wie bisher (`artPending` mit `bsBase`). Bögen einer
  Bauweise ohne Burg oder Stadt in Reichweite (170 Felder) werden wieder freigegeben.

## Größere Städte, Kathedralen nach Landesart, niedrige Stadtmauern (0.8.34)
- **Stadtfläche** (world.js `siteRadius`): `clear = round(cityR × 1,6)` statt × 1,15, also etwa doppelte Fläche. Die
  Schwellen in `planCity` sind mitgewachsen: ummauert ab R ≥ 17 (vorher 12), zwei Tore an den langen Seiten ab R ≥ 22
  (vorher 16, Abstand ≥ 10), Markt 4 × 3 / 6 × 4 / 8 × 5 / 10 × 6 ab R ≥ 17 / 22 / 30. Die Gassen in `genCity` beginnen
  bei −5 · ⌈(R + 3) / 5⌉ statt fest bei −25 (sonst fehlten sie im Norden und Westen großer Städte). Pfarrkirchen
  (R/5), Brunnen (R/4), Gasthäuser (1 + R/7), Schmieden (1 + R/6) und Häuser (0,62 R²) skalieren mit R. Welt mit 38 400
  statt 33 400 Gebäuden, gleiche Erzeugungszeit; die Orte rücken nicht weiter von ihrer echten Lage ab als vorher.
- **Kathedrale im Spiel** (world.js `CATHEDRAL_K` = 1,75, exportiert, auch render.js): Länge L = len × 1,75 Felder
  (vorher 1,3). `placeLandmark` versucht L, 0,86 L und 0,74 L (`placeLandmarkAt`), am Markt 28 Lagen je Seite, sonst
  im Umkreis bis max(11, 0,7 R); damit stehen alle 83 Kathedralen (vorher fehlten 8, darunter Winchester und Bourges).
  Grundfläche wx = L + 0,2 (Baustelle + 0,6), wy = 0,62 L + 0,2. `solidRects`: Langhaus L·0,96 × L·0,42 in der Mitte,
  Querhaus L·0,23 × min(wy, L·0,6) bei x − 0,16 L. `doorOf`: Querhausportal bei (x − 0,16 L, y + 0,3 L + 0,35).
- **Kathedralen-Bilder** (tools/kirchen_baukasten.py `DOM`, `geruest`, `kran`): `dom_<stil>` aus der Kirche der
  Gegend mit `dom: True` (Traufe + 2,5 m, Seitenschiffe 6,4 m, Langhaus x −10 … 10,5, Querhaus immer, x −7 … −1,6,
  2,4 m vor die Seitenschiffe, Westtürme + 3 m) und den Abwandlungen in `DOM` (normannisch zwei Westtürme mit Zeltdach
  und Vierungsturm, skandinavisch Basilika mit Querhaus, Pisa `kuppel_glatt` und `campanile: 'rund'`: frei stehender
  Rundturm, 12 m, drei Galerien, auf der Kamera-Seite neben dem Chor; Sizilien als Basilika nach Cefalù). Grundfläche
  mit Querhaus. `dom_<stil>_bau` (`bau: True`): Westtürme nur bis Traufe + 1 m mit Steinplatten oben, bei
  Giebelfassaden das Westjoch (3,5 m) ohne Dach bis Traufe − 1,6 m; `geruest` (Stangen 1,8 m, Riegel und Laufbretter
  alle 2 m auf der Vorder- und der Westseite, Streben) um den Westbau, `kran` (Tretradkran mit Ständer, Streben,
  Ausleger nach +x, Seil mit Steinblock, Laufrad aus zwei Kränzen mit Trittlatten) oben auf dem Mauerwerk.
  `pfarr_<stil>` (`PFARR`): Saal mit halber Breite 2,3 m, Traufe 6,2 m, x −4,2 … 3,8, ein Westturm (0,75 × Turmhöhe)
  mit dem Dach der Gegend; Italien und Pisa Giebelfassade mit kleinem Campanile (13 m). Zelle 1700 für `dom_*`, 900 für
  `pfarr_*`; Schlüssel ohne `kirche_`.
- **Im Spiel** (render.js `domSprite`, `cathedralRock`, `drawCathedral`): Stil aus `b.stil` (Pisa: `pisanisch`) oder
  `KIRCHE_STIL[kitRegion(b)]` (Flandern wie Rheinland), mit `scaffold`/`unfinished` die Baustelle, in al-Andalus die
  Moschee; Maßstab L / Bildlänge (0,6 … 1,4), ohne Spiegelung (Westfassade bei +x). Das gemalte York-Bild ist für
  Kathedralen abgelöst; brennende Abtei mit Gerüst (Glastonbury) bleibt `abtei_brand`, ohne Bild wie bisher gezeichnet.
  Felsen (`b.rock`) werden darunter gezeichnet und heben das Bild um 30. `churchSprite`: Kirchen ohne `big` in Städten
  (`b._town`) bekommen `pfarr_<stil>` (`kitBau`, 0,6 … 1,3); Pfarrkirchen in `genCity` sind 3,0 × 1,1 Felder (vorher
  2,0 × 1,0). Dorfkirchen bleiben Meshy-Kirchen.
- **Laden bei Bedarf**: `haus_dom_*` und `haus_pfarr_*` stehen in `LAZY` (assets.js), kommen also nicht beim Start.
  `kitWait(key)` fordert das Bild der Jahreszeit (und das Sommerbild für die Maße) an und meldet, solange es unterwegs
  ist, `{ pending: true }`; `drawCathedral`, `drawChurch` und `drawChurchFast` zeichnen dann nichts statt der
  Ersatzkirche. `kitId` fordert im Schnee das Winterbild an, wenn es noch fehlt. tools/build.mjs `packKey` legt
  `dom_<stil>*` und `pfarr_<stil>*` je Baustil in ein eigenes Paket (`baukasten_dom_<stil>`, `baukasten_pfarr_<stil>`).
- **Stadtmauern** (tools/burg_baukasten.py `SM_MAUER`, `SM_TURM`, `SM_TURM_HOCH`, `SM_TOR` = 2,8 / 4,6 / 5,8 / 5,0 m,
  vorher 5,6 / 8,4 / 10,6 / 9,4): Löcher, Brandspuren, Bresche, Schießscharten und Turmdächer passen sich der Höhe an
  (`kz`, `dh`, Kegel 3,2 m). Die Tordurchfahrt bleibt 3 m (`drawCityGateDoors` unverändert). Burgmauern (≥ 8 m) bleiben.
  In render.js die gezeichnete Ersatzmauer 20 statt 38, Türme 30/34 statt 54/62, Gerüst 18/28 statt 32/46, gezeichnete
  Tore 22 statt 30.

## Schiffe und Hafenbauten nach Landesart (0.8.34)
- **Schiffe** (tools/schiffe_baukasten.py → tools/schiffe_packen.py → `assets/schiffe/<schiff>.webp`, ein Bogen je
  Schiff mit acht Richtungen; `SCHIFFE_ZELLEN` in assets.js, `SCHIFFE_P5` in render.js, Bilder `schiff_<gegend>_<art>_d<r>`).
  Gebaut mit dem Bug bei +x und der Wasserlinie bei z = 0, um `MASS` verkleinert (0,38 bis 0,62, damit sie an die
  Liegeplätze passen) und für Richtung d um 45° · d − 90° gedreht: d ist `dirIndex` des Bugs (d = 0 Spiel +y).
  Fußpunkt = Schiffsmitte auf der Wasserlinie. Reines Magenta (Wimpel, Segelstreifen, Schilde) färbt das Spiel.
- **Seegegend** (render.js `SEE_REICH`, `seeGegend`): nach dem Reich des Ortes; ohne eigenen Ort (Flusskähne, eigene
  Kogge, Burghafen) nach dem nächsten Ort, je 8 × 8 Felder gemerkt (`seeGegendBei`). Irland und Schottland haben kein
  eigenes Handelsschiff (`schiffName` nimmt die Nef).
- **Art** (render.js `shipArt`): `b.art` vorgegeben (Seeschiffe, Flusskähne, Burghafen), sonst am Liegeplatz fest nach
  dem Ort: Burg 40 % Krieg, Stadt 25 % Krieg, Dorf 70 % Fischer, sonst 15 % Fischer. Seeschiffe (nordsee.js
  `updateSeaCogs`): vor Städten 25 % Krieg, 30 % Fischer (in Dörfern 60 %); Fischer fahren nur `turn` (18 bis 40 Felder)
  hinaus, wenden und blenden am Hafen aus. Flusskähne (fluss.js): 20 % Fischer in voller Größe, sonst Handel bei 0,72.
- **Zeichnen** (`drawShip` → `drawSchiff`): Bugwelle als Ellipse längs des Rumpfs, Schaukeln als z-Versatz, Farbe
  `b.color` (eigene Kogge, Burghafen) oder `siteColor` des Ortes. Solange das Bild lädt, nichts; fehlt es, die alte Kogge.
  Das Boot neben dem Liegeplatz und die Fischerboote im Burghafen (`drawFishingBoat`) sind Fischerboote der Gegend.
- **Hafenbauten** (tools/hafen_baukasten.py, gepackt mit tools/haus_packen.py in KIT unter `hafen_<gegend>_speicher` und
  `hafen_<gegend>_bootshaus`, Bilder laden erst bei Bedarf wie Kathedralen, `hafenWait` zeichnet bis dahin nichts).
  Speicher (world.js `genBuildings`): 1,9 × 1,15 Felder statt 1,55 × 0,65, längs zum Ufer, Vorderseite mit Luken und
  Winde; in Flandern der gemalte Backsteinspeicher. Bootshaus: je Kai eines auf 1,5 × 1,5 Feldern, 2,6 bis 3,4 Felder
  seitlich und 1 bis 2 Felder landeinwärts, auf trockenem Land ohne Weg; `wd` = Richtung vom Kai zum Liegeplatz. Das Tor
  liegt bei Nord, Atlantik und Skandinavien im Giebel (rechte Bildseite), sonst vorn; `hafenBau` spiegelt das Bild so,
  dass das Tor zum Wasser zeigt, soweit das Wasser vorn oder rechts liegt (hinten und links zeigt das Bild keine Seite).
- **Kais nach Seegegend** (tools/kai_baukasten.py, gepackt mit tools/haus_packen.py als `haus_kai_<gegend>_<teil>`, je
  mit Winterbild, laden bei Bedarf; LAZY in assets.js). Teile: `x`, `y` (Wasser vorn links / vorn rechts) mit Varianten
  `_2` (Leiter im Norden, Treppe ins Wasser im Süden) und `_3` (Poller mit Tau, Taurolle, Möwe), `ecke`, `x_rand`, `y_rand`
  (Wasser hinten: nur die Kante) und `steg_x`, `steg_y`. Bauweisen: nord Bohlwerk hinter Rammpfählen; keltisch Kantpfosten,
  Bohlen und Flechtwerk, Bruchsteinpflaster (Wood Quay); skandinavien Kasten aus liegenden Stämmen (Bryggen); atlantik
  Bruchsteinmauer mit Eichenholm und Reibpfählen; mittelmeer Quader mit vorspringenden Deckplatten, Gesims und Eisenringen;
  andalus Tuff mit Ziegelbändern. Stege: Holz auf Pfahljochen im Norden, Steinmole im Süden und am Atlantik. Die Mauer
  reicht 1,6 m bis zur Wasserlinie, ohne Schattenfänger (der Boden kommt vom Spiel); Patina 0,5, nasse Zone mit Algen an
  der Wasserlinie, eine Blende heller belichtet (`--hell`), weil fast alles senkrecht und schräg beleuchtet ist.
  `drawQuays` wählt je Feld der Hafenzone das Teil der Seegegend (`seeGegend`), die Variante fest nach dem Feld
  (`kaiVariante`, je 1/7 Leiter/Treppe und Poller); Flanderns Städte behalten die gemalte Kaimauer. Kommt ein Kaibild
  an, werden die Bodenstücke neu gezeichnet (`chunkCache.clear`). `drawBridgeSprite` zeichnet auf dem Steg am Kai
  (`pierAt`) den Steg der Gegend, solange er lädt nichts.
- **Schattenränder:** Der Schattenfänger zeichnet lange Schatten bis an den Rand der Renderzelle, die Bilder schnitten sie
  dort hart ab, dazu lag ein hauchdünner Schleier (Deckkraft 1 bis 5) über der ganzen Zelle: im Spiel dunkle Rechtecke
  neben den Häusern. `haus_packen.rand_weich` blendet halbdurchsichtige Pixel auf 48 Bildpunkte zum Rand hin weich aus
  (Gebäudekanten bis 3 Bildpunkte um alles Deckende bleiben) und löscht Deckkraft unter 6; für schon gepackte Bilder
  einmalig `tools/schatten_rand.py`.
- **Leben am Bau** (tools/leben.py, 0.8.34): Kirchen, Hafenbauten, Kais und die Burg- und Stadtmauerbaukästen wirkten
  neben den bewohnten Häusern wie frisch geliefert. `beleben` legt nach dem Bauen und vor dem Schnee eine feste
  Zufallszahl je Bau an (Sommer- und Winterbild passen zusammen) und ruft: `patina` (Material: Feuchte und Schmutz vom
  Boden oder der Wasserlinie her, Regenspuren, große Flecken, Moos und Flechten auf allem, was nach oben zeigt,
  Flechtenpunkte; je Klima nass, kalt oder trocken nach `KLIMA`), `efeu` (Ranken an den Wänden zur Kamera, suchen die
  Wand per Strahl, enden an Fenstern und Türen), `unkraut` (Gras, Ampfer, Blüten am Fuß, Büschel auf Simsen und
  Mauerkronen) und `voegel` (Tauben in der Stadt, Möwen am Hafen, Dohlen an Burgen, auf Firsten, Simsen und Zinnen, mit
  Kot darunter). Abschaltbar mit `--leben 0`. Kirchendächer bekommen halbes Moos (`moos=0.45`), sonst wirken die
  Bleidächer grün; gerade Burg- und Stadtmauerstücke wiederholen sich im Spiel Stück an Stück und bekommen nur Patina
  und etwas Gras, Türme, Tore und Donjons Efeu und Dohlen; Holzburgen ohne Efeu, der Kai nur Patina 0,5.
  `kirchen_baukasten.py`, `hafen_baukasten.py` und `burg_baukasten.py` setzen mit `--weiter 1` einen abgebrochenen Lauf
  fort.

## Witterung, Kleinkram am Boden, Ortsboden (0.8.35)
- **Witterung** (tools/leben.py `patina`): kräftigere Regenspuren (Multiplikator 0,54/0,52/0,48), größere helle und
  dunkle Flecken (0,72 … 1,10), dazu ein neunter Schritt für Putz, Lehm und Kalk: abgeplatzte Stellen zum Fuß hin
  (darunter Lehm oder bei Kalk grauer Stein, Rauschen 1,5 bei 0,575 … 0,605) und Wasserflecken von der Traufe
  (Multiplikator Ocker). Stärken je Klima in `STIL` (`platz_a`, `wasser_a`). `haus_baukasten.py` belebt jetzt auch die
  Wohnhäuser (Patina, etwas Efeu, Unkraut, keine Vögel) und setzt mit `--weiter 1` einen Lauf fort. `_einfach` prüft
  gemerkte Materialien auf Gültigkeit (nach dem Leeren der Szene zwischen zwei Häusern).
- **Kleinkram am Boden** (tools/bodenkram.py, tools/bodenkram_packen.py): Äste, Zweige, Laub (Sommer, Herbst, kahl),
  Nadelstreu (Zapfen und Zweiglein), Steine, Felsbrocken mit Moos, Grasbüschel, Blumen, Farn, Pilze, Fliegenpilze,
  Maulwurfshügel, Disteln, je Jahreszeit, im Schnee mit fleckigem Schnee nur obenauf. Etwas größer als in Wirklichkeit
  (`GROESSE`), sonst verschwinden sie im Bild. Gepackt auf zwei Bildpunkte je Weltpixel in `assets/boden/kram.webp`
  (`BODENKRAM_ZELLEN`, `BODENKRAM_P5`). `drawBodenkram` (render.js) setzt je Feld nach Gelände (Wald, Nadelwald, Wiese,
  Hügel, trocken, Fels, neben Häusern) null bis zwei Dinge an eine feste Zufallsstelle auf die Kachelhöhe, nur in
  Chunks ab halber Größe, nicht im Ortskern, nicht auf Schlamm und Klippen.
- **Ortsboden** (tools/boden_regional.py `ortsboden_*`, render.js `ortsTritt`): In Dörfern, Städten, Burghöfen und auf
  Höfen ist der Rasen zertreten: Erde mit Kieseln, Trittstellen und Grasresten, im Herbst und kahlen Winter Matsch.
  Die Maske entsteht je Chunk (gemerkt, neu, sobald Gebäude dazukommen): rings um jedes Haus nach außen auslaufend
  (1,8 Felder, Kleinzeug 0,9), auf dem Platz in der Ortsmitte, um Höfe (2,6) und Lager (2,8), in ummauerten Städten
  überall; der Rand wird mit Rauschen ausgefranst. Gilt für Wiese und Straßenfelder (unter dem Pflaster lag sonst Wiese),
  nicht im warmen Süden. In der Schichtfolge der weichen Übergänge liegt der Ortsboden über Wiese und Waldboden.
- **Kathedralen** (world.js `CATHEDRAL_K`): 1,4 Felder je Einheit `len` statt 1,75, also ein Fünftel kürzer; Bild,
  Grundfläche, Kollision, Portal und Platzsuche hängen alle daran. Bildmaßstab `L / KIT[key][0]` (etwa 0,8).
- **Schlachtleiste verschiebbar** (ui.js `battleBarPlace`, `setBattleBarPlace`, `placeBattleBar`, `dragBattleBar`):
  Klassen `at-oben | at-links | at-rechts | at-unten | at-frei` (style.css). Ziehen am Griff `.grip` oder an einer
  Stelle ohne Knopf und Kärtchen, erst ab 4 Bildpunkten, mit Zeigerfang; jedes Ziehen macht den Ort zu „frei“. Der
  Platz wird beim Zeichnen, beim Wechsel voll/klein/aus und bei Fenstergrößenänderung so begrenzt, dass die Leiste
  ganz im Bild bleibt. Die schmale Anordnung unter 1100 Bildpunkten Breite gilt nur noch für oben und unten.

## Städte nach Plan und Stadtgebäude nach Landesart (0.8.33)
- **Grundriss** (world.js `planCity`, `inCityPlan`, `cityInside`, `cityGateDir`): vor dem Straßenbau, je Stadt mit
  eigenem Zufall (`mulberry32(seed ^ strHash(id))`). Je Viertel um die Ortsmitte eine Treppe von Ecken [X, Y] (ohne
  Stufe, wenn sie in den Kreis `lim` passt, sonst zwei oder drei Stufen von mindestens drei Feldern); ein Feld mit dem
  Abstand (u, v) liegt in der Stadt, wenn für eine Stufe u ≤ X und v ≤ Y. Platz bis zum Nachbarort begrenzt `lim`. Die
  äußerste Feldreihe ist der 4-verbundene Mauerring (Ringverfolgung), Tore mitten in den Seiten, ein rechteckiger
  Markt (`P.market`, längs der langen Seite `P.longX`). Hauptstraßen von den Toren zum Markt über `cityRoute`
  (kleinste Kosten mit Abbiegestrafe 2,6, Zustand Feld × Richtung). `W._cityBlock` sperrt beim Bau der Landstraßen
  die Mauer (2) und macht die Blöcke teuer (1), damit Straßen durch Tore und über die Hauptstraßen laufen.
  `closeCityGates`: Ein Tor ohne Landstraße davor bekommt einen Weg zur nächsten Straße (≤ 18 Felder, nicht durchs
  Wasser) oder wird zugemauert.
- **Innenleben** (world.js `genCity`): Straßenart je Feld (3 Markt und Hauptstraße, 2 Gasse, 1 Mauergasse). Große
  Kirche am Markt 4,2 × 2,0 Felder (sonst 2,6 × 1,2), mit der langen Seite längs des Markts, wenn keine Kathedrale
  steht (`placeLandmark` setzt sie in Städten nach Plan zuerst an eine Seite des Markts, sonst bis 11 Felder weiter in
  der Stadt; findet sie keinen Platz, kommt die Marktkirche);
  Pfarrkirchen 2 × 1 in den Vierteln (Abstand ≥ 7, ≥ 4 Felder von der Mauer). Gassen alle fünf Felder längs der langen
  Seite (Lücken in langen Läufen, Enden bis zur nächsten Straße verlängert), Querverbindungen alle sechs bis zehn
  Felder; was nicht mit dem Markt verbunden ist, wird wieder Wiese. Häuserzeilen: an jedem Straßenfeld die vier
  Nachbarn, Füllgrad je Straßenart 0,94/0,78/0,4, die Längsseite zur Straße, höchstens 0,62 R² Häuser. Liegt die
  Straße bei +x oder +y, bekommt das Haus `face` ('x'/'y'), an Markt und Hauptstraßen zu 60 % `shop` (ohne Zufallszahl
  aus der Feldlage, damit der Rest der Stadt gleich bleibt). Mauertürme (`s.cityTowers`) an allen Außenecken, dazwischen
  etwa alle sechs Felder, nicht neben Toren.
- **Stadthäuser und Läden** (tools/haus_baukasten.py `STADT`, in `GEGENDEN` gemischt): je Gegend `stadthaus` (wo es
  passt) und `laden`. Neue Bauteile: `laden` (Liste von Ladenfronten je Seite: `klapp` mit unterem Laden als Theke auf
  Beinen und oberem als Dach, `markise` mit Bocktisch und Tuch- oder Schilfdach auf zwei Stangen, `bogen` Rund- oder
  Hufeisenbogen vom Boden mit Bogensteinen, gemauerter Theke und Tuchmarkise), `waren` (Gemüse, Obst, Südfrüchte,
  Brot, Töpferware, Tuch, Fisch, Wein, Gewürz, Käse, Salz, Leder als Körbe, Laibe, Krüge, Ballen, Kisten, Schalen,
  Räder, Blöcke), `vordach` auf Pfosten, `tuer_seite`, Fenster auf weiteren Seiten, `giebel_vorn` (Haus um 90° gedreht,
  Grundfläche getauscht), `ecken` (Eckquader abschaltbar), `bau` (eigener Bau statt des Hauses). Läden liegen immer auf
  der Bildseite links (Spiel +y). Im Spiel (render.js `kitHouse`): `b.shop` → `<gegend>_laden`; `b.face` erzwingt die
  Spiegelung (`fitTo(…, force)`), damit Tür und Laden zur Straße schauen (Straße bei +x: gespiegelt).
- **Kirchen** (tools/kirchen_baukasten.py, nutzt tools/eigen_baukasten.py und tools/burg_baukasten.py): `basilika(c)`
  baut Mittelschiff (halbe Breite 2,5 m, Traufe 9,5 m) mit Seitenschiffen unter Pultdächern (2,2 m, 5,2 m), Querhaus
  (x −5 … 0, Giebel mit Rundfenster und Tür zur Kamera), Apsis im Osten, Westfassade bei +x mit Portal; Saalkirche
  (`form: 'saal'`) ohne Seitenschiffe. Westbau `zwei` (Doppeltürme), `zwei_achteck`, `einer` (mit Turmportal; `kegel`:
  Rundgeschoss mit Steinkegel), `tuermchen`, `giebel`; Vierung `quadrat`, `achteck`, `achteck_stufen`, `kuppel` (mit vier
  Ecktürmchen); dazu Strebebögen, Bogenfries, Lisenen, Kuppelreihe, Campanile am Chor. Eigene Bauten `sizilianisch`
  (Kubus mit Zinnenband, Blendbögen, drei roten Kuppeln, Glockenturm in Geschossen) und `moschee` (Betsaal mit
  parallelen Satteldächern hinter Pyramidenzinnen, Hufeisenbögen zum Hof, Hof mit Brunnen, Minarett aus Backstein mit
  Blendbögen, Aufsatz, Kuppel und Goldkugeln), `masjid` als kleine Fassung. Zinnen beginnen genau auf der Mauerkrone
  (sonst Z-Kampf der bündigen Außenflächen). Ausgabe wie der Haus-Baukasten (`haeuser.json` mit Fußpunkt in der Mitte
  der Grundfläche, ohne Apsis-Überstand), Zelle 1400 (masjid 900), Winter über `B.schnee`; `--probe 1` baut ohne zu
  rendern. Gepackt mit tools/haus_packen.py in `KIT` (`kirche_<stil>`, `moschee`, `masjid`). Im Spiel (render.js
  `churchSprite`, `KIRCHE_STIL`, `kitBau`): große Kirchen (`b.big`, ohne Abtei, nicht in Flandern) nach Gegend, in
  al-Andalus die Moschee und für alle anderen Kirchen die kleine Moschee; sonst wie bisher die Meshy-Kirchen.

## Burgen nach Plan (0.8.33)
- **Grundriss** (world.js `planCastle`, nach `closeCityGates`, vor den Häusern): für jede Burg (`type: 'burg'`, nicht
  `ringR`, `baron`, `plotSeat`) mit eigenem Zufall `mulberry32(seed ^ strHash('bering:' + id))`, damit der übrige
  Weltzufall gleich bleibt. `s.cplan = { form, ax, ay, cut[4], kx, ky, inner[{ n, x0, y0 }], well }`, alles relativ zu
  (tx, ty). Ein Feld (dx, dy) liegt im Plan (`cpIn`), wenn |dx| ≤ ax, |dy| ≤ ay und es nicht in der abgeschnittenen
  Ecke seines Viertels liegt (q = (dx > 0) + 2 (dy > 0), `cut[q] = [cx, cy]`). Ring: Planfelder mit einem 8-Nachbarn
  außerhalb, Hof: der Rest. Formen: `rechteck` (26 %, eine Seite 4 statt 5, selten eine Ecke 2 × 2), `vieleck` (24 %,
  alle Ecken), `sporn` (26 %, zwei Ecken einer Seite 3 × 3), `unregelmaessig` (24 %). Sechs Entwürfe, Wertung
  Wasser × 3 + Straßenfelder längs der Mauer × 2; ein Entwurf zählt nur, wenn `placeCastleYard` gelingt.
- **Hof** (`placeCastleYard`): Felder zwei tief und drei breit hinter jedem Tor bleiben frei. Bergfried 4 × 4 (kx−3 …
  kx, ky−3 … ky), Wertung Abstand zum Tor − (kx + ky) · 0,3 − Straßen · 1,5; der erste, der den Hof nicht zerteilt
  (Suche von den Toren aus). Dann Rittersaal (nah am Bergfried), Kapelle (weit), Stall, Schmiede oder Unterkunft (nah am
  Tor) auf 2 × 2-Plätzen mit einem Feld Abstand; ein Platz, der den Hof zerteilt, fällt weg. Brunnen auf einem freien
  Feld nahe der Mitte. Sperren: `keepOffset` verschiebt den Bergfried, `castleYardRects` (Grundflächen der Hof-Bilder,
  `CP_HOF`) gehen in `W.keepObs` und `markWalls`.
- **Helfer** (world.js): `castlePlanOf(s, R)` (nur R = 4), `castleShape(s, R)` mit `ring`, `yard`, `inPlan`, `normal`
  (Außenrichtung eines geraden Stücks), `corner` (1 außen, −1 einspringend), `castleYard(s, R, x, y, m)` (Plan oder
  Quadrat), `castleExtent`. `wallRing` und `ringCrossings` nehmen den Plan, sonst das Quadrat.
- **Zeichnen** (render.js): `holzRing` → `planRing` (Palisadenstücke nach den Nachbarn, Ecktürme an Außenecken,
  Flankentürme in der Mitte langer Läufe, bei der Festung alle `kit.flank` Felder), `castlePieces` legt Mauerstücke
  und Ecken nach `normal`/`corner`, den Bergfried an (kx, ky), das Tor der gemalten Teile ans erste Tor;
  `castleYardParts` zeichnet die Hofgebäude als Hof-Bilder des Burgbaus (`eigen_*_hof_<stufe>`, Stufe = Burgstufe,
  geladen über `prefetchArt` wie bei den Baronen) und den Brunnen; Ruinen Schutt. Belagerung (siege.js `insideR`,
  Bresche nicht an Ecken und ihren Nachbarn, `escapePoint` mit `castleExtent`) und Mehrspieler (mpwelt.js) prüfen
  den Hof mit `castleYard`.

## Gefangenschaft, Landfrieden und Politik-Übersicht (0.8.11)
- Gefangene (gefangen.js): Heerführer (c.captor 'h:<Heer>'/'spieler'/'p:<Grafschaft>', c.heldAt, c.until, c.offer),
  Barone (b.captive), Gefährten (status 'gefangen', u.captive), der Held (G.s.captive), Kinder als Geiseln (familie.js).
- Gefangennahme: Heerführer im Kampf Heer gegen Heer (wie bisher 15 % oder bei wenig Männern, jetzt mit Halter und Kerker);
  fällt der Heerführer selbst durch einen Menschen, ist er dessen Gefangener (c.capBy, beaten). Baron: 25 %, wenn sein
  Heerzug scheitert. Gefährte: 30 %, wenn er gegen Truppen einer Partei, eines Barons oder Wegelagerer fällt. Held: 60 %
  gegen Heere, 50 % gegen Barone, 40 % gegen Streifen, 35 % gegen Wegelagerer; nicht in Belagerungen und nicht im
  Kampf zwischen Menschen.
- Lösegeld: Held 150 + 60 je Stufe + Ruhm (höchstens 2500), Gefährte 60 + 35 je Stufe, Kind 250, Baron 300 + 200 je
  Burgstufe, Heerführer 250 + 25 je Sieg (höchstens 700). Parteien zahlen für ihre Heerführer nach 12 bis 20 Tagen,
  Barone, sobald ihr Haus das Geld hat (frühestens nach 15 bis 25 Tagen). Hält ein Mensch jemanden, bietet dessen Seite
  nach 3 Tagen Lösegeld.
- Flucht, täglich gewürfelt: Grundwert (Held 5 %, Gefährte 4 %, Heerführer und Barone 3 %, bei Menschen 2 %), +0,4 % je
  Tag, −2 % bei Wegelagerern (leichter), +1,5 % in einer Festung (schwerer), höchstens 25 %. Im Mittel sitzt der Held
  etwa acht Tage.
- Austausch: Parteien tauschen Heerführer von selbst; du tauschst deinen Mann gegen einen Gefangenen der anderen Seite.
- Beziehungen: Gefangennahme durch dich −10 bei seiner Partei (Ruhm +8); zurückgeben +20 (Ruhm +5), ohne Lösegeld
  freilassen +15 (Ruhm +3), Lösegeld nehmen −3, als Geisel behalten −8 und jede Woche −2; Baron entsprechend +35/+30/−5/−25.
  Lösegeld zahlen +2 beim Halter, Kerker stürmen −15 beim Halter (Baron −25).
- Der Held im Kerker: p.dead und p.hidden, jede Tafel führt in den Kerker (außer Menü, Chronik, Hilfe, Politik); im
  Mehrspieler sehen die anderen ihn nicht (cap im Heldenstand). Frei: vor dem Tor des Ortes, nach der Flucht mit wenig Leben.
- Mehrspieler: Heerführer und Barone rechnet der Gastgeber; ein Gast schickt 'geisel' (kaufen, befreien, freilassen,
  loesegeld, tausch) und bekommt Gold und Ansehen bei sich. Der Spiegel der Heerführer trägt captor, heldAt, since, offer.
- Landfrieden (landfrieden.js): Reich, Dänemark, Schottland und Polen; England und Frankreich erst nach entschiedenem Krieg.
  Jeden Tag 1,2 % je Land, 40 bis 80 Tage (G.s.landfrieden, gemeinsam). Bruch: Angriff 1, Mitspieler-Fehde 1, Belagerung 2,
  Fehde gegen einen Baron 2, Kerker stürmen 2 Punkte; je Punkt −8 Ansehen beim König; ab 3 Punkten Krieg (Ansehen −70).
  Barone planen im Landfrieden keine Heerzüge und Fehden, Rebellen schon (Buße bis 200 Gold).
- Politik, Reiter „Übersicht“: Kriege der Heere und Belagerungen, Landfrieden, Fehden und Feinde, Bündnisse, Vasallen,
  Treueid, Eide der Mitspieler, Seiten der Barone, Gefangene mit Knöpfen.
- Treueid nach Land (war.js, OATH_BY_REALM), Heerfolge abseits der Kriegsschauplätze: 40 Mann für die Heerführer des
  Herrn (reinforceHost). Steuereintreiber je Partei (verkehr.js, TAX_CAPITALS). Keine Ziele im Mehrspieler.

## Jahreslauf und Land (0.8.12)
- Schnee und Bilder: Ändert sich das Aussehen (lookSeason, treeSeason), baut render.js Burgen, Häuser und Palisaden neu
  (castleDirty, staticDirty, partCache). Vorher nur beim Wechsel der Jahreszeit: Lag am ersten Frühlingstag noch Schnee,
  blieben die Winterbilder stehen.
- Eis (weather.js): G.s.ice wächst im Winter (nachts 1,6 %, tags 0,8 % je Stunde, bei Schnee 1,8 %), Regen −3 %, im
  Frühling −3 %, sonst sofort weg. Ab 0,5 trägt es (W.frozen): world.js lässt Wasser, das nicht Meer ist, begehen
  (Wegkosten 2,2, Tempo 0,6), Kähne und Flussfahrten ruhen, Bild 'eis' (aus wasser_winter). Beim Tauwetter gehen alle
  ans nächste Ufer. Im Mehrspieler gehört 'ice' zur gemeinsamen Welt.
- Ernte: Felder der Burg ×3 nur im Herbst (FIELD_SEASON 0/0/3/0), Getreide der Grafschaften ×4 nur im Herbst, Kornerlös der
  Barone ×4 im Herbst; Märkte: Korn kommt nur im Herbst (+8 am Tag), sonst sinkt der Vorrat langsam. Startvorrat 40 Getreide.
- Lokale Sprüche (life.js, LOCAL_SAYINGS): Gruß, Herren, Pilgerziele und Sorgen je Landstrich (en, wa, sc, ir, nd, fr, fl,
  de, dk, pl, pr); 12 % Sätze zur Jahreszeit oder zum Eis; sonst die allgemeinen Sätze je Rolle.
- Turniere (tournament.js, knightsFor): sechs Ritter aus der Gegend (Vorname nach Land, Name nach Orten im Umkreis von
  160 Feldern), zwei fahrende Ritter aus der Fremde.
- Händler der Händlerzüge fahren mit dem Handelskarren (render.js, WAGONS.handel).
- Wagen und Blide (tools/meshy_wagen.py, tools/wagen.py): Meshy (Text zu 3D, meshy-6, je Teil Form und Bemalung,
  8 Teile, etwa 240 Credits): fünf Wagenkästen, ein Rad, Gestell und Wurfarm der Blide. Meshy setzt die Räder trotz
  „ohne Räder“ an den Kasten; wagen.py schneidet sie heraus (Zylinder um die Achse, nur außen und unter dem Boden) und
  setzt vier Meshy-Räder ein, die sich drehen (4 Bilder = eine Zwölftelumdrehung, Radius 0,5 m). Die Blide: Gestell
  4,5 m hoch, Arm am Drehpunkt eingehängt (Stützbein entfernt), 12 Bilder (gespannt, Wurf, Ausschwingen, Zurückwinden).
  Kamera wie tools/sprites.py (30° von oben, 45° gedreht, 8 Richtungen), 16,68 Figureneinheiten je Meter (wie
  FIG3D_H), Wagen dreifach, Blide doppelt so groß gerendert; tools/wagen_zuschnitt.py schneidet die Zellen auf die
  gemeinsame Hülle zu (Blide zusätzlich auf drei Viertel) und schreibt assets/wagen/*.webp. render.js: WAGEN_SP
  (Zellmaße, Fußpunkt, Maßstab), gezeichnet im Maßstab der Pferde (FIG · 1,14), die Blide wie die Figuren (FIG);
  Rad-Bild nach dem gefahrenen Weg (eine Zwölftelumdrehung je 0,069 Felder), Blide-Bild nach der Zeit seit dem Wurf,
  Richtung zum belagerten Ort. Bis der Bogen geladen ist, bleibt der gezeichnete Wagen.

- **Die neuen Länder (0.8.14):** Karte 3064 × 3064 (NW-Ecke fest, Spielstände bleiben gültig; Süd 36,9°, Ost 24,3°).
  Küsten: Andalusien und Algarve, ganz Sizilien, Attika, Euböa und der Peloponnes, Chalkidike, Rigaer Bucht und Estland,
  die Kaps Nordafrikas als „Insel“ unter dem Kartenrand. 14 neue Reiche: `nl`, `se`, `no`, `at`, `ch` (Hochburgund und
  Savoyen), `hu`, `it`, `si`, `ka`, `le`, `ar`, `na`, `pt`, `an`. Wien, Dürnstein und Salzburg gehören jetzt zu `at`
  (Wien und Dürnstein den Babenbergern), Zürich und Bern zu `ch` (Bern als Markt der Zähringer). 17 Parteien
  (data.js FACTIONS, NPC_TYPES je Ritter/Fußvolk/Schützen, GROUP_TYPES je Streife und Heer, LIVERY), ALLY_DEFENSE und
  ALLY_TRADE für die Vorzüge als Verbündete (castle.js, economy.js), freie Fähren mit Holland (nl) und den Norwegern (no).
  heerfuehrer.js: 17 neue Heere mit je drei Anführern und ENEMIES; der Kaiser zieht auch in Italien (Werbung in den
  kaisertreuen Orten) und nach Sizilien (border), die Dänen nach Schweden und Norwegen. initCommanders setzt in alten
  Spielständen die Anführer neuer Parteien ein (placeHost). siege.js ATTACKER/DEFENDER_NPC, holdings.js COUNTER,
  verkehr.js TAX_CAPITALS/TAX_GUARD, war.js ALLEGIANCE/OATH_BY_REALM/LAND_NAME, landfrieden.js KINGDOMS (das Reich gilt
  auch in nl, at, ch, it), mp.js REALM_NAME, barons.js Namenspools (nl, sk, hu, it, es, an), life.js LOCAL_SAYINGS,
  tournament.js LOCAL_KNIGHTS, shiremap.js Beschriftungen. 252 Orte (am Ende von SETTLEMENTS), 71 Grafschaften
  (shires.js). save.js ergänzt fehlendes Ansehen neuer Parteien mit 0.
  Leistung: Die Welt hat jetzt 591 Orte, rund 11 700 Dorfbewohner und 800 Gruppen. updateUnits prüft Gangart und Mauern
  nur noch für Figuren im Umkreis von 90 Feldern um einen Helden, fern (über 110 Felder) stellen sich Gruppenmitglieder
  ohne Begehbarkeitsprüfung auf: Ein Simulationsschritt kostet so 6,6 ms statt 14,9 ms (vor den neuen Ländern 8,6 ms).
  Spielstart im Browser rund 18 s, JS-Speicher rund 820 MB. Die Politik-Tafel sortiert die Parteien nach Entfernung und
  klappt ferne ein.
- **Doppelter Maßstab (0.8.15):** MAP 6128, ein Feld gut 400 m (MAP_S = 2 in data.js; D_LAT halbiert, West- und Nordrand
  fest). Orte stehen an denselben Längen und Breiten, also doppelt so weit auseinander; Ortsgrößen, Häuser, Figuren,
  Flussbreiten (Seen wachsen mit), Sicht- und Kampfweiten bleiben. Mit dem Maßstab wachsen: MAP_K (4) für alle
  Reichweiten zwischen Orten, GEO_SCALE (6,4) für Küstenverwirbelung, Bergland, Wälder und Mäander, die Grenzen und
  Jagdweiten der Heerführer, die Reichweiten der Grafschaften (shires.js, shiremap.js), die Zielweiten der Streifen und
  Reisenden, der Mindestabstand der Barone zu Menschen. Höfe, Lager und Hügel gibt es doppelt so viele (MAP_AREA 24),
  auf der vierfachen Fläche also halb so dicht. SAVE_VERSION 9.
  Speicher und Rechenzeit bei vierfacher Feldzahl (37,5 Mio. Felder): Bäume, Büsche, Felsen, Schilf, Äcker und
  Mauerreste werden je Kartenstück erst beim Bedarf erzeugt (world.js chunkObjs, eigener Zufall je Stück, Puffer der
  zuletzt benutzten 6000 Stücke) statt 1,9 Mio. Objekte vorab. Die Wegsuche (astar) arbeitet in einem Ausschnitt von
  2048 × 2048 Feldern um Start und Ziel; weitere Wege führen über das Straßennetz (longPath: zum nächsten Ort am Netz,
  Dijkstra über W.roadPaths, vom Ort nahe dem Ziel weiter). Seewege der Koggen auf einem Raster von 2 × 2 Feldern,
  Übersichtskarte mit einem Bildpunkt je 2 × 2 Feldern, Licht an den Kachelecken erst beim Zeichnen (ein Byte je Ecke).
  Erhebung nach der Erzeugung in Hundertsteln (Uint8), Zusatzkosten der Wegsuche in halben Schritten (Uint8),
  Landmassen-Nummern in einem Byte; Bau- und Wasser-Eckmasken werden nach der Erzeugung verworfen. Die Erzeugung
  rechnet weiträumiges Rauschen und die Einflussfelder von Bergland und Wald auf groben Rastern (coarseGrid,
  influenceGrid), den Abstand zum Meer in zwei Durchgängen, Meer und Landmassen mit zeilenweiser Flutfüllung, Kuppen
  nur im Hügelland und die Uferabflachung nur nahe am Ufer; Straßen suchen mit hMul 0,6. Erzeugung so rund 26 s statt
  53 s. Zur Laufzeit ziehen Gruppen fern von allen Helden (über 150 Felder) ohne Feldsuche geradeaus, solange die
  Linie über Land führt, und suchen ihren Weg erst beim Näherkommen; der Fehdevergleich prüft nur benachbarte
  Rasterzellen. Die Erzeugung läuft als Generator in Abschnitten (worldSteps): Neues Spiel, Fortsetzen und das Eröffnen
  einer Mehrspielerpartie rufen prepareWorld auf, das nach jedem Abschnitt die Seite freigibt und die Ladeleiste füllt
  (Küsten, Gebirge, Flüsse, Städte, Straßen …); generateWorld holt die fertige Welt dann nur ab. Gäste und das Laden aus
  dem Menü erzeugen weiter in einem Zug. Spielstart im Browser rund 28 s (JS-Speicher rund 1 GB), ein
  Simulationsschritt rund 9,5 ms.
- **Vierfacher Maßstab, nur noch Desktop (0.8.41):** MAP 12256, ein Feld gut 200 m (MAP_S = 4, MAP_K 8, MAP_AREA 48,
  GEO_SCALE 12,8, SAVE_VERSION 11). Orte stehen weiter an ihren Längen und Breiten, die Wege dazwischen sind doppelt so
  lang wie in 0.8.40. Die Karte hat 150 Mio. Felder; jede Feldkarte (tiles, elev, sea, landId, block …) ist 143 MB groß,
  zusammen gut 2,1 GB Typed Arrays. Deshalb gibt es das Spiel nur noch als Desktop-Anwendung: desktop/main.js setzt
  `--max-old-space-size=4096`, ein Browser-Tab hätte je nach Rechner weniger. Messung (Chromium ohne Grafikkarte,
  4 Kerne): Start 84 s, Speicher-Spitze 3,3 GB (0.8.40: 31 s, 2,25 GB), Simulationsschritt 11–13 ms.
  Angepasst: Eckhöhen (vh) als Float16Array (Electron 45), halber Speicher (287 statt 574 MB). Übersichtskarte und
  Seewege der Koggen auf einem Raster von ceil(N / 3100) Feldern (4 × 4), Rasterschlüssel der Nachbarsuche (units.js,
  render.js) mit 32768 statt 8192 Zeilen, Suchradien und Länge der Küstenfahrten in nordsee.js mit MAP_S.
  Gruppen auf Wegen über ROAD_FAR (40 · MAP_S Felder) ziehen über das Straßennetz (findPath mit roads → longPath): Die
  freie Feldsuche zu einem Ort bis 600 Felder weit kostete im Schnitt 28 000 Schritte, jede siebte scheiterte an der
  Obergrenze von 90 000 (20 s Spiel: 14 Mio. Suchschritte, Simulationsschritt 24 ms). Über die Straßen sind es noch
  0,4 Mio. ohne Fehlschlag; longPath sucht die Straßenfolge jetzt mit einem Heap statt linear.
  Zeit der Erzeugungsschritte (84 s gesamt): Gebirge und Wälder 11 s, Straßen 16 s, Lager und Wegrand 9 s, Höhen 11 s,
  der Rest verteilt sich (Küsten vor dem ersten Abschnitt, Bäume und Mauern danach, Grafschaften beim Start).
  Auf der Karte ziehen doppelt so viele Gruppen umher wie in 0.8.40 (gut 3000, Anzahl mit MAP_K); der Spielstand ist
  rund 6 MB groß und passt nicht mehr in den Browser-Speicher (localStorage, etwa 5 MB), die Desktop-Anwendung schreibt
  ihn als Datei (Speichern 34 ms). Laden und „Neues Spiel“ aus dem laufenden Spiel starten die Seite neu (main.js
  restartTo, Merker in sessionStorage): Sonst lägen zwei Welten zugleich im Speicher, und das Laden liefe ohne
  Ladeleiste in einem Zug. Nach dem Neustart setzt das Spiel wie „Fortsetzen“ mit Ladeleiste fort oder zeigt das
  Startmenü ohne Vorspann; vor dem Neustart ist G.started aus, damit das Speichern beim Verbergen der Seite den
  geladenen Stand nicht überschreibt. In der Desktop-Anwendung (Electron unter Xvfb): Start 70 s, Laden 76 s.

## Herren, Feste, Fehden, Acht und Bann, Wappen 1194 (0.8.42)

- **Herrschaften 1194 (herrschaften.js, herrschaften_daten.js):** Gebiete der Karte 1194 (tools/herrschaften1194) als
  Ebene der großen Karte mit Färbung nach Zoom, Reich, Grafschaft oder Besitz. Jede Grafschaft und jedes Hochstift hat
  einen Ort (137 neue, Spielstand-Version 12); Gegend, Partei und Waren kommen aus der Umgebung.
- **Herren (herren.js, herren_namen.js):** Ids `g:<gebiet>` (weltlich, Graf oder Sheriff) und `b:<ort>` (Bischof, Abt).
  Fern von den Helden nur gerechnet (G.s.herren: Lage, Ziel, Aufenthalt, Generation, Nachfolgerhaus), nah als Gruppe
  mit Gefolge (herrMaterialize). Namen regional, 105 historische Amtsinhaber (HN_FIX). Fällt ein Herr, folgt nach einem
  Monat ein Nachfolger; aus einem neuen Haus mit neuem Wappen.
- **Feste und eigene Turniere (feste.js, tournament.js):** FEST_ARTEN hausfest und hoftag, TJ_AUSRICHTEN klein und
  gross; geladene Herren reiten über G.herrenEinladen zum Ort und bleiben bis zum Morgen danach.
- **Turnierlisten (tjListe):** Herren aus der Gegend (G.herrenTurnierRitter, Stadt 4, sonst 3, Umkreis 380 Felder) plus
  Ritter der Gegend bis 8. Jeder Gang zählt (G.herrenTurnierGang): Verlierer Ehre −2 (aus dem Sattel −3), Sieger +2;
  zwischen zwei Herren Beziehung −10 (−18); besiegt der Held einen Herrn, dessen Haltung zum Helden −8 (−15).
  Turniere ohne den Helden werden als Baum ausgewürfelt (finishUnseen).
- **Fehden (fehden.js):** Beziehungen G.s.hRel ('a|b' als Abweichung von der Grundhaltung: gleiche Partei +10,
  Rivalen −15), G.s.hHeld, Fehden G.s.hFehden [{a, b, seit, vonHeld}] (b = 'held' für den Spieler). Täglich
  (dailyFehden): Abklingen; Fehde unter Nachbarn (Sitze bis 700 Felder) zu 12 %, wenn die Beziehung unter −45 liegt;
  unter Landfrieden nur ab −75, dann folgt die Acht. Gegen den Helden ab −60 zu 10 %. In der Fehde Raubzüge (30 %, bei
  4 % davon Kirchengut, dann Bann), Sühne nach 8 Tagen zu 7 %. Vogelfreie tun zu 4 % Buße oder werden zu 4 %
  erschlagen. Acht 60 Tage, Bann 90 (für den Helden 135).
- **Kampf:** groupsFeud lässt Gefolge in Fehde aufeinander los; groupHostile fragt G.herrFeindHeld (Fehde mit dem
  Helden; in der Acht die Herren jenes Reichs und Königsleute ohne Auftrag, Heer, Belagerung; im Bann alle weltlichen
  Herren). provokeGroup kostet bei Vogelfreien und Fehdegegnern kein Ansehen. herrFallen meldet, ob der Held den Herrn
  erschlug (o.kampf 'held' oder 'npc'); Kopfgeld 150 Gold, Ruhm 6, Ansehen beim König +6.
- **Sühne:** Fehde mit dem Helden für FH_SUEHNE (300) je nach Haltung, Acht bei Graf oder Sheriff des Reichs (450),
  Bann als Buße bei Bischof oder Abt (250). Knöpfe in der Begegnung (herrenFehdeDialog) und in der Politik-Übersicht.
- **Wappen (wappen.js, wappen1194_daten.js, heraldry.js):** 105 Wappen aus Siegeln und frühen Wappenrollen
  (tools/wappen1194, Erzeuger daten.mjs mit Prüfung des Wortschatzes), `sicher` 1 belegt, 0 zugeschrieben. Ohne
  Überlieferung ein Wappen nach der Farbregel (Metall auf Farbe), aus dem Schlüssel des Herrn gewürfelt. Heraldry.js
  kennt jetzt Tinkturen (TINKTUREN), Heroldsbilder (TEIL: Balken, Pfahl, Schrägbalken, Sparren, Kreuz, Schildhaupt,
  geteilt, gespalten, geviert, geschacht, gerautet, Feh, Bord u. a.) und mehrere Bilder (n 1, 2, 3, 6, chargeSpots).
  Schild, Schabracke und Wappenrock zeichnen Heroldsbild und Bilder (drawTeilRect), Zwischenspeicher nach armsKey.
  Blasonierung auf Deutsch (wappenText). Bischöfe und Äbte führen keins.
- **Held im Kampf (render.js):** LEAN3D neigt die Figur bei Schlag, Hacken, Wuchthieb, Stich und Schildstoß um den
  Fußpunkt (beim Ausholen leicht zurück); zur Kamera hin oder weg wird sie leicht gestaucht. CAPE_KAMPF: Im Kampf trägt
  der Held den gemalten Umhang des Stehens, an der Hüfte verankert (Hüftpunkt der Bewegung minus Hüftpunkt im Stehen);
  von vorn und von der Seite nur die hintere Ebene, von hinten beide. Beim Hieb und Stich vom Pferd (CAPE_REITKAMPF)
  ebenso mit dem Umhang des Reitens. Beim Fallen und Sterben kein Umhang.
- **Abteien:** Kräutergarten mit 12 Beeten um den Brunnen, Gemüsebeete, Obstgarten; 10 Mönche (Kathedralkloster 14),
  die pflücken, jäten und morgens und abends in der Kirche beten.

## Waffen in der Faust (0.8.43)

Bis 0.8.42 hing die Waffe am Handgelenkpunkt der Bögen (RightHand) und bekam ihren Winkel aus einer Tabelle je Bewegung
(weaponAngle, REIT_HIEB, FUSS_HACKEN). Sie lag darum oft neben der Hand, zeigte quer zum Arm oder stand senkrecht, wenn
der Arm schon unten war. Jetzt wird die Hand selbst gemessen:

- **Messen:** `tools/sprites.py --griffe <json>` rendert nichts, sondern schreibt je Bild für beide Hände Handgelenk,
  Handfläche (0,08 m entlang Y des Handknochens) und die drei Achsen des Knochens ins Bild projiziert, dazu die Tiefe von
  Handfläche und Klingenmitte gegenüber der Körpermitte (Mitte zwischen Hüfte und Hals). Am Meshy-Skelett ohne Finger
  läuft Y entlang der Hand, Z kommt aus dem Daumen (die Richtung der Klinge), X ist die Normale der Handfläche.
  `tools/griffe_messen.py <ordner>` misst so die sechs Grundkörper (Held, Ritterin, Soldat, Jäger, Bauer, Handwerker) mit
  denselben Bildzahlen und Schnittbereichen wie beim Rendern, dazu Reiten und Kampf zu Pferd. Rüstungen und Trachten
  übertragen die Bewegungen richtungstreu (`--koerper`), ihre Hände liegen gleich.
- **Packen:** `tools/griffe_packen.py <ordner>` schreibt `src/griffe_daten.js` (GRIFFE, rund 63 KB): je Körper, Bewegung,
  Richtung und Bild Versatz Handgelenk → Faust, Klingenrichtung im Bild (Länge 100 = quer zum Blick, kürzer =
  zur Kamera hin oder weg) und die beiden Tiefen. Wo die Meshy-Bewegung mit leerer Hand aufgenommen ist, kippt KIPP die
  Klinge je Bild um die Querachse der Hand zum Unterarm hin (0° = Daumen, 90° = Verlängerung der Hand, 135° = nach vorn
  unten): Hacken nach dem Schlag, Stoß vom Pferd. Die Projektion ist linear, darum reicht die Mischung der beiden
  gemessenen Achsen im Bild.
- **Zeichnen:** `gripOf` in render.js sucht den Körper über den Schlüssel (`held_*` → held, sonst Teil vor dem ersten `_`)
  und skaliert auf FIG3D_H. Die Waffe wird an der Faust in Klingenrichtung gedreht, auf die gemessene Länge gestaucht und
  bei Bedarf gespiegelt (Schneide unten); liegt die Summe der beiden Tiefen hinter der Körpermitte, kommt sie vor dem Körper
  dran, sonst danach. Darüber eine kleine Faust in der Farbe der Hand aus dem Bogen (Mittel der helleren Hälfte eines
  3 × 3-Flecks, je Bogen zwischengespeichert), nur in der Nähe (Stufe 0 und 1). Werkzeuge der Dorfleute ebenso.
  In der kleinen Stufe 2 (drawFigureSmall) dieselben Griffe ohne Faust. Bögen, Armbrüste, Schleudern und die Kriegslanze
  behalten ihre eigene Haltung; Figuren ohne Messung den alten Weg.
- **Prüfen:** Probebilder je Bewegung, Richtung und Bild mit eingeblendeten Achsen, bis jede Waffe in jeder Phase
  dem Unterarm folgt.

## Lehnswesen, Heerfolge, Versorgung und Sold (0.8.43)

Ziel: Die Herren der Karte 1194 sind die Mächte im Land. Sie halten Land, leben von seinen Abgaben, halten davon eine
kleine Hausmacht, folgen ihrem König in den Krieg und mehren ihre Macht durch Fehde, Heirat und Bündnis. Kein Graf
kann aus eigener Kraft ein großes Heer führen; große Heere bringen nur Könige und Bündnisse auf, und nur eine Weile.
Die sechs Barone entfallen: Jeder Herr ist jetzt einer. Spielstände älterer Fassungen passen nicht (Version 13).

### Begriffe

- **Herrscher** (war.js ALLEGIANCE: König Richard, Prinz Johann, König Philipp, Kaiser Heinrich …): oberster Lehnsherr
  seiner Partei. Er hält das Krongut, führt seine drei Heerführer (heerfuehrer.js) und ruft seine Vasallen.
- **Herr** (herren.js): Graf, Herzog, Herr, Bischof oder Abt. Vasall des Herrschers seiner Partei (`l.partei`, aus dem
  Sitz; Bischöfe tragen weiter die Farbe der Kirche, folgen aber dem Herrscher ihres Landes). Sheriffs sind Beamte des
  Königs: Das Land ihrer Grafschaft ist Krongut, sie führen dessen Aufgebot.
- **Halter** eines Ortes: ein Herr (`g:…`, `b:…`), eine Partei (Krongut, Kirchengut, Gildestadt; Schlüssel wie bisher
  der Burgbesitz), du (`spieler`) oder ein Mitspieler (`p:<Sitz>`). Der Halter bekommt die Abgaben des Ortes.
- **Burgbezirk** (shires.js, bisher „Grafschaft“ genannt): eine Burg mit den Orten ringsum. Wer die Burg nimmt, nimmt die
  Orte des Bezirks, die ihr bisheriger Halter hielt. Die Burgbezirke bleiben die Einheit für Krieg und Eroberung.
- **Lehen** (Gebiet der Karte 1194): Am Anfang hält jeder weltliche oder geistliche Herr die Orte seines Gebiets
  (auch weiterer Gebiete, wenn er mehrere hat); die Orte der Krongebiete hält die Partei des Ortes.

### Stufe A – Land und Lehen

- `lehen.js`: Halter je Ort (`G.s.lehen.orte`, nur Abweichungen vom Anfang), Lehnsherr je Herr, Herrscher je Partei
  und Land, Abgaben, Hausmacht, Schatz, Schwierigkeitsgrade.
- **Einkommen** eines Herrn je Tag: Abgaben seiner Orte (Burg 10, Stadt 15, Markt 8, Abtei und Halle 6, Dorf 3) mal
  Schwierigkeit. **Hausmacht**: Ritter und Knechte, Sold im Mittel 0,8 Gold je Mann und Tag; er wirbt, solange Einkommen
  und Schatz reichen, und kann er nicht zahlen, laufen Leute fort. Ein Graf hält so eine Handvoll bis ein Dutzend
  Mann, die größten Herren um 40; große Heere führen nur die Heerführer der Herrscher.
- **Schwierigkeit** (leicht, mittel, schwer, meisterlich) zusätzlich zu den vier Farben (wesen.js): Die Farbe sagt,
  *was* ein Herr will (Rot greift an, Gelb sucht Feste und Bündnisse, Grün hält Treue und baut, Blau rechnet und wartet),
  der Grad, *wie gut* er es kann: Einkommen, wie oft er das Klügste wählt, wie früh er dir grollt und Fehde ansagt,
  wie stark seine Leute sind, wie treu die Vasallen ihrem Herrscher folgen.
- **Barone entfallen**: ihre sechs erfundenen Burgen, die Liste in der Lobby und der Reiter „Barone“. Was an ihnen hing,
  geht an die Herren: Fehde mit dir, Heirat, Verlobung und Pfand eines Kindes, Gefangenschaft und Lösegeld, Gesandte,
  Geschenke, Bündnis und Frieden, Hilfe verbündeter Herren bei deinen Belagerungen, Belagerung ihrer Burgen.
- Reiter **„Herren und Lehen“** auf der großen Karte: je Herrscher seine Vasallen mit Land, Hausmacht, Haltung zu dir
  und (wenn bekannt) ihrer Farbe; die Ebene „Besitz“ färbt das Land nach den Haltern.

### Stufe B – Versorgung und Sold

- **Lehnszins:** Jeder Vasall zahlt seinem Herrscher 12 % seines Einkommens (`LH_ZINS`), ein Herr, der einem anderen
  Herrn untertan ist (Afterlehen, Stufe D), diesem 15 % (`LH_AFTERZINS`) und dem Herrscher nichts. Wer sich erhoben hat
  oder Zinsfreiheit erstritten hat (`k.zinsfrei`), zahlt nicht.
- **Kronkasse** (`G.s.lehen.krone[Heer]`): Krongut, Zins und ein Grundbetrag aus Zöllen, Münze und Gericht (26 am Tag).
  Daraus bekommen die drei Heerführer Sold (0,25 Gold je Mann und Tag) und Handgeld (1 Gold je neuem Mann). Ist die
  Kasse leer (`pleite`), wirbt niemand mehr, und die Leute laufen fort.
- **Heerzug:** Verpflegung 0,35 Gold je Mann und Tag zum Sold, unterwegs Verluste (im Winter mehr). Wer einen Schatz
  hat, nimmt für einen Zug Söldner dazu (3 Gold Handgeld je Mann, doppelter Sold).
- **Hausmacht** gemessen: im Mittel etwa 6 Mann je Herr, die größten um 40. Ein Graf führt also nie ein großes Heer; er
  wächst über Land, Heirat, Bündnisse und Afterlehen (Stufe D).

### Stufe C – Heerfolge (heerfolge.js)

- **Heerbann:** Zieht ein Heerführer gegen eine Burg oder belagert der Feind das Land, ruft der Herrscher seine
  Vasallen in Reichweite. Wer folgt, schickt einen Teil seiner Hausmacht 40 Tage (`HF_TAGE`) ohne Sold zu einem
  Heerführer; eine volle Kronkasse kauft noch 20 Tage dazu. Frühestens 30 Tage nach dem letzten Heerbann ein neuer.
  Wer im Aufstand steht, selbst auf einem Heerzug ist oder weniger als 4 Mann hat, wird nicht gerufen.
- **Wer nicht folgt**, dem wird es angemerkt (`k.trotz`); das nährt den Aufstand (Stufe D).
- **Heerbann gegen Rebellen** (`heerbannAufstand`): Erhebt sich ein Herr, ruft der Herrscher seine übrigen Vasallen
  zum nächsten Heerführer; der Heerbann läuft weiter, solange der Aufstand dauert.
- **Der Held** ist frei, bis er einen Treueid schwört. Danach lädt ihn sein Herrscher (`G.s.ladung`): mit genug Männern
  beim Heerführer antreten (6 Tage im Feld), Schildgeld zahlen (8 Gold je geschuldetem Mann) oder ausbleiben. Dreimal
  ausgeblieben, und der Herrscher entzieht ihm seine Huld (Eid erlischt). Jeder geleistete Dienst zählt
  (`G.s.lehnsDienste`) und macht eine Belehnung wahrscheinlicher (Stufe D).
- **Der Held als Lehnsherr:** Seine Vasallen schicken auf seinen Ruf 40 Tage Männer in sein Banner, ohne Sold, danach
  kehren sie heim. Im Mehrspieler folgt jeder dem Herrscher, dem er selbst geschworen hat.

### Stufe D – Politik der Herren (haeuser.js)

Der Gastgeber rechnet alles; neuer Stand in `G.s.lehen` (gemeinsame Welt): `oben` (Afterlehen: Vasall → Herr), `ehe`
(`'a|b'` → Tag und Geschlechterfolge beider Häuser), `bund` (`'a|b'` → bis Tag), `erbe` (wer was geerbt hat) und
`lage` (die letzten 60 Nachrichten). Je Herr dazu `aufstand`, `zug` und `zinsfrei` in seiner Kasse, im Herrenstand
`vakant` (Sitz bleibt bis zu diesem Tag leer) und `aus` (Haus erloschen).

- **Fehde mit Heerzügen:** Liegen zwei Herren in Fehde (fehden.js), zieht jede Seite mit einer Chance von 6 % am Tag
  (mehr bei Rot, ein Drittel unter Landfrieden) mit ihrer Hausmacht gegen einen Ort des Gegners; Pause 10 Tage nach
  jedem Zug, mindestens 6 Mann. Kluge Herren wählen ein Ziel, das sie nehmen können. Mit ziehen: Aftervasallen
  (40 % ihrer Leute), Verbündete (30 %) und Verschwägerte (25 %). Verteidigung = (Besatzung × Mauer + Helfer + 3) ×
  Zufall; Mauern: Burg 2,2, Stadt 1,8, Halle 1,4, Abtei 1,1, Markt 1, Dorf 0,8. Seit 0.8.45 wählt der Rat der Herren
  Zeitpunkt und Ziel (die Zufallszüge entfallen); am Sitz gelten Mauer × (1,4 + 0,15 je Mauerstufe) und statt 3 dann
  4 + 2 × Stufe Burgmannen und Bürger.
  - Sieg: Der Ort geht an den Sieger (bei einer Burg ihr Bezirk); fällt der Sitz, wird der Verlierer gegen Lösegeld
    sein Aftervasall (deine eigenen Vasallen nicht).
  - Niederlage: 25 bis 45 % Verluste, 8 % Gefahr, gefangen und ausgelöst zu werden.
- **Ehrgeiz** (bis 0.8.44; seit 0.8.45 im Rat der Herren, siehe dort): Herren mit mindestens 6 Mann suchen täglich
  mit kleiner Chance (Gier der Farbe × Klugheit) einen schwächeren Nachbarn (bis 720 Felder, Verhältnis unter 15) und
  sagen ihm die Fehde an.
- **Heirat:** Wöchentlich verheiraten sich Häuser (höchstens zwei Bande je Haus), Verhältnis +30. Verschwägerte stehen
  einander in Fehden bei und erben, wenn ein Haus ausstirbt.
- **Bündnis** (bis 0.8.44; seit 0.8.45 im Rat der Herren): Wer in Fehde liegt, sucht wöchentlich einen Freund
  (Verhältnis ab 10), der dem Feind nicht wohlgesonnen ist; das Bündnis gilt 180 Tage.
- **Afterlehen:** Schwache Herren stellen sich unter den Schutz eines doppelt so starken Nachbarn ihrer Partei
  (Verhältnis ab 5; seit 0.8.45 im Rat der Herren). Sie lösen sich mit 1,5 % am Tag, wenn das Verhältnis unter −20 fällt oder sie stärker geworden
  sind (Rote eher), und sagen dann in der Hälfte der Fälle die Fehde an.
- **Erbe** (`hsErbfall`, beim Tod eines Herrn; Grafen sterben auch ohne Kampf, etwa 1 zu 1200 am Tag):
  1. Mit 72 % erbt ein Kind, das Haus geht weiter.
  2. Sonst erbst du, wenn dein Ehegatte aus diesem Haus stammt oder ein Kind von dir mit ihm verlobt ist: Sitz und Orte,
     60 % des Schatzes, seine Aftervasallen; ohne Eid auf seinen Herrscher kostet das Ansehen.
  3. Sonst erbt ein verschwägertes Haus oder sein Lehnsherr; der Sitz bleibt 45 Tage leer, dann kehrt ein jüngerer Sohn
     als Vasall des Erben zurück.
  4. Sonst fällt das Lehen an die Krone (Heimfall), der Schatz in die Kronkasse; nach 40 bis 70 Tagen vergibt der
     Herrscher es neu.
- **Belehnung des Helden** (`hsBelehnung`): Beim Heimfall gibt der Herrscher das Lehen dir, wenn du ihm geschworen,
  ihm mindestens einmal gedient, nicht zweimal versäumt und seit 150 Tagen kein Lehen bekommen hast; Chance 20 % + 10 %
  je Dienst, höchstens 60 %. Ruhm +10. Orte, die du außerhalb deiner Burgbezirke hältst, bringen ihre Abgaben in deine
  Tagesbilanz („Abgaben deiner Lehen“).
- **Aufstand:** Täglich kleine Chance je Herr, größer mit Trotz (versäumter Heerbann), leerer Kronkasse und roter Farbe,
  halb so groß unter Landfrieden; kluge Herren warten, bis die Krone schwach ist. Freunde des Rebellen schließen sich an,
  und gibt es einen Gegenkönig im Land, rufen sie ihn an. Der Herrscher ruft den Heerbann (Stufe C). Nach 12 Tagen
  entscheidet es sich mit 7 % am Tag nach Macht (Heerführer und Aufgebot gegen Rebellen):
  - Die Krone siegt: Buße, ein Ort verloren, 40 % seiner Leute dahin.
  - Die Rebellen siegen mit einem Gegenkönig: Sie wechseln mit ihrem Land die Partei.
  - Sonst ein Vergleich: vier Jahre (96 Tage) ohne Zins.
  - Nimmst du die Burg eines Rebellen und hast dem Herrscher geschworen, dankt er dir mit Gold, Ansehen, Ruhm +8 und
    einem Dienst.
- **Anzeige:** In der Herren-Tafel steht unter jedem Herrn sein Haus (Ehen, Bündnisse, Lehnsherr, Aftervasallen,
  Aufstand, Heerzug), darunter der Abschnitt „Lage im Land“ mit den Nachrichten, die dich erreichen (aus deinem Reich
  oder von Herren, die du kennst). Die Audienz zeigt das Haus ebenfalls; das Lexikon erklärt es unter „Häuser der Herren“.
- **Mehrspieler:** Alles rechnet der Gastgeber. Im gemeinsamen Stand heißt jeder Mensch `p:<Sitz>`, auch der
  Gastgeber (`shireHalterWechsel` übersetzt `spieler`). Seit 0.8.44 erben und werden belehnt auch die Gäste, siehe
  „Politik der Herren im Mehrspieler“.
- **Speichern:** Die Figur eines leibhaftigen Herrn steht nicht mehr im Herrenstand (`HERR_LEAD` in herren.js); vorher
  scheiterte jedes Speichern still an einem Zirkelbezug, solange ein Herr in der Nähe war (seit 0.8.42).
- **Messung** (60 Tage, Einzelspiel, mittel): 4 Fehden mit Heerzug, 1 Ort genommen, 11 Hochzeiten, 3 Todesfälle,
  2 Häuser ohne Erben, 3 Aufstände (2 niedergeworfen), 3 Lehen neu vergeben; rund 2 bis 3 ms je Tag.

## Politik der Herren im Mehrspieler (0.8.44)

Bis 0.8.43 rechneten Herren, Fehden, Diplomatie, Lehen und Häuser nur beim Gastgeber; Gäste sahen die Herren kaum und
konnten nicht mit ihnen verhandeln. Jetzt gilt die Politik für alle Menschen gleich.

**Wer was rechnet.**
- *Gastgeber (Welt der Herren):* `G.s.herren` (Ort, Leben, Nachfolger, Ehre, Acht, Bann, Gefangenschaft, Gast,
  `vakant`, `aus`), `hRel` (Herr zu Herr), `hFehden` (nur noch Fehden unter Herren) und die Lehen (`G.s.lehen` mit
  Kassen, Häusern, Afterlehen, Aufständen, Aufgebot).
- *Jeder Mensch für sich (eigener Stand, beim Gast in seinem Spielstand, `mpsave.js`):* `hHeld` (sein Verhältnis zu
  den Herren), `hPol` (Bund, Vasall, Geschenke, Angebote, Heerzüge der Herren gegen ihn), `heldFehden` (neu: seine
  Fehden mit Herren, vorher in `hFehden` mit `b: 'held'`; alte Stände werden umgezogen), `acht`, `bann`, `herrenMet`.

**Abgleich (`mpherren.js`).**
- `herren`: alle 4 Sekunden, wenn sich etwas geändert hat (sonst alle 20), vom Gastgeber an die Gäste; ohne die Gruppe
  eines Herrn (die lebt beim Gastgeber, die Gäste sehen sie als Spiegel mit `herrId` und können ihn ansprechen). Gleich
  beim Beitritt und nach einem Wechsel des Gastgebers.
- `herrKunde`: Nachrichten aus der Welt der Herren (Fehden, Acht, Bann, Tod, Erbe, Hochzeiten, Lage im Land). Jeder
  hört, was ihn angeht (Herren, die er kennt, oder deren Sitz nahe ist).
- `herrKundeDir`: Nachricht an einen Menschen (sein Gefangener entkommt, bietet Lösegeld, sein Vasall wird
  überfallen), wenn nötig mit einer Änderung seines Verhältnisses zum Herrn.
- Befehl `herrWelt`: Was ein Gast an der Welt ändert, prüft und wendet der Gastgeber an: Gold und Männer in der Kasse
  eines Herrn (Geschenke, Sühne, Lösegeld, Tribut, Plünderung, Heerfolge), Ehre, Acht, Bann, ein bezwungener Rebell.
  Kasse und Ehre ändert der Gast gleich auch bei sich.
- Befehl `herrFang`: Ein Gast nimmt einen Herrn gefangen (die Haft steht beim Herrn, `captive`, nicht mehr in `hPol`).
- Bericht im Gruß (`da`, alle 2 Sekunden, `herrPolBericht`): Vasallen, Verbündete, Fehden, Acht, Bann, Ehe und verlobte
  Kinder, Treueid und Dienste (`lehnsDienste`, `lehnsVersaeumt`, `lehnsGnade`). Der Gastgeber legt ihn in
  `G.s.lehen.mensch[Sitz]` (mit der Welt an alle).
- `herrGefallen`: Erschlägt ein Gast einen Herrn (der letzte Schlag, `unitDown` merkt sich den Täter), rechnet der
  Gastgeber nur die Welt (Fehden der Herren, Nachfolger); der Gast trägt Kopfgeld, Ruhm, Ansehen oder den Bann der
  Kirche, mit Acht und Bann des Herrn, wie sie im Augenblick seines Todes waren.
- `herrGnade`: Erbe, Belehnung und Dank des Herrschers für einen Gast (siehe unten).

**Was die Gäste jetzt können.** Geschenke, Feste, Fehde ansagen, Sühne zahlen, Angebote annehmen, Bündnisse, Lehnseid
nehmen (Burg eines Herrn erobern), Tribut ihrer Vasallen, Vasallen rufen (die Männer fehlen dem Herrn beim Gastgeber),
Gesandtschaften (ohne Kutsche auf der Straße: die Reise läuft nach Tagen, etwa 150 Felder am Tag, mit denselben
Überfällen und demselben Empfang), Gefangene nehmen, freilassen und auslösen.

**Herren gegen alle Menschen.** Die Gefolge greifen jeden Menschen an, der mit ihrem Herrn in Fehde liegt, in der Acht
seines Reichs oder im Bann steht (`mpwelt.js worldFoe` mit `herrFeindMensch`, nach dem Bericht). Heerzüge eines Herrn
gegen die Burg eines Gastes laufen über `heimBelagerung` (Belagerung mit dem Heer des Herrn, Plünderung und Abwehr
gehen an die Kasse des Herrn und an das Verhältnis des Gastes). Belagert ein Gast die Burg eines Herrn, ziehen seine
Verbündeten mit; fällt sie, wird der Herr sein Vasall (`herrErobert`). Die Häuser (`haeuser.js`) schonen die Vasallen
aller Menschen (`herrMenschVasall`): Sie werden nicht angegriffen, nicht Aftervasallen anderer, erheben sich nicht.

**Erbe und Lehen für alle.** Stirbt ein Herr ohne Erben, erbt zuerst ein Mensch, dessen Ehegatte aus dem Haus stammt
oder dessen Kind damit verlobt ist (du zuerst, dann die Gäste, die gerade da sind). Beim Heimfall belehnt der
Herrscher den treuesten Menschen, der ihm geschworen hat (die meisten Dienste). Der Gastgeber vergibt die Orte (Halter
`p:<Sitz>`), der Erbe nimmt die Burgen mit Burgbezirk selbst in Besitz (`erbeHolding`, die Grafschaft meldet er wie
nach einer Eroberung) und bekommt Gold, Ruhm und die Aftervasallen. Bezwingt ein Gast einen Rebellen, beendet der
Gastgeber den Aufstand und schickt ihm den Dank seines Herrschers.

**Probe** (`mp_herren.cjs`, zwei Spieler): Stand und Orte der Herren beim Gast, Fehde unter Herren mit Nachricht, Tod,
Gefangener des Gastes, Kasse über `herrWelt`, Begegnung mit dem Spiegel, Geschenk, Fehde, Angriff des Gefolges auf den
Gast, Frieden, Vasall, Herrentod durch den Gast, Erbe, Belehnung, Dank, Vasallen rufen, Gesandtschaft, alte Stände.

## Rat der Herren (0.8.45)

Bis 0.8.44 handelten die Grafen nach Zufall: Fehden begannen selten, Heerzüge zogen fast nie (Söldner zählten nicht,
die Mauern waren zu stark), Gold wurde gehortet, Bündnisse unter Nachbarn derselben Partei scheiterten an einer zu
hohen Schwelle, und Frieden kam als Würfelwurf. Jetzt hält jeder Graf alle vier Tage Rat (`herrsinn.js`, verteilt nach
seiner Kennung, also etwa 22 Grafen am Tag) und wählt nach seiner Lage und seiner Farbe (`wesen.js`).

**Lagebild** (`snBild`, je Tag gemerkt): Macht (Hausmacht und Vasallen, `hsMacht`), Beistand (30 % der Leute daheim
bei Verwandten, Verbündeten und Lehnsherr), Bedrohung (Macht der Nachbarn in Fehde voll, mit Verhältnis unter −30 zu
45 %, unter −10 zu 15 %, nach Entfernung abgeschwächt) und der gefährlichste Feind; Schatz.

**Krieg.**
- *Ziel wählen* (`snZugWahl`): Für jeden Ort des Gegners mit Mauern in Reichweite die Aussicht P aus dem
  Kräfteverhältnis (eigene Leute daheim × 0,75, Helfer, Söldner aus dem Schatz nach Farbe: Rot 60 %, Gelb 45 %, Blau
  42 %, Grün 30 %; Marschtage kosten 2,5 % je Tag, im Winter 5 %) gegen die Verteidigung ohne Zufall. Nutzen = P × Wert
  (Abgaben des Ortes und seines Burgbezirks für 60 Tage, beim Sitz dazu 70 % von Lösegeld und Zins) − Kosten
  (Verpflegung, Söldner, erwartete Verluste zu 12 Gold je Mann). Den Sitz greift er erst ab P 0,5 an.
- *Ziehen* (`snFeldzug`): In der Fehde zieht er gegen das beste Ziel, wenn P über seiner Schwelle liegt (aus
  wesen.js „angriff“: Rot auch unterlegen, Grün nur mit klarer Übermacht) und der Nutzen positiv ist. Kluge Herren
  (Schwierigkeit) rechnen genau; die anderen ziehen auch mit 60 % der Schwelle zu einem zufälligen Ziel. Vorsichtige
  (Blau, Grün) ziehen im Winter nur mit P über 0,9. Sonst rüstet er (`plan: ruesten`).
- *Neue Fehden* (`snEhrgeiz`): 4 % je Rat × Kriegslust, nicht wenn er schon bedroht ist. Gesucht wird ein Nachbar ohne
  Bindung, den er mit Aussicht angreifen kann; Rache der Freunde des Opfers, gutes Verhältnis, derselbe König und ein
  Landfrieden sprechen dagegen, die Gegenpartei dafür. Kluge Herren rüsten erst 6 bis 11 Tage (`plan: fehde`) und
  sagen an, wenn es dann noch lohnt. Die Nachbarn des Opfers sehen den Friedensbrecher ungern (−6).
- *Beistand* (`snBeistand`): Zieht einer los, sagt ihm oft ein Freund des Opfers die Fehde an (30 % × Treue, beim
  Lehnsherrn mehr).
- *Bilanz* (`f.gew` in `hFehden`): genommene Orte (Sitz 2), abgeschlagene Züge 0,5.

**Frieden** (`snFrieden`): Wille nach Farbe (Grün, Gelb), Dauer, Bilanz, weiteren Fehden, leerem Schatz und Groll.
Stimmt der andere zu, zahlt der Unterlegene Sühne (bis 40 % seines Schatzes) oder tritt bei klarer Niederlage einen Ort
ab (nicht seinen Sitz; wenn der Sieger rot oder blau ist). Gelbe besiegeln den Frieden oft mit einer Heirat.
Lehnt der andere ab, „sucht er Frieden“ (`plan: frieden`). Liegen zwei Vasallen desselben Herrschers länger als
25 Tage in Fehde und hat die Krone Geld, gebietet der König Frieden (2,5 % am Tag, `snKoenigsfrieden`). Der
Vermittlerfrieden aus fehden.js greift unter Grafen nur noch selten (nach 20 Tagen 2 % am Tag statt 7 %).

**Bündnis und Schutz.** Wer bedroht ist oder in Fehde liegt, sucht einen Verbündeten, der ihn lieber mag als seinen
Feind (oder den Feind selbst fürchtet); der tritt der Fehde oft bei. Ist die Bedrohung größer als die eigene Stärke,
stellt sich ein Graf (Stufe 1 bis 2) unter den Schutz eines mindestens doppelt so starken Nachbarn seiner Partei;
der Feind lässt dann oft ab, oder der neue Lehnsherr steigt ein.

**Gold statt Horten.**
- *Rüsten* (`k.ruest` 0,8 bis 2, lehen.js): Bedrohung, Fehde, eine geplante Fehde und ein Aufstand erhöhen die
  Hausmacht, wenn der Mehrsold für 40 Tage da ist; Blau spart im Frieden.
- *Mauern* (`k.mauer` 0 bis 3): 150 × (Stufe + 1) Gold, je Stufe +15 % am Sitz.
- *Feste* (alle 30 Tage, Gelb gern, drei wichtige Nachbarn) und *Geschenke* an einen grollenden, bedrohlichen Nachbarn.
- *Pfand* (`G.s.lehen.pfand`): Wer kein Gold hat und es braucht, verpfändet einen Ort an einen reichen Nachbarn
  (45 Tage Abgaben); nach 24 Tagen löst er ihn mit 10 % Aufschlag aus.
- *Stiftung*: Über 900 + 500 × Stufe Gold stiftet er eine Kapelle, ein Spital oder Land an ein Kloster (Ehre +2).

**Anzeige.** Beim Haus steht, was ein Graf vorhat („rüstet gegen …“, „sucht Verbündete gegen …“, „sucht Frieden
mit …“) und wie stark seine Mauern sind. Kleine Nachrichten (rüsten, Mauern, Feste, Stiftungen, Geschenke) stehen in
der Lage im Land nur bei Herren, die du kennst oder die nahe sitzen (`k: 1`).

**Dich einbeziehen** (`dailyHerrsinnHeld`, jeder Mensch für sich): Alle drei Tage bittet vielleicht ein Graf in
deiner Nähe (bis 1080 Felder um deine Burg) um Beistand, der in einer Fehde unterliegt oder schwächer ist und dir
nicht grollt (Verbündete, Verwandte und Vasallen eher; nicht die Gegenpartei deines Herrn; sein Feind darf nicht dein
Freund sein). Er bietet Gold (bis 40 % seines Schatzes). Im Reiter Herren und Lehen: „Beistand zusagen“ (du sagst
seinem Feind die Fehde an, bekommst das Gold, Verhältnis +15) oder „Ablehnen“ (Rot und Gelb nehmen es übel). Wer
nicht antwortet, verliert 3 Punkte. Höchstens zwei Bitten zugleich, je Graf alle 24 Tage. Stand in `G.s.hPol[Herr]`:
`bitte { gegen, gold, until }`, `bitteTag`, `bitteNein`; das Gold geht über `herrWelt`.

**Mehrspieler.** Den Rat hält der Gastgeber; Rüstung, Mauern, Pläne und Pfänder stehen in `G.s.lehen` und gehen mit
der Welt an alle, die Bilanz der Fehden mit `hFehden`. Die Bitten rechnet jeder Mensch selbst.

**Messung** (`herren_lauf.cjs`, 240 Tage = 10 Jahre, Einzelspiel):

| | vorher (0.8.44, mittel) | leicht | mittel | schwer* |
|---|---|---|---|---|
| Neue Fehden | 25 | 68 | 63 | 98 |
| Heerzüge | 6 | 91 | 66 | 103 |
| Orte genommen | 0 | 36 | 24 | 45 |
| Sitze gefallen | 0 | 19 | 8 | 17 |
| Frieden (Rat) + Königsfrieden | – | 23 + 0 | 26 + 4 | 32 |
| Bündnisse geschlossen | 5 | 18 | 25 | 34 |
| Schutz gesucht | 1 | 8 | 11 | 8 |
| Gold Median / Höchstwert am Ende | 1257 / 8232 | 451 / 2107 | 533 / 2480 | 563 / 1986 |
| Stiftungen | – | 26 | 51 | 68 |

\* schwer noch vor der letzten Abstimmung (Sitz erst ab P 0,5). Rechenzeit: rund 2 ms je Tag für Häuser und Rat.
**Probe** `herrsinn_probe.cjs`: Rat und Pläne, Verteidigung am Sitz, Frieden mit Abtretung, Königsfrieden, Beistand,
Pfand und Auslösen, Stiftung, Bitte an dich mit Anzeige und Zusage, ein Jahr im Zeitraffer ohne Fehler.

## Mehr Dörfer in den Lücken (0.8.46)

Zwischen den 626 Orten lagen im Mittel 197 Felder (fast 40 km). 3027 kleine Dörfer füllen jetzt die Lücken: Der
mittlere Abstand zum nächsten Ort sinkt auf 124 Felder (gut 25 km), kein Dorf liegt näher als 120 Felder an einem anderen Ort.

**Plätze** (`tools/doerfer_platz.cjs <D> <aus.json>`): Raster alle 8 Felder auf besiedeltem Land, nur in Gebieten der
Karte 1194, in denen schon ein Ort liegt (kein Dorf auf dem Balkan oder in Griechenland). Bevorzugt Flusstäler und
Straßen, meidet Gebirge, Wald und Ufer; die größte Lücke zuerst. Die Gegend des Dorfes ist die des nächsten Ortes im
selben Gebiet.
**Namen** (`tools/doerfer_namen.mjs <aus.json>`): erfunden, aber nach den Ortsnamen der Gegend um 1194 gebaut –
Wurzeln und Endungen je Sprache, in Grenzräumen die Formen der Nachbarn (wendisch östlich von Elbe und Saale,
tschechisch in Böhmen, kroatisch und slowakisch in Ungarn, baskisch in Navarra, galicisch, katalanisch, arabisch in
al-Andalus und auf Sizilien, bretonisch, kornisch, walisisch, gälisch im Hochland und in Irland, Danelaw-Formen in
Nordengland, friesisch, pruzzisch). Die Lage färbt die Endung (Fluss, Hügel, Küste). Jeder Name ist einmalig.
Beides schreibt `src/doerfer.js`: `[Kennung, Name, Länge, Breite, Gegend, Lage]`, Lage aus f/s/m/h.

**Im Spiel** (`klein: true`, Art `dorf`): Waren, Bedarf und Partei vom nächsten Dorf derselben Gegend (ohne Erz,
Luxus und Werkstattwaren), ein Satz Beschreibung nach der Lage. 4–6 Katen, Brunnen, Krug, manchmal eine Schmiede, kein
Friedhof. Eigene Zufallsfolge je Dorf, die Welt um die alten Orte bleibt gleich.
- Leben nur in der Nähe: Bauern und Herden entstehen, wenn ein Held auf 150 Felder herankommt, und gehen ab 230
  Feldern wieder (`dorfBeleben`, life.js), nicht während Flucht, Kampf, Begräbnis oder Hinrichtung.
- Aufträge erst, wenn du die Tafel öffnest (zwei statt drei).
- Lehen: zahlen 1 Gold am Tag (`abgabeWert`), sind nie Sitz eines Herrn, kein Ziel einer Fehde und keine Station auf
  den Reisen der Herren. Händler, Gaukler, Steuerkutschen und Streifen ziehen weiter zwischen den großen Orten.
- Markt: Lager klein (Rohwaren 30), Fremdwaren 0. Spielstand und Mehrspieler schicken nur Waren mit Bestand
  (`townsKompakt`/`townsVoll`); die Märkte im Mehrspieler nur die Orte, die sich geändert haben.
- Wege: Spannbaum über alle Orte; Querverbindungen wie bisher zwischen großen Orten, zu den Dörfern nur wenige.
- Karte: in der nahen Stufe kleine Punkte, Namen erst ab Zoom 0,9 Pixel je Feld und nach allen anderen Namen.

**Rechenzeit.** Damit die vielen Orte nichts kosten: Ortsraster `sitesNear` (world.js) statt Schleifen über alle Orte,
Gebäude je Ort, Prim in n², `siteById` als Map, Nachbarn im Handelsnetz über das Raster.

| | vorher (626 Orte) | 3459 Orte ohne Umbau | jetzt (3027 Dörfer) |
|---|---|---|---|
| Weltaufbau | 82 s | 137 s | 77 s |
| Bildzeit (Median) | 46 ms | 77 ms | 48 ms |
| Spielstand | 5985 KB | 11357 KB | 6644 KB |
| Speicher (Heap) | 3295 MB | 3447 MB | 3518 MB |

## Figuren in 3D beim Heranzoomen (0.8.46)

Ab Zoom 3 (Standard 2,0–2,4, höchstens 5) zeichnet das Spiel die Figuren zu Fuß live in 3D statt aus den Bögen. Sie
bewegen sich dann stufenlos, drehen sich weich in jede Richtung und blenden zwischen zwei Bewegungen über. Abschaltbar
in den Optionen („3D-Figuren beim Heranzoomen“). Ohne WebGL oder ohne die Dateien (Einzeldatei-Fassung) bleiben die Bögen.

**Modelle** (`tools/nah3d_alle.py`, Blender als Python-Modul): dieselben 44 Figuren wie die Bögen (Held je Rüstung,
Ritterin, Fußsoldaten nach Gegend, Dorf- und Stadtvolk mit Trachten), je ein GLB mit Skelett in `assets/modelle/`,
und je Grundfigur ein GLB nur mit Skelett und Bewegungen (`bew_<grundfigur>.glb`, 11 Stück). `tools/nah3d_export.py`
setzt die Figur wie für die Bögen zusammen, brennt die Neubemalung (`quellen/meshy/neubemalung/`) in eine Textur
(1024²), vereinfacht den Körper auf 6500 Flächen und Rüstungsteile auf die Hälfte. Bewegungen werden als einzelne
Aktionen ausgegeben (die NLA-Ausgabe von Blender 5 liefert nur die Grundhaltung). `tools/glb_verdichten.py` packt
Normalen, Texturkoordinaten, Gewichte und Drehungen als Ganzzahlen (KHR_mesh_quantization, three.js liest das ohne
Zusatz). Ein Modell hat 0,5–0,95 MB, ein Bewegungssatz 0,2–0,5 MB, zusammen 33 MB (nur in der Desktop-Fassung).
`src/nah3d_daten.js` (erzeugt) nennt je Modell Grundfigur, Größe und Maske, je Bewegung Dauer und Schleife.

**Zeichnen** (`src/nah3d.js`, three.js r147, MIT, `assets/vendor/three/`): lädt three.js erst beim ersten Heranzoomen,
Modelle und Bewegungen erst, wenn eine Figur sie braucht. Eine WebGL-Leinwand außerhalb des Bildes; jede Figur wird
dort in einen Ausschnitt gerendert, der aus den Knochen berechnet ist, und sofort ins Spielbild übertragen.
- Kamera, Licht und Farbanpassung wie beim Rendern der Bögen (senkrecht projiziert, 30° von oben, 45° gedreht; Sonne,
  Gegenlicht und Himmel mit denselben Stärken), damit 3D- und Bogenfiguren nebeneinander gleich aussehen.
- Wappenfarbe: dieselbe Maske wie beim Packen der Bögen (Farbton, Sättigung, Helligkeit), im Shader auf die Textur
  angewandt. Bei Rüstungen nach Gegend und Trachten ist der Farbton beim Ausgeben gemessen.
- Bewegung: render.js gibt Bewegung und Anteil (0…1) wie für die Bögen; die 3D-Figur nimmt denselben Zeitpunkt, also
  bleiben Hiebe, Treffer und Schritte im Takt der Spielrechnung.
- Wunden: ab halbem Leben Blut am Leib und Dreck an den Beinen, kaum noch stehend mehr, an festen Stellen des Körpers
  (Rauschen über der Lage im Grundmodell), drei Muster wie bei den Bögen.
- Waffe, Schild, Werkzeug und Umhang malt render.js wie bisher, aber an den Handknochen und der Hüfte der 3D-Figur.
- Reiter, Vorlagen und Pferde bleiben Bögen.
- Grenze je Bild: höchstens 48 Figuren in 3D, die übrigen als Bögen. Kostet das Zeichnen im Mittel über 12 ms, sinkt
  die Grenze (bis 6), unter 6 ms steigt sie wieder. Der Held ist immer in 3D. F3 zeigt Anzahl und Zeit.
- Braucht es selbst bei 6 Figuren im Mittel über 30 ms (etwa ohne Grafikkarte), schaltet sich die 3D-Ansicht bis zum
  nächsten Start ab und die Bögen übernehmen.
- Figuren, die zwei Sekunden nicht mehr nah gezeichnet wurden, geben ihr Skelett wieder frei.

Probe mit Software-WebGL (ohne Grafikkarte, also viel langsamer als im Spiel): 7 Figuren in 3D, rund 55 ms je Bild.

**Flüssiger nach dem Beitritt** (zugleich gefunden): Ein Gast lief nach dem Beitritt mit unter 2 Bildern je Sekunde.
Jede Weltmeldung (alle 3 s) baute die ganzen Sperrfelder der Karte neu (bei 12256² Feldern je Feld 150 MB) und die
festen Teile des Bildes, und das Zeichnen der festen Teile verglich jedes der fast 50000 Kleinteile mit jedem der über
3000 Wirtshäuser (über eine Sekunde je Neuaufbau). Jetzt:
- Wirtshäuser in einem groben Raster (4 × 4 Felder), der Vergleich kostet nur noch die Nachbarschaft.
- Baustände aus der Welt setzt `applyConsLive` (dynamics.js) Haus für Haus und frischt nur die Sperrfelder der Häuser
  auf, die stehen oder fallen.
- Die festen Bildteile werden nur neu gebaut, wenn sich Schäden, Baustände, Burgen der Mitspieler, Gräber, Ausbau der
  Stätten, Besitz der Lehen oder Mauern geändert haben.
Der Gast läuft danach mit 19–22 Bildern je Sekunde (zwei Fenster auf einem Rechner). Auch im Einzelspiel kostet ein
Neuaufbau (Jahreszeit, Begräbnis, nachgeladene Bilder) statt rund 1,5 s nur noch 0,3 s.

## Tiere aus Blender, auch in 3D

Alle Tiere außer den Pferden sind in Blender gebaut (`tools/tiere.py`, Blender als Python-Modul): Hund, Katze, Ziege,
Schwein, Gans und Esel auf den Höfen, Wolf, Bär, Luchs, Fuchs, Wildschwein und Hase im Wald, dazu Schaf, Kuh, Hirsch,
Reh, Huhn und Ente, die die gemalten ersetzen.
- **Baukasten:** Körper aus Haut-Ketten (Rumpf, Hals, Kopf, Schwanz, Beine) mit Skelett; Fell als Farbe je Eckpunkt
  (Bauch hell, Rücken dunkel, Flecken, Aalstrich, Spiegel, Halsmähne, dunkler Kopf), beim Schaf Wolle mit Buckeln, dazu
  Hörner, Geweih mit Sprossen, Euter. Vögel (Gans, Huhn, Ente) nach eigenem Bauplan mit Flügeln, Schnabel, Kamm,
  Kehllappen, Schwanzfedern und Halsring.
- **Bögen:** 6 Spalten (stehen, gehen 1, gehen 2, grasen, rennen, erlegt) mal 2 Ansichten, gerendert wie die Figuren
  (30° von oben, 45° gedreht). Seit 0.8.52 haben die Vierbeiner dahinter 8 Spalten Schrittzyklus (`gang0`–`gang7`, der
  Schritt aus `gang_vier` wie in der 3D-Nahansicht); `drawAnimal` nimmt sie, sobald ein Bogen 14 Spalten hat (`tierGang`),
  im selben Takt wie das 3D-Tier (`a.anim` mal `NAH3D_TIER[kind].gehen`). Vorher wechselten beim Gehen nur zwei fast
  gleiche Bilder, die Kühe schienen zu rutschen und zu zucken. Rinder (Kuh, Auerochse, Wisent) gehen dazu im Viertakt
  mit längerer Standphase (`stand` 0,66) und flach geführten Hufen (`hub` 0,13). Erneut rendern ohne neuen Maßstab:
  `tools/tiere_packen.py <ordner> --k-behalten 1`; nur den Zyklus ansehen: `tools/tiere.py <ordner> --nur kuh --gangprobe`. `tools/tiere_packen.py` verkleinert auf zwei Drittel, legt `assets/tiere/<tier>.webp` ab
  und schreibt TIER und TIER_K in render.js. Maßstab 15,5 Einheiten je Meter; Katze, Hase und Gans ein Viertel größer,
  damit man sie sieht; Schaf, Kuh, Hirsch, Reh, Huhn und Ente so groß wie die gemalten vorher (`--hoehe`).
- **3D-Nahansicht:** `tools/tiere.py --glb` gibt je Tier ein GLB mit Skelett und fünf Bewegungen aus (stehen, gehen,
  rennen und grasen als Schleifen, erlegt). Alles ist ein Gitter mit einer Farbe je Eckpunkt ohne Bild (die
  Fellstruktur hineingerechnet), also ein Zeichenaufruf je Tier. Gangarten: Trab, Passgang (Bär), Hoppeln (Hase),
  Galopp beim Rennen, Watscheln bei den Vögeln. `tools/tiere3d_packen.py` verdichtet (`glb_verdichten.py`) und schreibt
  `src/nah3d_tiere.js`; 18 Tiere zusammen 4,6 MB.
- `nah3dTier` (nah3d.js) zeichnet sie ab Zoom 3 wie die Figuren: Schrittfrequenz aus der Beinlänge, Takt aus der
  Spielrechnung, weiche Drehung in die Laufrichtung, Überblenden zwischen den Bewegungen. Der Maßstab kommt aus dem
  Bogen (TIER_K mal Bildpunkte je Meter im gepackten Bogen), so ist das 3D-Tier genau so groß wie der Bogen daneben.
- **Reh: Gangart „sprung“ und Takt nach Strecke (0.8.59):** Das Reh geht mit hoch gehobenen Läufen (`stand` 0,56,
  `hub` 0,28, `schritt` 0,62) und flieht in Sprüngen mit langer Schwebe (`SPRUNG` = 1,15 Beinlängen je Sprung,
  Standphase 0,28); die Hinterläufe hängen im Schwung nach hinten (`hock_tilt` negativ, mit der Fußhöhe stärker).
  `tiere.py` schreibt für solche Tiere `vorlauf` (Meter je Doppelschritt: Schrittlänge durch Standphase) nach
  `tiere3d.json`, `tiere3d_packen.py` nach `nah3d_tiere.js`. Mit `vorlauf` setzt das Spiel die Beinphase nicht mehr nach
  der Zeit, sondern nach der gelaufenen Strecke (`tierWeg` in render.js, Sprünge über 2 Felder zählen nicht):
  Phase = Felder × 54,43 / (TIER_K × px_m) / vorlauf (54,43 Figur-Einheiten je Feld, unverkürzt). So rutschen die Hufe
  nicht, ob das Reh trödelt, aufholt oder flieht; vorher deckte der feste Takt beim Gehen nur 42 % der Strecke. Die
  14-spaltigen Bögen laufen im selben Takt. Das Wippen im Lauf (`bob`) gilt nur dem Bogen, in 3D hebt die Bewegung
  selbst den Rumpf. Der ruhige Gang des Rehs ist auf 0,55 des Tempos gesenkt (`GEH_TEMPO` in animals.js, etwa 1 m/s
  statt 1,8), sonst trippelte es 2,6 Doppelschritte je Sekunde; die Flucht bleibt gleich schnell.
- **Esel: Trippelgang (W9, 0.8.59):** `art(… stand=0.64, hub=0.10, schritt=0.55, takt=True)`: kurze, flache Schritte,
  die Hufe lange am Boden; Rumpf, Hals und Kopf kräftiger, Beine dicker (`r_bein` 0,105/0,058/0,05). `takt=True` lässt
  `make_glb` den `vorlauf` auch für Trab-Tiere schreiben (Esel: gehen 0,705 m, rennen 2,805 m je Doppelschritt), so folgt
  der Beintakt wie beim Reh der Strecke. Bogen mit `tiere_packen.py --k-behalten 1` gepackt (gleicher Maßstab).
  Probe `esel_gang.cjs`: Bogen und 3D gehend und fliehend, keine Fehler.
  Erlegte Tiere und die Pferde bleiben Bögen; die Grenze je Bild gilt für Figuren und Tiere gemeinsam.

## Herden, Rudel und Hirten

Tiere leben so, wie man sie draußen sieht: Schafe ziehen als Herde mit Schäfer und Hütehund, Gänse mit der Gänsemagd,
Schweine mit dem Schweinehirten, im Süden die Ziegen mit dem Ziegenhirten; Rotwild zieht in Rudeln, Wildschweine in
Rotten, Wölfe im Rudel, Bär, Luchs und Fuchs streifen allein.

- Alle Tiere einer Herde teilen sich ihren Mittelpunkt (`a.home`, `neueHerde` in animals.js). Er zieht langsam weiter
  (`herdenZiehen`, Weite und Tempo je Art in `ZUG`), ruht dann eine Weile; die Tiere grasen um ihn herum und holen im
  schnelleren Schritt auf, wenn sie zurückbleiben. Gerechnet werden nur Herden, bei denen ein Held ist.
- Hoftiere wandern nur um ihre Weide (Grundpunkt) und bleiben draußen vor den Häusern; bei Nacht kommen sie heim und
  stehen eng. Im Winter bleiben sie näher am Ort, im Herbst treibt man die Schweine in den Wald zur Eichelmast.
- Scheut ein Tier oder wird es getroffen, flieht die ganze Herde in dieselbe Richtung (`herdeFlieht`); Wild sucht sich
  danach ein Stück weiter einen neuen Einstand. Auch Schafe und Kühe laufen jetzt vor einem Schützen davon.
- Fest bleiben Tiere im Pferch der eigenen Schafzucht, Hühner, Hunde, Katzen, Esel und Enten. Der Hütehund gehört zur
  Schafherde und umkreist sie.
- Hirten (life.js, `HUETER`): Hirte (Schafe und Kühe), Gänsemagd, Schweinehirt, Ziegenhirt, alle mit Stab. Von sechs bis
  zwanzig Uhr stehen sie bei ihrer Herde (`herdeFuer` sucht eine, bei der noch keiner steht), meist auf der Seite, die
  vom Ort fortzeigt, und gehen mit, wenn sie weiterzieht. Dörfer haben Hirte, Gänsemagd und Schweinehirt, im Süden und
  im Gebirge dazu den Ziegenhirten; Hallen und Abteien einen Hirten, jeder zweite Hof ebenso.
- Mehrspieler: Der Gastgeber rechnet Herden und Hirten, die Gäste sehen sie über den Dorfabgleich (mpdorf.js).

## Seltenes und regionales Wild

Sieben Arten, die es um 1190 noch gab oder die nur in bestimmten Gegenden leben, gebaut im Vierbeiner-Baukasten
(tools/tiere.py, Bildbögen und 3D-Modelle wie die übrigen Tiere):

| Art | Wo (wildArt in animals.js) | Gruppe | Verhalten |
| --- | --- | --- | --- |
| Auerochse (Ur) | Wälder in Polen, Preußen, Ungarn | 2–5 | flieht meist; verwundet stürmt er oft los (3 Stöße) |
| Wisent | Wälder im Osten, selten noch in Deutschland | 3–6 | wie der Ur, seltener und mit 2 Stößen |
| Elch | Wälder und Hügel in Polen, Preußen, Norwegen, Schweden | 1–2 | schlägt verwundet mit den Vorderläufen; ruft im Herbst |
| Wildpferd (Tarpan) | Grasland in Polen, Preußen, Ungarn | 4–8 | sehr scheu, zieht weit |
| Steinbock | Hügel in Alpen und Pyrenäen | 3–6 | scheu; Steine kollern, wenn er flieht |
| Gämse | Hügel (und Bergwald) in Alpen und Pyrenäen | 3–8 | sehr scheu, pfeift warnend |
| Rentier | Fjell in Norwegen, selten in Schweden | 5–9 | zieht in großen Herden weit |

- Ur, Wisent und Elch sind wehrhaft wie Wolf, Bär und Keiler: Man kann sie auch mit der Klinge angehen, und sie
  zählen nach dem Forstrecht als Hochwild. Ein erlegter Ur oder Wisent bringt Ruhm.
- Ur (80 Lebenspunkte) und Wisent (75) sind zäher als der Bär (45): Sie geben einen Angriff erst auf, wenn sie schwer
  verwundet sind (ein Fünftel bzw. ein Viertel der Kraft), und ihr Ansturm trifft gleich beim Aufprall.
- Laute: eigene Kennungen WLD-041 bis WLD-048 in der Geräuschliste (Ur brüllt, Wisent schnaubt, Elchruf, Pfiff der
  Gämse, Steinschlag, Wiehern und Galopp der Wildpferde, Rentiere). Bis Aufnahmen da sind, spielen bei Ur, Wisent,
  Elch und Rentier erzeugte Ersatzlaute; die übrigen bleiben still.
- Maßstab wie bei allen gebauten Tieren 15,5 Spieleinheiten je Meter: Der Ur steht deutlich höher als die Hauskuh,
  das Wildpferd ist ein kleines, stämmiges Pferd mit Stehmähne und Aalstrich.

## Greifvögel: Habicht und Waldkauz

Zwei Greifvögel aus Blender (tools/greifvoegel.py, eigener Vogelbaukasten mit Flügeln aus Schwungfedern). Sie fliegen,
deshalb gibt es sie nur als Bildbögen, nicht als 3D-Modell in der Nahansicht: acht Blickrichtungen (dieselbe Kamera wie
bei den Tieren) und acht Haltungen je Richtung: Gleiten, drei Flügelschläge, Stoß mit vorgestreckten Fängen, Flug mit
Beute, Sitzen und Sitzen mit gedrehtem Kopf. tools/greifvoegel_packen.py verkleinert die Bögen wie bei den Tieren auf
zwei Drittel und schreibt Zelle, Fußpunkt und Maßstab nach GREIF_BOGEN in src/greifvoegel.js.

- **Habicht (bei Tag):** kreist über Wiesen am Waldrand, ruft dabei (WLD-049) und stößt auf einen Hasen oder ein Huhn
  in seinem Kreis (Stoßlaut JAG-007). Er verfehlt oft (Hase fast jedes zweite Mal). Wenn er trifft, ist das Tier weg,
  der Habicht rupft es am Boden (WLD-050), und Federn oder Fell bleiben vier Minuten liegen. Kommt der Held auf drei
  Felder heran oder eine andere Figur auf zwei, fliegt er mit der Beute in den Fängen ab. Nimmt er ein Huhn aus einem
  Dorf in der Nähe, kommt eine Meldung.
- **Waldkauz (bei Nacht):** sitzt auf einem Baum in der Nähe, ruft (WLD-018) und dreht den Kopf. Von Zeit zu Zeit
  gleitet er lautlos auf eine Maus im Gras, bleibt kurz am Boden und setzt sich dann auf einen anderen Baum. Kommt der
  Held zu nah, wechselt er den Baum. Bei Tagesanbruch streicht er ab.
- Höchstens ein Habicht und ein Kauz zugleich in der Nähe des Helden; im Mehrspieler rechnet nur der Gastgeber, ob der
  Habicht trifft. Hoch fliegende Vögel werden nach Rauch und Bäumen gezeichnet, mit einem Schatten am Boden, der mit
  der Höhe kleiner und blasser wird.

## Baustellen der Heimatburg aus Blender

Die gemalten Baustellen, Absteckungen und Baustoffe aus Paket 6 und die gezeichneten Gerüststriche sind ersetzt durch
Szenen aus tools/baustelle_baukasten.py (auf dem Burgbaukasten tools/eigen_baukasten.py aufgebaut, gleiche Kamera,
gleiches Licht, Winterbilder dazu). tools/baustelle_packen.py packt sie in eigene Bögen (baustelle_1 … _3,
baustelle_hof_1 … _3, turmbau, lose), ohne die Gebäudebögen anzufassen, und schreibt Fußpunkte und Stellen
(EIGEN_P5, P5 `eigen_<name>`, EIGEN_PLATZ).

- **Neubau in drei Stufen** nach dem Baufortschritt: 1 Absteckung mit Pflöcken und Schnur, halb gesetzter
  Steinsockel, Quader, Trage, Sand-, Kalk- und Mörtelhaufen; 2 Sockel und Fachwerkständer mit Leiter, Sägebock mit
  Spänen, Bauholz (vor der Mauer ein Hebebaum); 3 Fachwerk mit Dachstuhl, Gerüst vor der Langseite, Strohschauben.
  Vor der Mauer größer als im Hof. Je Stufe zwei Arbeiter an den Stellen der Szene (`werk`), mit Hacke, Hammer, Axt
  und Säge. Das Bauschild steht an der Stelle `schild`.
- **Ausbau eines stehenden Gebäudes:** Gerüst aus einzelnen Feldern (1,65 m Feldweite, Gerüstlage alle 1,5 m,
  Streben, Leitern) vor den beiden sichtbaren Wänden des Hauptrechtecks, niedrig (3,5 m) oder hoch (5,8 m, Halle,
  Kaserne, Kapelle, Hospiz, Stall); dazu Quader, Bauholz und zwei Arbeiter. Die Gerüstfelder gehen einzeln in die
  Tiefensortierung, damit Arbeiter davor und dahinter stehen können.
- **Burgausbau:** Steintürme wachsen als turmbau_1 … _3 (Mauerstümpfe mit Rüstlöchern im umlaufenden Gerüst, zuletzt
  mit Galgen und Seilrolle); der Bergfried bekommt ein doppeltes hohes Gerüst. Vor dem Tor liegen Bauholz, Quader und
  Bruchstein, Sand und Kalk, daneben ein Hebebaum.
- **Äußerer Ring und Reparaturstellen:** Mauerstücke bekommen einen Gerüstlauf längs der Mauer, Türme und Tore ringsum.
  Alle Stellen, die bisher `drawScaffold` nutzten (Reparaturen in der Welt, Palisade), zeichnen das Gerüst aus den
  Feldern; nur solange die Bilder fehlen, die alten Striche.
- **Bauschild:** Pfosten mit dunklem Brett (eigen_schild), das Zeichen des Gebäudes hell darauf.
- Mitspieler-Burgen zeigen dieselben drei Stufen und Gerüste.

## Dorfkirchen und Kapellen nach Gegend

Kleine Orte bekamen bisher keine Kirche. Jetzt stehen in Dörfern, Märkten, Burgdörfern und Hallen eine Dorfkirche und
in etwa der Hälfte der Weiler eine Kapelle, jeweils in der Bauweise der Gegend um 1190. Die Szenen baut
tools/kirchen_baukasten.py (`dorfkirche_<art>`, `kapelle_<art>`, Sommer und Winter, mit Patina und Efeu aus
tools/leben.py), tools/haus_packen.py packt sie in eigene Bögen (baukasten_dorfkirche, baukasten_kapelle).

| Art | Gegenden | Dorfkirche | Kapelle |
|---|---|---|---|
| angel | England | Holz: Wände aus senkrecht gespaltenen Stämmen (Greensted), Strohdach, Chor, kleiner Dachreiter | dasselbe kleiner |
| kelt | Irland, Schottland, Wales | Stein mit Antae und Eckquadern, Strohdach, Glockengiebel, Ringkreuz | Oratorium mit Steinplattendach |
| reich | Rheinland, Alpen | Stein, Chorturmkirche (Turm über dem Chor) | Fachwerk mit Schindeldach und Dachreiter |
| nord | Norddeutschland | Holz: Bohlenkirche auf Feldsteinsockel, Reetdach, freistehender Glockenstapel | Glockengalgen daneben |
| skand | Skandinavien | Stabkirche: geteerte Stäbe, Svalgang, Apsis, Drachenköpfe | einfache Stabkapelle |
| osten | Polen und der Osten | Blockbau mit Schindeln, Soboty (umlaufendes Vordach), Dachreiter | Blockkapelle |
| ungarn | Ungarn | Rotunde aus Stein mit Apsis und Kegeldach | kleinere Rotunde |
| frz | Frankreich | Saal mit Chor und Apsis, Strebepfeiler, Dachreiter mit Schieferspitze | Saal mit Apsis und Glockengiebel |
| sued | Aquitanien, Okzitanien, Italien, Iberien, Korsika, Sizilien | Saal mit Apsis, flaches Rundziegeldach, Glockengiebel mit zwei Bögen | dasselbe mit einem Bogen |

Holz nur dort, wo um 1190 Dorfkirchen noch aus Holz standen (England neben den ersten Steinbauten, Norddeutschland,
Skandinavien, Polen; im Reich Weilerkapellen in Fachwerk). Wo Dorfkirchen schon aus Stein gebaut wurden (Rheinland,
Frankreich, der Süden, die irischen Steinkirchen, die ungarischen Rotunden), bleibt es bei Stein. Al-Andalus zeigt eine
kleine Moschee, Flandern behält seine gemalte Kirche.

**Im Spiel:** `placeVillageChurch` (world.js) setzt die Kirche nach allen Häusern und Sonderorten und vor den
Friedhöfen, mit eigenem Zufall je Ort. Die Nummern der Häuser bleiben so gleich, alte Spielstände (Bau, Schaden)
passen weiter. Die Kirche sucht einen freien Platz auf einem Ring um die Ortsmitte, nicht auf Acker, Sand oder
Wasser und nicht in der Palisade einer Halle. Sie ist eine echte Kirche: Leute beten dort, die Glocke läutet, der
Friedhof legt sich daneben (nicht bei Weilern). `churchSprite` (render.js) wählt das Bild über `kitRegion` und
`DORFKIRCHE_ART`.

## Gewerbe um 1190: Abgleich mit der Geschichte

Grundlage für Mühlen, Weinbau, Brauen, Handwerk in den Städten und die Warenwirtschaft (Aufgaben Gewerbe 1–4 und
Warenwirtschaft 1–3). Stand der Forschung, kurz gefasst:

**Mühlen**
- Wassermühlen gab es überall (allein das Domesday Book von 1086 zählt über 5600 in England). Im Norden und Westen
  (Irland, Schottland, Norwegen, Iberien) oft als kleine Stockmühle mit waagrechtem Rad.
- Schiffsmühlen lagen verankert in großen Flüssen: Seine (Paris), Rhein, Donau, Garonne (Toulouse).
- Gezeitenmühlen standen an Buchten in Irland und Ostengland.
- Walkmühlen für Tuch sind ab 1185 auf Templergütern belegt, wassergetriebene Hammerwerke selten (Zisterzienser).
  Weit verbreitet sind beide erst im 13. Jahrhundert.
- Die Windmühle (Bockwindmühle) war um 1190 brandneu und nur hier zu finden:
  - Ostengland: Weedley 1185, Bury St Edmunds 1191;
  - Normandie: um 1180;
  - Flandern: um 1190.
- In Deutschland kommt die Windmühle erst um 1222, in Dänemark um 1259, in Polen 1271. Im Süden gibt es vor 1200
  keine. Wo kein Wasser fließt, mahlen Ross- oder Handmühlen (Burgen, belagerte Städte).

**Wein**
- Der Weinbau war in Kloster- und Bischofshand:
  - Eberbach (1136), Mosel, Rhein (Mainz, Trier);
  - Burgund (Cîteaux, Clos de Vougeot);
  - die Champagne nur mit stillem Wein;
  - die Wachau (Klöster);
  - Ungarn.
- Polen hatte kleine Weinberge für den Messwein (Krakau, Schlesien).
- England baute nur wenig an; in Skandinavien gab es keinen Weinbau.
- Der große Ausfuhrwein um 1190 kommt aus dem Poitou über La Rochelle. Der Gascogner Wein (Bordeaux) wächst erst nach
  1203/04. Kölner Kaufleute verkaufen Rheinwein in London (1157).
- Wein kauft man beim Kloster, beim Winzerhof, bei Hafenkaufleuten und in Schenken.

**Bier**
- In England braut man Ale ohne Hopfen, meist Frauen im Haus (Brauerinnen) für das Dorf.
- Klöster brauen in großem Stil.
- Am Niederrhein, in Westfalen und den Niederlanden würzt man mit Grut. Hopfen kennen deutsche Klöster schon
  (Hildegard von Bingen).
- In Preußen, Polen, Skandinavien und Wales trinkt man viel Met.
- Im Süden trinkt man Wein statt Bier.

**Handwerk in den Städten**
- Um 1190 belegt:
  - Metall: Schmied, Hufschmied, Messerschmied, Goldschmied;
  - Kleidung und Leder: Schneider, Schuster, Gerber, Kürschner, Sattler;
  - Tuch: Weber, Walker, Färber;
  - Holz: Zimmermann, Böttcher, Drechsler;
  - Lebensmittel: Bäcker, Metzger;
  - Töpfer, Kerzenzieher.
- Erst später kommen Tischler (14. Jh.) und die Zünfte der Bogner (1371) und Bader (1308). Diese gibt es im Spiel
  noch nicht als eigenes Gewerbe.
- Frühe Zünfte als Vorbild für Stadtrechte im Spiel:

  | Ort | Zunft | Jahr |
  | --- | --- | --- |
  | Worms | Fischer | 1106 |
  | Würzburg | Schuster | 1128 |
  | London | Weber | 1130 |
  | Oxford | Schuster | 1130 |
  | Köln | Bettziechenweber | 1149 |
  | Magdeburg | Schuster | um 1157 |
  | Mainz | Weber | 1175 |
  | Florenz | Calimala (Tuchveredler) | um 1182/1192 |

**Regionale Schwerpunkte**
- Bestätigt:
  - flämisches Tuch aus englischer Wolle (Ypern, Gent, Brügge);
  - die Champagnemessen;
  - Silber, Kupfer und Blei aus Goslar; Salz aus Lüneburg;
  - Hering aus Schonen; Stockfisch über Bergen;
  - Papier aus Xàtiva;
  - Bernstein von der Ostsee; Honig und Wachs aus Polen;
  - Seide aus Palermo.
- Mit Einschränkung:
  - Wein aus der Gascogne ist noch klein;
  - Florenz liegt noch hinter Flandern;
  - Steyr liefert Eisen, noch keinen berühmten Stahl;
  - Schwedisches Eisen kommt aus Mittelschweden (Lapphyttan);
  - Ungarn hat Silber;
  - Sizilianischer Zucker ist im Niedergang;
  - „Hanse“ ist als Wort noch zu früh.
- Zu früh angesetzt (in wirtschaft.js `SPECIAL` korrigiert):
  - Toledo-Stahl (später);
  - Kölner Glas (Glas kommt aus Waldglashütten);
  - Steinsalz bei Krakau (um 1190 noch Salzsieden);
  - Steyr-Stahl (nur Eisen).
- La Rochelle zählt beim Wein mehr als Bordeaux.

**Folgen fürs Spiel**
- Mühlen nach Land und Lage:
  - Wassermühle an jedem Bach bei Dörfern;
  - Stockmühle im Norden und Westen;
  - Schiffsmühle an großen Flüssen bei Städten;
  - Bockwindmühle nur in Ostengland, der Normandie und Flandern;
  - Rossmühle in Burgen.
- Weinberge an Hängen in Weinländern, Kelter und Winzerhof. Wein kann man beim Winzer, im Kloster und auf dem
  Stadtmarkt kaufen.
- Bier und Met:
  - Brauhaus im Kloster;
  - Brauerin im Dorf (England, Norden);
  - Grut im Nordwesten;
  - Metsieder im Osten und Norden.
- Handwerk:
  - Jede Stadt bekommt Werkstätten nach ihrer Größe.
  - Die Gegend bestimmt den Schwerpunkt: Tuch in Flandern, Metall bei den Erzgruben, Leder in Córdoba, Pelz im
    Norden und Osten.

## Langzeitlauf: 50 Jahre Welt und Herren

**Lauf** (`tools/welt_lauf.cjs <aus> <schwierigkeit> <jahre> [name]`): Die Welt läuft ohne Eingriff des Helden
(1 Jahr = 24 Tage, je 96 Stunden ein Schritt). Je Jahr schreibt der Lauf `welt_<name>.json`: Herren, Parteien,
Fehden, Ehen, Bünde, Vasallen, Gold und Mannschaft (Verteilung), Häuser, Kronschätze (`kroneLeer`: Gold,
Einkommen, Sold, Heere), landlose Grafen und die Gründe des Rats (`herrsinnGruende()`). Am Ende kommt
`ereignisse_<name>.json` mit allen Meldungen dazu. Die Auswertung `tools/welt_vergleich.py a=welt_a.json b=…` gibt
die Ereignisse je Jahrzehnt und den Stand am Jahrzehntende aus.

**Befund vor der Abstimmung (3 × 50 Jahre).** Herren- und Grafenzahl, Spielstand (3,0–3,06 MB) und Speicher
bleiben stabil, Fehler gab es keine. Aber die Welt erstarrt:
- Die Fehden fallen von 68–90 im ersten auf 12–21 im vierten Jahrzehnt.
- Fast kein Ort wird nach 30 Jahren noch genommen.
- Beschädigte Häuser steigen ohne Ende (4150 → 5700).
- Landlose Grafen häufen sich (bis 14).

Die Ursachen:
- Jede Ehe hielt beide Häuser für immer vom Krieg ab.
- Lehnsbande galten über alle Erbfälle hinweg.
- Reiche Herren rechneten jeden Zug mit voller Söldnerzahl und fanden ihn deshalb nie lohnend.
- Kronen ohne Geld bekamen dennoch Freiwillige und blieben so dauerhaft pleite.
- Vertriebene Grafen kamen nie zurück.
- Abseits des Helden wurde nichts ausgebessert.
- Raubgesindel, Gegenangriffe, Wegelagerer und Belagerer wuchsen ohne Grenze. Nach 43 Jahren hatte Raubgesindel
  eine Stärke von 1391, eine Burg wehrte sich mit höchstens rund 300.

**Abstimmung.**
- **Söldnerwahl** (`snZugWahl`): je Ziel die Anteile 1, ½, ⅕ und 0 der möglichen Söldner durchrechnen. Gewählt
  wird der beste Erwartungswert, dessen Erfolgsaussicht über der Mindestschwelle liegt, sonst der sicherste Zug.
- **Alte Ehen** (`snAlteEhe`): Ehen hindern nur die ersten 192 Tage (8 Jahre) am Krieg. Danach sind Schwäger
  mögliche Gegner, zahlen aber einen Aufschlag für die Sippe (160, bei Rot bis 60 % weniger). Bünde und Lehnsbande
  schützen weiter.
- **Huldigung beim Erbfall** (`hsHuldigung`): Wechselt bei Vasall oder Lehnsherr die Generation, muss neu
  gehuldigt werden. Die Weigerung ist umso wahrscheinlicher, je mehr Rot und Blau der Vasall hat, je mehr Leute er
  hat und je schlechter das Verhältnis ist; Grün senkt sie. Bei einer Weigerung erlischt das Band, das Verhältnis
  sinkt um 10.
- **Vertriebene Grafen** (`hsVertriebene`): Nach 48 Tagen ohne Land kann sich ein Graf der Partei unterwerfen, die
  seinen Sitz hält, und empfängt Sitz und Grafschaftsorte als Lehen zurück. Nimmt das Heer seiner eigenen Partei
  den Sitz wieder, bekommt er ihn zurück (`G.herrRueckgabe` in `shireHalterWechsel`).
- **Stiftungen bauen auf** (`G.stiftungBau`): Eine Stiftung hilft zuerst dem eigenen Ort mit dem größten
  Bedarf: Baustelle +0,35, Ruine wird zur Baustelle, Schaden wird zur Hälfte behoben.
- **Ausbessern abseits des Helden**: In ruhigen Orten, weiter als 45 Felder vom Helden entfernt, wird ein
  beschädigtes Haus täglich mit 20 % Wahrscheinlichkeit um 10–25 % ausgebessert.
- **Kronschatz**: Freiwillige kommen nur, solange der Sold unter 85 % des Einkommens liegt. Wird der Sold größer
  als das Einkommen, entlässt die Krone geordnet Leute (höchstens 5 % je Heer und Tag, nie unter 15 Mann). So
  kommt es gar nicht erst zur Fahnenflucht.
- **Gedeckelte Stärken** (`tagStaerke(a, b, τ) = a + b·(1 − e^(−Tag/τ))`):
  | | Formel | Endwert |
  |---|---|---|
  | Heerhaufen | 40 + 300 | 340 |
  | Waldleute | 25 + 200 | 225 |
  | Raubgesindel | 12 + 160 | 172 |
  | Gegenangriff | 45 + 260 | 305 |
  | Wegelagerer | 20 + 130 | 150 |

  Die Schwelle der Belagerung folgt derselben Kurve (40 + 300). Zu Überfällen kommen zusätzliche Wachen, je
  15 Tage eine, höchstens 10.

**Ergebnis (3 × 50 Jahre, mittel A/B und schwer, 0 Fehler):**

| je Jahrzehnt | 1–10 | 11–20 | 21–30 | 31–40 | 41–50 |
|---|---|---|---|---|---|
| Neue Fehden vorher (Mittel der 3 Läufe) | 77 | 52 | 33 | 15 | 21 |
| Neue Fehden nachher | 98 | 71 | 58 | 52 | 56 |
| Orte genommen vorher | 29 | 28 | 18 | 4 | 7 |
| Orte genommen nachher | 47 | 38 | 25 | 29 | 22 |

| am Ende von Jahr 50 | vorher | nachher |
|---|---|---|
| Beschädigte Häuser | 5583–5707, steigend | 4026–4257, gleichbleibend seit Jahr 20 |
| Grafen ohne Land | 5–14 | 2–8 |
| Mannschaft aller Herren | 1105–1313 | 1354–1566 |
| Gold Median | 1233–1317 | 1248–1308 |
| Spielstand | 3,05–3,06 MB | 3,05 MB |
| Huldigung verweigert / unterworfen / Sitz zurück (je Lauf) | – | 24–39 / 7–16 / 14–29 |

Rechenzeit: 19–26 s je Spieljahr.

Was bleibt:
- Die Fehden pendeln sich nach dem ersten Jahrzehnt bei etwa der Hälfte ein.
- Häufigster Grund gegen eine Fehde mit dem Nachbarn ist jetzt das Lehnsband (rund 30 Herren unter einem
  gemeinsamen Herrn). Vasallen gibt es am Ende 37–44.
- Die kleinen Kronen (Welfen, Norweger, Venedig, zeitweise Großpolen) halten nur so viele Leute, wie ihr
  Einkommen trägt. Ihr Schatz steht deshalb nahe 0, aber ohne Fahnenflucht.
- Die offene Steuer des untätigen Helden wächst, weil niemand zahlt; das ist im Lauf gewollt.

## Gelieferte Geräusche und neuer Name (0.8.47)

**Geräusche.** Die Pakete Prio A, B und C Teil 1 (409 Dateien) sind eingebaut. 406 liegen unter `assets/sound/id/`; drei waren stumm und fehlen. 214 davon klingen sofort, weil es ihre Stelle im Spiel schon gibt; die übrigen warten auf ihre Dinge. Vor dem Einbau:
- Lautheit angeglichen (EBU R128: −18 LUFS, Klangbetten −22 LUFS).
- Kanäle festgelegt: Mono für alles mit Ort, Stereo für Klangbetten.
- Schleifen und Klangbetten nahtlos gemacht.

Werkzeuge: `tools/geraeusche_pruefen.py` und `tools/geraeusche_normalisieren.py`. Einzelheiten und Auffälligkeiten stehen in `assets/sound/GERAEUSCHE.md`.

**Laden.** Vorher lud das Spiel alle Einzelgeräusche beim Start. Bei 263 Aufnahmen wären das entpackt rund 285 MB, ohne die Klangbetten. Deshalb jetzt:
- Beim Start werden nur kleine Dateien vorab geladen (bis 32 KB, `GERAEUSCH_GROESSE` aus dem Bau).
- Der Rest lädt beim ersten Gebrauch. Ein Einzelgeräusch erklingt nach dem Entpacken, wenn das höchstens 0,8 s dauert.
- Entpackte Aufnahmen belegen höchstens rund 160 MB. Darüber fliegen die am längsten unbenutzten wieder hinaus, nie ein laufendes Klangbett oder eine laufende Schleife.

Messung (Probe mit allen 406 Aufnahmen kurz hintereinander):
- 73 MB nach dem Start;
- höchstens 234 MB im Ansturm;
- danach wieder 131 MB.

Die Einzelseite `dist/…html` bettet die Aufnahmen nicht ein; das Setup legt sie als Dateien daneben.

**Name.** Das Spiel heißt jetzt „Occidens – Europe 1194“:
- Fenster, Startbild und Vorspann: „Occidens – Europe 1194“.
- Programm, Setup und Ordner: „Occidens Europe 1194“, ohne Gedankenstrich, damit Dateinamen überall gehen.

Was sich nicht ändert:
- Interne Schlüssel bleiben: Spielstand-Schlüssel, App-Kennung, LAN-Kennung, Paketname. Alte Spielstände bleiben damit gültig.
- Das Desktop-Spiel übernimmt beim ersten Start Spielstände und Einstellungen aus dem alten Benutzerordner `A Knight's Tale`.
- Das Setup räumt eine alte Installation unter dem früheren Namen ab: Programmordner, Verknüpfungen und Eintrag unter „Apps“. Die Spielstände liegen nicht im Programmordner und bleiben.

## Startmenü, Ladung, Bauernaufgebot, Brücken (0.8.59)

**Hauptmenü.** `#title-menu` (index.html) ist der erste Schritt; main.js `titleStep('menu' | 'gross')` schaltet zwischen Menü und Formular:
- Kleine Kampagne: startet sofort mit den Grundwerten des Formulars (Heimkehr nach Ashcombe, Ratgeber an) und mit `G.s.england` (eigene Welt, siehe unten).
- Große Kampagne: `#setup-form` mit Grafschaftskarte `#gk-map` und Auswahl `#gk-seat` (nach Reich geordnet). Der Held beginnt als Herr der Grafschaft, derselbe Weg wie im Mehrspieler.
- Lautstärke: audio.js `musicVol`/`sfxVol` (0 bis 1, `localStorage` `ritter-musik-pegel`, `ritter-geraeusche-pegel`). Musik läuft über `fileBus` und `dry`, Geräusche über `sfxBus` und `bedBus`. ui.js `lautRegler()` zeigt dieselben Regler im Startmenü (`#title-laut`) und in den Optionen.

**Bauernaufgebot.** data.js: Gerät mit `bauer: true` (Mistgabel `kind 'speer'`, Sense `'axt'` beidhändig, Feldhacke `'axt'`), beim Schmied nicht zu kaufen (economy.js). Truppen mit `waffen: [...]` verteilen ihr Gerät nach der Nummer des Mannes (banner.js `troopWaffe`), kein Schild. Beim Laden bekommt das alte Aufgebot das neue Gerät.

**Name nach Rang.** banner.js `TROOP_ONES`: Wer nur den Gattungsnamen seiner Truppe trägt, heißt nach der Beförderung nach der neuen Truppe. Veteranen mit eigenem Namen behalten ihn. Alte Stände werden beim Laden berichtigt.

**Ladung.** ui.js `ladungView`: Füllbalken, Verpflegung aus `supplyState()` (Rationen, Tage), Waren nach `LADUNG_ART` gruppiert mit Schätzwert `GOODS[g].base`, in der Burg „Ins Lager“. castle.js `cargoCapTeile()` liefert die Bestandteile von `cargoCap()` zum Anzeigen.

**Gesetzlose vor den Mauern (F9).** units.js `hinterMauern(x, y)` (Ort mit Mauer samt Mauerband) und `vorDenMauern(s, x, y)`. Gruppen der Gesetzlosen (`DRAUSSEN`) entstehen dort nicht, wählen dort kein Ziel, und wer drin ist, wählt einen Platz vor dem Tor. verkehr.js legt weder Lauerer noch Hinterhalte hinter Mauern.

**Säge (F10).** audio.js `playWork`: Eine Aufnahme startet erst wieder, wenn die laufende bis auf 1,5 s verklungen ist (`workBis[id]`). `WORK_VOL`: Säge 0,28, Amboss 0,7, sonst 0,95. Probe: in 30 s Burg statt 8 nur noch 4 Anläufe, nie zwei Sägen zugleich.

**Brücken (W28).** `tools/bruecken_baukasten.py` baut je Stoff (`holz`, `stein`) sechs Teile (`x`, `y`, vier Ecken), Sommer und Winter, 24 Bilder als `haus_bruecke_<stoff>_<teil>`:
- Fahrbahn so breit wie ein Feld (3,3 m), Unterbau bis unter den Wasserspiegel.
- Holz: Bohlen quer zur Fahrt, Längsträger, Pfahljoch mit Streben und Eisbrecher in der Feldmitte, Geländer mit Schwelle, Handlauf und Mittelholm.
- Stein: Rundbogen je Feld mit Wölbsteinen, halbe Vorköpfe an den Feldrändern (zwei Felder ergeben einen ganzen Pfeiler), Bruchsteinbrüstung mit Kalkstein-Deckplatten, Pflaster auf der Fahrbahn. Ecken sind gemauerte Blöcke.
- render.js `drawBridgeSprite` nimmt zuerst das Baukastenbild (`kitPick`), sonst wie bisher.
- `brueckeArt(W, i, j)` entscheidet je zusammenhängender Brücke einmal (Zwischenspeicher je Welt): Stein, wenn ein Feld der Brücke oder daneben gepflastert oder Steinweg ist, wenn die Brückenmitte nahe einer Stadt oder einem ummauerten Ort liegt (`clear + 6` Felder) oder in Flandern; sonst Holz.

**Grafschaftskarte (W22).** shiremap.js, für `#gk-map` (große Kampagne) und `#lb-map` (Lobby):
- `lmBuild` rechnet einmal die Grenzen im Raster (`LM_CELL` Felder je Zelle) als Pfade in Kachelmaß: `grenzeG` zwischen Grafschaften desselben Reichs, `grenzeR` zwischen Reichen, gleichartige Kanten einer Reihe zusammengefasst. Dazu `segG`/`segR` als Zahlenfelder und `coastT` (Küste).
- Ausschnitt je Element-ID in `LMV` (`{x0, y0, w}` in Kacheln), damit er einen neuen Aufbau der Lobby übersteht. `lmClamp` hält ihn in `LM.view`, Zoom 1 bis `LM_ZOOM_MAX` (10).
- Ausgaben: `lobbyMapZoom(cv, f, px, py)` (um den Zeiger), `lobbyMapPan`, `lobbyMapReset`, `lobbyMapZoomLevel`. `lmBind` hängt einmal je Element Mausrad, Ziehen (ab 5 px, mit Zeigerfang), Doppelklick und die Knopfleiste `.lm-zoom` an. Ein Klick bis 350 ms nach dem Ziehen wird in der Fangphase verschluckt.
- Farben: `LM_FARBE` je Reich, je Grafschaft um 0, 16 oder 30 % aufgehellt. Spielergrafschaften mit der Spielerfarbe gemischt. `lmFarben` rechnet das Rasterbild nur neu, wenn sich Wahl, Zeiger oder Spieler ändern (Schlüssel `LM.offKey`), Verschieben und Zoomen zeichnen nur (etwa 3 ms je Bild).
- Zeichnen in Kachelmaß (`kachel()`), Strichbreiten durch `k` geteilt. Ab 1,5-fach streicht `lmSichtPfade` nur die Grenzstücke im Ausschnitt: Ein gestrichelter Pfad über ganz Europa hat bei starkem Zoom zu viele Strichstücke, dann lässt Chrome den ganzen Strich weg.
- Namen: Reiche weit weg groß, ab 2,5-fach blass. Große Städte bis 2,2-fach, danach alle Grafschaften, größte zuerst, ohne Überdeckung.

**Kleine Kampagne: England-Welt (W23a).** `generateWorld(seed, { england })` (world.js), gespeichert als `G.s.england`:
- Nur Orte der Reiche `ENGLAND_REALMS` (`en`, `wa`). Das Gelände bleibt ganz Europa.
- `englandGrenze(W)`: `W.grenzBand` sind schottische Felder bis `GRENZ_BREITE` (3) vor englischem Land, in `wallStatic` Bit 4. Sie sperren wie eine Mauer, auch über zugefrorene Flüsse. Die Linie ist geo.js `scotland(lon, lat)` (Solway Firth, dann Tweed).
- `inEngland(W, x, y)` prüft ein Feld (Landmasse in `W.engLands`, auf Großbritannien nicht Schottland). Danach richten sich Spawns, Lager, Höfe, Aufbruch, Landungen (flotte.js) und Nordseefahrten (nordsee.js). `ferryRoutes` lässt Fähren nach Irland und aufs Festland weg.
- `W.engAnteil` (Stichprobe) bzw. `landAnteil(W)`: Lager, Höfe und Banden werden auf Englands Anteil verkleinert. `W.engBox` ist das Rechteck um alle Orte für die Suche nach Gruppenplätzen.
- Heerführer anderer Reiche haben keine Orte (`homeSites`), also ziehen nur die von Richard und Johann. Die Kriegsübersicht zeigt nur den Schauplatz England.

**Kleine Kampagne: Einleitung und Handlungsbogen (W23b, W23c, neu geordnet 0.8.60, ohne Johanns Weg 0.8.62).** kampagne.js. Kapitel, Texte und Ablauf sind ein eigener Entwurf; die Reihenfolge Ruine → Burg → Wirtschaft → Scharmützel → Nottingham → England kommt vom Nutzer:
- Start: main.js `btn-new` startet die kleine Kampagne mit `start: 'ruine'` (Burgstufe 0); mit `G.s.england` und Ruine gibt es 500 Gold und 45 Holz.
- Stand in `G.s.kampagne`: `i` (Schritt), `d` (erledigte Schritte mit Tag), `k` (gezeigte Kapitelnachrichten), `v` (4 seit 0.8.62), `zweig` (immer `r`), `sieg` (geschlagene Banden), `introAus`, `bis`, `frei` (Tag des Endes), `versuch` (Tag des letzten Belagerungsstarts), `vogtGold` (Hilfe beim Überspringen schon gezahlt).
- `KG_KAPITEL` (römische Nummer aus der Reihenfolge der Schlüssel, `KG_ROEM` bis XII), `KG_LEHRE` = die Kapitel der Lehrzeit (`heim`, `jagd`, `aufbau`, `steuer`, `land`, `recht`, `wald`, `belagert`). Kapitelnachrichten sind Gespräche: je Zeile ein Sprecher („Godric: …“), ui.js zeigt sie als Gespräch. `KG_SCHRITTE` in Reihenfolge, je Schritt `ok`, wahlweise `bereit`, `tick`, `ab` und `ziel`:
  - I heim: Ruine in Besitz nehmen (`ratgeberDone('burg')`), Gefolge mustern, Holzfällerlager. Die Kapitelnachricht nennt den Auftrag.
  - II jagd (Lehrzeit mit Robert Locksley, 0.8.62): `l_kommt` holt Robert (`kgRobertHolen`: Gefährte aus dem Wald, Szene), `l_jagd` gibt einmal einen Langbogen (`st.bogen`) und zeigt das nächste Wild (`kgWild`, höchstens 110 Felder von Ashcombe); erlegt zählt `st.jagd`.
  - III aufbau: Rittersaal (`kgBau`: gebaut oder im Bau), Holzburg (`kgBurgBau`: Stufe ≥ 1 oder Bau `burg` läuft). Es gibt nur einen Bauplatz für Baustellen, darum nacheinander.
  - IV steuer: `w_steuer` wartet auf Burgstufe 1, dann kommt der Steuereintreiber von Pontefract (`kgSteuer`, `st.steuerG`; Szene, wenn er 30 Felder vor Ashcombe ist); `w_lauer`: Hinterhalt mit Roberts Leuten am Weg (`kgLauer`, `st.lauer`; Szene, wenn der Zug losfährt), Sieg = `st.lauerSieg`, danach geht Robert in den Sherwood (`kgRobertGeht`).
  - V land: nächste Siedlung (`kgOrt`; Weiler zählen 1,6-fach weiter), handeln, Felder oder Schafzucht, `KG_TRUHE` = 300 Gold.
  - VI recht: vier Mann werben, Auftrag annehmen, Räuberbande schlagen (`G.kampagneSieg` aus units.js `victorySpoils`; `kgBande` nur bis 230 Felder von Ashcombe), drei Siege, `KG_RUHM` = 15 Ruhm.
  - VII wald: Roberts Lager im Sherwood (`w_lager`), Wildbret-Auftrag (`kgWildbretAngebot`), Bündnis (`kgFreundImWald`: Waldleute verbündet, Hob und Wat als Gefährten), dann `w_turnier` (ruft ein Turnier aus; `ab`: „Nach dem Turnier“, Robert warnt vor Johanns Leuten).
  - VIII belagert (Johann vor Ashcombe, 0.8.62): siehe unten.
  - IX notts: `r_zug` am Tag nach der Lehrzeit (`introAus`; spätestens Tag `KG_SPAET` = 90, aber nicht mitten in der Belagerung). Die Kapitelnachricht ist nach der Belagerung „Für den König“ (die Lehrzeit ist vorbei), nach dem Überspringen der Bote des Königs: Richard ist gelandet, der Eid aus dem Heiligen Land (Akkon) gilt noch. `tick` → `kgEid`: Hat der Held noch keinen Eid, schwört er `swearTo('richard')` (Chronik: „Du erneuerst den Eid …“). `r_nott`: `kgBelagern(st, 'nottingham', true)` = Königsbelagerung, siehe unten; `ab`: +10 Ruhm, Nachricht „Nottingham ist gefallen“, die auch die Boten mit Angeboten ankündigt.
  - X erbe (Pontefract selbst belagern; nach zehn Tagen eine Königsbelagerung, wenn der Held nahe ist, sonst `takeSeat`), XI krone (`kgEndeRichard`), XII england (`r_england`: `goalProgress('england', 'richard')` zählt Grafschaften; fertig bei `warEnded` = richard oder alle; Ziel = nächster Sitz Johanns aus `theaterSeats`/`sideOfSeat`; `ab`: +20 Ruhm, „England ist geeint“).
- **Lehrzeit geführt (0.8.62, Wunsch des Nutzers: „mehr gescriptet und am Anfang nicht so frei“).** Alles endet, sobald `r_zug` erreicht ist:
  - Bewegungsraum: `kgRadius(st)` je Kapitel: heim, jagd, aufbau, steuer 120 Felder um Ashcombe (Oswin: „Erst die Burg, dann die Welt“); land max(170, Entfernung zu `kgOrt` + 40); recht 240; wald max(260, Sherwood + 40, Turnierplatz + 40); belagert: auf dem Heimweg wie wald, ab `b_johann` 30 Felder (Godric: „wenn Ihr jetzt geht, fällt Ashcombe“). `G.kampagneGrenze(ox, oy, nx, ny)` (units.js `updatePlayer` nach der Bewegung) rechnet den Radius höchstens einmal je Sekunde, sperrt nur Schritte nach außen jenseits des Radius (zurück geht immer) und schreibt den Satz höchstens alle 9 s in die Chronik. Nicht in Gefangenschaft.
  - Bauliste: `G.kampagneBauSperre(id)` (castle.js `buildInfo`, Grund vorn in `reasons`): vor `saal` nur `holzfaeller`, vor `dorf` nur `holzfaeller`, `halle`, `burg`; danach frei. Grund: „Später, sagt Godric“.
  - Ruhe: sim.js `newDay` überspringt mit `G.kampagneSchutz()` Gesandte, Stimmung, Heerfolge (`dailyHeerfolge`), Rat der Herren (`dailyHerrsinnHeld`) und Fehden (testDay und guestDay unverändert).
  - Szenen: `kgSzene(ziel, sek = 4, halt = true)` setzt `body.szene` (style.css: schwarze Balken oben und unten, 8vh, Einblenden), `G.kampagneKamera()` liefert das Ziel für main.js `updateCamera` (langsamer Schwenk, `dt * 2.2`), `G.kampagneHalt(bewegt)` hält den Helden an (units.js `updatePlayer`); eine Bewegungstaste beendet die Szene. `kgBlick(id)` folgt einer Gruppe. Szenen: Robert kommt, Steuereintreiber in Sicht, Steuerzug fährt los, Johanns Heer zieht auf, Johann spricht, Entsatz (ohne Anhalten). `kampagneSkip` beendet eine laufende Szene.
- **Johann vor Ashcombe (0.8.62, Wunsch des Nutzers: Belagerung in der Unterzahl, Johann, dann Richard und Robert, danach das freie Spiel).** Kapitel `belagert` mit drei Schritten:
  - `b_heim`: zurück nach Ashcombe (18 Felder). Die Kapitelnachricht ist der Bauernjunge.
  - `b_johann` (`tick` = `kgJohannTick`): `kgJohannStart` würfelt eine andere, ferne Belagerung aus und ruft `startSiege(heim, 'heer_john', 0.8)` (gut 40 Mann gegen etwa 6 bis 10 Verteidiger der Holzburg); `st.jStart`, Szene aufs Heer, Gespräch „Hinter der Palisade“ (Godric zählt die Leute). Mit der Blockade (`stage` ≠ `anmarsch`) steht `st.jBlock`. `ab`: `kgJohannSpricht` (Gespräch „Prinz Johann“, Szene). `kgJohannHof`: `GROUP_TYPES.johann_hof` (vier normannische Ritter, `count` 0, Spawn `army`) neben dem Lager, Glied 0 heißt „Prinz Johann“, `wait` 99999, Merkmal `kgJohann`.
  - `b_halten`: 50 s (Spielzeit `kgSek()` = Tag × `DAY_LEN` + Uhrzeit, übersteht Speichern) nach der Blockade setzt `kgJohannTick` mindestens eine Leiter und `sg.stormNow = bestEntry(L) || 'leitern'` (`st.jSturm`). Entsatz (`kgEntsatz`), wenn der Sturm 75 s tobt, nach 12 s die Besatzung unter die Hälfte von `def0` fällt oder der Held unter 35 % Leben hat, oder nach 25 s der Sturm vorbei ist. siege.js `entsatzJetzt(R)` setzt `L.relief` und ruft `spawnRelief` sofort (`heer_richard`, 75 Mann, Glied 0 „König Richard“, `st.rHeer`); `kgRobertBande`: Waldleute ×2,5 aus der Flanke, Glied 0 „Robert Locksley“, Fehde mit dem Heer (`st.rBande`). Entsatz und Bande tragen `g.sucht`: units.js `updateGroupMember` lässt Glieder ohne Feind in 22 Feldern auf ein Glied des Fehdegegners vorrücken (sonst blieben sie hinter dem Lager stehen, während die Belagerer an der Palisade stürmen), und die Fehde endet erst ab 60 Feldern Abstand. Verliert die Bande ihre Fehde, setzt `kgJohannTick` sie neu; ist das Entsatzheer fort (Laden, geschlagen), kommt es bis zu dreimal wieder (`st.jWellen`). siege.js `reliefTick` beendet mit „entsetzt“, wenn die Belagerer auf 45 % geschrumpft sind.
  - Ende: siege.js `endSiege` ruft `G.kampagneSiegeEnde(sg, how)` → `st.jEnde`; ohne Belagerung nach dem Start `jEnde = 'vorbei'`. `ab` = `kgNachEntsatz`: Johanns Hof zieht nach Nottingham (`forced`, `st.jFlucht`), Richards Heer bekommt Nottingham als `home`, Roberts Bande den Sherwood; Szene, +10 Ruhm, +8 bei den Sachsen, `introAus` = gestern (darum `r_zug` sofort), Nachricht „Der König ist zurück“ in drei Fassungen (entsetzt / gefallen / ohne Entsatz). `kgBelagertAufraeumen` entfernt die drei Gruppen, wenn sie 70 Felder weg und nicht im Kampf sind.
  - Laden: Eigene Merkmale gehen mit `restoreSiege` verloren; „unsere“ Belagerung erkennt `kgJohannsBelagerung` an `army.type === 'heer_john'` und `site` = Heimburg.
  - Überspringen (`kampagneSkip`) mitten in der Belagerung: `endSiegeNow('abgezogen')`, die drei Gruppen verschwinden, `jFlucht`. Der späte Bote (`KG_SPAET`) wartet im Kapitel `belagert`.
- **Merkliste aus dem Spieltest (0.8.63):**
  - W30: Schritte mit `bereit` können `wartTick(st)` haben (läuft in `kampagneTick`, solange `bereit` falsch ist) und `wink` (Liste der Knöpfe). `w_steuer` wartet auf Burgstufe 1: `warte`-Text nennt R und T, `wink: ['ride', 'fast']`, `wartTick` zeigt nach 6 Spielsekunden (`kgSek`) einmal das Gespräch „Zwei Tage Pfähle“ (`st.wartAb`, `st.wartTipp`). `G.kampagneWink(tool)` (ui.js Befehlsleiste, Klasse `wink`, style.css `winkPuls`): nie im Mehrspieler, nicht bei laufendem Zeitraffer, Reiten nur mit Pferd und abgesessen.
  - W31: verkehr.js `G.kgSteuerSenden` setzt den Steuereintreiber der Kampagne auf die Straße (`wegSpot(home, 30, 40, Richtung Vogt)`), wenn Pontefract weiter als 45 Felder ist. `kgSteuerWeit(st)` (über 22 Felder): Zeitraffer leuchtet, Text „Mit T (Zeitraffer) ist er schneller da“.
  - F12: verkehr.js `onGroupDestroyed` ruft für `g.kgSteuer` `G.kampagneSteuerUeberfall(g)`: `steuerDa = 0`, `steuerUeberfall`, `lauerSieg`, `truhe` = Truhe des Zugs (mindestens 150). `w_steuer.ab` schweigt dann, `w_lauer.ab` zeigt „Ohne Kapuze“ statt „Die Truhe des Vogts“. `G.kampagneSteuerSperre` sperrt den regulären Steuerbesuch nur bis `w_steuer` erledigt ist.
  - W32/W33: zwischen.js `zwischenTick` wartet mit `zwBesetzt(true)` nur noch auf Fragen, Ladebild und die Tafeln, die der Spieler für sich öffnet (`ZW_EIGENE_TAFELN`: Menü, Optionen, Hilfe, Chronik, Fehlerbericht, Sieg); eine andere offene Tafel schließt `G.zwTafelZu` (ui.js `closePanel`), dann endet der Zeitraffer (`G.fast = false`, nicht im Mehrspieler).
  - W34: `G.kampagneBauSperre` im Schritt `acker` nur `felder` und `schafzucht` („Erst Felder oder Schafzucht, sagt Godric“).
  - F13: tournament.js `dailyTourney` lässt `G.s.tourney` stehen, solange `G.tour.stage` nicht `warten` ist. `w_turnier.tick` merkt `st.tjDabei`, wenn der Held mitreitet (`kgTurnierLaeuft(true)`); `ok` auch, wenn danach kein Turnier mehr läuft.
  - W35: castle.js `BELAGERT_NEIN` („Feinde liegen vor der Burg“) vorn in `buildInfo.reasons` bei `homeBesieged()`; `hire`, `startRepair`, `demolish`, `startTypeChange` lehnen ab; banner.js `troopBlock` für die Heimburg.
  - W36: banner.js `mauerBlock(b)` (nicht in der Burg: nur bei `homeBesieged`, nicht in der Bannerschlacht, mindestens ein Mann innerhalb `outerR`/`ringR` + 4), `setMauer` legt solche Banner mit `quartier` + `belagertMauer` in die Burg, `mauerAlle()` für die Belagerungstafel. `mauerLoesen()` (vor `mauerVerteilen` in `updateTroops`) gibt sie frei, sobald keine Belagerung mehr ist. `belagertMauer` wird gespeichert.
  - F14: `kgJohannStart` merkt `st.jHeer`; `kgNachEntsatz` ruft `kgHeerFlieht`: Männer innerhalb des äußeren Rings werden entfernt (Meldung: Waffen hingeworfen, vor das Tor geführt), der Rest bekommt `forced` Richtung Nottingham und lange Ruhe; `kgBelagertAufraeumen` räumt auch `jHeer` ab.
  - Probe: `merk_probe.cjs` (Schritte gesetzt, Belagerung und Turnier kurz nachgestellt), `kg4_probe.cjs` prüft W35/W36 und F14 in der echten Belagerung.
- **Lehrzeit-Fokus (W37, 0.8.64):** kampagne.js `KG_FOKUS` ordnet jedem sperrbaren Teil (`tafel:<art>`, `tool:<name>`, `hud:<wert>`, `reiter:<tafel>:<reiter>`) den Schritt zu, ab dem er frei ist (`null` = erst nach der Lehrzeit), mit Namen für die Meldung. `G.kampagneFokus(was)` gibt '' (frei) oder den Grund („Noch gesperrt: … (ab dem Kapitel „…“)“, „(kommt in diesem Kapitel noch)“, „(erst nach der Lehrzeit)“); gesperrt wird nur, solange `kgLehrSchritt(st)` gilt (Kapitel in `KG_LEHRE`, nicht `frei`, kein MP).
  - ui.js `fokusSperre(was)`; `fokusLeisten()` (aus `updateHUD`, mit Signatur-Zwischenspeicher) setzt an der Befehlsleiste `gesperrt`, `aria-disabled`, `data-sperre` und an der Kopfleiste `fokus-aus` (Ruhm, Gefolge, Ladung). `openPanel` lehnt gesperrte Tafeln ab; `renderPanel` springt von einem gesperrten Reiter auf den ersten freien und zeichnet gesperrte Reiter grau mit Grund in der Erklärblase; die Reiter-Aktion lehnt ab.
  - main.js `fokusGesperrt(was)` vor `tool()` (`TOOL_FOKUS`) und vor den Tasten f/1/2/3/9 (`tool:order`) und t (`tool:fast`). erklaer.js `tipContent` hängt `data-sperre` als `.tip-sperre` an. style.css: `.gesperrt` (grau, `not-allowed`), `.fokus-aus` (versteckt).
  - `kgBeginne` ruft `kgFokusNeu(alt, neu)`: Meldung „Neu in der Befehlsleiste: …“ (`KG_FOKUS_KNOPF`) bzw. am Ende der Lehrzeit „Alle Knöpfe, Reiter und Anzeigen sind jetzt frei“. `G.kampagneWink` lässt im Schritt `gefolge` den Gefolge-Knopf und im Schritt `dorf` die Karte leuchten, bis die Tafel offen ist.
  - Probe: `fokus_probe.cjs` (Knöpfe, Tasten, Erklärblase, Reiter in Burg, Gefolge, Karte und Ort, Kopfleiste, Freischalt-Meldungen, Überspringen).
- **Erster Auftrag von selbst (W38, 0.8.65):** kampagne.js `kgAuftragOrt(st)` (nächstes Dorf, meist Saxilby), `kgAuftragGeben(st)` legt beim Beginn von „Recht und Ordnung“ einen Wegelagerer-Auftrag an (`kgQ`) und setzt ihn angenommen; Schritt `auftrag` wartet auf dessen Abgabe. Bei der Abgabe `G.kampagneAuftragHinweis` (Oswin-Zuruf, ui.js `townQuests` zeigt `.kg-auftrag-hinweis`, der Reiter Aufträge bekommt `h3.kg-wink` mit `@keyframes kgWinkText`, ohne Bewegung bei `prefers-reduced-motion`). Probe: `w38_probe.cjs`.
- **Pilgerstab (W39, 0.8.65):** tools/waffen_neu.py `pilgerstab()` (Esche, Knauf, Kürbisflasche) → assets/gegenstaende3d/pilgerstab_{0,45,80}.webp. data.js Gegenstand `pilgerstab` (Stangenwaffe, wenig Schaden), `NPC_TYPES.pilger.eq`; render.js `GEG3`/`WEAPON_GEG` mit `pilgerstab:lang:1.75:0.57`, Schwung `stab`. units.js und banner.js lassen ihn aus der Beute. Probe: `w39_probe.cjs`.
- **Lehrzeit-Turnier (W40, 0.8.65):** tournament.js `turnierAusrufen(lehr)` setzt `tr.lehr` (nicht im MP) und senkt das Können aller fremden Ritter auf 0,12–0,30; ein schon ausgerufenes, noch nicht laufendes Turnier wird umgestellt (wartende Runde mit `endTour` neu). `tjLehr(t)` schaltet: Zielfeld × `TJ_LEHR_ZONE` 1,9 (höchstens 0,42) mit erklärender Beschriftung, Anlauf × `TJ_LEHR_TEMPO` 1,3, Sitz + `TJ_LEHR_SITZ` 0,35 für den Helden, `tjLehrQ` hebt die Güte des Helden: im goldenen Feld 0,5 + q/2 (Bruch oder Abwurf möglich), knapp daneben (Abstand < Feldbreite) 0,25 = Treffer, viel zu früh (q < 0) Fehlstoß statt Pferdetreffer; die Gegner zielen mit Können + Zufall(−0,45 … +0,1) statt (−0,38 … +0,22) und treffen nie das Pferd, Gleichstand gewinnt der Held. Durchgerechnet (`w40_mc`, 20 000 Turniere, Gegner 0,12–0,30): Spieler mit ±0,11 Streuung und 1/6 viel zu früh gewinnt das Turnier in 94 % (vorher 68 %), mit ±0,16 und 1/5 in 86 % (vorher 26 %), mit ±0,22 und 1/4 in 73 % (vorher 9 %). `beginMatch` lässt Oswin in Runde 1 die Leiste erklären (`sprechZeile`). kampagne.js `w_turnier.tick` und Roberts Rat rufen `turnierAusrufen(true)`. Probe: `w40_probe.cjs` (mittelmäßiger Spieler ±0,11, jeder sechste Stoß viel zu früh, gewinnt das Turnier).
- **Lager nicht jenseits des Flusses (F15, 0.8.65):** siege.js `wasserDazwischen(a, b)` tastet die Strecke in halben Feldern auf `T.WATER` ab (auch Eis). `lagerAnLand(s, x, y)`: kein Wasser zwischen Punkt und äußerstem Ring + 1. `findCamp` nimmt in den ersten sieben Versuchen nur solche Lager, der Anmarschpunkt liegt nicht jenseits des Wassers; `lagerPunkt` (Lagerplatz W3) ebenso. `setupWalls` wählt die Bresche nur an Mauerstücken, vor denen fester Boden liegt und von denen kein Wasser zum Lager führt (sonst `ersatz`). `lagerPruefen(sg)` (einmal je Belagerung im nahen Tick): Steht das Lager jenseits des Wassers, neues Lager über `findCamp`, Zelte und Bliden neu (`makeSiegeObj`), Heer ins neue Lager, Bresche neu (eine offene wird wieder Mauer und über `openBreach(sg, true)` an der neuen Stelle geöffnet; geschlossene Tore werden dafür kurz freigegeben), laufender Sturm bricht ab und beginnt über `stormNow` neu. Probe: `f15_probe.cjs` (Lager vor Nottingham auf der Burgseite, Lager ans Südufer gelegt → Umzug, Sturm durch die Bresche, Nottingham fällt).
- **Feindliche Heere kämpfen (F17, 0.8.66):** Zwei verfeindete Heere zogen nebeneinander her. Ursachen und Abhilfe: (a) Ein Heer behielt nach seiner Belagerung `siege` (nur `siegeDone` kam dazu); units.js `groupsFeud` prüfte `lagerHeer` und ließ es nie mehr kämpfen. Jetzt zählt nur eine laufende Belagerung (`siege && !siegeDone`). (b) Nach einem Entsatz bekam das geschlagene Belagerungsheer `peace = G.time + 120`, das Entsatzheer verlor sein Ziel: siege.js `reliefTick` merkt sich das Entsatzheer als `sg.nachsetzer`, `endSiege` ('entsetzt') gibt den Belagerern nur 10 s Vorsprung und setzt das Entsatzheer auf sie an (`foe`). (c) Kampagne: Johanns fliehendes Heer bei Ashcombe hatte `peace = G.time + 99999` (kampagne.js `kgHeerFlieht`, jetzt 10 s), `kgNachEntsatz` setzt Richards Heer darauf an. (d) Greift ein feindliches Heer dich an, stößt ein Heer seiner Gegner in 40 Feldern dazu (`checkFeuds`, Helferschleife; vorher waren Heere ausgenommen): erst heran (`foe`, chooseDest), unter 22 Feldern die Fehde. Eine Fehde zweier Heere endet erst bei `ARMY_FEUD_WEIT` (40) Feldern Abstand statt 26 (sonst brach sie im Handgemenge ab und gab 20 s Frieden). (e) herren.js `herrMaterialize`: ein Herr, der die Seite gewechselt hat (`herrKasse(l).partei`), reitet in der Farbe und Partei seiner neuen Seite.
- **Der rechtmäßige König (W42, 0.8.66):** haeuser.js `hsZuRichard(test)` (jeden zweiten Tag in `dailyHaeuser`, nur Gastgeber, nicht während der Lehrzeit `G.kampagneSchutz`, nicht nach Kriegsende): Chance `HS_UEBERLAUF` (0,16) × (0,3 + 1,4 · Anteil Richards an der Stärke beider Seiten) × min(1, 0,35 + Tag/90). Bewerber: Grafen Johanns in England und Wales, nicht Herrscher, nicht tot, gefangen, im Aufstand, kein Vasall eines Menschen und nicht unter einem anderen Herrn. Gewicht: mehr Sitze Richards in 260 Feldern, geringe Hausmacht, Art (Gelb und Grün eher als Rot und Blau). Der Graf und seine Untervasallen bekommen `partei = 'sachsen'`, ihre Grafschaftsburgen gehen still an die Sachsen (`claimShire`), Richards Heerführer bekommen ein Drittel seiner Leute (bis 60), Johanns verlieren 60 % davon (`hsHostSchwaechen`, nie unter 30), Moral +4/−3. Meldung (immer in der Chronik, auch für Mitspieler) „… sagt sich von Prinz Johann los und huldigt König Richard als dem rechtmäßigen König. 3 Orte wechseln die Seite, 2 Vasallen gehen mit.“
  - `hsToreAuf(test)` (täglich): Halten mindestens die Hälfte der Grafen in England und Wales zu Richard, öffnet mit `HS_TORE` (0,12) × (Anteil − 0,4)/0,6 am Tag eine Grafschaftsburg Johanns dem König die Tore (`takeSeat`, Moral +3/−3): eher dort, wo Nachbarburgen schon zum König halten; nie die letzten zwei (um die wird gekämpft), nicht die belagerte, keine mit einem Heerführer Johanns ab 60 Mann. Kleine Kampagne: erst im letzten Kapitel (`G.kampagneToreZu`, ab `r_england`), Nottingham und Pontefract bleiben Sache des Helden.
  - heerfuehrer.js: `HOSTS.richard.qual` 1,15 (Kreuzfahrer; vorher 1, Johann 1,05).
  - Messlauf (`f17_lauf.cjs`, 120 Tage nach der Lehrzeit, ohne Tore und alte Qualität): Grafen Johanns 12 → 1, neun Überläufe (Tag 15, 61, 63, 79, 95, 101, 103, 105, 121), Johanns Heerführer blieben aber stärker (Sitze 5/14). Probe: `f17_probe.cjs` (A Heer nach Belagerung kämpft, B Heer greift ein, C Entsatz setzt nach, D Überlauf, E Tore).
- **Sprachen (W41, 0.8.65):** Übersetzt wird nur die Ausgabe, Spiellogik und Spielstände bleiben deutsch. sprache.js: `spracheStart()` (aus `boot`) hängt einen `MutationObserver` an `document.body` (Textknoten, `title`, `placeholder`, `aria-label`, `alt`; nicht in SCRIPT/STYLE/TEXTAREA/INPUT, `contentEditable` und `[data-noi18n]`), umhüllt `CanvasRenderingContext2D.fillText/strokeText/measureText` und `alert/confirm/prompt`. `tr(s)`: genauer Treffer in der Tabelle, sonst Muster mit `{}` (Index nach den ersten drei Zeichen des Anfangs), eingesetzte Werte werden eine Stufe tief selbst übersetzt; Ergebnisse im Zwischenspeicher (`Map`, geleert ab 30 000). Schlüssel normalisiert (`spNorm`, Leerraum, `{name}` → `{}`). Beim Wechsel zurück auf Deutsch stellt `spZurueck` die gemerkten Originale wieder her.
  - Wahl: `opts().sprache` ('auto', 'de', 'pl'); `auto` = Setup-Wahl (`ritterDesktop.info().sprache` aus `sprache.txt` im Programmordner, desktop/main.js `setupSprache`) oder Systemsprachen (`app.getPreferredSystemLanguages()` bzw. `navigator.languages`; Polnisch, wenn eine pl-Sprache vorkommt und die erste nicht Deutsch ist). Hauptmenü `#title-sprache` (main.js `titelSprache`), Optionen „Sprache · Język“ (ui.js `optionenPanel`, Aktion `sprache`), `G.onSprache` zeichnet Menü und Kopfleiste neu.
  - Code, der DOM-Inhalt vergleicht, merkt sich den deutschen Text: ui.js `updateHUD` (`el.__de`), `confirmDialog`/`G.uiDialogZu` (`dataset.de`), lobby.js (`el.__html`).
  - Setup: desktop/installer/setup.nsi mit `MUI_LANGDLL_DISPLAY` (Deutsch/Polnisch, Vorschlag nach Windows-Sprache, gemerkt unter HKCU), Sprachtexte `TXT_STARTEN`/`TXT_DEINST`, schreibt `sprache.txt` ('pl' oder 'de').
  - Texte: tools/sprache_auszug.mjs (acorn) zieht alle deutschen Bildschirmtexte aus src/*.js und index.html (Zeichenketten, Vorlagen mit `{}` für Werte, HTML in Stücke an den Tags, Attribute). Übersetzungen liegen in tools/sprache/pl/*.json (deutscher Text → polnisch mit `{1}`, `{2}`), tools/sprache_mischen.mjs prüft die Platzhalter und schreibt src/sprache_pl.js. `node tools/sprache_auszug.mjs --fehlend --sprache pl` listet, was noch fehlt. Dateien werden nach Namen gemischt (`_basis.json` zuerst), spätere gewinnen; `zz_nachtrag.json` sammelt Nachbesserungen von Hand (Füllwörter, die das Spiel einsetzt: „flussab“, „isst“, „er“/„sie“, „an“/„aus“).
  - `{-n}` in einer Übersetzung: Wert n wird verbraucht, aber nicht gezeigt (deutsche Endungen und Artikel wie `Tag{}` → „dni{-2}“, „auf {} {}“ mit „dem“/„der“ vor dem Fluss).
  - F16 (0.8.66): Halb übersetzte Meldungen. Wertfolgen ohne Trenner („Der {}{} beginnt.“) werden an Leerzeichen und Satzzeichen geschnitten (`trenn` je Lauf, `spSchnitte`); Klammerwerte „(…)“ und Muster mit nur einer Lücke kosten keine Tiefe; genauer Treffer auch ohne Schlusspunkt (Vorzeichen-Sätze); Aufzählungen „+20 Gold, 5 Abgaben …“ auch als eingesetzter Wert; Wert nach Satzende groß („… pada! Książę John“). Bruchstück-Muster (≤ 40 Zeichen fest) nehmen keine ganzen Sätze und keine „, “-Listen als Wert. Fürwörter als Lückenwerte (sein/seine/ihre/ihm …) → „jego/jej/mu“, rückbezüglich („swoje ziemie“) über eigene Einträge mit `{-n}`. Titel vor Namen über `Titel <Wort>` vor dem allgemeinen Eintrag („Titel Ritter“ → rycerz statt „Rycerze“). Prüfung: Langlauf England auf Polnisch (240 Tage, 777 Chronik-/Lagemeldungen) ohne deutsche Reste.
  - Gespräche: Kampagnentexte sind Absätze mit Zeilen „Sprecher: „Rede““; die Tabelle hat sie als ganzen Absatz (Leerraum normalisiert). `spZerlegen` (in `spBauen`) zerlegt deutschen und polnischen Absatz an den Anführungszeichen („…“ bzw. „…”) und legt, wenn beide gleich gebaut sind und die Längen passen, Paare für Erzählung, Sprecherkopf („Godric, dein alter Vogt“, auch der Zusatz hinter dem Komma) und jede Rede an. `spZeile` übersetzt eine Zeile „Kopf: „Rede““ dann stückweise (Zwischensequenz und Kasten zeigen Zeile für Zeile), ebenso „Titel: Absatz“ aus der Chronik.
  - Zusammengesetzte Zeilen (Reihenfolge in `spZeile`, nur in der obersten Stufe): Tabelle, Muster, Gesprächszeile, Rede allein („…“ in der Sprechblase), „Titel: Absatz“, dann `spAufzaehlung` (Stücke an ` · `, `; `, `, ` je für sich, nicht wenn ein Stück eine Satzgrenze hat; bei `, ` höchstens 8 kurze Stücke ohne Satzzeichen), dann `spMitZahl` („Sold −4“, „Gold: 500“: Name übersetzen, Zahl bleibt), zuletzt der Satz-Rückfall (Zeile an `.!?;` teilen, von links die längste Satzfolge, die es als Ganzes oder mit „. “ davor gibt; ein Satz ohne Treffer geht durch Aufzählung und Zahl-Regel). Muster-Lücken dürfen leer sein (`(.*?)`). Ein Muster, dessen fester Text weniger als die Hälfte der Zeile ausmacht, gilt nicht, wenn ein langer Wert unübersetzt deutsch bliebe (`spMuster`, Halbübersetzung). Schlüssel `{}Rest` mit Übersetzung `{1} …` (und umgekehrt) legen zusätzlich „Rest“ allein an (Randschlüssel).
  - Gruppen: Ein Element, das nur aus Text und Inline-Tags (b, i, em, strong, span, a …) besteht (`spGruppe`), wird als ganzer Satz übersetzt, aber streng (nur Tabelle, Muster mit genug festem Text oder Gesprächszeile, keine Aufzählung oder Sätze); der längste Textknoten bekommt die Übersetzung, die übrigen werden leer. So gehen Sätze wie „Wirf <b>5 Gold</b> in den Hut“ als Ganzes. `title`, `placeholder` und `aria-label` werden auch an INPUT und TEXTAREA übersetzt (ihr Wert nicht).
  - Wappen: wappen.js beschreibt Wappen auf Polnisch selbst (`wpTextPl`: „W polu czerwonym lew złoty.“, Teilungen, Heroldsbilder, Tinkturen mit Geschlecht und Zahl).
- Spielstände: `v` 4. Aus v2 (0.8.61) über `KG_V2`, aus v3 (frühe 0.8.62 ohne Belagerung) über `KG_V3` auf die neuen Indizes; wer hinter `w_turnier` stand, bekommt `k.belagert` gesetzt und erlebt die Belagerung nicht nachträglich.
- **Keine Wahl der Seite (0.8.62, Wunsch des Nutzers):** Der Held hat mit Richard das Kreuz genommen und vor Akkon an seiner Seite gekämpft. Der eigene Schritt Treueid, Johanns Weg (`j_zug`, `j_halt`) und `kgEndeJohann` sind entfernt. war.js `oathChoices()` gibt bei `G.s.england` nur `['richard']`; `swearTo('john')` scheitert, die Kriegstafel (ui.js) zeigt nur den Eid an Richard. Alte Stände ohne `v`: Schritte ab 15 rücken um eins vor, Johanns Weg (20, 21) springt auf `r_zug`, `k.bote` gilt als `k.notts`.
- **Boten erst im offenen Spiel (0.8.62):** `G.kampagneBotenSperre()` ist wahr, solange die Kampagne läuft, nicht `frei` ist, `d.r_nott` fehlt und `i` ≤ `r_nott`. Dann zählt boten.js `botenTick` keine Ruhe, `dailyBoten` setzt `last` auf heute, und die Aufträge-Tafel verweist nicht auf Boten. Erst nach dem Fall von Nottingham kommen Dienste, Hilferufe und heimliche Geschäfte (die erste Ruhe von 75 s gilt dann).
- `kgBelagern(st, id, koenig)`: Belagert schon ein Heer der Sachsen die Burg (Krieg der Heerführer), wird es zur Königsbelagerung. Eine andere, ferne Belagerung, die den Spieler nicht betrifft, wird mit `siegeAusrechnen` (siege.js) sofort ausgewürfelt, denn es gibt nur `G.siege`. Neuer Versuch frühestens zwei Tage nach dem letzten (`st.versuch`). Königsbelagerung: `startSiege(s, 'heer_richard', 1,4 bzw. 1,1 bei wenig Bildrate, { koenig: true })`.
- **Königsbelagerung** (`sg.koenig`, `L.koenig`): `startSiege` überspringt den Anmarsch (`lagerSofort`: Heer ins Lager, `beginBlockade`). Besatzung halb so groß wie üblich (mindestens 8). belagerung.js `koenigLedger`: zwei Bliden sofort, +120 Holz, +30 Eisen, wenig Pech, Steine und Brandpfeile drinnen, Vorrat ≥ 12 Tage. In `ledgerDay` (`kg`): Nachschub 50 Holz und 10 Eisen am Tag, Bliden ×`KOENIG_WUCHT` (4; auch `wallWear` in Echtzeit), Ausbessern nur ein Drittel, Bliden werden halb so oft zerschlagen, kein Abzug, Moral ≥ 60, nach abgewehrtem Sturm nur einen Tag warten, Sturm durch die Bresche schon ab Verhältnis 0,8, Herold erst bei offener Bresche (oder ab Tag 4). `aiNextWork` baut bis zu drei Bliden und Leitern. `yieldChance` +0,06, mit Bresche +0,3. `enterKeep`: Bei der Königsbelagerung ergibt sich der Bergfried sofort. Sturm darf 320 s statt 200 s dauern. Kein Entsatz für die Burg. Gespeichert über `L.koenig` (`restoreSiege`).
- Belagerung, der sich der Held angeschlossen hat (`siegeCtx`): `lead` heißt nur noch „der Held führt“ (`sg.lead`), `joined` heißt „auf der Seite der Angreifer“. Früher zählte ein Beitritt als Führen; dann baute das Lager keine Werke mehr und entschied nichts (die Belagerung stand still).
- `kampagneTick` (aus `renderKampagne`, höchstens alle 400 ms): bis zu sechs Schritte je Aufruf. Kapitelnachricht einmal je Kapitel, dann `tick`, `ok`, `ab`. Am Ende `kgFrei`.
- Nachrichten: `kgKunde` schreibt in die Chronik (gold) und reiht sie in `kgPost` ein. `kgZeige` zeigt die nächste erst, wenn `#kunde` frei ist und keine Zwischensequenz läuft (`zwischenLaeuft`), auch nach dem Ende.
- Zurufe: Schritte mit `rufe` (Liste „Name: „…““) lassen Oswin oder Robert unterwegs etwas sagen (`kgRufe` in `kampagneTick`): erste Zeile 12 s nach Beginn des Schritts, dann alle 32 s die nächste, jede einmal, als kurze Sprechblase (`sprechZeile`). Ist der Sprecher nicht in der Nähe, wird es in 8 s neu versucht. Die Grenze der Lehrzeit (`G.kampagneGrenze`) zeigt Oswins Satz ebenso als Blase.
- Kasten: `renderKampagne` belegt `#ratgeber` (Kapitel mit römischer Nummer, Schritte des Kapitels, beim Warten „Auf Nachricht warten“), sonst zeichnet der Ratgeber (`ratgeberNeu`). „Lehrzeit überspringen“ mit Ja/Nein (`kampagneSkip`), springt zum Zug nach Nottingham (`r_zug`); steht die Burg noch als Ruine und wird nichts gebaut, zahlt der Vogt einmal 450 Gold und 60 Holz.
- Ziel: `G.kampagneZiel()` liefert Ort, Name und Höhe für render.js `eventMarks` (`kind: 'ziel'`): gelber Wimpel in der Welt und auf der Minikarte, am Bildrand Pfeil mit Meilen. Randpfeile weichen der Minikarte und dem Kasten `#ratgeber` aus.
- Proben: `kg3_probe.cjs` (Lehrzeit mit Robert bis zum Turnier, Übergang zu VIII, Spielstände), `kg4_probe.cjs` (Bauliste, Bewegungsraum, Belagerung von Ashcombe mit Johann, Sturm, Entsatz durch Richard und Robert, freies Spiel danach, Überspringen mitten in der Belagerung, Spielstände v2/v3), `w23b_probe.cjs` (alter Ablauf, beide Wege), `kg2_probe.cjs` (neuer Ablauf: Ruine bis England geeint, Königsbelagerung mit Nachbau der Blide, Sturm durch die Bresche, Überspringen aus der Ruine, Eid von selbst, Johann nicht wählbar; 42 OK), `bp_probe.cjs` (Boten in der Lehrzeit gesperrt, nach Nottingham da; Bauplätze im Hof von Ashcombe).

**Sprechblasen und Zwischensequenzen (0.8.62, Wunsch des Nutzers: „mach auch sprechblasen und cut scenes“).** zwischen.js, index.html (`#blasen`, `#szenentitel`, `#untertitel`, `#zw-ueber`), style.css (`body.zwischen`, `.blase`):
- Gespräche: ui.js `G.onKunde` gibt einen Text mit Zeilenumbruch (ohne Bild) an `zwischenStart(titel, text)`. Die Szene läuft, wenn nicht Mehrspieler, das Spiel gestartet, die Option `zwischen` an (optionen.js, Menü → Optionen → „Gespräche als Szene mit Sprechblasen“) und mindestens eine Zeile einen Sprecher hat. Sonst wie bisher der Kasten `#kunde.gespraech`.
- Zeilen (`zwZeile`): `Name[, Zusatz| Zusatz]: „Text“` mit einem Namen aus `ZW_SPRECHER` (König Richard, Robert Locksley, Der Fremde, Der Junge, Der Reiter, Prinz Johann, Johann, Robert, Oswin, Godric, Wat, Hob, Du), sonst Erzählung. `ZW_FIGUR` ordnet Namen Figuren zu (Der Fremde und Robert → „Robert Locksley“, Johann → „Prinz Johann“). `zwFigur` sucht Held, Gefährten und Mitglieder von Gruppen im Umkreis von 45 Feldern.
- Ablauf: Läuft eine Tafel, eine Frage, der Vorspann oder der Ladebildschirm, wartet die Szene (`zwBesetzt`). Dann `body.zwischen` (Balken 12vh, Leisten `visibility: hidden`), Titel oben im Balken, Zeile für Zeile: Sprecher mit Figur in der Blase über dem Kopf (Kamera schwenkt über `G.zwischenKamera` dorthin), sonst Untertitel unten (Erzähler kursiv). Lesezeit `zwDauer` = 1,6 s + 0,055 s je Zeichen, zwischen 2,6 und 9 s, wirkliche Zeit.
- Welt steht: main.js `running` mit `!G.zwischenPause()`. `zwischenTick(roh)` läuft in jedem Bild nach `updateCamera`, auch wenn die Welt steht.
- Eingaben: Tasten und Zeigerereignisse in der Einfangphase am Fenster (`zwTaste`, `zwKlick`, mit `stopImmediatePropagation`). Leertaste, Eingabe, E oder Linksklick: nächste Zeile. Escape oder der Knopf `#zw-ueber`: Rest überspringen. Strg/Alt/Meta und F-Tasten gehen durch.
- Kampagne: `kgZeige` wartet auf das Ende, `kampagneSkip` beendet die Szene (`zwischenAus`). Kommt über `onKunde` ein zweites Gespräch, während eine Szene läuft, wird es mit neuem Titel angehängt.
- Kurze Sprechblasen im Spiel: `sprechblase(wer, text, sek)` / `sprechZeile(zeile, sek)`, höchstens vier, nicht während einer Szene; die Welt läuft weiter. Die Sprüche der Dorfleute (render.js `drawSpeech`, `v.say`) bleiben wie sie sind.
- Blasen hängen nur an Figuren in der Welt: Held, Gefährten mit `status === 'party'` (zu Hause oder auf Reisen stehen sie nicht dort) und Mitglieder von `G.groups`, höchstens 45 Felder vom Helden. Sonst Untertitel.
- Für Proben: `G.zwischenAus()`, `G.zwischenTitel()`, `G.zwischenText()` (alle Zeilen der laufenden Szene). Probe `zw_probe.cjs`. Die Proben der Kampagne (`kg2`–`kg4`, `bp`, `gefolge`, `hof_bild`) beenden die Szene in `schliess`, lesen den Titel über `zwischenTitel` und den Ratgeber mit kurz abgenommener Klasse `zwischen` (sonst ist `innerText` leer, weil der Kasten `visibility: hidden` hat); in Warteschleifen mit laufender Welt schließen sie Szenen weiter. `england_probe` prüft die Heimkehr-Szene und beendet sie. `w23b_probe` prüft die alte Einleitung vor dem Umbau (0.8.60) und ist überholt.

**Reiterspiele in al-Andalus (F3).** reiterspiele.js, eingehängt in tournament.js:
- `rsArt(site)`: Orte mit `realm === 'an'` bekommen `tr.art = 'reiter'` (gesetzt beim Ausrufen, in `cheatTourney`, `tourneyHost`, sonst `tourneyArt(tr)` aus dem Ort). Texte von Herold, Anmeldung, Gerede, Karte und Absage richten sich danach.
- Platz: `tourneyRects(lx, ly, n, art)` setzt den Zielpfahl (`RS_ZIEL`, render.js `drawZielpfahl` mit steckenden Rohrspeeren aus `rsStecken()`) statt der Schranke, `REITER_DEKO` statt `TOURNEY_DEKO`. `rideRoute` umgeht keine Schranke.
- Teilnehmer: `LOCAL_KNIGHTS.an` (Namen mit `ibn`, Berberreiter als `fremde`); NPCs mit `tt = 'andalus_reiter'` (Modell soldat_sarazen mit Turban), Wurfspeer, Rundschild, Renner.
- Ablauf in `t.rs` (`st`: `zielwurf`, `rohr`, `ende`; `ph`: `aufstellen`, `lauf`, `sammeln`, `anritt`). `updateTourney` gibt in der Stufe `spiel` an `rsUpdate` ab.
  - Zielwurf: je Reiter `RS_ZW_LAEUFE` Läufe, Richtung nach Zelt, Wurf bei `RS_ZW_KW` des Laufs. Güte über die Zielleiste (`t.aim` mit `label`), NPCs `rsNpcQ`. Wertung `rsZwWerten`.
  - Rohrspeerspiel: anwesende Reiter nach Zielwurf sortiert (bei ungerader Zahl fällt der letzte heraus), im Schlangenmuster auf zwei Gruppen verteilt, Gassen nach Rang. Vier Anritte, abwechselnd greift eine Gruppe an. Wurf bei `RS_AR_WURF`, `rsArWerten` paart je Gasse Angreifer und Gejagten (vorbei, gefangen, Schild, Treffer).
  - Ende: Siegergruppe +1 je Reiter, Rangliste nach Summe, Zielwurf, Zufall. `rsKrone` gibt Preis, Ruhm, Ansehen und `herrenTurnierSieger`.
- Mehrspieler: Der Gastgeber rechnet und schickt bei jeder Wendung und jede Sekunde den ganzen Stand (`{e: 'rs'}` über `tjSend`), Gäste spiegeln ihn (`rsApply`, `rsSpaet` für spät Gekommene). Die Wurfgüte des Gastes geht als `lanze` mit `rs: 1` zum Gastgeber (`rsLance`), der bis 1,2 s darauf wartet.
- Proben: `rs_sp.cjs` (Einzelspiel bis zur Rangliste), `mp_rs.cjs` (Gastgeber und Gast, gleiche Punkte, Gruppen, Rangliste), `tjost_sp.cjs` (Tjost unverändert).

**Hospiz, Feldscher und Heilung (F11).** units.js, banner.js:
- Regeneration außerhalb des Kampfes (`combatT <= 0`) für Held, Gefährten und Bannertruppen (`G.s.troops`, nicht in der Bannerschlacht `G.bb`): `maxHp * 0.015 * dt`, mal Hospiz-Faktor unterwegs `[1, 1, 1.5, 2][stufe]` (nur im Umkreis `FELDSCHER_R` des Feldschers), mal 5 nahe der Heimburg (`HEIL_BURG_R` oder `imHeimHof`), mal 3 für den, den der Feldscher gerade pflegt.
- Sichtbar: grünes ✚ (`G.fx` Text) über Heilenden an der Burg alle 2,2–3,4 s, über dem Gepflegten alle 0,9 s.
- Feldscher (`feldscherTick`): ab `bLevel('hospiz') >= 2` als neutrale Zivilfigur (`G.feldscher`, Mönchsgewand, nie Ziel, in `rebuildUnits`). Nicht an Bord, nicht in Gefangenschaft/Genesung, nicht im Turnier. Folgt hinter dem Helden; steht der Held still und ist kein Kampf, sucht er jede Sekunde den Verletzten mit dem kleinsten Lebensanteil unter 95 % im Umkreis 10 und geht zu ihm. Fällt das Hospiz unter 2, verschwindet er. Nicht gespeichert, entsteht beim Laden neu.
- Verwundete Truppen (`u.wounded` Tage): `dailyTroops` zieht je Tag `[1, 1.5, 2, 2.5][stufe]` ab.
- Probe: `f11_probe.cjs` (Hospiz 2 setzen, Heer verwunden, an der Burg und unterwegs messen, Hospiz 1 → kein Feldscher).

**Betriebsort in jeder Grafschaft (W29).** Betriebe gehen in `stadt` und `markt` mit Eintrag in `G.s.towns` und mindestens einer Werkstatt mit Rezept (`betriebArten`), und nur in eigenen Grafschaften (`betriebEigenLand`). Seit W13 hat jede Grafschaft außer ihrem Sitz mindestens eine Stadt (`shireSites`). Die Probe `w29.cjs` (im Regressionslauf, mit `KLEIN=1` für die kleine Kampagne) prüft das für alle Grafschaften und schlägt fehl, sobald eine Grafschaft keinen Betriebsort mehr hat.

**Banner direkt steuern (W1).** banner.js, main.js:
- Fahnen: `bannerFlags` gibt auch ohne Schlacht `id`, `cmd` (Banner in `ruheBanner`) und `sel` (nur bei mehr als einem Banner) aus; main.js wählt beim Linksklick über `bannerFlagAtScreen` und `bannerSelect` (ohne `G.bb` → `bannerRuheSelect`), sobald `bannerRuheAktiv()`.
- Rechtsklick (`orderDorthin`): Liegt unter dem Zeiger eine fremde Figur (`unitAtScreen`), versucht es zuerst `bannerAngriffAuf(u)`.
  - Schlacht: Ziel ist `u.bnr` (Seite ≠ 0). Die gewählten Banner bekommen `zielTgt` und den Befehl Angriff (`bnOwnOrder` bzw. `bnGiveOrder` mit Gehorsam). `bnApplyOrder`/`bnOwnOrder` machen daraus `befTgt`; `bnThink` nimmt `befTgt` als Ziel, solange es kämpft (`bnActive`), keine Flankenwahl daneben. Andere Befehle und `bannerGoto` löschen `zielTgt`.
  - Ohne Schlacht: nur Gruppen mit `engaged` oder `groupHostile`. `ruheZiel` (Banner-Kennung → Gruppe); `troopMarch` greift dann den nächsten lebenden Mann der Gruppe an (wer in Reichweite angegriffen wird, wehrt sich zuerst), vor der Aufholregel (> 32 Felder). `ruheZielTick` löscht das Ziel, wenn die Gruppe tot, aus `G.groups` oder mehr als 60 Felder entfernt ist; bei „Halten“ halten die Männer am Ort.
  - `ruheInDieSchlacht`: Ein offenes `ruheZiel` wird zum `zielTgt` auf das feindliche Banner mit Mitgliedern der Gruppe (Befehl Angriff), danach wird `ruheZiel` geleert.
- Marsch in Formation (`ruheMarsch`, Banner-Kennung → Anker): `ruheStellen` merkt sich je Mann den Versatz `u.aufOff` und startet den Marsch, wenn der Mittelpunkt mehr als 6 Felder vom Ziel steht und die gerade Linie zu mindestens 75 % begehbar ist (`ruheFreieBahn` gibt den Anteil begehbarer Proben alle 1,5 Felder zurück, Wasser auf der Linie ergibt 0). Beim Start bekommen alle gleich ihre Plätze am Ausgangspunkt (sonst liefe jeder einen Tick lang zum Ziel). `ruheMarschTick`: Anker mit 0,85 × langsamster `unitSpeed(u, true)`, gebremst bei mittlerer Abweichung > 1,4 (0,55) bzw. > 2,5 (0,2); Blick in Marschrichtung, auf den letzten 4 Feldern zur Zielfront gemischt; `holdPos` = Anker + gedrehter Versatz. Ende am Ziel, bei anderem Befehl, Angriffsziel oder Schlachtbeginn. `bannerAufstellungAus` und `troopsHold` leeren `ruheZiel` und `ruheMarsch`.
- Probe: `w1_probe.cjs` (Fahne per Mausklick wählen, Marsch 16 Felder geschlossen, Rechtsklick auf eine Bande, Angriffsziel in der Probeschlacht).

**Mauer besetzen und einquartieren (W2).** render.js, banner.js, units.js, siege.js, ui.js, save.js:
- `mauerPosten(site, level, R)` (render.js, zwischengespeichert je Ort, Stufe, Ring und Karte): Wehrgangplätze aus `castleShape` und demselben Baukasten wie die Zeichnung (Stufe 1 Holz, ab 2 Stein, ab 3 Festung). Je Mauerstück ohne Tor und Ecke ein Platz, nach innen versetzt (Holz 0,23, Stein 0,08 Felder), dazu flache Türme je Burgstil (`TURM_FLACH`). Höhe des Wehrgangs aus Blender: Palisade 2,62 m, Steinmauer 5,26 m, Burgturm 8,6 m, Festungsturm 10,2 m, umgerechnet mit `MAUER_PX_M` (≈ 11,9 px/m). Fuß `fx/fy` ist das begehbare Hoffeld innen davor; `vorn` = Außenseite zur Kamera.
- Zeichnung: Ein Mann mit `u.mauer` und `u.mz > 0` wird um `lift × mz` angehoben und ohne Kasten einsortiert: an vorderen Mauern kurz vor dem Mauerstück (Zinnen und Pfähle verdecken die Beine), sonst danach. `toScreen(x, y, lift)` hebt auch Fahne und Klickpunkt.
- Ablauf (`mauerVerteilen` alle 0,7 s, `mauerTick` je Mann): Garnisons- und Quartiertruppen mit `b.mauer`, bei einer Belagerung der Heimburg zusätzlich alle Schützen, bei anderen belagerten Burgen die Schützen der Verteidiger (`sg.def`). Platzwahl: nächster freier Posten, Türme für Schützen günstiger, für Nahkämpfer ungünstiger. Hinauf zum Fuß gehen, 1,2 s steigen, oben feststehen, schießen (Nahkampf nur, wer heranreicht), sonst nach außen blicken. Wird ein Posten begehbar (Bresche) oder zieht sich die Besatzung in den Bergfried zurück, steigt er herab. `mauerWeg` räumt sofort (Banner, Garnison aus, Tod: Fuß).
- Kampf: Auf Männer oben kommt zu Fuß nur heran, wer vom Hof her steht (`mauerFern`); Fernkampf von oben braucht keine freie Sicht; 25 % der Schüsse von unten fängt die Zinne ab. Kein Rückstoß, kein Ausweichen, kein Freischieben für Männer auf der Mauer.
- Einquartieren (`quartier(on)`, nur auf der eigenen Burg, nicht in der Schlacht): alle Feldbanner außer deinem bekommen `b.quartier`, das Gefolge `status = 'garnison'` mit `c.quartier`. `inBurg(b)` = Garnison oder Quartier; überall, wo Garnisonsbanner aus dem Feld fallen, gilt jetzt `inBurg`. Die Grenze von drei Garnisonsbannern zählt nur `b.garnison`. Gespeichert: `quartier`, `mauer` je Banner, `quartier` je Gefährte.
- Tafel Gefolge → Banner: Knopf „Auf die Mauer“/„In den Hof“ je Banner in der Burg, Zeile „Einquartieren“ mit beiden Richtungen.
- Probe: `w2_probe.cjs` (Stufe 1 und 2: Posten, hinauf, auf Mauerfeldern, hinab; Knöpfe; Quartier hin und zurück; Belagerung der Heimburg: nur Schützen oben).

**Lagerplatz vor feindlichen Orten (W3).** siege.js, main.js, ui.js, render.js, holdings.js, mpwelt.js:
- siege.js `lagerPunkt(s)`: Punkt auf dem Kreis `campDist(s) + 1,5` um den Ort, ab Süden abwechselnd links und rechts in 48 Schritten gesucht; begehbar, gleiche Landmasse (`landAt`), nicht im Abstand 3 zu einer Straße (`nahStrasse`), sonst der erste begehbare als Notfall. Zwischenspeicher je Welt und Ort, neu gesucht, wenn der Punkt nicht mehr begehbar ist.
- `imLagerBand(s, x, y)`: Abstand zwischen `campDist(s) - 1` und `campDist(s) + LAGER_BAND` (10), begehbar, gleiche Landmasse.
- `findCamp(target, fest)`: mit `fest` steht das Lager fest, gesucht werden nur Herkunft und Weg der Söldner. `startSiege` nimmt `opts.camp` nur, wenn es im Band liegt.
- main.js `lagerFeind(s)`: feindliche Partei (`isHostileFaction`), Burgherr in Fehde (`burgHerr`, `herrInFehde`), Mitspieler-Besitzer in Fehde (`pvpState`), im Krieg andere Seite (`sideOfSeat` gegen `allegiance()`).
- `lagerZiele(dt)` alle 2 s: ohne laufende Belagerung und nicht gefangen alle Burgen und Grafschaftssitze bis 70 Felder, nicht eigen, nicht Heimat, feindlich → `G.lagerMarken = [{site, x, y}]`.
- `lagerHier()`: erste Marke, in deren Band der Held steht; Lager am Markenpunkt, wenn er näher als 2,5 Felder ist, sonst an seiner Stelle. Ansage über `showPrompt`, E in `interactHere` (nach dem Waldlager) öffnet `openPanel('lager', {site, camp})`.
- ui.js `lagerPanel`: Kopf wie die Ortstafel, Text, `besiegeActions(site)`. Die Aktion `besiege` liest `G.ui.arg.site` und `.camp` und ruft `startOwnSiege(site, n, camp)`.
- Karte: Klick nahe einer Marke (näher als der nächste Ort, unter 10 px) setzt `G.pendingLager` und den Weg; `checkNearSite` öffnet die Tafel bei Ankunft. Tooltip „Lagerplatz vor X“. Zelt in Spielerfarbe ab lod 3.
- render.js `drawLagerMarke`: neun Steine im Kreis, Pfahl, wehender Wimpel in `playerColor()`.
- Mehrspieler: `G.mpOwnSiege(s, n, cost, camp)` schickt `camp`, der Gastgeber prüft die Zahlen und gibt sie an `startSiege` weiter (dort wieder `imLagerBand`).
- Probe: `w3_probe.cjs` (Marke, Ansage, Tafel, Lager genau am Platz und an eigener Stelle, Aufgebot kommt an, keine Marke vor freundlicher Burg, Kartenklick).

**Sonderleute je Ort begrenzt (W4).** reliquien.js, ui.js:
- `EXTRAS[k].cap` je Ortsart: Hornbläser Burg 1, Stadt 1; Wundarzt Stadt 1, Abtei 1; Prachtbanner Stadt 1 (`ding`: „keins“ statt „keiner“); Feldkaplan Abtei 1 (`fest`, ohne Aufschlag; dazu wie bisher nur einer im Heer).
- `extraCap(s, k)`: `cap[s.type]`, +1 für Grafensitze (`SHIRES[s.id]`), große Städte (`cityR >= 15`) und die eigene Burg (`castleSite()`). Ohne Eintrag kein Angebot.
- `G.s.extraKauf[siteId][kind]` hält die Kauftage; `extraVorrat(s, k)` zählt nur Käufe jünger als `EXTRA_NACH` (6 Tage, eine Jahreszeit) und gibt `{cap, frei, bald}`. `buyExtra` trägt den Kauf ein (`extraGekauft`), alte Tage fallen dabei heraus.
- `extraOffers` setzt `why`, wenn `frei` 0 ist, und gibt `cap`, `frei`, `bald` mit. ui.js `extrasShop` zeigt „Hier zu haben: x von y“ und wann der nächste kommt.
- Mehrspieler: Der Vorrat steht im Spielstand jedes Spielers, jeder hat also seinen eigenen.
- Probe: `w4_probe.cjs` (Zahlen je Ortsart, dritter Kauf in York gesperrt, andere Stadt unabhängig, nach 6 Tagen wieder voll, Tafel und gesperrter Knopf).

**Zollkontrolle an der Schranke (W5).** wirtschaft.js, units.js, render.js, mpwelt.js, tools/staetten_baukasten.py:
- `zollHalt(g)` (units.js ruft es je Gruppe vor dem Wegeschritt; `true` = diesen Schritt stehen bleiben): nur Verkehrsgruppen (`g.local`) mit Karren-, Handels- oder Gauklerwagen. Gesucht wird die nächste Zollstelle bis `ZOLL_HALT + ZOLL_REIHE` (2 + 2,6 Felder) über ein 16er-Raster (`zollStelleBei`). Liegt sie hinter dem Zug (Skalarprodukt Fahrtrichtung zum nächsten Wegpunkt mal Richtung zur Stelle < 0), gilt sie als durchfahren (`g.zollDurch`); die Wegpunkte liegen oft weit auseinander, ein Abstandsvergleich mit ihnen ließ Wagen fälschlich durch.
- Ist die Stelle belegt (`zollBelegt(t)`, räumt abgelaufene oder verwaiste Halte auf), wartet der Zug in seinem Abstand: Er steht so ZOLL_REIHE hinter dem ersten. Nach 30 s Warten (`g.zollWarte`) fährt er ohne Kontrolle durch, damit bei dichtem Verkehr kein Stau ohne Ende entsteht. Sonst fährt er bis ZOLL_HALT heran, dann `g.zollHalt = {k, t, bis}` und `t.halt = {g, t0, bis, wagen}` mit 7 bis 10 s Dauer. Danach `zollLos`: Stelle frei, `t.offenBis = G.time + 5` (Schlagbaum oben), Schlüssel in `g.zollDurch`. Kampf, Fehde oder leere Gruppe brechen den Halt ab.
- Fußvolk, Pilger, Reiter und der Held heben den Baum nur an (`t.offenBis`), solange kein Wagen kontrolliert wird; für den Helden setzt `tollTick` zusätzlich einen kurzen Halt ohne Gruppe (`spieler: true`), damit die Wache auch zu ihm geht.
- Zoll: `zollEinnahme` bei Haltbeginn, nur wenn `G.ownLand(site)`: Ladungswert × `t.rate` (mindestens 1; Händler 160, sonst 60 als Wert) in `G.s.gold` und `G.s.zollEin`, Schrift „+N Zoll“ bis 30 Felder um den Helden.
- Zeichnung (`tollParts`): Wache 0 geht in höchstens 2,4 s zum Punkt 0,9 Felder vor dem Wagen (Richtung ihres Postens), sieht hin und geht vor Ablauf zurück; eigene Figur je Stelle (`t.wacheU`, 3D-Modell, sonst `drawWorker`). Sie bewegt sich nur, solange die Stelle gezeichnet wird. `drawTollBar` zeigt `schranke_offen` (Baukasten: Baum um 76° hochgeklappt, Gegengewicht unten), sonst `schranke`.
- Mehrspieler: Der Gastgeber rechnet die Halte; `encGroupFuer` setzt Bit 16 für `g.zollHalt`, Gäste merken es als `g.zollStand`, und `zollGast` setzt daraus die Halte ihrer Stellen für die Zeichnung. Zoll bekommt nur, wer die Gruppe rechnet und dem die Stelle gehört.
- Probe: `w5_probe.cjs` (Karren hält zwei Felder vor dem Baum, steht still, Zöllner am Wagen, danach Baum oben, fährt weiter ohne zweiten Halt, Händlerwagen zahlt in eigenem Land, dritter Wagen wartet dahinter und rückt nach).


**Regionale Truppen (W7).** data.js, banner.js, render.js:
- 16 neue Einträge in `TROOPS` (nach `kalifengarde`), je mit `where`, `realms`, Ausrüstung und `desc`: `wehrleute` (en, nd), `fusssergeant` (fr), `brabanzone` (fl, nl), `rottenknecht` (aq, ok, rh, na), `ministeriale` (de, at, ch; Ritter in Kette, nur Burg), `hirdmann` (dk, no, se), `birkebeiner` (no), `druzyna` (pl), `pruzzenreiter` (pr), `szekler` (hu; Reiterbogen), `genueser` (it, ko; Armbrust), `sizil_bogen` (si), `stadtreiter` (ka, le, pt), `ordensritter` (ka, le, ar, pt; Schlachtross, selten), `almogavar` (ar; Wurfspeer), `galloway` (sc). `speerwerfer` zusätzlich in `ko`, damit auch Korsika eigene Leute hat.
- Beförderung über `up`: `birkebeiner` → `hirdmann`, `galloway` → `axtkaempfer`, `almogavar` → `speerwerfer`, Wehrleute und Fußsergeanten → `speerknecht`, `brabanzone`/`stadtreiter` → `sergeant`, `rottenknecht` → `schwertknecht`.
- Heimatburg: `HEIM_TRUPPEN` nimmt die neuen Truppen mit Stufe und Bau (`kaserne`, `stall`, `schmiede`) auf; `siteTroopKinds` filtert dort nach `realms` und jetzt auch nach `ohne`, so dass die Almohaden keine Ritter und Speerknechte bekommen.
- Bild: `TROOP_REGION` (render.js) setzt die Helmgegend je Truppenart (`ministeriale`, `hirdmann`, `birkebeiner`, `druzyna`, `pruzzenreiter` → `nord`, `szekler` → `ungarn`, `sizil_bogen` → `sarazen`). Alle anderen angeworbenen Truppen (`u.tt`) nehmen über `REALM_SOLD_REGION` die Gegend ihres Werbeorts (`u.herkunft` → `site.realm`), einmal gerechnet und in `u._sreg` gemerkt. `galloway` zeichnet `bauer_gael` wie die gälischen Krieger.
- Mehrspieler: Fremde Truppen kommen ohne `tt` an und tragen dort weiter den normannischen Helm (bekannte Grenze).
- Probe: `w7_probe.cjs` (jede Truppe irgendwo zu werben, jedes Reich mit eigenen Leuten, Anwerben, Fernkampf, Reiter, Heimatburg in an/de/hu/sc, Beförderungen, Helmgegend) und `w7_bild.cjs` (Bilder, Kampf gegen Wegelagerer).

**Werkhäuser der Betriebe (W8).** tools/haus_baukasten.py, betriebe.js, render.js:
- Baukasten: `werk_<art>` je Gegend aus dem Stadthaus der Wirtshaus-Tabelle (`WIRT`, ohne Läden, Vordach, Turm), `L ≤ 4,6 m`, `D ≤ 3,8 m`; `werk_vordach()` setzt das offene Pultdach auf Pfosten an den rechten Giebel (`ya`: vordere Kante, damit Ofen und Brennofen im Freien stehen). Werke: `backhaus` (Kuppelofen aus Bruchstein und Ofenlehm mit Glut, Brotbank, Mehlsäcke, Scheitholz, Brotschieber), `brauhaus` (Herd, Kupferkessel, Maisch- und Kühlbottich, Fässer, Malzsäcke, Abzug), `gerberei` (Trockengestell mit Häuten, Schabebaum, drei Lohgruben, Lohhaufen), `faerberei` (drei Farbbottiche, einer über dem Feuer, fünf Tuchbahnen), `bleiche` (Webstuhl, Leinen auf der Leine und am Boden), `zimmerei` (Hobelbank, Sägebock mit Stamm, Bauholz, Späne, Fass, Rad), `toepferei` (Brennofen, Drehscheibe, zwei Bretter mit Töpfen, Tonhaufen), `salzerei` (Salztrog mit Hering, Salzhaufen, Tonnen). Neue Stoffe in einer weiteren `mat()`-Schicht: `kupfer`, `wuerze`, `lohe`, `farbe_*`, `haut`, `tonerde`, `span`, `sack`, `ofenlehm`, `tuch_weiss`. `rauch_xyz` gibt den Rauchpunkt über Ofen, Herd oder Esse (main() nimmt ihn vor dem Firstrauch).
- Gegenden: Backhaus, Gerberei, Zimmerei, Töpferei in allen 20; Brauhaus nur in den Bierländern (england, wales, schottland, irland, nord, rheinland, alpen, skandinavien, osten, frankreich), Färberei in den Tuchländern (england, nord, frankreich, rheinland, alpen, italien), Bleiche in nord, frankreich, rheinland, alpen, Salzerei in nord und skandinavien (`WERK_GEGENDEN`). 102 Werke, Sommer und Winter, gepackt mit `haus_packen.py --render`.
- `BETRIEB_BAU` (betriebe.js): Ware → Werk; Stahl, Werkzeug, Nägel, Waffen → `schmiede`; Kleider, Schuhe, Sättel, Schmuck, Kerzen, Bücher → `laden`. `betriebHaus()` wählt das Haus nach Abstand zum Markt plus 40 je belegtem Prüfpunkt neben dem Giebel (3 × 3 Punkte bis 0,8 Felder: Hindernisse anderer Häuser, Mauern, Wasser, dazu Marktstände, Brunnen und Kleinzeug des Ortes (`werkKram()`), die kein Hindernis sind, ein Vordach aber verdecken; `werkSeite()` prüft beide Giebelseiten und merkt `h.werkFlip`). `b.hv = 3` merkt, dass das Haus nach dieser Regel gewählt ist; ältere Spielstände wählen einmal neu. `h.werk`, `h.werkVon`, `h.werkFlip` hängen nur an der Welt (nicht im Spielstand), `werkLoesen()` nimmt sie beim Aufgeben wieder ab.
- render.js: `houseSprite()` fragt zuerst `werkBau()`: `werkKey()` nimmt `<gegend>_werk_<art>`, sonst Schmiede oder Laden der Gegend, ohne Gegend (Flandern) die von `nord`; `kitBau(…, force = werkFlip)` legt das Vordach an die freie Seite. Das Zwischenbild (`drawHouseFast`) hat das Werk im Schlüssel. `WERK_LEUTE` gibt je Werk drei Stellen in Metern (Giebel `x1`, Vorderseite `y0`) mit Werkzeug oder Tätigkeit und Blickrichtung; `werkLeute()` setzt sie über Maßstab und Spiegelung des Bildes in Felder um (Stufe 1 bis 3: Meister, Geselle, Lehrling) und zeichnet sie tagsüber (`darkness() ≤ 0,35`) mit `drawWorker` (3D-Modell `handwerker`), nicht bei verlassenem, brennendem oder stark beschädigtem Haus.
- Probe: `w8_probe.cjs` (acht Betriebe in einer Stadt: Häuser verschieden, Werk gesetzt, Platz am Vordach, kein Stand oder Brunnen davor, Bilder je Werkhaus, alter Spielstand wählt neu, Aufgeben).

## England-Ausgabe (0.8.60)

Eine eigene Fassung nur mit der kleinen Kampagne: England 1194, Heimkehr nach Ashcombe mit dem Ratgeber, Handlungsbogen
Richard gegen Johann. Sie entsteht aus denselben Quellen; ein Schalter entscheidet (`src/state.js`: `AUSGABE`,
`NUR_ENGLAND`). Der Build setzt ihn (`tools/build.mjs --ausgabe england`, Setup mit `desktop/build-setup.mjs --england`),
aus den Quellen genügt `index.html?ausgabe=england`.

- **Startmenü** (`main.js` `nurEnglandMenue`): Große Kampagne, Mehrspieler und Testfeld sind ausgeblendet. Der Knopf
  heißt „Neues Spiel (mit Ratgeber)“, Titel und Zeile darüber nennen England. Die Versionszeile endet mit „Ausgabe England“.
- **Kein Testmodus**: F9 tut nichts, das Spielmenü hat keinen Knopf „Testmodus“, die Hilfe nennt F9 nicht. `cheats.js`
  schaltet in dieser Ausgabe nichts ein (`cheatOn`, `anyCheat`, `toggleCheat`, `cheatDo`, `updateCheats`).
- **Kein Mehrspieler**: `lobby.js` `initLobby` bindet weder die Lobby noch Steam-Einladungen an; das Spielmenü zeigt
  keinen Mehrspieler-Kasten.
- **Eigener Spielstand**: Im Browser unter `a-knights-tale-v4-england`; die England-Ausgabe lädt nur Stände der kleinen
  Kampagne (`s.england`). Die Desktop-App heißt „Occidens Europe 1194 England“ (eigene appId, eigene EXE, eigener Eintrag
  unter „Apps“) und hat damit einen eigenen Benutzerordner für Spielstände, Einstellungen und Protokolle. Sie steht neben
  der vollen Fassung; beide lassen sich zugleich installieren und starten.

## Grundfigur: ein Körper für alle (0.8.76)

Bauern, Bürger, Frauen, Kinder, Soldaten, Ritter und Geistliche zu Fuß sind in der 3D-Nahansicht nicht mehr 44 feste
Modelle, sondern drei Grundfiguren (Mann 1,75 m, Frau 1,63 m, Kind 1,32 m), die Stück für Stück angezogen werden. Der
Held, die Mitspieler und die Vorschau bleiben bei ihren Meshy-Modellen.

**Bau** (`tools/grundfigur.py`, `tools/kleider.py`, `tools/grund3d_export.py`, Blender als Python-Modul): Körper aus
MakeHuman (CC0) mit dem 24-Knochen-Skelett von Meshy und dessen 73 Bewegungen. Formziele je Grundfigur (Mann und Frau:
muskel, dick, duenn, alt; Kind: dick, duenn, junge, maedchen). Kleider, Rüstung, Haare, Bärte, Hauben und Helme sind
eigene Teile mit Angaben in den Knoten (Platz, Schicht, Farbe, Musterkachel, was sie verdecken). Ausgabe:
`assets/modelle/grund_<g>.glb` (3,5–3,9 MB), `bew_grund_<g>.glb` (je rund 2,2 MB), `grund_kacheln.bin` (8 Muster zu
256²: Haut, Leinen, Wolle, Leder, Kette, Haar, Fell, Metall), `src/grund3d_daten.js` (Teile, Trachten, Bewegungen).
`tools/kachel_atlas.py` malt die Musterkacheln. `tools/glb_verdichten.py` behält jetzt die Pufferansichten dünn
besetzter Formziele.

**Aussehen** (`src/grund3d.js`): Jede Einheit würfelt aus ihrer Kennung Tracht, Haar und Bart (Farbe nach Gegend),
Körperform, Alter und Farben (Stoff, Leder, Livree in der Wappenfarbe, Borte). Bauernkleidung nimmt die Kittelfarbe der
Einheit. Waffen, Schild und Werkzeug malt render.js wie bisher an den Handknochen.

**Zeichnen** (`src/nah3d.js`): Je Satz sichtbarer Teile ein zusammengefügtes Gitter, nur aus den Dreiecken, die nicht
von einer höheren Schicht verdeckt sind (eine Figur hat rund 7000 Ecken). Die Körperform ist nicht eingebrannt, sondern
Formziel auf der Grafikkarte, so teilen sich viele Figuren ein Gitter. Farben stehen als Palette (24 Farben) im Shader,
die Muster liegen als Textur-Array vor und werden aus der Grundhaltung auf die Figur projiziert. Höchstens drei neue
Gitter je Bild (je rund 5 ms), bis dahin bleibt der Bogen. Bewegungsdauer und Schritttakt folgen der Spielrechnung;
fehlen zwei alte Bewegungen (springen, hüpfen), nimmt die Figur jubeln und laufen. Braucht WebGL2 und
die Option „3D-Figuren beim Heranzoomen“; sonst die alten Modelle.

**Eigene Bewegungen** (`tools/grund_bewegungen.py`): von Hand geschlüsselt, mit Zielen für Hände und Füße (Zwei-Knochen-
IK für Arme und Beine, Ellbogen- und Kniepol, Klinge als Daumenachse), dort wo Meshy nichts Passendes hat:
Armbrust schießen (anlegen, abdrücken, Rückstoß, absetzen; 1,0 s) und spannen (in den Bügel treten, die Sehne mit beiden
Händen hochziehen, Bolzen aus dem Köcher an der Hüfte auflegen; 2,6 s), Speerstoß von unten (0,9 s), Segnen, Beten
(kniend), Sägen, Feld hacken und Graben (Schleifen). `STUETZE` sagt, wer die Waffe gerade trägt (rechte oder linke Faust
oder der Fuß: beim Spannen steht die Armbrust mit dem Bügel an den Zehen). render.js gibt der Grundfigur über
`modelAnim` einen Hinweis `g3` (Bewegung, Anteil oder Uhr), die alten Bögen behalten ihre Bewegung. Beim Schuss fliegt
der Bolzen zu Beginn des Hiebs, also zeigt die Figur vom Anlegen an das Abdrücken; zwischen den Schüssen spannt sie,
danach hält sie angelegt. Tätigkeiten: beten und am Kreuz knien → beten, segnen, Säge (auch beim Ausbessern) → sägen,
Hacke → Feld hacken (Spaten am Grab → graben), Heugabel → graben.

**Griff aus dem Skelett** (`n3Griff` in nah3d.js): Statt der für die alten Körper gemessenen Griffe (griffe_daten.js)
rechnet die Grundfigur Handfläche und Klinge selbst: Ruhelage der Handfläche (8 cm vor dem Handgelenk) und der
Daumenachse beider Hände steht je Gruppe in `GRUND3D[g].griff`, wird über die Bindungsmatrix in den Raum des
Handknochens gebracht und folgt ihm. Beim Meshy-Hacken kippt die Klinge wie bei den alten Figuren zum Unterarm hin
(`g3Kipp`). Ergebnis im Format von gripOf (Lage gegenüber RightHand, Richtung im Bild, Tiefe vor oder hinter dem
Körper); damit sitzen auch Armbrust, Säge, Hacke und Spaten in der Faust. Nur Bogen und Schleuder bleiben bei den
festen Winkeln.

Probe (Feldschlacht, 385 Einheiten, Zoom 4, Software-WebGL): 60–67 Grundfiguren aus 36–42 Gittern, 4–9 ms je Bild für
die Nahansicht. Die Bögen beim Herauszoomen sind noch die alten Figuren.

**Reiter in 3D** (0.8.76): Zu Pferd zeichnet die Nahansicht jetzt auch den Reiter in 3D, bei der Grundfigur wie beim
Held und der Heldin (deren Meshy-Bewegungen bekommen die vier Reit-Bewegungen aus `tools/grund_bewegungen.py`, die
`tools/nah3d_export.py` mit `REITER`/`REITEN` anhängt). Das Pferd bleibt der gemalte Bogen. `reiten` (beide Hände an den
Zügeln, der Oberkörper federt je halbem Pferdeschritt), `reiten_waffe` (die Rechte hält die Waffe aufrecht),
`reiten_schlag` (seitlich über die rechte Schulter ausholen, schräg nach vorn unten schlagen, Treffer bei 0,5) und
`reiten_stich` (Speer oder Lanze unter dem Arm, kurz zurück, mit dem ganzen Leib stoßen, Treffer bei 0,55). Die Füße
werden vom Hüftgelenk aus gesetzt (`lfuss_b`), so passen dieselben Bewegungen auf alle Körpermaße. render.js setzt die
Mitte der beiden Hüftgelenke (`pt('LeftUpLeg')`, `pt('RightUpLeg')`) knapp über den Sattelpunkt des Pferdebogens. Das
ferne Bein: Der Shader kennt die Knochen des Beins (`g3BeinK`) und lässt in einem ersten Gang nur dieses Bein, im zweiten
alles andere stehen (`g3BeinArt`); `n3FernBein` wählt das Bein, dessen Hüftgelenk weiter vom Betrachter weg liegt (mit
etwas Spiel, damit es beim Wenden nicht flackert). render.js malt erst das ferne Bein, dann das Pferd, dann den Rest
(`malenBein`, `malen`), so verschwindet das ferne Bein hinter dem Pferdeleib, das nahe liegt an der Flanke.

## Fernbilder und Massen-3D (0.8.77)

**Fernbilder:** Die Bögen fürs Herauszoomen kommen jetzt aus derselben Grundfigur wie die Nahansicht.
`tools/fernbilder_backen.cjs` zeichnet jede Figur im Browser (Playwright, SwiftShader) mit `src/nah3d.js` in 8
Richtungen und allen Bildern je Bewegung (Zelle 448, doppelte Größe, Wappenfarbe Cyan); `tools/fernbilder_packen.py`
verkleinert (2 × 2 gemittelt, leicht nachgeschärft, ohne Umriss wie die Nahansicht), schneidet zu, macht WebP samt
Maske zum Umfärben und schreibt `src/figuren.js` (FIG3D), die Bildeinträge in `src/assets.js` und die Griffe in
`src/griffe_daten.js`. Ergebnis: `assets/figuren3d/` (1373 Dateien, 42 MB). Gangarten haben einen Takt: Ein Bogen zeigt
einen Doppelschritt, render.js lässt ihn takt-mal so schnell laufen wie den zurückgelegten Weg.

**Massen-3D:** Mit der Option „3D-Figuren in jeder Zoomstufe“ (`masse3d`, Standard an) sind alle Figuren zu Fuß und
alle Reiter (seit 0.8.78 samt Pferd, siehe unten) auf jeder Zoomstufe echte 3D-Modelle; die Grafikkarte zeichnet sie alle auf einmal. Die Fernbilder bleiben
der Rückfall (Option aus, kein WebGL2, zu langsam oder kein Platz mehr im Sammelbogen). render.js nimmt dann auch fern
nicht mehr den schnellen Bogenweg (`drawFigureSmall`), sondern `drawFigureFull` mit `nah3dFigur` (`nah3dAlle()`).

So geht es in Masse, ohne je Aussehen ein eigenes Gitter zu bauen (das waren bei 385 Figuren 156 Gitter mit 1,1 Mio.
Ecken):
- **Teile als Instanzen:** Jedes Kleidungs-, Rüstungs- und Körperteil der Grundfigur ist ein gemeinsames Gitter
  (`g3TeilGitter`: Lage, Normale, Knochen, Farbe, `m3Kv` = nächster Körperpunkt und Abstand, die vier Formziele als
  Merkmale). Je Teil ein `InstancedBufferGeometry` mit 8 Werten je Figur (`iTeil`: Nummer der Figur, drei
  Palettenplätze; `iTeil2`: Kachel, Glanz, Muster, Art + 4 × Schicht). Gezeichnet wird ein Aufruf je benutztem Teil (in
  der Probeschlacht 39), egal wie viele Figuren.
- **Posen-Textur** `n3Posen` (RGBA32F, 2048 breit): je Figur 105 Texel: 24 Knochen × 3 Zeilen der Hautmatrix, 24
  Farben der Palette, dann Zelle im Sammelbogen, Kamera (Bildpunkte je Meter), Formgewichte, Knochen des fernen Beins,
  Wunde und Muster, Liste der verdeckenden Teile. Die Knochen kommen aus einer je Körper vorgebackenen Knochenbank
  (`n3Bank`, 30 Proben je Sekunde, je Bild nur wenige Bewegungen nachgebacken); hochgeladen werden nur die benutzten
  Zeilen. Vorher `state.activeTexture(TEXTURE0)`: three r147 schaltet in `copyTextureToTexture` sonst nicht auf
  Einheit 0, und die Daten landen in der Textur der zuletzt benutzten Einheit.
- **Verdecken im Shader:** Was das alte Gitter beim Bauen wegließ (Punkte unter einem Überzug), prüft jetzt der
  Vertex-Shader (`m3Unter`): Die Höhenkarten der verdeckenden Teile (je 4818 Körperpunkte) liegen in einer R8-Textur
  `m3Deck`; ein Punkt ist verdeckt, wenn ein sichtbares Teil höherer Schicht über seinem Körperpunkt liegt (Toleranz
  `G3_DECK_TOL`). Der Fragment-Shader verwirft Flächen, deren Ecken alle verdeckt sind.
- **Zellen:** Alle Figuren werden in einem Durchgang ohne Schere in den Sammelbogen gezeichnet; jede Figur rechnet ihre
  Ecken selbst in ihre Zelle (orthografisch, 30° von oben, 45° gedreht wie die Bögen) und verwirft alles außerhalb.
  Reiter haben zwei Zellen: Art 1 nur das abgewandte Bein, Art 2 der Rest (render.js malt Bein, Pferd, Reiter).
- **Budget:** in Masse bis 3000 Figuren, anfangs 400; die Grenze passt sich wie bisher an die gemessene Zeit an.

Probe (Feldschlacht, 385 Einheiten, Software-WebGL): Zoom 5 bisher 48 Figuren in 3D, jetzt 191; Zoom 1,2 368 Figuren
in 3D, Posen 1,1–1,9 ms, Zeichnen 1,1–2,9 ms je Bild (Prozessorzeit). Gleiche Szene mit und ohne Massen-3D: dieselben
Figuren, Farben und Wappen.

## Pferd in 3D (0.8.78)

Reitpferd und Schlachtross unter einem Reiter sind jetzt auf jeder Zoomstufe 3D-Modelle, einzeln wie in Masse; der
gemalte Pferdebogen mit 8 Richtungen bleibt nur noch Rückfall (Modell lädt noch, kein WebGL2, Massen-3D aus und Figur
außerhalb des Budgets) und für Pferde ohne Reiter und Kutschpferde.

**Spielmodelle** (`tools/pferd3d_export.py`, Blender): aus dem gerigten Meshy-Pferd (`quellen/meshy/pferd/pferd.glb`,
`ross.glb`; 52 000 Ecken, 30 000 Dreiecke, 2048er Fell) werden `assets/modelle/pferd3d_pferd.glb` (750 KB) und
`pferd3d_ross.glb` (690 KB), danach `tools/glb_verdichten.py`:
- Rumpf auf 7000 Dreiecke verdichtet (Kollaps), und zwar **ohne** vorher zu verschweißen: Die Meshy-Inseln liegen
  getrennt; verschweißt kippten beim Kollaps ein Fünftel der Flächen gegen ihre Normale (fleckiges, kantiges Licht).
  Prüfung der Normalen gegen die Windung (Mittel des Skalarprodukts): Original 0,99, verschweißt 0,40, so 0,96.
- Decke und Schabracke (224 Flächen) einmal unterteilt und 2 cm von der Rumpfachse (Linie längs in 1,1 m Höhe) weg
  gerückt, sonst sticht der verdichtete Leib durch. Steigbügelringe auf 96 Dreiecke.
- Eine Textur (1024): oben das Fell, unten ein Streifen Farbfelder für Leder, Decke, Metall, Schabracke. Meshy hat beim
  Ross die Schabracke auch ins Fell gemalt (Kruppe, dunkles Cyan mit Faltenlinien): wo die Wappenmaske des Spiels sie
  findet, auf die Helligkeit des Schabracken-Felds gehoben, die Faltenlinien in der Maske geschlossen (7 × 7).
- 17 Knochen, darunter `sattel` (tiefster Punkt der Sitzfläche) und `kopfmitte` (Zügel); Gangarten stehen, schritt,
  galopp, beim Reitpferd grasen (24 Bilder je Sekunde). Ursprung am Boden, Blick nach +z (three.js), Meter.

**Zeichnen** (`src/nah3d.js`, Abschnitt „Pferd unter dem Reiter“): Pferd und Reiter stehen in **derselben Zelle**, der
Tiefenpuffer verdeckt, was hinter dem Pferdeleib liegt; das abgewandte Bein braucht keine eigene Zelle mehr. Der Reiter
sitzt mit der Mitte seiner Hüftgelenke `N3_SITZ` = 9 cm über dem Sattelknochen; beide drehen sich gemeinsam stufenlos
(gedämpft mit `N3_PFERD_DREH`), ohne 3D-Pferd rastet der Reiter wie bisher auf 8 Richtungen.
- Einzeln (Held, ohne Massen-3D): eigenes Skelett je Pferd (`n3PferdEinzeln`, SkeletonUtils), Stoff
  `n3PferdStoffEinzeln`.
- In Masse: Knochenbank des Pferdes (`n3PferdBank`) wie bei der Grundfigur, ein eigener Platz in `n3Posen` (Zelle und
  Kamera kopiert `n3MasseMalen` vom Reiter, Palette[0] = Fell- oder Wappenfarbe), ein Aufruf je Pferdeart
  (`n3PferdMasse`; Instanz: `iTeil.x` Platz, `iTeil.y` Tuchplatz).
- Farbe: Das cyane Fell des Reitpferds und die cyane Schabracke des Rosses färbt die Maske wie bei den Figuren
  (`N3_KOPF`); die Schabracke liegt mit `nahMaske.z` 1,2 statt 0,82 etwas dunkler im Licht (Bögen: Mittel 0,7).
- **Wappen-Schabracke:** Trägt der Reiter ein Wappen mit Bild, malt render.js `wappenTuch` das Tuch wie für die Bögen
  (Feld, Heroldsbild, Bild auf Schulter und Hinterhand, Saum in Metallfarbe; Kasten `ROSS_LAGE`, 160 Bildpunkte je
  Meter). nah3d.js legt es in einen Atlas mit 30 Plätzen (5 × 6 zu 373 × 320, `n3TuchPlatz`, der am längsten
  ungenutzte wird ersetzt; solange das gemalte Wappenbild lädt, alle 30 Bilder neu gemalt). Der Shader liest das Tuch an
  der Ruhelage des Punkts (`vNahP`: Blender-y = −z, Höhe = y), so folgt das Wappen jeder Falte und Gangart.
- Zügel: `n3PferdPunkte` gibt Sattel und Kopfmitte als Punkte `_sattel` und `_kopf` an render.js zurück.

**render.js** (`drawModel3d`): Gangart (`horseGait`), Phase, Fellfarbe und beim Ross das Wappen (`riderArms`) gehen
an `nah3dFigur`; meldet das Ergebnis `pferd`, entfällt das Bogenpferd, und `drawReins` zieht die Zügel von `_kopf` zu
`_sattel`. Sonst wie bisher Bogenpferd, abgewandtes Bein und Reiter.

Probe (Feldschlacht, 385 Einheiten, Software-WebGL, 8 Reiter vor dem Helden): Zoom 5 191 Figuren in 3D, Posen 1,0–1,5
ms; Zoom 1,5 250 Figuren, 1,2 ms; 39–41 Aufrufe; keine Fehler, Rückfall auf die Bögen ohne Pferdemodell geprüft.


## Feindetail an der Grundfigur (in Arbeit)

Die Musterkacheln der Grundfigur tragen jetzt drei Kanäle (`tools/kachel_atlas.py`, `assets/modelle/grund_kacheln.bin`,
acht Lagen 256² RGBA): **r** Helligkeit, **g** Höhe, **b** Glanz. Das Kettenhemd ist kein gemaltes Bild mehr, sondern
ein gerechnetes 4-in-1-Geflecht (8 Ringe je Kachel, Reihen versetzt und abwechselnd gekippt, Zwischenräume fast
schwarz); Metall bekommt Hammerdellen und Kratzer, die Stoffe ihre Höhe aus dem gemalten Bild (Hochpass).
`tools/grund3d_export.py` schreibt die Kacheln nicht mehr selbst, es prüft nur, dass Bild und Lagen zusammenpassen.

Im Shader (`N3_GRUND_FARBE`, einzeln und in Masse gleich):
- Helligkeit: Farbe × (r × 1,1 + 0,42); Fugen dunkel, Ringe hell.
- Beulen: Die Normale wird nach der Höhe geneigt (`g3Beulen`, wie perturbNormalArb, aus dFdx/dFdy der Blickposition).
  Höhe je Lage in Metern (`G3_HOCH`, Kette 3 mm).
- Rauheit nach dem Glanz der Kachel (`g3Rau`), Eisen 0,32–0,7, Stoff 0,5–0,92; Metallanteil 0,95 bei Eisen.
- Spiegelbild statt Umgebungskarte (`g3Himmel`, `N3_HIMMEL`): Himmel oben, Horizont, dunkler Boden unten, mit der
  Rauheit verwischt; Stoffe bekommen davon nur 30 %.
- **Kachelgröße fürs Auge** (`G3_SICHT_M` in grund3d.js): Kettenringe 2 cm statt 1,25 cm. Bei Zoom 5 sind es 74
  Bildpunkte je Meter, ein echter Ring wäre kleiner als ein Bildpunkt und verschwämme zu glattem Grau.

Grenze: Einzelne Nieten (≈ 1 cm) sind bei Zoom 5 auch in 4K nur 1–2 Bildpunkte groß. Sichtbar werden sie erst mit
einer näheren Zoomstufe oder in einer Nahansicht (offen, mit dem Nutzer zu klären).
