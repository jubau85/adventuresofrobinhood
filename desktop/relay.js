// Relais für den Mehrspieler ohne Steam (CommonJS, auch in der Desktop-App): ein kleiner WebSocket-Server ohne
// Abhängigkeiten. Er reicht Nachrichten innerhalb einer Partie (Raum) weiter, an alle oder an einen bestimmten Spieler,
// und kennt sonst nichts vom Spiel. Die erste Nachricht eines Spielers ist { join: <raum>, id: <spieler> }, danach
// Umschläge { f, t, y, d } (src/net.js).
// Lebenszeichen: Alle 5 Sekunden ein Ping an jeden; wer 20 Sekunden lang gar nichts schickt (auch kein Pong), dessen
// Verbindung ist tot (WLAN weg, Rechner eingeschlafen) und wird geschlossen. Geht ein Spieler, erfahren es die anderen im
// Raum sofort ({ f: 'relais', y: 'weg', d: { id } }), statt erst nach einer Zeitüberschreitung. Kommt er mit derselben
// Kennung wieder (src/net.js verbindet von selbst neu), ersetzt die neue Verbindung die alte. Wer einen Raum betritt,
// bekommt die Liste der Anwesenden ({ y: 'liste', d: { ids } }).
//   node desktop/relay.js [port]     oder aus der App: startRelay(port)
const { createServer } = require('node:http');
const { createHash } = require('node:crypto');
const os = require('node:os');

const RELAIS_PING = 5000, RELAIS_TOT = 20000;
function startRelay(PORT = 8765, onError = null) {
  const rooms = new Map(); // raum -> Set(verbindung)
  const notice = (room, y, id) => {
    const set = rooms.get(room);
    if (!set || !id) return;
    const out = frame(JSON.stringify({ f: 'relais', t: null, y, d: { id } }));
    for (const o of set) if (o.id !== id) { try { o.sock.write(out); } catch (e) { /* zu */ } }
  };

  function frame(text) {
    const data = Buffer.from(text);
    const n = data.length;
    const head = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), Buffer.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])]);
    return Buffer.concat([head, data]);
  }

  const server = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end("Occidens Europe 1194 – Relais läuft\n"); });
  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) { sock.destroy(); return; }
    const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    sock.setNoDelay(true);
    const conn = { sock, room: null, id: null, seen: Date.now(), weg: false };
    let buf = Buffer.alloc(0), parts = [];
    const leave = () => {
      if (conn.weg) return;
      conn.weg = true;
      const room = conn.room, set = room && rooms.get(room);
      if (!set) return;
      set.delete(conn);
      // Nur melden, wenn der Spieler nicht schon wieder über eine neue Verbindung da ist
      if (conn.id && ![...set].some((o) => o.id === conn.id)) notice(room, 'weg', conn.id);
      if (!set.size) rooms.delete(room);
    };
    const onText = (text) => {
      let msg;
      try { msg = JSON.parse(text); } catch (e) { return; }
      if (msg.join) {
        if (conn.room && rooms.has(conn.room)) rooms.get(conn.room).delete(conn);
        conn.room = String(msg.join).slice(0, 48); conn.id = String(msg.id || '').slice(0, 24);
        if (!rooms.has(conn.room)) rooms.set(conn.room, new Set());
        const set = rooms.get(conn.room);
        // Dieselbe Kennung noch einmal: Wiederverbinden nach einem Aussetzer, die alte Verbindung ist überholt
        for (const o of [...set]) if (o.id === conn.id && o !== conn) { o.weg = true; set.delete(o); try { o.sock.destroy(); } catch (e) { /* zu */ } }
        set.add(conn);
        conn.weg = false;
        // Wer gerade im Raum ist (für den, der nach einem Abbruch zurückkommt: wer inzwischen fort ist)
        try { sock.write(frame(JSON.stringify({ f: 'relais', t: null, y: 'liste', d: { ids: [...set].map((o) => o.id).filter((x) => x && x !== conn.id) } }))); } catch (e) { /* zu */ }
        return;
      }
      if (!conn.room) return;
      const out = frame(text);
      for (const o of rooms.get(conn.room) || []) if (o !== conn && (!msg.t || msg.t === o.id)) o.sock.write(out);
    };
    sock.on('data', (chunk) => {
      conn.seen = Date.now();
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (buf.length < 2) return;
        const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
        let len = buf[1] & 0x7f, off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        const mOff = off; if (masked) off += 4;
        if (buf.length < off + len) return;
        let payload = buf.subarray(off, off + len);
        if (masked) { const m = buf.subarray(mOff, mOff + 4); payload = Buffer.from(payload); for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3]; }
        buf = buf.subarray(off + len);
        if (op === 0x8) { leave(); sock.end(); return; }
        if (op === 0x9) { sock.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); continue; }
        if (op === 0x1 || op === 0x0) { parts.push(payload); if (fin) { onText(Buffer.concat(parts).toString('utf8')); parts = []; } }
      }
    });
    sock.on('close', leave);
    sock.on('error', leave);
    conns.add(conn);
    sock.on('close', () => conns.delete(conn));
  });
  // Lebenszeichen: Ping an alle, tote Verbindungen schließen
  const conns = new Set();
  const PING = Buffer.from([0x89, 0]);
  const takt = setInterval(() => {
    const now = Date.now();
    for (const c of conns) {
      if (now - c.seen > RELAIS_TOT) { try { c.sock.destroy(); } catch (e) { /* zu */ } continue; }
      try { c.sock.write(PING); } catch (e) { /* zu */ }
    }
  }, RELAIS_PING);
  if (takt.unref) takt.unref();
  server.on('error', (e) => { if (onError) onError(e); else console.error(e.message); });
  server.listen(PORT);
  return { port: PORT, close: () => { clearInterval(takt); server.close(); } };
}

// Adressen dieses Rechners im Heimnetz (für die Mitspieler)
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}

module.exports = { startRelay, lanAddresses };
if (require.main === module) {
  const port = Number(process.argv[2] || process.env.PORT || 8765);
  startRelay(port);
  console.log(`Relais auf Port ${port}` + (lanAddresses().length ? ` – im Heimnetz: ${lanAddresses().map((a) => `ws://${a}:${port}`).join(', ')}` : ''));
}
