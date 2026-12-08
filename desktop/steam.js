// Mehrspieler über Steam (nur Desktop-App, Hauptprozess): Steam-Lobby anlegen oder ihr beitreten, Freunde einladen und
// die Nachrichten des Spiels direkt zwischen den Spielern schicken (Steam-P2P; klappt keine direkte Verbindung, leitet
// Steam über Valves Relais-Server). Niemand muss einen Port freigeben.
//
// Das Spiel sieht davon nur window.ritterDesktop.steam (preload.js); src/net.js baut darauf den Transport 'steam'.
// Jede Nachricht ist ein JSON-Text (Umschlag { f, t, y, d } aus net.js). Steam schickt zuverlässige Pakete bis 1 MB;
// längere Nachrichten (z. B. ein Spielstand) gehen in Stücken und werden beim Empfänger wieder zusammengesetzt.
//
// App-ID: Startet Steam das Spiel, steht sie in der Umgebung (SteamAppId). Der Steam-Build legt zusätzlich
// resources/steam-app.json mit der App-ID ab (build-steam.mjs). Ohne beides – etwa beim Setup außerhalb von Steam –
// läuft der Steam-Mehrspieler als Test über Valves Beispiel-App 480 („Spacewar“), die jedes Steam-Konto starten darf.
// Steam zeigt dann bei Freunden „Spacewar“ als laufendes Spiel an.
const fs = require('node:fs');
const path = require('node:path');

const TEST_APP = 480;
const STUECK = 512 * 1024; // Nutzlast je Paket (zuverlässige Pakete dürfen höchstens 1 MB groß sein)
const ZUVERLAESSIG = 2; // networking.SendType.Reliable

let sw = null, client = null, appId = null, test = false, fehler = null, overlay = false;
let lobby = null, mitglieder = [], ich = null, fenster = null, takt = null, schrittZaehler = 0, protokoll = () => {};
let offeneEinladung = null, nachrichtNr = 0;
const netzZuSteam = new Map(); // Spieler-Kennung im Spiel (net.js) -> Steam-ID (bigint)
const teile = new Map(); // halbe Nachrichten: "<steamId>:<nr>" -> { n, got, parts, t }

// Fest eingestellte App-ID: Start aus Steam (Umgebung) oder Steam-Build (resources/steam-app.json)
function festeApp() {
  const env = Number(process.env.SteamAppId || process.env.SteamGameId || 0);
  if (env > 0 && env < 2 ** 32) return env;
  try {
    const f = path.join(process.resourcesPath || '', 'steam-app.json');
    const id = Number(JSON.parse(fs.readFileSync(f, 'utf8')).appId);
    if (id > 0 && id < 2 ** 32) return id;
  } catch (e) { /* kein Steam-Build */ }
  return null;
}

// „+connect_lobby <id>“: So startet Steam das Spiel, wenn jemand eine Einladung annimmt, bevor es läuft
function einladungAusArgumenten(argv) {
  const i = (argv || []).indexOf('+connect_lobby');
  const id = i >= 0 ? String(argv[i + 1] || '') : '';
  return /^\d{5,20}$/.test(id) ? id : null;
}

// Vor app.whenReady: Overlay nur im echten Steam-Betrieb (braucht zwei Chromium-Schalter, die für alle gelten)
function vorbereiten(app, log) {
  if (log) protokoll = log;
  offeneEinladung = einladungAusArgumenten(process.argv);
  if (!festeApp()) return;
  try {
    require('steamworks.js').electronEnableSteamOverlay();
    overlay = true;
  } catch (e) { protokoll(`Steam-Overlay nicht verfügbar: ${e.message}`); }
}

const deutsch = (msg) => (/steam(client|_api)|not running|IsSteamRunning|Failed to load module|steam is not/i.test(String(msg))
  ? 'Steam läuft nicht oder du bist nicht angemeldet. Starte Steam, melde dich an und versuch es noch einmal.'
  : `Steam meldet: ${msg}`);

// Steam erst starten, wenn es gebraucht wird (Lobby, Einladung); einmal gestartet, bleibt es an
function starten() {
  if (client) return { ok: true };
  try {
    sw = require('steamworks.js');
    const fest = festeApp();
    appId = fest || TEST_APP;
    test = !fest;
    client = sw.init(appId);
    ich = client.localplayer.getSteamId().steamId64;
    fehler = null;
    const CB = sw.SteamCallback;
    // Verbindungswunsch: nur von Mitgliedern der eigenen Lobby annehmen
    client.callback.register(CB.P2PSessionRequest, (v) => {
      if (lobby && istMitglied(v.remote)) client.networking.acceptP2PSession(v.remote);
      else protokoll(`Steam: Verbindung von ${v.remote} abgelehnt (nicht in der Lobby)`);
    });
    client.callback.register(CB.P2PSessionConnectFail, (v) => protokoll(`Steam: Verbindung zu ${v.remote} gescheitert (Fehler ${v.error})`));
    client.callback.register(CB.LobbyChatUpdate, (v) => {
      if (!lobby || v.lobby !== lobby.id) return;
      mitgliederNeu();
      senden1('steam:lobby', { mitglieder: mitglieder.length });
    });
    // Einladung angenommen oder „Spiel beitreten“ in der Freundesliste, während das Spiel läuft
    client.callback.register(CB.GameLobbyJoinRequested, (v) => {
      offeneEinladung = String(v.lobby_steam_id);
      protokoll(`Steam: Einladung in Lobby ${offeneEinladung}`);
      senden1('steam:einladung', offeneEinladung);
    });
    takt = setInterval(schritt, 8);
    protokoll(`Steam gestartet (App ${appId}${test ? ', Test über Spacewar' : ''})`);
    return { ok: true };
  } catch (e) {
    client = null;
    fehler = deutsch(e.message);
    protokoll(`Steam nicht gestartet: ${e.message}`);
    return { ok: false, error: fehler };
  }
}

function senden1(kanal, ...werte) {
  try { if (fenster && !fenster.isDestroyed()) fenster.webContents.send(kanal, ...werte); } catch (e) { /* Fenster zu */ }
}
function mitgliederNeu() {
  const vorher = mitglieder;
  try { mitglieder = lobby ? lobby.getMembers().map((m) => m.steamId64) : []; } catch (e) { mitglieder = []; }
  // Wer die Lobby verlassen hat (Spiel zu, Absturz, Verbindung weg): dem Spiel seine Kennung melden, damit die anderen
  // nicht erst auf eine Zeitüberschreitung warten
  const fort = vorher.filter((m) => m !== ich && !mitglieder.includes(m));
  if (fort.length) {
    const ids = [];
    for (const [netz, st] of netzZuSteam) if (fort.includes(st)) ids.push(netz);
    if (ids.length) senden1('steam:weg', ids);
  }
}
const istMitglied = (id) => mitglieder.some((m) => m === id) || (mitgliederNeu(), mitglieder.some((m) => m === id));

// Eingehende Pakete lesen (alle 8 ms), Stücke zusammensetzen, ganze Nachrichten ans Spiel
function schritt() {
  if (!client) return;
  if (lobby && ++schrittZaehler % 125 === 0) mitgliederNeu(); // jede Sekunde
  for (let k = 0; k < 400; k++) {
    let n = 0;
    try { n = client.networking.isP2PPacketAvailable(); } catch (e) { return; }
    if (!n) break;
    let p;
    try { p = client.networking.readP2PPacket(n); } catch (e) { return; }
    empfangen(p.steamId.steamId64, p.data);
  }
  // Halbe Nachrichten, deren Rest nach einer Minute nicht kam, verwerfen
  if (teile.size && schrittZaehler % 1000 === 0) {
    const alt = Date.now() - 60000;
    for (const [k, v] of teile) if (v.t < alt) teile.delete(k);
  }
}

function empfangen(von, buf) {
  if (!lobby || !buf || buf.length < 1 || von === ich || !istMitglied(von)) return;
  let text = null;
  if (buf[0] === 1) text = buf.toString('utf8', 1);
  else if (buf[0] === 2 && buf.length >= 9) {
    const nr = buf.readUInt32BE(1), i = buf.readUInt16BE(5), n = buf.readUInt16BE(7), key = `${von}:${nr}`;
    if (!n || i >= n) return;
    let t = teile.get(key);
    if (!t) { t = { n, got: 0, parts: new Array(n), t: Date.now() }; teile.set(key, t); }
    if (!t.parts[i]) { t.parts[i] = buf.subarray(9); t.got++; }
    if (t.got < t.n) return;
    teile.delete(key);
    text = Buffer.concat(t.parts).toString('utf8');
  }
  if (text == null) return;
  // Wer welche Spieler-Kennung hat, steht am Anfang jedes Umschlags: {"f":"<kennung>",…
  const m = /^\{"f":"([^"]{1,24})"/.exec(text.slice(0, 40));
  if (m) netzZuSteam.set(m[1], von);
  senden1('steam:msg', text);
}

// An einen Spieler (seine Kennung im Spiel) oder an alle anderen in der Lobby
function senden(text, an) {
  if (!client || !lobby) return false;
  const ziel = an && netzZuSteam.get(an);
  const ziele = ziel ? [ziel] : mitglieder.filter((m) => m !== ich);
  if (!ziele.length) return true;
  const daten = Buffer.from(String(text), 'utf8');
  const pakete = [];
  if (daten.length <= STUECK) pakete.push(Buffer.concat([Buffer.from([1]), daten]));
  else {
    const n = Math.ceil(daten.length / STUECK), nr = (nachrichtNr = (nachrichtNr + 1) >>> 0);
    for (let i = 0; i < n; i++) {
      const kopf = Buffer.alloc(9);
      kopf[0] = 2; kopf.writeUInt32BE(nr, 1); kopf.writeUInt16BE(i, 5); kopf.writeUInt16BE(n, 7);
      pakete.push(Buffer.concat([kopf, daten.subarray(i * STUECK, (i + 1) * STUECK)]));
    }
  }
  let ok = true;
  for (const z of ziele) for (const p of pakete) {
    try { if (!client.networking.sendP2PPacket(z, ZUVERLAESSIG, p)) ok = false; } catch (e) { ok = false; }
  }
  return ok;
}

const lobbyDaten = (l) => { try { return l.getFullData() || {}; } catch (e) { return {}; } };

async function eroeffnen(o = {}) {
  const s = starten();
  if (!s.ok) return s;
  verlassen();
  try {
    // 1 = nur Freunde (und Eingeladene), 2 = öffentlich: dann kommt auch hinein, wer den Code kennt
    const l = await client.matchmaking.createLobby(o.offen ? 2 : 1, 16);
    l.mergeFullData({ occidens: '1', room: String(o.room || 'burg').slice(0, 32), build: String(o.build || '').slice(0, 40), version: String(o.version || '').slice(0, 20), host: String(o.host || '').slice(0, 24) });
    lobby = l; mitgliederNeu();
    protokoll(`Steam-Lobby ${l.id} eröffnet (${o.offen ? 'offen mit Code' : 'nur Freunde'})`);
    return { ok: true, id: String(l.id), test, overlay, name: client.localplayer.getName() };
  } catch (e) {
    protokoll(`Steam-Lobby nicht eröffnet: ${e.message}`);
    return { ok: false, error: `Die Steam-Lobby ließ sich nicht anlegen (${e.message}).` };
  }
}

async function beitreten(id) {
  const s = starten();
  if (!s.ok) return s;
  id = String(id || '').replace(/\D/g, '');
  if (!/^\d{5,20}$/.test(id)) return { ok: false, error: 'Das ist kein gültiger Lobby-Code (nur Ziffern).' };
  verlassen();
  try {
    const l = await client.matchmaking.joinLobby(BigInt(id));
    const d = lobbyDaten(l);
    if (d.occidens !== '1') { try { l.leave(); } catch (e) { /* schon weg */ } return { ok: false, error: 'Unter diesem Code läuft keine Partie von Occidens.' }; }
    lobby = l; mitgliederNeu();
    if (offeneEinladung === id) offeneEinladung = null;
    protokoll(`Steam-Lobby ${id} beigetreten (${mitglieder.length} Mitglieder)`);
    return { ok: true, id, room: d.room || 'burg', build: d.build || '', version: d.version || '', host: d.host || '', test, overlay };
  } catch (e) {
    protokoll(`Steam-Lobby ${id} nicht beigetreten: ${e.message}`);
    return { ok: false, error: 'Der Lobby ließ sich nicht beitreten: Die Partie ist schon zu, voll oder nur für Freunde des Gastgebers.' };
  }
}

function verlassen() {
  if (lobby) { try { lobby.leave(); } catch (e) { /* schon weg */ } protokoll(`Steam-Lobby ${lobby.id} verlassen`); }
  lobby = null; mitglieder = []; netzZuSteam.clear(); teile.clear();
}

function einladen() {
  if (!client || !lobby) return { ok: false, error: 'Keine Steam-Lobby offen.' };
  if (!overlay) return { ok: false, error: 'Das Steam-Overlay gibt es nur, wenn Steam das Spiel startet. Lade deine Freunde in der Steam-Freundesliste ein (Rechtsklick auf den Freund → „Zum Spiel einladen“) oder gib ihnen den Code.' };
  try { lobby.openInviteDialog(); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
}

function status() {
  return {
    bereit: !!client, fehler, test: client ? test : !festeApp(), overlay,
    name: client ? client.localplayer.getName() : null,
    lobby: lobby ? String(lobby.id) : null, mitglieder: mitglieder.length,
    einladung: offeneEinladung,
  };
}

// Die IPC-Kanäle zum Spielfenster (preload.js)
function anbinden(ipcMain, app) {
  ipcMain.on('steam:status', (e) => { e.returnValue = status(); });
  ipcMain.on('steam:starten', (e) => { e.returnValue = starten(); });
  ipcMain.handle('steam:eroeffnen', (e, o) => eroeffnen(o));
  ipcMain.handle('steam:beitreten', (e, id) => beitreten(id));
  ipcMain.on('steam:verlassen', () => verlassen());
  ipcMain.on('steam:einladen', (e) => { e.returnValue = einladen(); });
  ipcMain.on('steam:einladungWeg', () => { offeneEinladung = null; });
  ipcMain.on('steam:senden', (e, text, an) => senden(text, an || null));
  app.on('before-quit', () => { verlassen(); if (takt) clearInterval(takt); });
}
function setzeFenster(w) { fenster = w; }
// Zweiter Start mit „+connect_lobby“, während das Spiel schon läuft
function zweiterStart(argv) {
  const id = einladungAusArgumenten(argv);
  if (!id) return;
  offeneEinladung = id;
  senden1('steam:einladung', id);
}

module.exports = { vorbereiten, anbinden, setzeFenster, zweiterStart, status };
