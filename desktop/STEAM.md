# Occidens – Europe 1194 auf Steam

Stand: Version 0.8.47. Was im Projekt schon fertig ist, was nur der Inhaber des Steamworks-Kontos tun kann, und in
welcher Reihenfolge.

## Was fertig ist

- **Steam-Build:** `node build-steam.mjs --zip` (oder `npm run dist:steam`) baut den Programmordner und legt ihn mit
  dem SteamPipe-Auftrag nach `release/steam/Occidens-Steam-<version>/`; das Zip liegt in `release/`.
  `node build-setup.mjs --steam` baut Setup und Steam-Build aus demselben Programmordner in einem Lauf.
- **Inhalt des Pakets:** `inhalt/` (das Spiel), `app_build.vdf` (App- und Depot-ID), `hochladen.bat` (ruft steamcmd
  auf; Anmeldename, Passwort und Steam-Guard-Code fragt steamcmd selbst ab) und `LIESMICH.txt` mit allen Schritten.
- **App- und Depot-ID:** stehen in `steam.json`. Solange sie fehlen, enthält `app_build.vdf` Platzhalter und
  `hochladen.bat` lädt nichts hoch. Steamworks legt mit der App ein Depot mit der nächsten Nummer an (App-ID + 1);
  das Skript nimmt diese Nummer, wenn `depotWindows` leer ist.
- **Keine Signatur nötig:** Steam installiert den Ordner selbst; die SmartScreen-Warnung des Setups kommt hier nicht.
- **Keine Steam-Pflicht im Spiel:** Das Spiel läuft ohne Steamworks-Schnittstelle (kein Kopierschutz, kein
  `steam_appid.txt`). Spielzeit, Bibliothek, Updates und Cloud-Speicher macht Steam von außen.
- **Lizenzen:** Electron und Chromium (`LICENSE.electron.txt`, `LICENSES.chromium.html` im Programmordner), three.js
  (`game/assets/vendor/three/LICENSE.txt`) und die Schriften (OFL-Texte in `game/assets/schriften/`) liegen bei.

## Einstellungen in Steamworks

Die Steamworks-Seiten sind englisch; die Namen hier folgen ihnen.

| Wo | Was |
|---|---|
| Installation > General Installation | Launch Option: Executable `Occidens Europe 1194.exe`, OS Windows. Wer will, eine zweite Option „Vollbild“ mit Argument `--vollbild` |
| Application > Steam Cloud | Byte quota per user 200 MB, Number of files per user 50 (ein Spielstand hat etwa 3 MB) |
| Steam Cloud > Root Paths (Auto-Cloud) | Root `WinAppDataRoaming`, Subdirectory `Occidens Europe 1194/saves`, Pattern `*`, OS Windows, Recursive aus |
| SteamPipe > Builds | Hochgeladenen Build auf einen Zweig setzen: erst einen Testzweig (unter „Branches“ anlegen), dann `default` |
| Publish | Jede Änderung in Steamworks gilt erst nach „Publish“ |

## Reihenfolge bis zum Verkauf

1. **Partnerkonto** auf partner.steamgames.com: Name oder Firma, Bankverbindung, Steuerformular, Ausweis.
2. **Steam-Direct-Gebühr** (100 US-$ je Spiel). Ab der Zahlung dauert es mindestens **30 Tage**, bis das Spiel
   erscheinen darf.
3. **App anlegen**, App-ID und Depot-ID in `steam.json` eintragen, Steam-Build neu bauen und hochladen.
4. **Shopseite** füllen (siehe unten) und zur Prüfung einreichen. Valve prüft in der Regel 3–5 Werktage; etwa 7 Werktage
   vor dem gewünschten Termin einreichen.
5. **„Demnächst“-Seite** (Coming Soon) muss mindestens **zwei Wochen** sichtbar sein, bevor das Spiel erscheint.
   Liegt der Termin weniger als 14 Tage entfernt, lässt er sich nur noch über Valve ändern.
6. **Build zur Prüfung** einreichen; nach der Freigabe kann das Spiel erscheinen (auch als Early Access).

## Was die Shopseite braucht

- **Texte:** Kurzbeschreibung (bis 300 Zeichen), ausführliche Beschreibung, Merkmale, Systemanforderungen, Schlagworte.
- **Bilder** (Pixelmaße wie in Steamworks verlangt): Header Capsule 920×430, Small Capsule 462×174, Main Capsule
  1232×706, Vertical Capsule 748×896, Bibliothek: Capsule 600×900, Hero 3840×1240, Logo (freigestellt);
  mindestens fünf Bildschirmfotos in 1920×1080. Ein Trailer ist nicht Pflicht, hilft aber sehr.
- **Inhaltsumfrage**, mit den **Angaben zu KI-Inhalten**: Steam verlangt anzugeben, was mit KI-Werkzeugen erzeugt wurde
  und dass es keine fremden Rechte verletzt. Bei uns betrifft das die 3D-Modelle aus Meshy und alles, was mit Oakgen
  oder ähnlichen Werkzeugen entstanden ist (Bilder, Musik, Geräusche); im Spiel selbst erzeugt nichts KI-Inhalte.
- **Rechte prüfen:** Nutzungsbedingungen von Meshy und Oakgen für den Verkauf (je nach Tarif gelten andere Regeln,
  etwa eine Pflicht zur Namensnennung); Herkunft und Lizenz der gelieferten Geräusche.
- **Sprachen:** Das Spiel ist bisher nur deutsch. Eine englische Fassung erreicht ein Vielfaches an Käufern.

## Noch offen im Spiel (Vorschläge)

- **Mehrspieler über das Internet:** Bisher findet die Lobby Partien im Heimnetz; über das Internet muss der Gastgeber
  den Port des Relais (8765) freigeben. Mit dem Steam-Netzwerk (Freunde einladen, ohne Portfreigabe) wäre das bequemer;
  dafür braucht das Spiel die Steamworks-Schnittstelle (etwa steamworks.js).
- **Erfolge, Overlay, Rich Presence:** ebenfalls über die Steamworks-Schnittstelle; nicht nötig für den Start.
- **Steam Deck:** Die Windows-Fassung läuft dort über Proton. Das Spiel ist auf Maus und Tastatur ausgelegt; vor dem
  Start auf einem Deck oder unter Linux mit Proton prüfen, auch ob die Cloud-Spielstände ankommen.
