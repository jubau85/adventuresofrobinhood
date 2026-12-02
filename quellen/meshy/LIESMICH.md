# Meshy-Quellen

Meshy hält Aufträge über die API nur eine Zeit lang (jeder Auftrag hat ein Ablaufdatum, `expires_at`). Danach sind
Modell, Skelett und Bewegungen dort gelöscht, und neue Bewegungen lassen sich nicht mehr an das alte Skelett hängen.
Deshalb liegt hier alles, was wir bei Meshy erzeugt und heruntergeladen haben, damit wir später daran weiterarbeiten
können (neu bemalen, neu rendern, neue Bewegungen nach einem neuen Skelett).

| Ordner | Inhalt |
| --- | --- |
| `figuren/<name>/` | Bauer, Frau, Kind, Bürger, Handwerker, Geistlicher, Bettler, Soldat, Jäger, Ritterin: `rig.glb` (bemaltes Modell mit Skelett, A-Pose), `aktionen.glb` (Bewegungen aus der Meshy-Bibliothek; beim Bauern dazu `aktionen_arbeit.glb` mit Hacken, Hämmern, Jäten, Jubeln, Sitzen, Trinken, Reden), `walking.glb`, `running.glb`, Texturen `farbe.webp` und die Neubemalungen (`gambeson_`, `leder_`, `kette_`, `schuppe_`, `ritter_`, `wams_farbe.webp`) |
| `held/` | Der Held (Edelmann): `bemalt.glb`, `rig.glb`, Bewegungen, die Rüstungsstufen als eigene GLB (`gambeson`, `leder`, `kette`, `schuppe`, `ritter`) und ihre Texturen |
| `kampf/` | Kampfbewegungen (Stich, Axthieb, Bogenschuss, Nachladen) für Held, Ritterin, Soldat, Jäger |
| `pferd/` | Pferd und Schlachtross |
| `wagen/` | Karren, Kutsche, Post, Gaukler- und Handelswagen, Rad, Blide (Gestell und Arm) |
| `gegenstaende/` | Werkzeuge, Waffen und Schilde für die Hände, die Kriegslanze (`kriegslanze.glb`, tools/meshy_lanze.py) |
| `ruestung/<name>/` | Rüstungen als eigene Modelle (tools/meshy_ruestung.py): `rig.glb` (bemaltes Modell mit Skelett, A-Haltung), `bild.webp`. Bewegungen überträgt tools/sprites.py `--koerper` vom Helden (tools/ritter_rendern.py) |
| `bauten/` | Sondergebäude (tools/meshy_bauten.py, Text zu 3D mit Bemalung): Taverne, Dorfkirche (zweiter Versuch), Kirche im Süden, rheinische Kirche, Stabkirche (zweiter Versuch), Kloster, Schmiede. Gerendert mit tools/bau_rendern.py, gepackt mit tools/haus_packen.py |

Die Texturen sind verlustfrei als WebP gespeichert (Blender liest WebP). Die Beschreibungen, mit denen die Modelle
erzeugt wurden, und die Nummern der Bewegungen stehen in `tools/meshy_figuren.py`; gerendert wird mit
`tools/figuren_rendern.py` und gepackt mit `tools/figuren_packen.py`.

Neue Bewegungen: Ein neues Skelett aus `rig.glb` anlegen (Meshy-Rigging mit `model_url`, etwa 5 Credits), dann die
Bewegungen nach Nummer aus der Bibliothek (`GET /openapi/v1/animations/library`, je Bewegung 3 Credits). Was dabei
herauskommt, gleich wieder hier ablegen: `tools/meshy_animationen.py` tut das.
