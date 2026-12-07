# Occidens – Europe 1194 auf Steam

Stand: Version 0.8.53. Was im Projekt schon fertig ist, was nur der Inhaber des Steamworks-Kontos tun kann, und in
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
- **Keine Steam-Pflicht im Spiel:** Kein Kopierschutz, kein `steam_appid.txt`. Spielzeit, Bibliothek, Updates und
  Cloud-Speicher macht Steam von außen. Die Steamworks-Schnittstelle (steamworks.js) braucht nur der Mehrspieler über
  Steam; läuft Steam nicht, geht alles andere wie bisher.
- **Mehrspieler über Steam:** siehe unten. Der Steam-Build legt die App-ID aus `steam.json` als
  `resources/steam-app.json` ins Programm; dann meldet sich das Spiel unter seiner eigenen App und das Overlay ist an.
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

- **Erfolge, Rich Presence, Cloud über die Schnittstelle:** gehen über dieselbe Steamworks-Schnittstelle wie der
  Mehrspieler; nicht nötig für den Start.
- **Neuere Steam-Netzwerkschnittstelle:** steamworks.js 0.4.0 nutzt die ältere P2P-Schnittstelle von Steam
  (ISteamNetworking). Valve führt sie als veraltet, sie läuft aber weiter. Wechselt die Bibliothek auf
  ISteamNetworkingMessages, ist nur `desktop/steam.js` anzupassen.

## Mehrspieler über Steam

Über das Internet ohne Portfreigabe: Der Gastgeber legt eine Steam-Lobby an, Freunde treten bei, und die Nachrichten
des Spiels gehen über Steam direkt von Spieler zu Spieler (klappt der direkte Weg nicht, leitet Steam über Valves
Relais-Server). Im Heimnetz geht es wie bisher auch ohne Steam (Relais auf Port 8765).

- **Eröffnen:** Startmenü → „Mehrspieler …“ → „Über Steam eröffnen“. Wahl: „Nur Steam-Freunde“ oder „Alle mit dem
  Code“. Die Lobby zeigt den Lobby-Code; „Freunde einladen“ öffnet das Steam-Overlay (nur wenn Steam das Spiel
  gestartet hat). Auch im Spiel stehen Code und Einladung in der Tafel Menü → Mehrspieler.
- **Beitreten:** Einladung im Steam-Chat annehmen, in der Steam-Freundesliste beim Gastgeber „Spiel beitreten“ wählen
  oder den Code unter „Mit Code beitreten“ eintragen. Läuft das Spiel noch nicht, startet Steam es mit der Einladung
  (`+connect_lobby`), und es tritt nach dem Vorspann bei. Mitten in einer Partie kommt nur ein Hinweis.
- **Gleiche Version:** Die Lobby trägt die Spielversion; wer eine andere hat, bekommt das gesagt.
- **Probebetrieb ohne eigene App-ID:** Solange `steam.json` keine App-ID hat und das Spiel nicht über Steam startet,
  nutzt es Valves Beispiel-App 480 („Spacewar“), die jedes Steam-Konto starten darf. Beide Spieler brauchen dafür nur
  das Setup und ein angemeldetes Steam; Steam zeigt bei Freunden dann „Spacewar“ als Spiel an. Das Overlay ist dabei
  aus; eingeladen wird über die Freundesliste oder den Code.
- **In Steamworks** ist für Lobbys und P2P nichts einzustellen.
- **Technik:** `desktop/steam.js` (Hauptprozess: Lobby, Einladungen, Pakete; Nachrichten über 512 KB gehen in
  Stücken), `desktop/preload.js` (`window.ritterDesktop.steam`), `src/net.js` (Transport `steam`), `src/lobby.js`
  (Knöpfe). Im Protokoll stehen Lobby, Verbindungen und Fehler mit „Steam“.
- **Steam Deck:** Die Windows-Fassung läuft dort über Proton. Das Spiel ist auf Maus und Tastatur ausgelegt; vor dem
  Start auf einem Deck oder unter Linux mit Proton prüfen, auch ob die Cloud-Spielstände ankommen.
