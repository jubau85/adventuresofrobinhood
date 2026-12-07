// Lehnswesen (DESIGN.md „Lehnswesen, Heerfolge, Versorgung und Sold“): wer welchen Ort hält, wem die Herren folgen und
// wovon sie leben.
// - Halter eines Ortes: ein Herr (herren.js, 'g:…' oder 'b:…'), eine Partei (Krongut, Kirchengut, Gildestadt: ihr
//   Schlüssel in FACTIONS, wie bisher der Burgbesitz in shires.js), du ('spieler') oder ein Mitspieler ('p:<Sitz>').
//   Am Anfang hält jeder weltliche und geistliche Herr die Orte seiner Gebiete der Karte 1194, alle übrigen Orte die
//   Partei des Ortes. Der Spielstand trägt nur die Abweichungen davon (G.s.lehen.orte).
// - Herrscher (war.js ALLEGIANCE): der König, Kaiser oder Fürst, dem eine Partei in einem Land folgt. In England folgen
//   die Sachsen Richard und die Normannen Johann, in der Normandie folgen die Normannen Richard.
// - Die Herren leben von den Abgaben ihrer Orte. Davon zahlen sie ihre Hausmacht (Sold je Mann und Tag), der Rest geht
//   in ihren Schatz. Wer nicht zahlen kann, dem laufen Leute fort. Das Krongut füllt die Kasse des Herrschers.
// - Schwierigkeit (vier Grade, zusätzlich zur Farbe jedes Herrn): wie reich und wie klug die Herren sind, wie früh sie
//   dir grollen, wie stark ihre Leute zuschlagen und wie treu die Vasallen ihrem Herrscher folgen.
// - Versorgung und Sold (Stufe B): Die Vasallen zahlen ihrem Herrscher einen Lehnszins. Aus Krongut, Zins und Zöllen
//   füllt sich die Kronkasse; daraus bekommen die drei Heerführer des Herrschers Sold und Handgeld. Ist die Kasse leer,
//   wirbt niemand mehr, und die Leute laufen fort. Ein Heerzug kostet Verpflegung je Mann und Tag, unterwegs gehen
//   Leute verloren (im Winter mehr), und wer einen Schatz hat, kann für einen Zug Söldner dazunehmen. So führt ein Graf
//   kein riesiges Heer, kann aber mit Geld, Land und Bündnissen wachsen.
// - Politik der Herren (Stufe D, haeuser.js): Fehden mit Heerzügen, Afterlehen, Heirat, Erbe, Bündnisse, Aufstand.
// Stand: G.s.lehen = { orte: { Ort: Halter }, h: { Herr: { gold, men, gen, partei, ruest, mauer, plan } }, krone: { Heer: { gold, inc, sold, pleite } } }.
// ruest, mauer und plan setzt der Rat der Herren (herrsinn.js).
// Im Mehrspieler rechnet der Gastgeber; G.s.lehen gehört zur gemeinsamen Welt (mp.js SHARED_KEYS).

import { G } from './state.js';
import { FACTIONS, DAYS_PER_SEASON } from './data.js';
import { herren, herrById, herrState, herrDisplayName, herrOrtHerr } from './herren.js';
import { siteGebiet } from './herrschaften.js';
import { ALLEGIANCE, OATH_BY_REALM, THEATERS, theaterOf } from './war.js';
import { HOSTS } from './heerfuehrer.js';
import { wesenAus, wesenAnteil } from './wesen.js';
import { TINKTUREN } from './heraldry.js';

// ---------------------------------------------------------------- Schwierigkeit
// inc: Einkommen der Herren, smart: wie oft ein Herr das Klügste tut, groll: wie stark er dir nachträgt, fehde: ab
// welchem Groll er dir die Fehde ansagt, raid: Stärke seiner Leute, folge: wie bereitwillig Vasallen dem Herrscher folgen
export const DIFFICULTY = {
  leicht: { name: 'Leicht', inc: 0.75, smart: 0.35, groll: 0.7, fehde: -75, raid: 0.8, folge: 0.85,
    text: 'Die Herren wirtschaften gemächlich, verzeihen viel und lassen dich lange in Ruhe.' },
  mittel: { name: 'Mittel', inc: 0.95, smart: 0.6, groll: 1, fehde: -60, raid: 1, folge: 1,
    text: 'Die Herren rechnen mit ihren Mitteln, merken sich, was du ihnen antust, und folgen ihrem König meist.' },
  schwer: { name: 'Schwer', inc: 1.15, smart: 0.85, groll: 1.25, fehde: -45, raid: 1.2, folge: 1.1,
    text: 'Die Herren sind reich und gerissen, grollen schnell und nutzen jede Schwäche.' },
  meisterlich: { name: 'Meisterlich', inc: 1.35, smart: 0.97, groll: 1.5, fehde: -35, raid: 1.4, folge: 1.2,
    text: 'Die Herren spielen wie Fürsten: Sie wählen fast immer das Klügste, schmieden Bündnisse und lassen keine Blöße ungenutzt.' },
};
export const DIFF_IDS = Object.keys(DIFFICULTY);
export function difficulty() { return DIFFICULTY[(G.s && G.s.difficulty) || 'leicht'] || DIFFICULTY.leicht; }

// ---------------------------------------------------------------- Stand
export function lehen() {
  if (!G.s) return { orte: {}, h: {}, krone: {} };
  const L = G.s.lehen || (G.s.lehen = {});
  if (!L.orte) L.orte = {};
  if (!L.h) L.h = {};
  if (!L.krone) L.krone = {};
  return L;
}
const lhGast = () => !!(G.mp && G.mp.role === 'guest');

// ---------------------------------------------------------------- Gebiete und ihre Herren
// Welcher Herr ein Gebiet der Karte 1194 als Lehen hält (herren.js setzt l.lehen); Sheriffs halten keines
let lhGebW = null, lhGeb = null;
function lhGebietHerren() {
  const L = herren();
  if (lhGeb && lhGebW === G.world) return lhGeb;
  lhGebW = G.world; lhGeb = new Map();
  for (const l of L) for (const g of l.lehen || []) if (!lhGeb.has(g)) lhGeb.set(g, l);
  return lhGeb;
}
export function gebietHerr(gid) { return gid ? lhGebietHerren().get(gid) || null : null; }

// ---------------------------------------------------------------- Halter je Ort
// Lager, Gruben, Klausen und deine eigene Burg haben keinen Halter (sie zahlen keine Abgaben an einen Herrn)
const LH_OHNE = new Set(['mine', 'einsiedelei', 'lager', 'spieler']);
export function ortHatHalter(s) { return !!s && !LH_OHNE.has(s.type); }
export function startHalter(s) {
  if (!ortHatHalter(s)) return null;
  const w = herrOrtHerr(s.id);
  if (w) return w;
  const g = siteGebiet(s, G.world), l = g && gebietHerr(g.id);
  return l ? l.id : s.faction || null;
}
export function ortHalter(s) {
  if (!ortHatHalter(s)) return null;
  const o = lehen().orte[s.id];
  return o !== undefined ? o : startHalter(s);
}
let lhVer = 0;
export function setOrtHalter(s, h) {
  if (!ortHatHalter(s)) return;
  const L = lehen();
  if (h === startHalter(s)) delete L.orte[s.id]; else L.orte[s.id] = h;
  lhVer++;
  G.shireTint = null;
}
// Alle Orte je Halter (neu, sobald sich ein Halter ändert oder der Gastgeber einen neuen Stand schickt)
let lhIdx = null;
function lhIndex() {
  const L = lehen();
  if (lhIdx && lhIdx.orte === L.orte && lhIdx.ver === lhVer && lhIdx.W === G.world) return lhIdx;
  const by = new Map();
  for (const s of G.world.sites) {
    const h = ortHalter(s);
    if (!h) continue;
    if (!by.has(h)) by.set(h, []);
    by.get(h).push(s);
  }
  lhIdx = { orte: L.orte, ver: lhVer, W: G.world, by };
  return lhIdx;
}
export function halterOrte(h) { return G.world ? (lhIndex().by.get(h) || []).slice() : []; }
export function alleHalter() { return G.world ? [...lhIndex().by.keys()] : []; }

// ---------------------------------------------------------------- Parteien und Herrscher
// Partei eines Herrn: aus seinem Sitz (herren.js l.partei), später auch gewechselt (Aufstand, Stufe D)
export function herrPartei(l) { const k = l && lehen().h[l.id]; return (k && k.partei) || (l && l.partei) || null; }
// Partei eines Halters (für den Krieg und die Farben): Parteien sind sie selbst, Herren die ihre
export function halterPartei(h) {
  if (!h) return null;
  if (FACTIONS[h]) return h;
  const l = herrById(h);
  return l ? herrPartei(l) : null;
}
export const isHerrHalter = (h) => typeof h === 'string' && (h.startsWith('g:') || h.startsWith('b:'));

// Herrscher, dem eine Partei an einem Ort folgt (ALLEGIANCE-Schlüssel)
const lhHostFac = (k) => ALLEGIANCE[k] && HOSTS[ALLEGIANCE[k].host] ? HOSTS[ALLEGIANCE[k].host].faction : null;
export function herrscherVon(partei, site) {
  if (!partei) return null;
  const th = site && theaterOf(site);
  if (th) {
    const k = Object.keys(THEATERS[th].sides).find((x) => THEATERS[th].sides[x] === partei);
    if (k) return k;
  }
  const cand = (site && OATH_BY_REALM[site.realm]) || [];
  return cand.find((k) => lhHostFac(k) === partei) || Object.keys(ALLEGIANCE).find((k) => lhHostFac(k) === partei) || null;
}
const lhSite = (id) => G.world.sites.find((s) => s.id === id) || null;
// Lehnsherr eines Herrn: der Herrscher seiner Partei in seinem Land
export function lehnsherr(l) { return l && !l.herrscher ? herrscherVon(herrPartei(l), lhSite(l.seat)) : null; }
export function herrscherName(k) { return ALLEGIANCE[k] ? ALLEGIANCE[k].name : ''; }
// Alle Vasallen eines Herrschers (lebende Herren, Sheriffs eingeschlossen)
export function vasallenVon(k) { return herren().filter((l) => lehnsherr(l) === k); }

// ---------------------------------------------------------------- Namen und Farben der Halter
export function halterName(h) {
  if (!h) return 'niemand';
  if (h === 'spieler' || (G.mp && G.mp.seat && h === `p:${G.mp.seat}`)) return 'du';
  if (typeof h === 'string' && h.startsWith('p:')) { const i = G.mpSeatInfo ? G.mpSeatInfo(h.slice(2)) : null; return (i && i.name) || 'ein Mitspieler'; }
  const l = herrById(h);
  if (l) return herrDisplayName(l);
  return FACTIONS[h] ? FACTIONS[h].short : String(h);
}
// Farbe eines Herrn: das Feld seines Wappens, sonst die Farbe seines Gebiets (Bischöfe: die Farbe der Kirche)
export function herrFarbe(l) {
  const a = G.herrWappen ? G.herrWappen(l) : null;
  if (a && a.field) return TINKTUREN[a.field] || a.field;
  return l.color || (FACTIONS[herrPartei(l)] || {}).color || '#8a8070';
}

// ---------------------------------------------------------------- Wesen der Herren
// Weltliche Herren eher Rot und Blau, geistliche eher Gelb und Grün; fest aus der Kennung und dem Erben
export function herrWesen(l) {
  if (!l) return null;
  const o = herrState(l), geistlich = l.kind === 'bischof' || l.kind === 'abt';
  return wesenAus(`h:${l.id}#${o.gen || 0}`, geistlich ? { gelb: 2, gruen: 2, blau: 1, rot: 0.4 } : { rot: 2, blau: 1.6, gelb: 1.2, gruen: 1 });
}

// ---------------------------------------------------------------- Abgaben, Hausmacht, Schatz
export const ORT_ABGABE = { stadt: 15, markt: 8, abtei: 6, halle: 6, dorf: 3, burg: 10 };
export const LH_SOLD = 0.8;          // Gold je Mann und Tag (Ritter mehr, Knechte weniger)
// Ein verheerter Ort zahlt weniger (dynamics.js G.s.damage, G.s.raided)
// Kleine Dörfer in den Lücken (doerfer.js) zahlen nur wenig
export function abgabeWert(s) { return s.klein ? 1 : ORT_ABGABE[s.type] || 0; }
export function ortAbgabe(s) { return abgabeWert(s) * ortErtrag(s); }
// Was ein Ort nach einem Überfall noch zahlt (dynamics.js G.s.raided, G.s.blight; fehden.js): gleich danach knapp ein
// Drittel, dann in ORT_ERHOLUNG Tagen wieder voll; solange er verödet ist, höchstens die Hälfte
export const ORT_ERHOLUNG = 20;
export function ortErtrag(s) {
  if (!s || !G.s) return 1;
  let k = 1;
  const r = G.s.raided && G.s.raided[s.id];
  if (r != null && G.s.day - r < ORT_ERHOLUNG) k = Math.min(k, 0.3 + 0.7 * Math.max(0, G.s.day - r) / ORT_ERHOLUNG);
  if (G.s.blight && (G.s.blight[s.id] || 0) > G.s.day) k = Math.min(k, 0.5);
  return k;
}
// Gold am Tag aus allen Orten eines Halters
export function halterEinkommen(h) {
  let g = 0;
  for (const s of halterOrte(h)) g += ortAbgabe(s);
  return g;
}
export function herrEinkommen(l) { return Math.round(halterEinkommen(l.id) * difficulty().inc); }
// Wie viel seines Einkommens ein Herr für seine Hausmacht ausgibt: Rot hält viele Männer, Blau spart, Gelb gibt es für
// Feste aus; Bischöfe und Äbte halten weniger Bewaffnete
function herrWehrAnteil(l) {
  const w = herrWesen(l), geistlich = l.kind === 'bischof' || l.kind === 'abt';
  const a = 0.5 + 0.3 * wesenAnteil(w, 'rot') - 0.1 * wesenAnteil(w, 'blau') - 0.08 * wesenAnteil(w, 'gelb') + 0.05 * wesenAnteil(w, 'gruen');
  return geistlich ? a * 0.6 : a;
}
export function hausmachtZiel(l, inc = herrEinkommen(l)) { return Math.max(4, Math.floor((inc * herrWehrAnteil(l)) / LH_SOLD)); }
// Kasse eines Herrn: Schatz und Hausmacht (beim ersten Blick aus seinem Land geschätzt)
export function herrKasse(l) {
  const H = lehen().h;
  let k = H[l.id];
  if (!k) {
    const inc = herrEinkommen(l);
    k = H[l.id] = { gold: Math.round(inc * (8 + Math.random() * 20)), men: Math.round(hausmachtZiel(l, inc) * (0.6 + Math.random() * 0.4)), gen: herrState(l).gen || 0 };
  }
  return k;
}
// ---------------------------------------------------------------- Kronkasse, Lehnszins, Heerzüge (Stufe B)
export const LH_ZINS = 0.12;         // Anteil am Einkommen, den ein Vasall seinem Herrscher zahlt
export const LH_AFTERZINS = 0.15;    // so viel zahlt ein Herr, der einem anderen Herrn untertan ist (haeuser.js), diesem
export const LH_KRONSOLD = 0.25;      // Gold je Mann und Tag für die Leute der Heerführer (Krone)
export const LH_HANDGELD = 1;        // Gold je neu geworbenem Mann der Heerführer
export const LH_FELD = 0.35;         // Verpflegung je Mann und Tag auf einem Heerzug (zum Sold dazu)
export const LH_SOELDNER = 3;        // Handgeld je Söldner für einen Heerzug, dazu doppelter Sold
const KRONE_GRUND = 26;              // Zölle, Münze, Gerichtsgefälle: jede Krone hat wenigstens das
const lhSiteOf = (id) => (G.world ? G.world.sites.find((s) => s.id === id) : null);
// Lehnsherr eines Herrn, der einem anderen Herrn untertan ist (Afterlehen, haeuser.js); sonst null
export function herrOben(l) {
  const id = l && G.s && (lehen().oben || {})[l.id], o = id && herrById(id);
  return o && !herrState(o).dead ? o : null;
}
// Zahlt er seinem Herrscher gerade keinen Zins? Im Aufstand, nach einem Vergleich, oder er zahlt seinem Lehnsherrn
function lhZinsfrei(l) { const k = lehen().h[l.id]; return !!k && (!!k.aufstand || (k.zinsfrei || 0) > G.s.day); }
// Heer (heerfuehrer.js HOSTS), dem ein Herr folgt: das seiner Partei in seinem Land
export function herrHost(l) {
  if (!l) return null;
  const f = herrPartei(l), s = lhSiteOf(l.seat);
  const h = Object.keys(HOSTS).find((k) => HOSTS[k].faction === f && s && HOSTS[k].home.includes(s.realm));
  if (h) return h;
  const a = ALLEGIANCE[lehnsherr(l)];
  return a && HOSTS[a.host] ? a.host : null;
}
// Täglich neu gerechnet: Krongut, Zins der Vasallen und Grundertrag je Heer
let lhKronCache = null;
function lhKronStand() {
  const key = `${G.s.day}|${G.s.difficulty || ''}|${lhVer}|${herren().length}`;
  if (lhKronCache && lhKronCache.key === key) return lhKronCache.m;
  const m = new Map();
  for (const [h, H] of Object.entries(HOSTS)) {
    let gut = 0;
    for (const s of halterOrte(H.faction)) if (H.home.includes(s.realm)) gut += ortAbgabe(s);
    m.set(h, { gut, zins: 0, vas: 0 });
  }
  for (const l of herren()) {
    if (herrState(l).dead) continue;
    const e = m.get(herrHost(l));
    if (!e) continue;
    e.vas++;
    if (!lhZinsfrei(l) && !herrOben(l)) e.zins += halterEinkommen(l.id) * LH_ZINS;
  }
  lhKronCache = { key, m };
  return m;
}
// Einnahmen einer Krone am Tag: { gut, zins, grund, sum, vas }
export function kroneEinkommen(h) {
  const e = lhKronStand().get(h) || { gut: 0, zins: 0, vas: 0 }, D = difficulty();
  const gut = Math.round(e.gut * D.inc), zins = Math.round(e.zins * D.inc), grund = Math.round(KRONE_GRUND * D.inc);
  return { gut, zins, grund, sum: gut + zins + grund, vas: e.vas };
}
// Kasse eines Herrschers (Schlüssel: sein Heer in heerfuehrer.js HOSTS)
export function kroneKasse(h) {
  const K = lehen().krone;
  return K[h] || (K[h] = { gold: Math.round(kroneEinkommen(h).sum * 15), pleite: false });
}
// Was die Leute der Heerführer eines Heeres am Tag kosten
export function kronSold(h, list = G.s.heer ? Object.values(G.s.heer) : []) {
  return Math.round(list.filter((c) => c.host === h && c.st !== 'gefangen').reduce((a, c) => a + (c.men || 0), 0) * LH_KRONSOLD);
}
// Winter: Wer im Feld steht, verliert mehr Leute an Kälte und Krankheit
export function lhWinter() { return Math.floor((G.s.day - 1) / DAYS_PER_SEASON) % 4 === 3; }
// Ein Heerzug eines Herrn: wie viele Männer er sich leisten kann, wie viele Söldner er dazunimmt und was es kostet.
// men: Männer aus der Hausmacht, die er mitnehmen will; days: Marschtage hin; anteil: so viel seines Schatzes gibt er für
// Söldner aus (herrsinn.js, nach Lage und Farbe abgewogen; ohne: Zufall nach Farbe wie bisher)
export function heerzugPlan(l, men, days, anteil = null) {
  const k = herrKasse(l), D = difficulty();
  const feld = (n) => n * days * 2 * LH_FELD;           // hin und zurück
  // Verpflegung muss bezahlt sein: sonst zieht er mit weniger
  let m = Math.max(0, Math.min(men, Math.floor(k.gold / Math.max(0.01, days * 2 * LH_FELD))));
  let gold = k.gold - feld(m), merc = 0;
  // Söldner: Wer einen Schatz hat und klug wirtschaftet, nimmt für den Zug Leute dazu (Rot gern, Blau nur mit Polster)
  const w = herrWesen(l), lust = 0.35 + 0.4 * wesenAnteil(w, 'rot') + 0.2 * wesenAnteil(w, 'blau') - 0.2 * wesenAnteil(w, 'gruen');
  const je = LH_SOELDNER + days * 2 * (LH_SOLD * 2 + LH_FELD);
  if (anteil !== null) {
    merc = Math.max(0, Math.min(Math.round(m * 1.5) + 6, Math.floor((Math.max(0, gold) * anteil) / je)));
    gold -= merc * je;
  } else if (gold > 40 && Math.random() < lust * (0.5 + 0.5 * D.smart)) {
    merc = Math.max(0, Math.min(Math.round(m * 0.6) + 4, Math.floor((gold * (0.35 + 0.25 * wesenAnteil(w, 'rot'))) / je)));
    gold -= merc * je;
  }
  return { men: m, merc, cost: Math.round(k.gold - gold) };
}
// Verluste auf dem Marsch: je Tag ein paar Prozent, im Winter mehr
export function marschVerlust(n, days) {
  const q = lhWinter() ? 0.05 : 0.025;
  return Math.round(n * (1 - Math.pow(1 - q, days)));
}

// Täglich (sim.js): Abgaben ein, Sold aus, werben oder entlassen; ein neuer Herr erbt den Schatz, aber nicht alle Leute
export function dailyLehen() {
  if (!G.s || !G.world || lhGast() || G.s.testfeld) return;
  const D = difficulty();
  for (const l of herren()) {
    if (l.kind === 'sheriff') continue;
    const o = herrState(l), k = herrKasse(l);
    if (o.dead) continue;
    if ((k.gen || 0) !== (o.gen || 0)) { k.gen = o.gen || 0; k.men = Math.round(k.men * 0.6); }
    // Zins: dem Herrscher, oder als Afterlehen dem Lehnsherrn (haeuser.js); im Aufstand niemandem
    const inc = herrEinkommen(l), oben = herrOben(l), frei = lhZinsfrei(l);
    // Wer rüstet (herrsinn.js k.ruest), hält mehr Männer, als seine Abgaben tragen, und zahlt sie aus dem Schatz
    const zins = frei ? 0 : oben ? Math.round(inc * LH_AFTERZINS) : herrHost(l) ? Math.round(inc * LH_ZINS) : 0, want = Math.round(hausmachtZiel(l, inc - zins) * (k.ruest || 1));
    if (oben && zins) herrKasse(oben).gold += zins;
    k.gold += inc - zins - k.men * LH_SOLD;
    if (k.gold < 0) { k.men = Math.max(0, k.men - Math.ceil(-k.gold / LH_SOLD)); k.gold = 0; }
    // Klüger geführte Häuser halten ihre Stärke genauer am Ziel
    if (k.men < want && k.gold > LH_SOLD * 10 && Math.random() < 0.4 + 0.5 * D.smart) k.men += Math.min(want - k.men, Math.max(1, Math.round(want * 0.08)));
    else if (k.men > want * 1.2) k.men -= Math.max(1, Math.round((k.men - want) * (k.ruest ? 0.2 : 0.1)));
  }
  // Kronkasse: Krongut, Zins und Zölle herein, Sold der Heerführer hinaus. Reicht es nicht, laufen Leute fort
  const list = G.s.heer ? Object.values(G.s.heer) : [];
  for (const h of Object.keys(HOSTS)) {
    const K = kroneKasse(h), inc = kroneEinkommen(h).sum, sold = kronSold(h, list);
    K.inc = inc; K.sold = sold;
    K.gold = Math.min(K.gold + inc - sold, inc * 150);
    K.pleite = K.gold < 0;
    // Haushalten: Frisst der Sold mehr als das Einkommen und schwindet die Kasse, entlässt der Herrscher Leute, bevor
    // sie leer ist (zuerst bei den großen Haufen, die nicht gerade belagern)
    if (!K.pleite && sold > inc && K.gold < inc * 10) {
      let ab = Math.ceil(((sold - inc * 0.9) / LH_KRONSOLD) * 0.1);
      for (const c of list.filter((c) => c.host === h && c.st !== 'gefangen' && c.st !== 'belagerung' && c.men > 15).sort((a, b) => b.men - a.men)) {
        if (ab <= 0) break;
        const n = Math.min(ab, Math.ceil(c.men * 0.05), c.men - 15);
        c.men -= n; ab -= n;
      }
    }
    if (!K.pleite) continue;
    const fehlt = -K.gold;
    K.gold = 0;
    // Ein Teil der Unbezahlten geht: zuerst bei den großen Haufen
    let weg = Math.ceil((fehlt / LH_KRONSOLD) * 0.12);
    for (const c of list.filter((c) => c.host === h && c.st !== 'gefangen' && c.men > 20).sort((a, b) => b.men - a.men)) {
      if (weg <= 0) break;
      const n = Math.min(weg, Math.ceil(c.men * 0.06), c.men - 20);
      c.men -= n; weg -= n;
      c.unbezahlt = (c.unbezahlt || 0) + n;
    }
  }
}
