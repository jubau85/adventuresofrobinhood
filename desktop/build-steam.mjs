// Steam-Fassung bauen. Steam installiert und aktualisiert den Programmordner selbst: kein Setup, keine Code-Signatur
// (die Windows-Warnung „Der Computer wurde durch Windows geschützt“ kommt bei Spielen aus Steam nicht).
// Ergebnis: release/steam/Occidens-Steam-<version>/ mit
//   inhalt/          der Programmordner (electron-builder win-unpacked), so wie Steam ihn beim Spieler ablegt
//   app_build.vdf    der SteamPipe-Auftrag: App-ID, Depot-ID, was hochgeladen wird
//   hochladen.bat    lädt mit steamcmd hoch (fragt Anmeldename, Passwort und Steam-Guard-Code; nichts davon steht hier)
//   LIESMICH.txt     die Schritte
// und mit --zip dazu release/Occidens-Steam-<version>.zip zum Herunterladen.
//   node build-steam.mjs                Spiel und Programmordner neu bauen, Versionsnummer wie zuletzt
//   node build-steam.mjs --vorhanden    den Programmordner vom letzten build-setup.mjs nehmen (schnell)
//   node build-steam.mjs --zip          zusätzlich das Zip
//   node build-steam.mjs --version 0.9.0
// App- und Depot-ID stehen in steam.json (aus Steamworks, sobald die App angelegt ist). Fehlen sie, steht in
// app_build.vdf ein Platzhalter und hochladen.bat bricht mit einem Hinweis ab. Mehr in STEAM.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readVersion, setVersion } from '../tools/version.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const hat = (n) => process.argv.includes(n);
const vi = process.argv.indexOf('--version');
const version = vi > 0 && process.argv[vi + 1] ? setVersion(process.argv[vi + 1]) : readVersion();
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: DIR, stdio: 'inherit', ...opts });
const EXE = 'Occidens Europe 1194.exe';
const src = join(DIR, 'release', 'win-unpacked');

if (!hat('--vorhanden')) {
  run(process.execPath, [join(DIR, '..', 'tools', 'build.mjs'), '--desktop', 'game']);
  run(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron-builder', '--win', 'dir'], { shell: process.platform === 'win32' });
}
if (!existsSync(join(src, EXE))) throw new Error(`release/win-unpacked/${EXE} fehlt (ohne --vorhanden neu bauen)`);
// Der Programmordner muss zur Versionsnummer passen (sonst stünde in Steam eine falsche Nummer am Build)
try {
  const asar = createRequire(import.meta.url)('@electron/asar');
  const v = JSON.parse(asar.extractFile(join(src, 'resources', 'app.asar'), 'package.json').toString()).version;
  if (v !== version) throw new Error(`Programmordner hat Version ${v}, erwartet ${version} (ohne --vorhanden neu bauen)`);
} catch (e) {
  if (/Programmordner/.test(e.message)) throw e;
  console.warn('Versionsnummer des Programmordners nicht lesbar:', e.message);
}

const cfg = JSON.parse(readFileSync(join(DIR, 'steam.json'), 'utf8'));
const nummer = (v, was) => {
  if (v == null || v === '') return null;
  if (!/^\d{3,10}$/.test(String(v))) throw new Error(`steam.json: ${was} „${v}“ ist keine Steam-Kennung`);
  return String(v);
};
const appId = nummer(cfg.appId, 'appId');
// Steamworks legt mit jeder App ein Depot mit der nächsten Nummer an (App-ID + 1)
const depot = nummer(cfg.depotWindows, 'depotWindows') || (appId ? String(Number(appId) + 1) : null);
const APP = appId || 'DEINE_APP_ID', DEPOT = depot || 'DEINE_DEPOT_ID';

const name = `Occidens-Steam-${version}`;
const root = join(DIR, 'release', 'steam'), out = join(root, name);
rmSync(root, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, join(out, 'inhalt'), { recursive: true });
// Steam-Mehrspieler (steam.js): Die App-ID liegt dem Programm bei, damit es auch ohne Start über Steam die richtige
// App meldet und das Steam-Overlay einschaltet. Ohne App-ID läuft der Steam-Mehrspieler im Probebetrieb (App 480).
if (appId) writeFileSync(join(out, 'inhalt', 'resources', 'steam-app.json'), JSON.stringify({ appId: Number(appId) }));

const crlf = (s) => s.replace(/\r?\n/g, '\r\n');
// Pfade relativ zu dieser Datei (so schreibt es Valve in den Beispielen des Steamworks-SDK)
writeFileSync(join(out, 'app_build.vdf'), crlf(`"AppBuild"
{
	"AppID" "${APP}"
	"Desc" "Occidens Europe 1194 ${version}"
	"ContentRoot" "inhalt\\"
	"BuildOutput" "protokoll\\"
	"Depots"
	{
		"${DEPOT}"
		{
			"FileMapping"
			{
				"LocalPath" "*"
				"DepotPath" "."
				"recursive" "1"
			}
		}
	}
}
`));

// Nur ASCII: die Windows-Eingabeaufforderung zeigt Umlaute je nach Codepage falsch
writeFileSync(join(out, 'hochladen.bat'), crlf(`@echo off
rem Occidens Europe 1194 ${version}: diesen Build mit steamcmd zu Steam hochladen.
rem Anmeldename, Passwort und Steam-Guard-Code fragt steamcmd selbst ab; nichts davon wird gespeichert.
setlocal
cd /d "%~dp0"
findstr /c:"DEINE_" app_build.vdf >nul && goto keineid
set "STEAMCMD="
if exist "%~dp0steamcmd\\steamcmd.exe" set "STEAMCMD=%~dp0steamcmd\\steamcmd.exe"
if not defined STEAMCMD if exist "C:\\steamcmd\\steamcmd.exe" set "STEAMCMD=C:\\steamcmd\\steamcmd.exe"
if not defined STEAMCMD for %%i in (steamcmd.exe) do if not "%%~$PATH:i"=="" set "STEAMCMD=%%~$PATH:i"
if not defined STEAMCMD goto keincmd
echo.
echo Occidens Europe 1194 ${version} wird zu Steam hochgeladen: App ${APP}, Depot ${DEPOT}.
echo.
set /p NAME=Steam-Anmeldename:
if "%NAME%"=="" goto ende
"%STEAMCMD%" +login %NAME% +run_app_build "%~dp0app_build.vdf" +quit
echo.
echo Fertig, wenn oben "Successfully finished AppID ${APP} build" steht.
echo Danach in Steamworks unter SteamPipe - Builds den Build auf einen Zweig setzen, siehe LIESMICH.txt.
goto ende
:keineid
echo In app_build.vdf fehlen noch App-ID und Depot-ID aus Steamworks.
echo Diesen Build bitte neu bauen lassen, sobald die Kennungen in desktop/steam.json stehen.
goto ende
:keincmd
echo steamcmd.exe nicht gefunden.
echo Bitte von Valve laden und nach C:\\steamcmd entpacken:
echo https://developer.valvesoftware.com/wiki/SteamCMD
:ende
echo.
pause
`));

writeFileSync(join(out, 'LIESMICH.txt'), '\ufeff' + crlf(`Occidens Europe 1194 – Steam-Build ${version}

Was hier liegt
  inhalt\\          das Spiel, so wie Steam es beim Spieler installiert (Startdatei: ${EXE})
  app_build.vdf    der Auftrag für Steam: App ${APP}, Depot ${DEPOT}
  hochladen.bat    lädt den Build mit steamcmd zu Steam hoch
${appId ? '' : `
  ACHTUNG: Die App-ID fehlt noch. Sobald die App in Steamworks angelegt ist, die App-ID in desktop/steam.json
  eintragen (lassen) und diesen Build neu bauen. Bis dahin bricht hochladen.bat mit einem Hinweis ab.
`}
Einmal vorbereiten
  1. steamcmd von Valve laden (https://developer.valvesoftware.com/wiki/SteamCMD, „steamcmd.zip“ für Windows)
     und nach C:\\steamcmd entpacken. Einmal C:\\steamcmd\\steamcmd.exe starten: Es aktualisiert sich selbst.
     Danach mit „quit“ beenden.
  2. In Steamworks (die Seiten sind englisch) unter „Installation“ > „General Installation“ eine Startoption
     („Launch Option“) anlegen:
       Ausführbare Datei:  ${EXE}
       Betriebssystem:     Windows
     Wer will, legt eine zweite Startoption „Vollbild“ mit dem Argument --vollbild an.
  3. Steam Cloud, damit die Spielstände mitwandern: unter „Application“ > „Steam Cloud“
       Byte quota per user:            200 MB (ein Spielstand hat etwa 3 MB)
       Number of files per user:       50
       Root Paths (Auto-Cloud):        Root „WinAppDataRoaming“, Subdirectory „Occidens Europe 1194/saves“,
                                       Pattern „*“, OS Windows, Recursive aus
     Danach unter „Publish“ veröffentlichen (gilt für alle Änderungen in Steamworks).

Hochladen
  1. hochladen.bat doppelklicken.
  2. Den Steam-Anmeldenamen eingeben, dann Passwort und Steam-Guard-Code (aus der Steam-App oder der E-Mail).
     Valve rät zu einem eigenen Steam-Konto nur fürs Hochladen, dem du in Steamworks nur die Rechte für Builds gibst.
  3. In Steamworks unter „SteamPipe“ > „Builds“ steht der neue Build mit der Beschreibung
     „Occidens Europe 1194 ${version}“. Dort bei „Set build live on branch“ zuerst einen Testzweig wählen
     (etwa „beta“, unter „Branches“ anlegen), nach dem Ausprobieren „default“. Dann „Preview Change“ und
     „Set Build Live Now“.

Spielstände liegen beim Spieler unter %APPDATA%\\Occidens Europe 1194\\saves.
`));

console.log(`Steam-Build ${version}: ${out}`);
if (!appId) console.log('Hinweis: App-ID fehlt noch in steam.json (Platzhalter in app_build.vdf).');
if (hat('--zip')) {
  const zip = join(DIR, 'release', `${name}.zip`);
  rmSync(zip, { force: true });
  if (process.platform === 'win32') run('tar', ['-a', '-c', '-f', zip, name], { cwd: root });
  else run('zip', ['-r', '-q', zip, name], { cwd: root });
  console.log(`Zip: ${zip} (${(statSync(zip).size / 1024 / 1024).toFixed(0)} MB)`);
}
