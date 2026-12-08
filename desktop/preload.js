// Brücke zwischen Spiel und Desktop-App: nur diese Funktionen sieht das Spiel (window.ritterDesktop), keinen Node-Zugriff.
// Speichern und Laden laufen synchron, damit save.js im Browser und in der App gleich arbeitet.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ritterDesktop', {
  saves: {
    write: (key, text) => ipcRenderer.sendSync('saves:write', String(key), String(text)),
    read: (key) => ipcRenderer.sendSync('saves:read', String(key)),
    remove: (key) => ipcRenderer.sendSync('saves:remove', String(key)),
  },
  info: () => ipcRenderer.sendSync('app:info'),
  gpu: () => ipcRenderer.sendSync('app:gpu'),
  relay: { start: (port) => ipcRenderer.sendSync('relay:start', port) },
  lan: {
    announce: (info) => ipcRenderer.send('lan:announce', info),
    stop: () => ipcRenderer.send('lan:stop'),
    search: () => ipcRenderer.sendSync('lan:search'),
    list: () => ipcRenderer.sendSync('lan:list'),
  },
  // Mehrspieler über Steam (steam.js): Lobby, Einladung, Nachrichten als JSON-Text
  steam: {
    status: () => ipcRenderer.sendSync('steam:status'),
    starten: () => ipcRenderer.sendSync('steam:starten'),
    eroeffnen: (o) => ipcRenderer.invoke('steam:eroeffnen', {
      room: String((o && o.room) || ''), build: String((o && o.build) || ''), version: String((o && o.version) || ''),
      host: String((o && o.host) || ''), offen: !!(o && o.offen),
    }),
    beitreten: (id) => ipcRenderer.invoke('steam:beitreten', String(id)),
    verlassen: () => ipcRenderer.send('steam:verlassen'),
    einladen: () => ipcRenderer.sendSync('steam:einladen'),
    einladungWeg: () => ipcRenderer.send('steam:einladungWeg'),
    senden: (text, an) => ipcRenderer.send('steam:senden', String(text), an ? String(an) : ''),
    beiNachricht: (fn) => { ipcRenderer.removeAllListeners('steam:msg'); if (fn) ipcRenderer.on('steam:msg', (e, t) => fn(t)); },
    beiEinladung: (fn) => { ipcRenderer.removeAllListeners('steam:einladung'); if (fn) ipcRenderer.on('steam:einladung', (e, id) => fn(id)); },
    beiWeg: (fn) => { ipcRenderer.removeAllListeners('steam:weg'); if (fn) ipcRenderer.on('steam:weg', (e, ids) => fn(Array.isArray(ids) ? ids.map(String) : [])); },
    beiLobby: (fn) => { ipcRenderer.removeAllListeners('steam:lobby'); if (fn) ipcRenderer.on('steam:lobby', (e, d) => fn(d)); },
  },
  quit: () => ipcRenderer.send('app:quit'),
  // Protokoll zur Fehlersuche (src/protokoll.js)
  protokoll: {
    schreib: (text) => ipcRenderer.send('log:write', String(text)),
    pfad: () => ipcRenderer.sendSync('log:path'),
    zeigen: () => ipcRenderer.send('log:show'),
  },
  // Fehlerbericht (src/protokoll.js): Datei schreiben, Mailprogramm öffnen (Empfänger fest in main.js), Datei zeigen
  bericht: {
    schreib: (text) => ipcRenderer.sendSync('bericht:write', String(text)),
    mail: (betreff, text) => ipcRenderer.send('bericht:mail', String(betreff), String(text)),
    zeigen: (pfad) => ipcRenderer.send('bericht:zeigen', String(pfad)),
  },
});
