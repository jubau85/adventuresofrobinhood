// Verbindungen für den Mehrspieler: eine kleine Schnittstelle, darunter wahlweise
//  - 'kanal': BroadcastChannel, für zwei Fenster im selben Browser (Tests, ein Rechner)
//  - 'relais': WebSocket zu tools/relay.mjs (im Heimnetz oder im Internet)
//  - 'steam': über die Steam-Lobby der Desktop-App (window.ritterDesktop.steam, desktop/steam.js), übers Internet
//    ohne Portfreigabe; die Lobby legt lobby.js an, bevor mp.js den Transport öffnet
// Jede Nachricht ist ein Umschlag { f: Absender, t: Empfänger oder null für alle, y: Art, d: Daten }. Die Schicht kennt
// keine Spielregeln; wer da ist, regelt mp.js über regelmäßige Lebenszeichen.
// Für das Protokoll (protokoll.js) zählt die Schicht Nachrichten je Art und, beim Relais, ihre Größe.
import { G } from './state.js';

export function netId() {
  const a = new Uint8Array(6);
  (globalThis.crypto || window.crypto).getRandomValues(a);
  return [...a].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
}

// Verbindungszustand (state): open – gerade verbunden; lost – seit wann (Sekunden, performance.now) die Verbindung fehlt;
// tries – Versuche seit dem Abbruch; closed – von uns geschlossen. Abbrüche des Relais (WLAN weg, Rechner kurz hängen
// geblieben) heilt die Schicht selbst: Sie verbindet mit derselben Kennung neu, bis close() kommt. Was während des
// Abbruchs gesendet wird, geht verloren; mp.js holt danach den ganzen Stand nach ('abgleich').
// onWeg(fn): fn(id), wenn die Verbindungsschicht sicher weiß, dass ein Mitspieler fort ist (Relais: Verbindung
// geschlossen; Steam: Lobby verlassen). onStatus(fn): fn(state) bei jedem Wechsel. onListe(fn): fn(ids) nach jedem
// Betreten des Raums (Relais): wer gerade da ist.
export function openTransport({ kind = 'kanal', room = 'burg', url = '', id = netId() } = {}) {
  const handlers = [], wegH = [], statusH = [], listeH = [];
  const deliver = (env) => {
    if (!env || env.f === id || (env.t && env.t !== id)) return;
    if (env.f === 'relais') {
      if (env.y === 'weg' && env.d && typeof env.d.id === 'string') for (const h of wegH) { try { h(env.d.id); } catch (e) { console.error(e); } }
      if (env.y === 'liste' && env.d && Array.isArray(env.d.ids)) { const ids = env.d.ids.filter((x) => typeof x === 'string'); for (const h of listeH) { try { h(ids); } catch (e) { console.error(e); } } }
      return;
    }
    for (const h of handlers) { try { h(env); } catch (e) { console.error(e); } }
  };
  let sendRaw, closeRaw, ready = Promise.resolve(true), state = { open: true, lost: 0, tries: 0, closed: false }, wsRef = null, reconnect = () => {};
  const status = () => { for (const h of statusH) { try { h(state); } catch (e) { console.error(e); } } };
  if (kind === 'relais') {
    const queue = [];
    let firstDone = false, everOpen = false, retryT = null;
    state.open = false;
    let resolveReady;
    ready = new Promise((res) => { resolveReady = res; });
    const connect = () => {
      if (state.closed) return;
      let ws;
      try { ws = new WebSocket(url); } catch (e) { schedule(); return; }
      wsRef = ws;
      ws.addEventListener('open', () => {
        if (wsRef !== ws) { try { ws.close(); } catch (e) { /* alt */ } return; }
        const back = everOpen;
        everOpen = true;
        state.open = true; state.tries = 0;
        ws.send(JSON.stringify({ join: room, id }));
        for (const q of queue.splice(0)) ws.send(q);
        if (!firstDone) { firstDone = true; resolveReady(true); }
        if (back) { state.back = performance.now() / 1000; if (G.plog) G.plog('mp', `Verbindung zum Relais wieder da nach ${(performance.now() / 1000 - state.lost).toFixed(1)} s`); }
        state.lost = 0;
        status();
      });
      ws.addEventListener('error', () => { if (!firstDone) { firstDone = true; resolveReady(false); } });
      ws.addEventListener('message', (ev) => {
        if (wsRef !== ws) return;
        state.lastRecv = performance.now() / 1000;
        let env;
        try { env = JSON.parse(ev.data); } catch (e) { return; /* kaputte Nachricht */ }
        if (G.plogNetz && env && env.y && env.f !== id && (!env.t || env.t === id)) G.plogNetz(env.y, false, ev.data.length);
        deliver(env);
      });
      ws.addEventListener('close', () => {
        if (wsRef !== ws) return;
        const was = state.open;
        state.open = false;
        if (state.closed) return;
        if (!state.lost) { state.lost = performance.now() / 1000; if (G.plog) G.plog('mp', 'Verbindung zum Relais verloren, verbinde neu …'); }
        if (was) status();
        // Nur wer schon einmal verbunden war, versucht es weiter (sonst meldet ready den Fehler)
        if (everOpen && !state.closed) schedule();
      });
    };
    const schedule = () => {
      if (state.closed || retryT) return;
      state.tries++;
      const wait = Math.min(5000, 500 * 2 ** Math.min(4, state.tries - 1));
      retryT = setTimeout(() => { retryT = null; connect(); }, wait);
    };
    reconnect = () => {
      // Die Verbindung gilt als offen, es kommt aber nichts mehr an (halb tote TCP-Verbindung): neu aufbauen
      if (state.closed || !wsRef) return;
      const ws = wsRef;
      wsRef = null;
      try { ws.close(); } catch (e) { /* schon zu */ }
      state.open = false;
      if (!state.lost) state.lost = performance.now() / 1000;
      status();
      connect();
    };
    connect();
    sendRaw = (text) => {
      const ws = wsRef;
      if (ws && ws.readyState === 1) ws.send(text);
      else if (!everOpen && queue.length < 200) queue.push(text);
    };
    closeRaw = () => { if (retryT) clearTimeout(retryT); const ws = wsRef; wsRef = null; if (ws) ws.close(); };
  } else if (kind === 'steam') {
    const S = window.ritterDesktop && window.ritterDesktop.steam;
    if (!S) throw new Error('Steam gibt es nur in der Desktop-App');
    S.beiNachricht((text) => {
      let env;
      try { env = JSON.parse(text); } catch (e) { return; /* kaputte Nachricht */ }
      if (G.plogNetz && env && env.y && env.f !== id && (!env.t || env.t === id)) G.plogNetz(env.y, false, text.length);
      deliver(env);
    });
    if (S.beiWeg) S.beiWeg((ids) => { for (const wid of ids) for (const h of wegH) { try { h(wid); } catch (e) { console.error(e); } } });
    sendRaw = (text, to) => { if (state.open) S.senden(text, to); };
    closeRaw = () => { S.beiNachricht(null); if (S.beiWeg) S.beiWeg(null); S.verlassen(); };
  } else {
    const ch = new BroadcastChannel(`akt-${room}`);
    ch.onmessage = (ev) => { const env = ev.data; if (G.plogNetz && env && env.y && env.f !== id && (!env.t || env.t === id)) G.plogNetz(env.y, false, 0); deliver(env); };
    sendRaw = (env) => ch.postMessage(env);
    closeRaw = () => ch.close();
  }
  const pack = (to, y, d) => {
    const env = { f: id, t: to || null, y, d };
    const out = kind === 'kanal' ? env : JSON.stringify(env);
    if (G.plogNetz) G.plogNetz(y, true, kind === 'kanal' ? 0 : out.length);
    return out;
  };
  return {
    id, kind, room, ready, state,
    send: (to, type, data) => sendRaw(pack(to, type, data), to),
    broadcast: (type, data) => sendRaw(pack(null, type, data)),
    on: (fn) => handlers.push(fn),
    onWeg: (fn) => wegH.push(fn),
    onListe: (fn) => listeH.push(fn),
    onStatus: (fn) => statusH.push(fn),
    reconnect: () => reconnect(),
    // Was noch im Ausgang der Verbindung liegt (Bytes): wächst es, kommt das Netz nicht hinterher
    rueckstau: () => (kind === 'relais' && wsRef ? wsRef.bufferedAmount : 0),
    close: () => { state.open = false; state.closed = true; try { closeRaw(); } catch (e) { /* schon zu */ } },
  };
}
