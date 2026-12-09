// Die Leute deiner Herrschaften: Bauern, Pächter und Bürger um deine Burg und in deinen Grafschaften haben eine
// Stimmung (0–100). Du legst Abgaben und Frondienst fest. Hunger, Schutz, deine Besuche, ein Kastellan, Feste und
// Stiftungen heben oder senken sie, Plünderung und Gewalt gegen sie erst recht (Groll, der langsam verraucht).
// Zufriedene Leute arbeiten fleißiger: mehr Abgaben, mehr Waren, mehr auf den Märkten. Unzufriedene murren, und wer
// sie zu lange drückt, bekommt einen Aufstand: Abgaben und Frondienst bleiben aus, ein Bauernhaufen zieht bewaffnet um
// sein Dorf. Niederschlagen, nachgeben oder freikaufen; tust du nichts, spotten die Nachbarn.
// Jeder Mensch rechnet seine Leute selbst (auch Gäste im Mehrspieler); den Haufen setzt nur, wer die Gruppen der Welt
// rechnet (Einzelspiel, Gastgeber). Gäste lassen ihre Truppen den Aufstand niederschlagen.
import { G, log, addHook, homeName } from './state.js';
import { SHIRES, ownedShires, shireSites, shireOfSite, shireOwner } from './shires.js';
import { castleSite, bLevel } from './castle.js';
import { holdingOf, castellanOf } from './holdings.js';
import { unitWesen, wesenAnteil } from './wesen.js';
import { spawnGroup, removeGroup } from './units.js';
import { isWalkable } from './world.js';
import { ecoTarget } from './wirtschaft.js';
import { addRenown } from './politics.js';
import { troopList } from './banner.js';
import { pick } from './rng.js';

// Wo Leute des Herrn leben (Abteien gehören der Kirche, Burgen der Besatzung, Gruben und Lager zählen nicht)
const LEUTE_ARTEN = { dorf: 1, halle: 1, markt: 1, stadt: 1 };
export const LEUTE_ABGABE = [
  { name: 'mild', k: 0.75, st: 12, text: 'Milde Abgaben' },
  { name: 'üblich', k: 1, st: 0, text: '' },
  { name: 'hart', k: 1.3, st: -14, text: 'Harte Abgaben' },
  { name: 'drückend', k: 1.6, st: -30, text: 'Drückende Abgaben' },
];
export const LEUTE_FRON = [
  { name: 'gering', k: 0.85, st: 6, text: 'Wenig Frondienst' },
  { name: 'üblich', k: 1, st: 0, text: '' },
  { name: 'schwer', k: 1.2, st: -12, text: 'Schwerer Frondienst' },
];
const LEUTE_START = 60;
const AUFSTAND_GRENZE = 20;

function leuteStand() {
  const L = G.s.leute || (G.s.leute = {});
  for (const k of ['o', 'groll', 'lasten', 'auf', 'ruhe', 'tief', 'besuch', 'warn']) if (!L[k]) L[k] = {};
  return L;
}
export function leuteLasten(k) { const L = leuteStand(); return L.lasten[k] || (L.lasten[k] = { a: 1, f: 1 }); }
export function leuteName(k) { return k === 'heim' ? homeName() : SHIRES[k] ? SHIRES[k].name : k; }

// Deine Herrschaften: die Burg mit ihren Pächtern und jede eigene Grafschaft mit ihren Orten
export function leuteHerrschaften() {
  if (!G.s || !G.world) return [];
  const out = [], hs = castleSite();
  if (hs) out.push({ key: 'heim', name: homeName(), sites: [hs], heim: true });
  for (const id of ownedShires()) {
    const sites = shireSites(id).filter((s) => LEUTE_ARTEN[s.type]);
    if (sites.length) out.push({ key: id, name: SHIRES[id].name, sites, heim: false });
  }
  return out;
}
function leuteHerrschaft(k) { return leuteHerrschaften().find((h) => h.key === k) || null; }
// Zu welcher deiner Herrschaften gehört ein Ort (oder zu keiner)?
export function leuteKeyOf(site) {
  if (!site || !G.s || !G.world) return null;
  if (site === castleSite()) return 'heim';
  if (!LEUTE_ARTEN[site.type]) return null;
  const k = shireOfSite(site);
  return k && shireOwner(k) === 'spieler' ? k : null;
}

export function leuteWert(k) { const L = G.s && G.s.leute; const v = L && L.o ? L.o[k] : null; return v == null ? LEUTE_START : v; }
export function leuteAufstand(k) { const L = G.s && G.s.leute; return (L && L.auf && L.auf[k]) || null; }
// Fleiß: 0,7 bei bitterer Not bis 1,2 bei treuen Leuten (bei 60 genau wie früher)
export function leuteFleiss(k) { return 0.7 + 0.5 * leuteWert(k) / 100; }
// Gold (Abgaben, Pacht) und Waren (Frondienst auf dem Herrenland) einer Herrschaft als Faktor
export function leuteAbgabe(k) { if (leuteAufstand(k)) return 0; const la = (G.s.leute && G.s.leute.lasten && G.s.leute.lasten[k]) || { a: 1 }; return LEUTE_ABGABE[la.a].k * leuteFleiss(k); }
export function leuteWaren(k) { if (leuteAufstand(k)) return 0; const la = (G.s.leute && G.s.leute.lasten && G.s.leute.lasten[k]) || { f: 1 }; return LEUTE_FRON[la.f].k * leuteFleiss(k); }
G.leuteAbgabe = leuteAbgabe;
G.leuteWaren = leuteWaren;

// Was die Märkte deiner Orte selbst erzeugen (wirtschaft.js): je Tag einmal je Ort nachgeschlagen
let leuteOrtCache = null;
function leuteOrtFaktoren() {
  if (leuteOrtCache && leuteOrtCache.day === G.s.day) return leuteOrtCache.m;
  const m = new Map();
  if (G.s.leute && G.s.leute.o) {
    for (const h of leuteHerrschaften()) {
      if (h.heim) continue;
      const f = leuteAufstand(h.key) ? 0.5 : leuteFleiss(h.key);
      for (const s of h.sites) m.set(s.id, f);
    }
  }
  leuteOrtCache = { day: G.s.day, m };
  return m;
}
G.fleissOrt = (s) => { const v = leuteOrtFaktoren().get(s.id); return v == null ? 1 : v; };

// ---------------------------------------------------------------- Woher die Stimmung kommt
function leuteHunger(h) {
  if (h.heim) return 0;
  let have = 0, want = 0;
  for (const s of h.sites) {
    const t = G.s.towns[s.id];
    if (!t || !t.stock) continue;
    const q = ecoTarget(s, 'brot') + ecoTarget(s, 'getreide');
    if (!q) continue;
    want += q; have += (t.stock.brot || 0) + (t.stock.getreide || 0);
  }
  if (!want) return 0;
  const r = have / want;
  return r < 0.25 ? 2 : r < 0.5 ? 1 : 0;
}
// Zielwert, dem die Stimmung Tag für Tag zustrebt, mit den Gründen (für die Tafel)
export function leuteZiel(h) {
  const L = leuteStand(), la = leuteLasten(h.key), gr = [];
  let z = 55;
  const add = (n, text) => { if (n) { z += n; gr.push([n, text]); } };
  add(LEUTE_ABGABE[la.a].st, LEUTE_ABGABE[la.a].text);
  add(LEUTE_FRON[la.f].st, LEUTE_FRON[la.f].text);
  const hu = leuteHunger(h);
  if (hu >= 2) add(-15, 'Hunger: kaum Brot und Korn auf dem Markt');
  else if (hu === 1) add(-6, 'Brot und Korn sind knapp');
  if (h.heim) { if (G.s.castle.level >= 1) add(4, 'Die Burg schützt sie'); if (bLevel('kapelle')) add(3, 'Die Burgkapelle'); }
  else if (holdingOf(h.key)) add(4, 'Eine Burg mit Besatzung schützt sie');
  if (h.sites.some((s) => (G.s.raided[s.id] || -99) > G.s.day - 20)) add(-10, 'Überfallen, und niemand hat sie geschützt');
  const b = L.besuch[h.key];
  if (b != null && b > G.s.day - 10) add(4, 'Du hast dich bei ihnen gezeigt');
  else if (b != null && b < G.s.day - 60) add(-4, 'Ihr Herr lässt sich nie blicken');
  const c = !h.heim && castellanOf(holdingOf(h.key));
  if (c) {
    const w = unitWesen(c), n = Math.round(wesenAnteil(w, 'gelb') * 10 + wesenAnteil(w, 'gruen') * 4 - wesenAnteil(w, 'rot') * 8);
    add(n, n > 0 ? `${c.name} ist als Kastellan beliebt` : `${c.name} ist als Kastellan gefürchtet`);
  }
  const g = Math.round(L.groll[h.key] || 0);
  if (g) gr.push([g, g < 0 ? 'Sie haben nicht vergessen, was ihnen angetan wurde' : 'Sie danken dir, was du für sie getan hast']);
  return { z: Math.max(0, Math.min(100, z)), gr };
}
export function leuteWort(v) { return v < 20 ? 'aufgebracht' : v < 35 ? 'unzufrieden' : v < 50 ? 'mürrisch' : v < 65 ? 'ruhig' : v < 80 ? 'zufrieden' : 'treu ergeben'; }

// ---------------------------------------------------------------- Ereignisse
// Ein Ereignis trifft die Leute eines Orts (oder einer Herrschaft): ein Teil wirkt sofort, der Rest als Groll oder Dank
export function leuteSchock(site, n) {
  if (!G.s || !site || !n) return;
  const k = typeof site === 'string' ? site : leuteKeyOf(site);
  if (!k) return;
  const L = leuteStand();
  L.groll[k] = Math.max(-60, Math.min(40, (L.groll[k] || 0) + n));
  L.o[k] = Math.max(0, Math.min(100, leuteWert(k) + n * 0.3));
  leuteOrtCache = null;
}
G.leuteSchock = leuteSchock;
// Feste auf deiner Burg (feste.js): Die Pächter feiern mit, aus den Grafschaften kommen die Schulzen
G.leuteFest = (gross) => {
  if (!G.s) return;
  leuteSchock('heim', gross ? 12 : 8);
  for (const id of ownedShires()) leuteSchock(id, gross ? 5 : 3);
};
// Der Held zeigt sich in einem Ort (Tafel des Orts, ui.js)
export function leuteBesuch(site) { const k = leuteKeyOf(site); if (k) leuteStand().besuch[k] = G.s.day; }

export function leuteLastSetzen(k, art, n) {
  const la = leuteLasten(k), L = leuteStand(), name = leuteName(k);
  if (art === 'a') {
    n = Math.max(0, Math.min(3, n | 0));
    const d = n - la.a;
    if (!d) return;
    la.a = n;
    // Wer die Abgaben erhöht, bricht ein altes Herkommen: Das vergessen sie nicht so schnell
    if (d > 0) L.groll[k] = Math.max(-60, (L.groll[k] || 0) - 5 * d);
    log(d > 0 ? `Dein Vogt verkündet in ${name}: Die Abgaben sind ab jetzt ${LEUTE_ABGABE[n].name}. Die Leute murren.` : `Dein Vogt verkündet in ${name}: Die Abgaben sind ab jetzt ${LEUTE_ABGABE[n].name}. Die Leute danken es dir.`, d > 0 ? 'bad' : 'good');
  } else {
    n = Math.max(0, Math.min(2, n | 0));
    const d = n - la.f;
    if (!d) return;
    la.f = n;
    if (d > 0) L.groll[k] = Math.max(-60, (L.groll[k] || 0) - 4 * d);
    log(`In ${name} gilt ab jetzt ${LEUTE_FRON[n].name === 'üblich' ? 'der übliche' : LEUTE_FRON[n].name === 'schwer' ? 'schwerer' : 'nur geringer'} Frondienst auf dem Herrenland.`, d > 0 ? 'bad' : 'good');
  }
  leuteOrtCache = null;
}

// ---------------------------------------------------------------- Tageswechsel
function leuteHauptgrund(h) {
  const neg = leuteZiel(h).gr.filter(([n]) => n < 0).sort((a, b) => a[0] - b[0]);
  return neg.length ? neg[0][1] : 'Niemand weiß recht, warum';
}
function leuteMeldung(h, alt, neu) {
  const L = leuteStand(), k = h.key, w = L.warn[k] || -99;
  if (G.s.day - w < 10) return;
  let m = null, cls = 'bad';
  if (alt >= AUFSTAND_GRENZE && neu < AUFSTAND_GRENZE) m = `In ${h.name} gärt es (${leuteHauptgrund(h)}). Wenn sich nichts ändert, greifen die Bauern zu Knüppeln und Sensen.`;
  else if (alt >= 35 && neu < 35) m = `Die Leute in ${h.name} murren: ${leuteHauptgrund(h)}. Sie arbeiten nur noch das Nötigste.`;
  else if (alt < 75 && neu >= 75) { m = `Die Leute in ${h.name} sind zufrieden mit ihrem Herrn und arbeiten fleißig.`; cls = 'good'; }
  if (!m) return;
  L.warn[k] = G.s.day;
  log(m, cls);
}

export function dailyStimmung() {
  if (!G.s || !G.world || G.s.testfeld) return;
  const L = leuteStand(), hs = leuteHerrschaften(), day = G.s.day, p = G.s.player;
  const keys = new Set(hs.map((h) => h.key));
  // Verlorene Herrschaften: vergessen (ein Aufstand dort ist nicht mehr deine Sache)
  for (const k of Object.keys(L.o)) if (!keys.has(k)) { delete L.o[k]; delete L.groll[k]; delete L.tief[k]; if (L.auf[k]) leuteAufstandEnde(k, 'verloren'); }
  for (const h of hs) {
    const k = h.key;
    if (L.o[k] == null) { L.o[k] = LEUTE_START; L.besuch[k] = day; }
    if (p && h.sites.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 25)) L.besuch[k] = day;
    const { z } = leuteZiel(h), g = L.groll[k] || 0, alt = L.o[k];
    const neu = Math.max(0, Math.min(100, alt + (z + g - alt) * 0.15));
    L.o[k] = Math.round(neu * 10) / 10;
    L.groll[k] = Math.abs(g) < 0.5 ? 0 : g * 0.93;
    leuteMeldung(h, alt, neu);
    if (L.auf[k]) { leuteAufstandTag(h); continue; }
    L.tief[k] = neu < AUFSTAND_GRENZE ? (L.tief[k] || 0) + 1 : 0;
    if ((L.ruhe[k] || 0) > day) continue;
    if (L.tief[k] >= 3 && Math.random() < 0.35) leuteAufstandBeginn(h);
  }
  leuteOrtCache = null;
}
G.dailyStimmung = dailyStimmung;

// ---------------------------------------------------------------- Aufstand
function leuteGast() { return !!(G.mp && G.mp.role === 'guest'); }
function leuteHaufen(a) { return a && a.gid ? G.groups.find((g) => g.id === a.gid && g.members.length) || null : null; }
function leuteHaufenSetzen(h, a) {
  if (leuteGast()) return null;
  const s = G.world.sites.find((x) => x.id === a.site) || h.sites[0];
  if (!s) return null;
  let pos = null;
  for (let i = 0; i < 24 && !pos; i++) {
    const ang = Math.random() * Math.PI * 2, r = 5 + Math.random() * 6, x = s.x + Math.cos(ang) * r, y = s.y + Math.sin(ang) * r;
    if (isWalkable(G.world, x, y)) pos = { x, y };
  }
  if (!pos) return null;
  const g = spawnGroup('aufstand', { pos, scale: Math.min(2.2, 0.9 + h.sites.length * 0.1) });
  if (g) { g.aufstand = h.key; a.gid = g.id; }
  return g;
}
export function leuteAufstandBeginn(h) {
  const L = leuteStand();
  if (!h || L.auf[h.key]) return;
  const s = h.heim ? h.sites[0] : pick(h.sites);
  const a = { seit: G.s.day, site: s.id, gid: null };
  L.auf[h.key] = a;
  L.tief[h.key] = 0;
  leuteHaufenSetzen(h, a);
  if (G.sfx) G.sfx('STA-037', 0.8);
  log(`Aufstand in ${h.name}! Die Bauern ${h.heim ? `um ${s.name}` : `von ${s.name}`} verweigern Abgaben und Frondienst und rotten sich mit Knüppeln, Äxten und Sensen zusammen. Schlag sie nieder, gib nach oder kauf sie frei (Burg, Reiter „Leute“).`, 'bad');
  leuteOrtCache = null;
}
function leuteAufstandTag(h) {
  const L = leuteStand(), a = L.auf[h.key], tage = G.s.day - a.seit;
  // Der Haufen steht noch (nach dem Laden mit derselben Kennung); fehlt er, sammeln sie sich neu
  const g = leuteHaufen(a);
  if (g) g.aufstand = h.key;
  else if (!leuteGast()) leuteHaufenSetzen(h, a);
  if (tage > 0 && tage % 7 === 0) {
    addRenown(-1);
    log(`Der Aufstand in ${h.name} dauert an. Die Nachbarn spotten über einen Herrn, der seine eigenen Bauern nicht im Griff hat (Ruhm −1).`, 'bad');
  }
  if (tage >= 40) leuteAufstandEnde(h.key, 'verlaufen');
}
// Kosten, die Aufständischen mit Korn und Silber zu beschwichtigen
export function leuteFreikaufKosten(k) { const h = leuteHerrschaft(k); return 40 + 15 * (h ? h.sites.length : 1); }
// Ohne Haufen in der Welt (Gast im Mehrspieler): Deine Truppen schlagen den Aufstand nieder
export function leuteNiederGrund(k) {
  if (!leuteAufstand(k)) return 'Kein Aufstand';
  if (leuteHaufen(leuteAufstand(k))) return 'Der Haufen steht im Feld: Zieh selbst hin';
  if (troopList().length < 6) return 'Dafür brauchst du mindestens 6 Mann in deinen Bannern';
  return null;
}
export function leuteAufstandEnde(k, art) {
  const L = leuteStand(), a = L.auf[k];
  if (!a) return;
  delete L.auf[k];
  const name = leuteName(k), g = leuteHaufen(a);
  if (g && art !== 'nieder') removeGroup(g);
  if (art === 'nieder') {
    // Furcht hält sie eine Weile still, der Groll bleibt
    L.groll[k] = Math.max(-60, (L.groll[k] || 0) - 10);
    L.o[k] = Math.max(leuteWert(k), 30);
    L.ruhe[k] = G.s.day + 40;
    log(`Der Aufstand in ${name} ist niedergeschlagen. Die Überlebenden kehren auf ihre Felder zurück. Für eine Weile wagt niemand mehr, sich zu erheben, aber vergessen werden sie es nicht.`, 'gold');
  } else if (art === 'nachgeben') {
    const la = leuteLasten(k);
    la.a = 0; la.f = 0;
    L.groll[k] = Math.min(40, (L.groll[k] || 0) + 20);
    L.ruhe[k] = G.s.day + 20;
    log(`Du gibst nach: In ${name} gelten ab jetzt milde Abgaben und geringer Frondienst. Die Bauern legen die Knüppel nieder und gehen jubelnd heim.`, 'good');
  } else if (art === 'kauf') {
    L.groll[k] = Math.min(40, (L.groll[k] || 0) + 15);
    L.ruhe[k] = G.s.day + 15;
    log(`Dein Vogt verteilt Korn und Silber in ${name}. Die Bauern gehen heim, die Abgaben bleiben, wie sie sind.`, 'good');
  } else if (art === 'verlaufen') {
    L.groll[k] = Math.max(-60, (L.groll[k] || 0) - 8);
    L.ruhe[k] = G.s.day + 15;
    log(`Der Aufstand in ${name} verläuft sich. Die Anführer verschwinden in den Wäldern, der Groll bleibt.`, 'bad');
  }
  leuteOrtCache = null;
}
export function leuteNachgeben(k) { if (leuteAufstand(k)) leuteAufstandEnde(k, 'nachgeben'); }
export function leuteFreikaufen(k) {
  if (!leuteAufstand(k)) return;
  const c = leuteFreikaufKosten(k);
  if (G.s.gold < c) { log('Nicht genug Gold, um die Aufständischen zu beschwichtigen.', 'bad'); return; }
  G.s.gold -= c;
  leuteAufstandEnde(k, 'kauf');
}
export function leuteNiederschlagen(k) {
  const why = leuteNiederGrund(k);
  if (why) { log(`${why}.`, 'bad'); return; }
  log(`Deine Truppen ziehen nach ${leuteName(k)} und treiben den Bauernhaufen auseinander.`, 'bad');
  leuteAufstandEnde(k, 'nieder');
}

// Der Haufen ist zerschlagen (units.js groupDestroyed)
addHook('onGroupDestroyed', (g) => {
  if (!g || g.type !== 'aufstand' || !G.s || !G.s.leute || !G.s.leute.auf) return;
  const A = G.s.leute.auf, k = g.aufstand && A[g.aufstand] ? g.aufstand : Object.keys(A).find((x) => A[x].gid === g.id);
  if (k) leuteAufstandEnde(k, 'nieder');
});

// Für Proben: Aufstand sofort auslösen
G.leuteProbe = { beginn: (k) => leuteAufstandBeginn(leuteHerrschaft(k)), herrschaften: () => leuteHerrschaften().map((h) => h.key) };
