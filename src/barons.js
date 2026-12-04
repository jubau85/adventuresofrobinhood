// Die Barone (Phase 6): sechs Herren mit eigener Burg, verteilt über das Reich: Wales, Schottland, Normandie,
// Südengland, Mittelengland und Irland. Sie handeln wie du: Sie bauen ihre Burg aus (dieselben Gebäude auf denselben
// Bauplätzen), werben Männer an, erfüllen Aufträge, treiben Handel, schwören im Krieg einer Seite die Treue oder kämpfen
// für sich selbst und nehmen Grafschaften ein. Wie geschickt und wie reich sie sind, legt der Schwierigkeitsgrad fest.
// Dir gegenüber haben sie ein Verhältnis: Geschenke und Hilfe machen Freunde und Verbündete, Raub und Streit machen
// Feinde. In einer Fehde ziehen sie gegen deine Burg, und du darfst ihre Burg belagern. Wer unterliegt, wird Vasall.
//
// Spielstand: G.s.barons[id] = { gold, men, level, plots, con, renown, side, rel, ally, feud, vassal, march, ... }
// Ein Baron sitzt in einer Burg (Ort mit type 'burg' und baron: id). Ihre Burgstufe ist die des Barons.

import { G, log, homeName } from './state.js';
import { BUILDINGS, GOODS, FACTIONS, GROUP_TYPES, MAP_K, DAYS_PER_SEASON, MAP_S } from './data.js';
import { rand, randInt, pick } from './rng.js';
import { SHIRES, shireOwner, claimShire, shireName, isHumanOwner } from './shires.js';
import { OUTER_ONLY, STACKABLE, plotLayout } from './plots.js';
import { addRenown } from './politics.js';
import { spawnGroup } from './units.js';
import { sideStrength, allegiance } from './war.js';
import { startSiege } from './siege.js';
import { castleDefense, burnOuterPlots, plotRects, castleSite } from './castle.js';
import { setBaronRects, rebuildStaticWalls } from './world.js';
import { isHeld, holdingOf, holdingDefense, loseHolding } from './holdings.js';
import { wesenAus, wesenWert, wesenAnteil, wesenHaupt } from './wesen.js';

// ---------------------------------------------------------------- Schwierigkeit
// inc: Anteil am Einkommen, days: Bauzeit, start: Burgstufe und Gebäude zu Beginn, gold: Startgold,
// smart: wie oft der Baron das Vernünftigste tut statt etwas Beliebiges, feud: ab welchem Verhältnis und Tag
// er Fehde gegen dich führt, raid: Stärke seiner Angriffe
export const DIFFICULTY = {
  leicht: { name: 'Leicht', inc: 0.62, days: 1.5, start: 1, builds: 2, gold: 200, men: 8, smart: 0.35, feudAt: -60, feudDay: 30, raid: 0.75,
    text: 'Die Barone wirtschaften gemächlich und lassen dich lange in Ruhe.' },
  mittel: { name: 'Mittel', inc: 0.9, days: 1.15, start: 1, builds: 3, gold: 450, men: 14, smart: 0.6, feudAt: -45, feudDay: 18, raid: 1,
    text: 'Die Barone bauen zügig, handeln klug und nehmen dir übel, was du ihnen antust.' },
  schwer: { name: 'Schwer', inc: 1.25, days: 0.85, start: 2, builds: 4, gold: 800, men: 24, smart: 0.85, feudAt: -25, feudDay: 10, raid: 1.3,
    text: 'Die Barone sind reich, gerissen und greifen früh nach allem, was du nicht verteidigst.' },
};
export const DIFF_IDS = Object.keys(DIFFICULTY);
export function difficulty() { return DIFFICULTY[(G.s && G.s.difficulty) || 'leicht'] || DIFFICULTY.leicht; }

// ---------------------------------------------------------------- Die sechs Barone
// trait: kriegsherr (wirbt an und greift an), kaufmann (Handel und Markt), wendehals (wechselt zur stärkeren Seite),
// baumeister (baut zuerst die Burg), frommer (Aufträge der Kirche, Kapelle), rebell (kämpft für sich gegen die Normannen)
export const BARONS = {
  gwilym: {
    name: 'Gwilym ap Rhys', short: 'Gwilym', seat: 'garw', region: 'Wales', color: '#d4507f', arms: { field: '#d4507f', metal: 'gold', charge: 'rabe' },
    side: 'richard', trait: 'kriegsherr', female: false,
    desc: 'Ein walisischer Herr aus den Bergen von Powys. Er hasst Johanns Barone und zählt seine Feinde wie andere ihre Schafe.',
  },
  malcolm: {
    name: 'Malcolm von Glenarden', short: 'Malcolm', seat: 'glenarden', region: 'Schottland', color: '#2b3a78', arms: { field: '#2b3a78', metal: 'silber', charge: 'hirsch' },
    side: null, trait: 'kaufmann', female: false,
    desc: 'Ein Lehnsmann König Wilhelms am Rand der Highlands. Er handelt mit Fellen, Wolle und Lachs und sieht zuerst auf sein Silber.',
  },
  raoul: {
    name: 'Raoul de Montcabré', short: 'Raoul', seat: 'montcabre', region: 'Normandie', color: '#262626', arms: { field: '#262626', metal: 'gold', charge: 'eber' },
    side: 'philipp', trait: 'wendehals', female: false,
    desc: 'Ein normannischer Baron, der Philipp von Frankreich zuhört, solange es sich lohnt. Er dient immer dem, der gerade gewinnt.',
  },
  hugh: {
    name: 'Hugh de Ravensmere', short: 'Hugh', seat: 'ravensmere', region: 'Südengland', color: '#6b4a2f', arms: { field: '#6b4a2f', metal: 'silber', charge: 'turm' },
    side: 'john', trait: 'baumeister', female: false,
    desc: 'Prinz Johns Gefolgsmann in Hampshire. Er baut Mauern lieber als Freundschaften.',
  },
  geoffrey: {
    name: 'Geoffrey von Kirkwold', short: 'Geoffrey', seat: 'kirkwold', region: 'Mittelengland', color: '#6f9a2c', arms: { field: '#6f9a2c', metal: 'silber', charge: 'kreuz' },
    side: 'richard', trait: 'frommer', female: false,
    desc: 'Ein Kreuzfahrer wie du, zurück aus Akkon. Er stiftet Kapellen, hält sein Wort und betet für König Richard.',
  },
  fergal: {
    name: 'Fergal Ó Duibhne', short: 'Fergal', seat: 'rathcarraig', region: 'Irland', color: '#4c94d0', arms: { field: '#4c94d0', metal: 'gold', charge: 'mond' },
    side: null, trait: 'rebell', female: false,
    desc: 'Ein gälischer Herr in den Mittellanden. Er nimmt den Normannen ab, was sie den Iren genommen haben.',
  },
  // Sechs weitere Barone nur für den Mehrspieler (bis zu zwölf): Dort sitzen alle Barone auf zufälligen freien
  // Grafschaftsburgen, Name und Herkunft richten sich nach dem Land (mpPersona). Diese Angaben gelten nur als Vorgabe.
  konrad: {
    name: 'Konrad von Hohenwart', short: 'Konrad', seat: null, region: 'Das Reich', color: '#c06a2b', arms: { field: '#c06a2b', metal: 'silber', charge: 'adler' },
    side: null, trait: 'kriegsherr', female: false, mpOnly: true,
    desc: 'Ein Ministeriale des Kaisers, der lieber Männer anwirbt als Felder bestellt.',
  },
  ermengarde: {
    name: 'Ermengarde de Saint-Clair', short: 'Ermengarde', seat: null, region: 'Frankreich', color: '#2f7a78', arms: { field: '#2f7a78', metal: 'gold', charge: 'lilie' },
    side: null, trait: 'kaufmann', female: true, mpOnly: true,
    desc: 'Eine Witwe, die das Erbe ihres Mannes mit Tuch und Wein vermehrt hat.',
  },
  esbern: {
    name: 'Esbern von Skarholm', short: 'Esbern', seat: null, region: 'Dänemark', color: '#8e8e3a', arms: { field: '#8e8e3a', metal: 'silber', charge: 'schwerter' },
    side: null, trait: 'wendehals', female: false, mpOnly: true,
    desc: 'Ein Gefolgsmann, der jedem König dient, der gerade gewinnt.',
  },
  dobieslaw: {
    name: 'Dobiesław von Rudnik', short: 'Dobiesław', seat: null, region: 'Polen', color: '#5d6fa8', arms: { field: '#5d6fa8', metal: 'gold', charge: 'stern' },
    side: null, trait: 'baumeister', female: false, mpOnly: true,
    desc: 'Ein Kastellan, der aus Holz Stein machen will, Burg um Burg.',
  },
  richenza: {
    name: 'Richenza von Eschenau', short: 'Richenza', seat: null, region: 'Das Reich', color: '#9a6a9a', arms: { field: '#9a6a9a', metal: 'silber', charge: 'rose' },
    side: null, trait: 'frommer', female: true, mpOnly: true,
    desc: 'Eine fromme Herrin, die Klöster stiftet und ihr Wort hält.',
  },
  thibaut: {
    name: 'Thibaut le Noir', short: 'Thibaut', seat: null, region: 'Frankreich', color: '#7a3b2a', arms: { field: '#7a3b2a', metal: 'gold', charge: 'loewe' },
    side: null, trait: 'rebell', female: false, mpOnly: true,
    desc: 'Ein trotziger Herr, der sich von keinem König etwas sagen lässt.',
  },
};
export const BARON_IDS = Object.keys(BARONS);
export const MP_BARON_MAX = BARON_IDS.length;
const BARON_TRAIT = {
  kriegsherr: { name: 'Kriegsherr', build: 0.8, baronRecruit: 1.6, quest: 0.8, trade: 0.7, war: 1.6, faction: null },
  kaufmann: { name: 'Kaufmann', build: 1.0, baronRecruit: 0.8, quest: 0.9, trade: 1.8, war: 0.6, faction: 'gilde' },
  wendehals: { name: 'Wendehals', build: 1.0, baronRecruit: 1.0, quest: 1.0, trade: 1.1, war: 1.0, faction: null },
  baumeister: { name: 'Baumeister', build: 1.6, baronRecruit: 0.9, quest: 0.8, trade: 1.0, war: 0.8, faction: null },
  frommer: { name: 'Frommer Ritter', build: 1.0, baronRecruit: 0.9, quest: 1.6, trade: 0.8, war: 0.8, faction: 'kirche' },
  rebell: { name: 'Rebell', build: 0.9, baronRecruit: 1.3, quest: 0.9, trade: 0.9, war: 1.4, faction: null },
};
export function traitName(id) { return BARON_TRAIT[BARONS[id].trait].name; }
// Wesensart (wesen.js): Kriegsherr Rot (+Blau), Rebell Rot (+Gelb), Kaufmann Blau (+Gelb), Wendehals Blau (+Grün),
// Baumeister Grün (+Blau), frommer Ritter Gelb (+Grün)
const BARON_BASIS = { kriegsherr: ['rot', 'blau'], rebell: ['rot', 'gelb'], kaufmann: ['blau', 'gelb'], wendehals: ['blau', 'gruen'], baumeister: ['gruen', 'blau'], frommer: ['gelb', 'gruen'] };
export function baronWesen(id) { return BARONS[id] ? wesenAus(`b:${id}`, BARON_BASIS[BARONS[id].trait]) : null; }
// Neigung eines Barons: Charakterzug und Wesen zu gleichen Teilen (geometrisches Mittel, damit der Maßstab bleibt)
function baronNeig(id, trKey, wKey) { return Math.sqrt(Math.max(0.05, BARON_TRAIT[BARONS[id].trait][trKey]) * wesenWert(baronWesen(id), wKey)); }
const bAnteil = (id, f) => wesenAnteil(baronWesen(id), f);
// Seiten im Krieg (war.js): Richard, Johann oder Philipp; ohne Seite kämpft der Baron für sich
export const SIDE_NAME = { richard: 'König Richard', john: 'Prinz Johann', philipp: 'König Philipp' };
const BARON_SIDE_FACTION = { richard: 'sachsen', john: 'normannen', philipp: 'franken' };

// Heere und Handelszüge der Barone in ihren Farben (Gruppen auf der Karte)
function baronGroupNames(id) {
  const b = BARONS[id], h = GROUP_TYPES[`heer_${id}`], z = GROUP_TYPES[`zug_${id}`];
  if (h) Object.assign(h, { name: `Das Heer von ${b.name}`, nom: `Das Heer von ${b.name}`, acc: `das Heer von ${b.name}` });
  if (z) Object.assign(z, { name: `Handelszug von ${b.short}`, nom: `Der Handelszug von ${b.name}`, acc: `den Handelszug von ${b.name}` });
}
for (const [id, b] of Object.entries(BARONS)) {
  GROUP_TYPES[`heer_${id}`] = {
    name: `Das Heer von ${b.name}`, nom: `Das Heer von ${b.name}`, acc: `das Heer von ${b.name}`, pl: false, faction: null, baron: id, livery: b.color, army: true,
    members: [['ritter_n', 3, 3], ['soldat', 12, 12], ['armbrust', 6, 6], ['soeldner', 7, 7]],
    gold: [160, 320], itemChance: 1, renown: 8, count: 0, spawn: 'army', speed: 1.05,
  };
  GROUP_TYPES[`zug_${id}`] = {
    name: `Handelszug von ${b.short}`, nom: `Der Handelszug von ${b.name}`, acc: `den Handelszug von ${b.name}`, pl: false, faction: null, baron: id, livery: b.color,
    members: [['haendler', 1, 1], ['wache', 1, 2]], gold: [60, 130], goods: true, renown: 0, count: 0, spawn: 'route', speed: 1.12,
  };
}

// ---------------------------------------------------------------- Zustand
export function barons() { return (G.s && G.s.barons) || {}; }
export function baron(id) { return barons()[id] || null; }
export function baronSite(id) { return G.world.sites.find((s) => s.baron === id) || null; }
export function siteBaron(s) { return s && s.baron ? s.baron : null; }
export function baronColor(id) { const b = G.s && G.s.barons && G.s.barons[id]; if (b && b.human && b.human.color) return b.human.color; return BARONS[id] ? BARONS[id].color : '#8a8070'; }
export function isBaronOwner(o) { return typeof o === 'string' && o.startsWith('b:'); }
export function ownerBaron(o) { return isBaronOwner(o) ? o.slice(2) : null; }
export function baronActive(id) { const b = baron(id); return !!b && !b.gone; }

// Bauplätze: dieselbe Anlage wie deine Turmburg
export function baronLayout(id) { const s = baronSite(id); return s ? plotLayout(s, 'turm') : []; }
export function baronPlots(id) {
  const b = baron(id), lay = baronLayout(id);
  if (!b) return [];
  if (!b.plots) b.plots = lay.map(() => null);
  while (b.plots.length < lay.length) b.plots.push(null);
  if (b.plots.length > lay.length) b.plots.length = lay.length;
  return b.plots;
}
export function baronBLevel(id, bid) { return baronPlots(id).reduce((a, p) => (p && p.id === bid ? Math.max(a, p.lv) : a), 0); }
function baronBSum(id, bid, table) { return baronPlots(id).reduce((a, p) => a + (p && p.id === bid ? table[p.lv] : 0), 0); }

// Neues Spiel: Burgen und Kassen je nach Schwierigkeit
// Im Mehrspieler legt der Gastgeber zu Beginn fest, wie viele Barone es gibt (G.s.baronCount, Lobby); sie sitzen dann
// auf zufälligen freien Grafschaftsburgen, gut über die Karte verteilt.
export function initBarons() {
  const D = difficulty();
  G.s.barons = {};
  const mp = !!G.s.mpWorld;
  const n = mp ? Math.max(0, Math.min(MP_BARON_MAX, G.s.baronCount == null ? 6 : G.s.baronCount | 0)) : 0;
  const ids = mp ? shuffled(BARON_IDS).slice(0, n) : BARON_IDS.filter((id) => !BARONS[id].mpOnly);
  for (const id of ids) {
    const def = BARONS[id];
    G.s.barons[id] = {
      gold: D.gold + randInt(0, 120), men: D.men + randInt(0, 6), level: D.start, plots: null, con: null,
      renown: D.start >= 2 ? 30 : 8, side: def.side, rel: baronStartRel(id), ally: false, feud: false, vassal: false,
      quests: 0, trades: 0, wins: 0, losses: 0, lastGift: -9, lastAct: 0, march: null, feudSince: null, lastRaid: -99, tribute: 0, log: [],
    };
  }
  if (mp) placeMpBarons(ids);
  applyBaronSeats();
  for (const id of Object.keys(G.s.barons)) {
    const def = BARONS[id], plots = baronPlots(id), lay = baronLayout(id);
    const want = baronStartBuilds(def.trait).slice(0, D.builds);
    for (const bid of want) { const i = baronFreePlot(id, bid, lay, plots); if (i >= 0) plots[i] = { id: bid, lv: D.start >= 2 && Math.random() < 0.5 ? 2 : 1 }; }
  }
  applyBarons();
}
function shuffled(a) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }

// ---------------------------------------------------------------- Mehrspieler: Barone auf zufälligen Burgen
const REALM_LABEL = { en: 'England', wa: 'Wales', sc: 'Schottland', ir: 'Irland', nd: 'der Normandie', fr: 'Frankreich', fl: 'Flandern', aq: 'Anjou und Aquitanien',
  ok: 'Toulouse und der Provence', rh: 'dem Reichsland im Westen', ko: 'Korsika', de: 'dem Reich', dk: 'Dänemark', pl: 'Polen', pr: 'dem Land der Prußen',
  nl: 'den Niederlanden', se: 'Schweden', no: 'Norwegen', at: 'Österreich', ch: 'Hochburgund', hu: 'Ungarn', it: 'Italien', si: 'Sizilien', ka: 'Kastilien', le: 'León',
  ar: 'Aragón', na: 'Navarra', pt: 'Portugal', an: 'al-Andalus' };
const REALM_REGION = { en: 'England', wa: 'Wales', sc: 'Schottland', ir: 'Irland', nd: 'Normandie', fr: 'Frankreich', fl: 'Flandern', aq: 'Anjou und Aquitanien',
  ok: 'Toulouse und Provence', rh: 'Reichsland im Westen', ko: 'Korsika', de: 'Das Reich', dk: 'Dänemark', pl: 'Polen', pr: 'Prußen',
  nl: 'Niederlande', se: 'Schweden', no: 'Norwegen', at: 'Österreich', ch: 'Hochburgund', hu: 'Ungarn', it: 'Italien', si: 'Sizilien', ka: 'Kastilien', le: 'León',
  ar: 'Aragón', na: 'Navarra', pt: 'Portugal', an: 'al-Andalus' };
// Vornamen nach Land; wie der Name gebildet wird (de/von/ap/Ó)
const NAME_POOLS = {
  en: { m: ['Hugh', 'Geoffrey', 'Roger', 'Walter', 'Ralph', 'Gilbert', 'Robert', 'Bertram'], f: ['Matilda', 'Isabel', 'Nicola', 'Joan'], how: 'de' },
  wa: { m: ['Gwilym', 'Rhodri', 'Owain', 'Madog', 'Cadwgan', 'Iorwerth'], f: ['Gwenllian', 'Angharad', 'Nest'], how: 'ap', fathers: ['Rhys', 'Cadell', 'Gruffudd', 'Meilyr', 'Einion'] },
  sc: { m: ['Malcolm', 'Duncan', 'Alasdair', 'Fergus', 'Gillebrigte'], f: ['Bethóc', 'Mairead', 'Ete'], how: 'von' },
  ir: { m: ['Fergal', 'Donnchad', 'Ruaidrí', 'Cathal', 'Tadhg'], f: ['Gormlaith', 'Órlaith', 'Derbforgaill'], how: 'clan', clans: ['Duibhne', 'Conchobair', 'Briain', 'Néill', 'Cerbaill'] },
  fr: { m: ['Raoul', 'Thibaut', 'Guillaume', 'Aimery', 'Bertrand', 'Enguerrand', 'Hugues', 'Amaury'], f: ['Aliénor', 'Mathilde', 'Ermengarde', 'Béatrix'], how: 'de' },
  de: { m: ['Konrad', 'Dietrich', 'Ekkehard', 'Otto', 'Gerhard', 'Burchard', 'Hermann', 'Wolfger'], f: ['Adelheid', 'Gertrud', 'Kunigunde', 'Richenza'], how: 'von' },
  dk: { m: ['Esbern', 'Sune', 'Peder', 'Toke', 'Ebbe', 'Asser'], f: ['Ingrid', 'Cecilie', 'Margrete'], how: 'von' },
  pl: { m: ['Dobiesław', 'Żyrosław', 'Sieciech', 'Wszebor', 'Jaksa', 'Bogusław'], f: ['Dobrosława', 'Judyta', 'Wierzchosława'], how: 'von' },
  pr: { m: ['Skurdo', 'Nalub', 'Tirsko', 'Kantegerd', 'Warpode'], f: ['Gaila', 'Jaunute'], how: 'von' },
  nl: { m: ['Dirk', 'Floris', 'Arnoud', 'Willem', 'Gerrit', 'Hendrik', 'Jan', 'Zweder'], f: ['Ada', 'Machteld', 'Aleid', 'Geertruid'], how: 'van' },
  sk: { m: ['Sune', 'Folke', 'Karl', 'Erik', 'Ulf', 'Håkon', 'Ragnvald', 'Bengt', 'Eindride'], f: ['Ingegerd', 'Kristina', 'Sigrid', 'Ragnhild'], how: 'von' },
  hu: { m: ['Miklós', 'Lőrinc', 'Dénes', 'Péter', 'Lampert', 'Sebes', 'Mog', 'Csák'], f: ['Ilona', 'Erzsébet', 'Margit', 'Anna'], how: 'von' },
  it: { m: ['Guido', 'Oberto', 'Ugo', 'Gherardo', 'Alberto', 'Ottone', 'Rinaldo', 'Lanfranco', 'Bonifacio'], f: ['Matilde', 'Adelasia', 'Berta', 'Sofia'], how: 'da' },
  es: { m: ['Rodrigo', 'Gonzalo', 'Fernando', 'Pedro', 'Gutierre', 'Nuño', 'Lope', 'Diego', 'Martín'], f: ['Urraca', 'Sancha', 'Teresa', 'Mencía'], how: 'de' },
  an: { m: ['Yusuf', 'Abd Allah', 'Ali', 'Musa', 'Ibrahim', 'Umar', 'Hasan'], f: ['Zaynab', 'Aischa', 'Maryam'], how: 'von' },
};
const POOL_OF = { en: 'en', wa: 'wa', sc: 'sc', ir: 'ir', nd: 'fr', fr: 'fr', fl: 'fr', aq: 'fr', ok: 'fr', ko: 'fr', rh: 'de', de: 'de', dk: 'dk', pl: 'pl', pr: 'pr',
  nl: 'nl', se: 'sk', no: 'sk', at: 'de', ch: 'de', hu: 'hu', it: 'it', si: 'it', ka: 'es', le: 'es', ar: 'es', na: 'es', pt: 'es', an: 'an' };
const TRAIT_TEXT = {
  kriegsherr: ['Ein harter Herr, der lieber Männer anwirbt als Felder bestellt. Er zählt seine Feinde wie andere ihre Schafe.', 'Eine harte Herrin, die lieber Männer anwirbt als Felder bestellt. Sie zählt ihre Feinde wie andere ihre Schafe.'],
  kaufmann: ['Er sieht zuerst auf sein Silber. Seine Handelszüge kennt man auf allen Straßen.', 'Sie sieht zuerst auf ihr Silber. Ihre Handelszüge kennt man auf allen Straßen.'],
  wendehals: ['Er dient immer dem, der gerade gewinnt, und hört jedem Boten zu, solange es sich lohnt.', 'Sie dient immer dem, der gerade gewinnt, und hört jedem Boten zu, solange es sich lohnt.'],
  baumeister: ['Er baut Mauern lieber als Freundschaften. Um seine Burg stehen immer Gerüste.', 'Sie baut Mauern lieber als Freundschaften. Um ihre Burg stehen immer Gerüste.'],
  frommer: ['Ein Kreuzfahrer, zurück aus Akkon. Er stiftet Kapellen und hält sein Wort.', 'Eine fromme Herrin, die Kapellen stiftet und ihr Wort hält.'],
  rebell: ['Ein trotziger Herr, der sich von keinem König etwas sagen lässt und nimmt, was er kriegen kann.', 'Eine trotzige Herrin, die sich von keinem König etwas sagen lässt und nimmt, was sie kriegen kann.'],
};
function mpPersona(id, site, used) {
  const def = BARONS[id], P = NAME_POOLS[POOL_OF[site.realm] || 'de'] || NAME_POOLS.de;
  const female = Math.random() < 0.2 && P.f.length > 0;
  const list = (female ? P.f : P.m).filter((n) => !used.has(n));
  const first = list.length ? pick(list) : pick(female ? P.f : P.m);
  used.add(first);
  // „Burg Trifels“ → „von Trifels“; „Burg auf dem Felsen“ → „von der Burg auf dem Felsen“
  const bare = site.name.replace(/^(Burg|Schloss|Castell|Château|Castle) /, '');
  const place = /^[a-zäöü]/.test(bare) ? null : bare;
  let name;
  if (P.how === 'ap') name = `${first} ${female ? 'ferch' : 'ap'} ${pick(P.fathers)}`;
  else if (P.how === 'clan') name = `${first} ${female ? 'Ní' : 'Ó'} ${pick(P.clans)}`;
  else if (!place) name = `${first} ${P.how === 'de' ? 'de' : 'von der'} ${site.name}`;
  else name = P === NAME_POOLS.fr && /^[AEIOUYÉÈÊÂÎÔ]/.test(place) ? `${first} d'${place}` : `${first} ${P.how} ${place}`;
  // Im Krieg (war.js): In England für Richard oder Johann, in Frankreich für Richard oder Philipp, sonst für sich
  const th = ['en', 'wa'].includes(site.realm) ? ['richard', 'john'] : ['nd', 'fr', 'aq'].includes(site.realm) ? ['richard', 'philipp'] : null;
  const side = th && def.trait !== 'rebell' && Math.random() < 0.7 ? pick(th) : null;
  const desc = `${TRAIT_TEXT[def.trait][female ? 1 : 0]} ${female ? 'Sie' : 'Er'} sitzt auf ${site.name} in ${REALM_LABEL[site.realm] || 'fernen Landen'}.`;
  return { name, short: first, region: REALM_REGION[site.realm] || 'Anderswo', female, desc, side };
}
// Freie Grafschaftsburgen: keinem Menschen versprochen (auch nicht in der Lobby), möglichst weit voneinander
function placeMpBarons(ids) {
  const W = G.world, mp = G.mp;
  const humans = new Set([G.s.seat, mp && mp.seat, ...(mp && mp.peers ? [...mp.peers.values()].map((p) => p.seat) : []), ...Object.keys((mp && mp.seats) || {})].filter(Boolean));
  const st = G.s.shires || {};
  const taken = new Set(Object.values(G.s.barons).map((b) => b.seat).filter(Boolean));
  const cand = shuffled(Object.keys(SHIRES).map((k) => W.sites.find((s) => s.id === k)).filter((s) => s && s.type === 'burg' && !humans.has(s.id) && !taken.has(s.id)
    && !(st[s.id] && typeof st[s.id].owner === 'string' && (st[s.id].owner === 'spieler' || st[s.id].owner.startsWith('p:') || st[s.id].owner.startsWith('b:')))));
  const hs = [...humans].map((k) => W.sites.find((s) => s.id === k)).filter(Boolean);
  const chosen = Object.values(G.s.barons).map((b) => b.seat && W.sites.find((s) => s.id === b.seat)).filter(Boolean);
  const used = new Set();
  let minD = W.N * 0.22;
  for (const id of ids) {
    const b = G.s.barons[id];
    if (b.seat) continue;
    // Erst weit entfernt von allen anderen suchen; nur wenn nichts frei ist, den Abstand verkleinern
    let site = null;
    for (let tries = 0; tries < 12; tries++) {
      site = cand.find((s) => !chosen.includes(s) && chosen.every((o) => Math.hypot(o.x - s.x, o.y - s.y) >= minD) && hs.every((o) => Math.hypot(o.x - s.x, o.y - s.y) >= Math.min(110 * MAP_S, minD)));
      if (site) break;
      minD *= 0.8;
    }
    if (!site) site = cand.find((s) => !chosen.includes(s)) || null;
    if (!site) { delete G.s.barons[id]; continue; }
    chosen.push(site);
    const per = mpPersona(id, site, used);
    b.seat = site.id; b.persona = per; b.side = per.side;
    b.rel = { richard: 10, john: -5, philipp: -10 }[per.side] ?? 0;
    claimShire(site.id, `b:${id}`, true);
  }
}
// Spielstand aus der Zeit vor der Verteilung (Mehrspieler-Welt ohne eigene Baronsburgen): jetzt verteilen
export function ensureMpBaronSeats() {
  if (!G.s.mpWorld || !G.s.barons || (G.mp && G.mp.role === 'guest')) return;
  const ids = Object.keys(G.s.barons).filter((id) => !G.s.barons[id].seat);
  if (ids.length) placeMpBarons(ids);
}
// Wer wo sitzt (Mehrspieler: b.seat) und wie er heißt (b.persona); in der Einzelspielerwelt gelten die festen Angaben
const BARON_ORIG = {};
function applyBaronSeats() {
  const W = G.world;
  if (!W) return false;
  const mp = !!(G.s && G.s.mpWorld), all = (G.s && G.s.barons) || {};
  let moved = false;
  for (const id of BARON_IDS) {
    const def = BARONS[id];
    if (!BARON_ORIG[id]) BARON_ORIG[id] = { name: def.name, short: def.short, region: def.region, desc: def.desc, female: def.female };
    const per = mp && all[id] && all[id].persona;
    Object.assign(def, per ? { name: String(per.name), short: String(per.short), region: String(per.region), desc: String(per.desc), female: !!per.female } : BARON_ORIG[id]);
    baronGroupNames(id);
    if (!mp) continue;
    const want = all[id] && all[id].seat;
    for (const s of W.sites) {
      if (s.baron === id && s.id !== want) { delete s.baron; delete s.baronName; moved = true; }
      else if (want && s.id === want && s.baron !== id) { s.baron = id; moved = true; }
    }
  }
  return moved;
}
function baronStartRel(id) {
  const def = BARONS[id];
  // Kreuzfahrer und Richards Leute mögen dich anfangs eher, Johanns Leute und Rebellen weniger
  return { richard: 10, john: -5, philipp: -10 }[def.side] ?? 0;
}
function baronStartBuilds(trait) {
  const base = { kriegsherr: ['kaserne', 'halle', 'schmiede', 'felder'], kaufmann: ['markt', 'schafzucht', 'felder', 'halle'], wendehals: ['halle', 'markt', 'kaserne', 'felder'],
    baumeister: ['steinbruch', 'holzfaeller', 'halle', 'markt'], frommer: ['kapelle', 'felder', 'halle', 'hospiz'], rebell: ['kaserne', 'felder', 'halle', 'stall'] };
  return base[trait];
}
function baronFreePlot(id, bid, lay, plots) {
  const inner = !OUTER_ONLY[bid] && bid !== 'wehr' && bid !== 'markt';
  const ok = lay.filter((p) => !plots[p.i] && !(OUTER_ONLY[bid] && p.inner) && !p.harbor);
  const pref = ok.find((p) => p.inner === inner);
  return pref ? pref.i : ok.length ? ok[0].i : -1;
}

// Nach Laden oder neuem Spiel: Burgstufe auf die Orte übertragen, Hindernisse eintragen
export function applyBarons() {
  if (!G.s.barons) return;
  ensureMpBaronSeats();
  const rects = [];
  let keep = applyBaronSeats();
  for (const id of BARON_IDS) {
    const s = baronSite(id), b = baron(id);
    if (!s || !b) continue;
    const lv = Math.max(1, b.level);
    if ((s.castleLevel >= 3) !== (lv >= 3)) keep = true;
    s.castleLevel = lv;
    s.baronName = BARONS[id].name;
    // Gebäude auf den Bauplätzen sind Hindernisse wie in deiner Burg
    const plots = baronPlots(id), lay = baronLayout(id);
    plots.forEach((p, i) => { if (p && lay[i]) for (const [x, y, wx, wy, pen] of plotRects(p.id, p.lv, lay[i])) rects.push({ x, y, wx, wy, pen: !!pen }); });
  }
  // Der Bergfried einer Festung ist größer
  if (keep) rebuildStaticWalls(G.world);
  setBaronRects(G.world, rects);
  G.staticDirty = true;
}

// ---------------------------------------------------------------- Werte
export function baronCost(bid, L) {
  const lv = bid === 'burg' ? BUILDINGS.burg.levels[L] : BUILDINGS[bid] && BUILDINGS[bid].levels[L];
  if (!lv || !lv.cost) return null;
  // Ein Baron kauft das Baumaterial ein: Waren zählen mit ihrem Grundpreis
  return Object.entries(lv.cost).reduce((a, [k, v]) => a + (k === 'gold' ? v : v * GOODS[k].base * 0.8), 0);
}
function baronBuildDays(bid, L) {
  const lv = bid === 'burg' ? BUILDINGS.burg.levels[L] : BUILDINGS[bid].levels[L];
  return Math.max(1, Math.round((lv.days || 1) * difficulty().days));
}
export function menCap(id) { const b = baron(id); return 10 + b.level * 8 + baronBLevel(id, 'kaserne') * 8 + (BARONS[id].trait === 'kriegsherr' ? 8 : 0); }
// Einkommen am Tag (vor Schwierigkeit): Grundertrag, Werkstätten, Felder, Markt und Grafschaften, weniger Sold
export function baronIncome(id) {
  const b = baron(id);
  let g = 22 + b.level * 18 + (b.invest || 0) * 12;
  g += baronBSum(id, 'markt', [0, 15, 35, 60]) * (baronNeig(id, 'trade', 'handel') > 1.2 ? 1.25 : 1);
  // Korn verkauft der Baron nach der Ernte im Herbst (übers Jahr wie vorher)
  const harvest = Math.floor(((G.s.day - 1) / DAYS_PER_SEASON) % 4) === 2 ? 4 : 0;
  g += baronBSum(id, 'felder', [0, 8, 14, 22]) * harvest + baronBSum(id, 'holzfaeller', [0, 6, 11, 16]) + baronBSum(id, 'steinbruch', [0, 8, 14, 22]);
  g += baronBSum(id, 'schafzucht', [0, 8, 15, 24]) + baronBSum(id, 'schmiede', [0, 4, 8, 12]);
  for (const sid of baronShires(id)) { const sh = SHIRES[sid]; g += 25 + (sh.gold || 0) + Object.entries(sh.goods || {}).reduce((a, [k, v]) => a + v * GOODS[k].base * 0.6, 0); }
  return Math.round(g * difficulty().inc);
}
export function baronUpkeep(id) { return Math.round(baron(id).men * 0.8); }
export function baronShires(id) { const st = G.s.shires || {}; return Object.keys(SHIRES).filter((k) => st[k] && st[k].owner === `b:${id}`); }
// Kampfkraft: Männer, Burg, Schmiede
export function baronStrength(id) {
  const b = baron(id);
  if (!b || b.gone) return 0;
  return Math.round(b.men * (1 + baronBLevel(id, 'schmiede') * 0.12) + b.level * 6);
}
export function baronDefense(id) {
  const b = baron(id);
  return Math.round([5, 25, 55, 90][b.level] + b.men * 1.5 + baronBSum(id, 'wehr', [0, 15, 35, 60]));
}
// Rangliste: Burg, Gebäude, Grafschaften, Männer, Ruhm, Gold
export function baronScore(id) {
  const b = baron(id);
  const plots = baronPlots(id).reduce((a, p) => a + (p ? p.lv : 0), 0);
  return Math.round(b.level * 100 + plots * 22 + baronShires(id).length * 90 + b.men * 2 + b.renown + Math.min(b.gold, 6000) / 30);
}

// ---------------------------------------------------------------- Verhältnis zu dir
export function relName(v) {
  if (v >= 60) return 'herzlich';
  if (v >= 25) return 'freundlich';
  if (v > -10) return 'höflich';
  if (v > -40) return 'kühl';
  return 'feindselig';
}
export function changeBaronRel(id, n, why = '') {
  const b = baron(id);
  if (!b || !n) return;
  const before = b.rel;
  b.rel = Math.max(-100, Math.min(100, Math.round(b.rel + n)));
  if (b.rel !== before && why) log(`${BARONS[id].name}: ${why} (Verhältnis ${n > 0 ? '+' : ''}${b.rel - before})`, n > 0 ? 'good' : 'bad');
  if (b.ally && b.rel < allyFloor(id)) { b.ally = false; log(`${BARONS[id].name} kündigt das Bündnis mit dir auf.`, 'bad'); }
}
// Treue (wesen.js): Rot hält ein Bündnis bis fast zuletzt, Blau kündigt, sobald es sich nicht mehr lohnt
function allyFloor(id) { return Math.round(10 + (0.75 - wesenWert(baronWesen(id), 'treue')) * 40); }
function baronLogEntry(id, text, kind = 'info', loud = false) {
  const b = baron(id);
  b.log.push({ day: G.s.day, text });
  if (b.log.length > 12) b.log.splice(0, b.log.length - 12);
  const all = G.s.baronLog || (G.s.baronLog = []);
  all.push({ day: G.s.day, id, text });
  if (all.length > 60) all.splice(0, all.length - 60);
  if (loud) log(text, kind);
}
function baronNearPlayer(id, r = 110) { const s = baronSite(id), p = G.s.player; return !!s && Math.hypot(s.x - p.x, s.y - p.y) < r * MAP_K; }

// Was du ihm tun kannst
export const BARON_GIFT = 120;
export function giftBlock(id) {
  const b = baron(id);
  if (!b || b.gone) return 'Der Baron ist nicht mehr Herr seiner Burg.';
  if (b.lastGift >= G.s.day) return 'Heute hast du ihm schon etwas geschenkt.';
  if (G.s.gold < BARON_GIFT) return `Für ein würdiges Geschenk fehlt dir Gold (${BARON_GIFT}).`;
  return null;
}
export function baronGiveGift(id) {
  if (giftBlock(id)) return false;
  const b = baron(id);
  G.s.gold -= BARON_GIFT; b.gold += BARON_GIFT; b.lastGift = G.s.day;
  // Wie viel ein Geschenk gilt, hängt vom Wesen ab (Gelb freut sich, Rot zuckt die Achseln); Großer Saal (bergfried.js)
  const k = wesenWert(baronWesen(id), 'geschenk');
  if (b.feud) b.honour = (b.honour || 0) + bAnteil(id, 'gelb');
  changeBaronRel(id, b.feud ? Math.round(4 * k) : Math.round(10 * k) + (G.keepGift ? G.keepGift() : 0), 'Er nimmt dein Geschenk an');
  return true;
}
// Ein Fest zu seinen Ehren: Gelb liebt es, Rot und Blau finden es verschwendet
export const BARON_FEST = 200;
export function festBlock(id) {
  const b = baron(id);
  if (!b || b.gone) return 'Der Baron ist nicht mehr Herr seiner Burg.';
  if (G.s.day - (b.lastFest ?? -99) < 7) return 'Das letzte Fest ist keine Woche her.';
  if (G.s.gold < BARON_FEST) return `Für ein Fest fehlt dir Gold (${BARON_FEST}).`;
  return null;
}
export function baronFeast(id) {
  if (festBlock(id)) return false;
  const b = baron(id), k = wesenWert(baronWesen(id), 'fest');
  G.s.gold -= BARON_FEST; b.lastFest = G.s.day;
  addRenown(1);
  if (b.feud) b.honour = (b.honour || 0) + bAnteil(id, 'gelb') * 2;
  changeBaronRel(id, Math.round((b.feud ? 3 : 8) * k), k >= 1.4 ? 'Spielleute, Braten und ein Turnier im Hof: Er strahlt' : k <= 0.7 ? 'Er sitzt das Fest höflich ab' : 'Er feiert mit');
  return true;
}
// Zweikampf mit stumpfen Waffen vor seinem Hof: Rot achtet nur, wer ihn bezwingt; in einer Fehde ein Gottesurteil
export function duelBlock(id) {
  const b = baron(id), p = G.s.player;
  if (!b || b.gone) return 'Der Baron ist nicht mehr Herr seiner Burg.';
  if (b.captive) return 'Er ist in Gefangenschaft.';
  if (G.s.day - (b.lastDuel ?? -99) < 10) return 'Ihr habt euch erst vor Kurzem gemessen.';
  if (p.hp < p.st.maxHp * 0.6) return 'Du bist zu angeschlagen für einen Waffengang.';
  return null;
}
export function duelChance(id) {
  const b = baron(id), p = G.s.player;
  const foe = 3 + b.level * 2 + bAnteil(id, 'rot') * 4;
  return Math.max(0.15, Math.min(0.85, 0.5 + (p.level - foe) * 0.05));
}
export function baronDuel(id) {
  if (duelBlock(id)) return null;
  const b = baron(id), def = BARONS[id], p = G.s.player, k = wesenWert(baronWesen(id), 'zweikampf');
  b.lastDuel = G.s.day;
  const won = Math.random() < duelChance(id);
  if (won) {
    addRenown(3);
    changeBaronRel(id, Math.round(12 * k), k >= 1.4 ? 'Er lacht, reicht dir die Hand und lässt dein Lob ausrufen' : 'Er erträgt die Niederlage mit Anstand');
    // Gottesurteil: Ein Mann, der nur die Klinge achtet, legt die Fehde bei
    if (b.feud && bAnteil(id, 'rot') >= 0.5) {
      b.feud = false; b.march = null; b.offer = null; b.rel = Math.max(b.rel, 0);
      log(`Gottesurteil: ${def.name} legt die Fehde bei. Wer ihn im Zweikampf bezwingt, mit dem streitet er nicht mehr.`, 'good');
      if (G.familyFree) G.familyFree(id, 'Frieden mit dem Baron');
    }
  } else {
    p.hp = Math.max(1, Math.round(p.hp * 0.45));
    changeBaronRel(id, bAnteil(id, 'rot') >= 0.5 ? 5 : -3, bAnteil(id, 'rot') >= 0.5 ? 'Du unterliegst, aber er achtet deinen Mut' : 'Du unterliegst, und er lässt es dich spüren');
  }
  return won;
}
export function allianceBlock(id) {
  const b = baron(id);
  if (!b || b.gone) return 'Der Baron ist nicht mehr Herr seiner Burg.';
  if (b.ally) return 'Ihr seid schon verbündet.';
  if (b.feud) return 'Erst muss die Fehde beigelegt sein.';
  // Verschwägert (familie.js): schon ab 25
  // Grün sucht Schutz und schlägt früher ein, Rot will erst sehen, was du taugst
  const need = Math.min(allianceNeed(id), G.familyKin && G.familyKin(id) ? 25 : 99);
  if (b.rel < need) return `Er traut dir noch nicht genug (Verhältnis ${b.rel}, nötig ${need}).`;
  return null;
}
export function allianceNeed(id) { return Math.round(40 - (wesenWert(baronWesen(id), 'schutz') - 1) * 15); }
export function offerAlliance(id) {
  if (allianceBlock(id)) return false;
  const b = baron(id);
  b.ally = true;
  addRenown(3);
  log(`${BARONS[id].name} schlägt ein: Ihr seid verbündet. Er schickt dir Männer, wenn du eine Burg belagerst, und hilft, wenn man dich angreift.`, 'gold');
  return true;
}
export function feudBlock(id) {
  const b = baron(id);
  if (!b || b.gone) return 'Der Baron ist nicht mehr Herr seiner Burg.';
  if (b.feud) return 'Ihr liegt schon in Fehde.';
  if (b.vassal) return 'Er ist dein Vasall.';
  return null;
}
export function declareFeud(id, byBaron = false) {
  if (feudBlock(id)) return false;
  const b = baron(id);
  b.feud = true; b.ally = false; b.feudSince = G.s.day;
  b.rel = Math.min(b.rel, -50);
  // Sagst du die Fehde an, brichst du einen Landfrieden, der dort gilt (landfrieden.js)
  if (!byBaron && G.onBreach) G.onBreach(baronSite(id), 'fehde');
  // Lebt dein Kind als Pfand an seinem Hof, wird es seine Geisel (familie.js)
  if (G.familyFeud) G.familyFeud(id);
  if (byBaron) log(`${BARONS[id].name} sagt dir die Fehde an! Seine Männer werden gegen ${homeName()} und deine Burgen ziehen. Du darfst nun auch seine Burg belagern.`, 'bad');
  else { log(`Du sagst ${BARONS[id].name} die Fehde an. Ab jetzt darfst du seine Burg ${baronSite(id).name} belagern, und er wird sich wehren.`, 'bad'); }
  return true;
}
// Sühne nach Wesen: Blau verlangt seinen Preis, Grün ist billig zu haben, Gelb lässt sich von Ehre (Fest, Geschenk) erweichen
export function peaceCost(id) {
  const b = baron(id);
  const f = 1 + bAnteil(id, 'blau') * 0.35 - bAnteil(id, 'gruen') * 0.6 - bAnteil(id, 'gelb') * Math.min(0.65, (b.honour || 0) * 0.25);
  return Math.round(((150 + b.level * 120 + Math.round(baronStrength(id) * 2)) * Math.max(0.3, f)) / 10) * 10;
}
// Rot nimmt keine Sühne, solange er nicht geschlagen ist
function redRefuses(id) { const b = baron(id); return bAnteil(id, 'rot') >= 0.5 && !(G.s.day - (b.lastLoss ?? -99) <= 10); }
export function peaceBlock(id) {
  const b = baron(id);
  if (!b || !b.feud) return 'Ihr liegt nicht in Fehde.';
  if (redRefuses(id)) return 'Er will kein Gold, sondern Genugtuung: Schlag sein Heer oder bezwinge ihn im Zweikampf.';
  if (G.s.gold < peaceCost(id)) return `Er verlangt ${peaceCost(id)} Gold Sühne.`;
  return null;
}
// Ein Friedensangebot des Barons (gold > 0: er zahlt dir, < 0: er will Gold)
export function peaceOfferBlock(id) {
  const b = baron(id), o = b && b.offer;
  if (!b || !b.feud || !o || o.until < G.s.day) return 'Er hat dir keinen Frieden angeboten.';
  if (o.gold < 0 && G.s.gold < -o.gold) return `Dafür fehlen dir ${-o.gold} Gold.`;
  return null;
}
export function acceptPeaceOffer(id) {
  if (peaceOfferBlock(id)) return false;
  const b = baron(id), o = b.offer;
  G.s.gold += o.gold; b.gold -= o.gold;
  b.feud = false; b.march = null; b.offer = null; b.honour = 0; b.rel = Math.max(b.rel, -10);
  log(`Du nimmst das Angebot von ${BARONS[id].name} an. Die Fehde ist beigelegt${o.gold > 0 ? `, er zahlt dir ${o.gold} Gold` : o.gold < 0 ? `; du zahlst ${-o.gold} Gold` : ''}.`, 'good');
  if (G.familyFree) G.familyFree(id, 'Frieden mit dem Baron');
  return true;
}
// Täglich in der Fehde: Wer bietet von sich aus Frieden an?
function baronPeaceOffer(id, say) {
  const b = baron(id), def = BARONS[id];
  if (b.offer && b.offer.until >= G.s.day) return;
  b.offer = null;
  const days = G.s.day - (b.feudSince || G.s.day), main = wesenHaupt(baronWesen(id));
  let gold = null, why = '';
  if (main === 'gruen' && days >= 5 && Math.random() < 0.1) { gold = Math.round((40 + b.level * 30) / 10) * 10; why = `bietet dir Frieden an und will ${gold} Gold Tribut zahlen, damit Ruhe einkehrt`; }
  else if (main === 'blau' && days >= 4 && baronStrength(id) < castleDefense() * 0.8 && Math.random() < 0.08) { gold = -Math.round(peaceCost(id) * 0.5 / 10) * 10; why = `rechnet nach und bietet Frieden an, für ${-gold} Gold`; }
  else if (main === 'rot' && G.s.day - (b.lastLoss ?? -99) <= 2 && Math.random() < 0.3) { gold = 0; why = 'erkennt an, dass du ihn geschlagen hast, und bietet Frieden an'; }
  else if (main === 'gelb' && (b.honour || 0) >= 1.5 && Math.random() < 0.2) { gold = 0; why = 'ist gerührt von deiner Großmut und bietet Frieden an'; }
  if (gold === null) return;
  b.offer = { gold, until: G.s.day + 6 };
  say(id, `${def.name} ${why}. Das Angebot gilt sechs Tage (Audienz auf seiner Burg).`, 'good', true);
}
export function makePeace(id) {
  if (peaceBlock(id)) return false;
  const b = baron(id);
  const cost = peaceCost(id);
  G.s.gold -= cost; b.gold += cost;
  b.feud = false; b.march = null; b.offer = null; b.honour = 0; b.rel = Math.max(b.rel, -15);
  log(`Du zahlst ${BARONS[id].name} ${cost} Gold Sühne. Die Fehde ist beigelegt.`, 'good');
  if (G.familyFree) G.familyFree(id, 'Frieden mit dem Baron');
  return true;
}
// Darfst du seine Burg belagern? Nur in einer Fehde
export function baronSiegeBlock(s) {
  const id = siteBaron(s), b = id && baron(id);
  if (!b) return null;
  if (b.vassal) return `${BARONS[id].name} ist dein Vasall.`;
  if (!b.feud) return `Ohne Fehde greift kein Ritter die Burg eines Barons an. Sag ${BARONS[id].name} erst die Fehde an.`;
  return null;
}
// Du hast seine Burg genommen: Er zahlt Lösegeld und wird dein Vasall
export function baronConquered(id) {
  const b = baron(id), def = BARONS[id];
  if (!b) return;
  const ransom = Math.min(b.gold, 250 + b.level * 200);
  b.gold -= ransom; G.s.gold += ransom;
  b.feud = false; b.march = null; b.vassal = true; b.ally = true; b.rel = 20;
  b.men = Math.max(4, Math.floor(b.men * 0.3)); b.losses++;
  const a = allegiance();
  if (a && SIDE_NAME[a]) b.side = a;
  addRenown(30);
  // Seine Grafschaften gehen an dich; die seines eigenen Sitzes (Mehrspieler) behält er als dein Vasall
  const home = baronSite(id);
  for (const sid of baronShires(id)) if (!home || sid !== home.id) claimShire(sid, 'spieler');
  log(`${baronSite(id).name} ist gefallen! ${def.name} beugt das Knie: Er zahlt ${ransom} Gold Lösegeld, wird dein Vasall und gibt dir seine Grafschaften. Jeden Tag zahlt er dir Tribut.`, 'gold');
  if (G.familyFree) G.familyFree(id, 'seine Burg ist gefallen');
  applyBarons();
}

// Verbündete Barone schicken Männer zu deiner Belagerung (holdings.js)
export function baronHelpers(target) {
  const out = [];
  for (const id of BARON_IDS) {
    const b = baron(id), s = baronSite(id);
    if (!b || b.gone || !(b.ally || b.vassal) || b.feud || !s || s.land !== target.land) continue;
    if (target.baron === id) continue;
    const n = Math.min(9, Math.max(2, Math.round(Math.floor(b.men / 6) * (0.6 + wesenWert(baronWesen(id), 'treue') * 0.6))));
    if (Math.hypot(s.x - target.x, s.y - target.y) < 260 * MAP_K && b.men > n + 4) out.push({ id, n });
  }
  return out;
}

// ---------------------------------------------------------------- Tageslauf
export function dailyBarons() {
  if (!G.s.barons) return;
  const D = difficulty();
  let notes = 0;
  const say = (id, text, kind = 'info', force = false) => {
    const loud = force || (notes < 2 && baronNearPlayer(id));
    if (loud && !force) notes++;
    baronLogEntry(id, text, kind, loud);
  };
  for (const id of BARON_IDS) {
    const b = baron(id), def = BARONS[id], tr = BARON_TRAIT[def.trait];
    // Sitzt ein Mitspieler auf dieser Burg (mp.js) oder ist der Baron gefangen (gefangen.js), ruht die KI
    if (!b || b.gone || b.human || b.captive || !baronSite(id)) continue;
    // Einkommen und Sold
    const inc = baronIncome(id), up = baronUpkeep(id);
    b.gold += inc - up;
    if (b.gold < 0) { const lost = Math.min(b.men, Math.ceil(-b.gold / 10)); b.men -= lost; b.gold = 0; }
    // Vasallen zahlen Tribut
    if (b.vassal) { const t = Math.max(5, Math.round(inc * 0.25)); b.gold -= t; G.s.gold += t; b.tribute += t; }
    // Baustelle fertig?
    if (b.con && G.s.day >= b.con.done) baronFinishBuild(id, say);
    // Heerzug angekommen?
    if (b.march && G.s.day >= b.march.arrive) baronResolveMarch(id, say);
    // Was der Baron heute tut: ein, an guten Tagen zwei Vorhaben
    const acts = Math.random() < 0.25 * D.smart ? 2 : 1;
    for (let k = 0; k < acts; k++) {
      const smart = Math.random() < D.smart;
      const w = {
        bauen: b.con ? 0 : 1.2 * baronNeig(id, 'build', 'bauen'),
        anwerben: b.men < menCap(id) ? 0.7 * baronNeig(id, 'baronRecruit', 'werben') * (b.feud || b.march ? 1.8 : 1) : 0,
        auftrag: 0.55 * baronNeig(id, 'quest', 'auftrag'),
        handel: 0.5 * baronNeig(id, 'trade', 'handel'),
        // Im Landfrieden ziehen nur Rebellen in den Krieg (landfrieden.js)
        krieg: !b.march && b.men >= 30 && G.s.day >= 8 && G.s.day - (b.lastWar || -99) >= 10 && (def.trait === 'rebell' || !(G.lfAt && G.lfAt(baronSite(id)))) ? 0.14 * baronNeig(id, 'war', 'krieg') : 0,
      };
      // Klug: zuerst Burg und Einkommen, Krieg nur mit genug Männern
      if (smart && b.gold > (baronCost('burg', Math.min(3, b.level + 1)) || 9e9) * 0.8 && !b.con) w.bauen *= 2.5;
      if (smart && b.men < 16) w.anwerben *= 1.8;
      const act = pickWeighted(w);
      if (act === 'bauen') baronStartBuild(id, smart, say);
      else if (act === 'anwerben') baronRecruit(id);
      else if (act === 'auftrag') baronQuest(id, say);
      else if (act === 'handel') baronTrade(id, say);
      else if (act === 'krieg') baronPlanCampaign(id, say);
    }
    // Überschuss: Söldner für den Krieg oder eine Stiftung, die Ruhm bringt
    // Wesen: Rot kauft Söldner, Gelb stiftet für den Ruhm, Grün hortet für schlechte Zeiten, Blau legt sein Gold an
    const main = wesenHaupt(baronWesen(id));
    const rich = Math.max(1500 + b.level * 800, b.level < 3 ? baronCost('burg', b.level + 1) * 1.2 : 0) * (main === 'gruen' ? 1.6 : 1);
    if (b.gold > rich) {
      const room = menCap(id) + 20 - b.men;
      const warlike = (b.feud || b.side || def.trait === 'rebell' || main === 'rot') && baronNeig(id, 'war', 'krieg') >= 1;
      if (warlike && room > 0 && main !== 'gelb') { const n = Math.min(10, room); b.men += n; b.gold -= n * 20; }
      else if (main === 'blau' && (b.invest || 0) < 8) {
        // Anteile an Wagenzügen und Mühlen: ein wenig mehr Einkommen auf Dauer
        b.gold -= 400; b.invest = (b.invest || 0) + 1;
        if (Math.random() < 0.3) say(id, `${def.name} kauft Anteile an Wagenzügen und Mühlen. Sein Gold arbeitet für ihn.`);
      } else {
        b.gold -= 350; b.renown += main === 'gelb' ? 3 : 2;
        const at = G.world.sites.filter((o) => (o.type === 'abtei' || o.type === 'stadt') && o.land === baronSite(id).land);
        if (at.length && Math.random() < (main === 'gelb' ? 0.5 : 0.25)) say(id, `${def.name} stiftet ${pick(['ein Glasfenster', 'einen Altar', 'eine Glocke', 'ein Spital', 'eine Brücke'])} in ${pick(at).name}.`);
      }
    }
    // Seite im Krieg prüfen (alle paar Tage)
    if ((G.s.day + id.length) % 6 === 0) baronReconsiderSide(id, say);
    // Fehde gegen dich
    // Verschwägert oder mit deinem Kind als Pfand an seinem Hof: keine Fehde (familie.js)
    const kin = !!(G.familyKin && G.familyKin(id));
    // Rot ist schnell beleidigt, Grün erträgt viel, Blau fängt nur Streit an, wenn er stärker ist
    const fehdeAt = D.feudAt + bAnteil(id, 'rot') * 10 - bAnteil(id, 'gruen') * 15;
    const blauK = 1 + bAnteil(id, 'blau') * (Math.max(0.3, Math.min(1.5, baronStrength(id) / Math.max(1, castleDefense()))) - 1);
    if (!b.feud && !b.vassal && !b.ally && !kin && b.rel <= fehdeAt && G.s.day >= D.feudDay && Math.random() < 0.15 * baronNeig(id, 'war', 'krieg') * blauK) declareFeud(id, true);
    if (b.feud) baronPeaceOffer(id, say);
    if (b.kraenk) b.kraenk = Math.max(0, b.kraenk - 0.05);
    const peace = G.lfAt && G.lfAt(baronSite(id));
    if (b.feud && !b.march && b.men >= 14 && G.s.day - b.lastRaid >= 5 && !(b.offer && b.offer.until >= G.s.day) && Math.random() < 0.3 * baronNeig(id, 'war', 'krieg') * (peace ? (def.trait === 'rebell' ? 0.5 : 0) : 1)) {
      // Ein Rebell bricht den Landfrieden und zahlt Buße
      if (peace) { const fine = Math.min(b.gold, 200); b.gold -= fine; say(id, `${def.name} bricht den Landfrieden und zahlt ${fine} Gold Buße.`, 'info'); }
      baronPlanFeud(id, say);
    }
    // Das Verhältnis kühlt ab oder erholt sich langsam
    if (!b.feud && b.rel < 0 && Math.random() < 0.3) b.rel++;
  }
  // Wöchentlich: Tribut der Vasallen melden
  if (G.s.day % 7 === 0) {
    const vs = BARON_IDS.filter((id) => baron(id) && baron(id).vassal && baron(id).tribute > 0);
    if (vs.length) {
      const sum = vs.reduce((a, id) => a + baron(id).tribute, 0);
      log(`Tribut deiner Vasallen in dieser Woche: ${sum} Gold (${vs.map((id) => BARONS[id].short).join(', ')}).`, 'gold');
      for (const id of vs) baron(id).tribute = 0;
    }
  }
}
function pickWeighted(w) {
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  if (sum <= 0) return null;
  let r = Math.random() * sum;
  for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
  return null;
}

// ---- Bauen: Burgstufe oder ein Gebäude auf einem Bauplatz, wie bei dir
const BARON_PRIORITY = {
  kriegsherr: ['kaserne', 'schmiede', 'halle', 'felder', 'stall', 'wehr', 'markt', 'holzfaeller', 'steinbruch', 'kapelle', 'schafzucht', 'hospiz'],
  kaufmann: ['markt', 'schafzucht', 'felder', 'stall', 'halle', 'holzfaeller', 'steinbruch', 'kaserne', 'schmiede', 'kapelle', 'wehr', 'hospiz'],
  wendehals: ['halle', 'markt', 'kaserne', 'felder', 'schmiede', 'stall', 'schafzucht', 'wehr', 'steinbruch', 'kapelle', 'holzfaeller', 'hospiz'],
  baumeister: ['steinbruch', 'holzfaeller', 'markt', 'halle', 'wehr', 'kaserne', 'felder', 'schmiede', 'kapelle', 'stall', 'schafzucht', 'hospiz'],
  frommer: ['kapelle', 'hospiz', 'felder', 'halle', 'markt', 'schafzucht', 'kaserne', 'stall', 'schmiede', 'wehr', 'holzfaeller', 'steinbruch'],
  rebell: ['kaserne', 'felder', 'halle', 'schmiede', 'stall', 'wehr', 'schafzucht', 'markt', 'holzfaeller', 'kapelle', 'steinbruch', 'hospiz'],
};
function baronCandidates(id) {
  const b = baron(id), plots = baronPlots(id), lay = baronLayout(id), out = [];
  // Die Burg selbst
  const nl = b.level + 1;
  if (nl <= 3) {
    const need = BUILDINGS.burg.levels[nl].need || {};
    if (!(need.renown && b.renown < need.renown)) out.push({ kind: 'burg', id: 'burg', level: nl, cost: baronCost('burg', nl), plot: -1 });
  }
  // Gebäude ausbauen (höchstens bis zur Burgstufe) oder neu bauen
  const order = BARON_PRIORITY[BARONS[id].trait];
  for (const bid of order) {
    const have = plots.map((p, i) => (p && p.id === bid ? i : -1)).filter((i) => i >= 0);
    for (const i of have) { const L = plots[i].lv + 1; if (L <= 3 && L <= b.level + 1) out.push({ kind: 'bau', id: bid, level: L, plot: i, cost: baronCost(bid, L) }); }
    if (!have.length || STACKABLE[bid]) { const i = baronFreePlot(id, bid, lay, plots); if (i >= 0 && (have.length < 2)) out.push({ kind: 'bau', id: bid, level: 1, plot: i, cost: baronCost(bid, 1) }); }
  }
  return out.filter((c) => c.cost);
}
// Was jede Farbe zuerst baut: Rot Waffen und Pferde, Gelb Saal und Kapelle, Grün Felder und Mauern, Blau Markt und Rohstoffe
const FARB_BAU = { rot: ['kaserne', 'schmiede', 'stall'], gelb: ['halle', 'kapelle', 'markt'], gruen: ['felder', 'wehr', 'hospiz', 'schafzucht'], blau: ['markt', 'steinbruch', 'holzfaeller', 'schmiede'] };
function farbRang(id, bid) { const w = baronWesen(id); return Object.entries(FARB_BAU).reduce((a, [f, l]) => a + (l.includes(bid) ? wesenAnteil(w, f) * 4 : 0), 0); }
function baronStartBuild(id, smart, say) {
  const b = baron(id);
  if (b.con) return;
  const cand = baronCandidates(id);
  if (!cand.length) return;
  const order = BARON_PRIORITY[BARONS[id].trait];
  // Klug: erst die Burg, sobald sie bezahlbar ist, sonst nach Rang in der Vorliebe (Zug und Wesen) und Preis
  const rank = (c) => (c.kind === 'burg' ? -5 : order.indexOf(c.id) - farbRang(id, c.id)) + c.level * 1.5;
  // Wie bei dir: Je größer die Burg, desto mehr Gebäude haben Platz und Leute
  const count = baronPlots(id).filter(Boolean).length, cap = 3 + b.level * 3;
  const castle = cand.find((c) => c.kind === 'burg');
  let ok = cand.filter((c) => c.cost <= b.gold - 40 && (c.kind === 'burg' || c.level > 1 || count < cap));
  // Klug: auf den nächsten Burgausbau sparen, statt das Gold für Kleinkram auszugeben
  if (castle && smart && castle.cost > b.gold - 40) ok = ok.filter((c) => b.gold - c.cost >= castle.cost * 0.6);
  if (!ok.length) return;
  const c = smart ? ok.sort((x, y) => rank(x) - rank(y))[0] : pick(ok);
  b.gold -= Math.round(c.cost);
  const days = baronBuildDays(c.id, c.level);
  b.con = { ...c, days, done: G.s.day + days };
  G.staticDirty = true;
}
function baronFinishBuild(id, say) {
  const b = baron(id), c = b.con, def = BARONS[id];
  b.con = null;
  if (c.kind === 'burg') {
    b.level = c.level; b.renown += 6;
    say(id, `${def.name} hat ${baronSite(id).name} zur ${BUILDINGS.burg.levels[c.level].name} ausgebaut.`, 'info', c.level >= 2);
  } else {
    const plots = baronPlots(id);
    if (plots[c.plot] && plots[c.plot].id !== c.id) return;
    plots[c.plot] = { id: c.id, lv: c.level };
    b.renown += 1;
    if (c.level >= 2) say(id, `${def.name} baut in ${baronSite(id).name}: ${BUILDINGS[c.id].name} Stufe ${c.level}.`);
  }
  applyBarons();
}
function baronRecruit(id) {
  const b = baron(id), room = menCap(id) - b.men;
  if (room <= 0) return;
  const n = Math.min(room, randInt(2, 5), Math.floor((b.gold - 60) / 14));
  if (n <= 0) return;
  b.gold -= n * 14; b.men += n;
}
// Aufträge: wie du erledigen die Barone Botengänge, Geleit und Kämpfe für die Parteien ihrer Gegend
function baronQuest(id, say) {
  const b = baron(id), def = BARONS[id], s = baronSite(id);
  const near = G.world.sites.filter((o) => o.faction && o.type !== 'einsiedelei' && o.land === s.land && Math.hypot(o.x - s.x, o.y - s.y) < 160 * MAP_K && FACTIONS[o.faction]);
  if (!near.length) return;
  const fav = BARON_TRAIT[def.trait].faction;
  const town = fav && Math.random() < 0.5 ? (near.find((o) => o.faction === fav) || pick(near)) : pick(near);
  if (Math.random() > 0.55 + difficulty().smart * 0.35) return;   // Nicht jeder Auftrag gelingt
  const gold = Math.round(rand(40, 120) * (0.7 + difficulty().inc * 0.4));
  b.gold += gold; b.renown += randInt(1, 2); b.quests++;
  if (b.quests % 4 === 0) say(id, `${def.name} hat in ${town.name} einen Auftrag für die ${FACTIONS[town.faction].short} erledigt, schon den ${b.quests}.`);
}
// Handel: Waren aus der eigenen Gegend zu einem Markt in der Nähe; in deiner Nähe ziehen echte Handelszüge
function baronTrade(id, say) {
  const b = baron(id), def = BARONS[id], s = baronSite(id);
  const markets = G.world.sites.filter((o) => ['stadt', 'markt'].includes(o.type) && o.land === s.land && Math.hypot(o.x - s.x, o.y - s.y) < 220 * MAP_K);
  if (!markets.length) return;
  const m = pick(markets), d = Math.hypot(m.x - s.x, m.y - s.y) / MAP_K;
  const gain = Math.round((28 + d * 0.25 + baronBLevel(id, 'markt') * 12 + baronBLevel(id, 'stall') * 8) * baronNeig(id, 'trade', 'handel') * difficulty().inc);
  b.gold += gain; b.trades++;
  // Sichtbar: ein Handelszug in deiner Nähe, den man überfallen kann (das nimmt dir der Baron übel)
  if (baronNearPlayer(id, 140) && G.groups && !G.groups.some((g) => g.type === `zug_${id}`)) {
    const g = spawnGroup(`zug_${id}`, { pos: { x: s.x + rand(-1, 1), y: s.y + 6.5 } });
    if (g) g.baron = id;
  }
  if (b.trades % 5 === 0) say(id, `${def.name} schickt Wagen mit Waren nach ${m.name}. Seine Kasse füllt sich.`);
}

// ---- Krieg: für seine Seite oder für sich selbst eine Grafschaft einnehmen
function baronEnemySeats(id) {
  const b = baron(id), s = baronSite(id), def = BARONS[id];
  const mySide = b.side;
  return G.world.sites.filter((o) => {
    if (!SHIRES[o.id] || o.type !== 'burg' || o.land !== s.land) return false;
    const owner = shireOwner(o.id);
    if (owner === `b:${id}`) return false;
    if (owner === 'spieler') return false;              // dich greift er nur in einer Fehde an
    if (isHumanOwner(owner)) return false;              // die Grafschaft eines Mitspielers ebenso
    if (isBaronOwner(owner)) { const ob = baron(ownerBaron(owner)); return ob && !ob.ally && ob.side !== mySide && Math.random() < 0.4; }
    if (mySide) return BARON_SIDE_FACTION[mySide] !== owner && (owner === 'normannen' || owner === 'sachsen' || owner === 'franken') && baronRivalOfSide(mySide, owner);
    // Ohne Seite: Rebellen gegen die Normannen, sonst gegen wen es sich lohnt
    if (def.trait === 'rebell') return owner === 'normannen';
    return owner !== (s.faction || '') && Math.random() < 0.5;
  }).filter((o) => Math.hypot(o.x - s.x, o.y - s.y) < 230 * MAP_K);
}
function baronRivalOfSide(side, owner) {
  if (side === 'richard') return owner === 'normannen' || owner === 'franken';
  if (side === 'john') return owner === 'sachsen' || owner === 'franken';
  if (side === 'philipp') return owner === 'normannen';
  return false;
}
function baronPlanCampaign(id, say) {
  const b = baron(id), s = baronSite(id);
  const cand = baronEnemySeats(id);
  if (!cand.length) return;
  cand.sort((x, y) => Math.hypot(x.x - s.x, x.y - s.y) - Math.hypot(y.x - s.x, y.y - s.y));
  const t = cand[0];
  const days = Math.max(1, Math.min(4, Math.round(Math.hypot(t.x - s.x, t.y - s.y) / (45 * MAP_K))));
  const men = Math.floor(b.men * 0.8);
  b.march = { kind: 'grafschaft', target: t.id, men, arrive: G.s.day + days };
  b.lastWar = G.s.day;
  say(id, `${BARONS[id].name} zieht mit ${men} Mann gegen ${t.name} (${shireName(t.id)}).`, 'info', baronNearPlayer(id, 160) || Math.hypot(t.x - G.s.player.x, t.y - G.s.player.y) < 120 * MAP_K);
}
function baronPlanFeud(id, say) {
  const b = baron(id), s = baronSite(id), home = castleSite();
  const held = G.world.sites.filter((o) => o !== home && shireOwner(o.id) === 'spieler' && SHIRES[o.id] && o.land === s.land);
  const targets = [...(home && (home.land === s.land || Math.random() < 0.4) ? [home] : []), ...held];
  if (!targets.length) return;
  const t = pick(targets);
  const days = Math.max(1, Math.min(5, Math.round(Math.hypot(t.x - s.x, t.y - s.y) / (45 * MAP_K))));
  const men = Math.floor(b.men * 0.75);
  b.march = { kind: 'fehde', target: t.id, men, arrive: G.s.day + days };
  b.lastRaid = G.s.day;
  log(`Kundschafter melden: ${BARONS[id].name} zieht mit ${men} Mann gegen ${t === home ? homeName() : t.name}. Ankunft in etwa ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`, 'bad');
}
function baronResolveMarch(id, say) {
  const b = baron(id), m = b.march, def = BARONS[id];
  b.march = null;
  const t = G.world.sites.find((o) => o.id === m.target);
  if (!t) return;
  const A = (m.men * (1 + baronBLevel(id, 'schmiede') * 0.12) + b.level * 4) * rand(0.8, 1.2) * (m.kind === 'fehde' ? difficulty().raid : 1);
  if (m.kind === 'fehde') { baronFeudRaid(id, t, A, m.men); return; }
  const owner = shireOwner(t.id);
  if (owner === `b:${id}` || owner === 'spieler') return;
  // Verteidigung: Burg, Partei, Kriegsglück; eine Burg in Baronshand verteidigt deren Heer
  // Eine Grafschaftsburg verteidigen ihre Besatzung und, im Krieg, die Stärke ihrer Seite
  let Dv = (t.castleLevel >= 3 ? 80 : 60) * rand(0.85, 1.2);
  const th = t.realm === 'nd' || t.realm === 'fr' || t.realm === 'aq' ? 'normandie' : t.realm === 'en' || t.realm === 'wa' ? 'england' : null;
  if (th && FACTIONS[owner]) { const defSide = Object.entries({ richard: th === 'normandie' ? 'normannen' : 'sachsen', john: 'normannen', philipp: 'franken' }).find(([sd, f]) => f === owner && (th === 'normandie' ? sd !== 'john' : sd !== 'philipp')); if (defSide) Dv += sideStrength(th, defSide[0]) * 0.25; }
  if (isBaronOwner(owner)) Dv = baronDefense(ownerBaron(owner)) * 0.9 * rand(0.8, 1.2);
  const won = Math.random() < Math.max(0.08, Math.min(0.75, 0.32 + ((A - Dv) / (A + Dv)) * 0.8));
  const lost = Math.round(m.men * (won ? rand(0.12, 0.25) : rand(0.3, 0.5)));
  b.men = Math.max(0, b.men - lost);
  const loud = Math.hypot(t.x - G.s.player.x, t.y - G.s.player.y) < 150 * MAP_K || baronNearPlayer(id, 150);
  if (won) {
    b.wins++; b.renown += 8;
    const prev = owner;
    if (isBaronOwner(prev)) { const ob = baron(ownerBaron(prev)); if (ob) { ob.losses++; ob.renown = Math.max(0, ob.renown - 4); } }
    claimShire(t.id, `b:${id}`);
    if (b.side && BARON_SIDE_FACTION[b.side]) { (G.s.siteFaction || (G.s.siteFaction = {}))[t.id] = BARON_SIDE_FACTION[b.side]; t.faction = BARON_SIDE_FACTION[b.side]; }
    G.shireTint = null;
    say(id, `${def.name} hat ${t.name} erobert. Die Grafschaft ${shireName(t.id)} gehört jetzt ihm.`, 'info', true);
  } else {
    b.losses++; b.lastLoss = G.s.day;
    // Für seine Seite geblutet und nichts gewonnen: Gelb fühlt sich übergangen
    if (b.side) b.kraenk = (b.kraenk || 0) + 0.4 + bAnteil(id, 'gelb') * 0.6;
    // Manchmal gerät er selbst in Gefangenschaft (gefangen.js)
    if (G.baronMaybeCaptured && G.baronMaybeCaptured(id, t)) say(id, `${def.name} ist vor ${t.name} gescheitert und in Gefangenschaft geraten. Sein Haus muss Lösegeld aufbringen.`, 'bad', true);
    else say(id, `${def.name} ist vor ${t.name} gescheitert und hat ${lost} Mann verloren.`, 'info', loud);
  }
}

// Fehde: Das Heer des Barons steht vor deiner Burg oder einer deiner Grafschaftsburgen. Bist du in der Nähe, wird daraus
// eine echte Belagerung; sonst entscheidet die Verteidigung gegen seine Stärke.
function baronFeudRaid(id, t, A, men) {
  const b = baron(id), def = BARONS[id], p = G.s.player;
  const home = t === castleSite();
  const near = Math.hypot(t.x - p.x, t.y - p.y) < 100 * MAP_K;
  if (near && !G.siege && !G.battle && startSiege(t, `heer_${id}`, Math.min(1.2, 0.5 + men / 60))) {
    if (home) G.s.lastHomeSiege = G.s.day;
    return;
  }
  const allies = BARON_IDS.filter((o) => o !== id && baron(o) && (baron(o).ally || baron(o).vassal) && !baron(o).feud).reduce((a, o) => a + baronStrength(o) * 0.25, 0);
  const D = (home ? castleDefense() : isHeld(t) ? holdingDefense(holdingOf(t)) : 40) + allies;
  if (D * rand(0.85, 1.15) >= A) {
    const lost = Math.round(men * rand(0.25, 0.45));
    b.men = Math.max(0, b.men - lost); b.losses++;
    addRenown(3);
    b.lastLoss = G.s.day;
    log(`${def.name} ist vor ${home ? homeName() : t.name} gescheitert (Verteidigung ${Math.round(D)} gegen ${Math.round(A)}). Er verliert ${lost} Mann.`, 'good');
    return;
  }
  b.wins++; b.renown += 5;
  if (home) {
    const lostGold = Math.floor(G.s.gold * 0.15);
    G.s.gold -= lostGold; b.gold += lostGold;
    for (const g of Object.keys(G.s.castle.storage)) G.s.castle.storage[g] = Math.floor(G.s.castle.storage[g] * 0.75);
    burnOuterPlots(0.25, def.name);
    log(`${def.name} hat ${homeName()} überfallen (Verteidigung ${Math.round(D)} gegen ${Math.round(A)})! Er raubt ${lostGold} Gold und Vorräte und legt Feuer vor der Mauer.`, 'bad');
  } else if (isHeld(t)) {
    loseHolding(t, `${def.name} hat deine Burg ${t.name} gestürmt! Die Grafschaft ${shireName(t.id)} gehört jetzt ihm.`, null);
    claimShire(t.id, `b:${id}`);
    G.shireTint = null;
  }
}

// Seite wechseln: der Wendehals geht zur stärkeren Seite, andere bleiben, solange es nicht ganz schlecht steht
function baronReconsiderSide(id, say) {
  const b = baron(id), def = BARONS[id];
  if (b.vassal) { const a = allegiance(); if (a && SIDE_NAME[a] && b.side !== a) b.side = a; return; }
  const s = baronSite(id);
  // Barone fern der Kriegsschauplätze (Mehrspieler: das Reich, Dänemark, Polen ...) kämpfen für sich
  if (G.s.mpWorld && !['en', 'wa', 'sc', 'ir', 'nd', 'fr', 'aq'].includes(s.realm)) return;
  const th = s.realm === 'nd' || s.realm === 'fr' || s.realm === 'aq' ? 'normandie' : 'england';
  const sides = th === 'normandie' ? ['richard', 'philipp'] : ['richard', 'john'];
  const st = sides.map((sd) => sideStrength(th, sd));
  const best = st[0] >= st[1] ? sides[0] : sides[1];
  const ratio = Math.max(...st) / Math.max(1, Math.min(...st));
  // Wesen: Rot bleibt bei seinem Eid, Blau geht zur stärkeren Seite, Grün nur unter Druck, Gelb aus Kränkung
  const main = wesenHaupt(baronWesen(id));
  let go = false;
  if (main === 'blau') go = b.side !== best && ratio > 1.15 + Math.max(0, 0.8 - bAnteil(id, 'blau'));
  else if (main === 'gruen') go = !!b.side && b.side !== best && ratio > 1.5 && Math.random() < 0.3;
  else if (main === 'gelb') go = !!b.side && b.side !== best && ((b.kraenk || 0) >= 2 || (ratio > 1.8 && Math.random() < 0.2));
  if (go) {
    const old = b.side;
    b.side = best; b.kraenk = 0;
    say(id, `${def.name} wechselt die Seite: ${old ? `Er verlässt ${SIDE_NAME[old]} und` : 'Er'} schwört ${SIDE_NAME[best]} die Treue.`, 'info', true);
  }
}

// ---------------------------------------------------------------- Für die Anzeige
// Alle sieben Herren mit Punkten: die Barone und du
export function ranking(player) {
  const rows = BARON_IDS.filter((id) => baron(id)).map((id) => {
    const b = baron(id), s = baronSite(id);
    return { id, name: BARONS[id].name, seat: s ? s.name : '', region: BARONS[id].region, color: BARONS[id].color, arms: BARONS[id].arms, level: b.level,
      men: b.men, shires: baronShires(id).length, renown: b.renown, gold: b.gold, score: baronScore(id), side: b.side, rel: b.rel, ally: b.ally, feud: b.feud, vassal: b.vassal, march: b.march };
  });
  if (player) rows.push(player);
  rows.sort((a, b) => b.score - a.score);
  return rows;
}
export function baronStatus(id) {
  const b = baron(id);
  if (!b) return '';
  if (b.vassal) return 'dein Vasall';
  if (b.feud) return 'in Fehde mit dir';
  if (b.ally) return 'dein Verbündeter';
  return relName(b.rel);
}
export function baronNews(n = 12) { return (G.s.baronLog || []).slice(-n).reverse(); }
export function sideStrengthBonus(th, side) {
  let add = 0;
  for (const id of BARON_IDS) {
    const b = baron(id), s = baronSite(id);
    if (!b || b.gone || b.side !== side || !s) continue;
    const bth = s.realm === 'nd' || s.realm === 'fr' || s.realm === 'aq' ? 'normandie' : 'england';
    // Barone aus Schottland und Irland schicken ihre Männer nach England
    if (bth !== th) continue;
    add += Math.round(baronStrength(id) * 0.12);
  }
  return Math.min(25, add);
}
