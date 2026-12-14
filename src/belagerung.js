// Lange Belagerung: Was vor einer Burg oder Stadt Tag für Tag geschieht (siege.js führt sie vor Ort aus).
// Auf beiden Seiten zählen Vorräte, Wasser, Seuche und Moral; die Mauerringe haben eine Ausdauer, die Blide und Stollen
// zermürben. Gestürmt wird selten: Hinter der Mauer wiegt ein Verteidiger zwei bis drei Angreifer auf (MAUER). Bei
// gleicher Güte steht es vor einer Palisade bei zwei zu eins unentschieden, vor Stein erst bei zweieinhalb zu eins.
// Meist entscheiden Hunger, Seuche, ein Entsatzheer oder die Verhandlung. Hat eine Burg zwei Ringe, fällt erst die
// Vorburg und dann die Kernburg; zuletzt hält sich die Besatzung im Bergfried, eng und hoch, bis Hunger oder ein
// Stollen unter dem Turm (wie 1215 in Rochester, mit dem Fett von vierzig Schweinen angezündet) sie bezwingt.

import { G, homeName } from './state.js';
import { FOOD_GOODS, GOODS } from './data.js';
import { rand, randInt, clamp } from './rng.js';
import { castleSite, bSum, villageHouses } from './castle.js';
import { ringR, outerR } from './plots.js';
import { hasRoom } from './bergfried.js';
import { seasonIndex } from './sim.js';
import { weatherKind } from './weather.js';
import { wesenWert, wesenAnteil, omenFuer } from './wesen.js';

// Mauervorteil: So viele Angreifer wiegt ein Verteidiger hinter dieser Mauer auf (gleiche Güte vorausgesetzt)
export const MAUER = { offen: 1.25, holz: 2.0, stein: 2.5, festung: 3.0, bergfried: 4.0 };
export const MAUER_NAME = { offen: 'offener Ort', holz: 'Palisade', stein: 'Steinmauer', festung: 'Festungsmauer', bergfried: 'Bergfried' };
// So viel schlägt eine Blide an einem Tag aus einem Mauerabschnitt (1 = Bresche)
const BLIDE_DMG = { holz: 0.15, stein: 0.08, festung: 0.055, bergfried: 0.035 };
// Was die Verteidiger nachts ausbessern
const REPAIR = 0.03;
// Königsbelagerung (kleine Kampagne, siege.js opts.koenig): schwere Bliden des Königs, die Mauer bricht in zwei, drei Tagen
const KOENIG_WUCHT = 4;

// Belagerungswerke der Angreifer: Kosten (Holz und Eisen aus dem Tross; beim Stollen Schweinefett), Bautage, Anzahl
export const SIEGE_WORKS = {
  blide: { name: 'Blide', cost: { holz: 40, eisen: 6 }, days: 2, max: 3, text: 'Wirft Steine gegen die Mauer. Jede Blide schlägt am Tag ein Stück aus dem Abschnitt, bis die Bresche klafft: Palisaden in Tagen, Stein in Wochen.' },
  ring: { name: 'Belagerungsring', cost: { holz: 70 }, days: 3, max: 1, text: 'Wall und Palisade rund um den Ort: Kein Bote und kein Karren kommt mehr hinein oder hinaus, Ausfälle laufen sich fest.' },
  graben: { name: 'Graben und Wall', cost: { holz: 25 }, days: 2, max: 1, text: 'Ein Graben um das Lager, nach außen gekehrt: Ein Entsatzheer muss erst darüber.' },
  leitern: { name: 'Sturmleitern', cost: { holz: 15 }, days: 1, max: 1, text: 'Leitern für den Sturm über die Mauer. Billig, aber blutig: Der Mauervorteil bleibt fast ganz.' },
  ramme: { name: 'Rammbock', cost: { holz: 35, eisen: 8 }, days: 2, max: 1, text: 'Ein Widder unter einem Schutzdach. Beim Sturm bricht er das Tor auf. Steine und Pech von oben können ihn zerschlagen.' },
  turm: { name: 'Belagerungsturm', cost: { holz: 110, eisen: 12 }, days: 5, max: 1, text: 'Ein Turm auf Rädern, höher als die Mauer. Über die Fallbrücke geht es auf den Wehrgang, ohne Bresche. Brandpfeile sind seine Feinde.' },
  stollen: { name: 'Stollen', cost: { holz: 30, fleisch: 6 }, days: 7, max: 1, text: 'Ein Gang unter die Mauer, mit Balken abgestützt. Ist er fertig, werden die Stützen mit Schweinefett angezündet, und der Abschnitt darüber stürzt ein; so fiel 1215 eine Ecke des Bergfrieds von Rochester. Gegenminen der Verteidiger können ihn verschütten.' },
};
export const SIEGE_WORK_IDS = Object.keys(SIEGE_WORKS);

// ---------------------------------------------------------------- Befestigung
const blAtHome = (s) => !!s && s === castleSite();
// Ringe von außen nach innen und der Bergfried (Plätze darin)
export function fortInfo(s) {
  if (blAtHome(s) && !G.s.seat) {
    const C = G.s.castle, lv = C.level, rings = [];
    if (C.outer && outerR()) rings.push({ R: outerR(), kind: C.outer >= 2 ? 'stein' : 'holz', outer: true });
    if (lv >= 1) rings.push({ R: ringR(), kind: lv >= 3 ? 'festung' : lv >= 2 ? 'stein' : 'holz' });
    return { rings, keep: [0, 12, 20, 30][lv] || 0, square: true };
  }
  if (s.cityWall) return { rings: [{ kind: 'stein', city: true }], keep: 0 };
  if (s.type === 'burg' || blAtHome(s)) {
    const lv = blAtHome(s) ? G.s.castle.level : s.castleLevel ?? 2;
    return { rings: lv >= 1 ? [{ R: s.ringR || 4, kind: lv >= 3 ? 'festung' : lv >= 2 ? 'stein' : 'holz' }] : [], keep: [6, 10, 16, 24][lv] || 0, square: true };
  }
  if (s.palisade) return { rings: [{ kind: 'holz', pal: true }], keep: 0 };
  return { rings: [], keep: 0 };
}
// Der Abschnitt, um den es gerade geht: der äußerste Ring, der noch steht, oder der Bergfried
export function activeKind(L) { if (L.inKeep) return 'bergfried'; const r = L.rings[L.ring]; return r ? r.kind : 'offen'; }
export function activeRing(L) { return L.inKeep ? null : L.rings[L.ring] || null; }

// ---------------------------------------------------------------- Vorräte der Verteidiger
// Deine Burg: Steine, Pech (Teer, sonst aus Holz gesotten) und Brandpfeile (Teer) kommen aus dem Burglager
function blStock(sg, k) {
  const L = sg.L;
  if (!blAtHome(sg.site)) return L[k] || 0;
  const st = G.s.castle.storage;
  if (k === 'stein') return st.stein || 0;
  if (k === 'pech') return (st.teer || 0) + Math.floor((st.holz || 0) / 4);
  if (k === 'brand') return st.teer || 0;
  return 0;
}
function blUse(sg, k, n) {
  const L = sg.L;
  if (!blAtHome(sg.site)) { L[k] = Math.max(0, (L[k] || 0) - n); return; }
  const st = G.s.castle.storage;
  if (k === 'stein') st.stein = Math.max(0, (st.stein || 0) - n);
  else if (k === 'brand') st.teer = Math.max(0, (st.teer || 0) - n);
  else if (k === 'pech') for (let i = 0; i < n; i++) { if ((st.teer || 0) > 0) st.teer--; else st.holz = Math.max(0, (st.holz || 0) - 4); }
}
export function defStock(sg, k) { return blStock(sg, k); }
export function useDefStock(sg, k, n = 1) { blUse(sg, k, n); }
// Wie viele Tage reicht das Essen? (deine Burg: Getreide und Fleisch im Lager für Besatzung und Burgsiedlung)
export function foodDays(sg, dMen) {
  const L = sg.L;
  if (!blAtHome(sg.site)) return L.food;
  const st = G.s.castle.storage, have = FOOD_GOODS.reduce((a, g) => a + (st[g] || 0), 0);
  return have / Math.max(1, homeMouths(dMen));
}
function homeMouths(dMen) { return dMen + villageHouses(); }
function eatHome(n) {
  const st = G.s.castle.storage;
  for (const g of FOOD_GOODS) { const k = Math.min(n, st[g] || 0); st[g] = (st[g] || 0) - k; n -= k; }
  return n;   // was fehlt
}

// ---------------------------------------------------------------- Neues Belagerungsbuch
// Beginnt, wenn das Heer das Lager aufschlägt. aMen/dMen: Köpfe auf beiden Seiten (sichtbare Männer)
export function newLedger(sg, aMen, dMen) {
  const s = sg.site, fi = fortInfo(s), home = blAtHome(s);
  const lvl = home ? G.s.castle.level : s.castleLevel ?? 2;
  const season = seasonIndex();
  // Vorräte: nach der Ernte voll, im Frühjahr knapp
  const sf = [0.75, 1, 1.35, 1.05][season];
  const food = Math.round((s.type === 'stadt' ? rand(16, 26) : s.type === 'burg' ? rand(12, 20) : rand(5, 9)) * sf);
  const well = home ? hasRoom('brunnen') || lvl >= 3 : (s.type === 'burg' && lvl >= 2 && Math.random() < 0.7) || (s.type === 'stadt' && Math.random() < 0.85);
  const L = {
    site: s.id, day0: G.s.day, last: G.s.day, aMen0: aMen, dMen0: dMen,
    aMor: 75, dMor: home ? 80 : 70, aSick: 0, dSick: 0,
    aFood: sg.lead ? 6 : rand(8, 12), food, water: well ? -1 : randInt(7, 10), hunger: 0, thirst: 0,
    stein: randInt(30, 80), pech: randInt(5, 14), brand: randInt(3, 8),
    holz: sg.lead ? 0 : 80 + Math.round(aMen * 0.6), eisen: sg.lead ? 0 : 20,
    works: { blide: 0, ring: 0, graben: 0, leitern: 0, ramme: 0, turm: 0, stollen: 0 }, build: [],
    rings: fi.rings.map((r) => ({ kind: r.kind, R: r.R || 0, hp: 1, outer: !!r.outer })), ring: 0,
    keepCap: fi.keep, inKeep: false, keepBroken: false, keepFood: 0, keepWater: 0,
    offer: null, asked: -9, bribed: -9, talked: -9, sallied: -9, relief: null, nearT: 0, news: [],
  };
  // Das Heer bringt eine zerlegte Blide mit: Am ersten Tag steht sie
  if (!sg.lead && L.rings.length) L.build.push({ id: 'blide', left: 1 });
  return L;
}

// Das Heer des Königs (kleine Kampagne): zwei Bliden stehen gleich, der Tross bringt Holz und Eisen, die Besatzung
// hat kaum Pech und Steine. Die Bliden schlagen viermal so hart (in zwei Tagen klafft die Bresche), das Heer zieht nicht
// ab (ledgerDay), und sobald die Mauer offen ist, kommt jeden Tag ein Herold.
export function koenigLedger(L) {
  L.koenig = true;
  if (!L.rings.length) return L;
  L.works.blide = Math.max(L.works.blide || 0, 2);
  L.build = L.build.filter((b) => b.id !== 'blide');
  L.holz += 120; L.eisen += 30;
  L.pech = Math.min(L.pech, 3); L.stein = Math.min(L.stein, 24); L.brand = Math.min(L.brand, 2);
  L.aFood = Math.max(L.aFood, 12);
  blNews(L, 'Die Zimmerleute des Königs richten zwei Bliden auf, kaum dass das Lager steht.');
  return L;
}

export function blNews(L, text) {
  L.news.push({ day: G.s.day, text });
  if (L.news.length > 8) L.news.shift();
}

// ---------------------------------------------------------------- Stärke und Sturm
// Kampfkraft einer Seite: Köpfe, gemindert durch Seuche und schwache Moral, mal Güte der Männer
export function aEff(L, men, q = 1) { return men * (1 - L.aSick * 0.6) * (0.6 + 0.4 * L.aMor / 100) * q; }
export function dEff(L, men, q = 1) { return men * (1 - L.dSick * 0.6) * (0.6 + 0.4 * L.dMor / 100) * q; }
// Wo käme ein Sturm hinein? Die beste offene Möglichkeit
export function bestEntry(L) {
  const r = activeRing(L);
  if (L.inKeep) return L.keepBroken ? 'bresche' : L.works.ramme ? 'ramme' : null;
  if (!r) return 'offen';
  if (r.hp <= 0) return 'bresche';
  if (L.works.turm) return 'turm';
  if (L.works.ramme) return 'ramme';
  if (L.works.leitern) return 'leitern';
  return null;
}
export const ENTRY_NAME = { bresche: 'durch die Bresche', turm: 'über den Belagerungsturm', ramme: 'durchs Tor mit dem Rammbock', leitern: 'mit Sturmleitern über die Mauer', offen: 'gegen die Häuser' };
// Mauervorteil beim Sturm: Durch eine Bresche oder über den Turm schrumpft er, über Leitern bleibt er fast ganz
export function stormFactor(sg, entry = bestEntry(sg.L)) {
  const L = sg.L, kind = activeKind(L);
  let F0 = MAUER[kind];
  if (kind === 'bergfried' && L.keepBroken) F0 = 2.8;   // hinter der Kreuzmauer, wie in Rochester
  let F = entry === 'bresche' ? 1 + (F0 - 1) * 0.45 : entry === 'turm' ? 1 + (F0 - 1) * 0.55 : entry === 'ramme' ? 1 + (F0 - 1) * 0.6 : entry === 'leitern' ? F0 * 0.95 : entry === 'offen' ? F0 : F0;
  if (blStock(sg, 'pech') > 0) F += 0.25;
  if (blStock(sg, 'stein') >= 10) F += 0.1;
  return F;
}
// Verhältnis der Kräfte beim Sturm: 1 = Patt, darüber haben die Angreifer die Oberhand
export function stormRatio(sg, aMen, dMen, qa = 1, qd = 1, entry = bestEntry(sg.L)) {
  const L = sg.L;
  return aEff(L, aMen, qa) / Math.max(0.5, dEff(L, dMen, qd) * stormFactor(sg, entry));
}
// Ein Sturm ohne Zuschauer: Ausgang und Verluste
export function stormAbstract(sg, aMen, dMen, qa, qd) {
  const r = stormRatio(sg, aMen, dMen, qa, qd) * rand(0.8, 1.25);
  const ok = r > 1;
  const aLoss = Math.round(aMen * clamp(0.12 + 0.3 / Math.max(0.3, r), 0.08, 0.7));
  const dLoss = ok ? Math.round(dMen * rand(0.45, 0.75)) : Math.round(dMen * clamp(0.08 * r, 0.03, 0.35));
  return { ok, aLoss, dLoss, r };
}

// ---------------------------------------------------------------- Verhandlung
// Nehmen die Verteidiger freien Abzug an? Hunger, Durst, schwache Moral und eine Bresche sprechen dafür, Hoffnung auf
// Entsatz dagegen
export function yieldChance(sg, aMen, dMen, qa = 1, qd = 1) {
  const L = sg.L, days = foodDays(sg, dMen);
  let c = 0.02;
  if (days <= 0) c += 0.4; else if (days <= 3) c += 0.18;
  if (L.water === 0) c += 0.45;
  if (L.dMor < 25) c += 0.3; else if (L.dMor < 45) c += 0.12;
  if (activeRing(L) && activeRing(L).hp <= 0) c += 0.12;
  if (L.inKeep) c += 0.15;
  const r = stormRatio(sg, aMen, dMen, qa, qd);
  if (r > 2) c += 0.18; else if (r > 1.3) c += 0.08;
  if (L.dSick > 0.3) c += 0.1;
  if (L.relief) c -= 0.35;
  // Vor dem Löwenbanner des Königs wanken Johanns Leute, erst recht, wenn die Mauer offen ist
  if (L.koenig) c += 0.06 + (activeRing(L) && activeRing(L).hp <= 0 ? 0.3 : 0);
  // Wesen des Burgherrn: Rot ergibt sich kaum, Grün schont die Seinen, Blau rechnet die Übermacht, Gelb liest die Zeichen
  const w = sg.dW;
  if (w) {
    c = c * (0.2 + wesenWert(w, 'nachgiebig') * 1.2) + wesenAnteil(w, 'blau') * (r > 2 ? 0.3 : r > 1.3 ? 0.12 : 0) - omenFuer(w) * 0.15;
  }
  return clamp(c, 0, 0.92);
}
// Lassen sich die Angreifer den Abzug abkaufen? Hungernde, kranke, mutlose Heere eher
export function bribeChance(sg, aMen, dMen, qa = 1, qd = 1) {
  const L = sg.L;
  let c = 0.15;
  if (L.aFood <= 0) c += 0.3; else if (L.aFood <= 3) c += 0.12;
  if (L.aMor < 35) c += 0.3; else if (L.aMor < 55) c += 0.12;
  if (L.aSick > 0.2) c += 0.12;
  const r = stormRatio(sg, aMen, dMen, qa, qd);
  if (r > 1.6) c -= 0.3; else if (r > 1.1) c -= 0.12;
  if (activeRing(L) && activeRing(L).hp <= 0) c -= 0.15;
  // Wer Gold schätzt (Blau), lässt sich den Abzug eher abkaufen als einer, der Ruhm sucht (Rot)
  if (sg.aW) c *= 0.4 + wesenWert(sg.aW, 'gold') * 0.6;
  return clamp(c, 0.03, 0.9);
}
export function bribePrice(sg, aMen) { return Math.round((aMen * 9 * (0.6 + sg.L.aMor / 100)) / 10) * 10; }

// ---------------------------------------------------------------- Werke bauen
export function siegeWorkCost(id) { return SIEGE_WORKS[id].cost; }
export function canBuildWork(L, id) {
  const w = SIEGE_WORKS[id];
  if (!w) return 'Unbekanntes Werk.';
  if ((L.works[id] || 0) + L.build.filter((b) => b.id === id).length >= w.max) return w.max > 1 ? `Mehr als ${w.max} ${w.name}n stellt niemand auf.` : `${w.name}: Gibt es schon.`;
  if (L.build.length >= 2) return 'Zwei Werke sind schon im Bau; mehr Zimmerleute hat das Lager nicht.';
  if (!L.rings.length && !L.inKeep && id !== 'ring' && id !== 'graben') return 'Hier gibt es keine Mauer, gegen die das nötig wäre.';
  if (L.inKeep && !['stollen', 'ramme', 'ring', 'graben'].includes(id)) return 'Gegen den Bergfried helfen nur Stollen und Widder.';
  return null;
}
export function startWork(L, id) { L.build.push({ id, left: SIEGE_WORKS[id].days }); }
// Was die Angreifer als Nächstes bauen (Heer ohne dich): erst Blide und Ring, dann je nach Mauer Ramme, Turm, Stollen
function aiNextWork(L) {
  const kind = activeKind(L), w = L.works, has = (id) => (w[id] || 0) + L.build.filter((b) => b.id === id).length;
  const want = [];
  if (L.inKeep) want.push('stollen', 'ramme');
  else if (L.rings.length) {
    // Das Heer des Königs: erst die dritte Blide, dann Leitern
    if (L.koenig) { if (has('blide') < 3) want.push('blide'); if (!has('leitern')) want.push('leitern'); }
    if (!has('blide')) want.push('blide');
    if (!has('ring')) want.push('ring');
    if (has('blide') < 2) want.push('blide');
    if (L.relief && !has('graben')) want.unshift('graben');
    if (kind === 'holz' && !has('ramme')) want.push('ramme');
    if (!has('leitern')) want.push('leitern');
    if (kind !== 'holz' && G.s.day - L.day0 >= 4 && !has('stollen') && Math.random() < 0.5) want.push('stollen');
    if (kind !== 'holz' && !has('turm')) want.push('turm');
    if (has('blide') < 3) want.push('blide');
    if (!has('graben')) want.push('graben');
  } else if (!has('ring')) want.push('ring');
  for (const id of want) {
    if (canBuildWork(L, id)) continue;
    const c = SIEGE_WORKS[id].cost;
    if ((c.holz || 0) <= L.holz && (c.eisen || 0) <= L.eisen) return id;
  }
  return null;
}

// Ein Tag am Bau der Werke: Die Zimmerleute im Lager arbeiten auch, während vor den Mauern gekämpft wird (siege.js
// dailySiege; früher stand dann der ganze Tag still, und ein Ring oder Turm wurde bei langen Gefechten nie fertig).
// ev: Ereignisliste, in die fertige Werke kommen ({ k: 'werk', id })
export function werkeTag(L, ev = []) {
  for (const b of L.build.slice()) {
    b.left -= 1;
    if (b.left > 0) continue;
    L.build.splice(L.build.indexOf(b), 1);
    L.works[b.id] = (L.works[b.id] || 0) + 1;
    blNews(L, b.id === 'stollen' ? 'Der Stollen reicht unter die Mauer. Die Stützbalken werden mit Schweinefett bestrichen.' : `${SIEGE_WORKS[b.id].name} fertig.`);
    ev.push({ k: 'werk', id: b.id });
  }
  return ev;
}

// ---------------------------------------------------------------- Ein Tag Belagerung
// ctx: aMen, dMen (Köpfe), qa, qd (Güte), near (ein Mensch sieht zu), lead (du führst), home (deine Burg),
//      inside (du bist in der belagerten Burg). Gibt Ereignisse zurück, die siege.js umsetzt.
export function ledgerDay(sg, ctx) {
  const L = sg.L, ev = [], day = G.s.day - L.day0;
  const kind = activeKind(L), ring = activeRing(L);
  const say = (t) => blNews(L, t);
  // --- Werke: Bau schreitet voran; fertig ist fertig
  werkeTag(L, ev);
  const kg = !!L.koenig;
  if (!ctx.lead) {
    // Holzfäller und Schmiede des Trosses (der Tross des Königs bringt mehr)
    L.holz += (kg ? 50 : 12) + Math.round(ctx.aMen * 0.1); L.eisen += kg ? 10 : 2;
    for (let k = 0; k < 2; k++) {
      const id = aiNextWork(L);
      if (!id) break;
      const c = SIEGE_WORKS[id].cost;
      L.holz -= c.holz || 0; L.eisen -= c.eisen || 0;
      startWork(L, id);
      say(`Im Lager wird ${id === 'leitern' ? 'an Sturmleitern' : id === 'ring' ? 'der Belagerungsring' : id === 'graben' ? 'ein Graben um das Lager' : `an ${id === 'blide' ? 'einer Blide' : id === 'ramme' ? 'einem Rammbock' : id === 'turm' ? 'einem Belagerungsturm' : 'einem Stollen'}`} gebaut.`);
    }
  }
  // --- Der Stollen wird angezündet: Der Abschnitt stürzt ein
  if (L.works.stollen) {
    L.works.stollen = 0;
    if (L.inKeep) { L.keepBroken = true; say('Feuer im Stollen! Eine Ecke des Bergfrieds bricht krachend weg. Die Besatzung hält sich hinter der Kreuzmauer.'); ev.push({ k: 'einsturz', keep: true }); }
    else if (ring) { ring.hp = 0; say('Feuer im Stollen! Die Stützen brennen durch, ein ganzer Mauerabschnitt sackt in die Grube.'); ev.push({ k: 'bresche', how: 'stollen' }); }
  }
  // --- Blide: Wer nicht zusah, dem rechnet der Tag die Steine zu (wer zusah, hat sie fliegen sehen, siege.js)
  if (ring && ring.hp > 0 && L.works.blide) {
    const share = 1 - clamp(L.nearT / 240, 0, 1);
    ring.hp -= L.works.blide * BLIDE_DMG[ring.kind] * (kg ? KOENIG_WUCHT : 1) * rand(0.8, 1.2) * share;
    if (ring.hp <= 0) { ring.hp = 0; say('Die Blide hat die Mauer gebrochen: Eine Bresche klafft.'); ev.push({ k: 'bresche', how: 'blide' }); }
  }
  L.nearT = 0;
  // --- Die Verteidiger bessern nachts aus, was die Steine getroffen haben
  if (ring && ring.hp > 0 && ring.hp < 1) {
    const mat = blAtHome(sg.site) ? (blStock(sg, 'stein') >= 3 ? 'stein' : (G.s.castle.storage.holz || 0) >= 4 ? 'holz' : null) : 'frei';
    if (mat === 'stein') blUse(sg, 'stein', 3);
    else if (mat === 'holz') G.s.castle.storage.holz -= 4;
    ring.hp = Math.min(1, ring.hp + (mat && !kg ? REPAIR : REPAIR / 3));
  }
  // --- Kriegsgerät der Verteidiger: Steinwerfer gegen die Blide, Brandpfeile gegen Turm und Ramme, Gegenmine gegen den Stollen
  const wehr = blAtHome(sg.site) ? bSum('wehr') : ring && ring.kind !== 'holz' ? 1 : 0;
  if (L.works.blide && blStock(sg, 'stein') >= 6 && (wehr || kind !== 'holz') && Math.random() < (0.08 + wehr * 0.04) * (kg ? 0.5 : 1)) {
    blUse(sg, 'stein', 6); L.works.blide--; L.aMor -= 4;
    say('Ein Steinwurf von der Mauer zerschlägt eine Blide der Belagerer.'); ev.push({ k: 'zerstoert', id: 'blide' });
  }
  const burnable = ['turm', 'ramme'].find((id) => L.works[id]);
  if (burnable && blStock(sg, 'brand') >= 1 && Math.random() < (kg ? 0.08 : 0.16)) {
    blUse(sg, 'brand', 1); L.works[burnable] = 0; L.aMor -= 5;
    say(`Brandpfeile mit Teer: ${SIEGE_WORKS[burnable].name} der Belagerer geht in Flammen auf.`); ev.push({ k: 'zerstoert', id: burnable });
  }
  const mine = L.build.find((b) => b.id === 'stollen');
  if (mine && Math.random() < 0.1 + wehr * 0.04) {
    L.build.splice(L.build.indexOf(mine), 1);
    const n = Math.max(1, Math.round(ctx.aMen * 0.03));
    say(`Die Verteidiger graben eine Gegenmine und verschütten den Stollen. ${n === 1 ? "Ein Mineur bleibt" : `${n} Mineure bleiben`} unter der Erde.`);
    ev.push({ k: 'tod', side: 'a', n, why: 'gegenmine' }, { k: 'zerstoert', id: 'stollen' });
  }
  // --- Ausfall bei Nacht (ohne dich): Mutige Besatzungen wagen ihn, solange kein Ring ums Lager geht
  if (!ctx.home && !L.inKeep && L.dMor > 55 && ctx.dMen > ctx.aMen * 0.35 && G.s.day - L.sallied > 3 && Math.random() < 0.12 * (ctx.dW ? 0.5 + wesenWert(ctx.dW, 'mut') : 1)) {
    ev.push(...sallyResult(sg, ctx));
  }
  // --- Vorräte und Wasser der Verteidiger
  let starving = false;
  if (L.inKeep) {
    L.keepFood -= 1; if (L.keepWater > 0) L.keepWater -= 1;
    starving = L.keepFood <= 0;
    if (L.keepWater === 0) L.water = 0;
  } else if (blAtHome(sg.site)) {
    const miss = eatHome(homeMouths(ctx.dMen));
    starving = miss > homeMouths(ctx.dMen) * 0.4;
  } else { L.food -= 1; starving = L.food <= 0; L.food = Math.max(0, L.food); }
  if (L.water > 0) {
    L.water -= 1;
    const wk = weatherKind();
    if (wk === 'regen' || wk === 'gewitter') L.water = Math.min(10, L.water + (wk === 'gewitter' ? 3 : 2));
    if (L.water === 0) say('Die Zisternen sind leer. Die Besatzung leidet Durst.');
  }
  L.hunger = starving ? L.hunger + 1 : 0;
  L.thirst = L.water === 0 ? L.thirst + 1 : 0;
  if (L.hunger === 1) say('Die Vorräte sind aufgezehrt. Hunger geht durch die Burg.');
  // --- Seuche: Enge, Hunger und schlechtes Wasser in der Burg; Ruhr und Fieber im Lager
  const crowd = L.inKeep ? 1.6 : 1;
  L.dSick = clamp(L.dSick + (day > 8 ? 0.005 : 0.002) * crowd + (starving ? 0.025 : 0) + (L.water === 0 ? 0.05 : 0), 0, 0.8);
  L.aSick = clamp(L.aSick + (day > 5 ? 0.009 : 0.002) + (seasonIndex() === 1 ? 0.005 : 0) + (L.aFood <= 0 ? 0.02 : 0), 0, 0.7);
  const dDead = Math.round(ctx.dMen * L.dSick * 0.1 * rand(0.5, 1.5) + (L.thirst > 2 ? ctx.dMen * 0.06 : 0));
  const aDead = Math.round(ctx.aMen * L.aSick * 0.07 * rand(0.5, 1.5));
  if (dDead) ev.push({ k: 'tod', side: 'd', n: dDead, why: L.water === 0 ? 'durst' : starving ? 'hunger' : 'seuche' });
  if (aDead) ev.push({ k: 'tod', side: 'a', n: aDead, why: 'seuche' });
  if (dDead + aDead && (dDead > 1 || aDead > 1)) say(`Seuche${starving ? ' und Hunger' : ''}: ${dDead ? `${dDead} Tote in der Burg` : ''}${dDead && aDead ? ', ' : ''}${aDead ? `${aDead} im Lager` : ''}.`);
  // --- Vorräte der Angreifer: Tross und Futtersuche (das Land ringsum ist bald leer)
  const forage = Math.max(0, 0.9 - day * 0.07) * (seasonIndex() === 3 ? 0.3 : 1);
  L.aFood = Math.min(14, L.aFood - 1 + forage + (sg.cmd ? 0.35 : 0));
  if (L.aFood <= 0) { L.aFood = Math.max(-5, L.aFood); const n = Math.round(ctx.aMen * 0.03); if (n) ev.push({ k: 'tod', side: 'a', n, why: 'flucht' }); if (L.aFood > -1) say('Im Lager wird das Brot knapp. Die ersten laufen davon.'); }
  // --- Moral
  L.aMor += (day > 4 ? -1.2 : 0) - (L.aFood <= 0 ? 7 : 0) - L.aSick * 8 + (ring && ring.hp <= 0 ? 2 : 0) + (L.inKeep ? 2 : 0);
  L.dMor += -0.6 - (starving ? 9 : 0) - (L.water === 0 ? 16 : 0) - L.dSick * 10 - (ring && ring.hp <= 0 ? 3 : 0) + (L.relief ? 5 : 0) + (ctx.inside ? 3 : 0) + (L.inKeep ? -2 : 0);
  L.aMor = clamp(L.aMor, 0, 100); L.dMor = clamp(L.dMor, 0, 100);
  // Das Heer des Königs hat Brot, Ärzte und den König im Rücken: Es hungert nicht und verliert den Mut nicht
  if (kg) { L.aFood = Math.max(L.aFood, 8); L.aSick = Math.min(L.aSick, 0.05); L.aMor = Math.max(L.aMor, 60); }
  // --- Entscheidungen der Angreifer (ohne dich): stürmen, verhandeln, abziehen
  if (!ctx.lead) {
    const r = stormRatio(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd), entry = bestEntry(L);
    const desperate = L.aFood <= 0 || !!(L.relief && L.relief.day - G.s.day <= 1);
    // Wesen des Feldherrn: Rot stürmt früh, Gelb wenn die Zeichen gut stehen, Grün verhandelt und zieht eher ab,
    // Blau stürmt nur durch eine Bresche und hungert sonst aus
    const aw = ctx.aW, rot = wesenAnteil(aw, 'rot'), gruen = wesenAnteil(aw, 'gruen'), blau = wesenAnteil(aw, 'blau');
    const omen = aw ? omenFuer(aw) : 0;
    const limit = aw ? 45 + Math.round(blau * 20 - gruen * 15) : 45;
    if (!kg && (L.aMor <= 8 + (aw ? gruen * 15 : 0) || ctx.aMen < L.aMen0 * 0.3 || day > limit)) { ev.push({ k: 'abzug' }); return ev; }
    // Wurde der Sturm auf diesem Weg eben abgeschlagen, wartet das Heer auf eine Bresche, mehr Männer oder Hunger drinnen
    const rep = L.repelled, again = rep && rep.entry === entry && G.s.day - rep.day < (kg ? 1 : aw ? Math.round(4 - rot * 2) : 4) && r < (rep.ratio || 0) * 1.25 && !desperate;
    const fk = aw ? 0.75 + wesenWert(aw, 'angriff') * 0.25 - omen * 0.25 : 1;
    const need = kg && entry === 'bresche' ? 0.8 : (entry === 'leitern' ? 1.5 - (aw ? rot * 0.3 : 0) : 1.25) * fk;
    const waits = aw && blau >= 0.5 && entry !== 'bresche' && entry !== 'offen' && !desperate;
    if (entry && !again && !waits && (r >= need || (desperate && r >= 0.95))) {
      if (aw && omen > 0.3 && wesenAnteil(aw, 'gelb') >= 0.4) say('Die Zeichen stehen günstig. Mit Gesang und erhobenen Fahnen rückt das Heer zum Sturm vor.');
      ev.push({ k: 'sturm', entry, r }); return ev;
    }
    if (waits && entry && r >= need && !L.saidWait) { L.saidWait = true; say('Der Feldherr lässt nicht stürmen. Er will die Burg aushungern, bis eine Bresche klafft.'); }
    if (!kg && desperate && r < 0.7 && L.aMor < 20) { ev.push({ k: 'abzug' }); return ev; }
    // Ein Herold vor dem Tor: Übergabe gegen freien Abzug (Grün schickt ihn früh und oft)
    // Vor dem König: Erst wenn die Bresche klafft (oder nach vier Tagen), schickt er den Herold, vorher lacht der Sheriff nur
    const herold = kg ? day >= 1 && (!ring || ring.hp <= 0 || day >= 4) : aw && gruen >= 0.4 ? day >= 2 && day % 2 === 0 : day >= 3 && day % 4 === 3;
    if (herold || (day >= 3 && (L.hunger || L.thirst))) ev.push({ k: 'herold' });
  }
  // --- Die Verteidiger geben auf, wenn nichts mehr geht
  if (L.dMor <= 3 + (ctx.dW ? wesenAnteil(ctx.dW, 'gruen') * 8 : 0) || (L.inKeep && L.keepFood <= -2)) ev.push({ k: 'aufgabe' });
  return ev;
}

// Ausfall: Mit Glück brennt ein Werk, oft fallen ein paar Männer; ein Ring um die Burg fängt ihn ab
export function sallyResult(sg, ctx) {
  const L = sg.L, ev = [];
  L.sallied = G.s.day;
  const target = ['turm', 'ramme', 'blide'].find((id) => L.works[id]) || (L.build[0] && L.build[0].id);
  const odds = clamp(0.45 + (ctx.dMen / Math.max(1, ctx.aMen)) * 0.5 - (L.works.ring ? 0.35 : 0) + (L.dMor - 50) / 200, 0.08, 0.85);
  const ok = Math.random() < odds;
  const dLoss = Math.max(1, Math.round(ctx.dMen * (ok ? rand(0.03, 0.08) : rand(0.08, 0.18))));
  const aLoss = Math.round(ctx.aMen * (ok ? rand(0.04, 0.09) : rand(0.01, 0.04)));
  ev.push({ k: 'tod', side: 'd', n: dLoss, why: 'ausfall' });
  if (aLoss) ev.push({ k: 'tod', side: 'a', n: aLoss, why: 'ausfall' });
  if (ok && target) {
    if (L.works[target]) L.works[target]--; else L.build = L.build.filter((b) => b.id !== target);
    L.aMor -= 6; L.dMor += 6;
    blNews(L, `Ausfall bei Nacht! Die Besatzung steckt ${({ blide: 'eine Blide', leitern: 'die Sturmleitern' })[target] || `den ${SIEGE_WORKS[target].name}`} in Brand und kommt zurück. Verluste: ${dLoss} drinnen, ${aLoss} im Lager.`);
    ev.push({ k: 'zerstoert', id: target });
  } else if (ok) {
    L.aMor -= 4; L.dMor += 4;
    blNews(L, `Ausfall bei Nacht: Die Besatzung überfällt die Wachen im Lager. Verluste: ${dLoss} drinnen, ${aLoss} im Lager.`);
  } else {
    L.dMor -= 6; L.aMor += 3;
    blNews(L, `Ein Ausfall scheitert${L.works.ring ? ' am Belagerungsring' : ''}. ${dLoss} Mann kommen nicht zurück.`);
  }
  return ev;
}

// Entsatz: Wer kommt den Belagerten zu Hilfe? (deine Verbündeten; siege.js schickt den Boten)
export function reliefStrength(L) { return L.relief ? L.relief.men : 0; }
// Schlacht ums Lager ohne Zuschauer: Entsatz gegen Belagerer (Graben und Wall helfen den Belagerern)
export function reliefBattle(sg, aMen, reliefMen, qa = 1, qr = 1) {
  const L = sg.L;
  const A = aEff(L, aMen, qa) * (L.works.graben ? 1.35 : 1) * rand(0.8, 1.2), R = reliefMen * qr * rand(0.8, 1.2);
  const win = R > A;
  return { win, aLoss: Math.round(aMen * (win ? rand(0.3, 0.55) : rand(0.08, 0.2))), rLoss: Math.round(reliefMen * (win ? rand(0.1, 0.25) : rand(0.35, 0.6))) };
}

// Kurzer Stand für Anzeige und Speichern
export function ledgerText(L) {
  const r = activeRing(L);
  return L.inKeep ? `Bergfried${L.keepBroken ? ' (eine Ecke eingestürzt)' : ''}` : r ? `${r.outer ? 'Äußerer Ring' : L.rings.length > 1 ? 'Kernburg' : 'Mauer'}: ${MAUER_NAME[r.kind]}, ${r.hp <= 0 ? 'Bresche' : `${Math.round(r.hp * 100)} %`}` : 'ohne Mauer';
}
// Vor Ort: Die Blide wirft, solange jemand zusieht; der Schaden kommt Stück für Stück (dt in Sekunden, ein Tag = dayLen)
export function wallWear(L, dt, dayLen) {
  const r = activeRing(L);
  L.nearT += dt;
  if (!r || r.hp <= 0 || !L.works.blide) return false;
  r.hp = Math.max(0, r.hp - L.works.blide * BLIDE_DMG[r.kind] * (L.koenig ? KOENIG_WUCHT : 1) * dt / dayLen);
  return r.hp <= 0;
}
export function goodName(k) { return GOODS[k] ? GOODS[k].name : k; }
// Wem die belagerte Burg gehört, für die Texte
export function besiegedName(s) { return blAtHome(s) ? homeName() : s.name; }
