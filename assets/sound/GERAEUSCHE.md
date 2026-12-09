# Geräuschliste im Spiel

Jede Kennung der gelieferten Liste steht für ein Geräusch an einer festen Stelle im Spiel. Das Spiel ist vorbereitet: Liegt eine Aufnahme da, spielt sie, ohne dass am Code etwas geändert werden muss. Kennungen mit „(neu)“ hat das Spiel zur gelieferten Liste ergänzt, weil es dafür neue Dinge gibt.

## Dateien ablegen

- Ordner: `assets/sound/id/`
- Name: genau die Kennung, z. B. `HOF-001.mp3` (auch `.ogg` geht).
- Spielarten derselben Kennung daneben als `HOF-001_2.mp3`, `HOF-001_3.mp3` … Das Spiel wählt bei jedem Abspielen zufällig eine.
- Danach einmal `node tools/build.mjs` (oder das Setup) bauen. Der Bau schreibt die Liste der vorhandenen Dateien nach `src/geraeusch_dateien.js`, und das Setup nimmt nur diese Dateien mit.

**Arten**

- **einmalig**: ein kurzer Klang, an einem Ort (leiser mit Abstand zur Kamera, links oder rechts) oder ohne Ort (Tafeln, Münzen). Kurze Dateien lädt das Spiel beim Start vor.
- **Schleife am Ort**: läuft, solange die Quelle in der Nähe ist (Lagerfeuer, Markt, Schmiede, Schritte des Helden), und blendet weich aus. Die Datei sollte nahtlos wiederholbar sein.
- **Klangbett**: Hintergrund ohne Ort (Wald am Tag, Stadt bei Nacht, Regen, Meer). Bis zu drei laufen zugleich und werden nach Gegend, Stunde, Jahreszeit und Wetter überblendet. Nahtlos wiederholbar, 1 bis 3 Minuten lang.
- **Ferne Fassung**: Ist die Quelle weit weg, spielt statt der nahen Kennung die ferne (z. B. Hahn in der Ferne).

**Ersatz:** Bis eine Aufnahme da ist, spielt bei manchen Kennungen ein im Spiel erzeugter Klang (Spalte „Ersatz“); bei allen anderen bleibt es still. Klangbetten haben keinen Ersatz.

**Stand (0.8.59):** 599 Kennungen, davon 530 an Stellen im Spiel gebunden (W10: Bord und See, Belagerungslager, Burgtore, Tafeln, Kirche, Feuer, Kampfdetails, Handel, Wirtshaus, Siegel; W11: Wassermühle HWK-015 und Windmühle HWK-016). Die übrigen 69 warten auf Dinge, die es im Spiel noch nicht gibt (Handmühle, Kaninchen, Badehaus, Münzstätte, Glockenturm, Waldbrand, Bogenwettbewerb, Tränke, Jagdgesellschaft …); sie kommen mit diesen Dingen dazu.

Lautheit wie im Sound-Brief: Geräusche um −18 LUFS, Klangbetten um −22 LUFS.

## Gelieferte Aufnahmen (Stand 0.8.51)

Geliefert: Pakete Prio A, Prio B und Prio C Teil 1, 3 und 4, zusammen 504 Dateien (Teil 2 steht noch aus). **499 sind eingebaut** (`assets/sound/id/`, knapp 60 MB), davon **231 an Stellen gebunden, die es im Spiel schon gibt** – sie klingen ab sofort statt des erzeugten Ersatzes. Die übrigen 268 liegen bereit und klingen, sobald ihr Ding ins Spiel kommt (Mühlen, Pranger, Innenräume …). Von den 292 gebundenen Kennungen fehlt noch für 61 eine Aufnahme.

Mit Teil 3 und 4 neu im Spiel zu hören (17): Feilschen (DRF-011), Schleuder und Schleuderstein trifft Helm (FRN-032, FRN-033), Zweimannsäge (HWK-008), Steinmetz meißelt (HWK-013), Falke stößt herab (JAG-007), Kreuzgang (KIR-011), Spott und Gelächter (KST-015), Stadt im Winter (STA-007), Bettler bittet um Almosen (STA-023), Nachttopf aus dem Fenster (STA-024), Husten (MEN-004), Baby weint (MEN-014), Gesteppter Waffenrock (RUE-010), Schiffsglocke (SEE-009), Spielmann in der Ferne (TAV-012) und Speichern (UI-020).

**Nicht eingebaut (Datei praktisch stumm, lauteste Stelle unter −40 dBFS):** UI-017 Menü-Klick Holz, UI-005 Holzgegenstand aufheben, TAV-006 Krug auf Tisch knallen, STA-035 Glöckner zieht am Seil, MEN-009 Seufzen.

**Sehr leise geliefert (Teil 3 und 4, auch nach +20 dB noch mehr als 4 dB unter Ziel):** DRF-023, DRF-026, DRF-027, FEU-014, HWK-013, HWK-017, HWK-022, HWK-024, HWK-025, STA-013, STA-020, STA-027, BEL-017, BRG-026, BRG-027, FRN-032, MEN-010, NAH-036, TAV-010. Sie sind eingebaut, klingen aber leiser als der Rest; lautere Fassungen ersetzen einfach die Datei. Dort bleibt der Ersatz bzw. Stille; bitte neu liefern.

**Bearbeitung vor dem Einbau** (`tools/geraeusche_pruefen.py`, dann `tools/geraeusche_normalisieren.py`):
- Lautheit nach EBU R128 angeglichen: einmalig und Schleifen −18 LUFS, Klangbetten −22 LUFS; höchstens +20 dB Verstärkung, Spitzen über einen Begrenzer bei −1 dBFS (höchstens 6 dB Begrenzung). Gelieferte Werte reichten von −62 bis −2 LUFS.
- Einmalige Geräusche und Schleifen am Ort in Mono (das Spiel setzt sie selbst links/rechts), Klangbetten in Stereo.
- Einmalig als MP3, Schleifen und Klangbetten als Ogg (lückenlos wiederholbar).
- Schleifen und Klangbetten nahtlos gemacht: Ein Drittel der gelieferten Schleifen sprang an der Nahtstelle (Anfang und Ende passten nicht, einige mit Stille am Ende). Stille an den Enden ist abgeschnitten, das Ende über bis zu 1 s in den Anfang übergeblendet; Begrenzer und Verstärkung laufen über drei Durchgänge, sodass auch an der Naht nichts knackt.
- Leise geblieben (die lauteste Stelle liegt schon an der Grenze, mehr ginge nur mit starker Verzerrung): vor allem knisterndes Feuer (FEU-001 bei −40 LUFS), Schritte (SCH-…), Hufschlag (PFD-008 bis -018) und einzelne Klicks (UI-006, FRN-020). Sie klingen im Spiel richtig, weil sie aus einzelnen Schlägen bestehen; wer sie lauter will, liefert sie mit dichterem Klang.
- Klangbetten sind 30 s lang (gewünscht 1 bis 3 Minuten); bei längerem Hören fällt die Wiederholung auf. Längere Fassungen ersetzen einfach die Datei.

**Laden im Spiel (src/audio.js):** Einmalige Geräusche bis 32 KB (140 Stück, entpackt gut 60 MB) lädt das Spiel beim Start vor. Alles andere lädt beim ersten Gebrauch; ein Einzelgeräusch erklingt dann, sobald es entpackt ist (höchstens 0,8 s später, sonst erst beim nächsten Mal). Entpackte Aufnahmen belegen höchstens rund 160 MB: Darüber fliegen die am längsten unbenutzten wieder hinaus (nie ein laufendes Klangbett oder eine laufende Schleife) und laden bei Bedarf neu. Die Einzeldatei `dist/…html` bettet die Aufnahmen nicht ein (dort klingt der Ersatz); das Setup legt sie neben das Spiel.

## Nutztiere & Hof (30 von 51 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| HOF-001 | Kuh muht | einmalig, fern: HOF-002 | muh | animals, audio |
| HOF-002 | Kuh muht in der Ferne | einmalig | muh | animals (fern), audio (fern) |
| HOF-003 | Rinderherde auf der Weide | Schleife am Ort |  | – |
| HOF-004 | Kuh kaut wieder | einmalig |  | – |
| HOF-005 | Kalb blökt | einmalig |  | animals |
| HOF-006 | Stier brüllt drohend | einmalig | muh | – |
| HOF-007 | Ochsengespann zieht Karren | Schleife am Ort |  | klangbett |
| HOF-008 | Kuhglocke | einmalig |  | klangbett |
| HOF-009 | Melken in Holzeimer | einmalig |  | – |
| HOF-010 | Schaf blökt | einmalig | maeh | animals |
| HOF-011 | Lamm blökt | einmalig | maeh | animals |
| HOF-012 | Schafherde | Schleife am Ort |  | – |
| HOF-013 | Hirtenhund treibt Schafe | einmalig | bellen | animals |
| HOF-014 | Schafschur mit Eisenschere | einmalig |  | – |
| HOF-015 | Ziege meckert | einmalig | meckern | animals |
| HOF-047 | Zicklein meckert | einmalig | meckern | animals |
| HOF-048 | Ziegenherde mit Glocken | Schleife am Ort |  | – |
| HOF-049 | Ziegenbock | einmalig | meckern | – |
| HOF-016 | Schwein grunzt | einmalig | grunzen | animals |
| HOF-017 | Schweine am Trog | Schleife am Ort |  | – |
| HOF-018 | Ferkel quieken | einmalig | quieken | animals |
| HOF-019 | Schwein quiekt panisch | einmalig | quieken | animals |
| HOF-020 | Sau suhlt sich im Schlamm | einmalig |  | – |
| HOF-021 | Huhn gackert | einmalig | gackern | animals |
| HOF-022 | Henne nach Eiablage | einmalig | gackern | – |
| HOF-023 | Hühnerschar im Hof | Schleife am Ort |  | – |
| HOF-024 | Küken piepsen | einmalig |  | animals |
| HOF-025 | Hahn kräht | einmalig, fern: HOF-026 | kikeriki | animals |
| HOF-026 | Hahn kräht in der Ferne | einmalig | kikeriki | animals (fern), klangbett |
| HOF-027 | Hühner aufgescheucht | einmalig | gackern | animals, greifvoegel |
| HOF-028 | Gänse schnattern | einmalig | schnattern | animals |
| HOF-029 | Gans zischt | einmalig | fauchen | animals |
| HOF-030 | Enten am Teich | einmalig |  | animals |
| HOF-031 | Taubenschlag | Schleife am Ort |  | – |
| HOF-032 | Esel iaht | einmalig | iah | animals |
| HOF-033 | Maultier schnaubt | einmalig |  | – |
| HOF-034 | Hofhund bellt | einmalig, fern: HOF-035 | bellen | animals |
| HOF-035 | Hund bellt in der Ferne | einmalig | bellen | animals (fern), klangbett |
| HOF-036 | Mehrere Dorfhunde bellen | einmalig | bellen | animals |
| HOF-037 | Hund knurrt | einmalig | knurren | animals |
| HOF-038 | Hund winselt | einmalig | jaulen | animals |
| HOF-039 | Hund heult nachts | einmalig | heulen | animals |
| HOF-040 | Hunde raufen | einmalig | knurren | – |
| HOF-041 | Katze miaut | einmalig | miau | animals |
| HOF-042 | Katze faucht | einmalig | fauchen | animals |
| HOF-043 | Stall innen | Klangbett |  | – |
| HOF-044 | Bienenkorb summt | Schleife am Ort |  | – |
| HOF-045 | Ratten quieken und trippeln | einmalig |  | – |
| HOF-046 | Fliegen summen | Schleife am Ort |  | – |
| HOF-050 | Kaninchen im Gehege | Schleife am Ort |  | – |
| HOF-051 | Kaninchen klopft warnend | einmalig |  | – |

## Pferde (17 von 29 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| PFD-001 | Pferd wiehert ruhig | einmalig |  | animals |
| PFD-002 | Pferd wiehert aufgeregt | einmalig |  | – |
| PFD-003 | Pferd in Panik steigt | einmalig |  | – |
| PFD-004 | Pferd schnaubt | einmalig |  | animals |
| PFD-005 | Pferd atmet schwer nach Galopp | einmalig |  | – |
| PFD-006 | Verwundetes Pferd schreit | einmalig |  | animals |
| PFD-007 | Pferd stürzt | einmalig |  | – |
| PFD-008 | Schritt auf Erde | Schleife am Ort |  | klangbett |
| PFD-009 | Trab auf Erde | Schleife am Ort |  | – |
| PFD-010 | Galopp auf Wiese | Schleife am Ort |  | klangbett |
| PFD-011 | Schritt auf Kopfsteinpflaster | Schleife am Ort |  | klangbett |
| PFD-012 | Trab auf Kopfsteinpflaster | Schleife am Ort |  | klangbett |
| PFD-013 | Pferd auf Holzbrücke | Schleife am Ort |  | klangbett |
| PFD-014 | Pferd im Schlamm | Schleife am Ort |  | klangbett |
| PFD-015 | Pferd durchquert Fluss | Schleife am Ort |  | klangbett |
| PFD-016 | Pferd im Schnee | Schleife am Ort |  | klangbett |
| PFD-017 | Pferd scharrt | einmalig |  | – |
| PFD-018 | Reitergruppe im Schritt | Schleife am Ort |  | klangbett |
| PFD-019 | Reitertrupp galoppiert vorbei | einmalig |  | – |
| PFD-020 | Kavallerieangriff | einmalig |  | – |
| PFD-021 | Sattel und Zaumzeug | einmalig |  | units |
| PFD-022 | Aufsitzen | einmalig |  | main |
| PFD-023 | Absitzen | einmalig |  | main |
| PFD-024 | Pferd frisst Hafer | Schleife am Ort |  | – |
| PFD-025 | Pferdestall | Klangbett |  | – |
| PFD-026 | Hufschmied beschlägt Pferd | Schleife am Ort |  | – |
| PFD-027 | Pferdekarren auf Erdweg | Schleife am Ort |  | klangbett |
| PFD-028 | Karren auf Kopfsteinpflaster | Schleife am Ort |  | klangbett |
| PFD-029 | Karren steckt im Schlamm | einmalig |  | – |

## Wildtiere & Vögel (46 von 50 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| WLD-001 | Wolf heult | einmalig | heulen | animals |
| WLD-002 | Wolfsrudel heult | einmalig | heulen | animals |
| WLD-003 | Wolf knurrt | einmalig | knurren | – |
| WLD-004 | Wolf greift an | einmalig | knurren | animals |
| WLD-005 | Bär brüllt | einmalig | bruellen | animals |
| WLD-006 | Bär brummt und schnüffelt | einmalig | brummen | animals |
| WLD-007 | Luchs faucht | einmalig | fauchen | animals |
| WLD-008 | Fuchs schreit nachts | einmalig | fuchsschrei | animals |
| WLD-009 | Hirsch röhrt | einmalig | roehren | animals |
| WLD-010 | Reh schreckt | einmalig |  | animals |
| WLD-011 | Wild flieht durchs Unterholz | einmalig |  | animals |
| WLD-012 | Wildschwein grunzt | einmalig | grunzen | animals |
| WLD-013 | Keiler greift an | einmalig | grunzen | animals |
| WLD-014 | Rotte bricht durchs Gebüsch | einmalig |  | animals |
| WLD-015 | Kleintier raschelt im Laub | einmalig |  | klangbett |
| WLD-037 | Hase flüchtet | einmalig |  | animals |
| WLD-038 | Hase schreit (Klagelaut) | einmalig | quieken | animals, greifvoegel |
| WLD-039 | Wildkaninchen knabbern | einmalig |  | – |
| WLD-040 | Kaninchen flüchtet in den Bau | einmalig |  | – |
| WLD-041 | Auerochse (Ur) brüllt (neu) | einmalig | muh | animals |
| WLD-042 | Wisent grunzt und schnaubt (neu) | einmalig | grunzen | animals |
| WLD-043 | Elch ruft in der Brunft (neu) | einmalig | brummen | animals |
| WLD-044 | Gämse pfeift warnend (neu) | einmalig |  | animals |
| WLD-045 | Steine kollern unter fliehenden Steinböcken (neu) | einmalig |  | animals |
| WLD-046 | Wildpferd wiehert (neu) | einmalig |  | animals |
| WLD-047 | Wildpferde galoppieren davon (neu) | einmalig |  | animals |
| WLD-048 | Rentiere grunzen, Hufe klicken (neu) | einmalig | grunzen | animals |
| WLD-049 | Habicht ruft im Flug (neu) | einmalig |  | greifvoegel |
| WLD-050 | Habicht rupft seine Beute (neu) | einmalig |  | greifvoegel |
| WLD-016 | Rabe krächzt | einmalig |  | klangbett |
| WLD-017 | Krähenschwarm | einmalig |  | klangbett |
| WLD-018 | Waldkauz ruft | einmalig |  | greifvoegel, klangbett |
| WLD-019 | Uhu ruft | einmalig |  | klangbett |
| WLD-020 | Specht klopft | einmalig |  | klangbett |
| WLD-021 | Kuckuck ruft | einmalig |  | klangbett |
| WLD-022 | Amsel singt | einmalig |  | klangbett |
| WLD-023 | Nachtigall singt | einmalig |  | klangbett |
| WLD-024 | Feldlerche | einmalig |  | klangbett |
| WLD-025 | Bussard ruft | einmalig |  | klangbett |
| WLD-026 | Adler schreit | einmalig |  | klangbett |
| WLD-027 | Vogelschwarm fliegt auf | einmalig |  | klangbett |
| WLD-028 | Kraniche ziehen | einmalig |  | klangbett |
| WLD-029 | Wildgänse ziehen | einmalig |  | klangbett |
| WLD-030 | Schwan zischt | einmalig |  | klangbett |
| WLD-031 | Grillen in der Sommernacht | Klangbett |  | klangbett |
| WLD-032 | Zikaden in der Mittagshitze | Klangbett |  | klangbett |
| WLD-033 | Frösche quaken | Schleife am Ort |  | klangbett |
| WLD-034 | Mücken summen | Klangbett |  | klangbett |
| WLD-035 | Hummel fliegt vorbei | einmalig |  | klangbett |
| WLD-036 | Fledermäuse in der Höhle | Klangbett |  | – |

## Natur & Wetter (27 von 43 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| NAT-001 | Laubwald Frühlingsmorgen | Klangbett |  | klangbett |
| NAT-002 | Sommerwald am Tag | Klangbett |  | klangbett |
| NAT-003 | Sommernacht im Wald | Klangbett |  | klangbett |
| NAT-004 | Herbstwald | Klangbett |  | klangbett |
| NAT-005 | Dunkler Nadelwald | Klangbett |  | klangbett |
| NAT-006 | Waldlichtung mit Bach | Klangbett |  | klangbett |
| NAT-007 | Sumpf und Moor | Klangbett |  | klangbett |
| NAT-008 | Heide und offenes Feld | Klangbett |  | klangbett |
| NAT-009 | Gebirgspass | Klangbett |  | klangbett |
| NAT-010 | Höhle | Klangbett |  | – |
| NAT-011 | Ast knackt | einmalig |  | klangbett |
| NAT-012 | Jemand bewegt sich durchs Gebüsch | einmalig |  | – |
| NAT-013 | Baum ächzt im Wind | einmalig |  | klangbett |
| NAT-014 | Baum stürzt um | einmalig |  | – |
| NAT-015 | Bach plätschert | Schleife am Ort |  | klangbett |
| NAT-016 | Fluss | Schleife am Ort |  | klangbett |
| NAT-017 | Wasserfall | Schleife am Ort |  | – |
| NAT-018 | Stiller Teich | Klangbett |  | – |
| NAT-019 | Gegenstand fällt ins Wasser | einmalig |  | – |
| NAT-020 | Person fällt ins Wasser | einmalig |  | – |
| NAT-021 | Schwimmen | Schleife am Ort |  | – |
| NAT-022 | Leichter Regen | Klangbett |  | klangbett |
| NAT-023 | Starker Regen | Klangbett |  | klangbett |
| NAT-024 | Regen auf Strohdach (innen) | Klangbett |  | – |
| NAT-025 | Regen auf Zeltplane | Klangbett |  | – |
| NAT-026 | Gewitter | Klangbett |  | klangbett |
| NAT-027 | Donnerschlag nah | einmalig, fern: NAT-028 |  | klangbett |
| NAT-028 | Donnergrollen in der Ferne | einmalig |  | klangbett, klangbett (fern) |
| NAT-029 | Hagel | Klangbett |  | – |
| NAT-030 | Leichter Wind | Klangbett |  | klangbett |
| NAT-031 | Sturm | Klangbett |  | klangbett |
| NAT-032 | Wind heult um Burgturm | Klangbett |  | – |
| NAT-033 | Fensterladen klappert | einmalig |  | klangbett |
| NAT-034 | Banner flattert im Wind | Schleife am Ort |  | – |
| NAT-035 | Winterwald am Tag | Klangbett |  | klangbett |
| NAT-036 | Winterwald in der Nacht | Klangbett |  | klangbett |
| NAT-037 | Schneesturm | Klangbett |  | klangbett |
| NAT-038 | Eis knackt auf dem See | einmalig |  | klangbett |
| NAT-039 | Eis bricht ein | einmalig |  | – |
| NAT-040 | Eiszapfen fällt | einmalig |  | klangbett |
| NAT-041 | Schnee rutscht vom Dach | einmalig |  | klangbett |
| NAT-042 | Schlitten auf Schnee | Schleife am Ort |  | – |
| NAT-043 | Bach unter Eis | Schleife am Ort |  | – |

## Schritte & Bewegung (14 von 20 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| SCH-001 | Schritte auf Waldweg | Schleife am Ort |  | klangbett |
| SCH-002 | Schritte auf Gras | Schleife am Ort |  | klangbett |
| SCH-003 | Schritte im Laub | Schleife am Ort |  | klangbett |
| SCH-004 | Schritte auf Kies | Schleife am Ort |  | klangbett |
| SCH-005 | Schritte auf Steinboden | Schleife am Ort |  | klangbett |
| SCH-006 | Schritte auf Holzdielen | Schleife am Ort |  | klangbett |
| SCH-007 | Schritte im Schlamm | Schleife am Ort |  | klangbett |
| SCH-008 | Schritte im Schnee | Schleife am Ort |  | klangbett |
| SCH-009 | Schritte im flachen Wasser | Schleife am Ort |  | klangbett |
| SCH-010 | Schritte auf Stroh | Schleife am Ort |  | – |
| SCH-011 | Barfuß auf Stein | Schleife am Ort |  | – |
| SCH-012 | Rennen auf Erde | Schleife am Ort |  | klangbett |
| SCH-013 | Schleichen | Schleife am Ort |  | – |
| SCH-014 | Ritter in Kettenrüstung geht | Schleife am Ort |  | klangbett |
| SCH-015 | Ritter in Kettenrüstung rennt | Schleife am Ort |  | klangbett |
| SCH-016 | Trupp marschiert | Schleife am Ort |  | klangbett |
| SCH-017 | Sprung und Landung | einmalig |  | – |
| SCH-018 | Klettern an Holzleiter | einmalig |  | – |
| SCH-019 | Klettern an Seil oder Mauer | einmalig |  | – |
| SCH-020 | Körper fällt zu Boden | einmalig |  | units |

## Feuer (3 von 14 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| FEU-001 | Lagerfeuer | Schleife am Ort |  | klangbett |
| FEU-002 | Kaminfeuer | Schleife am Ort |  | – |
| FEU-003 | Fackel brennt | Schleife am Ort |  | – |
| FEU-004 | Fackel anzünden | einmalig |  | – |
| FEU-005 | Fackel schwenken | einmalig |  | – |
| FEU-006 | Feuer mit Feuerstahl entfachen | einmalig |  | – |
| FEU-007 | Holzscheit ins Feuer | einmalig |  | – |
| FEU-008 | Kerze ausblasen | einmalig |  | – |
| FEU-009 | Feuer mit Wasser löschen | einmalig |  | – |
| FEU-010 | Strohdach fängt Feuer | einmalig |  | – |
| FEU-011 | Haus brennt | Schleife am Ort | knistern | klangbett |
| FEU-012 | Dachstuhl stürzt ein | einmalig | einsturz | – |
| FEU-013 | Brennendes Dorf | Schleife am Ort | knistern | klangbett |
| FEU-014 | Waldbrand | Klangbett |  | – |

## Dorf & Markt (10 von 27 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| DRF-001 | Dorf am Morgen | Klangbett |  | klangbett |
| DRF-002 | Dorf am Tag | Klangbett |  | klangbett |
| DRF-003 | Dorf am Abend | Klangbett |  | klangbett |
| DRF-004 | Dorf in der Nacht | Klangbett |  | klangbett |
| DRF-005 | Dorf im Regen | Klangbett |  | klangbett |
| DRF-006 | Dorf im Winter | Klangbett |  | klangbett |
| DRF-007 | Belebter Marktplatz | Klangbett |  | klangbett |
| DRF-008 | Leute unterhalten sich | Schleife am Ort |  | – |
| DRF-009 | Große Menschenmenge | Klangbett |  | – |
| DRF-010 | Händler preist Ware an | Schleife am Ort |  | klangbett |
| DRF-011 | Feilschen | Schleife am Ort |  | klangbett |
| DRF-012 | Kinder spielen | Schleife am Ort |  | – |
| DRF-013 | Waschplatz am Bach | Schleife am Ort |  | – |
| DRF-014 | Frau schreit vor Angst | einmalig |  | – |
| DRF-015 | Überfall auf das Dorf | Klangbett |  | – |
| DRF-016 | Dorfbewohner fliehen | Klangbett |  | – |
| DRF-017 | Menge am Pranger buht | Schleife am Ort |  | – |
| DRF-018 | Holztür öffnen | einmalig |  | – |
| DRF-019 | Holztür schließen | einmalig |  | – |
| DRF-020 | An Holztür klopfen | einmalig |  | – |
| DRF-021 | Riegel vorschieben | einmalig |  | – |
| DRF-022 | Schlüssel im Schloss | einmalig |  | – |
| DRF-023 | Fensterladen öffnen | einmalig |  | – |
| DRF-024 | Ziehbrunnen | einmalig |  | klangbett |
| DRF-025 | Wasser ausschütten | einmalig |  | – |
| DRF-026 | Galgen knarrt im Wind | Schleife am Ort |  | – |
| DRF-027 | Aussätzigenklapper | einmalig |  | – |

## Stadt (15 von 38 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| STA-001 | Stadt am Morgen | Klangbett |  | klangbett |
| STA-002 | Stadtgasse am Tag | Klangbett |  | klangbett |
| STA-003 | Stadtlärm auf der Hauptstraße | Klangbett |  | – |
| STA-004 | Stadt am Abend | Klangbett |  | klangbett |
| STA-005 | Stadt in der Nacht | Klangbett |  | klangbett |
| STA-006 | Stadt im Regen | Klangbett |  | klangbett |
| STA-007 | Stadt im Winter | Klangbett |  | klangbett |
| STA-008 | Stadt aus der Ferne | Klangbett |  | klangbett |
| STA-009 | Großer Marktplatz | Klangbett |  | klangbett |
| STA-010 | Fischmarkt am Fluss | Klangbett |  | – |
| STA-011 | Viehmarkt | Klangbett |  | – |
| STA-012 | Handwerkergasse | Klangbett |  | – |
| STA-013 | Gerberviertel | Klangbett |  | – |
| STA-014 | Stadttor mit Verkehr | Schleife am Ort |  | – |
| STA-015 | Brücke über den Fluss | Schleife am Ort |  | – |
| STA-016 | Flusshafen mit Tretkran | Schleife am Ort |  | – |
| STA-017 | Domplatz | Klangbett |  | – |
| STA-018 | Öffentlicher Brunnen | Schleife am Ort |  | klangbett |
| STA-019 | Badestube | Schleife am Ort |  | – |
| STA-020 | Wehrgang der Stadtmauer | Klangbett |  | – |
| STA-021 | Ausrufer verkündet | einmalig |  | klangbett |
| STA-022 | Nachtwächter | einmalig |  | klangbett |
| STA-023 | Bettler bittet um Almosen | einmalig |  | klangbett |
| STA-024 | Nachttopf aus dem Fenster | einmalig |  | klangbett |
| STA-025 | Schweine in der Gasse | Schleife am Ort |  | – |
| STA-026 | Taschendieb wird gefasst | einmalig |  | – |
| STA-027 | Münzpräger | Schleife am Ort |  | – |
| STA-028 | Stadtbrand | Klangbett |  | – |
| STA-029 | Aufruhr in der Stadt | Klangbett |  | – |
| STA-030 | Alle Kirchen der Stadt läuten | einmalig |  | – |
| STA-031 | Große Domglocke | einmalig | glocke | – |
| STA-032 | Mittagsläuten über den Dächern | einmalig | glocke | klangbett |
| STA-033 | Vesperläuten am Abend | einmalig | glocke | klangbett |
| STA-034 | Im Glockenturm | Klangbett |  | – |
| STA-035 | Glöckner zieht am Seil | einmalig |  | – |
| STA-036 | Sturmläuten mit Panik | einmalig | glocke | – |
| STA-037 | Glocke ruft zur Versammlung | einmalig | glocke | – |
| STA-038 | Glockenguss | einmalig |  | – |

## Handwerk & Arbeit (7 von 27 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| HWK-001 | Hammer auf Amboss | einmalig | amboss | audio |
| HWK-002 | Schmiede | Schleife am Ort |  | klangbett |
| HWK-003 | Blasebalg | einmalig |  | – |
| HWK-004 | Glühendes Eisen abschrecken | einmalig | zischen | audio |
| HWK-005 | Klinge am Schleifstein | einmalig |  | – |
| HWK-006 | Holz hacken | einmalig | axt | audio |
| HWK-007 | Baum fällen | einmalig | axt | – |
| HWK-008 | Zweimannsäge | einmalig | saege | audio |
| HWK-009 | Zimmermann hämmert | einmalig | hammer | audio |
| HWK-010 | Hobel auf Holz | einmalig |  | – |
| HWK-011 | Böttcher schlägt Fassreifen | einmalig |  | – |
| HWK-012 | Baustelle Burg oder Kathedrale | Schleife am Ort |  | – |
| HWK-013 | Steinmetz meißelt | einmalig | meissel | audio |
| HWK-014 | Flaschenzug hebt Last | einmalig |  | – |
| HWK-015 | Wassermühle | Schleife am Ort |  | – |
| HWK-016 | Windmühle | Schleife am Ort |  | – |
| HWK-017 | Handmühle | Schleife am Ort |  | – |
| HWK-018 | Sense mäht Getreide | einmalig |  | – |
| HWK-019 | Sense wetzen | einmalig |  | – |
| HWK-020 | Sichel schneidet Getreide | einmalig |  | – |
| HWK-021 | Dreschflegel auf der Tenne | einmalig |  | – |
| HWK-022 | Pflügen mit Ochsen | Schleife am Ort |  | – |
| HWK-023 | Webstuhl | Schleife am Ort |  | – |
| HWK-024 | Töpferscheibe | Schleife am Ort |  | – |
| HWK-025 | Backofen | Schleife am Ort |  | – |
| HWK-026 | Fass rollen | einmalig |  | – |
| HWK-027 | Sack abladen | einmalig |  | – |

## Burg (7 von 27 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| BRG-001 | Zugbrücke senkt sich | einmalig |  | – |
| BRG-002 | Zugbrücke hebt sich | einmalig |  | – |
| BRG-003 | Fallgitter senkt sich | einmalig |  | – |
| BRG-004 | Fallgitter hebt sich | einmalig |  | – |
| BRG-005 | Burgtor öffnet | einmalig | tor | siege |
| BRG-006 | Burgtor schließt | einmalig | tor | siege |
| BRG-007 | Geheimgang öffnet | einmalig |  | – |
| BRG-008 | Hebel umlegen | einmalig |  | – |
| BRG-009 | Burghof am Tag | Klangbett |  | klangbett |
| BRG-010 | Auf den Zinnen | Klangbett |  | – |
| BRG-011 | Große Halle Festmahl | Klangbett |  | – |
| BRG-012 | Große Halle leer | Klangbett |  | – |
| BRG-013 | Burgküche | Klangbett |  | – |
| BRG-014 | Kessel brodelt | Schleife am Ort |  | – |
| BRG-015 | Kerker | Klangbett |  | – |
| BRG-016 | Wendeltreppe | einmalig |  | – |
| BRG-017 | Wache patrouilliert | Schleife am Ort |  | – |
| BRG-018 | Wache ruft Alarm | einmalig |  | – |
| BRG-019 | Ketten rasseln | einmalig |  | ui |
| BRG-020 | Kerkertür | einmalig |  | ui |
| BRG-021 | Gefangener stöhnt | einmalig |  | siege |
| BRG-022 | Truhe öffnen | einmalig |  | – |
| BRG-023 | Truhe schließen | einmalig |  | – |
| BRG-024 | Feder auf Pergament | einmalig |  | – |
| BRG-025 | Pergament entrollen | einmalig |  | ui |
| BRG-026 | Siegel in Wachs drücken | einmalig |  | – |
| BRG-027 | Buch aufschlagen und blättern | einmalig |  | – |

## Kirche & Kloster (6 von 30 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| KIR-001 | Glockenschlag | einmalig | glocke | klangbett |
| KIR-002 | Kirchenglocken läuten | einmalig | glocke | familie, klangbett |
| KIR-003 | Sturmglocke | einmalig | glocke | – |
| KIR-004 | Totenglocke | einmalig | glocke | justice |
| KIR-005 | Kleine Klosterglocke | einmalig | glocke | klangbett |
| KIR-006 | Mönchsgesang | Schleife am Ort |  | klangbett |
| KIR-007 | Kirchenraum | Klangbett |  | – |
| KIR-008 | Gemurmeltes Gebet | Schleife am Ort |  | – |
| KIR-009 | Weihrauchfass | einmalig |  | – |
| KIR-010 | Kirchentür | einmalig |  | – |
| KIR-011 | Kreuzgang | Klangbett |  | klangbett |
| KIR-012 | Pilgerprozession | Schleife am Ort |  | – |
| KIR-013 | Altarschelle | einmalig |  | – |
| KIR-014 | Messe in der Kathedrale | Klangbett |  | – |
| KIR-015 | Einzug des Bischofs | einmalig |  | – |
| KIR-016 | Prozession durch die Stadt | Schleife am Ort |  | – |
| KIR-017 | Weihwasser sprengen | einmalig |  | – |
| KIR-018 | Taufe | einmalig |  | – |
| KIR-019 | Kreuzzugspredigt | einmalig |  | – |
| KIR-020 | Gemeinde antwortet „Amen“ | einmalig |  | – |
| KIR-021 | Armee antwortet „Amen“ | einmalig |  | – |
| KIR-022 | Priester spricht den Segen | einmalig |  | – |
| KIR-023 | Bischof erteilt feierlichen Segen | einmalig |  | – |
| KIR-024 | Segen vor der Schlacht | einmalig |  | – |
| KIR-025 | Lossprechung eines Sterbenden | einmalig |  | – |
| KIR-026 | Friedensgruß „Pax vobiscum“ | einmalig |  | – |
| KIR-027 | „Dominus vobiscum“ | einmalig |  | – |
| KIR-028 | Entlassung nach der Messe | einmalig |  | – |
| KIR-029 | Totengebet | einmalig |  | – |
| KIR-030 | Tischgebet in der Großen Halle | einmalig |  | – |

## Taverne (1 von 12 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| TAV-001 | Taverne | Klangbett |  | – |
| TAV-002 | Volle Taverne | Klangbett |  | – |
| TAV-003 | Krüge stoßen an | einmalig |  | – |
| TAV-004 | Bier aus dem Fass zapfen | einmalig |  | – |
| TAV-005 | Wein in Becher gießen | einmalig |  | – |
| TAV-006 | Krug auf Tisch knallen | einmalig |  | – |
| TAV-007 | Würfel auf Holztisch | einmalig |  | – |
| TAV-008 | Münzen auf dem Tresen | einmalig |  | – |
| TAV-009 | Schlägerei in der Taverne | einmalig |  | – |
| TAV-010 | Bank umgeworfen | einmalig |  | – |
| TAV-011 | Tonkrug zerbricht | einmalig |  | – |
| TAV-012 | Spielmann in der Ferne | Schleife am Ort |  | klangbett |

## Menschen (ohne Worte) (4 von 16 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| MEN-001 | Mann lacht | einmalig |  | klangbett |
| MEN-002 | Frau lacht | einmalig |  | klangbett |
| MEN-003 | Gruppe lacht | einmalig |  | – |
| MEN-004 | Husten | einmalig |  | klangbett |
| MEN-005 | Kranker hustet schwer | einmalig |  | – |
| MEN-006 | Niesen | einmalig |  | – |
| MEN-007 | Schnarchen | einmalig |  | – |
| MEN-008 | Gähnen | einmalig |  | – |
| MEN-009 | Seufzen | einmalig |  | – |
| MEN-010 | Essen | einmalig |  | – |
| MEN-011 | Trinken | einmalig |  | – |
| MEN-012 | Mann pfeift nach dem Hund | einmalig |  | – |
| MEN-013 | Mann ächzt beim Heben | einmalig |  | – |
| MEN-014 | Baby weint | einmalig |  | klangbett |
| MEN-015 | Kind weint | einmalig |  | – |
| MEN-016 | Flüstern | einmalig |  | – |

## Nahkampf (24 von 36 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| NAH-001 | Schwert ziehen | einmalig |  | units |
| NAH-002 | Schwert einstecken | einmalig |  | – |
| NAH-003 | Schwerthieb durch die Luft | einmalig | hieb | units |
| NAH-004 | Schwert gegen Schwert | einmalig | klirren | units |
| NAH-005 | Schwertkampf Schlagabtausch | einmalig | klirren | – |
| NAH-006 | Klingen gleiten aneinander | einmalig | klirren | units |
| NAH-007 | Schwert trifft Holzschild | einmalig | schild | units |
| NAH-008 | Schwert trifft Schildbuckel | einmalig | schild | units |
| NAH-009 | Schwert trifft Kettenhemd | einmalig | klirren | units |
| NAH-010 | Schwert trifft Helm | einmalig | klirren | units |
| NAH-011 | Schwert schneidet Fleisch | einmalig | treffer | units |
| NAH-012 | Schwertstich durchbohrt Körper | einmalig | treffer | units |
| NAH-013 | Schwert zerbricht | einmalig | klirren | – |
| NAH-014 | Schwert fällt auf Stein | einmalig | klirren | – |
| NAH-015 | Schwert fällt auf Erde | einmalig |  | – |
| NAH-016 | Axthieb durch die Luft | einmalig | hieb | units |
| NAH-017 | Axt trifft Holzschild | einmalig | schild | units |
| NAH-018 | Axt trifft Rüstung | einmalig | klirren | units |
| NAH-019 | Axt trifft Körper | einmalig | treffer | units |
| NAH-020 | Axt aus Schild reißen | einmalig |  | – |
| NAH-021 | Streitkolben schwingen | einmalig | hieb | units |
| NAH-022 | Kolben trifft Helm | einmalig | klirren | units |
| NAH-023 | Kolben trifft Körper | einmalig | treffer | units |
| NAH-024 | Kolben trifft Schild | einmalig | schild | units |
| NAH-025 | Speerstoß | einmalig | hieb | units |
| NAH-026 | Speer trifft Schild | einmalig | schild | units |
| NAH-027 | Speer trifft Kettenhemd | einmalig | klirren | units |
| NAH-028 | Speer durchbohrt Körper | einmalig | treffer | units |
| NAH-029 | Speerschaft bricht | einmalig |  | – |
| NAH-030 | Dolch ziehen | einmalig |  | – |
| NAH-031 | Dolchstich | einmalig | treffer | – |
| NAH-032 | Faustschlag | einmalig | treffer | units |
| NAH-033 | Tritt in den Körper | einmalig | treffer | – |
| NAH-034 | Handgemenge | einmalig | treffer | – |
| NAH-035 | Knochen bricht | einmalig |  | units |
| NAH-036 | Übungskampf mit Holzstäben | einmalig |  | – |

## Schild & Rüstung (6 von 12 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| RUE-001 | Schild hochreißen | einmalig |  | units |
| RUE-002 | Schildwall formiert sich | einmalig |  | – |
| RUE-003 | Schildwall unter Druck | einmalig |  | – |
| RUE-004 | Waffen auf Schilde trommeln | einmalig |  | – |
| RUE-005 | Schildstoß | einmalig | schild | units |
| RUE-006 | Schild zerbricht | einmalig | schild | – |
| RUE-007 | Kettenhemd Bewegung | Schleife am Ort |  | – |
| RUE-008 | Kettenhemd anlegen | einmalig |  | units |
| RUE-009 | Helm aufsetzen | einmalig |  | units |
| RUE-010 | Gesteppter Waffenrock | einmalig |  | units |
| RUE-011 | Gerüsteter Krieger stürzt | einmalig |  | units |
| RUE-012 | Waffenständer | einmalig |  | – |

## Fernkampf (18 von 34 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| FRN-001 | Pfeil aus Köcher ziehen | einmalig |  | – |
| FRN-002 | Bogen spannen | einmalig |  | – |
| FRN-003 | Pfeil abschießen | einmalig | bogen | units |
| FRN-004 | Pfeil fliegt vorbei | einmalig |  | – |
| FRN-005 | Pfeil im Flug | einmalig |  | – |
| FRN-006 | Pfeilsalve abgeschossen | einmalig | bogen | units |
| FRN-007 | Pfeilhagel geht nieder | einmalig | pfeilboden | units |
| FRN-008 | Pfeil trifft Holz | einmalig | pfeilholz | – |
| FRN-009 | Pfeil trifft Holzschild | einmalig | pfeilholz | units |
| FRN-010 | Pfeil trifft Kettenhemd | einmalig | pfeilmetall | units |
| FRN-011 | Pfeil trifft Helm | einmalig | pfeilmetall | units |
| FRN-012 | Pfeil trifft Körper | einmalig | pfeil | units |
| FRN-013 | Pfeil trifft Erde | einmalig | pfeilboden | units |
| FRN-014 | Pfeil zersplittert an Stein | einmalig | pfeilmetall | – |
| FRN-015 | Pfeil trifft Wasser | einmalig |  | – |
| FRN-016 | Pfeil trifft Strohscheibe | einmalig | pfeilholz | – |
| FRN-017 | Brandpfeil anzünden und abschießen | einmalig | bogen | – |
| FRN-018 | Brandpfeil im Flug | einmalig |  | – |
| FRN-019 | Reiterbogen der Sarazenen | einmalig | bogen | – |
| FRN-020 | Armbrust spannen | einmalig |  | – |
| FRN-021 | Bolzen einlegen | einmalig |  | – |
| FRN-022 | Armbrust abfeuern | einmalig | armbrust | units |
| FRN-023 | Bolzen fliegt vorbei | einmalig |  | – |
| FRN-024 | Bolzen trifft Holzschild | einmalig | pfeilholz | units |
| FRN-025 | Bolzen durchschlägt Kettenhemd | einmalig | pfeilmetall | units |
| FRN-026 | Bolzen trifft Körper | einmalig | pfeil | units |
| FRN-027 | Bolzen trifft Steinmauer | einmalig | pfeilmetall | – |
| FRN-028 | Bolzen trifft Holztür | einmalig | pfeilholz | – |
| FRN-029 | Wurfspeer fliegt | einmalig | hieb | units |
| FRN-030 | Wurfspeer trifft Schild | einmalig | pfeilholz | units |
| FRN-031 | Wurfspeer trifft Körper | einmalig | pfeil | units |
| FRN-032 | Schleuder | einmalig | hieb | units |
| FRN-033 | Schleuderstein trifft Helm | einmalig | pfeilmetall | units |
| FRN-034 | Steine werfen | einmalig | pfeilboden | units |

## Kampfstimmen (ohne Worte) (9 von 16 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| KST-001 | Kampfschrei beim Angriff | einmalig |  | units |
| KST-002 | Anstrengung beim Hieb | einmalig |  | units |
| KST-003 | Kurzer Schmerzlaut | einmalig |  | units |
| KST-004 | Lauter Schmerzensschrei | einmalig |  | units |
| KST-005 | Todesschrei | einmalig |  | units |
| KST-006 | Röcheln | einmalig |  | units |
| KST-007 | Verwundeter stöhnt | einmalig |  | – |
| KST-008 | Verwundeter wimmert | einmalig |  | – |
| KST-009 | Erschöpftes Keuchen | einmalig |  | – |
| KST-010 | Befehl gebrüllt | einmalig |  | – |
| KST-011 | Schlachtruf einer Armee | einmalig |  | – |
| KST-012 | Armee stürmt los | einmalig |  | siege |
| KST-013 | Siegesjubel | einmalig |  | siege, ui |
| KST-014 | Panik und Flucht | einmalig |  | – |
| KST-015 | Spott und Gelächter | einmalig |  | siege |
| KST-016 | Deus vult | einmalig |  | – |

## Schlacht & Heerlager (4 von 16 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| SLA-001 | Feldschlacht im Getümmel | Klangbett, fern: SLA-002 |  | klangbett |
| SLA-002 | Schlacht in mittlerer Entfernung | Klangbett |  | klangbett (fern) |
| SLA-003 | Schlacht in der Ferne | Klangbett |  | – |
| SLA-004 | Kleines Gefecht | Klangbett |  | klangbett |
| SLA-005 | Reiterei prallt auf Fußvolk | einmalig |  | units |
| SLA-006 | Hinterhalt im Wald | einmalig |  | – |
| SLA-007 | Kampf auf der Burgmauer | Klangbett |  | – |
| SLA-008 | Kampf im Regen und Schlamm | Klangbett |  | – |
| SLA-009 | Schlachtfeld danach | Klangbett |  | – |
| SLA-010 | Plünderer auf dem Schlachtfeld | Klangbett |  | – |
| SLA-011 | Feldlazarett | Klangbett |  | – |
| SLA-012 | Heerlager am Tag | Klangbett |  | – |
| SLA-013 | Heerlager in der Nacht | Klangbett |  | – |
| SLA-014 | Armee marschiert | Schleife am Ort |  | – |
| SLA-015 | Armee wartet in Schlachtreihe | Klangbett |  | – |
| SLA-016 | Zelt betreten | einmalig |  | – |

## Belagerung (12 von 21 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| BEL-001 | Rammbock trifft Tor | einmalig | einschlag | siege |
| BEL-002 | Rammbock im Takt | einmalig | einschlag | – |
| BEL-003 | Tor bricht | einmalig | einsturz | siege |
| BEL-004 | Sturmleiter angelegt | einmalig |  | siege |
| BEL-005 | Sturmleiter umgestoßen | einmalig |  | – |
| BEL-006 | Wurfanker | einmalig |  | – |
| BEL-007 | Siedendes Wasser oder Pech | einmalig | zischen | siege |
| BEL-008 | Steine von den Zinnen | einmalig | einschlag | siege |
| BEL-009 | Blide spannen | einmalig |  | – |
| BEL-010 | Blide feuert | einmalig | trebuchet | siege |
| BEL-011 | Geschossstein im Flug | einmalig |  | siege |
| BEL-012 | Stein trifft Burgmauer | einmalig | einschlag | siege |
| BEL-013 | Mauer stürzt ein | einmalig | einsturz | siege |
| BEL-014 | Wurfgeschütz feuert | einmalig | trebuchet | – |
| BEL-015 | Belagerungsturm rollt heran | Schleife am Ort |  | – |
| BEL-016 | Fallbrücke des Belagerungsturms | einmalig |  | siege |
| BEL-017 | Mineure graben | Schleife am Ort |  | – |
| BEL-018 | Stollen bricht ein | einmalig | einsturz | – |
| BEL-019 | Brennende Palisade | Schleife am Ort | knistern | – |
| BEL-020 | Belagerung | Klangbett |  | klangbett |
| BEL-021 | Belagerte Stadt bei Nacht | Klangbett |  | klangbett |

## Signale & Instrumente (2 von 7 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| SIG-001 | Kriegshorn | einmalig, fern: SIG-002 |  | siege |
| SIG-002 | Kriegshorn in der Ferne | einmalig |  | siege, siege (fern) |
| SIG-003 | Busine-Fanfare | einmalig |  | – |
| SIG-004 | Kriegstrommel | einmalig |  | – |
| SIG-005 | Heerpauken der Sarazenen | einmalig |  | – |
| SIG-006 | Alarmglocke am Wachturm | einmalig | glocke | – |
| SIG-007 | Handglocke des Ausrufers | einmalig | glocke | – |

## Turnier (10 von 16 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| TUR-001 | Turnierplatz | Klangbett |  | klangbett |
| TUR-002 | Fanfare kündigt Ritter an | einmalig |  | tournament |
| TUR-003 | Herold ruft aus | einmalig |  | tournament |
| TUR-004 | Menge jubelt | einmalig |  | tournament |
| TUR-005 | Menge raunt | einmalig |  | tournament |
| TUR-006 | Menge applaudiert und trampelt | einmalig |  | tournament |
| TUR-007 | Menge buht | einmalig |  | – |
| TUR-008 | Gaukler und Menge | Klangbett |  | – |
| TUR-009 | Viele Banner im Wind | Schleife am Ort |  | – |
| TUR-010 | Tjost Anlauf | einmalig |  | tournament |
| TUR-011 | Lanze trifft Schild | einmalig | lanze | tournament |
| TUR-012 | Lanze zersplittert | einmalig | lanze | tournament, units |
| TUR-013 | Ritter stürzt vom Pferd | einmalig |  | tournament |
| TUR-014 | Buhurt | Klangbett |  | – |
| TUR-015 | Knappen im Zelt | Klangbett |  | – |
| TUR-016 | Bogenwettbewerb | Klangbett |  | – |

## Jagd (1 von 8 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| JAG-001 | Jagdhorn | einmalig |  | – |
| JAG-002 | Hundemeute bellt | einmalig | bellen | – |
| JAG-003 | Meute nimmt Fährte auf | einmalig | bellen | – |
| JAG-004 | Jagdgesellschaft im Wald | Klangbett |  | – |
| JAG-005 | Falke schreit | einmalig |  | – |
| JAG-006 | Falknerei | einmalig |  | – |
| JAG-007 | Falke stößt herab | einmalig |  | greifvoegel |
| JAG-008 | Keiler wird gestellt | einmalig | grunzen | – |

## Schiffe & Küste (6 von 29 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| SEE-001 | Schiffsrumpf knarrt | Klangbett |  | – |
| SEE-002 | Segel flattert | Schleife am Ort |  | – |
| SEE-003 | Segel setzen | einmalig |  | – |
| SEE-004 | Segel bläht sich | einmalig |  | – |
| SEE-005 | Tauwerk unter Spannung | Schleife am Ort |  | klangbett |
| SEE-006 | Schritte auf Deck | einmalig |  | – |
| SEE-007 | Unter Deck | Klangbett |  | – |
| SEE-008 | Seeleute bei der Arbeit | Klangbett |  | – |
| SEE-009 | Schiffsglocke | einmalig | glocke | klangbett |
| SEE-010 | Anker werfen | einmalig |  | – |
| SEE-011 | Anker lichten | einmalig |  | – |
| SEE-012 | Fahrt durchs Wasser | Klangbett |  | – |
| SEE-013 | Wellen am Rumpf | Klangbett |  | – |
| SEE-014 | Schiff auf ruhiger See | Klangbett |  | – |
| SEE-015 | Sturm auf See | Klangbett |  | – |
| SEE-016 | Welle bricht über Deck | einmalig |  | – |
| SEE-017 | Ruderschiff | Schleife am Ort |  | – |
| SEE-018 | Taktgeber auf der Galeere | Schleife am Ort |  | – |
| SEE-019 | Mann über Bord | einmalig |  | – |
| SEE-020 | Hafen | Klangbett |  | klangbett |
| SEE-021 | Möwen | einmalig |  | klangbett |
| SEE-022 | Felsküste | Klangbett |  | klangbett |
| SEE-023 | Sandstrand | Klangbett |  | klangbett |
| SEE-024 | Ruderboot | Schleife am Ort |  | – |
| SEE-025 | Fähre über den Fluss | Schleife am Ort |  | – |
| SEE-026 | Fischer wirft Netz | einmalig |  | – |
| SEE-027 | Schiffe rammen sich | einmalig |  | – |
| SEE-028 | Enterhaken | einmalig |  | – |
| SEE-029 | Enterkampf an Deck | Klangbett |  | – |

## Spiel & Interface (13 von 20 angebunden)

| Kennung | Geräusch | Art | Ersatz | Im Spiel |
| --- | --- | --- | --- | --- |
| UI-001 | Münzbeutel klimpert | einmalig | muenzen | klangbett |
| UI-002 | Münzen zählen | einmalig | muenzen | klangbett |
| UI-003 | Einzelne Münze fällt | einmalig | muenzen | klangbett |
| UI-004 | Metallgegenstand aufheben | einmalig |  | – |
| UI-005 | Holzgegenstand aufheben | einmalig |  | units |
| UI-006 | Stoff oder Leder aufheben | einmalig |  | – |
| UI-007 | Waffe ausrüsten | einmalig |  | units |
| UI-008 | Rüstung ausrüsten | einmalig |  | units |
| UI-009 | Kräutertrank trinken | einmalig |  | – |
| UI-010 | Apfel essen | einmalig |  | – |
| UI-011 | Inventar öffnen | einmalig |  | ui |
| UI-012 | Karte entrollen | einmalig |  | ui |
| UI-013 | Tagebuch öffnen | einmalig |  | ui |
| UI-014 | Aufgabe erfüllt | einmalig |  | politics |
| UI-015 | Stufenaufstieg | einmalig |  | – |
| UI-016 | Handel abgeschlossen | einmalig | muenzen | – |
| UI-017 | Menü-Klick Holz | einmalig |  | ui |
| UI-018 | Menü-Klick Pergament | einmalig |  | ui |
| UI-019 | Aktion nicht möglich | einmalig |  | – |
| UI-020 | Speichern | einmalig |  | main |
