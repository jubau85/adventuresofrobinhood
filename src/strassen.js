// Straßen in den eigenen Grafschaften ausbauen (0.8.49)
// Drei Stufen je Grafschaft: ausgebesserte Wege, Kieswege mit Gräben, Steinstraßen mit Brücken. Der Bau kostet Gold und
// Holz und Stein aus dem Burglager und dauert einige Tage. Danach kommen deine Leute auf den Straßen der Grafschaft
// schneller voran, Reisende zahlen Wegegeld, und Wegelagerer finden weniger Gelegenheit (bei den Fahrten deiner Gefährten
// und am Weg). Der Unterhalt geht täglich ab; bleibt er lange aus oder geht die Grafschaft verloren, verfallen die Straßen.
// Kies und Stein sieht man auf der Karte (render.js roadTex über G.wegLook), Schlamm bleibt dann im Herbst aus.
// Im Mehrspieler baut jeder in seinen Grafschaften selbst (G.s.wege); was ein anderer gebaut hat, sieht man nicht.
// Seit 0.8.52 auch je Ort: neue Straßen zu Nachbarorten, in die noch keine führt, und die Wege rund um den Ort in drei
// Stufen (man sieht den Belag dort besser werden). Der Ausbau einer Grafschaft legt dazu selbst neue Verbindungen an.
// Seit 0.8.52 baut ein sichtbarer Bautrupp (render.js bautruppParts) Feld für Feld, tagsüber von sechs bis acht Uhr
// abends; nachts lagert er am Weg. Kosten und Dauer richten sich nach der Länge der Strecke, Kies und Pflaster brauchen
// Stein. Neue Straßen wachsen sichtbar in die Landschaft, beim Ausbau wird der Belag hinter dem Trupp besser.
import { G, log } from './state.js';
import { T, GEO_SCALE, DAY_LEN, CHUNK } from './data.js';
import { SHIRES, shireAt, shireState, shireSites } from './shires.js';
import { strassePlanen, strasseLegen, knotenWunsch, strassenFeld, brueckenFelder } from './world.js';

export const WEG_STUFE = ['unbefestigte Wege', 'ausgebesserte Wege', 'Kieswege mit Gräben', 'Steinstraßen mit Brücken'];
// Was ein Feld Straße (1 Feld ≈ 200 m) auf der Stufe kostet, auf die gebaut wird: Lohn der Fronbauern und Steinsetzer,
// Holz für Pflöcke, Faschinen, Durchlässe und Stege, Stein für den Kies (Stufe 2) und das Pflaster (Stufe 3)
export const WEG_JE_FELD = [null, { gold: 1.2, holz: 1 / 7, stein: 0 }, { gold: 1.5, holz: 1 / 14, stein: 1 / 5 }, { gold: 2.8, holz: 1 / 12, stein: 1 / 2 }];
// So viele Felder schafft ein Bautrupp an einem Arbeitstag
export const WEG_FELDER_TAG = [0, 30, 20, 10];
// Gearbeitet wird von sechs Uhr früh (Spielzeit 0) bis acht Uhr abends
const ARBEIT = 14 / 24;
// Kosten und Dauer für so viele Felder auf diese Stufe, mit so vielen Trupps nebeneinander. satz: Anteil der Kosten je
// Feld, tempo: Felder je Tag mal. Die Wege einer Grafschaft bessern die Bauern im Frondienst mit aus: billiger und
// schneller je Feld als eine neue Straße oder die Wege um einen Ort.
export const GRAF_SATZ = 0.15, GRAF_TEMPO = 3;
export function wegBauKosten(ziel, felder, trupps = 1, grund = 0, satz = 1, tempo = 1) {
  const k = WEG_JE_FELD[ziel], f = Math.max(1, Math.round(felder));
  return { gold: Math.round(grund + k.gold * f * satz), holz: Math.ceil(k.holz * f * satz), stein: Math.ceil(k.stein * f * satz), felder: f, km: Math.max(1, Math.round(f * 0.2)), trupps, tage: Math.max(1, Math.ceil(f / (WEG_FELDER_TAG[ziel] * trupps * tempo))) };
}
const truppZahl = (felder, je, max) => Math.max(1, Math.min(max, Math.ceil(felder / je)));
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
  if (out.bau) { const r = bauRestTage(out.bau); out.why = `Es wird gebaut, fertig in etwa ${r} Tag${r === 1 ? '' : 'en'}.`; return out; }
  if (stufe >= 3) { out.why = 'Besser geht es nicht.'; return out; }
  const L = grafFelder(id), k = wegBauKosten(out.ziel, L.length, truppZahl(L.length, 400, 6), 60, GRAF_SATZ, GRAF_TEMPO);
  out.kosten = k; out.tage = k.tage;
  out.why = lagerFehlt(k);
  out.ok = !out.why;
  return out;
}
export function wegAusbauen(id) {
  const info = wegBauInfo(id);
  if (!info.ok) { log(info.why, 'bad'); return false; }
  const k = info.kosten;
  lagerZahlen(k);
  const W = wegeAlle(), e = W[id] || (W[id] = { stufe: 0 });
  e.bau = bauNeu(info.ziel, k);
  e.offen = 0;
  neuGezeichnet();
  log(`In ${SHIRES[id].name} ziehen ${k.trupps === 1 ? 'ein Bautrupp' : `${k.trupps} Bautrupps`} aus Fronbauern und Steinsetzern los: ${WEG_STUFE[info.ziel]} auf ${k.km} km Straße, gut ${k.tage} Tage (${k.gold} Gold, ${k.holz} Holz${k.stein ? `, ${k.stein} Stein` : ''}).`, 'gold');
  return true;
}
// Ein neuer Bauauftrag: Beginn jetzt, Dauer in Arbeitstagen, so viele Trupps nebeneinander
function bauNeu(ziel, k) { const start = jetztTag(); return { ziel, start, tage: k.tage, teile: k.trupps, fertig: Math.ceil(start + k.tage / ARBEIT) }; }

function neuGezeichnet() { wegCache = null; ortCache = null; if (G.onWegeChanged) G.onWegeChanged(); }
// Jeden Tag (castle.js dailyCastle, nachdem der Unterhalt abgerechnet ist): Bauten fertig, Verfall ohne Unterhalt
function grafFertig(id, e) {
  const name = SHIRES[id] ? SHIRES[id].name : id;
  if (wegEigen(id)) {
    e.stufe = e.bau.ziel;
    const neu = grafschaftVerbinden(id, WEG_NEU[e.stufe]);
    log(`Die Straßen in ${name} sind fertig: ${WEG_STUFE[e.stufe]}.${neu.length ? ` Neu abgesteckt, die Trupps bauen gleich weiter: ${neu.join(', ')}.` : ''} Deine Leute kommen dort schneller voran, Reisende zahlen Wegegeld.`, 'good');
  } else log(`Der Straßenbau in ${name} ist liegen geblieben: Die Grafschaft ist nicht mehr in deiner Hand.`, 'bad');
  e.bau = null;
}
export function dailyWege(pleite = false) {
  bauWeiter();
  const W = G.s.wege || {};
  let anders = false;
  for (const [id, e] of Object.entries(W)) {
    const name = SHIRES[id] ? SHIRES[id].name : id;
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
  // Was die Bautrupps schon geschafft haben: neue Straßen hinter dem Trupp, beim Ausbau der bessere Belag
  for (const b of baustellen()) {
    const own = b.eigen();
    for (const [a, cur] of bauStand(b.bau, b.L.length)) for (let k = a; k < cur; k++) {
      const i = b.L[k];
      if (W.tiles[i] !== T.ROAD) continue;
      if (!(m.get(i) >= b.stufe)) m.set(i, b.stufe);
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
// Kosten nach der Länge: Straßen machen Umwege, daher gut ein Viertel mehr als die Luftlinie. Lange Straßen bauen zwei
// Trupps, einer von jedem Ende
// Aufpreis je Brückenfeld (≈ 200 m Holzbrücke auf Pfählen)
const BRUECKE_HOLZ = 12, BRUECKE_GOLD = 8;
export function strassenKosten(d) {
  const len = d * 1.25;
  return wegBauKosten(1, len, len > 160 ? 2 : 1, 40);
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
  // Bezahlt wird, was angeschlagen war; nur die Bauzeit richtet sich nach dem vermessenen Weg. Führt er über einen
  // Fluss (oder eine Furt), schlägt der Trupp eine hölzerne Brücke: Balken, Zimmerleute und ein paar Tage mehr
  const k = strassenKosten(Math.hypot(ziel.tx - site.tx, ziel.ty - site.ty)), m = wegBauKosten(1, idx.length, k.trupps);
  k.tage = Math.max(k.tage, m.tage); k.km = m.km;
  const br = brueckenFelder(W, idx);
  if (br) {
    k.holz += BRUECKE_HOLZ * br; k.gold += BRUECKE_GOLD * br; k.tage += Math.ceil(br / 2);
    const fehlt = lagerFehlt(k);
    if (fehlt) { log(`Die Straße nach ${ziel.name} braucht eine Brücke über den Fluss (${br} Feld${br === 1 ? '' : 'er'}). ${fehlt}`, 'bad'); return false; }
  }
  lagerZahlen(k);
  (G.s.strassenNeu || (G.s.strassenNeu = [])).push({ a: site.id, b: ziel.id, s: p.s, w: p.w, ...bauNeu(1, k) });
  neuGezeichnet();
  log(`Fronbauern stecken die Straße von ${site.name} nach ${ziel.name} ab, ${k.trupps === 1 ? 'ein Bautrupp beginnt' : 'von beiden Enden beginnt je ein Bautrupp'}: ${k.km} km, gut ${k.tage} Tage (${k.gold} Gold, ${k.holz} Holz).${br ? ` Über den Fluss schlagen Zimmerleute eine Holzbrücke (${br * 200} m, darin ${BRUECKE_HOLZ * br} Holz und ${BRUECKE_GOLD * br} Gold).` : ''}`, 'gold');
  return true;
}
export function strassenImBau(site) { return (G.s.strassenNeu || []).filter((r) => !r.done && (r.a === site.id || r.b === site.id)); }

export function ortWegBauInfo(site) {
  const e = (G.s.ortWege || {})[site.id], stufe = e ? e.stufe || 0 : 0;
  const out = { stufe, ziel: stufe + 1, bau: e && e.bau ? e.bau : null, ok: false, why: null };
  if (!ortEigen(site)) { out.why = 'Nur in deinen eigenen Grafschaften.'; return out; }
  if (out.bau) { const r = bauRestTage(out.bau); out.why = `Es wird gebaut, fertig in etwa ${r} Tag${r === 1 ? '' : 'en'}.`; return out; }
  if (stufe >= 3) { out.why = 'Besser geht es nicht.'; return out; }
  const L = ortFelder(site);
  out.kosten = wegBauKosten(out.ziel, L.length, truppZahl(L.length, 120, 2), 20); out.tage = out.kosten.tage;
  out.why = lagerFehlt(out.kosten);
  out.ok = !out.why;
  return out;
}
export function ortWegAusbauen(site) {
  const info = ortWegBauInfo(site);
  if (!info.ok) { log(info.why, 'bad'); return false; }
  lagerZahlen(info.kosten);
  const A = G.s.ortWege || (G.s.ortWege = {}), e = A[site.id] || (A[site.id] = { stufe: 0 });
  e.bau = bauNeu(info.ziel, info.kosten);
  e.offen = 0;
  neuGezeichnet();
  log(`Um ${site.name} richtet ein Bautrupp die Wege: ${WEG_STUFE[info.ziel]} auf ${info.kosten.km} km, gut ${info.tage} Tage.`, 'gold');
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
      const k = wegBauKosten(1, idx.length, idx.length > 160 ? 2 : 1), br = brueckenFelder(G.world, idx);
      if (br) k.tage += Math.ceil(br / 2);
      (G.s.strassenNeu || (G.s.strassenNeu = [])).push({ a: s.id, b: z.ziel.id, s: p.s, w: p.w, ...bauNeu(1, k) });
      namen.push(`${s.name}–${z.ziel.name}`);
      break;
    }
  }
  return namen;
}

// Jeden Tag: neue Straßen fertig, Wege um die Orte fertig oder ohne Unterhalt verfallen
function dailyOrtWege(pleite) {
  let anders = false;
  const O = G.s.ortWege;
  if (O) {
    for (const [id, e] of Object.entries(O)) {
      const s = ortById(id);
      if (!s) { delete O[id]; continue; }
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
  bauGelegt = new WeakMap();
  bauWeiter();
  neuGezeichnet();
}
// Jede neue Straße nur einmal in die Welt legen (auch wenn ein Gast mit derselben Welt neu einsteigt)
function strLegen(r, A, B, idx) {
  const W = G.world, gelegt = W._strassenGelegt || (W._strassenGelegt = new Set()), k = r.a + '|' + r.b + '|' + r.s;
  if (gelegt.has(k)) return;
  gelegt.add(k);
  strasseLegen(W, A, B, idx);
  if (G.onWegKacheln) G.onWegKacheln(idx, true);
}

// ---------------------------------------------------------------- Bautrupps (0.8.52)
// Zeit in Spieltagen; Arbeitszeit zählt nur die Stunden von sechs bis acht Uhr abends
const jetztTag = () => (G.s.day || 0) + (G.s.time || 0) / DAY_LEN;
function arbeitsZeit(t) { const d = Math.floor(t); return d * ARBEIT + Math.min(t - d, ARBEIT); }
// Alte Spielstände kennen nur den Tag der Fertigstellung: ab jetzt mit der restlichen Zeit
function bauZeit(b) {
  if (b.start == null) { b.start = jetztTag(); b.tage = Math.max(1, Math.round(((b.fertig ?? G.s.day) - G.s.day) * ARBEIT)); b.teile = 1; }
  return b;
}
function bauAnteil(b) { bauZeit(b); return Math.max(0, Math.min(1, (arbeitsZeit(jetztTag()) - arbeitsZeit(b.start)) / (b.tage * ARBEIT))); }
export function bauRestTage(b) { return Math.max(1, Math.ceil((1 - bauAnteil(b)) * b.tage)); }
export function bauProzent(b) { return Math.floor(bauAnteil(b) * 100); }
// Je Trupp sein Abschnitt der Strecke: [Anfang, bis hierher fertig, Ende]
function bauStand(b, n) {
  const p = bauAnteil(b), k = Math.max(1, Math.min(b.teile || 1, n)), out = [];
  for (let j = 0; j < k; j++) { const a = Math.round((j * n) / k), e = Math.round(((j + 1) * n) / k); out.push([a, a + Math.floor(p * (e - a)), e]); }
  return out;
}

// Felder einer Baustelle in der Reihenfolge, in der gebaut wird
const strMemo = new WeakMap();
function strFelder(r) {
  let L = strMemo.get(r);
  if (!L) {
    const N = G.world.N;
    L = wegEntpacken(N, r);
    if (L.some((i) => !(i >= 0 && i < N * N))) L = [];
    strMemo.set(r, L);
  }
  return L;
}
// Umriss (in Feldern) eines Wegs und jeder Grafschaft, je Welt einmal berechnet: [x0, y0, x1, y1(, Rasterwert)]
const wegUmrisse = new WeakMap();
function wegUmriss(N, p) {
  let b = wegUmrisse.get(p);
  if (!b) {
    b = [N, N, -1, -1];
    for (const i of p.idx) { const x = i % N, y = (i - x) / N; if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y; }
    wegUmrisse.set(p, b);
  }
  return b;
}
const grafUmrisse = new WeakMap();
function grafUmriss(W, id) {
  if (!W.shireGrid) shireAt(0, 0, W);
  let m = grafUmrisse.get(W);
  if (!m) {
    const S = W.shireS, Kz = W.N / S, g = W.shireGrid, n = W.shireSeats.length, b = new Int32Array(n * 4);
    for (let k = 0; k < n; k++) { b[k * 4] = S; b[k * 4 + 1] = S; b[k * 4 + 2] = -1; b[k * 4 + 3] = -1; }
    for (let v = 0; v < g.length; v++) {
      const k = g[v];
      if (!k) continue;
      const o = (k - 1) * 4, x = v % S, y = (v - x) / S;
      if (x < b[o]) b[o] = x; if (x > b[o + 2]) b[o + 2] = x; if (y < b[o + 1]) b[o + 1] = y; if (y > b[o + 3]) b[o + 3] = y;
    }
    m = new Map();
    W.shireSeats.forEach((sid, k) => { const o = k * 4; if (b[o + 2] >= 0) m.set(sid, [b[o] * Kz, b[o + 1] * Kz, (b[o + 2] + 1) * Kz - 1, (b[o + 3] + 1) * Kz - 1, k + 1]); });
    grafUmrisse.set(W, m);
  }
  return m.get(id) || null;
}
// Grafschaft: die Straßenfelder ihrer Wege, Abschnitt für Abschnitt, die nahe am Sitz zuerst
const grafMemo = new Map();
function grafFelder(id) {
  const W = G.world, v = W.roadsVer || 0, c = grafMemo.get(id);
  if (c && c.W === W && c.v === v) return c.L;
  const N = W.N, seen = new Set(), teile = [], seat = ortById(id);
  // Nur Wege, deren Umriss die Grafschaft berührt; das Raster direkt lesen (shireAt je Feld war zu langsam)
  const bb = grafUmriss(W, id), S = W.shireS, Kz = N / S, grid = W.shireGrid;
  if (bb) for (const p of W.roadPaths) {
    const pb = wegUmriss(N, p);
    if (pb[2] < bb[0] || pb[0] > bb[2] || pb[3] < bb[1] || pb[1] > bb[3]) continue;
    let t = [];
    for (const i of p.idx) {
      const x = i % N, y = (i - x) / N;
      if (W.tiles[i] === T.ROAD && grid[Math.floor(y / Kz) * S + Math.floor(x / Kz)] === bb[4] && !seen.has(i)) { seen.add(i); t.push(i); }
      else if (t.length) { teile.push(t); t = []; }
    }
    if (t.length) teile.push(t);
  }
  if (seat) {
    const d = (t) => Math.hypot((t[0] % N) - seat.tx, Math.floor(t[0] / N) - seat.ty);
    teile.sort((p, q) => d(p) - d(q));
  }
  const L = teile.flat();
  grafMemo.set(id, { W, v, L });
  return L;
}
// Um einen Ort: alle Straßenfelder im Umkreis, von der Mitte nach außen
const ortMemo = new Map();
function ortFelder(site) {
  const W = G.world, v = W.roadsVer || 0, c = ortMemo.get(site.id);
  if (c && c.W === W && c.v === v) return c.L;
  const N = W.N, R = ORT_R, L = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const x = site.tx + dx, y = site.ty + dy;
    if (dx * dx + dy * dy > R * R || x < 0 || y < 0 || x >= N || y >= N || W.tiles[y * N + x] !== T.ROAD) continue;
    L.push(y * N + x);
  }
  const d = (i) => Math.hypot((i % N) - site.tx, Math.floor(i / N) - site.ty);
  L.sort((p, q) => d(p) - d(q));
  ortMemo.set(site.id, { W, v, L });
  return L;
}

// Alle laufenden Baustellen: neue Straßen, Grafschaften, Wege um Orte
function baustellen() {
  const out = [];
  if (!G.s || !G.world) return out;
  for (const r of G.s.strassenNeu || []) {
    if (r.done) continue;
    out.push({ art: 'neu', bau: bauZeit(r), L: strFelder(r), stufe: 1, ref: r, eigen: () => ortEigen(ortById(r.a)) || ortEigen(ortById(r.b)) });
  }
  for (const [id, e] of Object.entries(G.s.wege || {})) if (e.bau) out.push({ art: 'graf', bau: bauZeit(e.bau), L: grafFelder(id), stufe: e.bau.ziel, ref: e, id, eigen: () => wegEigen(id) });
  for (const [id, e] of Object.entries(G.s.ortWege || {})) {
    const s = e.bau && ortById(id);
    if (s) out.push({ art: 'ort', bau: bauZeit(e.bau), L: ortFelder(s), stufe: e.bau.ziel, ref: e, site: s, eigen: () => ortEigen(s) });
  }
  return out;
}

// Was schon gelegt ist (je Baustelle und Trupp); nach dem Laden leer, dann wird alles Fertige neu gelegt
let bauGelegt = new WeakMap();
// Bäume und Büsche weichen der neuen Straße
function feldRoden(W, i) {
  const N = W.N, x = i % N, y = Math.floor(i / N), ci = Math.floor(y / CHUNK) * W.CN + Math.floor(x / CHUNK);
  const list = W.chunkCache && W.chunkCache.get(ci);
  if (!list) return;
  for (let k = list.length - 1; k >= 0; k--) { const o = list[k]; if (o.kind !== 'mauer' && o.kind !== 'feld' && Math.floor(o.x) === x && Math.floor(o.y) === y) list.splice(k, 1); }
}
// Bau weiterführen: neue Felder legen bzw. aufwerten, fertige Baustellen abschließen
function bauWeiter() {
  if (!G.s || !G.world) return;
  const W = G.world, neu = [];
  let fertig = false;
  for (const b of baustellen()) {
    const war = bauGelegt.get(b.ref) || [], jetzt = bauStand(b.bau, b.L.length);
    jetzt.forEach(([a, cur], j) => {
      const t = [];
      for (let k = Math.max(a, war[j] ?? a); k < cur; k++) {
        const i = b.L[k];
        if (b.art === 'neu' && W.tiles[i] !== T.ROAD) { const land = W.tiles[i] !== T.WATER && W.tiles[i] !== T.BRIDGE; strassenFeld(W, i); if (land) feldRoden(W, i); }
        t.push(i);
      }
      if (t.length) neu.push([t, b.art === 'neu']);
    });
    bauGelegt.set(b.ref, jetzt.map((q) => q[1]));
    if (bauAnteil(b.bau) < 1) continue;
    fertig = true;
    if (b.art === 'neu') {
      const r = b.ref, A = ortById(r.a), B = ortById(r.b);
      r.done = true;
      if (A && B && b.L.length) { strLegen(r, A, B, b.L); log(`Die neue Straße von ${A.name} nach ${B.name} ist fertig.`, 'good'); }
    } else if (b.art === 'graf') grafFertig(b.id, b.ref);
    else {
      const e = b.ref, s = b.site;
      if (ortEigen(s)) { e.stufe = e.bau.ziel; log(`Um ${s.name} sind die Wege fertig: ${WEG_STUFE[e.stufe]}.`, 'good'); } else log(`Der Wegebau um ${s.name} ist liegen geblieben: Der Ort ist nicht mehr in deiner Hand.`, 'bad');
      e.bau = null;
    }
  }
  if (neu.length) { ortCache = null; wegCache = null; if (G.onWegKacheln) for (const [t, gelegt] of neu) G.onWegKacheln(t, gelegt); }
  if (fertig) neuGezeichnet();
}
// Jedes Bild (main.js): zweimal in der Sekunde weiterbauen
let bauTakt = 0;
export function strassenBauTick(dt) {
  if ((bauTakt -= dt) > 0) return;
  bauTakt = 0.5;
  bauWeiter();
}

// Für render.js: wo die Trupps gerade stehen, wohin sie arbeiten, was vor ihnen abgesteckt ist; nachts lagern sie
let truppCache = null;
export function bautruppen() {
  const now = G.time || 0;
  if (truppCache && truppCache.s === G.s && now - truppCache.t < 0.5 && now >= truppCache.t) return truppCache.list;
  const list = [];
  if (G.s && G.world) {
    const N = G.world.N, nacht = (G.s.time || 0) / DAY_LEN >= ARBEIT, xy = (i) => ({ x: (i % N) + 0.5, y: Math.floor(i / N) + 0.5 });
    for (const b of baustellen()) {
      bauStand(b.bau, b.L.length).forEach(([a, cur, e], j) => {
        if (cur >= e) return;
        const p = xy(b.L[cur]), q = xy(b.L[Math.min(e - 1, cur + 1)]), r0 = xy(b.L[Math.max(a, cur - 1)]);
        let dx = q.x - r0.x, dy = q.y - r0.y;
        const l = Math.hypot(dx, dy);
        if (l > 0.01 && l < 4) { dx /= l; dy /= l; } else { dx = 1; dy = 0; }
        const hinten = xy(b.L[Math.max(a, cur - 2)]);
        const vorn = b.art === 'neu' ? b.L.slice(cur + 1, Math.min(e, cur + 7)).map(xy) : [];
        list.push({ x: p.x, y: p.y, dx, dy, stufe: b.stufe, neu: b.art === 'neu', nacht, hinten, vorn, seed: (b.L[a] % 97) + j * 13 });
      });
    }
  }
  truppCache = { s: G.s, t: now, list };
  return list;
}
