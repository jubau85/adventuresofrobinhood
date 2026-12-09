// Zeit: Tageslauf, Jahreszeiten, Tageswechsel.

import { G, log } from './state.js';
import { DAY_LEN, DAYS_PER_SEASON, SEASONS } from './data.js';
import { dailyEconomy, auftragTick } from './economy.js';
import { dailyBetriebe } from './betriebe.js';
import { dailyCastle, conSchrittPruefen } from './castle.js';
import { dailyQuests, alliesCount } from './politics.js';
import { botenTick, dailyBoten } from './boten.js';
import { maintainGroups } from './units.js';
import { dailyRepairs, dailySiege } from './siege.js';
import { dailyCommanders, passCommanders } from './heerfuehrer.js';
import { dailyBurials } from './life.js';
import { replenishAnimals } from './animals.js';
import { dailyDynamics } from './dynamics.js';
import { dailyTourney, dailyHostedTourney } from './tournament.js';
import { dailyFest, festTick } from './feste.js';
import { dailyHochzeit, hochzeitTick } from './hochzeit.js';
import { dailyJustice } from './justice.js';
import { passWeather } from './weather.js';
import { dailyMines } from './mines.js';
import { dailyHoldings } from './holdings.js';
import { updateTrips } from './travels.js';
import { dailyWar } from './war.js';
import { dailyHerrpolitik } from './herrpolitik.js';
import { dailyLehen } from './lehen.js';
import { dailyHeerfolge } from './heerfolge.js';
import { dailyHaeuser } from './haeuser.js';
import { dailyHerrsinnHeld } from './herrsinn.js';   // lädt auch den Rat der Herren (G.herrSinnTag, 0.8.45)
import { dailyFamily } from './familie.js';
import { dailyNordsee } from './nordsee.js';
import { dailyFlotte } from './flotte.js';
import { dailyKeep } from './bergfried.js';
import { dailyWesen } from './wesen.js';

export function hourOf(time = G.s.time) { return (6 + (time / DAY_LEN) * 24) % 24; }

export function seasonIndex(day = G.s.day) { return Math.floor((day - 1) / DAYS_PER_SEASON) % 4; }

export function yearOf(day = G.s.day) { return 1194 + Math.floor((day - 1) / (DAYS_PER_SEASON * 4)); }

export function clockText(time = G.s.time) {
  const h = hourOf(time);
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 15) * 15;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// 0 = heller Tag, ~0.62 = tiefe Nacht
export function darkness() {
  const h = hourOf();
  if (h >= 7 && h < 18.5) return 0;
  if (h >= 18.5 && h < 21.5) return ((h - 18.5) / 3) * 0.62;
  if (h >= 21.5 || h < 4) return 0.62;
  return (1 - (h - 4) / 3) * 0.62;
}

// Abendrot / Morgenrot
export function warmth() {
  const h = hourOf();
  if (h >= 17 && h < 20) return Math.sin(((h - 17) / 3) * Math.PI);
  if (h >= 4.5 && h < 7.5) return Math.sin(((h - 4.5) / 3) * Math.PI) * 0.7;
  return 0;
}

export function updateTime(dt) {
  G.s.time += dt;
  if (G.s.time >= DAY_LEN) {
    G.s.time -= DAY_LEN;
    newDay();
  }
  updateTrips();
  festTick(dt);
  hochzeitTick(dt);
  conSchrittPruefen();
  botenTick(dt);
  auftragTick();
}

// Im Mehrspieler springt die Zeit nicht: Sie läuft für alle gleich (die Uhr hat der Gastgeber). Übernachten und Rasten
// heilen trotzdem; Warten geht dort nur mit dem Zeitraffer, dem alle zustimmen. Rückgabe: ob Zeit vergangen ist.
let passHoursHinweis = 0;
export function passHours(h) {
  if (G.mp && G.mp.phase === 'game') {
    if (G.plog) G.plog('zeit', `Zeitsprung ${Math.round(h)} h im Mehrspieler ausgelassen`);
    if (performance.now() - passHoursHinweis > 20000) { passHoursHinweis = performance.now(); log('Im Mehrspieler vergeht die Zeit für alle gleich: kein Zeitsprung. Warten geht mit dem Zeitraffer (T), wenn alle zustimmen.', 'info'); }
    return false;
  }
  passWeather(Math.round(h));
  passCommanders((h / 24) * DAY_LEN);
  let from = G.s.time, rest = (h / 24) * DAY_LEN;
  // Die Herren (herren.js) reisen Tag für Tag mit, damit Gäste eines Festes vor dessen Abrechnung ankommen. Reisen der
  // Gefährten kommen am richtigen Tag an: erst bis zum Abend, dann der neue Tag (vorher rechnete updateTrips schon am
  // ersten Tageswechsel mit der ganzen übersprungenen Zeit, und ein Bau begann zwei Tage zu früh)
  while (from + rest >= DAY_LEN) {
    rest -= DAY_LEN - from;
    G.s.time = DAY_LEN - 0.001; updateTrips();
    simHerrenRaffen(from, DAY_LEN);
    G.s.time = 0; from = 0; newDay(); updateTrips();
  }
  G.s.time = from + rest;
  simHerrenRaffen(from, G.s.time);
  updateTrips();
  return true;
}
function simHerrenRaffen(a, b) {
  if (!G.herrenRaffen || b <= a) return;
  const keep = G.s.time;
  G.s.time = a; G.herrenRaffen(b - a); G.s.time = keep;
}

// Mehrspieler-Gast: Die gemeinsame Welt rechnet der Gastgeber (mp.js); hier nur, was dem eigenen Helden gehört
function guestDay() {
  const before = seasonIndex();
  G.s.day++;
  // Eigene Grafschaften, Burgen, Lager, Sold und Verpflegung rechnet jeder selbst, ebenso Familie und Bergfried
  // und die eigenen Betriebe in den Städten
  dailyBetriebe();
  dailyCastle();
  dailyKeep();
  dailyFamily();
  dailyWesen();
  if (G.dailyGesandte) G.dailyGesandte();   // gesandte.js (von main.js zuletzt geladen)
  dailyNordsee();
  dailyFlotte();
  dailyHoldings(false);
  if (G.dailyStimmung) G.dailyStimmung();
  dailyQuests();
  dailyBoten();
  dailyHostedTourney();
  dailyFest();
  dailyHochzeit();
  dailyHeerfolge();
  // Dein Verhältnis zu den Herren: Fehden mit dir, Tribut deiner Vasallen, Heerzüge gegen deine Burgen (die Welt der
  // Herren rechnet der Gastgeber, mpherren.js)
  dailyHerrpolitik();
  if (G.dailyFehden) G.dailyFehden();
  if (G.dailyCaptives) G.dailyCaptives(false);
  if (G.dailyLandfrieden) G.dailyLandfrieden(false);
  if (G.s.day % 7 === 0 && G.weeklyHostageGrudge) G.weeklyHostageGrudge();
  // Gruppen der Welt kommen vom Gastgeber (mpwelt.js)
  replenishAnimals();
  if (seasonIndex() !== before && G.onSeason) G.onSeason();
  if (G.onNewDay) G.onNewDay();
}
G.mpNewDay = () => newDay();

// Testfeld (main.js startTestfeld): nur Burg, Belagerung und Begräbnisse, kein Weltgeschehen, kein Speichern
function testDay() {
  G.s.day++;
  dailyCastle();
  dailySiege();
  dailyRepairs();
  dailyBurials();
  replenishAnimals();
}

function newDay() {
  if (G.mp && G.mp.role === 'guest') { guestDay(); return; }
  if (G.s.testfeld) { testDay(); return; }
  const before = seasonIndex();
  G.s.day++;
  dailyEconomy();
  dailyBetriebe();
  dailyCastle();
  dailyKeep();
  dailyFamily();
  dailyWesen();
  // Kleine Kampagne: In der Lehrzeit ruhen Gesandte, Stimmung, Heerbann, Hilferufe und Fehden (kampagne.js)
  const ruhe = !!(G.kampagneSchutz && G.kampagneSchutz());
  if (G.dailyGesandte && !ruhe) G.dailyGesandte();   // gesandte.js (von main.js zuletzt geladen)
  dailyNordsee();
  dailyFlotte();
  if (G.dailyTraffic) G.dailyTraffic();
  dailyHoldings();
  // Stimmung der Leute in deinen Herrschaften, Aufstände (stimmung.js, von ui.js geladen)
  if (G.dailyStimmung && !ruhe) G.dailyStimmung();
  dailyWar();
  dailyHerrpolitik();
  dailyLehen();
  dailyQuests();
  dailyBoten();
  maintainGroups();
  replenishAnimals();
  // Feldschlachten und Belagerungen entstehen durch die Heerführer
  dailyCommanders();
  // Heerbann der Herrscher, Ladung des Helden, Lehnsleute deiner Vasallen (heerfolge.js)
  if (!ruhe) dailyHeerfolge();
  // Politik der Herren untereinander: Heerzüge in Fehden, Heirat, Erbe, Bündnisse, Aufstand (haeuser.js)
  dailyHaeuser();
  // Grafen in Not bitten dich um Beistand (herrsinn.js; jeder Mensch für sich)
  if (!ruhe) dailyHerrsinnHeld();
  // Ein Tag Belagerung: Vorräte, Seuche, Werke, Sturm oder Verhandlung (siege.js, belagerung.js)
  dailySiege();
  dailyDynamics();
  dailyHostedTourney();
  dailyTourney();
  dailyFest();
  dailyHochzeit();
  // Groll, Fehden, Acht und Bann der Herren (fehden.js, von main.js zuletzt geladen)
  if (G.dailyFehden && !ruhe) G.dailyFehden();
  dailyJustice();
  dailyMines();
  dailyRepairs();
  dailyBurials();
  // Gefangene: Flucht, Lösegeld, Austausch (gefangen.js); Landfrieden (landfrieden.js)
  if (G.dailyCaptives) G.dailyCaptives(true);
  if (G.dailyLandfrieden) G.dailyLandfrieden(true);
  if (G.s.day % 7 === 0 && G.weeklyHostageGrudge) G.weeklyHostageGrudge();
  const now = seasonIndex();
  if (now !== before) {
    log(`Der ${SEASONS[now]}${now === 0 ? ` des Jahres ${yearOf()}` : ''} beginnt.${now === 2 ? ' Erntezeit: Jetzt wird das Korn eingebracht. Leg Vorräte an, bis zum nächsten Herbst wächst nichts nach.' : ''}`, 'gold');
    if (G.onSeason) G.onSeason();
  }
  if (!G.s.flags.victory && !G.s.mpWorld && G.s.castle.level >= 3 && alliesCount() >= 2) {
    G.s.flags.victory = true;
    if (G.onVictory) G.onVictory();
  }
  if (G.onNewDay) G.onNewDay();
}
