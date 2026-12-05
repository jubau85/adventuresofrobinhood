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
// Stand: G.s.lehen = { orte: { Ort: Halter }, h: { Herr: { gold, men, gen, partei } }, krone: { Partei: { gold } } }.
// Im Mehrspieler rechnet der Gastgeber; G.s.lehen gehört zur gemeinsamen Welt (mp.js SHARED_KEYS).

import { G } from './state.js';
import { FACTIONS } from './data.js';
import { herren, herrById, herrState, herrDisplayName } from './herren.js';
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
export function lehnsherr(l) { return l ? herrscherVon(herrPartei(l), lhSite(l.seat)) : null; }
export function herrscherName(k) { return ALLEGIANCE[k] ? ALLEGIANCE[k].name : ''; }
// Alle Vasallen eines Herrschers (lebende Herren, Sheriffs eingeschlossen)
export function vasallenVon(k) { return herren().filter((l) => lehnsherr(l) === k); }

// ---------------------------------------------------------------- Namen und Farben der Halter
export function halterName(h) {
  if (!h) return 'niemand';
  if (h === 'spieler') return 'du';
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
export function ortAbgabe(s) {
  const b = ORT_ABGABE[s.type] || 0;
  const hurt = (G.s.raided && G.s.raided[s.id] > G.s.day) || (G.s.damage && G.s.damage[s.id] > 0.3);
  return hurt ? b * 0.5 : b;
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
// Kasse eines Herrschers (sein Krongut: die Orte, die seine Partei selbst hält)
export function kroneKasse(f) {
  const K = lehen().krone;
  return K[f] || (K[f] = { gold: Math.round(halterEinkommen(f) * difficulty().inc * 20) });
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
    const inc = herrEinkommen(l), want = hausmachtZiel(l, inc);
    k.gold += inc - k.men * LH_SOLD;
    if (k.gold < 0) { k.men = Math.max(0, k.men - Math.ceil(-k.gold / LH_SOLD)); k.gold = 0; }
    // Klüger geführte Häuser halten ihre Stärke genauer am Ziel
    if (k.men < want && k.gold > LH_SOLD * 10 && Math.random() < 0.4 + 0.5 * D.smart) k.men += Math.min(want - k.men, Math.max(1, Math.round(want * 0.08)));
    else if (k.men > want * 1.2) k.men -= Math.max(1, Math.round((k.men - want) * 0.1));
  }
  // Krongut: Die Kasse der Herrscher füllt sich (Stufe B zahlt daraus die Heerführer)
  for (const f of alleHalter()) {
    if (!FACTIONS[f]) continue;
    const K = kroneKasse(f), inc = halterEinkommen(f) * D.inc;
    K.gold = Math.min(K.gold + inc, inc * 120);
  }
}
