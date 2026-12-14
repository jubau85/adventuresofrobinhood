// Turniere: Herolde kündigen ein Turnier in einer Stadt oder Burg an. Am Turniertag stehen vor
// dem Ort Schranken, Tribüne und Zelte, das Volk jubelt, Ritter tjosten gegeneinander.
// Wer ein Pferd hat und das Startgeld zahlt, reitet mit: Die Lanze im rechten Moment senken.

import { G, log, homeName, playerColor, ortBelagert } from './state.js';
import { FACTIONS, T, CHUNK, MAP_K, ROSS, DAYS_PER_SEASON } from './data.js';
import { rand, randInt, pick, clamp } from './rng.js';
import { makeUnit, rebuildUnits, partyMembers, faceDir, laufPlus } from './units.js';
import { isoX, isoY } from './iso.js';
import { isWalkable, landAt, setTempObstacles, chunkObjs } from './world.js';
import { gallowsFor } from './justice.js';
import { hourOf, passHours } from './sim.js';
import { changeRep, addRenown } from './politics.js';
import { makeVillager } from './life.js';
import { isBlighted } from './dynamics.js';
import { sfxAt } from './audio.js';
import { sprechZeile } from './zwischen.js';
import { CHARGES } from './heraldry.js';
import { mpBroadcast, mpSendTo, mpCommand, mpWorldSoon } from './mp.js';
import { RS_ZIEL, rsArt, rsBegin, rsUpdate, rsGedrueckt, rsStatus, rsSnap, rsMerk, rsSpaet, rsApply, rsLance } from './reiterspiele.js';

const KNIGHT_NAMES = [
  'Sir Baldwin de Montclair', 'Sir Aymer de Rochefort', 'Sir Gilbert of Wycombe', 'Sir Raoul le Hardi', 'Sir Thurstan of Holderness',
  'Sir Walerand de Brioude', 'Sir Hugh of Ravenscar', 'Sir Odo de Ferrières', 'Sir Alard of Kendal', 'Sir Ivo de Mortain',
  'Sir Godric Eisenhand', 'Sir Enguerrand de Sancerre', 'Der Schwarze Ritter', 'Der Ritter mit dem Falken', 'Sir Hamelin of Lewes',
  'Sir Bertran de Born', 'Sir Robert Lackland', 'Sir Fulk le Brun', 'Sir Osric of Whitby', 'Sir Amaury de Craon',
];
// Ritter aus der Gegend: Vornamen nach Land, benannt nach Burgen und Orten in der Nähe des Turnierplatzes; dazu zwei
// fahrende Ritter aus der Fremde (KNIGHT_NAMES)
const LOCAL_KNIGHTS = {
  en: { m: ['Baldwin', 'Gilbert', 'Thurstan', 'Hugh', 'Alard', 'Hamelin', 'Osric', 'Walter', 'Roger', 'Geoffrey', 'Ralph', 'William', 'Ranulf', 'Simon'], how: 'of' },
  wa: { m: ['Rhys', 'Owain', 'Madog', 'Cadwgan', 'Gruffudd', 'Iorwerth', 'Einion'], how: 'ap', fathers: ['Rhys', 'Cadell', 'Meilyr', 'Hywel', 'Gruffudd'] },
  sc: { m: ['Alan', 'Duncan', 'Fergus', 'Malcolm', 'Walter', 'Gilbert', 'Patrick', 'David'], how: 'of' },
  ir: { m: ['Hugh', 'Walter', 'Meiler', 'Theobald', 'Domnall', 'Tadhg', 'Conchobar'], how: 'of' },
  fr: { m: ['Aymer', 'Raoul', 'Walerand', 'Odo', 'Ivo', 'Enguerrand', 'Amaury', 'Fulk', 'Thibaut', 'Guillaume', 'Hugues', 'Bertrand', 'Gautier', 'Renaud'], how: 'de' },
  fl: { m: ['Arnulf', 'Baldwin', 'Diederik', 'Gerard', 'Willem', 'Hendrik', 'Gillis'], how: 'van' },
  de: { m: ['Konrad', 'Dietrich', 'Ekkehard', 'Otto', 'Gerhard', 'Burchard', 'Hermann', 'Wolfram', 'Heinrich', 'Ulrich', 'Albrecht', 'Hartmann'], how: 'von' },
  dk: { m: ['Esbern', 'Sune', 'Peder', 'Toke', 'Ebbe', 'Asser', 'Knud', 'Niels', 'Erland'], how: 'von' },
  pl: { m: ['Dobiesław', 'Żyrosław', 'Sieciech', 'Wszebor', 'Jaksa', 'Bogusław', 'Mściwój', 'Piotr', 'Sulisław'], how: 'von' },
  nl: { m: ['Dirk', 'Floris', 'Arnoud', 'Willem', 'Gerrit', 'Hendrik', 'Zweder', 'Wouter', 'Otto'], how: 'van' },
  sk: { m: ['Sune', 'Folke', 'Karl', 'Erik', 'Ulf', 'Håkon', 'Ragnvald', 'Bengt', 'Eindride', 'Orm'], how: 'von' },
  at: { m: ['Hadmar', 'Otakar', 'Ulrich', 'Rapoto', 'Wichard', 'Albero', 'Leutold', 'Heinrich', 'Wernhard'], how: 'von' },
  hu: { m: ['Miklós', 'Lőrinc', 'Dénes', 'Péter', 'Lampert', 'Sebes', 'Mog', 'Csák', 'Pósa'], how: 'von' },
  it: { m: ['Guido', 'Oberto', 'Ugo', 'Gherardo', 'Alberto', 'Ottone', 'Rinaldo', 'Lanfranco', 'Bonifacio', 'Ruggero', 'Tancredi'], how: 'da' },
  es: { m: ['Rodrigo', 'Gonzalo', 'Fernando', 'Pedro', 'Gutierre', 'Nuño', 'Lope', 'Diego', 'Martín', 'Álvaro', 'Ramiro'], how: 'de' },
  // al-Andalus (F3): Reiter mit Vatersnamen; statt fahrender Ritter kommen Berberreiter aus dem Maghreb (fremde)
  an: { m: ['Yusuf', 'Ali', 'Umar', 'Yahya', 'Ibrahim', 'Musa', 'Isa', 'Abd Allah', 'Abd al-Rahman', 'Sulayman', 'Idris', 'Talha', 'Hasan', 'Zakariya', 'Uthman', 'Khalid'], how: 'ibn',
    fathers: ['Ali', 'Umar', 'Yahya', 'Said', 'Musa', 'Hakam', 'Abd Allah', 'Ibrahim', 'Khalid', 'Hasan', 'Sulayman', 'Marwan', 'Hafs', 'Ishaq'],
    fremde: ['Yaghmur al-Zanati', 'Ali al-Sanhaji', 'Yusuf al-Hintati', 'Abu Bakr al-Kumi', 'Tashfin al-Masmudi', 'Idris al-Haskuri', 'Mansur al-Jazuli', 'Wanudin al-Haskuri', 'Yintan al-Gadmiwi', 'Musa al-Tinmalli'] },
};
const KNIGHT_REGION = { en: 'en', wa: 'wa', sc: 'sc', ir: 'ir', nd: 'fr', aq: 'fr', fr: 'fr', ok: 'fr', ko: 'fr', fl: 'fl', rh: 'de', de: 'de', dk: 'dk', pl: 'pl', pr: 'pl',
  nl: 'nl', se: 'sk', no: 'sk', at: 'at', ch: 'de', hu: 'hu', it: 'it', si: 'it', ka: 'es', le: 'es', ar: 'es', na: 'es', pt: 'es', an: 'an' };
function knightsFor(site, n = 8) {
  const P = LOCAL_KNIGHTS[KNIGHT_REGION[site.realm]] || LOCAL_KNIGHTS.en;
  const places = G.world.sites.filter((s) => s !== site && ['burg', 'stadt', 'markt', 'dorf', 'halle', 'abtei'].includes(s.type) && KNIGHT_REGION[s.realm] === KNIGHT_REGION[site.realm]
    && Math.hypot(s.x - site.x, s.y - site.y) < 160 * MAP_K).sort(() => Math.random() - 0.5);
  const firsts = P.m.slice().sort(() => Math.random() - 0.5), out = [];
  const local = Math.min(n - 2, places.length, firsts.length);
  for (let i = 0; i < local; i++) {
    const place = places[i].name.replace(/^(Burg|Schloss|Castell|Château|Castle|Abtei|Kloster) /, ''), first = firsts[i];
    if (P.how === 'ibn') { const f = pick(P.fathers.filter((x) => x !== first)); if (!out.includes(`${first} ibn ${f}`)) out.push(`${first} ibn ${f}`); continue; }
    if (/^[a-zäöü]/.test(place)) { out.push(P.how === 'of' ? `Sir ${first} of ${places[i].name}` : `${first} ${P.how === 'de' ? 'de' : 'von der'} ${places[i].name}`); continue; }
    if (P.how === 'of') out.push(`Sir ${first} of ${place}`);
    else if (P.how === 'ap') out.push(`${first} ap ${pick(P.fathers)}`);
    else if (P.how === 'de') out.push(/^[AEIOUYÉÈÊÂÎÔ]/.test(place) ? `${first} d'${place}` : `${first} de ${place}`);
    else out.push(`${first} ${P.how} ${place}`);
  }
  // Fahrende Ritter aus der Fremde füllen auf
  for (const g of (P.fremde || KNIGHT_NAMES).slice().sort(() => Math.random() - 0.5)) { if (out.length >= n) break; if (!out.includes(g)) out.push(g); }
  return out;
}
const KNIGHT_COLS = ['#9a2f2a', '#2c4f86', '#3f6b2f', '#5e2f6e', '#a8791f', '#2b2a2e', '#1f6a6a', '#b34a1a', '#6a6a6a', '#8a2a5a', '#c9a227', '#3a3a7a'];
const HOST_TYPES = { stadt: 1, burg: 1, markt: 1 };
const PASS_T = 5.2;           // Sekunden je Durchgang (gemessener Galopp, nicht gehetzt)
const IMPACT = 0.585;         // Anteil des Durchgangs bis zum Zusammenprall
const LANE = 0.55;            // Abstand der Bahnen von der Schranke

const ease = (k) => 0.35 * k * k + 0.65 * k;
// Tjost oder (in al-Andalus) Reiterspiele (reiterspiele.js); steht in der Liste, ältere Spielstände nach dem Ort
export function tourneyArt(tr) {
  if (!tr) return 'tjost';
  if (!tr.art) { const s = G.world.sites.find((x) => x.id === tr.site); tr.art = rsArt(s); }
  return tr.art;
}
const tjReiter = (tr) => tourneyArt(tr) === 'reiter';
const akk = (n) => n.replace(/^Der /, 'den ');

// ---------------------------------------------------------------- Mehrspieler
// Der Gastgeber führt das Turnier: Er nimmt die Anmeldungen an, lost, wer gegen wen reitet, wertet jeden Durchgang und
// kürt den Sieger. Die Gäste spiegeln den Ablauf (t.mirror): Jede Wendung kommt als Meldung 'turnier' (mpturnier.js),
// dazu jede Sekunde der ganze Stand, damit auch sieht, wer später kommt. Reitet ein Gast selbst, zielt er bei sich und
// schickt, wie gut seine Lanze kam ('lanze'); der Gastgeber wartet beim Zusammenprall kurz darauf. Die Liste
// (G.s.tourney) ist für alle gleich, darum steht ein Spieler darin mit seinem Sitz (seat); im Einzelspiel trägt dein
// Eintrag player. Jeder bekommt Preis, Ruhm und Blessuren selbst, aus denselben Meldungen.
const tjSeat = () => (G.mp && G.mp.seat) || null;
const tjMe = (k) => !!k && (G.mp ? !!k.seat && k.seat === tjSeat() : !!k.player);
const tjHuman = (k) => !!k && !!(k.player || k.seat);
const tjHost = () => !G.mp || G.mp.role === 'host';
export const tjRemote = (seat) => (G.remoteUnits || []).find((u) => u.rk === 'held' && u.seat === seat && !u.dead) || null;
// Was der eigene Held hört und sieht (der Gastgeber führt das Turnier auch, wenn nur ein Gast dort ist)
export const tjHear = (t, r = 70) => Math.hypot(G.s.player.x - t.lx, G.s.player.y - t.ly) < r;
let tjPend = 0, tjNewsKey = null, tjNewsAt = 0, tjLastSnap = null;
function tjHeroes() {
  const out = [G.s.player];
  if (G.mp) for (const u of G.remoteUnits || []) if (u.rk === 'held' && !u.dead) out.push(u);
  return out;
}
// Kennung der Liste: Meldungen für eine andere (ältere) Liste gelten nicht
function tjSig(tr) { return [...`${tr.site}|${tr.day}|${tr.knights.map((k) => `${k.name}/${k.seat || ''}`).join(',')}`].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); }
export function tjSend(t, d) { if (G.mp && !t.mirror) mpBroadcast('turnier', { s: t.sig, ...d }); }
export function tjToHost(type, d) { const mp = G.mp; if (mp && mp.hostId) mpSendTo(mp.hostId, type, d); }
function heraldText(tr, s) {
  const n = tr.day - G.s.day, when = n <= 0 ? 'Heute' : n === 1 ? 'Morgen' : `In ${n} Tagen (Tag ${tr.day})`;
  const lords = tr.knights.filter((k) => k.herr).map((k) => k.name);
  const wer = lords.length ? ` Es reiten ${lords.length > 1 ? `${lords.slice(0, -1).join(', ')} und ${lords[lords.length - 1]}` : lords[0]}.` : '';
  if (tjReiter(tr)) return `Herolde rufen aus: ${when} werden vor ${s.name} Reiterspiele gehalten${tr.host ? `, ausgerichtet von ${tr.host.name}` : ''}: Zielwurf im Galopp und Rohrspeerspiel! Preis ${tr.prize} Gold, Startgeld ${tr.fee} Gold.${wer} Der Platz ist auf der Karte markiert.`;
  return `Herolde rufen aus: ${when} wird vor ${s.name} ein Turnier gehalten${tr.host ? `, ausgerichtet von ${tr.host.name}` : ''}! Preis ${tr.prize} Gold, Startgeld ${tr.fee} Gold.${wer} Die Schranken sind auf der Karte markiert.`;
}
// Die Liste: die Herren der Gegend (fehden.js lädt sie ein, sie reiten mit ihrem Gefolge hin), dazu Ritter aus den
// Orten ringsum und fahrende Ritter
function tjListe(site, day, herren, r = 380) {
  const lords = (G.herrenTurnierRitter ? G.herrenTurnierRitter(site, day, herren, r) : []).filter((k) => !tjGesperrt(k.name));
  const cols = KNIGHT_COLS.slice().sort(() => Math.random() - 0.5);
  const out = lords.map((k, i) => ({ ...k, col: /^#[0-9a-f]{6}$/i.test(k.col || '') ? k.col : cols[i % cols.length] }));
  for (const name of knightsFor(site, 8)) {
    if (out.length >= 8) break;
    if (out.some((k) => k.name === name) || tjGesperrt(name)) continue;
    out.push({ name, col: cols[out.length % cols.length], skill: Math.round(rand(0.3, 0.85) * 100) / 100 });
  }
  return out;
}
// Beim Gast: Ein neues Turnier kommt mit der Welt des Gastgebers, die Herolde rufen es auch hier aus
// (etwas später: die Uhr des Gastgebers geht der Welt zwar voraus, doch der Tag soll sicher schon nachgeholt sein)
function tjNews(tr) {
  const key = tr && !tr.done ? `${tr.site}|${tr.day}` : '';
  if (key !== tjNewsKey) { tjNewsKey = key; tjNewsAt = performance.now() + 1200; return; }
  if (!key || !tjNewsAt || performance.now() < tjNewsAt) return;
  tjNewsAt = 0;
  if (tr.day < G.s.day) return;
  const s = G.world.sites.find((x) => x.id === tr.site);
  if (s) log(heraldText(tr, s), 'gold');
}

// ---------------------------------------------------------------- Ankündigung
// Lage der Zelte und Grundflächen des Platzes (Schranke, Tribüne, Fahnen, Zelte) – render.js malt sie genau so
export function pavilionSpot(lx, ly, i) {
  const sd = i % 2 === 0 ? -1 : 1, row = Math.floor(i / 2);
  return { x: lx + sd * (8.4 + (row % 2) * 0.9), y: ly - 1.9 + row * 1.15 };
}
// In al-Andalus (art 'reiter') steht statt der Schranke der Pfahl mit der Zielscheibe (reiterspiele.js, RS_ZIEL)
export function tourneyRects(lx, ly, n = 8, art = 'tjost') {
  const r = [art === 'reiter' ? { x: lx + RS_ZIEL.dx, y: ly + RS_ZIEL.dy, wx: 0.3, wy: 0.3 } : { x: lx, y: ly, wx: 12.1, wy: 0.16 }, { x: lx, y: ly - 3, wx: 7.3, wy: 1.45 }];
  for (const sd of [-1, 1]) r.push({ x: lx + sd * 6.4, y: ly - 0.2, wx: 0.2, wy: 0.2 });
  for (let i = 0; i < n; i++) { const p = pavilionSpot(lx, ly, i); r.push({ x: p.x, y: p.y, wx: 0.9, wy: 0.9 }); }
  return r;
}
// Kern des Platzes, der frei sein muss: alle Teile mit etwas Abstand, die Reitbahnen und der Streifen für die Zuschauer
// hard: Teile und Reitbahnen; die übrigen (Abstand, Zuschauer) dürfen notfalls auf einem Weg oder Acker liegen
export function tourneyCore(lx, ly, n = 8) {
  const rs = tourneyRects(lx, ly, n), r = [];
  for (const q of rs) r.push({ x0: q.x - q.wx / 2, x1: q.x + q.wx / 2, y0: q.y - q.wy / 2, y1: q.y + q.wy / 2, hard: true });
  r.push({ x0: lx - 6.8, x1: lx + 6.8, y0: ly - 1.2, y1: ly + 1.2, hard: true });
  for (const q of rs) r.push({ x0: q.x - q.wx / 2 - 0.6, x1: q.x + q.wx / 2 + 0.6, y0: q.y - q.wy / 2 - 0.6, y1: q.y + q.wy / 2 + 0.6 });
  r.push({ x0: lx - 5.6, x1: lx + 5.6, y0: ly + 1.2, y1: ly + 3.3 });
  return r;
}

// weit: für ein selbst ausgerichtetes Turnier vor der eigenen Burg darf der Platz auch ein gutes Stück entfernt liegen
export function findLists(s, weit = false) {
  const W = G.world, N = W.N, M = W.M;
  const FL_TRIES = weit ? 1680 : 840, FL_HALF = FL_TRIES / 2, FL_RING = weit ? 42 : 21, FL_BOX = weit ? 90 : 60;
  const tileOk = (x, y, soft) => {
    if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) return false;
    const i = y * N + x, t = W.tiles[i];
    if (soft && (t === T.ROAD || t === T.FIELD) && !W.block[i]) return true;
    return t !== T.FOREST && t !== T.WATER && t !== T.BRIDGE && t !== T.ROAD && t !== T.FIELD && !W.block[i] && !(W.solid && W.solid[i]) && W.landId[i] === s.land;
  };
  // Was sonst noch steht: alle Gebäude (auch eingestürzte), Galgen, Lagerfeuer, Orte, Belagerungszelte
  const box = [];
  for (const b of W.buildings) if (Math.abs(b.x - s.x) < FL_BOX && Math.abs(b.y - s.y) < FL_BOX) box.push([b.x, b.y, (b.wx || 1) / 2 + 0.6, (b.wy || 1) / 2 + 0.6]);
  for (const o of W.sites) {
    if (Math.abs(o.x - s.x) > FL_BOX + 10 || Math.abs(o.y - s.y) > FL_BOX + 10) continue;
    const g = gallowsFor(o);
    if (g) box.push([g.x, g.y, 1.6, 1.6]);
    if (o !== s) { const R = Math.min(o.clear || 4, 6); box.push([o.x, o.y, R, R]); }
  }
  for (const c of W.camps || []) if (Math.abs(c.x - s.x) < FL_BOX) box.push([c.x, c.y, 2.4, 2.4]);
  for (const o of W.pois || []) if (o.x !== undefined && Math.abs(o.x - s.x) < FL_BOX) box.push([o.x, o.y, 2.5, 2.5]);
  const sg = G.siege;
  if (sg && sg.tents) for (const t of sg.tents) box.push([t.x, t.y, 1, 1]);
  const CN = W.CN;
  let best = null;
  for (let k = 0; k < FL_TRIES; k++) {
    // erste Runde streng, zweite: Weg oder Acker nur unter Zuschauern und im Abstand, nie unter Bauten und Bahnen
    const relax = k >= FL_HALF;
    if (relax && best) break;
    const a = (k * 2.399) % (Math.PI * 2), r = (s.clear || 7) + 4 + ((k % FL_HALF) % FL_RING) * 1.3;
    const lx = Math.round(s.x + Math.cos(a) * r) + 0.5, ly = Math.round(s.y + Math.sin(a) * r) + 0.5;
    const core = tourneyCore(lx, ly);
    let ok = true, lo = Infinity, hi = -Infinity;
    for (const q of core) {
      for (let y = Math.floor(q.y0); y < q.y1 && ok; y++) for (let x = Math.floor(q.x0); x < q.x1; x++) {
        if (!tileOk(x, y, relax && !q.hard && !core.some((h) => h.hard && x + 1 > h.x0 && x < h.x1 && y + 1 > h.y0 && y < h.y1))) { ok = false; break; }
        const h = W.vh[y * M + x]; lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      if (!ok) break;
    }
    if (!ok || hi - lo > 18) continue;
    if (box.some(([x, y, rx, ry]) => core.some((q) => x + rx > q.x0 && x - rx < q.x1 && y + ry > q.y0 && y - ry < q.y1))) continue;
    // Bäume, Büsche und Felsen im Kern: möglichst keine
    let n = 0;
    for (let cy = Math.floor((ly - 5) / CHUNK); cy <= Math.floor((ly + 4) / CHUNK); cy++) for (let cx = Math.floor((lx - 11) / CHUNK); cx <= Math.floor((lx + 11) / CHUNK); cx++) {
      const list = cx >= 0 && cy >= 0 && cx < CN && cy < CN ? chunkObjs(W, cy * CN + cx) : null;
      if (list) for (const o of list) if (core.some((q) => o.x > q.x0 && o.x < q.x1 && o.y > q.y0 && o.y < q.y1)) n++;
    }
    const score = n * 1.2 + (hi - lo) * 0.15 + r * 0.14;
    if (!best || score < best.score) best = { lx, ly, score };
  }
  return best ? { lx: best.lx, ly: best.ly } : null;
}

// Schranke, Tribüne und Zelte als Hindernisse, solange sie stehen (am Vortag und am Turniertag)
function syncObstacles() {
  const W = G.world, L = tourneyLayout();
  const sig = L ? `${L.lx}|${L.ly}|${L.knights.length}|${L.art}` : '';
  if (W._tourSig === sig) return;
  W._tourSig = sig;
  setTempObstacles(W, 'turnier', L ? tourneyRects(L.lx, L.ly, L.knights.length, L.art) : null);
}

function announce() {
  // Im Mehrspieler rufen die Herolde in der Gegend irgendeines Helden aus
  const p = pick(tjHeroes()), land = landAt(G.world, p.x, p.y);
  let cand = G.world.sites.filter((s) => HOST_TYPES[s.type] && s.land === land && !isBlighted(s) && !ortBelagert(s) && Math.hypot(s.x - p.x, s.y - p.y) > 12 && Math.hypot(s.x - p.x, s.y - p.y) < 130 * MAP_K);
  if (!cand.length) return;
  if (!G.s.flags.tourneys) { const ashby = cand.find((s) => s.id === 'ashby'); if (ashby) cand = [ashby]; }
  for (let tries = 0; tries < 6; tries++) {
    const s = pick(cand);
    const lists = findLists(s);
    if (!lists) continue;
    const day = G.s.day + randInt(3, 5);
    const big = s.type === 'stadt' ? 1.5 : s.type === 'burg' ? 1.2 : 1;
    G.s.tourney = {
      site: s.id, day, lx: lists.lx, ly: lists.ly, prize: Math.round(randInt(140, 220) * big / 10) * 10, fee: Math.round(randInt(20, 35) * big),
      knights: tjListe(s, day, s.type === 'stadt' ? 4 : 3), joined: false, done: false, art: rsArt(s),
    };
    G.s.flags.tourneys = (G.s.flags.tourneys || 0) + 1;
    log(heraldText(G.s.tourney, s), 'gold');
    if (G.mp) mpWorldSoon();
    return;
  }
}

// Testmodus: Turnier beim nächsten Ort, heute ab der zehnten Stunde, du stehst schon an den Schranken
export function cheatTourney() {
  const p = G.s.player, land = landAt(G.world, p.x, p.y);
  const h = hourOf();
  if (h > 9.6) passHours(24 - h + 9.6);
  else passHours(9.6 - h);
  const cand = G.world.sites.filter((s) => HOST_TYPES[s.type] && s.land === land && !isBlighted(s)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  for (const s of cand.slice(0, 8)) {
    const lists = findLists(s);
    if (!lists) continue;
    if (G.tour) endTour();
    G.s.tourney = {
      site: s.id, day: G.s.day, lx: lists.lx, ly: lists.ly, prize: 200, fee: 25,
      knights: tjListe(s, G.s.day, 3), joined: false, done: false, art: rsArt(s),
    };
    p.x = lists.lx + 1; p.y = lists.ly + 3.2; p.path = null;
    for (const c of partyMembers()) { c.x = p.x + 0.6; c.y = p.y + 0.4; }
    G.cam.x = isoX(p.x, p.y); G.cam.y = isoY(p.x, p.y) - 12;
    log(`Testmodus: Heute zur zehnten Stunde ist ${tjReiter(G.s.tourney) ? 'Reiterspiel' : 'Turnier'} vor ${s.name}. Melde dich in ${s.name} (E) oder beim Herold an den Schranken an, oder schau zu.`, 'gold');
    if (G.mp) mpWorldSoon();
    return true;
  }
  log('Kein Ort für ein Turnier in der Nähe.', 'bad');
  return false;
}

export function dailyTourney() {
  const tr = G.s.tourney;
  // F5: Kommt ein Feind vor den Ort, rufen die Herolde das Turnier ab
  if (tr && !tr.done && G.s.day <= tr.day && !(G.tour && G.tour.stage !== 'warten') && ortBelagert(tr.site)) {
    const s = G.world.sites.find((x) => x.id === tr.site), name = s ? s.name : 'dem Ort';
    const text = `Die Herolde rufen ab: ${tjReiter(tr) ? 'Die Reiterspiele' : 'Das Turnier'} vor ${name} ${tjReiter(tr) ? 'fallen' : 'fällt'} aus. Ein feindliches Heer liegt vor den Mauern.`;
    if (tr.joined && !G.mp) { G.s.gold += tourneyFee(tr); log(`${text} Dein Startgeld (${tourneyFee(tr)} Gold) bekommst du zurück.`, 'info'); }
    else log(text, 'info');
    if (G.mp) mpBroadcast('turnier-ab', { text });
    if (G.s.hostedTourney && G.s.hostedTourney.site === tr.site) G.s.hostedTourney = null;
    tr.done = true; tr.abgesagt = true;
    G.s.tourney = null;
    endTour();
    if (G.mp) mpWorldSoon();
    return;
  }
  if (tr && G.s.day > tr.day) {
    // F13: Ein laufendes Turnier (Tjost, Reiterspiele, Siegerehrung) endet nicht mit dem Tageswechsel
    if (G.tour && G.tour.stage !== 'warten') return;
    if (!tr.done) finishUnseen(tr);
    G.s.tourney = null;
    G.s.lastTourney = G.s.day;
    endTour();
  }
  // Kleine Kampagne: In der Lehrzeit rufen die Herolde erst aus, wenn Robert Locksley dir zum Turnier geraten hat (kampagne.js)
  if (G.kampagneTurnierSperre && G.kampagneTurnierSperre()) return;
  if (!G.s.tourney && G.s.day >= 3 && G.s.day - (G.s.lastTourney || 0) >= 5 && Math.random() < 0.3) announce();
}
// Kleine Kampagne: Die Herolde rufen gleich ein Turnier aus (in der Nähe des Helden); wahr, wenn eines ansteht
// lehr: das Turnier der Lehrzeit (W40). Robert hat versprochen, die Herren seien nur Strohpuppen auf Pferden: Es reiten
// junge, unerfahrene Ritter, das goldene Feld ist breiter, der Anlauf ruhiger, und du sitzt fester im Sattel.
export function turnierAusrufen(lehr = false) {
  if (!G.s.tourney) announce();
  const tr = G.s.tourney;
  if (lehr && tr && !tr.done && !G.mp && !tr.lehr) {
    tr.lehr = true;
    for (const k of tr.knights) if (!tjHuman(k)) k.skill = Math.min(k.skill ?? 0.5, Math.round(rand(0.12, 0.3) * 100) / 100);
    if (G.tour && G.tour.stage === 'warten') endTour();
  }
  return !!(tr && !tr.done);
}
// Läuft das Turnier der Lehrzeit? (nur im Einzelspiel)
export function tjLehr(t) { return !G.mp && !!(t && t.tr && t.tr.lehr); }
const TJ_LEHR_ZONE = 1.9, TJ_LEHR_TEMPO = 1.3, TJ_LEHR_SITZ = 0.35;

// Ohne dich: Die Gänge werden ausgewürfelt, nach Können gewichtet; die Herren gewinnen und verlieren Ehre (fehden.js)
function finishUnseen(tr) {
  const s = G.world.sites.find((x) => x.id === tr.site);
  if (tourneyJoined(tr)) { log(`Du bist nicht zu${tjReiter(tr) ? ' den Reiterspielen' : 'm Turnier'} in ${s.name} erschienen. Das Startgeld ist verfallen.`, 'bad'); }
  let runde = tr.knights.filter((k) => !tjHuman(k)).sort(() => Math.random() - 0.5);
  while (runde.length > 1) {
    const next = [];
    for (let i = 0; i + 1 < runde.length; i += 2) {
      const a = runde[i], b = runde[i + 1], aw = a.skill + Math.random() * 0.5 > b.skill + Math.random() * 0.5;
      const win = aw ? a : b, lose = aw ? b : a;
      if (G.herrenTurnierGang) G.herrenTurnierGang(win, lose, Math.random() < 0.3);
      next.push(win);
    }
    if (runde.length % 2) next.push(runde[runde.length - 1]);
    runde = next;
  }
  const w = runde[0] || tr.knights[0];
  if (G.herrenTurnierSieger) G.herrenTurnierSieger(w);
  const p = G.s.player;
  if (Math.hypot(s.x - p.x, s.y - p.y) < 120 * MAP_K) log(`${w.name} hat ${tjReiter(tr) ? 'die Reiterspiele' : 'das Turnier'} von ${s.name} gewonnen, heißt es.`);
  tr.done = true;
}

// ---------------------------------------------------------------- Anmelden
export function tourneyAt(site) { const tr = G.s.tourney; return tr && tr.site === site.id && !tr.done ? tr : null; }
export function tourneyJoined(tr) { return G.mp ? tr.knights.some(tjMe) : !!tr.joined; }
export function tourneyIsMe(k) { return tjMe(k); }
export function tourneyPending() { return performance.now() - tjPend < 6000; }
// Wer das Turnier selbst ausrichtet, reitet ohne Startgeld
export function tourneyFee(tr) { const h = G.s.hostedTourney; return h && h.site === tr.site && h.day === tr.day ? 0 : tr.fee; }
export function canJoin(tr) { return !!G.s.player.eq.pferd && !tourneySperre() && !tourneyJoined(tr) && !tourneyPending() && G.s.gold >= tourneyFee(tr) && !(G.tour && G.tour.stage !== 'warten'); }
export function joinTourney() {
  const tr = G.s.tourney;
  if (!tr || !canJoin(tr)) return false;
  const told = tjReiter(tr) ? `Du trägst dich in die Liste der Reiterspiele ein. Sei am Tag ${tr.day} ab der zehnten Stunde auf dem Platz.` : `Du trägst dich in die Turnierliste ein. Sei am Tag ${tr.day} ab der zehnten Stunde bei den Schranken.`;
  if (G.mp) {
    // Die Liste führt der Gastgeber: Er trägt dich ein, das Startgeld zahlst du, wenn er zusagt
    tjPend = performance.now();
    mpCommand('turnierMelden', { site: tr.site, day: tr.day, name: G.s.player.name, col: playerColor() }, (r) => {
      tjPend = 0;
      if (!r || !r.ok) { log((r && r.msg) || 'Die Herolde tragen dich nicht mehr ein.', 'bad'); return; }
      G.s.gold -= tourneyFee(tr);
      const cur = G.s.tourney;
      if (cur && cur.site === tr.site && cur.day === tr.day && Array.isArray(r.knights)) cur.knights = r.knights;
      log(told, 'good');
    });
    return true;
  }
  G.s.gold -= tourneyFee(tr);
  tr.joined = true;
  tjEnlist(tr, { name: G.s.player.name, col: playerColor(), player: true, skill: 0 });
  log(told, 'good');
  if (G.tour) { endTour(); }
  return true;
}

// ---------------------------------------------------------------- Herold am Turnierplatz
// Vom Ausrufen bis zur Krönung steht ein Herold bei den Schranken, solange du in der Nähe bist. Bei ihm trägst du dich
// ein und zahlst das Startgeld, ohne erst in den Ort zu gehen; bis zum ersten Lanzengang nimmt er Namen an. Er ruft das
// Turnier aus, wenn du vorbeikommst. Jeder Spieler hat seinen eigenen (nur Schmuck und Ansprechpartner, nicht gespeichert).
let tjHerold = null;
const HEROLD_NAH = 60, HEROLD_HOER = 22;
function heroldSpot(tr) {
  for (const [dx, dy] of [[-4.6, 1.7], [4.6, 1.7], [0, 2.4], [-9.6, 2.8], [9.6, 2.8], [0, -5.2]]) {
    const x = tr.lx + dx, y = tr.ly + dy;
    if (isWalkable(G.world, x, y)) return { x, y };
  }
  return { x: tr.lx, y: tr.ly + 2.4 };
}
function heroldWeg() {
  if (!tjHerold) return;
  const v = tjHerold;
  tjHerold = null;
  G.extras = (G.extras || []).filter((u) => u !== v);
  rebuildUnits();
}
function heroldWann(tr) { return tr.day === G.s.day ? 'heute' : tr.day === G.s.day + 1 ? 'morgen' : `am Tag ${tr.day}`; }
function heroldRuf(tr) {
  const s = G.world.sites.find((x) => x.id === tr.site), fee = tourneyFee(tr);
  if (tjReiter(tr)) {
    if (G.tour && G.tour.stage !== 'warten') return pick(['Macht die Bahn frei!', 'Ehre dem Geschickten!', 'Seht, wie die Rohre fliegen!']);
    return pick([
      `Hört, hört! Reiterspiele ${heroldWann(tr)} vor ${s ? s.name : 'den Toren'}!`,
      `${tr.prize} Gold für den besten Reiter! Wer reitet mit?`,
      fee ? `Startgeld ${fee} Gold. Tragt Euch bei mir ein!` : 'Wer den Rohrspeer werfen will, trage sich bei mir ein!',
    ]);
  }
  if (G.tour && G.tour.stage !== 'warten') return pick(['Haltet die Schranken frei!', 'Ehre dem Tapferen!', 'Seht, wie die Lanzen splittern!']);
  return pick([
    `Hört, hört! Turnier ${heroldWann(tr)} vor ${s ? s.name : 'den Toren'}!`,
    `${tr.prize} Gold für den Sieger! Wer reitet mit?`,
    fee ? `Startgeld ${fee} Gold. Tragt Euch bei mir ein!` : 'Wer eine Lanze führen will, trage sich bei mir ein!',
  ]);
}
function updateHerold(tr, dt) {
  const p = G.s.player;
  if (!tr || tr.done || Math.hypot(tr.lx - p.x, tr.ly - p.y) > HEROLD_NAH) { heroldWeg(); return; }
  const key = `${tr.site}:${tr.day}`;
  if (tjHerold && tjHerold.heroldKey !== key) heroldWeg();
  if (!tjHerold) {
    const s = G.world.sites.find((x) => x.id === tr.site);
    if (!s) return;
    const v = makeVillager(s, 'buerger');
    // Wappenrock in den Farben des Herrn, dem der Ort gehört
    v.female = false; v.scarf = null; v.small = false;
    v.tunic = (FACTIONS[s.faction] && FACTIONS[s.faction].color) || '#7a2a1f';
    v.cap = '#2a1e14';
    v.role = 'herold'; v.herold = true; v.heroldKey = key; v.name = 'Herold'; v.noSep = true; v.task = null;
    const sp = heroldSpot(tr);
    v.x = sp.x; v.y = sp.y;
    faceDir(v, tr.lx - v.x, tr.ly - v.y);
    v.rufT = rand(1, 4);
    tjHerold = v;
  }
  if (!(G.extras || []).includes(tjHerold)) { G.extras = [...(G.extras || []), tjHerold]; rebuildUnits(); }
  const v = tjHerold;
  v.moving = false; v.path = null;
  if (v.say) { v.say.t += dt; if (v.say.t >= v.say.dur) v.say = null; }
  else if ((v.rufT -= dt) <= 0) {
    v.rufT = rand(14, 24);
    if (Math.hypot(v.x - p.x, v.y - p.y) < HEROLD_HOER) v.say = { text: heroldRuf(tr), t: 0, dur: 4.5 };
  }
}
// Der Held spricht den Herold an (main.js, Klick auf ihn). frage(text, knopf, ja) ist der Bestätigungsdialog.
export function heroldAnsprechen(frage) {
  const tr = G.s.tourney, v = tjHerold, p = G.s.player;
  if (!tr || tr.done || !v) return false;
  const sag = (text) => { v.say = { text, t: 0, dur: 4.5 }; v.rufT = rand(14, 24); };
  const s = G.world.sites.find((x) => x.id === tr.site), fee = tourneyFee(tr);
  faceDir(v, p.x - v.x, p.y - v.y);
  if (tourneyJoined(tr)) { sag(`Euer Name steht in der Liste, Herr. ${heroldWann(tr) === 'heute' ? 'Heute' : heroldWann(tr)[0].toUpperCase() + heroldWann(tr).slice(1)} ab der zehnten Stunde!`); return true; }
  if (tourneyPending()) return true;
  if (G.tour && G.tour.stage !== 'warten') { sag('Die Liste ist geschlossen, Herr. Schaut zu und jubelt!'); log('Das Turnier hat schon begonnen, der Herold nimmt niemanden mehr auf.', 'bad'); return true; }
  const sp = tourneySperre();
  if (sp) { sag(`Euer Name ist gesperrt bis Tag ${sp.bis}, Herr. Wer ein Ross in den Schranken tötet, reitet Jahr und Tag nicht mit.`); log(`Der Herold weist dich ab: Du bist bis Tag ${sp.bis} von den Turnieren ausgeschlossen.`, 'bad'); return true; }
  if (!p.eq.pferd) { sag(tjReiter(tr) ? 'Ohne Pferd keine Reiterspiele, Herr!' : 'Ohne Ross kein Tjost, Herr!'); log(tjReiter(tr) ? 'Der Herold schickt dich fort: Ohne Pferd kannst du nicht mitreiten.' : 'Der Herold schickt dich fort: Ohne Pferd kannst du nicht tjosten.', 'bad'); return true; }
  if (G.s.gold < fee) { sag(`Das Startgeld beträgt ${fee} Gold, Herr.`); log(`Dir fehlt das Startgeld von ${fee} Gold.`, 'bad'); return true; }
  const was = tjReiter(tr) ? `Reiterspiele ${heroldWann(tr)}, acht Reiter: erst der Zielwurf im Galopp, dann das Rohrspeerspiel in zwei Gruppen. Dem besten Reiter winken ${tr.prize} Gold.` : `Turnier ${heroldWann(tr)}, acht Ritter, drei Runden. Dem Sieger winken ${tr.prize} Gold.`;
  const text = `Der Herold von ${s ? s.name : 'den Schranken'}: „${was} ${fee ? `Das Startgeld beträgt ${fee} Gold.` : 'Ihr richtet aus, Ihr reitet ohne Startgeld.'} Soll ich Euren Namen in die Liste schreiben?“`;
  frage(text, fee ? `Eintragen (${fee} Gold)` : 'Eintragen', () => {
    if (joinTourney()) sag(G.mp ? 'Ich schreibe Euch ein …' : `Gott mit Euch, ${p.name}! Seid zur zehnten Stunde hier.`);
  });
  return true;
}
export function istHerold(u) { return !!u && u === tjHerold; }
// ---------------------------------------------------------------- Selbst ausrichten
// Ein Herr ruft vor seiner Burg ein Turnier aus: Preisgeld und Ausrichtung (Schranken, Tribüne, Zelte, Speisen) zahlt
// er vorab, die Startgelder der Ritter bekommt er; die Herren der Gegend reiten mit. Am Ende gibt es Ruhm und Ansehen,
// ob er selbst mitreitet oder nur zusieht. Die Liste führt im Mehrspieler der Gastgeber (turnierAusrichten).
export const TJ_AUSRICHTEN = {
  klein: { name: 'Kleines Turnier', prize: 150, cost: 80, fee: 20, renown: 6, rep: 2, days: 4, herren: 2 },
  gross: { name: 'Großes Turnier', prize: 400, cost: 220, fee: 40, renown: 14, rep: 4, days: 6, herren: 4 },
};
const TJ_PAUSE = 20;          // so viele Tage, bis man wieder ausrichten kann
// Es gibt immer nur ein Turnier zugleich (im Mehrspieler eines für alle). Eines, das die Herolde von sich aus
// ausgerufen haben und für das sich noch kein Mensch eingetragen hat, fällt aus, wenn ein Herr selbst eines ausrichtet:
// sonst sperrte ein Turnier irgendwo bei einem anderen Spieler (England) das Ausrichten in ganz Europa.
export function tourneyWeicht(tr) { return !!tr && !tr.done && !tr.host && !tr.knights.some(tjHuman); }
export function tourneyErsetztText() {
  const tr = G.s.tourney;
  if (!tourneyWeicht(tr)) return '';
  const s = G.world.sites.find((x) => x.id === tr.site);
  return `Das Turnier, das die Herolde für Tag ${tr.day} in ${s ? s.name : 'der Ferne'} ausgerufen haben, fällt dafür aus.`;
}
export function hostTourneyBlock(size) {
  const cfg = TJ_AUSRICHTEN[size], tr = G.s.tourney;
  if (!cfg) return 'Unbekannte Größe.';
  if (G.kampagneTurnierSperre && G.kampagneTurnierSperre()) return 'In der Lehrzeit gibt es noch keine Turniere. Sie kommen später in der Kampagne.';
  if (G.s.gold < cfg.prize + cfg.cost) return `Dafür fehlen dir ${cfg.prize + cfg.cost - G.s.gold} Gold.`;
  if (G.s.hostTourneyDay && G.s.day - G.s.hostTourneyDay < TJ_PAUSE) return `Dein letztes Turnier ist erst ${G.s.day - G.s.hostTourneyDay} Tage her. Ab Tag ${G.s.hostTourneyDay + TJ_PAUSE} kannst du wieder eines ausrufen.`;
  if (tr && !tr.done && !tourneyWeicht(tr)) {
    const s = G.world.sites.find((x) => x.id === tr.site);
    return `Es ist schon ein Turnier ausgerufen (${s ? s.name : '?'}, Tag ${tr.day}). Warte, bis es vorbei ist.`;
  }
  return '';
}
// Die Ritter: Herren der Gegend (herren.js), dazu Ritter aus den Orten ringsum
function tjHostKnights(site, cfg, day) {
  return tjListe(site, day, cfg.herren, 500);
}
// Beim Gastgeber (oder im Einzelspiel): das Turnier anlegen
export function tourneyHost(seat, a) {
  const cfg = TJ_AUSRICHTEN[a && a.size];
  const site = cfg && G.world.sites.find((x) => x.id === a.site);
  if (!site) return { ok: false, msg: 'Diesen Ort gibt es nicht.' };
  if (ortBelagert(site)) return { ok: false, msg: `${site.name} wird belagert. Solange der Feind vor den Mauern liegt, kommt kein Ritter zum Turnier.` };
  const tr = G.s.tourney;
  if (tr && !tr.done && !tourneyWeicht(tr)) {
    const s = G.world.sites.find((x) => x.id === tr.site);
    return { ok: false, msg: `Es ist schon ein Turnier ausgerufen (${s ? s.name : '?'}, Tag ${tr.day}), und es sind schon Ritter von euch eingetragen. Warte, bis es vorbei ist.` };
  }
  const lists = findLists(site, true);
  if (!lists) return { ok: false, msg: `Vor ${site.name} ist kein ebener, freier Platz für Schranken und Tribüne.` };
  if (tourneyWeicht(tr)) {
    const alt = G.world.sites.find((x) => x.id === tr.site), text = `Die Herolde rufen ab: Das Turnier in ${alt ? alt.name : 'der Ferne'} (Tag ${tr.day}) fällt aus, ${typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 40) : 'ein Herr'} richtet selbst eines aus.`;
    log(text, 'info');
    if (G.mp) mpBroadcast('turnier-ab', { text });
  }
  if (G.tour) endTour();
  const name = typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 40) : 'Ein Herr';
  G.s.tourney = {
    site: site.id, day: G.s.day + cfg.days, lx: lists.lx, ly: lists.ly, prize: cfg.prize, fee: cfg.fee,
    knights: tjHostKnights(site, cfg, G.s.day + cfg.days), joined: false, done: false, host: { seat: seat || 'solo', name, size: a.size }, art: rsArt(site),
  };
  G.s.flags.tourneys = (G.s.flags.tourneys || 0) + 1;
  if (G.mp) mpWorldSoon();
  return { ok: true, day: G.s.tourney.day };
}
export function hostTourney(size) {
  const why = hostTourneyBlock(size);
  if (why) { log(why, 'bad'); return false; }
  const cfg = TJ_AUSRICHTEN[size], site = G.homeSeat ? G.homeSeat() : null;
  if (!site) { log('Ohne eigene Burg kannst du kein Turnier ausrichten.', 'bad'); return false; }
  const args = { size, site: site.id, name: G.s.player.name };
  const done = (r) => {
    if (!r || !r.ok) { log((r && r.msg) || 'Die Herolde rufen kein Turnier aus.', 'bad'); return; }
    G.s.gold -= cfg.prize + cfg.cost;
    G.s.hostTourneyDay = G.s.day;
    G.s.hostedTourney = { site: site.id, day: r.day, size };
    log(`Deine Herolde reiten aus: In ${r.day - G.s.day} Tagen (Tag ${r.day}) hältst du vor ${site.name} ein ${cfg.name.replace(/^\S+ /, (w) => w.toLowerCase())}. Preis ${cfg.prize} Gold, Startgeld ${cfg.fee} Gold. Du kannst selbst mitreiten (E an der Burg) oder zusehen.`, 'gold');
  };
  if (G.mp) {
    let fertig = false;
    mpCommand('turnierAusrichten', args, (r) => { fertig = true; done(r); });
    setTimeout(() => { if (!fertig) log('Vom Gastgeber kommt noch keine Antwort auf dein Turnier. Die Herolde warten; versuch es gleich noch einmal, wenn nichts geschieht.', 'bad'); }, 8000);
    return true;
  }
  done(tourneyHost('solo', args));
  return true;
}
// Nach dem Turnier (am Morgen danach, vor dailyTourney): Der Ausrichter bekommt die Startgelder, Ruhm und Ansehen.
// Jeder Spieler führt sein eigenes Turnier (G.s.hostedTourney), auch der Gast, bei dem die Liste nur gespiegelt ist.
export function dailyHostedTourney() {
  const h = G.s.hostedTourney;
  if (!h || G.s.day <= h.day) return;
  G.s.hostedTourney = null;
  const cfg = TJ_AUSRICHTEN[h.size] || TJ_AUSRICHTEN.klein;
  const tr = G.s.tourney;
  const riders = tr && tr.site === h.site && tr.day === h.day ? tr.knights.filter((k) => !tjHuman(k)).length : 7;
  const s = G.world.sites.find((x) => x.id === h.site);
  const fees = riders * cfg.fee;
  G.s.gold += fees;
  addRenown(cfg.renown);
  const fac = s && s.faction && FACTIONS[s.faction] ? s.faction : null;
  if (fac) changeRep(fac, cfg.rep);
  log(`Dein Turnier ist vorüber. Man spricht im ganzen Land davon (Ruhm +${cfg.renown}${fac ? `, Ansehen bei ${FACTIONS[fac].short} +${cfg.rep}` : ''}). Die Startgelder bringen ${fees} Gold.`, 'gold');
}

// Der schwächste Ritter tritt für den Neuen zurück (nie ein Spieler). Wer sich zuletzt einträgt, steht vorn: Zwei
// Spieler, die sich für dasselbe Turnier melden, reiten in der ersten Runde gegeneinander.
function tjEnlist(tr, k) {
  let weak = -1;
  tr.knights.forEach((o, i) => { if (!tjHuman(o) && (weak < 0 || o.skill < tr.knights[weak].skill)) weak = i; });
  if (weak < 0) return false;
  tr.knights.splice(weak, 1);
  tr.knights.unshift(k);
  return true;
}
// Beim Gastgeber: ein Spieler (auch er selbst) meldet sich an
export function tourneyEnlist(seat, a) {
  const tr = G.s.tourney;
  if (!tr || tr.done || !a || tr.site !== a.site || tr.day !== a.day) return { ok: false, msg: 'Dieses Turnier gibt es nicht mehr.' };
  if (!seat) return { ok: false };
  if (tr.knights.some((k) => k.seat === seat)) return { ok: false, msg: 'Du stehst schon in der Turnierliste.' };
  if (G.tour && G.tour.stage !== 'warten') return { ok: false, msg: 'Das Turnier hat schon begonnen. Die Herolde nehmen niemanden mehr auf.' };
  const name = typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 40) : 'Ein fremder Ritter';
  const col = /^#[0-9a-f]{6}$/i.test(a.col || '') ? a.col : '#2c4f86';
  if (!tjEnlist(tr, { name, col, seat, skill: 0 })) return { ok: false, msg: 'Die Turnierliste ist voll.' };
  if (seat !== tjSeat()) log(`${name} trägt sich in die Turnierliste ein.`);
  if (G.tour) endTour();
  mpWorldSoon();
  return { ok: true, knights: tr.knights };
}

// ---------------------------------------------------------------- Ablauf am Turniertag
// G.tour lebt nur, solange du in der Nähe bist, und wird nicht gespeichert.
function setupTour(tr) {
  const s = G.world.sites.find((x) => x.id === tr.site);
  const mirror = !tjHost();
  const t = { tr, site: s, lx: tr.lx, ly: tr.ly, stage: 'warten', t: 0, knights: [], spectators: [], match: null, queue: [], round: 0, lock: false, aim: null, cheer: 0,
    mirror, sig: tjSig(tr), snapT: 0, seen: new Set(), art: tourneyArt(tr), rs: null };
  // Ritter an ihren Zelten. me: dein Held; human: ein Spieler (du oder ein Mitspieler, der mit seinem eigenen Helden
  // reitet; fehlt der gerade, steht ein unsichtbarer Platzhalter an seinem Zelt)
  tr.knights.forEach((k, i) => {
    let u, stand = null;
    const me = tjMe(k), human = tjHuman(k);
    if (me) u = G.s.player;
    else if (human) {
      const tent = tentSpot(t, i);
      stand = { x: tent.x, y: tent.y, stand: true, st: {}, eq: {}, level: 1 };
      u = tjRemote(k.seat) || stand;
    } else if (t.art === 'reiter') {
      // Andalusische Reiter: Kaftan und Turbanhelm (render.js, TROOP_REGION), Lederschild, Rohrspeere, leichte Pferde, kein Wappen
      u = makeUnit({ kind: 'npc', cls: 'ritter', name: k.name, level: 3 + Math.round(k.skill * 6), eq: { waffe: 'wurfspeer', ruestung: k.herr ? 'kettenhemd' : 'lederwams', schild: 'rundschild', pferd: 'renner' }, x: 0, y: 0 });
      u.tt = 'andalus_reiter'; u.lookObj = { tunic: k.col, trim: '#e8d9a8' };
      u.mounted = true; u.noSep = true; u.tourney = true;
    } else {
      u = makeUnit({ kind: 'npc', cls: 'ritter', name: k.name, level: 3 + Math.round(k.skill * 6), eq: { waffe: 'langschwert', ruestung: 'kettenruestung', schild: 'wappenschild', pferd: 'schlachtross' }, x: 0, y: 0 });
      u.lookObj = { tunic: k.col, trim: '#e8d9a8' };
      // Ein Wappen für jeden Ritter (aus seinem Namen), das seine Schabracke trägt
      const ids = Object.keys(CHARGES), hsh = [...k.name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
      if (k.arms && k.arms.field) u.arms = k.arms;
      else if (/^#[0-9a-f]{6}$/i.test(k.col || '')) u.arms = { field: k.col, metal: hsh % 2 ? 'gold' : 'silber', charge: ids[hsh % ids.length] };
      u.mounted = true; u.noSep = true; u.tourney = true;
    }
    const tent = tentSpot(t, i);
    if (!human) { u.x = tent.x; u.y = tent.y; faceDir(u, t.lx - tent.x, 0); }
    t.knights.push({ ...k, u, me, human, stand, i, out: false, tent });
  });
  G.extras = t.knights.filter((k) => !k.human).map((k) => k.u);
  if (tjHerold) G.extras.push(tjHerold);
  G.tour = t;
  // Beim Gast schauen die Bewohner des Gastgebers zu (mpdorf.js); wer später kommt, übernimmt gleich dessen letzten Stand
  if (mirror) {
    rebuildUnits();
    if (t.art === 'reiter') rsSpaet(t);
    else if (tjLastSnap && tjLastSnap.s === t.sig && performance.now() - tjLastSnap.at < 3000) applySnap(t, tjLastSnap);
    return;
  }
  // Zuschauer vor der Tribüne und an den Seiten
  const n = (G.fpsAvg || 60) >= 40 ? 26 : 14;
  const roles = ['buerger', 'bauer', 'magd', 'buerger', 'kind', 'baeuerin', 'haendler', 'handwerker'];
  for (let k = 0; k < n; k++) {
    // Bei den Reiterspielen stehen alle vorn: An den Seiten sammeln sich die Gruppen
    const front = t.art === 'reiter' || k % 3 !== 2;
    const spot = front ? { x: t.lx - 5 + rand(0, 10), y: t.ly + 1.9 + rand(0, 1.3) } : { x: t.lx + (k % 2 ? -1 : 1) * rand(5.6, 7.5), y: t.ly + rand(-0.6, 2.2) };
    if (!isWalkable(G.world, spot.x, spot.y)) continue;
    const v = makeVillager(s, roles[k % roles.length]);
    v.x = spot.x + rand(-2, 2); v.y = spot.y + rand(1, 3);
    v.spectator = spot; v.noSep = true;
    G.peasants.push(v);
    t.spectators.push(v);
  }
  rebuildUnits();
}

function tentSpot(t, i) {
  const side = i % 2 === 0 ? -1 : 1, row = Math.floor(i / 2);
  return { x: t.lx + side * (7.6 + (row % 2) * 0.9), y: t.ly - 1.6 + row * 1.15 };
}

export function endTour() {
  const t = G.tour;
  if (!t) return;
  G.peasants = G.peasants.filter((v) => !v.spectator);
  // Ist das Turnier vorbei, geht auch der Herold
  if (!G.s.tourney || G.s.tourney.done) heroldWeg();
  G.extras = tjHerold ? [tjHerold] : [];
  const p = G.s.player;
  p.lance = false; p.lanceDown = false; p.lanceBroken = false;
  for (const k of t.knights) if (k.human && !k.me && k.u) { k.u.lance = false; k.u.lanceDown = false; k.u.lanceBroken = false; k.u.tjHold = 0; }
  G.tour = null;
  rebuildUnits();
}

export function updateTourney(dt) {
  syncObstacles();
  const tr = G.s.tourney, p = G.s.player;
  if (G.mp && !tjHost()) tjNews(tr);
  updateHerold(tr, dt);
  if (!tr || tr.done) { if (G.tour) endTour(); return; }
  // Ein Eintrag aus dem Einzelspiel (player) gehört im Mehrspieler dem Gastgeber
  if (G.mp && tjHost() && tjSeat()) for (const k of tr.knights) if (k.player) { delete k.player; k.seat = tjSeat(); mpWorldSoon(); }
  // Der Gastgeber führt das Turnier, solange irgendein Held in der Nähe ist; ein Gast spiegelt es, solange er selbst da ist
  const near = (tjHost() ? tjHeroes() : [p]).some((h) => Math.hypot(tr.lx - h.x, tr.ly - h.y) < 70);
  // Neue Liste (jemand hat sich eingetragen): Platz neu aufstellen
  if (G.tour && G.tour.sig !== tjSig(tr)) endTour();
  if (!G.tour) {
    if (G.s.day === tr.day && near && hourOf() >= 8 && hourOf() < 21) setupTour(tr);
    return;
  }
  const t = G.tour;
  if (!near) { endTour(); return; }
  t.mirror = !tjHost();
  t.t += dt;
  if (t.cheer > 0) t.cheer -= dt;
  // Mitspieler reiten mit ihren eigenen Helden: jedes Bild nachsehen, ob der Held (noch) da ist
  for (const k of t.knights) if (k.human && !k.me) k.u = tjRemote(k.seat) || k.stand;
  // Wer aus dem Sattel geworfen wurde, liegt eine Weile im Sand (render.js zeichnet ihn liegend)
  for (const k of t.knights) if (k.u.downT > 0) { k.u.downT -= dt; k.u.moving = false; k.u.run = false; if (k.u.downT <= 0) k.u.downT = 0; }
  for (const v of t.spectators) updateSpectator(v, t, dt);
  // Der Gastgeber schickt jede Sekunde den ganzen Stand
  if (!t.mirror && G.mp) { t.snapT += dt; if (t.snapT >= 1) { t.snapT = 0; const sn = t.art === 'reiter' ? rsSnap(t) : snapOf(t); if (sn) tjSend(t, sn); } }
  if (t.stage === 'warten') {
    for (const k of t.knights) if (!k.human) idleKnight(k, dt);
    if (!t.mirror && hourOf() >= 10) { if (t.art === 'reiter') rsBegin(t); else { beginJoust(t); tjSend(t, { e: 'los' }); } }
    return;
  }
  if (t.art === 'reiter' && t.stage === 'spiel') { rsUpdate(t, dt); return; }
  if (t.stage === 'tjost') {
    for (const k of t.knights) if (!k.human && (!t.match || (t.match.a !== k && t.match.b !== k))) idleKnight(k, dt);
    if (!t.match) {
      if (t.mirror) return;
      if (t.pauseT > 0) { t.pauseT -= dt; return; }
      if (!t.queue.length) {
        const alive = t.knights.filter((k) => !k.out);
        if (alive.length <= 1) { crown(t, alive[0]); return; }
        t.round++;
        t.queue = pairs(alive);
      }
      startMatch(t, t.queue.shift());
      return;
    }
    updateMatch(t, t.match, dt);
    return;
  }
  if (t.stage === 'ende') {
    for (const k of t.knights) if (!k.human) idleKnight(k, dt);
    if (!t.mirror && t.t > 30) { tr.done = true; endTour(); if (G.mp) mpWorldSoon(); }
  }
}

function beginJoust(t) {
  t.stage = 'tjost'; t.t = 0;
  t.queue = pairs(t.knights);
  if (tjHear(t)) log(`Fanfaren! Das Turnier von ${t.site.name} beginnt. ${t.knights.length} Ritter reiten in die Schranken.`, 'gold');
  sfxAt('TUR-002', t.lx, t.ly, 1, 40);
  setTimeout(() => { if (G.tour === t) sfxAt('TUR-003', t.lx, t.ly, 0.9, 35); }, 2500);
  shout(t, ['Hurra!', 'Es geht los!', 'Seht nur die Banner!']);
}

function pairs(list) {
  const out = [];
  for (let i = 0; i + 1 < list.length; i += 2) out.push([list[i], list[i + 1]]);
  return out;
}

const ROUND_NAME = ['Erste Runde', 'Halbfinale', 'Finale'];
function startMatch(t, [a, b]) {
  // Ein Spieler, der nicht bei den Schranken ist, wenn der Herold ruft, verliert kampflos
  const absent = [a, b].find((k) => k.human && !tjPresent(t, k));
  if (absent) {
    const other = absent === a ? b : a;
    absent.out = true;
    kampflos(t, absent, other);
    tjSend(t, { e: 'kampflos', k: absent.i, o: other.i });
    return;
  }
  beginMatch(t, a, b, t.round);
  tjSend(t, { e: 'match', a: a.i, b: b.i, r: t.round });
}
export function tjPresent(t, k) {
  const u = k.me ? G.s.player : tjRemote(k.seat);
  return !!u && Math.hypot(u.x - t.lx, u.y - t.ly) <= 30;
}
function kampflos(t, k, other) {
  if (k.me) log(`Der Herold ruft deinen Namen, doch du bist nicht bei den Schranken. ${other.name} kommt kampflos weiter.`, 'bad');
  else if (t && tjHear(t, 40)) log(`Der Herold ruft ${k.name} auf, doch niemand reitet vor. ${other.name} kommt kampflos weiter.`);
}
// Ein Gang beginnt: bei allen gleich (beim Gast auf die Meldung des Gastgebers). Ein Gang mit einem Spieler läuft
// langsamer (m.human), damit er zielen kann.
function beginMatch(t, a, b, round) {
  const p = G.s.player, me = a.me || b.me;
  const m = { a, b, pass: 0, ptsA: 0, ptsB: 0, phase: 'aufstellen', t: 0, dirA: 1, me, human: a.human || b.human, q: {}, got: {} };
  t.match = m;
  const key = `${round}:${a.i}:${b.i}`, fresh = !t.seen.has(key);
  t.seen.add(key);
  if (me) {
    t.lock = true;
    p.path = null; p.attackTarget = null; p.huntTarget = null;
    p.mounted = true; p.lance = true; p.lanceDown = false; p.lanceBroken = false;
    const foe = a.me ? b : a;
    if (fresh) log(`${ROUND_NAME[Math.min(2, round)]}: Du gegen ${foe.name}. Senke die Lanze im richtigen Moment (Leertaste oder Klick)!`, 'gold');
    if (fresh && round === 0 && tjLehr(t)) {
      const tipp = 'Oswin: „Herr, schaut auf die Leiste unten! Die weiße Marke wandert nach rechts. Erst wenn sie im goldenen Feld steht, senkt Ihr die Lanze. Nicht zu früh!“';
      log(tipp, 'gold'); sprechZeile(tipp, 9);
    }
  } else if (fresh && tjHear(t) && (round === 2 || t.knights.filter((k) => !k.out).length === 2)) log(`Das Finale: ${a.name} gegen ${b.name}!`, 'gold');
  else if (fresh && tjHear(t) && a.human && b.human) log(`${ROUND_NAME[Math.min(2, round)]}: ${a.name} und ${b.name} reiten gegeneinander!`, 'gold');
  for (const k of [a, b]) { k.u.lance = true; k.u.lanceDown = false; k.u.lanceBroken = false; k.u.mounted = true; }
  return m;
}
// Neue Phase eines Gangs. Vor jedem Anlauf reicht der Knappe eine frische Lanze, auch wenn die alte heil blieb
function setPhase(t, m, ph, tt = 0) {
  if (ph === 'anlauf') { m.a.u.lanceBroken = false; m.b.u.lanceBroken = false; }
  m.phase = ph; m.t = tt;
  if (ph === 'anlauf') {
    // Die Pferde galoppieren an (Geräuschliste: Tjost Anlauf)
    sfxAt('TUR-010', t.lx, t.ly, 0.9, 30);
    m.hit = false; m.resolved = false; m.sentQ = false; m.myQ = undefined;
    if (m.me) startAim(t, m);
  }
}
const phaseMsg = (m) => ({ e: 'phase', a: m.a.i, b: m.b.i, ph: m.phase, p: m.pass, d: m.dirA, pa: m.ptsA, pb: m.ptsB, t: +m.t.toFixed(2) });

function laneStart(t, m, k) {
  // Reiter A beginnt links auf der Nordbahn, B rechts auf der Südbahn; nach jedem Durchgang wenden sie
  const isA = k === m.a, dir = isA ? m.dirA : -m.dirA;
  return { x: t.lx - dir * 5.4, y: t.ly + (isA ? -LANE : LANE), dir };
}

function updateMatch(t, m, dt) {
  m.t += dt;
  const A = m.a.u, B = m.b.u;
  if (m.phase === 'aufstellen') {
    let ready = true;
    for (const k of [m.a, m.b]) {
      const s = laneStart(t, m, k), u = k.u;
      // Ein Mitspieler reitet selbst zur Bahn; bereit, sobald sein Held dort angekommen ist
      if (k.human && !k.me) { if (!u.stand && Math.hypot(s.x - u.x, s.y - u.y) > 0.9) ready = false; continue; }
      const d = Math.hypot(s.x - u.x, s.y - u.y);
      if (d > 0.15) { ready = false; rideRoute(t, u, s.x, s.y, dt, k.me ? 2.6 : 2.1); } else { u.moving = false; u.tRoute = null; face(u, s.dir, 0); }
    }
    if (!t.mirror && (ready || m.t > 30)) { setPhase(t, m, 'anlauf'); tjSend(t, phaseMsg(m)); }
    return;
  }
  if (m.phase === 'anlauf') {
    const dur = m.human ? PASS_T * (tjLehr(t) ? TJ_LEHR_TEMPO : 1) : PASS_T * 0.85;
    const k = Math.min(1, m.t / dur), e = ease(k);
    for (const kn of [m.a, m.b]) {
      const s = laneStart(t, m, kn), u = kn.u;
      // Der Abgeworfene bleibt, wo er hingefallen ist
      if (m.unhorsed === kn) { u.moving = false; u.run = false; u.lanceDown = false; u.tjHold = 0; continue; }
      if (u.stand) continue;
      u.x = s.x + s.dir * 10.8 * e; u.y = s.y; face(u, s.dir, 0); u.moving = true; u.run = true; u.anim = (u.anim || 0) + dt * (0.6 + k);
      u.lanceDown = k > 0.22;
      // Den Helden eines Mitspielers setzt hier die Bahn, nicht seine (etwas späteren) Meldungen (mp.js)
      if (kn.human && !kn.me) u.tjHold = G.time + 0.25;
    }
    if (t.aim) t.aim.m = Math.min(1, k / IMPACT);
    if (!m.hit && k >= IMPACT) {
      m.hit = true; m.hitT = 0;
      if (m.me) {
        let r = aimQuality(t.aim);
        // In der Lehrzeit fährt die Lanze nicht ins Pferd: Viel zu früh ist nur zu früh
        if (tjLehr(t)) r = tjLehrQ(t.aim, r);
        m.myQ = r.q;
        if (r.why) G.fx.push({ kind: 'text', x: G.s.player.x, y: G.s.player.y + 0.6, text: r.why, color: '#ff9a80', t: -0.4, dur: 1.8 });
        if (t.mirror && !m.sentQ) { m.sentQ = true; tjToHost('lanze', { s: t.sig, a: m.a.i, b: m.b.i, p: m.pass, q: r.q }); }
        t.aim = null;
      }
    }
    // Der Gastgeber wertet den Durchgang; reitet ein Mitspieler, wartet er kurz auf dessen Lanze (sie kommt über das Netz)
    if (m.hit && !m.resolved && !t.mirror) {
      m.hitT += dt;
      const wait = [m.a, m.b].some((kn) => kn.human && !kn.me && m.q[`${kn === m.a ? 'a' : 'b'}${m.pass}`] === undefined && tjRemote(kn.seat));
      if (!wait || m.hitT > 1.2) { m.resolved = true; resolvePass(t, m); }
    }
    if (k >= 1) {
      for (const kn of [m.a, m.b]) { kn.u.moving = false; kn.u.lanceDown = false; }
      if (t.mirror || !m.resolved) return;
      m.pass++; m.hit = false; m.dirA = -m.dirA;
      const a = m.ptsA, b = m.ptsB;
      const decided = m.unhorsed || (m.pass >= 3 && a !== b) || m.pass >= 5;
      // Erst wenn der Gestürzte sich aufgerappelt hat, ist der Gang vorbei
      if (m.unhorsed) { setPhase(t, m, 'sturz'); tjSend(t, phaseMsg(m)); return; }
      if (decided) { endMatch(t, m); return; }
      setPhase(t, m, 'wenden'); tjSend(t, phaseMsg(m));
    }
    return;
  }
  if (m.phase === 'sturz') {
    // Der Sieger trabt am Bahnende aus, der Gestürzte liegt, Knappen laufen herbei
    const win = m.unhorsed === m.a ? m.b : m.a;
    win.u.moving = false; win.u.run = false;
    if (!t.mirror && (m.unhorsed.u.downT <= 0 || m.t > 8)) endMatch(t, m);
    return;
  }
  if (m.phase === 'wenden') {
    // Am Bahnende wenden die Pferde im Bogen nach außen, weg von der Schranke
    const dur = m.human ? 2.8 : 2.4, q = Math.min(1, m.t / (dur * 0.8));
    for (const kn of [m.a, m.b]) {
      const s = laneStart(t, m, kn), u = kn.u, out = kn === m.a ? -1 : 1;
      if (u.stand) continue;
      face(u, -s.dir * Math.cos(Math.PI * q), out * Math.sin(Math.PI * q));
      u.moving = q < 1; u.run = false; u.anim = (u.anim || 0) + dt * 0.3;
    }
    if (!t.mirror && m.t > dur) { setPhase(t, m, 'anlauf'); tjSend(t, phaseMsg(m)); }
  }
}

// Blickrichtung setzen: dirX/dirY für die Pferde und 3D-Figuren, facing für die gezeichneten
export function face(u, dx, dy) {
  const d = Math.hypot(dx, dy) || 1;
  u.dirX = dx / d; u.dirY = dy / d;
  const sx = dx - dy;
  if (Math.abs(sx) > 0.02) u.facing = sx > 0 ? 1 : -1;
}

export function rideTo(u, x, y, dt, v) {
  u.run = v > 2.4;
  const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
  const step = Math.min(d, v * dt);
  u.x += (dx / d) * step; u.y += (dy / d) * step;
  u.moving = true; u.anim += dt;
  if (d > 1e-6) { u.dirX = dx / d; u.dirY = dy / d; }
  const sx = dx - dy;
  if (Math.abs(sx) > 0.02) u.facing = sx > 0 ? 1 : -1;
}

function idleKnight(k, dt) {
  const u = k.u;
  if (u.downT > 0) return;
  if (k.out) { u.lance = false; }
  const d = Math.hypot(k.tent.x - u.x, k.tent.y - u.y);
  if (d > 0.2) rideRoute(G.tour, u, k.tent.x, k.tent.y, dt, k.out && !u.mounted ? 1.2 : 1.6);
  else { u.moving = false; u.tRoute = null; u.mounted = !k.out; }
}

// Wege über den Platz: Die Schranke reicht 6,05 Felder weit, an ihren Enden stehen Fahnen (6,4), dahinter die Zelte
// (ab 7,95). Wer auf die andere Seite muss, reitet zwischen Fahne und Zelten um das Ende herum, nie durch die Schranke.
const END_X = 7.15, BAND = 0.4;
function crossesBarrier(ax, ay, bx, by) {
  if ((ay < -BAND && by < -BAND) || (ay > BAND && by > BAND)) return false;
  for (let k = 0; k <= 16; k++) {
    const f = k / 16, x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
    if (Math.abs(y) <= BAND && Math.abs(x) < END_X - 0.25) return true;
  }
  return false;
}
function routeTo(t, u, x, y) {
  const r = u.tRoute;
  if (r && r.x === x && r.y === y) return r;
  const ax = u.x - t.lx, ay = u.y - t.ly, bx = x - t.lx, by = y - t.ly;
  const pts = [];
  if (crossesBarrier(ax, ay, bx, by)) {
    const sg = ax + bx >= 0 ? 1 : -1, sa = ay < 0 ? -1 : 1, sb = by < 0 ? -1 : 1;
    if (Math.abs(ax) < END_X - 0.1) pts.push({ x: t.lx + sg * END_X, y: t.ly + sa * 0.62 });
    pts.push({ x: t.lx + sg * END_X, y: t.ly + sb * 0.62 });
  }
  pts.push({ x, y });
  return (u.tRoute = { x, y, pts });
}
function rideRoute(t, u, x, y, dt, v) {
  if (!t || t.art === 'reiter') { rideTo(u, x, y, dt, v); return; }
  const r = routeTo(t, u, x, y);
  let p = r.pts[0];
  while (r.pts.length > 1 && Math.hypot(p.x - u.x, p.y - u.y) < 0.15) { r.pts.shift(); p = r.pts[0]; }
  rideTo(u, p.x, p.y, dt, v);
}

// ---------------------------------------------------------------- Zielen (dein Durchgang)
export function playerZone() {
  const p = G.s.player;
  const horse = ROSS[p.eq.pferd] ? 0.05 : p.eq.pferd === 'zelter' || p.eq.pferd === 'renner' ? 0.025 : 0;
  return clamp(0.11 + p.level * 0.012 + horse, 0.11, 0.3);
}

function startAim(t) {
  const lehr = tjLehr(t);
  t.aim = { m: 0, c: rand(0.78, 0.86), w: Math.min(0.42, playerZone() * (lehr ? TJ_LEHR_ZONE : 1)), pressed: null,
    label: lehr ? 'Lanze senken, wenn die weiße Marke im goldenen Feld steht: Leertaste oder Klick' : null };
}

export function joustPress() {
  const t = G.tour;
  if (!t || !t.aim || t.aim.pressed !== null) return false;
  t.aim.pressed = t.aim.m;
  if (t.art === 'reiter') { rsGedrueckt(t); return true; }
  // Als Gast gleich dem Gastgeber sagen, wie gut die Lanze kam: Er wertet den Durchgang
  const m = t.match;
  if (t.mirror && m && m.me && !m.sentQ) { m.sentQ = true; tjToHost('lanze', { s: t.sig, a: m.a.i, b: m.b.i, p: m.pass, q: aimQuality(t.aim).q }); }
  return true;
}

// Wie gut die Lanze kam (0–1). Viel zu früh gesenkt (mehr als doppelt so weit vor dem Ziel wie das Fenster breit ist)
// sinkt die Spitze tief und fährt womöglich ins Pferd des Gegners: Das zählt als -1 (strike: Pferd getroffen).
// Lehrzeit (W40): Wer im goldenen Feld senkt, trifft immer ordentlich (mindestens halbe Güte); knapp daneben streift die
// Lanze noch den Schild, und viel zu früh ist nur zu früh (nicht ins Pferd)
function tjLehrQ(aim, r) {
  if (!aim || aim.pressed === null) return r;
  const d = Math.abs(aim.pressed - aim.c);
  if (r.q < 0) return { q: 0, why: 'Viel zu früh gesenkt! Warte auf das goldene Feld.' };
  if (r.q > 0) return { q: 0.5 + r.q * 0.5, why: null };
  if (d < aim.w) return { q: 0.25, why: aim.pressed < aim.c ? 'Etwas zu früh, nur gestreift!' : 'Etwas zu spät, nur gestreift!' };
  return r;
}
function aimQuality(aim) {
  if (!aim || aim.pressed === null) return { q: 0, why: 'Die Lanze kam nicht herunter!' };
  const d = Math.abs(aim.pressed - aim.c);
  if (aim.pressed < aim.c - aim.w) return { q: -1, why: 'Viel zu früh gesenkt, die Spitze sinkt!' };
  if (d > aim.w / 2) return { q: 0, why: aim.pressed < aim.c ? 'Zu früh gesenkt!' : 'Zu spät gesenkt!' };
  return { q: 1 - d / (aim.w / 2), why: null };
}

// ---------------------------------------------------------------- Zusammenprall
function stability(k) {
  if (!k.human) return k.skill * 0.6;
  // Ein Spieler sitzt so fest wie Rüstung, Ross und Erfahrung seines Helden (beim Mitspieler aus dessen Meldung, mp.js)
  const u = k.me ? G.s.player : k.u;
  if (!u || u.stand || !u.st) return 0.3;
  return clamp((u.st.def || 0) / 40 + (u.st.horse ? (u.st.horse.def || 0) / 10 : 0) + (u.level || 1) * 0.02, 0, 0.6);
}

// Ganz daneben (q < 0): Die tiefe Lanze trifft oft das Pferd des Gegners, manchmal tödlich (W19)
const TJ_PFERD = 0.6, TJ_PFERD_TOT = 0.4;
function strike(q, foeStab) {
  if (q < 0) return Math.random() < TJ_PFERD ? (Math.random() < TJ_PFERD_TOT ? 'pferdtot' : 'pferd') : 'verfehlt';
  if (q <= 0.05) return 'verfehlt';
  if (q < 0.45) return 'treffer';
  if (q < 0.8) return Math.random() < 0.65 ? 'bruch' : 'treffer';
  return Math.random() < 0.45 + (q - 0.8) * 1.5 - foeStab * 0.3 ? 'abwurf' : 'bruch';
}

const PTS = { verfehlt: 0, treffer: 1, bruch: 2, abwurf: 3, pferd: -1, pferdtot: 0 };
const SHOUT = { verfehlt: 'Verfehlt', treffer: 'Treffer!', bruch: 'Lanzenbruch!', abwurf: 'Abgeworfen!', pferd: 'Das Pferd getroffen!', pferdtot: 'Das Pferd stürzt!' };
const TJ_FOUL = { pferd: 1, pferdtot: 1 };

// Nur wer das Turnier führt (Einzelspiel, Gastgeber), wertet; die Gäste bekommen das Ergebnis (gang)
function resolvePass(t, m) {
  // Ein schwacher Computer-Ritter zielt hin und wieder ganz daneben (wie der Spieler, der viel zu früh senkt)
  const lehr = tjLehr(t);
  // In der Lehrzeit reiten junge Ritter: Sie treffen seltener und kaum je mit voller Wucht
  const qNpc = (k) => { const q = k.skill + (lehr ? rand(-0.45, 0.1) : rand(-0.38, 0.22)); return q < 0 ? (lehr ? 0 : -1) : clamp(q, 0, 1); };
  const qOf = (k, side) => (k.me ? (m.myQ ?? 0) : k.human ? (m.q[side + m.pass] ?? 0) : qNpc(k));
  // In der Lehrzeit sitzt du fester im Sattel (W40)
  const sitz = (k) => stability(k) + (lehr && k.me ? TJ_LEHR_SITZ : 0);
  const ra = strike(qOf(m.a, 'a'), sitz(m.b));
  let rb = strike(qOf(m.b, 'b'), sitz(m.a));
  if (ra === 'pferdtot' && rb === 'pferdtot') rb = 'pferd';
  m.ptsA = Math.max(0, m.ptsA + Math.min(2, PTS[ra])); m.ptsB = Math.max(0, m.ptsB + Math.min(2, PTS[rb]));
  passFx(t, m, ra, rb);
  tjSend(t, { e: 'gang', a: m.a.i, b: m.b.i, p: m.pass, ra, rb, pa: m.ptsA, pb: m.ptsB });
}
// Was beim Zusammenprall zu sehen ist: Rufe, Splitter, wer fällt, die Menge
function passFx(t, m, ra, rb) {
  const A = m.a.u, B = m.b.u;
  // Wer fällt, fällt am Ort des Zusammenpralls (die Wertung kommt beim Gast etwas später, der Reiter soll nicht weitergeritten sein).
  // Den Helden eines Mitspielers setzt dessen eigenes Spiel.
  for (const [r, kn] of [[ra, m.b], [rb, m.a]]) {
    if (r !== 'abwurf' || kn.u.stand || (kn.human && !kn.me)) continue;
    const s = laneStart(t, m, kn);
    kn.u.x = s.x + s.dir * 10.8 * ease(IMPACT); kn.u.y = s.y;
  }
  const fxText = (u, text, col) => G.fx.push({ kind: 'text', x: u.x, y: u.y - 0.2, text, color: col, t: 0, dur: 1.6 });
  // Der Zusammenprall: Lanze auf Schild (der Bruch klingt in splinter); die Menge jubelt, raunt bei zwei Fehlstößen
  // und tobt, wenn einer fällt
  if (ra === 'treffer' || rb === 'treffer') sfxAt('TUR-011', t.lx, t.ly, 1, 30);
  const fall = ra === 'abwurf' || rb === 'abwurf';
  sfxAt(fall ? 'TUR-006' : ra === 'verfehlt' && rb === 'verfehlt' ? 'TUR-005' : 'TUR-004', t.lx, t.ly, 0.9, 40);
  if (fall) sfxAt('TUR-013', t.lx, t.ly, 1, 30);
  const farbe = (r) => (TJ_FOUL[r] ? '#ff6a50' : r === 'verfehlt' ? '#e8dcc8' : '#ffd84a');
  fxText(B, SHOUT[ra], farbe(ra));
  fxText(A, SHOUT[rb], farbe(rb));
  if (ra === 'bruch' || ra === 'abwurf') { A.lanceBroken = true; splinter(t.lx, t.ly, A); }
  if (rb === 'bruch' || rb === 'abwurf') { B.lanceBroken = true; splinter(t.lx, t.ly, B); }
  if (ra === 'abwurf') unhorse(m.b, m);
  if (rb === 'abwurf') unhorse(m.a, m);
  // Ins Pferd gestoßen: Es wiehert und scheut; stirbt es, stürzt der Reiter mit ihm und der Stoßende ist aus dem Turnier
  if (TJ_FOUL[ra] || TJ_FOUL[rb]) {
    sfxAt('PFD-006', t.lx, t.ly, 1, 30);
    sfxAt('TUR-007', t.lx, t.ly, 0.8, 40);
    if (ra === 'pferdtot') horseDown(m.b, m, m.a);
    if (rb === 'pferdtot') horseDown(m.a, m, m.b);
    shout(t, ['Schande!', 'Das arme Tier!', 'Pfui!', 'Ins Pferd, der Feigling!']);
    return;
  }
  if (ra !== 'verfehlt' || rb !== 'verfehlt') { t.cheer = 2.2; shout(t, ra === 'abwurf' || rb === 'abwurf' ? ['Aaah!', 'Er fällt!', 'Was für ein Stoß!'] : ['Hurra!', 'Gut getroffen!', 'Noch einmal!']); }
}

// Lanzenbruch: Holzspäne fliegen, das Vorderstück der Lanze wirbelt davon und bleibt eine Weile im Sand liegen
// (render.js zeichnet es aus dem Bild der Turnierlanze in der Blickrichtung des Reiters)
const LONG_VIEWS = [45, 80, 45, 0, 45, 80, 45, 0];
function splinter(x, y, u) {
  sfxAt('TUR-012', x, y, 1, 30);
  const cols = ['#d9c69a', '#c9b083', '#a8875a', '#e3d3a8'];
  for (let k = 0; k < 10; k++) G.fx.push({ kind: 'splitter', x, y, vx: rand(-2.2, 2.2), vy: rand(-1.4, 1.4), z0: 18, vz: rand(18, 40), t: 0, dur: rand(1.2, 2.2), land: rand(0.5, 0.9), rot: rand(0, 6.3), spin: rand(-14, 14), len: rand(1.0, 2.4), col: cols[k % 4] });
  if (u) {
    const dir = ((Math.round(Math.atan2(u.dirX ?? 0, u.dirY ?? 1) / (Math.PI / 4)) % 8) + 8) % 8, f = u.facing || 1;
    G.fx.push({ kind: 'splitter', stueck: `turnierlanze_${LONG_VIEWS[dir]}`, x, y, vx: f * rand(0.6, 1.4), vy: -f * rand(0.2, 0.8) + rand(-0.6, 0.6), z0: 20, vz: 26, land: 0.9, t: 0, dur: 7, rot: rand(-0.4, 0.4), spin: f * rand(5, 9) });
  }
}

function unhorse(k, m, tot = false) {
  const u = k.u;
  m.unhorsed = m.unhorsed || k;
  u.mounted = false; u.lance = false; u.lanceDown = false;
  // Er stürzt und bleibt liegen, bis er sich aufrappelt (render.js: liegend gezeichnet)
  u.downT = 4.5; u.downTotal = 4.5; u.fallT = G.time; u.downDir = -(u.facing || 1);
  u.moving = false; u.run = false; u.path = null; u.tRoute = null;
  G.fx.push({ kind: 'staub', x: u.x, y: u.y, t: 0, dur: 1.2 });
  if (!tot) G.fx.push({ kind: 'pferd', x: u.x, y: u.y, vx: (u.facing || 1) * 2.2, vy: -(u.facing || 1) * 2.2, col: k.human ? '#7a5232' : '#3a2a22', look: k.human ? null : u.lookObj, t: 0, dur: 3 });
  // Den Helden eines Mitspielers wirft dessen eigenes Spiel zur Seite (seine Meldung bringt ihn dorthin)
  u.tjHold = 0;
  if (!(k.human && !k.me) && !u.stand) u.y += k === m.a ? -0.7 : 0.7;
  if (k.me) {
    const p = G.s.player;
    p.hp = Math.max(1, Math.round(p.hp - p.st.maxHp * 0.25));
    log(tot ? 'Dein Pferd bricht unter dir zusammen, du stürzt hart in den Sand!' : 'Du wirst aus dem Sattel gehoben und landest hart im Sand!', 'bad');
  }
}
// Das Pferd von k ist tot (culprit stieß hinein): Es bleibt liegen, bis die Knechte es fortschaffen, der Reiter stürzt.
// Der Stoßende hat den Gang verwirkt (endMatch), wird gesperrt und zahlt Buße (tjFoul).
function horseDown(k, m, culprit) {
  m.foul = m.foul || culprit;
  const u = k.u, f = u.facing || 1, p = k.me ? G.s.player : null;
  const animal = p && !ROSS[p.eq.pferd] ? 'klepper' : 'schlachtross';
  G.fx.push({ kind: 'kadaver', x: u.x + f * 0.6, y: u.y + (k === m.a ? -0.3 : 0.3), animal, facing: f, away: false, t: 0, dur: 16 });
  G.fx.push({ kind: 'staub', x: u.x, y: u.y, t: 0, dur: 1.4 });
  unhorse(k, m, true);
}

function endMatch(t, m) {
  let win, lot = false;
  if (m.foul) win = m.foul === m.a ? m.b : m.a;
  else if (m.unhorsed) win = m.unhorsed === m.a ? m.b : m.a;
  else if (m.ptsA !== m.ptsB) win = m.ptsA > m.ptsB ? m.a : m.b;
  else if (tjLehr(t) && m.me) win = m.a.me ? m.a : m.b; // Lehrzeit: Bei Gleichstand geben die Richter dir den Gang
  else { win = Math.random() < 0.5 ? m.a : m.b; lot = true; }
  const lose = win === m.a ? m.b : m.a;
  tjSend(t, { e: 'ende', a: m.a.i, b: m.b.i, w: win.i, lot, pa: m.ptsA, pb: m.ptsB, r: t.round, un: m.unhorsed ? m.unhorsed.i : -1, fo: m.foul ? m.foul.i : -1 });
  applyEnd(t, m, win, lose, lot);
}
// Ausgang eines Gangs, bei allen gleich: Jeder bekommt Ruhm und Preis für seinen eigenen Helden
function applyEnd(t, m, win, lose, lot) {
  lose.out = true;
  m.lot = lot;
  // Ehre und Groll der Herren (fehden.js); gerechnet beim Gastgeber
  const foul = !!m.foul && m.foul === lose;
  if (!t.mirror && G.herrenTurnierGang) G.herrenTurnierGang(win, lose, !foul && !!m.unhorsed && m.unhorsed === lose, foul);
  const score = `${Math.max(m.ptsA, m.ptsB)}:${Math.min(m.ptsA, m.ptsB)}${m.lot ? ', das Los entscheidet' : ''}`;
  if (foul) tjFoul(t, win, lose);
  else if (win.me) log(`Du besiegst ${akk(lose.name)}${m.unhorsed ? ' und hebst ihn aus dem Sattel' : ` nach Punkten (${score})`}!`, 'good');
  else if (lose.me) {
    log(`${win.name} besiegt dich${m.unhorsed ? '' : ` nach Punkten (${score})`}. Für dich ist das Turnier vorbei.`, 'bad');
    const r = t.round;
    if (r >= 1) { addRenown(r >= 2 ? 6 : 3); }
    if (r >= 2) { const prize = Math.round(t.tr.prize / 3); G.s.gold += prize; log(`Als Zweiter erhältst du ${prize} Gold.`, 'good'); }
  } else if (tjHear(t, 40)) log(`${win.name} schlägt ${akk(lose.name)}${m.unhorsed ? ' aus dem Sattel' : ` (${score})`}.`);
  if (m.me) {
    t.lock = false; t.aim = null;
    const p = G.s.player;
    p.lance = false; p.lanceDown = false; p.mounted = !!p.st.horse;
    p.x = t.lx + rand(-1, 1); p.y = t.ly + 2.4;
  }
  // Der Abgeworfene geht zu Fuß zu seinem Zelt (sein Pferd ist davongelaufen); ein Mitspieler legt die Lanze ab
  for (const k of [m.a, m.b]) {
    if (!k.human) { k.u.lanceDown = false; k.u.mounted = k !== m.unhorsed; }
    else if (!k.me) { k.u.lance = false; k.u.lanceDown = false; k.u.tjHold = 0; }
  }
  t.match = null;
  t.pauseT = 4;
  for (const k of [m.a, m.b]) k.u.tRoute = null;
}

// ---------------------------------------------------------------- Sperre und Buße (W19)
// Wer ein Pferd in den Schranken tötet, verliert den Gang, reitet Jahr und Tag in keinem Turnier und zahlt Buße an
// den Herrn des Pferdes. Der Spieler zahlt aus seiner Kasse (reicht sie nicht, verdoppelt sich die Sperre); ein
// Computer-Ritter steht für die Zeit in keiner Liste (G.s.tjGesperrt, beim Gastgeber). Wessen Pferd starb, bekommt
// ein gleichwertiges Ross gestellt und die Buße.
export const TJ_SPERRE = DAYS_PER_SEASON * 4 + 1;
const tjBusse = (tr) => Math.round(clamp((tr ? tr.prize : 200) * 0.8, 120, 600));
export function tourneySperre() { const b = G.s.tjSperre; return b && G.s.day < b.bis ? b : null; }
function tjGesperrt(name) { const g = G.s.tjGesperrt; return !!g && g[name] > G.s.day; }
function tjFoul(t, win, lose) {
  const busse = tjBusse(t.tr);
  const gen = (n) => n.replace(/^Der /, 'des ').replace(/^Die /, 'der ');
  if (lose.me) {
    const zahl = Math.min(G.s.gold, busse);
    G.s.gold -= zahl;
    const bis = G.s.day + (zahl < busse ? 2 : 1) * TJ_SPERRE;
    G.s.tjSperre = { bis, site: t.tr.site };
    G.s.renown = Math.max(0, (G.s.renown || 0) - 5);
    log(`Deine Lanze hat das Ross ${win.me ? '' : `von ${win.name} `}getötet. Die Richter erklären den Gang für verwirkt: Jahr und Tag darfst du in keinem Turnier reiten (bis Tag ${bis}), und du zahlst ${zahl} Gold Buße${zahl < busse ? '. Weil deine Kasse nicht reicht, gilt die Sperre doppelt so lang' : ''}. Ruhm -5.`, 'bad');
  } else if (win.me) {
    G.s.gold += busse;
    log(`${lose.name} hat dein Pferd getötet! Er verliert den Gang und ist für Jahr und Tag von den Turnieren ausgeschlossen. Er stellt dir ein gleichwertiges Ross und zahlt ${busse} Gold Buße an dich.`, 'good');
  } else if (tjHear(t, 40)) log(`${lose.name} stößt ${gen(win.name)} Pferd tot. Die Richter schließen ihn für Jahr und Tag von den Turnieren aus, und er muss Buße zahlen.`, 'bad');
  if (!lose.human && !t.mirror) {
    const g = G.s.tjGesperrt || (G.s.tjGesperrt = {});
    for (const n in g) if (!(g[n] > G.s.day)) delete g[n];
    g[lose.name] = G.s.day + TJ_SPERRE;
  }
}

function crown(t, k) {
  tjSend(t, { e: 'krone', k: k ? k.i : -1 });
  applyCrown(t, k);
}
function applyCrown(t, k) {
  t.stage = 'ende'; t.t = 0;
  const s = t.site;
  // Lebenslauf (Gefolge-Tafel): Turniere, an denen der Held selbst geritten ist, und gewonnene
  if (t.knights && t.knights.some((x) => x.me)) { laufPlus(G.s.player, 'turniere'); if (k && k.me) laufPlus(G.s.player, 'turnierSiege'); }
  if (!t.mirror) t.tr.gekroent = true;
  if (!k) { if (!t.mirror) t.tr.done = true; return; }
  if (!t.mirror && G.herrenTurnierSieger) G.herrenTurnierSieger(k);
  if (k.me) {
    const prize = t.tr.prize;
    G.s.gold += prize;
    log(`Du gewinnst das Turnier von ${s.name}! Die Menge jubelt, die Herolde rufen deinen Namen. Preis: ${prize} Gold.`, 'gold');
    addRenown(20);
    if (s.faction) changeRep(s.faction, 8);
    G.s.flags.champion = (G.s.flags.champion || 0) + 1;
    G.celebrate = { label: `Turniersieger von ${s.name}`, t0: G.time, x: G.s.player.x, y: G.s.player.y };
  } else if (tjHear(t)) log(`${k.name} gewinnt das Turnier von ${s.name}!`, 'gold');
  t.cheer = 6;
  shout(t, [`Hoch lebe ${k.me ? G.s.player.name : k.name}!`, 'Ein Champion!', 'Hurra! Hurra!']);
}

// ---------------------------------------------------------------- Zuschauer
function updateSpectator(v, t, dt) {
  const s = v.spectator;
  const d = Math.hypot(s.x - v.x, s.y - v.y);
  if (d > 0.2) { const dx = s.x - v.x, dy = s.y - v.y; v.x += (dx / d) * Math.min(d, 1.4 * dt); v.y += (dy / d) * Math.min(d, 1.4 * dt); faceDir(v, dx, dy); v.moving = true; v.anim += dt; v.act = null; return; }
  v.moving = false;
  faceDir(v, t.lx - v.x, t.ly - v.y);
  v.act = t.cheer > 0 && (v.id % 3 !== 0 || t.cheer > 3) ? 'jubeln' : (v.id % 4 === 0 ? 'reden' : 'stehen');
}

export function shout(t, lines) {
  // Beim Gast rufen die Bewohner, die der Gastgeber schickt (mpdorf.js)
  const crowd = t.mirror ? (G.peasants || []).filter((v) => v.mirror && !v.hidden && !v.dead && Math.hypot(v.x - t.lx, v.y - t.ly) < 9) : t.spectators;
  const vs = crowd.filter((v) => !v.say);
  for (let k = 0; k < 2 && vs.length; k++) { const v = vs.splice(Math.floor(Math.random() * vs.length), 1)[0]; v.say = { text: pick(lines), t: -k * 0.6, dur: 2.6 }; }
}

// Wohin die Bewohner des Ausrichters gehen, um zuzuschauen
export function watchSpot(site) {
  const t = G.tour;
  if (!t || t.site !== site || t.stage === 'warten' && hourOf() < 9) return null;
  return { x: t.lx - 5 + rand(0, 10), y: t.ly + 2 + rand(0, 1.6) };
}

// Gefolge schaut von der Seite zu, solange du reitest
export function companionWatch(k) {
  const t = G.tour;
  if (!t || !t.lock) return null;
  return { x: t.lx - 6.4 + k * 0.6, y: t.ly + 2.6 };
}

// ---------------------------------------------------------------- Status und Zeichnen
export function tourneyStatus() {
  const t = G.tour;
  if (!t) return null;
  if (t.art === 'reiter') return rsStatus(t);
  if (t.stage === 'warten') return `Turnier in ${t.site.name}: Beginn zur zehnten Stunde`;
  if (t.stage === 'ende') return `Turnier in ${t.site.name}: vorbei`;
  const m = t.match;
  if (!m) return `Turnier in ${t.site.name}: Die nächsten Ritter reiten ein`;
  return `Turnier: ${m.a.me ? 'Du' : m.a.name} <b>${m.ptsA}</b> gegen <b>${m.ptsB}</b> ${m.b.me ? 'Du' : m.b.name} · Durchgang ${Math.min(5, m.pass + 1)}`;
}

// ---------------------------------------------------------------- Mehrspieler: Meldungen
// Der ganze Stand für Gäste, die später kommen oder etwas verpasst haben
function snapOf(t) {
  const m = t.match;
  return { e: 'st', st: t.stage, r: t.round, out: t.knights.map((k) => (k.out ? 1 : 0)),
    m: m ? { a: m.a.i, b: m.b.i, ph: m.phase, t: +m.t.toFixed(2), p: m.pass, pa: m.ptsA, pb: m.ptsB, d: m.dirA, un: m.unhorsed ? m.unhorsed.i : -1 } : null };
}
// Ein Gang endet beim Gast ohne Meldung (er hat den Ausgang verpasst): nur aufräumen
function quietEnd(t) {
  const m = t.match;
  if (!m) return;
  if (m.me) { t.lock = false; t.aim = null; const p = G.s.player; p.lance = false; p.lanceDown = false; p.mounted = !!p.st.horse; }
  for (const k of [m.a, m.b]) { if (k.human && !k.me) { k.u.lance = false; k.u.lanceDown = false; k.u.tjHold = 0; } k.u.tRoute = null; }
  t.match = null;
}
function applySnap(t, d) {
  if (d.st !== 'warten' && t.stage === 'warten') beginJoust(t);
  if (d.st === 'ende' && t.stage !== 'ende') { t.stage = 'ende'; t.t = 0; }
  t.round = d.r | 0;
  if (Array.isArray(d.out)) t.knights.forEach((k, i) => { k.out = !!d.out[i]; });
  const s = d.m;
  if (!s) { if (t.match) quietEnd(t); return; }
  const a = t.knights[s.a], b = t.knights[s.b];
  if (!a || !b || a === b) return;
  let m = t.match;
  if (m && (m.a !== a || m.b !== b)) { quietEnd(t); m = null; }
  if (!m) m = beginMatch(t, a, b, t.round);
  m.pass = s.p | 0; m.ptsA = s.pa | 0; m.ptsB = s.pb | 0; m.dirA = s.d < 0 ? -1 : 1;
  if (s.un >= 0 && !m.unhorsed && t.knights[s.un]) m.unhorsed = t.knights[s.un];
  if (m.phase !== s.ph) setPhase(t, m, s.ph, +s.t || 0);
  else if (Math.abs(m.t - (+s.t || 0)) > 0.6) m.t = +s.t || 0;
}
const PHASES = { aufstellen: 1, anlauf: 1, sturz: 1, wenden: 1 };
// Beim Gast: eine Meldung des Gastgebers (mpturnier.js)
export function tourneyNet(d) {
  if (!d || typeof d !== 'object') return;
  const tr = G.s.tourney, t = G.tour;
  if (d.e === 'st') tjLastSnap = { ...d, at: performance.now() };
  // Reiterspiele (reiterspiele.js): immer der ganze Stand
  if (d.e === 'rs') { rsMerk(d); if (t && t.mirror && d.s === t.sig && t.art === 'reiter') rsApply(t, d); return; }
  // Wer angemeldet ist, aber nicht da, hört trotzdem, dass er kampflos verloren hat
  if (d.e === 'kampflos' && (!t || t.sig !== d.s) && tr && tjSig(tr) === d.s) {
    const k = tr.knights[d.k], o = tr.knights[d.o];
    if (k && o && tjMe(k)) kampflos(null, { ...k, me: true }, o);
    return;
  }
  if (!t || !t.mirror || d.s !== t.sig) return;
  const K = (i) => (Number.isInteger(i) && t.knights[i]) || null;
  const cur = () => { const m = t.match; return m && m.a === K(d.a) && m.b === K(d.b) ? m : null; };
  switch (d.e) {
    case 'st': applySnap(t, d); break;
    case 'los': if (t.stage === 'warten') beginJoust(t); break;
    case 'match': {
      const a = K(d.a), b = K(d.b);
      if (!a || !b || a === b) break;
      if (t.stage === 'warten') beginJoust(t);
      if (t.match) quietEnd(t);
      t.round = d.r | 0;
      beginMatch(t, a, b, t.round);
      break;
    }
    case 'phase': {
      const m = cur();
      if (!m || !PHASES[d.ph]) break;
      m.pass = d.p | 0; m.dirA = d.d < 0 ? -1 : 1; m.ptsA = d.pa | 0; m.ptsB = d.pb | 0;
      // Am Bahnende angekommen (beim Gast ist der Anlauf ein wenig später dran): die Reiter dorthin setzen
      if (d.ph === 'wenden') for (const kn of [m.a, m.b]) if (!(kn.human && !kn.me) && !kn.u.stand && m.unhorsed !== kn) { const s = laneStart(t, m, kn); kn.u.x = s.x; kn.u.y = s.y; kn.u.moving = false; kn.u.lanceDown = false; }
      setPhase(t, m, d.ph, +d.t || 0);
      break;
    }
    case 'gang': {
      const m = cur();
      if (!m || m.got[d.p] || PTS[d.ra] === undefined || PTS[d.rb] === undefined) break;
      m.got[d.p] = true; m.ptsA = d.pa | 0; m.ptsB = d.pb | 0;
      passFx(t, m, d.ra, d.rb);
      break;
    }
    case 'ende': {
      const m = cur(), w = K(d.w);
      if (!w) break;
      if (!m || (w !== m.a && w !== m.b)) { const l = K(d.w === d.a ? d.b : d.a); if (l) l.out = true; if (t.match && (t.match.a === w || t.match.b === w)) quietEnd(t); break; }
      m.ptsA = d.pa | 0; m.ptsB = d.pb | 0; t.round = d.r | 0;
      if (d.un >= 0 && !m.unhorsed && K(d.un)) m.unhorsed = K(d.un);
      if (d.fo >= 0 && !m.foul && K(d.fo)) m.foul = K(d.fo);
      applyEnd(t, m, w, w === m.a ? m.b : m.a, !!d.lot);
      break;
    }
    case 'krone': if (t.stage !== 'ende') applyCrown(t, K(d.k)); break;
    case 'kampflos': { const k = K(d.k), o = K(d.o); if (k && o && !k.out) { k.out = true; kampflos(t, k, o); } break; }
  }
}
// Beim Gastgeber: Ein Gast sagt, wie gut seine Lanze kam
export function tourneyLance(seat, d) {
  if (G.tour && G.tour.art === 'reiter') { rsLance(G.tour, seat, d); return; }
  const t = G.tour, m = t && t.match;
  if (!m || t.mirror || !d || !seat || d.s !== t.sig || d.a !== m.a.i || d.b !== m.b.i || d.p !== m.pass || m.resolved) return;
  const side = m.a.human && m.a.seat === seat ? 'a' : m.b.human && m.b.seat === seat ? 'b' : null;
  if (!side || m.q[side + m.pass] !== undefined) return;
  m.q[side + m.pass] = clamp(+d.q || 0, -1, 1);
}

// Schranken, Tribüne und Zelte stehen am Vortag und am Turniertag
export function tourneyLayout() {
  const tr = G.s.tourney;
  if (!tr || G.s.day < tr.day - 1 || G.s.day > tr.day) return null;
  return { lx: tr.lx, ly: tr.ly, knights: tr.knights, building: G.s.day < tr.day, host: G.world.sites.find((s) => s.id === tr.site), art: tourneyArt(tr) };
}
if (typeof window !== 'undefined') window.__ritterTurnier = { knightsFor, joustPress, joinTourney };
