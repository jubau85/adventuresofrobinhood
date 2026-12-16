// Einstieg: Spielstart, Hauptschleife, Eingabe, Kamera.

import { G, log, homeName, versionText, NUR_ENGLAND } from './state.js';
import { plogFehler, protokollZeigen, protokollPfad, fehlerBericht } from './protokoll.js';
import { DAY_LEN, CLASSES, GROUP_TYPES, FACTIONS, HERALDRY, SAVE_VERSION } from './data.js';
import { CHARGES, CHARGE_IDS, chargeSVG, preloadChargeArt, PLATE_W, PLATE_H } from './heraldry.js';
import { drawTitleArt } from './titleart.js';
import { loadArt, artProgress } from './assets.js';
import { startAudio, setMood, setScene, musicEnabled, setMusicEnabled, sfxEnabled, setSfxEnabled, loadMusicPref, audioDebug, sfx, sfxAt, playWork, musicVolume, sfxVolume, setMusicVolume, setSfxVolume } from './audio.js';
import { generateWorld, prepareWorld, groundZ, worldSig, refreshBuildingBlocks } from './world.js';
import { spawnAnimals, updateAnimals, animalTitle, ANIMAL_INFO, refreshCastleHerd, animalAkk, animalHostile, animalWehrhaft } from './animals.js';
import { updateGreifvoegel, greifvoegel, greifHolen } from './greifvoegel.js';
import {
  makeUnit, rebuildUnits, spawnPeasants, maintainGroups, updateUnits, updateGroups, updateProjectiles,
  setPlayerPath, provokeGroup, inCombat, KAMPF_NAH, placeNear, groupHostile, partyMembers, startBattle, battleStatus, spawnGroup, isEnemy, engageGroup,
} from './units.js';
import { initTowns, price } from './economy.js';
import { hzFeierJetzt } from './hochzeit.js';
import { refreshTownQuests, isHostileFaction, addRenown, parteiLeute } from './politics.js';
import { burnOuterPlots, castleSite, castleBonusAt, dailyBalance, dailyCastle, refreshCastleBlock, castleObstacles, castleLayout, castlePlots, refreshRecruits, grantSeat, migrateSeat, isHomeBase, applyPeerCastles, startBuild, startTypeChange, castleOut, prepareSeatLayouts, applyStartCastle, startCastleKind, START_CASTLES } from './castle.js';
import { applyHoldings, isHeld, grantHolding, holdingOf, startOwnSiege, dailyHoldings, loseHolding } from './holdings.js';
import { callStorm } from './siege.js';
import { startTrip, planTrip, updateTrips } from './travels.js';
import { initWar, dailyWar, swearTo, takeSeat, war, sideOfSeat, sendSupport, allegiance, theaterOf } from './war.js';
import { initCommanders, updateCommanders, dailyCommanders } from './heerfuehrer.js';
import { DIFFICULTY } from './lehen.js';
import { dailyHerrpolitik, herrPol, herrFehdeAnsagen, herrErobert, burgHerr, herrInFehde } from './herrpolitik.js';
import { changeHerrRel } from './fehden.js';
import { endSiegeNow, dailySiege } from './siege.js';
import { tollTick, tollStations, siteEco, fairsNow, netSize, dailyWirtschaft } from './wirtschaft.js';
import { EXTRAS, extrasPool, extraById, assignExtra, buyExtra, buyRelic, relicOffer, extraOffers, supplyState, dailySupply, rationsInCargo, extrasMorale, enemyDread, dailyOmens, isTruceDay, weekday, afterBattle, canRally } from './reliquien.js';
import { applyDamage, restoreSiege, startSiege, siegeStatus, nearSiegeCamp, isSiegeGroup, posternNear, usePostern, posternRoute, setHomeGate, homeGateClosed, hasHomeGate, homeSite, lagerPunkt, imLagerBand } from './siege.js';
import { initDynamics, applyCons, updateDynamics, raidVictim, startRaid } from './dynamics.js';
import { updateTourney, joustPress, tourneyStatus, dailyTourney, joinTourney, findLists, tourneyRects, heroldAnsprechen, istHerold } from './tournament.js';
import { initWeather, updateWeather, precip } from './weather.js';
import { strassenBauTick } from './strassen.js';
import { updateCheats, cheatDo, teleport } from './cheats.js';
import { fixedWidth, showFps, setOpt, opts } from './optionen.js';
import { sym } from './symbole.js';
import { spracheStart, SPRACHEN, sprache, spracheWahl, setSprache, spracheName } from './sprache.js';
import { abroadCheck } from './nordsee.js';
import { flotteAnBord, flotteAnlanden, flotteKlick, flotteNahe, flotteEinschiffen, flottePrompt } from './flotte.js';
import { updateTime, passHours } from './sim.js';
import { nah3dStats } from './nah3d.js';
import { MINI_STUFEN, MINI_LUPE, compassHover, initRender, resetRender, releaseRender, render, prefetchArt, onSeasonChanged, unitAtScreen, bannerFlagAtScreen, renderStats, kitFootprint, kitHousesOf, drawMap, screenToGround, buildingAtScreen, animalAtScreen, drawHeroPreview, workEmitters, tileToScreen, fieldSpots, birdsNow, figureSnapshot } from './render.js';
import {
  initUI, updateHUD, openPanel, closePanel, panelOpen, confirmDialog, dialogOpen, closeDialog, showPrompt, byId, esc, renderLog, castleFocusTab,
  cycleLogMode, cycleBattleBar, renderBattleBar, lautRegler, lautSetzen, ausblickOffen, ausblickZu, steamWunsch,
} from './ui.js';
import { serialize, deserialize, saveGame, readSave, saveSummary, readMpSave, mpSaveSummary, restoreStand } from './save.js';
import { mpLeave, mpUpdate, mpGuest, mpChat, mpNoteStock, mpHookGuest, mpLobbyBegin, mpLobbyUpdate, shiresIn, mpRaffer, mpStartNow, mpHostRole, seatIds, lobbySeatInfo } from './mp.js';
import { drawLobbyMap, lobbyMapPick } from './shiremap.js';
import { pvpState } from './pvp.js';
import './mpwelt.js';
import './mpdorf.js';
import './mpturnier.js';
import './mpherren.js';
import { mpSaveNow, mpSendStand, mpAskSave } from './mpsave.js';
import './reisende.js';
import './verkehr.js';
import { initLobby } from './lobby.js';
import { bannerOrder, bannerGoto, bannerAngriffAuf, troopsAufstellen, bannerRuheWahl, bannerRuheSelected, bannerRuheAktiv, bannerAufstellungAus, bannerFormKey, bannerSelect, bannerSelectAll, bannerPause, bannerSlow, bannerPaused, bannerTimeScale, troopsHold, bannerShow, probeBattle, bannerHud, bannerForm, makeTroop, troopOffers, hireTroops, newBanner, bannerList, troopList, startBannerBattle, bannerDuel, setGarrison } from './banner.js';
import { introWanted, startIntro } from './intro.js';
import { nearestWalkable, isWalkable } from './world.js';
import { SHIRES, shireOwner, isHumanOwner } from './shires.js';
import { giveAlms, dorfBeleben } from './life.js';
import { rescueCondemned, updateJustice, canRescue, gallowsFor, vuName } from './justice.js';
import { darkness, seasonIndex, hourOf } from './sim.js';
import { isoX, isoY } from './iso.js';
// Gesandtschaften (über G.gesandt und G.dailyGesandte): zuletzt geladen, damit die Reihenfolge der übrigen Module bleibt
import './gesandte.js';
import './stimmung.js';
// Fehden, Acht und Bann der Herren: zuletzt, es greift auf Herren, Landfrieden und Politik zu
import './fehden.js';
// Zeitgenössische Wappen der Herren und Könige (über G.herrWappen, G.parteiWappen)
import './wappen.js';
import './herren.js';
import { heimParteien, birth } from './familie.js';
import { bodenZone, bodenAnteile } from './boden.js';
// Zuletzt: Das Klangbett liest Orte, Wetter und Kampf (units.js) und darf die Reihenfolge der übrigen Module nicht ändern
import { soundscape, soundscapeAus, soundscapeLage } from './klangbett.js';
import { zwischenTick } from './zwischen.js';

const keys = new Set();
let viewCanvas, mini;

// ---------------------------------------------------------------- Spielstart
// opts.seat (Mehrspieler): keine Heimburg Ashcombe, du beginnst als Herr dieser Grafschaft auf ihrer Burg.
// opts.start: Stand der Burg zu Beginn (Ruine, Holzburg, Steinburg; castle.js START_CASTLES)
function newGame(opts) {
  const { name, color, female, arms, difficulty, seat } = opts;
  const start = startCastleKind(opts.start);
  const seed = opts.seed ?? ((Math.random() * 2147483647) | 0);
  // Kleine Kampagne (opts.england): nur England und Wales (world.js GEN_ENGLAND)
  G.world = generateWorld(seed, { mp: !!seat, seats: Object.keys(SHIRES), test: !!opts.test, england: !!opts.england && !seat && !opts.test });
  prepareSeatLayouts();
  G.nextId = 1;
  const site = seat ? G.world.sites.find((s) => s.id === seat) : G.world.sites.find((s) => s.type === 'spieler');
  const castleName = seat ? site.name : opts.castleName;
  const at = seat ? seatSpawn(site) : { x: site.x + 0.3, y: site.y + 2.6 };
  const player = makeUnit({
    kind: 'player', cls: 'ritter', name, level: 1, female, hair: female ? '#7a3a1e' : '#3b2a1e',
    eq: { waffe: 'langschwert', ruestung: 'kettenhemd', schild: 'holzschild', pferd: 'klepper' },
    x: at.x, y: at.y,
  });
  G.s = {
    seed, castleName, color, seat: seat || null, mpWorld: !!seat, startCastle: start, arms: arms || { field: color, metal: 'gold', charge: 'loewe' }, day: 1, time: DAY_LEN * (2 / 24), gold: 300, renown: 0, difficulty: difficulty || 'leicht',
    rep: { sachsen: 10, normannen: -5, kirche: 0, gilde: 0, waldleute: -5, franken: -10, schotten: 0, iren: 0, kaiser: -5, welfen: 10, daenen: 0, kleinpolen: 0, grosspolen: 0, balten: -25,
      holland: 0, brabant: 0, schweden: 0, norweger: 0, babenberger: -10, ungarn: 0, zaehringer: 0, savoyen: 0, lombarden: 0, venedig: 0, sizilien: 5, kastilien: 5, leon: 0, aragon: 0, navarra: 5, portugal: 0, almohaden: -10 },
    damage: {}, graves: {}, pendingDead: {}, deadDay: {}, buff: null, blight: {}, slain: {}, raided: {},
    cargo: {}, inventory: ['speer', 'gambeson', 'kurzbogen'],
    castle: { level: 0, b: {}, storage: { holz: 30, stein: 0, eisen: 0, getreide: 30, brot: 30, fleisch: 4 }, construction: null, recruits: [], recruitDay: 0 },
    towns: {}, quests: [], questSeq: 1, order: 'folgen', companions: [], flags: {}, stats: { quests: 0 }, safeTime: 0,
    player,
  };
  // Testfeld (startTestfeld): eigene kleine Karte, nichts wird gespeichert, keine Heerführer und kein Weltgeschehen
  if (opts.test) { G.s.testfeld = opts.test; G.s.cheat = { used: true }; }
  // Kleine Kampagne: Die Welt hat nur England und Wales; beim Laden wird sie wieder so erzeugt (save.js)
  if (G.world.england) G.s.england = true;
  // Kleine Kampagne aus der Ruine: Der Vogt hat etwas Gold und Holz gerettet, genug für Holzfällerlager, Rittersaal und
  // Palisade (kampagne.js, Kapitel „Aus Trümmern eine Burg“)
  if (G.s.england && start === 'ruine') { G.s.gold = 500; G.s.castle.storage.holz = 45; }
  const squire = makeUnit({ kind: 'companion', cls: 'knecht', name: 'Oswin Langbein', level: 1, eq: { ...CLASSES.knecht.start }, status: 'party' });
  squire.wage = CLASSES.knecht.wage;
  placeNear(squire, player.x, player.y, 1);
  squire.lauf = { seit: G.s.day || 1 };
  G.s.companions.push(squire);
  // Ashcombe als Holzburg oder Steinburg (sonst bleibt es die Ruine)
  if (!seat && start !== 'ruine') { applyStartCastle(start); refreshRecruits(); }
  initTowns();
  initDynamics();
  G.s.worldSig = worldSig(G.world);
  G.groups = []; G.units = []; G.projectiles = []; G.fx = []; G.messages = []; G.extras = []; G.feldscher = null; G.tour = null; G.exec = null;
  spawnPeasants();
  if (!opts.test) maintainGroups(true);
  rebuildUnits();
  spawnAnimals();
  // Im Testfeld gibt es keine Aufträge (dafür fehlen die anderen Orte)
  if (!opts.test) for (const s of G.world.sites) refreshTownQuests(s);
  if (seat) lordStart(site);
  startWorld();
  if (seat) welcomeLord(site, name);
  else if (opts.test) log('Testfeld: eine eigene kleine Karte mit einem weiten Feld, Ashcombe als Probeburg und Nottingham zum Belagern. Der Testmodus (F9) hat alle Proben; gespeichert wird hier nichts. Zurück geht es über das Menü (Esc) mit „Neues Spiel“.', 'gold');
  else if (start === 'ruine') {
    log(`Willkommen in ${homeName()}, ${name}. Die Burg ist eine Ruine, aber sie gehört dir.`, 'gold');
    log(G.s.england ? 'Tritt an die Ruine (E). Der Ratgeber am Bildrand führt dich Schritt für Schritt vom Burgstall zur Holzburg.' : 'Tritt an die Ruine (E) und errichte ein Holzfällerlager und einen Rittersaal. Aufträge gibt es in den Siedlungen.');
  } else {
    log(`Willkommen in ${homeName()}, ${name}. Die Burg ist eine ${START_CASTLES[start].name} und gehört dir.`, 'gold');
    log(`${START_CASTLES[start].text} Tritt an die Burg (E) und baue sie weiter aus. Aufträge gibt es in den Siedlungen.`);
  }
}

// Mehrspieler: Platz vor dem Tor der Grafschaftsburg, die Burg als Heimburg samt Grafschaft, erste Anwärter im Rittersaal
function seatSpawn(site) {
  const at = nearestWalkable(G.world, Math.floor(site.x), Math.floor(site.y + (site.ringR || 4) + 2), 10) || { x: Math.floor(site.x), y: Math.floor(site.y + 8) };
  return { x: at.x + 0.5, y: at.y + 0.5 };
}
function lordStart(site) {
  grantSeat(site);
  refreshRecruits();
}
function welcomeLord(site, name) {
  const sh = SHIRES[site.id], sc = START_CASTLES[startCastleKind(G.s.startCastle)];
  log(`Willkommen in ${site.name}, ${name}. Die Grafschaft ${sh.name} gehört dir: ${sh.text}`, 'gold');
  log(`${site.name} ist deine Burg wie eine eigene, zu Beginn eine ${sc.name}: ${sc.text} Tritt an die Burg (E) und baue sie aus, auf freien Plätzen im Hof und davor. Pacht, Marktgeld und die Abgaben der Grafschaft fließen jeden Tag in deine Kasse.`);
}

// Mehrspieler-Gast: Welt aus dem Startwert des Gastgebers, gemeinsamer Stand von ihm, eigener Held an der Burg des Platzes
// d.stand: dein gespeicherter Stand (gespeicherte Partie oder Wiederkehr in eine laufende, mpsave.js)
// Für mp.js (Fragen nach dem Zeitraffer): mp.js lädt vor ui.js
G.uiConfirm = (...a) => confirmDialog(...a);
G.uiDialogOpen = () => dialogOpen();
// Einen offenen Dialog mit genau diesem Text schließen (Mehrspieler: die Frage nach dem Zeitraffer ist entschieden)
G.uiDialogZu = (text) => { if (dialogOpen() && byId('dialog-text').dataset.de === text) closeDialog(false); };
let guestWorld = null;
function startGuest(d, who) {
  const w = { ...d.world, shires: shiresIn(d.world.shires, d.seat) };
  G.world = generateWorld(w.seed, { mp: true, seats: Object.keys(SHIRES) });
  prepareSeatLayouts();
  G.nextId = 1;
  const site = G.world.sites.find((s) => s.id === d.seat);
  if (d.stand && d.stand.s && d.stand.s.player) { resumeGuest(d, w, site); return; }
  const spot = seatSpawn(site);
  const player = makeUnit({
    kind: 'player', cls: 'ritter', name: who.name, level: 1, female: who.female, hair: who.female ? '#7a3a1e' : '#3b2a1e',
    eq: { waffe: 'langschwert', ruestung: 'kettenhemd', schild: 'holzschild', pferd: 'klepper' }, x: spot.x, y: spot.y,
  });
  G.s = {
    rep: { sachsen: 10, normannen: -5, kirche: 0, gilde: 0, waldleute: -5, franken: -10, schotten: 0, iren: 0, kaiser: -5, welfen: 10, daenen: 0, kleinpolen: 0, grosspolen: 0, balten: -25,
      holland: 0, brabant: 0, schweden: 0, norweger: 0, babenberger: -10, ungarn: 0, zaehringer: 0, savoyen: 0, lombarden: 0, venedig: 0, sizilien: 5, kastilien: 5, leon: 0, aragon: 0, navarra: 5, portugal: 0, almohaden: -10 },
    gold: 300, renown: 0, buff: null, cargo: {}, inventory: ['speer', 'gambeson', 'kurzbogen'],
    castle: { level: 0, b: {}, storage: { holz: 30, stein: 0, eisen: 0, getreide: 30, brot: 30, fleisch: 4 }, construction: null, recruits: [], recruitDay: 0 },
    quests: [], questSeq: 1, order: 'folgen', companions: [], flags: {}, stats: { quests: 0 }, safeTime: 0,
    ...w,
    seat: d.seat, mpWorld: true, castleName: site.name,
    color: who.color, arms: who.arms, player,
  };
  const squire = makeUnit({ kind: 'companion', cls: 'knecht', name: 'Oswin Langbein', level: 1, eq: { ...CLASSES.knecht.start }, status: 'party' });
  squire.wage = CLASSES.knecht.wage;
  placeNear(squire, player.x, player.y, 1);
  squire.lauf = { seit: G.s.day || 1 };
  G.s.companions.push(squire);
  G.groups = []; G.units = []; G.projectiles = []; G.fx = []; G.messages = []; G.extras = []; G.feldscher = null; G.tour = null; G.exec = null;
  // Bewohner und Tiere kommen vom Gastgeber (mpdorf.js)
  G.peasants = []; G.animals = [];
  if (G.resetDorfMirrors) G.resetDorfMirrors();
  spawnPeasants();
  // Die Gruppen der Welt (Banden, Heere, Händler) rechnet der Gastgeber und schickt sie (mpwelt.js)
  rebuildUnits();
  spawnAnimals();
  for (const s of G.world.sites) refreshTownQuests(s);
  mpHookGuest();
  G.onStock = mpNoteStock;
  G.mp.applying = true; lordStart(site); G.mp.applying = false;
  startWorld();
  log(`Du bist der Partie „${G.mp.room}“ beigetreten.`, 'gold');
  welcomeLord(site, who.name);
}
// Mit dem eigenen Stand zurück in die Partie: Held, Gefolge, Truppen, Burg und Kasse wie zuletzt, die Welt vom Gastgeber
function resumeGuest(d, w, site) {
  restoreStand(d.stand, w, { seat: d.seat, mpWorld: true, castleName: site.name });
  G.groups = []; G.units = []; G.projectiles = []; G.fx = []; G.messages = []; G.extras = []; G.feldscher = null; G.tour = null; G.exec = null; G.siege = null; G.bb = null;
  G.peasants = []; G.animals = [];
  if (G.resetDorfMirrors) G.resetDorfMirrors();
  spawnPeasants();
  rebuildUnits();
  spawnAnimals();
  mpHookGuest();
  G.onStock = mpNoteStock;
  startWorld();
  log(`Du bist zurück in der Partie „${G.mp.room}“: Tag ${G.s.day}, ${G.s.gold} Gold in der Kasse.`, 'gold');
}

// Mehrspieler (Lobby in lobby.js): Leere Adresse heißt Browser-Kanal (zweites Fenster im selben Browser), sonst WebSocket.
// In der Desktop-App startet, wer eröffnet, das Relais auf seinem Rechner (desktop/relay.js); Mitspieler tragen dann
// ws://<seine Adresse>:8765 ein.
function desktopRelay() {
  const d = window.ritterDesktop;
  if (!d || !d.relay) return null;
  const r = d.relay.start(8765);
  if (!r || !r.port) return null;
  G.mpLan = (r.addresses || []).map((a) => `ws://${a}:${r.port}`);
  return `ws://127.0.0.1:${r.port}`;
}
function hostNote() {
  if (G.mp && G.mp.kind === 'steam' && G.mpSteam) log(`Die Partie läuft über Steam. Freunde treten über die Steam-Freundesliste bei oder mit dem Lobby-Code ${G.mpSteam.id} (Tafel Mehrspieler).`, 'gold');
  else if (G.mpLan && G.mpLan.length) log(`Mitspieler im Heimnetz tragen als Relais ein: ${G.mpLan.join(' oder ')} (Partie „${G.mp.room}“).`, 'gold');
}
G.mpLeaveNow = () => { if (G.mp && G.mp.role === 'host') mpSaveNow(false); mpLeave(); G.mpSteam = null; log('Du hast die Partie verlassen.', 'info'); };
G.mpChat = (t) => mpChat(t);

function startWorld() {
  const home = G.world.sites.find((s) => s.type === 'spieler');
  if (home) home.name = homeName();
  // Spielstand aus einer Version mit anderer Ortsanlage: Bau- und Schadensstand der Häuser neu auswürfeln
  const sig = worldSig(G.world);
  if (G.s.worldSig !== sig) {
    for (const k of Object.keys(G.s.damage || {})) if (k[0] !== 'v') delete G.s.damage[k];
    G.s.cons = null;
    G.s.worldSig = sig;
  }
  migrateSeat();
  refreshCastleBlock();
  // Spielstand aus einer Version mit anderem Gelände (etwa breiteren Flüssen): Steht der Held im Wasser oder in einer
  // Mauer, kommt er aufs nächste freie Feld, das Gefolge mit ihm
  {
    const p = G.s.player;
    if (p && !isWalkable(G.world, p.x, p.y)) {
      const q = nearestWalkable(G.world, Math.floor(p.x), Math.floor(p.y), 14);
      if (q) { p.x = q.x + 0.5; p.y = q.y + 0.5; p.path = null; for (const c of (G.s.companions || []).filter((m) => m.status === 'party')) { c.x = p.x; c.y = p.y; c.path = null; } }
    }
  }
  const test = !!G.s.testfeld;
  applyDamage();
  applyHoldings();
  applyPeerCastles();
  if (!test) { initWar(); initCommanders(); }
  // Eine Belagerung, die beim Speichern lief, geht weiter (siege.js)
  restoreSiege();
  // Zollstellen einmal festlegen (die Suche nach Brücken dauert einen Augenblick)
  if (!test) tollStations();
  applyCons();
  initWeather();
  resetRender();
  const p = G.s.player;
  G.cam.x = isoX(p.x, p.y); G.cam.y = isoY(p.x, p.y) - groundZ(G.world, p.x, p.y);
  G.cam.zoom = G.gfx === 'klar' ? (G.view.w < 720 ? 1.7 : 2.4) : (G.view.w < 720 ? 1.7 : 2.0);
  G.started = true;
  G.fast = false;
  waitForArt();
  G.ui.sel = null;
  G.pendingSite = null; G.pendingBuild = null;
  closePanel();
  byId('title').hidden = true;
  renderLog();
  updateHUD();
  // Im Kerker gespeichert: weiter im Kerker (gefangen.js)
  if (G.s.captive) { p.dead = true; p.hidden = true; if (G.openKerker) G.openKerker(); }
  // Im Hospiz gespeichert: weiter im Bett (units.js, Genesung)
  if (G.s.genesung) { p.dead = true; p.hidden = true; }
}

// Startmenü: Wappenfarben, Figur und Vorschau
let titleColor = HERALDRY[0].color;
let titleFemale = false;
let titleCharge = 'loewe', titleMetal = 'gold';
const titleArms = () => ({ field: titleColor, metal: titleMetal, charge: titleCharge });
// Überschrift der Miniatur in roter Tinte, wie in den Liederhandschriften: „Her Aldric von Ashcombe“
function titleInscription() {
  const n = byId('name-input'), burg = gkSeat ? lobbySeatInfo(gkSeat).castle : '';
  const name = (n && n.value.trim()) || (titleFemale ? 'Aelfgifu' : 'Aldric');
  return `${titleFemale ? 'Frouwe' : 'Her'} ${name}${burg ? ` von ${burg}` : ''}`;
}
// Wappenbilder neu zeichnen (Farben folgen der Wahl)
function renderChargePick() {
  const box = byId('charge-pick');
  const sel = titleCharge;
  box.innerHTML = CHARGE_IDS.map((id) => `<label title="${CHARGES[id].name}"><input type="radio" name="wappenbild" value="${id}"${id === sel ? ' checked' : ''}><span>${chargeSVG(id, titleArms(), 30)}</span></label>`).join('');
  byId('charge-name').textContent = CHARGES[sel].name;
}

function buildSetupForm() {
  const box = byId('color-swatches');
  if (box.childElementCount) return;
  box.innerHTML = HERALDRY.map((h, i) => `<label title="${h.name}"><input type="radio" name="farbe" value="${h.color}" data-name="${h.name}"${i === 0 ? ' checked' : ''}><span style="--c:${h.color}"></span></label>`).join('');
  byId('color-name').textContent = HERALDRY[0].name;
  box.addEventListener('change', (e) => {
    const inp = e.target.closest('input');
    if (!inp) return;
    titleColor = inp.value;
    byId('color-name').textContent = inp.dataset.name;
    renderChargePick();
  });
  renderChargePick();
  byId('charge-pick').addEventListener('change', (e) => {
    const inp = e.target.closest('input');
    if (!inp) return;
    titleCharge = inp.value;
    byId('charge-name').textContent = CHARGES[titleCharge].name;
  });
  byId('metal-pick').addEventListener('change', (e) => {
    const inp = e.target.closest('input');
    if (!inp) return;
    titleMetal = inp.value;
    renderChargePick();
  });
  for (const r of document.querySelectorAll('input[name="figur"]')) {
    r.addEventListener('change', () => {
      titleFemale = r.value === 'w' && r.checked;
      const ni = byId('name-input');
      if (titleFemale && ni.value === 'Aldric') ni.value = 'Aelfgifu';
      if (!titleFemale && ni.value === 'Aelfgifu') ni.value = 'Aldric';
    });
  }
  for (const r of document.querySelectorAll('input[name="schwierigkeit"]')) {
    r.addEventListener('change', () => { if (r.checked && DIFFICULTY[r.value]) byId('diff-text').textContent = DIFFICULTY[r.value].text; });
  }
  for (const r of document.querySelectorAll('input[name="burgstart"]')) {
    r.addEventListener('change', () => { if (r.checked && START_CASTLES[r.value]) byId('burgstart-text').textContent = START_CASTLES[r.value].text; });
  }
  const startPick = () => startCastleKind((document.querySelector('input[name="burgstart"]:checked') || {}).value);
  const formOpts = () => {
    const name = byId('name-input').value.trim().slice(0, 24) || (titleFemale ? 'Aelfgifu' : 'Aldric');
    const castleName = 'Ashcombe';
    const diff = (document.querySelector('input[name="schwierigkeit"]:checked') || {}).value || 'leicht';
    return { name, castleName, color: titleColor, female: titleFemale, arms: titleArms(), difficulty: DIFFICULTY[diff] ? diff : 'leicht', start: startPick() };
  };
  // Mehrspieler-Lobby: eröffnen, beitreten, Burg wählen, bereit, gemeinsam starten
  initLobby({
    profile: formOpts,
    desktopRelay,
    showLoading: (t) => { startAudio(); showLoading(t); },
    hideLoading: () => { byId('loading').hidden = true; },
    startHost: (o) => {
      startAudio(); showLoading('Die Welt wird erschaffen …');
      const seed = Number.isFinite(o.seed) ? o.seed : (Math.random() * 2147483647) | 0;
      buildWorldThen(seed, !!o.seat, () => { newGame({ ...o, seed }); mpLobbyBegin(); hostNote(); });
    },
    mpSave: () => mpSaveSummary(),
    readMpSave: () => readMpSave(),
    startHostSaved: (data) => {
      startAudio(); showLoading('Die Welt wird erschaffen …');
      buildWorldThen(data.s.seed, true, () => { if (loadMpGame(data)) { mpLobbyBegin(); hostNote(); } else byId('loading').hidden = true; });
    },
    // Mit der Saat aus dem Start des Gastgebers die Welt gleich erschaffen (gleichzeitig mit ihm); das Willkommen nimmt
    // sie dann fertig (world.js generateWorld). Wer später beitritt, erschafft sie erst nach dem Willkommen, auch in Stücken,
    // damit seine Lebenszeichen weiter hinausgehen.
    prepareGuest: (seed) => { startAudio(); guestWorld = { seed, p: new Promise((res) => buildWorldThen(seed, true, res)) }; },
    startGuest: (d, o) => {
      startAudio();
      const seed = d && d.world ? d.world.seed : null, gw = guestWorld && guestWorld.seed === seed ? guestWorld.p : new Promise((res) => buildWorldThen(seed, true, res));
      guestWorld = null;
      gw.then(() => { if (G.mp) startGuest(d, o); });
    },
  });
  // Testfeld: kleine eigene Karte, direkt in die Probe
  byId('btn-wunsch').addEventListener('click', () => steamWunsch('wunsch-bald'));
  byId('btn-test').addEventListener('click', () => { const box = byId('testfeld-pick'); box.hidden = !box.hidden; if (!box.hidden) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  byId('testfeld-pick').addEventListener('click', (e) => {
    const b = e.target.closest('[data-test]');
    if (b && TESTFELD[b.dataset.test]) startTestfeld(b.dataset.test, formOpts());
  });
  // Kleine Kampagne (Tutorial): Heimkehr nach Ashcombe, ohne Auswahl (es gelten die Grundwerte des Formulars)
  byId('btn-new').addEventListener('click', () => {
    startAudio();
    const o = formOpts();
    // Erst die Ladetafel zeigen, dann die Welt erzeugen (das dauert einige Sekunden)
    showLoading('Die Welt wird erschaffen …');
    const seed = (Math.random() * 2147483647) | 0;
    // Wie in der Vorgeschichte beginnst du im verfallenen Burgstall (kampagne.js führt von der Ruine zur Holzburg)
    buildWorldThen(seed, false, () => newGame({ ...o, castleName: 'Ashcombe', seed, england: true, start: 'ruine' }), true);
  });
  // Große Kampagne: Name, Wappen, Grafschaft und Burg selbst wählen; du beginnst als Herr der Grafschaft (wie im Mehrspieler)
  byId('btn-gross').addEventListener('click', () => titleStep('gross'));
  byId('btn-gross-back').addEventListener('click', () => titleStep('menu'));
  byId('setup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!gkSeat) return;
    startAudio();
    const o = formOpts(), seat = gkSeat;
    showLoading('Die Welt wird erschaffen …');
    const seed = (Math.random() * 2147483647) | 0;
    buildWorldThen(seed, true, () => newGame({ ...o, seat, seed }));
  });
  initGrossKarte();
  if (NUR_ENGLAND) nurEnglandMenue();
}

// England-Ausgabe (state.js NUR_ENGLAND): nur die kleine Kampagne, ohne Große Kampagne, Mehrspieler, Testfeld und Testmodus
function nurEnglandMenue() {
  for (const id of ['btn-gross', 'btn-mp', 'btn-test', 'testfeld-pick']) { const el = byId(id); el.hidden = true; el.style.display = 'none'; }
  const neu = byId('btn-new');
  neu.querySelector('b').innerHTML = 'Neues Spiel <i>(mit Ratgeber)</i>';
  const eb = document.querySelector('#title .eyebrow');
  if (eb) eb.textContent = 'England, im Jahre des Herrn 1194';
  const h1 = document.querySelector('#title h1');
  if (h1) h1.insertAdjacentHTML('beforeend', ' <small class="ausgabe">England</small>');
}

// ---------------------------------------------------------------- Hauptmenü und große Kampagne
// Schritt im Startmenü: 'menu' (Kleine Kampagne, Große Kampagne, Mehrspieler) oder 'gross' (Formular mit Grafschaftswahl)
let gkSeat = 'nottingham', gkHover = null, gkReq = 0;
function titleStep(step) {
  const gross = step === 'gross', warGross = !byId('setup-form').hidden;
  byId('title-menu').hidden = gross;
  byId('setup-form').hidden = !gross;
  if (gross) { gkFill(); gkDraw(); requestAnimationFrame(() => { const f = byId('setup-form'); f.scrollIntoView({ block: 'start' }); byId('name-input').focus({ preventScroll: true }); }); }
  else if (warGross) byId('btn-gross').focus({ preventScroll: true });
}
// Grafschaften nach Reich geordnet für die Auswahlliste
function gkSeats() {
  const list = seatIds().map((id) => ({ id, ...lobbySeatInfo(id) }));
  const realms = [...new Set(list.map((x) => x.realm))];
  return { list, realms };
}
function gkFill() {
  const sel = byId('gk-seat'), { list, realms } = gkSeats();
  if (!sel.options.length) {
    sel.innerHTML = realms.map((r) => `<optgroup label="${esc(r)}">${list.filter((x) => x.realm === r).map((x) => `<option value="${esc(x.id)}">${esc(x.name)} · Burg ${esc(x.castle)}</option>`).join('')}</optgroup>`).join('');
  }
  if (!list.some((x) => x.id === gkSeat)) gkSeat = list[0] ? list[0].id : null;
  sel.value = gkSeat || '';
  const s = gkSeat && lobbySeatInfo(gkSeat), info = byId('gk-seatinfo');
  byId('gk-seatname').textContent = s ? `${s.name}, Burg ${s.castle}` : '';
  info.replaceChildren();
  if (!s) return;
  const p1 = document.createElement('p'), b = document.createElement('b');
  b.textContent = s.name; p1.append(b, `, Sitz auf der Burg ${s.castle} (${s.realm}).`);
  const p2 = document.createElement('p'); p2.textContent = s.text;
  const p3 = document.createElement('p'); p3.className = 'lb-sub';
  p3.textContent = `Bisher hält die Burg: ${s.lord}. Du beginnst als ihr Herr, die Abgaben der Grafschaft gehören dir, und du baust die Burg aus wie eine eigene.`;
  info.append(p1, p2, p3);
  byId('btn-gross-go').disabled = false;
}
function gkDraw() {
  const cv = byId('gk-map');
  if (!cv || byId('setup-form').hidden) return;
  const seats = gkSeat ? [{ id: gkSeat, by: null, color: titleColor, arms: titleArms() }] : [];
  drawLobbyMap(cv, { seats, mine: gkSeat, hover: gkHover });
  const h = gkHover && lobbySeatInfo(gkHover), tip = byId('gk-maptip');
  tip.textContent = h ? `${h.name} · Burg ${h.castle} (${h.realm})${gkHover === gkSeat ? ' · deine Wahl' : ' · Klick wählt'}` : 'Klick wählt deine Grafschaft · Mausrad oder + und − zoomen, Ziehen verschiebt.';
}
function gkSoon() { if (!gkReq) gkReq = requestAnimationFrame(() => { gkReq = 0; gkDraw(); }); }
function gkPoint(e) { const cv = byId('gk-map'), r = cv.getBoundingClientRect(); return lobbyMapPick(cv, e.clientX - r.left, e.clientY - r.top); }
function gkPick(id) { if (!id || !SHIRES[id]) return; gkSeat = id; gkFill(); gkSoon(); }
function initGrossKarte() {
  const cv = byId('gk-map');
  cv.addEventListener('pointermove', (e) => { const id = gkPoint(e); if (!e.buttons) cv.style.cursor = id ? 'pointer' : ''; if (id !== gkHover) { gkHover = id; gkSoon(); } });
  cv.addEventListener('pointerleave', () => { if (gkHover) { gkHover = null; gkSoon(); } });
  cv.addEventListener('click', (e) => gkPick(gkPoint(e)));
  byId('gk-seat').addEventListener('change', (e) => { gkPick(e.target.value); e.target.blur(); });
  // Wappen und Farbe zeigen sich gleich auf der Karte
  for (const id of ['color-swatches', 'charge-pick', 'metal-pick']) byId(id).addEventListener('change', gkSoon);
  window.addEventListener('resize', gkSoon);
  byId('setup-form').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); titleStep('menu'); } });
  // Lautstärke im Hauptmenü (dieselben Regler wie in den Optionen)
  byId('title-laut').addEventListener('input', (e) => { if (e.target.closest('[data-vol]')) lautSetzen(e.target); });
  { const ts = byId('title-sprache'); if (ts) ts.addEventListener('click', (e) => { const b = e.target.closest('[data-sprache]'); if (b) { setSprache(b.dataset.sprache); G.onSprache(); } }); }
}

// ---------------------------------------------------------------- Testfeld
// Aus dem Startmenü direkt in eine Probe, ohne die große Welt: Die kleine Karte (world.js testWorldSteps) steht in
// einer Sekunde, dann stellt der Testmodus (cheats.js) die Probe auf. Nichts wird gespeichert.
const TESTFELD = {
  feldschlacht: 'Feldschlacht', entsatz: 'Schlacht mit Entsatz und Verrat', belagertwerden: 'Deine Burg wird belagert',
  belagern: 'Du belagerst eine Burg', frei: 'Freies Testfeld', grossschlacht: 'Große Feldschlacht', haeuser: 'Bauweisen',
};
function startTestfeld(kind, o) {
  startAudio();
  showLoading('Das Testfeld wird aufgebaut …');
  setTimeout(() => {
    byId('title').hidden = true;
    const start = o.start === 'ruine' ? 'holzburg' : o.start;
    newGame({ ...o, start, seed: 4711, test: kind, castleName: 'Ashcombe' });
    const p = G.s.player, N = G.world.N;
    // Feldschlacht und Probe: mitten aufs offene Feld; Belagerung deiner Burg: in die Burg
    if (kind === 'feldschlacht' || kind === 'entsatz' || kind === 'frei' || kind === 'grossschlacht' || kind === 'haeuser') { p.x = N * 0.47 + 0.5; p.y = N * 0.5 + 0.5; }
    for (const c of G.s.companions) if (c.status === 'party') placeNear(c, p.x, p.y, 1.5);
    G.cam.x = isoX(p.x, p.y); G.cam.y = isoY(p.x, p.y) - groundZ(G.world, p.x, p.y);
    // Die Probe „Entsatz und Verrat“ bringt ihre eigenen Leute mit; mit dem Testheer dazu wäre sie entschieden, ehe
    // Verrat und Entsatz etwas ausmachen
    if (kind !== 'entsatz' && kind !== 'haeuser') cheatDo('heer');
    if (kind === 'feldschlacht') cheatDo('feldschlacht');
    else if (kind === 'grossschlacht') testBigBattle();
    else if (kind === 'haeuser') testHouseShow();
    else if (kind === 'entsatz') probeBattle('entsatz');
    else if (kind === 'belagertwerden') {
      // Das zweite Banner (Ritter und Sergeanten) bleibt als Garnison in der Burg
      const b = bannerList()[1];
      if (b) setGarrison(b.id, true);
      const cs = G.world.sites.find((x) => x.type === 'spieler');
      p.x = cs.x + 0.5; p.y = cs.y + 3; p.path = null;
      cheatDo('belagertwerden');
    } else if (kind === 'belagern') cheatDo('belagern');
    else log('Testfeld: Dein Heer steht auf dem Feld. Im Testmodus (F9) findest du alle Proben.', 'gold');
    rebuildUnits();
  }, 30);
}

// Testfeld „Bauweisen“: alle 20 Gegenden des Baukastens, je Gegend eine Reihe Häuser, vier Spalten zu je fünf Reihen
// (von Nordwesten nach Süden). In den Optionen „Häuser: Gemalt“ stehen an denselben Stellen die alten Bilder zum Vergleich.
const SCHAU_GEGENDEN = [
  ['england', 'England'], ['wales', 'Wales'], ['schottland', 'Schottland'], ['irland', 'Irland'], ['nord', 'Norddeutschland, Dänemark, Niederlande'],
  ['skandinavien', 'Schweden, Norwegen'], ['osten', 'Elbe, Oder, Polen'], ['rheinland', 'Rheinland, Mitteldeutschland'], ['alpen', 'Süddeutschland, Alpen'], ['ungarn', 'Ungarn'],
  ['frankreich', 'Frankreich, Normandie'], ['aquitanien', 'Anjou, Aquitanien'], ['okzitanien', 'Toulouse, Provence'], ['italien', 'Oberitalien'], ['sizilien', 'Sizilien'],
  ['korsika', 'Korsika'], ['kastilien', 'Kastilien, León'], ['aragon', 'Aragón, Navarra'], ['portugal', 'Portugal'], ['andalus', 'al-Andalus'],
];
const SCHAU_SUED = new Set(['italien', 'sizilien', 'korsika', 'okzitanien', 'aquitanien', 'kastilien', 'aragon', 'portugal', 'andalus']);
function testHouseShow() {
  const p = G.s.player, W = G.world, cols = [[], [], [], []];
  SCHAU_GEGENDEN.forEach((g, i) => cols[Math.floor(i / 5)].push(g));
  cols.forEach((col, c) => col.forEach(([r], i) => kitHousesOf(r).slice(0, 4).forEach((n, j) => {
    const [fw, fh] = kitFootprint(`${r}_${n}`) || [1.2, 1];
    const stein = /stein|granit|kalk|tuff|turm|oratorium|pyren|blackhouse/.test(n);
    const roof = SCHAU_SUED.has(r) ? 'tile' : 'thatch', wall = stein || SCHAU_SUED.has(r) ? 'stone' : 'timber';
    const b = { kind: 'house', x: p.x + 3 + c * 13 + j * 3, y: p.y - 9 + i * 4.5, wx: fw, wy: fh, h: 20, rh: 12, wall, roof, chimney: false, lit: true, kit: `${r}_${n}`, kitR: r, site: null };
    W.buildings.push(b);
    // Keine Bäume in und gleich neben den Häusern
    for (let y = Math.floor(b.y - fh / 2 - 1.2); y <= Math.floor(b.y + fh / 2 + 1.2); y++) for (let x = Math.floor(b.x - fw / 2 - 1.2); x <= Math.floor(b.x + fw / 2 + 1.2); x++) W.treeKeep[y * W.N + x] = Math.max(W.treeKeep[y * W.N + x], 1);
  })));
  W.chunkCache.clear();
  refreshBuildingBlocks(W);
  G.staticDirty = true;
  const liste = cols.map((col, c) => `${c + 1}. Spalte: ${col.map((g) => g[1]).join(' – ')}`).join('; ');
  log(`Testfeld Bauweisen: rechts von dir die Häuser aus dem Baukasten, je Gegend eine Reihe, vier Spalten von vorn nach hinten. ${liste}. In den Optionen unter „Häuser“ kannst du auf die gemalten umschalten.`, 'gold');
}

// Große Feldschlacht im Testfeld: zu Prinz Johns Heer fünf weitere normannische Heere, an deiner Seite fünf
// sächsische, zusammen mit deinen zwölf Bannern etwa 1000 Mann (für Bildrate und Ablauf großer Schlachten; Bildrate mit F3)
function testBigBattle() {
  cheatDo('feldschlacht');
  const p = G.s.player, foe = G.groups.find((g) => g.testFoe) || { x: p.x + 24, y: p.y };
  let n = 0;
  for (let i = 0; i < 5; i++) {
    const a = spawnGroup('heer_john', { pos: { x: foe.x + 4 + (i % 2) * 5, y: foe.y - 16 + i * 5 }, scale: 1.2 });
    if (a) { a.provoked = true; a.testFoe = true; n += a.members.length; }
    const b = spawnGroup('heer_richard', { pos: { x: p.x - 6 - (i % 2) * 5, y: p.y - 16 + i * 5 }, scale: 1.2 });
    if (b) n += b.members.length;
  }
  if (!opts().fps) setOpt('fps', true);
  rebuildUnits();
  log(`Testfeld: Große Feldschlacht, ${G.units.filter((u) => !u.dead && u.kind !== 'player').length} Mann im Feld. Oben links die Bildrate (F3 blendet sie aus).`, 'gold');
}

function updateMusicButtons() {
  const on = musicEnabled();
  const t = byId('btn-music-title');
  t.innerHTML = `${sym('musik')}<span>${on ? 'Musik an' : 'Musik aus'}</span>`;
  t.setAttribute('aria-pressed', String(on));
  const tool = document.querySelector('[data-tool="music"]');
  if (tool) tool.classList.toggle('on', on);
}

function toggleMusic() {
  setMusicEnabled(!musicEnabled());
  updateMusicButtons();
  log(musicEnabled() ? 'Musik an.' : 'Musik aus.');
}
function toggleSfx() {
  setSfxEnabled(!sfxEnabled());
  log(sfxEnabled() ? 'Geräusche an.' : 'Geräusche aus.');
}
G.toggleMusic = () => { toggleMusic(); };
G.musicOn = () => musicEnabled();
G.toggleSfx = () => { toggleSfx(); };
G.sfxOn = () => sfxEnabled();
// Lautstärke je Spur für die Schieberegler (ui.js lautRegler): 'musik' oder 'geraeusche', 0 bis 1
G.lautstaerke = (k) => (k === 'musik' ? musicVolume() : sfxVolume());
G.setLautstaerke = (k, v) => { startAudio(); if (k === 'musik') setMusicVolume(v); else setSfxVolume(v); };

function showTitle() {
  G.started = false;
  buildSetupForm();
  const info = saveSummary();
  const cont = byId('btn-continue');
  cont.hidden = !info;
  byId('continue-info').textContent = info ? `Gespeichert: ${info}` : '';
  titleStep('menu');
  byId('title-laut').innerHTML = lautRegler();
  titelSprache();
  byId('title').hidden = false;
}
// Sprachwahl im Hauptmenü (W41): dieselbe Einstellung wie in den Optionen
function titelSprache() {
  const el = byId('title-sprache');
  if (!el) return;
  const w = spracheWahl();
  el.innerHTML = SPRACHEN.map(([v, n]) => `<button type="button" class="btn sm${w === v ? ' primary' : ''}" data-sprache="${v}" aria-pressed="${w === v}">${v === 'auto' ? `Auto (${spracheName()})` : n}</button>`).join('');
}
G.onSprache = () => { titelSprache(); if (G.started) updateHUD(); };

function loadGame() {
  const data = readSave();
  if (!data) { log('Kein Spielstand gefunden.', 'bad'); return false; }
  try {
    deserialize(data);
    spawnAnimals();
    G.messages = [];
    startWorld();
    log(`Spielstand geladen: Tag ${G.s.day}.`, 'gold');
    return true;
  } catch (e) {
    log(`Laden fehlgeschlagen: ${e.message}`, 'bad');
    return false;
  }
}

// Gespeicherte Mehrspieler-Partie als Gastgeber fortsetzen (die Lobby läuft schon, mp.js mpLobbyHost mit Spielstand)
function loadMpGame(data) {
  try {
    deserialize(data);
    spawnAnimals();
    G.messages = [];
    startWorld();
    log(`Die Partie geht weiter: Tag ${G.s.day}.`, 'gold');
    return true;
  } catch (e) {
    log(`Laden fehlgeschlagen: ${e.message}`, 'bad');
    return false;
  }
}

G.onResize = () => resize();
G.toggleFullscreen = () => {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } catch (e) { log('Vollbild ist hier nicht möglich.', 'bad'); }
};
G.saveGame = (auto) => {
  if (G.s && G.s.testfeld) { if (!auto) log('Im Testfeld wird nicht gespeichert. Dein Spielstand bleibt, wie er ist.', 'bad'); return; }
  // Mehrspieler: Der Gastgeber sichert die Partie für alle (mpsave.js), ein Gast schickt ihm seinen Stand
  if (mpGuest()) { const sent = auto ? mpSendStand() : mpAskSave(); if (!auto) log(sent ? 'Der Gastgeber sichert die Partie; dein Stand ist bei ihm.' : 'Gerade ist kein Gastgeber zu erreichen.', sent ? 'good' : 'bad'); return; }
  if (G.mp) { const ok = mpSaveNow(true); if (!auto) log(ok ? 'Partie gespeichert, mit den Ständen aller Mitspieler.' : 'Speichern ist hier nicht möglich.', ok ? 'good' : 'bad'); return; }
  const ok = saveGame();
  if (!auto && ok) sfx('UI-020', 0.8);
  if (!auto) log(ok ? 'Spielstand gespeichert.' : 'Speichern ist hier nicht möglich (zu wenig Platz?).', ok ? 'good' : 'bad');
};
G.loadGame = loadGame;
// Aus dem laufenden Spiel zum letzten Spielstand oder ins Startmenü: Die Seite startet neu. Auf der großen Karte lägen
// sonst die alte und die neue Welt (je gut 2 GB Feldkarten) zugleich im Speicher, und das Laden liefe ohne Ladeleiste in
// einem Zug. Nach dem Neustart setzt das Spiel wie „Fortsetzen“ mit Ladeleiste fort ('laden') oder zeigt das Startmenü
// ohne Vorspann ('titel').
const RESTART_KEY = 'ritter-neustart';
function restartTo(what) {
  try { sessionStorage.setItem(RESTART_KEY, what); } catch (e) { return false; }
  // Nicht mehr beim Verbergen der Seite speichern (visibilitychange): Das überschriebe den Stand, der geladen werden soll
  G.started = false;
  location.reload();
  return true;
}
G.loadFromMenu = () => {
  const data = readSave();
  if (!data || data.v !== SAVE_VERSION || !data.s) { log('Kein Spielstand gefunden.', 'bad'); return; }
  if (!restartTo('laden')) loadGame();
};
G.toTitle = () => { if (!G.world || !restartTo('titel')) showTitle(); };
G.saveInfo = () => saveSummary();
G.showTitle = showTitle;
G.onSeason = onSeasonChanged;
G.onNewDay = () => { G.saveGame(true); };
G.onVictory = () => openPanel('victory');
// Geräusch aus Modulen ohne eigenen Zugang zum Ton (familie.js: Glocken bei einer Geburt)
G.sfx = (kind, vol) => sfx(kind, vol);
// Ein Kriegsschauplatz ist entschieden: Bist du auf der Siegerseite, gibt es die Tafel dazu
// Siegtafeln nur im Einzelspiel (im Mehrspieler gibt es keine Ziele)
G.onWarEnd = (th, side, mine) => { if (mine && !G.s.mpWorld) openPanel('victory', { th, side }); };
G.animalTitle = animalTitle;

// ---------------------------------------------------------------- Interaktion
function interactRadius(s) { return isHomeBase(s) ? 6.5 : s.type === 'burg' || s.type === 'stadt' ? 5 : 4; }

// Sehenswürdigkeiten: beim ersten Besuch ein Satz dazu und etwas Ruhm
let poiT = 0;
function checkPois(dt) {
  poiT -= dt;
  if (poiT > 0) return;
  poiT = 1;
  const p = G.s.player, W = G.world;
  G.s.visited = G.s.visited || {};
  for (const poi of W.pois || []) {
    if (G.s.visited[poi.id]) continue;
    const near = poi.kind === 'wall' ? W.wallRuins.some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 2.2) : Math.hypot(poi.x - p.x, poi.y - p.y) < 3.5;
    if (!near) continue;
    G.s.visited[poi.id] = true;
    log(`${poi.name}: ${poi.desc}`, 'gold');
    addRenown(2);
  }
}

// ---------------------------------------------------------------- Lagerplatz vor feindlichen Burgen (W3)
// Vor einer Grafschaftsburg, die dir feind ist, zeigt ein Steinkreis mit Wimpel den Lagerplatz. Dort oder irgendwo im
// Band rings um die Burg (außerhalb der Bogenschussweite) beginnst du mit E die Belagerung, ohne erst hineinzugehen.
function lagerFeind(s) {
  if (isHostileFaction(s.faction)) return true;
  const bh = burgHerr(s);
  if (bh && herrInFehde(bh)) return true;
  const o = shireOwner(s.id);
  if (G.mp && G.mp.seat && isHumanOwner(o) && o.slice(2) !== G.mp.seat && pvpState(G.mp.seat, o.slice(2)) === 'fehde') return true;
  // Im Krieg: Burgen der Gegenseite dessen, dem du die Treue geschworen hast
  const al = allegiance(), th = theaterOf(s), side = th && al ? sideOfSeat(th, s) : null;
  return !!(side && side !== al);
}
// Feindliche Grafschaftsburgen in der Nähe (alle 2 s neu); ihren Lagerplatz zeichnet render.js
let lagerT = 0;
function lagerZiele(dt) {
  lagerT -= dt;
  if (lagerT > 0) return;
  lagerT = 2;
  const p = G.s.player, out = [];
  if (!G.siege && !G.s.captive) for (const s of G.world.sites) {
    if (s.type !== 'burg' || !SHIRES[s.id] || Math.abs(s.x - p.x) > 70 || Math.abs(s.y - p.y) > 70) continue;
    if (isHeld(s) || isHomeBase(s) || !lagerFeind(s)) continue;
    const pt = lagerPunkt(s);
    if (pt) out.push({ site: s, x: pt.x, y: pt.y });
  }
  G.lagerMarken = out;
}
// Stehst du im Band vor einer dieser Burgen, gilt deine Stelle als Lagerplatz (nah am Pflock: der Pflock selbst)
function lagerHier() {
  if (G.siege) return null;
  const p = G.s.player;
  for (const m of G.lagerMarken || []) {
    if (!imLagerBand(m.site, p.x, p.y)) continue;
    return { site: m.site, camp: Math.hypot(m.x - p.x, m.y - p.y) < 2.5 ? { x: m.x, y: m.y } : { x: p.x, y: p.y } };
  }
  return null;
}
function openLager(l) { G.pendingLager = null; G.s.player.path = null; openPanel('lager', l); }

function nearestSite() {
  const p = G.s.player;
  let best = null, bd = Infinity;
  for (const s of G.world.sites) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < interactRadius(s) && d < bd) { bd = d; best = s; }
    // Am Kai eines Hafens kann man den Ort ebenfalls betreten (Fähre)
    if (s.quay) {
      const dq = Math.hypot(s.quay.x - p.x, s.quay.y - p.y);
      if (dq < 3 && dq < bd) { bd = dq; best = s; }
    }
  }
  return best;
}

// E oder Klick auf die Statuszeile: Ort betreten, sonst ins Feldlager einer Belagerung
// Lager im Wald (Jäger, Köhler, Holzfäller, Steinbruch, Hirten, Rastplatz, Waldlager) in Reichweite
function nearestForestCamp() {
  const p = G.s.player;
  let best = null, bd = 3.2;
  for (const c of G.world.camps || []) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
  return best;
}
function interactHere() {
  // Auf See: anlegen (flotte.js)
  if (flotteAnBord()) { flotteAnlanden(); return; }
  if (posternNear()) { usePostern(); return; }
  G.pendingPostern = null;
  const s = nearestSite();
  if (s) enterSite(s);
  else if (flotteNahe() && !inCombat()) flotteEinschiffen();
  else if (nearSiegeCamp()) { G.pendingCamp = false; G.s.player.path = null; openPanel('siege'); }
  else {
    const fc = nearestForestCamp();
    if (fc && !inCombat()) { G.s.player.path = null; openPanel('camp', fc); return; }
    const l = !inCombat() && lagerHier();
    if (l) openLager(l);
  }
}

// Eigene Burg: Ein Klick auf ein Gebäude oder einen Bauplatz öffnet nur dieses Gebäude,
// der Bergfried die ganze Burg. Steht man zu weit weg, geht man erst hin.
function buildingReach(a) {
  if (a.id === 'burg') return 4.2;
  const p = castleLayout()[a.plot];
  return (p ? p.size : 2) / 2 + 1.9;
}
// a: Anker aus render.js ({ id: 'burg' } oder { id: 'plot', plot, bid })
function openCastleBuilding(a) {
  G.pendingBuild = null;
  G.s.player.path = null;
  if (a.id === 'burg') openPanel('castle');
  else openPanel('castle', { focus: 'plot', plot: a.plot }, castleFocusTab(a.plot));
}
function goBuilding(a) {
  const p = G.s.player, r = buildingReach(a);
  if (Math.hypot(a.x - p.x, a.y - p.y) < r) { openCastleBuilding(a); return; }
  G.pendingSite = null; G.pendingPostern = null;
  const pb = { id: a.id, plot: a.plot, x: a.x, y: a.y, r };
  if (setPlayerPath(a.x, a.y)) { G.pendingBuild = pb; G.clickMarker = { x: a.x, y: a.y, t: 0 }; return; }
  const pt = posternRoute(a.x, a.y);
  if (pt && setPlayerPath(pt.x, pt.y)) { G.pendingPostern = { x: a.x, y: a.y, site: null, build: pb }; G.clickMarker = { x: a.x, y: a.y, t: 0 }; }
}

function enterSite(s) {
  if (!s) return;
  G.pendingSite = null;
  G.s.player.path = null;
  if (isHomeBase(s)) openPanel('castle');
  else openPanel('town', s);
}

function checkNearSite() {
  const pa = G.pendingAlms;
  if (pa && (pa.dead || !G.s.player.path) && Math.hypot(pa.x - G.s.player.x, pa.y - G.s.player.y) >= 2.6) G.pendingAlms = null;
  else if (pa && Math.hypot(pa.x - G.s.player.x, pa.y - G.s.player.y) < 2.6) { G.pendingAlms = null; G.s.player.path = null; giveAlms(pa); }
  const ph = G.pendingHerold;
  if (ph && (!istHerold(ph) || !G.s.player.path) && Math.hypot(ph.x - G.s.player.x, ph.y - G.s.player.y) >= 2.8) G.pendingHerold = null;
  else if (ph && Math.hypot(ph.x - G.s.player.x, ph.y - G.s.player.y) < 2.8) { G.pendingHerold = null; G.s.player.path = null; heroldAnsprechen(confirmDialog); }
  if (flotteAnBord()) { G.nearSite = null; showPrompt(flottePrompt()); return; }
  const s = nearestSite();
  G.nearSite = s;
  const ts = tourneyStatus();
  if (ts && G.tour && Math.hypot(G.tour.lx - G.s.player.x, G.tour.ly - G.s.player.y) < 16) { showPrompt(ts); return; }
  if (s && G.pendingSite === s && !inCombat()) { enterSite(s); return; }
  const pb = G.pendingBuild;
  if (pb && !inCombat() && Math.hypot(pb.x - G.s.player.x, pb.y - G.s.player.y) < pb.r) { openCastleBuilding(pb); return; }
  if (pb && !G.s.player.path) G.pendingBuild = null;
  if (!s && G.pendingCamp && nearSiegeCamp() && !inCombat()) { interactHere(); return; }
  // Über die Karte zum Lagerplatz gereist (ui.js): angekommen, gleich die Tafel
  const pl = G.pendingLager;
  if (pl && !s && !inCombat() && Math.hypot(pl.x - G.s.player.x, pl.y - G.s.player.y) < 2.5) { const l = lagerHier(); if (l && l.site === pl.site) { openLager(l); return; } }
  if (pl && !G.s.player.path) G.pendingLager = null;
  const pp = G.pendingPostern;
  if (pp && posternNear()) {
    G.pendingPostern = null;
    usePostern();
    // Zwei Ringe: Liegt noch ein Tor dazwischen, geht es dort weiter
    const pt2 = posternRoute(pp.x, pp.y);
    if (pt2 && setPlayerPath(pt2.x, pt2.y)) { G.pendingPostern = pp; return; }
    if (setPlayerPath(pp.x, pp.y)) { G.pendingSite = pp.site; G.pendingBuild = pp.build || null; }
    return;
  }
  if (pp && !G.s.player.path) G.pendingPostern = null;
  const pf = posternNear();
  if (pf) {
    showPrompt(`<kbd>E</kbd> ${pf.inside ? 'Durch die Pforte hinaus' : 'An die Pforte klopfen und hinein'}${battleText(' · ')}`);
  } else if (!s && flotteNahe() && !inCombat()) {
    showPrompt(`<kbd>E</kbd> An Bord gehen und ablegen${battleText(' · ')}`);
  } else if (!s && nearSiegeCamp() && !inCombat()) {
    const sg = siegeStatus();
    showPrompt(`<kbd>E</kbd> Feldlager vor ${esc(sg.name)}${sg.side ? '' : ': Seite wählen'}${battleText(' · ')}`);
  } else if (!s && nearestForestCamp() && !inCombat()) {
    const fc = nearestForestCamp();
    showPrompt(`<kbd>E</kbd> ${esc(fc.name)}: ${fc.camp === 'soeldner' ? 'Söldner anheuern, handeln' : 'handeln'}${G.s.freedAt && G.s.freedAt[fc.id] ? ' · <b>ein Geretteter wartet</b>' : ''}${battleText(' · ')}`);
  } else if (!s && !inCombat() && lagerHier()) {
    const l = lagerHier();
    showPrompt(`<kbd>E</kbd> Lagerplatz vor ${esc(l.site.name)}: hier das Feldlager aufschlagen und belagern${battleText(' · ')}`);
  } else if (s && !inCombat()) {
    const blocked = s.faction && isHostileFaction(s.faction) && !isHeld(s) && !isHomeBase(s);
    showPrompt(`<kbd>E</kbd> ${isHomeBase(s) ? `Burg ${esc(homeName())} verwalten` : isHeld(s) ? `Deine Burg ${esc(s.name)} verwalten` : `${esc(s.name)} betreten`}${blocked ? ' <span class="warn">(feindlich)</span>' : ''}${battleText(' · ')}`);
  } else if (inCombat()) {
    const cb = castleBonusAt(G.s.player.x, G.s.player.y);
    showPrompt(`<span class="warn">Kampf!</span> Klicke auf Gegner oder drücke <kbd>Leertaste</kbd>${cb ? ` · Mauerschutz +${Math.round(cb.atk * 100)} % Angriff, +${Math.round(cb.def * 100)} % Abwehr` : ''}${battleText(' · ')}`);
  } else if (battleText('')) showPrompt(battleText(''));
  else showPrompt(null);
}

// Stand einer Schlacht in der Nähe
function battleText(prefix) {
  const sg = siegeStatus();
  if (sg && Math.hypot(sg.x - G.s.player.x, sg.y - G.s.player.y) < 50) {
    const st = { anmarsch: 'Anmarsch', belagerung: 'Beschuss', sturm: 'Sturm' }[sg.stage];
    const side = sg.lead ? ' · du führst die Belagerung' : sg.own ? ' · deine Burg' : sg.side === 'def' ? ' · du hilfst den Verteidigern' : sg.side === 'att' ? ' · du dienst den Belagerern' : '';
    const wall = sg.wall === null ? '' : sg.wall < 0 ? ' · <span class="warn">Bresche offen</span>' : sg.stage !== 'anmarsch' ? ` · Mauer ${100 - sg.wall} %` : '';
    return `${prefix}<span class="warn">Belagerung von ${esc(sg.name)}</span> (${st}): ${esc(sg.army)} <b>${sg.att}</b> gegen die Besatzung <b>${sg.def}</b>${wall}${side}`;
  }
  const b = battleStatus();
  if (!b || Math.hypot(b.x - G.s.player.x, b.y - G.s.player.y) > 45) return '';
  return `${prefix}<span class="warn">Schlacht:</span> ${esc(b.a)} <b>${b.na}</b> gegen ${esc(b.b)} <b>${b.nb}</b>`;
}

function attackNearest() {
  const p = G.s.player;
  let best = null, bd = 12;
  for (const u of G.units) {
    if (u.dead || !u.group) continue;
    if (!(u.group.engaged || groupHostile(u.group))) continue;
    const d = Math.hypot(u.x - p.x, u.y - p.y);
    if (d < bd) { bd = d; best = u; }
  }
  if (best) {
    engageGroup(best.group, 'ich');
    p.attackTarget = best;
    p.path = null;
  }
}

function clickUnit(u) {
  const p = G.s.player;
  const g = u.group;
  // Figuren der Mitspieler: angreifen, wenn sie Feinde sind (Bande, Ziel, Fehde), sonst zur Diplomatie
  if (u.team === 'remote') {
    if (isEnemy(p, u)) { p.attackTarget = u; p.path = null; return true; }
    openPanel('politics', null, 'mitspieler');
    return true;
  }
  // Herold am Turnierplatz: hingehen, dann trägt er dich in die Turnierliste ein
  if (istHerold(u)) {
    if (Math.hypot(u.x - p.x, u.y - p.y) < 2.8) heroldAnsprechen(confirmDialog);
    else if (setPlayerPath(u.x, u.y + 0.8)) { G.pendingHerold = u; G.pendingSite = null; }
    return true;
  }
  if (raidVictim(u)) { p.attackTarget = u; p.path = null; return true; }
  if (u.role === 'bettler') {
    if (Math.hypot(u.x - p.x, u.y - p.y) < 2.6) giveAlms(u);
    else if (setPlayerPath(u.x, u.y + 0.7)) { G.pendingAlms = u; G.pendingSite = null; }
    return true;
  }
  if (u.condemned && canRescue(u)) {
    const s = G.exec.site;
    confirmDialog(`${G.exec.h.name} vom Galgen befreien? Die Wachen von ${s.name} werden angreifen. ${parteiLeute(s.faction, 'sehen', 'sieht')} das gar nicht gern, die Waldleute schon.`, 'Losschneiden', () => rescueCondemned(u));
    return true;
  }
  if (!g) return false;
  // Dein eigenes Aufgebot und deine Besatzung greifst du nicht an
  if (GROUP_TYPES[g.type].own || g.homeGuard) {
    if (G.siege && G.siege.army === g && G.siege.lead) openPanel('siege');
    return true;
  }
  // Wer deine Burg belagert (oder den Ort, den du verteidigst), ist dein Feind: angreifen ohne Rückfrage
  if (isSiegeGroup(g) && g === G.siege.army && G.siegeVsMe && G.siegeVsMe()) {
    engageGroup(g, 'ich');
    p.attackTarget = u;
    p.path = null;
    return true;
  }
  if (isSiegeGroup(g) && !isHomeBase(G.siege.site) && !G.siege.side && !g.engaged && !groupHostile(g)) {
    if (Math.hypot(u.x - p.x, u.y - p.y) < 7 || nearSiegeCamp(7)) openPanel('siege');
    else if (setPlayerPath(G.siege.camp.x, G.siege.camp.y + 1.5)) { G.pendingCamp = true; G.pendingSite = null; }
    return true;
  }
  if (g.engaged || groupHostile(g)) {
    engageGroup(g, 'ich');
    p.attackTarget = u;
    p.path = null;
    return true;
  }
  const gt = GROUP_TYPES[g.type];
  // Die Kutsche deines Hauses (gesandte.js): ein Gruß statt eines Angriffs
  if (gt.gemahlin) { const w = g.members.find((m) => m.npcType === 'gemahlin'); log(`${w ? w.name : 'Deine Gemahlin'} winkt dir aus der Kutsche zu. Die Leibwache grüßt.`); return true; }
  // Fahrende (Gaukler, Postkutsche): erst hingehen, dann reden (reisende.js)
  if ((gt.entertain || gt.post || gt.talk || gt.tax) && G.onTravelerClick) {
    if (Math.hypot(u.x - p.x, u.y - p.y) > 5) { if (setPlayerPath(u.x, u.y)) G.pendingSite = null; return true; }
    if (G.onTravelerClick(g, u)) return true;
  }
  const conseq = gt.kill ? Object.entries(gt.kill).map(([f, v]) => `${FACTIONS[f].short} ${v > 0 ? '+' : ''}${v}`).join(', ') : '';
  const who = gt.acc[0].toUpperCase() + gt.acc.slice(1);
  confirmDialog(`${who} angreifen? Sie sind dir nicht feindlich gesinnt.${conseq ? ` Folgen bei einem Sieg: ${conseq}.` : ''}`, 'Angreifen', () => {
    provokeGroup(g);
    p.attackTarget = u;
    p.path = null;
  });
  return true;
}

// Jagd mit dem Bogen; Wolf, Bär und Wildschwein auch mit der Klinge (und wer angreift, wird ohne Frage abgewehrt)
function startHunt(a) {
  const p = G.s.player;
  const info = ANIMAL_INFO[a.kind];
  const klinge = !p.st.ranged && (animalHostile(a) || animalWehrhaft(a));
  if (!p.st.ranged && !klinge) {
    log('Zum Jagen brauchst du einen Bogen oder eine Armbrust. Leg einen unter „Gefolge“ an (Taste I).', 'bad');
    return;
  }
  const go = () => {
    p.path = null; G.pendingSite = null;
    if (klinge) { p.attackTarget = a; p.huntTarget = null; log(`Du gehst mit der Waffe auf ${animalAkk(a)} los.`); return; }
    p.huntTarget = a; p.attackTarget = null; log(`Du legst auf ${animalAkk(a)} an.`);
  };
  if (animalHostile(a)) { go(); return; }
  if (info.farm) {
    const s = G.world.sites.find((x) => x.id === a.site);
    if (s && isHomeBase(s)) { go(); return; }
    const who = s && s.faction ? `${s.name} (${FACTIONS[s.faction].short})` : 'einem Hof';
    confirmDialog(`Das Tier gehört ${who}. Viehdiebstahl kostet Ansehen (−6). Trotzdem schießen?`, 'Schießen', go);
    return;
  }
  go();
}

function clickWorld(px, py, dbl = false) {
  if (!G.started || panelOpen() || dialogOpen()) return;
  if (joustPress() || (G.tour && G.tour.lock)) return;
  G.pendingBuild = null;
  G.autoLauf = null;
  // Auf See setzt ein Klick aufs Wasser den Kurs der Flotte (flotte.js)
  if (flotteAnBord()) { const w = screenToGround(px, py); flotteKlick(w.x, w.y); return; }
  const u = unitAtScreen(px, py);
  if (u && clickUnit(u)) return;
  const an = animalAtScreen(px, py);
  if (an) { startHunt(an); return; }
  const wp = screenToGround(px, py);
  const p = G.s.player;
  p.attackTarget = null;
  p.huntTarget = null;
  // Einfacher Klick: gehen, Doppelklick: laufen
  p.runClick = dbl;
  const ba = buildingAtScreen(px, py);
  if (ba && ba.castle) { goBuilding(ba); return; }
  // Der Boden der eigenen Burg ist zum Hingehen da (dort sucht man Schutz), nur Gebäude öffnen sich
  let site = null;
  for (const s of G.world.sites) if (!isHomeBase(s) && Math.hypot(s.x - wp.x, s.y - wp.y) < 2.5) site = s;
  G.pendingCamp = false;
  const sgc = G.siege && G.siege.stage !== 'anmarsch' && !isHomeBase(G.siege.site) ? G.siege.camp : null;
  if (!site && sgc && Math.hypot(sgc.x - wp.x, sgc.y - wp.y) < 3.2) {
    if (nearSiegeCamp()) { openPanel('siege'); return; }
    if (setPlayerPath(sgc.x, sgc.y + 1.5)) { G.pendingCamp = true; G.pendingSite = null; G.clickMarker = { x: sgc.x, y: sgc.y + 1.5, t: 0 }; }
    return;
  }
  let tx = wp.x, ty = wp.y;
  if (site) {
    if (Math.hypot(site.x - p.x, site.y - p.y) < interactRadius(site)) { enterSite(site); return; }
    tx = site.x; ty = site.y + (site.type === 'spieler' ? 2.6 : 0.6);
  }
  G.pendingPostern = null;
  if (setPlayerPath(tx, ty)) {
    G.pendingSite = site;
    G.clickMarker = { x: tx, y: ty, t: 0 };
  } else {
    // Ziel hinter einem geschlossenen Tor: zur Pforte, hindurch, dann weiter
    const pt = posternRoute(tx, ty);
    if (pt && setPlayerPath(pt.x, pt.y)) { G.pendingPostern = { x: tx, y: ty, site }; G.pendingSite = null; G.clickMarker = { x: tx, y: ty, t: 0 }; }
  }
}

// Burgtor deiner Burg öffnen oder schließen (Taste B), nur in der Nähe der Burg
function toggleHomeGate() {
  if (!hasHomeGate()) { log(`${homeName()} hat noch kein Tor. Ab der Holzburg lässt es sich schließen.`); return; }
  const s = homeSite(), p = G.s.player;
  if (Math.hypot(s.x - p.x, s.y - p.y) > 16) { log(`Das Tor von ${homeName()} lässt sich nur vor Ort schließen oder öffnen.`); return; }
  const sg = G.siege;
  if (homeGateClosed() && sg && isHomeBase(sg.site) && sg.stage !== 'anmarsch') {
    confirmDialog('Das Tor mitten in der Belagerung öffnen? Dann können die Angreifer durchs Tor herein.', 'Öffnen', () => setHomeGate(false));
    return;
  }
  setHomeGate(!homeGateClosed());
}

function toggleRide() {
  const p = G.s.player;
  if (!p.st.horse) { log('Du hast kein Pferd. Lege eins unter „Gefolge“ an oder kauf eins.', 'bad'); return; }
  p.mounted = !p.mounted;
  sfxAt(p.mounted ? 'PFD-022' : 'PFD-023', p.x, p.y, 0.9);
  log(p.mounted ? 'Du sitzt auf.' : 'Du sitzt ab.');
}

function setOrder(o) {
  G.s.order = o;
  if (o === 'halten') { for (const c of partyMembers()) c.holdPos = { x: c.x, y: c.y }; troopsHold(); }
  // W14: Folgen, Angriff oder Rückzug heben eine Aufstellung auf
  else if (!G.bb) bannerAufstellungAus();
  // In der Bannerschlacht gilt der Befehl deinem Banner (banner.js)
  // In der Bannerschlacht gilt er den gewählten Bannern (ohne Auswahl deinem); ob sie gehorchen, entscheiden ihre Führer
  if (G.bb) { bannerOrder(o); renderBattleBar(true); return; }
  log({ folgen: 'Gefolge: Folgt mir! Sie bleiben bei dir und schützen dich, statt dem Feind nachzulaufen.', halten: 'Gefolge: Stellung halten!', angriff: 'Gefolge: Angriff!', rueckzug: 'Gefolge: Rückzug! Greift niemanden an, wehrt euch nur. Ist die Burg nah, zurück in den Hof.' }[o]);
}

// Rechtsklick: Gefolge und Truppen ziehen dorthin und halten den Platz; in der Schlacht die gewählten Banner
function orderDorthin(px, py) {
  if (!G.started || panelOpen() || dialogOpen()) return;
  // W1: Rechtsklick auf einen Feind: Die gewählten Banner greifen genau ihn an (in der Schlacht sein Banner)
  const ziel = unitAtScreen(px, py);
  if (ziel && ziel.team !== 'player' && bannerAngriffAuf(ziel)) { renderBattleBar(true); return; }
  const wp = screenToGround(px, py);
  if (!isWalkable(G.world, wp.x, wp.y)) { log('Dorthin kommen deine Leute nicht.', 'bad'); return; }
  if (G.bb) { if (bannerGoto(wp.x, wp.y)) renderBattleBar(true); return; }
  // W14: Die Truppen stellen sich dort in Schlachtordnung auf, Blick vom Helden weg (oder wie er schaut); hast du in der
  // Bannerleiste einzelne Banner gewählt, gehen nur diese
  const p = G.s.player;
  let fx = wp.x - p.x, fy = wp.y - p.y;
  if (Math.hypot(fx, fy) < 3) { fx = p.dirX || 0.7; fy = p.dirY || 0.7; }
  if (stelleAuf(wp.x, wp.y, fx, fy, bannerRuheWahl())) G.fx.push({ kind: 'text', x: wp.x, y: wp.y, text: '⚑', sym: 'halten', color: '#f4e6a0', t: 0, dur: 1.2 });
}
// Gefolge und Truppen bei (x, y) aufstellen, die Front quer zu (fx, fy); das Gefolge hinter der Ordnung
function stelleAuf(x, y, fx, fy, nur) {
  const party = partyMembers().filter((c) => !c.dead);
  const mitHeld = !nur || bannerRuheSelected().some((sb) => sb.lead === 'held');
  const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
  const halten = G.s.order === 'halten';
  const auf = troopsAufstellen(x, y, fx, fy, nur);
  const gp = mitHeld ? party : [];
  gp.forEach((c, k) => {
    const l = ((k % 8) - 3.5) * 0.85, f = -(auf.tief + (auf.n ? 1.5 : 0.85)) - Math.floor(k / 8) * 0.85;
    const gx = x - fy * l + fx * f, gy = y + fx * l + fy * f;
    c.holdPos = isWalkable(G.world, gx, gy) ? { x: gx, y: gy } : { x, y };
  });
  if (!mitHeld) for (const c of party) if (!halten || !c.holdPos) c.holdPos = { x: c.x, y: c.y };
  if (!gp.length && !auf.n) { log('Niemand folgt dir, dem du das befehlen könntest.', 'bad'); return false; }
  G.s.order = 'halten';
  log(auf.n ? `${nur ? 'Die gewählten Banner' : 'Gefolge und Banner'}: Dorthin, in Schlachtordnung aufstellen und halten! Kommt der Feind, bleiben sie stehen.` : 'Gefolge: Dorthin und Stellung halten!');
  updateHUD();
  return true;
}
// Knopf „Aufstellen“ in der Bannerleiste: die Ordnung steht gleich hinter dir, Blick wie du schaust (du bist die Spitze)
G.aufstellen = () => {
  if (!G.started || G.bb || !bannerRuheAktiv()) return;
  const p = G.s.player;
  const fx = p.dirX || 0.7, fy = p.dirY || 0.7, fl = Math.hypot(fx, fy) || 1;
  stelleAuf(p.x - (fx / fl) * 1.6, p.y - (fy / fl) * 1.6, fx, fy, bannerRuheWahl());
};

G.setOrder = setOrder;

function cycleOrder() {
  const o = ['folgen', 'halten', 'angriff', 'rueckzug'];
  setOrder(o[(o.indexOf(G.s.order) + 1) % o.length]);
}

function toggleFast() {
  // Mehrspieler: Zeitraffer nur, wenn alle zustimmen (mp.js); beenden darf ihn jeder
  if (G.mp) {
    if (G.mpWarten) { log('Erst wenn alle geladen haben.', 'bad'); return; }
    if (G.fast) { mpRaffer(1); return; }
    if (inCombat()) { log('Im Kampf vergeht die Zeit nicht schneller.', 'bad'); return; }
    confirmDialog('Wie viel schneller soll die Zeit laufen? Die anderen Mitspieler müssen zustimmen; beenden kann ihn jeder mit T.', '4× schneller', () => mpRaffer(4), null,
      [{ label: '2×', fn: () => mpRaffer(2) }, { label: '8×', fn: () => mpRaffer(8) }, { label: '16×', fn: () => mpRaffer(16) }]);
    return;
  }
  if (!G.fast && inCombat()) { log('Im Kampf vergeht die Zeit nicht schneller.', 'bad'); return; }
  G.fast = !G.fast;
}

const GFX_MODES = ['klar', 'pixel', 'retro'];
const GFX_NAME = { klar: 'Klare Grafik', pixel: 'Pixel-Look', retro: 'Retro-Look (Amiga-Stil)' };

function setGfx(mode, quiet = false) {
  G.gfx = GFX_MODES.includes(mode) ? mode : 'klar';
  try { localStorage.setItem('ritter-grafik', G.gfx); } catch (e) { /* ohne Speicher */ }
  if (G.gfx !== 'klar') G.cam.zoom = Math.max(G.cam.zoom, 1.1);
  if (!quiet) log(`Grafik: ${GFX_NAME[G.gfx]}.`);
}
G.setGfx = setGfx;
G.cycleGfx = () => setGfx(GFX_MODES[(GFX_MODES.indexOf(G.gfx) + 1) % GFX_MODES.length]);

// Zoom von der Übersicht (0,45) bis ganz nah (4): Figuren füllen dann gut ein Zehntel der Bildhöhe
function zoom(f) { G.cam.zoom = Math.max(0.45, Math.min(5, G.cam.zoom * f)); }

function togglePanel(kind) {
  if (G.ui.panel === kind) closePanel();
  else openPanel(kind);
}

// W37: Was die Lehrzeit noch nicht braucht, bleibt gesperrt (kampagne.js G.kampagneFokus); dann eine kurze Meldung
const TOOL_FOKUS = { party: 'tafel:party', quests: 'tafel:quests', politics: 'tafel:politics', map: 'tafel:map', order: 'tool:order', fast: 'tool:fast' };
function fokusGesperrt(was) {
  const sp = G.kampagneFokus && was ? G.kampagneFokus(was) : '';
  if (sp) log(sp, 'info');
  return !!sp;
}

function tool(name) {
  if (!G.started || dialogOpen()) return;
  if (fokusGesperrt(TOOL_FOKUS[name])) return;
  switch (name) {
    case 'party': togglePanel('party'); break;
    case 'quests': togglePanel('quests'); break;
    case 'politics': togglePanel('politics'); break;
    case 'map': if (G.s.testfeld) log('Das Testfeld ist eine eigene kleine Karte, die große Karte gibt es hier nicht.', 'bad'); else togglePanel('map'); break;
    case 'chronik': togglePanel('chronik'); break;
    case 'menu': togglePanel('menu'); break;
    case 'help': togglePanel('help'); break;
    case 'bericht': G.ui.berichtAusMenue = false; togglePanel('bericht'); break;
    case 'music': toggleMusic(); break;
    case 'ride': if (!panelOpen()) toggleRide(); break;
    case 'order': cycleOrder(); break;
    case 'fast': toggleFast(); break;
    case 'zoomin': zoom(1.15); break;
    case 'zoomout': zoom(1 / 1.15); break;
    default: break;
  }
  updateHUD();
}

// ---------------------------------------------------------------- Eingabe
function onKey(e) {
  const k = e.key.toLowerCase();
  if (!byId('title').hidden) return;
  if (ausblickOffen()) { if (k === 'enter' || k === 'escape') ausblickZu(); e.preventDefault(); return; }
  if (dialogOpen()) {
    if (k === 'enter') closeDialog(true);
    if (k === 'escape') closeDialog(false);
    e.preventDefault();
    return;
  }
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (k === 'escape') { if (panelOpen() && !(G.s.abroad && G.ui.panel === 'see')) closePanel(); else openPanel('menu'); e.preventDefault(); return; }
  if (k === 'f9') { if (!NUR_ENGLAND) togglePanel('cheat'); e.preventDefault(); return; }
  // Bildraten-Anzeige ein und aus (auch in den Optionen)
  if (k === 'f3') { setOpt('fps', !opts().fps); e.preventDefault(); return; }
  // Meldungen und Schlachtleiste ein- und ausblenden
  if (k === 'v' && !panelOpen()) { cycleLogMode(); e.preventDefault(); return; }
  // Alt+Tab und Strg+Tab gehören dem Betriebssystem bzw. dem Browser, nicht der Schlachtleiste
  if (k === 'tab' && (G.bb || bannerRuheAktiv()) && !e.altKey && !e.ctrlKey && !e.metaKey) { cycleBattleBar(); e.preventDefault(); return; }
  const panelKeys = { i: 'party', j: 'quests', p: 'politics', m: 'map', n: 'chronik', h: 'help' };
  if (panelKeys[k]) { if (k === 'h') togglePanel('help'); else tool(panelKeys[k]); e.preventDefault(); return; }
  if (panelOpen()) return;
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys.add(k); e.preventDefault(); return; }
  // Umschalttaste halten: der Held läuft (zu Pferd: Galopp), mit Tasten wie auf einem Weg per Mausklick
  if (k === 'shift') { keys.add('shift'); return; }
  switch (k) {
    case 'e': interactHere(); break;
    case 'r': toggleRide(); break;
    case 'z': toggleLaufen(); break;
    case 'numlock': toggleAutoLauf(); break;
    case ' ': if (!joustPress()) attackNearest(); e.preventDefault(); break;
    case 'f': if (!fokusGesperrt('tool:order')) cycleOrder(); break;
    case '1': if (!fokusGesperrt('tool:order')) setOrder('folgen'); break;
    case '2': if (!fokusGesperrt('tool:order')) setOrder('halten'); break;
    case '3': if (!fokusGesperrt('tool:order')) setOrder('angriff'); break;
    // Bannerschlacht: Formation deines Banners, Zeit anhalten, Zeitlupe
    // ohne Schlacht (W14): Formation der gewählten Banner für die nächste Schlacht
    case '4': case '5': case '6': case '7': if (!G.bb && !bannerRuheAktiv()) return; bannerFormKey(k); renderBattleBar(true); break;
    // Bannerschlacht: Fliehenden nachsetzen, alle Banner wählen
    case '8': if (!G.bb) return; bannerOrder('verfolgen'); renderBattleBar(true); break;
    // Rückzug: Gefolge, Truppen und (in der Schlacht) die gewählten Banner lösen sich vom Feind
    case '9': if (!fokusGesperrt('tool:order')) setOrder('rueckzug'); break;
    case '0': if (!G.bb && !bannerRuheAktiv()) return; bannerSelectAll(); renderBattleBar(true); break;
    case 'q': if (!G.bb) return; log(bannerPause() ? 'Die Zeit steht still. Befehle gehen trotzdem; weiter mit Q.' : 'Die Schlacht geht weiter.', 'gold'); break;
    case 'x': if (!G.bb) return; log(bannerSlow() ? 'Zeitlupe: Die Schlacht läuft halb so schnell.' : 'Die Schlacht läuft wieder in voller Zeit.', 'gold'); break;
    case 'c': if (!G.bb) return; bannerShow(); break;
    case 't': if (!fokusGesperrt('tool:fast')) toggleFast(); break;
    case 'l': toggleMusic(); break;
    case 'k': toggleSfx(); break;
    case 'g': G.cycleGfx(); break;
    case 'b': toggleHomeGate(); break;
    case '+': case '=': zoom(1.15); break;
    case '-': zoom(1 / 1.15); break;
    default: return;
  }
  updateHUD();
}

// Z: Laufen statt Gehen dauerhaft ein und aus (wie die gehaltene Umschalttaste, auch für Klicks und den Autolauf)
function toggleLaufen() {
  G.laufen = !G.laufen;
  log(G.laufen ? 'Laufen: Der Held läuft jetzt, bis du wieder Z drückst (zu Pferd: Galopp).' : 'Gehen: Der Held geht wieder (laufen mit Z, Umschalt oder Doppelklick).', 'info');
}
// Autolauf ein und aus: Richtung aus den gedrückten Tasten, sonst die Blickrichtung des Helden
function toggleAutoLauf() {
  if (G.autoLauf) { G.autoLauf = null; log('Autolauf aus.', 'info'); return; }
  const p = G.s.player;
  let dx = G.input.dx, dy = G.input.dy;
  if (!dx && !dy) { dx = p.dirX ?? 0.7; dy = p.dirY ?? 0.7; }
  const l = Math.hypot(dx, dy) || 1;
  G.autoLauf = { dx: dx / l, dy: dy / l };
  p.path = null; p.attackTarget = null; p.huntTarget = null;
  log('Autolauf: Der Held geht geradeaus weiter. Lenken mit W A S D, aus mit Num oder einem Klick auf den Boden; Z schaltet zwischen Gehen und Laufen.', 'info');
}

function readInput() {
  let dx = 0, dy = 0;
  if (keys.has('w') || keys.has('arrowup')) { dx -= 1; dy -= 1; }
  if (keys.has('s') || keys.has('arrowdown')) { dx += 1; dy += 1; }
  if (keys.has('a') || keys.has('arrowleft')) { dx -= 1; dy += 1; }
  if (keys.has('d') || keys.has('arrowright')) { dx += 1; dy -= 1; }
  const l = Math.hypot(dx, dy);
  G.input.dx = l ? dx / l : 0;
  G.input.dy = l ? dy / l : 0;
  // Autolauf (Num): Der Held geht weiter in die zuletzt gewählte Richtung, bis man ihn abschaltet, auf den Boden
  // klickt oder stirbt. Gedrückte Richtungstasten lenken ihn um; die neue Richtung bleibt.
  const al = G.autoLauf;
  if (al) {
    if (G.s.player.dead || dialogOpen()) G.autoLauf = null;
    else if (l) { al.dx = G.input.dx; al.dy = G.input.dy; }
    else if (!panelOpen() || G.mp) { G.input.dx = al.dx; G.input.dy = al.dy; }
  }
  // Mit gedrückter Umschalttaste läuft (sprintet) der Held, mit Tasten wie mit der Maus, solange sie gehalten wird
  G.input.shift = keys.has('shift');
  if (l) G.s.player.runClick = false;
}

function bindInput() {
  window.addEventListener('keydown', onKey);
  const chat = byId('chat-input');
  window.addEventListener('keydown', (e) => {
    if (!G.mp || !G.started || e.key !== 'Enter' || document.activeElement === chat) return;
    if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    e.preventDefault(); chat.hidden = false; chat.value = ''; chat.focus();
  });
  chat.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { mpChat(chat.value); chat.value = ''; chat.hidden = true; chat.blur(); }
    else if (e.key === 'Escape') { chat.hidden = true; chat.blur(); }
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (!e.shiftKey) keys.delete('shift'); });
  // Fenster verliert den Fokus: keine Taste bleibt „hängen“
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('blur', () => keys.clear());
  let down = null, lastClick = null;
  viewCanvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  viewCanvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved < 10 && e.button === 2) { const r = viewCanvas.getBoundingClientRect(); orderDorthin(e.clientX - r.left, e.clientY - r.top); return; }
    if (moved < 10 && e.button === 0) {
      const r = viewCanvas.getBoundingClientRect();
      // Zweiter Klick kurz danach an fast derselben Stelle: Doppelklick, der Held läuft
      const now = performance.now();
      const dbl = !!lastClick && now - lastClick.t < 400 && Math.hypot(e.clientX - lastClick.x, e.clientY - lastClick.y) < 28;
      lastClick = dbl ? null : { t: now, x: e.clientX, y: e.clientY };
      // Ein Klick auf die Fahne eines deiner Banner wählt es (mit Umschalt oder Strg dazu), in der Schlacht und davor (W1)
      if ((G.bb || bannerRuheAktiv()) && G.started && !panelOpen() && !dialogOpen()) {
        const id = bannerFlagAtScreen(e.clientX - r.left, e.clientY - r.top);
        if (id && bannerSelect(id, e.shiftKey || e.ctrlKey || e.metaKey)) { lastClick = null; renderBattleBar(true); return; }
      }
      clickWorld(e.clientX - r.left, e.clientY - r.top, dbl || e.shiftKey);
    }
  });
  viewCanvas.addEventListener('pointermove', (e) => {
    if (!G.started) return;
    const r = viewCanvas.getBoundingClientRect();
    const u = unitAtScreen(e.clientX - r.left, e.clientY - r.top);
    G.hover = u;
    const an = u ? null : animalAtScreen(e.clientX - r.left, e.clientY - r.top);
    G.hoverAnimal = an;
    G.hoverBuilding = u || an ? null : buildingAtScreen(e.clientX - r.left, e.clientY - r.top);
    viewCanvas.style.cursor = (u && u.group) || an ? 'crosshair' : 'pointer';
    // Über dem Kompass: der Wind in Worten
    const wt = compassHover(e.clientX - r.left, e.clientY - r.top);
    const tip = wt ? `Kompass · Wind: ${wt}` : '';
    if (viewCanvas.title !== tip) viewCanvas.title = tip;
  });
  viewCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  viewCanvas.addEventListener('wheel', (e) => { e.preventDefault(); const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; zoom(Math.exp(-Math.max(-120, Math.min(120, d)) * 0.0016)); }, { passive: false });
  // Minikarte in drei Stufen (weit, mittel, nah): Klick auf die Lupe unten rechts oder Mausrad; sonst öffnet ein Klick
  // die große Karte. Die Stufe bleibt gespeichert.
  const miniStufe = (i) => {
    G.miniStufe = Math.max(0, Math.min(MINI_STUFEN.length - 1, i));
    G.miniZoom = MINI_STUFEN[G.miniStufe];
    miniT = 0;
    try { localStorage.setItem('ritter-ministufe', String(G.miniStufe)); } catch (er) { /* ohne Speicher */ }
  };
  let st0 = 1;
  try { const z = localStorage.getItem('ritter-ministufe'); if (z !== null && MINI_STUFEN[Number(z)]) st0 = Number(z); } catch (e) { /* ohne Speicher */ }
  miniStufe(st0);
  mini.addEventListener('click', (e) => {
    // in Zeichenmaß der Minikarte (das Feld ist auf schmalen Fenstern kleiner)
    const r = mini.getBoundingClientRect(), w = mini.width / 2, h = mini.height / 2;
    const x = ((e.clientX - r.left) * w) / r.width, y = ((e.clientY - r.top) * h) / r.height;
    if (x > w - MINI_LUPE.w && y > h - MINI_LUPE.h) { miniStufe((G.miniStufe + 1) % MINI_STUFEN.length); return; }
    tool('map');
  });
  mini.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (Math.abs(e.deltaY) < 1) return;
    miniStufe(G.miniStufe + (e.deltaY < 0 ? 1 : -1));
  }, { passive: false });
  byId('prompt').addEventListener('click', () => {
    if (!G.started || panelOpen() || dialogOpen()) return;
    if (joustPress()) return;
    if (inCombat()) attackNearest(); else interactHere();
  });
  for (const b of document.querySelectorAll('[data-tool]')) b.addEventListener('click', () => tool(b.dataset.tool));
  byId('btn-continue').addEventListener('click', () => {
    startAudio(); showLoading('Die Welt wird erschaffen …');
    const data = readSave(), done = () => { if (!loadGame()) byId('loading').hidden = true; };
    if (data && data.v === SAVE_VERSION && data.s) buildWorldThen(data.s.seed, !!data.s.mpWorld, done, !!data.s.england);
    else setTimeout(done, 50);
  });
  byId('btn-music-title').addEventListener('click', () => { toggleMusic(); startAudio(); });
  byId('btn-story').addEventListener('click', () => { startAudio(); startIntro({ storyOnly: true }); });
  // Browser erlauben Ton erst nach der ersten Eingabe
  const firstGesture = () => { startAudio(); window.removeEventListener('pointerdown', firstGesture); window.removeEventListener('keydown', firstGesture); };
  window.addEventListener('pointerdown', firstGesture);
  window.addEventListener('keydown', firstGesture);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.started) G.saveGame(true); });
}

// Schärfe nach Bildrate: Läuft das Spiel zäh (Laptop mit hochauflösendem Bildschirm), zeichnet es mit weniger Bildpunkten,
// in Schritten bis zur einfachen Auflösung; läuft es lange flüssig, wieder schärfer
let resT = 0, resUpT = 0;
function adaptResolution(dt) {
  // Feste Auflösung aus den Optionen: nicht nachregeln
  if (fixedWidth()) return;
  resT += dt;
  if (resT < 2) return;
  resT = 0;
  const max = Math.min(window.devicePixelRatio || 1, 2), cut = G.dprCut || 0;
  if ((G.fpsAvg || 60) < 36 && max - cut > 1) { G.dprCut = Math.min(max - 1, cut + 0.25); resUpT = 0; resize(); return; }
  if ((G.fpsAvg || 60) > 56 && cut > 0) { resUpT += 2; if (resUpT >= 12) { G.dprCut = Math.max(0, cut - 0.25); resUpT = 0; resize(); } }
  else resUpT = 0;
}
function resize() {
  const r = viewCanvas.getBoundingClientRect();
  let dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) - (G.dprCut || 0));
  while (dpr > 1 && r.width * r.height * dpr * dpr > 9e6) dpr = Math.max(1, dpr - 0.25);
  // Feste Auflösung (Optionen): so viele Bildpunkte in der Breite, das Bild wird auf das Fenster gestreckt; höchstens
  // 16384 Bildpunkte je Seite (Grenze der Browser)
  const fw = fixedWidth();
  if (fw && r.width > 0) dpr = Math.min(fw / r.width, 16384 / Math.max(1, r.width), 16384 / Math.max(1, r.height));
  G.view.w = r.width; G.view.h = r.height; G.view.dpr = dpr;
  viewCanvas.width = Math.round(r.width * dpr);
  viewCanvas.height = Math.round(r.height * dpr);
}

// ---------------------------------------------------------------- Schleife
function step(dt) {
  updateTime(dt);
  updateWeather(dt);
  strassenBauTick(dt);
  updateUnits(dt);
  updateGroups(dt);
  updateCommanders(dt);
  updateProjectiles(dt);
  updateAnimals(dt);
  updateGreifvoegel(dt);
  dorfBeleben(dt);
  updateDynamics(dt);
  updateTourney(dt);
  updateJustice(dt);
  updateCheats();
}

function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i];
    f.t += dt;
    if (f.t >= f.dur) G.fx.splice(i, 1);
  }
}

function updateCamera(dt) {
  const p = G.s.player;
  // Kleine Kampagne: In einer kurzen Szene schwenkt die Kamera zu dem, was gerade geschieht (kampagne.js)
  // Zwischensequenz (zwischen.js): zu dem, der gerade spricht
  const sz = (G.zwischenKamera && G.zwischenKamera()) || (G.kampagneKamera ? G.kampagneKamera() : null);
  const fx = sz ? sz.x : p.x, fy = sz ? sz.y : p.y;
  const tx = isoX(fx, fy), ty = isoY(fx, fy) - groundZ(G.world, fx, fy) - 12;
  // Weiter weg als anderthalb Bildschirme (nach einer Reise, aus der Gefangenschaft, beim Laden): hinspringen statt über
  // das Land dazwischen zu gleiten. Sonst malt jedes Bild unterwegs neuen Boden (über halb Europa bis zu Sekunden je Bild).
  const far = 1.5 * Math.max(G.view.w, G.view.h) / G.cam.zoom;
  if (Math.abs(tx - G.cam.x) > far || Math.abs(ty - G.cam.y) > far) { G.cam.x = tx; G.cam.y = ty; return; }
  const k = Math.min(1, dt * (sz ? 2.2 : 6));
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
}

// Jede neue Fassung (etwa beim Neuladen der Artifact-Seite) beendet die Schleife der alten.
// Ein Fehler beim Zeichnen hält die Schleife nicht mehr an, sondern wird angezeigt.
const BOOT_ID = (window.__aktBoot = (window.__aktBoot || 0) + 1);
let faultShown = false;
// Wo der Fehler entstand: die ersten Funktionen aus dem Stapel (Chrome „at name“, Firefox/Safari „name@“)
function faultWhere(e) {
  const names = String((e && e.stack) || '').split('\n')
    .map((l) => (l.match(/^\s*at (?:new )?([\w.$<>]+) /) || l.match(/^([\w.$<>]+)@/) || [])[1])
    .filter((n) => n && n !== 'Object.<anonymous>').slice(0, 4);
  return names.length ? names.join(' ← ') : '';
}
function showFault(e) {
  if (faultShown) { console.error(e); return; }
  faultShown = true;
  plogFehler(e, 'Absturz');
  console.error(e);
  const box = document.createElement('div');
  box.id = 'fault';
  box.setAttribute('role', 'alert');
  const where = faultWhere(e), pfad = protokollPfad();
  box.innerHTML = `<p><b>Hier ist etwas schiefgegangen.</b> ${esc(e && e.message ? e.message : String(e))}</p>${where ? `<p class="muted">Stelle: ${esc(where)}</p>` : ''}<p>Lade die Seite bitte neu. Passiert es wieder, schick diese Meldung und das Protokoll${pfad ? ` (${esc(pfad)})` : ''}.</p><button class="btn primary" type="button" data-f="neu">Seite neu laden</button> <button class="btn" type="button" data-f="proto">Protokoll öffnen</button> <button class="btn" type="button" data-f="bericht">Fehlerbericht senden</button>`;
  box.querySelector('[data-f="neu"]').addEventListener('click', () => location.reload());
  box.querySelector('[data-f="proto"]').addEventListener('click', () => protokollZeigen());
  box.querySelector('[data-f="bericht"]').addEventListener('click', () => fehlerBericht(`Absturz: ${e && e.message ? e.message : String(e)}${where ? ` (Stelle: ${where})` : ''}`, versionText()));
  document.body.appendChild(box);
}

// Auch Fehler außerhalb der Zeichenschleife (Knöpfe in Tafeln und Dialogen) anzeigen, statt still weiterzulaufen
window.addEventListener('error', (ev) => { if (window.__aktBoot === BOOT_ID && G.started && ev.error) showFault(ev.error); });

function frame(now) {
  if (window.__aktBoot !== BOOT_ID) return;
  requestAnimationFrame(frame);
  try { frameBody(now); } catch (e) { showFault(e); }
}
// Mehrspieler: Ist das Fenster verkleinert oder verdeckt, ruft der Browser keine Bilder mehr ab. Die Welt läuft dann ohne zu
// zeichnen weiter (beim Gastgeber für alle), sonst stünde sie für die anderen still.
setInterval(() => {
  if (window.__aktBoot !== BOOT_ID || !G.mp || !G.started || faultShown) return;
  const now = performance.now();
  if (now - last < 250) return;
  try { frameBody(now, true); } catch (e) { showFault(e); }
}, 100);

// Wartetafel: Zu Beginn einer Partie warten alle, bis jeder geladen hat; der Gastgeber kann früher beginnen
function waitBoard() {
  const w = G.started ? G.mpWarten : null;
  let el = byId('mpwarten');
  if (!w) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'mpwarten';
    el.setAttribute('role', 'status');
    el.addEventListener('click', (e) => { if (e.target.closest('[data-w="los"]')) mpStartNow(); });
    document.body.appendChild(el);
  }
  const host = mpHostRole(), sig = `${w.join('|')}${host ? '+' : ''}`;
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.innerHTML = `<p><b>Warte auf alle Mitspieler …</b></p><p>Noch nicht fertig geladen: ${esc(w.join(', '))}</p><p class="muted">Die Zeit steht still, bis alle da sind. So beginnt niemand früher als die anderen.</p>${host ? '<button class="btn" type="button" data-w="los">Nicht länger warten</button>' : ''}`;
  }
  el.hidden = false;
}

// Musik nach Lage: Schlacht vor Belagerung vor Hochzeitsfest vor Turnier, sonst die Jahreszeit. Ein Kampf in der Nähe, eine
// Bannerschlacht, eine Feldschlacht in Sichtweite oder der Sturm auf die Mauern zählen als Schlacht; die Schlachtmusik
// hält danach noch einige Sekunden, damit sie bei kurzen Pausen im Gefecht nicht hin- und herspringt. Belagerung heißt:
// Das Heer liegt vor einem Ort in deiner Nähe (nicht auf dem Anmarsch).
const MUSIK_JZ = ['fruehling', 'sommer', 'herbst', 'winter'];
let schlachtMusikBis = 0;
function musikLage(fight) {
  const p = G.s.player, jetzt = performance.now() / 1000, sg = G.siege;
  const nah = (x, y, r) => Math.hypot(x - p.x, y - p.y) < r;
  const vorOrt = !!sg && sg.stage !== 'anmarsch' && !!sg.site && nah(sg.site.x, sg.site.y, 60);
  if (fight || G.bb || (vorOrt && sg.stage === 'sturm') || (G.battle && nah(G.battle.x, G.battle.y, KAMPF_NAH))) schlachtMusikBis = jetzt + 10;
  if (jetzt < schlachtMusikBis) return 'schlacht';
  if (vorOrt) return 'belagerung';
  if (hzFeierJetzt()) return 'hochzeit';
  // Turnier: am Turnierplatz, solange er aufgebaut ist (vom Warten über das Tjosten bis nach der Krönung)
  if (G.tour && nah(G.tour.lx, G.tour.ly, 45)) return 'turnier';
  return MUSIK_JZ[seasonIndex()] || 'sommer';
}

// Bildraten-Anzeige (F3, Optionen): Bilder je Sekunde, das langsamste Bild, Rechenzeit der Welt und Zeichenzeit je
// Bild, Figuren und gezeichnete Dinge. Gemessen wird immer (kostet nichts), gezeigt nur auf Wunsch.
const perf = { sim: 0, draw: 0, frames: 0, worst: 0, t: 0 };
let fpsEl = null;
// Wer zeichnet: die Grafikkarte (Name aus WebGL; unter Windows läuft das über Direct3D) oder der Prozessor
// (SwiftShader, „Microsoft Basic Render“, gesperrter Treiber). Einmal bestimmt, steht in der Anzeige und im Protokoll.
function grafikInfo() {
  if (G.grafik) return G.grafik;
  let karte = '';
  try {
    const c = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    const e = c && c.getExtension('WEBGL_debug_renderer_info');
    karte = c ? String(e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER)) : '';
    const lose = c && c.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
  } catch (x) { karte = ''; }
  let st = null;
  try { st = window.ritterDesktop && window.ritterDesktop.gpu ? window.ritterDesktop.gpu() : null; } catch (x) { st = null; }
  const m = karte.match(/^ANGLE \(([^,]+),\s*([^,]+?)(?:\s*\(0x[0-9a-f]+\))?(?:\s+Direct3D[^,]*)?,/i);
  const name = (m ? m[2] : karte).trim().slice(0, 60);
  const zweiD = st ? String(st['2d_canvas'] || '') : '';
  const soft = !karte || /swiftshader|llvmpipe|software|basic render/i.test(karte) || (!!zweiD && !zweiD.startsWith('enabled'));
  G.grafik = { karte: name || 'unbekannt', zweiD, webgl: st ? String(st.webgl2 || st.webgl || '') : '', soft };
  return G.grafik;
}
function perfTick(dt) {
  perf.frames++; perf.t += dt; perf.worst = Math.max(perf.worst, dt);
  if (perf.t < 0.5) return;
  const n = perf.frames;
  // Neu gemalte Figuren-, Pferde- und Verkleinerungsbilder je Sekunde (viele davon heißt: der Bildspeicher reicht nicht)
  const rs = renderStats, per = (v) => Math.round(v / perf.t);
  G.perf = { fps: n / perf.t, worst: perf.worst * 1000, sim: perf.sim / n, draw: perf.draw / n, units: G.units.length, figs: rs.figs, objs: rs.objs, cells: per(rs.cells), horses: per(rs.horses), lods: per(rs.lods), chunks: per(rs.chunks), cache: rs.cache };
  rs.cells = 0; rs.horses = 0; rs.lods = 0; rs.chunks = 0;
  perf.sim = 0; perf.draw = 0; perf.frames = 0; perf.worst = 0; perf.t = 0;
  if (!G.grafik && G.started) grafikInfo();
  const on = showFps() && G.started;
  if (!on) { if (fpsEl) fpsEl.hidden = true; return; }
  if (!fpsEl) { fpsEl = document.createElement('div'); fpsEl.id = 'fps'; document.body.appendChild(fpsEl); }
  const P = G.perf, f = Math.round(P.fps), gr = grafikInfo();
  fpsEl.hidden = false;
  fpsEl.className = f >= 50 ? 'gut' : f >= 30 ? 'mittel' : 'schlecht';
  fpsEl.textContent = `${f} FPS · langsamstes ${Math.round(P.worst)} ms\nRechnen ${P.sim.toFixed(1)} ms · Zeichnen ${P.draw.toFixed(1)} ms\nFiguren ${P.units}${P.figs != null ? ` (gezeigt ${P.figs})` : ''} · Dinge ${P.objs ?? '?'} · neu/s ${P.cells}+${P.horses}+${P.lods}+${P.chunks}${G.bb ? ` · Schlacht ${G.bb.banners.reduce((a, b) => a + (b.gone ? 0 : b.members.length), 0)} Mann` : ''}${nah3dStats.figuren ? ` · 3D ${nah3dStats.figuren} (${nah3dStats.ms.toFixed(1)} ms)` : ''}\nZoom ${G.cam.zoom.toFixed(2)} · ${Math.round(G.view.w * G.view.dpr)}×${Math.round(G.view.h * G.view.dpr)}\nGrafik: ${gr.soft ? `Prozessor statt Grafikkarte (${gr.karte})` : gr.karte}${G.glAn && G.gpuStat ? ` · Welt über WebGL2 (${G.gpuStat().aufrufe} Aufrufe, ${G.gpuStat().hoch} hochgeladen)` : ' · Welt über 2D-Bild'}`;
}

let last = performance.now(), hudT = 0, miniT = 0;
// ohneBild: nur rechnen (Mehrspieler bei verkleinertem Fenster, siehe unten)
function frameBody(now, ohneBild = false) {
  // Im Mehrspieler darf ein Bild länger dauern (bis 0,15 s, in Schritten zu höchstens 0,05 s gerechnet): Wer wenige Bilder
  // je Sekunde schafft, liefe sonst langsamer als die anderen
  // roh: die wirklich vergangene Zeit (für die Bildrate); dt: gekappt, damit ein Hänger die Welt nicht springen lässt
  const roh = Math.min(1, Math.max(0, (now - last) / 1000)), dt = Math.min(G.mp ? 0.15 : 0.05, roh);
  last = now;
  // Mittlere Bildrate: bestimmt, wie groß Schlachten werden dürfen
  if (roh > 0) G.fpsAvg = G.fpsAvg ? G.fpsAvg * 0.98 + (1 / roh) * 0.02 : 60;
  G.time += dt;
  if (G.started) {
    abroadCheck();
    readInput();
    // Im Mehrspieler läuft die Welt weiter, auch wenn jemand eine Tafel offen hat
    // Mehrspieler: Zu Beginn steht die Welt still, bis alle geladen haben (mp.js startWait)
    // Zwischensequenz (zwischen.js): Die Welt steht, solange jemand spricht
    const running = (G.mp || (!panelOpen() && !dialogOpen() && !ausblickOffen())) && !G.loadingArt && !bannerPaused() && !G.mpWarten && !(G.zwischenPause && G.zwischenPause());
    if (G.loadingArt) G.loadFrames = (G.loadFrames || 0) + 1;
    if (!ohneBild) prefetchArt(dt);
    if (running) {
      if (G.fast && inCombat()) {
        G.fast = false;
        // Im Mehrspieler gilt der Zeitraffer für alle: Bescheid sagen (höchstens alle drei Sekunden)
        if (G.mp) { if (!(G.rafferKampfT > G.time)) { G.rafferKampfT = G.time + 3; mpRaffer(1, true); } } else log('Der Zeitraffer endet. Kampf!', 'bad');
      }
      // Zeitraffer: 4× allein; im Mehrspieler 2×, 4×, 8× oder 16× (höchstens 6 Rechenschritte je Bild, dafür längere)
      const stufe = G.fast ? (G.fastStufe || 4) : 1, steps = Math.min(stufe, 6), sub = G.mp ? Math.max(1, Math.ceil(dt / 0.05 - 1e-6)) : 1;
      const sdt = (dt * bannerTimeScale() * stufe) / steps / sub;
      const ts = performance.now();
      for (let k = 0; k < steps * sub; k++) step(sdt);
      perf.sim += performance.now() - ts;
      updateFx(dt);
      checkNearSite();
      checkPois(dt);
      lagerZiele(dt);
      // Zollstellen an Brücken und vor Stadttoren (wirtschaft.js)
      tollTick(dt);
    }
    if (G.mp) mpUpdate(dt);
    if (G.mp) waitBoard();
    if (ohneBild) return;
    adaptResolution(dt);
    updateCamera(dt);
    // Sprechblasen wandern mit der Kamera; die Szene zählt wirkliche Zeit, auch wenn die Welt steht
    zwischenTick(roh);
    hudT -= dt;
    if (hudT <= 0) { updateHUD(); hudT = 0.2; }
    miniT -= dt;
    if (miniT <= 0) {
      const c = mini.getContext('2d');
      c.setTransform(2, 0, 0, 2, 0, 0);
      drawMap(c, mini.width / 2, mini.height / 2);
      miniT = 0.25;
    }
    // Musik und Hintergrund nach Lage: Aufnahmen, wo es welche gibt, sonst die erzeugte Musik
    const fight = inCombat(), night = darkness() > 0.35;
    setMood(fight ? 'kampf' : night ? 'nacht' : 'welt');
    // Aufgenommene Musik nach Lage (audio.js wählt das Stück); die erzeugte nur, falls keine Aufnahme lädt.
    // Den Hintergrund wählt klangbett.js (soundscape) nach Gegend, Stunde und Wetter.
    setScene(musikLage(fight));
  }
  if (G.mp && !G.started) mpLobbyUpdate(dt);
  // Während des Vorspanns ruht das Titelbild darunter
  if (G.intro) return;
  if (!byId('title').hidden) {
    setMood('titel');
    setScene('welt_sommer');
    soundscapeAus();
    drawTitleScreen();
    return;
  }
  const tr = performance.now();
  render();
  perf.draw += performance.now() - tr;
  perfTick(roh);
  playWork(workEmitters());
  soundscape(dt);
}

// Titelbild und Vorschau zeichnen (nur solange das Startmenü offen ist)
let titleCv = null, titleCtx = null;
function drawTitleScreen() {
  let fault = null;
  try { drawTitleBackground(); } catch (e) { fault = e; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pv = byId('hero-preview');
  if (byId('setup-form').hidden) { if (fault) throw fault; return; }
  const pw = Math.round(pv.clientWidth * dpr) || 300;
  if (pv.width !== pw) { pv.width = pw; pv.height = Math.round(pw * PLATE_H / PLATE_W); }
  drawHeroPreview(pv, titleArms(), titleFemale, G.time, titleInscription());
  if (fault) throw fault;
}

function drawTitleBackground() {
  if (!titleCv || !titleCv.isConnected || !titleCtx) { titleCv = byId('title-art'); titleCtx = titleCv.getContext('2d'); }
  if (!titleCtx) throw new Error('Der Browser gibt keine Zeichenfläche für das Titelbild her (wahrscheinlich zu wenig Grafikspeicher).');
  // Höchstens etwa 9 Millionen Bildpunkte, damit auch Safari genug Grafikspeicher behält
  const w = Math.min(window.innerWidth, 4000), h = Math.min(window.innerHeight, 3000);
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  while (dpr > 1 && w * h * dpr * dpr > 9e6) dpr = Math.max(1, dpr - 0.25);
  if (titleCv.width !== Math.round(w * dpr) || titleCv.height !== Math.round(h * dpr)) { titleCv.width = Math.round(w * dpr); titleCv.height = Math.round(h * dpr); }
  titleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawTitleArt(titleCtx, w, h, G.time, titleColor);
}

// Erst zeigen, wenn die Bilder der Umgebung geladen sind: Hinter der Tafel zeichnet das Spiel schon und fordert dabei an,
// was es braucht (Burgbögen, Figuren). Freigegeben wird, wenn alles Angeforderte da ist, spätestens nach 12 Sekunden.
// Die Welt in Abschnitten erzeugen (world.js prepareWorld), dabei die Ladeleiste füllen, dann weiter
// england: die Welt der kleinen Kampagne (nur England und Wales)
function buildWorldThen(seed, mp, then, england = false) {
  const el = byId('loading'), bar = el.querySelector('.loading-bar span'), txt = el.querySelector('p');
  prepareWorld(seed, { mp, seats: Object.keys(SHIRES), england: england && !mp }, (f, label) => { bar.style.width = `${Math.round(f * 100)}%`; txt.textContent = `Die Welt wird erschaffen … ${label}`; })
    .then(then, (e) => { console.error(e); then(); });
}
function showLoading(text) {
  const el = byId('loading');
  el.querySelector('p').textContent = text;
  el.querySelector('.loading-bar span').style.width = '0%';
  el.hidden = false;
}
function waitForArt() {
  const el = byId('loading'), bar = el.querySelector('.loading-bar span'), t0 = performance.now();
  G.loadingArt = true; G.loadFrames = 0;
  showLoading('Die Welt wird gemalt …');
  const tick = () => {
    if (window.__aktBoot !== BOOT_ID) return;
    const { done, total } = artProgress();
    bar.style.width = `${Math.round((total ? done / total : 1) * 100)}%`;
    const waited = performance.now() - t0;
    if ((done >= total && G.loadFrames >= 4) || waited > 12000) { G.loadingArt = false; el.hidden = true; return; }
    setTimeout(tick, 80);
  };
  setTimeout(tick, 60);
}

// ---------------------------------------------------------------- Boot
function boot(hotData) {
  // Speicher einer älteren Fassung im selben Fenster freigeben
  try { if (window.__aktRelease) window.__aktRelease(); } catch (e) { /* ältere Fassung ohne Aufräumen */ }
  window.__aktRelease = releaseRender;
  // Sprache zuerst: Was ab jetzt auf den Bildschirm kommt, erscheint gleich übersetzt (sprache.js)
  try { spracheStart(); } finally { document.documentElement.classList.add('sp-bereit'); }
  loadArt();
  preloadChargeArt();
  viewCanvas = byId('view');
  mini = byId('minimap');
  initRender(viewCanvas);
  try { const v = localStorage.getItem('ritter-grafik'); G.gfx = GFX_MODES.includes(v) ? v : 'klar'; } catch (e) { G.gfx = 'klar'; }
  initUI();
  loadMusicPref();
  bindInput();
  updateMusicButtons();
  resize();
  window.addEventListener('resize', resize);
  let resumed = false;
  if (hotData && hotData.save) {
    try { deserialize(hotData.save); spawnAnimals(); startWorld(); resumed = true; } catch (e) { resumed = false; }
  }
  const vt = byId('version-tag');
  if (vt) vt.textContent = versionText();
  let restart = null;
  try { restart = sessionStorage.getItem(RESTART_KEY); sessionStorage.removeItem(RESTART_KEY); } catch (e) { /* ohne Sitzungsspeicher */ }
  if (!resumed) {
    showTitle();
    if (restart === 'laden' && saveSummary()) byId('btn-continue').click();
    else if (!restart && introWanted()) startIntro();
  }
  try {
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
      window.claude.hot.snapshot(() => (G.started ? { save: serialize() } : {}));
    }
  } catch (e) { /* Vorschau ohne Hot-Reload */ }
  requestAnimationFrame(frame);
}

const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(boot);
else boot((hot && hot.data) || {});

// Für die Entwicklung in der Konsole erreichbar
window.__ritter = G;
// Für Proben: Greifvögel ansehen und holen (greifvoegel.js)
window.__greif = { liste: greifvoegel, holen: greifHolen };
window.__ritterCastle = castleSite;
window.__ritterSaveFns = { serialize, deserialize };
window.__ritterPath = (x, y) => setPlayerPath(x, y);
window.__ritterWalls = () => refreshCastleBlock();
window.__ritterEco = { price, tollStations, tollTick, siteEco, fairsNow, netSize, dailyWirtschaft };
window.__ritterRel = { EXTRAS, extrasPool, extraById, assignExtra, buyExtra, buyRelic, relicOffer, extraOffers, supplyState, dailySupply, rationsInCargo, extrasMorale, enemyDread, dailyOmens, isTruceDay, weekday, afterBattle, canRally };
window.__ritterDebug = { serialize, drawMap, burnOuterPlots, dailySiege, sfx, cheatDo, teleport, bodenZone, bodenAnteile, soundscapeLage, heimParteien, birth, figureSnapshot, birdsNow, castleObstacles, castleLayout, castlePlots, castleSite, startBuild, startTypeChange, castleOut, refreshCastleBlock, fieldSpots, tileToScreen, buildingAtScreen, passHours, refreshCastleHerd, dailyBalance, dailyCastle, audioDebug, startBattle, startSiege, endSiegeNow, startRaid, dailyTourney, joinTourney, findLists, tourneyRects, giveAlms, rescueCondemned, gallowsFor, vuName, openPanel, spawnGroup, startOwnSiege, callStorm, grantHolding, holdingOf, dailyHoldings, loseHolding, dailyHerrpolitik, herrPol, herrFehdeAnsagen, changeHerrRel, herrErobert, startTrip, planTrip, updateTrips, makeUnit, initWar, dailyWar, swearTo, takeSeat, war, sideOfSeat, sendSupport, initCommanders, dailyCommanders, refreshBuildingBlocks, setPlayerPath, step: (dt) => { G.time += dt; step(dt); }, probeBattle, bannerHud, bannerForm, bannerOrder, makeTroop, troopOffers, hireTroops, newBanner, bannerList, troopList, startBannerBattle, bannerDuel };
