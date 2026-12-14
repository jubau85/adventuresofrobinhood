// Desktop-App (Electron): lädt das Spiel aus game/ über das eigene Protokoll app:// (so funktionieren Module, fetch und
// Bilder wie im Browser, ohne Webserver), speichert Spielstände als Dateien im Benutzerordner und schaltet mit F11 oder
// Alt+Enter auf Vollbild. Mehrspieler im Heimnetz über relay.js/lan.js, über das Internet mit Steam (steam.js).
const { app, BrowserWindow, protocol, net, ipcMain, Menu, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { startRelay, lanAddresses } = require('./relay.js');
const lan = require('./lan.js');
const steam = require('./steam.js');

// Im fertigen Paket liegt das Spiel neben der App unter resources/game (electron-builder extraResources)
const GAME = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, 'game');
// England-Ausgabe (build-setup.mjs --england schreibt game/ausgabe.json): nur die kleine Kampagne. Sie hat einen eigenen
// Programmnamen und damit einen eigenen Benutzerordner, steht also neben der vollen Fassung, und die Spielstände bleiben
// getrennt.
const AUSGABE = (() => { try { return JSON.parse(fs.readFileSync(path.join(GAME, 'ausgabe.json'), 'utf8')); } catch (e) { return null; } })();
const ENGLAND = !!(AUSGABE && AUSGABE.ausgabe === 'england' && AUSGABE.name);
if (ENGLAND) {
  app.setName(AUSGABE.name);
  app.setPath('userData', path.join(app.getPath('appData'), AUSGABE.name));
}
const TITLE = ENGLAND ? `Occidens – Europe 1194 · England ${app.getVersion()}` : `Occidens – Europe 1194 ${app.getVersion()}`;

// Der Vorspann spielt seine Musik gleich beim Start, ohne vorher auf einen Klick zu warten
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Die Karte mit 150 Mio. Feldern braucht mehr als die Vorgabe: JavaScript-Speicher bis 4 GB (die Feldkarten liegen
// als Typed Arrays außerhalb dieser Grenze)
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');
// Grafikkarte: Chromium sperrt manche Karten mit älteren Treibern und zeichnet dann alles mit dem Prozessor (sehr langsam).
// Diese Sperre aufheben, die Grafikkarte auch das Rastern machen lassen und auf Rechnern mit zwei Grafikchips (Laptops)
// den starken nehmen.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('force_high_performance_gpu');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

// Früher hieß das Spiel „A Knight's Tale“ (Benutzerordner nach dem Programmnamen): Spielstände und Einstellungen
// beim ersten Start einmal aus dem alten Ordner übernehmen. Der alte Ordner bleibt stehen.
(function uebernimmAltenOrdner() {
  if (ENGLAND) return;
  try {
    const neu = app.getPath('userData'), alt = path.join(app.getPath('appData'), "A Knight's Tale");
    if (neu === alt || !fs.existsSync(alt) || fs.existsSync(path.join(neu, 'saves'))) return;
    const weg = new Set(['Cache', 'Code Cache', 'GPUCache', 'DawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'Crashpad', 'SingletonLock', 'SingletonCookie', 'SingletonSocket', 'lockfile']);
    fs.cpSync(alt, neu, { recursive: true, force: false, errorOnExist: false, filter: (q) => !weg.has(path.basename(q)) });
  } catch (e) { /* ohne alten Ordner geht es auch */ }
})();

// Nur eine Instanz; ein zweiter Start holt das Fenster nach vorn (Mehrspieler-Tests starten mit --zweite eine eigene)
const second = process.argv.includes('--zweite');
if (second) app.setPath('userData', path.join(app.getPath('userData'), 'zweite'));
else if (!app.requestSingleInstanceLock()) app.quit();

// Spielstände: ein JSON-Text je Schlüssel unter <Benutzerordner>/saves/, erst in eine Hilfsdatei geschrieben und dann
// umbenannt, damit ein Absturz beim Schreiben nie den alten Stand zerstört
const SAVES = () => path.join(app.getPath('userData'), 'saves');
const saveFile = (key) => path.join(SAVES(), `${String(key).replace(/[^a-z0-9._-]/gi, '_')}.json`);
ipcMain.on('saves:write', (e, key, text) => {
  try {
    fs.mkdirSync(SAVES(), { recursive: true });
    const f = saveFile(key), tmp = `${f}.tmp`;
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, f);
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});
ipcMain.on('saves:read', (e, key) => {
  try { e.returnValue = fs.readFileSync(saveFile(key), 'utf8'); } catch (err) { e.returnValue = null; }
});
ipcMain.on('saves:remove', (e, key) => {
  try { fs.rmSync(saveFile(key), { force: true }); e.returnValue = true; } catch (err) { e.returnValue = false; }
});
// Sprache (W41, W43): Das Setup legt die dort gewählte Sprache als sprache.txt in den Programmordner („de“, „pl“, „en“);
// dazu die Sprache von Windows. Was im Spiel unter Optionen gewählt ist, geht vor (src/sprache.js).
function setupSprache() {
  try { const t = fs.readFileSync(path.join(path.dirname(process.execPath), 'sprache.txt'), 'utf8').trim().toLowerCase(); return ['de', 'pl', 'en'].includes(t) ? t : null; } catch (e) { return null; }
}
function systemSprachen() {
  try { return typeof app.getPreferredSystemLanguages === 'function' ? app.getPreferredSystemLanguages() : [app.getLocale()]; } catch (e) { return []; }
}
ipcMain.on('app:info', (e) => { e.returnValue = { version: app.getVersion(), platform: process.platform, second, sprache: setupSprache(), systemSprachen: systemSprachen() }; });
// Was die Grafikkarte macht (Bildraten-Anzeige, Protokoll): je Bereich „enabled“ oder „disabled_software“ usw.
ipcMain.on('app:gpu', (e) => { try { e.returnValue = app.getGPUFeatureStatus(); } catch (x) { e.returnValue = null; } });
// Protokoll zur Fehlersuche (src/protokoll.js): eine Datei je Start unter <Benutzerordner>/protokolle/, die letzten 20
// bleiben. Das Spiel schickt seine Zeilen gesammelt; die App selbst trägt Start, Hänger und Abstürze des Fensters ein.
let protoFile = null;
function protoDatei() {
  if (protoFile) return protoFile;
  const dir = path.join(app.getPath('userData'), 'protokolle');
  fs.mkdirSync(dir, { recursive: true });
  const d = new Date(), z = (n) => String(n).padStart(2, '0');
  protoFile = path.join(dir, `protokoll-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.txt`);
  try {
    const alte = fs.readdirSync(dir).filter((f) => /^protokoll-.*\.txt$/.test(f)).sort();
    for (const f of alte.slice(0, Math.max(0, alte.length - 19))) fs.rmSync(path.join(dir, f), { force: true });
  } catch (err) { /* aufräumen ist nicht wichtig */ }
  return protoFile;
}
function protoApp(text) {
  const d = new Date(), z = (n, k = 2) => String(n).padStart(k, '0');
  try { fs.appendFileSync(protoDatei(), `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}.${z(d.getMilliseconds(), 3)} [app] ${text}\n`); } catch (err) { /* Platte voll */ }
}
ipcMain.on('log:write', (e, text) => { try { fs.appendFileSync(protoDatei(), String(text).slice(0, 4e6)); } catch (err) { /* Platte voll */ } });
ipcMain.on('log:path', (e) => { e.returnValue = protoDatei(); });
ipcMain.on('log:show', () => { try { shell.showItemInFolder(protoDatei()); } catch (err) { /* ohne Dateimanager */ } });
// Fehlerbericht: eine eigene Datei neben den Protokollen; die Mail geht immer an dieselbe feste Adresse (das Spiel kann
// keine anderen Links öffnen lassen), gezeigt werden nur Dateien aus dem Protokollordner
const BERICHT_AN = 'micpitbull@gmail.com';
ipcMain.on('bericht:write', (e, text) => {
  try {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    const f = path.join(path.dirname(protoDatei()), `fehlerbericht-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.txt`);
    fs.writeFileSync(f, String(text).slice(0, 8e6));
    e.returnValue = f;
  } catch (err) { e.returnValue = null; }
});
ipcMain.on('bericht:mail', (e, betreff, text) => {
  const url = `mailto:${BERICHT_AN}?subject=${encodeURIComponent(String(betreff).slice(0, 200))}&body=${encodeURIComponent(String(text).slice(0, 1800))}`;
  shell.openExternal(url).catch(() => protoApp('Mailprogramm ließ sich nicht öffnen'));
});
ipcMain.on('bericht:zeigen', (e, f) => {
  try { const dir = path.dirname(protoDatei()); if (path.dirname(path.resolve(String(f))) === dir) shell.showItemInFolder(path.resolve(String(f))); } catch (err) { /* ohne Dateimanager */ }
});
// Mehrspieler über Steam: Lobby, Einladung, Nachrichten (steam.js); das Overlay muss vor dem Fenster bereitstehen
steam.vorbereiten(app, protoApp);
steam.anbinden(ipcMain, app);

// Mehrspieler ohne Steam: Wer eine Partie eröffnet, startet hier das Relais; Mitspieler im Heimnetz verbinden sich mit
// ws://<Adresse dieses Rechners>:<port>. Läuft es schon (oder ist der Port belegt), bleibt es bei der Meldung.
let relay = null, relayErr = null;
ipcMain.on('relay:start', (e, port) => {
  try {
    if (!relay) relay = startRelay(Number(port) || 8765, (err) => { relayErr = err.message; relay = null; });
    e.returnValue = { port: relay ? relay.port : null, addresses: lanAddresses(), error: relayErr };
  } catch (err) { e.returnValue = { error: err.message }; }
});
// Partien im Heimnetz ausrufen und finden (lan.js)
ipcMain.on('lan:announce', (e, info) => { try { lan.announce(info || {}); } catch (err) { /* ohne Netz */ } });
ipcMain.on('lan:stop', () => lan.stopAnnounce());
ipcMain.on('lan:search', (e) => { try { e.returnValue = lan.search(); } catch (err) { e.returnValue = err.message; } });
ipcMain.on('lan:list', (e) => { e.returnValue = lan.list(); });
ipcMain.on('app:quit', () => app.quit());

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1024, minHeight: 640,
    title: TITLE, backgroundColor: '#1d160f', show: false, autoHideMenuBar: true, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  // Der Fenstertitel trägt die Versionsnummer (die Seite selbst heißt nur „Occidens – Europe 1194“)
  win.on('page-title-updated', (e) => e.preventDefault());
  win.once('ready-to-show', () => { win.show(); if (process.argv.includes('--vollbild')) win.setFullScreen(true); });
  // Für das Protokoll: Hänger und Abstürze des Spielfensters
  win.on('unresponsive', () => protoApp('Fenster reagiert nicht mehr'));
  win.on('responsive', () => protoApp('Fenster reagiert wieder'));
  win.webContents.on('render-process-gone', (ev, d) => protoApp(`Spielprozess beendet: ${d && d.reason} (Code ${d && d.exitCode})`));
  win.on('minimize', () => protoApp('Fenster minimiert'));
  win.on('restore', () => protoApp('Fenster wiederhergestellt'));
  // F11 und Alt+Enter: Vollbild; F12 öffnet die Entwicklerwerkzeuge nur mit --entwickler
  win.webContents.on('before-input-event', (ev, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.key === 'Enter' && input.alt)) { win.setFullScreen(!win.isFullScreen()); ev.preventDefault(); }
    if (input.key === 'F12' && process.argv.includes('--entwickler')) win.webContents.toggleDevTools();
  });
  // Links nach draußen im Browser öffnen, nie im Spielfenster
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith('app://')) ev.preventDefault(); });
  // --ohne-intro: gleich ins Startmenü (für Tests)
  steam.setzeFenster(win);
  win.loadURL(`app://spiel/index.html${process.argv.includes('--ohne-intro') ? '?ohneintro' : ''}`);
  return win;
}

app.whenReady().then(() => {
  protoApp(`Start ${TITLE} · ${process.platform} ${process.arch} · Electron ${process.versions.electron}${second ? ' · zweite Instanz' : ''}`);
  // app://spiel/<pfad> -> game/<pfad>; nichts außerhalb von game/
  protocol.handle('app', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(GAME, rel));
    if (!file.startsWith(GAME + path.sep)) return new Response('Nicht erlaubt', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on('second-instance', (ev, argv) => { steam.zweiterStart(argv); const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => lan.stopAnnounce());
