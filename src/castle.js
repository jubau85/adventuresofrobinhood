// Die eigene Burg: Ausbau, Produktion, Anwerben, Garnison, Überfälle.

import { G, log, homeName, tagStaerke } from './state.js';
import { BUILDINGS, CLASSES, ITEMS, GOOD_IDS, GOODS, DAY_LEN, CASTLE_BONUS, FOOD_GOODS, FOOD_PRICE, T, CASTLE_LAYOUT, CASTLE_TOWERS, CASTLE_KEEP, MAP_K, ALLY_DEFENSE } from './data.js';
import { rand, randInt, pick, mulberry32 } from './rng.js';
import { makeUnit, randomName, partyMembers, rebuildUnits, placeNear, computeStats, grantXp, spawnPeasants } from './units.js';
import { isAlly, alliesCount, addRenown, changeRep, isHostileFaction } from './politics.js';
import { cargoUsed } from './economy.js';
import { fuhrCap, fuhrFutter } from './fuhrpark.js';
import { betriebLohn } from './betriebe.js';
import { wegeBilanz, dailyWege } from './strassen.js';
import { setPlayerWalls, tileAt, rebuildStaticWalls, setPeerRects } from './world.js';
import { seasonIndex } from './sim.js';
import { refreshCastleHerd } from './animals.js';
import { startSiege, homeGateClosed } from './siege.js';
import { cheatOn } from './cheats.js';
import { SHIRES, ownedShires, shireGoods, shireDef, shireRenown, ownsHomeShire, claimShire } from './shires.js';
import { holdingIncome, holdingCosts, holdingGoods } from './holdings.js';
import { CASTLE_TYPES, TYPE_IDS, OUTER_ONLY, STACKABLE, castleType, ringR, outerR, plotLayout } from './plots.js';
import { artKnown } from './assets.js';
import { troopWages, payTroopWages, dailyTroops, troopList, garrisonBanners } from './banner.js';
import { dailySupply, chapelPilgrims, dailyRelics } from './reliquien.js';
import { unitWesen, wesenWert } from './wesen.js';

// Deine Heimburg: Ashcombe, im Mehrspieler die Burg deiner Grafschaft (G.s.seat). Beide sind dieselbe Burg mit
// Bauplätzen, Bergfried, Burgart, Lager, Rittersaal, Pacht, Marktgeld und Überfällen. Die Grafschaftsburg steht schon als
// Steinburg in der Welt; Mauern und Bergfried zeichnet und sperrt world.js nach ihrer Stufe und ihrem Mauerring
// (castleLevel, ringR), wie bei den Burgen der Barone.
let homeMemo = { W: null, seat: null, s: null };
// Für Module, die castle.js nicht einbinden können (familie.js: Häuser der Gegend um deine Burg)
G.homeSeat = () => castleSite();
export function castleSite() {
  const W = G.world;
  if (!W) return null;
  const seat = (G.s && G.s.seat) || null;
  if (homeMemo.W !== W || homeMemo.seat !== seat) homeMemo = { W, seat, s: W.sites.find((s) => s.type === 'spieler') || (seat && W.sites.find((s) => s.id === seat)) || null };
  return homeMemo.s;
}
// Die Grafschaftsburg als Heimburg (Mehrspieler), sonst null
export function seatSite() { const s = castleSite(); return s && s.type !== 'spieler' ? s : null; }
export function homeBase() { return castleSite(); }
export function isHomeBase(s) { return !!s && s === castleSite(); }

// ---------------------------------------------------------------- Bauplätze (plots.js)
// Gebäude je Platz: { id, lv, dmg } oder null. Ein alter Spielstand (eine Stufe je Gebäude) zieht beim ersten Blick
// auf eine Turmburg um: Werkstätten und Unterkünfte in den Hof, Land, Markt und Türme davor.
function freePlotFor(id, lay, plots) {
  const wantInner = !OUTER_ONLY[id] && id !== 'wehr' && id !== 'markt';
  const ok = lay.filter((p) => !plots[p.i] && !(OUTER_ONLY[id] && p.inner) && (id === 'hafen') === !!p.harbor);
  const pref = ok.find((p) => p.inner === wantInner);
  return pref ? pref.i : ok.length ? ok[0].i : -1;
}
export function castlePlots() {
  const C = G.s.castle;
  if (!CASTLE_TYPES[C.type]) C.type = 'turm';
  const site = castleSite();
  if (!site) return [];
  const lay = plotLayout(site, C.type);
  if (!C.plots) {
    C.plots = lay.map(() => null);
    for (const id of ['halle', 'kaserne', 'schmiede', 'stall', 'kapelle', 'hospiz', 'markt', 'wehr', 'holzfaeller', 'steinbruch', 'felder', 'schafzucht']) {
      const L = (C.b && C.b[id]) || 0;
      if (!L) continue;
      const i = freePlotFor(id, lay, C.plots);
      if (i >= 0) C.plots[i] = { id, lv: L };
    }
  }
  while (C.plots.length < lay.length) C.plots.push(null);
  if (C.plots.length > lay.length) C.plots.length = lay.length;
  return C.plots;
}
export function castleLayout() { const s = castleSite(); return s ? plotLayout(s, castleType()) : []; }
// Belagert? Dann ruht die Arbeit vor der Mauer, und in der Burg wird weder gebaut noch geworben (W35)
export const BELAGERT_NEIN = 'Feinde liegen vor der Burg';
export function homeBesieged() { return !!(G.siege && G.siege.site && G.siege.site === castleSite() && G.siege.stage !== 'anmarsch'); }
function working(p, lay) { return !!p && !p.dmg && !(homeBesieged() && !lay.inner); }
// Höchste arbeitende Stufe eines Gebäudes (der Bergfried: Burgstufe)
export function bLevel(id) {
  if (id === 'burg') return G.s.castle.level;
  if (!castleSite()) return 0;
  const plots = castlePlots(), lay = castleLayout();
  let m = 0;
  for (let i = 0; i < plots.length; i++) { const p = plots[i]; if (p && p.id === id && working(p, lay[i]) && p.lv > m) m = p.lv; }
  return m;
}
// Gebaute Stufe, auch abgebrannt (für Tafeln)
export function bBuilt(id) { return castlePlots().reduce((a, p) => (p && p.id === id ? Math.max(a, p.lv) : a), 0); }
// Alle arbeitenden Gebäude einer Art
export function workingPlots(id) {
  const plots = castlePlots(), lay = castleLayout(), out = [];
  for (let i = 0; i < plots.length; i++) { const p = plots[i]; if (p && p.id === id && working(p, lay[i])) out.push({ i, lv: p.lv, plot: lay[i] }); }
  return out;
}
// Summe über alle arbeitenden Gebäude einer Art, nach einer Tabelle je Stufe
export function bSum(id, table) { return workingPlots(id).reduce((a, w) => a + (table ? table[w.lv] : w.lv), 0); }
export function castleTypeName() { return CASTLE_TYPES[castleType()].name; }

// Baufortschritt 0..1 der laufenden Baustelle
export function conProgress() {
  const c = G.s.castle.construction;
  if (!c) return 0;
  const days = c.days || (c.id === 'burg' ? BUILDINGS.burg.levels[c.level] : BUILDINGS[c.id] ? BUILDINGS[c.id].levels[c.level] : null)?.days || 1;
  return Math.max(0, Math.min(1, (G.s.day - (c.done - days) + G.s.time / DAY_LEN) / days));
}

// Sichtbarer Baufortschritt in Schritten von einem halben Tag (mindestens drei): Wer drei Tage baut, sieht sechsmal etwas
// Neues wachsen. Gezeichnet wird der Stand des laufenden Schritts (render.js), nicht ein stetiges Kriechen.
export function conSchritte() { const c = G.s.castle.construction; return c ? Math.max(3, Math.round((c.days || 1) * 2)) : 1; }
export function conBild() { const n = conSchritte(); return Math.min(1, (Math.floor(conProgress() * n) + 1) / n); }
// Was die Bauleute im jeweiligen Drittel schaffen (Burg nach Zielstufe, Vorburg, Umbau)
const BAU_SCHRITTE = {
  burg1: ['Graben und Wall sind abgesteckt, die ersten Pfähle stehen', 'Die Palisade schließt sich Stück für Stück um den Hof', 'Türme und Tor stehen im Gerüst, die letzten Pfähle werden gesetzt'],
  burg2: ['Die Fundamente der Ecktürme sind gelegt, die Steinmetzen behauen Quader', 'Die Türme wachsen im Gerüst, die Mauer wird Stück um Stück in Stein gesetzt', 'Wehrgang und Zinnen entstehen, der Bergfried bekommt sein neues Dach'],
  burg3: ['Für die neuen Flankentürme wird ausgeschachtet', 'Die Flankentürme wachsen, am Bergfried steht ein hohes Gerüst', 'Die Türme bekommen ihre Zinnen, das Torhaus wird verstärkt'],
  aussen1: ['Der Graben der Vorburg ist abgesteckt', 'Die Palisade der Vorburg wächst rundherum', 'Tor und Türme der Vorburg stehen im Gerüst'],
  aussen2: ['Die Fundamente des Festungsrings sind gelegt', 'Der Festungsring wächst im Gerüst rundherum', 'Torhaus und Türme des Rings bekommen ihre Zinnen'],
  umbau: ['Die alten Mauerstücke werden abgetragen', 'Der neue Mauerring wächst', 'Die letzten Stücke des neuen Rings werden geschlossen'],
};
// Baustelle eines Mitspielers ([id, Platz, Stufe, fertig an Tag, Tage], mp.js storeCastle): Zahl der Schritte und Bild
export function peerConSchritte(c) { return c ? Math.max(3, Math.round(Math.max(1, c[4]) * 2)) : 1; }
export function peerConBild(c) {
  if (!c) return 0;
  const days = Math.max(1, c[4]), n = peerConSchritte(c), pr = Math.max(0, Math.min(1, (G.s.day - (c[3] - days) + G.s.time / DAY_LEN) / days));
  return Math.min(1, (Math.floor(pr * n) + 1) / n);
}
let peerBauKey = '';
// Neuer Schritt: Zeichnung auffrischen und bei Burg, Vorburg und Umbau melden, was geschafft ist (sim.js, jeden Takt).
// Die Mauern der Grafschaftsburg und der Burgen der Mitspieler liegen bei den festen Teilen (render.js): neu bauen.
export function conSchrittPruefen() {
  if (G.s.mpCastles) {
    let key = '';
    for (const seat in G.s.mpCastles) { const c = G.s.mpCastles[seat] && G.s.mpCastles[seat].c; if (c && c[0] === 'burg' && seat !== G.s.seat) key += `${seat}:${peerConBild(c)};`; }
    if (key !== peerBauKey) { peerBauKey = key; G.staticDirty = true; }
  }
  const c = G.s.castle && G.s.castle.construction;
  if (!c) return;
  const n = conSchritte(), k = Math.min(n, Math.floor(conProgress() * n) + 1);
  if (c.bild === k) return;
  const erst = c.bild === undefined;
  c.bild = k; G.castleDirty = true;
  if (c.id === 'burg' && seatSite()) G.staticDirty = true;
  if (erst || k <= 1) return;
  const key = c.id === 'burg' ? `burg${Math.min(3, c.level)}` : c.id === 'aussenring' ? `aussen${c.level >= 2 ? 2 : 1}` : c.id === 'umbau' ? 'umbau' : null;
  if (!key) return;
  const name = c.id === 'burg' ? BUILDINGS.burg.levels[c.level].name : c.id === 'aussenring' ? (c.level >= 2 ? 'Festungsring' : 'Palisade der Vorburg') : `Umbau zur ${CASTLE_TYPES[c.type] ? CASTLE_TYPES[c.type].name : 'neuen Burg'}`;
  const txt = BAU_SCHRITTE[key][Math.min(2, Math.floor(((k - 1) / n) * 3))];
  log(`Baufortschritt ${name} (${k} von ${n}): ${txt}.`, 'info');
}

// Häuser der Burgsiedlung je Burgstufe
export function villageHouses() { return [0, 2, 5, 9][G.s.castle.level]; }

// Häuser der Burgsiedlung rund um die Burg (fest je Welt), gezeichnet in render.js
export function villageSpots(s) {
  const type = castleType(), key = `villageSpots_${type}`;
  if (s[key]) return s[key];
  const W = G.world;
  const r = mulberry32(W.seed + 991);
  const R = ringR(type);
  // Die Häuser stehen zwischen und hinter den Bauplätzen, nie auf ihnen und nie vor dem Tor
  const lay = plotLayout(s, type);
  const onPlot = (x, y) => lay.some((p) => Math.abs(p.x - x) < p.size / 2 + 0.8 && Math.abs(p.y - y) < p.size / 2 + 0.8);
  const spots = [];
  for (let tries = 0; tries < 1500 && spots.length < 9; tries++) {
    const a = r() * Math.PI * 2, d = R + 3 + r() * 9;
    const x = Math.floor(s.x + Math.cos(a) * d) + 0.5, y = Math.floor(s.y + Math.sin(a) * d) + 0.5;
    const t = tileAt(W, x, y);
    if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || t === T.FOREST) continue;
    const m = Math.max(Math.abs(x - s.x), Math.abs(y - s.y));
    if (m < R + 2) continue;
    // Nicht auf dem Band des äußeren Rings (auch solange er nicht steht)
    if (s.type === 'spieler' && Math.abs(m - (R + 7)) <= 1.4) continue;
    if (y - s.y > R && Math.abs(x - s.x) < 2.5) continue;
    if (onPlot(x, y)) continue;
    if (spots.some((o) => Math.hypot(o.x - x, o.y - y) < 1.9)) continue;
    const b = { kind: 'house', x, y, wx: 0.9 + r() * 0.4, wy: 0.8 + r() * 0.3, h: (13 + r() * 6) * 1.6, rh: (11 + r() * 5) * 1.5, wall: r() < 0.6 ? 'timber' : 'plaster', roof: 'thatch', chimney: r() < 0.6, lit: true, v: r() };
    if (r() < 0.6) b.prop = { prop: ['heu', 'holzstapel', 'fass', 'beet'][Math.floor(r() * 4)], x: x + 0.75, y: y + (r() - 0.5) * 0.6, v: r() };
    spots.push(b);
  }
  s[key] = spots;
  spots.forEach((b, k) => { b.idx = `v${k}`; const d = G.s && G.s.damage && G.s.damage[b.idx]; if (d) b.dmg = d; });
  return spots;
}

// Grundflächen der Burg, so wie render.js sie zeichnet: Bergfried, fertige Gebäude mit Nebengebäuden,
// Wachtürme, Marktstände, die Häuser der Burgsiedlung und die eingezäunten Pferche (pen: Tiere dürfen hinein).
// Dort geht niemand hindurch; Äcker und Wege bleiben frei.
export function castleObstacles() {
  const s = castleSite(), C = G.s.castle, out = [];
  if (!s) return out;
  // Den Bergfried der Grafschaftsburg sperrt world.js schon; ihre Häuser stehen in der Welt
  const seat = s.type !== 'spieler';
  if (!seat) { const k = CASTLE_KEEP[C.level]; out.push({ x: s.x + k.dx, y: s.y + k.dy, wx: k.w, wy: k.w, pen: false }); }
  const plots = castlePlots(), lay = castleLayout();
  for (let i = 0; i < plots.length; i++) if (plots[i]) for (const [x, y, wx, wy, pen] of plotRects(plots[i].id, plots[i].lv, lay[i])) out.push({ x, y, wx, wy, pen: !!pen });
  if (!seat) for (const b of villageSpots(s).slice(0, villageHouses())) out.push({ x: b.x, y: b.y, wx: b.wx, wy: b.wy, pen: false });
  return out;
}

// Feste Teile eines Gebäudes auf seinem Platz (wie render.js es zeichnet): [x, y, Breite, Tiefe, Pferch]
// Innen (Platz 2 × 2) stehen die Gebäude enger und ohne Nebenanlagen.
// Gebäude der eigenen Burg (tools/eigen_baukasten.py, in Blender): je Platz <name>[_hof]_<stufe> die festen Grundflächen
// [x, y, Breite x, Breite y] relativ zur Platzmitte (r), die eingezäunten Koppeln und Pferche (p, Tiere dürfen hinein)
// und die Stellen für die Leute (s: Amboss, Übungspfahl, Tür, Händler, oben auf dem Wachturm mit Höhe in Weltpixeln).
// Höfe, Äcker und Kleinkram bleiben begehbar. Schreibt tools/eigen_packen.py.
const EIGEN_PLATZ = {"rittersaal_hof_1":{"r":[[-0.12,-0.3,1.758,1.212]],"p":[],"s":{}},"rittersaal_hof_2":{"r":[[-0.1,-0.3,1.879,1.273]],"p":[],"s":{}},"rittersaal_hof_3":{"r":[[-0.05,-0.25,1.939,1.394]],"p":[],"s":{}},"rittersaal_1":{"r":[[-0.35,-0.65,2.242,1.394]],"p":[],"s":{}},"rittersaal_2":{"r":[[-0.3,-0.65,2.424,1.515],[1.08,0.85,0.788,0.848]],"p":[],"s":{}},"rittersaal_3":{"r":[[-0.15,-0.6,2.606,1.636]],"p":[],"s":{}},"unterkunft_hof_1":{"r":[[-0.45,-0.45,0.8,0.62],[0.45,-0.5,0.7,0.7]],"p":[],"s":{"pfahl":[[0.5,0.55,0.0]]}},"unterkunft_hof_2":{"r":[[-0.1,-0.4,1.818,1.091]],"p":[],"s":{"pfahl":[[0.5,0.6,0.0]]}},"unterkunft_hof_3":{"r":[[-0.05,-0.38,1.818,1.152]],"p":[],"s":{"pfahl":[[0.5,0.6,0.0]]}},"unterkunft_1":{"r":[[-0.95,-0.85,0.85,0.67],[0.0,-1.0,0.85,0.67],[0.95,-0.7,0.82,0.82]],"p":[],"s":{"pfahl":[[0.45,0.7,0.0]]}},"unterkunft_2":{"r":[[-0.3,-0.85,2.485,1.212]],"p":[],"s":{"pfahl":[[-0.7,0.6,0.0],[0.3,0.6,0.0]]}},"unterkunft_3":{"r":[[-0.2,-0.85,2.545,1.273]],"p":[],"s":{"pfahl":[[-0.85,0.5,0.0],[0.05,0.55,0.0],[0.9,0.45,0.0]]}},"schmiede_hof_1":{"r":[[-0.25,-0.35,1.03,0.848]],"p":[],"s":{"amboss":[[0.35,0.45,0.0]]}},"schmiede_hof_2":{"r":[[-0.2,-0.35,1.333,1.091]],"p":[],"s":{"amboss":[[0.45,0.5,0.0]]}},"schmiede_hof_3":{"r":[[-0.15,-0.35,1.455,1.152]],"p":[],"s":{"amboss":[[0.5,0.5,0.0]]}},"schmiede_1":{"r":[[-0.6,-0.7,1.212,0.97]],"p":[],"s":{"amboss":[[-0.05,0.35,0.0]]}},"schmiede_2":{"r":[[-0.55,-0.7,1.515,1.212]],"p":[],"s":{"amboss":[[0.1,0.3,0.0]]}},"schmiede_3":{"r":[[-0.45,-0.7,1.818,1.333]],"p":[],"s":{"amboss":[[-0.55,0.45,0.0],[0.55,0.4,0.0]]}},"stall_hof_1":{"r":[[-0.2,-0.4,1.091,0.788]],"p":[],"s":{}},"stall_hof_2":{"r":[[-0.15,-0.35,1.333,1.03]],"p":[],"s":{}},"stall_hof_3":{"r":[[-0.1,-0.35,1.455,1.091]],"p":[],"s":{}},"stall_1":{"r":[[-0.75,-0.8,1.333,0.909]],"p":[[0.735,0.215,1.07,2.03]],"s":{}},"stall_2":{"r":[[-0.68,-0.85,1.636,1.152]],"p":[[0.76,0.425,1.02,1.65]],"s":{}},"stall_3":{"r":[[-0.85,-0.25,1.152,1.939]],"p":[[0.66,0.25,1.22,2.0]],"s":{}},"kapelle_hof_1":{"r":[[-0.15,-0.2,1.212,0.848]],"p":[],"s":{"tuer":[[0.638,-0.261,0.0]]}},"kapelle_hof_2":{"r":[[-0.15,-0.2,1.394,1.03]],"p":[],"s":{"tuer":[[0.729,-0.276,0.0]]}},"kapelle_hof_3":{"r":[[-0.2,-0.2,1.03,1.03],[0.679,-0.2,0.727,0.727]],"p":[],"s":{"tuer":[[1.224,-0.261,0.0]]}},"kapelle_1":{"r":[[-0.35,-0.5,1.394,0.97]],"p":[],"s":{"tuer":[[0.529,-0.561,0.0]]}},"kapelle_2":{"r":[[-0.4,-0.45,1.697,1.152]],"p":[],"s":{"tuer":[[0.63,-0.526,0.0]]}},"kapelle_3":{"r":[[-0.23,-0.45,1.394,1.212],[0.891,-0.45,0.848,0.848]],"p":[],"s":{"tuer":[[1.497,-0.511,0.0]]}},"hospiz_hof_1":{"r":[[-0.25,-0.35,1.333,1.03]],"p":[],"s":{"moench":[[0.15,0.55,0.0]]}},"hospiz_hof_2":{"r":[[-0.15,-0.38,1.697,1.152]],"p":[],"s":{"moench":[[0.35,0.6,0.0]]}},"hospiz_hof_3":{"r":[[-0.15,-0.4,1.758,1.212]],"p":[],"s":{"moench":[[0.4,0.62,0.0]]}},"hospiz_1":{"r":[[-0.6,-0.75,1.576,1.152]],"p":[],"s":{"moench":[[-0.05,0.62,0.0]]}},"hospiz_2":{"r":[[-0.35,-0.85,2.121,1.273]],"p":[],"s":{"moench":[[0.2,0.75,0.0]]}},"hospiz_3":{"r":[[-0.3,-0.8,2.303,1.394]],"p":[],"s":{"moench":[[0.5,0.85,0.0]]}},"markt_hof_1":{"r":[[-0.4,-0.35,0.64,0.3],[0.4,-0.45,0.3,0.64]],"p":[],"s":{"haendler":[[0.05,-0.05,0.0],[0.75,-0.05,0.0]]}},"markt_hof_2":{"r":[[-0.5,-0.55,0.64,0.3],[0.45,-0.55,0.3,0.64],[-0.6,0.45,0.3,0.64]],"p":[],"s":{"haendler":[[-0.05,-0.25,0.0],[-0.15,0.7,0.0]]}},"markt_hof_3":{"r":[[-0.25,-0.5,1.27,0.79],[0.65,0.3,0.3,0.64]],"p":[],"s":{"haendler":[[0.35,0.05,0.0],[0.95,0.6,0.0]]}},"markt_1":{"r":[[-0.6,0.15,0.64,0.3],[0.35,-0.6,0.3,0.64]],"p":[],"s":{"haendler":[[-0.05,0.45,0.0],[0.8,-0.3,0.0]]}},"markt_2":{"r":[[-0.9,-0.45,0.3,0.64],[0.2,-1.0,0.64,0.3],[-0.6,0.75,0.64,0.3],[0.95,0.05,0.3,0.64]],"p":[],"s":{"haendler":[[-0.05,1.0,0.0],[1.3,0.4,0.0]]}},"markt_3":{"r":[[-0.4,-0.75,1.7,1.03],[1.0,-0.05,0.3,0.64],[-0.75,0.85,0.64,0.3]],"p":[],"s":{"haendler":[[1.32,0.3,0.0],[-0.15,1.12,0.0],[0.45,-0.05,0.0]]}},"wachturm_hof_1":{"r":[[-0.05,-0.05,0.697,0.697]],"p":[],"s":{"oben":[[0.026,0.041,56.3]],"feuer":[[-0.777,-0.111,70.0]]}},"wachturm_hof_2":{"r":[[-0.05,-0.05,0.788,0.788]],"p":[],"s":{"oben":[[0.026,0.041,63.4]],"feuer":[[-0.823,-0.111,77.1]]}},"wachturm_hof_3":{"r":[[-0.05,-0.05,1.03,1.03]],"p":[],"s":{"oben":[[0.041,0.056,87.9]],"feuer":[[-0.398,-0.398,109.9]]}},"wachturm_1":{"r":[[-0.2,-0.25,0.697,0.697]],"p":[],"s":{"oben":[[-0.124,-0.159,56.3]],"feuer":[[-0.927,-0.311,70.0]]}},"wachturm_2":{"r":[[-0.2,-0.25,0.788,0.788]],"p":[],"s":{"oben":[[-0.124,-0.159,63.4]],"feuer":[[-0.973,-0.311,77.1]]}},"wachturm_3":{"r":[[-0.2,-0.25,1.03,1.03]],"p":[],"s":{"oben":[[-0.109,-0.144,87.9]],"feuer":[[-0.548,-0.598,109.9]]}},"holzfaeller_1":{"r":[[-0.8,-0.85,1.273,0.97]],"p":[],"s":{"hackklotz":[[0.15,0.55,0.0]],"saege":[[-0.55,0.62,0.0]]}},"holzfaeller_2":{"r":[[-0.8,-0.85,1.273,0.97]],"p":[],"s":{"grube":[[0.55,0.3,0.0]],"hackklotz":[[-0.35,0.75,0.0]]}},"holzfaeller_3":{"r":[[-0.65,-0.9,1.636,1.091],[0.85,-0.85,0.73,1.09]],"p":[],"s":{"grube":[[0.3,0.55,0.0]],"hackklotz":[[-0.5,0.65,0.0]]}},"steinbruch_1":{"r":[[-0.45,-0.75,0.979,0.709],[1.0,-0.55,0.6,0.4]],"p":[],"s":{"wand":[[-0.1,-0.124,0.0]],"bank":[[0.6,0.85,0.0]]}},"steinbruch_2":{"r":[[-0.3,-0.75,1.324,0.873],[1.0,-0.55,0.6,0.4]],"p":[],"s":{"wand":[[0.05,-0.061,0.0]],"bank":[[0.6,0.85,0.0]]}},"steinbruch_3":{"r":[[-0.3,-0.75,1.67,1.036],[1.0,-0.2,0.6,0.4]],"p":[],"s":{"wand":[[0.05,0.003,0.0]],"bank":[[-1.0,1.05,0.0]]}},"felder_1":{"r":[[-0.95,-1.0,1.091,0.909]],"p":[],"s":{"bauer":[[0.35,0.75,0.0]]}},"felder_2":{"r":[[-0.7,-1.0,1.515,1.091]],"p":[],"s":{"bauer":[[0.35,0.75,0.0]]}},"felder_3":{"r":[[-0.7,-1.0,1.515,1.091],[-1.2,-0.05,0.67,0.79]],"p":[],"s":{"bauer":[[0.35,0.75,0.0]]}},"schafzucht_1":{"r":[[-0.85,-0.85,1.273,0.97]],"p":[[0.735,0.3,1.12,1.85]],"s":{"hirte":[[-0.2,0.7,0.0]]}},"schafzucht_2":{"r":[[-0.7,-0.85,1.636,1.091]],"p":[[-0.835,0.81,0.92,0.97],[0.76,0.41,1.07,1.77]],"s":{"hirte":[[-0.08,0.7,0.0]]}},"schafzucht_3":{"r":[[-0.35,-0.92,2.121,1.152]],"p":[[-1.02,0.635,0.55,1.32],[-0.01,0.635,0.53,1.32],[1.02,0.635,0.55,1.32]],"s":{"hirte":[[0.5,0.65,0.0]]}},"hafen_1_yp":{"r":[[-0.75,-0.65,0.97,0.788]],"p":[],"s":{"boot":[[-1.1,3.4,0.0],[1.8,4.2,0.0]]}},"hafen_1_xp":{"r":[[-0.65,0.75,0.788,0.97]],"p":[],"s":{"boot":[[3.4,1.1,0.0],[4.2,-1.8,0.0]]}},"hafen_1_ym":{"r":[[0.75,0.65,0.97,0.788]],"p":[],"s":{"boot":[[1.1,-3.4,0.0],[-1.8,-4.2,0.0]]}},"hafen_1_xm":{"r":[[0.65,-0.75,0.788,0.97]],"p":[],"s":{"boot":[[-3.4,-1.1,0.0],[-4.2,1.8,0.0]]}},"hafen_2_yp":{"r":[[-0.55,-0.75,1.455,0.97],[1.0,-0.95,0.727,0.788]],"p":[],"s":{"boot":[[-1.4,3.6,0.0],[1.9,4.4,0.0]],"kogge":[[1.05,2.9,0.0]]}},"hafen_2_xp":{"r":[[-0.75,0.55,0.97,1.455],[-0.95,-1.0,0.788,0.727]],"p":[],"s":{"boot":[[3.6,1.4,0.0],[4.4,-1.9,0.0]],"kogge":[[2.9,-1.05,0.0]]}},"hafen_2_ym":{"r":[[0.55,0.75,1.455,0.97],[-1.0,0.95,0.727,0.788]],"p":[],"s":{"boot":[[1.4,-3.6,0.0],[-1.9,-4.4,0.0]],"kogge":[[-1.05,-2.9,0.0]]}},"hafen_2_xm":{"r":[[0.75,-0.55,0.97,1.455],[0.95,1.0,0.788,0.727]],"p":[],"s":{"boot":[[-3.6,-1.4,0.0],[-4.4,1.9,0.0]],"kogge":[[-2.9,1.05,0.0]]}},"hafen_3_yp":{"r":[[-0.45,-0.8,1.758,1.091]],"p":[],"s":{"boot":[[-1.5,3.8,0.0],[1.9,4.6,0.0],[2.6,3.4,0.0]],"kogge":[[1.2,3.1,0.0]]}},"hafen_3_xp":{"r":[[-0.8,0.45,1.091,1.758]],"p":[],"s":{"boot":[[3.8,1.5,0.0],[4.6,-1.9,0.0],[3.4,-2.6,0.0]],"kogge":[[3.1,-1.2,0.0]]}},"hafen_3_ym":{"r":[[0.45,0.8,1.758,1.091]],"p":[],"s":{"boot":[[1.5,-3.8,0.0],[-1.9,-4.6,0.0],[-2.6,-3.4,0.0]],"kogge":[[-1.2,-3.1,0.0]]}},"hafen_3_xm":{"r":[[0.8,-0.45,1.091,1.758]],"p":[],"s":{"boot":[[-3.8,-1.5,0.0],[-4.6,1.9,0.0],[-3.4,2.6,0.0]],"kogge":[[-3.1,1.2,0.0]]}},"baustelle_hof_1":{"r":[[-0.2,-0.32,1.455,1.152]],"p":[],"s":{"werk":[[-0.15,0.395,0.0],[0.737,-0.47,0.0]],"schild":[[-0.967,0.595,0.0]]}},"baustelle_hof_2":{"r":[[-0.2,-0.32,1.455,1.152]],"p":[],"s":{"werk":[[0.967,0.595,0.0],[0.05,0.375,0.0]],"schild":[[-0.967,0.595,0.0]]}},"baustelle_hof_3":{"r":[[-0.2,-0.32,1.455,1.152]],"p":[],"s":{"werk":[[0.737,0.545,0.0],[-0.55,0.615,0.0]],"schild":[[-0.967,0.595,0.0]]}},"baustelle_1":{"r":[[-0.5,-0.62,1.879,1.394]],"p":[],"s":{"werk":[[-0.45,0.216,0.0],[0.793,-0.77,0.0]],"schild":[[-1.479,0.551,0.0]]}},"baustelle_2":{"r":[[-0.5,-0.62,1.879,1.394]],"p":[],"s":{"werk":[[1.023,0.551,0.0],[-0.25,0.196,0.0]],"schild":[[-1.479,0.551,0.0]]}},"baustelle_3":{"r":[[-0.5,-0.62,1.879,1.394]],"p":[],"s":{"werk":[[0.793,0.501,0.0],[-0.85,0.436,0.0]],"schild":[[-1.479,0.551,0.0]]}},"schild":{"r":[],"p":[],"s":{"brett":[[0,0,19.1]]}}};
export const EIGEN_NAME = { halle: 'rittersaal', kaserne: 'unterkunft', schmiede: 'schmiede', stall: 'stall', holzfaeller: 'holzfaeller', steinbruch: 'steinbruch', markt: 'markt', kapelle: 'kapelle', hospiz: 'hospiz', schafzucht: 'schafzucht', felder: 'felder', wehr: 'wachturm', hafen: 'hafen' };
// Der Hafen gibt es je Richtung zum Wasser (plots.js, HARBOR_DIRS): hafen_<stufe>_<xp|xm|yp|ym>
export function eigenBase(id, L, p) { const nm = EIGEN_NAME[id]; return !nm || !L ? null : id === 'hafen' ? (p.water ? `hafen_${L}_${p.water}` : null) : `${nm}${p.size < 3 ? '_hof' : ''}_${L}`; }
// Der Platz als Blender-Bild (sonst zeichnet render.js ihn noch selbst)
// Stellen einer Blender-Szene ohne Gebäude dahinter (Baustellen, Bauschild): {r, p, s}
export function eigenStellen(name) { return EIGEN_PLATZ[name] || null; }
export function eigenPlatz(id, L, p) { const b = eigenBase(id, L, p); return b && EIGEN_PLATZ[b] && artKnown(`eigen_${b}`) ? EIGEN_PLATZ[b] : null; }
export const eigenPainted = (id, L, p) => !!eigenPlatz(id, L, p);
export function plotRects(id, L, p) {
  const c = p.size < 3, x = p.x, y = p.y;
  const pl = eigenPlatz(id, L, p);
  if (pl) {
    const r = pl.r.map(([dx, dy, wx, wy]) => [x + dx, y + dy, wx, wy]);
    for (const [dx, dy, wx, wy] of pl.p) r.push([x + dx, y + dy, wx, wy, true]);
    return r;
  }
  switch (id) {
    case 'halle': return [[x, y, 1.2 + L * 0.1, c ? 1.8 : [0, 2.2, 2.4, 2.6][L]]];
    case 'kaserne': return c ? [[x, y, 1.8, 1.0]] : [[x, y - 0.7, [0, 2.0, 2.4, 2.6][L], L === 3 ? 1.2 : 1.0], [x - 0.1, y + 0.75, 2.0, 1.1, true]];
    case 'schmiede': return L === 1 ? [[x, y, 1.1, 1.0], [x + 0.75, y - 0.1, 0.4, 0.4]] : [[x, y, c ? 1.4 : L === 2 ? 1.4 : 1.7, L === 2 ? 1.2 : 1.4]];
    case 'stall': return c ? [[x, y, 1.1 + L * 0.05, 1.8]] : [[x - 0.6, y, 1.1 + L * 0.05, [0, 2.0, 2.6, 2.8][L]], [x + 0.75, y + 0.1, 1.3, 2.6, true]];
    case 'holzfaeller': { const r = [[x - 0.4, y - 0.4, 1.0, 0.9], [x + 0.7, y + 0.42, 1.0, 0.62]]; if (L === 3) r.push([x + 0.7, y - 0.95, 0.9, 0.9]); return r; }
    case 'steinbruch': return [[x, y - 0.3, 2.0, 1.6]];
    case 'markt': {
      const r = [], n = c ? [0, 2, 2, 3][L] : [0, 2, 4, 6][L];
      for (let k = 0; k < n; k++) r.push(c ? [x - 0.5 + (k % 2) * 1.0, y - 0.4 + Math.floor(k / 2) * 1.0, 0.8, 0.6] : [x - 0.95 + (k % 3) * 0.95, y - 0.75 + Math.floor(k / 3) * 1.25, 0.8, 0.6]);
      if (!c && L >= 2) r.push([x + 1.05, y + 1.05, 0.6, 0.6]);
      return r;
    }
    case 'kapelle': return [[x, y, c ? Math.min(1.8, [0, 1.6, 2.0, 2.6][L]) : [0, 1.6, 2.0, 2.6][L], [0, 1.0, 1.0, 1.2][L]]];
    case 'hospiz': {
      const h = [null, [0.2, -0.3, 1.3, 1.1], [0.3, -0.2, 1.2, 2.0], [0.3, -0.2, 1.4, 2.3]][L];
      const r = [[x + (c ? 0 : h[0]), y + (c ? 0 : h[1]), h[2], c ? Math.min(1.8, h[3]) : h[3]]];
      if (!c && L >= 2) r.push([x - 1.0, y - 1.05, 0.6, 0.6]);
      return r;
    }
    case 'schafzucht': {
      const pa = pastureOf(L, p), r = [[x - 0.95, y - 1.0, L === 3 ? 1.0 : 0.85, L === 3 ? 0.9 : 0.75], [pa.x, pa.y, pa.w, pa.h, true]];
      if (L >= 2) r.push([x + 0.85, y - 1.05, 0.9, 0.8]);
      return r;
    }
    case 'felder': { const r = [L === 1 ? [x - 1.0, y - 1.0, 0.8, 0.7] : [x - 0.95, y - 1.0, 0.95, 0.8]]; if (L === 3) r.push([x + 1.05, y - 1.05, 0.75, 0.62]); return r; }
    case 'wehr': return [[x, y, 0.9, 0.9]];
    default: return [];
  }
}
// Weide einer Schafzucht auf ihrem Platz
export function pastureOf(L, p) { return pasturesOf(L, p)[0]; }
// Alle Pferche einer Schafzucht (ab Stufe 2 zwei, dann drei); die Herde verteilt sich darauf
export function pasturesOf(L, p) {
  const pl = eigenPlatz('schafzucht', L, p);
  if (pl && pl.p.length) return pl.p.map(([dx, dy, w, h]) => ({ x: p.x + dx, y: p.y + dy, w, h }));
  return [{ x: p.x + 0.35, y: p.y + 0.35, w: [0, 1.7, 2.0, 2.2][L], h: [0, 1.6, 1.9, 2.1][L] }];
}

// Mauern und Burggebäude neu eintragen (nach Ausbau, Laden, Schummeln)
export function refreshCastleBlock() {
  syncSeatSite();
  setPlayerWalls(G.world, G.s.castle.level >= 1, castleObstacles(), ringR(), outerR());
}

// Die Grafschaftsburg zeigt Stufe und Mauerring deiner Burg: world.js zeichnet und sperrt danach Mauern und Bergfried
// (eine Ruine ohne Mauerring, wie Ashcombe am Anfang)
export function syncSeatSite() {
  const s = seatSite();
  if (!s) return false;
  s.mpHome = 'ich';
  const lv = G.s.castle.level, R = ringR();
  if (s.castleLevel === lv && (s.ringR || 4) === R) return false;
  s.castleLevel = lv; s.ringR = R;
  rebuildStaticWalls(G.world);
  G.staticDirty = true;
  return true;
}

// Wie die Heimburg anfängt (Wahl beim Spielstart, im Mehrspieler für alle gleich): als Ruine wie Ashcombe, als
// Holzburg mit dem Nötigsten oder als ausgebaute Steinburg
export const START_CASTLES = {
  ruine: { name: 'Ruine', level: 0, plots: [], text: 'Für Hartgesottene: ein verfallener Burgstall. Alles baust du selbst auf, vom Holzfällerlager bis zum Bergfried.' },
  holzburg: { name: 'Holzburg', level: 1, plots: [['halle', 1], ['holzfaeller', 1], ['felder', 1]], text: 'Palisade und hölzerner Bergfried, dazu ein Rittersaal, ein Holzfällerlager und ein Acker.' },
  steinburg: { name: 'Steinburg', level: 2, plots: [['halle', 2], ['kaserne', 2], ['schmiede', 1], ['stall', 1], ['felder', 1]], text: 'Steinmauern und Bergfried, Rittersaal und Unterkunft auf Stufe 2, Schmiede, Stall und ein Acker.' },
};
export const START_IDS = Object.keys(START_CASTLES);
export function startCastleKind(k) { return START_CASTLES[k] ? k : 'holzburg'; }
// Die Heimburg auf den gewählten Stand bringen (Burgstufe, Turmburg, Gebäude auf ihren Plätzen)
export function applyStartCastle(kind) {
  const k = startCastleKind(kind), def = START_CASTLES[k], C = G.s.castle, s = castleSite();
  G.s.startCastle = k;
  C.level = def.level; C.type = 'turm'; C.plots = null; C.b = {};
  if (!s) return;
  const lay = plotLayout(s, 'turm'), plots = castlePlots();
  for (const [id, lv] of def.plots) { const i = freePlotFor(id, lay, plots); if (i >= 0) plots[i] = { id, lv }; }
}

// Mehrspieler-Start: Die Burg deiner Grafschaft wird deine Heimburg wie Ashcombe, im Stand, den der Gastgeber für alle
// gewählt hat (G.s.startCastle); die Grafschaft gehört dir. Zwei Wochen lang lassen dich Räuber und Heere in Ruhe.
export const SEAT_PEACE = 14;
export function grantSeat(s) {
  if (!s || !SHIRES[s.id] || s !== seatSite()) return false;
  const C = G.s.castle;
  applyStartCastle(G.s.startCastle);
  C.peaceUntil = G.s.day + SEAT_PEACE;
  claimShire(s.id, 'spieler', true);
  refreshCastleBlock();
  G.castleDirty = true;
  return true;
}
// Mehrspieler: Die Bauplätze aller Grafschaftsburgen gleich nach dem Erzeugen der Welt festlegen. Später ändern Bauten
// und Verfall die Sperrkarte, und jeder Teilnehmer käme zu anderer Zeit auf andere Plätze.
export function prepareSeatLayouts() {
  const W = G.world;
  if (!W) return;
  for (const s of W.sites) if (s.plotSeat) for (const t of TYPE_IDS) plotLayout(s, t);
}
// Mehrspieler: Stand deiner Burg für die anderen (mp.js): Stufe, Burgart, Gebäude [id, Stufe, abgebrannt] und
// Baustelle [id, Platz (−1: Bergfried), Stufe, fertig an Tag, Tage]
export function castleOut() {
  const C = G.s && G.s.castle, s = seatSite();
  if (!C || !s) return null;
  const c = C.construction;
  return {
    lv: C.level, ty: castleType(), p: castlePlots().map((q) => (q ? [q.id, q.lv, q.dmg ? 1 : 0] : 0)),
    c: c && (c.id === 'burg' || c.plot !== undefined) && c.id !== 'umbau' ? [c.id, c.id === 'burg' ? -1 : c.plot, c.level, c.done, c.days || 1] : null,
  };
}
// Die Burgen deiner Mitspieler, so wie sie sie ausgebaut haben (G.s.mpCastles, gemeinsamer Stand): Stufe und Mauerring
// für world.js, die Gebäude als Hindernis; gezeichnet werden sie in render.js wie die Burgen der Barone
export function peerCastle(s) { const b = s && s.mpHome === 'peer' && G.s.mpCastles && G.s.mpCastles[s.id]; return b || null; }
export function peerLayout(s, b) { return plotLayout(s, CASTLE_TYPES[b.ty] ? b.ty : 'turm'); }
export function applyPeerCastles() {
  const W = G.world, all = (G.s && G.s.mpCastles) || {};
  if (!W) return;
  const home = castleSite(), rects = [];
  let walls = false;
  for (const [seat, b] of Object.entries(all)) {
    const s = W.sites.find((x) => x.id === seat);
    if (!s || s === home || s.type !== 'burg' || !b) continue;
    s.mpHome = 'peer';
    // Burgen der Mitspieler sind Grafschaftsburgen: kleinere Ringe (R0, plots.js)
    const lv = Math.max(0, Math.min(3, b.lv | 0)), R = CASTLE_TYPES[b.ty] ? CASTLE_TYPES[b.ty].R0 : 4;
    if (s.castleLevel !== lv || (s.ringR || 4) !== R) { s.castleLevel = lv; s.ringR = R; walls = true; }
    const lay = peerLayout(s, b);
    (b.p || []).forEach((q, i) => { if (q && lay[i] && BUILDINGS[q[0]]) for (const [x, y, wx, wy, pen] of plotRects(q[0], q[1], lay[i])) rects.push({ x, y, wx, wy, pen: !!pen }); });
  }
  if (walls) rebuildStaticWalls(W);
  setPeerRects(W, rects);
  G.staticDirty = true;
}
// Spielstand aus der Zeit, als die Grafschaftsburg eine gehaltene Burg mit Kastellan war (holdings.js): umziehen
export function migrateSeat() {
  const s = seatSite();
  if (!s || !G.s.holdings || !G.s.holdings[s.id]) return false;
  const h = G.s.holdings[s.id];
  delete G.s.holdings[s.id];
  const c = h.castellan && G.s.companions.find((u) => u.id === h.castellan);
  if (c) { c.status = 'garnison'; c.seat = null; }
  if (!G.s.castle.plots) { G.s.startCastle = 'steinburg'; grantSeat(s); }
  return true;
}

export function levelName() { return BUILDINGS.burg.levels[G.s.castle.level].name; }

export function partyCap() { return 2 + bLevel('kaserne') * 2 + (G.s.castle.level >= 3 ? 2 : 0); }

export function cargoCap() { return 20 + bLevel('stall') * 20 + partyMembers().length * 4 + trossCap() + fuhrCap() + saumLast(); }
// Woher der Platz in der Ladung kommt (Reiter Ladung im Gefolge)
export function cargoCapTeile() {
  return [['Was du selbst und dein Pferd tragt', 20], ['Packtiere aus dem Stall der Burg', bLevel('stall') * 20], ['Gefährten im Feld (je 4)', partyMembers().length * 4],
    ['Tross der Truppen (je drei Mann einer mehr)', trossCap()], ['Karren und Wagen', fuhrCap()], ['Saumpferde und Maultiere', saumLast()]].filter(([, n]) => n > 0);
}
// Saumpferd und Maultier tragen Gepäck (ITEMS.last), wenn du oder ein Gefährte sie reitet
function saumLast() { return [G.s.player, ...partyMembers()].reduce((a, u) => a + ((u && u.eq && ITEMS[u.eq.pferd] && ITEMS[u.eq.pferd].last) || 0), 0); }
// Der Tross: Je drei Mann im Feld trägt einer mehr (Packpferde, Karren)
function trossCap() {
  const L = G.s.troops;
  if (!L || !L.length) return 0;
  const g = new Set(garrisonBanners().map((b) => b.id));
  let n = 0;
  for (const u of L) if (!u.probe && !u.dead && !g.has(u.banner)) n++;
  return Math.floor(n / 3);
}

export function haveMaterial(m) { return (G.s.castle.storage[m] || 0) + (G.s.cargo[m] || 0); }

// Was kostet der nächste Schritt? id: Gebäude (oder 'burg' für den Bergfried), i: Bauplatz
export function buildInfo(id, i = null) {
  const def = BUILDINGS[id];
  const res = { id, def, cur: 0, next: 1, lv: null, ok: false, reasons: [], plot: i };
  if (id === 'burg') res.cur = G.s.castle.level;
  else if (id === 'aussenring') {
    res.cur = G.s.castle.outer || 0;
    if (seatSite()) { res.reasons.push('Die Grafschaftsburg hat keinen Platz für einen zweiten Ring'); return res; }
  } else {
    const plots = castlePlots(), lay = castleLayout(), here = i !== null ? plots[i] : null;
    if (i === null || !lay[i]) { res.reasons.push('Kein Bauplatz'); return res; }
    if (here && here.id !== id) { res.reasons.push('Der Platz ist belegt'); return res; }
    res.cur = here ? here.lv : 0;
    if (OUTER_ONLY[id] && lay[i].inner) res.reasons.push('Braucht Land vor der Mauer');
    if (lay[i].harbor && id !== 'hafen') res.reasons.push('Der Platz am Ufer ist für den Hafen');
    if (id === 'hafen' && !lay[i].harbor) res.reasons.push('Der Hafen braucht den Platz am Ufer');
    if (!res.cur && !STACKABLE[id] && plots.some((q) => q && q.id === id)) res.reasons.push('Gibt es schon in deiner Burg');
    if (here && here.dmg) res.reasons.push('Erst ausbessern');
  }
  res.next = res.cur + 1;
  const lv = def.levels[res.next];
  res.lv = lv;
  if (!lv) { res.reasons.push('Höchste Stufe erreicht'); return res; }
  const c = G.s.castle.construction;
  if (c) res.reasons.push('Die Baumeister sind beschäftigt');
  if (id === 'aussenring' ? res.next > G.s.castle.level : id !== 'burg' && res.next > G.s.castle.level + 1) res.reasons.push(`Braucht zuerst ${BUILDINGS.burg.levels[Math.min(3, id === 'aussenring' ? res.next : res.next - 1)].name}`);
  if (lv.need) {
    if (lv.need.renown && G.s.renown < lv.need.renown) res.reasons.push(`Braucht ${lv.need.renown} Ruhm`);
    if (lv.need.allies && alliesCount() < lv.need.allies) res.reasons.push(`Braucht ${lv.need.allies} Verbündete`);
  }
  if (!payable(lv.cost)) res.reasons.push(lackText(lv.cost));
  // Kleine Kampagne: In der Lehrzeit wird gebaut, was die Geschichte gerade braucht (kampagne.js)
  const sperre = G.kampagneBauSperre ? G.kampagneBauSperre(id) : '';
  if (sperre) res.reasons.unshift(sperre);
  // W35: Liegen Feinde vor der Burg, baut niemand
  if (homeBesieged()) res.reasons.unshift(BELAGERT_NEIN);
  res.ok = res.reasons.length === 0;
  return res;
}
function payable(cost) { return Object.entries(cost).every(([k, v]) => (k === 'gold' ? G.s.gold : haveMaterial(k)) >= v); }
function lackText(cost) { const k = Object.keys(cost).find((m) => (m === 'gold' ? G.s.gold : haveMaterial(m)) < cost[m]); return `Zu wenig ${k === 'gold' ? 'Gold' : GOODS[k].name}`; }
function pay(cost) {
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'gold') { G.s.gold -= v; continue; }
    let need = v;
    const fromStore = Math.min(need, G.s.castle.storage[k] || 0);
    G.s.castle.storage[k] = (G.s.castle.storage[k] || 0) - fromStore;
    need -= fromStore;
    if (need > 0) G.s.cargo[k] -= need;
  }
}
function begin(con, label) {
  G.s.castle.construction = con;
  if (cheatOn('build')) { con.done = G.s.day; finishConstruction(); return true; }
  log(`Baubeginn: ${label}. Fertig an Tag ${con.done}.`, 'gold');
  G.castleDirty = true;
  return true;
}

export function startBuild(id, i = null) {
  const info = buildInfo(id, i);
  if (!info.ok) { log(info.reasons[0], 'bad'); return false; }
  pay(info.lv.cost);
  const con = { id, level: info.next, done: G.s.day + info.lv.days, days: info.lv.days };
  if (id !== 'burg' && id !== 'aussenring') con.plot = i;
  return begin(con, id === 'burg' || id === 'aussenring' ? info.lv.name : `${info.def.name} Stufe ${info.next}`);
}

// ---------------------------------------------------------------- Bauauftrag aus der Ferne (travels.js)
// Bist du fort, bringt ein Gefolgsmann den Auftrag heim und führt die Aufsicht. Bezahlt wird aus Kasse und Burglager,
// nicht aus deiner Ladung (die ist ja bei dir). Wer Sinn fürs Bauen hat (Wesen Grün und Blau) und Erfahrung mitbringt,
// treibt die Leute an. Sind die Baumeister noch beschäftigt, wartet der Auftrag und beginnt, sobald sie frei sind.
export function fernBauPlatz(id) {
  const plots = castlePlots(), lay = castleLayout();
  const ok = lay.filter((q) => !plots[q.i] && (id === 'hafen' ? q.harbor : !q.harbor) && !(OUTER_ONLY[id] && q.inner));
  const q = ok.find((o) => o.inner === !OUTER_ONLY[id]) || ok[0];
  return q ? q.i : null;
}
export function fernBauInfo(job) {
  const plots = castlePlots(), c = G.s.castle.construction;
  let e;
  if (job.repair) {
    const p = plots[job.plot], cost = p && p.id === job.id && p.dmg ? repairCost(job.plot) : null;
    e = { id: job.id, plot: job.plot, repair: true, cost: cost || {}, days: 1, label: `${BUILDINGS[job.id].name} ausbessern`, reasons: cost ? [] : ['Nichts auszubessern'] };
  } else {
    const info = buildInfo(job.id, job.plot), lv = info.lv, gross = job.id === 'burg' || job.id === 'aussenring';
    e = {
      id: job.id, plot: gross ? null : job.plot, level: info.next, cost: lv ? lv.cost : {}, days: lv ? lv.days : 0, max: !lv,
      label: gross ? (lv ? lv.name : info.def.name) : `${info.def.name} ${info.cur ? `Stufe ${info.next}` : 'neu bauen'}`,
      // Kasse und Ladung prüft die Reise selbst; beschäftigte Baumeister sind kein Hindernis, dann wartet der Auftrag
      reasons: info.reasons.filter((r) => r !== 'Die Baumeister sind beschäftigt' && !r.startsWith('Zu wenig')),
    };
  }
  if (c && (c.plot != null ? c.plot === e.plot : c.id === e.id)) e.reasons.unshift('Daran wird gerade gebaut');
  for (const [k, v] of Object.entries(e.cost)) if (k !== 'gold' && (G.s.castle.storage[k] || 0) < v) e.reasons.push(`Im Burglager fehlen ${v - (G.s.castle.storage[k] || 0)} ${GOODS[k].name}`);
  e.gold = e.cost.gold || 0;
  e.key = `${e.id}:${e.plot == null ? '' : e.plot}:${e.repair ? 1 : 0}`;
  e.ok = !e.reasons.length;
  return e;
}
// Was ein Gefolgsmann in Auftrag geben kann: Bergfried, äußerer Ring, Ausbau und Ausbessern, neue Gebäude
export function fernBauListe() {
  const out = [], plots = castlePlots(), lay = castleLayout();
  const add = (id, plot, repair = false) => { const e = fernBauInfo({ id, plot, repair }); if (!e.max) out.push(e); };
  add('burg', null);
  if (!seatSite()) add('aussenring', null);
  plots.forEach((p, i) => { if (p && lay[i]) add(p.id, i, !!p.dmg); });
  for (const id of Object.keys(BUILDINGS)) {
    if (id === 'burg' || id === 'aussenring' || (!STACKABLE[id] && plots.some((q) => q && q.id === id))) continue;
    const i = fernBauPlatz(id);
    if (i != null) add(id, i);
  }
  return out.sort((a, b) => b.ok - a.ok);
}
export function fernBauKey(key) { const [id, plot, rep] = String(key || '').split(':'); return BUILDINGS[id] ? { id, plot: plot === '' ? null : Number(plot), repair: rep === '1' } : null; }
// Bauzeit unter Aufsicht: Grün und Blau bauen schneller, jede Stufe Erfahrung ein wenig
export function fernBauTage(days, u) {
  if (!u || days <= 1) return days;
  const k = Math.max(0.65, Math.min(1, 1.2 - 0.3 * wesenWert(unitWesen(u), 'bauen') - 0.02 * Math.min(5, (u.level || 1) - 1)));
  return Math.max(1, Math.round(days * k));
}
export function fernBauStart(job, u) {
  const name = u ? u.name : 'Dein Bote', C = G.s.castle;
  if (C.construction) {
    const alt = C.bauWarten;
    C.bauWarten = { id: job.id, plot: job.plot, repair: !!job.repair, von: u ? u.id : null };
    log(`${name} bringt den Bauauftrag nach ${homeName()}. Die Baumeister sind noch beschäftigt; sobald sie frei sind, geht es los.${alt ? ' Der Auftrag, der bisher wartete, entfällt.' : ''}`);
    G.castleDirty = true;
    return 'wartet';
  }
  const e = fernBauInfo(job);
  if (e.gold > G.s.gold) e.reasons.push(`Es fehlen ${e.gold - G.s.gold} Gold`);
  if (e.reasons.length) { log(`${name} kann in ${homeName()} nicht bauen lassen: ${e.reasons[0]}.`, 'bad'); return false; }
  pay(e.cost);
  const days = e.repair ? 1 : fernBauTage(e.days, u);
  const con = e.repair ? { id: e.id, level: castlePlots()[e.plot].lv, plot: e.plot, repair: true, done: G.s.day + 1, days: 1 } : { id: e.id, level: e.level, done: G.s.day + days, days };
  if (!e.repair && e.plot != null) con.plot = e.plot;
  if (u) con.aufsicht = u.id;
  const schneller = e.days - days;
  return begin(con, `${e.label} (Aufsicht: ${name}${schneller > 0 ? `, ${schneller} ${schneller === 1 ? 'Tag' : 'Tage'} schneller` : ''})`);
}
// Ein wartender Auftrag beginnt, sobald die Baumeister frei sind
function fernBauWeiter() {
  const w = G.s.castle.bauWarten;
  if (!w || G.s.castle.construction) return;
  G.s.castle.bauWarten = null;
  fernBauStart(w, G.s.companions.find((x) => x.id === w.von) || null);
}

// Abgebrannt: Ausbessern kostet etwas Gold und Holz und einen Tag
export function repairCost(i) { const p = castlePlots()[i]; return p ? { gold: 20 + 25 * p.lv, holz: 6 * p.lv } : null; }
export function startRepair(i) {
  const p = castlePlots()[i];
  if (!p || !p.dmg) return false;
  if (homeBesieged()) { log(`${BELAGERT_NEIN}: Ausgebessert wird erst, wenn sie abziehen.`, 'bad'); return false; }
  if (G.s.castle.construction) { log('Die Baumeister sind beschäftigt.', 'bad'); return false; }
  const cost = repairCost(i);
  if (!payable(cost)) { log(lackText(cost), 'bad'); return false; }
  pay(cost);
  return begin({ id: p.id, level: p.lv, plot: i, repair: true, done: G.s.day + 1, days: 1 }, `${BUILDINGS[p.id].name} ausbessern`);
}

// Abreißen: Der Platz wird frei, das Gebäude ist fort (ohne Erstattung)
export function demolish(i) {
  const plots = castlePlots(), p = plots[i], c = G.s.castle.construction;
  if (!p) return false;
  if (homeBesieged()) { log(`${BELAGERT_NEIN}: Jetzt reißt niemand etwas ab.`, 'bad'); return false; }
  if (c && c.plot === i) { log('Hier wird gerade gebaut.', 'bad'); return false; }
  plots[i] = null;
  log(`${BUILDINGS[p.id].name} abgerissen. Der Bauplatz ist frei.`);
  if (p.id === 'schafzucht') refreshCastleHerd();
  refreshCastleBlock();
  G.castleDirty = true;
  return true;
}

// Burgart wechseln: neuer Mauerring, andere Plätze. Solange nur die Ruine steht, ist es bloß ein Plan.
export function typeChangeCost(type) {
  const L = G.s.castle.level;
  if (!L) return { gold: 0 };
  const big = CASTLE_TYPES[type].R > ringR();
  return { gold: 150 + L * (big ? 250 : 120), [L >= 2 ? 'stein' : 'holz']: (big ? 40 : 15) * L };
}
export function typeChangeDays(type) { return G.s.castle.level ? 1 + G.s.castle.level + (CASTLE_TYPES[type].R > ringR() ? 1 : 0) : 0; }
// Welche Gebäude passen nach dem Wechsel nicht mehr hin?
export function typeChangeLosses(type) {
  if (!castleSite()) return [];
  const plots = castlePlots(), lay = castleLayout(), nlay = plotLayout(castleSite(), type);
  const free = { in: nlay.filter((p) => p.inner).length, out: nlay.filter((p) => !p.inner).length };
  const lost = [];
  // Erst was nach draußen muss, dann der Rest, innen zuerst
  const list = plots.map((p, i) => ({ p, inner: lay[i].inner })).filter((e) => e.p);
  for (const e of list.filter((e) => OUTER_ONLY[e.p.id])) { if (free.out > 0) free.out--; else lost.push(e.p); }
  for (const e of list.filter((e) => !OUTER_ONLY[e.p.id])) {
    if (e.inner && free.in > 0) free.in--;
    else if (!e.inner && free.out > 0) free.out--;
    else if (free.in > 0) free.in--;
    else if (free.out > 0) free.out--;
    else lost.push(e.p);
  }
  return lost;
}
export function startTypeChange(type) {
  if (!CASTLE_TYPES[type] || type === castleType()) return false;
  if (homeBesieged()) { log(`${BELAGERT_NEIN}.`, 'bad'); return false; }
  if (G.s.castle.construction) { log('Die Baumeister sind beschäftigt.', 'bad'); return false; }
  const cost = typeChangeCost(type);
  if (!payable(cost)) { log(lackText(cost), 'bad'); return false; }
  pay(cost);
  if (!G.s.castle.level) { applyTypeChange(type); return true; }
  const days = typeChangeDays(type);
  return begin({ id: 'umbau', type, done: G.s.day + days, days }, `Umbau zur ${CASTLE_TYPES[type].name}`);
}
function applyTypeChange(type) {
  if (!castleSite()) return [];
  const C = G.s.castle, plots = castlePlots(), lay = castleLayout();
  const nlay = plotLayout(castleSite(), type), next = nlay.map(() => null);
  const lost = [];
  const place = (p, preferInner) => {
    const ok = nlay.filter((q) => !next[q.i] && !(OUTER_ONLY[p.id] && q.inner));
    const q = ok.find((o) => o.inner === preferInner) || ok[0];
    if (q) next[q.i] = p; else lost.push(p);
  };
  const list = plots.map((p, i) => ({ p, inner: lay[i].inner })).filter((e) => e.p);
  for (const e of list.filter((e) => OUTER_ONLY[e.p.id])) place(e.p, false);
  for (const e of list.filter((e) => !OUTER_ONLY[e.p.id])) place(e.p, e.inner);
  C.type = type; C.plots = next;
  log(`${homeName()} ist jetzt eine ${CASTLE_TYPES[type].name}.${lost.length ? ` Kein Platz mehr für: ${lost.map((p) => BUILDINGS[p.id].name).join(', ')}.` : ''}`, 'gold');
}

export function finishConstruction() {
  const c = G.s.castle.construction;
  if (!c || G.s.day < c.done) return;
  if (c.id === 'burg') {
    G.s.castle.level = c.level;
    log(`${homeName()} ist jetzt eine ${BUILDINGS.burg.levels[c.level].name}!`, 'gold');
    addRenown(5 * c.level);
    spawnPeasants();
    rebuildUnits();
  } else if (c.id === 'aussenring') {
    G.s.castle.outer = c.level;
    log(c.level === 1 ? `Die Palisade der Vorburg steht. Was zwischen den Ringen liegt, ist jetzt geschützt.` : `Der Festungsring steht: Steinmauer, Türme und Torhaus um die Vorburg.`, 'gold');
    addRenown(4 * c.level);
  } else if (c.id === 'umbau') {
    applyTypeChange(c.type);
    spawnPeasants();
    rebuildUnits();
    refreshCastleHerd();
  } else {
    const plots = castlePlots();
    if (c.repair) {
      if (plots[c.plot]) plots[c.plot].dmg = 0;
      log(`Ausgebessert: ${BUILDINGS[c.id].name}.`, 'good');
    } else {
      plots[c.plot] = { id: c.id, lv: c.level };
      log(`Fertiggestellt: ${BUILDINGS[c.id].name} Stufe ${c.level}.`, 'gold');
      addRenown(1);
      if (c.id === 'halle' && !G.s.castle.recruits.length) refreshRecruits();
    }
    if (c.id === 'schafzucht') refreshCastleHerd();
  }
  G.s.castle.construction = null;
  refreshCastleBlock();
  G.castleDirty = true;
  G.celebrate = { id: c.id, level: c.level, plot: c.plot, type: c.type, t0: G.time };
  fernBauWeiter();
}

// Vor der Mauer: Belagerer und Plünderer brennen Gebäude nieder (frac: Anteil). vorburg: true nur die Vorburg (der äußere
// Ring ist gefallen), 'alle' alles vor dem inneren Ring (die Burg ist gestürmt); innen: Anteil im inneren Hof
export function burnOuterPlots(frac, by, vorburg = false, innen = 0) {
  const plots = castlePlots(), lay = castleLayout(), hit = [], hitIn = [];
  for (let i = 0; i < plots.length; i++) {
    const p = plots[i], L = lay[i];
    if (!p || p.dmg || !L) continue;
    // In der Vorburg hinter dem äußeren Ring kommen die Belagerer erst heran, wenn der Ring gefallen ist (vorburg)
    const f = L.inner ? innen : vorburg === 'alle' ? frac : (vorburg ? !L.vorburg : L.vorburg && G.s.castle.outer) ? 0 : frac;
    if (!f || Math.random() >= f) continue;
    p.dmg = 1; (L.inner ? hitIn : hit).push(BUILDINGS[p.id] ? BUILDINGS[p.id].name : p.id);
  }
  const liste = (h) => { const cnt = {}; for (const n of h) cnt[n] = (cnt[n] || 0) + 1; return Object.entries(cnt).map(([n, k]) => (k > 1 ? `${k} × ${n}` : n)).join(', '); };
  if (hit.length) log(`Vor den Mauern gehen in Flammen auf: ${liste(hit)} (${by}). Bessere sie aus, sonst bleiben sie nutzlos.`, 'bad');
  if (hitIn.length) log(`Im Burghof wüten die Plünderer: ${liste(hitIn)} sind verwüstet (${by}). Bessere sie aus, sonst bleiben sie nutzlos.`, 'bad');
  if (hit.length || hitIn.length) {
    if (hit.includes(BUILDINGS.schafzucht.name) || hitIn.includes(BUILDINGS.schafzucht.name)) refreshCastleHerd();
    G.castleDirty = true;
  }
  return hit.length + hitIn.length;
}

// ---------------------------------------------------------------- Anwerben
export function refreshRecruits() {
  const hl = bLevel('halle');
  G.s.castle.recruits = [];
  if (!hl) return;
  const classes = ['bauer', 'knecht', 'schuetze', 'knecht', 'schuetze'];
  if (hl >= 2) classes.push('reisiger', 'reisiger');
  if (isAlly('waldleute')) classes.push('waldlaeufer', 'waldlaeufer');
  if (isAlly('franken')) classes.push('armbruster', 'armbruster');
  const n = 2 + hl;
  const lvMin = hl >= 3 ? 2 : 1;
  const lvMax = Math.min(7, 1 + hl + Math.floor(G.s.renown / 40));
  for (let k = 0; k < n; k++) {
    const cls = pick(classes);
    const nm = randomName();
    const level = randInt(lvMin, lvMax);
    const u = makeUnit({ kind: 'companion', cls, level, eq: { ...CLASSES[cls].start }, name: nm.name, female: nm.female, status: 'anwaerter' });
    u.cost = Math.round(CLASSES[cls].cost * (1 + (level - 1) * 0.35) * (isAlly('sachsen') ? 0.8 : 1));
    u.wage = CLASSES[cls].wage + (level - 1);
    G.s.castle.recruits.push(u);
  }
  G.s.castle.recruitDay = G.s.day;
}

export function hire(index) {
  const u = G.s.castle.recruits[index];
  if (!u) return;
  if (homeBesieged()) { log(`${BELAGERT_NEIN}: Jetzt meldet sich niemand.`, 'bad'); return; }
  if (G.s.gold < u.cost) { log('Nicht genug Gold.', 'bad'); return; }
  G.s.gold -= u.cost;
  G.s.castle.recruits.splice(index, 1);
  const inField = partyMembers().length < partyCap();
  u.status = inField ? 'party' : 'garnison';
  u.lauf = { ...(u.lauf || {}), seit: G.s.day };   // Lebenslauf: im Dienst seit
  G.s.companions.push(u);
  if (inField) placeNear(u, G.s.player.x, G.s.player.y, 1.5);
  log(`${u.name} (${CLASSES[u.cls].name}) steht jetzt in deinen Diensten${inField ? '' : ' und bleibt in der Garnison'}. Sold: ${u.wage} Gold am Tag.`, 'good');
  rebuildUnits();
}

export function setCompanionStatus(u, status) {
  if (status === 'party' && partyMembers().length >= partyCap()) { log(`Dein Gefolge ist voll (${partyCap()}). Baue die Unterkunft aus.`, 'bad'); return; }
  u.status = status;
  if (status === 'party') { u.dead = false; placeNear(u, G.s.player.x, G.s.player.y, 1.5); }
  rebuildUnits();
}

export function dismiss(u) {
  G.s.companions = G.s.companions.filter((c) => c !== u);
  for (const s of Object.values(u.eq)) if (s) G.s.inventory.push(s);
  log(`${u.name} verlässt deinen Dienst. Die Ausrüstung bleibt in deiner Truhe.`);
  rebuildUnits();
}

// ---------------------------------------------------------------- Kampfbonus und Verpflegung
// Innerhalb der eigenen Mauern (und am Tor) kämpfen du und dein Gefolge besser
export function castleBonusAt(x, y) {
  const s = castleSite();
  if (!s || Math.hypot(x - s.x, y - s.y) > ringR() + 2.5) return null;
  return CASTLE_BONUS[G.s.castle.level];
}

// Jeder Mund am Tisch braucht eine Ration am Tag: du und alle Gefährten
export function foodNeed() { return 1 + G.s.companions.length; }
// Brot backen: Die Burgküche schafft 6 Getreide am Tag, Zehntscheune und Mühle bei den Feldern mehr (Windmühle auf
// Stufe 3). Aus einem Getreide werden drei Brote.
export const BREAD_PER_GRAIN = 3;
export function bakeCap() { return 6 + bSum('felder', [0, 4, 8, 16]); }
function bakeToday() { return Math.max(0, Math.min(G.s.castle.storage.getreide || 0, bakeCap())); }
export function foodStock() { return FOOD_GOODS.reduce((a, g) => a + (G.s.castle.storage[g] || 0), 0); }

// Getreide gibt es nur zur Ernte im Herbst, dafür dreimal so viel (übers Jahr wie vorher)
export const FIELD_SEASON = [0, 0, 3, 0];

// ---------------------------------------------------------------- Werte
export function castleDefense() {
  let d = [5, 25, 55, 90][G.s.castle.level] + (G.s.castle.level ? CASTLE_TYPES[castleType()].def : 0) + bSum('wehr', [0, 15, 35, 60]) + shireDef() + [0, 20, 45][G.s.castle.outer || 0];
  for (const c of G.s.companions) if (c.status === 'garnison') d += (c.st.atk + c.st.def) * 1.5;
  if (isAlly('sachsen')) d += 20;
  if (isAlly('schotten')) d += 15;
  if (isAlly('kaiser')) d += 10;
  if (isAlly('welfen')) d += 15;
  if (isAlly('daenen')) d += 10;
  if (isAlly('kleinpolen')) d += 10;
  if (isAlly('grosspolen')) d += 10;
  if (isAlly('iren')) d += 10;
  for (const [f, v] of Object.entries(ALLY_DEFENSE)) if (isAlly(f)) d += v;
  if (homeGateClosed()) d += 10;
  // Räume im Bergfried (bergfried.js): Brunnen, Wachstube, Vorbau, Wehrgang
  if (G.keepDefense) d += G.keepDefense();
  return Math.round(d);
}

export function dailyBalance() {
  const lvl = G.s.castle.level, home = !!castleSite();
  // Pacht und Marktgeld der Heimburg (Ashcombe oder, im Mehrspieler, die Burg deiner Grafschaft)
  const income = home ? [
    // Pacht nach Abgaben und Fleiß deiner Pächter (stimmung.js; im Aufstand nichts)
    ['Pacht der Bauern', Math.round((20 + lvl * 15) * (G.leuteAbgabe ? G.leuteAbgabe('heim') : 1))],
    ['Marktgeld', homeGateClosed() ? 0 : [0, 15, 35, 60][bLevel('markt')]],
  ] : [];
  if (isAlly('gilde')) income.push(['Handelsanteile der Gilde', 15]);
  const mills = workingPlots('felder').filter((w) => w.lv >= 3).length;
  if (mills) income.push([mills > 1 ? `Mahlgeld der ${mills} Windmühlen` : 'Mahlgeld der Windmühle', 10 * mills]);
  // Eigene Grafschaften: Abgaben ihrer Orte, abzüglich dessen, was die Kastellane für ihre Burgen behalten
  for (const id of ownedShires()) income.push([`Abgaben ${SHIRES[id].name}`, holdingIncome(id)]);
  // Orte, die du als Lehen hältst (Erbe, Belehnung; haeuser.js)
  const lehenG = G.lehenEinkommen ? G.lehenEinkommen() : 0;
  if (lehenG) income.push(['Abgaben deiner Lehen', lehenG]);
  // Schreibstube im Bergfried: ein Zehntel mehr auf alle Einnahmen
  const scribe = G.keepIncome ? G.keepIncome() : 0;
  if (scribe) { const sum = income.reduce((a, [, v]) => a + v, 0); if (sum > 0) income.push(['Buchführung der Schreibstube', Math.round(sum * scribe)]); }
  // Die Reliquie in der Kapelle (reliquien.js)
  const pil = chapelPilgrims();
  if (pil) income.push(['Opfergeld der Pilger', pil]);
  // Ausgebaute Straßen in deinen Grafschaften (strassen.js): Wegegeld der Reisenden, Unterhalt
  const wege = wegeBilanz();
  if (wege.zoll) income.push(['Wegegeld', wege.zoll]);
  const costs = [];
  const wages = G.s.companions.reduce((a, c) => a + (c.wage || 0), 0);
  if (wages) costs.push(['Sold', wages]);
  // Sold der Truppen in deinen Bannern (banner.js), mit Verpflegung
  const tw = troopWages();
  if (tw) costs.push(['Sold der Truppen', tw]);
  // Karren und Wagen (fuhrpark.js): Futter für die Zugtiere, Lohn der Fuhrknechte
  const fu = fuhrFutter();
  if (fu) costs.push(['Futter und Fuhrknechte', fu]);
  // Meister und Gesellen in deinen Betrieben (betriebe.js)
  const bl = betriebLohn();
  if (bl) costs.push(['Löhne deiner Betriebe', bl]);
  if (wege.unterhalt) costs.push(['Unterhalt der Straßen', wege.unterhalt]);
  costs.push(...holdingCosts());
  // Solange Prinz Johns Vogt in Pontefract sitzt, will er seinen Anteil (nicht vom Herrn einer Grafschaft). Er wird
  // angeschrieben und einmal im Vierteljahr vom Steuereintreiber geholt (verkehr.js)
  const taxDay = home && !seatSite() && !isAlly('normannen') && !ownsHomeShire() ? 5 + lvl * 10 : 0;
  // Erträge aller arbeitenden Gebäude zusammen (mehrere Holzfäller liefern mehrfach); vor der Mauer ruht bei
  // einer Belagerung die Arbeit, Abgebranntes liefert nichts
  const season = seasonIndex();
  const prod = {
    holz: bSum('holzfaeller', [0, 6, 12, 18]),
    stein: bSum('steinbruch', [0, 4, 8, 12]),
    getreide: Math.round(bSum('felder', [0, 6, 12, 18]) * FIELD_SEASON[season]),
    wolle: bSum('schafzucht', [0, 4, 8, 12]),
    fleisch: bSum('schafzucht', [0, 0, 2, 4]),
    felle: bSum('schafzucht', [0, 0, 0, 1]),
    hering: bSum('hafen', [0, 4, 8, 12]),
  };
  if (season === 3) { prod.holz = Math.floor(prod.holz / 2); prod.stein = Math.floor(prod.stein / 2); prod.wolle = Math.floor(prod.wolle / 2); }
  // Das Herrenland bestellen die Pächter im Frondienst: mehr oder weniger nach Fron und Fleiß (stimmung.js)
  const fron = home && G.leuteWaren ? G.leuteWaren('heim') : 1;
  if (fron !== 1) for (const k of Object.keys(prod)) prod[k] = Math.round(prod[k] * fron);
  // Vorzüge eigener Grafschaften (Wolle aus dem West Riding, Caen-Stein …)
  for (const [g, n] of Object.entries(shireGoods())) prod[g] = (prod[g] || 0) + n;
  // Holz aus den Forsten eroberter Grafschaften (Vorgabe „Holz erzeugen“)
  for (const [g, n] of Object.entries(holdingGoods())) prod[g] = (prod[g] || 0) + n;
  // Verpflegung: was fehlt, kaufen die Knechte teuer zu
  // Vorratskeller im Bergfried: weniger verdirbt
  const need = Math.ceil(foodNeed() * (G.keepFood ? G.keepFood() : 1));
  const avail = foodStock() + Math.min((G.s.castle.storage.getreide || 0) + prod.getreide, bakeCap()) * BREAD_PER_GRAIN + prod.fleisch + prod.hering;
  const short = Math.max(0, need - avail);
  if (short) costs.push(['Zukauf von Nahrung', short * FOOD_PRICE]);
  return { income, costs, prod, food: { need, avail, short }, taxDay };
}

// ---------------------------------------------------------------- Tageswechsel
// Hafen ab Stufe 2: Ab und zu legt eine Handelskogge an, zahlt Hafengeld und liegt einen Tag am Kai (render.js malt
// sie dort). Belagert kommt keine.
const COG_FROM = ['Brügge', 'Bremen', 'Hamburg', 'Ribe', 'Bergen', 'Lübeck', 'Boston', 'La Rochelle', 'Bordeaux'];
export function harborCog() { const v = G.s.castle.cogVisit; return v && v.until > G.s.day ? v : null; }
function dailyHarbor() {
  const C = G.s.castle, w = workingPlots('hafen')[0];
  if (C.cogVisit && C.cogVisit.until <= G.s.day) { C.cogVisit = null; G.castleDirty = true; }
  if (!w || w.lv < 2 || homeBesieged() || C.cogVisit) return;
  if (Math.random() > (w.lv >= 3 ? 0.3 : 0.16)) return;
  const from = pick(COG_FROM), fee = w.lv >= 3 ? 70 : 40;
  C.cogVisit = { day: G.s.day, until: G.s.day + 1, from };
  G.s.gold += fee;
  log(`Eine Handelskogge aus ${from} legt an deinem Hafen an und zahlt ${fee} Gold Hafengeld.`, 'gold');
  G.castleDirty = true;
}

export function dailyCastle() {
  finishConstruction();
  const bal = dailyBalance();
  const inc = bal.income.reduce((a, [, v]) => a + v, 0);
  G.s.gold += inc;
  const fame = shireRenown();
  if (fame) addRenown(fame);
  const costOf = (name) => (bal.costs.find(([n]) => n === name) || [0, 0])[1];
  const wages = costOf('Sold'), tax = bal.taxDay;
  // Lohn der Burgvögte in eroberten Burgen ohne Kastellan
  const stewards = bal.costs.filter(([n]) => n.startsWith('Burgvogt')).reduce((a, [, v]) => a + v, 0);
  if (stewards) G.s.gold = Math.max(0, G.s.gold - stewards);
  // Futter der Zugtiere und Lohn der Fuhrknechte (fuhrpark.js)
  const fuhr = costOf('Futter und Fuhrknechte');
  if (fuhr) G.s.gold = Math.max(0, G.s.gold - fuhr);
  const betrLohn = costOf('Löhne deiner Betriebe');
  if (betrLohn) G.s.gold = Math.max(0, G.s.gold - betrLohn);
  // Straßen: Unterhalt; fehlt das Geld zu lange, verfallen sie. Fertige Bauten werden hier übergeben.
  const wegU = costOf('Unterhalt der Straßen');
  const wegPleite = wegU > 0 && G.s.gold < wegU;
  if (wegU) G.s.gold = Math.max(0, G.s.gold - wegU);
  dailyWege(wegPleite);
  // Abgaben an den Vogt: angeschrieben, bis sein Steuereintreiber kommt
  if (tax) G.s.taxOwed = (G.s.taxOwed || 0) + tax;
  else if (G.s.taxOwed) G.s.taxOwed = 0;
  if (wages) {
    if (G.s.gold >= wages) G.s.gold -= wages;
    else {
      G.s.gold = 0;
      const unpaid = G.s.companions.filter((c) => c.status !== 'verwundet');
      if (unpaid.length) {
        const u = pick(unpaid);
        G.s.companions = G.s.companions.filter((c) => c !== u);
        for (const s of Object.values(u.eq)) if (s) G.s.inventory.push(s);
        log(`Kein Sold! ${u.name} hat deinen Dienst verlassen.`, 'bad');
        rebuildUnits();
      }
    }
  }
  dailyHarbor();
  payTroopWages();
  dailyTroops();
  dailySupply();
  dailyRelics();
  for (const [k, v] of Object.entries(bal.prod)) if (v) G.s.castle.storage[k] = (G.s.castle.storage[k] || 0) + v;

  // Backen: Getreide allein macht nicht satt, erst als Brot (Burgküche, Zehntscheune, Windmühle)
  const baked = bakeToday();
  if (baked) { G.s.castle.storage.getreide -= baked; G.s.castle.storage.brot = (G.s.castle.storage.brot || 0) + baked * BREAD_PER_GRAIN; }
  // Verpflegung aus dem Burglager: Brot, Fleisch, Fisch; der Rest wird zugekauft
  let hungry = bal.food.need, eaten = 0;
  for (const g of FOOD_GOODS) {
    const k = Math.min(hungry, G.s.castle.storage[g] || 0);
    G.s.castle.storage[g] = (G.s.castle.storage[g] || 0) - k;
    hungry -= k; eaten += k;
  }
  let bought = 0;
  // Belagert: Kein Händler kommt durch, zukaufen geht nicht
  if (hungry > 0 && homeBesieged()) {
    log('Hunger in deinem Gefolge! Die Burg ist eingeschlossen, kein Händler kommt durch.', 'bad');
    for (const u of [G.s.player, ...partyMembers()]) u.hp = Math.max(1, Math.round(u.hp * 0.85));
  } else if (hungry > 0) {
    const cost = hungry * FOOD_PRICE;
    if (G.s.gold >= cost) { G.s.gold -= cost; bought = hungry; }
    else {
      G.s.gold = 0;
      log('Hunger in deinem Gefolge! Es fehlt an Brot und Fleisch. Alle sind geschwächt.', 'bad');
      for (const u of [G.s.player, ...partyMembers()]) u.hp = Math.max(1, Math.round(u.hp * 0.75));
    }
  }

  // Verwundete heilen: im Hospiz schneller
  const heal = (1 + bLevel('hospiz')) * (isAlly('kirche') ? 2 : 1);
  for (const c of G.s.companions) {
    if (c.status !== 'verwundet') continue;
    c.woundedDays -= heal;
    if (c.woundedDays <= 0) {
      c.status = 'garnison';
      c.dead = false;
      computeStats(c);
      c.hp = c.st.maxHp;
      log(`${c.name} ist genesen und wartet in der Garnison.`, 'good');
    }
  }
  // Übung der Garnison
  const train = [0, 6, 12, 18][bLevel('kaserne')];
  if (train) for (const c of G.s.companions) if (c.status === 'garnison') grantXp(c, train);

  // Kapelle und Kirche
  const kap = bLevel('kapelle');
  if (kap >= 3) addRenown(1);
  else if (kap >= 1 && G.s.day % 3 === 0) addRenown(1);
  if (kap >= 2 && G.s.day % 2 === 0) changeRep('kirche', 1);
  if (isAlly('kirche') && G.s.day % 2 === 0) addRenown(1);

  if (bLevel('halle') && G.s.day - G.s.castle.recruitDay >= 2) refreshRecruits();
  checkRaid();

  const parts = [`+${inc} Gold`];
  if (tax) parts.push(`${tax} Abgaben angeschrieben (offen ${G.s.taxOwed})`);
  if (wages) parts.push(`−${wages} Sold`);
  if (stewards) parts.push(`−${stewards} Burgvögte`);
  for (const [k, v] of Object.entries(bal.prod)) if (v) parts.push(`+${v} ${GOODS[k].name}`);
  parts.push(`${eaten + bought} Rationen gegessen${bought ? ` (${bought} zugekauft)` : ''}`);
  log(`Tag ${G.s.day} in ${homeName()}: ${parts.join(', ')}.`);
}

function checkRaid() {
  if (G.s.day < 5 || G.s.day < (G.s.castle.peaceUntil || 0) || !castleSite()) return;
  // Kleine Kampagne (F21): Ashcombe belagert und überfällt außer Johann niemand (kampagne.js)
  if (G.kampagneHeimFrieden && G.kampagneHeimFrieden()) return;
  const threats = [];
  // Kleine Kampagne (kampagne.js): In der Lehrzeit bis zum Zug nach Nottingham belagert noch kein Heer die Burg
  const lehrzeit = !!(G.kampagneSchutz && G.kampagneSchutz());
  // Feindliche Fraktionen mit Heeren belagern die Burg. Ab −60 (sehr feindlich) kommen sie öfter.
  for (const [f, by, army] of [['normannen', 'Normannische Truppen', 'heer_john'], ['sachsen', 'Sächsische Aufgebote', 'heer_richard']]) {
    if (!isHostileFaction(f) || lehrzeit) continue;
    threats.push({ by, str: tagStaerke(40, 300), chance: G.s.rep[f] <= -60 ? 0.35 : 0.2, army });
  }
  if (isHostileFaction('waldleute')) threats.push({ by: 'Waldleute', str: tagStaerke(25, 200), chance: 0.15 });
  threats.push({ by: 'Raubgesindel', str: tagStaerke(12, 160), chance: 0.07 });
  for (const t of threats) {
    if (Math.random() >= t.chance) continue;
    const home = castleSite(), p = G.s.player;
    // Im Mehrspieler rechnet der Gastgeber jede Belagerung; ein Gast bittet ihn darum (mpwelt.js), alle sehen sie
    const guest = !!(G.mp && G.mp.role === 'guest'), scale = Math.min(0.8, 0.35 + G.s.day * 0.02);
    if (t.army && !G.siege && !G.battle && G.s.day - (G.s.lastHomeSiege ?? -99) >= 3 && Math.hypot(home.x - p.x, home.y - p.y) < 100 * MAP_K
      && (guest ? !!G.mpHomeSiege && G.mpHomeSiege(home, t, scale) : startSiege(home, t.army, scale))) { G.s.lastHomeSiege = G.s.day; break; }
    const def = castleDefense();
    const strength = Math.round(t.str * rand(0.8, 1.2));
    if (def >= strength) {
      log(`${t.by} haben ${homeName()} angegriffen. Die Besatzung hat sie zurückgeschlagen (Verteidigung ${def} gegen ${strength}).`, 'good');
      addRenown(2);
      for (const c of G.s.companions) if (c.status === 'garnison') grantXp(c, 15);
    } else {
      const lostGold = Math.floor(G.s.gold * 0.15 * (G.keepPlunder ? G.keepPlunder() : 1));
      G.s.gold -= lostGold;
      const lost = [];
      for (const g of GOOD_IDS) {
        const n = Math.floor((G.s.castle.storage[g] || 0) * 0.3);
        if (n > 0) { G.s.castle.storage[g] -= n; lost.push(`${n} ${GOODS[g].name}`); }
      }
      log(`${t.by} haben ${homeName()} überfallen (Verteidigung ${def} gegen ${strength})! Verloren: ${lostGold} Gold${lost.length ? ', ' + lost.join(', ') : ''}. Wachtürme und Garnison schützen.`, 'bad');
      burnOuterPlots(0.2, t.by);
    }
    break;
  }
}

// Ware zwischen Ladung und Lager verschieben
export function storeCargo(good, n) {
  const k = Math.min(n, G.s.cargo[good] || 0);
  G.s.cargo[good] -= k;
  G.s.castle.storage[good] = (G.s.castle.storage[good] || 0) + k;
}

export function loadCargo(good, n) {
  const free = cargoCap() - cargoUsed();
  const k = Math.min(n, G.s.castle.storage[good] || 0, free);
  G.s.castle.storage[good] -= k;
  G.s.cargo[good] = (G.s.cargo[good] || 0) + k;
}
