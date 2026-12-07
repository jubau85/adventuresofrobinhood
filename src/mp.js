// Mehrspieler (Phase 7, Kern): Ein Spieler ist Gastgeber und rechnet die gemeinsame Welt – Uhrzeit und Tage, Märkte,
// Lehen der Herren, Krieg, Grafschaften, Schäden und Bauten, Wetter. Die Gäste spielen ihren Helden mit Gefolge, Gold und
// Aufträgen selbst und bekommen die Welt vom Gastgeber; ihr Dorfleben, Tiere und Begegnungen unterwegs rechnet jeder
// für sich. Die Welt hat keine Heimburg: Jeder Mensch herrscht über eine Grafschaft (sein Platz), hält ihre Burg und
// rechnet Burg, Lager und Abgaben selbst. Im gemeinsamen Stand heißen die Grafschaften eines Menschen
// 'p:<seine Grafschaft>'; jeder sieht die eigenen als 'spieler'. Was die gemeinsame Welt ändert, schickt ein Gast als
// Befehl an den Gastgeber.
// Geht der Gastgeber, übernimmt der Gast mit der kleinsten Kennung mit dem zuletzt empfangenen Weltstand.
// Die Verbindung selbst liegt in net.js (Browser-Kanal, Relais, später Steam).

import { flotteMp } from './flotte.js';
import { G, log } from './state.js';
import { townsKompakt, townsVoll } from './economy.js';
import { openTransport, netId } from './net.js';
import { makeUnit, computeStats } from './units.js';
import { SETTLEMENTS, FACTIONS, FACTION_IDS, HERALDRY } from './data.js';
import { isHostileFaction, isAlly } from './politics.js';
import { SHIRES, claimShire } from './shires.js';
import { heldSites, holdingOf, dropHolding } from './holdings.js';
import { applyDamage } from './siege.js';
import { applyConsLive } from './dynamics.js';
import { castleOut, applyPeerCastles, START_CASTLES } from './castle.js';
import { ALLEGIANCE, war, oathReport } from './war.js';

// Was zur gemeinsamen Welt gehört; alles andere im Spielstand gehört dem einzelnen Spieler
export const SHARED_KEYS = ['seed', 'difficulty', 'day', 'time', 'weather', 'snow', 'ice', 'damage', 'blight', 'abandoned', 'slain', 'raided',
  'graves', 'pendingDead', 'deadDay', 'freedAt', 'cons', 'worldSig', 'war', 'shires', 'walls', 'siteLevel',
  'siteFaction', 'lehen', 'mines', 'tourney', 'lastTourney', 'hanging', 'campState', 'mpCastles', 'startCastle', 'pvp', 'landfrieden', 'omen'];
const MARKET_KEYS = ['towns'];
// Wer neu beitritt, erzeugt erst die Welt (das dauert einige Sekunden, in denen er nichts sendet): so lange Schonfrist
const HERO_EVERY = 0.1, CLOCK_EVERY = 0.5, WORLD_EVERY = 3, MARKET_EVERY = 8, HELLO_EVERY = 2, PEER_TIMEOUT = 15, HOST_TIMEOUT = 15, JOIN_GRACE = 120;
// Wer noch lädt (Welt erschaffen, Bilder), darf so lange still sein; zu Beginn einer Partie warten alle höchstens so lange
// auf den Langsamsten
const LOAD_GRACE = 60, START_WAIT_MAX = 300;
// Zeitraffer im Mehrspieler: nur, wenn alle zustimmen; so lange gilt eine Frage
const RAFFER_STUFEN = [2, 4, 8, 16], RAFFER_FRAGE_S = 30;

export function mpActive() { return !!G.mp; }
export function mpGuest() { return !!(G.mp && G.mp.role === 'guest'); }
export function mpHostRole() { return !!(G.mp && G.mp.role === 'host'); }

function hashText(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length; }
function pickKeys(s, keys) { const o = {}; for (const k of keys) if (s[k] !== undefined) o[k] = s[k]; return o; }
const clone = (o) => JSON.parse(JSON.stringify(o));

// Plätze: die Grafschaften (Sitz = ihre Burg). Vorschläge für neue Spieler in dieser Reihenfolge, gut verteilt.
export function seatIds() { return Object.keys(SHIRES); }
const SEAT_ORDER = ['nottingham', 'chester', 'gloucester', 'carlisle', 'dover', 'warwick', 'cardiff', 'caen', 'stirling', 'kilkenny', 'lancaster', 'colchester'];
const seatOrder = () => [...SEAT_ORDER, ...seatIds().filter((id) => !SEAT_ORDER.includes(id))];
export function seatName(seat) {
  const sh = SHIRES[seat];
  if (!sh) return String(seat || '');
  const st = SETTLEMENTS.find((x) => x.id === seat);
  return `${sh.name} (Burg ${st ? st.name : seat})`;
}
// Besitz übersetzen: eigene Grafschaften heißen hier 'spieler', im gemeinsamen Stand 'p:<Grafschaft>'
function shiresSwap(shires, from, to) {
  if (!shires || !from || !to) return shires;
  const o = {};
  for (const [k, v] of Object.entries(shires)) o[k] = v && v.owner === from ? { ...v, owner: to } : v;
  return o;
}
export function shiresOut(shires, seat) { return shiresSwap(shires, 'spieler', seat ? `p:${seat}` : null); }
export function shiresIn(shires, seat) { return shiresSwap(shires, seat ? `p:${seat}` : null, 'spieler'); }
function worldOut(mp, keys) { const w = pickKeys(G.s, keys); if (w.shires) w.shires = shiresOut(w.shires, mp.seat); if (w.towns) w.towns = townsKompakt(w.towns); return w; }
// Name und Farbe des Menschen auf einem Platz (auch wenn er gerade nicht da ist)
G.mpSeatInfo = (seat) => {
  const mp = G.mp;
  if (!mp) return null;
  if (seat === mp.seat && G.s) return { name: G.s.player.name, color: G.s.color };
  for (const p of mp.peers.values()) if (p.seat === seat) return { name: p.name, color: p.color };
  return (mp.known && mp.known[seat]) || null;
};
function remember(mp, p) { if (p && p.seat) (mp.known || (mp.known = {}))[p.seat] = { name: p.name, color: p.color }; }

function me() {
  if ((!G.s || !G.started) && G.mp && G.mp.profile) { const f = G.mp.profile; return { name: f.name, color: f.color, arms: f.arms, female: !!f.female }; }
  return { name: G.s ? G.s.player.name : '?', color: G.s ? G.s.color : '#888', arms: G.s ? G.s.arms : null, female: G.s ? !!G.s.player.female : false };
}

function newSession(role, opts) {
  const id = opts.id || netId();
  const tr = openTransport({ kind: opts.kind || 'kanal', room: opts.room || 'burg', url: opts.url || '', id });
  const mp = {
    role, id, room: opts.room || 'burg', kind: opts.kind || 'kanal', tr, hostId: role === 'host' ? id : null,
    peers: new Map(), seats: {}, seat: null, t: { hero: 0, clock: 0, world: 0, market: 0, hello: 0 },
    hash: { world: '', market: '' }, lastHost: performance.now() / 1000, pending: new Map(), cmdSeq: 1,
  };
  tr.on((env) => onMessage(mp, env));
  return mp;
}

// ---------------------------------------------------------------- Beitreten (Spiel läuft schon)
// Gast: Lebenszeichen senden, bis ein Gastgeber mit dem Weltstand antwortet. onWelcome baut daraus das Spiel (main.js).
export function mpJoin(opts, onWelcome, onFail) {
  const mp = newSession('guest', opts);
  mp.want = opts.seat || null;
  mp.join = { name: opts.name, color: opts.color, arms: opts.arms, female: !!opts.female, want: mp.want };
  mp.onWelcome = onWelcome;
  G.mp = mp;
  let tries = 0;
  const knock = () => {
    if (G.mp !== mp || mp.welcomed) return;
    if (++tries > 10) { G.mp = null; mp.tr.close(); if (onFail) onFail('Keine Partie mit diesem Namen gefunden.'); return; }
    mp.tr.broadcast('hallo', mp.join);
    setTimeout(knock, 700);
  };
  mp.tr.ready.then((ok) => { if (!ok) { G.mp = null; if (onFail) onFail('Keine Verbindung zum Relais.'); return; } knock(); });
  return mp;
}

// Fenster zu oder neu geladen: kurz Bescheid sagen, damit die anderen nicht erst auf die Zeitüberschreitung warten
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { const mp = G.mp; if (mp && mp.tr) try { if (mp.phase === 'game' && G.mpBeforeLeave) G.mpBeforeLeave(mp); mp.tr.broadcast('tschuess', {}); } catch (e) { /* schon zu */ } });

export function mpLeave() {
  const mp = G.mp;
  if (!mp) return;
  // Eigenen Stand beim Gastgeber lassen, als Gastgeber die Stände an die anderen (mpsave.js)
  if (G.mpBeforeLeave) try { G.mpBeforeLeave(mp); } catch (e) { /* trotzdem gehen */ }
  mp.tr.broadcast('tschuess', {});
  mp.tr.close();
  for (const p of mp.peers.values()) dropHero(p);
  G.mp = null;
  G.remoteUnits = [];
}

// ---------------------------------------------------------------- Laufend (aus der Hauptschleife)
export function mpUpdate(dt) {
  const mp = G.mp;
  if (!mp || !G.started || (mp.role === 'guest' && !mp.welcomed)) return;
  const now = performance.now() / 1000;
  stallCredit(mp, now);
  // Die Taktgeber laufen nach der echten Uhr: Bei wenigen Bildern je Sekunde ist dt gedeckelt (main.js), Lebenszeichen und
  // Uhr kämen sonst zu selten
  const echt = mp.updT ? Math.min(1, Math.max(dt, now - mp.updT)) : dt;
  mp.updT = now;
  for (const k of Object.keys(mp.t)) mp.t[k] += echt;
  if (mp.t.hero >= HERO_EVERY) { mp.t.hero = 0; mp.tr.broadcast('held', heroState()); }
  if (mp.t.hello >= HELLO_EVERY) { mp.t.hello = 0; sendDa(mp); }
  if (mp.role === 'host') {
    if (mp.t.hello === 0) { storeCastle(mp.seat, castleOut()); storeOath(mp.seat, oathReport()); }
    startWait(mp, now);
    rafferTick(mp, now);
    if (mp.t.clock >= CLOCK_EVERY) { mp.t.clock = 0; sendClock(mp); }
    if (mp.t.world >= WORLD_EVERY) { mp.t.world = 0; sendWorld(mp, false); }
    if (mp.t.market >= MARKET_EVERY) { mp.t.market = 0; sendMarkets(mp, false); }
  } else if (now - mp.lastHost > HOST_TIMEOUT) migrate(mp);
  for (const f of TICKS) f(mp, dt);
  // Mitspieler, von denen nichts mehr kommt, verschwinden
  for (const [id, p] of mp.peers) if (now - p.last > PEER_TIMEOUT && !(p.joinUntil > now && (!p.hero || p.lade))) peerGone(mp, id, 'ist nicht mehr zu erreichen');
  moveHeroes(dt);
}

// Lebenszeichen an alle. Solange das eigene Spiel noch lädt, nur Name und Platz (lade: 1): Der Gastgeber lässt dann mehr
// Stille zu. ok: fertig geladen (Bilder da); darauf wartet der Gastgeber zu Beginn der Partie.
function sendDa(mp) {
  mp.daT = performance.now() / 1000;
  if (!G.s || !G.started || (mp.role === 'guest' && !mp.welcomed)) { mp.tr.broadcast('da', { ...me(), seat: mp.seat, role: mp.role, lade: 1 }); return; }
  mp.tr.broadcast('da', { ...me(), seat: mp.seat, role: mp.role, burg: castleOut(), eid: oathReport(), hp: G.herrPolBericht ? G.herrPolBericht() : null, ok: G.loadingArt ? 0 : 1 });
  if (mp.role === 'host' && G.herrPolBericht) storeHerrPol(mp.seat, G.herrPolBericht());
}
// Uhr des Gastgebers: Tag, Zeit, Zeitraffer (an und Stufe), auf wen alle warten
function sendClock(mp) {
  mp.tr.broadcast('uhr', { day: G.s.day, time: G.s.time, fast: !!G.fast, fx: G.fast ? (G.fastStufe || 4) : 1, w: G.mpWarten || 0 });
}
// Lebenszeichen auch ohne Bilder: Ist das Fenster verkleinert oder lädt das Spiel, ruft der Browser die Hauptschleife
// nicht oder selten auf. Dann hielten die anderen einen nach 15 Sekunden für verschwunden.
if (typeof window !== 'undefined') setInterval(() => {
  const mp = G.mp;
  if (!mp || mp.phase !== 'game' || !mp.tr || (mp.tr.state && mp.tr.state.closed)) return;
  if (performance.now() / 1000 - (mp.daT || 0) >= HELLO_EVERY + 0.5) { try { sendDa(mp); } catch (e) { /* nächstes Mal */ } }
}, 1000);

function heroState() {
  const p = G.s.player;
  return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), m: !!p.mounted, run: !!p.run, sw: p.swing > 0 ? 1 : 0, dead: !!p.dead, cap: G.s.captive ? 1 : 0,
    eq: { waffe: p.eq.waffe, ruestung: p.eq.ruestung, schild: p.eq.schild, pferd: p.eq.pferd }, fem: !!p.female, col: G.s.color, name: p.name,
    hp: Math.round(p.hp), mhp: Math.round(p.st.maxHp), lv: p.level,
    // Wem du feind bist (für die Gruppen beim Gastgeber, mpwelt.js)
    fe: FACTION_IDS.filter((f) => isHostileFaction(f)), wa: isAlly('waldleute') ? 1 : 0,
    // Auf See: die eigenen Schiffe (flotte.js), damit die anderen sie fahren sehen
    sh: flotteMp() };
}

function sendWorld(mp, force, to = null) {
  const w = worldOut(mp, SHARED_KEYS), text = JSON.stringify(w), h = hashText(text);
  if (!force && h === mp.hash.world) return;
  mp.hash.world = h;
  // Die Uhr geht der Welt voraus: Was die Welt bringt (ein Turnier „heute“), liest der Gast schon mit dem Tag des Gastgebers
  if (!to) { mp.t.clock = 0; sendClock(mp); }
  if (to) mp.tr.send(to, 'welt', w); else mp.tr.broadcast('welt', w);
}
// Märkte: Seit den Dörfern in den Lücken sind es über 4000. Ein neuer Gast bekommt alle (kompakt, ohne leere Lager),
// sonst gehen nur die Märkte hinaus, deren Lager sich seit dem letzten Mal geändert haben (Fingerabdruck je Ort).
function sendMarkets(mp, force, to = null) {
  const towns = G.s.towns || {};
  if (to) { mp.tr.send(to, 'maerkte', { towns: townsKompakt(towns) }); return; }
  const seen = mp.townHash || (mp.townHash = new Map());
  const teil = {};
  let n = 0;
  for (const id in towns) {
    const h = hashText(JSON.stringify(towns[id]));
    if (!force && seen.get(id) === h) continue;
    seen.set(id, h); teil[id] = towns[id]; n++;
  }
  if (!n) return;
  mp.tr.broadcast('maerkte', { teil: townsKompakt(teil) });
}

// ---------------------------------------------------------------- Nachrichten
function peer(mp, id) {
  let p = mp.peers.get(id);
  if (!p) { p = { id, name: '?', color: '#888', seat: null, last: performance.now() / 1000, hero: null, unit: null }; mp.peers.set(id, p); }
  p.last = performance.now() / 1000;
  return p;
}

function onMessage(mp, env) {
  if (G.mp !== mp) return;
  const { f: from, y: type, d } = env;
  if (mp.phase === 'lobby') return lobbyMessage(mp, from, type, d);
  if (mp.role === 'host' && type === 'hallo') {
    // Wer in die laufende Partie kommt und noch keine Grafschaft gewählt hat, bekommt erst die freien zur Wahl
    // (wer schon einen Platz hat oder unter seinem Namen einen gespeicherten Stand, kommt gleich wieder hinein)
    if (!d.want && !d.alt && !Object.values(mp.seats).includes(from) && !standSeat(mp, d.name)) {
      const frei = seatOrder().filter((id) => seatFree(mp, id, null));
      if (frei.length) { mp.tr.send(from, 'laufend', { frei, tag: G.s ? G.s.day : 1, room: mp.room }); return; }
    }
    return welcome(mp, from, d);
  }
  if (type === 'willkommen') return mp.role === 'guest' && !mp.welcomed ? welcomed(mp, from, d) : null;
  if (mp.role === 'guest' && !mp.welcomed) return;
  // Beim Wiederbeitritt ist der Spielstand kurz leer: Uhr, Welt und Märkte erst, wenn er wieder da ist
  if (!G.s && (type === 'uhr' || type === 'welt' || type === 'maerkte')) return;
  const p = peer(mp, from);
  if (from === mp.hostId) mp.lastHost = performance.now() / 1000;
  switch (type) {
    case 'da':
      // Ein Gast ist fertig geladen: den Stand der Herren gleich noch einmal schicken. Was vorher kam, fiel in die Zeit, in
      // der er seine Welt erst erschuf, und steht die Welt zu Beginn still, ändert sich daran 20 Sekunden lang nichts.
      if (mp.role === 'host' && d.ok && !p.ok && G.mpHerrenBald) G.mpHerrenBald();
      Object.assign(p, { name: d.name, color: d.color, arms: d.arms, female: d.female, seat: d.seat });
      p.ok = !!d.ok; p.lade = !!d.lade;
      // Wer noch lädt, rechnet in langen Stücken und meldet sich seltener
      if (d.lade) p.joinUntil = Math.max(p.joinUntil || 0, performance.now() / 1000 + LOAD_GRACE);
      remember(mp, p);
      if (d.role === 'host' && mp.role === 'guest') mp.hostId = from;
      if (mp.role === 'host' && G.s) { reseat(mp, from, p); if (!d.lade && p.seat && mp.seats[p.seat] === from) { storeCastle(p.seat, d.burg); storeOath(p.seat, d.eid); storeHerrPol(p.seat, d.hp); } }
      break;
    case 'held': p.hero = d; p.name = d.name || p.name; p.color = d.col || p.color; break;
    case 'uhr': if (mp.role === 'guest' && from === mp.hostId) applyClock(d); break;
    case 'welt': if (mp.role === 'guest' && from === mp.hostId) applyWorld(d); break;
    case 'maerkte':
      if (mp.role !== 'guest' || from !== mp.hostId) break;
      if (d.teil) Object.assign(G.s.towns || (G.s.towns = {}), townsVoll(d.teil));
      else if (d.towns) G.s.towns = townsVoll(d.towns);
      break;
    case 'sitze': if (from === mp.hostId) { mp.seats = d.seats; if (d.seats) for (const [s, id] of Object.entries(d.seats)) if (id === mp.id) mp.seat = s; } break;
    case 'chat': log(`${String(d.name || p.name).slice(0, 24)}: ${String(d.text || '').slice(0, 200)}`, 'chat'); break;
    case 'lobby': case 'wahl': case 'start': break;
    case 'befehl': if (mp.role === 'host') runCommand(mp, from, d); break;
    case 'antwort': { const cb = mp.pending.get(d.n); if (cb) { mp.pending.delete(d.n); cb(d); } break; }
    case 'gastgeber': mp.hostId = from; if (mp.role === 'host' && from !== mp.id) mp.role = 'guest'; log(`${p.name} ist jetzt Gastgeber der Partie.`, 'gold'); break;
    case 'tschuess': peerGone(mp, from, 'hat die Partie verlassen'); break;
    default: if (EXTRA[type]) EXTRA[type](mp, from, d, p);
  }
}

// ---------------------------------------------------------------- Anschlüsse für andere Module (pvp.js)
// Weitere Nachrichten, Befehle an den Gastgeber und ein Aufruf je Bild; dazu Senden an einen oder an alle
const EXTRA = {}, TICKS = [];
export function mpOn(type, fn) { EXTRA[type] = fn; }
export function mpAddCommand(name, fn) { COMMANDS[name] = fn; }
export function mpOnTick(fn) { TICKS.push(fn); }
export function mpSendTo(id, type, d) { const mp = G.mp; if (mp && id) { if (id === mp.id) { if (EXTRA[type]) EXTRA[type](mp, mp.id, d, null); } else mp.tr.send(id, type, d); } }
export function mpBroadcast(type, d) { const mp = G.mp; if (mp) mp.tr.broadcast(type, d); }
// Wer sitzt auf einem Platz (Kennung), welcher Platz gehört einer Kennung
export function mpPeerOfSeat(seat) { const mp = G.mp; return mp && mp.seats ? mp.seats[seat] || null : null; }
export function mpSeatOf(id) { const mp = G.mp; if (!mp) return null; if (id === mp.id) return mp.seat; const s = Object.keys(mp.seats || {}).find((k) => mp.seats[k] === id); return s || (mp.peers.get(id) || {}).seat || null; }
// Gastgeber: den gemeinsamen Stand bald schicken (nach einer Änderung durch einen Befehl)
export function mpWorldSoon(markets = false) { const mp = G.mp; if (mp && mp.role === 'host') { mp.hash.world = ''; mp.t.world = WORLD_EVERY; if (markets) { mp.hash.market = ''; mp.t.market = MARKET_EVERY; } } }

// Gastgeber: ein neuer Mitspieler klopft an. Er bekommt eine freie Grafschaft (die gewünschte, wenn sie frei ist) und
// den ganzen Weltstand. Frei ist, was keinem Menschen gehört; eine verwaiste Grafschaft
// ('p:<sie selbst>') bekommt nur, wer sie vorher hatte.
function seatFree(mp, id, want) {
  if (!SHIRES[id] || mp.seats[id]) return false;
  const o = ((G.s.shires || {})[id] || {}).owner;
  if (o === 'spieler') return false;
  if (typeof o === 'string' && o.startsWith('p:')) return o === `p:${id}` && want === id;
  return true;
}
// Gespeicherte Stände früherer Mitspieler (mpsave.js): Wer unter demselben Namen wiederkommt, bekommt seine Grafschaft
// samt Ritter, Gefolge und Burg zurück
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
function standSeat(mp, name) {
  for (const [seat, e] of Object.entries(mp.stands || {})) {
    if (!e || !sameName(e.name, name) || mp.seats[seat] || seat === mp.seat) continue;
    if (((G.s.shires || {})[seat] || {}).owner === `p:${seat}`) return seat;
  }
  return null;
}
function welcome(mp, from, d) {
  const p = peer(mp, from);
  Object.assign(p, { name: d.name || 'Gast', color: d.color, arms: d.arms, female: d.female });
  let seat = Object.keys(mp.seats).find((s) => mp.seats[s] === from) || null;
  if (!seat) {
    // Kommt jemand unter demselben Namen neu, während sein alter Anschluss noch als verbunden gilt (Absturz, neu
    // gestartet), ist der alte fort
    const now = performance.now() / 1000;
    for (const pid of Object.values(mp.seats)) { const q = mp.peers.get(pid); if (q && pid !== from && sameName(q.name, p.name) && now - q.last > 4) peerGone(mp, pid, 'hat neu verbunden'); }
    const back = standSeat(mp, p.name);
    seat = back || (d.want && seatFree(mp, d.want, d.want) ? d.want : seatOrder().find((id) => seatFree(mp, id, null)) || null);
    if (!seat) { mp.tr.send(from, 'willkommen', { voll: true }); return; }
    mp.seats[seat] = from;
    claimShire(seat, `p:${seat}`, true);
    log(`${p.name} tritt der Partie bei und herrscht über ${seatName(seat)}.`, 'gold');
  }
  p.seat = seat;
  remember(mp, p);
  p.joinUntil = performance.now() / 1000 + JOIN_GRACE;
  p.wv = null;   // was er von der Welt kennt (mpwelt.js): Er fängt neu an, alles kommt mit allen Angaben
  if (G.plog) G.plog('mp', `Willkommen an ${p.name}`, { id: from, sitz: seat });
  const st = (mp.stands || {})[seat], stand = st && st.data && sameName(st.name, p.name) ? st.data : null;
  mp.tr.send(from, 'willkommen', { hostId: mp.id, host: { ...me(), seat: mp.seat }, seat, seats: mp.seats, world: worldOut(mp, [...SHARED_KEYS, ...MARKET_KEYS]), seed: G.s.seed, known: mp.known || {}, stand });
  mp.tr.broadcast('sitze', { seats: mp.seats });
  mp.hash.world = '';
  if (G.mpHerrenBald) G.mpHerrenBald();   // der Stand der Herren (mpherren.js)
}

// Gastgeber: ein Gast, der nach einem Aussetzer wieder da ist, bekommt seinen Platz zurück, wenn er noch frei ist
function reseat(mp, from, p) {
  const seat = p.seat;
  if (!seat || !SHIRES[seat] || mp.seats[seat] === from || mp.seats[seat] || Object.values(mp.seats).includes(from)) return;
  if (((G.s.shires || {})[seat] || {}).owner !== `p:${seat}`) return;
  mp.seats[seat] = from;
  log(`${p.name} ist wieder da und herrscht wieder über ${seatName(seat)}.`, 'gold');
  mp.tr.broadcast('sitze', { seats: mp.seats });
}

function welcomed(mp, from, d) {
  if (d.voll) { mpLeave(); if (mp.onWelcome) mp.onWelcome(null, 'Alle Grafschaften in dieser Partie sind vergeben.'); return; }
  mp.welcomed = true;
  mp.hostId = from;
  mp.known = { ...(d.known || {}) };
  if (d.host) { const h = peer(mp, from); Object.assign(h, { name: d.host.name, color: d.host.color, arms: d.host.arms, female: d.host.female, seat: d.host.seat }); remember(mp, h); }
  mp.seat = d.seat;
  mp.seats = d.seats;
  mp.lastHost = performance.now() / 1000;
  G.onClaimShire = (id, who) => claimToHost(mp, id, who);
  if (mp.onWelcome) mp.onWelcome(d);
}
// Gast: eine Grafschaft gewonnen oder verloren (Eroberung, Gegenangriff) – der Gastgeber trägt es in den gemeinsamen Stand ein
function claimToHost(mp, id, who) {
  if (G.mp !== mp || mp.role !== 'guest' || mp.applying) return;
  mpCommand('grafschaft', { id, who });
}

// ---------------------------------------------------------------- Weltstand beim Gast
function applyClock(d) {
  const s = G.s;
  // Tage nachholen (nur die eigenen Tagesdinge, siehe sim.js), Uhrzeit nachziehen; kleine Abweichungen weich
  if (G.plog && (d.day !== s.day || Math.abs(d.time - s.time) > 30)) G.plog('zeit', `Uhr nachgezogen: eigene T${s.day} ${Math.round(s.time)} s, Gastgeber T${d.day} ${Math.round(d.time)} s`);
  if (d.day > s.day + 30) s.day = d.day - 1;
  while (s.day < d.day) { s.time = 0; if (G.mpNewDay) G.mpNewDay(); else s.day++; }
  if (s.day === d.day) { const diff = d.time - s.time; s.time += Math.abs(diff) > 30 ? diff : diff * 0.3; }
  G.fast = !!d.fast;
  G.fastStufe = RAFFER_STUFEN.includes(d.fx) ? d.fx : 4;
  G.mpWarten = Array.isArray(d.w) && d.w.length ? d.w.slice(0, 16).map((n) => String(n).slice(0, 24)) : null;
}

// Gastgeber: Stand der Burg eines Menschen in den gemeinsamen Stand (so sehen alle, auch Spätere, seine Burg)
function storeCastle(seat, b) {
  if (!seat || !SHIRES[seat] || !b || typeof b !== 'object') return;
  const clean = { lv: Math.max(0, Math.min(3, b.lv | 0)), ty: ['turm', 'ring', 'festung'].includes(b.ty) ? b.ty : 'turm',
    p: Array.isArray(b.p) ? b.p.slice(0, 40).map((q) => (Array.isArray(q) && typeof q[0] === 'string' ? [q[0].slice(0, 16), Math.max(1, Math.min(3, q[1] | 0)), q[2] ? 1 : 0] : 0)) : [],
    c: Array.isArray(b.c) && typeof b.c[0] === 'string' ? [b.c[0].slice(0, 16), b.c[1] | 0, Math.max(1, Math.min(3, b.c[2] | 0)), b.c[3] | 0, Math.max(1, b.c[4] | 0)] : null };
  const all = G.s.mpCastles || (G.s.mpCastles = {});
  if (JSON.stringify(all[seat] || null) === JSON.stringify(clean)) return;
  all[seat] = clean;
  if (seat !== G.s.seat) applyPeerCastles();
}

// Gastgeber: der Treueid eines Menschen (sein Platz) im gemeinsamen Kriegsstand (war.js, humanOaths). Jeder hat genau
// einen Eid; wer keinem mehr schwört, verschwindet aus der Liste.
function storeOath(seat, e) {
  if (!seat || !SHIRES[seat]) return;
  const w = war(), all = w.oaths || (w.oaths = {}), k = `p:${seat}`;
  let clean = null;
  if (e && typeof e === 'object' && ALLEGIANCE[e.side]) {
    const h = e.help && typeof e.help === 'object' && ALLEGIANCE[e.help.side] ? { side: e.help.side, until: e.help.until | 0, add: Math.max(0, Math.min(20, e.help.add | 0)) } : null;
    clean = { side: e.side, bonus: Math.max(0, Math.min(30, e.bonus | 0)), help: h };
  }
  if (JSON.stringify(all[k] || null) === JSON.stringify(clean)) return;
  if (clean) all[k] = clean; else delete all[k];
  G.shireTint = null;
  mpWorldSoon();
}
// Stand eines Menschen gegenüber den Herren (herrpolitik.js herrPolBericht): Vasallen, Verbündete, Fehden, Acht, Bann.
// Der Gastgeber legt ihn in die Lehen (G.s.lehen.mensch, mit der Welt an alle); so rechnen Häuser und Gefolge der Herren
// mit jedem Menschen, nicht nur mit dem Gastgeber.
function storeHerrPol(seat, h) {
  if (!seat || !SHIRES[seat] || !G.s) return;
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length < 60).slice(0, 80) : []);
  const kurz = (x) => (typeof x === 'string' && x.length < 60 ? x : null), zahl = (x, d) => (Number.isFinite(+x) ? Math.round(+x) : d);
  const dn = Array.isArray(h && h.dienst) ? h.dienst : [];
  const clean = h && typeof h === 'object' ? { vas: ids(h.vas), bund: ids(h.bund), fehde: ids(h.fehde), acht: typeof h.acht === 'string' && h.acht.length < 40 ? h.acht : null, bann: !!h.bann,
    ehe: kurz(h.ehe), verlobt: ids(h.verlobt), eid: kurz(h.eid), dienst: [Math.max(0, zahl(dn[0], 0)), Math.max(0, zahl(dn[1], 0)), zahl(dn[2], -999)] } : null;
  const L = G.s.lehen || (G.s.lehen = {}), M = L.mensch || (L.mensch = {});
  if (JSON.stringify(M[seat] || null) === JSON.stringify(clean)) return;
  if (clean) M[seat] = clean; else delete M[seat];
  mpWorldSoon();
}
// Gleich nach einer Änderung melden (Lehnseid, Fehde, Frieden), nicht erst mit dem nächsten Gruß
G.onHerrPol = () => { const mp = G.mp; if (!mp || !G.herrPolBericht) return; if (mp.role === 'host') storeHerrPol(mp.seat, G.herrPolBericht()); else mp.t.hello = HELLO_EVERY; };
// Gleich nach dem Schwur melden (nicht erst mit dem nächsten Gruß)
G.onOath = () => { const mp = G.mp; if (!mp) return; if (mp.role === 'host') storeOath(mp.seat, oathReport()); else mp.t.hello = HELLO_EVERY; };

// Was sonst noch in die Gebäudeliste eingeht: Gräber, Stufe und Herr der Burgen (Farbe), Lehen, Mauern
const STATIC_KEYS = ['graves', 'siteLevel', 'siteFaction', 'lehen', 'walls'];
const staticLook = (s) => STATIC_KEYS.map((k) => JSON.stringify(s[k] === undefined ? null : s[k])).join('|');
function applyWorld(w) {
  const s = G.s, mp = G.mp, before = { damage: JSON.stringify(s.damage || null), cons: JSON.stringify(s.cons || null) };
  const day = s.day, time = s.time, castles = JSON.stringify(s.mpCastles || null), look = staticLook(s);
  if (w.shires && mp) w.shires = shiresIn(w.shires, mp.seat);
  Object.assign(s, w);
  s.day = day; s.time = time;   // die Uhr kommt über 'uhr'
  // Die Gebäudeliste (render.js) nur neu aufbauen, wenn sich an den Häusern, Burgen oder Gräbern etwas geändert hat:
  // Mit den kleinen Dörfern sind es rund 100000 Gebäude, das Neuaufbauen bei jeder Weltnachricht ließ den Gast ruckeln
  let dirty = false;
  if (JSON.stringify(s.damage || null) !== before.damage) { applyDamage(); dirty = true; }
  if (JSON.stringify(s.cons || null) !== before.cons) { applyConsLive(); dirty = true; }
  if (JSON.stringify(s.mpCastles || null) !== castles) { applyPeerCastles(); dirty = true; }
  if (staticLook(s) !== look) dirty = true;
  if (G.syncIce) G.syncIce();
  G.shireTint = null;
  if (dirty) G.staticDirty = true;
  syncHoldings();
}
// Eine eigene Burg, deren Grafschaft der Gastgeber einem anderen zuschreibt, ist verloren (nicht am Tag der Eroberung:
// dann ist die Meldung an den Gastgeber vielleicht noch unterwegs)
function syncHoldings() {
  const mp = G.mp;
  if (!mp) return;
  mp.applying = true;
  try {
    for (const site of heldSites()) {
      const h = holdingOf(site), o = ((G.s.shires || {})[site.id] || {}).owner;
      if (!SHIRES[site.id] || o === 'spieler' || G.s.day <= h.since) continue;
      dropHolding(site, `${site.name} ist nicht mehr in deiner Hand: Die Grafschaft ${SHIRES[site.id].name} gehört jetzt ${o ? 'anderen' : 'niemandem'}.`);
    }
  } finally { mp.applying = false; }
}

// ---------------------------------------------------------------- Befehle (Gast -> Gastgeber)
export function mpCommand(cmd, args = {}, cb = null) {
  const mp = G.mp;
  if (!mp) return false;
  if (mp.role === 'host') { const r = execCommand(mp, mp.id, cmd, args); if (cb) cb(r); return true; }
  const n = mp.cmdSeq++;
  if (cb) mp.pending.set(n, cb);
  mp.tr.send(mp.hostId, 'befehl', { n, cmd, args });
  return true;
}
function runCommand(mp, from, d) {
  const r = execCommand(mp, from, d.cmd, d.args || {});
  mp.tr.send(from, 'antwort', { n: d.n, ...r });
}
const COMMANDS = {
  // Ein Gast hat auf dem Markt gekauft (negativ) oder verkauft (positiv): das Warenlager der Stadt nachführen
  markt(mp, from, a) {
    const town = G.s.towns && G.s.towns[a.site];
    if (!town || !(a.good in town.stock)) return { ok: false };
    town.stock[a.good] = Math.max(0, (town.stock[a.good] || 0) + Math.max(-50, Math.min(50, a.delta | 0)));
    return { ok: true, stock: town.stock[a.good] };
  },
  // Heerfolge eines Gastes für einen Herrn abseits der Kriegsschauplätze: Söldner für dessen Heerführer (war.js)
  heerfolge(mp, from, a) {
    if (typeof a.host !== 'string' || !G.cmdReinforce) return { ok: false };
    return { ok: true, men: G.cmdReinforce(a.host, Math.max(0, Math.min(40, a.men | 0))) };
  },
  // Ein Gast hat eine Grafschaft gewonnen (who 'spieler') oder an andere verloren
  grafschaft(mp, from, a) {
    const seat = Object.keys(mp.seats).find((k) => mp.seats[k] === from);
    if (!SHIRES[a.id] || !seat) return { ok: false };
    const who = a.who === 'spieler' ? `p:${seat}` : a.who;
    if (typeof who !== 'string' || who === 'spieler') return { ok: false };
    claimShire(a.id, who);
    return { ok: true };
  },
};
function execCommand(mp, from, cmd, args) {
  const f = COMMANDS[cmd];
  if (!f) return { ok: false, msg: 'Unbekannter Befehl.' };
  try { return f(mp, from, args); } catch (e) { return { ok: false, msg: e.message }; }
}

// Kauf und Verkauf beim Gast: der Gastgeber führt die Warenlager
export function mpNoteStock(siteId, good, delta) {
  if (mpGuest() && delta) mpCommand('markt', { site: siteId, good, delta });
}

export function mpChat(text) {
  const mp = G.mp;
  const t = String(text || '').trim().slice(0, 200);
  if (!mp || !t) return;
  const name = G.s ? G.s.player.name : (mp.profile && mp.profile.name) || '?';
  mp.tr.broadcast('chat', { text: t, name });
  if (G.started) log(`${name}: ${t}`, 'chat');
  else lobbyChat(mp, name, t);
}

// ---------------------------------------------------------------- Gastgeber-Wechsel und Abschied
// Hing dieses Fenster selbst (Tageswechsel, Bilder nachladen, Fenster im Hintergrund), konnte es in der Zeit nichts
// empfangen: die Pause zählt dann nicht gegen die anderen.
function stallCredit(mp, now) {
  const gap = mp.tick ? now - mp.tick : 0;
  mp.tick = now;
  if (gap <= 1) return;
  for (const p of mp.peers.values()) if (p.last < now) p.last = Math.min(now, p.last + gap);
  if (mp.lastHost && mp.lastHost < now) mp.lastHost = Math.min(now, mp.lastHost + gap);
}

// ---------------------------------------------------------------- Gemeinsamer Beginn
// Gastgeber: Zu Beginn einer Partie steht die Welt still, bis alle Mitspieler geladen haben (Welt erschaffen, Bilder da).
// Wer geht, zählt nicht mehr; nach START_WAIT_MAX Sekunden geht es ohne die Letzten los. Auf wen gewartet wird, steht in
// der Uhr (sendClock) und auf der Wartetafel (main.js).
function startWait(mp, now) {
  const w = mp.warten;
  if (!w) return;
  const offen = [];
  if (G.loadingArt) offen.push(me().name);
  for (const id of w.ids) { const p = mp.peers.get(id); if (p && !p.ok) offen.push(p.name || 'Gast'); }
  if (offen.length && now - w.seit < START_WAIT_MAX) { G.mpWarten = offen; return; }
  if (G.plog) G.plog('mp', `Warten vorbei nach ${(now - w.seit).toFixed(1)} s${offen.length ? `, ohne ${offen.join(', ')}` : ''}`);
  mp.warten = null;
  G.mpWarten = null;
  log(offen.length ? `Es geht los, ohne auf ${offen.join(', ')} zu warten.` : 'Alle sind da. Die Partie beginnt.', 'gold');
  mp.t.clock = CLOCK_EVERY;
}
// Gastgeber: nicht länger warten (Knopf auf der Wartetafel)
export function mpStartNow() { const mp = G.mp; if (mp && mp.role === 'host' && mp.warten) mp.warten.seit = -1e9; }

// ---------------------------------------------------------------- Zeitraffer im Mehrspieler
// Schneller läuft die Zeit nur, wenn alle zustimmen: Wer ihn will, fragt (2×, 4×, 8× oder 16×), der Gastgeber fragt alle
// anderen, und erst wenn jeder Ja gesagt hat, gilt er. Beenden darf ihn jeder jederzeit, ohne zu fragen; ein Kampf
// beendet ihn auch. Kommt jemand neu dazu, endet er (der Neue hat nicht zugestimmt).
const rafferName = (mp, id) => (id === mp.id ? me().name : ((mp.peers.get(id) || {}).name || 'Jemand'));
function rafferSetzen(mp, stufe, text) {
  const an = stufe > 1;
  G.fast = an; G.fastStufe = an ? stufe : 4;
  mp.frage = null;
  if (text) { log(text, an ? 'gold' : 'info'); mpBroadcast('raffer', { text }); }
  if (G.plog) G.plog('zeit', `Zeitraffer ${an ? stufe + '×' : 'aus'}${text ? ': ' + text : ''}`);
  mp.t.clock = CLOCK_EVERY;
}
// Wunsch eines Spielers (auch des Gastgebers selbst)
function rafferWunsch(mp, from, d) {
  if (mp.role !== 'host' || !G.s) return;
  const stufe = Number(d && d.stufe) || 1, wer = rafferName(mp, from);
  if (stufe <= 1) { if (G.fast || mp.frage) rafferSetzen(mp, 1, d && d.kampf ? `Der Zeitraffer endet: ${wer} kämpft.` : `${wer} beendet den Zeitraffer.`); return; }
  if (!RAFFER_STUFEN.includes(stufe)) return;
  if (mp.warten) return;
  if (mp.frage) { mpSendTo(from, 'raffer', { text: 'Es läuft schon eine Frage nach dem Zeitraffer.' }); return; }
  const alle = [mp.id, ...[...mp.peers.values()].filter((p) => p.seat).map((p) => p.id)];
  mp.frage = { n: (mp.frageN = (mp.frageN || 0) + 1), stufe, von: from, ja: new Set([from]), alle: new Set(alle), bis: performance.now() / 1000 + RAFFER_FRAGE_S };
  if (alle.length <= 1) { rafferSetzen(mp, stufe, `Zeitraffer ${stufe}×.`); return; }
  const frage = { n: mp.frage.n, stufe, von: wer };
  for (const id of alle) if (id !== from) mpSendTo(id, 'raffer-frage', frage);
  if (from !== mp.id) log(`${wer} möchte den Zeitraffer (${stufe}×). Alle müssen zustimmen.`, 'info');
}
function rafferAntwort(mp, from, d) {
  const f = mp.frage;
  if (mp.role !== 'host' || !f || !d || d.n !== f.n || !f.alle.has(from)) return;
  if (!d.ja) { rafferSetzen(mp, G.fast ? G.fastStufe : 1, `${rafferName(mp, from)} ist gegen den Zeitraffer.`); return; }
  f.ja.add(from);
  if ([...f.alle].every((id) => f.ja.has(id) || (id !== mp.id && !mp.peers.has(id)))) rafferSetzen(mp, f.stufe, `Alle sind einverstanden: Zeitraffer ${f.stufe}×.`);
}
function rafferTick(mp, now) {
  const f = mp.frage;
  if (f && now > f.bis) {
    const fehlt = [...f.alle].filter((id) => !f.ja.has(id) && (id === mp.id || mp.peers.has(id))).map((id) => rafferName(mp, id));
    rafferSetzen(mp, G.fast ? G.fastStufe : 1, `Kein Zeitraffer: ${fehlt.join(', ') || 'jemand'} hat nicht geantwortet.`);
  }
  // Wer neu dazukommt, hat nicht zugestimmt
  const n = [...mp.peers.values()].filter((p) => p.seat).length;
  if (mp.rafferN != null && n > mp.rafferN && G.fast) rafferSetzen(mp, 1, 'Jemand ist dazugekommen; der Zeitraffer endet.');
  mp.rafferN = n;
}
// Für main.js: Zeitraffer wünschen (stufe > 1) oder beenden (1)
export function mpRaffer(stufe, kampf = false) {
  const mp = G.mp;
  if (!mp) return;
  if (mp.role === 'host') rafferWunsch(mp, mp.id, { stufe, kampf });
  else { mpSendTo(mp.hostId, 'raffer-wunsch', { stufe, kampf }); if (stufe > 1) log(`Du fragst die anderen nach dem Zeitraffer (${stufe}×) …`, 'info'); }
}
mpOn('raffer-wunsch', (mp, from, d) => rafferWunsch(mp, from, d));
mpOn('raffer-antwort', (mp, from, d) => rafferAntwort(mp, from, d));
mpOn('raffer', (mp, from, d) => { if (from === mp.hostId && d && d.text) log(String(d.text).slice(0, 200), 'info'); });
mpOn('raffer-frage', (mp, from, d) => {
  if (from !== mp.hostId || !d) return;
  const antwort = (ja) => { const m = G.mp; if (m) mpSendTo(m.hostId, 'raffer-antwort', { n: d.n, ja }); };
  const text = `${String(d.von || 'Jemand').slice(0, 24)} möchte die Zeit ${d.stufe}× schneller laufen lassen. Einverstanden? (Du kannst den Zeitraffer jederzeit mit T beenden.)`;
  // Den Dialog leiht main.js (G.uiConfirm): mp.js lädt vor ui.js und darf es nicht einbinden
  if (!G.started || !G.uiConfirm || (G.uiDialogOpen && G.uiDialogOpen())) { log(text.replace(' Einverstanden?', ' Du hast gerade etwas offen: abgelehnt.'), 'info'); antwort(false); return; }
  G.uiConfirm(text, 'Ja, schneller', () => antwort(true), () => antwort(false));
});

function peerGone(mp, id, why) {
  const p = mp.peers.get(id);
  if (!p) return;
  if (G.plog) G.plog('mp', `Mitspieler weg: ${p.name} (${why})`, { id, sitz: p.seat || '', stilleS: +(performance.now() / 1000 - p.last).toFixed(1), gastgeber: id === mp.hostId });
  mp.peers.delete(id);
  dropHero(p);
  log(`${p.name} ${why}.`, 'info');
  if (mp.role === 'host') {
    for (const [s, pid] of Object.entries(mp.seats)) if (pid === id) delete mp.seats[s];
    mp.tr.broadcast('sitze', { seats: mp.seats });
  } else if (id === mp.hostId) migrate(mp);
}

function migrate(mp) {
  const now = performance.now() / 1000;
  const alive = [mp.id, ...[...mp.peers.values()].filter((p) => p.id !== mp.hostId && now - p.last < PEER_TIMEOUT).map((p) => p.id)].sort();
  const old = mp.hostId;
  if (G.plog) G.plog('mp', `Gastgeber fort, neuer Gastgeber ${alive[0] === mp.id ? 'ich' : alive[0]}`, { alt: old, stilleS: mp.lastHost ? +(now - mp.lastHost).toFixed(1) : null });
  mp.lastHost = now;
  if (old) { const p = mp.peers.get(old); if (p) { mp.peers.delete(old); dropHero(p); } }
  if (alive[0] === mp.id) {
    mp.role = 'host';
    mp.hostId = mp.id;
    for (const [s, pid] of Object.entries(mp.seats)) if (pid === old) delete mp.seats[s];
    mp.hash.world = ''; mp.hash.market = ''; mp.townHash = null;
    mp.tr.broadcast('gastgeber', {});
    mp.tr.broadcast('sitze', { seats: mp.seats });
    log('Der Gastgeber ist fort. Du führst die Partie jetzt weiter.', 'gold');
    if (G.onBecomeHost) G.onBecomeHost();
    if (G.mpHerrenBald) G.mpHerrenBald();
  } else mp.hostId = alive[0];
}

// ---------------------------------------------------------------- Helden der Mitspieler
function dropHero(p) {
  // Held, Gefolge und Auftrags-Banden des Mitspielers verschwinden (pvp.js)
  if (G.remoteUnits) G.remoteUnits = G.remoteUnits.filter((u) => u !== p.unit && u.peer !== p.id);
  // Als tot markiert, damit niemand auf die Abbilder weiterschlägt (pvp.js)
  if (p.unit) p.unit.dead = true;
  if (p.troops) for (const u of p.troops.values()) u.dead = true;
  p.unit = null;
  if (p.troops) p.troops.clear();
}
function moveHeroes(dt) {
  const mp = G.mp;
  if (!G.remoteUnits) G.remoteUnits = [];
  for (const p of mp.peers.values()) {
    const h = p.hero;
    if (!h) continue;
    let u = p.unit;
    if (!u) {
      u = makeUnit({ kind: 'remote', cls: 'ritter', name: h.name || p.name, eq: h.eq, female: h.fem, x: h.x, y: h.y, tunic: h.col });
      u.team = 'remote'; u.peer = p.id; u.rid = 'h'; u.rk = 'held';
      p.unit = u;
      G.remoteUnits.push(u);
    }
    u.seat = p.seat;
    const eqKey = JSON.stringify(h.eq || {});
    if (u._eqKey !== eqKey || u.level !== (h.lv || 1)) { u._eqKey = eqKey; u.eq = { ...u.eq, ...h.eq }; u.level = h.lv || 1; computeStats(u); }
    u.name = h.name || p.name; u.tunic = h.col || p.color; u.female = !!h.fem; u.mounted = !!h.m; u.run = !!h.run; u.dead = !!h.dead; u.hidden = !!h.cap || !!h.sh; u.flotte = Array.isArray(h.sh) ? h.sh : null;
    u.feinde = Array.isArray(h.fe) ? h.fe.filter((f) => FACTIONS[f]) : []; u.waldAlly = !!h.wa;
    if (h.mhp) { u.st.maxHp = h.mhp; u.hp = Math.max(0, Math.min(h.mhp, h.hp ?? h.mhp)); }
    if (h.sw && !(u.swing > 0)) u.swing = 0.3;
    if (u.swing > 0) u.swing -= dt;
    // Reitet der Held gerade eine Bahn im Turnier, setzt ihn tournament.js (sonst hinkte er seinen Meldungen nach)
    if (u.tjHold > G.time) continue;
    const dx = h.x - u.x, dy = h.y - u.y, d = Math.hypot(dx, dy);
    if (d > 6) { u.x = h.x; u.y = h.y; }
    else if (d > 0.01) {
      const k = Math.min(1, dt * 10);
      u.x += dx * k; u.y += dy * k;
      u.dirX = dx / d; u.dirY = dy / d;
      const sx = dx - dy;
      if (Math.abs(sx) > 0.02) u.facing = sx >= 0 ? 1 : -1;
    }
    u.moving = d > 0.03;
  }
}

// Spieler in der Partie, für die Anzeige: [{ name, color, seat, you, host }]
export function mpRoster() {
  const mp = G.mp;
  if (!mp) return [];
  const out = [{ name: G.s.player.name, color: G.s.color, seat: mp.seat, you: true, host: mp.role === 'host' }];
  for (const p of mp.peers.values()) out.push({ name: p.name, color: p.color, seat: p.seat, you: false, host: p.id === mp.hostId });
  return out;
}

// Hinweise an das Spiel: Gäste rechnen die gemeinsame Welt nicht selbst (sim.js fragt mpGuest()), Käufe melden sie
function hookGame() { G.remoteUnits = G.remoteUnits || []; }
export function mpHookGuest() {
  hookGame();
  const mp = G.mp;
  if (!mp) return;
  const now = performance.now() / 1000;
  mp.lastHost = now;
  for (const p of mp.peers.values()) p.last = now;
  mp.t.hello = HELLO_EVERY;   // gleich beim nächsten Bild melden
}

// ---------------------------------------------------------------- Lobby (vor dem Spiel)
// Der Gastgeber eröffnet, Gäste klopfen an und erscheinen in der Liste. Jeder wählt eine freie Grafschaftsburg und meldet
// sich bereit; der Gastgeber stellt die Schwierigkeit ein und startet. Dann erschafft er die Welt und schickt jedem
// seinen Willkommensgruß mit dem Weltstand (wie beim späteren Beitreten). Was die Lobby anzeigt, liefert lobbyView().
// ev: { onLobby(view), onStart(), onWelcome(d), onClosed(msg), onFail(msg) } – Rückmeldungen an die Oberfläche
const LOBBY_EVERY = 1.5;
const LOBBY_COLORS = HERALDRY.map((h) => h.color);

// Profil aus der Lobby: Name, Figur und Wappen; die Wappenfarbe ist die Farbe des Spielers und gehört nur ihm
function cleanProfile(f = {}, old = {}) {
  const a = { ...(old.arms || {}), ...(f.arms || {}) };
  const name = String(f.name ?? old.name ?? '').trim().slice(0, 24) || old.name || 'Ritter';
  const color = LOBBY_COLORS.includes(f.color) ? f.color : (LOBBY_COLORS.includes(old.color) ? old.color : LOBBY_COLORS[0]);
  const charge = /^[a-z_]{2,20}$/.test(a.charge || '') ? a.charge : 'loewe';
  return { name, female: 'female' in f ? !!f.female : !!old.female, color, arms: { field: color, metal: a.metal === 'silber' ? 'silber' : 'gold', charge } };
}
function colorsTaken(mp, exceptId) {
  const t = new Set();
  if (exceptId !== mp.id && mp.profile) t.add(mp.profile.color);
  for (const p of mp.peers.values()) if (p.id !== exceptId && p.color) t.add(p.color);
  // Gespeicherte Partie: Die Farben der Mitspieler aus dem Spielstand bleiben ihnen, auch wenn sie noch fehlen
  const own = exceptId === mp.id ? mp.seat : (mp.peers.get(exceptId) || {}).seat;
  for (const [seat, e] of Object.entries(mp.stands || {})) if (e && e.color && seat !== own) t.add(e.color);
  return t;
}
function freeColor(mp, forId, want) { const t = colorsTaken(mp, forId); return want && !t.has(want) ? want : LOBBY_COLORS.find((c) => !t.has(c)) || want; }
function seatsTaken(mp, exceptId) {
  const t = new Set();
  if (exceptId !== mp.id && mp.seat) t.add(mp.seat);
  for (const p of mp.peers.values()) if (p.id !== exceptId && p.seat) t.add(p.seat);
  // Gespeicherte Partie: Grafschaften, die schon einem Menschen gehören, sind nicht frei
  for (const id of Object.keys(mp.blocked || {})) t.add(id);
  return t;
}
function freeSeat(mp, forId, want) { const t = seatsTaken(mp, forId); return want && SHIRES[want] && !t.has(want) ? want : seatOrder().find((id) => !t.has(id)) || null; }
// Neues Profil übernehmen; eine Farbe, die schon ein anderer trägt, bleibt die alte
function takeProfile(mp, forId, f, old) {
  const np = cleanProfile(f, old);
  if (colorsTaken(mp, forId).has(np.color)) { np.color = old.color; np.arms.field = old.color; }
  return np;
}

// Schwierigkeit der Herren (lehen.js DIFFICULTY)
const LOBBY_DIFFS = ['leicht', 'mittel', 'schwer', 'meisterlich'];
function lobbyDiff(d) { return LOBBY_DIFFS.includes(d) ? d : 'leicht'; }
// saved: eine gespeicherte Partie (save.js readMpSave), die weitergeht. Dann stehen Schwierigkeit, Anfangsburg
// und die Grafschaften fest; der Gastgeber spielt seinen Ritter aus dem Spielstand, frühere Mitspieler bekommen ihren
// zurück, wenn sie unter demselben Namen beitreten, neue wählen eine Grafschaft, die noch niemandem gehört.
export function mpLobbyHost(opts, profile, ev = {}, saved = null) {
  const mp = newSession('host', opts);
  mp.phase = 'lobby'; mp.ev = ev;
  mp.lan = opts.lan || null;
  if (saved) {
    const s = saved.s;
    mp.saved = saved;
    mp.profile = { ...profile, ...cleanProfile({ name: s.player.name, color: s.color, arms: s.arms, female: !!s.player.female }, {}) };
    mp.seat = s.seat;
    mp.known = { ...(saved.mp.known || {}) };
    mp.stands = {};
    for (const [seat, e] of Object.entries(saved.mp.stands || {})) if (SHIRES[seat] && e && e.name && seat !== s.seat) mp.stands[seat] = e;
    // Wer im Spielstand eine Grafschaft hat, aber keinen Stand (etwa nach einem Wechsel des Gastgebers), kommt mit
    // seinem Namen trotzdem auf seine Grafschaft
    for (const [seat, k] of Object.entries(mp.known)) if (SHIRES[seat] && seat !== s.seat && !mp.stands[seat] && k && k.name && ((s.shires || {})[seat] || {}).owner === `p:${seat}`) mp.stands[seat] = { name: k.name, color: k.color, data: null };
    mp.blocked = {};
    for (const [id, v] of Object.entries(s.shires || {})) {
      const o = v && v.owner;
      if (!SHIRES[id] || id === s.seat || typeof o !== 'string') continue;
      if (o.startsWith('p:') || o === 'spieler') mp.blocked[id] = (mp.stands[id] && mp.stands[id].name) || ((mp.known[o.slice(2)] || {}).name) || 'Mitspieler';
    }
    mp.lobby = { difficulty: lobbyDiff(s.difficulty), start: START_CASTLES[s.startCastle] ? s.startCastle : 'holzburg', chat: [], saved: { day: s.day } };
  } else {
    mp.profile = { ...profile, ...cleanProfile(profile, profile) };
    mp.seat = freeSeat(mp, mp.id, profile.seat);
    mp.lobby = { difficulty: lobbyDiff(profile.difficulty), start: START_CASTLES[profile.start] ? profile.start : 'holzburg', chat: [] };
  }
  G.mp = mp;
  lobbyChanged(mp);
  return mp;
}
export function mpLobbySaved() { return (G.mp && G.mp.saved) || null; }
// Lobby einer gespeicherten Partie: Gehört eine Grafschaft einem früheren Mitspieler dieses Namens, bekommt er sie
// samt Farbe und Wappen
function lobbyBack(mp, p) {
  if (!mp.saved) return false;
  const taken = new Set([mp.seat, ...[...mp.peers.values()].filter((q) => q !== p && q.seat).map((q) => q.seat)]);
  const seat = Object.keys(mp.stands || {}).find((id) => sameName(mp.stands[id].name, p.name) && !taken.has(id));
  if (!seat) return false;
  const e = mp.stands[seat];
  p.seat = seat; p.fixed = true;
  Object.assign(p, cleanProfile({ name: e.name, color: e.color || p.color, arms: e.arms || p.arms, female: 'female' in e ? !!e.female : !!p.female }, p));
  return true;
}

export function mpLobbyJoin(opts, profile, ev = {}) {
  const mp = newSession('guest', opts);
  mp.phase = 'lobby'; mp.ev = ev; mp.lobby = { chat: [] };
  mp.profile = { ...profile, ...cleanProfile(profile, profile) };
  mp.join = { ...cleanProfile(profile, profile), want: null };
  mp.onWelcome = (d, err) => { if (ev.onWelcome) ev.onWelcome(d, err); };
  G.mp = mp;
  let tries = 0;
  const knock = () => {
    if (G.mp !== mp || mp.inLobby || mp.welcomed || mp.waehlt) return;
    // Über Steam braucht die erste Verbindung länger (Durchstich durch die Router, sonst Umweg über Valves Relais)
    if (++tries > (mp.kind === 'steam' ? 45 : 12)) {
      G.mp = null; mp.tr.close();
      if (ev.onFail) ev.onFail(mp.kind === 'steam' ? 'Der Gastgeber antwortet über Steam nicht. Läuft seine Partie noch, habt ihr dieselbe Spielversion?' : 'Keine Partie mit diesem Namen gefunden. Stimmen Name und Adresse?');
      return;
    }
    mp.tr.broadcast('hallo', mp.join);
    setTimeout(knock, 700);
  };
  mp.tr.ready.then((ok) => { if (!ok) { G.mp = null; if (ev.onFail) ev.onFail('Keine Verbindung zum Gastgeber. Stimmt die Adresse, läuft seine Partie?'); return; } knock(); });
  mp.knock = () => { tries = 0; knock(); };
  return mp;
}
// Gast vor einer laufenden Partie: mit der gewählten Grafschaft beitreten (ist sie inzwischen vergeben, nimmt der
// Gastgeber die nächste freie)
export function mpLaufendBeitreten(seat) {
  const mp = G.mp;
  if (!mp || mp.role !== 'guest' || mp.welcomed || !mp.waehlt) return;
  mp.join = { ...mp.join, want: seat || null, alt: !seat };
  mp.waehlt = false;
  if (mp.knock) mp.knock();
}

// Grafschaft, Profil, Bereit (Gast) oder Schwierigkeit und Anfangsburg (Gastgeber) ändern
export function mpLobbyChoose(patch) {
  const mp = G.mp;
  if (!mp || mp.phase !== 'lobby') return;
  if (mp.role === 'guest') {
    if (patch.profile) mp.profile = { ...mp.profile, ...cleanProfile(patch.profile, mp.profile) };
    mp.tr.send(mp.hostId, 'wahl', patch);
    return;
  }
  if (mp.saved) return;   // gespeicherte Partie: steht alles fest
  if (patch.difficulty && LOBBY_DIFFS.includes(patch.difficulty)) mp.lobby.difficulty = patch.difficulty;
  if (patch.start && START_CASTLES[patch.start]) mp.lobby.start = patch.start;
  if (patch.seat && freeSeat(mp, mp.id, patch.seat) === patch.seat) mp.seat = patch.seat;
  if (patch.profile) mp.profile = { ...mp.profile, ...takeProfile(mp, mp.id, patch.profile, mp.profile) };
  lobbyChanged(mp);
}

// Gastgeber: alle laden die Welt; danach (main.js hat newGame gerufen) mpLobbyBegin
export function mpLobbyStart(seed = null) {
  const mp = G.mp;
  if (!mp || mp.role !== 'host' || mp.phase !== 'lobby') return null;
  // Mit der Saat erschaffen die Gäste die Welt gleichzeitig mit dem Gastgeber, statt erst nach dessen Willkommen
  mp.tr.broadcast('start', { difficulty: mp.lobby.difficulty, start: mp.lobby.start, seed: Number.isFinite(seed) ? seed : null });
  return { difficulty: mp.lobby.difficulty, start: mp.lobby.start, seat: mp.seat, profile: { ...mp.profile } };
}
export function mpLobbyBegin() {
  const mp = G.mp;
  if (!mp || !G.s) return;
  mp.phase = 'game';
  mp.seats = { [mp.seat]: mp.id };
  hookGame();
  const now = performance.now() / 1000;
  for (const p of mp.peers.values()) {
    p.last = now;
    p.ok = false;
    welcome(mp, p.id, { name: p.name, color: p.color, arms: p.arms, female: p.female, want: p.seat });
  }
  // Die Welt steht still, bis alle geladen haben (startWait); so beginnt niemand früher als die anderen
  if (mp.peers.size) {
    mp.warten = { seit: now, ids: new Set(mp.peers.keys()) };
    G.mpWarten = [...mp.peers.values()].map((p) => p.name);
    if (G.plog) G.plog('mp', 'Warte zu Beginn auf alle', { ids: [...mp.warten.ids] });
  }
  log(`Die Partie „${mp.room}“ beginnt.`, 'gold');
}

export function mpLobbyLeave() {
  const mp = G.mp;
  if (!mp) return;
  mp.tr.broadcast('tschuess', {});
  mp.tr.close();
  G.mp = null;
}

function lobbyChat(mp, name, text) {
  if (!mp.lobby) return;
  mp.lobby.chat.push({ name: String(name).slice(0, 24), text });
  if (mp.lobby.chat.length > 60) mp.lobby.chat.shift();
  if (mp.ev && mp.ev.onLobby) mp.ev.onLobby(lobbyView());
}

function lobbyState(mp) {
  const players = [{ id: mp.id, ...me(), seat: mp.seat, ready: true, host: true, fixed: !!mp.saved }];
  for (const p of mp.peers.values()) players.push({ id: p.id, name: p.name, color: p.color, arms: p.arms, female: p.female, seat: p.seat, ready: !!p.ready, host: false, fixed: !!p.fixed });
  // Gespeicherte Partie: Tag, und welche Grafschaften schon jemandem gehören (früheren Mitspielern)
  const reserved = mp.saved ? Object.entries(mp.blocked || {}).filter(([id]) => !players.some((q) => q.seat === id)) : null;
  const back = mp.saved ? Object.values(mp.stands || {}).map((e) => e.name) : null;
  return { room: mp.room, hostId: mp.id, difficulty: mp.lobby.difficulty, start: mp.lobby.start, players, lan: mp.lan || null, saved: mp.lobby.saved || null, reserved, back };
}

function lobbyChanged(mp) {
  if (mp.role === 'host') { mp.lobby.state = lobbyState(mp); mp.tr.broadcast('lobby', mp.lobby.state); }
  if (mp.ev && mp.ev.onLobby) mp.ev.onLobby(lobbyView());
}

function lobbyMessage(mp, from, type, d) {
  const now = performance.now() / 1000;
  if (type === 'chat') { lobbyChat(mp, d.name || '?', String(d.text || '').slice(0, 200)); return; }
  if (mp.role === 'host') {
    if (type === 'hallo') {
      const p = peer(mp, from), pr = cleanProfile(d, p.name ? p : {});
      pr.color = freeColor(mp, from, pr.color); pr.arms.field = pr.color;
      Object.assign(p, pr);
      p.fixed = false;
      if (!lobbyBack(mp, p)) p.seat = freeSeat(mp, from, p.seat || null);
      if (!p.seat) { mp.tr.send(from, 'willkommen', { voll: true }); mp.peers.delete(from); return; }
      lobbyChanged(mp);
    } else if (type === 'wahl') {
      const p = mp.peers.get(from);
      if (!p) return;
      p.last = now;
      if (typeof d.ready === 'boolean') p.ready = d.ready;
      // Wer seinen Ritter aus dem Spielstand zurückbekommt, behält Grafschaft und Wappen
      if (!p.fixed) {
        if (d.seat && freeSeat(mp, from, d.seat) === d.seat) p.seat = d.seat;
        if (d.profile) { Object.assign(p, takeProfile(mp, from, d.profile, p)); lobbyBack(mp, p); }
      }
      lobbyChanged(mp);
    } else if (type === 'da') { const p = mp.peers.get(from); if (p) p.last = now; }
    else if (type === 'tschuess') { if (mp.peers.delete(from)) lobbyChanged(mp); }
    return;
  }
  // Gast
  if (type === 'lobby') {
    if (!d.players || !d.players.some((p) => p.id === mp.id)) return;
    mp.inLobby = true; mp.hostId = from; mp.lastHost = now;
    mp.lobby.state = d;
    const meRow = d.players.find((p) => p.id === mp.id);
    mp.seat = meRow.seat;
    mp.profile = { ...mp.profile, name: meRow.name, color: meRow.color, arms: meRow.arms, female: !!meRow.female };
    if (mp.ev.onLobby) mp.ev.onLobby(lobbyView());
  } else if (type === 'start' && from === mp.hostId) {
    mp.lastHost = now + 180;   // der Gastgeber erschafft jetzt die Welt und schweigt eine Weile
    mp.phase = 'game';
    if (mp.ev.onStart) mp.ev.onStart(Number.isFinite(d.seed) ? d.seed : null);
  } else if (type === 'laufend') {
    // Die Partie läuft schon: erst eine Grafschaft wählen (lobby.js), dann mit dem Wunsch noch einmal anklopfen
    if (mp.welcomed) return;
    mp.hostId = from; mp.lastHost = now; mp.laufend = d;
    const neu = !mp.waehlt;
    mp.waehlt = true;
    if (neu && mp.ev.onLaufend) mp.ev.onLaufend(d);
  } else if (type === 'willkommen') {
    mp.phase = 'game';
    if (!mp.welcomed) welcomed(mp, from, d);
  } else if (type === 'tschuess' && from === mp.hostId) {
    mp.tr.close(); G.mp = null;
    if (mp.ev.onClosed) mp.ev.onClosed('Der Gastgeber hat die Partie geschlossen.');
  } else if (from === mp.hostId) mp.lastHost = now;
}

// Herzschlag in der Lobby (aus der Hauptschleife, solange das Startmenü offen ist)
export function mpLobbyUpdate(dt) {
  const mp = G.mp;
  if (!mp || mp.phase !== 'lobby') return;
  const now = performance.now() / 1000;
  stallCredit(mp, now);
  mp.t.hello += dt;
  if (mp.t.hello < LOBBY_EVERY) return;
  mp.t.hello = 0;
  if (mp.role === 'host') {
    let gone = false;
    for (const [id, p] of mp.peers) if (now - p.last > PEER_TIMEOUT) { mp.peers.delete(id); gone = true; }
    if (gone) lobbyChanged(mp); else mp.tr.broadcast('lobby', lobbyState(mp));
  } else if (mp.inLobby) {
    mp.tr.send(mp.hostId, 'da', {});
    if (now - mp.lastHost > HOST_TIMEOUT) { mp.tr.close(); G.mp = null; if (mp.ev.onClosed) mp.ev.onClosed('Der Gastgeber ist nicht mehr zu erreichen.'); }
  }
}

// Für die Oberfläche: wer ist da, wer herrscht wo, wer ist bereit, welche Farben und Grafschaften sind noch frei
export function lobbyView() {
  const mp = G.mp;
  if (!mp || !mp.lobby) return null;
  const st = mp.role === 'host' ? (mp.lobby.state || lobbyState(mp)) : mp.lobby.state;
  if (!st) return { role: mp.role, room: mp.room, waiting: true, chat: mp.lobby.chat };
  const mine = st.players.find((p) => p.id === mp.id) || {};
  const others = st.players.filter((p) => p.id !== mp.id);
  const seatBy = new Map([...(st.reserved || []), ...others.map((p) => [p.seat, p.name])]), colorBy = new Map(others.map((p) => [p.color, p.name]));
  return {
    role: mp.role, room: mp.room, kind: mp.kind, lan: st.lan, difficulty: lobbyDiff(st.difficulty), start: START_CASTLES[st.start] ? st.start : 'holzburg', players: st.players, me: mine,
    saved: st.saved || null, back: st.back || null,
    seats: seatIds().map((id) => ({ id, free: !seatBy.has(id), by: seatBy.get(id) || null, ...lobbySeatInfo(id) })),
    colors: HERALDRY.map((h) => ({ ...h, by: colorBy.get(h.color) || null })),
    allReady: st.players.every((p) => p.ready), chat: mp.lobby.chat,
  };
}
// Was die Lobby über eine Grafschaft weiß, bevor es eine Welt gibt: Name, Burg, Reich, Vorzug, heutiger Herr
const REALM_NAME = { en: 'England', wa: 'Wales', sc: 'Schottland', ir: 'Irland', nd: 'Normandie', fr: 'Frankreich', fl: 'Flandern', aq: 'Anjou und Aquitanien', ok: 'Toulouse und Provence', rh: 'Reichsland im Westen', ko: 'Korsika', de: 'Das Reich', dk: 'Dänemark', pl: 'Polen', pr: 'Prußen und Baltikum',
  nl: 'Niederlande', se: 'Schweden', no: 'Norwegen', at: 'Österreich und Steier', ch: 'Hochburgund und Savoyen', hu: 'Ungarn und Kroatien', it: 'Italien', si: 'Königreich Sizilien',
  ka: 'Kastilien', le: 'León', ar: 'Aragón und Katalonien', na: 'Navarra', pt: 'Portugal', an: 'al-Andalus' };
export function lobbySeatInfo(seat) {
  const sh = SHIRES[seat], site = SETTLEMENTS.find((x) => x.id === seat) || {};
  return { name: sh ? sh.name : seat, castle: site.name || seat, realm: REALM_NAME[site.realm] || 'Anderswo', text: sh ? sh.text : '', lord: site.faction && FACTIONS[site.faction] ? FACTIONS[site.faction].name : 'niemand' };
}
export function lobbySeatLabel(seat) { const i = lobbySeatInfo(seat); return `${i.name} · Burg ${i.castle}`; }
