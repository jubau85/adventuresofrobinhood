// Belagerungen: Ein Heer zieht vor eine Burg oder Stadt der Gegenseite, schlägt ein Lager auf und schließt sie ein.
// Eine Belagerung dauert Tage bis Wochen (belagerung.js führt Buch über Vorräte, Wasser, Seuche, Moral, Mauern und
// Werke): Bliden zermürben die Mauer, Stollen bringen sie zum Einsturz, Ramme, Turm und Leitern öffnen einen Weg
// für den Sturm. Gestürmt wird nur mit deutlicher Übermacht, denn hinter der Mauer wiegt ein Verteidiger zwei bis drei
// Angreifer auf. Meist entscheiden Hunger, Durst, Seuche, ein Entsatzheer oder die Verhandlung. Burgen mit zwei
// Ringen fallen Ring um Ring; zuletzt hält sich die Besatzung im Bergfried. Getroffene Häuser brennen; danach bauen
// die Bewohner wieder auf, und die Toten werden begraben.

import { G, log, homeName, playerColor, tagStaerke, ortBelagert } from './state.js';
import { GROUP_TYPES, FACTIONS, GOODS, T, dirText, MAP_K, DAY_LEN, FOOD_PRICE } from './data.js';
import { rationsNeeded, takeRations } from './reliquien.js';
import { rand, pick, randInt, clamp } from './rng.js';
import { changeRep, addRenown, isHostileFaction, isAlly, parteiLeute } from './politics.js';
import { cargoFree, addCargo } from './economy.js';
import { spawnGroup, rebuildUnits, inCombat, makeNpc, partyMembers, humanDist, placeNear, laufFeld } from './units.js';
import { isWalkable, landAt, findPath, wallRing, palisadeBand, nearestWalkable, ringCrossings, cityInside, castleShape, castleYard, castleExtent } from './world.js';
import { villageHouses, castleDefense, bSum, burnOuterPlots, castleSite, peerCastle } from './castle.js';
import { ringR, outerR } from './plots.js';
import { herrWesen, herrKasse } from './lehen.js';
import { herrById } from './herren.js';
import { burgHerr } from './herrpolitik.js';
import { sfxAt } from './audio.js';
import { isHeld, isOwnSite, holdingOf, conquer, holdingSiegeOver, holdingHolds, castellanOf } from './holdings.js';
import { seatSiegeOver } from './war.js';
import { SHIRES } from './shires.js';
import { humanOwnerColor, humanOwnerSeat } from './mpwelt.js';
import { cmdSiegeOver, cmdWesen } from './heerfuehrer.js';
import { wesenAus, unitWesen } from './wesen.js';
import { troopList, troopGone, garrisonTroops, startBannerBattle, bannerList, inBurg } from './banner.js';
import { hasRoom } from './bergfried.js';
import {
  newLedger, ledgerDay, stormAbstract, stormRatio, stormFactor, bestEntry, activeRing, activeKind, yieldChance, bribeChance,
  bribePrice, sallyResult, reliefBattle, blNews, canBuildWork, startWork, wallWear, SIEGE_WORKS, MAUER_NAME, ENTRY_NAME, foodDays,
  defStock, useDefStock, goodName, werkeTag, koenigLedger,
} from './belagerung.js';

// Welches Heer zieht gegen welche Fraktion, je nach Landesteil
const ATTACKER = {
  normannen: { en: 'heer_richard', wa: 'heer_richard', nd: 'heer_philipp', fr: 'heer_philipp', fl: 'heer_philipp', aq: 'heer_philipp', ok: 'heer_philipp', ir: 'heer_iren' },
  sachsen: { en: 'heer_john', wa: 'heer_john' },
  franken: { fr: 'heer_normandie', fl: 'heer_normandie', nd: 'heer_normandie', aq: 'heer_normandie', ok: 'heer_normandie' },
  // Die anglonormannischen Herren in Irland greifen nach den Ländern der gälischen Könige
  iren: { ir: 'heer_john' },
  // Im Reich: Staufer gegen Welfen; die Dänen bedroht der Kaiser
  kaiser: { de: 'heer_welfen', it: 'heer_lombarden' },
  welfen: { de: 'heer_kaiser' },
  daenen: { dk: 'heer_kaiser' },
  kleinpolen: { pl: 'heer_grosspolen' },
  grosspolen: { pl: 'heer_kleinpolen' },
  // Die neuen Länder: wer wen bedroht
  holland: { nl: 'heer_brabant' }, brabant: { nl: 'heer_holland' }, schweden: { se: 'heer_daenen' }, norweger: { no: 'heer_daenen' },
  babenberger: { at: 'heer_ungarn' }, ungarn: { hu: 'heer_babenberger' }, zaehringer: { ch: 'heer_savoyen' }, savoyen: { ch: 'heer_zaehringer' },
  lombarden: { it: 'heer_kaiser' }, venedig: { it: 'heer_ungarn', hu: 'heer_ungarn' }, sizilien: { si: 'heer_kaiser' },
  kastilien: { ka: 'heer_almohaden' }, leon: { le: 'heer_kastilien' }, aragon: { ar: 'heer_navarra' }, navarra: { na: 'heer_kastilien' },
  portugal: { pt: 'heer_almohaden' }, almohaden: { an: 'heer_kastilien' },
};
export const DEFENDER_NPC = { normannen: ['soldat', 'armbrust'], sachsen: ['freisasse', 'sachs_bogen'], franken: ['sergent', 'arbaletrier'], schotten: ['freisasse', 'sachs_bogen'], iren: ['freisasse', 'waldmann'], kaiser: ['reichsknecht', 'armbrust'], welfen: ['reichsknecht', 'armbrust'], daenen: ['daene', 'daene_bogen'] , kleinpolen: ['woj', 'polen_bogen'], grosspolen: ['woj', 'polen_bogen'], balten: ['pruzze', 'pruzze_bogen'] , holland: ['holl_knecht', 'holl_armbrust'], brabant: ['brabanzone', 'brab_armbrust'], schweden: ['schwede', 'schwede_bogen'], norweger: ['birkebeiner', 'birke_bogen'], babenberger: ['oest_knecht', 'oest_armbrust'], ungarn: ['ungar_reiter', 'ungar_bogen'], zaehringer: ['zaehr_knecht', 'zaehr_armbrust'], savoyen: ['sav_knecht', 'sav_armbrust'], lombarden: ['lomb_miliz', 'lomb_armbrust'], venedig: ['ven_soeldner', 'ven_armbrust'], sizilien: ['sizil_knecht', 'sarazene_bogen'], kastilien: ['kast_peon', 'kast_ballestero'], leon: ['leon_peon', 'leon_ballestero'], aragon: ['almogavar', 'arag_ballestero'], navarra: ['nav_krieger', 'nav_armbrust'], portugal: ['port_peao', 'port_besteiro'], almohaden: ['almohade', 'almohade_bogen'] };

// So weit muss ein Mensch weg sein, damit die Belagerung nur noch gerechnet wird
const SIEGE_FAR = 95;

// ---------------------------------------------------------------- Schäden und Reparatur
export function siteBuildings(siteId) { return G.world.buildings.filter((b) => b.site === siteId && b.kind === 'house' && !(b.cons < 1)); }

export function damageBuilding(b, amount) {
  if (!b) return;
  b.dmg = Math.min(1, (b.dmg || 0) + amount);
  b.fire = G.time + rand(30, 60);
  G.s.damage[b.idx] = b.dmg;
}

export function repairBuilding(b, amount) {
  if (!b || !b.dmg) return;
  b.dmg = Math.max(0, b.dmg - amount);
  if (b.dmg <= 0.001) { b.dmg = 0; delete G.s.damage[b.idx]; } else G.s.damage[b.idx] = b.dmg;
}

// Schlüssel „v3“ meint Haus 3 der eigenen Burgsiedlung, Zahlen meinen Gebäude der Welt
function buildingByKey(k) {
  if (typeof k === 'string' && k[0] === 'v') {
    const home = G.world.sites.find((s) => s.type === 'spieler');
    const b = home && home.villageSpots && home.villageSpots[Number(k.slice(1))];
    if (b) b.idx = k;
    return b;
  }
  return G.world.buildings[k];
}

// Gespeicherte Schäden auf die frisch erzeugte Welt übertragen
export function applyDamage() {
  if (!G.s.damage) G.s.damage = {};
  for (const [i, d] of Object.entries(G.s.damage)) { const b = buildingByKey(i); if (b) b.dmg = d; else if (i[0] !== 'v') delete G.s.damage[i]; }
  if (!G.s.walls) G.s.walls = {};
  G.world.afterBlock = applyWallState;
  applyWallState();
}

// Jeden Tag bauen die Leute weiter, auch wenn du nicht hinsiehst
// In verödeten Orten repariert niemand, ausgebrannte Häuser stürzen ein (dynamics.js)
export function dailyRepairs() {
  for (const k of Object.keys(G.s.damage || {})) {
    const b = buildingByKey(k);
    if (!b) { delete G.s.damage[k]; continue; }
    if (typeof b.idx === 'number') {
      const s = G.world.sites.find((x) => x.id === b.site);
      if ((s && (G.s.blight[s.id] || 0) > G.s.day) || b.dmg >= 0.9) continue;
      // F8: Solange der Feind vor dem Ort liegt, bleibt die Brandstelle, wie sie ist
      if (s && ortBelagert(s)) continue;
    } else if (G.siege && G.siege.site && G.siege.site.type === 'spieler') continue;
    repairBuilding(b, 0.22);
  }
  // Breschen: zwei Tage liegt der Schutt, dann wird die Lücke vermauert und das Gerüst steht noch eine Weile
  // (Schlüssel „ort/a“: der äußere Ring deiner Burg)
  const W = G.world;
  for (const [id, st] of Object.entries(G.s.walls || {})) {
    if (G.siege && G.siege.site && G.siege.site.id === id.split('/')[0]) continue;
    if (st.open) {
      if (G.s.day - (st.since ?? G.s.day) < 2) continue;
      st.open = false; st.dmg = 0.75;
      for (const [x, y] of st.tiles) W.block[y * W.N + x] = 1;
      continue;
    }
    st.dmg -= 0.25;
    if (st.dmg <= 0) delete G.s.walls[id];
  }
}

// ---------------------------------------------------------------- Tote zählen
export function nearestCemeterySite(x, y, maxD = 50) {
  let best = null, bd = maxD;
  for (const s of G.world.sites) {
    if (!s.cemetery) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

export function countDead(u) {
  const s = nearestCemeterySite(u.x, u.y);
  if (!s) return;
  const pd = G.s.pendingDead || (G.s.pendingDead = {});
  pd[s.id] = (pd[s.id] || 0) + 1;
  (G.s.deadDay || (G.s.deadDay = {}))[s.id] = G.s.day;
}

// ---------------------------------------------------------------- Belagerung beginnen
// Belagerungen beginnen die Heerführer (heerfuehrer.js). maybeSiege bleibt für Tests und ältere Abläufe.
export function maybeSiege() {
  if (G.s.day < 5 || G.siege || G.battle || inCombat()) return;
  if (Math.random() < 0.3) startSiege();
}

// Liegt ein Feld an der Straße? (Das Lager der Belagerer soll den Weg zum Tor nicht versperren, F4)
function nahStrasse(W, x, y, r) {
  const N = W.N, cx = Math.floor(x), cy = Math.floor(y);
  for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
    if (i >= 0 && j >= 0 && i < N && j < N && (W.tiles[j * N + i] === T.ROAD || W.tiles[j * N + i] === T.BRIDGE)) return true;
  }
  return false;
}
// F15: Liegt zwischen zwei Punkten offenes Wasser (Fluss, See)? Auch ein zugefrorener Fluss zählt, er taut wieder auf.
function wasserDazwischen(ax, ay, bx, by) {
  const W = G.world, N = W.N, d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d * 2));
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(ax + ((bx - ax) * k) / n), y = Math.floor(ay + ((by - ay) * k) / n);
    if (x >= 0 && y >= 0 && x < N && y < N && W.tiles[y * N + x] === T.WATER) return true;
  }
  return false;
}
// F15: Kommt man vom Lager geradewegs an die Mauer, ohne über einen Fluss zu müssen? (Nottingham liegt am Trent: Ein
// Lager am Südufer sah die Burg, aber die Stürmer kamen nie hinüber.) Geprüft wird bis kurz vor den äußersten Ring.
function lagerAnLand(target, x, y) {
  const d = Math.hypot(target.x - x, target.y - y), rand0 = Math.max(2, (isHome(target) ? outerR() || ringR() : target.ringR || 4) + 1);
  if (d <= rand0) return true;
  const f = (d - rand0) / d;
  return !wasserDazwischen(x, y, x + (target.x - x) * f, y + (target.y - y) * f);
}
// Lager vor dem Ort, bevorzugt auf der Seite der Straße zum Tor, aber neben der Straße (nicht im Torweg), und der Weg dorthin
function findCamp(target, fest = null) {
  const W = G.world;
  let camp = null, from = null, path = null;
  for (let tries = 0; tries < 8 && !path; tries++) {
    camp = fest ? { x: fest.x, y: fest.y } : null; from = null;
    let notfall = null;
    for (let k = 0; k < 40 && !camp; k++) {
      const a = Math.PI * 0.5 + rand(-1.1, 1.1) + (tries % 2 ? Math.PI : 0) + (tries >= 4 ? rand(-1.6, 1.6) : 0), r = campDist(target) + rand(0, 3);
      const x = target.x + Math.cos(a) * r, y = target.y + Math.sin(a) * r;
      if (!isWalkable(W, x, y) || landAt(W, x, y) !== target.land || (tries < 7 && !lagerAnLand(target, x, y))) continue;
      if (!nahStrasse(W, x, y, 3)) camp = { x, y };
      else if (!notfall) notfall = { x, y };
    }
    if (!camp) camp = notfall;
    if (!camp) continue;
    for (let k = 0; k < 60 && !from; k++) {
      const a = Math.atan2(camp.y - target.y, camp.x - target.x) + rand(-0.5, 0.5) * (1 + k / 15), r = 22 + (k % 20) * 0.6;
      const x = camp.x + Math.cos(a) * r, y = camp.y + Math.sin(a) * r;
      if (isWalkable(W, x, y) && landAt(W, x, y) === target.land && Math.hypot(x - target.x, y - target.y) > campDist(target) + 6 && (k > 40 || !wasserDazwischen(x, y, camp.x, camp.y))) from = { x, y };
    }
    if (from) path = findPath(W, from.x, from.y, camp.x, camp.y, 80000);
    // Liegt der Anmarschpunkt jenseits eines Flusses, wäre der Weg ein weiter Umweg über die nächste Brücke: andere Seite
    // versuchen (beim letzten Versuch wird jeder Weg genommen)
    if (path && tries < 7) {
      let l = 0, px = from.x, py = from.y;
      for (const q of path) { l += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y; }
      if (l > Math.hypot(camp.x - from.x, camp.y - from.y) * 2 + 12) path = null;
    }
  }
  return path ? { camp, from, path } : null;
}
// Abstand des Lagers: außerhalb der Bogenschussweite vom äußersten Ring
function campDist(s) {
  if (isHome(s)) return (outerR() || ringR()) + 9;
  return (s.clear || 7) + 6;
}

// Lagerplatz vor einer Burg (W3): Dort beginnst du eine Belagerung von außen, ohne erst hineinzugehen. Ein fester
// Vorschlag je Burg (außerhalb der Bogenschussweite, auf festem Boden, abseits der Straße); im Band ringsum darfst du
// das Lager auch selbst aufschlagen, wo es dir passt.
const LAGER_BAND = 10;
let lagerWelt = null;
const lagerCache = new Map();
export function lagerPunkt(s) {
  const W = G.world;
  if (lagerWelt !== W) { lagerWelt = W; lagerCache.clear(); }
  const alt = lagerCache.get(s.id);
  if (alt !== undefined && (!alt || isWalkable(W, alt.x, alt.y))) return alt;
  const r = campDist(s) + 1.5;
  let pt = null, notfall = null;
  // Von Süden aus (dorthin blickt die Kamera) abwechselnd links und rechts herum
  for (let k = 0; k < 48 && !pt; k++) {
    const a = Math.PI * 0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 24);
    const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
    if (!isWalkable(W, x, y) || landAt(W, x, y) !== s.land || !lagerAnLand(s, x, y)) continue;
    if (!nahStrasse(W, x, y, 3)) pt = { x, y };
    else if (!notfall) notfall = { x, y };
  }
  pt = pt || notfall;
  lagerCache.set(s.id, pt);
  return pt;
}
// Steht (x, y) im Band, in dem ein Lager vor s liegen darf?
export function imLagerBand(s, x, y) {
  const d = Math.hypot(x - s.x, y - s.y), r = campDist(s);
  return d >= r - 1 && d <= r + LAGER_BAND && isWalkable(G.world, x, y) && landAt(G.world, x, y) === s.land;
}

// opts.makeUnits(pos): eigene Truppen statt der üblichen des Heeres (dein Aufgebot, holdings.js); opts.lead: du führst
// opts.camp: das Lager steht genau dort (Lagerplatz, W3)
// opts.koenig: Belagerung der kleinen Kampagne (kampagne.js): Das Heer des Königs bringt Bliden und Tross mit, zieht
// nicht ab, und die schwache Besatzung hält nicht lange (belagerung.js koenigLedger)
export function startSiege(target = null, armyType = null, scale = null, opts = {}) {
  if (G.siege) return false;
  // Kleine Kampagne (F21): Ashcombe belagert nur Johann (kampagne.js kgJohannStart)
  if (target && target === castleSite() && !opts.kampagne && G.kampagneHeimFrieden && G.kampagneHeimFrieden()) return false;
  const W = G.world, p = G.s.player, land = landAt(W, p.x, p.y);
  if (!target) {
    // Grafschaftsburgen belagern die Heere im Krieg (war.js); hier geht es um Städte, Hallen und Märkte
    const cand = W.sites.filter((s) => ['burg', 'stadt', 'halle', 'markt'].includes(s.type) && !SHIRES[s.id] && s.land === land && !isHeld(s) && !(G.s.abandoned && (G.s.abandoned[s.id] || 0) > G.s.day) && ATTACKER[s.faction] && ATTACKER[s.faction][s.realm]
      && Math.hypot(s.x - p.x, s.y - p.y) > 18 && Math.hypot(s.x - p.x, s.y - p.y) < 85 * MAP_K);
    if (!cand.length) return false;
    target = pick(cand);
    armyType = ATTACKER[target.faction][target.realm];
  }
  const fc = findCamp(target, opts.camp && imLagerBand(target, opts.camp.x, opts.camp.y) ? opts.camp : null);
  if (!fc) return false;
  const { camp, from, path } = fc;
  const sz = scale ?? ((G.fpsAvg || 60) >= 40 ? 0.8 : 0.6);
  const army = opts.makeUnits ? spawnGroup(armyType, { pos: from, membersUnits: opts.makeUnits(from) }) : spawnGroup(armyType, { pos: from, scale: sz });
  if (!army) return false;
  army.siege = true; army.path = path; army.pathI = 0; army.wait = 0;
  G.siege = makeSiegeObj(target, army, camp, opts);
  rebuildUnits();
  // Das Heer des Königs liegt schon vor der Burg: kein langer Anmarsch, die Bliden stehen gleich
  if (opts.koenig) { lagerSofort(G.siege); return true; }
  if (opts.lead) return true;
  const own = isHome(target);
  const where = dirText(p, target);
  if (isHeld(target)) { log(`${GROUP_TYPES[armyType].nom} zieht gegen deine Burg ${target.name} (${where})! Die frühere Herrschaft will sie zurück. Eile hin und hilf der Besatzung, durch die Pforte am Tor kommst du hinein.`, 'bad'); return true; }
  log(own ? `${GROUP_TYPES[armyType].nom} zieht gegen ${homeName()} (${where})! Sobald das Heer da ist, schließen sich die Tore und die Garnison bezieht Stellung. Eine Belagerung dauert Tage: Sieh nach den Vorräten, rufe Verbündete und komm mit deinen Bannern zum Entsatz.` : `Ein Bote meldet: ${GROUP_TYPES[armyType].nom} zieht vor ${target.name} (${where}) und will die ${target.type === 'burg' ? 'Burg' : 'Stadt'} belagern! Auf der Karte ist der Ort markiert. Im Feldlager oder in ${target.name} kannst du dich einer Seite anschließen.`, 'bad');
  return true;
}
function makeSiegeObj(target, army, camp, opts = {}) {
  const ang = Math.atan2(target.y - camp.y, target.x - camp.x);
  // Bis zu drei Bliden in einer Reihe vor dem Lager (die erste ist sg.tre, wie der Mehrspieler sie kennt)
  const tres = [0, 1, 2].map((k) => ({ x: camp.x + Math.cos(ang) * 2.2 + Math.cos(ang + Math.PI / 2) * (k === 0 ? 0 : k === 1 ? 2.6 : -2.6), y: camp.y + Math.sin(ang) * 2.2 + Math.sin(ang + Math.PI / 2) * (k === 0 ? 0 : k === 1 ? 2.6 : -2.6), fired: -10, next: rand(2, 6) }));
  return {
    site: target, army, def: null, camp, stage: 'anmarsch', t: 0, shotT: 4, lead: !!opts.lead, side: opts.lead ? 'att' : undefined, koenig: !!opts.koenig,
    tre: tres[0], tres, ang,
    tents: [0, 1, 2, 3, 4, 5].map((k) => ({ x: camp.x - Math.cos(ang) * (1.4 + (k % 2) * 1.1) + Math.cos(ang + Math.PI / 2) * (k - 2.5) * 1.2, y: camp.y - Math.sin(ang) * (1.4 + (k % 2) * 1.1) + Math.sin(ang + Math.PI / 2) * (k - 2.5) * 1.2 })),
    shots: [], L: null,
  };
}

// ---------------------------------------------------------------- Mauern, Tore, Bresche
// Deine Burg kann zwei Ringe haben (plots.js: äußerer Ring); von außen nach innen
function homeRingRs() { const R = ringR(), R2 = outerR(); return R2 ? [R2, R] : [R]; }
function ringGateTiles(s, R) { return ringCrossings(G.world, s, R); }
// Im Hof: bei Burgen mit eigenem Grundriss nach der Form (world.js castleShape), sonst im Quadrat
const insideR = (s, R) => (x, y) => castleYard(s, R, x, y, 0.6);
// Um welchen Ring geht es gerade? (deine Burg: der äußerste, der noch steht)
function siegeR(s, sg) {
  if (isHome(s)) { const rs = homeRingRs(), L = sg && sg.L; return rs[Math.min(rs.length - 1, L ? L.ring : 0)]; }
  return s.ringR || 4;
}
// Mauerstand in G.s.walls: Der äußere Ring deiner Burg hat einen eigenen Eintrag
function wallKey(s, sg) { return isHome(s) && outerR() && siegeR(s, sg) === outerR() ? `${s.id}/a` : s.id; }
// Mauerband eines Ortes: Stadtmauer, Burgmauer (auch deine eigene ab der Holzburg) oder Palisade
function wallBand(s, sg) {
  const W = G.world;
  if (s.cityWall) return { band: s.cityWall, square: false };
  if ((s.type === 'burg' && !isHome(s) && (s.castleLevel ?? 2) >= 1) || (isHome(s) && G.s.castle.level >= 1)) return { band: wallRing(W, s, siegeR(s, sg)), square: true, R: siegeR(s, sg) };
  if (s.palisade) return { band: palisadeBand(s, true), square: false };
  return null;
}

function walkPt(x, y) {
  const W = G.world;
  if (isWalkable(W, x, y)) return { x, y };
  const q = nearestWalkable(W, Math.floor(x), Math.floor(y), 3);
  return q ? { x: q.x + 0.5, y: q.y + 0.5 } : { x, y };
}

// Tore und Bresche bestimmen: Offene Felder im Mauerring sind Tore. Die Bresche liegt dort,
// wo die Mauer dem Lager am nächsten ist, aber nicht direkt neben einem Tor.
function setupWalls(sg) {
  const s = sg.site, W = G.world, N = W.N, wb = wallBand(s, sg);
  sg.walls = null;
  if (!wb) return;
  if (!G.s.walls) G.s.walls = {};
  const key = wallKey(s, sg), prev = G.s.walls[key];
  const inBreach = (x, y) => !!prev && prev.open && prev.tiles.some((t) => t[0] === x && t[1] === y);
  const seen = new Set(), wall = [], open = [];
  for (const [x, y] of wb.band) {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
    const i = y * N + x;
    if (seen.has(i) || W.tiles[i] === T.WATER) continue;
    seen.add(i);
    (W.block[i] || inBreach(x, y) ? wall : open).push([x, y]);
  }
  // Deine Burg: Das Tor liegt auf den Straßenfeldern des Rings, auch wenn du es schon geschlossen hast
  if (isHome(s)) {
    const gt = ringGateTiles(s, wb.R), isGate = ([x, y]) => gt.some((g) => g[0] === x && g[1] === y);
    for (let k = wall.length - 1; k >= 0; k--) if (isGate(wall[k])) wall.splice(k, 1);
    open.length = 0; open.push(...gt);
  }
  if (!wall.length) return;
  let inside;
  if (wb.square) inside = insideR(s, wb.R || s.ringR || 4);
  else if (s.cityPlan) inside = (x, y) => cityInside(s, x, y);
  else {
    const r = wall.reduce((a, [x, y]) => a + Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y), 0) / wall.length - 0.75;
    inside = (x, y) => Math.hypot(x - s.x, y - s.y) < r;
  }
  let st = prev && prev.open ? prev : null;
  if (!st) {
    let best = null, bd = Infinity, ersatz = null;
    const R = wb.R || 4, mid = Math.max(3, Math.round(R * 0.4)), sh = wb.square ? castleShape(s, R) : null;
    const nearCorner = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => sh.corner(x + a, y + b));
    for (const t of wall) {
      if (open.some((o) => Math.hypot(o[0] - t[0], o[1] - t[1]) < 2.6)) continue;
      // Bei Burgen nicht an den Ecktürmen, sondern mitten in der Mauer
      if (sh ? nearCorner(t[0], t[1]) : wb.square && Math.abs(t[0] - s.tx) >= mid && Math.abs(t[1] - s.ty) >= mid) continue;
      const d = Math.hypot(t[0] + 0.5 - sg.camp.x, t[1] + 0.5 - sg.camp.y);
      if (d >= bd) continue;
      // F15: Vor der Bresche muss fester Boden sein, ohne Fluss zwischen ihr und dem Lager
      const ox = t[0] + 0.5 - s.x, oy = t[1] + 0.5 - s.y, ol = Math.hypot(ox, oy) || 1, vx = t[0] + 0.5 + (ox / ol) * 2.4, vy = t[1] + 0.5 + (oy / ol) * 2.4;
      if (!isWalkable(W, vx, vy) && !nearestWalkable(W, Math.floor(vx), Math.floor(vy), 1)) { if (!ersatz) ersatz = t; continue; }
      if (wasserDazwischen(vx, vy, sg.camp.x, sg.camp.y)) { if (!ersatz) ersatz = t; continue; }
      bd = d; best = t;
    }
    if (!best) best = ersatz || wall[0];
    const tiles = wall.filter((t) => Math.hypot(t[0] - best[0], t[1] - best[1]) < 1.5);
    const bx = tiles.reduce((a, t) => a + t[0], 0) / tiles.length + 0.5, by = tiles.reduce((a, t) => a + t[1], 0) / tiles.length + 0.5;
    st = { bx, by, tiles, dmg: prev ? Math.max(0, prev.dmg || 0) : 0, open: false };
    G.s.walls[key] = st;
  }
  const toward = (x, y, d) => { const dx = s.x - x, dy = s.y - y, l = Math.hypot(dx, dy) || 1; return walkPt(x + (dx / l) * d, y + (dy / l) * d); };
  const gx = open.length ? open.reduce((a, t) => a + t[0], 0) / open.length + 0.5 : null, gy = open.length ? open.reduce((a, t) => a + t[1], 0) / open.length + 0.5 : null;
  sg.walls = { inside, gates: open, st, key, R: wb.R || 0, square: wb.square, breachIn: toward(st.bx, st.by, 1.9), breachOut: toward(st.bx, st.by, -2.4), gateIn: open.length ? toward(gx, gy, 1.9) : null, gateOut: open.length ? toward(gx, gy, -2.2) : null };
}

// Tore zu: Die Torfelder werden gesperrt (an deiner Burg die Tore aller Ringe). Wer im Tor steht, tritt beiseite.
function closeGates(sg) {
  const w = sg.walls, W = G.world;
  if (!w || sg.gatesClosed) return;
  sg.gatesClosed = true;
  const tiles = isHome(sg.site) ? [...w.gates, ...homeGateTiles()] : w.gates.slice();
  sg.closedTiles = tiles;
  for (const [x, y] of tiles) W.block[y * W.N + x] = 1;
  stepAside(sg.site);
  if (w.gates.length) {
    const gx = w.gates[0][0] + 0.5, gy = w.gates[0][1] + 0.5, lv = sgTorStufe(sg.site);
    sfxAt('BRG-006', gx, gy, 1, 40); sfxAt('BRG-021', gx, gy, 0.7, 30);
    // Die Wache schlägt Alarm; ab der Steinburg fällt das Fallgitter, an der Festung geht die Zugbrücke hoch
    sfxAt('BRG-018', gx, gy, 0.8, 40); sfxAt('SIG-006', sg.site.x, sg.site.y, 0.75, 50);
    if (lv >= 2) sfxAt('BRG-003', gx, gy, 0.9, 40);
    if (lv >= 3) sfxAt('BRG-002', gx, gy, 0.9, 40);
  }
}
// Ausbaustufe für Tor-Klänge: 1 Holz, 2 Stein (Fallgitter), 3 Festung (Zugbrücke); Stadtmauern haben Fallgitter
function sgTorStufe(s) { return isHome(s) ? G.s.castle.level || 0 : s.cityWall ? 2 : s.castleLevel ?? 2; }

// Wer in einem gerade geschlossenen Tor steht, tritt beiseite
function stepAside(site) {
  const W = G.world;
  for (const u of G.units) {
    if (u.dead || u.mz > 0 || isWalkable(W, u.x, u.y) || Math.hypot(u.x - site.x, u.y - site.y) > 30) continue;
    const q = nearestWalkable(W, Math.floor(u.x), Math.floor(u.y), 3);
    if (q) { u.x = q.x + 0.5; u.y = q.y + 0.5; u.path = null; }
  }
}

function openGates(sg) {
  const W = G.world;
  if (!sg.gatesClosed) return;
  sg.gatesClosed = false;
  if (isHome(sg.site) && homeGateClosed()) return;
  for (const [x, y] of sg.closedTiles || (sg.walls ? sg.walls.gates : [])) W.block[y * W.N + x] = 0;
  sg.closedTiles = null;
  const w = sg.walls, lv = sgTorStufe(sg.site);
  if (w && w.gates.length) {
    const gx = w.gates[0][0] + 0.5, gy = w.gates[0][1] + 0.5;
    if (lv >= 2) sfxAt('BRG-004', gx, gy, 0.85, 40);
    if (lv >= 3) sfxAt('BRG-001', gx, gy, 0.85, 40);
  }
}

// ---------------------------------------------------------------- Burgtor von deiner Burg
// Ab der Holzburg lässt sich das Tor schließen. Zu bleibt es, bis du es wieder öffnest, auch über das Speichern hinaus.
// Mit äußerem Ring schließen beide Tore.
export function homeSite() { return castleSite(); }
// Deine Heimburg: Ashcombe, im Mehrspieler die Burg deiner Grafschaft (castle.js)
const isHome = (s) => !!s && s === castleSite();
export function hasHomeGate() { return !!G.s && G.s.castle.level >= 1 && !!homeSite(); }
export function homeGateClosed() { return hasHomeGate() && !!G.s.gateClosed; }
export function homeGateTiles() { const s = homeSite(); return s ? homeRingRs().flatMap((R) => ringGateTiles(s, R)) : []; }
function insideHome(x, y) { const s = homeSite(); return insideR(s, homeRingRs()[0])(x, y); }
// Innerhalb der Mauern deiner Burg (äußerster Ring); für den Sturz daheim (units.js, Genesung im Hospiz)
export function imHeimHof(x, y) { const s = homeSite(); return !!s && !!G.world && insideHome(x, y); }

export function setHomeGate(closed) {
  if (!hasHomeGate()) return false;
  const W = G.world, N = W.N, sg = G.siege, sieged = !!sg && isHome(sg.site) && !!sg.walls;
  G.s.gateClosed = !!closed;
  for (const [x, y] of homeGateTiles()) W.block[y * N + x] = closed ? 1 : 0;
  if (closed) stepAside(homeSite());
  const gt = homeGateTiles()[0];
  if (gt) sfxAt(closed ? 'BRG-006' : 'BRG-005', gt[0] + 0.5, gt[1] + 0.5, 1, 40);
  const torLv = G.s.castle.level || 0;
  if (gt && torLv >= 2) sfxAt(closed ? 'BRG-003' : 'BRG-004', gt[0] + 0.5, gt[1] + 0.5, 0.85, 40);
  if (gt && torLv >= 3) sfxAt(closed ? 'BRG-002' : 'BRG-001', gt[0] + 0.5, gt[1] + 0.5, 0.85, 40);
  if (sieged) { sg.gatesClosed = !!closed; sg.closedTiles = closed ? homeGateTiles() : null; }
  log(closed ? `Das Tor von ${homeName()} schlägt zu, die Riegel fallen. Durch die Pforte (E) kommst du weiter hinein und hinaus.`
    : sieged ? `Das Tor von ${homeName()} steht offen, mitten in der Belagerung! Jetzt können die Angreifer durchs Tor.` : `Das Tor von ${homeName()} steht wieder offen.`, closed ? 'good' : sieged ? 'bad' : '');
  return true;
}

// Nach dem Neuaufbau der Sperrkarte (Burgausbau, Laden): Breschen offen, Tore der laufenden Belagerung zu
export function applyWallState() {
  const W = G.world;
  if (!W || !G.s) return;
  const N = W.N;
  for (const st of Object.values(G.s.walls || {})) if (st.open) for (const [x, y] of st.tiles) W.block[y * N + x] = 0;
  if (homeGateClosed()) for (const [x, y] of homeGateTiles()) W.block[y * N + x] = 1;
  const sg = G.siege;
  if (sg && sg.walls && sg.gatesClosed) for (const [x, y] of sg.closedTiles || sg.walls.gates) W.block[y * N + x] = 1;
  if (sg && sg.passage) for (const [x, y] of sg.passage.tiles) W.block[y * N + x] = 0;
}

function siteName(s) { return isHome(s) ? homeName() : s.name; }

// Ein Stein trifft die Mauer: Staub und Splitter (den Schaden rechnet das Belagerungsbuch, wallWear)
function hitWall(sg) {
  const st = sg.walls.st;
  G.fx.push({ kind: 'staub', x: st.bx, y: st.by, t: 0, dur: 1.5, col: '#a49a88' });
  for (let k = 0; k < 6; k++) G.fx.push({ kind: 'splitter', x: st.bx, y: st.by, vx: rand(-2, 2), vy: rand(-2, 2), z0: 24, t: 0, dur: 0.9, col: '#8f897c' });
  syncWall(sg);
}
// Mauerschaden fürs Bild aus dem Belagerungsbuch; ist der Abschnitt hin, bricht die Bresche auf
function syncWall(sg) {
  const r = sg.L && activeRing(sg.L);
  if (!sg.walls || !r) return;
  const st = sg.walls.st;
  if (!st.open) st.dmg = clamp(1 - r.hp, 0, 1);
  if (r.hp <= 0 && !st.open) openBreach(sg);
}

function openBreach(sg, still = false) {
  const st = sg.walls.st, W = G.world, p = G.s.player;
  if (st.open) return;
  st.open = true; st.dmg = 1; st.since = G.s.day;
  const r = sg.L && activeRing(sg.L);
  if (r) r.hp = 0;
  if (!still) sfxAt('BEL-013', st.bx, st.by, 1, 45);
  for (const [x, y] of st.tiles) W.block[y * W.N + x] = 0;
  // Führt kein Weg durch die Lücke (Mauer mit Treppenstufen), wird sie verbreitert
  const w = sg.walls;
  const pth = findPath(W, w.breachOut.x, w.breachOut.y, w.breachIn.x, w.breachIn.y, 3000);
  if (!pth || pth.length > 8) {
    const N = W.N, bx = Math.floor(st.bx), by = Math.floor(st.by);
    for (let y = by - 2; y <= by + 2; y++) for (let x = bx - 2; x <= bx + 2; x++) {
      const i = y * N + x;
      if (!W.block[i] || Math.hypot(x + 0.5 - st.bx, y + 0.5 - st.by) > 2.2 || w.gates.some((g) => g[0] === x && g[1] === y)) continue;
      W.block[i] = 0;
      st.tiles.push([x, y]);
    }
  }
  if (still) return;
  G.fx.push({ kind: 'staub', x: st.bx, y: st.by, t: 0, dur: 2.6, col: '#8a8070' });
  if (Math.hypot(sg.site.x - p.x, sg.site.y - p.y) < 80) log(`Die Mauer von ${siteName(sg.site)} bricht! Eine Bresche klafft, Schutt liegt im Graben.`, 'bad');
}

// Sturm über Turm oder Leitern: Für die Dauer des Sturms ist der Abschnitt an der Bresche begehbar (Fallbrücke, Leitern)
function openPassage(sg, kind) {
  const w = sg.walls, W = G.world;
  if (!w || w.st.open || sg.passage) return;
  const tiles = w.st.tiles.filter(([x, y]) => W.block[y * W.N + x]);
  for (const [x, y] of tiles) W.block[y * W.N + x] = 0;
  sg.passage = { kind, tiles, x: w.st.bx, y: w.st.by };
}
function closePassage(sg) {
  const ps = sg.passage, W = G.world;
  if (!ps) return;
  sg.passage = null;
  if (sg.walls && sg.walls.st.open) return;
  for (const [x, y] of ps.tiles) W.block[y * W.N + x] = 1;
  stepAside(sg.site);
}

// Wo die Besatzung herauskommt: aus dem Bergfried, bei Städten aus den Häusern
function musterPoints(sg) {
  const s = sg.site, w = sg.walls;
  if (s.type === 'burg' || isHome(s)) return [walkPt(s.x - 0.6, s.y + 0.9), walkPt(s.x + 0.4, s.y + 0.4)];
  const houses = siteBuildings(s.id).filter((b) => !w || w.inside(b.x, b.y)).sort(() => Math.random() - 0.5).slice(0, 6);
  const pts = houses.map((b) => walkPt(b.x, b.y + b.wy / 2 + 0.35));
  return pts.length ? pts : [walkPt(s.x, s.y + 1)];
}

// Posten: Nahkämpfer in zwei Reihen hinter der Bresche, ein Teil am Tor, Schützen dicht hinter der Mauer.
// Jeder Posten liegt sicher innerhalb der Mauer, sonst rückt er zur Mitte hin nach.
function insidePt(sg, p) {
  const s = sg.site, w = sg.walls;
  let q = walkPt(p.x, p.y);
  for (let k = 1; k <= 8 && !(w.inside(q.x, q.y) && isWalkable(G.world, q.x, q.y)); k++) {
    const t = k / 8;
    q = walkPt(p.x + (s.x - p.x) * t * 0.6, p.y + (s.y - p.y) * t * 0.6);
  }
  return q;
}

function defenderPosts(sg, members) {
  const posts = rawPosts(sg, members);
  return sg.walls ? posts.map((p) => insidePt(sg, p)) : posts;
}

function rawPosts(sg, members) {
  const s = sg.site, w = sg.walls;
  if (!w) return members.map(() => walkPt(s.x + rand(-1.6, 1.6), s.y + 1 + rand(-1, 1)));
  const b = w.breachIn, dx = b.x - w.st.bx, dy = b.y - w.st.by, l = Math.hypot(dx, dy) || 1;
  const ix = dx / l, iy = dy / l, lx = -iy, ly = ix;
  let melee = 0, ranged = 0;
  return members.map((m) => {
    if (m.st.ranged) {
      const k = ranged++;
      const side = ((k % 8) - 3.5) * 0.9;
      return walkPt(w.st.bx + ix * (1.1 + Math.floor(k / 8) * 0.8) + lx * side, w.st.by + iy * (1.1 + Math.floor(k / 8) * 0.8) + ly * side);
    }
    const k = melee++;
    if (w.gateIn && k % 3 === 2) return walkPt(w.gateIn.x + rand(-0.9, 0.9), w.gateIn.y + rand(-0.9, 0.9));
    const j = k - Math.floor(k / 3);
    const row = Math.floor(j / 5), col = (j % 5) - 2;
    return walkPt(b.x + ix * row * 0.75 + lx * col * 0.8, b.y + iy * row * 0.75 + ly * col * 0.8);
  });
}
// Neue Posten nach einem Ringwechsel oder nach dem Sturm
function repostDefenders(sg) {
  const g = sg.def;
  if (g && G.groups.includes(g) && g.members.length) {
    const posts = defenderPosts(sg, g.members);
    g.members.forEach((m, k) => { m.post = posts[k]; if (sg.walls && !sg.walls.inside(m.x, m.y)) { m.x = posts[k].x; m.y = posts[k].y; m.path = null; } });
  }
  const gt = isHome(sg.site) ? garrisonTroops() : [];
  if (gt.length) { const posts = defenderPosts(sg, gt); gt.forEach((u, k) => { u.post = posts[k]; if (sg.walls && !sg.walls.inside(u.x, u.y)) { u.x = posts[k].x; u.y = posts[k].y; u.path = null; } }); }
}

// So viele Wachen stellt ein Ort ohne dich (Burgen nach Ausbau, Städte mit ihrer Bürgerwehr)
function npcGarrison(s) {
  const lv = s.castleLevel ?? 2, lo = (G.fpsAvg || 60) >= 40 ? 1 : 0.6;
  if (s.type === 'burg') return Math.round((14 + lv * 6 + (SHIRES[s.id] ? 8 : 0)) * lo);
  if (s.type === 'stadt') return Math.round((s.cityWall ? 26 : 18) * lo);
  return Math.round(10 * lo);
}
// Besatzung aufstellen: Die Garnison kommt heraus und bezieht ihre Posten hinter der Mauer
function raiseDefenders(sg, count = null) {
  const s = sg.site, home = isHome(s), held = isHeld(s), own = home || held;
  // Deine Besatzung in eroberten Burgen: Söldner in Kettenhemd und Armbrustschützen, in deinen Farben
  let types = home ? ['wache', 'armbrust'] : held ? ['soldat', 'armbrust'] : DEFENDER_NPC[s.faction] || ['wache'];
  // Mehrspieler (beim Gastgeber): die Heimburg eines Gastes mit Wachen nach ihrem Ausbau
  const pc = !own && peerCastle(s);
  const n = count ?? (home ? 4 + G.s.castle.level * 2 + G.s.companions.filter((c) => c.status === 'garnison').length + bSum('wehr') * 2 + (G.keepSiegeMen ? G.keepSiegeMen() : 0)
    : held ? Math.max(3, Math.min(30, holdingOf(s).garrison))
      : pc ? 6 + (pc.lv | 0) * 3
        : npcGarrison(s));
  if (n <= 0) return null;
  const muster = musterPoints(sg);
  const members = [];
  // Mehrspieler: die Burg eines anderen Menschen verteidigen Männer in seiner Farbe, Freund und Feind nach seiner Diplomatie
  const humanCol = !own && G.mp ? humanOwnerColor(s) : null, hSeat = !own && G.mp ? humanOwnerSeat(s) : null;
  if (pc) types = ['wache'];
  for (let k = 0; k < n; k++) {
    const at = muster[k % muster.length];
    const m = makeNpc(k % 3 === 2 ? types[1] || types[0] : types[0], at.x + rand(-0.3, 0.3), at.y + rand(-0.3, 0.3), Math.floor(G.s.day / 8));
    if (humanCol) { m.tunic = humanCol; m.livery = humanCol; }
    if (own) m.lookObj = null;
    if (own) { m.tunic = playerColor(); m.livery = playerColor(); }
    members.push(m);
  }
  const posts = defenderPosts(sg, members);
  members.forEach((m, k) => { m.post = posts[k]; });
  const g = spawnGroup('verteidiger', { pos: posts[0] || muster[0], membersUnits: members });
  if (!g) return null;
  g.faction = own || hSeat ? null : s.faction; g.defender = s.id; g.wait = 99999; g.path = null; g.homeGuard = own;
  if (hSeat) g.ownerSeat = hSeat;
  if (sg.side === 'att') g.engaged = true;
  rebuildUnits();
  return g;
}

// Pforte im Tor: Wer zur Stadt hält, wird eingelassen oder hinausgelassen. An deiner Burg immer, an jedem Ring.
export function posternNear() {
  const p = G.s.player, sg = G.siege;
  if (sg && sg.walls && sg.gatesClosed && !(isHome(sg.site)) && (isOwnSite(sg.site) || (sg.side !== 'att' && !isHostileFaction(sg.site.faction)))) {
    for (const [x, y] of sg.walls.gates) {
      if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 2.4) return { x: x + 0.5, y: y + 0.5, inside: sg.walls.inside(p.x, p.y), site: sg.site };
    }
  }
  const s = homeSite();
  if (s && (homeGateClosed() || (sg && isHome(sg.site) && sg.gatesClosed))) {
    for (const R of homeRingRs()) {
      // Ist ein Ring schon in Feindeshand (Bergfried), gibt es dort keine Pforte mehr
      if (sg && isHome(sg.site) && sg.L && (sg.L.inKeep || (sg.L.ring > 0 && R === homeRingRs()[0]))) continue;
      for (const [x, y] of ringGateTiles(s, R)) {
        if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 2.4) return { x: x + 0.5, y: y + 0.5, inside: insideR(s, R)(p.x, p.y), site: s };
      }
    }
  }
  return null;
}
export function usePostern() {
  const pf = posternNear();
  if (!pf) return false;
  const s = pf.site, p = G.s.player;
  const dx = s.x - pf.x, dy = s.y - pf.y, l = Math.hypot(dx, dy) || 1, k = pf.inside ? -1.8 : 1.8;
  const to = walkPt(pf.x + (dx / l) * k, pf.y + (dy / l) * k);
  p.x = to.x; p.y = to.y; p.path = null; p.attackTarget = null;
  for (const c of partyMembers()) { c.x = to.x + rand(-0.4, 0.4); c.y = to.y + rand(-0.4, 0.4); c.path = null; c.chase = null; }
  const own = isOwnSite(s);
  log(pf.inside ? `${own ? 'Deine Wachen' : 'Die Wachen'} öffnen die Pforte einen Spalt und lassen dich hinaus.` : `${own ? 'Deine Wachen' : 'Die Wachen'} öffnen die Pforte einen Spalt und lassen dich ein. Hinter dir fällt der Riegel.`, 'good');
  return true;
}

// Ziel hinter einem geschlossenen Tor: erst zur Pforte, von dort weiter. Gibt den Punkt vor der Pforte zurück.
// Bei zwei Ringen zuerst das Tor, das zwischen dir und dem Ziel als Erstes kommt. u: wer geht (sonst du selbst)
export function posternRoute(tx, ty, u = null) {
  const p = u || G.s.player, sg = G.siege;
  const gates = [];
  if (sg && sg.walls && sg.gatesClosed && !isHome(sg.site) && (isOwnSite(sg.site) || (sg.side !== 'att' && !isHostileFaction(sg.site.faction)))) gates.push({ site: sg.site, tiles: sg.walls.gates, inside: sg.walls.inside });
  const s = homeSite();
  if (s && (homeGateClosed() || (sg && isHome(sg.site) && sg.gatesClosed))) {
    const rs = homeRingRs(), inner = rs[rs.length - 1];
    const order = insideR(s, inner)(p.x, p.y) ? rs.slice().reverse() : rs;
    for (const R of order) gates.push({ site: s, tiles: ringGateTiles(s, R), inside: insideR(s, R) });
  }
  for (const g of gates) {
    const pin = g.inside(p.x, p.y), tin = g.inside(tx, ty);
    if (pin === tin || !g.tiles.length) continue;
    const [gx, gy] = g.tiles[Math.floor(g.tiles.length / 2)];
    const x = gx + 0.5, y = gy + 0.5, dx = g.site.x - x, dy = g.site.y - y, l = Math.hypot(dx, dy) || 1, k = pin ? 1.5 : -1.5;
    const at = walkPt(x + (dx / l) * k, y + (dy / l) * k);
    // die andere Seite der Pforte (für pforteFuer)
    at.durch = walkPt(x - (dx / l) * k * 1.2, y - (dy / l) * k * 1.2);
    return at;
  }
  return null;
}
// Eigene Leute auf dem Rückzug (units.js, banner.js): Vor dem geschlossenen Tor deiner Burg lassen die Wachen sie durch
// die Pforte. Gibt den nächsten Wegpunkt zurück (die Pforte) oder null, wenn kein Tor im Weg ist.
export function pforteFuer(u, tx, ty) {
  const at = posternRoute(tx, ty, u);
  if (!at) return null;
  if (Math.hypot(at.x - u.x, at.y - u.y) > 1.3) return at;
  u.x = at.durch.x; u.y = at.durch.y; u.path = null; u.chase = null;
  return null;
}
// Ein Platz im Hof deiner Burg (Kernburg): Reihen zu acht vor dem Bergfried, dann hinter und neben ihm. Für den Rückzug
// deiner Leute und für dich, wenn Bauern dich nach einem Fall heimbringen. null, wenn es keine Burg oder keinen Platz gibt.
export function hofPlatz(k = 0) {
  const s = homeSite();
  if (!s || !G.world) return null;
  const rs = homeRingRs(), ins = insideR(s, rs[rs.length - 1]);
  const col = k % 8, row = Math.floor(k / 8) % 6, off = -2.8 + col * 0.8, d = 2.2 + row * 0.8;
  const cand = [[s.x + off, s.y + d], [s.x + off, s.y - d], [s.x + d, s.y + off], [s.x - d, s.y + off]];
  const turn = Math.floor(k / 48) % 4;
  for (let i = 0; i < 4; i++) { const [x, y] = cand[(i + turn) % 4]; if (isWalkable(G.world, x, y) && ins(x, y)) return { x, y }; }
  for (let r = 2; r <= 6; r++) {
    const n = nearestWalkable(G.world, Math.floor(s.x + ((k * 7) % 5) - 2), Math.floor(s.y + r), 3);
    if (n && ins(n.x + 0.5, n.y + 0.5)) return { x: n.x + 0.5, y: n.y + 0.5 };
  }
  return null;
}

// ---------------------------------------------------------------- Wer ist dabei?
const alive = (g) => !!g && g.members.length > 0 && G.groups.includes(g);
// Geht dich die Belagerung etwas an? Dann läuft sie auch weiter, wenn du fern bist (sonst wird sie ausgewürfelt)
function concernsPlayer(sg) { const s = sg.site; return isHome(s) || isOwnSite(s) || isHeld(s) || !!sg.lead || !!sg.side || !!sg.leadSeat || !!s.mpHome; }
// Güte der Männer: Angriff, Schutz und Leben im Schnitt (ein Ritter zählt mehr als ein Bauer)
function quality(list) {
  if (!list.length) return 1;
  let a = 0;
  for (const m of list) a += (m.st.atk || 4) * 0.6 + (m.st.def || 2) * 0.5 + (m.st.maxHp || 30) * 0.04;
  return a / list.length / 6.5;
}
function defCount(sg) {
  const L = sg.L;
  if (L && L.inKeep) return L.keepMen;
  return (alive(sg.def) ? sg.def.members.length : 0) + (isHome(sg.site) ? garrisonTroops().length : 0);
}
function defMembers(sg) { return [...(alive(sg.def) ? sg.def.members : []), ...(isHome(sg.site) ? garrisonTroops() : [])]; }
// Wer die Belagerer führt: ein Heerführer, ein Herr (herrpolitik.js) oder ein Feldherr der Partei (du selbst: null)
function attackerWesen(sg) {
  if (sg.lead || sg.side === 'att' || !sg.army) return null;
  if (sg.cmd) return cmdWesen(sg.cmd);
  if (sg.army.herrHeer && herrById(sg.army.herrHeer)) return herrWesen(herrById(sg.army.herrHeer));
  return wesenAus(`a:${sg.army.faction || sg.army.type}:${sg.site.id}`, { rot: 1.5, gelb: 1, gruen: 0.5, blau: 1.2 });
}
// Wer einen Ort verteidigt: der Herr der Burg, dein Kastellan oder ein Burgvogt der Partei (deine eigene Burg: null, du entscheidest)
export function defenderWesen(s) {
  if (!s || isHome(s) || isOwnSite(s) || s.mpHome || s.type === 'spieler') return null;
  if (isHeld(s)) { const k = castellanOf(holdingOf(s)); return k ? unitWesen(k) : null; }
  const herr = burgHerr(s);
  if (herr && herrById(herr)) return herrWesen(herrById(herr));
  return wesenAus(`s:${s.id}`);
}
function siegeCtx(sg) {
  const p = G.s.player, s = sg.site, aMen = alive(sg.army) ? sg.army.members.length : 0, dMen = defCount(sg);
  sg.aW = attackerWesen(sg); sg.dW = sg.side === 'def' ? null : defenderWesen(s);
  return {
    aW: sg.aW, dW: sg.dW,
    aMen, dMen, qa: quality(alive(sg.army) ? sg.army.members : []), qd: sg.L && sg.L.inKeep ? (sg.L.keepQ || 1) : quality(defMembers(sg)),
    // lead: du führst (dann baut das Lager nur, was du bezahlst); joined: du stehst nur bei den Belagerern, das Lager
    // baut und entscheidet weiter selbst (früher galt das als Führen, und nach einer zerschlagenen Blide stand alles still)
    near: humanDist(s.x, s.y) < SIEGE_FAR, lead: !!sg.lead, joined: sg.side === 'att', home: isHome(s) || isOwnSite(s),
    inside: !!(sg.walls && sg.walls.inside(p.x, p.y)),
  };
}
// Männer fallen (Seuche, Hunger, Ausfall, Sturm ohne Zuschauer): erst die einfachen, nie der Anführer
function dropMembers(g, n) {
  if (!alive(g) || n <= 0) return 0;
  let k = 0;
  while (k < n && g.members.length > 1) {
    const i = 1 + Math.floor(Math.random() * (g.members.length - 1));
    const m = g.members.splice(i, 1)[0];
    m.dead = true;
    if (Math.random() < 0.5) countDead(m);
    k++;
  }
  return k;
}
function dropDefenders(sg, n) {
  const L = sg.L;
  if (L && L.inKeep) {
    const k = Math.min(n, L.keepMen);
    L.keepMen -= k;
    // In deinem Bergfried sterben auch Männer deiner Garnisonsbanner
    const gt = isHome(sg.site) ? garrisonTroops() : [];
    for (let j = 0; j < k && gt.length > L.keepMen; j++) troopGone(gt.splice(Math.floor(Math.random() * gt.length), 1)[0]);
    return k;
  }
  let k = 0;
  if (alive(sg.def)) {
    // Die letzte Wache bleibt stehen, solange noch Garnisonsbanner da sind
    while (k < n && sg.def.members.length > 0) {
      const m = sg.def.members.splice(Math.floor(Math.random() * sg.def.members.length), 1)[0];
      m.dead = true; k++;
    }
  }
  const gt = isHome(sg.site) ? garrisonTroops() : [];
  while (k < n && gt.length) { troopGone(gt.splice(Math.floor(Math.random() * gt.length), 1)[0]); k++; }
  return k;
}

// ---------------------------------------------------------------- Ablauf
// Das Heer steht ohne Anmarsch im Lager (fern von dir, oder das Heer des Königs, das schon vor der Burg liegt)
function lagerSofort(sg) {
  const army = sg.army;
  for (const m of army.members) { const q = walkPt(sg.camp.x + rand(-1.5, 1.5), sg.camp.y + rand(-1.5, 1.5)); m.x = q.x; m.y = q.y; }
  army.x = sg.camp.x; army.y = sg.camp.y; army.path = null;
  beginBlockade(sg);
}
// Das Heer ist da: Tore zu, Besatzung auf die Posten, das Belagerungsbuch wird aufgeschlagen
function beginBlockade(sg) {
  const s = sg.site, p = G.s.player, army = sg.army;
  sg.stage = 'belagerung'; sg.t = 0;
  setupWalls(sg);
  closeGates(sg);
  // Die Besatzung der Königsbelagerung ist klein: Johanns Leute rechnen nicht mit dem König
  sg.def = raiseDefenders(sg, sg.restoreDef ?? (sg.koenig && !isHeld(s) ? Math.max(8, Math.round(npcGarrison(s) * 0.5)) : null));
  // Deine Garnisonsbanner beziehen ihre Posten neben den Wachen
  repostDefenders(sg);
  if (!sg.L) {
    sg.L = newLedger(sg, army.members.length, defCount(sg));
    if (sg.koenig) koenigLedger(sg.L);
    // Was vom letzten Mal noch zerschlagen ist
    for (const r of sg.L.rings) {
      const st = G.s.walls && G.s.walls[isHome(s) && outerR() && r.R === outerR() ? `${s.id}/a` : s.id];
      if (st) r.hp = st.open ? 0 : clamp(1 - (st.dmg || 0), 0, 1);
    }
    // Vor der eigenen Burg: Die Belagerer schlagen ihr Lager auf und brennen nieder, was vor den Mauern steht
    heimBrand(s, GROUP_TYPES[army.type].nom, 0.45);
    if (Math.hypot(s.x - p.x, s.y - p.y) < 70) log(sg.walls ? `Die Tore von ${siteName(s)} schlagen zu, die Riegel fallen. Die Besatzung bezieht Stellung hinter der Mauer. Draußen schlagen die Belagerer ihr Lager auf und richten sich auf eine lange Belagerung ein.` : `Die Belagerung von ${siteName(s)} beginnt.`, 'bad');
  }
  syncWall(sg);
  sg.att0 = army.members.length; sg.def0 = defCount(sg);
  saveLedger(sg);
}

export function updateSiege(dt) {
  const sg = G.siege;
  if (!sg || sg.mirror) return;   // Gast: Die Belagerung rechnet der Gastgeber (mpwelt.js)
  const p = G.s.player, s = sg.site, army = sg.army;
  sg.t += dt;
  // Fern von allen Menschen (im Mehrspieler auch von den Helden der Mitspieler): nur noch gerechnet
  const far = humanDist(s.x, s.y) > SIEGE_FAR;
  // Flugbahnen der Steine
  for (const sh of sg.shots) sh.t += dt;
  for (const sh of sg.shots) {
    if (sh.t < sh.dur || sh.hit) continue;
    sh.hit = true;
    sfxAt('BEL-012', sh.x1, sh.y1, sh.wall ? 1 : 0.8, 40);
    if (sh.wall) { if (sg.walls) hitWall(sg); continue; }
    if (sh.b) damageBuilding(sh.b, rand(0.12, 0.25));
    G.fx.push({ kind: 'staub', x: sh.x1, y: sh.y1, t: 0, dur: 1.2 });
  }
  sg.shots = sg.shots.filter((sh) => sh.t < sh.dur + 0.1);

  if (!alive(army)) return endSiege(sg, sg.stage === 'anmarsch' ? 'abgezogen' : 'abgewehrt');
  // Während einer Bannerschlacht um das Lager (banner.js) ruht die Belagerung
  if (army.bb) return;
  // (Führt ein Gast, wartet der Gastgeber kurz auf seine nächste Meldung, wo er steht)
  if (far && !(sg.leadSeat && sg.t < 5)) {
    if (!concernsPlayer(sg)) {
      // Ein Heerführer belagert weiter, nur gerechnet (heerfuehrer.js); andere würfeln den Ausgang gleich aus
      if (sg.cmd && G.cmdSiegeHandback && G.cmdSiegeHandback(sg)) return dissolveSiege(sg);
      return resolveAbstract(sg);
    }
    if (sg.stage === 'anmarsch') lagerSofort(sg);
    else if (sg.stage === 'sturm') stormFar(sg);
    return;
  }
  lagerPruefen(sg);
  if (sg.stage === 'anmarsch') {
    if (Math.hypot(army.x - sg.camp.x, army.y - sg.camp.y) < 3 || (!army.path && sg.t > 30)) beginBlockade(sg);
    else if (sg.t > 420) return endSiege(sg, 'abgezogen');
    return;
  }
  keepSides(sg);
  reliefTick(sg);
  if (!G.siege) return;
  const L = sg.L;
  if (sg.stage === 'belagerung') {
    // Die Bliden werfen, jede für sich; der Schaden wächst mit der Zeit, die du zusiehst (wallWear)
    if (wallWear(L, dt, DAY_LEN)) syncWall(sg);
    const nb = L.inKeep ? 0 : Math.min(3, L.works.blide || 0);
    const houses = siteBuildings(s.id).filter((b) => (b.dmg || 0) < 0.95);
    const vh = isHome(s) ? (s.villageSpots || []).slice(0, villageHouses()) : [];
    const pool = houses.length ? houses : vh;
    for (let k = 0; k < nb; k++) {
      const tr = sg.tres[k];
      // Zwei Sekunden nach dem Schuss wird die Blide wieder gespannt
      if (tr.fired && !tr.gespannt && G.time - tr.fired > 2) { tr.gespannt = true; sfxAt('BEL-009', tr.x, tr.y, 0.6, 30); }
      tr.next -= dt;
      if (tr.next > 0) continue;
      tr.next = rand(6, 10);
      // Meist zielt die Blide auf die Mauer, bis die Bresche offen ist, sonst auf die Dächer
      if (sg.walls && !sg.walls.st.open && (Math.random() < 0.8 || !pool.length)) {
        tr.fired = G.time; tr.gespannt = false; sfxAt('BEL-010', tr.x, tr.y, 0.9, 40); sfxAt('BEL-011', (tr.x + sg.walls.st.bx) / 2, (tr.y + sg.walls.st.by) / 2, 0.6, 40);
        sg.shots.push({ x0: tr.x, y0: tr.y, x1: sg.walls.st.bx + rand(-0.6, 0.6), y1: sg.walls.st.by + rand(-0.6, 0.6), t: -0.35, dur: 1.6, wall: true });
      } else if (pool.length) {
        const b = pick(pool);
        if (!b.idx && b.idx !== 0) b.idx = `v${(s.villageSpots || []).indexOf(b)}`;
        tr.fired = G.time; tr.gespannt = false; sfxAt('BEL-010', tr.x, tr.y, 0.9, 40); sfxAt('BEL-011', (tr.x + b.x) / 2, (tr.y + b.y) / 2, 0.6, 40);
        sg.shots.push({ x0: tr.x, y0: tr.y, x1: b.x, y1: b.y, t: -0.35, dur: 1.6, b });
      }
    }
    // Sturm auf dein Zeichen oder nach dem Entschluss des Heeres (dailySiege)
    if (sg.stormNow) { const e = sg.stormNow; sg.stormNow = null; if (!sg.keinSturm) beginStorm(sg, e); }
    return;
  }
  if (sg.stage === 'sturm') stormTick(sg, dt);
}

// F15: Steht das Lager jenseits eines Flusses (Spielstände von vor 0.8.65, z. B. am Südufer des Trent vor Nottingham),
// zieht das Heer auf die Burgseite um. Eine Bresche, zu der kein Weg führt, schlagen die Bliden an der neuen Seite.
function lagerPruefen(sg) {
  if (sg.lagerOk || sg.mirror || sg.stage === 'anmarsch' || !alive(sg.army)) return;
  sg.lagerOk = true;
  const s = sg.site, W = G.world, N = W.N, army = sg.army;
  if (lagerAnLand(s, sg.camp.x, sg.camp.y)) return;
  const fc = findCamp(s);
  if (!fc || !lagerAnLand(s, fc.camp.x, fc.camp.y)) return;
  // Ein laufender Sturm bricht ab und beginnt gleich wieder von der neuen Seite
  const imSturm = sg.stage === 'sturm' ? sg.entry : null;
  if (imSturm) { closePassage(sg); sg.storm = false; sg.stormF = 0; sg.pushIn = false; backToCamp(sg); }
  const neu = makeSiegeObj(s, army, fc.camp);
  sg.camp = neu.camp; sg.ang = neu.ang; sg.tres = neu.tres; sg.tre = neu.tre; sg.tents = neu.tents;
  for (const m of army.members) {
    if (sg.walls && sg.walls.inside(m.x, m.y)) continue;
    const q = walkPt(sg.camp.x + rand(-1.8, 1.8), sg.camp.y + rand(-1.8, 1.8));
    m.x = q.x; m.y = q.y; m.path = null; m.chase = null;
  }
  army.x = sg.camp.x; army.y = sg.camp.y; army.path = null; army.wait = 0;
  const w = sg.walls;
  if (w) {
    const offen = w.st.open;
    if (!offen || wasserDazwischen(w.breachOut.x, w.breachOut.y, sg.camp.x, sg.camp.y)) {
      // Die alte Lücke wird wieder Mauer, die Bresche liegt nun dem neuen Lager gegenüber
      if (offen) { for (const [x, y] of w.st.tiles) W.block[y * N + x] = 1; delete G.s.walls[w.key]; }
      const zu = sg.gatesClosed && !sg.gateBroken ? sg.closedTiles || w.gates : [];
      for (const [x, y] of zu) W.block[y * N + x] = 0;
      setupWalls(sg);
      for (const [x, y] of zu) W.block[y * N + x] = 1;
      if (offen && sg.walls) openBreach(sg, true);
      stepAside(s);
      syncWall(sg);
    }
  }
  if (humanDist(s.x, s.y) < 80) log(`Das Heer vor ${siteName(s)} verlegt sein Lager über den Fluss auf die Seite der Burg. Von dort führt ein Weg an die Mauer.`, 'gold');
  if (imSturm) sg.stormNow = imSturm;
  saveLedger(sg);
}

// ---------------------------------------------------------------- Sturm
// Hinter der Mauer wiegt ein Verteidiger mehr: Er nimmt weniger Schaden und teilt mehr aus (units.js, applyHit).
// Bei Faktor F ist es F^1,5 je Seite (im Gedränge an Bresche und Leitern zählt jeder Schritt bergauf); Pfeile von
// draußen fangen dazu die Zinnen ab. So steht es bei F Angreifern auf einen Verteidiger ungefähr unentschieden
// (gemessen: 40 gegen 20 hinter der Palisade mit Leitern).
G.siegeCover = (a, t) => {
  const sg = G.siege;
  if (!sg || sg.mirror || sg.stage !== 'sturm' || !sg.walls || !sg.stormF) return 1;
  const ins = sg.walls.inside;
  const isDef = (u) => (u.group && u.group === sg.def) || (u.post && u.kind === 'soldat');
  const k = Math.pow(sg.stormF, 1.5);
  if (isDef(t) && ins(t.x, t.y) && a.group === sg.army) return (a.st.ranged && !ins(a.x, a.y) ? 0.5 : 1) / k;
  if (isDef(a) && ins(a.x, a.y) && t.group === sg.army) return k;
  return 1;
};

function beginStorm(sg, entry) {
  const L = sg.L, army = sg.army, s = sg.site, p = G.s.player;
  if (L.inKeep) return stormKeep(sg);
  entry = entry || bestEntry(L);
  // Ist der Abschnitt schon zerschlagen, liegt die Bresche offen
  syncWall(sg);
  if (!entry) { if (sg.lead || sg.side === 'att') log('Ohne Bresche, Turm, Ramme oder Leitern kommt niemand hinein.', 'bad'); return; }
  sg.stage = 'sturm'; sg.t = 0; sg.entry = entry; sg.storm = true;
  sg.stormF = stormFactor(sg, entry);
  sg.aStart = army.members.length; sg.dStart = defCount(sg);
  sg.pechT = 6; sg.ramT = entry === 'ramme' ? 14 : 0; sg.pushIn = false;
  if (entry === 'turm' || entry === 'leitern') openPassage(sg, entry);
  if (alive(sg.def)) { army.feud = sg.def; sg.def.feud = army; }
  army.path = null; army.wait = 0; army.engaged = false;
  // Die Angreifer laufen auf den Einstieg zu: Bresche, Turm, Leitern oder das Tor
  const w = sg.walls;
  army.stormTo = entry === 'ramme' && w && w.gateOut ? w.gateOut : w ? w.breachOut : { x: s.x, y: s.y };
  // Deine Burg: Im Sturm geht es auch gegen deine Garnisonsbanner und gegen dich
  if (isOwnSite(s)) army.engaged = true;
  const how = ENTRY_NAME[entry] || '';
  // Die Hörner blasen, das Heer stürmt mit Geschrei los; Leitern schlagen an die Mauer, die Fallbrücke des Turms kracht
  sfxAt('SIG-001', sg.camp.x, sg.camp.y, 1, 60); sfxAt('KST-012', army.stormTo.x, army.stormTo.y, 0.9, 45);
  if (entry === 'leitern' && w) sfxAt('BEL-004', w.breachOut.x, w.breachOut.y, 0.9, 40);
  if (entry === 'turm' && w) sfxAt('BEL-016', w.breachOut.x, w.breachOut.y, 0.9, 40);
  if (sg.lead) log(`Sturm auf ${s.name} ${how}! Dein Aufgebot drängt vor, die Hörner blasen.`, 'bad');
  else if (Math.hypot(s.x - p.x, s.y - p.y) < 70) log(`Sturm auf ${siteName(s)} ${how}! Die Besatzung hält dagegen, von oben fallen Steine und heißes Pech.`, 'bad');
  blNews(L, `Sturm ${how}.`);
}
function stormTick(sg, dt) {
  const L = sg.L, army = sg.army, s = sg.site, w = sg.walls, W = G.world;
  // Der Rammbock arbeitet am Tor: Hält das Tor nicht mehr, ist es offen
  if (sg.ramT > 0) {
    sg.ramT -= dt;
    if (w && w.gates.length && Math.random() < dt * 0.6) { const g = w.gates[0]; sfxAt(Math.random() < 0.5 ? 'BEL-002' : 'BEL-001', g[0] + 0.5, g[1] + 0.5, 0.9, 40); G.fx.push({ kind: 'staub', x: g[0] + 0.5, y: g[1] + 0.5, t: 0, dur: 0.8, col: '#8a7a60' }); }
    if (sg.ramT <= 0 && w) {
      for (const [x, y] of w.gates) W.block[y * W.N + x] = 0;
      sg.gateBroken = true;
      if (w.gates.length) sfxAt('BEL-003', w.gates[0][0] + 0.5, w.gates[0][1] + 0.5, 1, 45);
      if (humanDist(s.x, s.y) < 70) log(`Das Tor von ${siteName(s)} splittert unter dem Rammbock!`, 'bad');
    }
  }
  // Steine und heißes Pech von der Mauer auf die, die am Einstieg drängen
  sg.pechT -= dt;
  if (sg.pechT <= 0 && w) {
    sg.pechT = rand(5, 8);
    const at = sg.entry === 'ramme' ? w.gateOut : w.breachOut;
    const hit = army.members.filter((m) => at && Math.hypot(m.x - at.x, m.y - at.y) < 2.6 && !w.inside(m.x, m.y)).slice(0, 3);
    const kind = defStock(sg, 'pech') > 0 ? 'pech' : defStock(sg, 'stein') >= 2 ? 'stein' : null;
    if (hit.length && kind) {
      useDefStock(sg, kind, kind === 'pech' ? 1 : 2);
      for (const m of hit) { m.hp -= m.st.maxHp * (kind === 'pech' ? rand(0.25, 0.4) : rand(0.12, 0.22)); m.flash = 0.2; if (m.hp <= 0) m.hp = 1; }
      G.fx.push({ kind: 'staub', x: at.x, y: at.y, t: 0, dur: 1.4, col: kind === 'pech' ? '#2a2016' : '#8f897c' });
      sfxAt(kind === 'pech' ? 'BEL-007' : 'BEL-008', at.x, at.y, 0.8, 30);
    }
  }
  if (army.stormTo && !army.feud && alive(sg.def)) army.feud = sg.def;
  // Ist der Einstieg offen (Tor gebrochen, Bresche, Leitern oder Turm an der Mauer), drängen die Angreifer hinein
  if (!sg.pushIn && w && (sg.gateBroken || w.st.open || sg.passage)) {
    sg.pushIn = true;
    army.stormTo = sg.entry === 'ramme' && w.gateIn ? w.gateIn : w.breachIn;
    army.path = null; army.wait = 0;
  }
  const dNow = defCount(sg);
  if (dNow <= Math.max(1, Math.round(sg.dStart * 0.3)) || !alive(sg.def) && !(isHome(s) && garrisonTroops().length)) return ringTaken(sg);
  if (army.members.length <= Math.round(sg.aStart * 0.6) || sg.t > (L.koenig ? 320 : 200)) return stormRepelled(sg);
}
// Ein Sturm, bei dem niemand zusieht
function stormFar(sg) {
  const ctx = siegeCtx(sg), res = stormAbstract(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd);
  dropMembers(sg.army, res.aLoss);
  dropDefenders(sg, res.dLoss);
  rebuildUnits();
  if (res.ok) ringTaken(sg, true); else stormRepelled(sg, true);
}
// Sturm auf den Bergfried: eng, hoch und blutig (wird immer gerechnet)
function stormKeep(sg) {
  const ctx = siegeCtx(sg), res = stormAbstract(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd), s = sg.site;
  dropMembers(sg.army, res.aLoss);
  dropDefenders(sg, res.dLoss);
  rebuildUnits();
  const near = humanDist(s.x, s.y) < 80 || concernsPlayer(sg);
  if (res.ok || sg.L.keepMen <= 0) { if (near) log(`Sturm auf den Bergfried von ${siteName(s)}! Treppe um Treppe kämpfen sich die Angreifer hinauf. Der Bergfried ist gefallen.`, 'bad'); return endSiege(sg, 'gefallen'); }
  sg.L.aMor -= 18; sg.L.dMor += 10;
  blNews(sg.L, `Sturm auf den Bergfried abgeschlagen. ${res.aLoss} Angreifer fallen auf der Treppe.`);
  if (near) log(`Der Sturm auf den Bergfried von ${siteName(s)} bricht an der schmalen Treppe zusammen: ${res.aLoss} Angreifer fallen.`, isOwnSite(s) || sg.side === 'def' ? 'good' : 'bad');
}
// Der Ring ist genommen: Weiter zum nächsten Ring, in den Bergfried, oder der Ort ist gefallen
function ringTaken(sg, abstract = false) {
  const L = sg.L, s = sg.site, army = sg.army, p = G.s.player;
  const near = !abstract && humanDist(s.x, s.y) < 80;
  closePassage(sg);
  sg.storm = false; sg.stormF = 0; army.stormTo = null;
  const tell = near || concernsPlayer(sg);
  if (L.ring < L.rings.length - 1) {
    // Die Vorburg fällt: Die Besatzung weicht hinter den inneren Ring zurück
    L.ring++;
    L.aMor += 8; L.dMor -= 10;
    heimBrand(s, GROUP_TYPES[army.type].nom, 0.7, true);
    const wasIn = sg.walls && sg.walls.inside(p.x, p.y);
    setupWalls(sg);
    sg.gatesClosed = false; closeGates(sg);
    repostDefenders(sg);
    if (wasIn && sg.walls && !sg.walls.inside(p.x, p.y)) { const q = walkPt(sg.walls.breachIn.x, sg.walls.breachIn.y); p.x = q.x; p.y = q.y; p.path = null; }
    syncWall(sg);
    backToCamp(sg);
    blNews(L, 'Die Vorburg ist gefallen. Die Besatzung hält den inneren Ring.');
    if (tell) log(`Die Vorburg von ${siteName(s)} ist gefallen! Die Besatzung weicht hinter den inneren Ring zurück und verriegelt das Tor.`, isOwnSite(s) || sg.side === 'def' ? 'bad' : 'good');
    saveLedger(sg);
    return;
  }
  if (L.keepCap > 0 && !L.inKeep) return enterKeep(sg, tell);
  return endSiege(sg, 'gefallen');
}
// Der letzte Ring ist gefallen: Wer kann, flüchtet in den Bergfried. Eng, hoch, mit eigenem Vorrat (Vorratskeller,
// Brunnenschacht in deinem Bergfried). Du entkommst mit deinem Gefolge durch die Ausfallpforte.
function enterKeep(sg, tell) {
  const L = sg.L, s = sg.site, p = G.s.player, home = isHome(s);
  const all = defMembers(sg);
  // Keiner mehr da, der sich in den Turm retten könnte: Die Burg ist gefallen (früher hielt ein leerer Bergfried weiter)
  if (!all.length) {
    if (tell) log(`Die Mauern von ${siteName(s)} sind gefallen, und es ist niemand mehr da, der sich in den Bergfried retten könnte.`, isOwnSite(s) || sg.side === 'def' || home ? 'bad' : 'good');
    return endSiege(sg, 'gefallen');
  }
  // Vor dem König hält keiner im Turm aus: Weht das Löwenbanner im Hof, ergeben sich die letzten Männer Johanns
  if (L.koenig) {
    if (tell) log(`Die Mauern von ${siteName(s)} sind gefallen. Als das Löwenbanner des Königs im Hof weht, öffnen die letzten ${all.length} Mann die Tür des Bergfrieds und ergeben sich.`, sg.side === 'def' ? 'bad' : 'good');
    return endSiege(sg, 'gefallen');
  }
  L.keepQ = quality(all);
  L.inKeep = true;
  L.keepMen = Math.min(all.length, L.keepCap);
  L.keepFood = Math.max(1, Math.min(Math.ceil(foodDays(sg, all.length)), home ? (G.keepFoodDays ? G.keepFoodDays() : 7) : randInt(4, 9)));
  L.keepWater = L.water === -1 || (home && hasRoom('brunnen')) ? -1 : 3;
  L.aMor += 10; L.dMor = Math.max(15, L.dMor - 10);
  // Die Wachen verschwinden im Turm; deine Garnisonsbanner stehen am Fuß des Bergfrieds (wer nicht hineinpasst, fällt)
  const lost = all.length - L.keepMen;
  if (alive(sg.def)) { const i = G.groups.indexOf(sg.def); G.groups.splice(i, 1); for (const m of sg.def.members) m.dead = true; }
  sg.def = null;
  const gt = home ? garrisonTroops() : [];
  for (let k = gt.length - 1; k >= 0 && gt.length > L.keepMen; k--) troopGone(gt.splice(k, 1)[0]);
  const door = walkPt(s.x + 0.5, s.y + 2.2);
  gt.forEach((u, k) => { u.post = walkPt(door.x + ((k % 6) - 2.5) * 0.7, door.y + Math.floor(k / 6) * 0.7); });
  // Die Ringe sind in Feindeshand: Tore offen, du entkommst
  openGates(sg);
  closePassage(sg);
  if (home && insideHome(p.x, p.y)) {
    const q = escapePoint(sg);
    p.x = q.x; p.y = q.y; p.path = null; p.attackTarget = null;
    for (const c of partyMembers()) { c.x = q.x + rand(-0.6, 0.6); c.y = q.y + rand(-0.6, 0.6); c.path = null; c.chase = null; }
    log('Durch eine Ausfallpforte auf der Rückseite entkommst du mit deinem Gefolge, ehe die Feinde den Hof besetzen. Hol Hilfe!', 'bad');
  }
  sg.walls = null;
  backToCamp(sg);
  blNews(L, `Die Kernburg ist gefallen. ${L.keepMen === 1 ? 'Ein Mann hält' : `${L.keepMen} Mann halten`} sich im Bergfried${lost > 0 ? `, ${lost} ${lost === 1 ? 'fällt oder wird' : 'fallen oder werden'} gefangen` : ''}.`);
  if (tell) log(`Die Mauern von ${siteName(s)} sind gefallen! ${L.keepMen} Mann haben sich in den Bergfried gerettet und verrammeln die Tür. Er hält, solange das Essen reicht${L.keepWater === -1 ? '' : ' und das Wasser'}.`, isOwnSite(s) || sg.side === 'def' ? 'bad' : 'good');
  rebuildUnits();
  saveLedger(sg);
}
// Auf der dem Lager abgewandten Seite, vor dem äußersten Ring
function escapePoint(sg) {
  const s = sg.site, R = (isHome(s) ? homeRingRs()[0] : castleExtent(s, s.ringR || 4)) + 3, a = (sg.ang || 0);
  for (let k = 0; k < 12; k++) {
    const b = a + rand(-0.8, 0.8);
    const q = walkPt(s.x + Math.cos(b) * R, s.y + Math.sin(b) * R);
    if (isWalkable(G.world, q.x, q.y)) return q;
  }
  return walkPt(s.x, s.y + R);
}
function backToCamp(sg) {
  const army = sg.army;
  sg.stage = 'belagerung'; sg.t = 0;
  if (!alive(army)) return;
  army.feud = null; army.engaged = false; army.stormTo = null; army.path = null; army.wait = 0;
  if (alive(sg.def)) { sg.def.feud = null; if (sg.side !== 'att') sg.def.engaged = false; }
}
function stormRepelled(sg, abstract = false) {
  const L = sg.L, s = sg.site;
  closePassage(sg);
  sg.storm = false; sg.stormF = 0;
  // Ein aufgebrochenes Tor wird mit Balken und Karren verrammelt
  if (sg.gateBroken && sg.walls) { const W = G.world; for (const [x, y] of sg.walls.gates) W.block[y * W.N + x] = 1; sg.gateBroken = false; stepAside(s); }
  L.aMor -= 15; L.dMor += 10;
  L.works.leitern = 0;
  // Gemerkt: Denselben Weg versucht das Heer erst wieder, wenn sich etwas geändert hat (belagerung.js)
  L.repelled = { entry: sg.entry, day: G.s.day, ratio: sg.stormRatio || 0 };
  if (sg.entry === 'ramme' && L.works.ramme && Math.random() < 0.45) { L.works.ramme = 0; blNews(L, 'Der Rammbock ist unter dem Pech in Flammen aufgegangen.'); }
  sg.pushIn = false;
  backToCamp(sg);
  repostDefenders(sg);
  blNews(L, 'Der Sturm ist abgeschlagen.');
  const near = !abstract && humanDist(s.x, s.y) < 80;
  // Auf der Mauer jubelt die Besatzung, unten weichen die Angreifer unter Spott
  if (near) { sfxAt('KST-013', s.x, s.y, 0.9, 50); sfxAt('KST-015', s.x, s.y, 0.7, 40); }
  if (sg.lead) log(`Dein Sturm auf ${s.name} ist abgeschlagen. Das Aufgebot zieht sich ins Lager zurück.`, 'bad');
  else if (near || concernsPlayer(sg)) log(`Der Sturm auf ${siteName(s)} ist abgeschlagen! Die Angreifer weichen ins Lager zurück.`, isOwnSite(s) || sg.side === 'def' ? 'good' : 'bad');
  if (alive(sg.army) && sg.army.members.length < sg.att0 * 0.3) endSiege(sg, 'abgewehrt');
  saveLedger(sg);
}

// ---------------------------------------------------------------- Tag für Tag (sim.js)
export function dailySiege() {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.L || sg.stage === 'anmarsch' || !alive(sg.army)) return;
  const L = sg.L, s = sg.site;
  // Während vor den Mauern gekämpft wird, ruht die Belagerung, aber die Zimmerleute im Lager bauen weiter
  if (sg.army.bb) {
    for (const e of werkeTag(L)) applyEvent(sg, e, siegeCtx(sg));
    saveLedger(sg);
    return;
  }
  // Im Bergfried ist keiner mehr am Leben (Hunger, Seuche, Beschuss): Er ist gefallen
  if (L.inKeep && (L.keepMen || 0) <= 0) {
    if (humanDist(s.x, s.y) < 80 || concernsPlayer(sg)) log(`Im Bergfried von ${siteName(s)} regt sich nichts mehr. Die Belagerer brechen die Tür auf: Der letzte Turm ist gefallen.`, isOwnSite(s) || sg.side === 'def' || isHome(s) ? 'bad' : 'good');
    return endSiege(sg, 'gefallen');
  }
  // Dein Aufgebot will essen: Rationen aus deiner Ladung (je acht Mann eine), was fehlt, verkaufen Marketender teurer
  if (sg.lead) {
    const need = rationsNeeded(sg.army.members.length), got = takeRations(need), rest = need - got, cost = rest * (FOOD_PRICE + 2);
    if (G.s.gold >= cost) {
      G.s.gold -= cost; L.aFood = Math.min(14, L.aFood + 1);
      if (rest && !L.sutler) { L.sutler = true; log(`Die Rationen in deiner Ladung sind aufgezehrt. Marketender verkaufen deinem Aufgebot vor ${s.name} Brot, ${rest} Rationen für ${cost} Gold am Tag.`, 'info'); }
      if (!rest) L.sutler = false;
    } else log(`Keine Rationen und kein Geld für die Verpflegung deines Aufgebots vor ${s.name}! Die Männer murren.`, 'bad');
  }
  // Tag für Tag holen sich die Belagerer, was vor den Mauern noch steht; eine Blide trifft auch Gebäude im Hof
  if (G.s.day > L.day0 && (isHome(s) || s.mpHome === 'peer')) heimBrand(s, GROUP_TYPES[sg.army.type].nom, 0.12, L.ring > 0 ? 'alle' : false, L.works.blide && !L.inKeep ? 0.05 * Math.min(3, L.works.blide) : 0);
  // Wer nicht selbst eingeschlossen ist, schickt Boten um Hilfe (die Seite des Ortes, solange kein Ring ums Lager geht)
  if (!L.koenig && !isOwnSite(s) && !isHome(s) && !L.relief && !L.works.ring && !L.askedAuto && G.s.day - L.day0 >= 2) {
    L.askedAuto = true;
    const t = armyOfFaction(s.faction);
    if (t && Math.random() < 0.45) { L.relief = { day: G.s.day + randInt(4, 8), men: randInt(30, 55), type: t, name: GROUP_TYPES[t].nom }; blNews(L, `Ein Bote ist durchgekommen: ${GROUP_TYPES[t].nom} soll zum Entsatz kommen.`); }
  }
  const ctx = siegeCtx(sg);
  const ev = ledgerDay(sg, ctx);
  for (const e of ev) {
    if (!G.siege) return;
    applyEvent(sg, e, ctx);
  }
  if (!G.siege) return;
  // Entsatz durch ein Heer der Gegenseite eines Heerführers (heerfuehrer.js)
  if (sg.cmd && G.cmdReliefNear) {
    const rc = G.cmdReliefNear(sg);
    if (rc) {
      // rc.vis: die Mannstärke des Entsatzes im Maßstab der sichtbaren Männer vor der Burg
      const res = reliefBattle(sg, ctx.aMen, rc.vis, ctx.qa, rc.q || 1);
      dropMembers(sg.army, res.aLoss);
      if (G.cmdReliefDone) G.cmdReliefDone(rc.c, res.win, res.rLoss / Math.max(1, rc.vis));
      if (res.win) { log(`${rc.name} fällt den Belagerern von ${siteName(s)} in den Rücken und zersprengt das Lager! Die Belagerung ist aufgehoben.`, 'gold'); return endSiege(sg, 'entsetzt'); }
      L.dMor -= 12; L.aMor += 6;
      blNews(L, `${rc.name} wird vor dem Lager geschlagen.`);
    }
  }
  // Entsatz, den ein Bote gerufen hat: Ist er da und siehst du zu, kommt es zur Schlacht vor deinen Augen
  if (L.relief && G.s.day >= L.relief.day && !sg.reliefG) {
    if (ctx.near) spawnRelief(sg);
    else {
      const res = reliefBattle(sg, ctx.aMen, L.relief.men, ctx.qa, 1);
      dropMembers(sg.army, res.aLoss);
      const name = L.relief.name;
      L.relief = null;
      if (res.win) { if (concernsPlayer(sg)) log(`${name} zersprengt das Lager vor ${siteName(s)}! Die Belagerung ist aufgehoben.`, 'gold'); return endSiege(sg, 'entsetzt'); }
      L.dMor -= 15; L.aMor += 8;
      blNews(L, `${name} wird vor dem Lager geschlagen.`);
      if (concernsPlayer(sg)) log(`Das Entsatzheer (${name}) ist vor ${siteName(s)} geschlagen worden. Die Belagerten verlieren Mut.`, 'bad');
    }
  }
  // Genesene und neu eingetroffene Männer der Garnisonsbanner beziehen Posten
  if (isHome(s) && sg.walls && !L.inKeep && garrisonTroops().some((u) => !u.post)) repostDefenders(sg);
  rebuildUnits();
  // Botschaft, wenn du fern bist und es deine Burg betrifft
  if (!ctx.near && (isHome(s) || isHeld(s))) {
    const d = G.s.day - L.day0;
    if (d % 2 === 0) log(`Bote aus ${siteName(s)}, Tag ${d} der Belagerung: ${defCount(sg)} Verteidiger gegen ${sg.army.members.length}, Essen für etwa ${Math.max(0, Math.floor(foodDays(sg, defCount(sg))))} Tage${L.water === -1 ? '' : `, Wasser für ${L.water}`}. ${siegeWallText(sg)}.`, 'bad');
  }
  saveLedger(sg);
}
function applyEvent(sg, e, ctx) {
  const L = sg.L, s = sg.site;
  const tell = ctx.near || concernsPlayer(sg);
  if (e.k === 'tod') { if (e.side === 'a') dropMembers(sg.army, e.n); else dropDefenders(sg, e.n); return; }
  if (e.k === 'bresche') { if (sg.walls) openBreach(sg); else { const r = activeRing(L); if (r) r.hp = 0; } return; }
  if (e.k === 'sturm') {
    sg.stormRatio = e.r || 0;
    if (!ctx.near) sg.entry = e.entry;
    if (ctx.near && !L.inKeep) { sg.stormNow = e.entry; sfxAt('SIG-002', sg.camp.x, sg.camp.y, 1, 90); if (tell) log(`Im Lager vor ${siteName(s)} blasen die Hörner: Die Belagerer rüsten zum Sturm!`, 'bad'); }
    else if (L.inKeep) stormKeep(sg);
    else stormFar(sg);
    return;
  }
  if (e.k === 'herold') {
    // Deine Burg: Du entscheidest (Belagerungstafel). Sonst entscheidet die Besatzung.
    if (isOwnSite(s)) {
      if (!L.offer || L.offer.day < G.s.day) {
        L.offer = { day: G.s.day };
        log(`Ein Herold vor ${siteName(s)}: „Übergebt die Burg, und ihr zieht frei ab, mit Waffen und Ehre. Niemand wird geschändet.“ Antworte auf der Belagerungstafel.`, 'bad');
      }
      return;
    }
    const ch = yieldChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd);
    if (Math.random() < ch) {
      if (tell) log(`${siteName(s)} ergibt sich gegen freien Abzug. Die Besatzung zieht mit ihren Waffen ab, die Bewohner bleiben verschont.`, sg.side === 'def' ? 'bad' : 'good');
      sg.terms = true;
      return endSiege(sg, 'gefallen');
    }
    blNews(L, 'Ein Herold fordert die Übergabe. Die Besatzung lehnt ab.');
    return;
  }
  if (e.k === 'aufgabe') {
    if (tell) log(isHome(s) ? `Deine Besatzung in ${homeName()} kann nicht mehr: Hunger, Durst und Seuche. Sie öffnet die Tore gegen freien Abzug.` : `Die Besatzung von ${siteName(s)} ist am Ende und übergibt den Ort gegen freien Abzug.`, isOwnSite(s) || sg.side === 'def' ? 'bad' : 'good');
    sg.terms = true;
    return endSiege(sg, 'gefallen');
  }
  if (e.k === 'abzug') {
    if (tell) log(`Die Belagerer brechen ihr Lager vor ${siteName(s)} ab: ${L.aFood <= 0 ? 'Hunger' : L.aSick > 0.25 ? 'Seuche' : 'Mutlosigkeit'} treibt sie fort.`, isOwnSite(s) || sg.side === 'def' ? 'good' : 'bad');
    return endSiege(sg, 'abgezogen');
  }
  // Brandpfeile setzen Turm oder Ramme in Brand (sie brennen eine Weile); die Gegenmine lässt den Stollen einstürzen
  if (ctx.near && e.k === 'zerstoert' && sg.walls && sg.camp) {
    const w = sg.walls.breachOut;
    if (e.id === 'turm' || e.id === 'ramme') { sfxAt('FRN-017', sg.walls.st.bx, sg.walls.st.by, 0.8, 40); sfxAt('FRN-018', w.x, w.y, 0.7, 40); sg.brennt = { x: w.x, y: w.y, bis: G.time + 45 }; }
    if (e.id === 'stollen') sfxAt('BEL-018', (w.x + sg.camp.x) / 2, (w.y + sg.camp.y) / 2, 0.9, 40);
  }
  if (e.k === 'werk' || e.k === 'zerstoert' || e.k === 'einsturz') {
    if (tell) log(`Belagerung von ${siteName(s)}: ${L.news.length ? L.news[L.news.length - 1].text : SIEGE_WORKS[e.id] ? SIEGE_WORKS[e.id].name : ''}`, e.k === 'zerstoert' ? (isOwnSite(s) || sg.side === 'def' ? 'good' : 'bad') : (isOwnSite(s) || sg.side === 'def' ? 'bad' : 'info'));
  }
}
// Ein Heer der Partei, die den Ort hält (für den Entsatz)
function armyOfFaction(f) {
  if (!f) return null;
  const t = Object.keys(GROUP_TYPES).find((k) => GROUP_TYPES[k].army && GROUP_TYPES[k].faction === f && !GROUP_TYPES[k].hostile && !GROUP_TYPES[k].own && k.startsWith('heer_'));
  return t || null;
}
// Das Entsatzheer kommt von der dem Lager abgewandten Seite und greift die Belagerer an
function spawnRelief(sg) {
  const L = sg.L, R = L.relief, W = G.world;
  let pos = null;
  for (let k = 0; k < 30 && !pos; k++) {
    const a = (sg.ang || 0) + Math.PI + rand(-1, 1), r = 16 + rand(0, 6);
    const x = sg.camp.x + Math.cos(a) * r, y = sg.camp.y + Math.sin(a) * r;
    if (isWalkable(W, x, y)) pos = { x, y };
  }
  if (!pos) pos = walkPt(sg.camp.x + 12, sg.camp.y + 12);
  const g = spawnGroup(R.type, { pos, scale: R.men / 50 });
  if (!g) { L.relief = null; return; }
  if (R.ally) { for (const m of g.members) { m.tunic = R.col || m.tunic; m.livery = R.col || m.livery; } g.faction = R.ally; }
  g.relief = true; g.sucht = true; g.feud = sg.army; sg.army.feud = g; sg.army.engaged = false;
  g.home = { x: pos.x + rand(-30, 30), y: pos.y + rand(-30, 30) };
  sg.reliefG = g; sg.aAtRelief = sg.army.members.length;
  rebuildUnits();
  log(`Hörner im Rücken des Lagers! ${R.name} kommt ${siteName(sg.site)} zu Hilfe und greift die Belagerer an.`, 'gold');
}
// Entsatz sofort (kleine Kampagne, kampagne.js): Das Heer kommt jetzt, nicht erst mit dem nächsten Tag
export function entsatzJetzt(R) {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.L || sg.reliefG || !alive(sg.army)) return null;
  sg.L.relief = { day: G.s.day, ...R };
  spawnRelief(sg);
  return sg.reliefG || null;
}
// Kleine Kampagne (kampagne.js): Fällt dem Lager das Heer des Königs in den Rücken, lassen die Belagerer von der
// Palisade ab und wenden sich gegen den Entsatz (sonst fielen die Mauern, während der König schon vor dem Tor steht)
export function sturmAbbrechen() {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.L) return false;
  sg.stormNow = null; sg.keinSturm = true;
  if (sg.stage !== 'sturm') return false;
  stormRepelled(sg);
  if (G.siege === sg && alive(sg.army) && alive(sg.reliefG)) { sg.army.feud = sg.reliefG; sg.army.engaged = false; }
  return true;
}
function reliefTick(sg) {
  const rg = sg.reliefG;
  if (!rg) return;
  const L = sg.L;
  if (!alive(rg)) {
    sg.reliefG = null; L.relief = null; L.dMor -= 12; L.aMor += 6;
    if (alive(sg.army)) { sg.army.feud = sg.stage === 'sturm' && alive(sg.def) ? sg.def : null; }
    log(`Das Entsatzheer vor ${siteName(sg.site)} ist zerschlagen.`, 'bad');
    return;
  }
  if (!rg.feud && alive(sg.army)) rg.feud = sg.army;
  // Nach einem abgeschlagenen Sturm (backToCamp) hat das Heer keine Fehde mehr und zählt nicht mehr zu den Kämpfenden:
  // Solange der Entsatz da ist, kämpft es mit ihm
  if (alive(sg.army) && !sg.army.feud) sg.army.feud = rg;
  if (alive(sg.army) && sg.army.members.length <= Math.max(3, Math.round((sg.aAtRelief || 1) * 0.45))) {
    log(`Die Belagerer von ${siteName(sg.site)} fliehen vor dem Entsatzheer! Die Belagerung ist aufgehoben.`, 'gold');
    rg.feud = null; sg.reliefG = null; L.relief = null; sg.nachsetzer = rg;
    endSiege(sg, 'entsetzt');
  }
}

// Bannerschlacht ums Lager (banner.js): Schlägst du das Heer, ist die Burg entsetzt; verlierst du, sinkt drinnen der Mut
G.siegeFieldResult = (win) => {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.L) return;
  // Nach dem Ausfall: Die Garnison kehrt durch die Pforte auf ihre Posten zurück
  const sally = sg.sally;
  if (sally) {
    sg.sally = false;
    const gar = new Set(bannerList().filter(inBurg).map((b) => b.id));
    for (const u of troopList()) if (!u.dead && gar.has(u.banner)) { u.gpost = null; u.post = null; placeNear(u, sg.site.x, sg.site.y + 2.5, 2); }
    rebuildUnits();
  }
  if (win === 0) { log(`Du hast das Heer vor ${siteName(sg.site)} geschlagen! Die Belagerung ist aufgehoben.`, 'gold'); addRenown(10); if (!isOwnSite(sg.site) && sg.site.faction) changeRep(sg.site.faction, 8); endSiege(sg, 'entsetzt'); return; }
  if (win === 1) { sg.L.dMor -= 12; sg.L.aMor += 8; blNews(sg.L, sally ? 'Der Ausfall ist gescheitert, die Männer sind in die Burg zurückgeflohen.' : 'Ein Entsatzversuch ist vor dem Lager gescheitert.'); }
  else if (sally) { sg.L.aMor -= 6; blNews(sg.L, 'Nach dem Ausfall ziehen sich die Männer in die Burg zurück.'); }
  if (alive(sg.army)) { sg.army.engaged = false; sg.army.foes = null; sg.army.path = null; sg.army.wait = 0; }
};

// ---------------------------------------------------------------- Speichern
// Das Belagerungsbuch steht in G.s.belag (wird mit dem Spielstand gespeichert); dazu, was das Heer ausmacht
function saveLedger(sg) {
  if (!sg || sg.mirror || !sg.L || G.mp) { if (!sg) G.s.belag = null; return; }
  G.s.belag = {
    L: sg.L, site: sg.site.id, type: sg.army.type, camp: sg.camp, men: alive(sg.army) ? sg.army.members.length : 0, def: alive(sg.def) ? sg.def.members.length : 0,
    lead: !!sg.lead, side: sg.side || null, cmd: sg.cmd || null, noTake: !!sg.noTake, faction: sg.army.faction || null, herrHeer: sg.army.herrHeer || null, levy: sg.levy || 0,
  };
}
export function siegeSnapshot() { if (G.siege && G.siege.L) saveLedger(G.siege); else if (G.s && !G.siege) G.s.belag = null; }
// Nach dem Laden (main.js, startWorld): Lager, Heer und Besatzung stehen wieder, wo sie waren
export function restoreSiege() {
  const b = G.s && G.s.belag;
  if (!b || G.siege || G.mp) return false;
  G.s.belag = null;
  const s = G.world.sites.find((x) => x.id === b.site);
  if (!s || !GROUP_TYPES[b.type] || b.men < 2) return false;
  const pos = walkPt(b.camp.x, b.camp.y);
  let army;
  if (b.type === 'heer_spieler') {
    const mix = ['soldat', 'soeldner', 'armbrust', 'soldat', 'soeldner', 'soldat', 'armbrust', 'soeldner'];
    const list = [];
    for (let k = 0; k < b.men; k++) { const m = makeNpc(mix[k % mix.length], pos.x + rand(-1.5, 1.5), pos.y + rand(-1.5, 1.5), Math.floor((G.s.day - 1) / 8) + 1); m.tunic = playerColor(); m.livery = playerColor(); list.push(m); }
    army = spawnGroup(b.type, { pos, membersUnits: list });
  } else army = spawnGroup(b.type, { pos, scale: b.men / 50 });
  if (!army) return false;
  while (army.members.length > b.men) { const m = army.members.pop(); m.dead = true; }
  if (b.faction) army.faction = b.faction;
  if (b.herrHeer) army.herrHeer = b.herrHeer;
  for (const m of army.members) { m.x = pos.x + rand(-1.5, 1.5); m.y = pos.y + rand(-1.5, 1.5); }
  army.siege = true; army.path = null; army.wait = 0;
  const sg = G.siege = makeSiegeObj(s, army, b.camp, { lead: b.lead, koenig: !!(b.L && b.L.koenig) });
  sg.L = b.L; sg.side = b.side || (b.lead ? 'att' : undefined); sg.noTake = b.noTake; sg.levy = b.levy;
  if (b.cmd && G.cmdAdoptArmy && G.cmdAdoptArmy(b.cmd, army, s)) sg.cmd = b.cmd;
  sg.restoreDef = b.def;
  if (sg.L.inKeep) { sg.stage = 'belagerung'; sg.walls = null; sg.def = null; }
  else beginBlockade(sg);
  sg.restoreDef = null;
  rebuildUnits();
  return true;
}

// Ausgang ohne Zuschauer: Kräfteverhältnis aus Heer, Besatzung und Mauern, dazu etwas Glück
export function siegeOdds(site, attackers) {
  const garrison = npcGarrison(site);
  const walled = site.type === 'burg' || !!site.cityWall || !!site.palisade;
  const ratio = attackers / (garrison * (walled ? 2.2 : 1.4));
  return 1 / (1 + ratio * ratio);   // Wahrscheinlichkeit, dass die Stadt hält
}

// Fern vom Spieler: Ausgang auswürfeln, Häuser beschädigen, Tote zählen
function resolveAbstract(sg) {
  const houses = siteBuildings(sg.site.id);
  for (const b of houses) if (Math.random() < 0.35) damageBuilding(b, rand(0.2, 0.6));
  const pd = G.s.pendingDead || (G.s.pendingDead = {});
  if (sg.site.cemetery) pd[sg.site.id] = (pd[sg.site.id] || 0) + Math.floor(rand(4, 12));
  (G.s.deadDay || (G.s.deadDay = {}))[sg.site.id] = G.s.day;
  // Deine eigene Burg hält, wenn Mauern, Türme und Garnison stark genug sind
  // Eine eroberte Burg ebenso, nach Mauern, Besatzung und Kastellan
  const s = sg.site, mine = isHeld(s);
  const held = isHome(s) ? castleDefense() >= tagStaerke(40, 300) * rand(0.8, 1.2) : mine ? holdingHolds(s) : Math.random() < siegeOdds(s, sg.army ? sg.army.members.length : 40);
  if (isHome(s) && held) log(`Nachricht aus ${homeName()}: Die Besatzung hat die Belagerer abgewehrt.`, 'good');
  if (mine && held) log(`Nachricht aus ${s.name}: Die Besatzung hat die Belagerer abgewehrt.`, 'good');
  if (sg.lead) log(held ? `Nachricht aus dem Feldlager vor ${s.name}: Ohne dich hat dein Aufgebot die Burg nicht nehmen können und sich zerstreut.` : `Nachricht aus dem Feldlager vor ${s.name}: Dein Aufgebot hat die Burg auch ohne dich gestürmt.`, held ? 'bad' : 'gold');
  endSiege(sg, held ? 'abgewehrt' : 'gefallen', !held && (isHome(s) || sg.lead) ? false : true);
}

// Kleine Kampagne (kampagne.js): Es gibt nur eine Belagerung zur Zeit. Eine ferne, die dich nichts angeht, wird gleich
// ausgewürfelt, damit das Heer des Königs vor Nottingham nicht warten muss.
export function siegeAusrechnen() {
  const sg = G.siege;
  if (!sg || sg.mirror || concernsPlayer(sg)) return false;
  if (sg.cmd && G.cmdSiegeHandback && G.cmdSiegeHandback(sg)) { dissolveSiege(sg); return true; }
  resolveAbstract(sg);
  return !G.siege;
}
// Die Belagerung löst sich auf, ohne Ausgang (ein Heerführer belagert gerechnet weiter, heerfuehrer.js)
function dissolveSiege(sg) {
  closePassage(sg);
  openGates(sg);
  if (alive(sg.def)) { const i = G.groups.indexOf(sg.def); G.groups.splice(i, 1); for (const m of sg.def.members) m.dead = true; }
  for (const u of garrisonTroops()) u.post = null;
  G.siege = null; G.s.belag = null;
  rebuildUnits();
}

// Schäden an einer Heimburg: an deiner eigenen, beim Gastgeber auch an der eines Mitspielers (mpwelt.js schickt sie ihm,
// er brennt sie bei sich ab, und alle sehen sie über den gemeinsamen Stand seiner Burg)
function heimBrand(s, by, frac, vorburg = false, innen = 0) {
  if (isHome(s)) return burnOuterPlots(frac, by, vorburg, innen);
  if (s.mpHome === 'peer' && G.mpHeimBrand) G.mpHeimBrand(s, by, frac, vorburg, innen);
  return 0;
}

function endSiege(sg, how, quiet = false) {
  const s = sg.site, p = G.s.player, name = isHome(s) ? homeName() : s.name;
  const near = !quiet && Math.hypot(s.x - p.x, s.y - p.y) < 80;
  const mine = isHeld(s);
  const terms = !!sg.terms;
  // Entsatz zählt für den Ausgang wie eine abgewehrte Belagerung
  const how0 = how;
  if (how === 'entsetzt') how = 'abgewehrt';
  // Lebenslauf (Gefolge-Tafel): Warst du dabei, als Belagerer oder in der eigenen Burg, zählt die Belagerung
  if (!quiet && (sg.lead || sg.side || ((isHome(s) || isOwnSite(s) || mine) && near))) {
    const att = !!sg.lead || sg.side === 'att';
    laufFeld('belagerungen');
    if (att ? how === 'gefallen' : how !== 'gefallen') laufFeld('belagerungSiege');
  }
  if (G.onSiegeEnd) G.onSiegeEnd(sg, how);
  // Kleine Kampagne: Johann vor Ashcombe (kampagne.js)
  if (G.kampagneSiegeEnde) G.kampagneSiegeEnde(sg, how0);
  // Mehrspieler: Ein Mensch hat die Belagerung angeführt, gegen die Burg eines anderen oder als Gast (mpwelt.js)
  if ((sg.lead || sg.leadSeat || s.mpHome === 'peer') && G.pvpSiegeEnd && G.pvpSiegeEnd(sg, how)) {
    if (how === 'gefallen' && !terms) for (const b of siteBuildings(s.id)) if (Math.random() < 0.3) damageBuilding(b, rand(0.15, 0.35));
  } else if (sg.lead) {
    // Deine eigene Belagerung: Fällt die Burg, gehört sie dir (ergibt sie sich, bleiben die Häuser heil)
    if (how === 'gefallen') {
      if (!terms) for (const b of siteBuildings(s.id)) if (Math.random() < 0.3) damageBuilding(b, rand(0.15, 0.35));
      if (terms) { addRenown(6); log(`${name} ergibt sich dir. Du hältst Wort: Die Besatzung zieht frei ab, niemand wird geschändet. Das spricht sich herum.`, 'gold'); }
      conquer(sg);
    } else if (how === 'abgewehrt') log(how0 === 'entsetzt' ? `Ein Entsatzheer hat dein Aufgebot vor ${name} zersprengt.` : `Deine Belagerung von ${name} ist gescheitert. Die Überlebenden deines Aufgebots zerstreuen sich.`, 'bad');
    else log(`Dein Aufgebot zieht von ${name} ab, ohne die Burg genommen zu haben. Die Söldner gehen ihrer Wege.`, 'bad');
  } else if (mine) {
    // Das Heer eines Herrn in Fehde nimmt die Burg für sich (herrpolitik.js)
    holdingSiegeOver(s, how, alive(sg.def) ? sg.def.members.length : 0, sg.army && sg.army.faction, sg.army && sg.army.herrHeer);
    if (how === 'abgewehrt') log(how0 === 'entsetzt' ? `${name} ist entsetzt! Die Belagerer sind fort.` : `Die Belagerung deiner Burg ${name} ist abgeschlagen!`, 'good');
  } else if (how === 'gefallen') {
    if (!terms) for (const b of siteBuildings(s.id)) if (Math.random() < 0.4) damageBuilding(b, rand(0.2, 0.45));
    if (isHome(s)) {
      // Übergabe gegen freien Abzug: weniger Beute für den Feind, keine Brände. Gestürmt: Sie wüten auch im Hof.
      const k = terms ? 0.5 : 1;
      if (!terms) burnOuterPlots(0.5, sg.army && GROUP_TYPES[sg.army.type] ? GROUP_TYPES[sg.army.type].nom : 'Die Plünderer', 'alle', 0.3);
      const lost = Math.floor(G.s.gold * 0.2 * k * (G.keepPlunder ? G.keepPlunder() : 1));
      G.s.gold -= lost;
      for (const g of Object.keys(G.s.castle.storage)) G.s.castle.storage[g] = Math.floor(G.s.castle.storage[g] * (terms ? 0.75 : 0.6));
      log(terms ? `${name} ist übergeben. Die Besatzung zieht frei ab; die Feinde nehmen ${lost} Gold und einen Teil der Vorräte und ziehen wieder ab.` : `${name} wurde gestürmt und geplündert! Verloren: ${lost} Gold und ein Teil der Vorräte.`, 'bad');
      if (sg.army && sg.army.herrHeer && herrById(sg.army.herrHeer)) herrKasse(herrById(sg.army.herrHeer)).gold += lost;
    } else {
      const town = G.s.towns[s.id];
      if (town) for (const g of Object.keys(town.stock)) town.stock[g] = Math.floor(town.stock[g] * (terms ? 0.75 : 0.5));
      if (near) log(terms ? `${name} hat sich ergeben. Die Sieger ziehen ein, die Bewohner bleiben verschont.` : `${name} ist gefallen! Die Angreifer plündern die Stadt und ziehen ab.`, 'bad');
    }
  } else if (how === 'abgewehrt') {
    if (near || isHome(s)) log(how0 === 'entsetzt' ? `${name} ist entsetzt! Die Belagerer sind zersprengt.` : isHome(s) ? `Die Belagerung von ${name} ist abgeschlagen!` : `Die Belagerung von ${name} ist abgeschlagen. Die Verteidiger jubeln.`, 'good');
  } else if (near || isHome(s)) log(`Die Belagerer ziehen von ${name} ab.`, isHome(s) ? 'good' : '');
  if (!sg.lead && !mine) sideOutcome(sg, how, quiet);
  // Im Krieg: Fällt eine Grafschaftsburg, wechselt sie den Herrn
  // (Plündert ein Heerführer nur, etwa die Schotten in England, bleibt die Burg in der Hand ihres Herrn)
  if (!sg.lead && !sg.leadSeat && !mine && !isHome(s) && !s.mpHome && !sg.noTake) seatSiegeOver(s, sg.army, how);
  // Tore wieder auf (die Bresche bleibt, bis sie vermauert ist). Heer zieht heim, Besatzung kehrt in die Häuser zurück.
  closePassage(sg);
  openGates(sg);
  if (sg.gateBroken) sg.gateBroken = false;
  const army = sg.army;
  if (army && G.groups.includes(army)) { army.siegeDone = true; army.feud = null; army.engaged = false; army.stormTo = null; army.path = null; army.wait = rand(2, 5); army.peace = G.time + 120; if (sg.lead) army.home = { ...sg.camp }; }
  if (sg.def && G.groups.includes(sg.def)) { const i = G.groups.indexOf(sg.def); G.groups.splice(i, 1); for (const m of sg.def.members) m.dead = true; }
  if (sg.reliefG && G.groups.includes(sg.reliefG)) { sg.reliefG.feud = null; sg.reliefG.engaged = false; }
  // F17: Nach einem Entsatz ziehen die geschlagenen Belagerer nicht friedlich neben dem Entsatzheer her: Sie bekommen einen
  // kurzen Vorsprung, das Entsatzheer setzt ihnen nach, und holt es sie ein, kommt es zur Feldschlacht (units.js checkFeuds)
  const ns = sg.nachsetzer || sg.reliefG;
  if (how0 === 'entsetzt' && !quiet && !sg.lead && ns && !ns.mirror && ns.members.length && G.groups.includes(ns) && army && G.groups.includes(army) && army.members.length) {
    army.peace = G.time + 10;
    ns.peace = 0; ns.foe = army; ns.path = null; ns.wait = Math.min(ns.wait || 0, 2);
  }
  sg.nachsetzer = null;
  for (const u of garrisonTroops()) u.post = null;
  // Das Heer eines Heerführers: Mannstärke und weiteren Weg übernehmen
  if (sg.cmd) cmdSiegeOver(sg, how, quiet);
  if (quiet && army && G.groups.includes(army)) { const i = G.groups.indexOf(army); G.groups.splice(i, 1); for (const m of army.members) m.dead = true; }
  G.siege = null;
  G.s.belag = null;
  rebuildUnits();
}

// Für die Anzeige
function siegeWallText(sg) {
  const L = sg.L;
  if (!L) return sg.walls ? (sg.walls.st.open ? 'Bresche' : 'Mauer hält') : '';
  if (L.inKeep) return `Nur noch der Bergfried hält${L.keepBroken ? ', eine Ecke ist eingestürzt' : ''}`;
  const r = activeRing(L);
  if (!r) return 'Keine Mauer';
  const which = r.outer ? 'Äußerer Ring' : L.rings.length > 1 ? 'Innerer Ring' : 'Mauer';
  return r.hp <= 0 ? `${which}: Bresche` : `${which} (${MAUER_NAME[r.kind]}) zu ${Math.round(r.hp * 100)} % heil`;
}
export function siegeStatus() {
  const sg = G.siege;
  if (!sg) return null;
  const L = sg.L;
  return {
    name: isHome(sg.site) ? homeName() : sg.site.name, stage: sg.stage, att: sg.army.members.length, def: sg.mirror ? (sg.def ? sg.def.members.length : 0) : defCount(sg),
    x: sg.site.x, y: sg.site.y, army: GROUP_TYPES[sg.army.type].name, side: sg.side || null, camp: sg.camp, own: isOwnSite(sg.site), lead: !!sg.lead,
    wall: sg.walls ? (sg.walls.st.open ? -1 : Math.round((sg.walls.st.dmg || 0) * 100)) : null, gates: !!sg.gatesClosed,
    day: L ? G.s.day - L.day0 + 1 : 0, keep: !!(L && L.inKeep),
  };
}
// Für die Belagerungstafel (ui.js): alles, was beide Seiten wissen
export function siegeInfo() {
  const sg = G.siege;
  if (!sg || !sg.L) return null;
  const L = sg.L, mirror = !!sg.mirror;
  const ctx = mirror ? { aMen: sg.army.members.length, dMen: sg.def ? sg.def.members.length : 0, qa: 1, qd: 1 } : siegeCtx(sg);
  const entry = bestEntry(L);
  const ratio = mirror ? L.ratio || 0 : stormRatio(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd, entry || undefined);
  const role = isOwnSite(sg.site) || sg.side === 'def' ? 'def' : sg.lead || sg.side === 'att' ? 'att' : null;
  return {
    sg, L, role, day: G.s.day - L.day0 + 1, aMen: ctx.aMen, dMen: ctx.dMen, entry, ratio, factor: mirror ? L.factor || 0 : stormFactor(sg, entry || undefined),
    food: mirror ? L.food : foodDays(sg, ctx.dMen), wall: siegeWallText(sg), kind: activeKind(L),
    stocks: mirror ? null : { stein: defStock(sg, 'stein'), pech: defStock(sg, 'pech'), brand: defStock(sg, 'brand') },
    yieldP: mirror ? L.yieldP || 0 : yieldChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd), bribeP: mirror ? L.bribeP || 0 : bribeChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd), bribeCost: mirror ? L.bribeCost || 0 : bribePrice(sg, ctx.aMen),
    home: isHome(sg.site), inKeep: !!L.inKeep,
  };
}

// ---------------------------------------------------------------- Mehrspieler: Taten der Gäste beim Gastgeber
// Aussichten für die Tafel der Gäste (mpwelt.js schickt sie im Belagerungsbuch mit)
export function siegeBoardOdds(sg) {
  if (!sg || sg.mirror || !sg.L) return null;
  const ctx = siegeCtx(sg), entry = bestEntry(sg.L);
  return {
    ratio: +stormRatio(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd, entry || undefined).toFixed(2), factor: +stormFactor(sg, entry || undefined).toFixed(2),
    yieldP: +yieldChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd).toFixed(3), bribeP: +bribeChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd).toFixed(3), bribeCost: bribePrice(sg, ctx.aMen),
  };
}
// Was ein Gast tut (Befehl belagerungTat): Werke in Auftrag geben (er führt und hat bezahlt), zum Sturm blasen,
// verhandeln, das Lager abbrechen (er führt), den Abzug erkaufen (er verteidigt; er zahlt, wenn sie annehmen)
export function siegeActFor(seat, act, id) {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.L || !seat) return { ok: false, msg: 'Hier wird nicht mehr belagert.' };
  const L = sg.L, side = sg.sides ? sg.sides[seat] : null, lead = sg.leadSeat === seat, att = lead || side === 'att';
  if (act === 'werk') {
    if (!lead) return { ok: false, msg: 'Die Werke baut, wer die Belagerung führt.' };
    if (sg.stage === 'sturm') return { ok: false, msg: 'Gerade wird gestürmt.' };
    if (!SIEGE_WORKS[id]) return { ok: false };
    const why = canBuildWork(L, id);
    if (why) return { ok: false, msg: why };
    startWork(L, id);
    blNews(L, `Auf Befehl ihres Herrn beginnen die Zimmerleute: ${SIEGE_WORKS[id].name}.`);
    return { ok: true };
  }
  if (act === 'sturm') {
    if (!att) return { ok: false, msg: 'Zum Sturm ruft nur, wer zu den Belagerern gehört.' };
    if (sg.stage !== 'belagerung') return { ok: false, msg: 'Gerade wird nicht belagert.' };
    if (L.inKeep) { stormKeep(sg); return { ok: true }; }
    const e = bestEntry(L);
    if (!e) return { ok: false, msg: 'Noch gibt es keinen Weg hinein: keine Bresche, keine Leitern, kein Turm und keine Ramme.' };
    if (sg.stormNow || sg.storm) return { ok: false, msg: 'Der Sturm ist schon befohlen.' };
    sg.stormNow = e; sg.storm = true;
    if (sg.walls && !sg.walls.st.open) sg.shotT = Math.min(sg.shotT ?? 1, 1);
    return { ok: true };
  }
  if (act === 'verhandeln') {
    if (!att) return { ok: false, msg: 'Verhandeln kann nur, wer zu den Belagerern gehört.' };
    if (L.talkedBy && L.talkedBy[seat] === G.s.day) return { ok: false, msg: 'Heute hat die Besatzung schon einen Unterhändler empfangen.' };
    (L.talkedBy || (L.talkedBy = {}))[seat] = G.s.day;
    // Gehört die Burg einem Mitspieler, entscheidet er selbst (mpwelt.js)
    const mensch = G.siegeMensch && G.siegeMensch(sg, 'verhandeln', seat, 0);
    if (mensch) return mensch;
    const ctx = siegeCtx(sg), ch = yieldChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd);
    if (Math.random() < ch) { sg.terms = true; endSiege(sg, 'gefallen'); return { ok: true }; }
    L.dMor = Math.min(100, L.dMor + 2);
    return { ok: false };
  }
  if (act === 'abzug') {
    if (!lead) return { ok: false, msg: 'Das Lager bricht nur ab, wer die Belagerung führt.' };
    endSiege(sg, 'abgezogen');
    return { ok: true };
  }
  if (act === 'freikauf') {
    if (side !== 'def') return { ok: false, msg: 'Den Abzug erkauft, wer die Burg verteidigt.' };
    if (L.bribedBy && L.bribedBy[seat] === G.s.day) return { ok: false, msg: 'Der Hauptmann hat heute schon einen Boten von dir empfangen.' };
    (L.bribedBy || (L.bribedBy = {}))[seat] = G.s.day;
    const ctx = siegeCtx(sg), price = bribePrice(sg, ctx.aMen);
    // Führt ein Mitspieler die Belagerer, entscheidet er selbst und bekommt das Gold (mpwelt.js)
    const mensch = G.siegeMensch && G.siegeMensch(sg, 'freikauf', seat, price);
    if (mensch) return mensch;
    if (Math.random() < bribeChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd)) { endSiege(sg, 'abgezogen'); return { ok: true, price }; }
    return { ok: false };
  }
  return { ok: false };
}

// ---------------------------------------------------------------- Was du in der Belagerung tun kannst
// Werk bauen (du führst): Holz und Eisen aus deiner Ladung; was fehlt, schlagen und schmieden Leute aus dem Umland gegen Gold
export function workPrice(id) {
  const c = SIEGE_WORKS[id].cost, out = { gold: 0, take: {} };
  for (const [k, v] of Object.entries(c)) {
    const have = G.s.cargo[k] || 0, use = Math.min(have, v);
    out.take[k] = use;
    out.gold += Math.ceil((v - use) * (GOODS[k] ? GOODS[k].base : 10) * 1.3);
  }
  return out;
}
export function workBlock(id) {
  const sg = G.siege;
  // Beim Gast (Mehrspieler) rechnet der Gastgeber die Belagerung; führt der Gast sie, gibt er die Werke in Auftrag
  if (!sg || !sg.L || (sg.mirror && !sg.lead)) return 'Hier wird nicht belagert.';
  if (!sg.lead) return 'Die Werke baut, wer die Belagerung führt.';
  if (sg.mirror && (sg.L.build || []).some((b) => b.pend)) return 'Der Bote ist noch unterwegs ins Lager.';
  if (sg.stage === 'sturm') return 'Gerade wird gestürmt.';
  const why = canBuildWork(sg.L, id);
  if (why) return why;
  if (G.s.gold < workPrice(id).gold) return `Dafür fehlt Gold (${workPrice(id).gold}).`;
  return null;
}
export function buildSiegeWork(id) {
  const why = workBlock(id);
  if (why) { log(why, 'bad'); return false; }
  const sg = G.siege, pr = workPrice(id);
  for (const [k, v] of Object.entries(pr.take)) if (v) { G.s.cargo[k] -= v; if (G.s.cargo[k] <= 0) delete G.s.cargo[k]; }
  G.s.gold -= pr.gold;
  const w = SIEGE_WORKS[id];
  if (sg.mirror) {
    // Mehrspieler: Bezahlt wird hier, gebaut im Lager beim Gastgeber; sagt der Nein, kommt das Geld zurück
    const pend = { id, left: w.days, pend: true };
    sg.L.build.push(pend);
    if (G.mpSiegeAct) G.mpSiegeAct('werk', id, (r) => {
      const i = sg.L.build.indexOf(pend);
      if (i >= 0) sg.L.build.splice(i, 1);
      if (r && r.ok) { log(`Im Lager vor ${sg.site.name} beginnen die Zimmerleute mit ${w.name === 'Blide' ? 'einer Blide' : `dem Werk: ${w.name}`}. Fertig in ${w.days} ${w.days === 1 ? 'Tag' : 'Tagen'}.`, 'good'); return; }
      for (const [k, v] of Object.entries(pr.take)) if (v) G.s.cargo[k] = (G.s.cargo[k] || 0) + v;
      G.s.gold += pr.gold;
      log((r && r.msg) || 'Das Lager nimmt den Auftrag nicht an.', 'bad');
    });
    return true;
  }
  startWork(sg.L, id);
  log(`Im Lager vor ${sg.site.name} beginnen die Zimmerleute ${id === 'leitern' ? 'mit den Sturmleitern' : id === 'stollen' ? 'den Stollen zu graben' : `mit ${w.name === 'Blide' ? 'einer Blide' : `dem ${w.name}`}`}. Fertig in ${w.days} ${w.days === 1 ? 'Tag' : 'Tagen'}.`, 'good');
  saveLedger(sg);
  return true;
}
// Unterhändler: freier Abzug für die Besatzung, wenn sie übergibt (du greifst an)
export function siegeTalk() {
  const sg = G.siege;
  if (!sg || !sg.L || !(sg.lead || sg.side === 'att')) return false;
  const L = sg.L;
  // Mehrspieler: Der Unterhändler geht beim Gastgeber hinüber, die Antwort kommt zurück
  if (sg.mirror) {
    if (L.talked === G.s.day) { log('Heute hat die Besatzung schon einen Unterhändler empfangen.', 'bad'); return false; }
    L.talked = G.s.day;
    if (G.mpSiegeAct) G.mpSiegeAct('verhandeln', null, (r) => (r && r.wait ? log(r.msg, 'info') : log(r && r.ok ? `Dein Unterhändler kehrt zurück: ${sg.site.name} nimmt an. Freier Abzug für die Besatzung, Schonung für die Bewohner.` : (r && r.msg) || `„Holt sie euch doch!“ Die Besatzung von ${sg.site.name} schickt deinen Unterhändler zurück.`, r && r.ok ? 'gold' : 'bad')));
    return true;
  }
  if (L.talked === G.s.day) { log('Heute hat die Besatzung schon einen Unterhändler empfangen.', 'bad'); return false; }
  L.talked = G.s.day;
  const mensch = G.mp && G.siegeMensch && G.siegeMensch(sg, 'verhandeln', G.mp.seat, 0);
  if (mensch) { log(mensch.msg, mensch.wait ? 'info' : 'bad'); return true; }
  const ctx = siegeCtx(sg), ch = yieldChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd);
  if (Math.random() < ch) {
    log(`Dein Unterhändler kehrt zurück: ${sg.site.name} nimmt an. Freier Abzug für die Besatzung, Schonung für die Bewohner.`, 'gold');
    sg.terms = true;
    if (!sg.lead) { changeRep(sg.site.faction, 3); addRenown(3); }
    endSiege(sg, 'gefallen');
    return true;
  }
  L.dMor = Math.min(100, L.dMor + 2);
  log(`„Holt sie euch doch!“ Die Besatzung von ${sg.site.name} schickt deinen Unterhändler zurück.`, 'bad');
  return false;
}
// Abzug erkaufen (du verteidigst): Gold für das Heer, wenn es heimzieht
export function siegeBribe() {
  const sg = G.siege;
  if (!sg || !sg.L || !(isOwnSite(sg.site) || sg.side === 'def')) return false;
  // Mehrspieler: Der Hauptmann der Belagerer steht beim Gastgeber; bezahlt wird nur, wenn er annimmt
  if (sg.mirror) {
    const L = sg.L, price = L.bribeCost || 0;
    if (L.bribed === G.s.day) { log('Der Hauptmann hat heute schon einen Boten von dir empfangen.', 'bad'); return false; }
    if (!price || G.s.gold < price) { log(`Für den Abzug verlangen sie ${price || 'viel'} Gold.`, 'bad'); return false; }
    L.bribed = G.s.day;
    if (G.mpSiegeAct) G.mpSiegeAct('freikauf', null, (r) => {
      if (r && r.wait) { log(r.msg, 'info'); return; }
      if (r && r.ok) { G.s.gold -= r.price || price; log(`Der Hauptmann der Belagerer nimmt ${r.price || price} Gold und bricht das Lager ab.`, 'gold'); }
      else log((r && r.msg) || 'Der Hauptmann lacht: „Wozu Gold, wenn ich bald alles habe?“', 'bad');
    });
    return true;
  }
  const L = sg.L, ctx = siegeCtx(sg), price = bribePrice(sg, ctx.aMen);
  if (L.bribed === G.s.day) { log('Der Hauptmann hat heute schon einen Boten von dir empfangen.', 'bad'); return false; }
  if (G.s.gold < price) { log(`Für den Abzug verlangen sie ${price} Gold.`, 'bad'); return false; }
  L.bribed = G.s.day;
  const mensch = G.mp && G.siegeMensch && G.siegeMensch(sg, 'freikauf', G.mp.seat, price);
  if (mensch) { log(mensch.msg, mensch.wait ? 'info' : 'bad'); return true; }
  if (Math.random() < bribeChance(sg, ctx.aMen, ctx.dMen, ctx.qa, ctx.qd)) {
    G.s.gold -= price;
    log(`Der Hauptmann der Belagerer nimmt ${price} Gold und bricht das Lager ab.`, 'gold');
    endSiege(sg, 'abgezogen');
    return true;
  }
  log('Der Hauptmann lacht: „Wozu Gold, wenn ich bald alles habe?“', 'bad');
  return false;
}
// Der Mensch auf der anderen Seite hat geantwortet (mpwelt.js, nur beim Gastgeber): Übergabe oder Abzug
export function siegeVerhAus(art, ja) {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.L) return false;
  if (!ja) { if (art === 'verhandeln') sg.L.dMor = Math.min(100, sg.L.dMor + 2); return false; }
  if (art === 'verhandeln') { sg.terms = true; endSiege(sg, 'gefallen'); return true; }
  if (art === 'freikauf') { endSiege(sg, 'abgezogen'); return true; }
  return false;
}
// Auf den Herold antworten (deine Burg): Übergabe gegen freien Abzug annehmen oder ablehnen
export function answerHerald(yes) {
  const sg = G.siege;
  if (!sg || !sg.L || !sg.L.offer) return false;
  sg.L.offer = null;
  if (yes) { sg.terms = true; endSiege(sg, 'gefallen'); return true; }
  sg.L.dMor = Math.min(100, sg.L.dMor + 4);
  log('Der Herold reitet zurück. Auf der Mauer jubeln deine Männer.', 'good');
  return true;
}
// Ausfall wagen (du verteidigst): Werke in Brand stecken
export function siegeSally() {
  const sg = G.siege;
  if (!sg || !sg.L || sg.mirror || !(isOwnSite(sg.site) || sg.side === 'def') || sg.stage !== 'belagerung') return false;
  const L = sg.L;
  if (G.s.day - L.sallied < 2) { log('Die Männer sind vom letzten Ausfall noch erschöpft.', 'bad'); return false; }
  const ctx = siegeCtx(sg);
  for (const e of sallyResult(sg, ctx)) { if (e.k === 'tod') { if (e.side === 'a') dropMembers(sg.army, e.n); else dropDefenders(sg, e.n); } }
  rebuildUnits();
  log(L.news[L.news.length - 1].text, 'info');
  saveLedger(sg);
  return true;
}
// Boten um Hilfe schicken (du verteidigst): Ein Verbündeter schickt ein Heer, wenn der Bote durchkommt
export function siegeHelpBlock() {
  const sg = G.siege;
  if (!sg || !sg.L || sg.mirror) return 'Hier wird nicht belagert.';
  if (!(isOwnSite(sg.site) || sg.side === 'def')) return 'Um Hilfe rufen die Belagerten.';
  if (sg.L.relief) return `Ein Entsatzheer ist unterwegs (${sg.L.relief.name}).`;
  if (G.s.day - sg.L.asked < 4) return 'Der letzte Bote ist noch unterwegs.';
  if (!helpers(sg).length) return isOwnSite(sg.site) ? 'Du hast keine Verbündeten, die ein Heer schicken könnten.' : 'Die Herren dieses Ortes haben kein Heer in der Nähe.';
  return null;
}
function helpers(sg) {
  if (isOwnSite(sg.site)) return Object.keys(FACTIONS).filter((f) => isAlly(f) && armyOfFaction(f)).map((f) => ({ f, t: armyOfFaction(f) }));
  const t = armyOfFaction(sg.site.faction);
  return t ? [{ f: sg.site.faction, t }] : [];
}
export function siegeAskHelp() {
  const why = siegeHelpBlock();
  if (why) { log(why, 'bad'); return false; }
  const sg = G.siege, L = sg.L;
  L.asked = G.s.day;
  if (L.works.ring && Math.random() < 0.5) { log('Dein Bote wird am Belagerungsring gefasst. Man hängt ihn vor den Augen der Besatzung.', 'bad'); L.dMor -= 4; return false; }
  const h = pick(helpers(sg));
  const men = randInt(30, 60);
  L.relief = { day: G.s.day + randInt(3, 6), men, type: h.t, name: GROUP_TYPES[h.t].nom, ally: isOwnSite(sg.site) ? h.f : null };
  log(`Dein Bote ist durch! ${GROUP_TYPES[h.t].nom} will in ${L.relief.day - G.s.day} Tagen mit etwa ${men} Mann zum Entsatz kommen. Haltet aus!`, 'gold');
  saveLedger(sg);
  return true;
}

// ---------------------------------------------------------------- Seitenwahl
// Im Feldlager oder in der belagerten Stadt kannst du dich einer Seite anschließen.
// Verteidiger: Die Wachen lassen dich durch die Pforte ein, ihr haltet gemeinsam die Bresche. Hält die Stadt, dankt sie dir.
// Belagerer: Du bläst mit zum Sturm, die Besatzung greift dich an. Fällt die Stadt, bekommst du einen Beuteanteil.
export function siegeAt(site) { return G.siege && G.siege.site === site ? G.siege : null; }
export function nearSiegeCamp(r = 5) {
  const sg = G.siege, p = G.s.player;
  return !!sg && sg.stage !== 'anmarsch' && !isOwnSite(sg.site) && Math.hypot(sg.camp.x - p.x, sg.camp.y - p.y) < r;
}
// Im Sturm (units.js): Wer noch vor der Mauer steht, läuft keinem nach, den er nicht erreichen kann (Schützen auf der
// Mauer, Leute im Hof), sondern folgt dem Haufen zum Einstieg; nur wer ihm ganz nah ist, wird angegangen
G.siegeSkip = (m, g, e) => {
  const sg = G.siege;
  if (!sg || sg.army !== g || sg.stage !== 'sturm' || !sg.walls) return false;
  const ins = sg.walls.inside;
  // Schützen schießen von draußen auf die Mauer, nur wer zuschlagen muss, drängt zum Einstieg
  if (m.st.ranged || ins(m.x, m.y)) return false;
  if (!ins(e.x, e.y) && !e.post) return false;
  return Math.hypot(e.x - m.x, e.y - m.y) > 1.6;
};
// Belagert jemand deine Burg (oder einen Ort, an dessen Seite du stehst)? Dann ist sein Heer dein Feind, gleich wie du zu
// seiner Partei stehst (main.js: angreifen ohne Rückfrage)
G.siegeVsMe = () => { const sg = G.siege; return !!sg && !sg.mirror && (isHome(sg.site) || isOwnSite(sg.site) || sg.side === 'def'); };
// Ausfall mit deinen Bannern: Durch die Pforte hinaus vor die Mauer, die Garnison mit dir, und es kommt zur Bannerschlacht
// gegen das Lager. Siegst du, ist die Belagerung aufgehoben; verlierst du, sinkt der Mut in der Burg.
function sallyMen() {
  const sg = G.siege, s = sg.site;
  return troopList().filter((u) => !u.dead && !u.probe && Math.hypot(u.x - s.x, u.y - s.y) < 40);
}
export function sallyBlock() {
  const sg = G.siege;
  if (!sg || !sg.L || sg.mirror) return 'Hier wird nicht belagert.';
  if (!G.siegeVsMe()) return 'Einen Ausfall machen die Belagerten.';
  if (sg.stage === 'anmarsch') return 'Das Heer ist noch im Anmarsch.';
  if (sg.stage !== 'belagerung') return 'Gerade wird gestürmt.';
  if (sg.L.inKeep) return 'Aus dem Bergfried heraus gibt es keinen Ausfall mehr.';
  if (G.bb || G.battle) return 'Es wird schon gekämpft.';
  if (!alive(sg.army)) return 'Vor der Mauer steht niemand mehr.';
  if (sallyMen().length < 6) return 'Für einen Ausfall brauchst du mindestens sechs Mann deiner Banner in der Burg (im Feld oder in der Garnison).';
  return null;
}
export function sallyOut() {
  const why = sallyBlock();
  if (why) { log(why, 'bad'); return false; }
  const sg = G.siege, s = sg.site, p = G.s.player, L = sg.L;
  const men = sallyMen();
  // Sammelplatz vor der Mauer, zum Lager hin
  const R = Math.max(8, ...L.rings.map((r) => r.R || 0)) + 4;
  const ang = Math.atan2(sg.camp.y - s.y, sg.camp.x - s.x);
  const spot = walkPt(s.x + Math.cos(ang) * R, s.y + Math.sin(ang) * R);
  placeNear(p, spot.x, spot.y, 1.5); p.path = null;
  for (const c of partyMembers()) placeNear(c, p.x, p.y, 2);
  for (const u of men) { u.gpost = null; u.post = null; u.holdPos = null; placeNear(u, p.x, p.y, 4); }
  rebuildUnits();
  sg.sally = true;
  if (!startBannerBattle([sg.army], { sally: true })) { sg.sally = false; log('Der Ausfall kommt nicht zustande.', 'bad'); return false; }
  log(`Ausfall! Die Pforte von ${siteName(s)} geht auf, ${men.length} Mann folgen dir hinaus vor die Mauer und gehen auf das Lager los.`, 'gold');
  return true;
}
export function isSiegeGroup(g) { const sg = G.siege; return !!sg && !!g && (g === sg.army || g === sg.def); }

export function sideBlock(side) {
  const sg = G.siege;
  if (!sg) return 'Hier wird nicht mehr belagert.';
  const s = sg.site;
  if (isOwnSite(s)) return 'Deine eigene Burg verteidigst du ohnehin.';
  if (sg.lead) return 'Du führst diese Belagerung selbst.';
  const fa = sg.army.faction, fs = s.faction;
  if (sg.side === side) return 'Auf dieser Seite stehst du schon.';
  if (sg.side) return `Du hast dich schon ${sg.side === 'def' ? 'den Verteidigern' : 'den Belagerern'} angeschlossen.`;
  // Mehrspieler: nicht an die Seite eines Mitspielers, mit dem du in Fehde liegst
  const feud = (seat) => !!seat && !!G.pvpWithSeat && G.pvpWithSeat(seat) === 'fehde';
  if (side === 'att' && feud(sg.leadSeat)) return 'Mit dem Anführer dieses Aufgebots liegst du in Fehde.';
  if (side === 'def' && feud(humanOwnerSeat(s))) return 'Mit dem Herrn dieser Burg liegst du in Fehde.';
  if (side === 'att') {
    if (sg.army.provoked || sg.army.engaged) return 'Du hast das Heer schon angegriffen. Im Lager will dich niemand sehen.';
    if (isHostileFaction(fa)) return `Der Hauptmann lässt dich nicht ins Lager. ${parteiLeute(fa, 'sind', 'ist')} dir feindlich gesinnt.`;
  } else {
    if (sg.def && (sg.def.provoked || sg.def.engaged)) return 'Du hast die Besatzung schon angegriffen.';
    if (isHostileFaction(fs)) return `Die Besatzung traut dir nicht. ${parteiLeute(fs, 'sind', 'ist')} dir feindlich gesinnt.`;
  }
  return null;
}

// Was dir die Seiten in Aussicht stellen (für die Tafel)
export function sideOffer() {
  const sg = G.siege;
  if (!sg) return null;
  const s = sg.site;
  const thanks = s.type === 'stadt' ? 240 : s.type === 'burg' ? 200 : 130;
  const share = Math.round(125 * (s.type === 'stadt' ? 1.4 : 1) / 10) * 10;
  return { thanks, share, fa: sg.army.faction, fs: s.faction };
}

export function joinSiege(side) {
  const why = sideBlock(side);
  if (why) { log(why, 'bad'); return false; }
  const sg = G.siege, s = sg.site, army = sg.army;
  sg.side = side;
  if (sg.mirror && G.onSiegeSide) G.onSiegeSide(side);
  if (side === 'def') {
    army.provoked = true;
    changeRep(army.faction, -5);
    log(sg.walls ? `Du stellst dich auf die Seite von ${s.name}. Am Tor lassen dich die Wachen durch die Pforte ein (E). Halte mit der Besatzung aus, bis Entsatz kommt oder die Belagerer aufgeben!` : `Du stellst dich auf die Seite von ${s.name}. Kämpf mit der Besatzung gegen das Heer!`, 'good');
  } else {
    changeRep(s.faction, -8);
    changeRep(army.faction, 3);
    if (sg.def) sg.def.provoked = true;
    log(`Du reihst dich bei den Belagerern vor ${s.name} ein. Der Hauptmann nickt dir zu: „Gestürmt wird, wenn die Mauer offen ist und wir genug sind. Bis dahin hungern wir sie aus.“`, 'good');
  }
  saveLedger(sg);
  return true;
}

// Testmodus: die laufende Belagerung sofort beenden ('gefallen', 'abgewehrt', 'abgezogen')
export function endSiegeNow(how) { const sg = G.siege; if (!sg || sg.mirror) return false; endSiege(sg, how); return true; }

// Deine eigene Belagerung abbrechen: Die Söldner ziehen ab
export function abortOwnSiege() {
  const sg = G.siege;
  if (!sg || !sg.lead) return false;
  // Mehrspieler: Das Heer steht beim Gastgeber; er bricht das Lager ab und meldet das Ende allen
  if (sg.mirror) { if (G.mpSiegeAct) G.mpSiegeAct('abzug', null, (r) => { if (!(r && r.ok)) log((r && r.msg) || 'Der Bote erreicht das Lager nicht.', 'bad'); }); return true; }
  endSiege(sg, 'abgezogen');
  return true;
}

// Sturm auf dein Zeichen: nur, wenn es einen Weg hinein gibt (Bresche, Turm, Ramme, Leitern)
export function canCallStorm() {
  const sg = G.siege;
  if (!sg || sg.side !== 'att' || sg.stage !== 'belagerung') return false;
  if (sg.mirror) return !sg.storm && (!sg.L || !!sg.L.inKeep || !!bestEntry(sg.L));
  return !!sg.L && !!bestEntry(sg.L) && !sg.stormNow;
}
export function callStorm() {
  if (!canCallStorm()) return false;
  const sg = G.siege;
  if (sg.mirror) {
    // Mehrspieler: Ob es einen Weg hinein gibt, weiß das Lager beim Gastgeber
    if (G.mpSiegeAct) G.mpSiegeAct('sturm', null, (r) => { if (r && r.ok) { sg.storm = true; log(`Auf dein Zeichen bläst das Heer vor ${sg.site.name} zum Sturm!`, 'bad'); } else log((r && r.msg) || 'Das Heer bläst nicht zum Sturm.', 'bad'); });
    return true;
  }
  if (sg.L.inKeep) { stormKeep(sg); return true; }
  sg.stormNow = bestEntry(sg.L);
  return true;
}

// Wer sich einer Seite angeschlossen hat, wird von der anderen angegriffen, sobald er in der Nähe ist
function keepSides(sg) {
  if (!sg.side) return;
  const p = G.s.player, army = sg.army, def = sg.def;
  const near = (g, r) => g.members.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < r);
  if (p.dead) return;
  if (sg.side === 'def') {
    if (!army.engaged && near(army, 30)) army.engaged = true;
  } else if (alive(def) && !def.engaged && near(def, 26)) def.engaged = true;
}

// Dank, Beute und Folgen für deine Seite
export function sideOutcome(sg, how, quiet) {
  const side = sg.side, s = sg.site;
  // Die eigene Burg (auch im Mehrspieler die, die man verteidigt): kein Dank und keine Beute der Stadt
  if (!side || isHome(s) || isOwnSite(s)) return;
  const fs = (FACTIONS[s.faction] || { short: 'Bürger' }).short, fa = (FACTIONS[sg.army && sg.army.faction] || { short: 'Angreifer' }).short;
  if (quiet) {
    log(`Nachricht aus ${s.name}: ${how === 'gefallen' ? 'Die Stadt ist gefallen.' : 'Die Belagerung ist vorbei.'} Du warst nicht mehr dabei.`);
    return;
  }
  const offer = sideOffer();
  if (side === 'def') {
    if (how !== 'abgewehrt') { log(how === 'gefallen' ? `Trotz deiner Hilfe ist ${s.name} gefallen.` : `Die Belagerer ziehen von ${s.name} ab. Die Stadt dankt dir.`, how === 'gefallen' ? 'bad' : 'good'); if (how === 'abgezogen') { changeRep(s.faction, 6); addRenown(6); } return; }
    const gold = Math.round((offer.thanks * rand(0.85, 1.15)) / 10) * 10;
    G.s.gold += gold;
    changeRep(s.faction, 10);
    addRenown(15);
    (G.s.rescued || (G.s.rescued = {}))[s.id] = G.s.day;
    log(`${s.name} ist gerettet! Man feiert dich auf dem Markt. Dank der Stadt: ${gold} Gold, Ansehen bei den ${fs} +10, Ruhm +15.`, 'gold');
    return;
  }
  if (how !== 'gefallen') { log(`Die Belagerung von ${s.name} ist gescheitert. Die ${fs} werden dir das nicht so bald vergessen.`, 'bad'); return; }
  const gold = Math.round((offer.share * rand(0.75, 1.3) * (sg.terms ? 0.6 : 1)) / 10) * 10;
  G.s.gold += gold;
  const loot = [`${gold} Gold`];
  const town = G.s.towns[s.id];
  if (town && !sg.terms) {
    const goods = Object.entries(town.stock).filter(([, n]) => n > 2).sort(() => Math.random() - 0.5).slice(0, 2);
    for (const [g, n] of goods) {
      const k = Math.min(Math.ceil(n / 3), randInt(4, 8), cargoFree());
      if (k <= 0) continue;
      addCargo(g, k); town.stock[g] -= k;
      loot.push(`${k} ${goodName(g)}`);
    }
  }
  changeRep(sg.army.faction, 8);
  changeRep(s.faction, sg.terms ? -3 : -6);
  addRenown(8);
  if (!sg.terms) { const bl = G.s.blight || (G.s.blight = {}); bl[s.id] = Math.max(bl[s.id] || 0, G.s.day + 6); }
  log(sg.terms ? `${s.name} hat sich ergeben, ohne dass Blut floss. Dein Anteil: ${loot.join(', ')}. Ansehen bei den ${fa} +8, bei den ${fs} −3.` : `${s.name} ist gefallen, und du warst unter den Ersten auf der Mauer. Dein Beuteanteil: ${loot.join(', ')}. Ansehen bei den ${fa} +8, bei den ${fs} −6.`, 'gold');
}
