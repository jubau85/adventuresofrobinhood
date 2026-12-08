// Mehrspieler: die Herren für alle (seit 0.8.44). Der Gastgeber rechnet die Welt der Herren (herren.js, fehden.js,
// lehen.js, haeuser.js); jeder Mensch rechnet sein eigenes Verhältnis zu ihnen (herrpolitik.js, fehden.js hHeld,
// heldFehden, Acht und Bann, gefangen.js).
// - Stand der Herren (herren): alle 4 Sekunden, wenn er sich geändert hat (sonst alle 20 Sekunden), vom Gastgeber an alle
//   Gäste: wo jeder Herr ist, wer lebt, Nachfolger, Ehre, Acht, Bann, Gefangenschaft; dazu das Verhältnis der Herren
//   untereinander (hRel) und ihre Fehden (hFehden). Die Gruppe eines Herrn (o.g) lebt nur beim Gastgeber; die Gäste sehen
//   sie als Spiegel (mpwelt.js, mit g.herrId) und können ihn ansprechen.
// - Nachrichten aus der Welt der Herren (herrKunde): Fehden, Acht, Bann, Todesfälle, Erbe, Hochzeiten. Jeder Gast hört sie,
//   wenn sie ihn angehen (fehden.js hoertDavon: Herren, die er kennt oder deren Sitz nahe ist).
// - Nachricht an einen Menschen (herrKundeDir): Der Gastgeber meldet einem Gast, was nur ihn angeht (sein Gefangener
//   entkommt oder bietet Lösegeld), auf Wunsch mit einer Änderung seines Verhältnisses zu einem Herrn.
// - Änderungen eines Gastes an der Welt (Befehl herrWelt, fehden.js herrWelt): Gold und Männer in der Kasse eines Herrn,
//   seine Ehre, Acht und Bann. Der Gastgeber prüft und wendet an; der nächste Stand bringt es allen.
// - Ein Mitspieler erschlägt einen Herrn (herrGefallen): Der Gastgeber rechnet die Welt (Fehden der Herren, Nachfolger),
//   der Täter seine Folgen (Kopfgeld, Ruhm, Ansehen, Bann der Kirche), mit Acht und Bann des Herrn, wie sie im Augenblick
//   seines Todes waren.
// - Stand jedes Menschen gegenüber den Herren (mp.js, mit dem Gruß alle 2 Sekunden): Vasallen, Verbündete, Fehden, Acht,
//   Bann (herrpolitik.js herrPolBericht). Der Gastgeber legt ihn in G.s.lehen.mensch; damit greifen die Gefolge der Herren
//   jeden Menschen an, der mit ihnen in Fehde liegt oder vogelfrei ist (mpwelt.js worldFoe, fehden.js herrFeindMensch),
//   und die Häuser schonen die Vasallen aller Menschen (haeuser.js).
// - Erbe, Lehen und Dank (herrGnade): Stirbt ein Herr ohne Erben, erbt ein Gast über seine Ehe oder ein verlobtes Kind,
//   oder sein Herrscher belehnt ihn für treue Heerfolge; bezwingt er einen Rebellen, dankt ihm sein Herrscher. Der
//   Gastgeber vergibt die Orte (Halter 'p:<Sitz>') und schickt ihm Gold, Burgen und Vasallen (haeuser.js hsGnadeEmpfangen).
// - Was jedem Menschen allein gehört, steht nicht in diesem Stand: Gäste speichern es in ihrem eigenen Stand (mpsave.js).
import { G, log } from './state.js';
import { mpOn, mpOnTick, mpBroadcast, mpSendTo, mpPeerOfSeat, mpAddCommand, mpCommand, mpSeatOf } from './mp.js';
import { herrById, herrState, herrFallenHeld } from './herren.js';
import { hoertDavon, herrWeltAnwenden, changeHerrRel } from './fehden.js';

// Schlüssel im Spielstand, die zur Welt der Herren gehören (der Gast speichert sie nicht in seinem eigenen Stand)
export const HERREN_WELT_KEYS = ['herren', 'hRel', 'hFehden'];
const MH_EVERY = 4, MH_FORCE = 20;
const MH_SKIP = new Set(['g', 'lead', 'despawned', 'kampf']);
const MH_ARTEN = ['info', 'good', 'bad', 'gold'];
let mhT = 0, mhSeit = 0, mhLastRF = '';
// Was die Gäste schon haben: je Herr der Text der letzten Meldung (dazwischen gehen nur die Herren, die sich änderten)
let mhJe = new Map();

function mhHashText(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length; }

// Stand der Herren für die Gäste: ohne die Gruppe (lebt nur beim Gastgeber), Orte auf ein Zehntel gerundet
function mhOut() {
  const H = {};
  for (const [id, o] of Object.entries(G.s.herren || {})) {
    const c = {};
    for (const k of Object.keys(o)) if (!MH_SKIP.has(k)) c[k] = o[k];
    if (Number.isFinite(o.x)) c.x = Math.round(o.x * 10) / 10;
    if (Number.isFinite(o.y)) c.y = Math.round(o.y * 10) / 10;
    H[id] = c;
  }
  return { h: H, r: G.s.hRel || {}, f: (G.s.hFehden || []).filter((f) => f.a !== 'held' && f.b !== 'held') };
}
// Gleich senden (nach einem Seitenwechsel des Gastgebers oder wenn ein Gast neu dazukommt)
export function mpHerrenBald() { mhT = MH_EVERY; mhSeit = MH_FORCE; if (G.mpHeerBald) G.mpHeerBald(); }
G.mpHerrenBald = mpHerrenBald;

mpOnTick((mp, dt) => {
  if (mp.role !== 'host' || !G.started || !G.s || !G.s.herren) return;
  mhT += dt; mhSeit += dt;
  if (mhT < MH_EVERY) return;
  mhT = 0;
  const d = mhOut(), rf = mhHashText(JSON.stringify([d.r, d.f]));
  if (mhSeit >= MH_FORCE) {
    mhSeit = 0; mhLastRF = rf;
    mhJe = new Map(Object.entries(d.h).map(([id, c]) => [id, JSON.stringify(c)]));
    mpBroadcast('herren', d);
    return;
  }
  // Dazwischen nur, was sich geändert hat (die meisten Herren sitzen auf ihrer Burg)
  const dh = {};
  let n = 0;
  for (const [id, c] of Object.entries(d.h)) { const t = JSON.stringify(c); if (mhJe.get(id) !== t) { dh[id] = c; mhJe.set(id, t); n++; } }
  const weg = [...mhJe.keys()].filter((id) => !(id in d.h));
  for (const id of weg) mhJe.delete(id);
  const rfNeu = rf !== mhLastRF;
  mhLastRF = rf;
  if (!n && !weg.length && !rfNeu) return;
  mpBroadcast('herren', rfNeu ? { dh, weg, r: d.r, f: d.f } : { dh, weg });
});
mpOn('herren', (mp, from, d) => {
  if (mp.role !== 'guest' || from !== mp.hostId || !G.s || !d) return;
  if (d.dh && typeof d.dh === 'object') {
    if (!G.s.herren) G.s.herren = {};
    for (const [id, c] of Object.entries(d.dh)) if (c && typeof c === 'object') G.s.herren[id] = c;
    if (Array.isArray(d.weg)) for (const id of d.weg) delete G.s.herren[id];
    if (d.r && typeof d.r === 'object') G.s.hRel = d.r;
    if (Array.isArray(d.f)) G.s.hFehden = d.f.filter((f) => f && typeof f.a === 'string' && typeof f.b === 'string' && f.b !== 'held');
    G.herrenStandT = (G.herrenStandT || 0) + 1;
    return;
  }
  if (!d.h || typeof d.h !== 'object') return;
  G.s.herren = d.h;
  G.s.hRel = d.r && typeof d.r === 'object' ? d.r : {};
  G.s.hFehden = Array.isArray(d.f) ? d.f.filter((f) => f && typeof f.a === 'string' && typeof f.b === 'string' && f.b !== 'held') : [];
  G.herrenStandT = (G.herrenStandT || 0) + 1;
});

// ---------------------------------------------------------------- Nachrichten
G.mpHerrKunde = (text, ids, kind = 'info', ohne = null) => {
  const mp = G.mp;
  if (!mp || mp.role !== 'host' || typeof text !== 'string') return;
  mpBroadcast('herrKunde', { t: text, ids: (ids || []).filter((x) => typeof x === 'string').slice(0, 6), k: kind, ohne: ohne || null });
};
mpOn('herrKunde', (mp, from, d) => {
  if (mp.role !== 'guest' || from !== mp.hostId || !d || typeof d.t !== 'string' || !G.s) return;
  if (d.ohne && d.ohne === mp.seat) return;
  const ids = Array.isArray(d.ids) ? d.ids.filter((x) => typeof x === 'string' && (x === 'held' || herrById(x))).slice(0, 6) : [];
  if (!ids.length || !hoertDavon(...ids)) return;
  log(d.t.slice(0, 500), MH_ARTEN.includes(d.k) ? d.k : 'info');
});
// An einen Menschen (Halter 'p:<Sitz>'); rel { id, n }: sein Verhältnis zu diesem Herrn ändert sich
G.mpKundeAn = (key, text, kind = 'info', rel = null) => {
  const mp = G.mp;
  if (!mp || mp.role !== 'host' || typeof key !== 'string' || !key.startsWith('p:')) return;
  const seat = key.slice(2);
  if (seat === mp.seat) { log(text, kind); if (rel && herrById(rel.id)) changeHerrRel(rel.id, rel.n); return; }
  const pid = mpPeerOfSeat(seat);
  if (pid) mpSendTo(pid, 'herrKundeDir', { t: text, k: kind, rel: rel || null });
};
mpOn('herrKundeDir', (mp, from, d) => {
  if (from !== mp.hostId || !d || typeof d.t !== 'string' || !G.s) return;
  log(d.t.slice(0, 500), MH_ARTEN.includes(d.k) ? d.k : 'info');
  const r = d.rel;
  if (r && typeof r.id === 'string' && herrById(r.id)) changeHerrRel(r.id, Math.max(-60, Math.min(60, r.n | 0)));
});

// ---------------------------------------------------------------- Änderungen eines Gastes an der Welt
G.mpHerrWelt = (op) => { if (G.mp && G.mp.role === 'guest') mpCommand('herrWelt', op); };
mpAddCommand('herrWelt', (mp, from, a) => {
  const seat = mpSeatOf(from);
  if (!seat || !a || typeof a.k !== 'string' || typeof a.id !== 'string') return { ok: false };
  return { ok: herrWeltAnwenden(a, seat) };
});

// ---------------------------------------------------------------- Ein Mitspieler erschlägt einen Herrn
// Sitz zu einer Figur eines Mitspielers (sein Held beim Gastgeber, oder ein Hieb, den er gemeldet hat)
G.mpSeatOfUnit = (u) => (u ? u.seat || (u.peer ? mpSeatOf(u.peer) : null) : null);
G.mpHerrGefallen = (id, seat, frei) => {
  const mp = G.mp;
  if (!mp || mp.role !== 'host') return;
  const pid = mpPeerOfSeat(seat);
  if (pid) mpSendTo(pid, 'herrGefallen', { id, acht: (frei && frei.acht) || null, bann: (frei && frei.bann) || null });
};
mpOn('herrGefallen', (mp, from, d) => {
  if (mp.role !== 'guest' || from !== mp.hostId || !d || typeof d.id !== 'string' || !G.s) return;
  const l = herrById(d.id);
  if (!l) return;
  const o = Object.assign({}, herrState(l), { acht: d.acht && typeof d.acht === 'object' ? d.acht : null, bann: d.bann && typeof d.bann === 'object' ? d.bann : null });
  herrFallenHeld(l, o, true);
});

// ---------------------------------------------------------------- Erbe, Lehen und Dank für einen Gast (haeuser.js)
// Ist der Mensch dieses Sitzes gerade da (nur dann kann er erben oder belehnt werden)?
G.mpSeatDa = (seat) => !!(G.mp && (seat === G.mp.seat || mpPeerOfSeat(seat)));
G.mpHerrGnade = (seat, d) => {
  const mp = G.mp;
  if (!mp || mp.role !== 'host') return;
  const pid = mpPeerOfSeat(seat);
  if (pid) mpSendTo(pid, 'herrGnade', d);
};
mpOn('herrGnade', (mp, from, d) => {
  if (mp.role !== 'guest' || from !== mp.hostId || !d || typeof d.art !== 'string' || !G.hsGnadeEmpfangen) return;
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length < 60).slice(0, 40) : []);
  G.hsGnadeEmpfangen({ art: d.art, id: typeof d.id === 'string' ? d.id : '', burgen: ids(d.burgen), vas: ids(d.vas), n: d.n | 0,
    gold: Math.max(0, Math.min(100000, d.gold | 0)), ehe: !!d.ehe, kh: typeof d.kh === 'string' ? d.kh : null });
});

if (typeof window !== 'undefined') window.__mpHerren = { mhOut, mpHerrenBald, HERREN_WELT_KEYS };
