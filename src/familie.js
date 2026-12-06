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
// Die Herren (herren.js) heißen hier mit ihrer Kennung ('g:…', 'b:…'); ihr Haus lebt über den Tod des Herrn hinaus.
import { G, log } from './state.js';
import { FACTIONS } from './data.js';
import { pick } from './rng.js';
import { addRenown, changeRep } from './politics.js';
import { herrById, herrState } from './herren.js';
import { hnErfinde } from './herren_namen.js';
import { herrHeldRel, changeHerrRel } from './fehden.js';
import { herrKasse } from './lehen.js';
import { herrDa, herrInFehde, herrName, herrStufe, herrGeistlich } from './herrpolitik.js';

export const YEAR_DAYS = 24;
export const BRAUTGABE = 150, WARD_AGE = 12, MAX_CHILDREN = 6;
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
};
const NAMEN_GEGEND = {
  sachsen: 'england', normannen: 'england', franken: 'franken', schotten: 'schotten', iren: 'iren', kaiser: 'reich', welfen: 'reich',
  babenberger: 'reich', zaehringer: 'reich', savoyen: 'franken', daenen: 'nord', schweden: 'nord', norweger: 'nord',
  kleinpolen: 'polen', grosspolen: 'polen', balten: 'polen', holland: 'niederlande', brabant: 'niederlande', ungarn: 'ungarn',
  lombarden: 'italien', venedig: 'italien', sizilien: 'italien', kastilien: 'iberien', leon: 'iberien', aragon: 'iberien',
  navarra: 'iberien', portugal: 'iberien', almohaden: 'iberien',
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
export function ageText(c) {
  const d = childAge(c), y = Math.floor(d / YEAR_DAYS);
  if (y >= 1) return `${y} ${y === 1 ? 'Jahr' : 'Jahre'}`;
  const m = Math.max(1, Math.floor(d / (YEAR_DAYS / 12)));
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
    if (c.state !== 'pfand' || !c.at) continue;
    if (!herrById(c.at)) { c.state = 'daheim'; c.at = null; log(`${c.name} kommt heim: Der Hof, an dem ${c.female ? 'sie' : 'er'} als Pfand lebte, ist nicht mehr.`); continue; }
    if (G.s.day % 2 === 0 && herrHeldRel(c.at) < 75) changeHerrRel(c.at, 1);
  }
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
  if (G.sfx) G.sfx('KIR-002', 0.9);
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

// Für Tests
if (typeof window !== 'undefined') window.__ritterFamilie = { family, birth, sendWard, recallWard, betroth, marryHerr, marryHouse, kinWith };
