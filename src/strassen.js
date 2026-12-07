// Straßen in den eigenen Grafschaften ausbauen (0.8.49)
// Drei Stufen je Grafschaft: ausgebesserte Wege, Kieswege mit Gräben, Steinstraßen mit Brücken. Der Bau kostet Gold und
// Holz und Stein aus dem Burglager und dauert einige Tage. Danach kommen deine Leute auf den Straßen der Grafschaft
// schneller voran, Reisende zahlen Wegegeld, und Wegelagerer finden weniger Gelegenheit (bei den Fahrten deiner Gefährten
// und am Weg). Der Unterhalt geht täglich ab; bleibt er lange aus oder geht die Grafschaft verloren, verfallen die Straßen.
// Kies und Stein sieht man auf der Karte (render.js roadTex über G.wegLook), Schlamm bleibt dann im Herbst aus.
// Im Mehrspieler baut jeder in seinen Grafschaften selbst (G.s.wege); was ein anderer gebaut hat, sieht man nicht.
// Seit 0.8.52 auch je Ort: neue Straßen zu Nachbarorten, in die noch keine führt, und die Wege rund um den Ort in drei
// Stufen (man sieht den Belag dort besser werden). Der Ausbau einer Grafschaft legt dazu selbst neue Verbindungen an.
import { G, log } from './state.js';
import { T, GEO_SCALE } from './data.js';
import { SHIRES, shireAt, shireState, shireSites } from './shires.js';
import { strassePlanen, strasseLegen, knotenWunsch } from './world.js';

export const WEG_STUFE = ['unbefestigte Wege', 'ausgebesserte Wege', 'Kieswege mit Gräben', 'Steinstraßen mit Brücken'];
export const WEG_KOSTEN = [null, { gold: 200, holz: 20, stein: 0 }, { gold: 500, holz: 30, stein: 40 }, { gold: 1200, holz: 40, stein: 120 }];
export const WEG_TAGE = [0, 3, 6, 10];
export const WEG_UNTERHALT = [0, 1, 3, 6];
export const WEG_TEMPO = [1, 1.1, 1.2, 1.35];
// Faktor auf die Gefahr, überfallen zu werden
export const WEG_SCHUTZ = [1, 0.8, 0.6, 0.4];
const WEG_ZOLL = [0, 4, 10, 18];
// Ohne Unterhalt so viele Tage, dann verfällt eine Stufe (in einer verlorenen Grafschaft langsamer, aber sicher)
const WEG_VERFALL = 14, WEG_VERFALL_FREMD = 30;

function wegeAlle() { return G.s.wege || (G.s.wege = {}); }
export function wegEintrag(id) { return wegeAlle()[id] || null; }
export function wegStufe(id) { const e = wegEintrag(id); return e ? e.stufe || 0 : 0; }
const wegEigen = (id) => (shireState()[id] || {}).owner === 'spieler';

// Schneller Blick für jede Bewegung und jedes Wegstück: welche Grafschaft wie weit ausgebaut ist. Alle zwei Sekunden
// (oder bei einem anderen Spielstand) neu, damit ein Besitzwechsel bald greift.
let wegCache = null;
function stufen() {
  const now = G.time || 0;
  if (wegCache && wegCache.s === G.s && wegCache.w === G.s.wege && now - wegCache.t < 2 && now >= wegCache.t) return wegCache;
  const sicht = new Map(), bonus = new Map();
  for (const [id, e] of Object.entries(G.s.wege || {})) {
    if (!(e.stufe > 0)) continue;
    sicht.set(id, e.stufe);
    if (wegEigen(id)) bonus.set(id, e.stufe);
  }
  wegCache = { s: G.s, w: G.s.wege, t: now, sicht, bonus };
  return wegCache;
}
function wegHier(x, y, welche) {
  if (!G.s || !G.world) return 0;
  const m = stufen()[welche];
  let v = 0;
  if (m.size) { const id = shireAt(x, y); v = id ? m.get(id) || 0 : 0; }
  // Wege um ausgebaute Orte und neu angelegte Straßen; schneller und sicherer nur um eigene Orte
  const o = ortLook();
  if (o.m.size) {
    const W = G.world, i = Math.floor(y) * W.N + Math.floor(x), w = o.m.get(i) || 0;
    if (w > v && (welche === 'sicht' || o.eigen.has(i))) v = w;
  }
  return v;
}
// Ausbaustufe an einer Stelle: sichtbar (auch in einer verlorenen Grafschaft, bis sie verfällt) und wirksam (nur eigene)
export function wegSichtAt(x, y) { return wegHier(x, y, 'sicht'); }
export function wegStufeAt(x, y) { return wegHier(x, y, 'bonus'); }
export function wegSchutzAt(x, y) { return WEG_SCHUTZ[wegStufeAt(x, y)]; }
// units.js: Tempo eigener Leute auf Straße und Brücke; render.js: Belag der Straße
G.wegTempo = (x, y) => WEG_TEMPO[wegStufeAt(x, y)];
G.wegLook = (i, j) => wegSichtAt(i + 0.5, j + 0.5);

// Wegegeld: je mehr Städte und Märkte in der Grafschaft, desto mehr Verkehr
function handelsOrte(id) { return shireSites(id).filter((s) => s.type === 'stadt' || s.type === 'markt').length; }
export function wegZoll(id, stufe = wegStufe(id)) {
  if (!stufe) return 0;
  return Math.round(WEG_ZOLL[stufe] * (0.75 + 0.25 * Math.min(4, handelsOrte(id))));
}
// Für die Tagesbilanz (castle.js): Einnahmen und Unterhalt aller eigenen ausgebauten Grafschaften
export function wegeBilanz() {
  let zoll = 0, unterhalt = 0;
  for (const [id, e] of Object.entries(G.s.wege || {})) {
    if (!(e.stufe > 0) || !wegEigen(id)) continue;
    zoll += wegZoll(id, e.stufe);
    unterhalt += WEG_UNTERHALT[e.stufe];
  }
  for (const [id, e] of Object.entries(G.s.ortWege || {})) {
    const s = e.stufe > 0 && ortById(id);
    if (s && ortEigen(s)) unterhalt += ORT_UNTERHALT[e.stufe];
  }
  return { zoll, unterhalt };
}

// Was der nächste Ausbau kostet und ob er geht
export function wegBauInfo(id) {
  const e = wegEintrag(id), stufe = e ? e.stufe || 0 : 0;
  const out = { id, stufe, ziel: stufe + 1, bau: e && e.bau ? e.bau : null, ok: false, why: null };
  if (!SHIRES[id]) { out.why = 'Keine Grafschaft.'; return out; }
  if (!wegEigen(id)) { out.why = 'Nur in deinen eigenen Grafschaften.'; return out; }
  if (out.bau) { out.why = `Es wird gebaut, fertig in ${Math.max(1, out.bau.fertig - G.s.day)} Tag${out.bau.fertig - G.s.day === 1 ? '' : 'en'}.`; return out; }
  if (stufe >= 3) { out.why = 'Besser geht es nicht.'; return out; }
  const k = WEG_KOSTEN[out.ziel], st = G.s.castle.storage;
  out.kosten = k; out.tage = WEG_TAGE[out.ziel];
  const fehlt = [];
  if (G.s.gold < k.gold) fehlt.push(`${k.gold - G.s.gold} Gold`);
  if ((st.holz || 0) < k.holz) fehlt.push(`${k.holz - (st.holz || 0)} Holz`);
  if ((st.stein || 0) < k.stein) fehlt.push(`${k.stein - (st.stein || 0)} Stein`);
  if (fehlt.length) { out.why = `Es fehlen ${fehlt.join(', ')} (Holz und Stein aus dem Burglager).`; return out; }
  out.ok = true;
  return out;
}
export function wegAusbauen(id) {
  const info = wegBauInfo(id);
  if (!info.ok) { log(info.why, 'bad'); return false; }
  const k = info.kosten, st = G.s.castle.storage;
  G.s.gold -= k.gold;
  st.holz = (st.holz || 0) - k.holz;
  if (k.stein) st.stein = (st.stein || 0) - k.stein;
  const W = wegeAlle(), e = W[id] || (W[id] = { stufe: 0 });
  e.bau = { ziel: info.ziel, fertig: G.s.day + info.tage };
  e.offen = 0;
  log(`In ${SHIRES[id].name} beginnen Fronbauern und Steinsetzer mit dem Bau: ${WEG_STUFE[info.ziel]} (${info.tage} Tage, ${k.gold} Gold, ${k.holz} Holz${k.stein ? `, ${k.stein} Stein` : ''}).`, 'gold');
  return true;
}

function neuGezeichnet() { wegCache = null; ortCache = null; if (G.onWegeChanged) G.onWegeChanged(); }
// Jeden Tag (castle.js dailyCastle, nachdem der Unterhalt abgerechnet ist): Bauten fertig, Verfall ohne Unterhalt
export function dailyWege(pleite = false) {
  const W = G.s.wege || {};
  let anders = false;
  for (const [id, e] of Object.entries(W)) {
    const name = SHIRES[id] ? SHIRES[id].name : id;
    if (e.bau && G.s.day >= e.bau.fertig) {
      if (wegEigen(id)) {
        e.stufe = e.bau.ziel;
        const neu = grafschaftVerbinden(id, WEG_NEU[e.stufe]);
        log(`Die Straßen in ${name} sind fertig: ${WEG_STUFE[e.stufe]}.${neu.length ? ` Neu verbunden: ${neu.join(', ')}.` : ''} Deine Leute kommen dort schneller voran, Reisende zahlen Wegegeld.`, 'good');
      } else log(`Der Straßenbau in ${name} ist liegen geblieben: Die Grafschaft ist nicht mehr in deiner Hand.`, 'bad');
      e.bau = null; anders = true;
    }
    if (!(e.stufe > 0)) continue;
    if (wegEigen(id)) {
      e.fremd = 0;
      e.offen = pleite ? (e.offen || 0) + 1 : 0;
      if (e.offen >= WEG_VERFALL) {
        e.stufe--; e.offen = 0; anders = true;
        log(`Ohne Geld für den Unterhalt verfallen die Straßen in ${name}: nur noch ${WEG_STUFE[e.stufe]}.`, 'bad');
      }
    } else if ((e.fremd = (e.fremd || 0) + 1) >= WEG_VERFALL_FREMD) { e.stufe--; e.fremd = 0; anders = true; }
  }
  for (const [id, e] of Object.entries(W)) if (!(e.stufe > 0) && !e.bau) delete W[id];
  if (dailyOrtWege(pleite)) anders = true;
  if (anders) neuGezeichnet();
}

// ---------------------------------------------------------------- Je Ort: neue Straßen und Wege um den Ort (0.8.52)
// Neue Verbindungen entstehen beim Grafschaftsausbau (so viele je fertiger Stufe)
export const WEG_NEU = [0, 6, 4, 4];
export const ORT_KOSTEN = [null, { gold: 80, holz: 10, stein: 0 }, { gold: 200, holz: 15, stein: 15 }, { gold: 450, holz: 20, stein: 45 }];
export const ORT_TAGE = [0, 2, 3, 5];
export const ORT_UNTERHALT = [0, 0, 1, 2];
// So weit um den Ort (Felder, 1 Feld ≈ 200 m) werden die Wege ausgebaut
export const ORT_R = 22;
const WEG_NICHT = { lager: 1, mine: 1, einsiedelei: 1 };

let ortIdx = null;
function ortById(id) {
  const W = G.world;
  if (!ortIdx || ortIdx.W !== W) ortIdx = { W, m: new Map(W.sites.map((s) => [s.id, s])) };
  return ortIdx.m.get(id) || null;
}
// Eigener Ort: in einer eigenen Grafschaft, oder die eigene Burg
export function ortEigen(site) {
  if (!site || !G.s) return false;
  if (site.type === 'spieler') return true;
  const id = shireAt(site.x, site.y);
  return !!id && wegEigen(id);
}
export function ortWegStufe(id) { const e = (G.s.ortWege || {})[id]; return e ? e.stufe || 0 : 0; }
export function ortWegBau(id) { const e = (G.s.ortWege || {})[id]; return e && e.bau ? e.bau : null; }

// Weg als Startfeld und Schrittfolge (r, l, u, d): kurz im Spielstand
function wegPacken(N, idx) {
  let w = '';
  for (let k = 1; k < idx.length; k++) { const d = idx[k] - idx[k - 1]; w += d === 1 ? 'r' : d === -1 ? 'l' : d === N ? 'd' : d === -N ? 'u' : '?'; }
  return w.includes('?') ? null : { s: idx[0], w };
}
function wegEntpacken(N, e) {
  const out = [e.s];
  let i = e.s;
  for (const c of e.w) { i += c === 'r' ? 1 : c === 'l' ? -1 : c === 'd' ? N : -N; out.push(i); }
  return out;
}

// Wo welche Ausbaustufe zu sehen ist: Straßenfelder um ausgebaute Orte, neue Straßen mindestens „ausgebessert“
// (alle zwei Sekunden neu, damit ein Besitzwechsel bald greift)
let ortCache = null;
function ortLook() {
  const W = G.world, now = G.time || 0;
  if (ortCache && ortCache.s === G.s && ortCache.W === W && now - ortCache.t < 2 && now >= ortCache.t) return ortCache;
  const m = new Map(), eigen = new Set(), N = W.N, R = ORT_R;
  for (const r of G.s.strassenNeu || []) {
    if (!r.done) continue;
    const own = ortEigen(ortById(r.a)) || ortEigen(ortById(r.b));
    for (const i of wegEntpacken(N, r)) if (W.tiles[i] === T.ROAD) { m.set(i, 1); if (own) eigen.add(i); }
  }
  for (const [id, e] of Object.entries(G.s.ortWege || {})) {
    const s = e.stufe > 0 && ortById(id);
    if (!s) continue;
    const own = ortEigen(s);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const x = s.tx + dx, y = s.ty + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const i = y * N + x;
      if (W.tiles[i] !== T.ROAD) continue;
      if (!(m.get(i) >= e.stufe)) m.set(i, e.stufe);
      if (own) eigen.add(i);
    }
  }
  ortCache = { s: G.s, W, t: now, m, eigen };
  return ortCache;
}

// Straßen je Ort: Richtungen, in die schon eine führt, und welche Paare verbunden sind
let strCache = null;
function strNetz() {
  const W = G.world, v = W.roadsVer || 0;
  if (strCache && strCache.W === W && strCache.v === v) return strCache;
  const dirs = new Map(), paar = new Set();
  const add = (A, B) => { if (!dirs.has(A.id)) dirs.set(A.id, []); dirs.get(A.id).push(Math.atan2(B.ty - A.ty, B.tx - A.tx)); };
  for (const [a, b] of W.roads) {
    const A = ortById(a), B = ortById(b);
    if (!A || !B) continue;
    add(A, B); add(B, A); paar.add(a < b ? a + '|' + b : b + '|' + a);
  }
  return (strCache = { W, v, dirs, paar });
}
function strWinkel(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return Math.abs(a); }
export function strassenVon(site) {
  const out = [];
  for (const [a, b] of G.world.roads) if (a === site.id || b === site.id) { const o = ortById(a === site.id ? b : a); if (o) out.push(o); }
  return out;
}
const geplant = (a, b) => (G.s.strassenNeu || []).some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
// Nachbarorte, zu denen noch keine Straße führt, in Richtungen ohne Straße (je 45° Abstand), die nächsten zuerst
export function strassenZiele(site, max = 3) {
  if (!site || WEG_NICHT[site.type]) return [];
  const C = strNetz(), ds = (C.dirs.get(site.id) || []).slice();
  const R = (site.klein ? 24 : 38) * GEO_SCALE;
  const cand = [];
  for (const t of G.world.sites) {
    if (t === site || WEG_NICHT[t.type] || t.land !== site.land) continue;
    const d = Math.hypot(t.tx - site.tx, t.ty - site.ty);
    if (d > R || C.paar.has(site.id < t.id ? site.id + '|' + t.id : t.id + '|' + site.id) || geplant(site.id, t.id)) continue;
    const at = Math.atan2(site.ty - t.ty, site.tx - t.tx);
    if ((C.dirs.get(t.id) || []).some((b) => strWinkel(at - b) < Math.PI / 6)) continue;
    cand.push({ t, d, w: d * (!site.klein && t.klein ? 1.4 : 1) });
  }
  cand.sort((p, q) => p.w - q.w);
  const out = [];
  for (const c of cand) {
    if (out.length >= max) break;
    const a = Math.atan2(c.t.ty - site.ty, c.t.tx - site.tx);
    if (ds.some((b) => strWinkel(a - b) < Math.PI / 4)) continue;
    ds.push(a);
    out.push({ ziel: c.t, d: c.d, richtung: himmelsrichtung(a), ...strassenKosten(c.d) });
  }
  return out;
}
function himmelsrichtung(a) {
  // Karte: x nach Osten, y nach Süden
  const n = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'];
  return n[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}
// Kosten nach der Länge: Straßen machen Umwege, daher gut ein Viertel mehr als die Luftlinie
export function strassenKosten(d) {
  const len = d * 1.25;
  return { km: Math.round(len * 0.2), gold: Math.round(60 + len * 1.2), holz: Math.ceil(len / 12), tage: Math.max(2, Math.ceil(len / 50)) };
}
function lagerFehlt(k) {
  const st = G.s.castle.storage, fehlt = [];
  if (G.s.gold < k.gold) fehlt.push(`${k.gold - G.s.gold} Gold`);
  if ((st.holz || 0) < k.holz) fehlt.push(`${k.holz - (st.holz || 0)} Holz`);
  if ((st.stein || 0) < (k.stein || 0)) fehlt.push(`${k.stein - (st.stein || 0)} Stein`);
  return fehlt.length ? `Es fehlen ${fehlt.join(', ')} (Holz und Stein aus dem Burglager).` : null;
}
function lagerZahlen(k) {
  const st = G.s.castle.storage;
  G.s.gold -= k.gold;
  st.holz = (st.holz || 0) - k.holz;
  if (k.stein) st.stein = (st.stein || 0) - k.stein;
}
export function strasseBauBlock(site, ziel) {
  if (!ortEigen(site)) return 'Nur von Orten in deinen eigenen Grafschaften aus.';
  if (geplant(site.id, ziel.id)) return 'Diese Straße ist schon im Bau.';
  return lagerFehlt(strassenKosten(Math.hypot(ziel.tx - site.tx, ziel.ty - site.ty)));
}
// Auftrag: der Weg wird gleich vermessen (so wird er gebaut), fertig nach einigen Tagen
export function strasseBauen(site, ziel) {
  const why = strasseBauBlock(site, ziel);
  if (why) { log(why, 'bad'); return false; }
  const W = G.world, idx = strassePlanen(W, site, ziel);
  const p = idx && wegPacken(W.N, idx);
  if (!p) { log(`Nach ${ziel.name} findet sich kein Landweg: Wasser, Mauern oder Häuser stehen im Weg.`, 'bad'); return false; }
  // Bezahlt wird, was angeschlagen war; nur die Bauzeit richtet sich nach dem vermessenen Weg
  const k = strassenKosten(Math.hypot(ziel.tx - site.tx, ziel.ty - site.ty));
  k.tage = Math.max(k.tage, Math.ceil(idx.length / 50));
  k.km = Math.round(idx.length * 0.2);
  lagerZahlen(k);
  (G.s.strassenNeu || (G.s.strassenNeu = [])).push({ a: site.id, b: ziel.id, s: p.s, w: p.w, fertig: G.s.day + k.tage });
  log(`Fronbauern stecken die Straße von ${site.name} nach ${ziel.name} ab: ${k.km} km, fertig in ${k.tage} Tagen (${k.gold} Gold, ${k.holz} Holz).`, 'gold');
  return true;
}
export function strassenImBau(site) { return (G.s.strassenNeu || []).filter((r) => !r.done && (r.a === site.id || r.b === site.id)); }

export function ortWegBauInfo(site) {
  const e = (G.s.ortWege || {})[site.id], stufe = e ? e.stufe || 0 : 0;
  const out = { stufe, ziel: stufe + 1, bau: e && e.bau ? e.bau : null, ok: false, why: null };
  if (!ortEigen(site)) { out.why = 'Nur in deinen eigenen Grafschaften.'; return out; }
  if (out.bau) { out.why = `Es wird gebaut, fertig in ${Math.max(1, out.bau.fertig - G.s.day)} Tag${out.bau.fertig - G.s.day === 1 ? '' : 'en'}.`; return out; }
  if (stufe >= 3) { out.why = 'Besser geht es nicht.'; return out; }
  out.kosten = ORT_KOSTEN[out.ziel]; out.tage = ORT_TAGE[out.ziel];
  out.why = lagerFehlt(out.kosten);
  out.ok = !out.why;
  return out;
}
export function ortWegAusbauen(site) {
  const info = ortWegBauInfo(site);
  if (!info.ok) { log(info.why, 'bad'); return false; }
  lagerZahlen(info.kosten);
  const A = G.s.ortWege || (G.s.ortWege = {}), e = A[site.id] || (A[site.id] = { stufe: 0 });
  e.bau = { ziel: info.ziel, fertig: G.s.day + info.tage };
  e.offen = 0;
  log(`Um ${site.name} werden die Wege gerichtet: ${WEG_STUFE[info.ziel]} (${info.tage} Tage).`, 'gold');
  return true;
}

// Grafschaftsausbau: die Orte mit den wenigsten Straßen bekommen neue Verbindungen (auch über die Grenze hinaus)
function grafschaftVerbinden(id, n) {
  if (!n || !G.world) return [];
  const seat = ortById(id), sites = [seat, ...shireSites(id)].filter((s) => s && !WEG_NICHT[s.type]);
  const C = strNetz();
  sites.sort((a, b) => ((C.dirs.get(a.id) || []).length - knotenWunsch(a)) - ((C.dirs.get(b.id) || []).length - knotenWunsch(b)) || (a.id < b.id ? -1 : 1));
  const namen = [];
  for (const s of sites) {
    if (namen.length >= n) break;
    for (const z of strassenZiele(s, 2)) {
      const idx = strassePlanen(G.world, s, z.ziel), p = idx && wegPacken(G.world.N, idx);
      if (!p) continue;
      const r = { a: s.id, b: z.ziel.id, s: p.s, w: p.w, fertig: G.s.day, done: true };
      (G.s.strassenNeu || (G.s.strassenNeu = [])).push(r);
      strLegen(r, s, z.ziel, idx);
      namen.push(`${s.name}–${z.ziel.name}`);
      break;
    }
  }
  return namen;
}

// Jeden Tag: neue Straßen fertig, Wege um die Orte fertig oder ohne Unterhalt verfallen
function dailyOrtWege(pleite) {
  let anders = false;
  for (const r of G.s.strassenNeu || []) {
    if (r.done || G.s.day < r.fertig) continue;
    const A = ortById(r.a), B = ortById(r.b);
    r.done = true;
    if (!A || !B) continue;
    strLegen(r, A, B, wegEntpacken(G.world.N, r));
    anders = true;
    log(`Die neue Straße von ${A.name} nach ${B.name} ist fertig.`, 'good');
  }
  const O = G.s.ortWege;
  if (O) {
    for (const [id, e] of Object.entries(O)) {
      const s = ortById(id);
      if (!s) { delete O[id]; continue; }
      if (e.bau && G.s.day >= e.bau.fertig) {
        if (ortEigen(s)) { e.stufe = e.bau.ziel; log(`Um ${s.name} sind die Wege fertig: ${WEG_STUFE[e.stufe]}.`, 'good'); } else log(`Der Wegebau um ${s.name} ist liegen geblieben: Der Ort ist nicht mehr in deiner Hand.`, 'bad');
        e.bau = null; anders = true;
      }
      if (!(e.stufe > 0)) { if (!e.bau) delete O[id]; continue; }
      if (ortEigen(s)) {
        e.fremd = 0;
        e.offen = pleite ? (e.offen || 0) + 1 : 0;
        if (e.offen >= WEG_VERFALL) { e.stufe--; e.offen = 0; anders = true; log(`Ohne Unterhalt verfallen die Wege um ${s.name}: nur noch ${WEG_STUFE[e.stufe]}.`, 'bad'); }
      } else if ((e.fremd = (e.fremd || 0) + 1) >= WEG_VERFALL_FREMD) { e.stufe--; e.fremd = 0; anders = true; }
    }
  }
  return anders;
}

// Nach dem Laden (save.js): die fertigen neuen Straßen wieder in die frisch erzeugte Welt legen
export function wegeNachLaden() {
  const W = G.world;
  if (!W || !G.s) return;
  for (const r of G.s.strassenNeu || []) {
    if (!r.done) continue;
    const A = ortById(r.a), B = ortById(r.b);
    if (!A || !B) continue;
    const idx = wegEntpacken(W.N, r);
    if (idx.some((i) => !(i >= 0 && i < W.N * W.N))) continue;
    strLegen(r, A, B, idx);
  }
  neuGezeichnet();
}
// Jede neue Straße nur einmal in die Welt legen (auch wenn ein Gast mit derselben Welt neu einsteigt)
function strLegen(r, A, B, idx) {
  const W = G.world, gelegt = W._strassenGelegt || (W._strassenGelegt = new Set()), k = r.a + '|' + r.b + '|' + r.s;
  if (gelegt.has(k)) return;
  gelegt.add(k);
  strasseLegen(W, A, B, idx);
}
