// Wirtschaft: Was wo entsteht, was daraus gemacht wird, wer was braucht und wie die Ware zwischen den Orten wandert.
// Jedes Land hat seine Schwerpunkte (Wein aus der Gascogne, Wolle aus England, Hering aus Schonen, Bernstein von der
// Ostsee), dazu einige berühmte Orte (Tuch aus Ypern, Eisen aus Steyr, Papier aus Xàtiva, Gewürze über Venedig). Dörfer
// liefern Rohstoffe, Märkte und Städte backen, gerben, weben und schmieden, Abteien machen Pergament, Bücher, Kerzen,
// Bier und Wein. Die Ernte kommt im Herbst; was das Jahr über gegessen wird, muss vorher eingelagert sein. Händler
// tragen jeden Tag Ware vom Überfluss zum Mangel (Nachbarorte über Land, Häfen über See); Belagerung, Plünderung und
// Winter stören den Handel. Die Preise folgen dem Vorrat (economy.js).
// Messen: die sechs Champagnemessen reihum, die Schonischen Märkte im Herbst, St. Giles in Winchester.
// Zollstationen an Brücken und vor Stadttoren: Wer mit Ladung vorbeikommt, zahlt.

import { G, log, ortBelagert } from './state.js';
import { GOODS, GOOD_IDS, DAYS_PER_SEASON, MAP_S, T } from './data.js';
import { clamp } from './rng.js';
import { cityGateDir, sitesNear } from './world.js';
import { gewerkeAt } from './gewerke.js';

// ---------------------------------------------------------------- Jahreszeiten
// Anteil der Jahreserzeugung je Jahreszeit (Frühling, Sommer, Herbst, Winter; Mittel 1)
export const SEASON_F = {
  getreide: [0, 0, 4, 0], wein: [0, 0, 4, 0], flachs: [0, 1, 3, 0], oel: [0, 0, 1, 3],
  wolle: [1.6, 1.8, 0.4, 0.2], honig: [0.6, 1.6, 1.8, 0], wachs: [0.6, 1.6, 1.8, 0],
  hering: [0.4, 0.6, 2.6, 0.4], stockfisch: [2, 1, 0.5, 0.5],
  fleisch: [0.6, 0.6, 1.6, 1.2], haeute: [0.6, 0.6, 1.6, 1.2],
  holz: [0.8, 0.8, 1, 1.4], stein: [1.2, 1.3, 1.1, 0.4], farbstoff: [0.4, 1.4, 1.8, 0.4], zucker: [1.4, 0.4, 0.4, 1.8],
};
const seasonNow = () => Math.floor(((G.s.day - 1) / DAYS_PER_SEASON) % 4);
export function seasonFactor(g, season = seasonNow()) { const f = SEASON_F[g]; return f ? f[season] : 1; }

// ---------------------------------------------------------------- Länder
// Rohstoffe auf dem Land, je Landesteil mit Gewicht (welche ein Ort davon hat, entscheidet sein Name)
const REGION_RAW = {
  en: { wolle: 3, getreide: 2, haeute: 1, blei: 1 }, wa: { wolle: 3, haeute: 2, fleisch: 2 }, sc: { wolle: 2, haeute: 2, felle: 2, hering: 1 },
  ir: { haeute: 3, fleisch: 2, wolle: 1 }, nd: { getreide: 2, flachs: 1, fleisch: 1, stein: 1 },
  fr: { getreide: 3, wein: 2, farbstoff: 1, wolle: 1 }, fl: { flachs: 3, farbstoff: 1, getreide: 1 }, nl: { flachs: 2, fleisch: 2, hering: 1, farbstoff: 1 },
  aq: { wein: 4, salz: 1, getreide: 1 }, ok: { wein: 3, oel: 1, farbstoff: 1, wolle: 1 }, rh: { wein: 2, getreide: 2, holz: 1 }, ko: { oel: 2, holz: 2, fleisch: 1 },
  de: { getreide: 2, holz: 2, wein: 1, eisen: 1, flachs: 1, honig: 1, farbstoff: 1 }, dk: { hering: 3, getreide: 1, fleisch: 1 },
  se: { eisen: 3, kupfer: 1, holz: 2, felle: 2, teer: 1, hering: 2 }, no: { holz: 2, stockfisch: 3, teer: 2, felle: 2 },
  pl: { getreide: 2, honig: 3, wachs: 2, holz: 2, salz: 1, felle: 1 }, pr: { bernstein: 2, wachs: 2, honig: 2, felle: 2, holz: 1 },
  at: { eisen: 2, salz: 2, holz: 1, wein: 1 }, ch: { fleisch: 2, haeute: 1, holz: 1 }, hu: { getreide: 2, fleisch: 2, silber: 1, wein: 1, haeute: 1 },
  it: { wein: 2, oel: 2, seide: 1, getreide: 1, farbstoff: 1 }, si: { getreide: 3, zucker: 2, seide: 1, oel: 1, wein: 1 },
  ka: { wolle: 3, haeute: 1, getreide: 1, eisen: 1 }, le: { wolle: 2, getreide: 1, wein: 1 }, ar: { wein: 1, oel: 1, getreide: 1, farbstoff: 1 },
  na: { eisen: 2, wolle: 1, wein: 1 }, pt: { wein: 2, salz: 2, oel: 1, hering: 1 }, an: { oel: 3, zucker: 1, seide: 1, farbstoff: 1, haeute: 1 },
};
// Berühmte Orte: was dort entsteht oder über ihre Häfen hereinkommt (Stand um 1190, siehe DESIGN.md „Gewerbe um 1190“:
// Steyr liefert Eisen, noch keinen Stahl; Toledo-Stahl und Kölner Glas sind später; bei Krakau wird Salz gesotten;
// den Ausfuhrwein liefert vor allem das Poitou über La Rochelle, doppelt genannt zählt doppelt)
const SPECIAL = {
  xativa: ['papier'], valencia: ['papier', 'zucker'], palermo: ['seide', 'zucker'], venedig: ['glas', 'gewuerze', 'alaun', 'seide', 'salz'],
  genua: ['gewuerze', 'alaun'], pisa: ['alaun'], lucca: ['seide'], florenz: ['tuch', 'farbstoff'], mailand: ['stahl'], steyr: ['eisen'],
  passau: ['salz'], nuernberg: ['honig', 'stahl'], erfurt: ['farbstoff'], amiens: ['farbstoff'],
  brugge: ['tuch', 'gewuerze'], gent: ['tuch'], ypern: ['tuch'], koeln: ['tuch', 'wein'], troyes: ['tuch'], provins: ['tuch'],
  luebeck: ['hering', 'wachs', 'pelze'], lueneburg: ['salz'], reichenhall: ['salz'], salzburg: ['salz'], krakau: ['salz', 'blei'],
  goslar: ['silber', 'kupfer', 'blei'], freiberg: ['silber'], danzig: ['bernstein', 'wachs', 'getreide'], bordeaux: ['wein'],
  larochelle: ['wein', 'wein', 'salz'], cordoba: ['leder', 'oel'], sevilla: ['oel', 'gewuerze'], caen: ['stein'], paris: ['tuch', 'buecher'],
  trier: ['wein'], mainz: ['wein'], dijon: ['wein'], citeaux: ['wein', 'buecher'], clairvaux: ['buecher'], cluny: ['buecher', 'wein'],
  rom: ['buecher', 'kerzen'], schleswig: ['hering'], ribe: ['hering'], lund: ['hering'], london: ['tuch'], york: ['wolle'], winchester: ['tuch'],
};
// Wie viel ein Ort am Tag gewinnt (Rohstoffe) und wie oft am Tag seine Werkstätten arbeiten
const RAW_RATE = { dorf: 3, halle: 2.5, markt: 2, abtei: 2, burg: 1.5, stadt: 1, mine: 4, spieler: 0 };
const WORK_RUNS = { stadt: 3, markt: 2, abtei: 2, burg: 1, dorf: 1, halle: 1, spieler: 0, mine: 0 };

// ---------------------------------------------------------------- Werkstätten
// in: was verbraucht wird, out: was entsteht; types: wo; realms: nur in diesen Ländern (sonst überall); at: nur an diesen Orten
export const RECIPES = {
  brot: { in: { getreide: 1 }, out: 3, name: 'Bäcker', types: ['stadt', 'markt', 'abtei', 'burg', 'dorf', 'halle'] },
  bier: { in: { getreide: 1 }, out: 2, name: 'Brauer', types: ['abtei', 'stadt', 'markt'], realms: ['en', 'wa', 'sc', 'ir', 'de', 'nl', 'fl', 'dk', 'se', 'no', 'pl', 'pr', 'nd', 'ch', 'at'] },
  met: { in: { honig: 1 }, out: 1, name: 'Metsieder', types: ['abtei', 'stadt', 'markt', 'dorf'], realms: ['pl', 'pr', 'se', 'dk', 'no', 'de'] },
  leder: { in: { haeute: 2 }, out: 1, name: 'Gerber', types: ['stadt', 'markt'] },
  pergament: { in: { haeute: 1 }, out: 1, name: 'Pergamenter', types: ['abtei'] },
  buecher: { in: { pergament: 3 }, out: 1, name: 'Skriptorium', types: ['abtei'], slow: true },
  kerzen: { in: { wachs: 1 }, out: 2, name: 'Kerzenzieher', types: ['abtei', 'stadt'] },
  tuch: { in: { wolle: 2, farbstoff: 1 }, out: 1, name: 'Weber und Färber', types: ['stadt'], realms: ['fl', 'nl', 'it', 'fr', 'en', 'de'] },
  leinen: { in: { flachs: 2 }, out: 1, name: 'Leineweber', types: ['stadt', 'markt'], realms: ['fl', 'nl', 'de', 'ch', 'nd', 'fr'] },
  stahl: { in: { eisen: 2, holz: 1 }, out: 1, name: 'Hammerwerk', types: ['stadt', 'markt', 'burg'], realms: ['at', 'it', 'de', 'se', 'ka', 'na'] },
  glas: { in: { holz: 2 }, out: 1, name: 'Glashütte', at: ['venedig', 'nuernberg', 'regensburg'] },
  hering: { in: { salz: 1 }, out: 3, name: 'Heringssalzer', types: ['stadt', 'markt', 'dorf'], realms: ['dk', 'se', 'no', 'nl'], port: true },
  // Handwerkswaren (0.8.52): gemacht, wo der Handwerker arbeitet (gewerke.js), und umso mehr, je besser er ist
  werkzeug: { in: { eisen: 1, holz: 1 }, out: 1, name: 'Grob- und Hufschmied', gewerk: 'grobschmied' },
  naegel: { in: { eisen: 1 }, out: 4, name: 'Nagelschmied', gewerk: 'nagelschmied' },
  waffen: { in: { eisen: 2, holz: 1 }, out: 1, name: 'Speer- und Axtschmied', gewerk: 'waffenschmied' },
  balken: { in: { holz: 3 }, out: 1, name: 'Zimmermann', gewerk: 'zimmermann' },
  truhen: { in: { holz: 2, naegel: 1 }, out: 1, name: 'Schreiner', gewerk: 'schreiner' },
  faesser: { in: { holz: 2 }, out: 1, name: 'Böttcher', gewerk: 'boettcher' },
  holzgeschirr: { in: { holz: 1 }, out: 3, name: 'Drechsler', gewerk: 'drechsler' },
  raeder: { in: { holz: 3, eisen: 1 }, out: 1, name: 'Wagner', gewerk: 'wagner' },
  kleider: { in: { leinen: 1, wolle: 1 }, out: 1, name: 'Schneider', gewerk: 'schneider' },
  schuhe: { in: { leder: 1 }, out: 2, name: 'Schuster', gewerk: 'schuster' },
  saettel: { in: { leder: 2, holz: 1 }, out: 1, name: 'Sattler', gewerk: 'sattler' },
  toepferware: { in: { holz: 1 }, out: 4, name: 'Töpfer', gewerk: 'toepfer' },
  schmuck: { in: { silber: 1 }, out: 1, name: 'Goldschmied', gewerk: 'goldschmied' },
};
export const RECIPE_IDS = Object.keys(RECIPES);

// ---------------------------------------------------------------- Verbrauch
// Am Tag, je Ortsart (große Städte essen mehr)
const CONSUME = {
  stadt: { brot: 4, bier: 1.5, wein: 1, fleisch: 1.2, hering: 1, salz: 0.5, holz: 2, tuch: 0.3, leinen: 0.3, leder: 0.4, kerzen: 0.3, eisen: 0.4, stahl: 0.1, glas: 0.1, gewuerze: 0.1, seide: 0.05, buecher: 0.03, oel: 0.2, met: 0.2, zucker: 0.05, pelze: 0.05, papier: 0.05, alaun: 0.1, farbstoff: 0.1, werkzeug: 0.3, naegel: 0.6, balken: 0.4, truhen: 0.1, faesser: 0.3, holzgeschirr: 0.4, raeder: 0.08, kleider: 0.3, schuhe: 0.5, saettel: 0.06, toepferware: 0.6, schmuck: 0.03, waffen: 0.1 },
  markt: { brot: 2, bier: 0.8, wein: 0.3, fleisch: 0.6, hering: 0.4, salz: 0.3, holz: 1, leder: 0.2, tuch: 0.1, leinen: 0.1, eisen: 0.2, kerzen: 0.1, oel: 0.1, werkzeug: 0.2, naegel: 0.3, faesser: 0.2, holzgeschirr: 0.2, raeder: 0.05, kleider: 0.1, schuhe: 0.3, saettel: 0.04, toepferware: 0.3 },
  dorf: { brot: 1, bier: 0.4, salz: 0.2, holz: 0.5, eisen: 0.1, hering: 0.2, werkzeug: 0.15, naegel: 0.1, schuhe: 0.15, toepferware: 0.2, holzgeschirr: 0.1 },
  halle: { brot: 1, bier: 0.5, salz: 0.2, holz: 0.5, eisen: 0.1, met: 0.2, werkzeug: 0.1, faesser: 0.1, waffen: 0.2 },
  abtei: { brot: 1.5, wein: 1, kerzen: 1, pergament: 0.3, hering: 0.6, oel: 0.1, buecher: 0.05, tuch: 0.05, gewuerze: 0.02, faesser: 0.2, holzgeschirr: 0.2, kleider: 0.1, schuhe: 0.2, toepferware: 0.2, schmuck: 0.02 },
  burg: { brot: 2, wein: 0.8, bier: 1, fleisch: 1, eisen: 0.4, stahl: 0.1, leder: 0.3, tuch: 0.1, holz: 1, stein: 0.3, kerzen: 0.2, salz: 0.3, werkzeug: 0.2, naegel: 0.3, balken: 0.3, faesser: 0.2, saettel: 0.1, waffen: 0.4, schuhe: 0.2, kleider: 0.1, schmuck: 0.02 },
  mine: { brot: 1, bier: 0.5, holz: 1, salz: 0.2, werkzeug: 0.4, balken: 0.3 },
  spieler: { brot: 1, bier: 0.5, salz: 0.2 },
};
const TRADES = new Set(Object.keys(CONSUME));

// ---------------------------------------------------------------- Was ein Ort hat
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// raw: Rohstoffe und Menge am Tag; works: Werkstätten; use: Verbrauch am Tag (wird beim ersten Aufruf am Ort gespeichert)
export function siteEco(s) {
  if (s.eco) return s.eco;
  const raw = {}, type = s.type, rate = RAW_RATE[type] ?? 0;
  const add = (g, n) => { if (GOODS[g] && n > 0) raw[g] = (raw[g] || 0) + n; };
  // Was der Ort schon immer hatte, und seine Schlachttiere geben Häute
  for (const g of s.produces || []) add(g, rate || 1);
  if (raw.fleisch) add('haeute', raw.fleisch * 0.5);
  if (type === 'mine' && s.ore) add(s.ore, 4);
  // Dazu ein, zwei Dinge seiner Gegend
  const reg = REGION_RAW[s.realm];
  if (reg && rate && type !== 'stadt') {
    const list = Object.entries(reg), tot = list.reduce((a, [, w]) => a + w, 0);
    let h = hashStr(s.id);
    for (let k = 0; k < (type === 'dorf' || type === 'halle' ? 2 : 1); k++) {
      let r = (h % 1000) / 1000 * tot; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
      for (const [g, w] of list) { r -= w; if (r <= 0) { add(g, rate * (0.6 + w * 0.15)); break; } }
    }
  }
  for (const g of SPECIAL[s.id] || []) add(g, Math.max(2, rate || 2));
  const gw = gewerkeAt(s);
  const works = RECIPE_IDS.filter((id) => {
    const r = RECIPES[id];
    if (r.gewerk) return (gw[r.gewerk] || 0) > 0;
    if (r.at) return r.at.includes(s.id);
    if (!r.types.includes(type)) return false;
    if (r.realms && !r.realms.includes(s.realm)) return false;
    if (r.port && !s.port) return false;
    return true;
  });
  // Waren, die ein berühmter Ort herstellt, die aber aus einer Werkstatt kommen, macht er auch (Tuch in Ypern)
  for (const g of SPECIAL[s.id] || []) if (RECIPES[g] && !works.includes(g)) works.push(g);
  const size = 1 + (s.cityR || 0) / 15;
  const use = {};
  for (const [g, n] of Object.entries(CONSUME[type] || {})) use[g] = n * size;
  for (const g of s.demands || []) use[g] = (use[g] || 0) + 0.3 * size;
  s.eco = { raw, works, use, trades: TRADES.has(type), size };
  return s.eco;
}
// Für die Texte: was hier entsteht, gemacht wird und gefragt ist
export function siteMakes(s) {
  const e = siteEco(s);
  return [...new Set([...Object.keys(e.raw), ...e.works])];
}
export function siteNeeds(s) {
  const e = siteEco(s), makes = new Set(siteMakes(s));
  return Object.entries(e.use).filter(([g, n]) => n >= 0.3 && !makes.has(g)).sort((a, b) => b[1] - a[1]).map(([g]) => g);
}

// Normalbestand eines Ortes: Wer etwas herstellt, hat viel davon; wer es braucht, hält einen Vorrat
// Die Dörfer in den Lücken (s.klein) führen nur, was sie machen und brauchen
export function ecoTarget(s, g) {
  const e = siteEco(s);
  if (!e.trades) return 0;
  if (e.raw[g] || e.works.includes(g)) return s.klein ? 30 : 50;
  const u = e.use[g] || 0;
  if (u) return Math.round(12 + u * 10);
  return s.klein ? 0 : 6;
}

// ---------------------------------------------------------------- Handelswege
// Nachbarorte über Land (dieselbe Insel oder dasselbe Festland) und Häfen über See
function tradeNet() {
  const W = G.world;
  if (W.tradeNet) return W.tradeNet;
  const list = W.sites.filter((s) => siteEco(s).trades);
  const edges = [], seen = new Set();
  const link = (a, b, sea) => { const k = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`; if (seen.has(k)) return; seen.add(k); edges.push({ a, b, sea }); };
  for (const s of list) {
    const near = sitesNear(W, s.x, s.y, 220 * MAP_S).filter((o) => o !== s && o.land === s.land && siteEco(o).trades).map((o) => [o, Math.hypot(o.x - s.x, o.y - s.y)]).filter(([, d]) => d < 220 * MAP_S).sort((a, b) => a[1] - b[1] || (a[0].id < b[0].id ? -1 : 1)).slice(0, 4);
    for (const [o] of near) link(s, o, false);
    if (s.port) {
      const ports = list.filter((o) => o !== s && o.port).map((o) => [o, Math.hypot(o.x - s.x, o.y - s.y)]).filter(([, d]) => d < 700 * MAP_S).sort((a, b) => a[1] - b[1]).slice(0, 3);
      for (const [o] of ports) link(s, o, true);
    }
  }
  W.tradeNet = edges;
  return edges;
}
// Ist der Handel hier gestört? (Belagerung, gerade geplündert, verödet)
function blocked(s) {
  if (G.siege && G.siege.site === s && G.siege.stage !== 'anmarsch') return true;
  if (G.s.sacked && (G.s.sacked[s.id] || 0) > G.s.day + 20) return true;
  if (G.s.blight && (G.s.blight[s.id] || 0) > G.s.day) return true;
  return false;
}

// ---------------------------------------------------------------- Ein Tag
function roundRnd(x) { const f = Math.floor(x); return f + (Math.random() < x - f ? 1 : 0); }
export function dailyWirtschaft() {
  const W = G.world, season = seasonNow(), towns = G.s.towns;
  if (!W || !towns) return;
  for (const s of W.sites) {
    const e = siteEco(s), town = towns[s.id];
    if (!e.trades || !town) continue;
    // Fleiß der Leute in deinen eigenen Orten (stimmung.js)
    const st = town.stock, cut = (blocked(s) ? 0.3 : 1) * (G.fleissOrt ? G.fleissOrt(s) : 1);
    // Rohstoffe nach Jahreszeit
    for (const [g, n] of Object.entries(e.raw)) st[g] = (st[g] || 0) + roundRnd(n * seasonFactor(g, season) * cut);
    // Werkstätten, solange die Zutaten reichen (Tuch braucht Wolle und Farbstoff, Brot braucht Getreide)
    const runs = WORK_RUNS[s.type] || 0;
    for (const id of e.works) {
      const r = RECIPES[id];
      let n = r.slow ? (G.s.day % 3 === 0 ? 1 : 0) : r.gewerk ? Math.max(1, Math.round(runs * (gewerkeAt(s)[r.gewerk] || 1) / 2))
        : Math.max(1, Math.round(runs * (SPECIAL[s.id] && SPECIAL[s.id].includes(id) ? 2 : 1)));
      for (let k = 0; k < n; k++) {
        // Ein Rest der Zutaten bleibt für den Markt liegen (sonst gäbe es nirgends Getreide zu kaufen)
        if (!Object.entries(r.in).every(([g, q]) => (st[g] || 0) - q >= Math.round(ecoTarget(s, g) * 0.35))) break;
        if ((st[id] || 0) > ecoTarget(s, id) * 2) break;
        for (const [g, q] of Object.entries(r.in)) st[g] -= q;
        st[id] = (st[id] || 0) + r.out;
      }
    }
    // Verbrauch
    for (const [g, n] of Object.entries(e.use)) if (st[g]) st[g] = Math.max(0, st[g] - roundRnd(n));
    // Lager haben Grenzen: Was zu viel ist, geht in die Ferne
    for (const g of GOOD_IDS) { const cap = Math.max(30, ecoTarget(s, g) * 4); if ((st[g] || 0) > cap) st[g] = cap; }
  }
  // Händler tragen Ware vom Überfluss zum Mangel; über See im Winter kaum
  const seaK = season === 3 ? 0.03 : 0.09;
  for (const { a, b, sea } of tradeNet()) {
    if (blocked(a) || blocked(b)) continue;
    const ta = towns[a.id], tb = towns[b.id];
    if (!ta || !tb) continue;
    for (const g of GOOD_IDS) {
      const qa = ecoTarget(a, g), qb = ecoTarget(b, g);
      if (!qa || !qb) continue;
      const pa = (ta.stock[g] || 0) / qa, pb = (tb.stock[g] || 0) / qb, d = pa - pb;
      if (Math.abs(d) < 0.2) continue;
      const n = Math.min(8, Math.floor(Math.abs(d) * Math.min(qa, qb) * (sea ? seaK : 0.12)));
      if (n <= 0) continue;
      const from = d > 0 ? ta : tb, to = d > 0 ? tb : ta;
      const k = Math.min(n, from.stock[g] || 0);
      from.stock[g] -= k; to.stock[g] = (to.stock[g] || 0) + k;
    }
  }
}

// ---------------------------------------------------------------- Messen
// Champagnemessen reihum (Lagny, Bar-sur-Aube, Provins im Mai, Troyes im Sommer, Provins im Herbst, Troyes im Winter;
// gibt es einen Ort nicht, übernimmt der nächste), dazu die Schonischen Märkte im Herbst und St. Giles in Winchester.
// Auf einer Messe gibt es viel fremde Ware, Händler kaufen mehr, und die Preise sind besser.
const FAIRS = [
  { at: ['lagny', 'troyes'], season: 0, half: 0, name: 'Messe von Lagny' }, { at: ['barsuraube', 'troyes'], season: 0, half: 1, name: 'Messe von Bar-sur-Aube' },
  { at: ['provins'], season: 1, half: 0, name: 'Maimesse von Provins' }, { at: ['troyes'], season: 1, half: 1, name: 'Heiße Messe von Troyes' },
  { at: ['provins'], season: 2, half: 0, name: 'Herbstmesse von Provins' }, { at: ['troyes'], season: 3, half: 1, name: 'Kalte Messe von Troyes' },
  { at: ['lund', 'schleswig', 'ribe'], season: 2, half: 1, name: 'Schonische Märkte', goods: ['hering', 'salz', 'tuch', 'bier', 'wachs', 'pelze'] },
  { at: ['winchester'], season: 2, half: 1, name: 'Messe von St. Giles', goods: ['tuch', 'wein', 'wolle', 'wachs', 'gewuerze'] },
];
const FAIR_GOODS = ['tuch', 'leinen', 'seide', 'gewuerze', 'alaun', 'wachs', 'pelze', 'leder', 'wein', 'glas', 'farbstoff', 'zucker'];
function fairSite(f) { for (const id of f.at) { const s = G.world.sites.find((x) => x.id === id); if (s) return s; } return null; }
// Welche Messe läuft heute (oder gar keine)? Eine Messe dauert die halbe Jahreszeit.
export function fairsNow() {
  if (!G.world || !G.s) return [];
  const season = seasonNow(), half = ((G.s.day - 1) % DAYS_PER_SEASON) < DAYS_PER_SEASON / 2 ? 0 : 1;
  return FAIRS.filter((f) => f.season === season && f.half === half).map((f) => ({ ...f, site: fairSite(f) })).filter((f) => f.site && !ortBelagert(f.site));
}
export function fairAt(s) { return fairsNow().find((f) => f.site === s) || null; }
// Der Messe-Ort bekommt viel Ware; zum Beginn wird ausgerufen
export function dailyFairs() {
  // F5: Liegt ein Heer vor dem Messeort, bleiben die Kaufleute weg
  const season = seasonNow(), half = ((G.s.day - 1) % DAYS_PER_SEASON) < DAYS_PER_SEASON / 2 ? 0 : 1, first = ((G.s.day - 1) % DAYS_PER_SEASON) % (DAYS_PER_SEASON / 2) === 0;
  if (first) for (const f of FAIRS) {
    const s = f.season === season && f.half === half && fairSite(f);
    if (s && ortBelagert(s)) log(`Die ${f.name} fällt aus: ${s.name} wird belagert, die Kaufleute bleiben fern.`, 'info');
  }
  for (const f of fairsNow()) {
    const town = G.s.towns[f.site.id];
    if (!town) continue;
    for (const g of f.goods || FAIR_GOODS) town.stock[g] = Math.max(town.stock[g] || 0, 40 + Math.floor(Math.random() * 30));
    const first = ((G.s.day - 1) % DAYS_PER_SEASON) % (DAYS_PER_SEASON / 2) === 0;
    if (first) log(`Herolde rufen aus: In ${f.site.name} beginnt die ${f.name}. Kaufleute aus allen Ländern bringen ihre Ware; die Preise sind gut, solange sie dauert.`, 'gold');
  }
}
// Auf der Messe: billiger kaufen, besser verkaufen
export function fairPriceF(s, buying) { return fairAt(s) ? (buying ? 0.85 : 1.12) : 1; }

// ---------------------------------------------------------------- Zollstationen
// An Brücken großer Straßen und vor den Toren der ummauerten Städte stehen Zöllner mit Schranke. Wer mit Ladung
// vorbeikommt, zahlt einen Teil vom Wert; im eigenen Land, für Verbündete der Herren und mit leeren Händen nicht.
export function tollStations() {
  const W = G.world;
  if (!W) return [];
  if (W.tolls) return W.tolls;
  const out = [], N = W.N;
  // Vor den Toren der ummauerten Städte: am Straßenfeld kurz vor dem Mauerring (am ersten Tor mit Weg davor)
  for (const s of W.sites) {
    if (s.type !== 'stadt' || !s.cityWall) continue;
    const gate = (s.cityPlan && s.cityPlan.gates || []).map(([x, y]) => { const d = cityGateDir(s, x, y); return d && [x + d[0] * 2, y + d[1] * 2]; })
      .find((q) => q && W.tiles[q[1] * N + q[0]] === T.ROAD);
    if (gate) { out.push({ x: gate[0] + 0.5, y: gate[1] + 0.5, site: s.id, kind: 'tor', name: `Zoll vor ${s.name}`, rate: 0.04 }); continue; }
    const r = (s.clear || 8) + 2;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = Math.floor(s.x + Math.cos(a) * r), y = Math.floor(s.y + Math.sin(a) * r);
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1 || W.tiles[y * N + x] !== T.ROAD) continue;
      if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 6)) continue;
      out.push({ x: x + 0.5, y: y + 0.5, site: s.id, kind: 'tor', name: `Zoll vor ${s.name}`, rate: 0.04 });
      break;
    }
  }
  // An Brücken: das Brückenfeld am nächsten zu einer Stadt oder Burg (nicht mehr als eine je Ort)
  const bridges = [];
  for (let i = 0; i < W.tiles.length; i += 1) if (W.tiles[i] === T.BRIDGE) bridges.push(i);
  const used = new Set();
  for (const i of bridges) {
    const x = i % N, y = Math.floor(i / N);
    let best = null, bd = 24 * MAP_S;
    for (const s of W.sites) { if (s.type !== 'stadt' && s.type !== 'markt') continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
    if (!best || used.has(best.id)) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 40)) continue;
    // Zöllner stehen am Brückenkopf, auf dem Weg neben der Brücke
    let foot = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const j = (y + dy) * N + x + dx; if (W.tiles[j] === T.ROAD) { foot = [x + dx, y + dy]; break; } }
    if (!foot) continue;
    used.add(best.id);
    out.push({ x: foot[0] + 0.5, y: foot[1] + 0.5, site: best.id, kind: 'bruecke', name: `Brückenzoll bei ${best.name}`, rate: 0.05 });
  }
  W.tolls = out;
  return out;
}
// Wert der Ladung (nach Grundpreis)
export function cargoWorth(cargo) { return Object.entries(cargo || {}).reduce((a, [g, n]) => a + (GOODS[g] ? GOODS[g].base * Math.max(0, n) : 0), 0); }
// Zoll fällig? Gibt die Station und den Betrag zurück (frei: 0 mit Grund)
export function tollFor(t, cargo, freeWhy) {
  const worth = cargoWorth(cargo);
  if (worth <= 0) return { due: 0, why: 'leer' };
  if (freeWhy) return { due: 0, why: freeWhy };
  return { due: Math.max(1, Math.round(worth * t.rate)), why: null };
}
export function clampStock(n) { return clamp(n, 0, 9999); }

// Vorbeiziehen: Einmal am Tag je Zollstelle, nur mit Ladung. Im eigenen Land und bei Verbündeten der Herren frei.
// Reicht das Gold nicht, nehmen die Zöllner Ware.
let tollT = 0;
export function tollTick(dt) {
  tollT -= dt;
  if (tollT > 0) return;
  tollT = 0.4;
  const p = G.s && G.s.player;
  if (!p || p.dead || G.s.abroad) return;
  if (G.mp && G.mp.role === 'guest') zollGast();
  for (const t of tollStations()) {
    if (Math.abs(t.x - p.x) > 3.2 || Math.abs(t.y - p.y) > 3.2) continue;
    // Für den Herrn mit seinem Gefolge heben die Zöllner den Schlagbaum (W5)
    if (!zollBelegt(t) && Math.hypot(t.x - p.x, t.y - p.y) < 3) t.offenBis = Math.max(t.offenBis || 0, G.time + 3);
    if (Math.hypot(t.x - p.x, t.y - p.y) > 2) continue;
    const paid = G.s.tollPaid || (G.s.tollPaid = {});
    const key = `${t.site}:${t.kind}`;
    if (paid[key] === G.s.day) continue;
    const s = G.world.sites.find((x) => x.id === t.site);
    const free = !s ? 'frei' : G.ownLand && G.ownLand(s) ? `In deinem Land winken dich die Zöllner bei ${s.name} durch.` : G.allyOf && G.allyOf(s.faction) ? `Als Freund der Herren von ${s.name} zahlst du dort keinen Zoll.` : null;
    const r = tollFor(t, G.s.cargo, free);
    if (r.why === 'leer') continue;
    paid[key] = G.s.day;
    if (!r.due) { if (free && free !== 'frei') log(free, 'good'); continue; }
    // Ein Zöllner kommt heran und zählt die Ladung (nur zu sehen, du musst nicht warten)
    if (!zollBelegt(t)) t.halt = { spieler: true, t0: G.time, bis: G.time + 4.5, wagen: { x: p.x, y: p.y } };
    if (G.s.gold >= r.due) {
      G.s.gold -= r.due;
      log(`${t.name}: Die Zöllner zählen deine Ladung und nehmen ${r.due} Gold (${Math.round(t.rate * 100)} % vom Wert).`, 'info');
      continue;
    }
    // Kein Gold: Sie nehmen Ware, die wertvollste zuerst
    let need = r.due - G.s.gold; G.s.gold = 0;
    const took = [];
    for (const g of Object.keys(G.s.cargo).sort((a, b) => GOODS[b].base - GOODS[a].base)) {
      while (need > 0 && G.s.cargo[g] > 0) { G.s.cargo[g]--; need -= GOODS[g].base; took.push(g); }
      if (G.s.cargo[g] <= 0) delete G.s.cargo[g];
      if (need <= 0) break;
    }
    log(`${t.name}: Kein Gold für den Zoll. Die Zöllner behalten ${took.length} ${took.length === 1 ? 'Stück' : 'Stück'} deiner Ladung.`, 'bad');
  }
}
// ---------------------------------------------------------------- Zollkontrolle (W5)
// Bauernkarren, Händlerwagen und Gaukler halten vor der Schranke. Ein Zöllner geht zum Wagen und sieht die Ladung
// durch, dann hebt sich der Schlagbaum, und der Zug fährt weiter; wer danach kommt, wartet dahinter. Liegt die
// Zollstelle in deinem Land, geht der Zoll an dich. Die Gruppen rechnet der Gastgeber; Gäste sehen den Halt über ein
// Merkmal der Gruppe (mpwelt.js, Bit 16) und spielen den Zöllner selbst nach.
// Der Wagen hält ZOLL_HALT Felder vor dem Schlagbaum; wer dahinter ankommt, wartet ZOLL_REIHE Felder weiter hinten
const ZOLL_HALT = 2, ZOLL_REIHE = 2.6, ZOLL_ZEIT = [7, 10], ZOLL_OFFEN = 5, ZOLL_WAGEN = new Set(['karren', 'handel', 'gaukler']);
let zollW = null, zollGrid = null;
function zollGitter() {
  const W = G.world;
  if (zollW === W && zollGrid) return zollGrid;
  zollW = W; zollGrid = new Map();
  for (const t of tollStations()) {
    const k = `${Math.floor(t.x / 16)},${Math.floor(t.y / 16)}`;
    if (!zollGrid.has(k)) zollGrid.set(k, []);
    zollGrid.get(k).push(t);
  }
  return zollGrid;
}
// Die nächste Zollstelle im Umkreis r (bis 16 Felder) oder null
export function zollStelleBei(x, y, r) {
  if (!G.world) return null;
  const gr = zollGitter(), cx = Math.floor(x / 16), cy = Math.floor(y / 16);
  let best = null, bd = r;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of gr.get(`${cx + i},${cy + j}`) || []) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
// Steht gerade jemand an der Schranke (ein Zug in der Kontrolle oder der Zöllner beim Helden)?
export function zollBelegt(t) {
  const h = t && t.halt;
  if (!h) return false;
  if (G.time > h.bis + 0.5 || (!h.spieler && !G.groups.includes(h.g))) { t.halt = null; if (h.spieler) t.offenBis = Math.max(t.offenBis || 0, G.time + 2); return false; }
  return true;
}
const zollWagen = (g) => g.members.some((m) => m.wagon && ZOLL_WAGEN.has(m.wagon));
// Aus dem Gruppenschritt (units.js): true, solange der Zug an der Schranke steht
export function zollHalt(g) {
  const h = g.zollHalt;
  if (h) {
    if (g.engaged || g.feud || !g.members.length) { zollLos(g, false); return false; }
    if (G.time < h.bis) return true;
    zollLos(g, true);
    return false;
  }
  if (!g.path || g.army || g.engaged || g.feud || g.mirror || (g.zollChk || 0) > G.time) return false;
  g.zollChk = G.time + 0.4;
  if (!g.local || !zollWagen(g)) {
    // Fußvolk, Pilger und Reiter gehen durch; der Schlagbaum hebt sich für sie
    const t = zollStelleBei(g.x, g.y, 2.4);
    if (t && !zollBelegt(t)) t.offenBis = Math.max(t.offenBis || 0, G.time + 3);
    return false;
  }
  const t = zollStelleBei(g.x, g.y, ZOLL_HALT + ZOLL_REIHE);
  if (!t || (g.zollDurch && g.zollDurch.includes(t.key || zollKey(t)))) return false;
  // Nur wer auf die Schranke zufährt; wer schon vorbei ist, fährt weiter
  const nx = g.path[g.pathI];
  // Liegt die Schranke hinter dem Zug, lässt er sie aus (Fahrtrichtung, nicht Abstand: die Wegpunkte liegen oft weit auseinander)
  if (nx && (nx.x - g.x) * (t.x - g.x) + (nx.y - g.y) * (t.y - g.y) < 0) { (g.zollDurch || (g.zollDurch = [])).push(zollKey(t)); return false; }
  // Steht schon einer an der Schranke: mit Abstand dahinter warten, aber nicht ewig (nach 30 s ohne Kontrolle durch)
  if (zollBelegt(t)) {
    g.zollChk = 0;
    if (!g.zollWarte) g.zollWarte = G.time;
    if (G.time - g.zollWarte < 30) return true;
    g.zollWarte = 0; (g.zollDurch || (g.zollDurch = [])).push(zollKey(t)); return false;
  }
  g.zollWarte = 0;
  // Sonst bis an den Schlagbaum heranfahren
  if (Math.hypot(g.x - t.x, g.y - t.y) > ZOLL_HALT) { g.zollChk = G.time + 0.1; return false; }
  const wagen = g.members.find((m) => m.wagon) || g.members[0];
  const bis = G.time + ZOLL_ZEIT[0] + Math.random() * (ZOLL_ZEIT[1] - ZOLL_ZEIT[0]);
  g.zollHalt = { k: zollKey(t), t, bis };
  t.halt = { g, t0: G.time, bis, wagen };
  t.offenBis = 0;
  zollEinnahme(t, g);
  return true;
}
function zollKey(t) { return t.key || (t.key = `${t.site}:${t.kind}`); }
function zollLos(g, fertig) {
  const h = g.zollHalt;
  g.zollHalt = null;
  if (!h) return;
  (g.zollDurch || (g.zollDurch = [])).push(h.k);
  if (h.t.halt && h.t.halt.g === g) { h.t.halt = null; if (fertig) h.t.offenBis = G.time + ZOLL_OFFEN; }
}
// In deinem Land: Der Zoll der fremden Wagen geht an dich (Bauernkarren nach dem Wert der Ladung, Händler mehr)
function zollEinnahme(t, g) {
  const s = siteByIdW(t.site);
  if (!s || !(G.ownLand && G.ownLand(s))) return;
  const worth = g.load && GOODS[g.load.good] ? GOODS[g.load.good].base * g.load.n : g.type === 'haendler' ? 160 : 60;
  const due = Math.max(1, Math.round(worth * t.rate));
  G.s.gold += due;
  G.s.zollEin = (G.s.zollEin || 0) + due;
  const p = G.s.player;
  if (p && Math.hypot(p.x - t.x, p.y - t.y) < 30) G.fx.push({ kind: 'text', x: t.x + 1.1, y: t.y - 0.9, text: `+${due} Zoll`, color: '#ffd84a', t: 0, dur: 2.2 });
}
function siteByIdW(id) { return G.world && G.world.sites.find((x) => x.id === id); }
// Gast: Züge, die beim Gastgeber an der Schranke stehen (g.zollStand), zeigen hier dieselbe Kontrolle
let zollGastFrueher = new Set();
function zollGast() {
  const jetzt = new Set();
  for (const g of G.groups) {
    if (!g.mirror || !g.zollStand || !g.members.length) continue;
    const t = zollStelleBei(g.tx ?? g.x, g.ty ?? g.y, ZOLL_HALT + 1.5);
    if (!t) continue;
    jetzt.add(t);
    if (!t.halt || t.halt.g !== g) t.halt = { g, t0: G.time, bis: G.time + 6, wagen: g.members.find((m) => m.wagon) || g.members[0], gast: true };
    else t.halt.bis = Math.max(t.halt.bis, G.time + 2.2);
  }
  for (const t of zollGastFrueher) if (!jetzt.has(t) && t.halt && t.halt.gast) { t.halt = null; t.offenBis = G.time + ZOLL_OFFEN; }
  zollGastFrueher = jetzt;
}

// Für die Tests: Zahl der Handelswege
export function netSize() { return G.world ? tradeNet().length : 0; }
