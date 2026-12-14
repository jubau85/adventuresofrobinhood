// Der Bergfried von innen (Vorbild: der normannische Donjon von Rochester, um 1127: Keller, Eingangsgeschoss hinter
// einem Vorbau mit Treppe und Zugbrücke, ein zwei Geschosse hoher Saal mit Galerie, darüber die Gemächer, oben
// Wehrgang und vier Ecktürme; ein Brunnenschacht in der Kreuzmauer reicht bis in jedes Geschoss).
// Räume werden je Burgstufe frei: der Holzturm auf der Motte hat zwei, der steinerne Bergfried sieben, der große
// Donjon der Festung alle dreizehn. Jeder Raum kostet Gold und Baustoffe aus dem Burglager, braucht ein paar Tage
// und bringt einen Vorteil. Gebaut wird immer ein Raum zur Zeit, neben dem Ausbau draußen.
// Jeder Raum hat drei Ausbaustufen (1 eingerichtet, 2 ausgebaut, 3 prächtig); Stufe n braucht mindestens die Burgstufe
// n, kostet mehr und wirkt stärker. Ab der Steinburg zeigt der Reiter „Bergfried“ einen Schnitt durch die Geschosse
// (bergfriedbild.js); ein Klick auf einen Raum zeigt ihn von innen.
// Zustand: G.s.castle.rooms[id] = Stufe (alte Spielstände: true = 1), G.s.castle.roomCon = { id, done, lv }.
import { spKomma } from './sprache.js';
import { G, log, homeName } from './state.js';
import { GOODS } from './data.js';
import { addRenown, changeRep } from './politics.js';
import { meineVerbuendeten, herrInFehde } from './herrpolitik.js';
import { herrHeldRel, changeHerrRel } from './fehden.js';
import { herren } from './herren.js';
import { setFamilyKeepBonus, setWeddingHook, setBirthHook, kinWith } from './familie.js';

export const KEEP_FLOORS = [
  { id: 'wehr', name: 'Wehrgang und Ecktürme', text: 'Oben auf dem Turm, mit Zinnen und Ausguck über das Land.' },
  { id: 'ober', name: 'Obergeschoss', text: 'Die Gemächer der Familie, mit Kaminen und Aborterkern in der Mauer.' },
  { id: 'saal', name: 'Saalgeschoss', text: 'Zwei Geschosse hoch, mit Galerie in der Mauer und Bögen in der Kreuzmauer.' },
  { id: 'eingang', name: 'Eingangsgeschoss', text: 'Hinter dem Vorbau; hier kommt man über Treppe und Zugbrücke herein.' },
  { id: 'keller', name: 'Keller', text: 'Unter allem, nur über eine Wendeltreppe im Inneren zu erreichen.' },
];
// lv: ab welcher Burgstufe (1 Holzburg, 2 Steinburg, 3 Festung)
export const ROOMS = {
  vorratskeller: { floor: 'keller', lv: 1, name: 'Vorratskeller', cost: { gold: 120, holz: 20 }, days: 1, eff: 'Fässer und Säcke im Trockenen: Es verdirbt weniger, ein Viertel weniger Rationen am Tag.' },
  brunnen: { floor: 'keller', lv: 2, name: 'Brunnenschacht', cost: { gold: 300, stein: 40 }, days: 2, eff: 'Ein Schacht durch die Kreuzmauer bis in jedes Geschoss: Wasser auch in der Belagerung, Verteidigung +15.' },
  wachstube: { floor: 'eingang', lv: 1, name: 'Wachstube', cost: { gold: 140, holz: 25 }, days: 1, eff: 'Wachen rund um die Uhr: Verteidigung +10.' },
  waffenkammer: { floor: 'eingang', lv: 2, name: 'Waffenkammer', cost: { gold: 380, holz: 20, eisen: 20 }, days: 2, eff: 'Speere, Armbrüste und Bolzen für die Burgwache: Bei einer Belagerung verteidigen drei Mann mehr.' },
  vorbau: { floor: 'eingang', lv: 3, name: 'Vorbau mit Zugbrücke', cost: { gold: 700, stein: 80 }, days: 3, eff: 'Die Treppe zum Eingang liegt in einem eigenen Turm mit Zugbrücke: Verteidigung +20.' },
  saal: { floor: 'saal', lv: 2, name: 'Großer Saal', cost: { gold: 450, holz: 40, stein: 30 }, days: 2, eff: 'Bankette, Gericht und Empfänge: alle vier Tage +1 Ruhm, Geschenke an Herren wirken stärker (+4).' },
  kapelle: { floor: 'saal', lv: 2, name: 'Hauskapelle', cost: { gold: 380, stein: 30, wein: 5 }, days: 2, eff: 'Hochzeit und Taufe im eigenen Haus: +3 Ruhm bei jeder Hochzeit und Geburt, alle drei Tage +1 Ansehen bei der Kirche.' },
  schreibstube: { floor: 'saal', lv: 3, name: 'Schreibstube', cost: { gold: 600, holz: 20, stein: 20 }, days: 2, eff: 'Ein Schreiber führt Buch über Pacht und Abgaben: +10 % auf alle Einnahmen des Tages.' },
  kemenate: { floor: 'ober', lv: 2, name: 'Kemenate', cost: { gold: 400, holz: 30, wolle: 10 }, days: 2, eff: 'Warme Gemächer mit Kamin für den Burgherrn und seine Familie: Kinder kommen öfter zur Welt.' },
  kinderstube: { floor: 'ober', lv: 3, name: 'Kinderstube', cost: { gold: 450, holz: 30, wolle: 10 }, days: 2, eff: 'Lehrer für Lesen, Reiten und Fechten: Deine Kinder sind als Pfand mehr wert (+10 Verhältnis).' },
  gaeste: { floor: 'ober', lv: 3, name: 'Gästegemach', cost: { gold: 500, holz: 20, stein: 30 }, days: 2, eff: 'Würdige Kammern für Gesandte: Verbündete und verschwägerte Herren schätzen dich jeden dritten Tag etwas mehr.' },
  schatz: { floor: 'ober', lv: 3, name: 'Schatzkammer', cost: { gold: 800, stein: 50, eisen: 20 }, days: 3, eff: 'Hinter eisernen Türen: Bei Überfällen und Plünderungen verlierst du nur halb so viel Gold.' },
  wehrgang: { floor: 'wehr', lv: 3, name: 'Wehrgang und Ecktürme', cost: { gold: 900, stein: 90 }, days: 3, eff: 'Vier Ecktürme mit Zinnen und ein Ausguck über das Land: Verteidigung +20.' },
};
export const ROOM_IDS = Object.keys(ROOMS);
export const ROOM_MAX = 3;
export const STUFE_NAME = ['Rohbau', 'eingerichtet', 'ausgebaut', 'prächtig'];
const BURG_NAME = ['', 'Holzburg', 'Steinburg', 'Festung'];
// Wie der Raum auf jeder Stufe aussieht (passend zu den Bildern aus tools/bergfried_innen.py)
export const ROOM_LOOK = {
  vorratskeller: ['Kahle Mauern, ein Gerüst und Bauschutt.', 'Fässer an der Rückwand, Säcke und ein Regal mit Krügen.', 'Ein Fasslager auf Balken, Schinken und Würste unter dem Gewölbe, Käse im Regal.', 'Dazu das Pult des Kellermeisters mit Kerbhölzern, Salzfässer und Äpfel in Kisten.'],
  brunnen: ['Ein offener Schacht im Fels, ein Gerüst darüber.', 'Ein gemauerter Brunnenkopf mit Haspel und Eimer.', 'Ein Trog zum Tränken und Waschen, die Wände verputzt.', 'Ein Brunnenhaus mit Tretrad; ein Bleirohr bringt das Wasser in jedes Geschoss.'],
  wachstube: ['Kahle Mauern und ein Gerüst.', 'Pritschen, ein Tisch mit Bänken und ein Waffenständer.', 'Etagenbetten, verputzte Wände, Helme an Haken.', 'Ein Kamin, eine Glocke für den Alarm und Schilde mit dem Wappen.'],
  waffenkammer: ['Ein leerer Raum mit Erdboden.', 'Speere im Ständer, Armbrüste an der Wand, Kisten mit Bolzen.', 'Dielenboden, Kettenhemden auf Ständern, mehr Schilde.', 'Quadermauern, ein Schleifstein und Waffen für eine ganze Burgwache.'],
  vorbau: ['Eine Baugrube vor dem Eingang.', 'Eine Holztreppe zum Absatz vor dem Tor in den Bergfried.', 'Eine steinerne Treppe, ein eisenbeschlagenes Tor und ein Fallgatter.', 'Quadermauern, ein Prunktor, ein Mordloch in der Decke und eine Schießscharte.'],
  saal: ['Ein Saal im Rohbau mit Gerüsten.', 'Eine Tafel auf einem Podest, lange Bänke, ein Kamin.', 'Wandbehänge zwischen den Fenstern, ein Radleuchter, Silber auf der Tafel.', 'Ein bemalter Fries, Fahnen mit dem Wappen, goldene Becher und ein Spielmann mit Harfe.'],
  kapelle: ['Eine kahle Apsis und ein Gerüst.', 'Ein schlichter Altar mit Kreuz und Kerzen.', 'Eine Apsis mit blauem Sternengewölbe, ein Reliquiar auf dem Altar.', 'Bunte Scheiben in den Fenstern, ein Ewiges Licht und ein bemalter Fries.'],
  schreibstube: ['Kahle Mauern und ein Gerüst.', 'Ein Schreibpult mit Kerze und ein Regal mit Büchern.', 'Ein Rechentisch mit Schachbrettmuster für die Abrechnung, ein Armarium für die Urkunden.', 'Eine Weltkarte an der Wand, ein Teppich und ein bemalter Fries.'],
  kemenate: ['Kahle Mauern und ein Gerüst.', 'Ein Bett, eine Truhe und ein Kamin.', 'Ein Himmelbett mit grünen Vorhängen, ein Wandbehang, verputzte Wände.', 'Ein rotes Himmelbett, Teppiche, ein Lehnstuhl am Kamin und ein bemalter Fries.'],
  kinderstube: ['Kahle Mauern und ein Gerüst.', 'Zwei Betten, eine Wiege und ein Holzpferd.', 'Ein Pult für den Lehrer, Bücher und ein Teppich zum Spielen.', 'Eine Quintana zum Üben mit der Lanze, Wappenbehang und ein bemalter Fries.'],
  gaeste: ['Kahle Mauern und ein Gerüst.', 'Ein Bett, ein Tisch und eine Truhe.', 'Ein Himmelbett mit blauen Vorhängen und ein Teppich.', 'Ein Kamin, ein zweites Bett für das Gefolge und ein bemalter Fries.'],
  schatz: ['Kahle Mauern und ein Gerüst.', 'Eisenbeschlagene Truhen hinter Quadermauern, ein Gitter im Fenster.', 'Eine Waage, Münzen auf dem Tisch und Silbergeschirr im Regal.', 'Ein Goldreif auf einem Kissen, bemalte Wände und Leuchter.'],
  wehrgang: ['Ein Bretterboden und ein Gerüst auf dem Turm.', 'Zinnen rundum und ein Kohlenbecken für die Wache.', 'Ein Kessel mit Pech, Steinhaufen zum Werfen und Unterstände.', 'Eine Fahne mit dem Wappen, eine Glocke und Speere in Bereitschaft.'],
};
// Wirkung je Stufe (Index 0 = Raum fehlt)
const STUFE = {
  brunnen: [0, 15, 22, 30], wachstube: [0, 10, 15, 20], vorbau: [0, 20, 28, 35], wehrgang: [0, 20, 28, 35],
  vorratskeller: [1, 0.75, 0.65, 0.55], kellerTage: [7, 16, 20, 25],
  schreibstube: [0, 0.1, 0.15, 0.2], schatz: [1, 0.5, 0.35, 0.2], waffenkammer: [0, 3, 5, 8],
  saal: [0, 4, 6, 8], saalTage: [0, 4, 3, 2],
  kapelle: [0, 3, 4, 6], kapelleTage: [0, 3, 2, 1],
  kemenate: [1, 1.5, 1.75, 2], kinderstube: [0, 10, 15, 20],
  gaesteTage: [0, 3, 2, 1], gaesteMax: [0, 80, 85, 90],
};
const COST_K = [0, 1, 1.8, 3];
// Was der Raum auf Stufe n bringt, in einem Satz
export function roomEffText(id, n) {
  const p = (k) => STUFE[k][n], pc = (k) => Math.round(STUFE[k][n] * 100);
  switch (id) {
    case 'vorratskeller': return `${100 - pc('vorratskeller')} % weniger Rationen am Tag; im Bergfried reichen die Vorräte ${p('kellerTage')} Tage.`;
    case 'brunnen': return `Wasser auch in der Belagerung, Verteidigung +${p('brunnen')}.`;
    case 'wachstube': return `Wachen rund um die Uhr: Verteidigung +${p('wachstube')}.`;
    case 'waffenkammer': return `Bei einer Belagerung verteidigen ${p('waffenkammer')} Mann mehr.`;
    case 'vorbau': return `Treppe und Tor im eigenen Turm: Verteidigung +${p('vorbau')}.`;
    case 'saal': return `Alle ${p('saalTage')} Tage +1 Ruhm, Geschenke an Herren wirken stärker (+${p('saal')}).`;
    case 'kapelle': return `+${p('kapelle')} Ruhm bei jeder Hochzeit und Geburt, ${p('kapelleTage') === 1 ? 'jeden Tag' : `alle ${p('kapelleTage')} Tage`} +1 Ansehen bei der Kirche (bis 60).`;
    case 'schreibstube': return `+${pc('schreibstube')} % auf alle Einnahmen des Tages.`;
    case 'kemenate': return `Kinder kommen öfter zur Welt (×${spKomma(p('kemenate'))}).`;
    case 'kinderstube': return `Deine Kinder sind als Pfand mehr wert (+${p('kinderstube')} Verhältnis).`;
    case 'gaeste': return `Verbündete und verschwägerte Herren schätzen dich ${p('gaesteTage') === 1 ? 'jeden Tag' : `jeden ${['', '', 'zweiten', 'dritten'][p('gaesteTage')]} Tag`} etwas mehr (bis ${p('gaesteMax')}).`;
    case 'schatz': return `Bei Überfällen und Plünderungen verlierst du nur ${pc('schatz')} % des Goldes, das sonst verloren wäre.`;
    case 'wehrgang': return `Zinnen, Ecktürme und Ausguck: Verteidigung +${p('wehrgang')}.`;
  }
  return '';
}
// Name des Bergfrieds je Burgstufe
export function keepName(lv = G.s.castle.level) { return ['Turmstumpf', 'Holzturm auf der Motte', 'Bergfried', 'Großer Donjon'][lv] || 'Bergfried'; }

function rooms() { const C = G.s.castle; return C.rooms || (C.rooms = {}); }
export function roomLv(id) { const v = rooms()[id]; return v === true ? 1 : Math.max(0, Math.min(ROOM_MAX, v | 0)); }
export function hasRoom(id) { return roomLv(id) > 0; }
export function roomCon() { return G.s.castle.roomCon || null; }
export function roomsOpen(lv = G.s.castle.level) { return ROOM_IDS.filter((id) => ROOMS[id].lv <= lv); }
// Ab welcher Burgstufe Stufe n eines Raums geht
export function roomNeed(id, n) { return Math.max(ROOMS[id].lv, n); }
export function roomCost(id, n = roomLv(id) + 1) {
  const out = {};
  for (const [k, v] of Object.entries(ROOMS[id].cost)) out[k] = Math.round(v * COST_K[n] / (k === 'gold' ? 10 : 1)) * (k === 'gold' ? 10 : 1);
  return out;
}
export function roomDays(id, n = roomLv(id) + 1) { return ROOMS[id].days + (n - 1); }

export function roomBlock(id) {
  const r = ROOMS[id], C = G.s.castle;
  if (!r) return 'Diesen Raum gibt es nicht.';
  const n = roomLv(id) + 1;
  if (n > ROOM_MAX) return 'Schon prächtig ausgebaut.';
  if (C.level < roomNeed(id, n)) return `${n > 1 ? `Stufe ${n}` : 'Erst'} ab der ${BURG_NAME[roomNeed(id, n)]}.`;
  if (roomCon()) return `Im Bergfried wird schon gebaut (${ROOMS[roomCon().id].name}).`;
  for (const [k, v] of Object.entries(roomCost(id, n))) {
    if (k === 'gold') { if (G.s.gold < v) return `Dir fehlt Gold (${v}).`; }
    else if ((C.storage[k] || 0) < v) return `Im Lager fehlt ${GOODS[k] ? GOODS[k].name : k} (${v}).`;
  }
  return null;
}
export function startRoom(id) {
  if (roomBlock(id)) return false;
  const r = ROOMS[id], C = G.s.castle, n = roomLv(id) + 1, days = roomDays(id, n);
  for (const [k, v] of Object.entries(roomCost(id, n))) { if (k === 'gold') G.s.gold -= v; else C.storage[k] -= v; }
  C.roomCon = { id, done: G.s.day + days, lv: n };
  log(`Im ${keepName()} beginnen die Arbeiten an: ${r.name}${n > 1 ? ` (Stufe ${n}, ${STUFE_NAME[n]})` : ''}. Fertig in ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`, 'good');
  return true;
}

// ---------------------------------------------------------------- Wirkungen
const st = (k, id = k) => STUFE[k][roomLv(id)];
export function keepDefense() { return st('brunnen') + st('wachstube') + st('vorbau') + st('wehrgang'); }
G.keepDefense = keepDefense;
G.keepFood = () => st('vorratskeller');
G.keepFoodDays = () => st('kellerTage', 'vorratskeller');
G.keepIncome = () => st('schreibstube');
G.keepPlunder = () => st('schatz');
G.keepSiegeMen = () => st('waffenkammer');
G.keepGift = () => st('saal');
setFamilyKeepBonus(() => ({ births: st('kemenate'), ward: st('kinderstube') }));
setWeddingHook(() => { if (hasRoom('kapelle')) { addRenown(st('kapelle')); log(`Die Trauung in deiner Hauskapelle spricht sich herum: Ruhm +${st('kapelle')}.`, 'good'); } });
setBirthHook(() => { if (hasRoom('kapelle')) addRenown(st('kapelle')); });

export function dailyKeep() {
  const C = G.s.castle, con = C.roomCon;
  if (con && G.s.day >= con.done) {
    const n = con.lv || 1;
    rooms()[con.id] = n; C.roomCon = null;
    log(`Fertig im ${keepName()} von ${homeName()}: ${ROOMS[con.id].name}${n > 1 ? ` (Stufe ${n}, ${STUFE_NAME[n]})` : ''}. ${roomEffText(con.id, n)}`, 'gold');
  }
  if (hasRoom('saal') && G.s.day % st('saalTage', 'saal') === 0) addRenown(1);
  if (hasRoom('kapelle') && G.s.day % st('kapelleTage', 'kapelle') === 0 && (G.s.rep.kirche ?? 0) < 60) changeRep('kirche', 1);
  if (hasRoom('gaeste') && G.s.day % st('gaesteTage', 'gaeste') === 0) {
    const max = st('gaesteMax', 'gaeste');
    const ids = new Set(meineVerbuendeten().map((l) => l.id));
    for (const l of herren()) if (kinWith(l.id)) ids.add(l.id);
    for (const id of ids) if (!herrInFehde(id) && herrHeldRel(id) < max) changeHerrRel(id, 1);
  }
}

// Für Tests
if (typeof window !== 'undefined') window.__ritterBergfried = { startRoom, roomBlock, hasRoom, roomLv, roomCost, dailyKeep, keepDefense };
