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
  relay: { start: (port) => ipcRenderer.sendSync('relay:start', port) },
  lan: {
    announce: (info) => ipcRenderer.send('lan:announce', info),
    stop: () => ipcRenderer.send('lan:stop'),
    search: () => ipcRenderer.sendSync('lan:search'),
    list: () => ipcRenderer.sendSync('lan:list'),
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
