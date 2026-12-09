// Testmodus: Cheats zum Ausprobieren. Unendlich Gold und Rohstoffe, unverwundbar, sofort bauen,
// Sofortreise über die Karte, dazu Knöpfe, die Ereignisse sofort auslösen. Taste F9 oder Menü.

import { G, log, NUR_ENGLAND } from './state.js';
import { claimShire, shireAt, HOME_SHIRE, SHIRES } from './shires.js';
import { GOOD_IDS, FACTION_IDS, BUILDINGS, BUILDING_IDS, DAYS_PER_SEASON, DAY_LEN } from './data.js';
import { passHours } from './sim.js';
import { finishConstruction, castleSite, refreshCastleBlock, castlePlots, castleLayout } from './castle.js';
import { OUTER_ONLY, STACKABLE } from './plots.js';
import { partyMembers, placeNear, rebuildUnits, startBattle, computeStats, grantXp, xpNeeded, spawnPeasants, spawnGroup, engageGroup } from './units.js';
import { changeRep, addRenown } from './politics.js';
import { startSiege } from './siege.js';
import { igniteHouse, siteHouses, standing } from './dynamics.js';
import { cheatTourney } from './tournament.js';
import { cheatHanging } from './justice.js';
import { groundZ, landAt } from './world.js';
import { refreshCastleHerd } from './animals.js';
import { isoX, isoY } from './iso.js';
import { bannerList, troopList, makeTroop, bannerRoom, newBanner, bnOpenSpot } from './banner.js';
import { extrasPool } from './reliquien.js';
import { flotteSofort } from './flotte.js';
import { grantHolding, isOwnSite, besiegeBlock, startOwnSiege, levyCost, SIEGE_RENOWN } from './holdings.js';

export const CHEATS = {
  gold: 'Unendlich Gold',
  res: 'Unendlich Rohstoffe und Vorräte',
  god: 'Unverwundbar (du und dein Gefolge)',
  build: 'Sofort bauen',
  reise: 'Sofortreise über die Karte',
};

// Die England-Ausgabe (state.js NUR_ENGLAND) hat keinen Testmodus: Schalter und Proben wirken dort nicht
export function cheatOn(k) { return !NUR_ENGLAND && !!(G.s && G.s.cheat && G.s.cheat[k]); }
export function anyCheat() { return !NUR_ENGLAND && !!(G.s && G.s.cheat && Object.values(G.s.cheat).some(Boolean)); }

export function toggleCheat(k) {
  if (!CHEATS[k] || NUR_ENGLAND) return;
  if (!G.s.cheat) G.s.cheat = {};
  G.s.cheat[k] = !G.s.cheat[k];
  log(`Testmodus: ${CHEATS[k]} ${G.s.cheat[k] ? 'an' : 'aus'}.`, 'gold');
  if (G.s.cheat[k] && k === 'build' && G.s.castle.construction) { G.s.castle.construction.done = G.s.day; finishConstruction(); }
  updateCheats();
}

// Jedes Bild: Kasse und Lager auffüllen, Lebenspunkte voll halten
export function updateCheats() {
  const c = G.s && G.s.cheat;
  if (!c || NUR_ENGLAND) return;
  if (c.gold && G.s.gold < 99999) G.s.gold = 99999;
  if (c.res) { const st = G.s.castle.storage; for (const g of GOOD_IDS) if ((st[g] || 0) < 999) st[g] = 999; }
  if (c.god) { const p = G.s.player; p.hp = p.st.maxHp; for (const u of partyMembers()) u.hp = u.st.maxHp; }
}

// Sofortreise: Held und Gefolge stehen sofort am Ziel, auch jenseits des Meeres
export function teleport(target, site) {
  const p = G.s.player;
  const dy = site ? (site.type === 'spieler' ? 2.6 : 1.4) : 0;
  // Auf See reist die Flotte mit (flotte.js): aufs Wasser bleibt ihr an Bord, an Land geht ihr am Ziel von Bord
  const see = flotteSofort(target.x, target.y + dy);
  if (see !== 'see') {
    placeNear(p, target.x, target.y + dy, 1.2);
    for (const c of partyMembers()) placeNear(c, p.x, p.y, 1.5);
  }
  p.path = null; p.attackTarget = null; p.huntTarget = null;
  G.pendingSite = null; G.autoLauf = null;
  G.cam.x = isoX(p.x, p.y); G.cam.y = isoY(p.x, p.y) - groundZ(G.world, p.x, p.y) - 12;
  log(`Sofortreise: Du bist ${site ? `in ${site.name}` : 'am Ziel'}.`, 'gold');
}

// ---------------------------------------------------------------- Proben: Heer, Feldschlacht, Belagerung
// Ein Heer aus drei Bannern mit Zubehör (Reliquie, Wundärzte, Hornbläser, Prachtbanner, Feldkaplan) und Rationen
function testArmy() {
  const p = G.s.player;
  const add = (tt, n, bid) => { const out = []; for (let k = 0; k < n && bannerRoom(bid) > 0; k++) { const u = makeTroop(tt, { banner: bid }); placeNear(u, p.x, p.y, 3); troopList().push(u); out.push(u); } return out; };
  const own = bannerList()[0];
  add('speerknecht', 10, own.id); add('armbruster', 6, own.id); add('schwertknecht', 4, own.id);
  // Elf Hauptleute aus den eigenen Reihen mit eigenem Banner: zusammen zwölf Banner, so viele, wie einer führen kann.
  // Gemischt, damit Formationen, Gehorsam und Furcht etwas zu tun haben (Ritter, Bauernaufgebot, Speere, Bogen, Äxte …)
  const captain = (tt) => { const v = makeTroop(tt, { banner: own.id }); v.xp = 100; placeNear(v, p.x, p.y, 3); troopList().push(v); return newBanner('u' + v.id); };
  const b2 = captain('sergeant'); if (b2) { add('ritter', 6, b2.id); add('sergeant', 5, b2.id); }
  const b3 = captain('speerknecht'); if (b3) { add('aufgebot', 12, b3.id); add('dorfbogner', 6, b3.id); add('priester', 1, b3.id); }
  const MORE = [
    ['speerknecht', [['speerknecht', 12], ['pavesier', 4]]], ['speerknecht', [['langbogner', 14]]],
    ['schwertknecht', [['axtkaempfer', 10], ['schwertknecht', 6]]], ['sergeant', [['ritter', 8]]],
    ['speerknecht', [['aufgebot', 16]]], ['armbruster', [['armbruster', 10], ['pavesier', 5]]],
    ['schwertknecht', [['schwertknecht', 9], ['speerknecht', 8]]], ['sergeant', [['sergeant', 10]]],
    ['dorfbogner', [['dorfbogner', 10], ['aufgebot', 6]]],
  ];
  for (const [cap, parts] of MORE) { const b = captain(cap); if (!b) break; for (const [tt, n] of parts) add(tt, n, b.id); }
  // Zubehör
  const pool = extrasPool();
  const mk = (kind, extra = {}) => { G.s.extraUid = (G.s.extraUid || 0) + 1; const e = { uid: G.s.extraUid, kind, ...extra }; pool.push(e); return e.uid; };
  own.slots = [mk('reliquie', { relic: 'kreuz', name: 'Splitter vom Heiligen Kreuz', power: 14, fake: false, known: true }), mk('wundarzt'), mk('hornblaeser')];
  if (b2) b2.slots = [mk('prachtbanner'), mk('hornblaeser'), null];
  if (b3) b3.slots = [mk('wundarzt'), null, null];
  if (!G.s.kaplan) G.s.kaplan = mk('kaplan');
  G.s.cargo.brot = (G.s.cargo.brot || 0) + 30;
  G.s.troopHunger = 0;
  rebuildUnits();
  log(`Testmodus: Dein Heer steht: ${troopList().filter((u) => !u.dead).length} Mann in ${bannerList().length} Bannern, mit Reliquie, Wundärzten, Hornbläsern, Prachtbanner und Feldkaplan; 30 Brote in der Ladung. Alles unter Gefolge → Banner & Truppen.`, 'gold');
}
// Ein feindliches Heer zieht auf offenem Land heran und greift an (echte Schlacht mit Verlusten, Erfahrung und Beute)
function testFieldBattle() {
  if (G.bb || G.battle) { log('Es wird gerade schon gekämpft.', 'bad'); return; }
  const p = G.s.player, land = landAt(G.world, p.x, p.y), spot = bnOpenSpot(p.x, p.y, 22, 28, land) || bnOpenSpot(p.x, p.y, 16, 36, land);
  if (!spot) { log('Hier ist kein Platz für eine Feldschlacht. Geh auf offenes Land ohne Wald, Wasser und Häuser (etwa 30 Felder frei).', 'bad'); return; }
  if (!troopList().some((u) => !u.dead && !u.probe)) testArmy();
  // So viele Haufen, wie dein Heer groß ist (je etwa 60 Mann), damit es ein ebenbürtiger Kampf wird
  const ownN = troopList().filter((u) => !u.dead && !u.probe).length, n = Math.max(1, Math.min(6, Math.round(ownN / 60)));
  const gs = [];
  for (let i = 0; i < n; i++) {
    const g = spawnGroup('heer_john', { pos: { x: spot.x + (i % 2) * 3, y: spot.y + (i - (n - 1) / 2) * 5 }, scale: 1.2 });
    if (g) { g.provoked = true; g.testFoe = true; gs.push(g); }
  }
  if (!gs.length) { log('Das Heer ließ sich nicht aufstellen.', 'bad'); return; }
  rebuildUnits();
  for (const g of gs) engageGroup(g, 'ich');
  log(`Testmodus: Prinz Johns Heer (${gs.reduce((a, g) => a + g.members.length, 0)} Mann) zieht heran und greift an. Sobald es nah ist, werden die Banner entrollt; die Zeit steht still, bis du mit Q weitermachst.`, 'bad');
}
// Ein Heer zieht vor deine Burg
function testHomeSiege() {
  const s = castleSite();
  if (!s) { log('Du hast keine Burg.', 'bad'); return; }
  if (G.siege) { log('Es läuft schon eine Belagerung.', 'bad'); return; }
  if (!startSiege(s, 'heer_john', 0.9)) { log('Vor deiner Burg fand sich kein Platz für ein Feldlager.', 'bad'); return; }
  log('Testmodus: Tipp: Leg ein Banner in die Garnison (Gefolge → Banner & Truppen) und geh durchs Tor hinein. Die Belagerungstafel öffnest du in der Burg; mit Zeitraffer (T) oder „+1 Tag“ siehst du die Tage vergehen.', 'gold');
}
// Du belagerst die nächste Grafschaftsburg mit einem großen Aufgebot (Ruhm und Gold werden ergänzt)
function testOwnSiege() {
  if (G.siege) { log('Es läuft schon eine Belagerung.', 'bad'); return; }
  const p = G.s.player, n = 30;
  G.s.renown = Math.max(G.s.renown, SIEGE_RENOWN);
  if (G.s.gold < levyCost(n)) G.s.gold = levyCost(n) + 500;
  const cand = G.world.sites.filter((s) => s.type === 'burg' && SHIRES[s.id] && !isOwnSite(s) && !besiegeBlock(s, n))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const s = cand[0];
  if (!s) { log('Keine Grafschaftsburg lässt sich gerade belagern.', 'bad'); return; }
  teleport({ x: s.x + (s.ringR || 8) + 14, y: s.y + 6 }, null);
  for (const u of troopList()) if (!u.dead && !bannerList().some((b) => (b.garnison || b.quartier) && b.id === u.banner)) placeNear(u, p.x, p.y, 3);
  if (startOwnSiege(s, n)) log(`Testmodus: Du belagerst ${s.name}. Im Feldlager (E) steht die Belagerungstafel: Werke bauen, verhandeln, stürmen. Mit Zeitraffer (T) oder „+1 Tag“ vergehen die Tage.`, 'gold');
}

const setWeather = (kind) => { G.s.weather = { kind, int: 0.85, until: G.s.day * 24 + (G.s.time / DAY_LEN) * 24 + 8 }; };

const CHEAT_ACTIONS = {
  h6: () => passHours(6),
  tag: () => passHours(24),
  saison: () => passHours((DAYS_PER_SEASON - ((G.s.day - 1) % DAYS_PER_SEASON)) * 24),
  klar: () => setWeather('klar'),
  regen: () => setWeather('regen'),
  gewitter: () => setWeather('gewitter'),
  nebel: () => setWeather('nebel'),
  schnee: () => setWeather('schnee'),
  snow0: () => { G.s.snow = 0; },
  snow50: () => { G.s.snow = 0.5; },
  snow100: () => { G.s.snow = 1; },
  turnier: () => cheatTourney(),
  galgen: () => cheatHanging(),
  feuer: () => {
    const p = G.s.player;
    let best = null, bd = 16;
    for (const s of G.world.sites) {
      if (Math.abs(s.x - p.x) > 40 || Math.abs(s.y - p.y) > 40) continue;
      for (const b of siteHouses(s.id)) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < bd && standing(b) && !b.tavern && !(b.fire > G.time)) { bd = d; best = b; }
      }
    }
    if (best) { igniteHouse(best, 60); log('Testmodus: Ein Haus in deiner Nähe brennt.', 'bad'); } else log('Kein Haus in der Nähe.', 'bad');
  },
  heer: () => testArmy(),
  feldschlacht: () => testFieldBattle(),
  belagertwerden: () => testHomeSiege(),
  belagern: () => testOwnSiege(),
  belagerung: () => { if (!startSiege()) log('Gerade lässt sich keine Belagerung beginnen: Es läuft schon eine, oder keine passende Burg oder Stadt liegt in Reichweite.', 'bad'); },
  schlacht: () => { if (!startBattle()) log('Gerade lässt sich keine Schlacht beginnen.', 'bad'); },
  ruhm: () => addRenown(50),
  stufe: () => { for (const u of [G.s.player, ...partyMembers()]) grantXp(u, xpNeeded(u.level) - u.xp); },
  ausruestung: () => {
    const p = G.s.player;
    p.eq = { waffe: 'ritterschwert', ruestung: 'kettenruestung', schild: 'wappenschild', pferd: 'schlachtross' };
    computeStats(p); p.hp = p.st.maxHp; p.mounted = true;
    log('Testmodus: Ritterschwert, Kettenrüstung, Wappenschild und Schlachtross.', 'gold');
  },
  burg: () => {
    const cs = G.s.castle;
    cs.level = BUILDINGS.burg.levels.length - 1;
    // Jedes Gebäude einmal auf höchster Stufe, die übrigen Plätze davor mit Land, im Hof mit Wachtürmen
    const plots = castlePlots(), lay = castleLayout(), top = (id) => BUILDINGS[id].levels.length - 1;
    for (const id of BUILDING_IDS) {
      if (id === 'burg' || plots.some((p) => p && p.id === id)) continue;
      const q = lay.filter((p) => !plots[p.i] && !(OUTER_ONLY[id] && p.inner));
      const pick2 = q.find((p) => p.inner === !OUTER_ONLY[id]) || q[0];
      if (pick2) plots[pick2.i] = { id, lv: top(id) };
    }
    const land = ['felder', 'holzfaeller', 'schafzucht', 'steinbruch'];
    lay.forEach((p, k) => { if (!plots[p.i]) plots[p.i] = p.inner ? { id: 'wehr', lv: 3 } : { id: land[k % 4], lv: 3 }; });
    for (const p of plots) if (p) { p.lv = top(p.id); p.dmg = 0; }
    cs.construction = null;
    refreshCastleBlock();
    refreshCastleHerd();
    spawnPeasants(); rebuildUnits();
    G.castleDirty = true;
    log(`Testmodus: ${(castleSite() || { name: 'Die Burg' }).name} ist voll ausgebaut.`, 'gold');
  },
  repplus: () => { for (const f of FACTION_IDS) changeRep(f, 25); },
  // Die Grafschaft, in der du stehst (sonst dein West Riding), gehört dir samt ihrer Burg
  grafschaft: () => {
    const p = G.s.player, id = shireAt(p.x, p.y) || HOME_SHIRE;
    if (!grantHolding(G.world.sites.find((s) => s.id === id))) claimShire(id);
  },
  repminus: () => { for (const f of FACTION_IDS) changeRep(f, -25); },
};

export function cheatDo(id) {
  const f = CHEAT_ACTIONS[id];
  if (!f || NUR_ENGLAND) return;
  if (!G.s.cheat) G.s.cheat = {};
  G.s.cheat.used = true;
  f();
  updateCheats();
}
