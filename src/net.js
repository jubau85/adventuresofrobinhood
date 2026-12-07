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

export function openTransport({ kind = 'kanal', room = 'burg', url = '', id = netId() } = {}) {
  const handlers = [];
  const deliver = (env) => {
    if (!env || env.f === id || (env.t && env.t !== id)) return;
    for (const h of handlers) { try { h(env); } catch (e) { console.error(e); } }
  };
  let sendRaw, closeRaw, ready = Promise.resolve(true), state = { open: true }, wsRef = null;
  if (kind === 'relais') {
    const ws = new WebSocket(url);
    wsRef = ws;
    const queue = [];
    state.open = false;
    ready = new Promise((res) => {
      ws.addEventListener('open', () => { state.open = true; ws.send(JSON.stringify({ join: room, id })); for (const q of queue.splice(0)) ws.send(q); res(true); });
      ws.addEventListener('error', () => res(false));
    });
    ws.addEventListener('message', (ev) => {
      let env;
      try { env = JSON.parse(ev.data); } catch (e) { return; /* kaputte Nachricht */ }
      if (G.plogNetz && env && env.y && env.f !== id && (!env.t || env.t === id)) G.plogNetz(env.y, false, ev.data.length);
      deliver(env);
    });
    ws.addEventListener('close', () => { state.open = false; state.closed = true; });
    sendRaw = (text) => { if (ws.readyState === 1) ws.send(text); else if (ws.readyState === 0) queue.push(text); };
    closeRaw = () => ws.close();
  } else if (kind === 'steam') {
    const S = window.ritterDesktop && window.ritterDesktop.steam;
    if (!S) throw new Error('Steam gibt es nur in der Desktop-App');
    S.beiNachricht((text) => {
      let env;
      try { env = JSON.parse(text); } catch (e) { return; /* kaputte Nachricht */ }
      if (G.plogNetz && env && env.y && env.f !== id && (!env.t || env.t === id)) G.plogNetz(env.y, false, text.length);
      deliver(env);
    });
    sendRaw = (text, to) => { if (state.open) S.senden(text, to); };
    closeRaw = () => { S.beiNachricht(null); S.verlassen(); };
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
    // Was noch im Ausgang der Verbindung liegt (Bytes): wächst es, kommt das Netz nicht hinterher
    rueckstau: () => (kind === 'relais' && wsRef ? wsRef.bufferedAmount : 0),
    close: () => { state.open = false; try { closeRaw(); } catch (e) { /* schon zu */ } },
  };
}
