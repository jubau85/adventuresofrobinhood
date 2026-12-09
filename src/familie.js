// Haus und Familie (ein wenig wie bei den großen Herren der Zeit): heiraten, Kinder bekommen und sie für die Diplomatie
// einsetzen. Alles gehört dem eigenen Helden (G.s.family), auch im Mehrspieler.
// - Heirat: mit einer Tochter oder einem Sohn eines Herrn (an seinem Sitz, Audienz; ab einem freundlichen Verhältnis)
//   oder mit einer Edeldame bzw. einem Edelmann aus einem Haus der Parteien ringsum (Burgtafel, Reiter „Familie“;
//   bei gutem Ansehen der Partei). Du gibst eine Brautgabe, die andere Seite eine Mitgift. Ein Herr, mit dem du
//   verschwägert bist, sagt dir keine Fehde an und schließt schon bei einem Verhältnis von 25 ein Bündnis.
// - Kinder: Verheiratet kommen nach und nach Kinder zur Welt (in der Kemenate des Bergfrieds öfter). Ein Jahr hat
//   24 Tage (vier Jahreszeiten zu je sechs Tagen).
// - Pfand: Ein Kind ab einem halben Jahr kann an den Hof eines Herrn gehen, als Unterpfand des Friedens. Er hält
//   Frieden mit dir, das Verhältnis steigt sofort und dann langsam weiter (mit Kinderstube mehr). Holst du es zurück,
//   kühlt das Verhältnis ab. Sagst du ihm die Fehde an, solange dein Kind bei ihm ist, wird es seine Geisel: Erst
//   Frieden oder die Eroberung seiner Burg bringen es heim, und dein Wortbruch kostet Ruhm.
// - Verlobung: Ein Kind kann mit dem Haus eines Herrn verlobt werden: Ihr seid verschwägert wie nach einer Heirat.
// - Page und Knappe: Ein Sohn ab sieben Jahren geht an den Hof eines Herrn, erst als Page, ab vierzehn als Knappe, mit
//   einundzwanzig empfängt er dort die Schwertleite und reitet als Ritter in dein Gefolge. Je mächtiger der Herr, desto
//   mehr Ruhm; das Verhältnis zu ihm und das Ansehen bei seiner Partei steigen.
// - Pflegesöhne: Hast du Ruhm und eine Burg, bieten dir Herren ihre Söhne als Knappen zur Erziehung an. Solange ein
//   Sohn bei dir lebt, sagt sein Vater dir keine Fehde an; schlägst du ihn zum Ritter, ist dir das Haus verbunden.
// - Kloster: Ein Kind ab sieben Jahren kann mit einer Gabe in ein Kloster gehen (Oblate). Das hebt dein Ansehen bei der
//   Kirche, mit den Gelübden und wenn es später Abt oder Äbtissin wird, noch mehr.
// Kinder wachsen schneller als der Kalender, sonst erlebte man sie kaum groß: Ein Spieljahr (24 Tage) sind vier
// Lebensjahre, ein Lebensjahr also sechs Tage.
// Die Herren (herren.js) heißen hier mit ihrer Kennung ('g:…', 'b:…'); ihr Haus lebt über den Tod des Herrn hinaus.
import { G, log } from './state.js';
import { FACTIONS, CLASSES } from './data.js';
import { pick } from './rng.js';
import { addRenown, changeRep } from './politics.js';
import { herrById, herrState, herren } from './herren.js';
import { hnErfinde } from './herren_namen.js';
import { herrHeldRel, changeHerrRel } from './fehden.js';
import { herrKasse, herrPartei, ortHalter } from './lehen.js';
import { makeUnit, partyMembers, placeNear, rebuildUnits } from './units.js';
import { partyCap } from './castle.js';
import { herrDa, herrInFehde, herrName, herrStufe, herrGeistlich } from './herrpolitik.js';

export const YEAR_DAYS = 24;
export const BRAUTGABE = 150, MAX_CHILDREN = 6;
// Lebensjahr in Tagen; Pfand ab zwei Jahren, Page und Kloster ab sieben, Knappe ab vierzehn, Schwertleite mit einundzwanzig
export const KIND_JAHR = 6, WARD_AGE = 2 * KIND_JAHR, PAGE_AGE = 7 * KIND_JAHR, KNAPPE_AGE = 14 * KIND_JAHR, RITTER_AGE = 21 * KIND_JAHR;
export const PAGE_AUSSTATTUNG = 60, KLOSTER_GABE = 100, PFLEGE_KOST = 1;
// Edle Häuser der Parteien: Name der Familie, Töchter, Söhne (Namen, wie sie um 1190 in der Gegend üblich waren).
// Angeboten werden die Häuser der Parteien, die um deine Burg herrschen (heimHaeuser).
const HOUSES = {
  sachsen: { house: 'aus dem Haus Cedrics von Rotherwood', f: ['Rowena', 'Elgiva', 'Wilfreda'], m: ['Athelstan', 'Wulfstan', 'Edwin'] },
  normannen: { house: 'aus dem Haus de Lacy', f: ['Alix', 'Mathilde', 'Isabeau'], m: ['Raoul', 'Gilbert', 'Henri'] },
  franken: { house: 'aus dem Haus de Coucy', f: ['Alix', 'Ermengarde', 'Aénor'], m: ['Enguerrand', 'Thibaut', 'Mathieu'] },
  schotten: { house: 'aus dem Haus Dunbar', f: ['Ada', 'Marjorie', 'Christina'], m: ['Patrick', 'Waltheof', 'Cospatric'] },
  iren: { house: 'aus dem Haus Ua Briain', f: ['Mór', 'Derbforgaill', 'Sadb'], m: ['Domnall', 'Muirchertach', 'Tairdelbach'] },
  kaiser: { house: 'aus dem Haus der Grafen von Andechs', f: ['Agnes', 'Gertrud', 'Mechthild'], m: ['Berthold', 'Otto', 'Ekbert'] },
  welfen: { house: 'aus dem Haus der Grafen von Schauenburg', f: ['Adelheid', 'Hedwig', 'Mechthild'], m: ['Adolf', 'Bernhard', 'Konrad'] },
  daenen: { house: 'aus dem Geschlecht der Hvide', f: ['Ingrid', 'Cecilie', 'Margrethe'], m: ['Esbern', 'Sune', 'Peder'] },
  kleinpolen: { house: 'aus dem Geschlecht der Gryfici', f: ['Dobrosława', 'Grzymisława', 'Wierzchosława'], m: ['Mikołaj', 'Gedko', 'Wit'] },
  grosspolen: { house: 'aus dem Geschlecht der Awdańce', f: ['Bolesława', 'Świętosława', 'Dobrogniewa'], m: ['Mikora', 'Zbylut', 'Jan'] },
  holland: { house: 'aus dem Haus der Herren von Arkel', f: ['Aleid', 'Machteld', 'Geertruid'], m: ['Floris', 'Dirk', 'Willem'] },
  brabant: { house: 'aus dem Haus der Herren von Wezemaal', f: ['Mathilde', 'Ida', 'Beatrijs'], m: ['Godfried', 'Arnold', 'Hendrik'] },
  schweden: { house: 'aus dem Geschlecht der Folkunger', f: ['Ingegerd', 'Kristina', 'Sigrid'], m: ['Folke', 'Birger', 'Magnus'] },
  norweger: { house: 'aus dem Geschlecht von Giske', f: ['Ragnhild', 'Ingrid', 'Cecilia'], m: ['Håkon', 'Ivar', 'Dag'] },
  babenberger: { house: 'aus dem Haus der Kuenringer', f: ['Euphemia', 'Gisela', 'Kunigunde'], m: ['Hadmar', 'Albero', 'Heinrich'] },
  ungarn: { house: 'aus dem Geschlecht der Aba', f: ['Ilona', 'Margit', 'Anna'], m: ['Péter', 'Lőrinc', 'Gyula'] },
  zaehringer: { house: 'aus dem Haus der Grafen von Kyburg', f: ['Anna', 'Adelheid', 'Richenza'], m: ['Ulrich', 'Hartmann', 'Werner'] },
  savoyen: { house: 'aus dem Haus der Herren von Challant', f: ['Béatrice', 'Alix', 'Marguerite'], m: ['Humbert', 'Amédée', 'Aymon'] },
  lombarden: { house: 'aus einem Haus der Capitanei von Mailand', f: ['Berta', 'Imelda', 'Giovanna'], m: ['Ottone', 'Guglielmo', 'Uberto'] },
  venedig: { house: 'aus dem Haus Dandolo', f: ['Contessa', 'Felicita', 'Marchesina'], m: ['Enrico', 'Marco', 'Ranieri'] },
  sizilien: { house: 'aus dem Haus der Grafen von Acerra', f: ['Sibylla', 'Costanza', 'Margherita'], m: ['Riccardo', 'Tancredi', 'Ruggero'] },
  kastilien: { house: 'aus dem Haus Lara', f: ['Sancha', 'Urraca', 'Elvira'], m: ['Nuño', 'Álvaro', 'Gonzalo'] },
  leon: { house: 'aus dem Haus Traba', f: ['Teresa', 'Urraca', 'María'], m: ['Fernando', 'Gómez', 'Rodrigo'] },
  aragon: { house: 'aus dem Haus Montcada', f: ['Garsenda', 'Marquesa', 'Guillerma'], m: ['Guillem', 'Ramon', 'Pere'] },
  navarra: { house: 'aus dem Haus Almoravid', f: ['Toda', 'Sancha', 'Blanca'], m: ['Sancho', 'Íñigo', 'Martín'] },
  portugal: { house: 'aus dem Haus Sousa', f: ['Mafalda', 'Teresa', 'Urraca'], m: ['Gonçalo', 'Mendo', 'Afonso'] },
};
// Kindernamen je Gegend (nach den Häusern ringsum): so heißen die Kinder wie die Leute im Land
export const KIND_NAMEN = {
  england: { f: ['Alys', 'Maud', 'Edith', 'Joan', 'Eleanor', 'Margery', 'Isolde', 'Agnes', 'Cecily', 'Avice'], m: ['William', 'Hugh', 'Robert', 'Richard', 'Geoffrey', 'Walter', 'Henry', 'Roger', 'Ralph', 'Simon'] },
  franken: { f: ['Alix', 'Blanche', 'Isabeau', 'Ermengarde', 'Agnès', 'Marguerite', 'Péronelle', 'Héloïse'], m: ['Philippe', 'Thibaut', 'Raoul', 'Gautier', 'Guillaume', 'Hugues', 'Renaud', 'Amaury'] },
  schotten: { f: ['Ada', 'Marjorie', 'Christina', 'Isobel', 'Ete', 'Forbflaith'], m: ['Duncan', 'Malcolm', 'Patrick', 'Gillebrigte', 'Uhtred', 'Alexander'] },
  iren: { f: ['Gormlaith', 'Sadb', 'Derbforgaill', 'Mór', 'Órlaith', 'Bebinn'], m: ['Domnall', 'Conchobar', 'Ruaidrí', 'Áed', 'Cathal', 'Diarmait'] },
  reich: { f: ['Agnes', 'Gertrud', 'Mechthild', 'Hedwig', 'Adelheid', 'Kunigunde', 'Jutta', 'Richenza'], m: ['Heinrich', 'Konrad', 'Otto', 'Friedrich', 'Ludwig', 'Albrecht', 'Hermann', 'Berthold'] },
  nord: { f: ['Ingrid', 'Cecilie', 'Margrethe', 'Kristina', 'Sigrid', 'Ragnhild'], m: ['Knud', 'Valdemar', 'Esbern', 'Erik', 'Sune', 'Håkon'] },
  polen: { f: ['Dobrosława', 'Bolesława', 'Świętosława', 'Grzymisława', 'Anastazja', 'Helena'], m: ['Bolesław', 'Mieszko', 'Kazimierz', 'Władysław', 'Leszek', 'Henryk'] },
  niederlande: { f: ['Aleid', 'Machteld', 'Geertruid', 'Ada', 'Beatrijs', 'Ida'], m: ['Floris', 'Dirk', 'Willem', 'Arnold', 'Godfried', 'Hendrik'] },
  ungarn: { f: ['Ilona', 'Margit', 'Anna', 'Katalin', 'Ágnes', 'Ilka'], m: ['Béla', 'Imre', 'András', 'Lőrinc', 'Gyula', 'Péter'] },
  italien: { f: ['Costanza', 'Sibylla', 'Berta', 'Giovanna', 'Margherita', 'Adelasia'], m: ['Guglielmo', 'Ruggero', 'Ottone', 'Enrico', 'Tancredi', 'Uberto'] },
  iberien: { f: ['Sancha', 'Urraca', 'Elvira', 'Teresa', 'Berenguela', 'Mafalda'], m: ['Alfonso', 'Sancho', 'Fernando', 'Pedro', 'Rodrigo', 'Nuño'] },
  andalus: { f: ['Zaynab', 'Aisha', 'Fatima', 'Maryam', 'Safiyya', 'Hafsa', 'Ruqayya', 'Umm Kulthum'],
    m: ['Yusuf', 'Yaqub', 'Ali', 'Umar', 'Abd Allah', 'Muhammad', 'Ibrahim', 'Ishaq', 'Idris', 'Abd al-Rahman', 'Musa', 'Uthman', 'Abd al-Wahid', 'Hasan'] },
};
const NAMEN_GEGEND = {
  sachsen: 'england', normannen: 'england', franken: 'franken', schotten: 'schotten', iren: 'iren', kaiser: 'reich', welfen: 'reich',
  babenberger: 'reich', zaehringer: 'reich', savoyen: 'franken', daenen: 'nord', schweden: 'nord', norweger: 'nord',
  kleinpolen: 'polen', grosspolen: 'polen', balten: 'polen', holland: 'niederlande', brabant: 'niederlande', ungarn: 'ungarn',
  lombarden: 'italien', venedig: 'italien', sizilien: 'italien', kastilien: 'iberien', leon: 'iberien', aragon: 'iberien',
  navarra: 'iberien', portugal: 'iberien', almohaden: 'andalus',
};
// Parteien, die um deine Burg herrschen (die zwei häufigsten der Orte ringsum, ohne Kirche, Gilde und Waldleute);
// in England wie bisher Sachsen und Normannen
let heimCache = null;
export function heimParteien(at = null) {
  const home = at || (G.homeSeat && G.homeSeat()) || G.s.player;
  const key = home ? `${Math.round(home.x)},${Math.round(home.y)}` : '';
  if (heimCache && heimCache.key === key) return heimCache.list;
  // Zwei Häuser: zuerst die Parteien ringsum, reicht das nicht, die aus weiterem Umkreis (Nachbarn)
  let list = [];
  for (const R of [260, 700]) {
    const count = {};
    for (const s of (G.world && G.world.sites) || []) {
      if (!s.faction || !home || !HOUSES[s.faction] || list.includes(s.faction)) continue;
      const d = Math.hypot(s.x - home.x, s.y - home.y);
      if (d < R) count[s.faction] = (count[s.faction] || 0) + 1 / (1 + d / 80);
    }
    list = list.concat(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([f]) => f)).slice(0, 2);
    if (list.length >= 2) break;
  }
  if (!list.length) list = ['sachsen', 'normannen'];
  heimCache = { key, list };
  return list;
}
function kindNamen(female) {
  const g = NAMEN_GEGEND[heimParteien()[0]] || 'england';
  return KIND_NAMEN[g][female ? 'f' : 'm'];
}

export function family() {
  const f = G.s.family || (G.s.family = { spouse: null, children: [], lastBirth: 0, nextId: 1 });
  if (!f.children) f.children = [];
  return f;
}
export function married() { return !!family().spouse; }
export function childAge(c) { return Math.max(0, G.s.day - c.born); }
export function lebensJahre(c) { return Math.floor(childAge(c) / KIND_JAHR); }
export function ageText(c) {
  const d = childAge(c), y = Math.floor(d / KIND_JAHR);
  if (y >= 1) return `${y} ${y === 1 ? 'Jahr' : 'Jahre'}`;
  const m = Math.max(1, Math.floor(d / (KIND_JAHR / 12)));
  return `${m} ${m === 1 ? 'Monat' : 'Monate'}`;
}
// Verschwägert mit diesem Herrn: Ehe, Verlobung eines Kindes oder ein Kind als Pfand an seinem Hof
export function kinWith(id) {
  const f = family();
  return (f.spouse && f.spouse.from === id) || f.children.some((c) => c.at === id && (c.state === 'verlobt' || c.state === 'pfand'));
}
export function wardAt(id) { return family().children.find((c) => c.at === id && c.state === 'pfand') || null; }
G.familyKin = (id) => kinWith(id);
// Für die Kemenate und Kinderstube (bergfried.js)
let keepBonus = () => ({ births: 1, ward: 0 });
export function setFamilyKeepBonus(fn) { keepBonus = fn; }

// ---------------------------------------------------------------- Heirat
// Ein heiratsfähiges Kind des Herrn, mit einem Namen aus seiner Gegend (fest je Herr und Erbe)
function partnerOf(id) {
  const l = herrById(id), seat = l && G.world.sites.find((s) => s.id === l.seat);
  if (!l || !seat || herrGeistlich(l)) return null;
  return hnErfinde(seat, `${id}#${herrState(l).gen || 0}#kind`, !G.s.player.female, false);
}
export function herrMatch(id) {
  const p = partnerOf(id);
  return p ? { name: p, female: !G.s.player.female, from: id, house: `${G.s.player.female ? 'Sohn' : 'Tochter'} von ${herrName(id)}` } : null;
}
export function herrMarryBlock(id) {
  if (married()) return 'Du bist schon verheiratet.';
  if (!herrDa(id) || !partnerOf(id)) return 'An diesem Hof gibt es niemanden, um den du werben kannst.';
  if (herrInFehde(id)) return 'Mitten in einer Fehde gibt er dir sein Kind nicht.';
  const rel = herrHeldRel(id);
  if (rel < 25) return `Er schätzt dich noch nicht genug (Verhältnis ${rel}, nötig 25).`;
  if (G.s.gold < BRAUTGABE) return `Für die Brautgabe fehlt dir Gold (${BRAUTGABE}).`;
  return null;
}
export function dowryOf(id) { const l = herrById(id); return 80 + (l ? herrStufe(l) : 1) * 60; }
export function marryHerr(id) {
  if (herrMarryBlock(id)) return false;
  const k = herrKasse(herrById(id)), m = herrMatch(id), dowry = Math.min(dowryOf(id), Math.max(0, Math.floor(k.gold)));
  G.s.gold -= BRAUTGABE; k.gold = k.gold + BRAUTGABE - dowry; G.s.gold += dowry;
  family().spouse = { ...m, day: G.s.day };
  changeHerrRel(id, 25, 'Hochzeit, ihr seid verschwägert');
  addRenown(6);
  weddingBonus();
  log(`Hochzeit an seinem Hof: Du heiratest ${m.name}, ${m.house}. Brautgabe ${BRAUTGABE} Gold, Mitgift ${dowry} Gold. ${herrName(id)} ist nun dein Schwiegervater und sagt dir keine Fehde mehr an. Ruhm +6.`, 'gold');
  // Das Hochzeitsfest in der nächsten Jahreszeit (hochzeit.js)
  if (G.onHochzeit) G.onHochzeit(family().spouse);
  return true;
}
export function houseMatch(fid) {
  const h = HOUSES[fid];
  if (!h) return null;
  const f = family(), pool = G.s.player.female ? h.m : h.f;
  const name = pool[(f.matchSeed || (f.matchSeed = 1 + Math.floor(Math.random() * 97))) % pool.length];
  return { name, female: !G.s.player.female, from: null, faction: fid, house: h.house };
}
export function houseMarryBlock(fid) {
  if (married()) return 'Du bist schon verheiratet.';
  const rep = (G.s.rep || {})[fid] ?? 0;
  if (rep < 20) return `Das Haus schaut auf dein Ansehen bei den ${FACTIONS[fid].short} (${rep}, nötig 20).`;
  if (G.s.gold < BRAUTGABE) return `Für die Brautgabe fehlt dir Gold (${BRAUTGABE}).`;
  return null;
}
export function marryHouse(fid) {
  if (houseMarryBlock(fid)) return false;
  const m = houseMatch(fid), dowry = 120;
  G.s.gold += dowry - BRAUTGABE;
  family().spouse = { ...m, day: G.s.day };
  changeRep(fid, 15);
  addRenown(4);
  weddingBonus();
  log(`Hochzeit in der Burgkapelle: Du heiratest ${m.name} ${m.house}. Brautgabe ${BRAUTGABE} Gold, Mitgift ${dowry} Gold. Die ${FACTIONS[fid].short} sehen dich nun als einen der Ihren (Ansehen +15). Ruhm +4.`, 'gold');
  if (G.onHochzeit) G.onHochzeit(family().spouse);
  return true;
}
let onWedding = () => {};
export function setWeddingHook(fn) { onWedding = fn; }
function weddingBonus() { onWedding(); if (G.sfx) G.sfx('KIR-002', 0.9); }

// ---------------------------------------------------------------- Kinder
export function dailyFamily() {
  const f = family();
  if (f.spouse && !f.reise && f.children.length < MAX_CHILDREN && G.s.day - (f.lastBirth || f.spouse.day) >= 10 && Math.random() < 0.09 * keepBonus().births) birth();
  // Pfand: Das Verhältnis zum Herrn steigt langsam weiter
  for (const c of f.children) {
    if (c.state === 'knappe') { dailyKnappe(c); continue; }
    if (c.state !== 'pfand' || !c.at) continue;
    if (!herrById(c.at)) { c.state = 'daheim'; c.at = null; log(`${c.name} kommt heim: Der Hof, an dem ${c.female ? 'sie' : 'er'} als Pfand lebte, ist nicht mehr.`); continue; }
    if (G.s.day % 2 === 0 && herrHeldRel(c.at) < 75) changeHerrRel(c.at, 1);
  }
  dailyKloster(f);
  dailyPflege(f);
}
export function birth(female = Math.random() < 0.5) {
  const f = family(), taken = new Set(f.children.map((c) => c.name));
  const all = kindNamen(female), pool = all.filter((n) => !taken.has(n));
  const c = { id: f.nextId++, name: pick(pool.length ? pool : all), female, born: G.s.day, state: 'daheim', at: null };
  f.children.push(c); f.lastBirth = G.s.day;
  addRenown(1);
  onBirth(c);
  const mother = f.spouse ? (f.spouse.female ? f.spouse.name : 'Du') : 'Deine Frau';
  const txt = `${mother} ${mother === 'Du' ? 'hast' : 'hat'} ${c.female ? 'eine Tochter' : 'einen Sohn'} geboren: ${c.name}. Die Glocken läuten in ${G.s.castleName || 'deiner Burg'}.`;
  log(txt, 'gold');
  if (G.onKunde) G.onKunde(c.female ? 'Eine Tochter ist geboren!' : 'Ein Sohn ist geboren!', `${txt} Unter Burg, Reiter „Familie“, siehst du deine Kinder.`);
  // Glocken und die Taufe in der Burgkapelle
  if (G.sfx) { G.sfx('KIR-002', 0.9); G.sfx('KIR-018', 0.6); }
  return c;
}
let onBirth = () => {};
export function setBirthHook(fn) { onBirth = fn; }

// ---------------------------------------------------------------- Pfand und Verlobung
export function wardBlock(c, id) {
  if (!c || c.state !== 'daheim') return 'Dieses Kind ist nicht daheim.';
  if (childAge(c) < WARD_AGE) return `Noch zu klein (ab einem halben Jahr, das sind ${WARD_AGE} Tage).`;
  if (!herrDa(id)) return 'An diesen Hof kann kein Kind gehen.';
  if (herrInFehde(id)) return 'Mitten in einer Fehde nimmt er kein Pfand an.';
  if (wardAt(id)) return 'An seinem Hof lebt schon eines deiner Kinder.';
  return null;
}
export function sendWard(childId, id) {
  const c = family().children.find((x) => x.id === childId);
  if (wardBlock(c, id)) return false;
  c.state = 'pfand'; c.at = id; c.since = G.s.day;
  changeHerrRel(id, 20 + keepBonus().ward, `${c.name} lebt als Pfand des Friedens an seinem Hof`);
  addRenown(2);
  log(`${c.name} reist an den Hof von ${herrName(id)}. Solange ${c.female ? 'sie' : 'er'} dort lebt, hält er Frieden mit dir.`, 'good');
  return true;
}
export function recallWard(childId) {
  const c = family().children.find((x) => x.id === childId);
  if (c && c.state === 'knappe') return recallKnappe(c);
  if (c && c.state === 'kloster') return recallKloster(c);
  if (!c || c.state !== 'pfand') return false;
  const id = c.at;
  c.state = 'daheim'; c.at = null;
  changeHerrRel(id, -10, `Du holst ${c.name} von seinem Hof zurück`);
  log(`${c.name} kommt zurück nach Hause.`);
  return true;
}
export function betrothBlock(c, id) {
  if (!c || c.state !== 'daheim') return 'Dieses Kind ist nicht daheim.';
  if (!herrDa(id) || !partnerOf(id)) return 'Mit diesem Haus ist keine Verlobung möglich.';
  if (herrInFehde(id)) return 'Mitten in einer Fehde gibt es keine Verlobung.';
  const rel = herrHeldRel(id);
  if (rel < 15) return `Er schätzt dich noch nicht genug (Verhältnis ${rel}, nötig 15).`;
  if (family().children.some((x) => x.state === 'verlobt' && x.at === id)) return 'Ein Kind ist schon mit seinem Haus verlobt.';
  if (c.female && G.s.gold < 100) return 'Für die Mitgift deiner Tochter fehlt dir Gold (100).';
  return null;
}
export function betroth(childId, id) {
  const c = family().children.find((x) => x.id === childId);
  if (betrothBlock(c, id)) return false;
  const k = herrKasse(herrById(id));
  if (c.female) { G.s.gold -= 100; k.gold += 100; } else { const d = Math.min(100, Math.max(0, Math.floor(k.gold))); k.gold -= d; G.s.gold += d; }
  c.state = 'verlobt'; c.at = id; c.since = G.s.day;
  changeHerrRel(id, 25, `${c.name} ist mit seinem Haus verlobt, ihr seid verschwägert`);
  addRenown(3);
  log(`${c.name} wird mit einem Kind aus dem Haus von ${herrName(id)} verlobt. ${c.female ? 'Mitgift 100 Gold.' : 'Er zahlt dir eine Mitgift.'} Ihr seid nun verschwägert.`, 'gold');
  return true;
}
// Fehde gegen einen Herrn, an dessen Hof dein Kind als Pfand lebt: Es wird seine Geisel (herrpolitik.js)
G.familyFeud = (id) => {
  pflegeFehde(id);
  const k = family().children.find((x) => x.at === id && x.state === 'knappe');
  if (k) { k.state = 'geisel'; log(`${k.name} diente als ${k.knappe ? 'Knappe' : 'Page'} an seinem Hof und ist nun Geisel von ${herrName(id)}. Erst Frieden oder seine Burg bringen ihn heim.`, 'bad'); }
  const c = wardAt(id);
  if (!c) return;
  c.state = 'geisel';
  G.s.renown = Math.max(0, (G.s.renown || 0) - 5);
  log(`Wortbruch! ${c.name} lebte als Pfand an seinem Hof und ist nun Geisel von ${herrName(id)}. Erst Frieden oder seine Burg bringen ${c.female ? 'sie' : 'ihn'} heim. Ruhm −5.`, 'bad');
};
// Frieden oder Eroberung: Geiseln kommen heim
G.familyFree = (id, why) => {
  for (const c of family().children) if (c.at === id && c.state === 'geisel') { c.state = 'daheim'; c.at = null; log(`${c.name} ist frei und kommt heim (${why}).`, 'good'); }
};
export function herrKinName(id) { return partnerOf(id); }

// ---------------------------------------------------------------- Page und Knappe an einem fremden Hof
// Ruhm je nach Rang des Herrn: kleiner Herr 3, Graf 5, großer Fürst 7
export function knappeRuhm(id) { const l = herrById(id); return 1 + (l ? herrStufe(l) : 1) * 2; }
export function knappeTitel(c) { return childAge(c) >= KNAPPE_AGE ? 'Knappe' : 'Page'; }
export function knappeBlock(c, id) {
  if (!c || c.state !== 'daheim') return 'Dieses Kind ist nicht daheim.';
  if (c.female) return 'Als Page und Knappe gehen nur Söhne an einen fremden Hof.';
  if (c.ritter) return `${c.name} hat die Schwertleite schon empfangen.`;
  if (childAge(c) < PAGE_AGE) return `Noch zu jung (als Page ab sieben Jahren, das ist Tag ${c.born + PAGE_AGE}).`;
  const l = herrById(id);
  if (!l || !herrDa(id) || herrGeistlich(l)) return 'An diesem Hof gibt es keinen Ritterdienst zu lernen.';
  if (herrInFehde(id)) return 'Mitten in einer Fehde nimmt er deinen Sohn nicht auf.';
  if (family().children.some((x) => x.at === id && x.state === 'knappe')) return 'An seinem Hof dient schon ein Sohn von dir.';
  const rel = herrHeldRel(id);
  if (rel < 10) return `Er schätzt dich noch nicht genug (Verhältnis ${rel}, nötig 10).`;
  if (G.s.gold < PAGE_AUSSTATTUNG) return `Für Pferd, Kleider und Waffen fehlt dir Gold (${PAGE_AUSSTATTUNG}).`;
  return null;
}
export function sendKnappe(childId, id) {
  const c = family().children.find((x) => x.id === childId);
  if (knappeBlock(c, id)) return false;
  G.s.gold -= PAGE_AUSSTATTUNG;
  c.state = 'knappe'; c.at = id; c.since = G.s.day; c.knappe = childAge(c) >= KNAPPE_AGE;
  const titel = knappeTitel(c), partei = herrPartei(herrById(id));
  changeHerrRel(id, 15, `${c.name} dient an seinem Hof als ${titel}`);
  if (partei && FACTIONS[partei]) changeRep(partei, 5);
  addRenown(knappeRuhm(id));
  log(`${c.name} reitet mit Pferd und Kleidern (${PAGE_AUSSTATTUNG} Gold) an den Hof von ${herrName(id)} und dient dort als ${titel}. Mit einundzwanzig empfängt er die Schwertleite.`, 'good');
  return true;
}
function recallKnappe(c) {
  const id = c.at;
  c.state = 'daheim'; c.at = null; c.knappe = false;
  changeHerrRel(id, -10, `Du holst ${c.name} aus seinem Dienst zurück`);
  log(`${c.name} kommt zurück nach Hause, ohne Schwertleite.`);
  return true;
}
function dailyKnappe(c) {
  const id = c.at;
  if (!id || !herrById(id)) { c.state = 'daheim'; c.at = null; log(`${c.name} kommt heim: Der Hof, an dem er diente, ist nicht mehr.`); return; }
  if (G.s.day % 2 === 0 && herrHeldRel(id) < 70) changeHerrRel(id, 1);
  if (G.s.day > c.since && (G.s.day - c.since) % 8 === 0) { addRenown(1); log(`Vom Hof ${herrName(id)} hört man Gutes über ${c.name}.`); }
  if (!c.knappe && childAge(c) >= KNAPPE_AGE) { c.knappe = true; log(`${c.name} ist jetzt Knappe von ${herrName(id)}: Er trägt Schild und Lanze seines Herrn und reitet mit ihm aus.`, 'good'); }
  if (childAge(c) >= RITTER_AGE) schwertleite(c);
}
// Mit einundzwanzig: Schwertleite am fremden Hof, dann reitet er als Ritter in dein Gefolge
function schwertleite(c) {
  const id = c.at;
  c.state = 'daheim'; c.at = null; c.knappe = false; c.ritter = G.s.day;
  changeHerrRel(id, 10, `Er hat ${c.name} das Schwert umgegürtet`);
  addRenown(6);
  const u = sohnInsGefolge(c);
  const wo = u ? (u.status === 'party' ? ' und reitet in dein Gefolge' : ' und geht in deine Garnison (im Gefolge ist kein Platz)') : '';
  const txt = `Schwertleite am Hof von ${herrName(id)}: ${c.name} wird zum Ritter gegürtet${wo}. Ruhm +6.`;
  log(txt, 'gold');
  if (G.onKunde) G.onKunde(`${c.name} ist Ritter!`, txt);
}
function sohnInsGefolge(c) {
  if (!G.s.companions || !CLASSES.ritter) return null;
  const u = makeUnit({ kind: 'companion', cls: 'ritter', level: 3, eq: { ...CLASSES.ritter.start }, name: c.name, female: false, status: 'party' });
  u.cost = 0; u.wage = 0; u.title = 'Dein Sohn'; u.sohn = c.id;
  u.status = partyMembers().length < partyCap() ? 'party' : 'garnison';
  u.lauf = { ...(u.lauf || {}), seit: G.s.day };
  G.s.companions.push(u);
  if (u.status === 'party') placeNear(u, G.s.player.x, G.s.player.y, 1.5);
  rebuildUnits();
  return u;
}
export function sohnImGefolge(c) { return (G.s.companions || []).find((u) => u.sohn === c.id) || null; }

// ---------------------------------------------------------------- Kloster
// Die nächsten Abteien um deine Burg
export function klosterListe(n = 5) {
  const home = (G.homeSeat && G.homeSeat()) || G.s.player;
  if (!home || !G.world) return [];
  return G.world.sites.filter((s) => s.type === 'abtei').map((s) => [s, Math.hypot(s.x - home.x, s.y - home.y)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(([s]) => s);
}
const klSite = (id) => (G.world && G.world.sites.find((s) => s.id === id)) || null;
export function klosterName(c) { const s = klSite(c.kloster); return s ? (c.female ? `dem Frauenkloster bei ${s.name}` : s.name) : 'einem Kloster'; }
export function klosterBlock(c, sid) {
  if (!c || c.state !== 'daheim') return 'Dieses Kind ist nicht daheim.';
  if (c.ritter) return `${c.name} ist Ritter und dient dir mit dem Schwert.`;
  if (childAge(c) < PAGE_AGE) return `Noch zu jung (ab sieben Jahren, das ist Tag ${c.born + PAGE_AGE}).`;
  const s = klSite(sid);
  if (!s || s.type !== 'abtei') return 'Dieses Kloster gibt es nicht.';
  if (G.s.gold < KLOSTER_GABE) return `Für die Gabe ans Kloster fehlt dir Gold (${KLOSTER_GABE}).`;
  return null;
}
export function sendKloster(childId, sid) {
  const c = family().children.find((x) => x.id === childId);
  if (klosterBlock(c, sid)) return false;
  const s = klSite(sid);
  G.s.gold -= KLOSTER_GABE;
  c.state = 'kloster'; c.at = null; c.kloster = sid; c.since = G.s.day; c.gelobt = false;
  // Die Gelübde mit vierzehn, wer älter eintritt, nach einem Jahr als Novize
  c.profess = Math.max(G.s.day + KIND_JAHR, c.born + KNAPPE_AGE);
  changeRep('kirche', 12);
  addRenown(2);
  const h = ortHalter(s);
  if (h && herrById(h)) changeHerrRel(h, 8, `${c.name} tritt in ${s.name} ein`);
  log(`${c.name} tritt als ${c.female ? 'Novizin in das Frauenkloster bei' : 'Novize in'} ${s.name} ein. Deine Gabe: ${KLOSTER_GABE} Gold. Von nun an wird dort für dein Haus gebetet.`, 'good');
  if (G.sfx) G.sfx('KIR-002', 0.7);
  return true;
}
function recallKloster(c) {
  if (c.gelobt) return false;
  c.state = 'daheim'; c.kloster = null;
  changeRep('kirche', -8);
  log(`Du holst ${c.name} vor den Gelübden aus dem Kloster. Die Kirche sieht das ungern.`, 'bad');
  return true;
}
function dailyKloster(f) {
  let plus = 0;
  for (const c of f.children) {
    if (c.state !== 'kloster') continue;
    if (!c.gelobt && G.s.day >= (c.profess || 0)) { c.gelobt = true; plus += 3; log(`${c.name} legt in ${klosterName(c)} die Gelübde ab und bleibt ein Leben lang im Kloster.`, 'good'); }
    if (G.s.day % 4 === 0) plus += 1;
    if (c.abt && G.s.day % 3 === 0) plus += 1;
    if (c.gelobt && !c.abt && childAge(c) >= RITTER_AGE && (G.s.rep.kirche ?? 0) >= 40 && Math.random() < 0.03) {
      c.abt = G.s.day; plus += 10;
      addRenown(5);
      const txt = `Die ${c.female ? 'Schwestern' : 'Brüder'} wählen ${c.name} zum ${c.female ? 'Äbtissin' : 'Abt'} von ${klosterName(c)}. Ruhm +5, Ansehen bei der Kirche +10.`;
      log(txt.replace('zum Äbtissin', 'zur Äbtissin'), 'gold');
    }
  }
  if (plus && (G.s.rep.kirche ?? 0) < 80) changeRep('kirche', plus);
}

// ---------------------------------------------------------------- Pflegesöhne: fremde Knappen an deinem Hof
// So viele Pflegesöhne wie die Burgstufe (Holzburg 1, Steinburg 2, Festung 3). Angebote kommen ab 30 Ruhm von kleinen
// Herren, ab 80 Ruhm von Grafen, ab 150 von großen Fürsten; das Verhältnis muss mindestens 15 sein.
export const PFLEGE_RUHM = [0, 30, 80, 150];
export function pflegePlaetze() { return Math.max(0, Math.min(3, (G.s.castle && G.s.castle.level) || 0)); }
export function pflegeListe() { const f = family(); return f.pflege || (f.pflege = []); }
export function pflegeVon(id) { return pflegeListe().find((p) => p.from === id) || null; }
G.familyPflege = (id) => !!pflegeVon(id);
function pflegeKandidaten() {
  const have = new Set(pflegeListe().map((p) => p.from));
  return herren().filter((l) => herrDa(l.id) && !herrGeistlich(l) && !have.has(l.id) && !herrInFehde(l.id) && herrHeldRel(l.id) >= 15 && (G.s.renown || 0) >= PFLEGE_RUHM[herrStufe(l)]);
}
export function pflegeAngebot() {
  const f = family(), a = f.angebot;
  if (a && (a.until < G.s.day || !herrDa(a.from))) f.angebot = null;
  return f.angebot || null;
}
// Ein Herr bietet dir seinen Sohn an (Test: force)
export function pflegeAnbieten(force = false) {
  const f = family();
  if (pflegeAngebot() || pflegeListe().length >= pflegePlaetze()) return null;
  if (!force && ((G.s.renown || 0) < PFLEGE_RUHM[1] || Math.random() > 0.07)) return null;
  const cand = pflegeKandidaten();
  if (!cand.length) return null;
  let sum = 0;
  for (const l of cand) sum += 1 + herrHeldRel(l.id) / 20;
  let r = Math.random() * sum, l = cand[0];
  for (const x of cand) { r -= 1 + herrHeldRel(x.id) / 20; if (r <= 0) { l = x; break; } }
  const seat = G.world.sites.find((s) => s.id === l.seat);
  const n = (f.pflegeZahl || 0) + 1;
  const name = seat ? hnErfinde(seat, `${l.id}#${herrState(l).gen || 0}#knappe${n}`, false, false) : pick(KIND_NAMEN.england.m);
  const jahre = 10 + Math.floor(Math.random() * 5);
  f.angebot = { from: l.id, name, jahre, until: G.s.day + 6 };
  const txt = `Ein Bote von ${herrName(l.id)}: Er möchte seinen Sohn ${name} (${jahre} Jahre) als Knappen an deinen Hof geben, damit er bei dir das Reiten, Fechten und die Sitten lernt. Unter Burg, Reiter „Familie“, nimmst du ihn auf (bis Tag ${f.angebot.until}).`;
  log(txt, 'gold');
  if (G.onKunde) G.onKunde('Ein Knappe wird dir angeboten', txt);
  return f.angebot;
}
export function pflegeBlock() {
  const a = pflegeAngebot();
  if (!a) return 'Kein Angebot.';
  if (pflegeListe().length >= pflegePlaetze()) return `An deinem Hof ist kein Platz mehr (${pflegePlaetze()} Knappen je nach Burgstufe).`;
  if (herrInFehde(a.from)) return 'Mit seinem Vater liegst du in Fehde.';
  return null;
}
export function pflegeAnnehmen() {
  if (pflegeBlock()) return false;
  const f = family(), a = f.angebot;
  f.angebot = null; f.pflegeZahl = (f.pflegeZahl || 0) + 1;
  pflegeListe().push({ id: f.nextId++, from: a.from, name: a.name, born: G.s.day - a.jahre * KIND_JAHR, since: G.s.day });
  changeHerrRel(a.from, 15, `Du nimmst seinen Sohn ${a.name} als Knappen an deinen Hof`);
  addRenown(2);
  log(`${a.name} kommt mit einem Knecht und zwei Pferden an deinen Hof. Kost und Ausbildung kosten dich ${PFLEGE_KOST} Gold am Tag; solange er bei dir lebt, sagt sein Vater dir keine Fehde an.`, 'good');
  return true;
}
export function pflegeAblehnen() {
  const a = pflegeAngebot();
  if (!a) return false;
  family().angebot = null;
  changeHerrRel(a.from, -3, `Du lehnst seinen Sohn ${a.name} als Knappen ab`);
  return true;
}
export function pflegeHeimschicken(pid) {
  const L = pflegeListe(), p = L.find((x) => x.id === pid);
  if (!p) return false;
  L.splice(L.indexOf(p), 1);
  changeHerrRel(p.from, -12, `Du schickst seinen Sohn ${p.name} vor der Schwertleite heim`);
  return true;
}
function pflegeFehde(id) {
  const L = pflegeListe(), p = L.find((x) => x.from === id);
  if (!p) return;
  L.splice(L.indexOf(p), 1);
  G.s.renown = Math.max(0, (G.s.renown || 0) - 3);
  log(`${p.name} reitet heim zu seinem Vater. Einem Herrn die Fehde anzusagen, dessen Sohn du erziehst, gilt als Treuebruch. Ruhm −3.`, 'bad');
}
function dailyPflege(f) {
  const L = pflegeListe();
  for (const p of L.slice()) {
    if (!herrById(p.from)) { L.splice(L.indexOf(p), 1); log(`${p.name} reitet heim: Sein Vaterhaus ist nicht mehr.`); continue; }
    if (G.s.gold >= PFLEGE_KOST) G.s.gold -= PFLEGE_KOST;
    else changeHerrRel(p.from, -1, `Sein Sohn ${p.name} darbt an deinem Hof`);
    if (G.s.day % 2 === 0 && herrHeldRel(p.from) < 75) changeHerrRel(p.from, 1);
    if (G.s.day - p.born >= RITTER_AGE) {
      L.splice(L.indexOf(p), 1);
      const l = herrById(p.from), ruhm = 3 + (l ? herrStufe(l) : 1) * 2, partei = herrPartei(l);
      changeHerrRel(p.from, 20, `Du hast seinem Sohn ${p.name} das Schwert umgegürtet`);
      if (partei && FACTIONS[partei]) changeRep(partei, 5);
      addRenown(ruhm);
      f.pflegeRitter = (f.pflegeRitter || 0) + 1;
      const txt = `Schwertleite in ${G.s.castleName || 'deiner Burg'}: Du gürtest ${p.name}, dem Sohn von ${herrName(p.from)}, das Schwert um. Er reitet als Ritter heim, sein Haus ist dir verbunden. Ruhm +${ruhm}.`;
      log(txt, 'gold');
      if (G.onKunde) G.onKunde(`${p.name} ist Ritter!`, txt);
    }
  }
  if (G.s.castle && G.s.castle.level >= 1) pflegeAnbieten();
}

// Für Tests
if (typeof window !== 'undefined') window.__ritterFamilie = { family, birth, sendWard, recallWard, betroth, marryHerr, marryHouse, kinWith, sendKnappe, knappeBlock, sendKloster, klosterBlock, klosterListe, pflegeAnbieten, pflegeAnnehmen, pflegeAblehnen, pflegeHeimschicken, pflegeListe, dailyFamily, KIND_JAHR, RITTER_AGE, KNAPPE_AGE, PAGE_AGE };
